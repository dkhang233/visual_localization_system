import { sendCameraInfo } from "./api";
import { initCamera } from "./sensors";
import { toggleRotation, switchMap } from "./map";
import EXIF from 'exif-js';

const overlay = document.getElementById('image-upload-overlay');


// Init camera popup with drag and drop functionality
async function initCameraPopup() {
    const popup = document.getElementById("camera-popup");
    const header = document.querySelector(".camera-header");
    let isDragging = false;
    let offset = { x: 0, y: 0 };

    header.addEventListener("mousedown", (e) => {
        isDragging = true;
        offset.x = e.clientX - popup.offsetLeft;
        offset.y = e.clientY - popup.offsetTop;

        popup.style.transition = "none";
        popup.classList.add("dragging");
        header.classList.add("dragging");
    });

    document.addEventListener("mousemove", (e) => {
        if (isDragging) {
            const newLeft = e.clientX - offset.x;
            const newTop = e.clientY - offset.y;

            const maxLeft = window.innerWidth - popup.offsetWidth;
            const maxTop = window.innerHeight - popup.offsetHeight;

            popup.style.left = `${Math.max(0, Math.min(newLeft, maxLeft))}px`;
            popup.style.top = `${Math.max(0, Math.min(newTop, maxTop))}px`;
            popup.style.right = "auto";
            popup.style.bottom = "auto";
        }
    });

    document.addEventListener("mouseup", () => {
        if (isDragging) {
            isDragging = false;
            popup.style.transition = "box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1)";
            popup.classList.remove("dragging");
            header.classList.remove("dragging");
        }
    });

    header.addEventListener("touchstart", (e) => {
        const touch = e.touches[0];
        isDragging = true;
        offset.x = touch.clientX - popup.offsetLeft;
        offset.y = touch.clientY - popup.offsetTop;

        popup.style.transition = "none";
        header.style.opacity = "0.8";
    });

    document.addEventListener("touchmove", (e) => {
        if (isDragging) {
            const touch = e.touches[0];
            const newLeft = touch.clientX - offset.x;
            const newTop = touch.clientY - offset.y;

            const maxLeft = window.innerWidth - popup.offsetWidth;
            const maxTop = window.innerHeight - popup.offsetHeight;

            popup.style.left = `${Math.max(0, Math.min(newLeft, maxLeft))}px`;
            popup.style.top = `${Math.max(0, Math.min(newTop, maxTop))}px`;
            popup.style.right = "auto";
            popup.style.bottom = "auto";
        }
    });

    document.addEventListener("touchend", () => {
        if (isDragging) {
            isDragging = false;
            popup.style.transition = "box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1)";
            header.style.opacity = "1";
        }
    });
}

// Init map selector
async function initMapSelector() {
    let currentMap = "corridor"; // Default

    const mapSelectorContainer = document.getElementById("map-selector-container");
    const mapSelectorBtn = document.getElementById("map-selector-btn");
    const mapDropdown = document.getElementById("map-dropdown");
    const mapOptions = document.querySelectorAll('.map-option');

    // Thiết lập trạng thái active ban đầu
    updateMapDropdown(currentMap);

    // Bật/tắt dropdown khi click button
    mapSelectorBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        mapSelectorContainer.classList.toggle('active');
    });

    // Đóng dropdown khi click bên ngoài
    document.addEventListener('click', (e) => {
        if (!mapSelectorContainer.contains(e.target)) {
            mapSelectorContainer.classList.remove('active');
        }
    });

    // Xử lý khi chọn map
    mapOptions.forEach(option => {
        option.addEventListener('click', async (e) => {
            e.stopPropagation();
            const selectedMap = option.dataset.map;

            if (selectedMap === currentMap) {
                // Nếu chọn map hiện tại, chỉ đóng dropdown
                mapSelectorContainer.classList.remove('active');
                return;
            }

            // Đóng dropdown
            mapSelectorContainer.classList.remove('active');

            currentMap = selectedMap;
            updateMapDropdown(currentMap);

            // Hiển thị thông báo
            const mapName = currentMap === "lab" ? "Phòng Lab" : "Hành lang";
            showNotification(`Đã chuyển sang map ${mapName}`, 'success', 1500);

            // Chuyển đổi dữ liệu map
            try {
                await switchMap(currentMap);
            } catch (error) {
                showNotification("Lỗi: Không thể tải dữ liệu map", 'error', 3000);
                console.error('Lỗi khi chuyển map:', error);
            }
        });
    });

    /**
     * Cập nhật hiển thị dropdown map
     */
    function updateMapDropdown(selectedMap) {
        const mapSelector = document.getElementById("map-selector-btn");
        mapOptions.forEach(option => {
            option.classList.remove('active');
            if (option.dataset.map === selectedMap) {
                option.classList.add('active');
                // Cập nhật icon của button chính
                const icon = option.querySelector('.map-option-icon').textContent;
                mapSelector.querySelector('.map-icon').textContent = icon;
            }
        });
    }
}

