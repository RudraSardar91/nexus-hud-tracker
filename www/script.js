// ================= FREE OPENSTREETMAP (NO API KEY) =================
const map = L.map('map', { zoomControl: false, attributionControl: false }).setView([22.3569, 88.4320], 16);
const cyberTile = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
const satTile = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 });
let isSatMode = false;

function toggleMapStyle() {
    isSatMode = !isSatMode;
    if (isSatMode) {
        map.removeLayer(cyberTile);
        satTile.addTo(map);
        document.body.classList.add('sat-mode');
        document.getElementById('mapStyleBtn').classList.add('active');
    } else {
        map.removeLayer(satTile);
        cyberTile.addTo(map);
        document.body.classList.remove('sat-mode');
        document.getElementById('mapStyleBtn').classList.remove('active');
    }
    playChime('tap');
}

let routeCoords = [];
let routeLine = L.polyline([], { color: '#00f3ff', weight: 4, opacity: 0.95 }).addTo(map);

// Custom Directional Arrow Marker (Rotates with Phone Compass)
const arrowIcon = L.divIcon({
    className: 'nav-arrow-wrap',
    html: `<svg class="nav-arrow" id="userArrow" viewBox="0 0 24 24" fill="#00f3ff" stroke="#ffffff" stroke-width="1.5">
             <polygon points="12,2 21,21 12,17 3,21"/>
           </svg>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17]
});
let userMarker = L.marker([22.3569, 88.4320], { icon: arrowIcon }).addTo(map);

// Fix Auto-Zoom & Drag Bug
let autoFollow = true;
map.on('dragstart zoomstart', () => {
    autoFollow = false;
    if (mapRotateEnabled) {
        mapRotateEnabled = false;
        const btn = document.getElementById('rotateMapBtn');
        const rotator = document.getElementById('map-rotator');
        if (btn) btn.classList.remove('active');
        if (rotator) {
            rotator.classList.remove('rotating');
            rotator.style.transform = 'rotate(0deg)';
        }
        setTimeout(() => map.invalidateSize(), 260);
    }
});

function recenterMap() {
    autoFollow = true;
    playChime('tap');
    const pos = lastPos ? [lastPos.lat, lastPos.lon] : [22.3569, 88.4320];
    map.setView(pos, 17, { animate: true });
}

// ================= SMOOTH COMPASS & MAP ROTATION (NO GLITCH) =================
let currentHeading = 0;
let smoothHeading = 0;
let mapRotateEnabled = false;
let lastTurnHeading = null;
let lastTurnAlertTime = 0;
let hasAbsoluteOrientation = false;

function toggleMapRotation() {
    mapRotateEnabled = !mapRotateEnabled;
    const btn = document.getElementById('rotateMapBtn');
    const rotator = document.getElementById('map-rotator');
    btn.classList.toggle('active', mapRotateEnabled);
    rotator.classList.toggle('rotating', mapRotateEnabled);
    if (!mapRotateEnabled) {
        rotator.style.transform = 'rotate(0deg)';
    }
    setTimeout(() => map.invalidateSize(), 260);
    playChime('tap');
    speak(mapRotateEnabled ? 'Map rotation enabled' : 'Map rotation disabled');
}

function getCardinal(deg) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const norm = ((deg % 360) + 360) % 360;
    return dirs[Math.round(norm / 45) % 8];
}

function applyHeading(rawHeading) {
    let diff = ((rawHeading - smoothHeading + 540) % 360) - 180;
    if (Math.abs(diff) < 3) return;
    smoothHeading += diff * 0.25;

    currentHeading = Math.round(((smoothHeading % 360) + 360) % 360);
    document.getElementById('compassBadge').innerText = `${getCardinal(currentHeading)} ${currentHeading}°`;

    const arrowEl = document.getElementById('userArrow');
    if (arrowEl) {
        arrowEl.style.transform = `rotate(${smoothHeading}deg)`;
    }
    if (mapRotateEnabled) {
        document.getElementById('map-rotator').style.transform = `rotate(${-smoothHeading}deg)`;
    }
}

window.addEventListener('deviceorientationabsolute', (event) => {
    if (event.alpha == null) return;
    hasAbsoluteOrientation = true;
    applyHeading((360 - event.alpha) % 360);
}, true);

window.addEventListener('deviceorientation', (event) => {
    if (hasAbsoluteOrientation) return;
    let heading = event.webkitCompassHeading != null ? event.webkitCompassHeading : (event.alpha != null ? (360 - event.alpha) % 360 : null);
    if (heading != null && !isNaN(heading)) applyHeading(heading);
}, true);

// ================= SOFT PLEASING CHIME SOUND (WEB AUDIO API) =================
let soundEnabled = true;
let voiceEnabled = true;
let audioCtx = null;

function playChime(type) {
    if (!soundEnabled) return;
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.connect(gain);
        gain.connect(audioCtx.destination);

        if (type === 'start') {
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.14);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.12, now + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
            osc.start(now);
            osc.stop(now + 0.36);
        } else if (type === 'stop') {
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.exponentialRampToValueAtTime(392.0, now + 0.16);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.1, now + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
            osc.start(now);
            osc.stop(now + 0.34);
        } else if (type === 'milestone') {
            osc.frequency.setValueAtTime(587.33, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.2);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.12, now + 0.04);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
            osc.start(now);
            osc.stop(now + 0.46);
        } else {
            osc.frequency.setValueAtTime(600, now);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.06, now + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
            osc.start(now);
            osc.stop(now + 0.13);
        }
    } catch (e) {}
}

// ================= VOICE NAVIGATION (NATIVE ANDROID + BROWSER) =================
const NativeTTS =
    window.Capacitor &&
    window.Capacitor.isNativePlatform &&
    window.Capacitor.isNativePlatform() &&
    window.Capacitor.Plugins &&
    window.Capacitor.Plugins.TextToSpeech
        ? window.Capacitor.Plugins.TextToSpeech
        : null;

async function speak(text) {
    if (!voiceEnabled) return;
    try {
        if (NativeTTS) {
            await NativeTTS.stop().catch(() => {});
            await NativeTTS.speak({
                text: text,
                lang: 'en-US',
                rate: 1.0,
                pitch: 1.0,
                volume: 1.0
            });
        } else if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(text);
            utter.lang = 'en-US';
            utter.rate = 1.0;
            utter.pitch = 1.0;
            utter.volume = 0.9;
            window.speechSynthesis.speak(utter);
        }
    } catch (e) {}
}

// ================= CAPACITOR BACKGROUND PLUGIN =================
const BackgroundGeolocation =
    window.Capacitor &&
    window.Capacitor.isNativePlatform &&
    window.Capacitor.isNativePlatform() &&
    window.Capacitor.Plugins &&
    window.Capacitor.Plugins.BackgroundGeolocation
        ? window.Capacitor.Plugins.BackgroundGeolocation
        : null;

// ================= STATE VARIABLES =================
let watchId = null;
let usingNativeBg = false;
let isTracking = false;
let isAutoPaused = false;
let lastMoveMs = 0;
let speedLimit = 30;
let lastOverspeedAlert = 0;
let totalMeters = 0;
let maxSpeed = 0;
let lastPos = null;
let timerInterval = null;
let startTimeMs = null;
let elapsedSeconds = 0;
let wakeLock = null;
let speedHistory = [];
let lastMilestoneKm = 0;
let activityMode = 'cycling';
let targetSpeed = 0;
let displaySpeed = 0;

const kcalPerKm = { cycling: 35, running: 65, walking: 48 };

function setTicker(msg) {
    document.getElementById('ticker').innerText = msg;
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

function calcBearing(lat1, lon1, lat2, lon2) {
    const toRad = d => d * Math.PI / 180;
    const toDeg = r => r * 180 / Math.PI;
    const dLon = toRad(lon2 - lon1);
    const y = Math.sin(dLon) * Math.cos(toRad(lat2));
    const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
              Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function updateUI(speedKmh, lat, lon, acc) {
    targetSpeed = speedKmh;

    if (speedKmh > maxSpeed) {
        maxSpeed = speedKmh;
        document.getElementById('maxSpeedVal').innerText = maxSpeed.toFixed(1);
    }

    const km = totalMeters / 1000;
    const hours = elapsedSeconds / 3600;
    const avgSpd = hours > 0.002 ? km / hours : 0;
    const cals = Math.round(km * kcalPerKm[activityMode]);

    document.getElementById('distVal').innerText = km.toFixed(2);
    updateOdometer();
    document.getElementById('avgSpeedVal').innerText = avgSpd.toFixed(1);
    document.getElementById('calVal').innerText = cals;

    // 1 KM Milestone Voice Alert
    const currentWholeKm = Math.floor(km);
    if (currentWholeKm > lastMilestoneKm) {
        lastMilestoneKm = currentWholeKm;
        playChime('milestone');
        speak(`${currentWholeKm} kilometer completed. Average speed ${avgSpd.toFixed(1)} kilometers per hour.`);
    }

    // Dynamic Overdrive Aura & Live Graph
    document.body.classList.remove('overdrive-amber', 'overdrive-red');
    if (speedKmh >= 25) document.body.classList.add('overdrive-red');
    else if (speedKmh >= 15) document.body.classList.add('overdrive-amber');
    drawSpeedGraph(speedKmh);

    // Overspeed Alert (Every 5 seconds)
    if (speedLimit > 0 && speedKmh >= speedLimit) {
        document.body.classList.add('overspeed-flash');
        if (Date.now() - lastOverspeedAlert > 5000) {
            lastOverspeedAlert = Date.now();
            playChime('stop');
            speak('Warning! High speed.');
        }
    } else {
        document.body.classList.remove('overspeed-flash');
    }

    const st = document.getElementById('rideStatus');
    if (speedKmh < 1.5) st.innerText = 'STATIONARY';
    else if (speedKmh < 15) st.innerText = 'CRUISING';
    else if (speedKmh < 30) st.innerText = 'FAST PACE';
    else st.innerText = 'HYPER SPEED';

    if (lat != null && lon != null) {
        document.getElementById('coordTag').innerText = `LAT:${lat.toFixed(5)} LON:${lon.toFixed(5)} (±${Math.round(acc)}m)`;
        userMarker.setLatLng([lat, lon]);
        if (autoFollow) {
            map.panTo([lat, lon], { animate: true });
        }
    }
}

function startTimer() {
    startTimeMs = Date.now() - elapsedSeconds * 1000;
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if (isAutoPaused) {
            startTimeMs = Date.now() - elapsedSeconds * 1000;
            return;
        }
        elapsedSeconds = Math.floor((Date.now() - startTimeMs) / 1000);
        const m = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
        const s = String(elapsedSeconds % 60).padStart(2, '0');
        document.getElementById('timeVal').innerText = `${m}:${s}`;
    }, 1000);
}

// ================= ROCK-SOLID ANTI-GLITCH GPS HANDLER =================
let lastUpdateMs = 0;
let autoZeroInterval = null;
let zeroStreak = 0;

function startAutoZeroWatchdog() {
    clearInterval(autoZeroInterval);
    lastMoveMs = Date.now();
    autoZeroInterval = setInterval(() => {
        if (!isTracking) return;
        if (Date.now() - lastMoveMs > 3000) {
            isAutoPaused = true;
            zeroStreak = 0;
            speedHistory = [0];
            targetSpeed = 0;
            document.getElementById('rideStatus').innerText = 'AUTO-PAUSED';
            setTicker('AUTO-PAUSED');
            document.body.classList.remove('overdrive-amber', 'overdrive-red', 'overspeed-flash');
            drawSpeedGraph(0);
        }
    }, 500);
}

function handlePosition(latitude, longitude, speed, accuracy, now) {
    const acc = accuracy != null ? accuracy : 999;
    lastUpdateMs = Date.now();

    document.getElementById('gpsDot').className = 'dot locked';
    document.getElementById('gpsText').innerText = `±${Math.round(acc)}m`;

    if (acc > 35) {
        setTicker(`WEAK GPS (±${Math.round(acc)}m)`);
        return;
    }

    let gpsSpd = (speed != null && speed >= 0) ? speed * 3.6 : null;
    let calcSpd = null;

    if (lastPos) {
        const prevLat = lastPos.lat;
        const prevLon = lastPos.lon;
        const dist = calcDistance(prevLat, prevLon, latitude, longitude);
        const dt = (now - lastPos.time) / 1000;

        if (dist >= 1.8 && dt >= 0.4) {
            const spd = (dist / dt) * 3.6;
            if (spd < 85) {
                calcSpd = spd;
                totalMeters += dist;
                lastPos = { lat: latitude, lon: longitude, time: now };
                routeCoords.push([latitude, longitude]);
                routeLine.setLatLngs(routeCoords);

                // Fixed GPS Bearing Turn & U-Turn Detection
                if (dist >= 3 && spd > 5) {
                    const gpsBearing = Math.round(calcBearing(prevLat, prevLon, latitude, longitude));
                    if (lastTurnHeading != null && now - lastTurnAlertTime > 6000) {
                        let diff = ((gpsBearing - lastTurnHeading + 540) % 360) - 180;
                        if (Math.abs(diff) > 135) {
                            speak(`U-turn, heading ${getCardinal(gpsBearing)}`);
                            lastTurnAlertTime = now;
                            lastTurnHeading = gpsBearing;
                        } else if (diff > 50) {
                            speak(`Turned right, heading ${getCardinal(gpsBearing)}`);
                            lastTurnAlertTime = now;
                            lastTurnHeading = gpsBearing;
                        } else if (diff < -50) {
                            speak(`Turned left, heading ${getCardinal(gpsBearing)}`);
                            lastTurnAlertTime = now;
                            lastTurnHeading = gpsBearing;
                        } else if (Math.abs(diff) < 25) {
                            lastTurnHeading = gpsBearing;
                        }
                    } else if (lastTurnHeading == null) {
                        lastTurnHeading = gpsBearing;
                    }
                }
            }
        }
    } else {
        lastPos = { lat: latitude, lon: longitude, time: now };
        routeCoords.push([latitude, longitude]);
        routeLine.setLatLngs(routeCoords);
        setTicker('GPS LOCKED');
    }

    let rawSpeed = 0;
    if (gpsSpd != null && gpsSpd >= 1.5) {
        rawSpeed = gpsSpd;
    } else if (calcSpd != null && calcSpd >= 1.5) {
        rawSpeed = calcSpd;
    }

    if (rawSpeed < 1.5) {
        zeroStreak++;
        if (zeroStreak < 2) return;
        rawSpeed = 0;
        speedHistory = [0];
    } else {
        zeroStreak = 0;
        lastMoveMs = Date.now();
        isAutoPaused = false;
        speedHistory.push(rawSpeed);
        if (speedHistory.length > 3) speedHistory.shift();
    }

    const smoothSpeed = speedHistory.reduce((a, b) => a + b, 0) / speedHistory.length;
    setTicker(`ACTIVE • ${getCardinal(currentHeading)}`);
    updateUI(smoothSpeed, latitude, longitude, acc);
    checkNavSteps(latitude, longitude);
}

// ================= START / PAUSE =================
async function toggleTracking() {
    const btn = document.getElementById('startBtn');

    if (!isTracking) {
        isTracking = true;
        isAutoPaused = false;
        lastUpdateMs = Date.now();
        btn.innerText = 'PAUSE';
        btn.classList.add('active');
        document.getElementById('gpsText').innerText = 'LOCKING';
        playEngineRev();
        speak('Tracking started');
        startTimer();
        startAutoZeroWatchdog();

        if (BackgroundGeolocation) {
            usingNativeBg = true;
            setTicker('BG SERVICE ON');
            try {
                watchId = await BackgroundGeolocation.addWatcher(
                    {
                        backgroundTitle: 'NEXUS PRO ACTIVE',
                        backgroundMessage: 'Tracking speed & distance...',
                        requestPermissions: true,
                        stale: false,
                        distanceFilter: 0
                    },
                    (location, error) => {
                        if (error) {
                            document.getElementById('gpsDot').className = 'dot err';
                            document.getElementById('gpsText').innerText = 'ERR';
                            if (error.code === 'NOT_AUTHORIZED') BackgroundGeolocation.openSettings();
                            return;
                        }
                        if (!location) return;
                        handlePosition(location.latitude, location.longitude, location.speed, location.accuracy, location.time || Date.now());
                    }
                );
            } catch (e) {
                isTracking = false;
                btn.innerText = 'START';
                btn.classList.remove('active');
                clearInterval(timerInterval);
                clearInterval(autoZeroInterval);
            }
        } else {
            usingNativeBg = false;
            try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {}
            watchId = navigator.geolocation.watchPosition(
                (pos) => handlePosition(pos.coords.latitude, pos.coords.longitude, pos.coords.speed, pos.coords.accuracy, pos.timestamp || Date.now()),
                () => {
                    document.getElementById('gpsDot').className = 'dot err';
                    document.getElementById('gpsText').innerText = 'ERR';
                },
                { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
            );
        }
    } else {
        isTracking = false;
        targetSpeed = 0;
        btn.innerText = 'RESUME';
        btn.classList.remove('active');
        playChime('stop');
        speak('Tracking paused');
        if (usingNativeBg && BackgroundGeolocation && watchId !== null) {
            await BackgroundGeolocation.removeWatcher({ id: watchId }).catch(() => {});
        } else if (watchId !== null) {
            navigator.geolocation.clearWatch(watchId);
        }
        watchId = null;
        clearInterval(timerInterval);
        clearInterval(autoZeroInterval);
        if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
        document.getElementById('gpsDot').className = 'dot';
        document.getElementById('gpsText').innerText = 'PAUSED';
        document.body.classList.remove('overdrive-amber', 'overdrive-red', 'overspeed-flash');
        setTicker('PAUSED');
    }
}

// ================= FINISH & SAVE TO HISTORY =================
function finishAndSaveRide() {
    if (totalMeters < 10 && elapsedSeconds < 5) {
        setTicker('RIDE TOO SHORT');
        playChime('tap');
        return;
    }
    if (isTracking) toggleTracking();

    const km = totalMeters / 1000;
    const hours = elapsedSeconds / 3600;
    const avgSpd = hours > 0 ? km / hours : 0;
    const cals = Math.round(km * kcalPerKm[activityMode]);

    const rides = JSON.parse(localStorage.getItem('nexus_rides') || '[]');
    rides.unshift({
        date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
        mode: activityMode.toUpperCase(),
        dist: km.toFixed(2),
        maxSpd: maxSpeed.toFixed(1),
        avgSpd: avgSpd.toFixed(1),
        time: document.getElementById('timeVal').innerText,
        cal: cals,
        route: routeCoords
    });
    localStorage.setItem('nexus_rides', JSON.stringify(rides));

    playChime('milestone');
    speak(`Ride saved. Total distance ${km.toFixed(2)} kilometers.`);
    resetTracker(true);
    renderHistory();
    updateOdometer();
    switchTab('history');
}

function resetTracker(silent = false) {
    if (!silent && !confirm('Reset current ride data?')) return;
    if (isTracking) toggleTracking();
    totalMeters = 0;
    maxSpeed = 0;
    elapsedSeconds = 0;
    startTimeMs = null;
    lastPos = null;
    lastMilestoneKm = 0;
    lastTurnHeading = null;
    zeroStreak = 0;
    targetSpeed = 0;
    displaySpeed = 0;
    speedHistory = [];
    routeCoords = [];
    routeLine.setLatLngs([]);
    document.getElementById('startBtn').innerText = 'START';
    document.getElementById('speedVal').innerText = '0.0';
    document.getElementById('speedArc').style.strokeDashoffset = 462;
    document.getElementById('distVal').innerText = '0.00';
    document.getElementById('avgSpeedVal').innerText = '0.0';
    document.getElementById('maxSpeedVal').innerText = '0.0';
    document.getElementById('calVal').innerText = '0';
    document.getElementById('timeVal').innerText = '00:00';
    document.getElementById('rideStatus').innerText = 'STANDBY';
    document.body.classList.remove('overdrive-amber', 'overdrive-red', 'overspeed-flash');
    setTicker('READY TO TRACK');
    updateOdometer();
    if (!silent) playChime('tap');
}

// ================= TABS & HISTORY RENDERING =================
function switchTab(tabName) {
    playChime('tap');
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(`tab-${tabName}`).classList.add('active');
    document.getElementById(`nav-${tabName}`).classList.add('active');

    if (tabName === 'map') {
        setTimeout(() => map.invalidateSize(), 120);
    } else if (tabName === 'history') {
        renderHistory();
    }
}

function renderHistory() {
    const rides = JSON.parse(localStorage.getItem('nexus_rides') || '[]');
    const list = document.getElementById('historyList');

    let totalKm = 0, totalCal = 0;
    rides.forEach(r => {
        totalKm += parseFloat(r.dist);
        totalCal += parseInt(r.cal, 10);
    });

    document.getElementById('ltDist').innerText = totalKm.toFixed(2);
    document.getElementById('ltRides').innerText = rides.length;
    document.getElementById('ltCal').innerText = totalCal;

    if (rides.length === 0) {
        list.innerHTML = `<div class="empty-msg">No saved rides yet. Tap FINISH after a ride to save it here.</div>`;
        return;
    }

    list.innerHTML = rides.map((r, idx) => `
        <div class="ride-item">
            <div class="ride-top">
                <span>${r.date}</span>
                <span>${r.mode} • ${r.time}</span>
            </div>
            <div class="ride-stats">
                <span>${r.dist} KM</span>
                <span>AVG ${r.avgSpd}</span>
                <span>${r.cal} KCAL</span>
            </div>
            <div class="ride-actions">
                <button class="ride-act-btn" onclick="viewSavedRoute(${idx})">🗺️ ROUTE</button>
                <button class="ride-act-btn" onclick="shareRide(${idx})">📤 SHARE</button>
            </div>
        </div>
    `).join('');
}

// ================= SETTINGS CONTROLS =================
function setMode(mode) {
    activityMode = mode;
    document.getElementById('modeLabel').innerText = mode.toUpperCase();
    document.querySelectorAll('.mode-btn').forEach(b => {
        if (b.id.startsWith('mode-')) b.classList.remove('active');
    });
    document.getElementById(`mode-${mode}`).classList.add('active');
    playChime('tap');
    saveSettings();
}

function toggleVoice() {
    voiceEnabled = !voiceEnabled;
    const btn = document.getElementById('voiceToggle');
    btn.innerText = voiceEnabled ? 'ON' : 'OFF';
    btn.classList.toggle('on', voiceEnabled);
    playChime('tap');
    if (voiceEnabled) speak('Voice navigation enabled');
    saveSettings();
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    const btn = document.getElementById('soundToggle');
    btn.innerText = soundEnabled ? 'ON' : 'OFF';
    btn.classList.toggle('on', soundEnabled);
    if (soundEnabled) playChime('start');
    saveSettings();
}

function setTheme(themeClass) {
    document.body.classList.remove('theme-green', 'theme-red');
    if (themeClass) document.body.classList.add(themeClass);
    const color = themeClass === 'theme-green' ? '#00ff66' : themeClass === 'theme-red' ? '#ff2a5f' : '#00f3ff';
    routeLine.setStyle({ color });
    const arrowEl = document.getElementById('userArrow');
    if (arrowEl) arrowEl.setAttribute('fill', color);
    playChime('tap');
    saveSettings();
}

function clearAllHistory() {
    if (!confirm('Clear all saved ride history?')) return;
    localStorage.removeItem('nexus_rides');
    renderHistory();
    updateOdometer();
    playChime('stop');
    speak('History cleared');
}

renderHistory();

// ================= REALISTIC TURBO "ZHOOOM" ENGINE SOUND =================
function playEngineRev() {
    if (!soundEnabled) return;
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const now = audioCtx.currentTime;

        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        const gain = audioCtx.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'triangle';

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(180, now);
        filter.frequency.exponentialRampToValueAtTime(1800, now + 0.45);
        filter.frequency.exponentialRampToValueAtTime(220, now + 1.15);

        osc1.frequency.setValueAtTime(55, now);
        osc1.frequency.exponentialRampToValueAtTime(210, now + 0.45);
        osc1.frequency.exponentialRampToValueAtTime(65, now + 1.15);

        osc2.frequency.setValueAtTime(110, now);
        osc2.frequency.exponentialRampToValueAtTime(420, now + 0.45);
        osc2.frequency.exponentialRampToValueAtTime(130, now + 1.15);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.25);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.25);
        osc2.stop(now + 1.25);
    } catch (e) {}
}

// ================= LIVE TELEMETRY WAVE GRAPH =================
const graphPoints = new Array(35).fill(0);
function drawSpeedGraph(speed) {
    const canvas = document.getElementById('speedGraph');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    graphPoints.push(speed);
    if (graphPoints.length > 35) graphPoints.shift();

    const w = canvas.width;
    const h = canvas.height;
    const neonColor = getComputedStyle(document.body).getPropertyValue('--neon').trim() || '#00f3ff';

    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    graphPoints.forEach((val, i) => {
        const x = (i / (graphPoints.length - 1)) * w;
        const y = h - 6 - (Math.min(val, 50) / 50) * (h - 14);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });

    ctx.strokeStyle = neonColor;
    ctx.lineWidth = 2;
    ctx.shadowColor = neonColor;
    ctx.shadowBlur = 8;
    ctx.stroke();
}

// ================= ULTRA-FUTURISTIC MINIMAL BOOT SEQUENCE =================
let nbDone = false;
let nbTimer = null;

function dismissBoot() {
    if (nbDone) return;
    nbDone = true;
    clearInterval(nbTimer);
    if (typeof playEngineRev === 'function') playEngineRev();
    const el = document.getElementById('nexus-boot');
    if (el) {
        el.classList.add('nb-hide');
        setTimeout(() => el.remove(), 580);
    }
}

window.addEventListener('load', () => {
    const pctEl = document.getElementById('nbPct');
    const lineEl = document.getElementById('nbLine');
    const stEl = document.getElementById('nbStatus');
    if (!pctEl) return;

    let p = 0;
    nbTimer = setInterval(() => {
        p += 2;
        if (p >= 100) {
            p = 100;
            clearInterval(nbTimer);
            pctEl.innerText = '100';
            if (lineEl) lineEl.style.width = '100%';
            if (stEl) stEl.innerText = 'SYSTEM ONLINE';
            setTimeout(dismissBoot, 260);
        } else {
            pctEl.innerText = String(p).padStart(2, '0');
            if (lineEl) lineEl.style.width = p + '%';
            if (stEl) {
                if (p < 40) stEl.innerText = 'BOOTING NEURAL GPS';
                else if (p < 75) stEl.innerText = 'SYNCING TELEMETRY';
                else stEl.innerText = 'CALIBRATING HUD';
            }
        }
    }, 55);
});

// ================= OVERSPEED, ROUTE VIEW & SHARE =================
function setSpeedLimit(limit) {
    speedLimit = limit;
    document.querySelectorAll('[id^="spd-"]').forEach(el => el.classList.remove('active'));
    const activeBtn = document.getElementById(`spd-${limit}`);
    if (activeBtn) activeBtn.classList.add('active');
    playChime('tap');
    saveSettings();
}

function viewSavedRoute(idx) {
    const rides = JSON.parse(localStorage.getItem('nexus_rides') || '[]');
    const r = rides[idx];
    if (!r || !r.route || r.route.length < 2) {
        alert('No route path saved for this ride.');
        return;
    }
    routeLine.setLatLngs(r.route);
    switchTab('map');
    setTimeout(() => map.fitBounds(routeLine.getBounds(), { padding: [30, 30] }), 200);
}

function shareRide(idx) {
    const rides = JSON.parse(localStorage.getItem('nexus_rides') || '[]');
    const r = rides[idx];
    if (!r) return;
    const text = `🚴 NEXUS PRO RIDE REPORT\n📅 ${r.date} (${r.mode})\n📍 Distance: ${r.dist} km\n⚡ Max Speed: ${r.maxSpd} km/h\n⏱️ Time: ${r.time}\n🔥 Calories: ${r.cal} kcal`;
    if (navigator.share) {
        navigator.share({ title: 'NEXUS PRO Ride', text }).catch(() => {});
    } else if (navigator.clipboard) {
        navigator.clipboard.writeText(text);
        alert('Ride summary copied to clipboard!');
    }
}

// ================= BIKE-STYLE 60FPS SMOOTH DIGITAL METER =================
function animateBikeMeter() {
    const diff = targetSpeed - displaySpeed;
    if (Math.abs(diff) > 0.08) {
        displaySpeed += diff * 0.16;
    } else {
        displaySpeed = targetSpeed;
    }

    const arcEl = document.getElementById('speedArc');
    const valEl = document.getElementById('speedVal');
    if (arcEl) arcEl.style.strokeDashoffset = 462 - 462 * Math.min(displaySpeed / 60, 1);
    if (valEl) valEl.innerText = displaySpeed.toFixed(1);

    requestAnimationFrame(animateBikeMeter);
}
requestAnimationFrame(animateBikeMeter);

// ================= GOOGLE-STYLE TURN-BY-TURN NAVIGATION (FREE OSRM) =================
let navRouteLine = null;
let destMarker = null;
let navSteps = [];
let navStepIdx = 0;
let stepAnnounced = false;

map.on('click', (e) => {
    if (confirm('Set this point as navigation destination?')) {
        startNavigation(e.latlng.lat, e.latlng.lng);
    }
});

async function searchDestination() {
    const q = document.getElementById('destInput').value.trim();
    if (!q) return;
    playChime('tap');
    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`);
        const data = await res.json();
        if (!data || data.length === 0) {
            alert('Place not found! Try another name or tap directly on the map.');
            return;
        }
        startNavigation(parseFloat(data[0].lat), parseFloat(data[0].lon));
    } catch (e) {
        alert('Internet required to search location.');
    }
}

