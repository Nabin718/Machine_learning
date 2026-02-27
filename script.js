// Preloader functionality
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(function() {
        const preloader = document.getElementById('preloader');
        preloader.style.opacity = '0';
        
        setTimeout(function() {
            preloader.style.display = 'none';
            // Show welcome info message after preloader
            document.getElementById('welcome-info').style.display = 'block';
        }, 500);
    }, 2500); // Show preloader for 2.5 seconds
});

// Welcome message functionality
document.getElementById('got-it-btn').addEventListener('click', function() {
    document.getElementById('welcome-info').style.display = 'none';
});

const map = L.map('map').setView([27.7172, 85.324], 14);
const alertPanel = document.getElementById('alert-panel');
const alertSound = document.getElementById('alert-sound');
const startBtn = document.getElementById('start-demo');
const stopBtn = document.getElementById('stop-demo');
let hasTriggeredAlert = false;
let alertTimeout = null;
let alertHideTimeout = null;

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
}).addTo(map);

const riskZones = [
    { name: "Satdobato", lat: 27.6721531, lng: 85.3128327 },
    { name: "Airport Road", lat: 27.6964001, lng: 85.3594001 },
    { name: "Sukedhara", lat: 27.7351075, lng: 85.3176617 },
    { name: "Maitighar", lat: 27.6906001, lng: 85.3179001 },
    { name: "Jawalakhel", lat: 27.6747016, lng: 85.3102401 },
    { name: "Kalanki", lat: 27.6932967, lng: 85.2816336 },
    { name: "Babarmahal", lat: 27.6983324, lng: 85.3216082 },
    { name: "Maharajgunj", lat: 27.734804, lng: 85.3311741 },
    { name: "Min Bhawan", lat: 27.7100816, lng: 85.3487984 },
    { name: "Bhaktapur Road", lat: 27.6711676, lng: 85.4294149 },
    { name: "Sitapaila", lat: 27.7045519, lng: 85.2533416 },
    { name: "Ghattaghar", lat: 27.7272148, lng: 85.3679789 },
    { name: "Gangabu", lat: 27.7475456, lng: 85.3028753 },
];

const drawnZones = riskZones.map(zone => {
    const center = [zone.lat, zone.lng];
    L.circle(center, {
        radius: 150,
        color: 'red',
        fillColor: 'red',
        fillOpacity: 0.3
    }).addTo(map).bindPopup(`<b>${zone.name}</b><br>High-Risk Zone`);
    return { center, radius: 150, name: zone.name };
});

