import { initializeMap } from './map.js';
import { initSensors } from './sensors.js';
import { initUI, createImageUploadOverlay } from './ui.js';
import { initWebSocket } from './ws.js';



initializeMap();
initUI();
initSensors();
initWebSocket(); // Ensure WebSocket is initialized after UI and map
