async function startNavigation(destLat, destLon) {
    const startLat = lastPos ? lastPos.lat : map.getCenter().lat;
    const startLon = lastPos ? lastPos.lon : map.getCenter().lng;

    const banner = document.getElementById('navBanner');
    const bannerTxt = document.getElementById('navBannerText');
    banner.style.display = 'block';
    bannerTxt.innerText = 'CALCULATING ROUTE...';
    document.getElementById('clearNavBtn').style.display = 'inline-block';

    try {
        const url = `https://router.project-osrm.org/route/v1/driving/${startLon},${startLat};${destLon},${destLat}?overview=full&geometries=geojson&steps=true`;
        const res = await fetch(url);
        const data = await res.json();
        if (!data.routes || !data.routes.length) {
            bannerTxt.innerText = 'NO ROUTE FOUND';
            return;
        }

        const route = data.routes[0];
        const coords = route.geometry.coordinates.map(c => [c[1], c[0]]);
        if (navRouteLine) map.removeLayer(navRouteLine);
        if (destMarker) map.removeLayer(destMarker);

        navRouteLine = L.polyline(coords, { color: '#ff00aa', weight: 5, opacity: 0.9, dashArray: '8, 6' }).addTo(map);
        destMarker = L.marker([destLat, destLon]).addTo(map);
        map.fitBounds(navRouteLine.getBounds(), { padding: [40, 40] });

        navSteps = route.legs[0].steps || [];
        navStepIdx = 0;
        stepAnnounced = false;

        const distKm = (route.distance / 1000).toFixed(1);
        const firstText = formatStepText(navSteps[1] || navSteps[0]);
        bannerTxt.innerText = `🚀 ${distKm} KM • ${firstText}`;
        speak(`Navigation started. Distance ${distKm} kilometers. ${firstText}`);
    } catch (e) {
        bannerTxt.innerText = 'ROUTE ERROR (CHECK INTERNET)';
    }
}

