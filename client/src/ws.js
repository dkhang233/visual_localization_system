import { showNotification, processInitializationResult, isInitializationActive } from "./ui";
import { compareAndCorrectPosition } from "./sensors";
import { updatePosition } from "./map";


const WS_URL = import.meta.env.VITE_WS_URL;


let ws = new WebSocket(WS_URL);
let reconnectInterval = null;
let initialized = false;

// Xử lý các loại lỗi từ server
function handleServerError(errorData) {
    const { error_code, message, status_code } = errorData;

    console.error(`❌ Server error [${error_code}]:`, message);

    // Xử lý các loại lỗi cụ thể
    switch (error_code) {
        case 'LOCALIZATION_FAILED':
            showNotification("Không thể định vị. Vui lòng thử lại với hình ảnh rõ hơn.", "error");
            break;

        case 'IMAGE_PROCESSING_ERROR':
            showNotification("Lỗi xử lý hình ảnh. Vui lòng kiểm tra định dạng ảnh.", "error");
            break;

        case 'FEATURE_EXTRACTION_ERROR':
            showNotification("Không thể trích xuất đặc trưng từ hình ảnh.", "error");
            break;

        case 'FEATURE_MATCHING_ERROR':
            showNotification("Không tìm thấy điểm tương đồng. Hãy thử từ vị trí khác.", "warning");
            break;

        case 'IMAGE_RETRIEVAL_ERROR':
            showNotification("Lỗi tìm kiếm hình ảnh tương tự.", "error");
            break;

        case 'DEVICE_INFO_ERROR':
        case 'CAMERA_INFO_ERROR':
            showNotification("Thông tin thiết bị không hợp lệ.", "warning");
            break;

        case 'MODEL_LOAD_ERROR':
            showNotification("Lỗi hệ thống AI. Vui lòng thử lại sau.", "error");
            break;

        case 'FILE_NOT_FOUND':
            showNotification("Không tìm thấy dữ liệu bản đồ.", "error");
            break;

        case 'INSUFFICIENT_DATA':
            showNotification("Dữ liệu không đủ để định vị. Hãy chụp ảnh rõ hơn.", "warning");
            break;

        case 'VALIDATION_ERROR':
            showNotification("Dữ liệu gửi lên không hợp lệ.", "warning");
            break;

        case 'WEBSOCKET_ERROR':
            showNotification("Lỗi kết nối WebSocket. Đang thử kết nối lại...", "info");
            attemptReconnect();
            break;

        case 'HTTP_ERROR':
            if (status_code === 404) {
                showNotification("Không tìm thấy dịch vụ.", "error");
            } else if (status_code === 429) {
                showNotification("Quá nhiều yêu cầu. Vui lòng chờ một chút.", "warning");
            } else {
                showNotification(`Lỗi HTTP: ${message}`, "error");
            }
            break;

        case 'INTERNAL_SERVER_ERROR':
        default:
            showNotification("Lỗi hệ thống. Vui lòng thử lại sau.", "error");
            break;
    }
}

// Hàm thử kết nối lại
function attemptReconnect() {
    if (reconnectInterval) return; // Đã đang thử kết nối lại

    reconnectInterval = setInterval(() => {
        showNotification("Đang kết nối lại...", "info");
        ws = new WebSocket(WS_URL);
        initWebSocket();
    }, 5000);
}

