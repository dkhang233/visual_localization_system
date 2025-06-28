from pathlib import Path
from ml_server.src.utils.hloc_evaluate.eval_utils import create_reference_sfm

db_list = Path("/home/mpec/slam/visual-positioning/ml_server/Data/hust/lab/db_list.txt")
sfm = Path("/home/mpec/slam/visual-positioning/ml_server/data/lab-add-query-v1/new_sfm")
outputs = Path("/home/mpec/slam/visual-positioning/ml_server/data/lab-add-query-v1/only_query")


create_reference_sfm(sfm, outputs, db_list)
