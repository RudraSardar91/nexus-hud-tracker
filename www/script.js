// ================= FREE OPENSTREETMAP (NO API KEY) =================
const map = L.map('map', { zoomControl: false, attributionControl: false }).setView([22.3569, 88.4320], 16);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);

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

// Fix Auto-Zoom Bug: User drags or zooms -> Stop forcing center
let autoFollow = true;
map.on('dragstart zoomstart', () => {
    autoFollow = false;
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
    // ৩৫৯° থেকে ০°-এ গেলে যেন উল্টো পুরো চক্কর না ঘোরে (Shortest-angle smoothing)
    let diff = ((rawHeading - smoothHeading + 540) % 360) - 180;
    if (Math.abs(diff) < 3) return; // ৩ ডিগ্রির ছোট কাঁপুনি ইগনোর করবে
    smoothHeading += diff * 0.25;   // স্মুথ রোটেশন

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
    if (hasAbsoluteOrientation) return; // ডাবল সেন্সর ক্ল্যাশ বন্ধ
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
        osc.type = 'sine'; // Soft, pleasant tone (no harsh beep)
        osc.connect(gain);
        gain.connect(audioCtx.destination);

        if (type === 'start') {
            osc.frequency.setValueAtTime(523.25, now);      // C5
            osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.14); // E5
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

// ================= VOICE NAVIGATION (GOOGLE-STYLE ALERTS) =================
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
let activityMode = 'cycling'; // cycling, running, walking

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

    // Average Speed & Calories
    const km = totalMeters / 1000;
    const hours = elapsedSeconds / 3600;
    const avgSpd = hours > 0.002 ? km / hours : 0;
    const cals = Math.round(km * kcalPerKm[activityMode]);

    document.getElementById('distVal').innerText = km.toFixed(2);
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
    if (speedLimit > 0 && speedKmh >= speedLimit) {
        document.body.classList.add('overspeed-flash');
        if (Date.now() - lastOverspeedAlert > 10000) {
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
        // Only pan smoothly (NEVER force zoom!)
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

// ================= ACCURATE INSTANT GPS & AUTO-ZERO HANDLER =================
let lastUpdateMs = 0;
let autoZeroInterval = null;

function startAutoZeroWatchdog() {
    clearInterval(autoZeroInterval);
    lastMoveMs = Date.now();
    autoZeroInterval = setInterval(() => {
        if (!isTracking) return;
        if (Date.now() - lastMoveMs > 3500) {
            isAutoPaused = true;
            speedHistory = [0];
            document.getElementById('speedVal').innerText = '0.0';
            document.getElementById('speedArc').style.strokeDashoffset = 462;
            document.getElementById('rideStatus').innerText = 'AUTO-PAUSED';
            setTicker('AUTO-PAUSED');
            document.body.classList.remove('overdrive-amber', 'overdrive-red');
            drawSpeedGraph(0);
        }
    }, 1000);
}
function handlePosition(latitude, longitude, speed, accuracy, now) {
    const acc = accuracy != null ? accuracy : 999;
    lastUpdateMs = Date.now();

    document.getElementById('gpsDot').className = 'dot locked';
    document.getElementById('gpsText').innerText = `±${Math.round(acc)}m`;

    if (acc > 25) {
        setTicker(`WEAK GPS (±${Math.round(acc)}m)`);
        updateUI(0, latitude, longitude, acc);
        return;
    }

    // অ্যান্ড্রয়েডের নিজস্ব স্যাটেলাইট স্পিড (সবচেয়ে ফাস্ট ও অ্যাকুরেট)
    let rawSpeed = (speed != null && speed >= 0) ? speed * 3.6 : 0;

    if (lastPos) {
        const dist = calcDistance(lastPos.lat, lastPos.lon, latitude, longitude);
        const dt = (now - lastPos.time) / 1000;

        if (dist >= 3 && dt > 0.4) {
            const calcSpd = (dist / dt) * 3.6;
            if (calcSpd < 100) {
                totalMeters += dist;
                if (speed == null) rawSpeed = calcSpd;
                lastPos = { lat: latitude, lon: longitude, time: now };
                routeCoords.push([latitude, longitude]);
                routeLine.setLatLngs(routeCoords);

                if (rawSpeed > 6 && lastTurnHeading != null && now - lastTurnAlertTime > 12000) {
                    let diff = ((currentHeading - lastTurnHeading + 540) % 360) - 180;
                    if (diff > 65) {
                        speak(`Turned right, heading ${getCardinal(currentHeading)}`);
                        lastTurnAlertTime = now;
                        lastTurnHeading = currentHeading;
                    } else if (diff < -65) {
                        speak(`Turned left, heading ${getCardinal(currentHeading)}`);
                        lastTurnAlertTime = now;
                        lastTurnHeading = currentHeading;
                    }
                } else if (lastTurnHeading == null) {
                    lastTurnHeading = currentHeading;
                }
            }
        } else if (speed == null) {
            rawSpeed = 0;
        }
    } else {
        lastPos = { lat: latitude, lon: longitude, time: now };
        routeCoords.push([latitude, longitude]);
        routeLine.setLatLngs(routeCoords);
        setTicker('GPS LOCKED');
    }

    // ১.৫ কিমি/ঘণ্টার নিচে হলেই সাথে সাথে ০ করে দেবে
    if (rawSpeed < 1.5) {
        rawSpeed = 0;
        speedHistory = [0];
    } else { 
        lastMoveMs = Date.now();
        isAutoPaused = false;
        // মাত্র ২টি রিডিংয়ের গড় -> কোনো ল্যাগ থাকবে না, ফাস্ট রেসপন্স করবে
        speedHistory.push(rawSpeed);
        if (speedHistory.length > 2) speedHistory.shift();
    }

    const smoothSpeed = speedHistory.reduce((a, b) => a + b, 0) / speedHistory.length;
    setTicker(`ACTIVE • ${getCardinal(currentHeading)}`);
    updateUI(smoothSpeed, latitude, longitude, acc);
}

// ================= START / PAUSE =================
async function toggleTracking() {
    const btn = document.getElementById('startBtn');

    if (!isTracking) {
        isTracking = true;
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
                        distanceFilter: 0 // 0 করা হয়েছে যাতে প্রতি সেকেন্ডে লাইভ স্পিড আপডেট আসে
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
    setTicker('READY TO TRACK');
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
}

function toggleVoice() {
    voiceEnabled = !voiceEnabled;
    const btn = document.getElementById('voiceToggle');
    btn.innerText = voiceEnabled ? 'ON' : 'OFF';
    btn.classList.toggle('on', voiceEnabled);
    playChime('tap');
    if (voiceEnabled) speak('Voice navigation enabled');
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    const btn = document.getElementById('soundToggle');
    btn.innerText = soundEnabled ? 'ON' : 'OFF';
    btn.classList.toggle('on', soundEnabled);
    if (soundEnabled) playChime('start');
}

function setTheme(themeClass) {
    document.body.className = themeClass;
    const color = themeClass === 'theme-green' ? '#00ff66' : themeClass === 'theme-red' ? '#ff2a5f' : '#00f3ff';
    routeLine.setStyle({ color });
    const arrowEl = document.getElementById('userArrow');
    if (arrowEl) arrowEl.setAttribute('fill', color);
    playChime('tap');
}

function clearAllHistory() {
    localStorage.removeItem('nexus_rides');
    renderHistory();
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

        // 1. Main Engine Roar (Sawtooth wave = sporty engine texture)
        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        const gain = audioCtx.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'triangle';

        // Low-pass filter makes it sound deep & realistic, not harsh
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(180, now);
        filter.frequency.exponentialRampToValueAtTime(1800, now + 0.45); // "ZHOOOM" rise
        filter.frequency.exponentialRampToValueAtTime(220, now + 1.15);  // smooth drop

        // Engine pitch sweep (Rev up -> Rev down)
        osc1.frequency.setValueAtTime(55, now);
        osc1.frequency.exponentialRampToValueAtTime(210, now + 0.45);
        osc1.frequency.exponentialRampToValueAtTime(65, now + 1.15);

        osc2.frequency.setValueAtTime(110, now);
        osc2.frequency.exponentialRampToValueAtTime(420, now + 0.45);
        osc2.frequency.exponentialRampToValueAtTime(130, now + 1.15);

        // Volume fade in & fade out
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
    }, 55); // মোট ~৩ সেকেন্ডের স্মুথ বুট
});

// ================= OVERSPEED, ROUTE VIEW & SHARE =================
function setSpeedLimit(limit) {
    speedLimit = limit;
    ['spd-0', 'spd-30', 'spd-40'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('active');
    });
    const activeBtn = document.getElementById(`spd-${limit}`);
    if (activeBtn) activeBtn.classList.add('active');
    playChime('tap');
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