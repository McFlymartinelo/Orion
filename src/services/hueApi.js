// Service frontend Philips Hue.
// Toutes les requêtes passent par le proxy Express (/api/hue/*).
// Les conversions de valeurs (brightness %, hex, kelvin → format Hue) sont ici.

import { ctToRgb, hsToRgb, rgbToHex, xyToRgb } from '../utils/hueColor';

const TIMEOUT_MS = 8000;

async function request(method, path, body) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const init = { method, signal: ctrl.signal };
    if (body !== undefined) {
      init.headers = { 'Content-Type': 'application/json' };
      init.body = JSON.stringify(body);
    }
    const res = await fetch(path, init);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error ?? `HTTP ${res.status}`);
    }
    return res.json();
  } finally {
    clearTimeout(t);
  }
}

async function put(path, body) {
  return request('PUT', path, body);
}

/**
 * Contrôle l'état d'un luminaire Hue via le proxy.
 * state : { on?, bri?, hue?, sat?, ct? }
 */
export function setHueLightState(hueId, state) {
  return put(`/api/hue/lights/${hueId}`, state);
}

/** État réel de tous les luminaires du bridge : { "1": { state: { on, bri, … } }, … } */
export function fetchHueLights() {
  return request('GET', '/api/hue/lights');
}

export function fetchHueScenes() {
  return request('GET', '/api/hue/scenes');
}

export function recallHueScene(sceneId) {
  return put(`/api/hue/scenes/${encodeURIComponent(sceneId)}`, {});
}

// ── Conversions ──────────────────────────────────────────────────────────────

/** Pourcentage 0-100 → brightness Hue 1-254 */
export function pctToBri(pct) {
  return Math.round(Math.max(1, Math.min(254, pct * 2.54)));
}

/** Kelvins → Mired (ct Hue 153-500) */
export function kelvinToMired(k) {
  return Math.round(Math.max(153, Math.min(500, 1_000_000 / k)));
}

/**
 * Couleur hexadécimale (#rrggbb) → { hue, sat, bri } au format Hue.
 * hue : 0-65535 / sat : 0-254 / bri : 0-254
 */
export function hexToHueSatBri(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d   = max - min;

  let h = 0;
  if (d > 0) {
    if (max === r)      h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else                h = (r - g) / d + 4;
    h /= 6;
  }

  return {
    hue: Math.round(h * 65535),
    sat: max === 0 ? 0 : Math.round((d / max) * 254),
    bri: Math.round(max * 254),
  };
}

/**
 * Construit le payload Hue à partir d'un patch du store Orion.
 * Renvoie null si aucune propriété Hue n'est concernée.
 */
export function buildHueState(patch) {
  const state = {};

  if ('on' in patch)         state.on  = patch.on;
  if ('brightness' in patch) state.bri = pctToBri(patch.brightness);

  if (patch.color && !patch.kelvin) {
    Object.assign(state, hexToHueSatBri(patch.color));
  } else if (patch.kelvin) {
    state.ct = kelvinToMired(patch.kelvin);
    // En mode CT, désactiver la couleur saturée
    state.sat = 0;
  }

  return Object.keys(state).length ? state : null;
}

/** Brightness Hue 1-254 → pourcentage 0-100 */
export function briToPct(bri) {
  return Math.round(Math.max(0, Math.min(100, (bri / 254) * 100)));
}

/** Mired → kelvins */
export function miredToKelvin(ct) {
  return Math.round(1_000_000 / ct);
}

/** État d'une lampe Hue (bridge) → patch Orion. Le mode suit `colormode` du bridge. */
export function hueLightToPatch(light) {
  const state = light?.state;
  if (!state) return null;
  const patch = {};
  if (state.on != null) patch.on = Boolean(state.on);
  if (state.bri != null) patch.brightness = briToPct(state.bri);

  // Capacité réelle du luminaire, indépendante de la couleur courante : une
  // ampoule couleur réglée en blanc doit garder son sélecteur de couleur.
  const capabilities = light.capabilities?.control ?? {};
  if (Array.isArray(capabilities.colorgamut) || light.type === 'Extended color light') {
    patch.supportsColor = true;
  } else if (light.type === 'Color temperature light' || light.type === 'Dimmable light') {
    patch.supportsColor = false;
  }
  // Blanc réglable : une ampoule « Dimmable » ne sait que varier en intensité.
  if (light.type) {
    patch.supportsKelvin =
      light.type === 'Extended color light' || light.type === 'Color temperature light';
  }

  const mode = state.colormode;
  const enCt = mode === 'ct' && Boolean(state.ct);
  const enXy = !enCt && mode !== 'hs' && state.xy?.length >= 2;
  const enHs = !enCt && !enXy && state.hue != null && state.sat != null;

  if (enCt) {
    patch.kelvin = miredToKelvin(state.ct);
    patch.color = rgbToHex(ctToRgb(state.ct));
  } else if (enXy) {
    patch.color = rgbToHex(xyToRgb(state.xy[0], state.xy[1], state.bri ?? 254));
    patch.kelvin = undefined;
  } else if (enHs) {
    patch.color = rgbToHex(hsToRgb(state.hue, state.sat));
    patch.kelvin = undefined;
  }
  return patch;
}
