export const CONTINENTS = [
  {
    name: 'Africa',
    lat: 6,
    lng: 20,
    summary: 'Second-largest continent, straddling the equator, from the Mediterranean to the Cape of Good Hope.'
  },
  {
    name: 'Antarctica',
    lat: -80,
    lng: 20,
    summary: 'The southern polar continent, almost entirely covered by ice, with no permanent population.'
  },
  {
    name: 'Asia',
    lat: 48,
    lng: 90,
    summary: 'Largest continent, from the Mediterranean, the Urals, and the Caucasus across to the Pacific.'
  },
  {
    name: 'Europe',
    lat: 54,
    lng: 15,
    summary: 'Western peninsula of Eurasia, from the Atlantic and the Mediterranean toward the Urals.'
  },
  {
    name: 'North America',
    lat: 48,
    lng: -100,
    summary: 'From the Arctic through Canada and the United States to Mexico, Central America, and the Caribbean.'
  },
  {
    name: 'Oceania',
    lat: -23,
    lng: 140,
    summary: 'Australia, New Zealand, New Guinea, and the island groups of Melanesia, Micronesia, and Polynesia.'
  },
  {
    name: 'South America',
    lat: -16,
    lng: -60,
    summary: 'From the Caribbean coast of Colombia to Cape Horn, with the Andes running down the west.'
  }
];

export const WATERS = [
  {
    kind: 'ocean',
    name: 'Pacific Ocean',
    lat: 0,
    lng: -150,
    areaKm2: 165000000,
    summary: 'Largest ocean. It lies between Asia and Australia to the west and the Americas to the east.'
  },
  {
    kind: 'ocean',
    name: 'Atlantic Ocean',
    lat: 8,
    lng: -30,
    areaKm2: 106000000,
    summary: 'Separates the Americas from Europe and Africa, and meets the Southern Ocean in the south.'
  },
  {
    kind: 'ocean',
    name: 'Indian Ocean',
    lat: -20,
    lng: 80,
    areaKm2: 71000000,
    summary: 'Lies between Africa, Asia, Australia, and the Southern Ocean.'
  },
  {
    kind: 'ocean',
    name: 'Southern Ocean',
    lat: -62,
    lng: 30,
    areaKm2: 22000000,
    summary: 'Encircles Antarctica and is generally taken to begin near 60° south.'
  },
  {
    kind: 'ocean',
    name: 'Arctic Ocean',
    lat: 84,
    lng: 0,
    areaKm2: 15000000,
    summary: 'Smallest and shallowest ocean, centered on the North Pole.'
  },
  { kind: 'sea', name: 'Mediterranean Sea', lat: 36, lng: 18, summary: 'Nearly enclosed sea between Europe, Africa, and Asia, opening to the Atlantic at Gibraltar.' },
  { kind: 'sea', name: 'Caribbean Sea', lat: 14.5, lng: -75, summary: 'Tropical sea of the western Atlantic, bounded by the Greater and Lesser Antilles and Central America.' },
  { kind: 'sea', name: 'Gulf of Mexico', lat: 25, lng: -90, summary: 'Basin of the western Atlantic enclosed by the United States, Mexico, and Cuba.' },
  { kind: 'sea', name: 'Labrador Sea', lat: 58, lng: -55, summary: 'Arm of the North Atlantic between Labrador and Greenland.' },
  { kind: 'sea', name: 'Hudson Bay', lat: 60, lng: -86, summary: 'Large inland sea in northeastern Canada, opening into the Arctic through Hudson Strait.' },
  { kind: 'sea', name: 'Bering Sea', lat: 57, lng: -175, summary: 'Northern Pacific sea between Alaska and Russia, linked to the Arctic by the Bering Strait.' },
  { kind: 'sea', name: 'Norwegian Sea', lat: 68, lng: 2, summary: 'North Atlantic sea off Norway, between the North Sea and the Greenland Sea.' },
  { kind: 'sea', name: 'Barents Sea', lat: 75, lng: 40, summary: 'Shelf sea of the Arctic Ocean north of Norway and northwestern Russia.' },
  { kind: 'sea', name: 'North Sea', lat: 56.5, lng: 3.5, summary: 'Shelf sea between Great Britain, Scandinavia, Germany, the Netherlands, and Belgium.' },
  { kind: 'sea', name: 'Baltic Sea', lat: 58, lng: 20, summary: 'Brackish inland sea of northern Europe, connected to the North Sea by the Danish straits.' },
  { kind: 'sea', name: 'Black Sea', lat: 43.5, lng: 34, summary: 'Inland sea between southeastern Europe and Anatolia, linked to the Mediterranean by the Bosporus.' },
  { kind: 'sea', name: 'Red Sea', lat: 20.5, lng: 38.5, summary: 'Narrow sea between Africa and the Arabian Peninsula, joining the Indian Ocean at the Bab el-Mandeb.' },
  { kind: 'sea', name: 'Persian Gulf', lat: 27, lng: 51.5, summary: 'Shallow gulf of the Indian Ocean between the Arabian Peninsula and Iran.' },
  { kind: 'sea', name: 'Arabian Sea', lat: 15, lng: 64, summary: 'Northwestern part of the Indian Ocean, between the Arabian Peninsula and India.' },
  { kind: 'sea', name: 'Bay of Bengal', lat: 15, lng: 88, summary: 'Northeastern arm of the Indian Ocean, east of India and west of mainland Southeast Asia.' },
  { kind: 'sea', name: 'Andaman Sea', lat: 11, lng: 96, summary: 'Marginal sea of the Indian Ocean southeast of the Bay of Bengal.' },
  { kind: 'sea', name: 'Gulf of Guinea', lat: 2, lng: 2, summary: 'The northeasternmost gulf of the Atlantic, along the coast of West Africa.' },
  { kind: 'sea', name: 'Mozambique Channel', lat: -18, lng: 42, summary: 'Strait of the Indian Ocean between Madagascar and mainland East Africa.' },
  { kind: 'sea', name: 'South China Sea', lat: 13, lng: 115, summary: 'Marginal sea of the western Pacific, enclosed by mainland Asia, Taiwan, the Philippines, and Borneo.' },
  { kind: 'sea', name: 'East China Sea', lat: 28.5, lng: 125, summary: 'Pacific marginal sea between China, the Korean Peninsula, Japan, and the Ryukyu Islands.' },
  { kind: 'sea', name: 'Sea of Japan', lat: 40, lng: 135, summary: 'Marginal sea of the Pacific between the Japanese archipelago, Sakhalin, and the Asian mainland.' },
  { kind: 'sea', name: 'Sea of Okhotsk', lat: 55, lng: 150, summary: 'Pacific marginal sea bounded by the Kamchatka Peninsula, the Kuril Islands, and Hokkaido.' },
  { kind: 'sea', name: 'Philippine Sea', lat: 18, lng: 135, summary: 'Broad western Pacific sea east of the Philippines and south of Japan.' },
  { kind: 'sea', name: 'Coral Sea', lat: -18, lng: 156, summary: 'Southwestern Pacific sea between Australia, New Guinea, the Solomon Islands, and Vanuatu.' },
  { kind: 'sea', name: 'Tasman Sea', lat: -40, lng: 162, summary: 'Sea of the South Pacific between Australia and New Zealand.' },
  { kind: 'sea', name: 'Weddell Sea', lat: -72, lng: -45, summary: 'Southern Ocean embayment east of the Antarctic Peninsula.' }
];

