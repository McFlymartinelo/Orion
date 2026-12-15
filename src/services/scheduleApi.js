// Service frontend des programmations serveur (/api/schedules).

const TIMEOUT_MS = 8000;

async function request(method, path, body) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(path, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
    return json;
  } finally {
    clearTimeout(t);
  }
}

/** Liste des programmations connues du serveur. */
export function fetchServerSchedules() {
  return request('GET', '/api/schedules');
}

/** Remplace la liste des programmations côté serveur. */
export function saveServerSchedules(schedules) {
  return request('PUT', '/api/schedules', { schedules });
}
