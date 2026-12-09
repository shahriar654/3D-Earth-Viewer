import { createPlace, deletePlace, getGlobeData, getStats, searchAll } from './api.js';
import { createEarthScene } from './globe.js';

const globeContainer = document.getElementById('globe-container');
const loadingOverlay = document.getElementById('loading-overlay');
const searchInput = document.getElementById('search-input');
const searchResults = document.getElementById('search-results');
const btnPinMode = document.getElementById('btn-pin-mode');
const btnResetView = document.getElementById('btn-reset-view');

const inspector = document.getElementById('inspector');
const inspectorBadge = document.getElementById('inspector-badge');
const inspectorTitle = document.getElementById('inspector-title');
const inspectorBody = document.getElementById('inspector-body');
const inspectorClose = document.getElementById('inspector-close');

const placesList = document.getElementById('places-list');
const placesCount = document.getElementById('places-count');

const placeModal = document.getElementById('place-modal');
const placeForm = document.getElementById('place-form');
const placeNameInput = document.getElementById('place-name');
const placeLatInput = document.getElementById('place-lat');
const placeLngInput = document.getElementById('place-lng');
const placeNoteInput = document.getElementById('place-note');
const placeError = document.getElementById('place-error');
const placeModalClose = document.getElementById('place-modal-close');
const placeCancel = document.getElementById('place-cancel');

const statusStats = document.getElementById('status-stats');
const statusCoords = document.getElementById('status-coords');

let globeData = { countries: [], waters: [], continents: [], places: [] };
let pinMode = false;
let searchTimer = null;

function formatNumber(value) {
  if (value == null) return '—';
  return Number(value).toLocaleString();
}

function formatCoord(value, pos, neg) {
  if (!Number.isFinite(value)) return '—';
  return `${Math.abs(value).toFixed(2)}° ${value >= 0 ? pos : neg}`;
}

function setPinMode(enabled) {
  pinMode = enabled;
  btnPinMode.classList.toggle('active', pinMode);
  globeContainer.classList.toggle('pin-mode', pinMode);
}

function openPlaceModal(lat, lng) {
  placeError.classList.add('hidden');
  placeNameInput.value = '';
  placeNoteInput.value = '';
  placeLatInput.value = Number.isFinite(lat) ? lat.toFixed(4) : '';
  placeLngInput.value = Number.isFinite(lng) ? lng.toFixed(4) : '';
  placeModal.classList.remove('hidden');
  placeNameInput.focus();
}

function closePlaceModal() {
  placeModal.classList.add('hidden');
}

function showInspector(badge, title, html) {
  inspectorBadge.textContent = badge;
  inspectorTitle.textContent = title;
  inspectorBody.innerHTML = html;
  inspector.classList.remove('hidden');
}

function hideInspector() {
  inspector.classList.add('hidden');
  earth.setSelectedCountry(null);
}

function inspectCountry(country) {
  earth.setSelectedCountry(country.cca3);
  const targetLat = country.capitalLat ?? country.lat;
  const targetLng = country.capitalLng ?? country.lng;
  if (targetLat != null && targetLng != null) {
    earth.flyTo(targetLat, targetLng, 195);
  }

  const title = country.flag ? `${country.flag} ${country.name}` : country.name;
  showInspector(
    country.continent || 'Country',
    title,
    `
      ${country.officialName && country.officialName !== country.name ? `<p class="summary-text">${escapeHtml(country.officialName)}</p>` : ''}
      <div class="meta-grid">
        <div class="meta-item">
          <span class="meta-label">Capital</span>
          <span class="meta-value">${escapeHtml(country.capital || '—')}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Population</span>
          <span class="meta-value">${formatNumber(country.population)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Area (km²)</span>
          <span class="meta-value">${formatNumber(country.area)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Subregion</span>
          <span class="meta-value">${escapeHtml(country.subregion || '—')}</span>
        </div>
      </div>
    `
  );
}

function inspectWater(water) {
  earth.setSelectedCountry(null);
  earth.flyTo(water.lat, water.lng, 230);
  showInspector(
    water.kind === 'ocean' ? 'Ocean' : 'Sea',
    water.name,
    `
      <p class="summary-text">${escapeHtml(water.summary)}</p>
      ${
        water.areaKm2
          ? `<div class="meta-grid"><div class="meta-item"><span class="meta-label">Area (km²)</span><span class="meta-value">${formatNumber(water.areaKm2)}</span></div></div>`
          : ''
      }
    `
  );
}

function inspectContinent(continent) {
  earth.setSelectedCountry(null);
  earth.flyTo(continent.lat, continent.lng, 260);
  const count = globeData.countries.filter((c) => c.continent === continent.name).length;
  showInspector(
    'Continent',
    continent.name,
    `
      <p class="summary-text">${escapeHtml(continent.summary)}</p>
      <div class="meta-grid">
        <div class="meta-item">
          <span class="meta-label">Countries / Territories</span>
          <span class="meta-value">${count}</span>
        </div>
      </div>
    `
  );
}

function inspectPlace(place) {
  earth.setSelectedCountry(null);
  earth.flyTo(place.lat, place.lng, 180);
  showInspector(
    'Saved Place',
    place.name,
    `
      ${place.note ? `<p class="summary-text">${escapeHtml(place.note)}</p>` : ''}
      <div class="meta-grid">
        <div class="meta-item">
          <span class="meta-label">Latitude</span>
          <span class="meta-value">${formatCoord(place.lat, 'N', 'S')}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Longitude</span>
          <span class="meta-value">${formatCoord(place.lng, 'E', 'W')}</span>
        </div>
      </div>
      <button id="btn-delete-place" class="btn btn-danger" type="button">Delete Saved Place</button>
    `
  );

  const deleteBtn = document.getElementById('btn-delete-place');
  deleteBtn?.addEventListener('click', async () => {
    try {
      await deletePlace(place.id);
      globeData.places = globeData.places.filter((p) => p.id !== place.id);
      earth.setPlaces(globeData.places);
      renderPlacesList();
      hideInspector();
      refreshStats();
    } catch (err) {
      alert(err.message);
    }
  });
}

