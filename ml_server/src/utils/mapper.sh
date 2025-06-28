#!/usr/bin/env bash

colmap mapper \
    --database_path /home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-add-query-v6/sfm_superpoint+superglue/database.db \
    --image_path /home/mpec/slam/visual-positioning/ml_server/Data/hust/c7/corridor-f8-best/images \
    --input_path  /home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-add-query-v6/sfm_superpoint+superglue \
    --output_path /home/mpec/slam/visual-positioning/ml_server/data/corridor-f8-add-query-v6/new_sfm


colmap mapper \
    --database_path /home/mpec/slam/visual-positioning/ml_server/data/lab-add-query-v1/sfm_superpoint+superglue/database.db \
    --image_path /home/mpec/slam/visual-positioning/ml_server/Data/hust/lab/images \
    --input_path  /home/mpec/slam/visual-positioning/ml_server/data/lab-add-query-v1/sfm_superpoint+superglue \
    --output_path /home/mpec/slam/visual-positioning/ml_server/data/lab-add-query-v1/new_sfm


find /home/mpec/slam/visual-positioning/ml_server/Data/hust/lab/images -name "frame_00*.jpg" | sort | awk -F'frame_00' '{if($2 <  748) print}' | tee /home/mpec/slam/visual-positioning/ml_server/Data/hust/lab/db_list.txt