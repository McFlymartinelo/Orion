// Service frontend Philips TV (jointSPACE via le proxy Express).
// Toutes les requêtes passent par /api/tv/* : les identifiants restent serveur.

// La TV peut mettre plusieurs secondes à répondre en veille / au réveil.
const TIMEOUT_MS = 15000;

async function request(method, path, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const init = { method, signal: ctrl.signal };
    if (body !== undefined) {
      init.headers = { 'Content-Type': 'application/json' };
      init.body = JSON.stringify(body);
    }
    const res = await fetch(path, init);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const fallback =
        res.status === 502
          ? 'Serveur Orion indisponible (502)'
          : res.status === 503
            ? 'Service TV indisponible (503)'
            : `HTTP ${res.status}`;
      throw new Error(json.error ?? fallback);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

/** État normalisé de la TV (veille, volume, source, Ambilight, capacités). */
export function fetchTvStatus() {
  return request('GET', '/api/tv/status');
}

/** Entrées proposées (TV + HDMI 1-4). */
export function fetchTvSources() {
  return request('GET', '/api/tv/sources');
}

/** Envoie une touche jointSPACE (CursorUp, Confirm, Back, Home…). */
export function sendTvKey(key) {
  return request('POST', '/api/tv/key', { key });
}

/** Envoie du texte au champ actif de la TV. */
export function sendTvText(text) {
  return request('POST', '/api/tv/text', { text });
}

/** Allume (Wake-on-LAN) ou met en veille. */
export function setTvPower(on) {
  return request('PUT', '/api/tv/power', { on });
}

/** Règle le volume (niveau brut) et/ou le mute. */
export function setTvVolume(patch) {
  return request('PUT', '/api/tv/volume', patch);
}

/** Change de source : "tv", "hdmi-1"… */
export function setTvSource(source) {
  return request('PUT', '/api/tv/source', { source });
}

/** Contrôle l'Ambilight : { power?, mode?, color?: {r,g,b} }. */
export function setTvAmbilight(patch) {
  return request('PUT', '/api/tv/ambilight', patch);
}

/** Ouvre une URL dans le navigateur de la TV. */
export function browseTv(url) {
  return request('POST', '/api/tv/browse', { url });
}

/** Déclenche l'affichage du code PIN sur la TV. */
export function requestTvPairing() {
  return request('POST', '/api/tv/pair/request');
}

/** Valide le code PIN affiché sur la TV et enregistre les identifiants. */
export function grantTvPairing(pin) {
  return request('POST', '/api/tv/pair/grant', { pin });
}

/** Annule une demande d'appairage en cours. */
export function cancelTvPairing() {
  return request('DELETE', '/api/tv/pair');
}
