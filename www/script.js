// ================= MAP SETUP (DARK CYBERPUNK) =================
const map = L.map('map', { zoomControl: false, attributionControl: false }).setView([22.5726, 88.3639], 15);
L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19 }).addTo(map);

let routeCoords = [];
let routeLine = L.polyline([], { color: '#00f3ff', weight: 4, opacity: 0.9 }).addTo(map);
let userMarker = L.circleMarker([22.5726, 88.3639], {
    radius: 7,
    fillColor: '#00f3ff',
    color: '#ffffff',
    weight: 2,
    fillOpacity: 1
}).addTo(map);

// ================= CAPACITOR BACKGROUND PLUGIN DETECTION =================
const BackgroundGeolocation =
    window.Capacitor &&
    window.Capacitor.isNativePlatform &&
    window.Capacitor.isNativePlatform() &&
    window.Capacitor.Plugins &&
    window.Capacitor.Plugins.BackgroundGeolocation
        ? window.Capacitor.Plugins.BackgroundGeolocation
        : null;

// ================= TRACKING VARIABLES =================
let watchId = null;
let usingNativeBg = false;
let isTracking = false;
let totalMeters = 0;
let maxSpeed = 0;
let lastPos = null;
let timerInterval = null;
let startTimeMs = null;
let elapsedSeconds = 0;
let wakeLock = null;

// Demo Simulation Variables
let simInterval = null;
let isDemo = false;

function log(tag, msg) {
    const term = document.getElementById('terminal');
    const time = new Date().toTimeString().split(' ')[0];
    term.innerHTML += `<div><span>[${tag} ${time}]</span> ${msg}</div>`;
    term.scrollTop = term.scrollHeight;
}

// Haversine Formula: দুটো GPS পয়েন্টের মধ্যে দূরত্ব (মিটারে)
function calcDistance(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1 * Math.PI / 180) *
        Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function updateUI(speedKmh, lat, lon, acc) {
    const maxGauge = 60;
    const arcTotal = 471;
    const ratio = Math.min(speedKmh / maxGauge, 1);
    document.getElementById('speedArc').style.strokeDashoffset = arcTotal - arcTotal * ratio;

    document.getElementById('speedVal').innerText = speedKmh.toFixed(1);

    if (speedKmh > maxSpeed) {
        maxSpeed = speedKmh;
        document.getElementById('maxSpeedVal').innerText = maxSpeed.toFixed(1);
    }

    const st = document.getElementById('rideStatus');
    if (speedKmh < 1) st.innerText = 'STATIONARY';
    else if (speedKmh < 15) st.innerText = 'CRUISING';
    else if (speedKmh < 30) st.innerText = 'FAST PACE';
    else st.innerText = 'HYPER SPEED';

    document.getElementById('distVal').innerText = (totalMeters / 1000).toFixed(2);
    document.getElementById('meterVal').innerText = Math.round(totalMeters) + ' m';

    if (lat != null && lon != null) {
        document.getElementById('coordTag').innerText = `LAT:${lat.toFixed(5)} LON:${lon.toFixed(5)} (±${Math.round(acc)}m)`;
        userMarker.setLatLng([lat, lon]);
        routeCoords.push([lat, lon]);
        routeLine.setLatLngs(routeCoords);
        map.setView([lat, lon], 17);
    }
}

function startTimer() {
    startTimeMs = Date.now() - elapsedSeconds * 1000;
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        elapsedSeconds = Math.floor((Date.now() - startTimeMs) / 1000);
        const m = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
        const s = String(elapsedSeconds % 60).padStart(2, '0');
        document.getElementById('timeVal').innerText = `${m}:${s}`;
    }, 1000);
}

async function requestWakeLock() {
    try {
        if ('wakeLock' in navigator) {
            wakeLock = await navigator.wakeLock.request('screen');
            log('PWR', 'SCREEN WAKE LOCK ENGAGED.');
        }
    } catch (e) {}
}

function releaseWakeLock() {
    if (wakeLock) {
        wakeLock.release().catch(() => {});
        wakeLock = null;
    }
}

