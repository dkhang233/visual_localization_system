import { sendCameraInfo } from "./api";
import { initCamera } from "./sensors";
import { toggleRotation, switchMap } from "./map";
import EXIF from 'exif-js';

const overlay = document.getElementById('image-upload-overlay');


/**
 * Khởi tạo chức năng kéo thả cho camera popup
 */
async function initCameraPopup() {
    const popup = document.getElementById("camera-popup");
    const header = document.querySelector(".camera-header");
    let isDragging = false;
    let offset = { x: 0, y: 0 };

    // Xử lý kéo thả bằng chuột (desktop) - chỉ từ header
    header.addEventListener("mousedown", (e) => {
        isDragging = true;
        offset.x = e.clientX - popup.offsetLeft;
        offset.y = e.clientY - popup.offsetTop;

        // Thêm hiệu ứng visual khi đang kéo
        popup.style.transition = "none";
        popup.classList.add("dragging");
        header.classList.add("dragging");
    });

    document.addEventListener("mousemove", (e) => {
        if (isDragging) {
            const newLeft = e.clientX - offset.x;
            const newTop = e.clientY - offset.y;

            // Giữ popup trong giới hạn màn hình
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
            // Khôi phục hiệu ứng visual
            popup.style.transition = "box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1)";
            popup.classList.remove("dragging");
            header.classList.remove("dragging");
        }
    });

    // Xử lý kéo thả bằng touch (mobile) - chỉ từ header
    header.addEventListener("touchstart", (e) => {
        const touch = e.touches[0];
        isDragging = true;
        offset.x = touch.clientX - popup.offsetLeft;
        offset.y = touch.clientY - popup.offsetTop;

        // Thêm hiệu ứng visual khi đang kéo
        popup.style.transition = "none";
        header.style.opacity = "0.8";
    });

    document.addEventListener("touchmove", (e) => {
        if (isDragging) {
            const touch = e.touches[0];
            const newLeft = touch.clientX - offset.x;
            const newTop = touch.clientY - offset.y;

            // Giữ popup trong giới hạn màn hình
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
            // Khôi phục hiệu ứng visual
            popup.style.transition = "box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1)";
            header.style.opacity = "1";
        }
    });
}

/**
 * Khởi tạo chức năng chọn map
 */
