export const KM_PER_AU = 149_597_870.7;
export const LIGHT_SECONDS_PER_AU = 499.00478384;

const DEG2RAD = Math.PI / 180;

// NASA JPL J2000 Keplerian elements (1800–2050 AD)
export const SOLAR_BODIES = [
  {
    id: 'sun',
    name: 'Sun',
    type: 'Star',
    color: '#fbbf24',
    accentColor: '#f59e0b',
    visualRadius: 11,
    visualOrbitRadius: 0,
    meanAu: 0,
    diameterKm: 1_392_700,
    orbitalPeriodDays: 0,
    dayLength: '25.4 Earth days (equator)',
    moons: 0,
    avgTempC: 5500,
    summary: 'G-type main-sequence star at the center of our Solar System, containing 99.86% of its mass.',
    elements: null
  },
  {
    id: 'mercury',
    name: 'Mercury',
    type: 'Terrestrial Planet',
    color: '#a8a29e',
    accentColor: '#78716c',
    visualRadius: 1.9,
    visualOrbitRadius: 22,
    meanAu: 0.387,
    diameterKm: 4879,
    orbitalPeriodDays: 87.97,
    dayLength: '58.6 Earth days',
    moons: 0,
    avgTempC: 167,
    summary: 'Smallest and innermost planet, with a heavily cratered silicate surface and extreme day-night temperatures.',
    elements: {
      a: 0.38709927,
      da: 0.00000037,
      e: 0.20563593,
      de: 0.00001906,
      I: 7.00497902,
      dI: -0.00594749,
      L: 252.2503235,
      dL: 149472.67411175,
      wBar: 77.45779628,
      dwBar: 0.16047689,
      omega: 48.33076593,
      dOmega: -0.12534081
    }
  },
  {
    id: 'venus',
    name: 'Venus',
    type: 'Terrestrial Planet',
    color: '#eab308',
    accentColor: '#ca8a04',
    visualRadius: 2.8,
    visualOrbitRadius: 33,
    meanAu: 0.723,
    diameterKm: 12_104,
    orbitalPeriodDays: 224.7,
    dayLength: '243 Earth days (retrograde)',
    moons: 0,
    avgTempC: 464,
    summary: 'Earth’s closest planetary neighbor, shrouded in dense sulfuric acid clouds with a runaway greenhouse effect.',
    elements: {
      a: 0.72333566,
      da: 0.0000039,
      e: 0.00677672,
      de: -0.00004107,
      I: 3.39467605,
      dI: -0.0007889,
      L: 181.9790995,
      dL: 58517.81538729,
      wBar: 131.60246718,
      dwBar: 0.00268329,
      omega: 76.67984255,
      dOmega: -0.27769418
    }
  },
  {
    id: 'earth',
    name: 'Earth',
    type: 'Terrestrial Planet',
    color: '#38bdf8',
    accentColor: '#2563eb',
    visualRadius: 3.1,
    visualOrbitRadius: 46,
    meanAu: 1.0,
    diameterKm: 12_742,
    orbitalPeriodDays: 365.256,
    dayLength: '23h 56m',
    moons: 1,
    avgTempC: 15,
    useEarthTexture: true,
    summary: 'Our home planet and the reference for 1 Astronomical Unit (AU ≈ 149.6 million km) to the Sun.',
    elements: {
      a: 1.00000261,
      da: 0.00000562,
      e: 0.01671123,
      de: -0.00004392,
      I: -0.00001531,
      dI: -0.01294668,
      L: 100.46457166,
      dL: 35999.37244981,
      wBar: 102.93768193,
      dwBar: 0.32327364,
      omega: 0.0,
      dOmega: 0.0
    }
  },
  {
    id: 'mars',
    name: 'Mars',
    type: 'Terrestrial Planet',
    color: '#ea580c',
    accentColor: '#9a3412',
    visualRadius: 2.4,
    visualOrbitRadius: 60,
    meanAu: 1.524,
    diameterKm: 6779,
    orbitalPeriodDays: 686.98,
    dayLength: '24h 37m',
    moons: 2,
    avgTempC: -65,
    summary: 'The Red Planet, home to Olympus Mons and Valles Marineris, with thin CO₂ atmosphere and polar ice caps.',
    elements: {
      a: 1.52371034,
      da: 0.00001847,
      e: 0.0933941,
      de: 0.00007882,
      I: 1.84969142,
      dI: -0.00813131,
      L: -4.55343205,
      dL: 19140.30268499,
      wBar: -23.94362959,
      dwBar: 0.44441088,
      omega: 49.55953891,
      dOmega: -0.29257343
    }
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    type: 'Gas Giant',
    color: '#d97706',
    accentColor: '#fde68a',
    visualRadius: 6.8,
    visualOrbitRadius: 84,
    meanAu: 5.204,
    diameterKm: 139_820,
    orbitalPeriodDays: 4332.59,
    dayLength: '9h 56m',
    moons: 95,
    avgTempC: -110,
    banded: true,
    summary: 'Largest planet in the Solar System, a hydrogen-helium gas giant famous for its Great Red Spot.',
    elements: {
      a: 5.202887,
      da: -0.00011607,
      e: 0.04838624,
      de: -0.00013253,
      I: 1.30439695,
      dI: -0.00183714,
      L: 34.39644051,
      dL: 3034.74612775,
      wBar: 14.72847983,
      dwBar: 0.21252668,
      omega: 100.47390909,
      dOmega: 0.20469106
    }
  },
  {
    id: 'saturn',
    name: 'Saturn',
    type: 'Gas Giant',
    color: '#e7c688',
    accentColor: '#b48a4c',
    visualRadius: 5.8,
    visualOrbitRadius: 114,
    meanAu: 9.582,
    diameterKm: 116_460,
    orbitalPeriodDays: 10_759.22,
    dayLength: '10h 42m',
    moons: 146,
    avgTempC: -140,
    banded: true,
    hasRings: true,
    summary: 'Ringed gas giant encircled by vast bands of ice and rock particles, with Titan as its largest moon.',
    elements: {
      a: 9.53667594,
      da: -0.0012506,
      e: 0.05386179,
      de: -0.00050991,
      I: 2.48599187,
      dI: 0.00193609,
      L: 49.95424423,
      dL: 1222.49362201,
      wBar: 92.59887831,
      dwBar: -0.41897216,
      omega: 113.66242448,
      dOmega: -0.28867794
    }
  },
  {
    id: 'uranus',
    name: 'Uranus',
    type: 'Ice Giant',
    color: '#67e8f9',
    accentColor: '#22d3ee',
    visualRadius: 4.1,
    visualOrbitRadius: 144,
    meanAu: 19.201,
    diameterKm: 50_724,
    orbitalPeriodDays: 30_688.5,
    dayLength: '17h 14m (retrograde)',
    moons: 28,
    avgTempC: -195,
    summary: 'Cyan ice giant rotating on its side at a 98° axial tilt, composed mostly of water, methane, and ammonia ices.',
    elements: {
      a: 19.18916464,
      da: -0.00196176,
      e: 0.04725744,
      de: -0.00004397,
      I: 0.77263783,
      dI: -0.00242939,
      L: 313.23810451,
      dL: 428.48202785,
      wBar: 170.9542763,
      dwBar: 0.40805281,
      omega: 74.01692503,
      dOmega: 0.04240589
    }
  },
  {
    id: 'neptune',
    name: 'Neptune',
    type: 'Ice Giant',
    color: '#3b82f6',
    accentColor: '#1d4ed8',
    visualRadius: 4.0,
    visualOrbitRadius: 172,
    meanAu: 30.047,
    diameterKm: 49_244,
    orbitalPeriodDays: 60_182,
    dayLength: '16h 6m',
    moons: 16,
    avgTempC: -200,
    summary: 'Farthest known major planet, a deep-blue ice giant swept by the fastest supersonic winds in the Solar System.',
    elements: {
      a: 30.06992276,
      da: 0.00026291,
      e: 0.00859048,
      de: 0.00005105,
      I: 1.77004347,
      dI: 0.00035372,
      L: -55.12002969,
      dL: 218.45945325,
      wBar: 44.96476227,
      dwBar: -0.32241464,
      omega: 131.78422574,
      dOmega: -0.00508664
    }
  }
];

