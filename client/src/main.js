import {
  getBangladeshAdmin,
  createPlace,
  deletePlace,
  getConflicts,
  getCountryLive,
  getGlobeData,
  getStats,
  searchAll
} from './api.js';
import { createEarthScene } from './globe.js';
import {
  SOLAR_BODIES,
  SOLAR_BODY_BY_ID,
  distanceAU,
  formatAU,
  formatDistanceKm,
  formatLightTime
} from './solarData.js';
import { createSolarSystemScene } from './solarSystem.js';

const globeContainer = document.getElementById('globe-container');
const solarContainer = document.getElementById('solar-container');
const loadingOverlay = document.getElementById('loading-overlay');
const modeEarthBtn = document.getElementById('mode-earth');
const modeSolarBtn = document.getElementById('mode-solar');
const searchWrap = document.getElementById('search-wrap');
const searchInput = document.getElementById('search-input');
const searchResults = document.getElementById('search-results');
const btnPinMode = document.getElementById('btn-pin-mode');
const btnResetView = document.getElementById('btn-reset-view');
const bangladeshStatus = document.getElementById('bangladesh-layer-status');
const bangladeshExploreBtn = document.getElementById('btn-explore-bangladesh');
const bangladeshDivisionSelect = document.getElementById('bangladesh-division-select');

const earthControls = document.getElementById('earth-controls');
const solarControls = document.getElementById('solar-controls');
const auFromSelect = document.getElementById('au-from');
const auToSelect = document.getElementById('au-to');
const auSwapBtn = document.getElementById('au-swap');
const auValueEl = document.getElementById('au-value');
const auKmEl = document.getElementById('au-km');
const auLightEl = document.getElementById('au-light');
const solarDateEl = document.getElementById('solar-date');
const solarBodyListEl = document.getElementById('solar-body-list');

const statusHint = document.getElementById('status-hint');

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
let activeMode = 'earth';
let solarScene = null;
let selectedSolarBodyId = null;
let bangladeshData = null;
let bangladeshLoadPromise = null;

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

function allBangladeshFeatures() {
  return bangladeshData ? Object.values(bangladeshData.levels).flatMap((level) => level.features) : [];
}

function findBangladeshFeature(id) {
  return allBangladeshFeatures().find((feature) => feature.properties.id === id);
}

function ensureBangladeshAdmin() {
  if (bangladeshData) return Promise.resolve(bangladeshData);
  if (bangladeshLoadPromise) return bangladeshLoadPromise;
  if (bangladeshStatus) bangladeshStatus.textContent = 'Loading';
  bangladeshLoadPromise = getBangladeshAdmin()
    .then((data) => {
      bangladeshData = data;
      earth.setBangladeshAdmin(data);
      if (bangladeshStatus) bangladeshStatus.textContent = `${data.levels.divisions.count} · ${data.levels.districts.count} · ${data.levels.upazilas.count}`;
      const slot = document.getElementById('bangladesh-admin-slot');
      if (slot) slot.innerHTML = renderBangladeshOverview(data);
      return data;
    })
    .catch((error) => {
      if (bangladeshStatus) bangladeshStatus.textContent = 'Retry';
      bangladeshLoadPromise = null;
      throw error;
    });
  return bangladeshLoadPromise;
}

