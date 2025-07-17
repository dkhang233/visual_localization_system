// Video source selection functionality
import { showExifUploadPopup } from './ui.js';

let selectedVideoSource = null;
let uploadedVideoFile = null;

export function initVideoSourceSelection() {
    console.log('initVideoSourceSelection called');

    const popup = document.getElementById('video-source-popup');
    const cameraSourceBtn = document.getElementById('camera-source-btn');
    const videoFileSourceBtn = document.getElementById('video-file-source-btn');
    const videoUploadSection = document.getElementById('video-upload-section');
    const videoFileInput = document.getElementById('video-file-input');
    const uploadZone = document.querySelector('.upload-zone-video');
    const cancelBtn = document.getElementById('cancel-video-upload');
    const confirmBtn = document.getElementById('confirm-video-upload');

    // Check if already initialized
    if (popup.dataset.initialized === 'true') {
        console.log('Video source selection already initialized');
        return;
    }
    popup.dataset.initialized = 'true';

    // Show popup on page load
    showVideoSourcePopup();

    // Camera source selection
    cameraSourceBtn.addEventListener('click', () => {
        console.log('Camera source selected');
        selectedVideoSource = 'camera';
        hideVideoSourcePopup();
        // Initialize camera after selection
        import('./sensors.js').then(module => {
            module.initCamera();
        });
        // Show EXIF upload popup for camera mode
        showExifUploadPopup();
    });

    // Video file source selection
    videoFileSourceBtn.addEventListener('click', () => {
        console.log('Video file source selected');
        selectedVideoSource = 'file';
        videoUploadSection.style.display = 'block';
        // Hide the option buttons
        document.querySelector('.video-source-options').style.display = 'none';
    });

    // File input change handler
    videoFileInput.addEventListener('change', handleVideoFileSelect);

    // Drag and drop handlers
    uploadZone.addEventListener('dragover', handleDragOver);
    uploadZone.addEventListener('drop', handleDrop);
    uploadZone.addEventListener('dragleave', handleDragLeave);

    // Note: Click handling is done by the invisible file input overlay

    // Cancel upload
    cancelBtn.addEventListener('click', () => {
        resetVideoUpload();
        document.querySelector('.video-source-options').style.display = 'flex';
        videoUploadSection.style.display = 'none';
    });

    // Confirm upload
    confirmBtn.addEventListener('click', () => {
        console.log('Confirm video upload clicked');
        if (uploadedVideoFile) {
            console.log('Setting up video source with file:', uploadedVideoFile.name);
            hideVideoSourcePopup();
            setupVideoSource(uploadedVideoFile);
            // Don't show EXIF upload popup for video mode
        } else {
            console.log('No video file selected');
        }
    });
}

function showVideoSourcePopup() {
    const popup = document.getElementById('video-source-popup');
    popup.style.display = 'flex';
}

function hideVideoSourcePopup() {
    const popup = document.getElementById('video-source-popup');
    popup.style.display = 'none';
}

function handleVideoFileSelect(event) {
    console.log('handleVideoFileSelect called');
    const file = event.target.files[0];
    if (file && file.type.startsWith('video/')) {
        console.log('Valid video file selected:', file.name);
        uploadedVideoFile = file;
        updateUploadUI(file.name);
        document.getElementById('confirm-video-upload').disabled = false;
    } else {
        console.log('Invalid file selected');
    }
}

function handleDragOver(event) {
    event.preventDefault();
    event.currentTarget.classList.add('dragover');
}

function handleDrop(event) {
    event.preventDefault();
    event.currentTarget.classList.remove('dragover');

    const files = event.dataTransfer.files;
    if (files.length > 0 && files[0].type.startsWith('video/')) {
        uploadedVideoFile = files[0];
        updateUploadUI(files[0].name);
        document.getElementById('confirm-video-upload').disabled = false;
    }
}

function handleDragLeave(event) {
    event.currentTarget.classList.remove('dragover');
}

function updateUploadUI(fileName) {
    const uploadZone = document.querySelector('.upload-zone-video');
    uploadZone.innerHTML = `
    <div class="file-icon">✅</div>
    <div class="upload-text">Đã chọn: ${fileName}</div>
    <div class="upload-subtext">Nhấn "Xác nhận" để sử dụng video này</div>
  `;
}

function resetVideoUpload() {
    uploadedVideoFile = null;
    const uploadZone = document.querySelector('.upload-zone-video');
    uploadZone.innerHTML = `
    <div class="file-icon">🎬</div>
    <div class="upload-text">Chọn video hoặc kéo thả vào đây</div>
    <div class="upload-subtext">Hỗ trợ: MP4, MOV, AVI, WebM</div>
  `;
    document.getElementById('video-file-input').value = '';
    document.getElementById('confirm-video-upload').disabled = true;
}

function setupVideoSource(videoFile) {
    // Use the initVideoFile function from sensors.js
    import('./sensors.js').then(module => {
        module.initVideoFile(videoFile).then(() => {
            console.log('Video source setup complete');
        }).catch(error => {
            console.error('Error setting up video source:', error);
            alert('Không thể thiết lập nguồn video. Vui lòng thử lại.');
        });
    });
}

// Export functions that might be needed by other modules
export function getSelectedVideoSource() {
    return selectedVideoSource;
}

export function getUploadedVideoFile() {
    return uploadedVideoFile;
}

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVideoSourceSelection);
} else {
    initVideoSourceSelection();
}
