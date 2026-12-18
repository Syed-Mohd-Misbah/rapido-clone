const LOCATIONS = [
  { name: "Banjara Hills", lat: 17.4156, lng: 78.4347 },
  { name: "Gachibowli", lat: 17.4401, lng: 78.3489 },
  { name: "Madhapur", lat: 17.4483, lng: 78.3915 },
  { name: "Hitech City", lat: 17.4435, lng: 78.3772 },
  { name: "Charminar", lat: 17.3616, lng: 78.4747 },
  { name: "Secunderabad Station", lat: 17.4344, lng: 78.5013 }
];

const VEHICLES = [
  { id: "bike", name: "Bike", icon: "🏍️", desc: "Fastest way to beat traffic", base: 20, perKm: 9, eta: 2, captain: "Ramesh K.", plate: "TS 09 EJ 4821 • Splendor+" },
  { id: "auto", name: "Auto", icon: "🛺", desc: "No bargaining, doorstep pickup", base: 30, perKm: 13, eta: 4, captain: "Suresh G.", plate: "TS 07 UB 1930 • Bajaj Auto" },
  { id: "cab", name: "Cab Economy", icon: "🚗", desc: "Affordable AC hatchback", base: 50, perKm: 17, eta: 5, captain: "Imran S.", plate: "TS 08 FN 7742 • WagonR" },
  { id: "premium", name: "Cab Premium", icon: "🚘", desc: "Comfortable AC sedan", base: 75, perKm: 22, eta: 7, captain: "Karthik R.", plate: "TS 09 HX 2204 • Dzire" }
];

let selectedVehicleId = "bike";
let currentDistanceKm = 0;
let rideTimers = [];

// Initialize Map (Centered on Hyderabad) using free Esri World Street Map tiles
const map = L.map("map").setView([17.4239, 78.4138], 12);
L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
  attribution: "Tiles &copy; Esri"
}).addTo(map);

let pickupMarker = null;
let dropMarker = null;
let routeLine = null;

function populateDropdowns() {
  const pickupSel = document.getElementById("pickupSelect");
  const dropSel = document.getElementById("dropSelect");

  const options = LOCATIONS.map((loc, idx) => `<option value="${idx}">${loc.name}</option>`).join("");
  pickupSel.innerHTML = options;
  dropSel.innerHTML = options;

  pickupSel.value = "0"; // Banjara Hills
  dropSel.value = "2";   // Madhapur
}

function haversineKm(a, b) {
  const toRad = d => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function calculateFare(vehicle) {
  return Math.round(vehicle.base + vehicle.perKm * currentDistanceKm);
}

function updateRoute() {
  const pIdx = Number(document.getElementById("pickupSelect").value);
  const dIdx = Number(document.getElementById("dropSelect").value);
  const pickup = LOCATIONS[pIdx];
  const drop = LOCATIONS[dIdx];

  currentDistanceKm = Math.max(1.2, haversineKm(pickup, drop) * 1.25);
  const estMin = Math.round(currentDistanceKm * 3.5);

  document.getElementById("routeSummary").innerHTML =
    `Distance: <strong>${currentDistanceKm.toFixed(1)} km</strong> • Est. time: <strong>${estMin} min</strong>`;

  if (pickupMarker) map.removeLayer(pickupMarker);
  if (dropMarker) map.removeLayer(dropMarker);
  if (routeLine) map.removeLayer(routeLine);

  pickupMarker = L.marker([pickup.lat, pickup.lng]).addTo(map).bindPopup(`Pickup: ${pickup.name}`);
  dropMarker = L.marker([drop.lat, drop.lng]).addTo(map).bindPopup(`Drop: ${drop.name}`);
  routeLine = L.polyline([[pickup.lat, pickup.lng], [drop.lat, drop.lng]], {
    color: "#1c1c1c",
    weight: 4,
    dashArray: "8, 8"
  }).addTo(map);

  map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });
  renderVehicles();
}

function renderVehicles() {
  const list = document.getElementById("vehicleList");
  list.innerHTML = VEHICLES.map(v => {
    const fare = calculateFare(v);
    const isSelected = v.id === selectedVehicleId;
    return `
      <div class="vehicle-card ${isSelected ? "selected" : ""}" onclick="selectVehicle('${v.id}')">
        <div class="v-icon">${v.icon}</div>
        <div class="v-info">
          <div class="v-name">${v.name}</div>
          <div class="v-meta">${v.eta} mins away • ${v.desc}</div>
        </div>
        <div class="v-fare">₹${fare}</div>
      </div>
    `;
  }).join("");

  const active = VEHICLES.find(v => v.id === selectedVehicleId);
  document.getElementById("bookBtn").textContent = `Book ${active.name} • ₹${calculateFare(active)}`;
}

function selectVehicle(id) {
  selectedVehicleId = id;
  renderVehicles();
}

function bookRide() {
  const pIdx = Number(document.getElementById("pickupSelect").value);
  const dIdx = Number(document.getElementById("dropSelect").value);
  if (pIdx === dIdx) {
    alert("Please choose different Pickup and Drop locations.");
    return;
  }

  const v = VEHICLES.find(item => item.id === selectedVehicleId);
  const fare = calculateFare(v);
  const otp = Math.floor(1000 + Math.random() * 9000);

  document.getElementById("statusPill").textContent = "SEARCHING";
  document.getElementById("rideStatusTitle").textContent = "Finding a Captain near you...";
  document.getElementById("rideSubtext").textContent = `Looking for nearby ${v.name} captains`;
  document.getElementById("captainCard").style.display = "none";
  document.getElementById("modalVehicle").textContent = `${v.icon} ${v.name}`;
  document.getElementById("modalFare").textContent = `₹${fare}`;
  document.getElementById("modalActionBtn").textContent = "Cancel Ride";
  document.getElementById("rideModal").classList.add("open");

  clearRideTimers();

  rideTimers.push(setTimeout(() => {
    document.getElementById("statusPill").textContent = "ASSIGNED";
    document.getElementById("rideStatusTitle").textContent = "Captain is on the way!";
    document.getElementById("rideSubtext").textContent = `Arriving in ${v.eta} mins`;
    document.getElementById("captainName").textContent = v.captain;
    document.getElementById("captainMeta").textContent = `${v.plate} • ★ 4.8`;
    document.getElementById("rideOtp").textContent = otp;
    document.getElementById("captainCard").style.display = "flex";
  }, 2200));

  rideTimers.push(setTimeout(() => {
    document.getElementById("statusPill").textContent = "IN PROGRESS";
    document.getElementById("rideStatusTitle").textContent = "Ride Started!";
    document.getElementById("rideSubtext").textContent = `Heading to ${LOCATIONS[dIdx].name}`;
  }, 5500));

  rideTimers.push(setTimeout(() => {
    document.getElementById("statusPill").textContent = "COMPLETED";
    document.getElementById("rideStatusTitle").textContent = "You've arrived!";
    document.getElementById("rideSubtext").textContent = "Thanks for riding with Rapido Clone.";
    document.getElementById("modalActionBtn").textContent = "Done";
  }, 8500));
}

function clearRideTimers() {
  rideTimers.forEach(t => clearTimeout(t));
  rideTimers = [];
}

function cancelRide() {
  clearRideTimers();
  document.getElementById("rideModal").classList.remove("open");
}

populateDropdowns();
updateRoute();