function formatStepText(step) {
    if (!step || !step.maneuver) return 'Continue straight';
    const type = step.maneuver.type;
    const mod = step.maneuver.modifier || '';
    const road = step.name ? ` onto ${step.name}` : '';
    if (type === 'arrive') return 'You have arrived at your destination';
    if (mod.includes('left')) return `Turn left${road}`;
    if (mod.includes('right')) return `Turn right${road}`;
    if (mod.includes('uturn')) return `Make a U-turn${road}`;
    return `Go straight${road}`;
}

function checkNavSteps(lat, lon) {
    if (!navSteps.length || navStepIdx >= navSteps.length) return;
    const step = navSteps[navStepIdx];
    const [stepLon, stepLat] = step.maneuver.location;
    const dist = calcDistance(lat, lon, stepLat, stepLon);

    const text = formatStepText(step);
    document.getElementById('navBannerText').innerText = `➡️ ${Math.round(dist)}m • ${text}`;

    if (dist <= 50 && !stepAnnounced) {
        stepAnnounced = true;
        playChime('milestone');
        speak(`In ${Math.round(dist)} meters, ${text}`);
    }
    if (dist <= 15) {
        navStepIdx++;
        stepAnnounced = false;
        if (navStepIdx >= navSteps.length) {
            speak('You have arrived at your destination.');
            document.getElementById('navBannerText').innerText = '🏁 ARRIVED AT DESTINATION';
        }
    }
}

