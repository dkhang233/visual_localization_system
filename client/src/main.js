import { initializeMap } from './map.js';
import { initCamera } from './sensors.js';
import { initUI } from './ui.js';
import { initWebSocket } from './ws.js';
import { initVideoSourceSelection } from './videoSource.js';

initializeMap();
initUI();
// initCamera(); // Camera will be initialized after user selects source
initWebSocket();
initVideoSourceSelection();
