function renderBangladeshOverview(data = bangladeshData) {
  if (!data) return '<div class="section-card"><p class="muted-note">Loading Bangladesh boundary data…</p></div>';
  const divisions = data.levels.divisions.features;
  const source = data.source;
  const mappedCounts = `${data.levels.divisions.count} · ${data.levels.districts.count} · ${data.levels.upazilas.count}`;
  return `
    <div class="section-card bd-overview-card">
      <div class="section-card-title"><span>Bangladesh at a glance</span><span class="pill pill-ok">National</span></div>
      <div class="meta-grid">
        <div class="meta-item"><span class="meta-label">Adjusted population · 2022</span><span class="meta-value">${formatNumber(source.censusPopulation2022Adjusted)}</span></div>
        <div class="meta-item"><span class="meta-label">Mapped units</span><span class="meta-value">${mappedCounts}</span></div>
      </div>
      <p class="muted-note">${escapeHtml(source.censusPopulationNote)} The 544 ADM3 features describe this boundary dataset, not an agreed current official upazila total.</p>
      <div class="section-card-title"><span>Divisions · choose one to explore</span></div>
      <div class="admin-unit-list">
        ${divisions.map((feature) => `<button class="admin-unit-chip" type="button" data-admin-id="${escapeHtml(feature.properties.id)}">${escapeHtml(feature.properties.name)} <span>${feature.properties.childrenCount} districts</span></button>`).join('')}
      </div>
      <details class="admin-source-details">
        <summary>Boundary and census sources</summary>
        <p class="muted-note">${escapeHtml(source.title)}; division geometry is 2015 and district / ADM3 geometry is 2020. Mapped areas are calculated from simplified boundaries and are approximate.</p>
        <p class="muted-note">ADM1 is CC0; ADM2 and ADM3 are CC BY 3.0 IGO. Credit geoBoundaries and the BBS / OCHA lineage for district and ADM3 data.</p>
        <a class="link-subtle" href="${escapeHtml(source.datasetUrl)}" target="_blank" rel="noopener noreferrer">Boundary dataset and attribution ↗</a>
        <a class="link-subtle" href="${escapeHtml(source.censusUrl)}" target="_blank" rel="noopener noreferrer">BBS Census 2022 publications ↗</a>
        <a class="link-subtle" href="${escapeHtml(source.upazilaCensusUrl)}" target="_blank" rel="noopener noreferrer">BBS Yearbook 2025 · Upazila table 2.05 ↗</a>
      </details>
    </div>
  `;
}

function inspectBangladeshFeature(feature) {
  if (!feature) return;
  liveRequestId += 1;
  const p = feature.properties;
  earth.setSelectedAdmin(feature);
  const distance = p.level === 1 ? 190 : p.level === 2 ? 145 : 125;
  earth.flyTo(p.lat, p.lng, distance);
  const parent = p.parentId ? findBangladeshFeature(p.parentId) : null;
  const division = p.level === 1 ? feature : p.level === 2 ? parent : findBangladeshFeature(parent?.properties.parentId);
  const children = p.level === 1
    ? bangladeshData.levels.districts.features.filter((item) => item.properties.parentId === p.id)
    : p.level === 2
      ? bangladeshData.levels.upazilas.features.filter((item) => item.properties.parentId === p.id)
      : [];
  const parentTrail = [division, p.level === 3 ? parent : null].filter((item) => item && item.properties.id !== p.id);
  const breadcrumbs = parentTrail.length ? `
    <div class="admin-breadcrumbs">
      ${parentTrail.map((item) => `<button class="chip" type="button" data-admin-id="${escapeHtml(item.properties.id)}">${escapeHtml(item.properties.name)}</button>`).join('<span>›</span>')}
      <span>› ${escapeHtml(p.name)}</span>
    </div>` : '';
  const childTitle = p.level === 1 ? 'Districts' : 'Upazilas / metropolitan thanas';
  const childrenMarkup = children.length ? `
    <div class="section-card">
      <div class="section-card-title"><span>${childTitle} (${children.length})</span></div>
      <div class="admin-unit-list">
        ${children.map((item) => `<button class="admin-unit-chip" type="button" data-admin-id="${escapeHtml(item.properties.id)}">${escapeHtml(item.properties.name)}${item.properties.childrenCount ? `<span>${item.properties.childrenCount} units</span>` : ''}</button>`).join('')}
      </div>
    </div>` : '';
  const censusLink = bangladeshData.source.upazilaCensusUrl;
  showInspector(
    p.levelLabel,
    p.name,
    `
      ${breadcrumbs}
      <div class="meta-grid">
        <div class="meta-item"><span class="meta-label">Mapped area · approx.</span><span class="meta-value">${Number(p.areaKm2).toLocaleString(undefined, { maximumFractionDigits: 1 })} km²</span></div>
        <div class="meta-item"><span class="meta-label">Boundary vintage</span><span class="meta-value">${p.sourceYear}</span></div>
        <div class="meta-item"><span class="meta-label">Approx. latitude</span><span class="meta-value">${formatCoord(p.lat, 'N', 'S')}</span></div>
        <div class="meta-item"><span class="meta-label">Approx. longitude</span><span class="meta-value">${formatCoord(p.lng, 'E', 'W')}</span></div>
        ${parent ? `<div class="meta-item"><span class="meta-label">${p.level === 2 ? 'Division' : 'District'}</span><span class="meta-value">${escapeHtml(parent.properties.name)}</span></div>` : ''}
        ${p.childrenCount ? `<div class="meta-item"><span class="meta-label">Contained units</span><span class="meta-value">${p.childrenCount}</span></div>` : ''}
      </div>
      ${childrenMarkup}
      ${p.level === 3 ? `<div class="section-card"><div class="section-card-title"><span>Census reference</span></div><p class="muted-note">The bundled boundary file has no per-upazila population values. BBS Statistical Yearbook 2025, Table 2.05 reports household, population, household size, and literacy by upazila for 2022.</p><a class="link-subtle" href="${escapeHtml(censusLink)}" target="_blank" rel="noopener noreferrer">Open BBS upazila table ↗</a></div>` : ''}
      <p class="muted-note">Area is calculated from simplified GeoJSON and coordinates are approximate boundary-derived focus points. Select a listed child unit or click its boundary on the globe.</p>
    `
  );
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

inspectorBody.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-admin-id]');
  if (!button) return;
  const feature = findBangladeshFeature(button.dataset.adminId);
  if (feature) inspectBangladeshFeature(feature);
});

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

      ${country.cca3 === 'BGD' ? '<div id="bangladesh-admin-slot"><div class="section-card"><p class="muted-note">Loading divisions, districts, and upazilas…</p></div></div>' : ''}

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

  if (country.cca3 === 'BGD') {
    ensureBangladeshAdmin()
      .then((data) => {
        const slot = document.getElementById('bangladesh-admin-slot');
        if (slot) slot.innerHTML = renderBangladeshOverview(data);
      })
      .catch(() => {
        const slot = document.getElementById('bangladesh-admin-slot');
        if (slot) slot.innerHTML = '<div class="section-card"><p class="muted-note">Bangladesh boundaries could not be loaded. Use the Explorer button to retry.</p></div>';
      });
  }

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
  earth.setSelectedContinent(continent.name);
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
  onSelectAdmin(feature) {
    inspectBangladeshFeature(feature);
  },
  onRequestBangladeshAdmin() {
    ensureBangladeshAdmin().catch(() => {});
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
  ['toggle-autorotate', 'autoRotate'],
  ['toggle-bangladesh-divisions', 'bangladeshDivisions'],
  ['toggle-bangladesh-districts', 'bangladeshDistricts'],
  ['toggle-bangladesh-upazilas', 'bangladeshUpazilas']
];

