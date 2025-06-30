import { sendMessage } from "./ws";
import { showNotification } from "./ui";


const IMAGE_QUALITY = 0.7; // Chất lượng hình ảnh (0.0 - 1.0)
const video = document.getElementById("camera-feed");

let id = 0; // Unique ID for each message

// Sensor data storage
let sensorData = {
    acceleration: { x: 0, y: 0, z: 0 },
    orientation: { alpha: 0, beta: 0, gamma: 0 },
    lastUpdateTime: 0,
    velocity: { x: 0, y: 0 },
    position: { x: 0, z: 0 },
    heading: 0
};

// Position tracking
let positionData = {
    lastServerPosition: { x: 0, z: 0, yaw: 0 },
    lastSensorPosition: { x: 0, z: 0 },
    lastImageTime: 0,
    isFirstPosition: true
};

// Configuration
const SENSOR_CONFIG = {
    POSITION_THRESHOLD: 1.0, // Ngưỡng sai lệch vị trí (mét)
    ANGLE_THRESHOLD: 15, // Ngưỡng sai lệch góc (độ)
    VELOCITY_DECAY: 0.95, // Hệ số giảm vận tốc
    GRAVITY_FILTER: 0.8 // Bộ lọc trọng lực
};


function initSensors() {
    // Initialize accelerometer
    initAccelerometer();

    // Initialize gyroscope
    initGyroscope();

    // Initialize compass
    // initCompass();
}

function initCamera() {
    console.log('📷 Initializing camera...');

    // return new Promise((resolve) => {
    //     // Sử dụng video từ file thay vì camera thật
    //     video.src = "static/corridor.mp4";
    //     video.muted = true;
    //     video.loop = true;

    //     // Wait for video to be ready then start camera
    //     video.addEventListener('loadeddata', () => {
    //         startCamera();
    //         resolve();
    //     }, { once: true });

    //     // Start loading the video
    //     video.load();
    // });

    // Ensure video element has required attributes
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;

    // Try to get rear camera first, fallback to front camera if not available
    return new Promise((resolve, reject) => {
        console.log('📱 Trying to access rear camera...');

        navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { exact: "environment" },
                // width: { ideal: 1280 },
                // height: { ideal: 720 }
            },
            audio: false
        }).then((stream) => {
            console.log('✅ Rear camera accessed successfully');
            video.srcObject = stream;

            // Wait for video metadata to load
            video.addEventListener('loadedmetadata', () => {
                console.log('📹 Video metadata loaded, starting camera...');
                startCamera();
                showNotification("Camera sau đã sẵn sàng", 'success', 1500);
                resolve();
            }, { once: true });

        }).catch((err) => {
            console.warn("❌ Không thể truy cập camera sau, thử camera trước:", err);

            // Fallback to front camera
            navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: "user",
                    // width: { ideal: 1280 },
                    // height: { ideal: 720 }
                },
                audio: false
            }).then((stream) => {
                console.log('✅ Front camera accessed successfully');
                video.srcObject = stream;

                // Wait for video metadata to load
                video.addEventListener('loadedmetadata', () => {
                    console.log('📹 Video metadata loaded, starting camera...');
                    startCamera();
                    showNotification("Đang sử dụng camera trước", 'warning', 2000);
                    resolve();
                }, { once: true });

            }).catch((fallbackErr) => {
                console.error("❌ Không thể truy cập camera trước, thử constraints cơ bản:", fallbackErr);

                // Try with basic video constraints
                navigator.mediaDevices.getUserMedia({
                    video: {
                        // width: { ideal: 1280 },
                        // height: { ideal: 720 }
                    },
                    audio: false
                }).then((stream) => {
                    console.log('✅ Basic camera accessed successfully');
                    video.srcObject = stream;

                    // Wait for video metadata to load
                    video.addEventListener('loadedmetadata', () => {
                        console.log('📹 Video metadata loaded, starting camera...');
                        startCamera();
                        showNotification("Camera đã sẵn sàng", 'success', 1500);
                        resolve();
                    }, { once: true });

                }).catch((finalErr) => {
                    console.error("🔥 Không thể truy cập bất kỳ camera nào:", finalErr);
                    showNotification(`Lỗi camera: ${finalErr.message}`, 'error', 3000);
                    reject(finalErr);
                });
            });
        });
    });
}

