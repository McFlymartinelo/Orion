// Client Philips TV local — API JointSpace v6 (port 1926 HTTPS / 1925 HTTP).
//
// La TV 65OLED760/12 (plateforme Linux Philips) expose l'API jointSPACE avec un
// appairage par code PIN (digest_auth_pairing). Une fois appairée, toutes les
// commandes passent en local, sans cloud :
//   - touches (D-pad, Standby…), volume, saisie de texte, navigation web ;
//   - Ambilight (marche/arrêt, mode, couleur fixe) ;
//   - lecture d'état (veille, volume, source active).
//
// L'appairage se fait une seule fois via `npm run tv:auth`. Les identifiants
// (device id + auth_key) sont persistés dans server/.philips-tv-token.json
// (ou ORION_DATA_DIR en Docker), comme pour Hue / Midea.
//
// Références : home-assistant/core (integration philips_js) et
// elupus/ha-philipsjs, qui implémentent le même protocole.

import 'dotenv/config';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import dgram from 'node:dgram';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ORION_DATA_DIR || __dirname;
const STORE_PATH = path.join(dataDir, '.philips-tv-token.json');

const env = (key, fallback = '') => (process.env[key] ?? fallback).trim();

const API_VERSION = () => env('PHILIPS_TV_API', '6') || '6';

// Sur les TV Titan OS, `screenstate`/`powerstate` ne reflètent pas toujours la
// réalité (screenstate « Off » écran allumé, powerstate « On » en veille). Le
// récepteur Cast (8009) est le seul signal fiable : il ferme ~11 s après la
// veille et ouvre 15–30 s après le réveil. `0` désactive la sonde.
const CAST_PORT = () => Number(env('PHILIPS_TV_CAST_PORT', '8009')) || 0;
const CAST_PROBE_TIMEOUT_MS = 1200;

// Clé partagée utilisée pour signer la demande d'appairage (identique à
// haphilipsjs / Home Assistant).
const AUTH_SHARED_KEY = Buffer.from(
  'ZmVay1EQVFOaZhwQ4Kv81ypLAZNczV9sG4KkseXWn1NEk6cXmPKO/MCa9sryslvLCFMnNe4Z4CPXzToowvhHvA==',
  'base64'
);

const REQUEST_TIMEOUT_MS = 6000;
// Le serveur JointSpace des TV Titan OS se bloque sous les rafales : on garde
// un intervalle entre deux requêtes authentifiées (0 = désactivé).
const REQUEST_GAP_MS = Number(env('PHILIPS_TV_REQUEST_GAP_MS', '500')) || 0;

// Connexions fraîches : certaines TV ferment la socket après un 401 digest.
// Réutiliser cette socket provoque « socket hang up » sur la requête suivante.
// `ALPNProtocols` est indispensable sur certaines TV : sans ALPN, le serveur
// HTTPS coupe la connexion avant de répondre (socket hang up), alors que
// curl/undici négocient http/1.1 et reçoivent bien le 401.
const httpAgent = new http.Agent({ keepAlive: false });
const httpsAgent = new https.Agent({
  keepAlive: false,
  rejectUnauthorized: false,
  ALPNProtocols: ['http/1.1'],
});

// Touches utiles côté Orion (noms jointSPACE).
export const TV_KEYS = {
  power: 'Standby',
  up: 'CursorUp',
  down: 'CursorDown',
  left: 'CursorLeft',
  right: 'CursorRight',
  ok: 'Confirm',
  back: 'Back',
  home: 'Home',
  options: 'Options',
  source: 'Source',
  watchTv: 'WatchTV',
  playPause: 'PlayPause',
  play: 'Play',
  pause: 'Pause',
  stop: 'Stop',
  next: 'Next',
  previous: 'Previous',
  mute: 'Mute',
  volumeUp: 'VolumeUp',
  volumeDown: 'VolumeDown',
  channelUp: 'ChannelStepUp',
  channelDown: 'ChannelStepDown',
  info: 'Info',
  guide: 'Guide',
  exit: 'Exit',
};

// Entrées HDMI standard des TV Philips (activities/intent).
const HDMI_URIS = {
  'hdmi-1': 'com.mediatek.tvinput/.hdmi.HDMIInputService/HW5',
  'hdmi-2': 'com.mediatek.tvinput/.hdmi.HDMIInputService/HW6',
  'hdmi-3': 'com.mediatek.tvinput/.hdmi.HDMIInputService/HW7',
  'hdmi-4': 'com.mediatek.tvinput/.hdmi.HDMIInputService/HW8',
};

