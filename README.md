# Visual Positioning System

<div align="center">

<video width="250" controls>
  <source src="assets/demo.mp4" type="video/mp4">
  Your browser does not support the video tag.
</video>

</div>



## Installation

Clone this repository:

```
git clone --recursive https://github.com/phamdoantinh/SLAM_POSITIONING.git
cd SLAM_POSITIONING
```

### Localization Server

This server is built based on [HLOC](https://github.com/cvg/Hierarchical-Localization.git)

1. Create environment and install dependencies
    - Install Python 3.9
    - Run the following commands:
    ```bash
    cd localization_server
    python -m venv .venv
    source .venv/bin/activate
    cd third_party/hloc 
    python -m pip install -e .
    python -m pip install fastapi uvicorn ray[serve] pycolmap==0.6.0
    cd ../../
    ```



2. Re-triangulate the image dataset
    - Download the image dataset from [here](https://drive.google.com/file/d/1uqrj49PHlt-6hyWEo4bBdThp3REzgNnC/view?usp=sharing) and place it in the folder: `localization_server/data/corridor/images/`
    - Run re-triangulation:

        ```bash
        python src/utils/retriangulation_model.py --images data/corridor/images --ref_sfm data/corridor/sfm  --outputs data/corridor/retriangulation
        ```
    - For more details, visit [COLMAP](https://demuc.de/colmap/)

3. Run the server:
    ```bash
    cd src/hloc_deploy
    serve run hloc_deploy:hloc
    ```

4. Expose to the internet using [Ngrok](https://ngrok.com/) (Optional)


### Client

1. Install dependencies:

    ```bash
    cd client
    npm install
    ```

2. Run the client:

    - If you use Ngrok to expose the server to the internet, you need to change the websocket and REST API server address from `127.0.0.1:8000` to your Ngrok address in `client/.env.development`

    - Run the client:
        ```bash
        npm run dev
        ```

## Testing

You can choose to use either a direct camera or a video source for testing.

1. If you use a video source for testing, you can download a test video from [here](https://drive.google.com/drive/folders/1GCnerhuARUuaCxlSzJzx-ilAfGbZV5ng?usp=sharing)

2. If you use a direct camera, you need to upload an image captured from your camera so that our system can extract information about your camera to accurately estimate your position





