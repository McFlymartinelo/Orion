const RANGE_MS = {
  '24h': 24 * 3_600_000,
  '7d': 7 * 24 * 3_600_000,
};

const RANGE_STEP_MS = {
  '24h': 30 * 60_000,
  '7d': 3 * 3_600_000,
};

const METRIC_UNITS = {
  indoorTemp: '°C',
  outdoorTemp: '°C',
  indoorHumidity: '%',
  co2: 'ppm',
};

const round1 = (value) => Math.round(value * 10) / 10;

const hoursOf = (date) => date.getHours() + date.getMinutes() / 60;

/**
 * Journée type simulée, utilisée sans configuration Netatmo : la température
 * baisse la nuit, le CO₂ monte en soirée et l'humidité reste dans une plage
 * plausible. Aucune donnée réelle n'est inventée lorsque la station répond.
 * @param {Date} [date]
 * @returns {Object}
 */
function coreSnapshot(date) {
  const hour = hoursOf(date);
  const dayAngle = ((hour - 15) / 24) * Math.PI * 2;
  const nightAngle = ((hour - 4) / 24) * Math.PI * 2;

  const indoorTemp = 20.4 + 1.2 * Math.cos(dayAngle);
  const outdoorTemp = 8.5 + 4 * Math.cos(dayAngle);
  const indoorHumidity = 48 + 6 * Math.cos(nightAngle);
  const outdoorHumidity = 70 + 8 * Math.cos(nightAngle);

  const eveningPeak = 480 * Math.exp(-((hour - 21) ** 2) / 9);
  const morningPeak = 180 * Math.exp(-((hour - 8) ** 2) / 4);
  const co2 = 540 + eveningPeak + morningPeak + 90 * Math.sin((hour / 24) * Math.PI * 4);

  const pressure = 1014 + 3 * Math.sin((date.getDate() + hour / 24) * 0.9);
  const noise = 33 + 8 * Math.exp(-((hour - 19.5) ** 2) / 6) + 3 * Math.sin(hour * 2);

  return {
    indoorTemp: round1(indoorTemp),
    indoorHumidity: Math.round(indoorHumidity),
    outdoorTemp: round1(outdoorTemp),
    outdoorHumidity: Math.round(outdoorHumidity),
    co2: Math.round(co2),
    pressure: Math.round(pressure),
    noise: Math.round(noise),
  };
}

const trendOf = (nowValue, pastValue) => {
  const delta = nowValue - pastValue;
  if (delta > 0.1) return 'up';
  if (delta < -0.1) return 'down';
  return 'stable';
};

/**
 * Instantané « live » simulé, avec tendances et date de relevé.
 * @param {Date} [now]
 * @returns {Object}
 */
export function getSimulatedSnapshot(now = new Date()) {
  const current = coreSnapshot(now);
  const oneHourAgo = coreSnapshot(new Date(now.getTime() - 3_600_000));
  const threeHoursAgo = coreSnapshot(new Date(now.getTime() - 3 * 3_600_000));

  return {
    ...current,
    absolutePressure: current.pressure,
    pressureTrend: trendOf(current.pressure, threeHoursAgo.pressure),
    tempTrend: trendOf(current.indoorTemp, oneHourAgo.indoorTemp),
    outdoorTempTrend: trendOf(current.outdoorTemp, oneHourAgo.outdoorTemp),
    moduleName: 'Station Netatmo simulée',
    lastSeen: new Date(now.getTime() - 4 * 60_000).toISOString(),
  };
}

/**
 * Historique simulé cohérent avec l'instantané (mêmes formules).
 * @param {'indoorTemp'|'outdoorTemp'|'indoorHumidity'|'co2'} metric
 * @param {'24h'|'7d'} [range='24h']
 * @param {number} [now=Date.now()]
 * @returns {{available: boolean, metric: string, range: string, unit: string|null, points: Array<{at: string, value: number}>}}
 */
export function simulatedHistory(metric, range = '24h', now = Date.now()) {
  const safeRange = RANGE_MS[range] ? range : '24h';
  const step = RANGE_STEP_MS[safeRange];
  const span = RANGE_MS[safeRange];
  const start = now - span;
  const points = [];
  for (let at = start; at <= now; at += step) {
    const snapshot = coreSnapshot(new Date(at));
    const value = snapshot[metric];
    if (value != null) points.push({ at: new Date(at).toISOString(), value });
  }
  return {
    available: true,
    metric,
    range: safeRange,
    unit: METRIC_UNITS[metric] ?? null,
    points,
  };
}

// Un serveur sans identifiants Netatmo renvoie un message explicite : c'est le
// mode démonstration. Une vraie panne réseau, elle, reste « injoignable ».
const CONFIG_ERROR =
  /NETATMO_(?:CLIENT|REFRESH)|refresh_token|aucun refresh_token|non configur|manquant/i;

/**
 * Indique si les mesures affichées doivent être simulées (Netatmo non
 * configuré) plutôt que signalées comme injoignables.
 * @param {Object} netatmo État du store.
 * @returns {boolean}
 */
export function isNetatmoSimulated(netatmo) {
  if (!netatmo || netatmo.connected) return false;
  if (!netatmo.error) return true;
  return CONFIG_ERROR.test(netatmo.error);
}
