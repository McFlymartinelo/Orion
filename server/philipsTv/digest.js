// Authentification HTTP Digest et requêtes JointSpace authentifiées.

import { createHash, randomBytes } from 'node:crypto';
import { API_VERSION, env, loadConfig } from './config.js';
import { PhilipsTvUnavailableError } from './errors.js';
import { rawWithFallback } from './transport.js';

// Le serveur JointSpace des TV Titan OS se bloque sous les rafales : on garde
// un intervalle entre deux requêtes authentifiées (0 = désactivé).
const REQUEST_GAP_MS = Number(env('PHILIPS_TV_REQUEST_GAP_MS', '500')) || 0;

const md5 = (value) => createHash('md5').update(value).digest('hex');

function parseChallenge(header = '') {
  const value = header.replace(/^Digest\s+/i, '');
  const out = {};
  const re = /([a-zA-Z0-9_-]+)=(?:"([^"]*)"|([^,\s]+))/g;
  let match;
  while ((match = re.exec(value))) {
    out[match[1].toLowerCase()] = match[2] ?? match[3] ?? '';
  }
  return out;
}

// Cache du challenge digest (realm/nonce/opaque) par utilisateur.
let challengeCache = null;
let authNc = 0;
let challengePrimedFor = null;

// Toutes les requêtes authentifiées passent par une file de concurrence 1 :
// plusieurs 401 simultanés réinitialiseraient `authNc` et feraient rejouer un
// nonce digest en double (requête rejetée par la TV).
let authQueue = Promise.resolve();
let lastAuthRequestEnd = 0;
function withAuthQueue(task) {
  const run = authQueue.then(async () => {
    const wait = Math.max(0, lastAuthRequestEnd + REQUEST_GAP_MS - Date.now());
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    try {
      return await task();
    } finally {
      lastAuthRequestEnd = Date.now();
    }
  });
  authQueue = run.catch(() => {});
  return run;
}

function buildAuthHeader({ username, password, method, uri }) {
  if (!username || !password) return null;
  if (!challengeCache || challengeCache.username !== username) return null;

  const challenge = challengeCache.challenge;
  const realm = challenge.realm || '';
  const nonce = challenge.nonce || '';
  const qop = (challenge.qop || '').split(',')[0].trim();
  const algorithm = challenge.algorithm || 'MD5';

  const ha1 = md5(`${username}:${realm}:${password}`);
  const ha2 = md5(`${method}:${uri}`);
  authNc += 1;
  const nc = authNc.toString(16).padStart(8, '0');
  const cnonce = randomBytes(8).toString('hex');

  let response;
  let header;
  if (qop) {
    response = md5(`${ha1}:${nonce}:${nc}:${cnonce}:${qop}:${ha2}`);
    header =
      `Digest username="${username}", realm="${realm}", nonce="${nonce}", ` +
      `uri="${uri}", qop=${qop}, nc=${nc}, cnonce="${cnonce}", ` +
      `response="${response}", algorithm=${algorithm}`;
  } else {
    response = md5(`${ha1}:${nonce}:${ha2}`);
    header =
      `Digest username="${username}", realm="${realm}", nonce="${nonce}", ` +
      `uri="${uri}", response="${response}", algorithm=${algorithm}`;
  }
  if (challenge.opaque) header += `, opaque="${challenge.opaque}"`;
  return header;
}

function rememberChallenge(header, username) {
  if (!header) return false;
  const challenge = parseChallenge(header);
  if (!challenge.nonce) return false;
  if (process.env.PHILIPS_TV_DEBUG) {
    console.error(
      '[tv:debug:challenge]',
      JSON.stringify({
        realm: challenge.realm,
        qop: challenge.qop,
        algorithm: challenge.algorithm,
        nonceLength: challenge.nonce.length,
        hasOpaque: Boolean(challenge.opaque),
      })
    );
  }
  const sameNonce =
    challengeCache?.username === username && challengeCache?.challenge?.nonce === challenge.nonce;
  challengeCache = { challenge, username };
  // Ne remet pas le compteur à zéro si la TV rejoue le même nonce : le
  // prochain `nc` doit rester strictement supérieur.
  if (!sameNonce) authNc = 0;
  return true;
}

/**
 * Obtient un challenge digest sans toucher aux endpoints fragiles.
 * Sur Titan OS, `screenstate` peut couper la connexion avant le 401 ; on
 * utilise `audio/volume` pour amorcer le challenge, puis on envoie le digest
 * directement sur les requêtes suivantes.
 * @param {string} username
 */
async function ensureChallenge(username) {
  if (!username || challengeCache?.username === username || challengePrimedFor === username) {
    return;
  }
  challengePrimedFor = username;
  try {
    const uri = `/${API_VERSION()}/audio/volume`;
    const res = await rawWithFallback(uri, { method: 'GET' });
    if (res.status === 401) {
      rememberChallenge(res.headers['www-authenticate'], username);
    }
  } catch {
    // La requête principale tentera son propre challenge.
    challengePrimedFor = null;
  }
}

/**
 * Requête authentifiée vers l'API JointSpace.
 * @param {string} endpoint Chemin relatif (ex. `status`, `input/key`).
 * @param {{method?: string, body?: any, username?: string, password?: string}} [options]
 * @returns {Promise<any>} Corps JSON de la réponse.
 */
export async function request(endpoint, options = {}) {
  const config = loadConfig();
  const username = options.username ?? config.username;
  const password = options.password ?? config.password;
  const method = options.method ?? 'GET';
  const uri = `/${API_VERSION()}/${endpoint}`;

  return withAuthQueue(async () => {
    await ensureChallenge(username);
    const doCall = async () => {
      const authHeader = buildAuthHeader({ username, password, method, uri });
      const res = await rawWithFallback(uri, { method, body: options.body, authHeader });

      if (res.status === 401) {
        // Challenge initial, ou nonce expiré : on mémorise le nouveau challenge
        // puis on rejoue une seule fois avec la réponse digest.
        const challengeHeader = res.headers['www-authenticate'];
        if (rememberChallenge(challengeHeader, username)) {
          const retryAuth = buildAuthHeader({ username, password, method, uri });
          const retry = await rawWithFallback(uri, {
            method,
            body: options.body,
            authHeader: retryAuth,
          });
          return retry;
        }
      }
      return res;
    };

    const res = await doCall();

    if (res.status === 401) {
      throw new PhilipsTvUnavailableError('TV non appairée ou identifiants invalides', {
        status: 401,
      });
    }
    if (res.status >= 400) {
      throw new PhilipsTvUnavailableError(`TV HTTP ${res.status} sur /${endpoint}`, {
        status: res.status,
      });
    }
    return res.json;
  });
}

/** Requête non authentifiée (utilisée pour /system et l'appairage). */
export async function publicRequest(endpoint, options = {}) {
  const uri = `/${API_VERSION()}/${endpoint}`;
  const res = await rawWithFallback(uri, {
    method: options.method ?? 'GET',
    body: options.body,
  });
  if (res.status === 401) {
    const header = res.headers['www-authenticate'];
    throw new PhilipsTvUnavailableError(
      header ? 'Appairage requis' : 'Accès refusé par la TV',
      { status: 401 }
    );
  }
  if (res.status >= 400) {
    throw new PhilipsTvUnavailableError(`TV HTTP ${res.status} sur /${endpoint}`);
  }
  return res.json;
}
