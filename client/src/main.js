import {
  createPlace,
  deletePlace,
  getConflicts,
  getCountryLive,
  getGlobeData,
  getStats,
  searchAll
} from './api.js';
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

const continentsList = document.getElementById('continents-list');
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
let conflictsByCountry = {};
let pinMode = false;
let searchTimer = null;
let liveRequestId = 0;

function formatNumber(value) {
  if (value == null) return '—';
  return Number(value).toLocaleString();
}

function formatCoord(value, pos, neg) {
  if (!Number.isFinite(value)) return '—';
  return `${Math.abs(value).toFixed(2)}° ${value >= 0 ? pos : neg}`;
}

function formatLocalTime(isoLike) {
  if (!isoLike) return '—';
  return isoLike.replace('T', ' ');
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
  liveRequestId += 1;
  inspector.classList.add('hidden');
  earth.setSelectedCountry(null);
}

function renderWarCard(warStatus) {
  if (!warStatus) {
    return `
      <div class="section-card">
        <div class="section-card-title"><span>War / Conflict Status</span></div>
        <p class="muted-note">Live conflict status unavailable right now.</p>
      </div>
    `;
  }

  if (!warStatus.inConflict) {
    return `
      <div class="section-card war-card war-none">
        <div class="section-card-title">
          <span>War / Conflict Status</span>
          <span class="pill pill-ok">Peaceful</span>
        </div>
        <p class="muted-note">No active armed conflict listed.</p>
      </div>
    `;
  }

  const cardClass =
    warStatus.severity === 'major_war'
      ? 'war-major'
      : warStatus.severity === 'minor_war'
        ? 'war-minor'
        : 'war-conflict';
  const pillClass = warStatus.severity === 'major_war' ? 'pill-danger' : 'pill-warn';

  const items = warStatus.conflicts
    .map(
      (c) => `
        <li>
          <strong>${escapeHtml(c.name)}</strong>
          <span class="muted-note">${escapeHtml(c.severityLabel)}${c.startYear ? ` · Since ${c.startYear}` : ''}</span>
        </li>
      `
    )
    .join('');

  return `
    <div class="section-card war-card ${cardClass}">
      <div class="section-card-title">
        <span>War / Conflict Alert</span>
        <span class="pill ${pillClass}">${escapeHtml(warStatus.severityLabel)}</span>
      </div>
      <ul class="conflict-list">${items}</ul>
      <a class="link-subtle" href="${escapeHtml(warStatus.sourceUrl)}" target="_blank" rel="noopener noreferrer">
        View live conflict source ↗
      </a>
    </div>
  `;
}

function renderWeatherCard(weather, capital) {
  if (!weather) {
    return `
      <div class="section-card">
        <div class="section-card-title"><span>Live Weather</span></div>
        <p class="muted-note">Live weather unavailable right now.</p>
      </div>
    `;
  }

  return `
    <div class="section-card">
      <div class="section-card-title">
        <span>Live Weather${capital ? ` · ${escapeHtml(capital)}` : ''}</span>
        <span>${weather.isDay ? 'Day' : 'Night'}</span>
      </div>
      <div class="weather-main">
        <span class="weather-temp">${Number(weather.temperatureC).toFixed(1)}°C</span>
        <span class="weather-cond">${escapeHtml(weather.condition)}</span>
      </div>
      <div class="weather-sub">
        <span>Feels like ${Number(weather.feelsLikeC).toFixed(1)}°C</span>
        <span>Humidity ${weather.humidity}%</span>
        <span>Wind ${weather.windKmh} km/h</span>
      </div>
      <span class="muted-note">Local time: ${escapeHtml(formatLocalTime(weather.localTime))} (${escapeHtml(weather.timezone)})</span>
    </div>
  `;
}

function renderSummaryCard(summary) {
  if (!summary || !summary.extract) return '';
  return `
    <div class="section-card">
      <div class="section-card-title"><span>Updated Overview</span></div>
      <p class="summary-text">${escapeHtml(summary.extract)}</p>
      ${
        summary.url
          ? `<a class="link-subtle" href="${escapeHtml(summary.url)}" target="_blank" rel="noopener noreferrer">Read more on Wikipedia ↗</a>`
          : ''
      }
    </div>
  `;
}

