# ❗ Do not run this repo, it is being tested ❗



# Visual Positioning

<div align="center">

![Demo](assets/demo.gif)

</div>



## Installation

Clone this repository

```
git clone --recursive https://github.com/phamdoantinh/SLAM_POSITIONING.git
cd visual-positioning
```

### Localization Server

1. Create environment and install dependencies

    ```bash
    cd localization_server
    python -m venv .venv
    .\.venv\Scripts\activate
    pip install -r third_party/hloc/requirements.txt
    pip install fastapi uvicorn ray["server"]
    ```



2. Re-triangulation image dataset
    - Download image dataset from [here](https://drive.google.com/file/d/1uqrj49PHlt-6hyWEo4bBdThp3REzgNnC/view?usp=sharing) and put it in folder: `localization_server/data/corridor/images/`
    - Re-triangulation

        ```bash
        cd localization_server
        python -m src.utils.retriangulation_model --images data/corridor/images --ref_sfm data/corridor/sfm  --outputs data/corridor/retriangulation
        ```
    - More details, visit here [COLMAP](https://demuc.de/colmap/)

3. Run server
    ```bash
    cd localization_server
    python -m src.utils.retriangulation_model --images data/corridor/images --ref_sfm data/corridor/sfm  --outputs data/corridor/retriangulation
    ```





