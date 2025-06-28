const API_URL = import.meta.env.VITE_API_URL;

async function sendDeviceModel(deviceModel) {
    try {
        const response = await fetch(`${API_URL}/device`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ device: deviceModel })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log("Device model sent successfully:", data);
    } catch (error) {
        console.error("Error sending device model:", error);
    }

}

async function sendCameraInfo(cameraData) {
    try {
        const response = await fetch(`${API_URL}/camera`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                focal_length: cameraData.focalLength,
                width: cameraData.width,
                height: cameraData.height,
                model: cameraData.model,
                make: cameraData.make,
                sensor_width: cameraData.sensorWidth,
                sensor_height: cameraData.sensorHeight
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log("Camera info sent successfully:", data);
        return data;
    } catch (error) {
        console.error("Error sending camera info:", error);
        throw error;
    }
}

async function debug(bug) {
    await fetch(`${API_URL}/debug`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ bug })
    })
}

export { sendDeviceModel, sendCameraInfo }