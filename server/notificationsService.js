import { getCachedIndoorOutdoorTemperatures } from './netatmoClient.js';
import { getSamples as getEnergySamples } from './energyHistory.js';

const CO2_WARNING_PPM = 1000;
const CO2_CRITICAL_PPM = 1400;
const STALE_MS = 30 * 60 * 1000;

// Netatmo renvoie régulièrement des 503 « code 27 : Service temporarily
// unavailable » de quelques secondes. Une micro-coupure ne doit pas produire
// d'alerte : on exige plusieurs échecs consécutifs ET une panne qui dure
// (les échecs ne sont comptés qu'à chaque appel réel, au plus un par minute).
const NETATMO_FAILURE_THRESHOLD = 3;
const NETATMO_FAILURE_MIN_WINDOW_MS = 10 * 60 * 1000;

let consecutiveFailures = 0;
let firstFailureAt = null;

export async function getOrionNotifications() {
  const at = new Date().toISOString();
  const items = [];

  let climate;
  try {
    climate = await getCachedIndoorOutdoorTemperatures();
    consecutiveFailures = 0;
    firstFailureAt = null;
  } catch (err) {
    consecutiveFailures += 1;
    firstFailureAt ??= Date.now();
    console.error('[notifications] netatmo:', err.message);

    const outageMs = Date.now() - firstFailureAt;
    if (
      consecutiveFailures < NETATMO_FAILURE_THRESHOLD ||
      outageMs < NETATMO_FAILURE_MIN_WINDOW_MS
    ) {
      // Panne trop courte pour être signalée : on reste silencieux.
      return { available: true, items: [] };
    }

    const minutes = Math.max(1, Math.round(outageMs / 60_000));
    return {
      available: true,
      items: [
        {
          id: 'netatmo-unavailable',
          type: 'system',
          severity: 'warning',
          title: 'Netatmo indisponible',
          message: `L'API Netatmo ne répond plus depuis ${minutes} min (${consecutiveFailures} échecs consécutifs).`,
          at,
        },
      ],
    };
  }

  if (climate.co2 !== null && climate.co2 >= CO2_CRITICAL_PPM) {
    items.push({
      id: `co2-critical-${climate.co2}`,
      type: 'climate',
      severity: 'critical',
      title: 'CO₂ critique',
      message: `${climate.co2} ppm mesurés à la maison.`,
      at,
    });
  } else if (climate.co2 !== null && climate.co2 >= CO2_WARNING_PPM) {
    items.push({
      id: `co2-warning-${climate.co2}`,
      type: 'climate',
      severity: 'warning',
      title: 'CO₂ élevé',
      message: `${climate.co2} ppm — aère la pièce si possible.`,
      at,
    });
  }

  if (climate.lastSeen) {
    const ageMs = Date.now() - new Date(climate.lastSeen).getTime();
    if (ageMs > STALE_MS) {
      items.push({
        id: 'netatmo-stale',
        type: 'climate',
        severity: 'warning',
        title: 'Station Netatmo inactive',
        message: `Dernière mesure : ${climate.lastSeen}`,
        at,
      });
    }
  }

  if (climate.indoorTemp !== null && climate.indoorTemp >= 28) {
    items.push({
      id: `indoor-heat-${Math.round(climate.indoorTemp)}`,
      type: 'climate',
      severity: 'info',
      title: 'Température intérieure élevée',
      message: `${climate.indoorTemp} °C à l'intérieur.`,
      at,
    });
  }

  // Surconsommation : dernier relevé de puissance mesurée (prises Kasa / Matter)
  // au-dessus du seuil configurable (2500 W par défaut).
  const powerThreshold = Number(process.env.NOTIFY_POWER_WARN_W) || 2500;
  const recentSamples = getEnergySamples(Date.now() - 10 * 60 * 1000);
  const latestSample = recentSamples[recentSamples.length - 1];
  if (
    latestSample &&
    Date.now() - latestSample[0] <= 10 * 60 * 1000 &&
    latestSample[1] >= powerThreshold
  ) {
    items.push({
      id: `overconsumption-${Math.round(latestSample[1] / 100) * 100}`,
      type: 'energy',
      severity: 'warning',
      title: 'Surconsommation détectée',
      message: `${Math.round(latestSample[1])} W mesurés (seuil ${powerThreshold} W).`,
      at,
    });
  }

  return { available: true, items };
}