function clearNavigation() {
    if (navRouteLine) { map.removeLayer(navRouteLine); navRouteLine = null; }
    if (destMarker) { map.removeLayer(destMarker); destMarker = null; }
    navSteps = [];
    navStepIdx = 0;
    document.getElementById('navBanner').style.display = 'none';
    document.getElementById('clearNavBtn').style.display = 'none';
    document.getElementById('destInput').value = '';
    playChime('stop');
}

// ================= BIKE ODOMETER, SOS & NIGHT SAFETY LIGHT =================
function updateOdometer() {
    const rides = JSON.parse(localStorage.getItem('nexus_rides') || '[]');
    let savedKm = 0;
    rides.forEach(r => { savedKm += parseFloat(r.dist) || 0; });
    const totalOdo = savedKm + (totalMeters / 1000);
    const odoEl = document.getElementById('odoVal');
    if (odoEl) odoEl.innerText = totalOdo.toFixed(1);
}
updateOdometer();

function sendSOS() {
    playChime('stop');
    const shareLocation = (lat, lon) => {
        const msg = `🚨 EMERGENCY SOS! I need help with my cycle.\n📍 My Live Location:\nhttps://maps.google.com/?q=${lat},${lon}`;
        if (navigator.share) {
            navigator.share({ title: 'EMERGENCY SOS', text: msg }).catch(() => {});
        } else {
            window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
        }
    };

    if (lastPos) {
        shareLocation(lastPos.lat, lastPos.lon);
    } else if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => shareLocation(pos.coords.latitude, pos.coords.longitude),
            () => alert('GPS signal not locked yet! Please wait a moment.')
        );
    } else {
        alert('GPS not available.');
    }
}

