# ❗ Do not run this repository, it is being tested ❗



# Visual Positioning System

<div align="center">

<video width="250" controls>
  <source src="assets/demo.mp4" type="video/mp4">
  Your browser does not support the video tag.
</video>

</div>



## Installation

Clone this repository

```
git clone --recursive https://github.com/phamdoantinh/SLAM_POSITIONING.git
cd visual-positioning
```

### Localization Server

Server built based on [HLOC](https://github.com/cvg/Hierarchical-Localization.git)

1. Create environment and install dependencies

    ```bash
    cd localization_server
    python -m venv .venv
    source .venv/bin/activate
    python -m pip install -r third_party/hloc/requirements.txt
    python -m pip install fastapi uvicorn ray["server"]
    ```



2. Re-triangulation image dataset
    - Download image dataset from [here](https://drive.google.com/file/d/1uqrj49PHlt-6hyWEo4bBdThp3REzgNnC/view?usp=sharing) and put it in folder: `localization_server/data/corridor/images/`
    - Re-triangulation

        ```bash
        cd localization_server
        python -m src.utils.retriangulation_model --images data/corridor/images --ref_sfm data/corridor/sfm  --outputs data/corridor/retriangulation
        ```
    - More details, visit [COLMAP](https://demuc.de/colmap/)

3. Run server
    ```bash
    cd localization_server
    python -m src.utils.retriangulation_model --images data/corridor/images --ref_sfm data/corridor/sfm  --outputs data/corridor/retriangulation
    ```

4. Expose to internet using [Ngrok](https://ngrok.com/) (Optional)


### Client

1. Install dependencies

    ```bash
    cd client
    npm install
    ```

2. Run client

    - If you use Ngrok to expose the server to the internet, you have to change the websocket and REST API server address from `localhost:5500` to your Ngrok address in `client/.env.development`

    - Run the client:
        ```bash
        npm run dev
        ```

## Testing

You can choose to use a direct camera or use a source from video