function startCamera() {
    console.log('🎬 Starting camera playback...');

    // Ensure video properties are set correctly
    video.muted = true;
    video.playsInline = true;

    // Start video playback
    const playPromise = video.play();

    if (playPromise !== undefined) {
        playPromise.then(() => {
            console.log('✅ Video playback started successfully');
            setupImageCapture();
        }).catch((err) => {
            console.error("❌ Lỗi khi phát video:", err);

            // Try again after a short delay
            // setTimeout(() => {
            //     console.log('🔄 Retrying video playback...');
            //     video.play().then(() => {
            //         console.log('✅ Video playback retry successful');
            //         setupImageCapture();
            //     }).catch(retryErr => {
            //         console.error('🔥 Video playback retry failed:', retryErr);
            //     });
            // }, 500);
        });
    } else {
        // Older browsers might not return a promise
        setupImageCapture();
    }
}

function setupImageCapture() {
    console.log('📸 Setting up image capture...');

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    let task = setInterval(() => {
        // Check if video is actually playing
        if (video.videoWidth === 0 || video.videoHeight === 0) {
            console.warn('⚠️ Video dimensions not available yet');
            return;
        }

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Tính toán vị trí dự đoán từ sensor trước khi gửi ảnh
        const currentTime = Date.now();
        if (!positionData.isFirstPosition) {
            updateSensorPosition(currentTime);
        }

        canvas.toBlob(blob => {
            if (blob) {
                sendMessage(blob);

                // Lưu thời gian gửi ảnh
                positionData.lastImageTime = currentTime;
                console.log(`📤 Sent image with ID: ${id}, Predicted position:`, positionData.lastSensorPosition);
            } else {
                console.warn('⚠️ Failed to create image blob');
            }
        }, 'image/jpeg', IMAGE_QUALITY);

        id++;
    }, 1000);
}

function initAccelerometer() {
    if ('DeviceMotionEvent' in window) {
        // Request permission for iOS 13+
        if (typeof DeviceMotionEvent.requestPermission === 'function') {
            DeviceMotionEvent.requestPermission()
                .then(response => {
                    if (response === 'granted') {
                        startAccelerometer();
                    }
                })
                .catch(err => {
                    console.error('Permission request failed:', err);
                });
        } else {
            // Android or older iOS
            startAccelerometer();
        }
    }
}

function startAccelerometer() {
    const accelX = document.getElementById('accel-x');
    const accelY = document.getElementById('accel-y');
    const accelZ = document.getElementById('accel-z');

    // Bộ lọc trọng lực
    let gravity = { x: 0, y: 0, z: 0 };

    window.addEventListener('devicemotion', (event) => {
        if (event.acceleration) {
            const currentTime = Date.now();
            const rawAccel = {
                x: event.acceleration.x || 0,
                y: event.acceleration.y || 0,
                z: event.acceleration.z || 0
            };

            // Áp dụng bộ lọc low-pass để tách trọng lực
            gravity.x = SENSOR_CONFIG.GRAVITY_FILTER * gravity.x + (1 - SENSOR_CONFIG.GRAVITY_FILTER) * rawAccel.x;
            gravity.y = SENSOR_CONFIG.GRAVITY_FILTER * gravity.y + (1 - SENSOR_CONFIG.GRAVITY_FILTER) * rawAccel.y;
            gravity.z = SENSOR_CONFIG.GRAVITY_FILTER * gravity.z + (1 - SENSOR_CONFIG.GRAVITY_FILTER) * rawAccel.z;

            // Loại bỏ trọng lực để có gia tốc thực
            const linearAccel = {
                x: rawAccel.x - gravity.x,
                y: rawAccel.y - gravity.y,
                z: rawAccel.z - gravity.z
            };

            // Cập nhật dữ liệu sensor (chuyển đổi tọa độ thiết bị sang tọa độ thế giới)
            const heading = sensorData.heading * Math.PI / 180; // Chuyển sang radian
            sensorData.acceleration = {
                x: linearAccel.x * Math.cos(heading) - linearAccel.y * Math.sin(heading),
                y: linearAccel.x * Math.sin(heading) + linearAccel.y * Math.cos(heading),
                z: linearAccel.z
            };
            sensorData.lastUpdateTime = currentTime;

            // Hiển thị giá trị
            accelX.textContent = rawAccel.x.toFixed(2);
            accelY.textContent = rawAccel.y.toFixed(2);
            accelZ.textContent = rawAccel.z.toFixed(2);
        }
    });
}

