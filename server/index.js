import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express from 'express';
import { getBangladeshAdminData } from './bangladesh.js';
import { continentDto, countryDto, openDb, placeDto, waterDto } from './db.js';
import { fetchOngoingConflicts, getCountryLiveInfo } from './live.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const port = Number(process.env.PORT || 3001);
const db = openDb();

const countryCount = db.prepare('SELECT COUNT(*) AS count FROM countries').get();
if (!countryCount?.count) {
  db.close();
  throw new Error('The geography database is empty. Run npm run seed first.');
}

function fold(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
}

function readBodyNumber(value, name) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    const error = new Error(`${name} must be a number.`);
    error.status = 400;
    throw error;
  }
  return number;
}

const app = express();
app.use(compression());
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/bangladesh/admin', (_req, res, next) => {
  try {
    res.set('Cache-Control', 'public, max-age=86400');
    res.json(getBangladeshAdminData());
  } catch (error) {
    next(error);
  }
});

app.get('/api/stats', (_req, res) => {
  const countries = db.prepare(`
    SELECT
      COUNT(*) AS countries,
      SUM(CASE WHEN geometry IS NOT NULL THEN 1 ELSE 0 END) AS withBorders,
      SUM(CASE WHEN capital_lat IS NOT NULL THEN 1 ELSE 0 END) AS withCapitals
    FROM countries
  `).get();
  const waters = db.prepare(`
    SELECT
      SUM(CASE WHEN kind = 'ocean' THEN 1 ELSE 0 END) AS oceans,
      SUM(CASE WHEN kind = 'sea' THEN 1 ELSE 0 END) AS seas
    FROM waters
  `).get();
  const places = db.prepare('SELECT COUNT(*) AS places FROM places').get();
  res.json({
    countries: countries.countries,
    withBorders: countries.withBorders,
    withCapitals: countries.withCapitals,
    oceans: waters.oceans,
    seas: waters.seas,
    continents: db.prepare('SELECT COUNT(*) AS count FROM continents').get().count,
    places: places.places
  });
});

app.get('/api/continents', (_req, res) => {
  const rows = db.prepare('SELECT * FROM continents ORDER BY name').all();
  res.json(rows.map(continentDto));
});

app.get('/api/waters', (req, res) => {
  const kind = req.query.kind;
  const rows = kind
    ? db.prepare('SELECT * FROM waters WHERE kind = ? ORDER BY kind, name').all(kind)
    : db.prepare('SELECT * FROM waters ORDER BY kind DESC, name').all();
  res.json(rows.map(waterDto));
});

app.get('/api/countries', (req, res) => {
  const filters = [];
  const params = [];
  if (req.query.continent) {
    filters.push('continent = ?');
    params.push(String(req.query.continent));
  }
  if (req.query.q) {
    filters.push('search_text LIKE ?');
    params.push(`%${fold(req.query.q)}%`);
  }
  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const rows = db.prepare(`
    SELECT * FROM countries
    ${where}
    ORDER BY name
  `).all(...params);
  res.json(rows.map((row) => countryDto(row)));
});

app.get('/api/countries/:cca3', (req, res) => {
  const row = db.prepare('SELECT * FROM countries WHERE cca3 = ?').get(req.params.cca3.toUpperCase());
  if (!row) {
    res.status(404).json({ error: 'Country not found.' });
    return;
  }
  res.json(countryDto(row, true));
});

app.get('/api/countries/:cca3/live', async (req, res, next) => {
  try {
    const row = db.prepare('SELECT * FROM countries WHERE cca3 = ?').get(req.params.cca3.toUpperCase());
    if (!row) {
      res.status(404).json({ error: 'Country not found.' });
      return;
    }
    const allCountries = db.prepare('SELECT cca3, name, official_name FROM countries').all().map((c) => ({
      cca3: c.cca3,
      name: c.name,
      officialName: c.official_name
    }));
    const live = await getCountryLiveInfo(countryDto(row), allCountries);
    res.json(live);
  } catch (error) {
    next(error);
  }
});

app.get('/api/conflicts', async (_req, res, next) => {
  try {
    const allCountries = db.prepare('SELECT cca3, name, official_name FROM countries').all().map((c) => ({
      cca3: c.cca3,
      name: c.name,
      officialName: c.official_name
    }));
    const conflicts = await fetchOngoingConflicts(allCountries);
    res.json(conflicts);
  } catch (error) {
    next(error);
  }
});