function renderPlacesList() {
  placesCount.textContent = String(globeData.places.length);
  placesList.innerHTML = '';

  if (!globeData.places.length) {
    const empty = document.createElement('li');
    empty.className = 'places-empty';
    empty.textContent = 'No saved places yet. Click "Pin Place" then click the globe.';
    placesList.appendChild(empty);
    return;
  }

  for (const place of globeData.places) {
    const item = document.createElement('li');
    item.textContent = place.name;
    item.addEventListener('click', () => inspectPlace(place));
    placesList.appendChild(item);
  }
}

async function refreshStats() {
  try {
    const stats = await getStats();
    statusStats.textContent = `${stats.countries} countries · ${stats.oceans} oceans · ${stats.seas} seas · ${stats.places} saved places`;
  } catch {
    statusStats.textContent = 'Connected to local API';
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const earth = createEarthScene(globeContainer, {
  onSelectCountry(country) {
    inspectCountry(country);
  },
  onSurfaceClick(hit) {
    if (!pinMode) return false;
    setPinMode(false);
    openPlaceModal(hit.lat, hit.lng);
    return true;
  },
  onPointerCoords(hit) {
    if (!hit) {
      statusCoords.textContent = 'Lat — · Lng —';
      return;
    }
    statusCoords.textContent = `${formatCoord(hit.lat, 'N', 'S')} · ${formatCoord(hit.lng, 'E', 'W')}`;
  }
});

// Wire layer toggles
const layerToggles = [
  ['toggle-borders', 'borders'],
  ['toggle-capitals', 'capitals'],
  ['toggle-waters', 'waters'],
  ['toggle-continents', 'continents'],
  ['toggle-places', 'places'],
  ['toggle-graticules', 'graticules'],
  ['toggle-autorotate', 'autoRotate']
];

for (const [id, key] of layerToggles) {
  const el = document.getElementById(id);
  el?.addEventListener('change', () => earth.setLayer(key, el.checked));
}

btnPinMode.addEventListener('click', () => setPinMode(!pinMode));
btnResetView.addEventListener('click', () => {
  hideInspector();
  earth.resetView();
});
inspectorClose.addEventListener('click', hideInspector);
placeModalClose.addEventListener('click', closePlaceModal);
placeCancel.addEventListener('click', closePlaceModal);

placeForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  placeError.classList.add('hidden');
  try {
    const saved = await createPlace({
      name: placeNameInput.value.trim(),
      lat: Number(placeLatInput.value),
      lng: Number(placeLngInput.value),
      note: placeNoteInput.value.trim()
    });
    globeData.places = [saved, ...globeData.places];
    earth.setPlaces(globeData.places);
    renderPlacesList();
    closePlaceModal();
    inspectPlace(saved);
    refreshStats();
  } catch (err) {
    placeError.textContent = err.message;
    placeError.classList.remove('hidden');
  }
});

// Search
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  const query = searchInput.value.trim();
  if (!query) {
    searchResults.classList.add('hidden');
    searchResults.innerHTML = '';
    return;
  }
  searchTimer = setTimeout(async () => {
    try {
      const results = await searchAll(query);
      renderSearchResults(results);
    } catch {
      searchResults.classList.add('hidden');
    }
  }, 150);
});

function renderSearchResults(results) {
  searchResults.innerHTML = '';
  if (!results.length) {
    const empty = document.createElement('li');
    empty.textContent = 'No matches found';
    empty.style.color = 'var(--muted)';
    searchResults.appendChild(empty);
    searchResults.classList.remove('hidden');
    return;
  }

  for (const item of results) {
    const li = document.createElement('li');
    li.innerHTML = `
      <div class="search-result-main">
        <span class="search-result-title">${item.flag ? `${escapeHtml(item.flag)} ` : ''}${escapeHtml(item.title)}</span>
        <span class="search-result-sub">${escapeHtml(item.subtitle || '')}</span>
      </div>
      <span class="badge">${escapeHtml(item.type)}</span>
    `;
    li.addEventListener('click', () => {
      searchResults.classList.add('hidden');
      searchInput.value = item.title;
      selectSearchResult(item);
    });
    searchResults.appendChild(li);
  }
  searchResults.classList.remove('hidden');
}

function selectSearchResult(item) {
  if (item.type === 'country') {
    const country = globeData.countries.find((c) => c.cca3 === item.cca3);
    if (country) inspectCountry(country);
  } else if (item.type === 'water') {
    const water = globeData.waters.find((w) => String(w.id) === String(item.id));
    if (water) inspectWater(water);
  } else if (item.type === 'continent') {
    const continent = globeData.continents.find((c) => c.name === item.title);
    if (continent) inspectContinent(continent);
  } else if (item.type === 'place') {
    const place = globeData.places.find((p) => String(p.id) === String(item.id));
    if (place) inspectPlace(place);
  }
}

document.addEventListener('click', (event) => {
  if (!searchInput.contains(event.target) && !searchResults.contains(event.target)) {
    searchResults.classList.add('hidden');
  }
});

async function init() {
  try {
    globeData = await getGlobeData();
    earth.setData(globeData);
    renderPlacesList();
    await refreshStats();
  } catch (err) {
    statusStats.textContent = `Error loading data: ${err.message}`;
  } finally {
    loadingOverlay.classList.add('hidden');
  }
}

init();
