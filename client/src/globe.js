import * as THREE from 'three';
import ThreeGlobe from 'three-globe';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const DEFAULT_CAMERA_DISTANCE = 320;
const GLOBE_RADIUS = 100;

export function createEarthScene(container, callbacks = {}) {
  const { onSelectCountry, onSurfaceClick, onPointerCoords } = callbacks;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    45,
    container.clientWidth / container.clientHeight,
    0.1,
    4000
  );
  camera.position.set(0, 75, DEFAULT_CAMERA_DISTANCE);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 128;
  controls.maxDistance = 650;
  controls.rotateSpeed = 0.65;
  controls.zoomSpeed = 0.85;

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xdbe8ff, 1.35);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xffffff, 1.85);
  sunLight.position.set(220, 140, 260);
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x4da3ff, 0.45);
  rimLight.position.set(-240, -100, -180);
  scene.add(rimLight);

  // Night sky backdrop sphere
  const textureLoader = new THREE.TextureLoader();
  const skyTexture = textureLoader.load('/textures/night-sky.png');
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  const skyGeo = new THREE.SphereGeometry(1600, 32, 32);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Globe
  const globe = new ThreeGlobe({ waitForGlobeReady: true, animateIn: true })
    .globeImageUrl('/textures/earth-day.jpg')
    .bumpImageUrl('/textures/earth-topology.png')
    .showAtmosphere(true)
    .atmosphereColor('#4da3ff')
    .atmosphereAltitude(0.16)
    .showGraticules(false);

  const globeMat = globe.globeMaterial();
  if (globeMat) {
    globeMat.bumpScale = 2.5;
  }

  scene.add(globe);

  // Internal dataset and state
  let state = {
    countries: [],
    waters: [],
    continents: [],
    places: [],
    selectedCca3: null,
    layers: {
      borders: true,
      capitals: true,
      waters: true,
      continents: true,
      places: true,
      graticules: false,
      autoRotate: false
    }
  };

  let flyAnimation = null;

  function refreshPolygons() {
    const data = state.layers.borders
      ? state.countries.filter((c) => c.geometry)
      : [];

    globe
      .polygonsData(data)
      .polygonGeoJsonGeometry((d) => d.geometry)
      .polygonCapColor((d) =>
        d.cca3 === state.selectedCca3
          ? 'rgba(77, 163, 255, 0.45)'
          : 'rgba(255, 255, 255, 0.02)'
      )
      .polygonSideColor((d) =>
        d.cca3 === state.selectedCca3
          ? 'rgba(77, 163, 255, 0.65)'
          : 'rgba(120, 175, 255, 0.12)'
      )
      .polygonStrokeColor((d) =>
        d.cca3 === state.selectedCca3
          ? '#93c5fd'
          : 'rgba(200, 224, 255, 0.35)'
      )
      .polygonAltitude((d) => (d.cca3 === state.selectedCca3 ? 0.018 : 0.004));
  }

  function refreshPoints() {
    const points = [];
    if (state.layers.capitals) {
      for (const c of state.countries) {
        if (c.capitalLat != null && c.capitalLng != null) {
          points.push({
            kind: 'capital',
            lat: c.capitalLat,
            lng: c.capitalLng,
            color: c.cca3 === state.selectedCca3 ? '#fde047' : '#38bdf8',
            altitude: c.cca3 === state.selectedCca3 ? 0.04 : 0.012,
            radius: c.cca3 === state.selectedCca3 ? 0.42 : 0.22,
            ref: c
          });
        }
      }
    }
    if (state.layers.places) {
      for (const p of state.places) {
        points.push({
          kind: 'place',
          lat: p.lat,
          lng: p.lng,
          color: '#fb7185',
          altitude: 0.045,
          radius: 0.45,
          ref: p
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
    const labels = [];
    if (state.layers.continents) {
      for (const cont of state.continents) {
        labels.push({
          lat: cont.lat,
          lng: cont.lng,
          text: cont.name.toUpperCase(),
          color: 'rgba(255, 245, 210, 0.9)',
          size: 1.5,
          altitude: 0.015,
          includeDot: false
        });
      }
    }
    if (state.layers.waters) {
      for (const w of state.waters) {
        labels.push({
          lat: w.lat,
          lng: w.lng,
          text: w.name,
          color: w.kind === 'ocean' ? 'rgba(125, 211, 252, 0.85)' : 'rgba(147, 197, 253, 0.65)',
          size: w.kind === 'ocean' ? 1.15 : 0.68,
          altitude: 0.012,
          includeDot: false
        });
      }
    }
    if (state.layers.places) {
      for (const p of state.places) {
        labels.push({
          lat: p.lat,
          lng: p.lng,
          text: p.name,
          color: '#fda4af',
          size: 0.95,
          altitude: 0.052,
          includeDot: true
        });
      }
    }

    globe
      .labelsData(labels)
      .labelLat('lat')
      .labelLng('lng')
      .labelText('text')
      .labelColor('color')
      .labelSize('size')
      .labelAltitude('altitude')
      .labelIncludeDot('includeDot')
      .labelDotRadius(0.25)
      .labelResolution(2);
  }

  function setData({ countries, waters, continents, places }) {
    state.countries = countries || [];
    state.waters = waters || [];
    state.continents = continents || [];
    state.places = places || [];
    refreshPolygons();
    refreshPoints();
    refreshLabels();
  }

  function setPlaces(places) {
    state.places = places || [];
    refreshPoints();
    refreshLabels();
  }

  function setSelectedCountry(cca3) {
    state.selectedCca3 = cca3 || null;
    refreshPolygons();
    refreshPoints();
  }

  function setLayer(key, value) {
    state.layers[key] = Boolean(value);
    if (key === 'borders') refreshPolygons();
    if (key === 'capitals' || key === 'places') refreshPoints();
    if (key === 'waters' || key === 'continents' || key === 'places') refreshLabels();
    if (key === 'graticules') globe.showGraticules(state.layers.graticules);
    if (key === 'autoRotate') controls.autoRotate = state.layers.autoRotate;
  }

  function flyTo(lat, lng, distance = 220, durationMs = 900) {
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
  }

  function resetView() {
    flyTo(20, 10, DEFAULT_CAMERA_DISTANCE, 850);
  }

  // Raycasting for globe surface and country clicks
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const globeHitSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), GLOBE_RADIUS);
  let pointerDownPos = null;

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
    return null;
  }

  renderer.domElement.addEventListener('pointerdown', (event) => {
    pointerDownPos = { x: event.clientX, y: event.clientY };
    flyAnimation = null;
  });

  renderer.domElement.addEventListener('pointermove', (event) => {
    if (!onPointerCoords) return;
    const hit = intersectSurface(event);
    onPointerCoords(hit);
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
  }
  window.addEventListener('resize', onResize);

  let rafId = 0;
  function animate(now) {
    rafId = requestAnimationFrame(animate);

    if (flyAnimation) {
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

    controls.update();
    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(animate);

  return {
    setData,
    setPlaces,
    setSelectedCountry,
    setLayer,
    flyTo,
    resetView,
    dispose() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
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
