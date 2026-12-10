import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  SOLAR_BODIES,
  SOLAR_BODY_BY_ID,
  distanceAU,
  formatAU,
  getAllPositionsAU,
  getBodyPositionAU
} from './solarData.js';

const DEFAULT_CAM_POS = new THREE.Vector3(0, 145, 250);

function createPlanetTexture(body) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (body.id === 'sun') {
    const grad = ctx.createLinearGradient(0, 0, 256, 128);
    grad.addColorStop(0, '#fff7ed');
    grad.addColorStop(0.35, '#fbbf24');
    grad.addColorStop(0.7, '#f97316');
    grad.addColorStop(1, '#fbbf24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 65; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 251, 235, 0.25)' : 'rgba(234, 88, 12, 0.22)';
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 128, 3 + Math.random() * 11, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (body.banded) {
    ctx.fillStyle = body.color;
    ctx.fillRect(0, 0, 256, 128);
    const bandCount = body.id === 'jupiter' ? 14 : 10;
    for (let i = 0; i < bandCount; i += 1) {
      const y = (i / bandCount) * 128;
      const h = 128 / bandCount;
      ctx.fillStyle = i % 2 === 0 ? body.color : body.accentColor;
      ctx.globalAlpha = 0.45 + (i % 3) * 0.15;
      ctx.fillRect(0, y, 256, h * 0.78);
    }
    ctx.globalAlpha = 1;
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, body.accentColor);
    grad.addColorStop(0.5, body.color);
    grad.addColorStop(1, body.accentColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 36; i += 1) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 128, 2 + Math.random() * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSunGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 244, 204, 0.95)');
  grad.addColorStop(0.3, 'rgba(251, 191, 36, 0.55)');
  grad.addColorStop(0.65, 'rgba(249, 115, 22, 0.16)');
  grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function createBadgeSprite(text, { color = '#e8f0ff', bg = null, fontSize = 22, scale = 8 } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.font = font;

  const padX = bg ? 18 : 10;
  const padY = bg ? 10 : 6;
  const textWidth = Math.ceil(ctx.measureText(text).width);
  canvas.width = Math.max(2, textWidth + padX * 2);
  canvas.height = Math.max(2, fontSize + padY * 2);

  if (bg) {
    ctx.fillStyle = bg;
    ctx.strokeStyle = 'rgba(77, 163, 255, 0.85)';
    ctx.lineWidth = 3;
    const r = 12;
    const w = canvas.width - 4;
    const h = canvas.height - 4;
    ctx.beginPath();
    ctx.roundRect(2, 2, w, h, r);
    ctx.fill();
    ctx.stroke();
  }

  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (!bg) {
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(4, 8, 20, 0.9)';
    ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
  }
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
  sprite.scale.set(scale * aspect, scale, 1);
  return sprite;
}

/**
 * Maps heliocentric ecliptic AU coordinates to compressed visual 3D scene coords
 * while preserving true orbital angle and inclination.
 */
function auToSceneVec3(body, posAU) {
  if (!body || body.visualOrbitRadius === 0) {
    return new THREE.Vector3(0, 0, 0);
  }
  const rAU = Math.hypot(posAU.x, posAU.y, posAU.z) || 1;
  // Scale preserves eccentricity wobble around visualOrbitRadius
  const visualR = body.visualOrbitRadius * (rAU / body.meanAu);
  const scale = visualR / rAU;
  // Three.js Y-up: ecliptic (x, y, z) -> (x, z, -y) for counter-clockwise top-down motion
  return new THREE.Vector3(posAU.x * scale, posAU.z * scale, -posAU.y * scale);
}

export function createSolarSystemScene(container, callbacks = {}) {
  const { onSelectBody, onPositionsUpdate } = callbacks;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    45,
    (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
    0.5,
    6000
  );
  camera.position.copy(DEFAULT_CAM_POS);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 24;
  controls.maxDistance = 900;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 1.0;

  // Lighting: central sunlight + gentle ambient fill so dark sides stay readable
  const ambientLight = new THREE.AmbientLight(0x9fb8e8, 0.55);
  scene.add(ambientLight);

  const sunPointLight = new THREE.PointLight(0xfff5e0, 2.8, 0, 0);
  sunPointLight.position.set(0, 0, 0);
  scene.add(sunPointLight);

  // Night sky backdrop
  const textureLoader = new THREE.TextureLoader();
  const skyTexture = textureLoader.load('/textures/night-sky.png');
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(2600, 24, 24),
    new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide })
  );
  scene.add(skyDome);

  const earthDayTexture = textureLoader.load('/textures/earth-day.jpg');
  earthDayTexture.colorSpace = THREE.SRGBColorSpace;

  const bodyMeshes = new Map();
  const bodyGroups = new Map();
  const pickTargets = [];
  let moonPivot = null;

  // Build Sun, planets, orbits, and labels
  for (const body of SOLAR_BODIES) {
    const group = new THREE.Group();
    scene.add(group);
    bodyGroups.set(body.id, group);

    const sphereGeo = new THREE.SphereGeometry(body.visualRadius, 32, 24);
    const map = body.useEarthTexture ? earthDayTexture : createPlanetTexture(body);
    const mat =
      body.id === 'sun'
        ? new THREE.MeshBasicMaterial({ map })
        : new THREE.MeshStandardMaterial({ map, roughness: 0.82, metalness: 0.05 });

    const mesh = new THREE.Mesh(sphereGeo, mat);
    mesh.userData.bodyId = body.id;
    group.add(mesh);
    bodyMeshes.set(body.id, mesh);
    pickTargets.push(mesh);

    if (body.id === 'sun') {
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createSunGlowTexture(),
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      glow.scale.set(42, 42, 1);
      group.add(glow);
    }

    if (body.hasRings) {
      const ringGeo = new THREE.RingGeometry(body.visualRadius * 1.35, body.visualRadius * 2.35, 64);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xd6b888,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.6
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2.3;
      group.add(ring);
    }

    if (body.id === 'earth') {
      moonPivot = new THREE.Group();
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.9 })
      );
      moon.position.set(5.6, 0.4, 0);
      moonPivot.add(moon);
      group.add(moonPivot);
    }

    const label = createBadgeSprite(body.name, {
      color: body.id === 'sun' ? '#fde68a' : '#e2e8f0',
      fontSize: 22,
      scale: body.id === 'sun' ? 7.5 : 5.5
    });
    label.position.set(0, body.visualRadius + 4.2, 0);
    group.add(label);

    // Elliptical orbit ring sampled from real Keplerian elements
    if (body.elements) {
      const segments = 128;
      const orbitPoints = [];
      const baseMs = Date.now();
      const periodMs = body.orbitalPeriodDays * 86_400_000;
      for (let i = 0; i < segments; i += 1) {
        const sampleDate = new Date(baseMs + (i / segments) * periodMs);
        const posAU = getBodyPositionAU(body, sampleDate);
        orbitPoints.push(auToSceneVec3(body, posAU));
      }
      const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPoints);
      const orbitMat = new THREE.LineBasicMaterial({
        color: body.id === 'earth' ? 0x38bdf8 : 0x64748b,
        transparent: true,
        opacity: body.id === 'earth' ? 0.5 : 0.28
      });
      const orbitLine = new THREE.LineLoop(orbitGeo, orbitMat);
      scene.add(orbitLine);
    }
  }

  // 3D AU measurement beam between selected pair (default Earth <-> Sun)
  const beamGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(),
    new THREE.Vector3(1, 0, 0)
  ]);
  const beamMaterial = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.95
  });
  const beamLine = new THREE.Line(beamGeometry, beamMaterial);
  scene.add(beamLine);

  let beamLabel = null;
  let lastBeamText = '';

  let measureFromId = 'earth';
  let measureToId = 'sun';
  let simDate = new Date();
  let speedDaysPerSec = null; // null = live current clock, 0 = paused, >0 = simulated days/sec
  let active = false;
  let lastFrameTime = performance.now();
  let lastUiNotifyTime = 0;
  let currentPositionsAU = getAllPositionsAU(simDate);
  let flyAnimation = null;

  function updateBeam() {
    const groupA = bodyGroups.get(measureFromId);
    const groupB = bodyGroups.get(measureToId);
    const posA = currentPositionsAU[measureFromId];
    const posB = currentPositionsAU[measureToId];

    if (!groupA || !groupB || !posA || !posB || measureFromId === measureToId) {
      beamLine.visible = false;
      if (beamLabel) beamLabel.visible = false;
      return;
    }

    beamLine.visible = true;
    const pA = groupA.position;
    const pB = groupB.position;
    const attr = beamGeometry.getAttribute('position');
    attr.setXYZ(0, pA.x, pA.y, pA.z);
    attr.setXYZ(1, pB.x, pB.y, pB.z);
    attr.needsUpdate = true;

    const au = distanceAU(posA, posB);
    const text = formatAU(au);
    if (text !== lastBeamText || !beamLabel) {
      lastBeamText = text;
      if (beamLabel) {
        scene.remove(beamLabel);
        beamLabel.material.map.dispose();
        beamLabel.material.dispose();
      }
      beamLabel = createBadgeSprite(text, {
        color: '#f0f9ff',
        bg: 'rgba(8, 18, 40, 0.92)',
        fontSize: 22,
        scale: 7.2
      });
      scene.add(beamLabel);
    }

    beamLabel.visible = true;
    beamLabel.position.set(
      (pA.x + pB.x) / 2,
      (pA.y + pB.y) / 2 + 7,
      (pA.z + pB.z) / 2
    );
  }

  function syncPositions(date) {
    currentPositionsAU = getAllPositionsAU(date);
    for (const body of SOLAR_BODIES) {
      const group = bodyGroups.get(body.id);
      const posAU = currentPositionsAU[body.id];
      if (group && posAU) {
        group.position.copy(auToSceneVec3(body, posAU));
      }
    }
    updateBeam();
  }

  syncPositions(simDate);

  function setMeasurePair(fromId, toId) {
    measureFromId = fromId;
    measureToId = toId;
    updateBeam();
  }

  function setSpeed(daysPerSec) {
    speedDaysPerSec = daysPerSec;
    if (daysPerSec === null) {
      simDate = new Date();
      syncPositions(simDate);
      if (onPositionsUpdate) onPositionsUpdate(simDate, currentPositionsAU);
    }
  }

  function flyToBody(bodyId) {
    const group = bodyGroups.get(bodyId);
    const body = SOLAR_BODY_BY_ID.get(bodyId);
    if (!group || !body) return;
    const target = group.position.clone();
    const offset = new THREE.Vector3(0, body.visualRadius * 3.8 + 14, body.visualRadius * 6.5 + 24);
    flyAnimation = {
      startPos: camera.position.clone(),
      endPos: target.clone().add(offset),
      startTarget: controls.target.clone(),
      endTarget: target,
      startTime: performance.now(),
      durationMs: 750
    };
  }

  function resetView() {
    flyAnimation = {
      startPos: camera.position.clone(),
      endPos: DEFAULT_CAM_POS.clone(),
      startTarget: controls.target.clone(),
      endTarget: new THREE.Vector3(0, 0, 0),
      startTime: performance.now(),
      durationMs: 750
    };
  }

  // Click raycasting for planets & Sun
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = null;

  renderer.domElement.addEventListener('pointerdown', (event) => {
    pointerDownPos = { x: event.clientX, y: event.clientY };
    flyAnimation = null;
  });

  renderer.domElement.addEventListener('pointerup', (event) => {
    if (!pointerDownPos) return;
    const dx = event.clientX - pointerDownPos.x;
    const dy = event.clientY - pointerDownPos.y;
    pointerDownPos = null;
    if (Math.hypot(dx, dy) > 5) return;

    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const hits = raycaster.intersectObjects(pickTargets, false);
    if (hits.length && onSelectBody) {
      const bodyId = hits[0].object.userData.bodyId;
      if (bodyId) onSelectBody(bodyId);
    }
  });

  function onResize() {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }
  window.addEventListener('resize', onResize);

  let rafId = 0;

  function animate(now) {
    if (!active) return;
    rafId = requestAnimationFrame(animate);

    const dtSec = Math.min(0.1, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    if (speedDaysPerSec === null) {
      simDate = new Date();
      syncPositions(simDate);
    } else if (speedDaysPerSec !== 0) {
      simDate = new Date(simDate.getTime() + speedDaysPerSec * dtSec * 86_400_000);
      syncPositions(simDate);
    }

    // Gentle axial spin
    for (const [id, mesh] of bodyMeshes) {
      mesh.rotation.y += (id === 'sun' ? 0.12 : 0.45) * dtSec;
    }
    if (moonPivot) {
      moonPivot.rotation.y += 1.2 * dtSec;
    }

    if (flyAnimation) {
      const t = Math.min(1, (now - flyAnimation.startTime) / flyAnimation.durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      camera.position.lerpVectors(flyAnimation.startPos, flyAnimation.endPos, eased);
      controls.target.lerpVectors(flyAnimation.startTarget, flyAnimation.endTarget, eased);
      if (t >= 1) flyAnimation = null;
    }

    controls.update();
    renderer.render(scene, camera);

    if (onPositionsUpdate && now - lastUiNotifyTime > 250) {
      lastUiNotifyTime = now;
      onPositionsUpdate(simDate, currentPositionsAU);
    }
  }

  function setActive(isActive) {
    if (active === isActive) return;
    active = isActive;
    if (active) {
      onResize();
      lastFrameTime = performance.now();
      if (speedDaysPerSec === null) simDate = new Date();
      syncPositions(simDate);
      if (onPositionsUpdate) onPositionsUpdate(simDate, currentPositionsAU);
      rafId = requestAnimationFrame(animate);
    } else {
      cancelAnimationFrame(rafId);
    }
  }

  return {
    setActive,
    setMeasurePair,
    setSpeed,
    flyToBody,
    resetView,
    getState() {
      return { date: simDate, positionsAU: currentPositionsAU, fromId: measureFromId, toId: measureToId };
    },
    dispose() {
      setActive(false);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
