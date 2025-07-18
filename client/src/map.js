import Map from 'ol/Map';
import View from 'ol/View';
import Feature from 'ol/Feature';
import VectorSource from 'ol/source/Vector';
import VectorLayer from 'ol/layer/Vector';
import { Stroke, Style, Icon, Fill, Text } from 'ol/style';
import { getCenter } from 'ol/extent';
import { defaults as defaultInteractions } from 'ol/interaction/defaults';
import DragRotateAndZoom from 'ol/interaction/DragRotateAndZoom';
import GeoJSON from 'ol/format/GeoJSON';
import Point from 'ol/geom/Point';
import Polygon from 'ol/geom/Polygon';
import LineString from 'ol/geom/LineString';
import { showNotification } from './ui';

const labZoom = 23.4; // Zoom level for lab map
const corridorZoom = 24.2; // Zoom level for corridor map
const labCenter = [1.5, 0]; // Center coordinates for corridor map
const corridorCenter = [1.65, 2.5]; // Center coordinates for lab map

let currentMapData = null;
let map;
let vectorSource;
let currentLocation = null;
let lastAcceptedPosition = null;
let positionForInitialize = [];
let rotating = false;
let translating = false;
let rotationEnabled = true;
let vote = 0;
let isInitializing = true;

const styleMap = {
    room: createFillStyle('rgba(255, 255, 255, 1)', 'black', 2),
    wall: createFillStyle('rgba(255, 255, 255, 1)', 'black', 2),
    table: createStrokeStyle('gray', 0.5),
    default: createStrokeStyle('white', 2),
};

function createFillStyle(fillColor, strokeColor, strokeWidth) {
    return new Style({
        stroke: new Stroke({ color: strokeColor, width: strokeWidth }),
        fill: new Fill({ color: fillColor })
    });
}

function createStrokeStyle(strokeColor, strokeWidth) {
    return new Style({ stroke: new Stroke({ color: strokeColor, width: strokeWidth }) });
}

function createLabelStyle(className, displayName) {
    let iconSrc = null;
    let scale = 1;
    if (className.startsWith("wc")) iconSrc = 'static/wc-icon.png';
    else if (className.startsWith("tech")) iconSrc = 'static/technical-icon.png';
    else if (className.startsWith("lift")) {
        iconSrc = 'static/lift-icon.png';
        scale = 0.6;
    }
    else if (className.startsWith("exit")) iconSrc = 'static/stairs-icon.png';


    return new Style({
        image: iconSrc
            ? new Icon({
                crossOrigin: 'anonymous',
                anchor: [0.5, 1.2],
                src: iconSrc,
                scale: scale
            })
            : undefined,
        text: new Text({
            text: displayName,
            font: '14px Arial',
            fill: new Fill({ color: '#000' }),
            stroke: new Stroke({ color: '#fff', width: 2 })
        })
    });
}

function createDisplayName(className) {
    if (className.startsWith("wc")) return "WC";
    if (className.startsWith("tech")) return "Kỹ Thuật";
    if (className.startsWith("lift")) return "Thang máy";
    if (className.startsWith("exit")) return "Thang bộ";
    if (className.startsWith("mechanic")) return "Trường cơ khí";
    return className.toUpperCase();
}

async function getMapData() {
    return currentMapData;
}

async function loadMap(mapType) {
    const geojsonObject = await getMapData();
    const mapFeatures = new GeoJSON().readFeatures(geojsonObject);
    const labelFeatures = [];

    mapFeatures.forEach(feature => {
        let className = feature.get('class');
        let style = styleMap[className?.split('-')[0]] || styleMap.default;
        let displayName = createDisplayName(className);

        feature.setStyle(style);
        if (className?.startsWith('wall')) return;

        const center = getCenter(feature.getGeometry().getExtent());
        const labelFeature = new Feature({ geometry: new Point(center) });
        labelFeature.setStyle(createLabelStyle(className, displayName));
        labelFeatures.push(labelFeature);
    });

    if (vectorSource) {
        vectorSource.clear();
        vectorSource.addFeatures([...mapFeatures, ...labelFeatures]);
    } else {
        vectorSource = new VectorSource({ features: [...mapFeatures, ...labelFeatures] });

    }


    if (map) {
        const view = map.getView();
        const newCenter = mapType === 'corridor' ? corridorCenter : labCenter;
        const newZoom = mapType === 'corridor' ? corridorZoom : labZoom;

        view.animate({
            center: newCenter,
            zoom: newZoom,
            rotation: 0,
            duration: 1000
        });
    }
    else {
        const vectorLayer = new VectorLayer({
            source: vectorSource,
            updateWhileInteracting: true,
            updateWhileAnimating: true
        });

        const backgroundLayer = new VectorLayer({
            source: new VectorSource({
                features: [
                    new Feature({
                        geometry: new Polygon([[[-180, -90], [180, -90], [180, 90], [-180, 90], [-180, -90]]])
                    })
                ]
            }),
            style: new Style({ fill: new Fill({ color: '#cccccc' }) }),
            updateWhileInteracting: true,
            updateWhileAnimating: true
        });

        map = new Map({
            target: 'map',
            interactions: defaultInteractions({
                zoomDelta: 5
            }).extend([new DragRotateAndZoom()]),
            layers: [backgroundLayer, vectorLayer],
            view: new View({
                center: mapType === 'corridor' ? corridorCenter : labCenter,
                zoom: mapType === 'corridor' ? corridorZoom : labZoom
            })
        });
    }
}


