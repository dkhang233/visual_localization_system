import pycolmap

rec = pycolmap.Reconstruction("/home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-eval/sfm_superpoint+superglue")

print(f"Number of images: {len(rec.images)}")