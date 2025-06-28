from ray import serve
from ray.serve.handle import DeploymentHandle
from fastapi import UploadFile
import pdb
import os
import uuid
import time
from pathlib import Path
from datetime import date
import pycolmap
import numpy as np
import json
from collections import defaultdict
from hloc.localize_sfm import QueryLocalizer
from hloc import match_features
from hloc.utils import read_write_model
import cv2
from PIL import Image
from io import BytesIO
from exception_handler import LocalizationFailed



# sfm_path = Path("/home/mpec/slam/visual-positioning/ml_server/data/lab-retriangulation/sfm_superpoint+superglue")
# image_retrival_ref = Path("/home/mpec/slam/visual-positioning/ml_server/data/lab-retriangulation/global-feats-netvlad.h5")
# feature_ref = Path("/home/mpec/slam/visual-positioning/ml_server/data/lab-retriangulation/feats-superpoint-n4096-r1024.h5")

sfm_path = Path("/home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-retriangulation/sfm_superpoint+superglue")
image_retrival_ref = Path("/home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-retriangulation/global-feats-netvlad.h5")
feature_ref = Path("/home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-retriangulation/feats-superpoint-n4096-r1024.h5")


@serve.deployment(num_replicas=1, ray_actor_options={"num_cpus": 2, "num_gpus": 0.25, "memory": 4 * 1024 * 1024 * 1024})  # 8GB RAM
class LocalizeHandler:
    def __init__(self, features_extractor: DeploymentHandle, image_retrival: DeploymentHandle, features_matcher: DeploymentHandle):
        self.features_extractor = features_extractor
        self.image_retrival = image_retrival
        self.features_matcher = features_matcher
        self.reconstruction = pycolmap.Reconstruction(sfm_path)
        
    async def localize(self, query_img, camera_model) -> dict:
        query_name = "query_" + str(uuid.uuid4()) + ".jpg"
        retrieval_response = self.image_retrival.extract.remote(query_img)
        feature_response = self.features_extractor.extract.remote(query_img)
        pairs, local_matches =  await self.features_matcher.match.remote(query_name, retrieval_response, image_retrival_ref, feature_response, feature_ref)
        feature_response = await feature_response

        image = Image.open(BytesIO(query_img))
        height, width = image.size 

        if camera_model is not None:
            query_camera = pycolmap.Camera(
                model=pycolmap.CameraModelId("SIMPLE_PINHOLE"),
                width=width,
                height=height,
                params=[camera_model['focal_length'] * (width  / camera_model['width']), width / 2 , height / 2]  # focal_length, cx, cy
            )
        else:
            query_camera =  read_write_model.read_cameras_binary("/home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-retriangulation/sfm_superpoint+superglue/cameras.bin")[1]
            query_camera = pycolmap.Camera(
                    camera_id=query_camera.id,
                    model=query_camera.model,
                    width=query_camera.width,
                    height=query_camera.height,
                    params=list(query_camera.params)  
                )   

        # query_camera = pycolmap.infer_camera_from_image("/home/mpec/slam/visual-positioning/ml_server/data/query/IMG20250628160709.jpg") 

        print(f"Query camera: {query_camera}")

        

        db_names = [ref_id for _,ref_id in pairs]
        ref_ids = []
        for r in db_names:
            image = self.reconstruction.find_image_with_name(r)
            if image is not None:  # Check if the image actually exists in the reconstruction
                ref_ids.append(image.image_id)
            
        conf = {
            'estimation': {'ransac': {'max_error': 12}},
            'refinement': {'refine_focal_length': True, 'refine_extra_params': True},
        }

        localizer = QueryLocalizer(self.reconstruction, conf)

        kpq = feature_response[0]["keypoints"].copy()
        kpq += 0.5  # COLMAP coordinates

        kp_idx_to_3D = defaultdict(list)
        kp_idx_to_3D_to_db = defaultdict(lambda: defaultdict(list))
        num_matches = 0
        for i, db_id in enumerate(ref_ids):
            image = localizer.reconstruction.images[db_id]
            if image.num_points3D == 0:
                print(f"No 3D points found for {image.name}.")
                continue
            points3D_ids = np.array(
                [p.point3D_id if p.has_point3D() else -1 for p in image.points2D]
            )

            matches = local_matches[match_features.names_to_pair(query_name, image.name)]['matches0'].cpu()[0]
            idx = np.where(matches != -1)[0]
            matches = np.stack([idx, matches[idx]], -1)

            matches = matches[points3D_ids[matches[:, 1]] != -1].tolist()

            num_matches += len(matches)

            for idx, m in matches:
                id_3D = points3D_ids[m]
                kp_idx_to_3D_to_db[idx][id_3D].append(i)
                # avoid duplicate observations
                if id_3D not in kp_idx_to_3D[idx]:
                    kp_idx_to_3D[idx].append(id_3D)

        idxs = list(kp_idx_to_3D.keys())
        mkp_idxs = [i for i in idxs for _ in kp_idx_to_3D[i]]
        mp3d_ids = [j for i in idxs for j in kp_idx_to_3D[i]]

        try:
            ret = localizer.localize(kpq, mkp_idxs, mp3d_ids, query_camera)
        except Exception as e:
            print(f"Localization failed: {e}")
            raise LocalizationFailed()
        print(ret)
        pose = ret['cam_from_world'].inverse()
        R = pose.rotation.matrix()
        t = pose.translation
        yaw = np.arctan2(R[0, 2], R[0, 0])  # Yaw is rotation around Y axis
        res = {
            'id': query_name,
            'x': t[0],
            'y': t[2],
            'yaw' : yaw
        }

        with open("result.json", "w") as f:
           json.dump(res, f, indent=4)
       
        return res