const SUBREGION_CONTINENT = {
  'Northern Africa': 'Africa',
  'Western Africa': 'Africa',
  'Middle Africa': 'Africa',
  'Eastern Africa': 'Africa',
  'Southern Africa': 'Africa',
  'Central Asia': 'Asia',
  'Eastern Asia': 'Asia',
  'South-Eastern Asia': 'Asia',
  'Southern Asia': 'Asia',
  'Western Asia': 'Asia',
  'Eastern Europe': 'Europe',
  'Northern Europe': 'Europe',
  'Southern Europe': 'Europe',
  'Western Europe': 'Europe',
  'Central Europe': 'Europe',
  'Southeast Europe': 'Europe',
  'Caribbean': 'North America',
  'Central America': 'North America',
  'Northern America': 'North America',
  'South America': 'South America',
  'Australia and New Zealand': 'Oceania',
  Melanesia: 'Oceania',
  Micronesia: 'Oceania',
  Polynesia: 'Oceania'
};

export function continentFor(country) {
  if (country.cca3 === 'RUS') return 'Asia';
  if (country.region === 'Antarctic' || country.cca3 === 'ATA') return 'Antarctica';
  if (country.subregion && SUBREGION_CONTINENT[country.subregion]) {
    return SUBREGION_CONTINENT[country.subregion];
  }
  if (country.region === 'Americas') return 'North America';
  if (['Africa', 'Asia', 'Europe', 'Oceania'].includes(country.region)) return country.region;
  return 'Antarctica';
}

export const POPULATION_ALIASES = {
  'DR Congo': 'The Democratic Republic of Congo',
  'Republic of the Congo': 'Congo',
  Czechia: 'Czech Republic',
  'Cape Verde': 'Cabo Verde',
  Micronesia: 'Micronesia, Federated States of',
  Türkiye: 'Turkey',
  'Timor-Leste': 'East Timor',
  'São Tomé and Príncipe': 'Sao Tome and Principe',
  Macau: 'Macao',
  'Vatican City': 'Holy See (Vatican City State)',
  Fiji: 'Fiji Islands',
  'Pitcairn Islands': 'Pitcairn',
  'South Georgia': 'South Georgia and the South Sandwich Islands',
  'United States Virgin Islands': 'Virgin Islands, U.S.',
  'British Virgin Islands': 'Virgin Islands, British',
  'Saint Helena, Ascension and Tristan da Cunha': 'Saint Helena',
  Réunion: 'Reunion',
  Eswatini: 'Eswatini'
};

export const SEARCH_ALIASES = {
  TUR: 'turkey',
  CZE: 'czech republic czechia',
  MKD: 'macedonia',
  SWZ: 'swaziland eswatini',
  CIV: 'ivory coast cote divoire',
  USA: 'america united states usa',
  GBR: 'uk britain england scotland wales',
  KOR: 'south korea korea',
  PRK: 'north korea korea',
  RUS: 'russia russian federation',
  VNM: 'vietnam viet nam',
  LAO: 'laos',
  SYR: 'syria',
  COD: 'drc congo zaire',
  COG: 'congo brazzaville',
  UNK: 'kosovo',
  TZA: 'tanzania',
  BOL: 'bolivia',
  VEN: 'venezuela',
  IRN: 'iran persia',
  NLD: 'holland netherlands',
  ARE: 'uae emirates',
  MMR: 'burma myanmar'
};
