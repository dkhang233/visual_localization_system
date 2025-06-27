import { sendMessage, simulateSendMessage, switchEstimateData } from "./ws-handler";
import { toggleRotation, switchMap } from "./map-handler";

let id = 0; // Unique ID for each message

function initUI() {
    const popup = document.getElementById("camera-popup");
    const header = document.querySelector(".camera-header");
    let isDragging = false;
    let offset = { x: 0, y: 0 };    // Mouse drag (desktop) - only from header
    header.addEventListener("mousedown", (e) => {
        isDragging = true;
        offset.x = e.clientX - popup.offsetLeft;
        offset.y = e.clientY - popup.offsetTop;

        // Add visual feedback
        popup.style.transition = "none";
        popup.classList.add("dragging");
        header.classList.add("dragging");
    });

    document.addEventListener("mousemove", (e) => {
        if (isDragging) {
            const newLeft = e.clientX - offset.x;
            const newTop = e.clientY - offset.y;

            // Keep popup within viewport bounds
            const maxLeft = window.innerWidth - popup.offsetWidth;
            const maxTop = window.innerHeight - popup.offsetHeight;

            popup.style.left = `${Math.max(0, Math.min(newLeft, maxLeft))}px`;
            popup.style.top = `${Math.max(0, Math.min(newTop, maxTop))}px`;
            popup.style.right = "auto";
            popup.style.bottom = "auto";
        }
    }); document.addEventListener("mouseup", () => {
        if (isDragging) {
            isDragging = false;
            // Restore visual feedback
            popup.style.transition = "box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1)";
            popup.classList.remove("dragging");
            header.classList.remove("dragging");
        }
    });

    // Touch drag (mobile) - only from header
    header.addEventListener("touchstart", (e) => {
        const touch = e.touches[0];
        isDragging = true;
        offset.x = touch.clientX - popup.offsetLeft;
        offset.y = touch.clientY - popup.offsetTop;

        // Add visual feedback
        popup.style.transition = "none";
        header.style.opacity = "0.8";
    });

    document.addEventListener("touchmove", (e) => {
        if (isDragging) {
            const touch = e.touches[0];
            const newLeft = touch.clientX - offset.x;
            const newTop = touch.clientY - offset.y;

            // Keep popup within viewport bounds
            const maxLeft = window.innerWidth - popup.offsetWidth;
            const maxTop = window.innerHeight - popup.offsetHeight;

            popup.style.left = `${Math.max(0, Math.min(newLeft, maxLeft))}px`;
            popup.style.top = `${Math.max(0, Math.min(newTop, maxTop))}px`;
            popup.style.right = "auto";
            popup.style.bottom = "auto";
        }
    }); document.addEventListener("touchend", () => {
        if (isDragging) {
            isDragging = false;
            // Restore visual feedback
            popup.style.transition = "box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1)";
            header.style.opacity = "1";
        }
    });
    // Khởi tạo camera
    initCamera();
    // Initialize accelerometer
    initAccelerometer();

    // Initialize gyroscope
    initGyroscope();

    // Initialize compass
    initCompass();

    // Rotation toggle button
    const rotationToggle = document.getElementById("rotation-toggle-btn");
    rotationToggle.addEventListener("click", () => {
        const isEnabled = toggleRotation();

        if (isEnabled) {
            rotationToggle.classList.add("active");
            rotationToggle.title = "Tắt xoay theo hướng";
            showNotification("Đã bật xoay theo hướng", 'success', 1500);
        } else {
            rotationToggle.classList.remove("active");
            rotationToggle.title = "Bật xoay theo hướng";
            showNotification("Đã tắt xoay theo hướng", 'warning', 1500);
        }
    });    // Map selector dropdown
    let currentMap = "corridor"; // Default map

    const mapSelectorContainer = document.getElementById("map-selector-container");
    const mapSelectorBtn = document.getElementById("map-selector-btn");
    const mapDropdown = document.getElementById("map-dropdown");
    const mapOptions = document.querySelectorAll('.map-option');

    // Set initial active state
    updateMapDropdown(currentMap);

    // Toggle dropdown on button click
    mapSelectorBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        mapSelectorContainer.classList.toggle('active');
    });

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (!mapSelectorContainer.contains(e.target)) {
            mapSelectorContainer.classList.remove('active');
        }
    });    // Handle map option selection
    mapOptions.forEach(option => {
        option.addEventListener('click', async (e) => {
            e.stopPropagation();
            const selectedMap = option.dataset.map;
            if (selectedMap === currentMap) {
                // If same map selected, just close dropdown
                mapSelectorContainer.classList.remove('active');
                return;
            }

            // Close dropdown
            mapSelectorContainer.classList.remove('active');

            currentMap = selectedMap;
            updateMapDropdown(currentMap);

            // Update notification
            if (currentMap === "lab") {
                showNotification("Đã chuyển sang map Phòng Lab", 'success', 1500);
            } else {
                showNotification("Đã chuyển sang map Hành lang", 'success', 1500);
            }

            // Reset ID counter
            id = 0;

            // Switch map data
            try {
                await switchMap(currentMap);
                await switchEstimateData(currentMap);
            } catch (error) {
                showNotification("Lỗi: Không thể tải dữ liệu map", 'error', 3000);
                console.error('Map switching error:', error);
            }
        });
    });

    function updateMapDropdown(selectedMap) {
        const mapSelector = document.getElementById("map-selector-btn");
        mapOptions.forEach(option => {
            option.classList.remove('active');
            if (option.dataset.map === selectedMap) {
                option.classList.add('active');
                // Update main button icon to match selected map
                const icon = option.querySelector('.map-option-icon').textContent;
                mapSelector.querySelector('.map-icon').textContent = icon;
            }
        });
    }
}