function initWebSocket() {
    // Khi kết nối thành công
    ws.onopen = () => {
        console.log("✅ Kết nối WebSocket thành công");
        if (reconnectInterval) {
            clearInterval(reconnectInterval);
            reconnectInterval = null;
        }
    };

    ws.onmessage = (msg) => {
        try {
            const data = JSON.parse(msg.data);
            console.log("📲 Server response:", data);

            // Kiểm tra nếu server trả về lỗi
            if (data.error) {
                handleServerError(data);
                return;
            }

            // Xử lý dữ liệu thành công
            const localizeResult = data.data;
            if (localizeResult && localizeResult.x !== undefined && localizeResult.y !== undefined) {
                // Check if initialization is active
                if (isInitializationActive()) {
                    // Process initialization result
                    const initializationComplete = processInitializationResult(
                        localizeResult.x,
                        localizeResult.y,
                        localizeResult.yaw || 0
                    );

                    // Update position regardless of initialization status
                    updatePosition(localizeResult.x, localizeResult.y, localizeResult.yaw, 0);

                    if (initializationComplete) {
                        console.log(`🎯 Initialization completed successfully`);
                    } else {
                        console.log(`🎯 Initialization in progress: x=${localizeResult.x.toFixed(2)}, y=${localizeResult.y.toFixed(2)}, yaw=${localizeResult.yaw.toFixed(1)}°`);
                    }
                } else {
                    // Normal operation - not in initialization mode
                    // Sử dụng hàm so sánh và hiệu chỉnh vị trí
                    // const correctedPosition = compareAndCorrectPosition({
                    //     x: localizeResult.x,
                    //     y: localizeResult.y,
                    //     yaw: localizeResult.yaw || 0
                    // });

                    // Cập nhật vị trí trên map với vị trí đã hiệu chỉnh
                    updatePosition(localizeResult.x, localizeResult.y, localizeResult.yaw, 0);

                    console.log(`🎯 Vị trí hiệu chỉnh: x=${localizeResult.x.toFixed(2)}, y=${localizeResult.y.toFixed(2)}, yaw=${localizeResult.yaw.toFixed(1)}°`);
                }
            } else {
                showNotification("Dữ liệu định vị không hợp lệ", "warning");
            }
        } catch (error) {
            console.error("❌ Error parsing server response:", error);
            showNotification("Lỗi xử lý dữ liệu từ server", "error");
        }
    };

    ws.onclose = () => {
        showNotification("Mất kết nối với server", "warning");
        attemptReconnect();
    };

    ws.onerror = (err) => {
        console.error("❌ WebSocket error:", err);
        showNotification("Lỗi kết nối mạng", "error");
        attemptReconnect();
    };
}

function sendMessage(data) {
    if (ws.readyState === WebSocket.OPEN) {
        try {
            // Kiểm tra nếu data là một đối tượng Blob (ví dụ: ảnh)
            if (data instanceof Blob) {
                // Chuyển đổi Blob thành ArrayBuffer
                const reader = new FileReader();
                reader.onload = function (event) {
                    try {
                        const arrayBuffer = event.target.result;
                        ws.send(arrayBuffer);
                        console.log("📤 Image sent as ArrayBuffer");
                    } catch (error) {
                        console.error("❌ Error sending image:", error);
                        showNotification("Lỗi gửi hình ảnh", "error");
                    }
                };
                reader.onerror = function () {
                    console.error("❌ Error reading image file");
                    showNotification("Lỗi đọc file hình ảnh", "error");
                };
                reader.readAsArrayBuffer(data);
            } else {
                // Nếu data không phải là Blob, gửi trực tiếp
                ws.send(JSON.stringify(data));
                console.log("📤 Data sent:", data);
            }
        } catch (error) {
            console.error("❌ Error sending message:", error);
            showNotification("Lỗi gửi dữ liệu", "error");
        }
    } else {
        console.error("❌ WebSocket is not open, current state:", ws.readyState);
        showNotification("Chưa kết nối được với server", "warning");

        // Thử kết nối lại nếu chưa đang kết nối lại
        if (ws.readyState === WebSocket.CLOSED) {
            attemptReconnect();
        }
    }
}

// Kiểm tra trạng thái kết nối WebSocket
function getConnectionStatus() {
    const states = {
        [WebSocket.CONNECTING]: "Đang kết nối...",
        [WebSocket.OPEN]: "Đã kết nối",
        [WebSocket.CLOSING]: "Đang đóng kết nối...",
        [WebSocket.CLOSED]: "Đã đóng kết nối"
    };

    return {
        state: ws.readyState,
        message: states[ws.readyState] || "Không xác định"
    };
}

// Đóng kết nối WebSocket một cách an toàn
function closeConnection() {
    if (reconnectInterval) {
        clearInterval(reconnectInterval);
        reconnectInterval = null;
    }

    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
    }
}

export {
    initWebSocket,
    sendMessage,
    getConnectionStatus,
    closeConnection
};
