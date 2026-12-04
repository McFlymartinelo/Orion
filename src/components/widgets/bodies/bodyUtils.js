import { formatTemp } from '../../../utils/format';

/**
 * Température formatée (point décimal → virgule française).
 * @param {number|null|undefined} value
 * @returns {string}
 */
export const fmtTemp = (value) => formatTemp(value);

/**
 * Pourcentage arrondi, ou `--` si la mesure est absente.
 * @param {number|null|undefined} value
 * @returns {string}
 */
export const fmtPct = (value) => (value != null ? `${Math.round(value)}%` : '--');

/**
 * Netatmo ne pousse ses mesures que toutes les ~5–10 min.
 * @param {string|null|undefined} iso Date ISO de la dernière mesure.
 * @returns {string}
 */
export function netatmoAge(iso) {
  if (!iso) return 'à jour';
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  return `il y a ${Math.floor(minutes / 60)} h`;
}

/**
 * Nombre de lignes entières visibles dans une hauteur donnée.
 * @param {number} bh Hauteur disponible en px.
 * @param {number} h Hauteur d'une ligne en px.
 * @param {number} gap Espacement entre les lignes en px.
 * @returns {number}
 */
export const rowsFit = (bh, h, gap) => Math.max(1, Math.floor((bh + gap) / (h + gap)));

/**
 * Température ressentie (Steadman simplifiée, comme l'ancien panneau Air & climat).
 * @param {number|null|undefined} tempC
 * @param {number|null|undefined} humidityPct
 * @returns {number|null}
 */
export function feelsLike(tempC, humidityPct) {
  if (tempC == null || humidityPct == null) return null;
  const e = (humidityPct / 100) * 6.105 * Math.exp((17.27 * tempC) / (237.7 + tempC));
  return Math.round((tempC + 0.33 * e - 4) * 10) / 10;
}

/**
 * Indice CO₂ compact (widget Air & climat).
 * @param {number|null|undefined} ppm
 * @returns {{ text: string, tone: string }}
 */
export function co2Label(ppm) {
  if (ppm == null) return { text: '—', tone: 'text-slate-400' };
  if (ppm < 1000) return { text: 'Bon', tone: 'text-emerald-300' };
  if (ppm < 1500) return { text: 'Moyen', tone: 'text-amber-300' };
  return { text: 'Élevé', tone: 'text-rose-300' };
}

/**
 * Indice CO₂ plus détaillé pour le widget Qualité de l’air.
 * @param {number|null|undefined} ppm
 * @returns {{ text: string, tone: string, advice: string }}
 */
export function airQualityLabel(ppm) {
  if (ppm == null) {
    return { text: 'Inconnu', tone: 'text-slate-400', advice: 'Capteur indisponible' };
  }
  if (ppm < 800) return { text: 'Excellent', tone: 'text-emerald-300', advice: 'Air frais' };
  if (ppm < 1000) return { text: 'Bon', tone: 'text-emerald-300', advice: 'Air correct' };
  if (ppm < 1500) return { text: 'Moyen', tone: 'text-amber-300', advice: 'Aérer la pièce' };
  return { text: 'Élevé', tone: 'text-rose-300', advice: 'Aérer maintenant' };
}

/**
 * Ratio borné entre 0 et 1.
 * @param {number} value
 * @returns {number}
 */
export const clampRatio = (value) => Math.min(1, Math.max(0, value));

/**
 * Temps relatif lisible (journal, historique).
 * @param {number} ts Timestamp en ms.
 * @param {number} [now] Timestamp de référence.
 * @returns {string}
 */
export function relativeTime(ts, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - ts) / 60000));
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return `il y a ${Math.floor(hours / 24)} j`;
}