function toggleNightLight() {
    const strobe = document.getElementById('night-strobe');
    if (!strobe) return;
    const isOn = strobe.classList.toggle('active');
    playChime(isOn ? 'start' : 'stop');
    speak(isOn ? 'Night safety light on' : 'Night safety light off');
}

function setLightMode(mode, btn) {
    const strobe = document.getElementById('night-strobe');
    if (!strobe) return;
    strobe.className = `active mode-${mode}`;
    document.querySelectorAll('.sm-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    playChime('tap');
}

// ================= 1. TRUE FULLSCREEN (HIDE STATUS BAR) =================
function enterFullscreenMode() {
    try {
        if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.StatusBar) {
            window.Capacitor.Plugins.StatusBar.hide().catch(() => {});
        }
        const docEl = document.documentElement;
        if (!document.fullscreenElement && docEl.requestFullscreen) {
            docEl.requestFullscreen().catch(() => {});
        }
    } catch (e) {}
}
window.addEventListener('load', enterFullscreenMode);
document.addEventListener('click', enterFullscreenMode, { once: true });

// ================= 2. HACKER-STYLE ANIMATED LIVE CLOCK (HH:MM:SS) =================
function updateHackerClock() {
    const el = document.getElementById('liveClock');
    if (!el) return;
    const now = new Date();
    let rawH = now.getHours();
    const ampm = rawH >= 12 ? 'PM' : 'AM';
    rawH = rawH % 12 || 12; // ১২ ঘণ্টার ফরম্যাট (8:13 PM)

    const h = String(rawH).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');

    el.innerHTML = `${h}<span class="clk-colon">:</span>${m}<span class="clk-colon">:</span><span class="clk-sec">${s}</span><span class="clk-ampm">${ampm}</span>`;
}
updateHackerClock();
setInterval(updateHackerClock, 1000);

