// ================= FREE OPENSTREETMAP (NO API KEY EVER) =================
const map = L.map('map', { zoomControl: false, attributionControl: false }).setView([22.3569, 88.4320], 16);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);

let routeCoords = [];
let routeLine = L.polyline([], { color: '#00f3ff', weight: 4, opacity: 0.95 }).addTo(map);
let userMarker = L.circleMarker([22.3569, 88.4320], {
    radius: 7,
    fillColor: '#00f3ff',
    color: '#ffffff',
    weight: 2,
    fillOpacity: 1
}).addTo(map);

// ================= CAPACITOR BACKGROUND PLUGIN =================
const BackgroundGeolocation =
    window.Capacitor &&
    window.Capacitor.isNativePlatform &&
    window.Capacitor.isNativePlatform() &&
    window.Capacitor.Plugins &&
    window.Capacitor.Plugins.BackgroundGeolocation
        ? window.Capacitor.Plugins.BackgroundGeolocation
        : null;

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
let speedHistory = [];

function setTicker(tag, msg) {
    document.getElementById('ticker').innerText = `[${tag}] ${msg}`;
}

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
    const arcTotal = 462;
    const ratio = Math.min(speedKmh / maxGauge, 1);
    document.getElementById('speedArc').style.strokeDashoffset = arcTotal - arcTotal * ratio;
    document.getElementById('speedVal').innerText = speedKmh.toFixed(1);

    if (speedKmh > maxSpeed) {
        maxSpeed = speedKmh;
        document.getElementById('maxSpeedVal').innerText = maxSpeed.toFixed(1);
    }

    const st = document.getElementById('rideStatus');
    if (speedKmh < 1.5) st.innerText = 'STATIONARY';
    else if (speedKmh < 15) st.innerText = 'CRUISING';
    else if (speedKmh < 30) st.innerText = 'FAST PACE';
    else st.innerText = 'HYPER SPEED';

    document.getElementById('distVal').innerText = (totalMeters / 1000).toFixed(2);

    if (lat != null && lon != null) {
        document.getElementById('coordTag').innerText = `LAT:${lat.toFixed(5)} LON:${lon.toFixed(5)} (±${Math.round(acc)}m)`;
        userMarker.setLatLng([lat, lon]);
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
        if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    } catch (e) {}
}

function releaseWakeLock() {
    if (wakeLock) {
        wakeLock.release().catch(() => {});
        wakeLock = null;
    }
}

// ================= SMART ANTI-DRIFT GPS FILTER =================
function handlePosition(latitude, longitude, speed, accuracy, now) {
    const acc = accuracy != null ? accuracy : 999;

    document.getElementById('gpsDot').className = 'dot locked';
    document.getElementById('gpsText').innerText = `±${Math.round(acc)}m`;

    // ২০ মিটারের বেশি দুর্বল (ঘরের ভেতরের) সিগন্যাল হলে স্পিড ০ দেখাবে, ভুল ডিস্টেন্স যোগ করবে না
    if (acc > 20) {
        setTicker('GPS', `WEAK SIGNAL (±${Math.round(acc)}m) — GO OUTDOORS`);
        updateUI(0, latitude, longitude, acc);
        return;
    }

    let rawSpeed = speed != null && speed >= 0 ? speed * 3.6 : 0;

    if (lastPos) {
        const dist = calcDistance(lastPos.lat, lastPos.lon, latitude, longitude);
        const dt = (now - lastPos.time) / 1000;

        // অন্তত ৪ মিটার না নড়লে (দাঁড়িয়ে থাকলে) স্পিড ০ থাকবে
        if (dist >= 4 && dt > 0.5) {
            const calcSpd = (dist / dt) * 3.6;
            if (calcSpd < 100) {
                totalMeters += dist;
                if (speed == null) rawSpeed = calcSpd;
                lastPos = { lat: latitude, lon: longitude, time: now };
                routeCoords.push([latitude, longitude]);
                routeLine.setLatLngs(routeCoords);
            }
        } else {
            rawSpeed = 0;
        }
    } else {
        lastPos = { lat: latitude, lon: longitude, time: now };
        routeCoords.push([latitude, longitude]);
        routeLine.setLatLngs(routeCoords);
        setTicker('GPS', 'SATELLITE LOCKED — TRACKING ACTIVE');
    }

    // ১.৮ কিমি/ঘণ্টার নিচের ছোট GPS নড়াচড়া ০ করে দেবে
    if (rawSpeed < 1.8) rawSpeed = 0;

    // শেষ ৩টি স্পিডের গড় (Smoothing) যাতে স্পিড হুটহাট লাফিয়ে না ওঠে
    speedHistory.push(rawSpeed);
    if (speedHistory.length > 3) speedHistory.shift();
    const smoothSpeed = speedHistory.reduce((a, b) => a + b, 0) / speedHistory.length;

    setTicker('TRK', `DIST: ${(totalMeters / 1000).toFixed(2)} KM | SPD: ${smoothSpeed.toFixed(1)} KM/H`);
    updateUI(smoothSpeed, latitude, longitude, acc);
}

