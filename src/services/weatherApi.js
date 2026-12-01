const ENDPOINT = '/api/weather';
const TIMEOUT_MS = 8000;

export class WeatherUnavailableError extends Error {}

/** Prévisions normalisées servies par le proxy Express (/api/weather). */
export async function fetchWeather() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(ENDPOINT, { signal: controller.signal });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.available === false) {
      throw new WeatherUnavailableError(body.error || `Météo HTTP ${res.status}`);
    }
    return body;
  } catch (err) {
    if (err.name === 'AbortError') throw new WeatherUnavailableError('Service météo : délai dépassé');
    throw err instanceof WeatherUnavailableError
      ? err
      : new WeatherUnavailableError(err.message);
  } finally {
    clearTimeout(timeout);
  }
}
