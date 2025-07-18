import { sendMessage } from "./ws";
import { showNotification } from "./ui";


const video = document.getElementById("camera-feed");

let imageQuality = 0.8; // Default image quality
let id = 0; // Unique ID for each message
let imageCaptureTask = null; // Store the interval ID for image capture task
let isVideoFile = false; // Track if using video file vs camera

// Function to show camera popup
function showCameraPopup() {
    const cameraPopup = document.getElementById('camera-popup');
    cameraPopup.style.display = 'block';
}

function initCamera() {
    // Cleanup any existing video resources
    cleanupVideoResources();

    // Ensure video element has required attributes
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;

    // Try to get rear camera first, fallback to front camera if not available
    return new Promise((resolve, reject) => {
        navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { exact: "environment" }
            },
            audio: false
        }).then((stream) => {
            video.srcObject = stream;
            isVideoFile = false;

            // Wait for video metadata to load
            video.addEventListener('loadedmetadata', () => {
                console.log('Video metadata loaded, starting camera...');
                showCameraPopup();
                startCamera();
                showNotification("Camera sau đã sẵn sàng", 'success', 1500);
                resolve();
            }, { once: true });

        }).catch((err) => {
            console.warn("Không thể truy cập camera", err);

            // Fallback to front camera
            navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: "user"
                },
                audio: false
            }).then((stream) => {
                console.log('Front camera accessed successfully');
                video.srcObject = stream;
                isVideoFile = false;

                // Wait for video metadata to load
                video.addEventListener('loadedmetadata', () => {
                    console.log('Video metadata loaded, starting camera...');
                    showCameraPopup();
                    startCamera();
                    showNotification("Đang sử dụng camera trước", 'warning', 2000);
                    resolve();
                }, { once: true });

            }).catch((fallbackErr) => {
                console.error("Không thể truy cập camera", fallbackErr);
                showNotification(`Lỗi camera: ${fallbackErr.message}`, 'error', 3000);
                reject(fallbackErr);
            });
        });
    });
}

// Initialize video file source
function initVideoFile(videoFile) {
    return new Promise((resolve, reject) => {
        // Cleanup any existing resources
        cleanupVideoResources();
        // Create object URL for the video file
        const videoURL = URL.createObjectURL(videoFile);
        console.log('Created video URL:', videoURL);

        // Set video properties for file playback
        video.src = videoURL;
        video.srcObject = null; // Clear any camera stream
        video.controls = true; // Show controls for video file
        video.loop = true; // Loop the video
        video.muted = true;
        video.playsInline = true;
        isVideoFile = true;

        // Show the camera popup
        showCameraPopup();

        // Wait for video to load
        video.addEventListener('loadeddata', () => {
            console.log('Video file loaded successfully');
            startCamera(); // Use same function to start processing
            showNotification("Video đã được tải thành công", 'success', 1500);
            resolve();
        }, { once: true });

        video.addEventListener('error', (e) => {
            console.error('Error loading video file:', e);
            showNotification('Không thể tải video. Vui lòng thử file khác.', 'error', 3000);
            // Clean up URL on error
            URL.revokeObjectURL(videoURL);
            reject(e);
        });

        // Clean up the object URL when video is no longer needed
        // We'll do this when the component unmounts or user switches source
        // For now, store the URL to clean up later if needed
        video.dataset.videoURL = videoURL;
    });
}

// Function to cleanup video resources
function cleanupVideoResources() {
    if (video.dataset.videoURL) {
        console.log('Cleaning up video URL:', video.dataset.videoURL);
        URL.revokeObjectURL(video.dataset.videoURL);
        delete video.dataset.videoURL;
        console.log('Video URL cleaned up');
    }

    // Stop any existing capture task
    if (imageCaptureTask) {
        clearInterval(imageCaptureTask);
        imageCaptureTask = null;
        console.log('Image capture task stopped');
    }
}

// Start camera or video file playback
function startCamera() {
    // Ensure video properties are set correctly
    video.muted = true;
    video.playsInline = true;

    // Start video playback
    const playPromise = video.play();
    console.log('Starting camera playback...');
    if (playPromise !== undefined) {
        playPromise.then(() => {
            setupImageCapture();
        }).catch((err) => {
            console.error("Lỗi khi phát video:", err);
        });
    } else {
        setupImageCapture();
    }
}


// Start capturing images and sending them to the server
function setupImageCapture() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    imageCaptureTask = setInterval(() => {
        // Check if video is actually playing
        if (video.videoWidth === 0 || video.videoHeight === 0) {
            return;
        }

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(blob => {
            if (blob) {
                sendMessage(blob, Date.now()); // Send image with timestamp
                if (blob.size > 200 * 1024) { // Check if image size exceeds 200KB
                    imageQuality = 200 * 1024 / blob.size; // Adjust quality to fit size limit
                }
            }
        }, 'image/jpeg', imageQuality);
        id++;
    }, 500); // Capture every 500ms
}

export {
    initCamera,
    startCamera,
    setupImageCapture,
    initVideoFile,
    cleanupVideoResources
};

// Cleanup when page unloads
window.addEventListener('beforeunload', () => {
    cleanupVideoResources();
});