for (const [id, key] of layerToggles) {
  const el = document.getElementById(id);
  el?.addEventListener('change', () => earth.setLayer(key, el.checked));
}

bangladeshExploreBtn?.addEventListener('click', async () => {
  try {
    await ensureBangladeshAdmin();
    const country = globeData.countries.find((item) => item.cca3 === 'BGD');
    if (country) inspectCountry(country);
    else earth.flyTo(23.685, 90.356, 240);
  } catch {
    if (bangladeshStatus) bangladeshStatus.textContent = 'Retry';
  }
});

bangladeshDivisionSelect?.addEventListener('change', async () => {
  const name = bangladeshDivisionSelect.value;
  if (!name) return;
  try {
    const data = await ensureBangladeshAdmin();
    const division = data.levels.divisions.features.find((feature) => feature.properties.name === name);
    if (division) inspectBangladeshFeature(division);
  } catch {
    if (bangladeshStatus) bangladeshStatus.textContent = 'Retry';
  }
});

btnPinMode.addEventListener('click', () => setPinMode(!pinMode));
btnResetView.addEventListener('click', () => {
  hideInspector();
  selectedSolarBodyId = null;
  if (activeMode === 'solar' && solarScene) {
    solarScene.resetView();
  } else {
    earth.resetView();
  }
});
inspectorClose.addEventListener('click', () => {
  selectedSolarBodyId = null;
  hideInspector();
});

// Solar System mode & AU calculator
function populateSolarSelectors() {
  auFromSelect.innerHTML = '';
  auToSelect.innerHTML = '';
  for (const body of SOLAR_BODIES) {
    const optA = document.createElement('option');
    optA.value = body.id;
    optA.textContent = body.name;
    auFromSelect.appendChild(optA);

    const optB = document.createElement('option');
    optB.value = body.id;
    optB.textContent = body.name;
    auToSelect.appendChild(optB);
  }
  auFromSelect.value = 'earth';
  auToSelect.value = 'sun';
}