export const SOLAR_BODY_BY_ID = new Map(SOLAR_BODIES.map((b) => [b.id, b]));

export function julianDate(date) {
  return date.getTime() / 86_400_000 + 2_440_587.5;
}

/**
 * Returns heliocentric 3D ecliptic coordinates in Astronomical Units (AU).
 */
export function getBodyPositionAU(body, date = new Date()) {
  if (!body || !body.elements) {
    return { x: 0, y: 0, z: 0 };
  }

  const T = (julianDate(date) - 2_451_545.0) / 36_525.0;
  const el = body.elements;

  const a = el.a + el.da * T;
  const e = el.e + el.de * T;
  const I = (el.I + el.dI * T) * DEG2RAD;
  const L = el.L + el.dL * T;
  const wBar = el.wBar + el.dwBar * T;
  const omega = (el.omega + el.dOmega * T) * DEG2RAD;
  const w = (wBar - (el.omega + el.dOmega * T)) * DEG2RAD;

  let Mdeg = (L - wBar) % 360;
  if (Mdeg > 180) Mdeg -= 360;
  if (Mdeg < -180) Mdeg += 360;
  const M = Mdeg * DEG2RAD;

  // Solve Kepler's equation E - e*sin(E) = M via Newton-Raphson
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 6; i += 1) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-10) break;
  }

  const xOrb = a * (Math.cos(E) - e);
  const yOrb = a * Math.sqrt(1 - e * e) * Math.sin(E);

  const cosW = Math.cos(w);
  const sinW = Math.sin(w);
  const cosO = Math.cos(omega);
  const sinO = Math.sin(omega);
  const cosI = Math.cos(I);
  const sinI = Math.sin(I);

  const x =
    (cosW * cosO - sinW * sinO * cosI) * xOrb +
    (-sinW * cosO - cosW * sinO * cosI) * yOrb;
  const y =
    (cosW * sinO + sinW * cosO * cosI) * xOrb +
    (-sinW * sinO + cosW * cosO * cosI) * yOrb;
  const z = sinW * sinI * xOrb + cosW * sinI * yOrb;

  return { x, y, z };
}

export function getAllPositionsAU(date = new Date()) {
  const map = {};
  for (const body of SOLAR_BODIES) {
    map[body.id] = getBodyPositionAU(body, date);
  }
  return map;
}

export function distanceAU(posA, posB) {
  return Math.hypot(posA.x - posB.x, posA.y - posB.y, posA.z - posB.z);
}

export function formatAU(au) {
  if (!Number.isFinite(au)) return '—';
  if (au === 0) return '0.0000 AU';
  if (au < 10) return `${au.toFixed(4)} AU`;
  return `${au.toFixed(3)} AU`;
}

export function formatDistanceKm(au) {
  if (!Number.isFinite(au)) return '—';
  const km = au * KM_PER_AU;
  if (km >= 1e9) return `${(km / 1e9).toFixed(3)}B km`;
  if (km >= 1e6) return `${(km / 1e6).toFixed(2)}M km`;
  return `${Math.round(km).toLocaleString()} km`;
}

export function formatLightTime(au) {
  if (!Number.isFinite(au) || au <= 0) return '0s';
  const totalSec = Math.round(au * LIGHT_SECONDS_PER_AU);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}