async function initMapSelector() {
    let currentMap = "corridor"; // Map mặc định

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

/**
 * Hiển thị thông báo với animation
 * @param {string} message - Nội dung thông báo
 * @param {string} type - Loại thông báo: 'success', 'error', 'warning', 'info'
 * @param {number} duration - Thời gian hiển thị (ms)
 */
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

/**
 * Tạo và hiển thị overlay upload ảnh để đọc EXIF
 */
function createImageUploadOverlay() {
    if (!overlay) {
        console.error('Không tìm thấy overlay upload ảnh trong HTML');
        return;
    }

    // Hiển thị overlay
    overlay.style.display = 'flex';

    // Đóng overlay khi click ra ngoài box
    overlay.onclick = (e) => {
        if (e.target === overlay) {
            overlay.style.display = 'none';
            initCamera().then(() => {
                // Start initialization process after camera is ready
                setTimeout(() => {
                    startInitialization();
                }, 1000);
            });
        }
    };

    // Đóng overlay khi bấm nút đóng
    const closeBtn = document.getElementById('close-upload-overlay');
    if (closeBtn) {
        closeBtn.onclick = () => {
            overlay.style.display = 'none';
            initCamera().then(() => {
                // Start initialization process after camera is ready
                setTimeout(() => {
                    startInitialization();
                }, 1000);
            });
        };
    }

    // Lấy các element cần thiết
    const fileInput = document.getElementById('exif-image-input');
    const uploadZone = document.getElementById('upload-zone');
    const loadingDiv = document.getElementById('upload-loading');
    const resultsDiv = document.getElementById('exif-results');
    const detailsDiv = document.getElementById('exif-details');

    if (!fileInput || !uploadZone || !loadingDiv || !resultsDiv || !detailsDiv) {
        console.error('Không tìm thấy các element overlay cần thiết');
        return;
    }

    // Khởi tạo event handlers
    setupDragAndDrop(uploadZone);
    setupFileInput(fileInput);

    /**
     * Thiết lập drag and drop cho vùng upload
     */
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

    /**
     * Thiết lập input file
     */
    function setupFileInput(fileInput) {
        fileInput.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                handleImageFile(file);
            }
        };
    }

    /**
     * Xử lý file ảnh được upload
     */
    async function handleImageFile(file) {
        if (!file.type.startsWith('image/')) {
            showNotification('Vui lòng chọn file ảnh hợp lệ', 'error', 3000);
            return;
        }

        // Hiển thị loading
        loadingDiv.style.display = 'block';
        resultsDiv.style.display = 'none';

        try {
            const exifData = await extractExifData(file);

            if (exifData) {
                // Gửi dữ liệu đến API
                await sendCameraInfo(exifData).then((res) => {
                    overlay.style.display = 'none';
                    initCamera().then(() => {
                        // Start initialization process after camera is ready
                        setTimeout(() => {
                            startInitialization();
                        }, 1000);
                    });
                    showNotification('Thông tin camera đã được gửi thành công!', 'success', 3000);
                });

                // Hiển thị kết quả
                // displayExifResults(exifData);
                // showNotification('Thông tin camera đã được gửi thành công!', 'success', 3000);
            } else {
                showNotification('Không tìm thấy thông tin EXIF trong ảnh', 'warning', 3000);
            }
        } catch (error) {
            console.error('Lỗi khi xử lý ảnh:', error);
            showNotification('Lỗi khi xử lý ảnh: ' + error.message, 'error', 3000);
        } finally {
            loadingDiv.style.display = 'none';
        }
    }

    /**
     * Trích xuất dữ liệu EXIF từ file ảnh
     */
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
                        console.log('Focal Length 35mm:', focalLength35mm);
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

    // /**
    //  * Hiển thị kết quả EXIF
    //  */
    // function displayExifResults(data) {
    //     let details = '';

    //     if (data.make) details += `<div><strong>Hãng:</strong> ${data.make}</div>`;
    //     if (data.model) details += `<div><strong>Model:</strong> ${data.model}</div>`;
    //     if (data.focalLength) {
    //         const focal = typeof data.focalLength === 'object'
    //             ? (data.focalLength.numerator / data.focalLength.denominator).toFixed(1)
    //             : data.focalLength;
    //         details += `<div><strong>Tiêu cự:</strong> ${focal}px</div>`;
    //     }
    //     if (data.width && data.height) {
    //         details += `<div><strong>Độ phân giải:</strong> ${data.width} × ${data.height}</div>`;
    //     }
    //     if (data.fNumber) {
    //         const f = typeof data.fNumber === 'object'
    //             ? (data.fNumber.numerator / data.fNumber.denominator).toFixed(1)
    //             : data.fNumber;
    //         details += `<div><strong>Khẩu độ:</strong> f/${f}</div>`;
    //     }
    //     if (data.iso) details += `<div><strong>ISO:</strong> ${data.iso}</div>`;

    //     detailsDiv.innerHTML = details;
    //     resultsDiv.style.display = 'block';
    // }
}

/**
 * Khởi tạo tất cả các thành phần UI
 */
function initUI() {
    // Hiển thị overlay upload ảnh khi trang load
    createImageUploadOverlay();

    // Khởi tạo các thành phần UI
    initCameraPopup();
    initMapSelector();
    initRotationToggle();
}

// Initialization system variables
let initializationActive = false;
let initializationAttempts = 0;
let initializationSuccesses = 0;
let initializationPositions = [];
const INITIALIZATION_TARGET_SUCCESSES = 3;
const INITIALIZATION_MAX_ATTEMPTS = 10;
const POSITION_SIMILARITY_THRESHOLD = 0.5; // meters

/**
 * Start the initialization process
 */
function startInitialization() {
    initializationActive = true;
    initializationAttempts = 0;
    initializationSuccesses = 0;
    initializationPositions = [];

    showInitializationOverlay();
    updateInitializationProgress();
}

/**
 * Show the initialization overlay
 */