function sendImage(video) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    // canvas.width = video.videoWidth;
    // canvas.height = video.videoHeight;
    // ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    // canvas.toBlob(blob => sendMessage(blob), 'image/jpeg', 0.5);
    // console.log(`s📤 Sent image with ID: ${id}`);
    // id++;

    let task = setInterval(() => {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(blob => sendMessage(blob), 'image/jpeg', 0.5);
        console.log(`s📤 Sent image with ID: ${id}`);
        id++;
    }, 5000);
}

function initCamera() {
    const video = document.getElementById("camera-feed");

    // Sử dụng video từ file thay vì camera thật
    video.src = "static/corridor.mp4";
    video.muted = true;
    video.loop = true;
    video.play().then(() => {
        showNotification("Video đã sẵn sàng", 'success', 1500);
        sendImage(video); // Start sending images
    }).catch((err) => {
        console.error("Lỗi khi phát video:", err);
        showNotification(`Lỗi video: ${err.message}`, 'error', 3000);
    });

    /* Comment tạm thời - lấy camera thật
    // Try to get rear camera first, fallback to front camera if not available
    navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: "environment" } },
        audio: false
    }).then((stream) => {
        video.srcObject = stream;
        video.play();
        showNotification("Camera đã sẵn sàng", 'success', 1500);
        sendImage(video); // Start sending images
    }).catch((err) => {
        console.warn("Không thể truy cập camera sau, thử camera trước:", err);
        // Fallback to front camera
        navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user" },
            audio: false
        }).then((stream) => {
            video.srcObject = stream;
            video.play();
            showNotification("Đang sử dụng camera trước", 'warning', 2000);
            sendImage(video); // Start sending images
        }).catch((fallbackErr) => {
            console.error("Không thể truy cập bất kỳ camera nào:", fallbackErr);
            // Try with basic video constraints
            navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false
            }).then((stream) => {
                video.srcObject = stream;
                video.play();
                showNotification("Camera đã sẵn sàng", 'success', 1500);
                sendImage(video); // Start sending images
            }).catch((finalErr) => {
                console.error("Lỗi cuối cùng:", finalErr);
                showNotification(`Lỗi camera: ${finalErr.message}`, 'error', 3000);
            });
        });
    });
    */
}

function initAccelerometer() {
    if ('DeviceMotionEvent' in window) {
        // Request permission for iOS 13+
        if (typeof DeviceMotionEvent.requestPermission === 'function') {
            DeviceMotionEvent.requestPermission()
                .then(response => {
                    if (response === 'granted') {
                        startAccelerometer();
                    } else {
                        showNotification('Không có quyền truy cập cảm biến', 'warning', 2000);
                    }
                })
                .catch(err => {
                    console.error('Permission request failed:', err);
                    showNotification('Lỗi khi yêu cầu quyền cảm biến', 'error', 2000);
                });
        } else {
            // Android or older iOS
            startAccelerometer();
        }
    } else {
        showNotification('Thiết bị không hỗ trợ cảm biến gia tốc', 'warning', 2000);
    }
}

function startAccelerometer() {
    const accelX = document.getElementById('accel-x');
    const accelY = document.getElementById('accel-y');
    const accelZ = document.getElementById('accel-z');

    window.addEventListener('devicemotion', (event) => {
        if (event.accelerationIncludingGravity) {
            const x = event.accelerationIncludingGravity.x || 0;
            const y = event.accelerationIncludingGravity.y || 0;
            const z = event.accelerationIncludingGravity.z || 0;

            accelX.textContent = x.toFixed(2);
            accelY.textContent = y.toFixed(2);
            accelZ.textContent = z.toFixed(2);
        }
    }); showNotification('Cảm biến gia tốc đã sẵn sàng', 'success', 1500);
}