export class PhilipsTvUnavailableError extends Error {
  constructor(message, meta = {}) {
    super(message);
    this.status = meta.status ?? null;
  }
}

export class PhilipsTvPairingError extends Error {
  constructor(message, errorId = null) {
    super(message);
    this.errorId = errorId;
  }
}

// ── Persistance des identifiants ────────────────────────────────────────────

function readStore() {
  if (!existsSync(STORE_PATH)) return null;
  try {
    return JSON.parse(readFileSync(STORE_PATH, 'utf-8'));
  } catch {
    return null;
  }
}

function writeStore(data) {
  mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

function patchStore(patch) {
  writeStore({ ...(readStore() || {}), ...patch });
}

export function getPhilipsTvStorePath() {
  return STORE_PATH;
}

function loadConfig() {
  const stored = readStore() || {};
  return {
    host: env('PHILIPS_TV_HOST') || stored.host || '',
    // Le jeton issu de l'appairage est prioritaire : d'anciennes variables
    // PHILIPS_TV_USER/PASS ne doivent pas casser un appairage réussi.
    username: stored.username || env('PHILIPS_TV_USER') || '',
    password: stored.password || env('PHILIPS_TV_PASS') || '',
    mac: env('PHILIPS_TV_MAC') || stored.mac || '',
  };
}

export function isPhilipsTvConfigured() {
  const { username, password } = loadConfig();
  return Boolean(username && password);
}

/**
 * Teste l'ouverture d'un port TCP. `null` = sonde désactivée, `true` = ouvert,
 * `false` = fermé ou hôte injoignable.
 * @param {string} host
 * @param {number} port
 * @param {number} [timeoutMs]
 * @returns {Promise<boolean|null>}
 */
function probeTcpPort(host, port, timeoutMs = CAST_PROBE_TIMEOUT_MS) {
  if (!host || !port) return Promise.resolve(null);
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

/** État « allumée » via le port Cast, ou `null` si la sonde est désactivée. */
function readCastPower(host) {
  return probeTcpPort(host, CAST_PORT());
}

// ── Transport HTTP(S) ────────────────────────────────────────────────────────

// La TV répond sur 1926 (HTTPS) et 1925 (HTTP). On privilégie HTTPS, avec repli
// automatique sur HTTP si le port sécurisé est fermé (firmware plus ancien).
let transport = {
  scheme: env('PHILIPS_TV_SCHEME', 'https') === 'http' ? 'http' : 'https',
  port: Number(env('PHILIPS_TV_PORT', '1926')) || 1926,
};

function fallbackTransport() {
  return transport.scheme === 'https'
    ? { scheme: 'http', port: 1925 }
    : { scheme: 'https', port: 1926 };
}

function rawRequest({ scheme, port, uri, method, body, authHeader }) {
  return new Promise((resolve, reject) => {
    const lib = scheme === 'https' ? https : http;
    const payload = body === undefined || body === null ? null : JSON.stringify(body);
    const { host } = loadConfig();
    if (!host) {
      reject(
        new PhilipsTvUnavailableError(
          'Renseigne PHILIPS_TV_HOST dans .env (adresse IP de la TV Philips).'
        )
      );
      return;
    }
    if (process.env.PHILIPS_TV_DEBUG) {
      // Le contenu de `unicode` peut être un mot de passe : jamais dans les logs.
      const debugBody =
        body && typeof body === 'object' && 'unicode' in body
          ? { ...body, unicode: '[masqué]' }
          : body;
      console.error(
        '[tv:debug:req]',
        JSON.stringify({ host, port, path: uri, method, body: debugBody })
      );
    }

    const req = lib.request(
      {
        host,
        port,
        path: uri,
        method,
        agent: scheme === 'https' ? httpsAgent : httpAgent,
        rejectUnauthorized: false,
        ...(scheme === 'https' ? { ALPNProtocols: ['http/1.1'] } : {}),
        timeout: REQUEST_TIMEOUT_MS,
        headers: {
          // Aligné sur curl/undici : certains firmwares refusent les requêtes
          // sans User-Agent ou avec un Accept trop restrictif.
          Accept: '*/*',
          'User-Agent': 'Orion/1.0',
          ...(payload
            ? {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
              }
            : {}),
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
      },
      (res) => {
        let text = '';
        res.setEncoding('utf-8');
        res.on('data', (chunk) => {
          text += chunk;
        });
        res.on('end', () => {
          let json = null;
          try {
            json = text ? JSON.parse(text) : null;
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      }
    );

    req.on('timeout', () => req.destroy(new Error('Délai dépassé')));
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

const unavailableFrom = (cause) => {
  const { host } = loadConfig();
  return new PhilipsTvUnavailableError(
    `TV injoignable sur ${host || 'PHILIPS_TV_HOST'} (${cause?.message ?? 'délai dépassé'})`
  );
};

async function rawWithFallback(uri, options) {
  const call = (candidate) => rawRequest({ ...candidate, ...options, uri });

  try {
    const res = await call(transport);
    if (process.env.PHILIPS_TV_DEBUG) {
      console.error('[tv:debug]', transport.scheme, transport.port, options.method, uri, '→', res.status);
    }
    return res;
  } catch (err) {
    // On ne bascule de port que si celui-ci est fermé (ECONNREFUSED). Un
    // timeout ou EHOSTUNREACH signifie que la TV est éteinte/injoignable :
    // basculer ne servirait à rien et masquerait la vraie cause.
    if (err?.code !== 'ECONNREFUSED') throw unavailableFrom(err);

    const previous = transport;
    const next = fallbackTransport();
    try {
      const res = await call(next);
      // Sur les TV Titan OS, le port 1925 répond mais refuse les endpoints
      // authentifiés (403). Ne mémorise pas ce transport : force HTTPS.
      if (res.status === 403) {
        transport = previous;
        throw new PhilipsTvUnavailableError(
          'La TV refuse les commandes en HTTP (403). Force PHILIPS_TV_SCHEME=https et PHILIPS_TV_PORT=1926.',
          { status: 403 }
        );
      }
      // Mémorise le transport qui fonctionne pour les prochaines requêtes.
      transport = next;
      return res;
    } catch (fallbackErr) {
      transport = previous;
      if (fallbackErr instanceof PhilipsTvUnavailableError) throw fallbackErr;
      throw unavailableFrom(fallbackErr);
    }
  }
}

// ── Digest auth ──────────────────────────────────────────────────────────────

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
async function request(endpoint, options = {}) {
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
async function publicRequest(endpoint, options = {}) {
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

// ── Appairage ────────────────────────────────────────────────────────────────

/** Informations système (accessibles sans appairage). */
export function getSystemInfo() {
  return publicRequest('system');
}

/**
 * Démarre un appairage : la TV affiche un code PIN à 4 chiffres.
 * @param {{deviceName?: string, appId?: string, appName?: string}} [options]
 * @returns {Promise<{host: string, device: Object, timestamp: any, authKey: string}>}
 */
export async function pairRequest(options = {}) {
  const config = loadConfig();
  const system = await getSystemInfo().catch(() => null);
  const device = {
    device_name: options.deviceName || 'Orion',
    device_os: 'Linux',
    type: 'native',
    id: randomBytes(16).toString('hex'),
    app_id: options.appId || 'orion',
    app_name: options.appName || 'Orion',
  };

  const access = { scope: ['read', 'write', 'control'] };
  if (system?.featuring) access.featuring = system.featuring;

  const response = await publicRequest('pair/request', {
    method: 'POST',
    body: { access, device },
  });

  if (response?.error_id !== 'SUCCESS' || !response.auth_key) {
    throw new PhilipsTvPairingError(
      response?.error_id || "La TV a refusé la demande d'appairage",
      response?.error_id || null
    );
  }

  return {
    host: config.host,
    device,
    timestamp: response.timestamp,
    authKey: response.auth_key,
  };
}

/**
 * Termine l'appairage avec le PIN affiché sur la TV, puis persiste les
 * identifiants (device id + auth_key) sur disque.
 * @param {Awaited<ReturnType<typeof pairRequest>>} state
 * @param {string} pin
 * @returns {Promise<{username: string, password: string}>}
 */
export async function pairGrant(state, pin) {
  const cleanPin = String(pin).trim();
  if (!/^\d{4,8}$/.test(cleanPin)) {
    throw new PhilipsTvPairingError('Le PIN doit être composé de chiffres', 'INVALID_PIN');
  }

  const signature = createHmac('sha1', AUTH_SHARED_KEY)
    .update(String(state.timestamp))
    .update(cleanPin)
    .digest('base64');

  const response = await request('pair/grant', {
    method: 'POST',
    username: state.device.id,
    password: state.authKey,
    body: {
      auth: {
        auth_appId: '1',
        auth_timestamp: state.timestamp,
        auth_signature: signature,
        pin: cleanPin,
      },
      device: state.device,
    },
  }).catch((err) => {
    throw new PhilipsTvPairingError(err.message, err.errorId || null);
  });

  if (response?.error_id !== 'SUCCESS') {
    throw new PhilipsTvPairingError(
      response?.error_id || "PIN refusé par la TV",
      response?.error_id || null
    );
  }

  // La table ARP contient souvent la TV juste après l'appairage : on en profite
  // pour mémoriser la MAC (nécessaire au Wake-on-LAN sur Titan OS).
  const mac = await resolveMac(state.host).catch(() => '');
  const credentials = {
    host: state.host,
    username: state.device.id,
    password: state.authKey,
    deviceName: state.device.device_name,
    pairedAt: new Date().toISOString(),
    ...(mac ? { mac } : {}),
  };
  writeStore({ ...(readStore() || {}), ...credentials });
  return { username: credentials.username, password: credentials.password };
}

// ── Wake-on-LAN ──────────────────────────────────────────────────────────────

function normalizeMac(mac) {
  return String(mac || '').replace(/[^0-9a-f]/gi, '').toLowerCase();
}

async function resolveMac(host) {
  const configured = normalizeMac(env('PHILIPS_TV_MAC') || readStore()?.mac);
  if (configured.length === 12) return configured;

  // Repli : lecture de la table ARP locale (utile en dev sur le même LAN).
  try {
    const args = process.platform === 'win32' ? ['-a', host] : ['-n', host];
    const { stdout } = await execFileAsync('arp', args, { timeout: 3000 });
    const match = stdout.match(/([0-9a-f]{2}[:-]){5}[0-9a-f]{2}/i);
    if (match) {
      const mac = normalizeMac(match[0]);
      patchStore({ mac });
      return mac;
    }
  } catch {
    // pas d'ARP disponible (souvent en Docker) : on continue sans MAC.
  }
  return '';
}

function sendMagicPacket(mac, host) {
  const hex = normalizeMac(mac);
  if (hex.length !== 12) {
    throw new PhilipsTvUnavailableError(
      'Adresse MAC inconnue — renseigne PHILIPS_TV_MAC dans .env pour l’allumage WoL'
    );
  }

  const packet = Buffer.alloc(6 + 16 * 6, 0xff);
  for (let i = 0; i < 16; i += 1) {
    Buffer.from(hex, 'hex').copy(packet, 6 + i * 6);
  }

  // Broadcast + unicast : certains routeurs/AP bloquent le broadcast dirigé,
  // et la TV en veille réseau répond parfois mieux à un paquet unicast.
  const destinations = ['255.255.255.255', host.replace(/\.\d+$/, '.255'), host].filter(
    (address, index, list) => address && list.indexOf(address) === index
  );
  const ports = [9, 7];
  const targets = destinations.flatMap((address) => ports.map((port) => ({ address, port })));

  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket('udp4');
    let pending = targets.length;
    let failed = false;

    const finish = (err) => {
      if (failed) return;
      if (err) {
        failed = true;
        socket.close();
        reject(err);
        return;
      }
      pending -= 1;
      if (pending === 0) {
        socket.close();
        resolve();
      }
    };

    socket.once('error', (err) => finish(err));
    socket.bind(() => {
      try {
        socket.setBroadcast(true);
      } catch (err) {
        finish(err);
        return;
      }
      for (const { address, port } of targets) {
        socket.send(packet, 0, packet.length, port, address, (err) => finish(err));
      }
    });
  });
}

// ── État normalisé ───────────────────────────────────────────────────────────

async function softGet(endpoint) {
  try {
    const data = await request(endpoint);
    return data ?? null;
  } catch {
    return null;
  }
}

// Les infos système et la topologie Ambilight sont statiques : inutile de les
// redemander à chaque poll (l'API jointSPACE des TV Titan OS est fragile).
const STATIC_CACHE_TTL_MS = 10 * 60 * 1000;
let systemCache = null;
let systemCacheAt = 0;
let ambilightTopologyCache = null;
let ambilightTopologyCacheAt = 0;

async function getCachedSystem() {
  if (systemCache && Date.now() - systemCacheAt < STATIC_CACHE_TTL_MS) return systemCache;
  const data = await softGet('system');
  if (data) {
    systemCache = data;
    systemCacheAt = Date.now();
  }
  return data ?? systemCache;
}

async function getCachedAmbilightTopology() {
  if (
    ambilightTopologyCache &&
    Date.now() - ambilightTopologyCacheAt < STATIC_CACHE_TTL_MS
  ) {
    return ambilightTopologyCache;
  }
  const data = await softGet('ambilight/topology');
  if (data) {
    ambilightTopologyCache = data;
    ambilightTopologyCacheAt = Date.now();
  }
  return data ?? ambilightTopologyCache;
}

/**
 * État complet de la TV, tolérant aux endpoints absents selon le firmware.
 * @returns {Promise<Object>}
 */
export async function getStatus() {
  const config = loadConfig();
  const paired = Boolean(config.username && config.password);

  if (!config.host) {
    return {
      available: false,
      paired,
      reachable: false,
      power: false,
      host: '',
      error: 'Renseigne PHILIPS_TV_HOST dans .env (adresse IP de la TV Philips).',
    };
  }

  if (!paired) {
    let system = null;
    try {
      system = await getSystemInfo();
    } catch {
      // TV peut-être éteinte : on renvoie quand même l'état « non appairée ».
    }
    return {
      available: false,
      paired: false,
      reachable: false,
      host: config.host,
      model: system?.name ?? null,
      error:
        'TV non appairée — lance `npm run tv:auth` une seule fois, TV allumée, pour saisir le code PIN.',
    };
  }

  // Sur Titan OS, l'API HTTP reste joignable en veille et peut mentir sur
  // l'état. On sonde donc le port Cast (sans auth) avant toute chose.
  const castOn = await readCastPower(config.host);

  // Sonde API séquentielle : un échec réseau signifie « TV injoignable »
  // (veille profonde, câble débranché) et non une panne serveur : on renvoie un
  // 200 explicite au frontend plutôt qu'un 503.
  // On utilise `audio/volume`, endpoint authentifié fiable : `screenstate`
  // peut couper la connexion avant même le challenge digest sur Titan OS.
  let volume = null;
  let apiReachable = false;
  let apiError = null;
  try {
    volume = await request('audio/volume');
    apiReachable = true;
  } catch (err) {
    apiError = err;
    if (err?.status === 401) throw err; // vrais identifiants invalides → 503
    if (err?.status === 404 || err?.status === 405) {
      // Endpoint absent sur certains firmwares : lecture d'activité.
      const probe = await softGet('activities/current');
      apiReachable = probe != null;
    }
  }

  const apiDetail = apiError?.message ? ` (${apiError.message})` : '';

  if (!apiReachable) {
    if (castOn === true) {
      // JointSpace coincé (connu sur Titan OS) mais la TV est bien allumée.
      return {
        available: true,
        paired: true,
        reachable: true,
        power: true,
        powerSource: 'cast',
        castOn: true,
        host: config.host,
        screenState: null,
        volume: null,
        activity: null,
        ambilight: null,
        capabilities: {
          keys: true,
          volume: false,
          ambilight: false,
          textentry: false,
          browser: false,
          sources: false,
        },
        error:
          `TV allumée, mais l’API JointSpace ne répond pas${apiDetail}. ` +
          'Redémarre complètement la TV (débranche-la 30 s) si les commandes échouent.',
      };
    }
    return {
      available: false,
      paired: true,
      reachable: false,
      power: false,
      powerSource: castOn == null ? 'api' : 'cast',
      castOn,
      host: config.host,
      error: `TV injoignable sur ${config.host || 'PHILIPS_TV_HOST'}${apiDetail}`,
    };
  }

  // Le reste des appels est volontairement séquentiel (même file digest).
  const system = await getCachedSystem();
  const activity = await softGet('activities/tv');
  const ambiPower = await softGet('ambilight/power');
  const ambiMode = await softGet('ambilight/mode');
  const ambiTopology = await getCachedAmbilightTopology();

  // Ces deux endpoints sont inutiles — et fragiles — quand le Cast donne
  // l'état d'alimentation.
  let screenState = null;
  let apiPower = null;
  if (castOn == null) {
    const powerState = await softGet('powerstate');
    const screen = await softGet('screenstate');
    screenState = screen?.screenstate ?? null;
    apiPower =
      powerState?.powerstate != null
        ? powerState.powerstate === 'On'
        : screen?.screenstate != null
          ? screen.screenstate === 'On'
          : null;
  }

  const features = system?.featuring?.jsonfeatures ?? {};
  // Le Cast est prioritaire : c'est le seul signal fiable sur Titan OS.
  const power = castOn === true ? true : castOn === false ? false : apiPower;
  const powerSource = castOn == null ? 'api' : 'cast';

  const current = volume?.current ?? null;
  const min = volume?.min ?? 0;
  const max = volume?.max ?? 60;

  return {
    available: true,
    paired: true,
    reachable: true,
    host: config.host,
    model: system?.name ?? null,
    apiVersion: system?.api_version ?? null,
    power,
    powerSource,
    castOn,
    screenState,
    volume:
      volume == null
        ? null
        : {
            current,
            min,
            max,
            muted: Boolean(volume.muted),
            percent:
              current == null || max === min
                ? null
                : Math.round(((current - min) / (max - min)) * 100),
          },
    activity: activity ?? null,
    ambilight:
      ambiPower == null && ambiMode == null && ambiTopology == null
        ? null
        : {
            power: ambiPower?.power ?? null,
            mode: ambiMode?.current ?? null,
            topology: ambiTopology ?? null,
          },
    capabilities: {
      keys: true,
      volume: volume != null,
      ambilight: Boolean(features.ambilight?.length) || ambiPower != null,
      textentry: Boolean(features.textentry?.length),
      browser: Boolean(features.activities?.includes('browser')),
      // Le changement de source passe par `activities/launch` (feature
      // `activities: ["intent"]`). Absent sur certains modèles Titan OS.
      sources: Boolean(features.activities?.includes('intent')),
    },
  };
}

// ── Commandes ────────────────────────────────────────────────────────────────

/** Envoie une touche jointSPACE (voir TV_KEYS). */
export async function sendKey(key) {
  if (!key) throw new PhilipsTvUnavailableError('Touche manquante');
  return request('input/key', { method: 'POST', body: { key } });
}

/** Envoie du texte au champ actif de la TV. */
export async function sendText(text) {
  if (!text) return null;
  return request('input/key', { method: 'POST', body: { unicode: String(text) } });
}

/** Lit l'état marche/veille sans lever d'erreur (TV éteinte = inconnu). */
function isOnFromStates(screen, powerState) {
  // `powerstate` est prioritaire quand la sonde Cast est désactivée.
  if (powerState?.powerstate != null) return powerState.powerstate === 'On';
  if (screen?.screenstate != null) return screen.screenstate === 'On';
  return null;
}

async function readPowerState() {
  const { host } = loadConfig();
  const castOn = await readCastPower(host);
  if (castOn !== null) return castOn; // signal fiable Titan OS

  const powerState = await softGet('powerstate');
  if (powerState?.powerstate != null) return isOnFromStates(null, powerState);
  const screen = await softGet('screenstate');
  return isOnFromStates(screen, null);
}

/** Attend une confirmation rapide (l'ouverture Cast peut prendre 15–30 s). */
async function waitForPowerOn(attempts = 3) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const state = await readPowerState();
    if (state === true) return true;
    if (attempt < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }
  return false;
}

/**
 * Allume (API puis Wake-on-LAN en repli) ou met en veille.
 *
 * La touche `Standby` est une bascule : on lit donc d'abord l'état pour ne
 * jamais rallumer une TV déjà en veille. À l'allumage, l'API est tentée sans
 * MAC ; le WoL n'est utilisé que si elle n'a pas fonctionné.
 *
 * @param {boolean} on
 * @returns {Promise<{ok: boolean, method: string, alreadyInState: boolean}>}
 */
export async function setPower(on) {
  const current = await readPowerState();

  if (on && current === true) {
    return { ok: true, method: 'none', alreadyInState: true };
  }
  if (!on && current === false) {
    return { ok: true, method: 'none', alreadyInState: true };
  }

  if (!on) {
    // Écriture d'état d'abord ; la touche Standby (bascule) n'est qu'un repli.
    try {
      await request('powerstate', {
        method: 'POST',
        body: { powerstate: 'Standby' },
      });
      return { ok: true, method: 'powerstate', alreadyInState: false };
    } catch {
      await sendKey(TV_KEYS.power);
      return { ok: true, method: 'key', alreadyInState: false };
    }
  }

  // Allumage : tentative API d'abord, sans exiger de MAC.
  let apiMethod = null;
  try {
    await request('screenstate', { method: 'POST', body: { screenstate: 'On' } });
    apiMethod = 'screenstate';
  } catch {
    try {
      await request('powerstate', { method: 'POST', body: { powerstate: 'On' } });
      apiMethod = 'powerstate';
    } catch {
      // API indisponible : on tentera le Wake-on-LAN ci-dessous.
    }
  }

  if (apiMethod && (await waitForPowerOn())) {
    return { ok: true, method: apiMethod, alreadyInState: false };
  }

  const { host } = loadConfig();
  const mac = await resolveMac(host);
  if (!mac) {
    throw new PhilipsTvUnavailableError(
      'Allumage impossible : MAC inconnue. Renseigne PHILIPS_TV_MAC dans .env. ' +
        'Active aussi « Wake on LAN/WLAN » dans les réglages réseau de la TV.'
    );
  }
  await sendMagicPacket(mac, host);
  return { ok: true, method: apiMethod ? `${apiMethod}+wol` : 'wol', alreadyInState: false };
}

/**
 * Règle le volume (niveau brut borné à [min, max] de la TV) et/ou le mute.
 * @param {{level?: number, muted?: boolean}} patch
 */
export async function setVolume(patch = {}) {
  const body = {};
  if (patch.level != null) {
    const level = Number(patch.level);
    if (!Number.isFinite(level)) throw new PhilipsTvUnavailableError('Volume invalide');
    // La plage réelle est lue sur la TV (souvent 0–60), pas 0–100.
    const volume = await softGet('audio/volume');
    const min = Number.isFinite(volume?.min) ? volume.min : 0;
    const max = Number.isFinite(volume?.max) ? volume.max : 60;
    body.current = Math.max(min, Math.min(max, Math.round(level)));
  }
  if (patch.muted != null) body.muted = Boolean(patch.muted);
  if (!Object.keys(body).length) return null;
  return request('audio/volume', { method: 'POST', body });
}

/**
 * Change de source via l'intent PlayTV (`activities/launch`).
 * @param {string} source Identifiant (`tv`, `hdmi-1`…) ou URI complète.
 */
export async function setSource(source) {
  let uri = source;
  if (source === 'tv') uri = '';
  else if (HDMI_URIS[source]) uri = HDMI_URIS[source];
  if (!uri) {
    // Retour à l'antenne : touche WatchTV, toujours disponible.
    return sendKey(TV_KEYS.watchTv);
  }

  const intent = {
    extras: { uri },
    action: 'org.droidtv.playtv.SELECTURI',
    component: {
      packageName: 'org.droidtv.playtv',
      className: 'org.droidtv.playtv.PlayTvActivity',
    },
  };
  return request('activities/launch', { method: 'POST', body: { intent } });
}

/** Ouvre une URL dans le navigateur de la TV (si la feature est présente). */
export async function browse(url) {
  if (!url) throw new PhilipsTvUnavailableError('URL manquante');
  return request('activities/browser', { method: 'POST', body: { url } });
}

/**
 * Contrôle l'Ambilight.
 * @param {{power?: 'On'|'Off', mode?: string, color?: {r:number,g:number,b:number}}} patch
 */
export async function setAmbilight(patch = {}) {
  const results = {};

  if (patch.power) {
    results.power = await request('ambilight/power', {
      method: 'POST',
      body: { power: patch.power === 'Off' ? 'Off' : 'On' },
    });
  }

  if (patch.mode) {
    results.mode = await request('ambilight/mode', {
      method: 'POST',
      body: { current: String(patch.mode) },
    });
  }

  if (patch.color) {
    const clampByte = (value) => Math.max(0, Math.min(255, Math.round(Number(value) || 0)));
    results.color = await request('ambilight/cached', {
      method: 'POST',
      body: {
        r: clampByte(patch.color.r),
        g: clampByte(patch.color.g),
        b: clampByte(patch.color.b),
      },
    });
  }

  return results;
}

/** Sources proposées à l'UI. */
export function listSources() {
  return [
    { id: 'tv', name: 'TV' },
    { id: 'hdmi-1', name: 'HDMI 1' },
    { id: 'hdmi-2', name: 'HDMI 2' },
    { id: 'hdmi-3', name: 'HDMI 3' },
    { id: 'hdmi-4', name: 'HDMI 4' },
  ];
}
