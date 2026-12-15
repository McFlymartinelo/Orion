// Client serveur Vinora : interroge le pont protégé de l'app Vinora pour
// récupérer le nombre de bouteilles de la cave. Les jetons restent côté serveur.
const SUMMARY_PATH = '/api/integrations/orion/summary';
const TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 30_000;

export class VinoraUnavailableError extends Error {}

let cache = { payload: null, fetchedAt: 0 };

/** Réinitialise le cache mémoire (tests). */
export function resetVinoraCache() {
  cache = { payload: null, fetchedAt: 0 };
}

export function isVinoraConfigured() {
  return Boolean(process.env.VINORA_API_URL?.trim() && process.env.VINORA_API_TOKEN?.trim());
}

function configuration() {
  const baseUrl = process.env.VINORA_API_URL?.trim()?.replace(/\/+$/, '');
  const token = process.env.VINORA_API_TOKEN?.trim();
  if (!baseUrl || !token) return null;
  return { baseUrl, token };
}

/**
 * Résumé de la cave Vinora ({ bottlesCount, referenceCount, updatedAt }).
 * Cache mémoire 30 s ; en cas d'échec réseau, renvoie la dernière valeur connue
 * avec `stale: true` plutôt que de faire disparaître le compteur.
 */
export async function getVinoraSummary({ force = false } = {}) {
  const config = configuration();
  if (!config) {
    throw new VinoraUnavailableError(
      'Intégration Vinora non configurée (VINORA_API_URL / VINORA_API_TOKEN).'
    );
  }

  const now = Date.now();
  if (!force && cache.payload && now - cache.fetchedAt < CACHE_TTL_MS) {
    return { ...cache.payload };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${config.baseUrl}${SUMMARY_PATH}`, {
      headers: {
        Authorization: `Bearer ${config.token}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new VinoraUnavailableError(body.error || `Vinora HTTP ${res.status}`);
    }
    if (!Number.isFinite(body.bottlesCount)) {
      throw new VinoraUnavailableError('Réponse Vinora invalide.');
    }
    const payload = {
      bottlesCount: body.bottlesCount,
      referenceCount: Number.isFinite(body.referenceCount) ? body.referenceCount : 0,
      updatedAt:
        typeof body.updatedAt === 'string' ? body.updatedAt : new Date().toISOString(),
      stale: false,
    };
    cache = { payload, fetchedAt: now };
    return { ...payload };
  } catch (err) {
    if (cache.payload) return { ...cache.payload, stale: true };
    if (err.name === 'AbortError') {
      throw new VinoraUnavailableError('Vinora : délai dépassé');
    }
    throw err instanceof VinoraUnavailableError
      ? err
      : new VinoraUnavailableError(err.message);
  } finally {
    clearTimeout(timeout);
  }
}