async function updatePosition(x, y, yaw, score, timestamp) {
    // Check if the score is below the threshold
    console.log(`SCORE: ${score}`);
    // if (score < 20)
    //     return;

    let position = [x, y];

    if (lastAcceptedPosition && lastAcceptedPosition.timestamp && timestamp - lastAcceptedPosition.timestamp > 10000)
        isInitializing = true;

    if (isInitializing) {
        positionForInitialize.push({ position: position, timestamp: timestamp, score: score });
        let vote = 0;
        let highestVote = 0;
        let bestPosition = null;
        let voteThreshold = 0;
        if (positionForInitialize.length >= 8) {
            for (let i = 0; i < positionForInitialize.length; i++) {
                for (let j = 0; j < positionForInitialize.length; j++) {
                    if (i === j) continue;

                    let distance = Math.hypot(positionForInitialize[i].position[0] - positionForInitialize[j].position[0], positionForInitialize[i].position[1] - positionForInitialize[j].position[1]);
                    let threshold = 0.5 * (positionForInitialize[i].timestamp - positionForInitialize[j].timestamp) / 1000; // Adjust threshold based on time difference
                    threshold = threshold < 0 ? threshold * -1 : threshold; // Ensure threshold is positive
                    // console.log(`Distance: ${distance}, Threshold: ${threshold}`);
                    if (distance <= threshold) {
                        vote += 1 / (1 + Math.exp(-(positionForInitialize[j].score - 30)));
                    }
                }
                vote += 1 / (1 + Math.exp(-(positionForInitialize[i].score - 30))); // Add score-based vote
                if (vote >= highestVote) {
                    // console.log(`Vote for position ${i}: ${vote}, Highest vote: ${highestVote}, Number of positions: ${positionForInitialize.length}`);
                    highestVote = vote;
                    bestPosition = positionForInitialize[i].position;
                }
                vote = 0; // Reset vote for next position
                // voteThreshold += 1 / (1 + Math.exp(-(positionForInitialize[i].score - 30))); // Accumulate threshold
            }
            if (highestVote <= 11 && highestVote < 0.6 * positionForInitialize.length) {
                showNotification(`Đang khởi tạo vị trí ${highestVote} < ${0.6 * positionForInitialize.length} `, "info");
                return;
            }
            position = bestPosition;
            lastAcceptedPosition = { position: position, timestamp: timestamp };
            isInitializing = false;
            console.log(`Initialization complete with vote: ${highestVote}, voteThreshold: ${voteThreshold}`);
            showNotification("Khởi tạo vị trí thành công", "success");
            positionForInitialize = []; // Reset after initialization
        }
        else {
            return;
        }
    }

    // If currentLocation marker is not defined, create it
    if (!currentLocation) {
        currentLocation = new Feature({ geometry: new Point(position) });
        currentLocation.setStyle(
            new Style({
                image: new Icon({
                    crossOrigin: 'anonymous',
                    anchor: [0.5, 0.5],
                    src: 'static/current-location.png',
                    scale: 0.4,
                    rotateWithView: true
                }),
                zIndex: 2
            })
        );
        vectorSource.addFeature(currentLocation);
    }

    if (lastAcceptedPosition) {
        let [prevX, prevZ] = lastAcceptedPosition.position;
        let distance = Math.hypot(position[0] - prevX, position[1] - prevZ);
        let threshold = 0.3 * (timestamp - lastAcceptedPosition.timestamp) / 1000; // Adjust threshold based on time difference
        threshold = threshold < 0 ? threshold * -1 : threshold; // Ensure threshold is positive
        if (distance > threshold) {
            showNotification(`Hãy chậm lại chút (${distance.toFixed(2)} > ${threshold.toFixed(2)})`, "warning");
            return;
        }

        currentLocation.getGeometry().setCoordinates(position);
        const icon = currentLocation.getStyle().getImage();
        if (icon) icon.setRotation(yaw);
        drawLine([prevX, prevZ], position);
    }

    lastAcceptedPosition = { position: position, timestamp: timestamp };
    updateView(position, yaw);
}

