// Service frontend de la sauvegarde serveur de configuration (/api/config).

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

/** Dernier instantané sauvegardé sur le serveur. */
export function fetchStoredConfig() {
  return request('GET', '/api/config');
}

/** Enregistre un instantané de configuration sur le serveur. */
export function saveStoredConfig(config) {
  return request('PUT', '/api/config', { config });
}

/** Efface la sauvegarde serveur. */
export function deleteStoredConfig() {
  return request('DELETE', '/api/config');
}
