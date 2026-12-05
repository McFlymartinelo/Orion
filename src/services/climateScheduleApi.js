const ENDPOINT = '/api/climate/schedule';

async function request(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json;
}

/** Programme de climat persisté côté serveur (fonctionne tablette éteinte). */
export function fetchClimateProgram() {
  return request('GET', ENDPOINT);
}

/** Enregistre et active le programme côté serveur. */
export function saveClimateProgram(program) {
  return request('PUT', ENDPOINT, program);
}

/** Active ou désactive le programme serveur sans effacer les événements. */
export function setClimateProgramEnabled(enabled) {
  return request('POST', `${ENDPOINT}/enabled`, { enabled });
}