function inspectCountry(country) {
  earth.setSelectedCountry(country.cca3);
  const targetLat = country.capitalLat ?? country.lat;
  const targetLng = country.capitalLng ?? country.lng;
  if (targetLat != null && targetLng != null) {
    earth.flyTo(targetLat, targetLng, 165);
  }

  const details = country.details || {};
  const currenciesText = details.currencies?.length
    ? details.currencies.map((c) => `${c.name}${c.symbol ? ` (${c.symbol})` : ''}`).join(', ')
    : '—';
  const languagesText = details.languages?.length ? details.languages.slice(0, 4).join(', ') : '—';
  const neighbors = (details.borders || [])
    .map((code) => globeData.countries.find((c) => c.cca3 === code))
    .filter(Boolean);

  const neighborHtml = neighbors.length
    ? `
      <div class="section-card">
        <div class="section-card-title"><span>Bordering Countries (${neighbors.length})</span></div>
        <div class="chip-list" id="neighbor-chips">
          ${neighbors
            .map(
              (n) =>
                `<button class="chip" type="button" data-cca3="${escapeHtml(n.cca3)}">${n.flag ? `${escapeHtml(n.flag)} ` : ''}${escapeHtml(n.name)}</button>`
            )
            .join('')}
        </div>
      </div>
    `
    : '';

  const title = country.flag ? `${country.flag} ${country.name}` : country.name;
  showInspector(
    country.continent || 'Country',
    title,
    `
      ${country.officialName && country.officialName !== country.name ? `<p class="muted-note">${escapeHtml(country.officialName)}</p>` : ''}

      <div id="live-war-slot">
        <div class="section-card">
          <div class="section-card-title"><span>War / Conflict Status</span></div>
          <p class="muted-note">Checking live conflict status...</p>
        </div>
      </div>

      <div id="live-weather-slot">
        <div class="section-card">
          <div class="section-card-title"><span>Live Weather</span></div>
          <p class="muted-note">Loading current weather...</p>
        </div>
      </div>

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
        <div class="meta-item">
          <span class="meta-label">Languages</span>
          <span class="meta-value">${escapeHtml(languagesText)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Currency</span>
          <span class="meta-value">${escapeHtml(currenciesText)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Calling Code</span>
          <span class="meta-value">${escapeHtml(details.callingCode || '—')}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">UN Member</span>
          <span class="meta-value">${details.unMember ? 'Yes' : 'No'}</span>
        </div>
      </div>

      ${neighborHtml}
      <div id="live-summary-slot"></div>
    `
  );

  // Wire clickable neighbor chips
  const neighborChips = document.getElementById('neighbor-chips');
  neighborChips?.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-cca3]');
    if (!btn) return;
    const neighbor = globeData.countries.find((c) => c.cca3 === btn.dataset.cca3);
    if (neighbor) inspectCountry(neighbor);
  });

  // Fetch live weather, conflict/war status, and Wikipedia overview
  const reqId = ++liveRequestId;
  getCountryLive(country.cca3)
    .then((live) => {
      if (reqId !== liveRequestId) return;
      const warSlot = document.getElementById('live-war-slot');
      const weatherSlot = document.getElementById('live-weather-slot');
      const summarySlot = document.getElementById('live-summary-slot');
      if (warSlot) warSlot.innerHTML = renderWarCard(live.warStatus);
      if (weatherSlot) weatherSlot.innerHTML = renderWeatherCard(live.weather, country.capital);
      if (summarySlot) summarySlot.innerHTML = renderSummaryCard(live.summary);
    })
    .catch(() => {
      if (reqId !== liveRequestId) return;
      const warSlot = document.getElementById('live-war-slot');
      const weatherSlot = document.getElementById('live-weather-slot');
      if (warSlot) warSlot.innerHTML = renderWarCard(null);
      if (weatherSlot) weatherSlot.innerHTML = renderWeatherCard(null, country.capital);
    });
}

function inspectWater(water) {
  liveRequestId += 1;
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
  liveRequestId += 1;
  earth.setSelectedCountry(null);
  // Fly in close enough that country names appear in 3D
  earth.flyTo(continent.lat, continent.lng, 185);
  const countriesInContinent = globeData.countries.filter((c) => c.continent === continent.name);

  showInspector(
    'Continent',
    continent.name,
    `
      <p class="summary-text">${escapeHtml(continent.summary)}</p>
      <div class="meta-grid">
        <div class="meta-item">
          <span class="meta-label">Countries / Territories</span>
          <span class="meta-value">${countriesInContinent.length}</span>
        </div>
      </div>
      <div class="section-card">
        <div class="section-card-title"><span>Countries in ${escapeHtml(continent.name)}</span></div>
        <div class="continent-countries" id="continent-country-chips">
          ${countriesInContinent
            .map((c) => {
              const inWar = Boolean(conflictsByCountry[c.cca3]);
              return `<button class="chip" type="button" data-cca3="${escapeHtml(c.cca3)}">${c.flag ? `${escapeHtml(c.flag)} ` : ''}${escapeHtml(c.name)}${inWar ? ' ⚠' : ''}</button>`;
            })
            .join('')}
        </div>
      </div>
    `
  );

  const chips = document.getElementById('continent-country-chips');
  chips?.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-cca3]');
    if (!btn) return;
    const country = globeData.countries.find((c) => c.cca3 === btn.dataset.cca3);
    if (country) inspectCountry(country);
  });
}

function inspectPlace(place) {
  liveRequestId += 1;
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

function renderContinentsList() {
  continentsList.innerHTML = '';
  for (const continent of globeData.continents) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.textContent = continent.name;
    btn.addEventListener('click', () => inspectContinent(continent));
    continentsList.appendChild(btn);
  }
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
  ['toggle-country-names', 'countryNames'],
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
    renderContinentsList();
    renderPlacesList();
    await refreshStats();

    // Load live conflict badges in background without delaying initial globe load
    getConflicts()
      .then((data) => {
        conflictsByCountry = data?.byCountry || {};
        earth.setConflicts(conflictsByCountry);
      })
      .catch(() => {});
  } catch (err) {
    statusStats.textContent = `Error loading data: ${err.message}`;
  } finally {
    loadingOverlay.classList.add('hidden');
  }
}

init();
