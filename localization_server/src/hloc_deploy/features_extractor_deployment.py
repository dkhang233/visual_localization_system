from ray import serve
import torch
from hloc import extractors
from hloc.utils.base_model import dynamic_load
import pdb
from pathlib import Path
import numpy as np
import time
import cv2
from hloc.utils.io import read_image
from hloc.extract_features import resize_image



feature_conf = {
    "output": "feats-superpoint-n4096-r1024",
    "model": {
        "name": "superpoint",
        "nms_radius": 3,
        "max_keypoints": 4096,
    },
    "preprocessing": {
        "grayscale": True,
        "resize_max": 1024,
    },
}

_default_preprocessing_conf = {
    'globs': ['*.jpg', '*.png', '*.jpeg', '*.JPG', '*.PNG'],
    'grayscale': False,
    'resize_max': None,
    'resize_force': False,
    'interpolation': 'cv2_area',  # pil_linear is more accurate but slower
}



@serve.deployment(num_replicas=1, ray_actor_options={"num_cpus": 1, "num_gpus": 0.25}) 
class FeaturesExtractor:
    def __init__(self, conf=feature_conf):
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
                mode = cv2.IMREAD_GRAYSCALE
            else:
                mode = cv2.IMREAD_COLOR

            query_image = cv2.imdecode(np_arr, mode | cv2.IMREAD_IGNORE_ORIENTATION)

            if query_image is None:
                raise ValueError("❌ Cannot decode image")

            if not preprocessing_conf['grayscale'] and len(query_image.shape) == 3:
                query_image = query_image[:, :, ::-1]  # BGR to RGB

            print("✅ Received and decoded image with shape:", query_image.shape)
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

    async def extract(self, query_image):
        # Extract features
        data = self._get_processed_image(query_image, self.conf["preprocessing"])
        with torch.no_grad():
            pred = self.model({"image": data["image"].unsqueeze(0).to(self.device, non_blocking=True)})
        pred = {k: v[0].cpu().numpy() for k, v in pred.items()}

        pred["image_size"] = original_size = data["original_size"].numpy()

        if "keypoints" in pred:
            size = np.array(data["image"].shape[-2:][::-1])
            scales = (original_size / size).astype(np.float32)
            pred["keypoints"] = (pred["keypoints"] + 0.5) * scales[None] - 0.5
            if "scales" in pred:
                pred["scales"] *= scales.mean()
            # add keypoint uncertainties scaled to the original resolution
            uncertainty = getattr(self.model, "detection_noise", 1) * scales.mean()

        for k in pred:
            dt = pred[k].dtype
            if (dt == np.float32) and (dt != np.float16):
                pred[k] = pred[k].astype(np.float16)

        return pred, uncertainty
















    # def _get_processed_image(self, image_path):
    #     # Preprocess the image
    #     preprocessing_conf = {**self._default_preprocessing_conf, **self.conf["preprocessing"]}

    #     if preprocessing_conf["grayscale"]:
    #         mode = cv2.IMREAD_GRAYSCALE
    #     else:
    #         mode = cv2.IMREAD_COLOR

    #     image = read_image(image_path, mode | cv2.IMREAD_IGNORE_ORIENTATION)
    #     if image is None:
    #         raise ValueError(f"Cannot read image {image_path}.")
    #     if not preprocessing_conf["grayscale"] and len(image.shape) == 3:
    #         image = image[:, :, ::-1]  # BGR to RGB

    #     image = image.astype(np.float32)
    #     size = image.shape[:2][::-1]

    #     if preprocessing_conf["resize_max"] and (
    #         preprocessing_conf["resize_force"] or max(size) > preprocessing_conf["resize_max"]
    #     ):
    #         scale = preprocessing_conf["resize_max"] / max(size)
    #         size_new = tuple(int(round(x * scale)) for x in size)
    #         image = extract_features.resize_image(image, size_new, preprocessing_conf["interpolation"])

    #     if preprocessing_conf["grayscale"]:
    #         image = image[None]
    #     else:
    #         image = image.transpose((2, 0, 1))  # HxWxC to CxHxW
    #     image = image / 255.0

    #     data = {
    #         'image': torch.from_numpy(image),
    #         'original_size': torch.from_numpy(np.array(size)),
    #     }
    #     return data