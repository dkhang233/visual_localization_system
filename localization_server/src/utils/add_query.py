import argparse

from pathlib import Path

import pycolmap

import numpy as np


from third_party.hloc.hloc import extract_features, match_features, reconstruction, visualization, pairs_from_retrieval

from third_party.hloc.hloc.triangulation import (   estimation_and_geometric_verification,

    import_features,

    import_matches)

from third_party.hloc.hloc.reconstruction import import_images, get_image_ids, run_reconstruction

def main(images, outputs, sfm: Path, query_list: Path):

    sfm_pairs = outputs / 'pairs-netvlad.txt'

    database = sfm / "sfm_superpoint+superglue/database.db"

    with query_list.open('r') as f:
        query_list = [line.strip() for line in f.readlines()]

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

    matcher_conf = match_features.confs['superglue']

    retrieval_conf = extract_features.confs['netvlad']  

    feature_path = extract_features.main(feature_conf, images, outputs)

    # feature_path = Path("/home/mpec/slam/hloc/data/pro-corridor-f8/feats-superpoint-n4096-r1024.h5")

    retrieval_path = extract_features.main(retrieval_conf, images, outputs)

    pairs_from_retrieval.main(retrieval_path , sfm_pairs, num_matched=10, query_list=query_list)

    match_path = outputs / 'matches-superpoint+superglue.h5'

    match_path = match_features.main(

    matcher_conf, sfm_pairs, features=feature_path , matches=match_path

    )

    camera_mode: pycolmap.CameraMode = pycolmap.CameraMode.AUTO

    # print('Camera K matrix:')
    # K = np.load('/home/mpec/slam/visual-positioning/ml_server/data/lab-add-query-v1/camera_1_K.npy')
    # print(K)
    # print('Shape:', K.shape)
    # print('\nCamera D coefficients:')
    # D = np.load('data/corrdor-f8-add-query-v5/camera_1_D.npy')
    # print(D)
    # print('Shape:', D.shape)

    # params = [
    # 1027.648293666585, 1015.3705112297577,
    # 949.2137902592766, 1306.6131182172492,
    # -0.1351098897737149, 0.23465208071939653,
    # 0.0033763513229480386, -0.005634904590921291
    # ]
    image_options = pycolmap.ImageReaderOptions()
    image_options.camera_model = "OPENCV"
    # image_options.camera_params = ",".join(str(p) for p in params)

    import_images(images, database, camera_mode, options = image_options, image_list=query_list)

    image_ids = get_image_ids(database)

    filter_image_ids = {k: image_ids[k] for k in query_list}

    import_features(filter_image_ids, database, feature_path)

    import_matches(

        image_ids,

        database,

        sfm_pairs,

        match_path,

        skip_geometric_verification = True,

    )

    estimation_and_geometric_verification(database, sfm_pairs, verbose = True)

if __name__ == "__main__":

    parser = argparse.ArgumentParser()

    parser.add_argument('--images', type=Path, required=True)

    parser.add_argument('--outputs', type=Path, required=True)

    parser.add_argument('--sfm', type=Path, required=True)

    parser.add_argument('--query_list', type=Path, required=True, help='Path to the query list file')

    args = parser.parse_args()

    print(f"Images: {args.images}, Outputs: {args.outputs}, SFM: {args.sfm}, Query List: {args.query_list}")
    main(args.images, args.outputs, args.sfm, args.query_list)

# python -m src.utils.add_query --images /home/mpec/slam/visual-positioning/ml_server/Data/hust/c7/corridor-f8-best/images  --outputs /home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-add-query-v6  --sfm /home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-add-query-v6  --query_list /home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-add-query-v6/invalid_query.txt

# python -m src.utils.add_query --images /home/mpec/slam/visual-positioning/ml_server/Data/hust/lab/images  --outputs /home/mpec/slam/visual-positioning/ml_server/data/lab-add-query-v1  --sfm /home/mpec/slam/visual-positioning/ml_server/data/lab-add-query-v1  --query_list /home/mpec/slam/visual-positioning/ml_server/Data/hust/lab/query_list.txt