/** Couleurs de secours si un appareil n'a pas de couleur propre. */
export const PLUG_FALLBACK_COLORS = [
  '#38bdf8',
  '#a78bfa',
  '#84cc16',
  '#fbbf24',
  '#f472b6',
  '#34d399',
];
/** Couleur de repli quand l'agrégat n'a pas de détail par prise. */
export const TOTAL_COLOR = '#d9a441';

/**
 * Adoucit une couleur d'appareil pour le graphique : on conserve sa teinte
 * (donc l'identification de la prise) mais on borne saturation et luminosité,
 * afin d'éviter les tons fluo sur le fond sombre.
 * @param {string} hex Couleur #rrggbb de l'appareil.
 * @param {number} [saturation] Saturation cible (0–1).
 * @param {number} [lightness] Luminosité cible (0–1).
 * @returns {string} Couleur CSS `rgb(...)`.
 */
export function softenColor(hex, saturation = 0.5, lightness = 0.62) {
  const match = /^#([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!match) return hex;
  const value = parseInt(match[1], 16);
  const r = ((value >> 16) & 0xff) / 255;
  const g = ((value >> 8) & 0xff) / 255;
  const b = (value & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;
  if (delta) {
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lightness - c / 2;
  let channels;
  if (hue < 60) channels = [c, x, 0];
  else if (hue < 120) channels = [x, c, 0];
  else if (hue < 180) channels = [0, c, x];
  else if (hue < 240) channels = [0, x, c];
  else if (hue < 300) channels = [x, 0, c];
  else channels = [c, 0, x];
  const to255 = (channel) => Math.round((channel + m) * 255);
  return `rgb(${to255(channels[0])}, ${to255(channels[1])}, ${to255(channels[2])})`;
}

/**
 * Associe chaque prise à sa couleur adoucie (ou une couleur de secours).
 * @param {Array<{ id: string, color?: string }>} allPlugs Prises et charges fixes.
 * @returns {Map<string, string>} Couleur par identifiant de prise.
 */
export function buildPlugColors(allPlugs) {
  return new Map(
    allPlugs.map((plug, index) => [
      plug.id,
      softenColor(plug.color || PLUG_FALLBACK_COLORS[index % PLUG_FALLBACK_COLORS.length]),
    ])
  );
}

/**
 * Couleur d'une prise, ou couleur de repli de l'agrégat.
 * @param {Map<string, string>} plugColors Couleurs par prise.
 * @param {string} id Identifiant de prise.
 * @returns {string} Couleur CSS.
 */
export function colorForPlug(plugColors, id) {
  return plugColors.get(id) ?? TOTAL_COLOR;
}

/**
 * Dégradé conique représentant toutes les prises (pastille de l'option « Toutes les prises »).
 * @param {Array<{ id: string }>} allPlugs Prises et charges fixes.
 * @param {(id: string) => string} colorFor Résolveur de couleur par prise.
 * @returns {string} Dégradé CSS `conic-gradient(...)` ou couleur de repli.
 */
export function buildAllColorsGradient(allPlugs, colorFor) {
  return allPlugs.length
    ? `conic-gradient(${allPlugs
        .map((plug, index) => {
          const from = (index / allPlugs.length) * 100;
          const to = ((index + 1) / allPlugs.length) * 100;
          return `${colorFor(plug.id)} ${from}% ${to}%`;
        })
        .join(', ')})`
    : TOTAL_COLOR;
}
