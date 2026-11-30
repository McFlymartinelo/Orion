// Service frontend Midea / clim PortaSplit.
// Toutes les requêtes passent par le proxy Express (/api/midea/*) qui parle en
// TCP direct à la clim sur le LAN ; aucun secret ne descend dans le navigateur.

// La première synchro peut inclure une découverte UDP (jusqu'à 3 essais de 5 s)
// avant que le serveur ne garde la connexion en cache.
const TIMEOUT_MS = 20000;

async function request(method, path, body) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
    return json;
  } finally {
    clearTimeout(t);
  }
}

/** État normalisé : { on, targetTemp, currentTemp, mode, fanSpeed, humidity? }. */
export function fetchMideaStatus() {
  return request('GET', '/api/midea/status');
}

/**
 * Envoie un patch clim au proxy Midea.
 * patch : { on?, targetTemp?, mode?, fanSpeed? }
 */
export function sendMideaControl(patch) {
  return request('PUT', '/api/midea/control', patch);
}

/**
 * Ne garde que les clés pertinentes pour Midea.
 * Renvoie null si le patch ne concerne pas la clim.
 */
export function buildMideaPatch(patch) {
  const out = {};
  if ('on' in patch) out.on = patch.on;
  if ('targetTemp' in patch) out.targetTemp = patch.targetTemp;
  if ('mode' in patch) out.mode = patch.mode;
  if ('fanSpeed' in patch) out.fanSpeed = patch.fanSpeed;
  return Object.keys(out).length ? out : null;
}