// ব্রাউজার ও ব্যাকগ্রাউন্ড প্লাগইন—দুই জায়গার ডেটা একই ফিল্টারে প্রসেস হবে
function handlePosition(latitude, longitude, speed, accuracy, now) {
    const acc = accuracy != null ? accuracy : 999;

    document.getElementById('gpsDot').className = 'dot locked';
    document.getElementById('gpsText').innerText = `LOCKED ±${Math.round(acc)}m`;

    // Noise Filter: ৩০ মিটারের বেশি দুর্বল সিগন্যাল বাদ দেবে
    if (acc > 30) {
        log('FLT', `WEAK SIGNAL (±${Math.round(acc)}m) - IGNORED`);
        return;
    }

    let currentSpeed = speed != null && speed >= 0 ? speed * 3.6 : 0;

    if (lastPos) {
        const dist = calcDistance(lastPos.lat, lastPos.lon, latitude, longitude);
        const dt = (now - lastPos.time) / 1000;

        // ৩ মিটারের কম নড়লে (দাঁড়িয়ে থাকলে) ডিস্টেন্স যোগ করবে না
        if (dist >= 3 && dt > 0) {
            const calcSpd = (dist / dt) * 3.6;
            if (calcSpd < 120) {
                totalMeters += dist;
                if (speed == null) currentSpeed = calcSpd;
                lastPos = { lat: latitude, lon: longitude, time: now };
                log('TRK', `+${dist.toFixed(1)}m | SPD: ${currentSpeed.toFixed(1)} km/h`);
            }
        } else if (dist < 3) {
            currentSpeed = 0;
        }
    } else {
        lastPos = { lat: latitude, lon: longitude, time: now };
        log('GPS', 'ORIGIN LOCKED. READY TO MOVE.');
    }

    updateUI(currentSpeed, latitude, longitude, acc);
}

