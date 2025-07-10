import { sendMessage } from "./ws";
import { showNotification } from "./ui";


const video = document.getElementById("camera-feed");

let imageQuality = 0.8; // Default image quality
let id = 0; // Unique ID for each message
let imageCaptureTask = null; // Store the interval ID for image capture task

function initCamera() {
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

            // Wait for video metadata to load
            video.addEventListener('loadedmetadata', () => {
                console.log('Video metadata loaded, starting camera...');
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

                // Wait for video metadata to load
                video.addEventListener('loadedmetadata', () => {
                    console.log('Video metadata loaded, starting camera...');
                    startCamera();
                    showNotification("Đang sử dụng camera trước", 'warning', 2000);
                    resolve();
                }, { once: true });

            }).catch((fallbackErr) => {
                console.error("Không thể truy cập camera", fallbackErr);
                showNotification(`Lỗi camera: ${finalErr.message}`, 'error', 3000);
                reject(finalErr);
            });
        });
    });
}

function startCamera() {
    // Ensure video properties are set correctly
    video.muted = true;
    video.playsInline = true;

    // Start video playback
    const playPromise = video.play();

    if (playPromise !== undefined) {
        playPromise.then(() => {
            setupImageCapture();
        }).catch((err) => {
            console.error("Lỗi khi phát video:", err);
        });
    } else {
        // Older browsers might not return a promise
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
                sendMessage(blob);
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
    setupImageCapture
};