function initGyroscope() {
    if ('DeviceOrientationEvent' in window) {
        // Request permission for iOS 13+
        if (typeof DeviceOrientationEvent.requestPermission === 'function') {
            DeviceOrientationEvent.requestPermission()
                .then(response => {
                    if (response === 'granted') {
                        startGyroscope();
                    }
                })
                .catch(err => {
                    console.error('Gyroscope permission request failed:', err);
                });
        } else {
            // Android or older iOS
            startGyroscope();
        }
    }
}

function startGyroscope() {
    const gyroAlpha = document.getElementById('gyro-alpha');
    const gyroBeta = document.getElementById('gyro-beta');
    const gyroGamma = document.getElementById('gyro-gamma');

    window.addEventListener('deviceorientation', (event) => {
        // alpha: rotation around z-axis (0-360°)
        // beta: rotation around x-axis (-180 to 180°)  
        // gamma: rotation around y-axis (-90 to 90°)

        const alpha = event.alpha || 0;
        const beta = event.beta || 0;
        const gamma = event.gamma || 0;

        // Cập nhật dữ liệu orientation và heading
        sensorData.orientation = { alpha, beta, gamma };
        sensorData.heading = alpha; // Sử dụng alpha làm heading chính

        gyroAlpha.textContent = Math.round(alpha) + '°';
        gyroBeta.textContent = Math.round(beta) + '°';
        gyroGamma.textContent = Math.round(gamma) + '°';
    });
}

// function initCompass() {
//     if ('DeviceOrientationEvent' in window) {
//         // Request permission for iOS 13+
//         if (typeof DeviceOrientationEvent.requestPermission === 'function') {
//             DeviceOrientationEvent.requestPermission()
//                 .then(response => {
//                     if (response === 'granted') {
//                         startCompass();
//                     }
//                 })
//                 .catch(err => {
//                     console.error('Compass permission request failed:', err);
//                 });
//         } else {
//             // Android or older iOS
//             startCompass();
//         }
//     }
// }

// function startCompass() {
//     const compassHeading = document.getElementById('compass-heading');
//     const compassDirection = document.getElementById('compass-direction');

//     window.addEventListener('deviceorientationabsolute', (event) => {
//         if (event.alpha !== null) {
//             // Convert to compass heading (0° = North, 90° = East, etc.)
//             let heading = 360 - event.alpha;
//             if (heading >= 360) heading -= 360;

//             compassHeading.textContent = Math.round(heading) + '°';

//             // Show cardinal direction
//             const directions = ['Bắc', 'Đông bắc', 'Đông', 'Đông nam', 'Nam', 'Tây nam', 'Tây', 'Tây bắc'];
//             const directionIndex = Math.round(heading / 45) % 8;
//             compassDirection.textContent = directions[directionIndex];
//         }
//     });

//     // Fallback for devices without absolute orientation
//     window.addEventListener('deviceorientation', (event) => {
//         if (event.alpha !== null && !compassHeading.textContent.includes('°')) {
//             let heading = event.alpha;
//             compassHeading.textContent = Math.round(heading) + '°';

//             const directions = ['Bắc', 'Đông bắc', 'Đông', 'Đông nam', 'Nam', 'Tây nam', 'Tây', 'Tây bắc'];
//             const directionIndex = Math.round(heading / 45) % 8;
//             compassDirection.textContent = directions[directionIndex];
//         }
//     });
// }

