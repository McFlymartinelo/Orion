import { ELECTRICITY_PRICE_PER_KWH } from '../data/energy';

/** Nombre à la française. @param {number} v @param {number} [decimales] */
export const nombre = (v, decimales = 0) =>
  v.toLocaleString('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

/** Coût d'une énergie. @param {number|null} kwh */
export const euros = (kwh) => (kwh == null ? '–' : `${nombre(kwh * ELECTRICITY_PRICE_PER_KWH, 2)} €`);

/** @param {number|null} kwh */
export const kwhTexte = (kwh) =>
  kwh == null ? '–' : `${nombre(kwh, kwh >= 100 ? 0 : kwh >= 10 ? 1 : 2)} kWh`;

/** @param {number} w */
export const watts = (w) => `${nombre(w, w < 10 && Math.round(w * 10) % 10 ? 1 : 0)} W`;

/** « 21:00 » → « 21 h », « 18:30 » → « 18 h 30 ». @param {string} at */
export const heure = (at) => {
  const [h, m] = at.split(':');
  return `${Number(h)} h${m === '00' ? '' : ` ${m}`}`;
};

/** Décimales utiles pour écrire des graduations. @param {number} pas */
export const decimalesDe = (pas) => [0, 1, 2].find((n) => Math.abs((pas * 10 ** n) % 1) < 1e-6) ?? 2;

/** Clé locale d'un jour : 2026-12-23. @param {Date} d */
export const cleJour = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Minuit du jour donné. @param {Date|number} d */
export const minuit = (d) => new Date(d).setHours(0, 0, 0, 0);

/**
 * Graduations rondes couvrant un intervalle.
 * @param {number} min @param {number} max @param {number} [nombreVise]
 * @returns {{min: number, max: number, pas: number, valeurs: number[]}}
 */
export function graduer(min, max, nombreVise = 4) {
  const brut = Math.max(max - min, 1e-6) / nombreVise;
  const base = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((k) => k * base).find((p) => p >= brut * 0.999);
  const bas = Math.floor(min / pas + 1e-9) * pas;
  const haut = Math.ceil(max / pas - 1e-9) * pas;
  const valeurs = [];
  for (let v = bas; v <= haut + pas / 2; v += pas) valeurs.push(Math.round(v * 1000) / 1000);
  return { min: bas, max: haut, pas, valeurs };
}
