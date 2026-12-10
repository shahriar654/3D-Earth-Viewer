import * as THREE from 'three';
import ThreeGlobe from 'three-globe';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const DEFAULT_CAMERA_DISTANCE = 320;
const GLOBE_RADIUS = 100;

// Camera distance thresholds for zoom-aware 3D labels
const COUNTRY_ZOOM_TIER1 = 245; // Large/major countries appear
const COUNTRY_ZOOM_TIER2 = 205; // Medium countries appear
const COUNTRY_ZOOM_TIER3 = 172; // All countries & small territories appear
const CONTINENT_HIDE_DISTANCE = 190; // Hide continent labels when zoomed into countries
const BANGLADESH_CENTER = { lat: 23.685, lng: 90.356 };

function latLngToVec3(globe, lat, lng, altitude = 0) {
  const { x, y, z } = globe.getCoords(lat, lng, altitude);
  return new THREE.Vector3(x, y, z);
}

function buildBorderLines(globe, countries, { color = 0xc8e0ff, opacity = 0.42, altitude = 0.004 } = {}) {
  const positions = [];

  function pushRing(ring) {
    if (!ring || ring.length < 2) return;
    for (let i = 0; i < ring.length - 1; i += 1) {
      const [lng1, lat1] = ring[i];
      const [lng2, lat2] = ring[i + 1];
      const a = globe.getCoords(lat1, lng1, altitude);
      const b = globe.getCoords(lat2, lng2, altitude);
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }

  for (const country of countries) {
    const geom = country.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      for (const ring of geom.coordinates) pushRing(ring);
    } else if (geom.type === 'MultiPolygon') {
      for (const polygon of geom.coordinates) {
        for (const ring of polygon) pushRing(ring);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false
  });
  return new THREE.LineSegments(geometry, material);
}

function buildAdminLines(globe, features, { color, opacity, altitude }) {
  const positions = [];
  const pushRing = (ring) => {
    for (let i = 0; i < ring.length - 1; i += 1) {
      const [lng1, lat1] = ring[i];
      const [lng2, lat2] = ring[i + 1];
      const a = globe.getCoords(lat1, lng1, altitude);
      const b = globe.getCoords(lat2, lng2, altitude);
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  };
  for (const feature of features) {
    const geometry = feature.geometry;
    if (geometry.type === 'Polygon') geometry.coordinates.forEach(pushRing);
    else if (geometry.type === 'MultiPolygon') geometry.coordinates.forEach((polygon) => polygon.forEach(pushRing));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false
  }));
}

function buildCoordinateGuides(globe) {
  const group = new THREE.Group();
  const makeLine = (coordinates, color, opacity) => {
    const points = coordinates.map(([lat, lng]) => {
      const { x, y, z } = globe.getCoords(lat, lng, 0.03);
      return new THREE.Vector3(x, y, z);
    });
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false
    }));
    group.add(line);
  };

  const equator = [];
  for (let lng = -180; lng < 180; lng += 2) equator.push([0, lng]);
  makeLine(equator, 0xffd166, 0.95);

  const primeMeridian = [];
  for (let lat = -90; lat <= 90; lat += 2) primeMeridian.push([lat, 0]);
  for (let lat = 90; lat >= -90; lat -= 2) primeMeridian.push([lat, 180]);
  makeLine(primeMeridian, 0x67e8f9, 0.72);
  return group;
}

function createTextSprite(text, { color = '#e8f0ff', fontSize = 26, scale = 12 } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.font = font;

  const paddingX = 14;
  const paddingY = 8;
  const textWidth = Math.ceil(ctx.measureText(text).width);
  canvas.width = Math.max(2, textWidth + paddingX * 2);
  canvas.height = Math.max(2, fontSize + paddingY * 2);

  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(4, 8, 20, 0.9)';
  ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
  ctx.fillStyle = color;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false
  });

  const sprite = new THREE.Sprite(material);
  const aspect = canvas.width / canvas.height;
  sprite.userData.baseScale = scale;
  sprite.userData.aspect = aspect;
  sprite.scale.set(scale * aspect, scale, 1);
  return sprite;
}

function disposeGroup(group) {
  while (group.children.length) {
    const child = group.children.pop();
    if (child.material?.map) child.material.map.dispose();
    if (child.material) child.material.dispose();
    if (child.geometry) child.geometry.dispose();
  }
}