// ================= 3. LIVE BATTERY MONITOR =================
function initBatteryMonitor() {
    const el = document.getElementById('batPill');
    if (!el || !navigator.getBattery) return;
    navigator.getBattery().then(bat => {
        const renderBat = () => {
            const pct = Math.round(bat.level * 100);
            el.innerText = `${bat.charging ? '⚡' : '🔋'} ${pct}%`;
            el.classList.toggle('low', pct <= 20 && !bat.charging);
            el.classList.toggle('charging', bat.charging);
        };
        renderBat();
        bat.addEventListener('levelchange', renderBat);
        bat.addEventListener('chargingchange', renderBat);
    }).catch(() => {});
}
initBatteryMonitor();

// ================= 4. FREE LIVE WEATHER (OPEN-METEO, NO API KEY) =================
async function fetchLiveWeather(lat, lon) {
    const el = document.getElementById('weatherPill');
    if (!el) return;
    try {
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`);
        const data = await res.json();
        if (data && data.current_weather) {
            const temp = Math.round(data.current_weather.temperature);
            const wind = Math.round(data.current_weather.windspeed);
            el.innerText = `🌤️ ${temp}°C • ${wind}k/h`;
        }
    } catch (e) {}
}
fetchLiveWeather(22.3569, 88.4320);
setInterval(() => {
    const lat = lastPos ? lastPos.lat : 22.3569;
    const lon = lastPos ? lastPos.lon : 88.4320;
    fetchLiveWeather(lat, lon);
}, 900000);

// ================= 5. AUTO-SAVE & RESTORE SETTINGS =================
function saveSettings() {
    const cfg = {
        mode: activityMode,
        voice: voiceEnabled,
        sound: soundEnabled,
        theme: document.body.classList.contains('theme-green') ? 'theme-green' : document.body.classList.contains('theme-red') ? 'theme-red' : '',
        speedLimit: speedLimit
    };
    localStorage.setItem('nexus_settings', JSON.stringify(cfg));
}

function loadSettings() {
    try {
        const cfg = JSON.parse(localStorage.getItem('nexus_settings') || 'null');
        if (!cfg) return;
        if (cfg.mode) {
            activityMode = cfg.mode;
            const ml = document.getElementById('modeLabel');
            if (ml) ml.innerText = cfg.mode.toUpperCase();
            document.querySelectorAll('[id^="mode-"]').forEach(b => b.classList.remove('active'));
            const mb = document.getElementById(`mode-${cfg.mode}`);
            if (mb) mb.classList.add('active');
        }
        if (typeof cfg.voice === 'boolean') {
            voiceEnabled = cfg.voice;
            const vb = document.getElementById('voiceToggle');
            if (vb) { vb.innerText = voiceEnabled ? 'ON' : 'OFF'; vb.classList.toggle('on', voiceEnabled); }
        }
        if (typeof cfg.sound === 'boolean') {
            soundEnabled = cfg.sound;
            const sb = document.getElementById('soundToggle');
            if (sb) { sb.innerText = soundEnabled ? 'ON' : 'OFF'; sb.classList.toggle('on', soundEnabled); }
        }
        if (cfg.theme) {
            document.body.classList.add(cfg.theme);
            const color = cfg.theme === 'theme-green' ? '#00ff66' : cfg.theme === 'theme-red' ? '#ff2a5f' : '#00f3ff';
            routeLine.setStyle({ color });
            const arrowEl = document.getElementById('userArrow');
            if (arrowEl) arrowEl.setAttribute('fill', color);
        }
        if (typeof cfg.speedLimit === 'number') {
            speedLimit = cfg.speedLimit;
            document.querySelectorAll('[id^="spd-"]').forEach(b => b.classList.remove('active'));
            const spb = document.getElementById(`spd-${speedLimit}`);
            if (spb) spb.classList.add('active');
        }
    } catch (e) {}
}
loadSettings();