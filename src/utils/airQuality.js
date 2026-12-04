import { formatTemp } from './format';

/**
 * Seuils de la charte Air (ppm CO₂).
 * @type {{ good: number, fair: number, poor: number }}
 */
export const CO2_THRESHOLDS = { good: 800, fair: 1000, poor: 1400 };

const CO2_LEVELS = {
  good: { id: 'good', label: 'Air bon', color: '#4ade80' },
  fair: { id: 'fair', label: 'Air correct', color: '#facc15' },
  poor: { id: 'poor', label: 'À aérer', color: '#fb923c' },
  bad: { id: 'bad', label: 'Air vicié', color: '#f43f5e' },
};

const NUMBER = (value) => {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/**
 * Niveau de qualité de l'air à partir du CO₂ mesuré.
 * @param {number|null|undefined} ppm
 * @returns {{ id: 'good'|'fair'|'poor'|'bad', label: string, color: string }|null}
 */
export function co2Level(ppm) {
  const value = NUMBER(ppm);
  if (value == null) return null;
  if (value < CO2_THRESHOLDS.good) return { ...CO2_LEVELS.good };
  if (value < CO2_THRESHOLDS.fair) return { ...CO2_LEVELS.fair };
  if (value <= CO2_THRESHOLDS.poor) return { ...CO2_LEVELS.poor };
  return { ...CO2_LEVELS.bad };
}

/**
 * Confort d'humidité intérieure : confort entre 40 et 60 %, sec en dessous,
 * humide au-dessus.
 * @param {number|null|undefined} pct
 * @returns {{ id: 'dry'|'comfort'|'humid', label: string, color: string }|null}
 */
export function humidityLevel(pct) {
  const value = NUMBER(pct);
  if (value == null) return null;
  if (value < 40) return { id: 'dry', label: 'sec', color: '#fb923c' };
  if (value > 60) return { id: 'humid', label: 'humide', color: '#fb923c' };
  return { id: 'comfort', label: 'confort', color: '#4ade80' };
}

/**
 * Ambiance sonore à partir du bruit mesuré.
 * @param {number|null|undefined} db
 * @returns {{ id: 'calm'|'lively'|'noisy', label: string, color: string }|null}
 */
export function noiseLevel(db) {
  const value = NUMBER(db);
  if (value == null) return null;
  if (value < 45) return { id: 'calm', label: 'Calme', color: '#4ade80' };
  if (value <= 60) return { id: 'lively', label: 'Animé', color: '#facc15' };
  return { id: 'noisy', label: 'Bruyant', color: '#fb923c' };
}

/**
 * Flèche de tendance Netatmo (`up` / `down` / `stable`).
 * @param {'up'|'down'|'stable'|null|undefined} trend
 * @returns {'↗'|'↘'|'→'}
 */
export function trendArrow(trend) {
  if (trend === 'up') return '↗';
  if (trend === 'down') return '↘';
  return '→';
}

/**
 * Libellé français d'une tendance.
 * @param {'up'|'down'|'stable'|null|undefined} trend
 * @returns {'en hausse'|'en baisse'|'stable'}
 */
export function trendLabel(trend) {
  if (trend === 'up') return 'en hausse';
  if (trend === 'down') return 'en baisse';
  return 'stable';
}

/**
 * Flèche et libellé en une seule lecture, pratique pour les composants.
 * @param {'up'|'down'|'stable'|null|undefined} trend
 * @returns {{ arrow: '↗'|'↘'|'→', label: string }}
 */
export function trendInfo(trend) {
  return { arrow: trendArrow(trend), label: trendLabel(trend) };
}

/**
 * Température française à une décimale (« 21,4° »). Réutilise le formateur
 * partagé pour ne pas dupliquer la virgule décimale.
 * @param {number|null|undefined} value
 * @returns {string}
 */
export function formatTempFr(value) {
  return formatTemp(value);
}

/**
 * Pourcentage français avec espace insécable avant « % ».
 * @param {number|null|undefined} value
 * @param {number} [decimals=0]
 * @returns {string}
 */
export function formatPctFr(value, decimals = 0) {
  const n = NUMBER(value);
  if (n == null) return '';
  return `${n.toFixed(decimals).replace('.', ',')}\u00A0%`;
}

/**
 * Position d'une valeur CO₂ sur l'échelle 0–2 000 ppm (mini-barre / jauge).
 * @param {number|null|undefined} ppm
 * @returns {number} Ratio borné entre 0 et 1.
 */
export function co2Ratio(ppm) {
  const value = NUMBER(ppm);
  if (value == null) return 0;
  return Math.min(1, Math.max(0, value / 2000));
}
