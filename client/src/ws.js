import { showNotification } from "./ui";
import { updatePosition } from "./map";


const WS_URL = import.meta.env.VITE_WS_URL;


let ws = new WebSocket(WS_URL);
let reconnectInterval = null;
let localizeErrorCount = 0;

// Handle server errors based on error codes
function handleServerError(errorData) {
    const { error_code, message, status_code } = errorData;

    console.error(`Server error [${error_code}]:`, message);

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

// Reconnect websocket
function attemptReconnect() {
    if (reconnectInterval) return;

    reconnectInterval = setInterval(() => {
        showNotification("Đang kết nối lại...", "info");
        ws = new WebSocket(WS_URL);
        initWebSocket();
    }, 10000);
}

function initWebSocket() {
    ws.onopen = () => {
        if (reconnectInterval) {
            clearInterval(reconnectInterval);
            reconnectInterval = null;
        }
    };

    ws.onmessage = (msg) => {
        try {
            const data = JSON.parse(msg.data);

            // Handle server errors
            if (data.error) {
                handleServerError(data);
                return;
            }

            // Handle localization result
            const localizeResult = data.data;
            if (localizeResult && localizeResult.x !== undefined && localizeResult.y !== undefined) {
                updatePosition(localizeResult.x, localizeResult.y, localizeResult.yaw, localizeResult.score, localizeResult.timestamp);
            }
            else {
                localizeErrorCount++;
                if (localizeErrorCount == 5) {
                    showNotification("Vui lòng di chuyển camera ra vị trí dễ nhận biết", "warning");
                    localizeErrorCount = 0; // Reset sau khi thông báo
                }
            }
        } catch (error) {
            console.error("Error parsing server response:", error);
        }
    };

    ws.onclose = () => {
        showNotification("Mất kết nối với server", "warning");
    };

    ws.onerror = (err) => {
        console.error("WebSocket error:", err);
        showNotification("Lỗi kết nối mạng", "error", 1500);
    };
}

function sendMessage(data, timestamp = null) {
    if (ws.readyState === WebSocket.OPEN) {
        try {
            // Kiểm tra nếu data là một đối tượng Blob (ví dụ: ảnh)
            if (data instanceof Blob) {
                // Chuyển đổi Blob thành ArrayBuffer
                const reader = new FileReader();
                reader.onload = function (event) {
                    try {
                        const imageBuffer = event.target.result;

                        if (timestamp) {
                            // Tạo buffer: [8 bytes cho long][image data]
                            const totalBuffer = new ArrayBuffer(8 + imageBuffer.byteLength);
                            const view = new DataView(totalBuffer);

                            // Ghi số long (8 bytes)
                            view.setBigUint64(0, BigInt(timestamp), true);

                            // Ghi dữ liệu hình ảnh
                            new Uint8Array(totalBuffer, 8).set(new Uint8Array(imageBuffer));

                            ws.send(totalBuffer);
                            console.log("Image sent with timestamp:", timestamp);
                        } else {
                            ws.send(imageBuffer);
                            console.log("Image sent without timestamp");
                        }
                    } catch (error) {
                        console.error("Error sending image:", error);
                        showNotification("Lỗi gửi hình ảnh", "error");
                    }
                };
                reader.onerror = function () {
                    console.error("Error reading image file");
                    showNotification("Lỗi đọc file hình ảnh", "error");
                };
                reader.readAsArrayBuffer(data);
            } else {
                // Nếu data không phải là Blob, gửi trực tiếp
                ws.send(JSON.stringify(data));
                console.log("Data sent:", data);
            }
        } catch (error) {
            console.error("Error sending message:", error);
            showNotification("Lỗi gửi dữ liệu", "error");
        }
    } else {
        console.error("WebSocket is not open, current state:", ws.readyState);

        // Reconnect to WebSocket if it's closed
        if (ws.readyState === WebSocket.CLOSED) {
            attemptReconnect();
        }
    }
}

// Get connection status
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
