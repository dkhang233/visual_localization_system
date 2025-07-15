import sys
from pathlib import Path

# Add the parent directory to Python path
current_dir = Path(__file__).parent
project_root = current_dir.parent.parent  # Go up to localization_server/
sys.path.insert(0, str(project_root))
sys.path.insert(0, str(project_root / "third_party/hloc"))

import argparse
import logging
from hloc  import (
    extract_features,
    match_features,
    pairs_from_covisibility,
    triangulation
)

logging.basicConfig(level=logging.INFO)

def main(images,
    ref_sfm,
    outputs,
    num_covis,
    ):
    outputs.mkdir(exist_ok=True, parents=True)
    sfm = outputs / "sfm_superpoint+superglue"
    sfm_pairs = outputs / f"pairs-db-covis{num_covis}.txt"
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
    retrieval_conf = extract_features.confs['netvlad'] 
    matcher_conf = match_features.confs["superglue"]


    # Extract local features
    features = extract_features.main(feature_conf, images, outputs, as_half=True)

    # Extract global features
    retrieval_path = extract_features.main(retrieval_conf, images, outputs)

    # Pairs from covisibility
    pairs_from_covisibility.main(ref_sfm, sfm_pairs, num_matched=num_covis)

    # Matching features
    sfm_matches = match_features.main(
        matcher_conf, sfm_pairs, feature_conf["output"], outputs
    )

    # Re-triangulation
    triangulation.main(
        sfm, ref_sfm, images, sfm_pairs, features, sfm_matches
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
        "--ref_sfm",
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
        "--num_covis",
        type=int,
        default=20,
        help="Number of image pairs for SfM, default: %(default)s",
    )
    args = parser.parse_args()
    main(args.images,
        args.ref_sfm,
        args.outputs,
        args.num_covis,
    )
