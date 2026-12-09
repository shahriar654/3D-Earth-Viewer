import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const serverDir = path.dirname(fileURLToPath(import.meta.url));

export const dataDir = path.join(serverDir, 'data');
export const dbPath = path.join(dataDir, 'earth.db');

export function openDb() {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  return db;
}

export function countryDto(row, includeGeometry = false) {
  const country = {
    cca3: row.cca3,
    cca2: row.cca2,
    name: row.name,
    officialName: row.official_name,
    capital: row.capital,
    capitalLat: row.capital_lat,
    capitalLng: row.capital_lng,
    lat: row.lat,
    lng: row.lng,
    continent: row.continent,
    subregion: row.subregion,
    population: row.population,
    area: row.area,
    independent: Boolean(row.independent),
    flag: row.flag,
    details: row.details ? JSON.parse(row.details) : null
  };

  if (includeGeometry) {
    country.geometry = row.geometry ? JSON.parse(row.geometry) : null;
  }

  return country;
}

export function waterDto(row) {
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    lat: row.lat,
    lng: row.lng,
    areaKm2: row.area_km2,
    summary: row.summary
  };
}

export function continentDto(row) {
  return {
    name: row.name,
    lat: row.lat,
    lng: row.lng,
    summary: row.summary
  };
}

export function placeDto(row) {
  return {
    id: row.id,
    name: row.name,
    lat: row.lat,
    lng: row.lng,
    note: row.note,
    createdAt: row.created_at
  };
}