function showInitializationOverlay() {
    const overlay = document.getElementById('initialization-overlay');
    const cameraPopup = document.getElementById('camera-popup');
    const initCameraFeed = document.getElementById('initialization-camera-feed');
    const originalCameraFeed = document.getElementById('camera-feed');

    if (!overlay) {
        console.error('Initialization overlay not found');
        return;
    }

    // Hide original camera popup
    cameraPopup.style.display = 'none';

    // Copy camera stream to initialization feed
    if (originalCameraFeed.srcObject) {
        initCameraFeed.srcObject = originalCameraFeed.srcObject;
    } else if (originalCameraFeed.src) {
        // For video file sources
        initCameraFeed.src = originalCameraFeed.src;
        initCameraFeed.muted = true;
        initCameraFeed.loop = true;
        initCameraFeed.play().catch(err => console.log('Error playing initialization video:', err));
    }

    // Show initialization overlay
    overlay.style.display = 'flex';

    console.log('🎯 Initialization started');
}

/**
 * Hide the initialization overlay and restore normal camera
 */
function hideInitializationOverlay() {
    const overlay = document.getElementById('initialization-overlay');
    const cameraPopup = document.getElementById('camera-popup');
    const initCameraFeed = document.getElementById('initialization-camera-feed');

    // Hide initialization overlay
    overlay.style.display = 'none';

    // Show original camera popup
    cameraPopup.style.display = 'block';

    // Clear initialization camera feed
    if (initCameraFeed.srcObject) {
        initCameraFeed.srcObject = null;
    } else if (initCameraFeed.src) {
        initCameraFeed.pause();
        initCameraFeed.src = '';
    }

    console.log('✅ Initialization completed successfully');
}

/**
 * Update initialization progress display
 */
function updateInitializationProgress() {
    const percentElement = document.getElementById('initialization-percent');
    const progressFill = document.getElementById('initialization-progress-fill');

    if (percentElement) {
        const progressPercent = Math.round((initializationSuccesses / INITIALIZATION_TARGET_SUCCESSES) * 100);
        percentElement.textContent = progressPercent;
    }

    if (progressFill) {
        const progressPercent = (initializationSuccesses / INITIALIZATION_TARGET_SUCCESSES) * 100;
        progressFill.style.width = `${progressPercent}%`;
    }
}

/**
 * Check if a position is similar to previous successful positions
 */
function isPositionSimilar(newPos, existingPositions) {
    if (existingPositions.length === 0) return false;

    return existingPositions.some(pos => {
        const distance = Math.sqrt(
            Math.pow(newPos.x - pos.x, 2) +
            Math.pow(newPos.y - pos.y, 2)
        );
        return distance <= POSITION_SIMILARITY_THRESHOLD;
    });
}

/**
 * Process a positioning result during initialization
 */
function processInitializationResult(x, y, yaw) {
    if (!initializationActive) return false;

    initializationAttempts++;
    const newPosition = { x, y, yaw };

    console.log(`🎯 Initialization attempt ${initializationAttempts}: x=${x.toFixed(2)}, y=${y.toFixed(2)}`);

    // Check if this position is similar to previous successful ones
    const isSimilar = isPositionSimilar(newPosition, initializationPositions);

    if (isSimilar || initializationPositions.length === 0) {
        initializationSuccesses++;
        initializationPositions.push(newPosition);

        console.log(`✅ Initialization success ${initializationSuccesses}/${INITIALIZATION_TARGET_SUCCESSES}`);

        updateInitializationProgress();

        // Check if initialization is complete
        if (initializationSuccesses >= INITIALIZATION_TARGET_SUCCESSES) {
            initializationActive = false;
            hideInitializationOverlay();
            showNotification("Khởi tạo vị trí thành công!", "success", 2000);
            return true;
        }
    } else {
        console.log(`❌ Position not similar to previous successful positions`);
        showNotification("Vị trí không ổn định, hãy thử lại", "warning", 1500);
    }

    // Check if we've exceeded max attempts
    if (initializationAttempts >= INITIALIZATION_MAX_ATTEMPTS) {
        initializationActive = false;
        hideInitializationOverlay();
        showNotification("Không thể khởi tạo vị trí ổn định. Hãy thử lại sau.", "error", 3000);
        return false;
    }

    return false;
}

/**
 * Check if initialization is currently active
 */
function isInitializationActive() {
    return initializationActive;
}

/**
 * Reset initialization state
 */
function resetInitialization() {
    initializationActive = false;
    initializationAttempts = 0;
    initializationSuccesses = 0;
    initializationPositions = [];
    hideInitializationOverlay();
}



export { initUI, showNotification, createImageUploadOverlay, startInitialization, isInitializationActive, resetInitialization, processInitializationResult };