function countryZoomTier(country) {
  const area = Number(country.area || 0);
  const pop = Number(country.population || 0);
  if (area >= 450000 || pop >= 35000000) return 1;
  if (area >= 50000 || pop >= 5000000) return 2;
  return 3;
}

function countryLabelColor(conflictInfo) {
  if (!conflictInfo) return '#f1f5f9';
  if (conflictInfo.severity === 'major_war') return '#fca5a5';
  if (conflictInfo.severity === 'minor_war') return '#fdba74';
  return '#fde68a';
}

export function createEarthScene(container, callbacks = {}) {
  const { onSelectCountry, onSelectAdmin, onRequestBangladeshAdmin, onSurfaceClick, onPointerCoords } = callbacks;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    45,
    container.clientWidth / container.clientHeight,
    0.1,
    4000
  );
  camera.position.set(0, 75, DEFAULT_CAMERA_DISTANCE);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 122;
  controls.maxDistance = 650;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.9;

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xdbe8ff, 1.35);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xffffff, 1.85);
  sunLight.position.set(220, 140, 260);
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x4da3ff, 0.45);
  rimLight.position.set(-240, -100, -180);
  scene.add(rimLight);

  let needsRender = true;
  const requestRender = () => {
    needsRender = true;
  };

  controls.addEventListener('change', requestRender);

  // Night sky backdrop sphere
  const textureLoader = new THREE.TextureLoader();
  const skyTexture = textureLoader.load('/textures/night-sky.png', requestRender);
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  const skyGeo = new THREE.SphereGeometry(1600, 24, 24);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Globe (merged points + zero transition lag)
  const globe = new ThreeGlobe({ waitForGlobeReady: true, animateIn: false })
    .globeImageUrl('/textures/earth-day.jpg')
    .bumpImageUrl('/textures/earth-topology.png')
    .showAtmosphere(true)
    .atmosphereColor('#4da3ff')
    .atmosphereAltitude(0.15)
    .showGraticules(true)
    .pointsMerge(true)
    .pointsTransitionDuration(0)
    .polygonsTransitionDuration(0)
    .onGlobeReady(requestRender);

  const globeMat = globe.globeMaterial();
  if (globeMat) {
    globeMat.bumpScale = 2.2;
  }

  scene.add(globe);

  // Custom lightweight layers attached to the globe
  let borderLines = null;
  const adminLineGroups = { divisions: null, districts: null, upazilas: null };
  let requestedBangladeshAdmin = false;
  const labelGroup = new THREE.Group();
  const countryLabelGroup = new THREE.Group();
  globe.add(labelGroup);
  globe.add(countryLabelGroup);

  // Metadata records for lazy 3D country labels
  let countryLabelEntries = [];

  const state = {
    countries: [],
    waters: [],
    continents: [],
    places: [],
    selectedContinent: null,
    conflictsByCountry: {},
    selectedCca3: null,
    selectedAdmin: null,
    adminLevels: null,
    layers: {
      borders: true,
      countryNames: true,
      capitals: true,
      waters: true,
      continents: true,
      places: true,
      graticules: true,
      autoRotate: false,
      bangladeshDivisions: true,
      bangladeshDistricts: true,
      bangladeshUpazilas: true
    }
  };

  let flyAnimation = null;
  let continentBorderLines = null;
  const coordinateGuides = buildCoordinateGuides(globe);
  globe.add(coordinateGuides);

  function refreshBorders() {
    if (borderLines) {
      borderLines.visible = state.layers.borders;
    }
    if (continentBorderLines) {
      continentBorderLines.visible = state.layers.borders && Boolean(state.selectedContinent);
    }
  }

  function refreshContinentBorders() {
    if (continentBorderLines) {
      globe.remove(continentBorderLines);
      continentBorderLines.geometry.dispose();
      continentBorderLines.material.dispose();
      continentBorderLines = null;
    }
    if (!state.selectedContinent) return;
    const continentCountries = state.countries.filter(
      (country) => country.continent === state.selectedContinent && country.geometry
    );
    continentBorderLines = buildBorderLines(globe, continentCountries, {
      color: 0x62efff,
      opacity: 0.98,
      altitude: 0.012
    });
    continentBorderLines.visible = state.layers.borders;
    globe.add(continentBorderLines);
  }

  function refreshSelectedPolygon() {
    const selected = state.selectedAdmin || (state.selectedCca3
      ? state.countries.find((c) => c.cca3 === state.selectedCca3 && c.geometry)
      : null);

    globe
      .polygonsData(selected ? [selected] : [])
      .polygonGeoJsonGeometry((d) => d.geometry)
      .polygonCapColor(() => state.selectedAdmin ? 'rgba(45, 212, 191, 0.38)' : 'rgba(77, 163, 255, 0.42)')
      .polygonSideColor(() => state.selectedAdmin ? 'rgba(45, 212, 191, 0.56)' : 'rgba(77, 163, 255, 0.6)')
      .polygonStrokeColor(() => state.selectedAdmin ? '#5eead4' : '#93c5fd')
      .polygonAltitude(() => 0.015);
  }

  function setBangladeshAdmin(data) {
    for (const group of Object.values(adminLineGroups)) {
      if (!group) continue;
      globe.remove(group);
      group.geometry.dispose();
      group.material.dispose();
    }
    state.adminLevels = data?.levels || null;
    const styles = {
      divisions: { color: 0x5eead4, opacity: 0.98, altitude: 0.018 },
      districts: { color: 0xfacc15, opacity: 0.88, altitude: 0.021 },
      upazilas: { color: 0xfb7185, opacity: 0.78, altitude: 0.024 }
    };
    for (const [key, style] of Object.entries(styles)) {
      adminLineGroups[key] = state.adminLevels?.[key]
        ? buildAdminLines(globe, state.adminLevels[key].features, style)
        : null;
      if (adminLineGroups[key]) globe.add(adminLineGroups[key]);
    }
    requestRender();
  }

  function refreshAdminVisibility(camDir, camDistance) {
    const center = latLngToVec3(globe, BANGLADESH_CENTER.lat, BANGLADESH_CENTER.lng).normalize();
    const facingBangladesh = center.dot(camDir) > 0.78;
    if (!state.adminLevels && facingBangladesh && camDistance <= 310 && onRequestBangladeshAdmin && !requestedBangladeshAdmin) {
      requestedBangladeshAdmin = true;
      onRequestBangladeshAdmin();
    }
    const levels = [
      ['divisions', 'bangladeshDivisions', 330],
      ['districts', 'bangladeshDistricts', 250],
      ['upazilas', 'bangladeshUpazilas', 185]
    ];
    for (const [key, layerKey, maxDistance] of levels) {
      if (adminLineGroups[key]) {
        adminLineGroups[key].visible = facingBangladesh && camDistance <= maxDistance && state.layers[layerKey];
      }
    }
  }

  function refreshPoints() {
    const points = [];
    if (state.layers.capitals) {
      for (const c of state.countries) {
        if (c.capitalLat != null && c.capitalLng != null) {
          const conflict = state.conflictsByCountry[c.cca3];
          const isSelected = c.cca3 === state.selectedCca3;
          let color = '#38bdf8';
          if (isSelected) color = '#fde047';
          else if (conflict?.severity === 'major_war') color = '#ef4444';
          else if (conflict?.severity === 'minor_war') color = '#f97316';

          points.push({
            lat: c.capitalLat,
            lng: c.capitalLng,
            color,
            altitude: isSelected ? 0.04 : conflict ? 0.022 : 0.012,
            radius: isSelected ? 0.42 : conflict ? 0.3 : 0.22
          });
        }
      }
    }
    if (state.layers.places) {
      for (const p of state.places) {
        points.push({
          lat: p.lat,
          lng: p.lng,
          color: '#fb7185',
          altitude: 0.045,
          radius: 0.45
        });
      }
    }

    globe
      .pointsData(points)
      .pointLat('lat')
      .pointLng('lng')
      .pointColor('color')
      .pointAltitude('altitude')
      .pointRadius('radius');
  }

  function refreshLabels() {
    disposeGroup(labelGroup);

    const addLabel = (lat, lng, text, style, altitude, kind) => {
      const sprite = createTextSprite(text, style);
      const pos = latLngToVec3(globe, lat, lng, altitude);
      sprite.position.copy(pos);
      sprite.userData.normal = pos.clone().normalize();
      sprite.userData.kind = kind;
      labelGroup.add(sprite);
    };

    if (state.layers.continents) {
      for (const cont of state.continents) {
        addLabel(
          cont.lat,
          cont.lng,
          cont.name.toUpperCase(),
          { color: '#fff3c4', fontSize: 28, scale: 8.5 },
          0.025,
          'continent'
        );
      }
    }

    if (state.layers.waters) {
      for (const w of state.waters) {
        addLabel(
          w.lat,
          w.lng,
          w.name,
          {
            color: w.kind === 'ocean' ? '#7dd3fc' : '#93c5fd',
            fontSize: w.kind === 'ocean' ? 24 : 18,
            scale: w.kind === 'ocean' ? 6.8 : 4.4
          },
          0.02,
          'water'
        );
      }
    }

    if (state.layers.places) {
      for (const p of state.places) {
        addLabel(
          p.lat,
          p.lng,
          p.name,
          { color: '#fda4af', fontSize: 22, scale: 5.5 },
          0.06,
          'place'
        );
      }
    }

    if (state.layers.graticules) {
      addLabel(0, 0, 'EQUATOR · 0° LAT', { color: '#ffe29a', fontSize: 18, scale: 5.2 }, 0.045, 'coordinate');
      addLabel(86, 0, 'N · 90°', { color: '#a5f3fc', fontSize: 19, scale: 5.2 }, 0.04, 'coordinate');
      addLabel(-86, 0, 'S · 90°', { color: '#a5f3fc', fontSize: 19, scale: 5.2 }, 0.04, 'coordinate');
    }
  }

  function rebuildCountryLabelEntries() {
    disposeGroup(countryLabelGroup);
    countryLabelEntries = [];

    for (const country of state.countries) {
      const lat = country.lat ?? country.capitalLat;
      const lng = country.lng ?? country.capitalLng;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const pos = latLngToVec3(globe, lat, lng, 0.022);
      countryLabelEntries.push({
        country,
        pos,
        normal: pos.clone().normalize(),
        tier: countryZoomTier(country),
        sprite: null
      });
    }
  }

  function ensureCountrySprite(entry) {
    if (entry.sprite) return entry.sprite;
    const conflict = state.conflictsByCountry[entry.country.cca3];
    const text = conflict ? `⚠ ${entry.country.name}` : entry.country.name;
    const sprite = createTextSprite(text, {
      color: countryLabelColor(conflict),
      fontSize: entry.tier === 1 ? 24 : 20,
      scale: entry.tier === 1 ? 5.2 : entry.tier === 2 ? 4.3 : 3.6
    });
    sprite.position.copy(entry.pos);
    sprite.visible = false;
    countryLabelGroup.add(sprite);
    entry.sprite = sprite;
    return sprite;
  }

  function updateZoomLabels(camDir, camDistance) {
    refreshAdminVisibility(camDir, camDistance);
    // Update continents / waters / places visibility
    for (const sprite of labelGroup.children) {
      const facing = sprite.userData.normal.dot(camDir) > 0.15;
      if (sprite.userData.kind === 'continent' && state.layers.countryNames) {
        sprite.visible = facing && camDistance >= CONTINENT_HIDE_DISTANCE;
      } else {
        sprite.visible = facing;
      }
    }

    // Zoom-aware 3D country labels: completely hidden when zoomed out
    const showCountries = state.layers.countryNames && camDistance <= COUNTRY_ZOOM_TIER1;
    countryLabelGroup.visible = showCountries;
    if (!showCountries) return;

    const maxTier =
      camDistance <= COUNTRY_ZOOM_TIER3 ? 3 : camDistance <= COUNTRY_ZOOM_TIER2 ? 2 : 1;
    // Scale sprites proportionally to zoom distance so they stay crisp & readable
    const scaleFactor = THREE.MathUtils.clamp((camDistance - 95) / 145, 0.28, 1.0);
    // Tighter hemisphere cone when zoomed in closely so only on-screen region is visible
    const minDot = camDistance <= COUNTRY_ZOOM_TIER3 ? 0.55 : camDistance <= COUNTRY_ZOOM_TIER2 ? 0.42 : 0.3;

    for (const entry of countryLabelEntries) {
      const shouldShow = entry.tier <= maxTier && entry.normal.dot(camDir) > minDot;
      if (!shouldShow) {
        if (entry.sprite) entry.sprite.visible = false;
        continue;
      }
      const sprite = ensureCountrySprite(entry);
      sprite.visible = true;
      const s = sprite.userData.baseScale * scaleFactor;
      sprite.scale.set(s * sprite.userData.aspect, s, 1);
    }
  }

  function setData({ countries, waters, continents, places }) {
    state.countries = countries || [];
    state.waters = waters || [];
    state.continents = continents || [];
    state.places = places || [];

    if (borderLines) {
      globe.remove(borderLines);
      borderLines.geometry.dispose();
      borderLines.material.dispose();
    }
    borderLines = buildBorderLines(globe, state.countries);
    borderLines.visible = state.layers.borders;
    globe.add(borderLines);

    refreshContinentBorders();
    rebuildCountryLabelEntries();
    refreshSelectedPolygon();
    refreshPoints();
    refreshLabels();
    requestRender();
  }

  function setSelectedAdmin(feature) {
    state.selectedAdmin = feature || null;
    state.selectedCca3 = feature ? 'BGD' : null;
    state.selectedContinent = null;
    refreshContinentBorders();
    refreshSelectedPolygon();
    requestRender();
  }

  function setConflicts(byCountry) {
    state.conflictsByCountry = byCountry || {};
    rebuildCountryLabelEntries();
    refreshPoints();
    requestRender();
  }

  function setPlaces(places) {
    state.places = places || [];
    refreshPoints();
    refreshLabels();
    requestRender();
  }

  function setSelectedCountry(cca3) {
    state.selectedAdmin = null;
    state.selectedCca3 = cca3 || null;
    state.selectedContinent = null;
    refreshContinentBorders();
    refreshSelectedPolygon();
    refreshPoints();
    requestRender();
  }

  function setSelectedContinent(name) {
    state.selectedAdmin = null;
    state.selectedContinent = name || null;
    state.selectedCca3 = null;
    refreshContinentBorders();
    refreshSelectedPolygon();
    requestRender();
  }

  function setLayer(key, value) {
    state.layers[key] = Boolean(value);
    if (key === 'borders') refreshBorders();
    if (key === 'capitals' || key === 'places') refreshPoints();
    if (key === 'waters' || key === 'continents' || key === 'places' || key === 'graticules') refreshLabels();
    if (key === 'graticules') {
      globe.showGraticules(state.layers.graticules);
      coordinateGuides.visible = state.layers.graticules;
    }
    if (key === 'autoRotate') controls.autoRotate = state.layers.autoRotate;
    requestRender();
  }

  function findAdminAt(lat, lng) {
    if (!state.adminLevels) return null;
    for (const key of ['upazilas', 'districts', 'divisions']) {
      if (!adminLineGroups[key]?.visible) continue;
      const match = state.adminLevels[key]?.features.find((feature) => pointInGeometry(lng, lat, feature.geometry));
      if (match) return match;
    }
    return null;
  }

  function flyTo(lat, lng, distance = 220, durationMs = 750) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const coords = globe.getCoords(lat, lng, 0);
    const targetDir = new THREE.Vector3(coords.x, coords.y, coords.z).normalize();
    const endPos = targetDir.multiplyScalar(distance);
    flyAnimation = {
      startPos: camera.position.clone(),
      endPos,
      startTime: performance.now(),
      durationMs
    };
    requestRender();
  }

  function resetView() {
    flyTo(20, 10, DEFAULT_CAMERA_DISTANCE, 700);
  }

  // Raycasting for globe surface and country clicks
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const globeHitSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), GLOBE_RADIUS);
  let pointerDownPos = null;
  let pendingMoveEvent = null;

  function getPointerNdc(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function intersectSurface(event) {
    getPointerNdc(event);
    raycaster.setFromCamera(pointer, camera);
    const hitPoint = new THREE.Vector3();
    if (!raycaster.ray.intersectSphere(globeHitSphere, hitPoint)) return null;
    const geo = globe.toGeoCoords({ x: hitPoint.x, y: hitPoint.y, z: hitPoint.z });
    return { lat: geo.lat, lng: geo.lng };
  }

  function findCountryAt(lat, lng) {
    for (const country of state.countries) {
      if (!country.geometry) continue;
      if (pointInGeometry(lng, lat, country.geometry)) {
        return country;
      }
    }
    // Fallback: tight radius for capital pins near simplified borders, wider for small islands without polygons
    let nearest = null;
    let bestDist = Infinity;
    for (const country of state.countries) {
      const cLat = country.capitalLat ?? country.lat;
      const cLng = country.capitalLng ?? country.lng;
      if (!Number.isFinite(cLat) || !Number.isFinite(cLng)) continue;
      const maxDist = country.geometry ? 0.45 : 2.2;
      const d = Math.hypot(cLat - lat, cLng - lng);
      if (d <= maxDist && d < bestDist) {
        bestDist = d;
        nearest = country;
      }
    }
    return nearest;
  }

  renderer.domElement.addEventListener('pointerdown', (event) => {
    pointerDownPos = { x: event.clientX, y: event.clientY };
    flyAnimation = null;
  });

  renderer.domElement.addEventListener('pointermove', (event) => {
    if (!onPointerCoords || pointerDownPos) return;
    pendingMoveEvent = event;
  });

  renderer.domElement.addEventListener('pointerup', (event) => {
    if (!pointerDownPos) return;
    const dx = event.clientX - pointerDownPos.x;
    const dy = event.clientY - pointerDownPos.y;
    pointerDownPos = null;
    if (Math.hypot(dx, dy) > 5) return;

    const hit = intersectSurface(event);
    if (!hit) return;

    if (onSurfaceClick && onSurfaceClick(hit)) {
      return;
    }

    const adminFeature = findAdminAt(hit.lat, hit.lng);
    if (adminFeature && onSelectAdmin) {
      onSelectAdmin(adminFeature);
      return;
    }

    if (onSelectCountry) {
      const country = findCountryAt(hit.lat, hit.lng);
      if (country) {
        onSelectCountry(country);
      }
    }
  });

  function onResize() {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    requestRender();
  }
  window.addEventListener('resize', onResize);

  const camDir = new THREE.Vector3();
  let rafId = 0;
  let active = true;

  function animate(now) {
    if (!active) return;
    rafId = requestAnimationFrame(animate);

    if (pendingMoveEvent) {
      const ev = pendingMoveEvent;
      pendingMoveEvent = null;
      onPointerCoords(intersectSurface(ev));
    }

    let animating = false;
    if (flyAnimation) {
      animating = true;
      const t = Math.min(1, (now - flyAnimation.startTime) / flyAnimation.durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const currentRadius = THREE.MathUtils.lerp(
        flyAnimation.startPos.length(),
        flyAnimation.endPos.length(),
        eased
      );
      camera.position
        .copy(flyAnimation.startPos)
        .lerp(flyAnimation.endPos, eased)
        .normalize()
        .multiplyScalar(currentRadius);
      camera.lookAt(0, 0, 0);
      if (t >= 1) flyAnimation = null;
    }

    const moved = controls.update();
    if (!needsRender && !moved && !animating && !state.layers.autoRotate) {
      return;
    }
    needsRender = false;

    const camDistance = camera.position.length();
    camDir.copy(camera.position).normalize();
    updateZoomLabels(camDir, camDistance);

    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(animate);

  function setActive(isActive) {
    if (active === isActive) return;
    active = isActive;
    if (active) {
      onResize();
      requestRender();
      rafId = requestAnimationFrame(animate);
    } else {
      cancelAnimationFrame(rafId);
    }
  }

  return {
    setActive,
    setData,
    setBangladeshAdmin,
    setConflicts,
    setPlaces,
    setSelectedAdmin,
    setSelectedCountry,
    setSelectedContinent,
    setLayer,
    flyTo,
    resetView,
    dispose() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      disposeGroup(labelGroup);
      disposeGroup(countryLabelGroup);
      if (borderLines) {
        borderLines.geometry.dispose();
        borderLines.material.dispose();
      }
      if (continentBorderLines) {
        continentBorderLines.geometry.dispose();
        continentBorderLines.material.dispose();
      }
      for (const group of Object.values(adminLineGroups)) {
        if (!group) continue;
        group.geometry.dispose();
        group.material.dispose();
      }
      for (const line of coordinateGuides.children) {
        line.geometry.dispose();
        line.material.dispose();
      }
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function pointInPolygon(lng, lat, rings) {
  if (!rings.length || !pointInRing(lng, lat, rings[0])) return false;
  for (let i = 1; i < rings.length; i += 1) {
    if (pointInRing(lng, lat, rings[i])) return false;
  }
  return true;
}

function pointInGeometry(lng, lat, geometry) {
  if (geometry.type === 'Polygon') {
    return pointInPolygon(lng, lat, geometry.coordinates);
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some((polygon) => pointInPolygon(lng, lat, polygon));
  }
  return false;
}