// ================= START / STOP =================
async function toggleTracking() {
    const btn = document.getElementById('startBtn');

    if (!isTracking) {
        isTracking = true;
        btn.innerText = 'STOP RIDE';
        btn.classList.add('active');
        document.getElementById('gpsText').innerText = 'LOCKING';
        startTimer();

        if (BackgroundGeolocation) {
            usingNativeBg = true;
            setTicker('GPS', 'STARTING BACKGROUND SERVICE...');
            try {
                watchId = await BackgroundGeolocation.addWatcher(
                    {
                        backgroundTitle: 'NEXUS HUD ACTIVE',
                        backgroundMessage: 'Tracking speed & distance...',
                        requestPermissions: true,
                        stale: false,
                        distanceFilter: 4
                    },
                    (location, error) => {
                        if (error) {
                            document.getElementById('gpsDot').className = 'dot err';
                            document.getElementById('gpsText').innerText = 'ERROR';
                            if (error.code === 'NOT_AUTHORIZED') {
                                setTicker('ERR', 'ALLOW LOCATION "ALL THE TIME"');
                                BackgroundGeolocation.openSettings();
                            }
                            return;
                        }
                        if (!location) return;
                        handlePosition(location.latitude, location.longitude, location.speed, location.accuracy, location.time || Date.now());
                    }
                );
            } catch (e) {
                setTicker('ERR', 'GPS FAILED');
                isTracking = false;
                btn.innerText = 'START RIDE';
                btn.classList.remove('active');
                clearInterval(timerInterval);
            }
        } else {
            usingNativeBg = false;
            requestWakeLock();
            setTicker('GPS', 'SEARCHING SATELLITES...');
            watchId = navigator.geolocation.watchPosition(
                (pos) => handlePosition(pos.coords.latitude, pos.coords.longitude, pos.coords.speed, pos.coords.accuracy, pos.timestamp || Date.now()),
                (err) => {
                    document.getElementById('gpsDot').className = 'dot err';
                    document.getElementById('gpsText').innerText = 'ERROR';
                    setTicker('ERR', err.message.toUpperCase());
                },
                { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
            );
        }
    } else {
        isTracking = false;
        btn.innerText = 'START RIDE';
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
        setTicker('SYS', 'TRACKING PAUSED');
    }
}

function resetTracker() {
    if (isTracking) toggleTracking();
    totalMeters = 0;
    maxSpeed = 0;
    elapsedSeconds = 0;
    startTimeMs = null;
    lastPos = null;
    speedHistory = [];
    routeCoords = [];
    routeLine.setLatLngs([]);
    document.getElementById('speedVal').innerText = '0.0';
    document.getElementById('speedArc').style.strokeDashoffset = 462;
    document.getElementById('distVal').innerText = '0.00';
    document.getElementById('maxSpeedVal').innerText = '0.0';
    document.getElementById('timeVal').innerText = '00:00';
    document.getElementById('rideStatus').innerText = 'STANDBY';
    setTicker('SYS', 'ALL DATA RESET');
}

function setTheme(themeClass) {
    document.body.className = themeClass;
    const color = themeClass === 'theme-green' ? '#00ff66' : themeClass === 'theme-red' ? '#ff2a5f' : '#00f3ff';
    routeLine.setStyle({ color });
    userMarker.setStyle({ fillColor: color });
}