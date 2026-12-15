const ENDPOINT = '/api/vinora/summary';
const TIMEOUT_MS = 8000;

export class VinoraUnavailableError extends Error {}

/** Résumé de la cave Vinora servi par le proxy Express (/api/vinora/summary). */
export async function fetchVinoraSummary() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(ENDPOINT, { signal: controller.signal });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.available === false) {
      throw new VinoraUnavailableError(body.error || `Vinora HTTP ${res.status}`);
    }
    return body;
  } catch (err) {
    if (err.name === 'AbortError') throw new VinoraUnavailableError('Vinora : délai dépassé');
    throw err instanceof VinoraUnavailableError
      ? err
      : new VinoraUnavailableError(err.message);
  } finally {
    clearTimeout(timeout);
  }
}
