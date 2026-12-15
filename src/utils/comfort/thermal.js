import { num } from './format';

/**
 * Modèle thermique volontairement simple et transparent.
 *
 * - `heatLossWPerK` : déperdition estimée du logement (W par °C d'écart).
 * - `internalGainW` : apports internes (occupants, appareils) qui réduisent le besoin.
 * - `effectiveCapacityJPerK` : inertie effective pour un préchauffage.
 * - `maxThermalWAt7` / `maxThermalDropWPerK` : puissance thermique de la clim,
 *   qui baisse quand il fait plus froid dehors.
 *
 * Calibration du 06/12/2026 : `heatLossWPerK` passe de 65 à 28 W/K, ajusté
 * sur la consommation réelle de la prise « Clim » (compteur Kasa) et sur le
 * planning réel (2–5 h à 20 °C, 7–8 h 45 à 21 °C, 16 h 30–18 h 15 à 21 °C,
 * 20 h 30–23 h à 20 °C). Sur les 10 jours ouvrés du 23 novembre au 4 décembre
 * 2026 (températures extérieures Open-Meteo de Trappes, 1,1 à 6,9 °C), le
 * meilleur ajustement donne 27–28 W/K avec `internalGainW` fixé à 100 W
 * (RMSE ≈ 0,5 kWh/j, biais ≈ 0) ; on retient 28 W/K.
 *
 * L'historique Netatmo intérieur/extérieur a aussi été utilisé pour tenter de
 * séparer la déperdition des apports internes via la décroissance nocturne.
 * Il donne une constante de temps courte (C ≈ 1,3 MJ/K, UA ≈ 130 W/K,
 * Qint ≈ 1 800 W), mais ne reproduit pas la consommation journalière : le
 * logement reste autour de 20 °C clim coupée. Cela trahit un apport de base
 * important (chauffage individuel de secours, apports internes, inertie du
 * bâtiment) que ce modèle mono-zone ne sait pas isoler. Le logement étant au
 * dernier étage (toiture au-dessus, un seul voisin), sa déperdition physique
 * est probablement plus élevée : les 28 W/K sont une déperdition « effective »
 * qui absorbe ces apports, pas l'enveloppe réelle. Les relances manuelles de
 * la clim, hors planning, expliquent aussi une partie de la variabilité jour
 * à jour. La calibration sur l'énergie journalière reste donc la référence.
 * `internalGainW` reste à 100 W, les autres valeurs sont des ordres de grandeur.
 */
export const DEFAULT_THERMAL = {
  heatLossWPerK: 28,
  internalGainW: 100,
  effectiveCapacityJPerK: 5_000_000,
  maxThermalWAt7: 3300,
  maxThermalDropWPerK: 80,
};

/** Borne une valeur entre un minimum et un maximum. */
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** COP de la clim en chauffage, dégradé par le froid extérieur. */
export function heatCop(outdoorTemp) {
  const outdoor = num(outdoorTemp) ?? 7;
  return clamp(3.3 - 0.1 * (7 - outdoor), 1.4, 3.6);
}

/** COP de la clim en froid. */
export function coolCop(outdoorTemp) {
  const outdoor = num(outdoorTemp) ?? 30;
  return clamp(2.9 + 0.04 * (outdoor - 30), 1.8, 3.4);
}

/** Puissance thermique maximale de la clim en chauffage (W). */
export function maxHeatThermalW(outdoorTemp, thermal = DEFAULT_THERMAL) {
  const outdoor = num(outdoorTemp) ?? 7;
  return clamp(
    thermal.maxThermalWAt7 - thermal.maxThermalDropWPerK * (7 - outdoor),
    1600,
    3800
  );
}

/** Puissance thermique maximale de la clim en froid (W). */
export function maxCoolThermalW(outdoorTemp) {
  const outdoor = num(outdoorTemp) ?? 30;
  return clamp(2600 + 40 * (outdoor - 30), 1800, 3400);
}

/** Besoin thermique de maintien (W) pour une consigne. */
export function maintenanceThermalW(direction, target, outdoorTemp, thermal = DEFAULT_THERMAL) {
  const targetTemp = num(target);
  const outdoor = num(outdoorTemp);
  if (targetTemp == null || outdoor == null) return 0;
  if (direction === 'heat') {
    return Math.max(0, thermal.heatLossWPerK * (targetTemp - outdoor) - thermal.internalGainW);
  }
  return Math.max(0, thermal.heatLossWPerK * (outdoor - targetTemp) + thermal.internalGainW);
}

/** Puissance électrique de maintien (W). */
export function maintenanceElectricW(
  direction,
  target,
  outdoorTemp,
  thermal = DEFAULT_THERMAL
) {
  const cop = direction === 'heat' ? heatCop(outdoorTemp) : coolCop(outdoorTemp);
  return maintenanceThermalW(direction, target, outdoorTemp, thermal) / cop;
}

/** Température intérieure après une période sans chauffage. */
export function passiveTemp({ fromTs, toTs, fromTemp, outdoor, thermal = DEFAULT_THERMAL }) {
  const tau = thermal.effectiveCapacityJPerK / thermal.heatLossWPerK;
  const elapsedSeconds = Math.max(0, toTs - fromTs) / 1000;
  const outside = num(outdoor) ?? 7;
  return outside + (fromTemp - outside) * Math.exp(-elapsedSeconds / tau);
}

/** Température prévue par Open-Meteo au timestamp demandé (à ±2 h). */
export function forecastAt(hourly, timestamp, fallback) {
  if (!Array.isArray(hourly) || !hourly.length) return num(fallback);
  let best = null;
  for (const point of hourly) {
    const at = Date.parse(point?.at);
    const temp = num(point?.temp);
    if (!Number.isFinite(at) || temp == null) continue;
    const diff = Math.abs(at - timestamp);
    if (!best || diff < best.diff) best = { diff, temp };
  }
  return best && best.diff <= 2 * 3_600_000 ? best.temp : num(fallback);
}