/**
 * Khởi tạo nút bật/tắt xoay theo hướng
 */
async function initRotationToggle() {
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
}

// Show notification 
async function showNotification(message, type = 'info', duration = 2000) {
    const notification = document.getElementById('notification');

    // Xóa timeout hiện tại nếu có
    if (notification.hideTimeout) {
        clearTimeout(notification.hideTimeout);
    }

    // Reset classes
    notification.className = '';

    // Icon cho từng loại thông báo
    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };

    // Thiết lập nội dung thông báo với icon
    notification.innerHTML = `
        <span class="notification-icon">${icons[type] || icons.info}</span>
        <span class="notification-message">${message}</span>
    `;

    // Thêm class loại thông báo
    notification.classList.add(type);

    // Hiển thị thông báo với animation
    requestAnimationFrame(() => {
        notification.classList.add('show');
    });

    // Ẩn thông báo sau khoảng thời gian định trước
    notification.hideTimeout = setTimeout(() => {
        notification.classList.remove('show');
        notification.classList.add('hiding');

        // Thực sự ẩn sau khi animation hoàn thành
        setTimeout(() => {
            notification.classList.add('hidden');
            notification.classList.remove('hiding');
        }, 400); // Phù hợp với thời gian animation
    }, duration);
}

// Create image upload overlay 
function createImageUploadOverlay() {
    if (!overlay) {
        console.error('Cannot find image upload overlay element');
        return;
    }

    overlay.style.display = 'flex';

    overlay.onclick = (e) => {
        if (e.target === overlay) {
            overlay.style.display = 'none';
            initCamera();
        }
    };

    const closeBtn = document.getElementById('close-upload-overlay');
    if (closeBtn) {
        closeBtn.onclick = () => {
            overlay.style.display = 'none';
            initCamera();
        };
    }

    const fileInput = document.getElementById('exif-image-input');
    const uploadZone = document.getElementById('upload-zone');
    const loadingDiv = document.getElementById('upload-loading');
    const resultsDiv = document.getElementById('exif-results');
    const detailsDiv = document.getElementById('exif-details');

    if (!fileInput || !uploadZone || !loadingDiv || !resultsDiv || !detailsDiv) {
        console.error('Không tìm thấy các element overlay cần thiết');
        return;
    }

    setupDragAndDrop(uploadZone);
    setupFileInput(fileInput);

    function setupDragAndDrop(uploadZone) {
        uploadZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadZone.style.borderColor = '#667eea';
            uploadZone.style.background = '#edf2f7';
        });

        uploadZone.addEventListener('dragleave', (e) => {
            e.preventDefault();
            uploadZone.style.borderColor = '#e2e8f0';
            uploadZone.style.background = '#f7fafc';
        });

        uploadZone.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadZone.style.borderColor = '#e2e8f0';
            uploadZone.style.background = '#f7fafc';

            const files = e.dataTransfer.files;
            if (files.length > 0) {
                handleImageFile(files[0]);
            }
        });
    }

    function setupFileInput(fileInput) {
        fileInput.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                handleImageFile(file);
            }
        };
    }

    // Extract EXIF data and send to server
    async function handleImageFile(file) {
        if (!file.type.startsWith('image/')) {
            showNotification('Vui lòng chọn file ảnh hợp lệ', 'error', 3000);
            return;
        }

        // Hide overlay and show loading
        loadingDiv.style.display = 'block';
        resultsDiv.style.display = 'none';

        try {
            const exifData = await extractExifData(file);

            if (exifData) {
                // Send EXIF data to server
                await sendCameraInfo(exifData).then((res) => {
                    overlay.style.display = 'none';
                    initCamera();
                    showNotification('Thông tin camera đã được gửi thành công!', 'success', 3000);
                });
            } else {
                showNotification('Không tìm thấy thông tin EXIF trong ảnh', 'warning', 3000);
            }
        } catch (error) {
            console.error('Lỗi khi xử lý ảnh:', error);
            showNotification('Lỗi khi xử lý ảnh', 'error', 3000);
        } finally {
            loadingDiv.style.display = 'none';
        }
    }


    // Extract EXIF data
    function extractExifData(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = function (event) {
                try {
                    EXIF.getData(file, function () {
                        console.log(EXIF.getAllTags(this));

                        let focalLength = EXIF.getTag(this, 'FocalLength');
                        if (typeof focalLength === 'object' && focalLength.numerator) {
                            focalLength = focalLength.numerator / focalLength.denominator;
                        }

                        let focalLength35mm = EXIF.getTag(this, 'FocalLengthIn35mmFilm');
                        if (typeof focalLength35mm === 'object' && focalLength35mm.numerator) {
                            focalLength35mm = focalLength35mm.numerator / focalLength35mm.denominator;
                        } else if (typeof focalLength35mm === 'string') {
                            const match = focalLength35mm.match(/([\d.]+)/);
                            if (match) {
                                focalLength35mm = parseFloat(match[1]);
                            }
                        }

                        const width = EXIF.getTag(this, 'PixelXDimension') || EXIF.getTag(this, 'ImageWidth');
                        const height = EXIF.getTag(this, 'PixelYDimension') || EXIF.getTag(this, 'ImageHeight');
                        const xRes = EXIF.getTag(this, 'FocalPlaneXResolution');
                        const resUnit = EXIF.getTag(this, 'FocalPlaneResolutionUnit'); // 2: inch, 3: cm

                        const maxSize = Math.max(width, height);
                        let estimatedFocalPixels = null;

                        // Case 1: Use 35mm equivalent
                        if (focalLength35mm) {
                            estimatedFocalPixels = (focalLength35mm / 35.0) * 640;
                        }

                        // Case 2: Use physical focal length and CCD width
                        else if (focalLength && xRes && resUnit && width) {
                            let ccdWidth = null;
                            if (resUnit === 3) {
                                ccdWidth = (width / xRes) * 10.0;
                            } else if (resUnit === 2) {
                                ccdWidth = (width / xRes) * 25.4;
                            }
                            if (ccdWidth) {
                                estimatedFocalPixels = (focalLength / ccdWidth) * maxSize;
                            }
                        }

                        // Fallback
                        if (!estimatedFocalPixels) {
                            const defaultFocalLengthFactor = 1.2;
                            estimatedFocalPixels = defaultFocalLengthFactor * maxSize;
                        }

                        if (estimatedFocalPixels) {
                            resolve({
                                focalLength: estimatedFocalPixels,
                                width: width,
                                height: height
                            });
                        } else {
                            resolve(null);
                        }
                    });

                } catch (error) {
                    reject(error);
                }
            };
            reader.onerror = () => reject(new Error('Không thể đọc file'));
            reader.readAsDataURL(file);
        });
    }
}

// Init UI components
function initUI() {
    createImageUploadOverlay();
    initCameraPopup();
    initMapSelector();
    initRotationToggle();
}

export { initUI, showNotification, createImageUploadOverlay };



