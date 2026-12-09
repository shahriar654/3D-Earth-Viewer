import fs from 'node:fs';
import path from 'node:path';
import { feature } from 'topojson-client';
import {
  CONTINENTS,
  POPULATION_ALIASES,
  SEARCH_ALIASES,
  WATERS,
  continentFor
} from './catalog.js';
import { dataDir, openDb } from './db.js';

const SCHEMA_VERSION = '2';

function readJson(name) {
  const file = path.join(dataDir, name);
  if (!fs.existsSync(file)) {
    throw new Error(`Missing ${file}. The geography source files need to stay in server/data.`);
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function fold(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
}

function perpendicularDistance(point, start, end) {
  const [x, y] = point;
  const [x1, y1] = start;
  const [x2, y2] = end;
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(x - x1, y - y1);
  const t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy);
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}

function rdp(points, tolerance) {
  if (points.length < 3) return points.map((point) => point.slice());
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];

  while (stack.length) {
    const [start, end] = stack.pop();
    let maxDistance = 0;
    let index = -1;
    for (let i = start + 1; i < end; i += 1) {
      const distance = perpendicularDistance(points[i], points[start], points[end]);
      if (distance > maxDistance) {
        maxDistance = distance;
        index = i;
      }
    }
    if (index !== -1 && maxDistance > tolerance) {
      keep[index] = 1;
      stack.push([start, index], [index, end]);
    }
  }

  const simplified = [];
  for (let i = 0; i < points.length; i += 1) {
    if (keep[i]) simplified.push(points[i]);
  }
  return simplified;
}

function roundRing(ring) {
  return ring.map(([lon, lat]) => [
    Math.round(lon * 1000) / 1000,
    Math.round(lat * 1000) / 1000
  ]);
}

function simplifyRing(ring, tolerance) {
  if (!ring || ring.length <= 8) return roundRing(ring);
  const closed =
    ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1];
  const open = closed ? ring.slice(0, -1) : ring.slice();
  let simplified = rdp(open, tolerance);
  if (simplified.length < 3) simplified = open.length > 100 ? rdp(open, tolerance / 5) : open;
  if (simplified.length < 3) simplified = open;
  const first = simplified[0];
  const last = simplified[simplified.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) simplified = simplified.concat([[...first]]);
  return roundRing(simplified);
}

function simplifyGeometry(geometry) {
  if (!geometry) return null;
  if (geometry.type === 'Polygon') {
    return {
      type: 'Polygon',
      coordinates: geometry.coordinates.map((ring) => simplifyRing(ring, 0.12))
    };
  }
  if (geometry.type === 'MultiPolygon') {
    return {
      type: 'MultiPolygon',
      coordinates: geometry.coordinates.map((polygon) =>
        polygon.map((ring) => simplifyRing(ring, 0.12))
      )
    };
  }
  return geometry;
}

function loadBorders() {
  const cachePath = path.join(dataDir, 'simplified-borders.json');
  const sourcePath = path.join(dataDir, 'countries-50m.json');
  const sourceTime = fs.statSync(sourcePath).mtimeMs;
  if (fs.existsSync(cachePath)) {
    const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    if (cached.sourceTime === sourceTime) return cached.borders;
  }

  const topology = readJson('countries-50m.json');
  const collection = feature(topology, topology.objects.countries);
  const borders = {};
  for (const item of collection.features) {
    const id = item.id == null ? `name:${item.properties.name}` : String(Number(item.id));
    borders[id] = simplifyGeometry(item.geometry);
  }

  fs.writeFileSync(cachePath, JSON.stringify({ sourceTime, borders }));
  return borders;
}

function createSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS countries (
      cca3 TEXT PRIMARY KEY,
      cca2 TEXT,
      name TEXT NOT NULL,
      official_name TEXT,
      capital TEXT,
      capital_lat REAL,
      capital_lng REAL,
      lat REAL,
      lng REAL,
      continent TEXT,
      subregion TEXT,
      population INTEGER,
      area REAL,
      independent INTEGER,
      flag TEXT,
      search_text TEXT,
      details TEXT,
      geometry TEXT
    );
    CREATE TABLE IF NOT EXISTS waters (
      id INTEGER PRIMARY KEY,
      kind TEXT NOT NULL,
      name TEXT NOT NULL UNIQUE,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      area_km2 INTEGER,
      summary TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS continents (
      name TEXT PRIMARY KEY,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      summary TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS places (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_countries_continent ON countries(continent);
    CREATE INDEX IF NOT EXISTS idx_countries_search ON countries(search_text);
  `);
}

function ensureSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  const current = db.prepare(`SELECT value FROM meta WHERE key = 'schema'`).get();
  if (!current) {
    createSchema(db);
    db.prepare(`INSERT INTO meta (key, value) VALUES ('schema', ?)`).run(SCHEMA_VERSION);
    return;
  }
  if (current.value !== SCHEMA_VERSION) {
    db.exec(`
      DROP TABLE IF EXISTS countries;
      DROP TABLE IF EXISTS waters;
      DROP TABLE IF EXISTS continents;
      DROP TABLE IF EXISTS places;
      DROP TABLE IF EXISTS meta;
    `);
    createSchema(db);
    db.prepare(`INSERT INTO meta (key, value) VALUES ('schema', ?)`).run(SCHEMA_VERSION);
  }
}

function seed() {
  const countries = readJson('world-countries.json');
  const population = readJson('population.json');
  const places = readJson('places.geojson');
  const extras = readJson('extra-capitals.json');
  const borders = loadBorders();

  const populationByName = new Map(population.map((entry) => [fold(entry.country), entry.population]));
  const capitals = new Map();
  for (const item of places.features) {
    const properties = item.properties;
    if (properties.FEATURECLA !== 'Admin-0 capital' || Number(properties.ADM0CAP) !== 1) continue;
    const code = properties.ADM0_A3 === 'KOS' ? 'UNK' : properties.ADM0_A3;
    capitals.set(code, {
      capital: properties.NAME,
      lat: properties.LATITUDE,
      lng: properties.LONGITUDE
    });
  }

  const db = openDb();
  ensureSchema(db);

  const insertCountry = db.prepare(`
    INSERT INTO countries (
      cca3, cca2, name, official_name, capital, capital_lat, capital_lng,
      lat, lng, continent, subregion, population, area, independent, flag,
      search_text, details, geometry
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertWater = db.prepare(`
    INSERT INTO waters (kind, name, lat, lng, area_km2, summary)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertContinent = db.prepare(`
    INSERT INTO continents (name, lat, lng, summary) VALUES (?, ?, ?, ?)
  `);

  let withBorders = 0;
  let withCapitals = 0;
  let withPopulation = 0;

  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM countries; DELETE FROM waters; DELETE FROM continents;');

    for (const country of countries) {
      const numericId = String(Number(country.ccn3));
      const geometry =
        borders[numericId] ||
        (country.cca3 === 'UNK' ? borders['name:Kosovo'] : null);
      if (geometry) withBorders += 1;

      const fromPlaces = capitals.get(country.cca3);
      const fromExtra = extras[country.cca3];
      const capitalSource = fromPlaces || fromExtra || null;
      const capitalName = (country.capital && country.capital[0]) || capitalSource?.capital || null;
      const capitalLat = capitalSource?.lat ?? null;
      const capitalLng = capitalSource?.lng ?? null;
      if (capitalLat != null && capitalLng != null) withCapitals += 1;

      const alias = POPULATION_ALIASES[country.name.common];
      const populationValue =
        populationByName.get(fold(country.name.common)) ??
        (alias ? populationByName.get(fold(alias)) : null) ??
        null;
      if (populationValue != null) withPopulation += 1;

      const continent = continentFor(country);
      const [lat, lng] = country.latlng || [null, null];
      const searchText = fold(
        [
          country.name.common,
          country.name.official,
          capitalName,
          country.cca3,
          country.cca2,
          continent,
          country.subregion,
          SEARCH_ALIASES[country.cca3]
        ]
          .filter(Boolean)
          .join(' ')
      );

      const currencies = country.currencies
        ? Object.entries(country.currencies).map(([code, info]) => ({
            code,
            name: info.name,
            symbol: info.symbol || ''
          }))
        : [];
      const languages = country.languages ? Object.values(country.languages) : [];
      const callingCode =
        country.idd?.root
          ? `${country.idd.root}${country.idd.suffixes?.length === 1 ? country.idd.suffixes[0] : ''}`
          : null;
      const details = {
        currencies,
        languages,
        borders: Array.isArray(country.borders) ? country.borders : [],
        unMember: Boolean(country.unMember),
        landlocked: Boolean(country.landlocked),
        callingCode,
        tld: Array.isArray(country.tld) ? country.tld[0] || null : null,
        demonym: country.demonyms?.eng?.m || null
      };

      insertCountry.run(
        country.cca3,
        country.cca2,
        country.name.common,
        country.name.official,
        capitalName,
        capitalLat,
        capitalLng,
        lat,
        lng,
        continent,
        country.subregion || null,
        populationValue,
        country.area ?? null,
        country.independent ? 1 : 0,
        country.flag || null,
        searchText,
        JSON.stringify(details),
        geometry ? JSON.stringify(geometry) : null
      );
    }

    for (const water of WATERS) {
      insertWater.run(
        water.kind,
        water.name,
        water.lat,
        water.lng,
        water.areaKm2 ?? null,
        water.summary
      );
    }

    for (const continent of CONTINENTS) {
      insertContinent.run(continent.name, continent.lat, continent.lng, continent.summary);
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  } finally {
    db.close();
  }

  console.log(
    `Seeded ${countries.length} countries (${withBorders} borders, ${withCapitals} capitals, ${withPopulation} populations), ${WATERS.length} waters, ${CONTINENTS.length} continents.`
  );
}

seed();