function initGyroscope() {
    if ('DeviceOrientationEvent' in window) {
        // Request permission for iOS 13+
        if (typeof DeviceOrientationEvent.requestPermission === 'function') {
            DeviceOrientationEvent.requestPermission()
                .then(response => {
                    if (response === 'granted') {
                        startGyroscope();
                    } else {
                        showNotification('Không có quyền truy cập con quay hồi chuyển', 'warning', 2000);
                    }
                })
                .catch(err => {
                    console.error('Gyroscope permission request failed:', err);
                    showNotification('Lỗi khi yêu cầu quyền con quay', 'error', 2000);
                });
        } else {
            // Android or older iOS
            startGyroscope();
        }
    } else {
        showNotification('Thiết bị không hỗ trợ con quay hồi chuyển', 'warning', 2000);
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

        gyroAlpha.textContent = Math.round(alpha) + '°';
        gyroBeta.textContent = Math.round(beta) + '°';
        gyroGamma.textContent = Math.round(gamma) + '°';
    });

    showNotification('Con quay hồi chuyển đã sẵn sàng', 'success', 1500);
}

function initCompass() {
    if ('DeviceOrientationEvent' in window) {
        // Request permission for iOS 13+
        if (typeof DeviceOrientationEvent.requestPermission === 'function') {
            DeviceOrientationEvent.requestPermission()
                .then(response => {
                    if (response === 'granted') {
                        startCompass();
                    } else {
                        showNotification('Không có quyền truy cập la bàn', 'warning', 2000);
                    }
                })
                .catch(err => {
                    console.error('Compass permission request failed:', err);
                    showNotification('Lỗi khi yêu cầu quyền la bàn', 'error', 2000);
                });
        } else {
            // Android or older iOS
            startCompass();
        }
    } else {
        showNotification('Thiết bị không hỗ trợ la bàn', 'warning', 2000);
    }
}

function startCompass() {
    const compassHeading = document.getElementById('compass-heading');
    const compassDirection = document.getElementById('compass-direction');

    window.addEventListener('deviceorientationabsolute', (event) => {
        if (event.alpha !== null) {
            // Convert to compass heading (0° = North, 90° = East, etc.)
            let heading = 360 - event.alpha;
            if (heading >= 360) heading -= 360;

            compassHeading.textContent = Math.round(heading) + '°';

            // Show cardinal direction
            const directions = ['Bắc', 'Đông bắc', 'Đông', 'Đông nam', 'Nam', 'Tây nam', 'Tây', 'Tây bắc'];
            const directionIndex = Math.round(heading / 45) % 8;
            compassDirection.textContent = directions[directionIndex];
        }
    });

    // Fallback for devices without absolute orientation
    window.addEventListener('deviceorientation', (event) => {
        if (event.alpha !== null && !compassHeading.textContent.includes('°')) {
            let heading = event.alpha;
            compassHeading.textContent = Math.round(heading) + '°';

            const directions = ['Bắc', 'Đông bắc', 'Đông', 'Đông nam', 'Nam', 'Tây nam', 'Tây', 'Tây bắc'];
            const directionIndex = Math.round(heading / 45) % 8;
            compassDirection.textContent = directions[directionIndex];
        }
    });

    showNotification('La bàn đã sẵn sàng', 'success', 1500);
}


function showNotification(message, type = 'info', duration = 2000) {
    const notification = document.getElementById('notification');

    // Clear any existing timeouts
    if (notification.hideTimeout) {
        clearTimeout(notification.hideTimeout);
    }

    // Reset classes
    notification.className = '';

    // Get icon based on type
    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };

    // Set notification content with icon
    notification.innerHTML = `
        <span class="notification-icon">${icons[type] || icons.info}</span>
        <span class="notification-message">${message}</span>
    `;

    // Add type class
    notification.classList.add(type);

    // Show notification with animation
    requestAnimationFrame(() => {
        notification.classList.add('show');
    });

    // Hide notification after duration
    notification.hideTimeout = setTimeout(() => {
        notification.classList.remove('show');
        notification.classList.add('hiding');

        // Actually hide after animation completes
        setTimeout(() => {
            notification.classList.add('hidden');
            notification.classList.remove('hiding');
        }, 400); // Match the animation duration
    }, duration);
}

export { initUI, showNotification };



