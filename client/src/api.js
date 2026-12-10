async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`);
  }
  return data;
}

export function getGlobeData() {
  return request('/api/globe');
}

export function getBangladeshAdmin() {
  return request('/api/bangladesh/admin');
}

export function getStats() {
  return request('/api/stats');
}

export function searchAll(query) {
  return request(`/api/search?q=${encodeURIComponent(query)}`);
}

export function getCountry(cca3) {
  return request(`/api/countries/${encodeURIComponent(cca3)}`);
}

export function getCountryLive(cca3) {
  return request(`/api/countries/${encodeURIComponent(cca3)}/live`);
}

export function getConflicts() {
  return request('/api/conflicts');
}

export function createPlace(payload) {
  return request('/api/places', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function deletePlace(id) {
  return request(`/api/places/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
}