app.get('/api/places', (_req, res) => {
  const rows = db.prepare('SELECT * FROM places ORDER BY created_at DESC, id DESC').all();
  res.json(rows.map(placeDto));
});

app.post('/api/places', (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const note = String(req.body?.note ?? '').trim();
  if (!name || name.length > 80) {
    res.status(400).json({ error: 'Give the place a name of 1 to 80 characters.' });
    return;
  }
  if (note.length > 280) {
    res.status(400).json({ error: 'Notes can be at most 280 characters.' });
    return;
  }
  const lat = readBodyNumber(req.body?.lat, 'Latitude');
  const lng = readBodyNumber(req.body?.lng, 'Longitude');
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: 'Latitude must be between -90 and 90, and longitude between -180 and 180.' });
    return;
  }

  const createdAt = new Date().toISOString();
  const result = db.prepare(`
    INSERT INTO places (name, lat, lng, note, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(name, lat, lng, note || null, createdAt);
  const row = db.prepare('SELECT * FROM places WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json(placeDto(row));
});

app.delete('/api/places/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Place id is not valid.' });
    return;
  }
  const result = db.prepare('DELETE FROM places WHERE id = ?').run(id);
  if (!result.changes) {
    res.status(404).json({ error: 'Place not found.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/search', (req, res) => {
  const query = fold(req.query.q).trim();
  if (query.length < 1) {
    res.json([]);
    return;
  }
  const like = `%${query}%`;
  const countries = db.prepare(`
    SELECT * FROM countries
    WHERE search_text LIKE ?
    ORDER BY CASE WHEN search_text LIKE ? THEN 0 ELSE 1 END, name
    LIMIT 8
  `).all(like, `${query}%`);
  const waters = db.prepare(`
    SELECT * FROM waters
    WHERE lower(name) LIKE ?
    ORDER BY name
    LIMIT 5
  `).all(like);
  const continents = db.prepare(`
    SELECT * FROM continents
    WHERE lower(name) LIKE ?
    ORDER BY name
    LIMIT 4
  `).all(like);
  const places = db.prepare(`
    SELECT * FROM places
    WHERE lower(name) LIKE ? OR lower(coalesce(note, '')) LIKE ?
    ORDER BY name
    LIMIT 5
  `).all(like, like);

  const results = [
    ...countries.map((row) => ({
      type: 'country',
      id: row.cca3,
      cca3: row.cca3,
      title: row.name,
      subtitle: [row.capital, row.continent].filter(Boolean).join(' · '),
      lat: row.capital_lat ?? row.lat,
      lng: row.capital_lng ?? row.lng,
      flag: row.flag
    })),
    ...waters.map((row) => ({
      type: 'water',
      id: String(row.id),
      title: row.name,
      subtitle: row.kind === 'ocean' ? 'Ocean' : 'Sea',
      lat: row.lat,
      lng: row.lng
    })),
    ...continents.map((row) => ({
      type: 'continent',
      id: row.name,
      title: row.name,
      subtitle: 'Continent',
      lat: row.lat,
      lng: row.lng
    })),
    ...places.map((row) => ({
      type: 'place',
      id: String(row.id),
      title: row.name,
      subtitle: row.note || 'Saved place',
      lat: row.lat,
      lng: row.lng
    }))
  ];

  res.json(results.slice(0, 12));
});

app.get('/api/globe', (_req, res) => {
  const countries = db.prepare('SELECT * FROM countries ORDER BY name').all().map((row) => countryDto(row, true));
  const waters = db.prepare('SELECT * FROM waters ORDER BY name').all().map(waterDto);
  const continents = db.prepare('SELECT * FROM continents ORDER BY name').all().map(continentDto);
  const places = db.prepare('SELECT * FROM places ORDER BY created_at DESC').all().map(placeDto);
  res.json({ countries, waters, continents, places });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use(express.static(distDir));
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api')) {
    next();
    return;
  }
  res.sendFile(path.join(distDir, 'index.html'), (error) => {
    if (error) next();
  });
});

app.use((error, _req, res, _next) => {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server.' : error.message });
});

app.listen(port, '127.0.0.1', () => {
  console.log(`Earth Viewer API ready at http://127.0.0.1:${port}`);
});