function drawLine(start, end, color = 'blue', width = 1) {
    const line = new Feature({ geometry: new LineString([start, end]) });
    line.setStyle(new Style({ stroke: new Stroke({ color, width }) }));
    vectorSource.addFeature(line);
}

function updateView(position, yaw) {
    const view = map.getView();
    const [x, y] = position;

    // Lấy tâm hiện tại của map và kích thước map
    const currentCenter = view.getCenter();
    const mapSize = map.getSize();

    // Tính toán khoảng cách pixel giữa marker và trung tâm map
    const markerPixel = map.getPixelFromCoordinate(position);
    const centerPixel = [mapSize[0] / 2, mapSize[1] / 2];

    const pixelDistance = Math.sqrt(
        Math.pow(markerPixel[0] - centerPixel[0], 2) +
        Math.pow(markerPixel[1] - centerPixel[1], 2)
    );

    // **SMOOTH FOLLOWING với BUFFER ZONE**
    const bufferZone = 30; // Vùng buffer (px)
    const maxDistance = 50; // Khoảng cách tối đa trước khi dịch chuyển ngay lập tức

    if (pixelDistance > bufferZone && !translating) {
        translating = true;

        // Tính toán vị trí trung tâm mới
        let newCenter;
        let animationDuration;

        if (pixelDistance > maxDistance) {
            // Di chuyển nhanh nếu marker quá xa
            newCenter = position;
            animationDuration = 800;
        } else {
            // Di chuyển smooth về hướng marker
            const factor = (pixelDistance - bufferZone) / (maxDistance - bufferZone);
            const [centerX, centerY] = currentCenter;

            newCenter = [
                centerX + (x - centerX) * factor * 0.6,
                centerY + (y - centerY) * factor * 0.6
            ];
            animationDuration = 1200;
        }

        view.animate({
            center: newCenter,
            duration: animationDuration,
            easing: (t) => t * (2 - t)
        }, () => {
            translating = false;
        });
    }

    // Chỉ xoay map nếu rotationEnabled = true và yaw hợp lệ
    if (rotationEnabled && yaw !== undefined && yaw !== null && !isNaN(yaw)) {
        const currentRotation = view.getRotation();
        const targetRotation = -yaw;

        const normalizeAngle = (angle) => {
            while (angle > Math.PI) angle -= 2 * Math.PI;
            while (angle < -Math.PI) angle += 2 * Math.PI;
            return angle;
        };

        const normalizedCurrent = normalizeAngle(currentRotation);
        const normalizedTarget = normalizeAngle(targetRotation);

        // Tính toán sự khác biệt góc ngắn nhất
        let diff = normalizedTarget - normalizedCurrent;
        if (diff > Math.PI) diff -= 2 * Math.PI;
        if (diff < -Math.PI) diff += 2 * Math.PI;

        const diffAbs = Math.abs(diff);

        const thresholdDeg = 10;
        const thresholdRad = thresholdDeg * Math.PI / 180;

        if (diffAbs > thresholdRad && !rotating) {
            rotating = true;
            view.animate({
                rotation: targetRotation,
                duration: 800,
            }, () => {
                rotating = false;
            });
        }
    }
}

// Hàm để toggle chế độ xoay
function toggleRotation() {
    rotationEnabled = !rotationEnabled;
    return rotationEnabled;
}

// Hàm debug để kiểm tra trạng thái
function getRotationStatus() {
    return {
        enabled: rotationEnabled,
        rotating: rotating,
        translating: translating
    };
}

// Hàm để tải dữ liệu map
async function loadMapData(mapType) {
    try {
        const mapResponse = await fetch(`static/${mapType}-map.json`);
        currentMapData = await mapResponse.json();
    } catch (error) {
        console.error(`Error loading ${mapType} data:`, error);
    }
}

// Hàm để chuyển đổi map
async function switchMap(mapType) {
    await loadMapData(mapType);

    // Reset tất cả trạng thái và dữ liệu vị trí
    step = 0;
    currentLocation = null;
    lastAcceptedPosition = null;
    rotating = false;
    translating = false;
    rejectedFactor = 1;

    await loadMap(mapType);

    console.log(`Switched to ${mapType} map, rotation enabled: ${rotationEnabled}`);
}

// Initialize map with default corridor data
async function initializeMap() {
    await loadMapData("corridor");
    await loadMap("corridor");
}

export { loadMap, updatePosition, toggleRotation, switchMap, initializeMap, getRotationStatus };