function updateAuReadout(date, positionsAU) {
  if (!positionsAU) return;
  const fromId = auFromSelect.value;
  const toId = auToSelect.value;
  const posA = positionsAU[fromId];
  const posB = positionsAU[toId];
  if (posA && posB) {
    const au = distanceAU(posA, posB);
    auValueEl.textContent = formatAU(au);
    auKmEl.textContent = formatDistanceKm(au);
    auLightEl.textContent = `Light: ${formatLightTime(au)}`;
  }

  solarDateEl.textContent = `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;

  // Update sidebar list Sun distances
  for (const li of solarBodyListEl.children) {
    const id = li.dataset.bodyId;
    const auSpan = li.querySelector('.body-au');
    if (id && auSpan && positionsAU[id]) {
      const sunAu = distanceAU(positionsAU[id], positionsAU.sun);
      auSpan.textContent = id === 'sun' ? 'Center' : formatAU(sunAu);
    }
  }

  // Live-update open planet inspector AU table
  if (activeMode === 'solar' && selectedSolarBodyId) {
    const tableBody = document.getElementById('planet-au-tbody');
    const sunCell = document.getElementById('planet-live-sun-au');
    const earthCell = document.getElementById('planet-live-earth-au');
    const selPos = positionsAU[selectedSolarBodyId];
    if (selPos) {
      if (sunCell) sunCell.textContent = formatAU(distanceAU(selPos, positionsAU.sun));
      if (earthCell) earthCell.textContent = formatAU(distanceAU(selPos, positionsAU.earth));
      if (tableBody) {
        for (const row of tableBody.children) {
          const otherId = row.dataset.otherId;
          const otherPos = positionsAU[otherId];
          if (!otherPos) continue;
          const au = distanceAU(selPos, otherPos);
          const auTd = row.querySelector('.col-au');
          const ltTd = row.querySelector('.col-lt');
          if (auTd) auTd.textContent = formatAU(au);
          if (ltTd) ltTd.textContent = formatLightTime(au);
        }
      }
    }
  }
}

function renderSolarBodyList() {
  solarBodyListEl.innerHTML = '';
  for (const body of SOLAR_BODIES) {
    const li = document.createElement('li');
    li.dataset.bodyId = body.id;
    li.innerHTML = `
      <span class="body-name-wrap">
        <span class="body-dot" style="background:${body.color}"></span>
        <span>${escapeHtml(body.name)}</span>
      </span>
      <span class="body-au muted-note">${body.id === 'sun' ? 'Center' : `${body.meanAu.toFixed(3)} AU`}</span>
    `;
    li.addEventListener('click', () => inspectSolarBody(body.id));
    solarBodyListEl.appendChild(li);
  }
}

function inspectSolarBody(bodyId) {
  const body = SOLAR_BODY_BY_ID.get(bodyId);
  if (!body || !solarScene) return;
  selectedSolarBodyId = bodyId;
  solarScene.flyToBody(bodyId);

  const { positionsAU } = solarScene.getState();
  const selPos = positionsAU[bodyId];
  const sunAu = distanceAU(selPos, positionsAU.sun);
  const earthAu = distanceAU(selPos, positionsAU.earth);

  const rowsHtml = SOLAR_BODIES.filter((b) => b.id !== bodyId)
    .map((other) => {
      const au = distanceAU(selPos, positionsAU[other.id]);
      return `
        <tr data-other-id="${escapeHtml(other.id)}" title="Click to measure ${escapeHtml(body.name)} ↔ ${escapeHtml(other.name)}">
          <td><span class="body-name-wrap"><span class="body-dot" style="background:${other.color}"></span>${escapeHtml(other.name)}</span></td>
          <td class="col-au">${formatAU(au)}</td>
          <td class="col-lt">${formatLightTime(au)}</td>
        </tr>
      `;
    })
    .join('');

  const earthJumpBtn =
    bodyId === 'earth'
      ? '<button id="btn-open-earth-3d" class="btn btn-primary" type="button">Explore Earth Countries in 3D</button>'
      : '';

  showInspector(
    body.type,
    body.name,
    `
      <p class="summary-text">${escapeHtml(body.summary)}</p>
      ${earthJumpBtn}
      <div class="meta-grid">
        <div class="meta-item">
          <span class="meta-label">Live Dist. to Sun</span>
          <span class="meta-value" id="planet-live-sun-au">${formatAU(sunAu)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Live Dist. to Earth</span>
          <span class="meta-value" id="planet-live-earth-au">${formatAU(earthAu)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Mean Orbit (AU)</span>
          <span class="meta-value">${body.meanAu ? `${body.meanAu} AU` : 'Center'}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Diameter</span>
          <span class="meta-value">${formatNumber(body.diameterKm)} km</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Orbital Period</span>
          <span class="meta-value">${body.orbitalPeriodDays ? `${formatNumber(Math.round(body.orbitalPeriodDays))} days` : '—'}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Moons · Avg Temp</span>
          <span class="meta-value">${body.moons} · ${body.avgTempC}°C</span>
        </div>
      </div>

      <div class="section-card">
        <div class="section-card-title">
          <span>Planet-to-Planet Distance (Live AU)</span>
        </div>
        <p class="muted-note">Click any row to draw its 3D AU beam.</p>
        <table class="au-table">
          <thead>
            <tr>
              <th>Body</th>
              <th>Distance</th>
              <th>Light Time</th>
            </tr>
          </thead>
          <tbody id="planet-au-tbody">${rowsHtml}</tbody>
        </table>
      </div>
    `
  );

  document.getElementById('btn-open-earth-3d')?.addEventListener('click', () => setMode('earth'));

  document.getElementById('planet-au-tbody')?.addEventListener('click', (event) => {
    const tr = event.target.closest('tr[data-other-id]');
    if (!tr) return;
    auFromSelect.value = bodyId;
    auToSelect.value = tr.dataset.otherId;
    syncMeasurePair();
  });
}

function syncMeasurePair() {
  if (!solarScene) return;
  solarScene.setMeasurePair(auFromSelect.value, auToSelect.value);
  const { date, positionsAU } = solarScene.getState();
  updateAuReadout(date, positionsAU);
}

function ensureSolarScene() {
  if (solarScene) return solarScene;
  populateSolarSelectors();
  renderSolarBodyList();
  solarScene = createSolarSystemScene(solarContainer, {
    onSelectBody(bodyId) {
      inspectSolarBody(bodyId);
    },
    onPositionsUpdate(date, positionsAU) {
      updateAuReadout(date, positionsAU);
    }
  });
  syncMeasurePair();
  return solarScene;
}

function setMode(mode) {
  if (activeMode === mode) return;
  activeMode = mode;
  hideInspector();
  selectedSolarBodyId = null;

  const isSolar = mode === 'solar';
  modeEarthBtn.classList.toggle('active', !isSolar);
  modeSolarBtn.classList.toggle('active', isSolar);
  globeContainer.classList.toggle('hidden', isSolar);
  solarContainer.classList.toggle('hidden', !isSolar);
  earthControls.classList.toggle('hidden', isSolar);
  solarControls.classList.toggle('hidden', !isSolar);
  searchWrap.classList.toggle('hidden', isSolar);
  btnPinMode.classList.toggle('hidden', isSolar);

  if (isSolar) {
    setPinMode(false);
    earth.setActive(false);
    const s = ensureSolarScene();
    s.setActive(true);
    statusHint.textContent = 'Drag to orbit · Scroll to zoom · Click any planet or Sun for live AU distances';
    statusCoords.textContent = '1 AU = 149.6M km';
  } else {
    if (solarScene) solarScene.setActive(false);
    earth.setActive(true);
    statusHint.textContent = 'Drag to orbit · Scroll to zoom · Click a country to inspect';
    statusCoords.textContent = 'Lat — · Lng —';
  }
}

modeEarthBtn.addEventListener('click', () => setMode('earth'));
modeSolarBtn.addEventListener('click', () => setMode('solar'));
auFromSelect.addEventListener('change', syncMeasurePair);
auToSelect.addEventListener('change', syncMeasurePair);
auSwapBtn.addEventListener('click', () => {
  const prev = auFromSelect.value;
  auFromSelect.value = auToSelect.value;
  auToSelect.value = prev;
  syncMeasurePair();
});

solarControls.querySelector('.speed-row')?.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-speed]');
  if (!btn || !solarScene) return;
  for (const el of solarControls.querySelectorAll('.speed-row .chip')) {
    el.classList.toggle('active', el === btn);
  }
  const raw = btn.dataset.speed;
  solarScene.setSpeed(raw === 'live' ? null : Number(raw));
});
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
