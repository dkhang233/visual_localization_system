from pathlib import Path
from datetime import date
from fastapi import FastAPI, UploadFile, WebSocket
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from ray import serve
from ray.serve.handle import DeploymentHandle
import time
import json
import uuid
import os
import struct
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from localize_handler import LocalizeHandler
from image_retrival_deployment import ImageRetrival
from features_extractor_deployment import FeaturesExtractor
from features_matcher_deployment import FeaturesMatcher

app = FastAPI()

# CORS middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "https://honestly-becoming-octopus.ngrok-free.app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@serve.deployment(num_replicas=1, ray_actor_options={"num_cpus": 2, "num_gpus": 0})
@serve.ingress(app)
class Ingress:
    def __init__(self, localize_handler: DeploymentHandle):
        self.localize_handler = localize_handler
        self.camera_model = None 
        
    class DeviceRequest(BaseModel):
        device: str

    class CameraRequest(BaseModel):
        focal_length: float
        width: int
        height: int

    # Handle camera intrinsics 
    @app.post("/camera")
    async def receive_camera_info(self, req: CameraRequest):
        try:
            camera_info = {
                "focal_length": req.focal_length,
                "width": req.width,
                "height": req.height,
            }

            self.camera_model = camera_info
            
            return JSONResponse(content={
                "status": "success",
                "message": "Camera info received successfully",
            }, status_code=200)
        except Exception as e:
            return JSONResponse(content={
                "status": "error",
                "message": f"Failed to process camera info: {str(e)}"
            }, status_code=500)
        
    # WebSocket endpoint for real-time localization (1fps)
    @app.websocket("/localize")
    async def localize_stream(self, websocket: WebSocket):
        await websocket.accept()
        print("WebSocket connection established for localization streaming")
        
        try:
            while True:
                # Receive message from client
                message = await websocket.receive()
                
                if message["type"] == "websocket.receive":
                    if "bytes" in message:
                        # Handle binary image data
                        data = message["bytes"]
                        # Extract timestamp (first 8 bytes as little-endian uint64)
                        timestamp = struct.unpack('<Q', data[:8])[0]
                        
                        # Extract image data (remaining bytes)
                        image_data = data[8:]
                        
                        
                        # Save the received image data
                        # Create folder structure
                        # folder_path = os.path.join("data", "stream_images", date.today().strftime("%Y-%m-%d"))
                        # if not os.path.exists(folder_path):
                        #     os.makedirs(folder_path)
                        
                        # Save image with unique filename
                        # image_filename = f"stream_{uuid.uuid4()}.jpg"
                        # image_path = os.path.join(folder_path, image_filename)
                        
                        # with open(image_path, "wb") as f:
                        #     f.write(image_data)
                        
                        # print(f"💾 Saved image to: {image_path}")
                        
                        try:
                            # Process through localization pipeline
                            ret = await self.localize_handler.localize.remote(image_data, self.camera_model)
                            ret["timestamp"] = timestamp

                            # Send result back as JSON
                            response = {
                                "type": "localization_result",
                                "data": ret
                            }
                            await websocket.send_text(json.dumps(response))
                        except Exception as e:
                            error_response = {
                                "type": "localization_error",
                                "error_code": "LOCALIZATION_FAILED",
                                "message": str(e)
                            }
                            await websocket.send_text(json.dumps(error_response))
        except Exception as e:
            print(f"WebSocket error: {e}")
        finally:
            print("WebSocket connection closed")

hloc = Ingress.bind(LocalizeHandler.bind(FeaturesExtractor.bind(), ImageRetrival.bind(), FeaturesMatcher.bind()))

