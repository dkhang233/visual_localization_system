"""
Global Exception Handler for Visual Positioning Application
Handles all types of exceptions and returns appropriate error responses to clients
"""

from fastapi import Request, HTTPException
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
import logging
import traceback
from typing import Any, Dict
import time

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Custom Application Exceptions
class BaseApplicationException(Exception):
    """Base exception class for application-specific errors"""
    def __init__(self, message: str, error_code: str = None, status_code: int = 500):
        self.message = message
        self.error_code = error_code or self.__class__.__name__
        self.status_code = status_code
        self.timestamp = time.time()
        super().__init__(self.message)

class LocalizationFailed(BaseApplicationException):
    """Raised when localization process fails"""
    def __init__(self, message: str = "Localization failed"):
        super().__init__(message, "LOCALIZATION_FAILED", 400)

class ImageProcessingError(BaseApplicationException):
    """Raised when image processing fails"""
    def __init__(self, message: str = "Image processing failed"):
        super().__init__(message, "IMAGE_PROCESSING_ERROR", 400)

class FeatureExtractionError(BaseApplicationException):
    """Raised when feature extraction fails"""
    def __init__(self, message: str = "Feature extraction failed"):
        super().__init__(message, "FEATURE_EXTRACTION_ERROR", 500)

class FeatureMatchingError(BaseApplicationException):
    """Raised when feature matching fails"""
    def __init__(self, message: str = "Feature matching failed"):
        super().__init__(message, "FEATURE_MATCHING_ERROR", 500)

class ImageRetrievalError(BaseApplicationException):
    """Raised when image retrieval fails"""
    def __init__(self, message: str = "Image retrieval failed"):
        super().__init__(message, "IMAGE_RETRIEVAL_ERROR", 500)

class DeviceInfoError(BaseApplicationException):
    """Raised when device info retrieval fails"""
    def __init__(self, message: str = "Device information retrieval failed"):
        super().__init__(message, "DEVICE_INFO_ERROR", 400)

class CameraInfoError(BaseApplicationException):
    """Raised when camera info processing fails"""
    def __init__(self, message: str = "Camera information processing failed"):
        super().__init__(message, "CAMERA_INFO_ERROR", 400)

class ModelLoadError(BaseApplicationException):
    """Raised when ML model loading fails"""
    def __init__(self, message: str = "Model loading failed"):
        super().__init__(message, "MODEL_LOAD_ERROR", 500)

class DatabaseError(BaseApplicationException):
    """Raised when database operations fail"""
    def __init__(self, message: str = "Database operation failed"):
        super().__init__(message, "DATABASE_ERROR", 500)

class FileNotFoundError(BaseApplicationException):
    """Raised when required files are not found"""
    def __init__(self, message: str = "Required file not found"):
        super().__init__(message, "FILE_NOT_FOUND", 404)

class WebSocketError(BaseApplicationException):
    """Raised when WebSocket operations fail"""
    def __init__(self, message: str = "WebSocket operation failed"):
        super().__init__(message, "WEBSOCKET_ERROR", 500)

class InsufficientDataError(BaseApplicationException):
    """Raised when insufficient data for processing"""
    def __init__(self, message: str = "Insufficient data for processing"):
        super().__init__(message, "INSUFFICIENT_DATA", 400)

# Error response formatter
def format_error_response(
    error_code: str,
    message: str,
    status_code: int = 500,
    details: Dict[str, Any] = None
) -> Dict[str, Any]:
    """Format error response in a consistent structure"""
    response = {
        "error": True,
        "error_code": error_code,
        "message": message,
        "status_code": status_code,
        "timestamp": time.time()
    }
    
    if details:
        response["details"] = details
    
    return response

# Exception Handlers
async def application_exception_handler(request: Request, exc: BaseApplicationException):
    """Handle custom application exceptions"""
    logger.error(f"Application Exception: {exc.error_code} - {exc.message}")
    
    return JSONResponse(
        status_code=exc.status_code,
        content=format_error_response(
            error_code=exc.error_code,
            message=exc.message,
            status_code=exc.status_code
        )
    )

async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Handle request validation errors"""
    logger.error(f"Validation Error: {exc.errors()}")
    
    return JSONResponse(
        status_code=422,
        content=format_error_response(
            error_code="VALIDATION_ERROR",
            message="Request validation failed",
            status_code=422,
            details={
                "validation_errors": exc.errors(),
                "body": exc.body if hasattr(exc, 'body') else None
            }
        )
    )

async def http_exception_handler(request: Request, exc: HTTPException):
    """Handle HTTP exceptions"""
    logger.error(f"HTTP Exception: {exc.status_code} - {exc.detail}")
    
    return JSONResponse(
        status_code=exc.status_code,
        content=format_error_response(
            error_code="HTTP_ERROR",
            message=exc.detail,
            status_code=exc.status_code
        )
    )

async def starlette_exception_handler(request: Request, exc: StarletteHTTPException):
    """Handle Starlette HTTP exceptions"""
    logger.error(f"Starlette HTTP Exception: {exc.status_code} - {exc.detail}")
    
    return JSONResponse(
        status_code=exc.status_code,
        content=format_error_response(
            error_code="HTTP_ERROR",
            message=exc.detail,
            status_code=exc.status_code
        )
    )

async def general_exception_handler(request: Request, exc: Exception):
    """Handle all other unhandled exceptions"""
    logger.error(f"Unhandled Exception: {type(exc).__name__} - {str(exc)}")
    logger.error(f"Traceback: {traceback.format_exc()}")
    
    # Don't expose internal error details in production
    return JSONResponse(
        status_code=500,
        content=format_error_response(
            error_code="INTERNAL_SERVER_ERROR",
            message="An internal server error occurred",
            status_code=500,
            details={
                "exception_type": type(exc).__name__,
                "exception_message": str(exc)
            }
        )
    )

# Helper function to register all exception handlers
def register_exception_handlers(app):
    """Register all exception handlers with FastAPI app"""
    app.add_exception_handler(BaseApplicationException, application_exception_handler)
    app.add_exception_handler(RequestValidationError, validation_exception_handler)
    app.add_exception_handler(HTTPException, http_exception_handler)
    app.add_exception_handler(StarletteHTTPException, starlette_exception_handler)
    app.add_exception_handler(Exception, general_exception_handler)
    
    logger.info("All exception handlers registered successfully")

