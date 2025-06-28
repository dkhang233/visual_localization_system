import { sendMessage, simulateSendMessage, switchEstimateData } from "./ws-handler";
import { toggleRotation, switchMap } from "./map-handler";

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

    let ended = false;
    const video = document.getElementById("camera-feed");
    video.addEventListener('ended', () => {
        ended = true;
    });

    const button = document.getElementById("toggle-btn");

    let task;
    let id = 0;
    button.addEventListener("click", () => {
        if (video.paused) {
            video.play();
            button.textContent = "Tạm dừng";

            task = setInterval(() => {
                if (ended) {
                    console.log("Video ended");
                    clearInterval(task);
                    return;
                }
                simulateSendMessage(id);
                id++;
            }, 500);
        } else {
            video.pause();
            button.textContent = "Bắt đầu";
            clearInterval(task);
        }
    });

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
    });

    // Map selector dropdown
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
    });

    // Handle map option selection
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

            // Stop video if playing
            if (!video.paused) {
                video.pause();
                button.textContent = "Bắt đầu";
                if (task) {
                    clearInterval(task);
                }
            }

            currentMap = selectedMap;
            updateMapDropdown(currentMap);

            // Update video source and notification
            if (currentMap === "lab") {
                video.src = "static/lab.mp4";
                showNotification("Đã chuyển sang map Phòng Lab", 'success', 1500);
            } else {
                video.src = "static/corridor.mp4";
                showNotification("Đã chuyển sang map Hành lang", 'success', 1500);
            }

            // Reset video and position
            video.load();
            ended = false;
            id = 0;

            // Add error handling for video loading
            video.addEventListener('error', () => {
                showNotification("Lỗi: Không thể tải video", 'error', 3000);
            }, { once: true });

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



