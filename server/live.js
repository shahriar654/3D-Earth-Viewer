const USER_AGENT = '3D-Earth-Viewer/1.0 (https://github.com/shahriar654/3D-Earth-Viewer)';
const WEATHER_TTL_MS = 10 * 60 * 1000;
const SUMMARY_TTL_MS = 6 * 60 * 60 * 1000;
const CONFLICTS_TTL_MS = 6 * 60 * 60 * 1000;

const weatherCache = new Map();
const summaryCache = new Map();
let conflictsCache = null;

const WMO_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Freezing drizzle',
  57: 'Heavy freezing drizzle',
  61: 'Light rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Freezing rain',
  67: 'Heavy freezing rain',
  71: 'Light snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Light showers',
  81: 'Moderate showers',
  82: 'Violent showers',
  85: 'Snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Severe thunderstorm with hail'
};

const CONFLICT_NAME_ALIASES = {
  'democratic republic of the congo': 'COD',
  'dr congo': 'COD',
  'republic of the congo': 'COG',
  'congo': 'COG',
  'russia': 'RUS',
  'ukraine': 'UKR',
  'palestine': 'PSE',
  'state of palestine': 'PSE',
  'gaza strip': 'PSE',
  'west bank': 'PSE',
  'israel': 'ISR',
  'syria': 'SYR',
  'yemen': 'YEM',
  'sudan': 'SDN',
  'south sudan': 'SSD',
  'myanmar': 'MMR',
  'burma': 'MMR',
  'iran': 'IRN',
  'iraq': 'IRQ',
  'lebanon': 'LBN',
  'afghanistan': 'AFG',
  'somalia': 'SOM',
  'ethiopia': 'ETH',
  'nigeria': 'NGA',
  'mali': 'MLI',
  'burkina faso': 'BFA',
  'niger': 'NER',
  'chad': 'TCD',
  'cameroon': 'CMR',
  'central african republic': 'CAF',
  'mozambique': 'MOZ',
  'libya': 'LBY',
  'mexico': 'MEX',
  'colombia': 'COL',
  'haiti': 'HTI',
  'ecuador': 'ECU',
  'pakistan': 'PAK',
  'india': 'IND',
  'philippines': 'PHL',
  'turkey': 'TUR',
  'turkiye': 'TUR',
  'united states': 'USA',
  'united kingdom': 'GBR',
  'ivory coast': 'CIV',
  'cote divoire': 'CIV',
  'north korea': 'PRK',
  'south korea': 'KOR',
  'taiwan': 'TWN',
  'kosovo': 'UNK',
  'somaliland': 'SOM',
  'sahrawi republic': 'ESH',
  'sahrawi arab democratic republic': 'ESH',
  'western sahara': 'ESH'
};

function fold(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

async function fetchJson(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchWeather(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < WEATHER_TTL_MS) {
    return cached.data;
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m' +
    '&timezone=auto';
  const json = await fetchJson(url);
  const current = json.current;
  if (!current) return null;

  const data = {
    temperatureC: current.temperature_2m,
    feelsLikeC: current.apparent_temperature,
    humidity: current.relative_humidity_2m,
    windKmh: current.wind_speed_10m,
    isDay: Boolean(current.is_day),
    weatherCode: current.weather_code,
    condition: WMO_CODES[current.weather_code] || 'Unknown',
    localTime: current.time,
    timezone: json.timezone || 'UTC',
    fetchedAt: new Date().toISOString()
  };

  weatherCache.set(key, { fetchedAt: Date.now(), data });
  return data;
}

export async function fetchWikipediaSummary(countryName) {
  if (!countryName) return null;
  const key = fold(countryName);
  const cached = summaryCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < SUMMARY_TTL_MS) {
    return cached.data;
  }

  const slug = encodeURIComponent(countryName.replace(/\s+/g, '_'));
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`;
  const json = await fetchJson(url);

  const data = {
    title: json.title || countryName,
    description: json.description || null,
    extract: json.extract || null,
    thumbnail: json.thumbnail?.source || null,
    url: json.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${slug}`,
    fetchedAt: new Date().toISOString()
  };

  summaryCache.set(key, { fetchedAt: Date.now(), data });
  return data;
}

