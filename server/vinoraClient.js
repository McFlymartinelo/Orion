// Client serveur Vinora : interroge le pont protégé de l'app Vinora pour
// récupérer le nombre de bouteilles de la cave. Les jetons restent côté serveur.
import { existsSync } from 'node:fs';

const SUMMARY_PATH = '/api/integrations/orion/summary';
const TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 30_000;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export class VinoraUnavailableError extends Error {}

let cache = { payload: null, fetchedAt: 0 };
let rewriteLogged = false;

/** Réinitialise le cache mémoire (tests). */
export function resetVinoraCache() {
  cache = { payload: null, fetchedAt: 0 };
  rewriteLogged = false;
}

export function isVinoraConfigured() {
  return Boolean(process.env.VINORA_API_URL?.trim() && process.env.VINORA_API_TOKEN?.trim());
}

function isRunningInDocker() {
  return process.env.ORION_DATA_DIR === '/app/data' || existsSync('/.dockerenv');
}

/**
 * Normalise l'URL de base de Vinora. Dans un conteneur Docker, `localhost`
 * désigne le conteneur lui-même : on le réécrit vers `host.docker.internal`
 * (mappé vers l'hôte par `extra_hosts` dans compose.yaml).
 * @param {string} rawUrl
 * @param {{inDocker?: boolean}} [options]
 * @returns {string|null}
 */
export function resolveVinoraBaseUrl(rawUrl, { inDocker = false } = {}) {
  const trimmed = rawUrl?.trim()?.replace(/\/+$/, '');
  if (!trimmed) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return trimmed;
  }
  if (inDocker && LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
    parsed.hostname = 'host.docker.internal';
    return parsed.toString().replace(/\/+$/, '');
  }
  return trimmed;
}

function configuration() {
  const rawUrl = process.env.VINORA_API_URL?.trim();
  const token = process.env.VINORA_API_TOKEN?.trim();
  if (!rawUrl || !token) return null;
  const inDocker = isRunningInDocker();
  const baseUrl = resolveVinoraBaseUrl(rawUrl, { inDocker });
  const normalizedRaw = rawUrl.replace(/\/+$/, '');
  if (inDocker && baseUrl && baseUrl !== normalizedRaw && !rewriteLogged) {
    rewriteLogged = true;
    console.warn(
      `[vinora] VINORA_API_URL=${normalizedRaw} réécrit vers ${baseUrl} dans le conteneur Docker (localhost = conteneur).`
    );
  }
  return { baseUrl, token };
}

/** URL de base résolue (sans le jeton), utile aux logs de démarrage. */
export function getVinoraBaseUrl() {
  return configuration()?.baseUrl ?? null;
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
  const endpoint = `${config.baseUrl}${SUMMARY_PATH}`;
  try {
    const res = await fetch(endpoint, {
      headers: {
        Authorization: `Bearer ${config.token}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (body.error) throw new VinoraUnavailableError(body.error);
      if (res.status === 401 || res.status === 403) {
        throw new VinoraUnavailableError(
          `Jeton Vinora refusé (HTTP ${res.status}) — vérifie qu’il correspond à ORION_BRIDGE_TOKEN.`
        );
      }
      if (res.status === 404) {
        throw new VinoraUnavailableError(`Pont Vinora introuvable (${endpoint}).`);
      }
      throw new VinoraUnavailableError(`Vinora HTTP ${res.status}`);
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
    if (err instanceof VinoraUnavailableError) throw err;
    const detail = err.cause?.code || err.message;
    throw new VinoraUnavailableError(`Vinora injoignable (${config.baseUrl}) : ${detail}`);
  } finally {
    clearTimeout(timeout);
  }
}