// Tính toán vị trí từ dữ liệu sensor
function updateSensorPosition(currentTime) {
    if (sensorData.lastUpdateTime === 0) {
        sensorData.lastUpdateTime = currentTime;
        return;
    }

    const deltaTime = (currentTime - sensorData.lastUpdateTime) / 1000; // Chuyển sang giây
    if (deltaTime <= 0) return;

    // Cập nhật vận tốc từ gia tốc (tích phân)
    sensorData.velocity.x += sensorData.acceleration.x * deltaTime;
    sensorData.velocity.y += sensorData.acceleration.y * deltaTime;

    // Áp dụng hệ số giảm vận tốc để tránh drift
    sensorData.velocity.x *= SENSOR_CONFIG.VELOCITY_DECAY;
    sensorData.velocity.y *= SENSOR_CONFIG.VELOCITY_DECAY;

    // Cập nhật vị trí từ vận tốc (tích phân)
    positionData.lastSensorPosition.x += sensorData.velocity.x * deltaTime;
    positionData.lastSensorPosition.y += sensorData.velocity.y * deltaTime;

    sensorData.lastUpdateTime = currentTime;

    // Cập nhật UI
    updateSensorFusionUI();
}

// So sánh và hiệu chỉnh vị trí từ server
function compareAndCorrectPosition(serverPosition) {
    const currentTime = Date.now();

    if (positionData.isFirstPosition) {
        // Lần đầu tiên, sử dụng vị trí từ server làm gốc
        positionData.lastServerPosition = { ...serverPosition };
        positionData.lastSensorPosition = { x: serverPosition.x, y: serverPosition.y };
        positionData.isFirstPosition = false;
        console.log("🎯 Khởi tạo vị trí gốc:", serverPosition);
        return serverPosition;
    }

    // Tính khoảng cách giữa vị trí server và vị trí dự đoán từ sensor
    const serverDistance = calculateDistance(
        positionData.lastServerPosition.x,
        positionData.lastServerPosition.z,
        serverPosition.x,
        serverPosition.z
    );

    const sensorDistance = calculateDistance(
        positionData.lastServerPosition.x,
        positionData.lastServerPosition.y,
        positionData.lastSensorPosition.x,
        positionData.lastSensorPosition.y
    );

    // Tính độ lệch góc
    const serverAngle = Math.atan2(
        serverPosition.y - positionData.lastServerPosition.y,
        serverPosition.x - positionData.lastServerPosition.x
    ) * 180 / Math.PI;

    const sensorAngle = Math.atan2(
        positionData.lastSensorPosition.y - positionData.lastServerPosition.y,
        positionData.lastSensorPosition.x - positionData.lastServerPosition.x
    ) * 180 / Math.PI;

    const angleDifference = Math.abs(normalizeAngle(serverAngle - sensorAngle));
    const distanceDifference = Math.abs(serverDistance - sensorDistance);

    console.log(`📊 So sánh vị trí:
        Server distance: ${serverDistance.toFixed(2)}m
        Sensor distance: ${sensorDistance.toFixed(2)}m
        Distance diff: ${distanceDifference.toFixed(2)}m
        Angle diff: ${angleDifference.toFixed(1)}°`);

    let correctedPosition;

    // Quyết định sử dụng vị trí nào dựa trên ngưỡng
    if (distanceDifference > SENSOR_CONFIG.POSITION_THRESHOLD ||
        angleDifference > SENSOR_CONFIG.ANGLE_THRESHOLD) {

        // Sai lệch lớn, ưu tiên vị trí từ server nhưng có điều chỉnh
        const blendFactor = Math.min(distanceDifference / SENSOR_CONFIG.POSITION_THRESHOLD, 1.0);

        correctedPosition = {
            x: serverPosition.x * blendFactor + positionData.lastSensorPosition.x * (1 - blendFactor),
            y: serverPosition.y * blendFactor + positionData.lastSensorPosition.y * (1 - blendFactor),
            yaw: serverPosition.yaw
        };

        console.log(`⚠️ Sai lệch lớn! Sử dụng vị trí điều chỉnh (blend: ${(blendFactor * 100).toFixed(1)}%)`);

        // Reset sensor position để tránh drift tích lũy
        positionData.lastSensorPosition = { x: correctedPosition.x, y: correctedPosition.y };
        sensorData.velocity = { x: 0, y: 0 };

    } else {
        // Sai lệch nhỏ, tin tưởng sensor hơn
        correctedPosition = {
            x: positionData.lastSensorPosition.x,
            y: positionData.lastSensorPosition.y,
            yaw: serverPosition.yaw
        };

        console.log(`✅ Sai lệch nhỏ, sử dụng vị trí từ sensor`);
    }

    // Cập nhật vị trí tham chiếu
    positionData.lastServerPosition = { ...correctedPosition };

    return correctedPosition;
}

