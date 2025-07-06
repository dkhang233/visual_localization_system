from ray import serve
import torch
import pdb
from pathlib import Path
import numpy as np
import h5py
import time
import cv2
from hloc.extract_features import resize_image
from hloc.utils.io import read_image
from hloc import extract_features, extractors
from hloc.utils.base_model import dynamic_load

retrieval_conf = extract_features.confs["netvlad"]
_default_preprocessing_conf = {
    'globs': ['*.jpg', '*.png', '*.jpeg', '*.JPG', '*.PNG'],
    'grayscale': False,
    'resize_max': None,
    'resize_force': False,
    'interpolation': 'cv2_area',  # pil_linear is more accurate but slower
}


@serve.deployment(num_replicas=1, ray_actor_options={"num_cpus": 1, "num_gpus": 0.25}) 
class ImageRetrival:
    def __init__(self, conf=retrieval_conf):
        self.conf = conf
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        Model = dynamic_load(extractors, self.conf["model"]["name"])
        self.model = Model(self.conf["model"]).eval().to(self.device)

    def _get_processed_image(self, query_image, preprocessing_conf):
        preprocessing_conf = {**_default_preprocessing_conf, **preprocessing_conf}

        try:
            # Chuyển bytes về numpy array
            np_arr = np.frombuffer(query_image, np.uint8)

            # Đọc ảnh từ mảng byte (giống như imread nhưng từ RAM)
            if preprocessing_conf['grayscale']:
                query_image = cv2.imdecode(np_arr, cv2.IMREAD_GRAYSCALE)
            else:
                query_image = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

            if query_image is None:
                raise ValueError("❌ Cannot decode image")

            # BGR to RGB
            query_image = query_image[:, :, ::-1]
            # Sau đó có thể dùng img để hiển thị, lưu, hoặc xử lý...
        except Exception as e:
            print("❌ Error decoding image:", e)
            raise Exception(f"Cannot decode image: {e}")

        image = query_image.astype(np.float32)
        size = image.shape[:2][::-1]

        if preprocessing_conf['resize_max'] and (preprocessing_conf['resize_force']
                                    or max(size) > preprocessing_conf['resize_max']):
            scale = preprocessing_conf['resize_max'] / max(size)
            size_new = tuple(int(round(x*scale)) for x in size)
            image = resize_image(image, size_new, preprocessing_conf['interpolation'])

        if preprocessing_conf['grayscale']:
            image = image[None]
        else:
            image = image.transpose((2, 0, 1))  # HxWxC to CxHxW
        image = image / 255.

        data = {
            'image': torch.from_numpy(image),
            'original_size': torch.from_numpy(np.array(size)),
        }
        return data

    async def extract(self, query_image) -> Path:
         # Extract features
        data = self._get_processed_image(query_image, self.conf["preprocessing"])
        with torch.no_grad():
            pred = self.model({"image": data["image"].unsqueeze(0).to(self.device, non_blocking=True)})
        pred = {k: v[0].cpu().numpy() for k, v in pred.items()}

        pred["image_size"] = data["original_size"].numpy()

        for k in pred:
            dt = pred[k].dtype
            if (dt == np.float32) and (dt != np.float16):
                pred[k] = pred[k].astype(np.float16)
                
        return pred