// ================= LIVE GPS TRACKING =================
async function toggleTracking() {
    if (isDemo) toggleDemo();
    const btn = document.getElementById('startBtn');

    if (!isTracking) {
        isTracking = true;
        btn.innerText = 'STOP';
        btn.classList.add('active');
        document.getElementById('gpsText').innerText = 'LOCKING...';
        startTimer();

        if (BackgroundGeolocation) {
            usingNativeBg = true;
            log('GPS', 'NATIVE BACKGROUND SERVICE INITIATED...');
            try {
                watchId = await BackgroundGeolocation.addWatcher(
                    {
                        backgroundTitle: 'NEXUS HUD ACTIVE',
                        backgroundMessage: 'Tracking distance & speed in background...',
                        requestPermissions: true,
                        stale: false,
                        distanceFilter: 3
                    },
                    (location, error) => {
                        if (error) {
                            document.getElementById('gpsDot').className = 'dot err';
                            document.getElementById('gpsText').innerText = 'GPS ERROR';
                            if (error.code === 'NOT_AUTHORIZED') {
                                log('ERR', 'ALLOW LOCATION "ALL THE TIME" IN SETTINGS.');
                                BackgroundGeolocation.openSettings();
                            } else {
                                log('ERR', (error.message || error.code || 'LOCATION ERROR').toUpperCase());
                            }
                            return;
                        }
                        if (!location) return;
                        handlePosition(
                            location.latitude,
                            location.longitude,
                            location.speed,
                            location.accuracy,
                            location.time || Date.now()
                        );
                    }
                );
            } catch (e) {
                log('ERR', 'BG PLUGIN FAILED: ' + (e.message || e));
                isTracking = false;
                btn.innerText = 'START';
                btn.classList.remove('active');
                clearInterval(timerInterval);
            }
        } else {
            usingNativeBg = false;
            if (!navigator.geolocation) {
                log('ERR', 'GPS NOT SUPPORTED ON THIS DEVICE.');
                isTracking = false;
                btn.innerText = 'START';
                btn.classList.remove('active');
                clearInterval(timerInterval);
                return;
            }
            requestWakeLock();
            log('GPS', 'BROWSER GPS UPLINK INITIATED...');
            watchId = navigator.geolocation.watchPosition(
                (pos) => {
                    const { latitude, longitude, speed, accuracy } = pos.coords;
                    handlePosition(latitude, longitude, speed, accuracy, pos.timestamp || Date.now());
                },
                (err) => {
                    document.getElementById('gpsDot').className = 'dot err';
                    document.getElementById('gpsText').innerText = 'GPS ERROR';
                    log('ERR', err.message.toUpperCase());
                },
                { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
            );
        }
    } else {
        isTracking = false;
        btn.innerText = 'START';
        btn.classList.remove('active');
        if (usingNativeBg && BackgroundGeolocation && watchId !== null) {
            await BackgroundGeolocation.removeWatcher({ id: watchId }).catch(() => {});
        } else if (watchId !== null) {
            navigator.geolocation.clearWatch(watchId);
        }
        watchId = null;
        clearInterval(timerInterval);
        releaseWakeLock();
        document.getElementById('gpsDot').className = 'dot';
        document.getElementById('gpsText').innerText = 'PAUSED';
        log('SYS', 'TRACKING PAUSED.');
    }
}

// ================= DEMO TEST MODE =================
function toggleDemo() {
    if (isTracking) toggleTracking();
    const btn = document.getElementById('simBtn');

    if (!isDemo) {
        isDemo = true;
        btn.innerText = 'STOP SIM';
        btn.classList.add('active');
        document.getElementById('gpsDot').className = 'dot locked';
        document.getElementById('gpsText').innerText = 'SIMULATION';
        startTimer();
        log('SIM', 'CYBER RIDE SIMULATION STARTED...');

        let simLat = 22.3569;
        let simLon = 88.4320;
        let simSpd = 8;

        simInterval = setInterval(() => {
            simSpd = Math.max(5, Math.min(38, simSpd + (Math.random() * 8 - 3.5)));
            const stepMeters = (simSpd * 1000) / 3600;
            totalMeters += stepMeters;
            simLat += 0.00006;
            simLon += 0.00004;
            updateUI(simSpd, simLat, simLon, 4);
            log('SIM', `SPD:${simSpd.toFixed(1)} km/h | DIST:${(totalMeters / 1000).toFixed(2)} km`);
        }, 1000);
    } else {
        isDemo = false;
        btn.innerText = 'DEMO';
        btn.classList.remove('active');
        clearInterval(simInterval);
        clearInterval(timerInterval);
        document.getElementById('gpsDot').className = 'dot';
        document.getElementById('gpsText').innerText = 'STANDBY';
        log('SIM', 'SIMULATION TERMINATED.');
    }
}

function resetTracker() {
    if (isTracking) toggleTracking();
    if (isDemo) toggleDemo();
    totalMeters = 0;
    maxSpeed = 0;
    elapsedSeconds = 0;
    startTimeMs = null;
    lastPos = null;
    routeCoords = [];
    routeLine.setLatLngs([]);
    document.getElementById('speedVal').innerText = '0.0';
    document.getElementById('speedArc').style.strokeDashoffset = 471;
    document.getElementById('distVal').innerText = '0.00';
    document.getElementById('meterVal').innerText = '0 m';
    document.getElementById('maxSpeedVal').innerText = '0.0';
    document.getElementById('timeVal').innerText = '00:00';
    document.getElementById('rideStatus').innerText = 'SYSTEM READY';
    log('SYS', 'ALL TELEMETRY DATA WIPED.');
}

function setTheme(themeClass) {
    document.body.className = themeClass;
    const color = themeClass === 'theme-green' ? '#00ff66' : themeClass === 'theme-red' ? '#ff2a5f' : '#00f3ff';
    routeLine.setStyle({ color });
    userMarker.setStyle({ fillColor: color });
    log('UI', `THEME SWITCHED: ${themeClass ? themeClass.toUpperCase() : 'CYAN HUD'}`);
}