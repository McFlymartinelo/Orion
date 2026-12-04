import { co2Level, formatTempFr } from './airQuality';

/** Seuils des alertes air (partagés par la page, l'onglet et l'accueil). */
export const AIR_ALERT_THRESHOLDS = {
  co2: 1000,
  humidity: 65,
  indoorMin: 17,
};

const CO2_RISE_PPM = 250;
const CO2_RISE_HOURS = 3;

const timestamp = (point) => {
  const at = typeof point?.at === 'number' ? point.at : Date.parse(point?.at);
  return Number.isFinite(at) ? at : null;
};

const pointValue = (point) => {
  if (point?.value == null || point?.value === '') return null;
  const n = Number(point.value);
  return Number.isFinite(n) ? n : null;
};

const metricValue = (value) => {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/**
 * Écart de CO₂ sur les dernières heures, calculé depuis l'historique.
 * @param {Array<{at: string|number, value: number}>} points
 * @param {number} [hours=3]
 * @returns {{ delta: number, fromAt: number, toAt: number }|null}
 */
export function co2Rise(points, hours = CO2_RISE_HOURS) {
  if (!Array.isArray(points) || points.length === 0) return null;
  const valid = points
    .map((point) => ({ at: timestamp(point), value: pointValue(point) }))
    .filter((point) => point.at != null && point.value != null)
    .sort((a, b) => a.at - b.at);
  if (valid.length < 2) return null;

  const latest = valid[valid.length - 1];
  const cutoff = latest.at - hours * 3_600_000;
  let earlier = null;
  for (let index = valid.length - 1; index >= 0; index -= 1) {
    if (valid[index].at <= cutoff) {
      earlier = valid[index];
      break;
    }
  }
  if (!earlier || earlier.at === latest.at) return null;

  return {
    delta: latest.value - earlier.value,
    fromAt: earlier.at,
    toAt: latest.at,
  };
}

/**
 * Conseil unique affiché sur la page Air, par ordre de priorité :
 * CO₂ élevé, CO₂ en hausse, humidité, sécheresse, fraîcheur, tout va bien.
 * @param {Object} data Mesures effectives (réelles ou simulées).
 * @param {{co2History?: Array<{at: string|number, value: number}>}} [options]
 * @returns {{ id: string, title: string, detail: string, color: string, tone: string }}
 */
export function airAdvice(data = {}, { co2History = [] } = {}) {
  const snapshot = data ?? {};
  const co2 = metricValue(snapshot.co2);
  const humidity = metricValue(snapshot.indoorHumidity);
  const indoor = metricValue(snapshot.indoorTemp);
  const outdoor = metricValue(snapshot.outdoorTemp);
  const level = co2Level(snapshot.co2);

  if (co2 != null && co2 > AIR_ALERT_THRESHOLDS.co2) {
    const outside =
      outdoor != null
        ? ` Il fait ${formatTempFr(outdoor)} dehors : ouvrez en grand quelques minutes.`
        : ' Ouvrez en grand quelques minutes.';
    return {
      id: 'co2-high',
      title: 'Aérez 10 min',
      detail: `${Math.round(co2)}\u00A0ppm de CO₂.${outside}`,
      color: level?.color ?? '#fb923c',
      tone: 'warm',
    };
  }

  const rise = co2Rise(co2History, CO2_RISE_HOURS);
  if (rise && rise.delta > CO2_RISE_PPM) {
    const hour = new Date(rise.fromAt).getHours();
    return {
      id: 'co2-rise',
      title: `Le CO₂ monte depuis ${hour}\u00A0h, pensez à aérer`,
      detail: `+${Math.round(rise.delta)}\u00A0ppm en ${CO2_RISE_HOURS}\u00A0h.`,
      color: '#facc15',
      tone: 'fair',
    };
  }

  if (humidity != null && humidity > AIR_ALERT_THRESHOLDS.humidity) {
    return {
      id: 'humidity-high',
      title: 'Humidité élevée, aérez la salle de bain',
      detail: `${Math.round(humidity)}\u00A0% d’humidité : un peu d’air évitera la condensation.`,
      color: '#fb923c',
      tone: 'warm',
    };
  }

  if (humidity != null && humidity < 35) {
    return {
      id: 'humidity-low',
      title: 'Air sec',
      detail: `${Math.round(humidity)}\u00A0% d’humidité : pensez à aérer sans refroidir la pièce.`,
      color: '#7dd3fc',
      tone: 'cold',
    };
  }

  if (indoor != null && indoor < 18) {
    return {
      id: 'indoor-cold',
      title: 'Il fait frais',
      detail: `${formatTempFr(indoor)} à l’intérieur : un pull ou un peu de chauffage ne sera pas de trop.`,
      color: '#7dd3fc',
      tone: 'cold',
    };
  }

  return {
    id: 'good',
    title: 'Tout va bien : air sain et température agréable',
    detail:
      indoor != null && humidity != null
        ? `${formatTempFr(indoor)} et ${Math.round(humidity)}\u00A0% d’humidité.`
        : 'Les mesures restent dans les plages de confort.',
    color: '#4ade80',
    tone: 'good',
  };
}

/**
 * Alertes actives, utilisées pour la pastille de l'onglet et le bandeau
 * discret de l'accueil.
 * @param {Object} data Mesures effectives.
 * @returns {Array<{id: string, label: string, detail: string, color: string}>}
 */
export function triggeredAirAlerts(data = {}) {
  const snapshot = data ?? {};
  const alerts = [];
  const co2 = metricValue(snapshot.co2);
  const humidity = metricValue(snapshot.indoorHumidity);
  const indoor = metricValue(snapshot.indoorTemp);

  if (co2 != null && co2 > AIR_ALERT_THRESHOLDS.co2) {
    alerts.push({
      id: 'co2',
      label: 'CO₂ élevé',
      detail: `${Math.round(co2)}\u00A0ppm — aérez 10 min.`,
      color: co2Level(co2)?.color ?? '#fb923c',
    });
  }
  if (humidity != null && humidity > AIR_ALERT_THRESHOLDS.humidity) {
    alerts.push({
      id: 'humidity',
      label: 'Humidité élevée',
      detail: `${Math.round(humidity)}\u00A0% — aérez la salle de bain.`,
      color: '#fb923c',
    });
  }
  if (indoor != null && indoor < AIR_ALERT_THRESHOLDS.indoorMin) {
    alerts.push({
      id: 'cold',
      label: 'Intérieur frais',
      detail: `${formatTempFr(indoor)} — pensez au chauffage.`,
      color: '#7dd3fc',
    });
  }

  return alerts;
}
