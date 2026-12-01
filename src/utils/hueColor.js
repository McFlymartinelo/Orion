/**
 * Conversions des états Hue (xy, hue/sat, ct) en RGB 0-1.
 * Les sorties sont normalisées (canal max = 1) : seule la teinte est gardée,
 * la luminosité reste portée par `brightness` côté store.
 */

const WIDE_RGB_D65 = [
  [1.656492, -0.354851, -0.255038],
  [-0.707196, 1.655397, 0.036152],
  [0.051713, -0.121364, 1.011530],
];

function gammaSrgb(c) {
  const v = Math.max(0, c);
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
}

/** RGB linéaire → sRGB, canal max ramené à 1 pour garder la teinte. */
function versSrgb(lineaire) {
  const max = Math.max(...lineaire.map((c) => Math.max(0, c)));
  if (max <= 0) return [0, 0, 0];
  return lineaire.map((c) => gammaSrgb(Math.max(0, c) / max));
}

/** CIE xy + bri (1-254) → RGB 0-1 (espace Wide RGB D65, comme la doc Philips). */
export function xyToRgb(x, y, bri = 254) {
  const Y = Math.max(0.01, bri / 254);
  const yy = Math.max(y, 0.0001);
  const X = (Y / yy) * x;
  const Z = (Y / yy) * Math.max(0, 1 - x - y);
  return versSrgb(WIDE_RGB_D65.map(([a, b, c]) => a * X + b * Y + c * Z));
}

/** Hue (0-65535) + Sat (0-254) → RGB 0-1, à luminosité pleine. */
export function hsToRgb(hue, sat) {
  const h = (hue / 65535) * 360;
  const c = sat / 254;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = 1 - c;
  let rgb;
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return rgb.map((v) => v + m);
}

/** Kelvin → RGB 0-1 (approximation corps noir, Tanner Helland). */
export function kelvinToRgb(kelvin) {
  const t = Math.min(40000, Math.max(1000, kelvin)) / 100;
  let r;
  let g;
  let b;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }
  return [r, g, b].map((v) => Math.min(255, Math.max(0, v)) / 255);
}

/** Mired (ct Hue 153-500) → RGB 0-1. */
export function ctToRgb(ct) {
  return kelvinToRgb(1_000_000 / ct);
}

export function rgbToHex(rgb) {
  return `#${rgb
    .map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0'))
    .join('')}`;
}

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}

/** Kelvin → #rrggbb, ou null si pas de température. */
export function kelvinToHex(kelvin) {
  if (!kelvin) return null;
  return rgbToHex(kelvinToRgb(kelvin));
}
