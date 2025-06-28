import sys
from pathlib import Path
import os
import uuid
import httpx
from datetime import date
from fastapi import FastAPI, UploadFile, WebSocket
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from ray import serve
from ray.serve.handle import DeploymentHandle
import time
import json
import base64
from io import BytesIO
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from localize_handler import LocalizeHandler
from image_retrival_deployment import ImageRetrival
from features_extractor_deployment import FeaturesExtractor
from features_matcher_deployment import FeaturesMatcher
from exception_handler import (
    register_exception_handlers, 
    CameraInfoError, 
    DeviceInfoError, 
    WebSocketError,
    ImageProcessingError,
    LocalizationFailed
)




app = FastAPI()

# ✅ Cấu hình CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "https://honestly-becoming-octopus.ngrok-free.app"],  # ✅ frontend domain
    allow_credentials=True,
    allow_methods=["*"],  # hoặc ["POST", "GET"] nếu bạn muốn cụ thể
    allow_headers=["*"],
)

# ✅ Register exception handlers
register_exception_handlers(app)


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

    @app.post("/camera")
    async def receive_camera_info(self, req: CameraRequest):
        """
        Xử lý thông tin camera được gửi từ client
        """
        try:
            camera_info = {
                "focal_length": req.focal_length,
                "width": req.width,
                "height": req.height,
            }

            # Lưu thông tin camera vào biến instance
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
    @app.websocket("/localize_stream")
    async def localize_stream(self, websocket: WebSocket):
        await websocket.accept()
        print("WebSocket connection established for localization streaming")
        
        try:
            while True:
                # Receive message from client
                message = await websocket.receive()
                
                if message["type"] == "websocket.receive":
                    if "text" in message:
                        # Handle JSON message
                        try:
                            data = json.loads(message["text"])
                            print(f"📥 Received JSON message: {data}")
                            
                            # Handle different types of JSON messages
                            if data.get("type") == "ping":
                                await websocket.send_text(json.dumps({"type": "pong"}))
                                continue
                            elif data.get("type") == "config":
                                # Handle configuration messages
                                print(f"📋 Configuration received: {data}")
                                continue
                                
                        except json.JSONDecodeError:
                            print("❌ Invalid JSON received")
                            continue
                            
                    elif "bytes" in message:
                        # Handle binary image data
                        image_data = message["bytes"]
                        print(f"📥 Received image data: {len(image_data)} bytes")
                        
                        # Save the received image data
                        # Create folder structure
                        folder_path = os.path.join("data", "stream_images", date.today().strftime("%Y-%m-%d"))
                        if not os.path.exists(folder_path):
                            os.makedirs(folder_path)
                        
                        # Save image with unique filename
                        image_filename = f"stream_{uuid.uuid4()}.jpg"
                        image_path = os.path.join(folder_path, image_filename)
                        
                        with open(image_path, "wb") as f:
                            f.write(image_data)
                        
                        print(f"💾 Saved image to: {image_path}")
                        
                        try:
                            start_time = time.perf_counter()
                            # Process through localization pipeline
                            ret = await self.localize_handler.localize.remote(image_data, self.camera_model)
                            print(f"✅ All processed image - Time: {round(time.perf_counter() - start_time, 3)}s")
                            # Send result back as JSON
                            response = {
                                "type": "localization_result",
                                "data": ret,
                                "timestamp": time.time()
                            }
                            await websocket.send_text(json.dumps(response))
                        except LocalizationFailed as e:
                            error_response = {
                                "type": "localization_error",
                                "error_code": "LOCALIZATION_FAILED",
                                "message": str(e),
                                "timestamp": time.time()
                            }
                            await websocket.send_text(json.dumps(error_response))
                            print(f"❌ Localization failed: {e}")
                        except ImageProcessingError as e:
                            error_response = {
                                "type": "image_processing_error", 
                                "error_code": "IMAGE_PROCESSING_ERROR",
                                "message": str(e),
                                "timestamp": time.time()
                            }
                            await websocket.send_text(json.dumps(error_response))
                            print(f"❌ Image processing error: {e}")
                        except Exception as e:
                            error_response = {
                                "type": "error",
                                "error_code": "INTERNAL_ERROR",
                                "message": "An internal error occurred during processing",
                                "timestamp": time.time()
                            }
                            await websocket.send_text(json.dumps(error_response))
                            print(f"❌ Unexpected error processing image: {e}")
                        
        except Exception as e:
            print(f"WebSocket error: {e}")
        finally:
            print("WebSocket connection closed")


    @app.post("/debug")
    async def debug(self, bug: str):
            # Simulate some debug processing
            print(f"Debugging issue: {bug}")
            # response = {
            #     "status": "success",
            #     "message": f"Debugging completed for issue: {bug}"
            # }
            # return JSONResponse(content=response, status_code=200)

    @app.post("/localize")
    async def localize(self, image: UploadFile) -> JSONResponse:
        start_time = time.perf_counter()
        ret = await self.localize_handler.localize.remote(image)
        res = JSONResponse(content=ret, status_code=200)
        end_time = time.perf_counter()   
        print(f"Time taken for localize: {end_time - start_time} seconds")
        return res

hloc = Ingress.bind(LocalizeHandler.bind(FeaturesExtractor.bind(), ImageRetrival.bind(), FeaturesMatcher.bind()))