function triggerAlert() {
    if (hasTriggeredAlert) return;
    
    alertPanel.style.display = 'block';
    alertPanel.classList.remove('hiding');
    hasTriggeredAlert = true;
    
    // Play alert sound for 1.2 seconds only
    alertSound.currentTime = 0;
    alertSound.play();
    
    // Stop the sound after 1.2 seconds
    setTimeout(() => {
        alertSound.pause();
        alertSound.currentTime = 0;
    }, 1200);
    
    // Ensure alert stays visible for at least 3 seconds
    if (alertHideTimeout) clearTimeout(alertHideTimeout);
    alertHideTimeout = setTimeout(() => {
        if (!hasTriggeredAlert) {
            alertPanel.classList.add('hiding');
            setTimeout(() => {
                alertPanel.style.display = 'none';
                alertPanel.classList.remove('hiding');
            }, 500); // Match CSS transition duration
        }
    }, 3000);
    
    // Vibrate if available
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

let userMarker = null;
let currentStep = 0;
let routeCoords = [];
let interval = null;
let routing = null;
let visitedDangerZones = [];

function stopSimulation() {
    if (interval) {
        clearInterval(interval);
        interval = null;
    }
    
    if (alertTimeout) {
        clearTimeout(alertTimeout);
        alertTimeout = null;
    }
    
    if (alertHideTimeout) {
        clearTimeout(alertHideTimeout);
        alertHideTimeout = null;
    }
    
    if (routing) {
        map.removeControl(routing);
        routing = null;
    }
    
    if (userMarker) {
        map.removeLayer(userMarker);
        userMarker = null;
    }
    
    alertPanel.style.display = 'none';
    alertPanel.classList.remove('hiding');
    hasTriggeredAlert = false;
    
    startBtn.disabled = false;
    startBtn.style.display = 'block';
    stopBtn.style.display = 'none';
    
    // Reset visited danger zones
    visitedDangerZones = [];
}

function simulateUser(route) {
    currentStep = 0;
    routeCoords = route;

    if (userMarker) map.removeLayer(userMarker);
    
    // Create custom user icon
    const userIcon = L.divIcon({
        className: 'user-icon',
        html: '<i class="fas fa-user"></i>',
        iconSize: [26, 26]
    });
    
    // Initially, marker is not added to map
    userMarker = L.marker(route[0], {
        icon: userIcon
    });

    // Calculate steps per second (75ms interval = ~13.33 steps/second)
    const stepsPerSecond = 1000 / 75;
    const stepsForTwoSeconds = Math.floor(stepsPerSecond * 2);
    let markerAdded = false;

    interval = setInterval(() => {
        if (currentStep >= routeCoords.length) {
            stopSimulation();
            return;
        }
        
        const pos = routeCoords[currentStep];
        
        // Check if user is approaching the first danger zone within 2-3 seconds
        if (!markerAdded) {
            let approachingDanger = false;
            let zoneName = "";
            
            // Look ahead 2-3 seconds (adjust for 2-3 seconds)
            const stepsForThreeSeconds = Math.floor(stepsPerSecond * 3);
            for (let i = 1; i <= stepsForThreeSeconds && (currentStep + i) < routeCoords.length; i++) {
                const futurePos = routeCoords[currentStep + i];
                for (const zone of drawnZones) {
                    const dist = map.distance(futurePos, zone.center);
                    if (dist <= zone.radius) {
                        approachingDanger = true;
                        zoneName = zone.name;
                        break;
                    }
                }
                if (approachingDanger) break;
            }

            // Add marker to map if approaching the first danger zone
            if (approachingDanger) {
                userMarker.addTo(map);
                markerAdded = true;
                console.log(`Marker appeared: Approaching ${zoneName} in ~2-3 seconds`);
            }
        }

        // Update marker position if it has been added
        if (markerAdded) {
            userMarker.setLatLng(pos);
            map.panTo(pos);
        }

        let inDanger = false;
        let zoneName = "";
        
        for (const zone of drawnZones) {
            const dist = map.distance(pos, zone.center);
            if (dist <= zone.radius) {
                inDanger = true;
                zoneName = zone.name;
                
                // Track which danger zones have been visited
                if (!visitedDangerZones.includes(zoneName)) {
                    visitedDangerZones.push(zoneName);
                }
                
                break;
            }
        }

        if (inDanger) {
            triggerAlert();
            console.log(`Alert: Entered high-risk zone ${zoneName}`);
        } else {
            hasTriggeredAlert = false;
            // Only hide if the 3-second minimum duration has passed
            if (alertHideTimeout && !alertPanel.classList.contains('hiding')) {
                alertPanel.classList.add('hiding');
                setTimeout(() => {
                    alertPanel.style.display = 'none';
                    alertPanel.classList.remove('hiding');
                }, 500); // Match CSS transition duration
            }
        }

        currentStep++;
    }, 75); // Movement speed
}

// Generate a route with a random start point 2-3 seconds from a danger zone
function createRouteWithEarlyDangerZone() {
    // Select a random danger zone
    const firstDangerZone = riskZones[Math.floor(Math.random() * riskZones.length)];
    
    // Create a starting point 200-250m away (tuned for 2-3 seconds at 75ms/step)
    const angleRad = Math.random() * 2 * Math.PI;
    const distance = 200 + Math.random() * 50; // Random between 200-250m
    
    const startLat = firstDangerZone.lat + (distance / 111000) * Math.cos(angleRad);
    const startLng = firstDangerZone.lng + (distance / (111000 * Math.cos(firstDangerZone.lat * (Math.PI / 180)))) * Math.sin(angleRad);
    
    const startPoint = L.latLng(startLat, startLng);
    
    // Select 3-4 additional different danger zones (avoiding U-turns)
    const remainingZones = riskZones.filter(zone => 
        zone.name !== firstDangerZone.name && 
        Math.sqrt(
            Math.pow(zone.lat - firstDangerZone.lat, 2) + 
            Math.pow(zone.lng - firstDangerZone.lng, 2)
        ) > 0.01
    );
    
    // Shuffle the remaining zones
    for (let i = remainingZones.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [remainingZones[i], remainingZones[j]] = [remainingZones[j], remainingZones[i]];
    }
    
    // Take 3-4 additional zones
    const additionalZones = remainingZones.slice(0, 3 + Math.floor(Math.random() * 2));
    
    // Create waypoints
    const waypoints = [
        startPoint,
        L.latLng(firstDangerZone.lat, firstDangerZone.lng),
        ...additionalZones.map(zone => L.latLng(zone.lat, zone.lng))
    ];
    
    return waypoints;
}

startBtn.addEventListener('click', () => {
    console.log('Start Demo clicked');
    startBtn.disabled = true;
    startBtn.style.display = 'none';
    stopBtn.style.display = 'block';
    
    alertPanel.style.display = 'none';
    hasTriggeredAlert = false;

    // Create waypoints
    const waypoints = createRouteWithEarlyDangerZone();

    // Create new routing control
    try {
        routing = L.Routing.control({
            waypoints: waypoints,
            routeWhileDragging: false,
            show: false,
            createMarker: () => null,
            addWaypoints: false,
            draggableWaypoints: false,
            fitSelectedRoutes: true,
            lineOptions: {
                styles: [{ color: '#3388ff', opacity: 0.6, weight: 4 }]
            }
        }).addTo(map);

        routing.on('routesfound', function(e) {
            console.log('Route found:', e.routes[0].coordinates.length, 'points');
            const coords = e.routes[0].coordinates;
            simulateUser(coords);
        });

        routing.on('routingerror', function(e) {
            console.error('Routing error:', e.error);
            alert('Failed to generate route. Please try again.');
            stopSimulation();
        });
    } catch (error) {
        console.error('Error setting up routing:', error);
        alert('Error initializing demo. Check console for details.');
        stopSimulation();
    }
});

stopBtn.addEventListener('click', () => {
    console.log('Stop Demo clicked');
    stopSimulation();
});

const accidentZones = {
    "kalanki": {
        reason: "High accident rate due to chaotic intersections and poor lane discipline",
        alternatives: ["Take Tribhuvan Highway via Balkhu", "Use Kuleshwor route"],
        alertRadius: 150,
        keywords: ["kalanki", "ringroad", "intersection"]
    },
    "koteshwor": {
        reason: "Frequent accidents from speeding vehicles and pedestrian crossings",
        alternatives: ["Use Lokanthali road", "Take Bhaktapur route via Gwarko"],
        alertRadius: 200,
        keywords: ["koteshwor", "bhaktapur", "arubari"]
    },
    "gongabu": {
        reason: "Busy microbus stops cause sudden lane changes",
        alternatives: ["Use Tokha road", "Take Gongabu-Naikap bypass"],
        alertRadius: 100,
        keywords: ["gongabu", "buspark", "naikap"]
    },
    "putalisadak": {
        reason: "Narrow roads with illegal parking and pedestrian congestion",
        alternatives: ["Use Kantipath", "Take Bhadrakali route"],
        alertRadius: 80,
        keywords: ["putalisadak", "newroad", "kantipath"]
    }
};

function processInput(text) {
    text = text.toLowerCase().trim();

    if (text.match(/^(hi|hello|namaste)/)) {
        return "Namaste! Ask me about Kathmandu's dangerous roads like Kalanki, Koteshwor, or Gongabu.";
    }

    if (text.match(/thank|dhanyabad/)) {
        return "You're welcome! Drive safely!";
    }

    for (const zone in accidentZones) {
        const keywords = accidentZones[zone].keywords;
        if (keywords.some(keyword => text.includes(keyword))) {
            return handleZoneQuery(zone, text);
        }
    }

    if (text.includes("alternative") || text.includes("route") || text.includes("bypass")) {
        return generateAlternativeRoutesResponse(text);
    } else if (text.includes("alert") || text.includes("warning") || text.includes("danger")) {
        return "⚠️ Alerts trigger when you enter buffer zones (150m typically) around high-risk areas. When alerted:<br>1. Reduce speed<br>2. Check surroundings<br>3. Follow diversion signs if available";
    } else if (text.includes("report") || text.includes("hazard") || text.includes("problem")) {
        return "To report road hazards:<br>📱 SMS 'REPORT [location] [issue]' to 9841XXXXXX<br>📷 Or tag @ktmtraffic on Twitter with photos";
    } else if (text.includes("condition") || text.includes("road") || text.includes("weather")) {
        return "Current Kathmandu road conditions:<br>- Ring Road: Moderate traffic<br>- Core areas: Congested<br>- Weather: May affect visibility in evenings";
    }

    return "I specialize in Kathmandu road safety. Try asking:<br>\"How to avoid Kalanki?\"<br>\"Why is Koteshwor dangerous?\"<br>\"Report a pothole\"";
}

function handleZoneQuery(zone, query) {
    const data = accidentZones[zone];
    let response = `⚠️ <strong>${zone.toUpperCase()}</strong> ⚠️<br>${data.reason}<br>`;

    if (query.includes("why") || query.includes("reason") || query.includes("danger")) {
        response += `📊 This area has 3X more accidents than Kathmandu average.<br>`;
        response += `🚨 Alert triggers ${data.alertRadius}m before entering.`;
    } else if (query.includes("avoid") || query.includes("alternative") || query.includes("bypass")) {
        response += `🔄 Alternate routes:<br>- ${data.alternatives.join("<br>- ")}`;
    } else if (query.includes("distance") || query.includes("far") || query.includes("near")) {
        response += `📍 Location: ${zone} (exact coordinates coming soon)<br>`;
        response += `📏 Alert radius: ${data.alertRadius}m`;
    } else {
        response += `ℹ️ Ask me:<br>- "Why is ${zone} dangerous?"<br>- "How to avoid ${zone}?"`;
    }

    return response;
}

function generateAlternativeRoutesResponse() {
    let response = "🔄 Alternative Routes in Kathmandu:";
    for (const zone in accidentZones) {
        response += `<br><strong>${zone.toUpperCase()}</strong>:<br>- ${accidentZones[zone].alternatives.join("<br>- ")}`;
    }
    response += "<br><br>🚗 Pro Tip: Morning (7–9AM) has heaviest traffic on these routes";
    return response;
}

// Toggle chatbot visibility
const chatToggleBtn = document.getElementById('chat-toggle-btn');
const chatbot = document.getElementById('chatbot');
const chatHeader = document.querySelector('.chat-header');

chatToggleBtn.addEventListener('click', () => {
    if (chatbot.style.display === 'none' || chatbot.style.display === '') {
        chatbot.style.display = 'flex';
        chatHeader.setAttribute('aria-expanded', 'true');
        // Focus the input for accessibility
        document.getElementById('user-input').focus();
    } else {
        chatbot.style.display = 'none';
        chatHeader.setAttribute('aria-expanded', 'false');
    }
});

// Optional: close chatbot if header clicked (toggle)
chatHeader.addEventListener('click', () => {
    chatbot.style.display = chatbot.style.display === 'none' ? 'flex' : 'none';
    const expanded = chatbot.style.display === 'flex';
    chatHeader.setAttribute('aria-expanded', expanded ? 'true' : 'false');
});

// Chat input handler
document.getElementById('user-input').addEventListener('keypress', function(e) {
    if (e.key === 'Enter' && this.value.trim() !== '') {
        const userText = this.value;
        this.value = '';

        const userMsg = document.createElement('div');
        userMsg.className = 'message user-message';
        userMsg.textContent = userText;
        document.getElementById('chat-messages').appendChild(userMsg);

        const typingIndicator = document.createElement('div');
        typingIndicator.className = 'message bot-message typing-indicator';
        typingIndicator.textContent = 'Typing...';
        document.getElementById('chat-messages').appendChild(typingIndicator);

        const chatBody = document.getElementById('chat-messages');
        chatBody.scrollTop = chatBody.scrollHeight;

        setTimeout(() => {
            chatBody.removeChild(typingIndicator);

            const botResponse = processInput(userText);
            const botMsg = document.createElement('div');
            botMsg.className = 'message bot-message';
            botMsg.innerHTML = botResponse;
            chatBody.appendChild(botMsg);

            chatBody.scrollTop = chatBody.scrollHeight;
        }, 800);
    }
});