// Tính khoảng cách Euclidean
function calculateDistance(x1, z1, x2, z2) {
    return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(z2 - z1, 2));
}

// Chuẩn hóa góc về khoảng [-180, 180]
function normalizeAngle(angle) {
    while (angle > 180) angle -= 360;
    while (angle < -180) angle += 360;
    return angle;
}

// Reset dữ liệu sensor (gọi khi cần thiết lập lại)
function resetSensorData() {
    sensorData = {
        acceleration: { x: 0, y: 0, z: 0 },
        orientation: { alpha: 0, beta: 0, gamma: 0 },
        lastUpdateTime: 0,
        velocity: { x: 0, y: 0 },
        position: { x: 0, z: 0 },
        heading: 0
    };

    positionData = {
        lastServerPosition: { x: 0, z: 0, yaw: 0 },
        lastSensorPosition: { x: 0, z: 0 },
        lastImageTime: 0,
        isFirstPosition: true
    };

    console.log("🔄 Reset sensor data");
}

// Cập nhật UI với thông tin sensor fusion
function updateSensorFusionUI() {
    // Tạo hoặc cập nhật panel hiển thị thông tin sensor fusion
    let fusionPanel = document.getElementById('sensor-fusion-panel');

    if (!fusionPanel) {
        fusionPanel = document.createElement('div');
        fusionPanel.id = 'sensor-fusion-panel';
        fusionPanel.className = 'sensor-fusion-panel';
        fusionPanel.innerHTML = `
            <div class="panel-header">🔄 Sensor Fusion</div>
            <div class="panel-content">
                <div class="fusion-row">
                    <span class="label">Vận tốc:</span>
                    <span id="velocity-display">0.00 m/s</span>
                </div>
                <div class="fusion-row">
                    <span class="label">Vị trí Sensor:</span>
                    <span id="sensor-position-display">0.0, 0.0</span>
                </div>
                <div class="fusion-row">
                    <span class="label">Độ lệch:</span>
                    <span id="position-drift-display">0.00 m</span>
                </div>
                <div class="fusion-row">
                    <span class="label">Trạng thái:</span>
                    <span id="fusion-status-display">Chờ khởi tạo</span>
                </div>
            </div>
        `;

        // Thêm CSS cho panel
        const style = document.createElement('style');
        style.textContent = `
            .sensor-fusion-panel {
                position: fixed;
                top: 120px;
                right: 10px;
                background: rgba(0, 0, 0, 0.8);
                color: white;
                padding: 10px;
                border-radius: 8px;
                font-size: 12px;
                min-width: 200px;
                z-index: 1000;
            }
            .panel-header {
                font-weight: bold;
                margin-bottom: 8px;
                text-align: center;
            }
            .fusion-row {
                display: flex;
                justify-content: space-between;
                margin-bottom: 4px;
            }
            .fusion-row .label {
                color: #ccc;
            }
        `;
        document.head.appendChild(style);
        document.body.appendChild(fusionPanel);
    }

    // Cập nhật các giá trị
    const velocity = Math.sqrt(sensorData.velocity.x ** 2 + sensorData.velocity.y ** 2);
    document.getElementById('velocity-display').textContent = `${velocity.toFixed(2)} m/s`;

    document.getElementById('sensor-position-display').textContent =
        `${positionData.lastSensorPosition.x.toFixed(1)}, ${positionData.lastSensorPosition.y.toFixed(1)}`;

    if (!positionData.isFirstPosition) {
        const drift = calculateDistance(
            positionData.lastServerPosition.x,
            positionData.lastServerPosition.y,
            positionData.lastSensorPosition.x,
            positionData.lastSensorPosition.y
        );
        document.getElementById('position-drift-display').textContent = `${drift.toFixed(2)} m`;
        document.getElementById('fusion-status-display').textContent =
            drift > SENSOR_CONFIG.POSITION_THRESHOLD ? '⚠️ Sai lệch lớn' : '✅ Ổn định';
    }
}

export {
    initSensors,
    initCamera,
    initAccelerometer,
    initGyroscope,
    startCamera,
    setupImageCapture,
    compareAndCorrectPosition,
    resetSensorData,
    updateSensorFusionUI
};
