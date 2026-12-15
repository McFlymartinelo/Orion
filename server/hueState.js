// Conversion d'un patch Orion en état Hue (miroir serveur de `buildHueState`
// de src/services/hueApi.js, sans dépendance au code navigateur).

const pctToBri = (pct) => Math.round(Math.max(1, Math.min(254, pct * 2.54)));
const kelvinToMired = (k) => Math.round(Math.max(153, Math.min(500, 1_000_000 / k)));

function hexToHueSatBri(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return {
    hue: Math.round(h * 65535),
    sat: max === 0 ? 0 : Math.round((d / max) * 254),
    bri: Math.round(max * 254),
  };
}

/**
 * Construit le payload Hue à partir d'un patch Orion. Retourne null si aucune
 * propriété Hue n'est concernée.
 * @param {Object} patch
 * @returns {Object|null}
 */
export function buildHueState(patch = {}) {
  const state = {};
  if ('on' in patch) state.on = patch.on;
  if ('brightness' in patch) state.bri = pctToBri(patch.brightness);
  if (patch.color && !patch.kelvin) {
    Object.assign(state, hexToHueSatBri(patch.color));
  } else if (patch.kelvin) {
    state.ct = kelvinToMired(patch.kelvin);
    state.sat = 0;
  }
  return Object.keys(state).length ? state : null;
}
