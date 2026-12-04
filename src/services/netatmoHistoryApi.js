// Historique Netatmo (proxy /api/netatmo/history). Cache mémoire de 10 min par
// couple mesure/période, appels simultanés mutualisés, délai maximal de 8 s.
// Les points gardent le format du serveur : { at: ISO, value: number }.

const ENDPOINT = '/api/netatmo/history';
const TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 10 * 60_000;

export class NetatmoHistoryUnavailableError extends Error {}

const cache = new Map();
const inFlight = new Map();

const cacheKey = (metric, range) => `${range}:${metric}`;

function normalizePoints(points) {
  if (!Array.isArray(points)) return [];
  return points
    .map((point) => {
      const at = typeof point?.at === 'number' ? new Date(point.at).toISOString() : point?.at;
      const value = Number(point?.value);
      if (typeof at !== 'string' || Number.isNaN(Date.parse(at)) || !Number.isFinite(value)) {
        return null;
      }
      return { at, value };
    })
    .filter(Boolean);
}

/**
 * Récupère un historique Netatmo (cache 10 min).
 * @param {'indoorTemp'|'outdoorTemp'|'indoorHumidity'|'co2'} metric
 * @param {'24h'|'7d'} range
 * @param {{force?: boolean}} [options]
 * @returns {Promise<{available: boolean, metric: string, range: string, unit: string|null, points: Array<{at: string, value: number}>}>}
 */
export async function fetchNetatmoHistory(metric, range = '24h', { force = false } = {}) {
  const key = cacheKey(metric, range);
  const cached = cache.get(key);
  if (!force && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.payload;
  }
  if (!force && inFlight.has(key)) return inFlight.get(key);

  const url = `${ENDPOINT}?metric=${encodeURIComponent(metric)}&range=${encodeURIComponent(range)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  const request = (async () => {
    try {
      const res = await fetch(url, { signal: controller.signal });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body?.available === false) {
        throw new NetatmoHistoryUnavailableError(
          body?.error || `Historique Netatmo HTTP ${res.status}`
        );
      }
      const payload = {
        available: true,
        metric,
        range,
        unit: body?.unit ?? null,
        points: normalizePoints(body?.points),
      };
      cache.set(key, { payload, fetchedAt: Date.now() });
      return payload;
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new NetatmoHistoryUnavailableError('Historique Netatmo : délai dépassé');
      }
      throw err instanceof NetatmoHistoryUnavailableError
        ? err
        : new NetatmoHistoryUnavailableError(err.message);
    } finally {
      clearTimeout(timeout);
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, request);
  return request;
}

/** Vide le cache (tests, rafraîchissement forcé). */
export function clearNetatmoHistoryCache() {
  cache.clear();
  inFlight.clear();
}
