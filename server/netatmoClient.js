// Client OAuth2 + API Netatmo minimal, sans dépendance externe (fetch natif Node ≥ 18).
// Documentation API : https://dev.netatmo.com/apidocumentation/weather

import { readTokenStore, writeTokenStore } from './tokenStore.js';

const TOKEN_URL = 'https://api.netatmo.com/oauth2/token';
const STATIONS_URL = 'https://api.netatmo.com/api/getstationsdata';
const MEASURE_URL = 'https://api.netatmo.com/api/getmeasure';

const METRIC_CONFIG = {
  indoorTemp: { type: 'temperature', module: 'indoor', unit: '°C' },
  outdoorTemp: { type: 'temperature', module: 'outdoor', unit: '°C' },
  indoorHumidity: { type: 'humidity', module: 'indoor', unit: '%' },
  co2: { type: 'co2', module: 'indoor', unit: 'ppm' },
};

const RANGE_CONFIG = {
  '24h': { scale: '30min', hours: 24 },
  '7d': { scale: '3hours', hours: 24 * 7 },
};

// Marge de sécurité avant expiration pour éviter d'utiliser un token périmé
const EXPIRY_MARGIN_MS = 30_000;

// Netatmo renvoie régulièrement des 503 « code 27 : Service temporarily
// unavailable » sur des pics de charge. On retente une fois avant d'échouer.
const TRANSIENT_HTTP_STATUSES = new Set([429, 500, 502, 503, 504]);
const TRANSIENT_RETRY_DELAY_MS = 700;

// Cache partagé par /api/netatmo et /api/notifications : les capteurs Netatmo
// ne rafraîchissent leurs mesures que toutes les ~5-10 minutes, inutile
// d'appeler l'API à chaque requête.
const CLIMATE_CACHE_TTL_MS = 60_000;

export class NetatmoError extends Error {
  constructor(message, { status = null, transient = false } = {}) {
    super(message);
    this.name = 'NetatmoError';
    this.status = status;
    this.transient = transient;
  }
}

let cache = null; // { access_token, refresh_token, expires_at }
let refreshInFlight = null;

function loadCache() {
  if (cache) return cache;
  const stored = readTokenStore();
  if (stored) {
    cache = stored;
  } else {
    const envRefreshToken = process.env.NETATMO_REFRESH_TOKEN;
    if (!envRefreshToken) {
      throw new Error(
        'Aucun refresh_token Netatmo disponible. Renseignez NETATMO_REFRESH_TOKEN dans .env ' +
          'ou lancez `npm run netatmo:auth` pour en générer un.'
      );
    }
    cache = { access_token: null, refresh_token: envRefreshToken, expires_at: 0 };
  }
  return cache;
}

