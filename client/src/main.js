import { initializeMap } from './map-handler.js';
import { initUI } from './ui-handler.js';
import { initializeEstimateData, initWebSocket } from './ws-handler.js';

initializeMap();
initializeEstimateData();
initUI();
initWebSocket(); // Ensure WebSocket is initialized after UI and map
















