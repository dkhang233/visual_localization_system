from pathlib import Path
from hloc import extract_features


images = Path("/home/mpec/slam/visual-positioning/ml_server/Data/hust/lab/images")
outputs = Path("/home/mpec/slam/visual-positioning/ml_server/data/lab")
db_list = Path("/home/mpec/slam/visual-positioning/ml_server/Data/hust/lab/db_list.txt")

with db_list.open('r') as f:
        db_list = [line.strip() for line in f.readlines()]

retrieval_conf = extract_features.confs['netvlad'] 
retrieval_path = extract_features.main(retrieval_conf, images, outputs, image_list=db_list)