async function refreshAccessToken() {
  // Netatmo fait tourner le refresh_token : deux rafraîchissements simultanés
  // avec l'ancien token peuvent s'invalider l'un l'autre. On mutualise.
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const { client_id, client_secret } = getCredentials();
    const current = loadCache();

    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: current.refresh_token,
      client_id,
      client_secret,
    });

    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Rafraîchissement du token Netatmo échoué (${res.status}) : ${text}`);
    }

    const json = await res.json();
    cache = {
      access_token: json.access_token,
      refresh_token: json.refresh_token || current.refresh_token,
      expires_at: Date.now() + (json.expires_in || 10800) * 1000,
    };
    writeTokenStore(cache);
    return cache.access_token;
  })();

  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

function getCredentials() {
  const client_id = process.env.NETATMO_CLIENT_ID;
  const client_secret = process.env.NETATMO_CLIENT_SECRET;
  if (!client_id || !client_secret) {
    throw new Error('NETATMO_CLIENT_ID / NETATMO_CLIENT_SECRET manquants dans .env');
  }
  return { client_id, client_secret };
}

async function getAccessToken() {
  const current = loadCache();
  if (current.access_token && current.expires_at - EXPIRY_MARGIN_MS > Date.now()) {
    return current.access_token;
  }
  return refreshAccessToken();
}

function findModule(devices, predicate) {
  for (const device of devices) {
    if (predicate(device)) return device;
    const found = (device.modules || []).find(predicate);
    if (found) return found;
  }
  return null;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Le couple station/modules et la position changent très rarement. Une lecture
// partagée évite que l'Air (plusieurs historiques en parallèle), la météo et
// les notifications déclenchent chacun un getstationsdata.
const STATIONS_CACHE_TTL_MS = 60_000;
let stationsCache = { devices: null, fetchedAt: 0 };
let stationsInFlight = null;

async function getStationsCached() {
  const now = Date.now();
  if (stationsCache.devices && now - stationsCache.fetchedAt < STATIONS_CACHE_TTL_MS) {
    return stationsCache.devices;
  }
  if (stationsInFlight) return stationsInFlight;

  stationsInFlight = (async () => {
    try {
      const devices = await fetchStationsData();
      stationsCache = { devices, fetchedAt: Date.now() };
      return devices;
    } finally {
      stationsInFlight = null;
    }
  })();

  return stationsInFlight;
}

async function fetchStationsData({ tokenRetried = false, transientRetried = false } = {}) {
  const token = await getAccessToken();

  let res;
  try {
    res = await fetch(STATIONS_URL, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (err) {
    if (!transientRetried) {
      await sleep(TRANSIENT_RETRY_DELAY_MS);
      return fetchStationsData({ tokenRetried, transientRetried: true });
    }
    throw new NetatmoError(`Appel getstationsdata injoignable : ${err.message}`, {
      transient: true,
    });
  }

  if (!res.ok) {
    // Netatmo peut révoquer un access_token avant son expires_at (ou l'horloge
    // locale peut être décalée) : on force un refresh puis on retente une fois.
    if (!tokenRetried && (res.status === 401 || res.status === 403)) {
      await refreshAccessToken();
      return fetchStationsData({ tokenRetried: true, transientRetried });
    }

    const transient = TRANSIENT_HTTP_STATUSES.has(res.status);
    if (transient && !transientRetried) {
      await sleep(TRANSIENT_RETRY_DELAY_MS);
      return fetchStationsData({ tokenRetried, transientRetried: true });
    }

    const text = await res.text().catch(() => '');
    throw new NetatmoError(`Appel getstationsdata échoué (${res.status}) : ${text}`, {
      status: res.status,
      transient,
    });
  }

  const json = await res.json();
  const devices = json.body?.devices || [];
  if (devices.length === 0) {
    throw new NetatmoError('Aucune station Netatmo trouvée sur ce compte.');
  }

  return devices;
}

function resolveStationRefs(devices) {
  const indoor = devices[0];
  const outdoor = findModule(devices, (m) => m.type === 'NAModule1') || indoor;

  return {
    indoor,
    outdoor,
    deviceId: indoor._id,
    indoorModuleId: indoor._id,
    outdoorModuleId: outdoor._id,
  };
}

export async function getIndoorOutdoorTemperatures() {
  const devices = await getStationsCached();
  const { indoor, outdoor } = resolveStationRefs(devices);
  const indoorDash = indoor?.dashboard_data || {};
  const outdoorDash = outdoor?.dashboard_data || {};

  return {
    indoorTemp: indoorDash.Temperature ?? null,
    indoorHumidity: indoorDash.Humidity ?? null,
    co2: indoorDash.CO2 ?? null,
    pressure: indoorDash.Pressure ?? indoorDash.AbsolutePressure ?? null,
    absolutePressure: indoorDash.AbsolutePressure ?? null,
    noise: indoorDash.Noise ?? null,
    pressureTrend: indoorDash.pressure_trend ?? null,
    tempTrend: indoorDash.temp_trend ?? null,
    outdoorTemp: outdoorDash.Temperature ?? null,
    outdoorHumidity: outdoorDash.Humidity ?? null,
    outdoorTempTrend: outdoorDash.temp_trend ?? null,
    moduleName: indoor?.station_name || indoor?.module_name || null,
    lastSeen: indoorDash.time_utc
      ? new Date(indoorDash.time_utc * 1000).toISOString()
      : null,
    // Position de la station : utilisée par le widget météo (Open-Meteo).
    place: indoor?.place ?? null,
  };
}

let climateCache = { payload: null, fetchedAt: 0 };
let climateInFlight = null;

/**
 * Lecture du climat avec cache mémoire (60 s) et mutualisation des appels en
 * vol. À utiliser partout où les mesures sont lues (/api/netatmo et
 * /api/notifications) pour ne pas multiplier les appels Netatmo.
 */
export async function getCachedIndoorOutdoorTemperatures() {
  const now = Date.now();
  if (climateCache.payload && now - climateCache.fetchedAt < CLIMATE_CACHE_TTL_MS) {
    return climateCache.payload;
  }

  if (climateInFlight) {
    return climateInFlight;
  }

  climateInFlight = (async () => {
    try {
      const payload = await getIndoorOutdoorTemperatures();
      climateCache = { payload, fetchedAt: Date.now() };
      return payload;
    } catch (err) {
      // Une panne passagère de Netatmo ne doit pas vider l'écran Air : on
      // ressert la dernière mesure connue en la marquant `stale`.
      if (climateCache.payload) {
        return { ...climateCache.payload, stale: true, error: err.message };
      }
      throw err;
    } finally {
      climateInFlight = null;
    }
  })();

  return climateInFlight;
}

/**
 * Normalise le `body` de `getmeasure`. Netatmo le renvoie sous deux formes :
 *   - historique : [[timestamp, [valeur]], …]
 *   - optimisé   : [{ beg_time, step_time, value: [[valeur], …] }, …]
 * L'API utilisée par Orion renvoie aujourd'hui la seconde, d'où l'historique
 * vide quand on ne lisait que la première.
 * @param {unknown} body
 * @returns {{ at: string, value: number }[]}
 */
export function parseMeasureBody(body) {
  const rows = Array.isArray(body) ? body : body ? [body] : [];
  const points = [];
  // Netatmo peut renvoyer null pour un pas manquant : Number(null) vaut 0,
  // il faut donc écarter explicitement les valeurs absentes.
  const toNumber = (value) => {
    if (value == null || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };

  for (const row of rows) {
    if (Array.isArray(row)) {
      const timestamp = toNumber(row[0]);
      const values = row[1];
      const value = toNumber(Array.isArray(values) ? values[0] : values);
      if (timestamp != null && value != null) {
        points.push({
          at: new Date(timestamp * 1000).toISOString(),
          value,
        });
      }
      continue;
    }

    if (!row || typeof row !== 'object') continue;

    const begTime = toNumber(row.beg_time);
    const stepTime = toNumber(row.step_time);
    if (begTime == null || stepTime == null || stepTime <= 0) continue;

    const series = Array.isArray(row.value) ? row.value : [];
    series.forEach((raw, index) => {
      const value = toNumber(Array.isArray(raw) ? raw[0] : raw);
      if (value == null) return;
      points.push({
        at: new Date((begTime + index * stepTime) * 1000).toISOString(),
        value,
      });
    });
  }

  return points.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

export async function getClimateHistory(range = '24h', metric = 'indoorTemp') {
  const rangeConfig = RANGE_CONFIG[range];
  const metricConfig = METRIC_CONFIG[metric];

  if (!rangeConfig) {
    throw new Error(`Plage invalide : ${range}`);
  }
  if (!metricConfig) {
    throw new Error(`Métrique invalide : ${metric}`);
  }

  const devices = await getStationsCached();
  const refs = resolveStationRefs(devices);
  const moduleId =
    metricConfig.module === 'outdoor' ? refs.outdoorModuleId : refs.indoorModuleId;

  const dateEnd = Math.floor(Date.now() / 1000);
  const dateBegin = dateEnd - rangeConfig.hours * 3600;

  const params = new URLSearchParams({
    device_id: refs.deviceId,
    module_id: moduleId,
    scale: rangeConfig.scale,
    type: metricConfig.type,
    date_begin: String(dateBegin),
    date_end: String(dateEnd),
  });

  const requestMeasure = (accessToken) =>
    fetch(`${MEASURE_URL}?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

  const requestMeasureWithRetry = async (initialToken) => {
    let token = initialToken;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const res = await requestMeasure(token);
        if (res.ok) return res;
        if ((res.status === 401 || res.status === 403) && attempt === 0) {
          token = await refreshAccessToken();
          continue;
        }
        if (TRANSIENT_HTTP_STATUSES.has(res.status) && attempt === 0) {
          await sleep(TRANSIENT_RETRY_DELAY_MS);
          continue;
        }
        return res;
      } catch (err) {
        if (attempt === 0) {
          await sleep(TRANSIENT_RETRY_DELAY_MS);
          continue;
        }
        throw new Error(`Appel getmeasure injoignable : ${err.message}`);
      }
    }
    return requestMeasure(token);
  };

  const token = await getAccessToken();
  const res = await requestMeasureWithRetry(token);

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Appel getmeasure échoué (${res.status}) : ${text}`);
  }

  const json = await res.json();
  const points = parseMeasureBody(json.body);

  return {
    available: true,
    metric,
    range,
    unit: metricConfig.unit,
    points,
  };
}

export { refreshAccessToken, getCredentials };
