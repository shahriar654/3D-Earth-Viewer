import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoArea } from 'd3-geo';

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data', 'bangladesh-boundaries');
const EARTH_RADIUS_KM = 6371.0088;
const NAME_ALIASES = {
  'Chittagong': 'Chattogram',
  'Rajshani': 'Rajshahi',
  'Barisal': 'Barishal'
};

function coordinatesOf(geometry, callback) {
  const visit = (value) => {
    if (!Array.isArray(value)) return;
    if (value.length >= 2 && typeof value[0] === 'number' && typeof value[1] === 'number') {
      callback(value);
      return;
    }
    for (const child of value) visit(child);
  };
  visit(geometry.coordinates);
}

function getBounds(geometry) {
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  coordinatesOf(geometry, ([lng, lat]) => {
    bounds[0] = Math.min(bounds[0], lng);
    bounds[1] = Math.min(bounds[1], lat);
    bounds[2] = Math.max(bounds[2], lng);
    bounds[3] = Math.max(bounds[3], lat);
  });
  return bounds;
}

function getCenter(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let lngTotal = 0;
  let latTotal = 0;
  let pointCount = 0;
  for (const rings of polygons) {
    for (const [lng, lat] of rings[0] || []) {
      lngTotal += lng;
      latTotal += lat;
      pointCount += 1;
    }
  }
  return pointCount ? [lngTotal / pointCount, latTotal / pointCount] : [0, 0];
}

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function pointInGeometry(lng, lat, geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polygons.some((rings) => {
    if (!rings.length || !pointInRing(lng, lat, rings[0])) return false;
    return !rings.slice(1).some((hole) => pointInRing(lng, lat, hole));
  });
}

function sampleOuterRingPoints(geometry, limit = 18) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const points = [];
  for (const rings of polygons) {
    const ring = rings[0] || [];
    const step = Math.max(1, Math.floor(ring.length / Math.ceil(limit / Math.max(1, polygons.length))));
    for (let i = 0; i < ring.length; i += step) points.push(ring[i]);
  }
  return points;
}

function findParent(child, parents) {
  const centroid = getCenter(child.geometry);
  const candidates = parents.filter((parent) => {
    const [minLng, minLat, maxLng, maxLat] = parent.bounds;
    return centroid[0] >= minLng && centroid[0] <= maxLng && centroid[1] >= minLat && centroid[1] <= maxLat;
  });
  const containing = candidates.find((parent) => pointInGeometry(centroid[0], centroid[1], parent.geometry));
  if (containing) return containing;

  const samples = sampleOuterRingPoints(child.geometry);
  const nearby = parents.filter((parent) => {
    const [a, b, c, d] = parent.bounds;
    const [x, y, z, w] = child.bounds;
    return a <= z && c >= x && b <= w && d >= y;
  });
  let best = null;
  let bestScore = 0;
  for (const parent of nearby) {
    let score = 0;
    for (const [lng, lat] of samples) {
      if (pointInGeometry(lng, lat, parent.geometry)) score += 1;
    }
    if (score > bestScore) {
      best = parent;
      bestScore = score;
    }
  }
  return best;
}

function loadFeatures(filename, level) {
  const collection = JSON.parse(fs.readFileSync(path.join(dataDir, filename), 'utf8'));
  return collection.features.map((feature) => {
    const sourceName = feature.properties.shapeName;
    const [lng, lat] = getCenter(feature.geometry);
    const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    const sphericalArea = polygons.reduce((total, coordinates) => {
      const rawArea = geoArea({ type: 'Polygon', coordinates });
      return total + (rawArea > 2 * Math.PI ? 4 * Math.PI - rawArea : rawArea);
    }, 0);
    return {
      type: 'Feature',
      geometry: feature.geometry,
      properties: {
        id: feature.properties.shapeID,
        name: NAME_ALIASES[sourceName] || sourceName,
        sourceName,
        level,
        levelLabel: level === 1 ? 'Division' : level === 2 ? 'District' : 'Upazila / metropolitan thana',
        areaKm2: Math.round(sphericalArea * EARTH_RADIUS_KM ** 2 * 100) / 100,
        lat: Number(lat.toFixed(5)),
        lng: Number(lng.toFixed(5)),
        sourceYear: level === 1 ? 2015 : 2020
      },
      bounds: getBounds(feature.geometry)
    };
  });
}

let cachedData;
export function getBangladeshAdminData() {
  if (cachedData) return cachedData;

  const divisions = loadFeatures('divisions.geojson', 1);
  const districts = loadFeatures('districts.geojson', 2);
  const upazilas = loadFeatures('upazilas.geojson', 3);
  for (const district of districts) {
    const parent = findParent(district, divisions);
    district.properties.parentId = parent?.properties.id || null;
    district.properties.parentName = parent?.properties.name || null;
  }
  for (const upazila of upazilas) {
    const parent = findParent(upazila, districts);
    upazila.properties.parentId = parent?.properties.id || null;
    upazila.properties.parentName = parent?.properties.name || null;
  }

  const addChildren = (parents, children) => {
    const counts = new Map();
    for (const child of children) {
      const parentId = child.properties.parentId;
      if (parentId) counts.set(parentId, (counts.get(parentId) || 0) + 1);
    }
    for (const parent of parents) parent.properties.childrenCount = counts.get(parent.properties.id) || 0;
  };
  addChildren(divisions, districts);
  addChildren(districts, upazilas);

  const sortByName = (a, b) => a.properties.name.localeCompare(b.properties.name);
  divisions.sort(sortByName);
  districts.sort(sortByName);
  upazilas.sort(sortByName);
  for (const feature of [...divisions, ...districts, ...upazilas]) delete feature.bounds;

  cachedData = {
    source: {
      title: 'geoBoundaries Bangladesh administrative boundaries (GB Open)',
      boundaryId: {
        divisions: 'BGD-ADM1-32408957',
        districts: 'BGD-ADM2-16705992',
        upazilas: 'BGD-ADM3-5055444'
      },
      sourceAgency: 'Bangladesh Bureau of Statistics (BBS), OCHA ROAP; division source attribution as listed in geoBoundaries metadata',
      builtOn: '2026-11-02',
      representedYears: { divisions: 2015, districts: 2020, upazilas: 2020 },
      license: 'CC BY 3.0 IGO for district/upazila data; CC0 for the division boundary',
      licenseUrl: 'https://www.geoboundaries.org/index.html',
      acknowledgement: 'Acknowledge geoBoundaries when reusing this data.',
      datasetUrl: 'https://data.humdata.org/dataset/geoboundaries-admin-boundaries-for-bangladesh',
      censusUrl: 'https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220',
      upazilaCensusUrl: 'https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-bbs/2026/5/28b3bbba-9e5c-47b9-8ec5-ebab10e19655.pdf',
      upazilaCensusTable: 'BBS Statistical Yearbook 2025, Table 2.05 (2022 figures); figures are not bundled per boundary feature.',
      censusPopulation2022Adjusted: 169828911,
      censusPopulationNote: 'BBS adjusted 2022 count; adjusted totals are available only through division level in the reviewed sources.'
    },
    levels: {
      divisions: { level: 1, label: 'Divisions', count: divisions.length, features: divisions },
      districts: { level: 2, label: 'Districts', count: districts.length, features: districts },
      upazilas: { level: 3, label: 'Upazilas / metropolitan thanas', count: upazilas.length, features: upazilas }
    }
  };
  return cachedData;
}