function cleanWikiText(raw) {
  return String(raw ?? '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/''+/g, '')
    .replace(/^\*+\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractLocationNames(cell) {
  const names = new Set();
  const flagRegex = /\{\{(?:flag|flagcountry|flagicon|flagu|flagdeco)\|([^|}]+)/gi;
  let match;
  while ((match = flagRegex.exec(cell)) !== null) {
    names.add(match[1].trim());
  }
  const linkRegex = /\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/g;
  while ((match = linkRegex.exec(cell)) !== null) {
    const candidate = (match[2] || match[1]).trim();
    if (candidate && !candidate.includes(':')) {
      names.add(candidate);
    }
  }
  return Array.from(names);
}

function parseConflictsWikitext(wikitext, countryLookup) {
  const tiers = [
    { heading: 'Major wars', severity: 'major_war', label: 'Major War', rank: 4 },
    { heading: 'Minor wars', severity: 'minor_war', label: 'Minor War', rank: 3 },
    { heading: 'Conflicts', severity: 'conflict', label: 'Armed Conflict', rank: 2 },
    { heading: 'Skirmishes', severity: 'skirmish', label: 'Skirmishes / Clashes', rank: 1 }
  ];

  const byCountry = {};
  const sections = wikitext.split(/\n===\s*/);

  for (const section of sections) {
    const firstLine = section.split('\n')[0] || '';
    const tier = tiers.find((t) => firstLine.startsWith(t.heading));
    if (!tier) continue;

    const tableStart = section.indexOf('{|');
    const tableEnd = section.indexOf('\n|}');
    if (tableStart === -1 || tableEnd === -1) continue;

    const tableBody = section.slice(tableStart, tableEnd);
    const rows = tableBody.split(/\n\|-\s*\n/).slice(2);

    for (const row of rows) {
      const cells = row.split(/\n\|\s*/);
      if (cells.length < 4) continue;

      const startYearMatch = (cells[0] || '').match(/\b(19\d{2}|20\d{2})\b/);
      const startYear = startYearMatch ? Number(startYearMatch[1]) : null;

      const conflictLines = (cells[1] || '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\{\{\s*tree list(?:\/end)?\s*\}\}/gi, '')
        .split('\n')
        .map((line) => cleanWikiText(line.replace(/^\s*\|+\s*/, '')))
        .filter((line) => line && !/^[|!]+$/.test(line));
      const conflictTitle = conflictLines[0] || '';
      if (!conflictTitle) continue;

      const locationNames = extractLocationNames(cells[3] || '');
      const matchedCca3 = new Set();

      for (const rawName of locationNames) {
        const folded = fold(rawName);
        const cca3 = CONFLICT_NAME_ALIASES[folded] || countryLookup.get(folded);
        if (cca3) matchedCca3.add(cca3);
      }

      for (const cca3 of matchedCca3) {
        if (!byCountry[cca3]) {
          byCountry[cca3] = {
            severity: tier.severity,
            severityLabel: tier.label,
            rank: tier.rank,
            conflicts: []
          };
        }
        if (tier.rank > byCountry[cca3].rank) {
          byCountry[cca3].severity = tier.severity;
          byCountry[cca3].severityLabel = tier.label;
          byCountry[cca3].rank = tier.rank;
        }
        const alreadyAdded = byCountry[cca3].conflicts.some((c) => c.name === conflictTitle);
        if (!alreadyAdded) {
          byCountry[cca3].conflicts.push({
            name: conflictTitle,
            startYear,
            severity: tier.severity,
            severityLabel: tier.label
          });
        }
      }
    }
  }

  return byCountry;
}

export async function fetchOngoingConflicts(countries) {
  if (conflictsCache && Date.now() - conflictsCache.fetchedAt < CONFLICTS_TTL_MS) {
    return conflictsCache.data;
  }

  const countryLookup = new Map();
  for (const c of countries) {
    countryLookup.set(fold(c.name), c.cca3);
    if (c.officialName) countryLookup.set(fold(c.officialName), c.cca3);
  }

  const url =
    'https://en.wikipedia.org/w/api.php?action=parse&page=List_of_ongoing_armed_conflicts&prop=wikitext&format=json&formatversion=2';
  const json = await fetchJson(url, 12000);
  const wikitext = json?.parse?.wikitext || '';
  const byCountry = parseConflictsWikitext(wikitext, countryLookup);

  const data = {
    sourceUrl: 'https://en.wikipedia.org/wiki/List_of_ongoing_armed_conflicts',
    updatedAt: new Date().toISOString(),
    byCountry
  };

  conflictsCache = { fetchedAt: Date.now(), data };
  return data;
}

export async function getCountryLiveInfo(country, allCountries) {
  const lat = country.capitalLat ?? country.lat;
  const lng = country.capitalLng ?? country.lng;

  const [weatherRes, summaryRes, conflictsRes] = await Promise.allSettled([
    fetchWeather(lat, lng),
    fetchWikipediaSummary(country.name),
    fetchOngoingConflicts(allCountries)
  ]);

  const conflictData = conflictsRes.status === 'fulfilled' ? conflictsRes.value : null;
  const countryConflict = conflictData?.byCountry?.[country.cca3] || null;

  return {
    cca3: country.cca3,
    weather: weatherRes.status === 'fulfilled' ? weatherRes.value : null,
    summary: summaryRes.status === 'fulfilled' ? summaryRes.value : null,
    warStatus: conflictData
      ? {
          inConflict: Boolean(countryConflict),
          severity: countryConflict?.severity || 'none',
          severityLabel: countryConflict?.severityLabel || 'No active war reported',
          conflicts: countryConflict?.conflicts || [],
          sourceUrl: conflictData.sourceUrl,
          updatedAt: conflictData.updatedAt
        }
      : null,
    updatedAt: new Date().toISOString()
  };
}
