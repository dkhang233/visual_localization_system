import argparse
from pathlib import Path
import logging
from hloc import (
    extract_features,
    localize_sfm,
    logger,
    match_features,
    pairs_from_retrieval,
    pairs_from_covisibility,
    triangulation
)
<<<<<<<< HEAD:ml_server/src/hloc_deploy/evaluate/eval_pipeline.py

from eval_utils import create_query_list_with_intrinsics, evaluate, create_reference_sfm, split_data
========
from  src.utils.hloc_evaluate.eval_utils import create_query_list_with_intrinsics, evaluate, create_reference_sfm, split_data
>>>>>>>> mpec/master:localization_server/src/utils/hloc_evaluate/eval_pipeline.py

import pdb

logging.basicConfig(level=logging.INFO)

def eval_model(images,
    gt_dir,
    outputs,
    results,
    query_list,
    ref_per_query,
    num_covis,
    num_loc
    ):
    gt_model = gt_dir

    outputs.mkdir(exist_ok=True, parents=True)

    sub_gt_model = outputs / "sub_gt_model"
    ref_sfm = outputs / "sfm_superpoint+superglue"
    query_list_with_intrinsics = outputs / "query_list_with_intrinsics.txt"
    sfm_pairs = outputs / f"pairs-db-covis{num_covis}.txt"
    loc_pairs = outputs / f"pairs-query-netvlad{num_loc}.txt"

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

    matcher_conf = match_features.confs["superglue"]
    retrieval_conf = extract_features.confs["netvlad"]

    if query_list is None:
        [ref_list, query_list] = split_data(gt_model, outputs, ref_per_query)
        

    # Create reference model
    create_reference_sfm(gt_model , sub_gt_model , query_list, ext=".bin")

    # Create query list with intrinsics
    create_query_list_with_intrinsics(
        gt_model, query_list_with_intrinsics, query_list, ext=".bin"
    )

    with open(query_list, "r") as f:
        query_seqs = {q.split("/")[0] for q in f.read().rstrip().split("\n")}


    # Extract global descriptors
    global_descriptors = extract_features.main(retrieval_conf, images, outputs)

    # Extract local features
    features = extract_features.main(feature_conf, images, outputs, as_half=True)

    # Ghép cặp cho các ảnh dùng tọa reference model
    pairs_from_covisibility.main(sub_gt_model, sfm_pairs, num_matched=num_covis)

    # Matching features cho các ảnh tạo reference model
    sfm_matches = match_features.main(
        matcher_conf, sfm_pairs, feature_conf["output"], outputs
    )

    # Tạo reference model
    triangulation.main(
        ref_sfm, sub_gt_model, images, sfm_pairs, features, sfm_matches
    )


    # Ghép các cặp ảnh cho các ảnh query
    pairs_from_retrieval.main(
        global_descriptors,
        loc_pairs,
        num_loc,
        db_model=sub_gt_model,
        query_prefix=query_seqs,
        query_list=query_list_with_intrinsics,
    )

    # Matching features cho các ảnh tạo query
    loc_matches = match_features.main(
        matcher_conf, loc_pairs, feature_conf["output"], outputs
    )

    if results is None:
        results = outputs / "result.txt"

    # Localize các ảnh query
    localize_sfm.main(
        ref_sfm,
        query_list_with_intrinsics,
        loc_pairs,
        features,
        loc_matches,
        results,
        covisibility_clustering=False,
        prepend_camera_name=False,
    )

    logger.info(f'Evaluate result')
    evaluate(
        gt_model,
        results,
        ext=".bin"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--images",
        type=Path,
        required=True,
        help="Path to the images directory",
    )
    parser.add_argument(
        "--gt_dir",
        type=Path,
        required=True,
        help="Path to the ground truth directory",
    )
    parser.add_argument(
        "--outputs",
        type=Path,
        required=True,
        help="Path to the outputs directory",
    )
    parser.add_argument(
        "--results",
        type=Path,
        default=None,
        help="Path to the results file, default: outputs/result.txt",
    )
    parser.add_argument("--query_list",
        type=Path,
        default=None,
        help="Path to the query list file",
    )
    parser.add_argument(
        "--ref_per_query",
        type=int,
        default=2,
        help="Number of reference images per query image, default: %(default)s",
    )
    parser.add_argument(
        "--num_covis",
        type=int,
        default=20,
        help="Number of image pairs for SfM, default: %(default)s",
    )
    parser.add_argument(
        "--num_loc",
        type=int,
        default=2,
        help="Number of image pairs for loc, default: %(default)s",
    )
    args = parser.parse_args()
    eval_model(args.images,
        args.gt_dir,
        args.outputs,
        args.results,
        args.query_list,
        args.ref_per_query,
        args.num_covis,
        args.num_loc
    )

# python -m src.utils.hloc_evaluate.eval_pipeline --images /home/mpec/slam/visual-positioning/ml_server/Data/hust/c7/corridor-f8-best/images --gt_dir /home/mpec/slam/visual-positioning/ml_server/Data/hust/c7/corridor-f8-best/sfm  --outputs /home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-eval --query_list /home/mpec/slam/visual-positioning/ml_server/Data/hust/c7/corridor-f8-best/test_list.txt

# python -m src.hloc_deploy.eval_pipeline --images /home/mpec/slam/visual-positioning/ml_server/Data/hust/lab/images --gt_dir /home/mpec/slam/visual-positioning/ml_server/data/lab/sfm_superpoint+superglue  --outputs /home/mpec/slam/visual-positioning/ml_server/data/lab-eval

