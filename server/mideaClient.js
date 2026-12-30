// Client Midea local — clim PortaSplit (protocole V3, réseau LAN).
//
// Le couple token/key est propre à l'appareil et s'obtient une seule fois via le
// compte Midea (app SmartHome / MSmartHome). Il est ensuite persisté dans
// server/.midea-token.json (ou ORION_DATA_DIR en Docker) et toutes les commandes
// passent en TCP direct sur le port 6444 : plus aucune dépendance au cloud.
//
// Port JS de msmart-ng : https://github.com/Torsten85/midea-local

import 'dotenv/config';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CloudError,
  Discover,
  FAN_SPEED,
  NetHomePlusCloud,
  OPERATIONAL_MODE,
  Security,
  SmartHomeCloud,
} from 'midea-local';
import { arrondirConsigne } from './climateScheduleCore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ORION_DATA_DIR || __dirname;
const STORE_PATH = path.join(dataDir, '.midea-token.json');

const env = (key, fallback = '') => (process.env[key] ?? fallback).trim();

export const DEFAULT_MIDEA_HOST = '192.168.1.125';

export class MideaUnavailableError extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// ── Configuration ────────────────────────────────────────────────────────────

const HOST = () => env('MIDEA_HOST', DEFAULT_MIDEA_HOST);
const PORT = () => Number(env('MIDEA_PORT', '6444')) || 6444;
const REGION = () => {
  const value = env('MIDEA_REGION', 'DE').toUpperCase();
  // `DE` est le jeu d'identifiants cloud « Europe » de msmart-ng/midea-local,
  // pas l'Allemagne. Les libs n'acceptent que DE / US / KR : on tolère les
  // valeurs géographiques évidentes en les ramenant sur DE.
  return ['EU', 'EUROPE', 'FR', 'FRANCE', 'PARIS'].includes(value) ? 'DE' : value;
};
const APP = () => env('MIDEA_APP', 'smarthome').toLowerCase();
const ACCOUNT = () => env('MIDEA_ACCOUNT');
const PASSWORD = () => env('MIDEA_PASSWORD');
const CONNECTION_TTL_SECONDS = () => {
  const value = Number(env('MIDEA_CONNECTION_TTL', '20'));
  return Number.isFinite(value) && value > 0 ? value : 20;
};

// ── Persistance token/key ────────────────────────────────────────────────────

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

function loadCredentials() {
  const stored = readStore() || {};
  return {
    host: env('MIDEA_HOST') || stored.host || DEFAULT_MIDEA_HOST,
    port: Number(env('MIDEA_PORT') || stored.port || 6444),
    token: env('MIDEA_TOKEN') || stored.token || '',
    key: env('MIDEA_KEY') || stored.key || '',
    deviceId: stored.id ?? null,
    sn: stored.sn ?? null,
  };
}

export function getMideaStorePath() {
  return STORE_PATH;
}

/** Token/key présents : la clim est pilotable sans cloud. */
export function isMideaConfigured() {
  const { token, key } = loadCredentials();
  return Boolean(token && key);
}

/** Compte Midea présent : permet de lancer l'appairage. */
export function hasMideaCredentials() {
  return Boolean(ACCOUNT() && PASSWORD());
}

// ── Cache de connexion + file d'attente ─────────────────────────────────────
// Les clim Midea n'acceptent qu'une connexion locale à la fois : on sérialise
// toutes les opérations et on ferme la connexion après quelques secondes.

let cachedDevice = null;
let cachedIdentity = null;
let queue = Promise.resolve();

function serialize(task) {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

function resetDevice() {
  cachedDevice = null;
  cachedIdentity = null;
}

/**
 * Libère immédiatement le socket TCP : la clim n'accepte qu'une connexion
 * locale à la fois, et l'app SmartHome doit pouvoir se reconnecter entre deux
 * polls. Le prochain appel réutilisera le token/key mémorisés.
 */
function releaseDevice(device) {
  try {
    device?._lan?._disconnect?.();
  } catch {
    // Détail d'implémentation de midea-local : sans conséquence si absent.
  }
}

function identityOf(stored) {
  return `${stored.host}:${stored.port}:${stored.token}:${stored.key}`;
}

async function discoverDevice(host, attempts = 3) {
  // La découverte UDP est parfois perdue (Wi-Fi / veille / Docker bridge) :
  // on retente avant de déclarer la clim injoignable.
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const device = await Discover.discoverSingle(host, {
      timeout: 5,
      discoveryPackets: 5,
      // On gère nous-mêmes l'authentification (cloud one-shot ou token/key local).
      autoConnect: false,
    });
    if (device) {
      device.setMaxConnectionLifetime(CONNECTION_TTL_SECONDS());
      return device;
    }
    if (attempt < attempts) {
      console.warn(`[midea] Pas de réponse de ${host} (tentative ${attempt}/${attempts}), on réessaie…`);
    }
  }

  throw new MideaUnavailableError(
    `Clim Midea introuvable sur ${host}:${PORT()} — vérifie qu'elle est allumée et sur le même réseau.`
  );
}

async function ensureDevice() {
  const creds = loadCredentials();
  if (!creds.token || !creds.key) {
    throw new MideaUnavailableError(
      'Token/key Midea absents. Lance `npm run midea:auth` (ou renseigne MIDEA_TOKEN / MIDEA_KEY).'
    );
  }

  const identity = identityOf(creds);
  if (cachedDevice && cachedIdentity === identity) return cachedDevice;

  const device = await discoverDevice(creds.host);
  try {
    await device.authenticate(creds.token, creds.key);
  } catch (err) {
    resetDevice();
    throw new MideaUnavailableError(
      `Authentification Midea refusée (${err.message}). Le token/key est peut-être périmé : relance \`npm run midea:auth\`.`,
      { code: err.name }
    );
  }

  cachedDevice = device;
  cachedIdentity = identity;
  return device;
}

/** Redécouvre et réauthentifie une fois si la connexion a expiré. */
async function refreshDevice(device) {
  try {
    await device.refresh();
    return device;
  } catch {
    resetDevice();
    const fresh = await ensureDevice();
    await fresh.refresh();
    return fresh;
  }
}

// ── Mapping Midea ↔ Orion ───────────────────────────────────────────────────

const MODE_FROM_MIDEA = {
  [OPERATIONAL_MODE.AUTO]: 'cool',
  [OPERATIONAL_MODE.COOL]: 'cool',
  [OPERATIONAL_MODE.DRY]: 'dry',
  [OPERATIONAL_MODE.HEAT]: 'heat',
  [OPERATIONAL_MODE.FAN_ONLY]: 'fan',
  [OPERATIONAL_MODE.SMART_DRY]: 'dry',
};

const MODE_TO_MIDEA = {
  cool: OPERATIONAL_MODE.COOL,
  dry: OPERATIONAL_MODE.DRY,
  heat: OPERATIONAL_MODE.HEAT,
  fan: OPERATIONAL_MODE.FAN_ONLY,
  auto: OPERATIONAL_MODE.AUTO,
};

const FAN_TO_MIDEA = {
  1: FAN_SPEED.LOW,
  2: FAN_SPEED.MEDIUM,
  3: FAN_SPEED.HIGH,
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function fanFromMidea(value) {
  if (value == null || Number.isNaN(Number(value))) return null;
  const speed = Number(value);
  if (speed === FAN_SPEED.AUTO) return 2;
  if (speed <= FAN_SPEED.LOW) return 1;
  if (speed <= FAN_SPEED.MEDIUM) return 2;
  return 3;
}

function resolveFanSpeed(device, speed) {
  const target = FAN_TO_MIDEA[clamp(Math.round(Number(speed)), 1, 3)];
  if (!target) return null;

  const supported = device.supportedFanSpeeds;
  if (
    device.supportsCustomFanSpeed ||
    !Array.isArray(supported) ||
    supported.length === 0
  ) {
    return target;
  }

  // Certains firmwares n'exposent que des paliers différents (20/40/60/80/100).
  return supported.reduce(
    (best, candidate) =>
      Math.abs(candidate - target) < Math.abs(best - target) ? candidate : best,
    supported[0]
  );
}

function safeRead(read) {
  try {
    return read();
  } catch {
    return null;
  }
}

function mapDeviceToOrion(device) {
  return {
    on: device.powerState,
    targetTemp: device.targetTemperature,
    currentTemp: device.indoorTemperature,
    mode: MODE_FROM_MIDEA[device.operationalMode] ?? null,
    fanSpeed: fanFromMidea(device.fanSpeed),
    humidity: device.indoorHumidity ?? null,
    outdoorTemp: device.outdoorTemperature ?? null,
    deviceError: device.errorCode ?? null,
    raw: {
      operationalMode: device.operationalMode,
      fanSpeed: device.fanSpeed,
    },
  };
}

function buildPatch(device, patch) {
  const out = {};
  if ('on' in patch && patch.on != null) out.on = Boolean(patch.on);

  if ('targetTemp' in patch && patch.targetTemp != null) {
    const min = Number(device.minTargetTemperature ?? 16);
    const max = Number(device.maxTargetTemperature ?? 30);
    out.targetTemp = clamp(arrondirConsigne(patch.targetTemp), min, max);
  }

  if ('mode' in patch && patch.mode != null) {
    const mideaMode = MODE_TO_MIDEA[String(patch.mode).toLowerCase()];
    if (!mideaMode) {
      throw new MideaUnavailableError(`Mode clim Midea inconnu : ${patch.mode}`);
    }
    const supported = device.supportedOperationModes;
    if (Array.isArray(supported) && supported.length && !supported.includes(mideaMode)) {
      throw new MideaUnavailableError(
        `Mode ${patch.mode} non supporté par cette clim (modes : ${Object.entries(
          MODE_FROM_MIDEA
        )
          .filter(([code]) => supported.includes(Number(code)))
          .map(([, name]) => name)
          .join(', ')})`
      );
    }
    out.mode = mideaMode;
  }

  if ('fanSpeed' in patch && patch.fanSpeed != null) {
    const fan = resolveFanSpeed(device, patch.fanSpeed);
    if (fan != null) out.fanSpeed = fan;
  }

  return out;
}

function applyPatch(device, patch) {
  if ('on' in patch) device.powerState = patch.on;
  if ('targetTemp' in patch) device.targetTemperature = patch.targetTemp;
  if ('mode' in patch) device.operationalMode = patch.mode;
  if ('fanSpeed' in patch) device.fanSpeed = patch.fanSpeed;
}

// ── Récupération token/key via le cloud Midea ───────────────────────────────

function udpIdFor(device, endian) {
  const idBuf = Buffer.alloc(6);
  let id = device.id;
  if (endian === 'little') {
    for (let i = 0; i < 6; i += 1) {
      idBuf[i] = id & 255;
      id = Math.floor(id / 256);
    }
  } else {
    for (let i = 5; i >= 0; i -= 1) {
      idBuf[i] = id & 255;
      id = Math.floor(id / 256);
    }
  }
  return Security.udpid(idBuf).toString('hex');
}

// Clé publique de l'app SmartHome/MSmartHome (constante de l'application, pas
// un secret utilisateur). Sert à chiffrer le compte pour le routeur régional.
const SMARTHOME_LOGIN_KEY = 'ac21b9f9cbfe4ca5a88562ef25e2b768';

function smartHomeEncryptAccount(account) {
  const digest = createHash('sha256').update(SMARTHOME_LOGIN_KEY, 'utf8').digest('hex');
  const cipher = createCipheriv(
    'aes-128-cbc',
    Buffer.from(digest.slice(0, 16), 'ascii'),
    Buffer.from(digest.slice(16, 32), 'ascii')
  );
  return Buffer.concat([cipher.update(account, 'utf8'), cipher.final()]).toString('hex');
}

/** Base `…?alias=` du proxy indiqué par le routeur SmartHome, ou null. */
function smartHomeProxyBase(masUrl) {
  let url;
  try {
    url = new URL(String(masUrl));
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !url.hostname) return null;
  const path = url.pathname === '/' ? '/mas/v5/app/proxy' : url.pathname;
  return `${url.origin}${path}?alias=`;
}

/**
 * Correctif absent de midea-local@0.1.2 : les clouds récents (surtout SmartHome)
 * rejettent `getToken` avec l'erreur 3004 « value is illegal » si l'ID de
 * l'appareil n'est pas envoyé en plus de l'udpid. Les clouds qui n'en ont pas
 * besoin ignorent simplement le champ `applianceCodes`.
 */
function withApplianceToken(BaseCloudClass) {
  return class CloudWithApplianceToken extends BaseCloudClass {
    async getToken(udpid, applianceId) {
      const data = { udpid };
      if (applianceId != null) data.applianceCodes = String(applianceId);

      const response = await this._apiRequest(
        '/v1/iot/secure/getToken',
        this._buildRequestBody(data)
      );
      if (response == null) {
        throw new CloudError('Failed to get token: null response.');
      }

      for (const item of response.tokenlist ?? []) {
        if (item?.udpId === udpid) return [item.token, item.key];
      }
      throw new CloudError(`No token/key found for udpid ${udpid}.`);
    }
  };
}

/**
 * SmartHome : un compte vit sur le serveur de sa région. Le serveur par défaut
 * répond 3102 « Account or password incorrect » pour un compte hébergé ailleurs
 * (midea-local PR 896). On interroge donc le routeur de compte avant le login,
 * et on bascule le proxy sur le `masUrl` renvoyé.
 */
class MideaSmartHomeCloud extends SmartHomeCloud {
  constructor(region, options) {
    super(region, options);
    this._routedProxy = null;
    this._routed = false;
  }

  async _apiRequest(endpoint, body) {
    const contents = JSON.stringify(body);
    const random = randomBytes(16).toString('hex');
    const sign = this._security.sign(contents, random);
    const headers = {
      'Content-Type': 'application/json',
      secretVersion: '1',
      sign,
      random,
      accessToken: this._accessToken,
    };
    const base = this._routedProxy ?? `${this._baseUrl}/mas/v5/app/proxy?alias=`;
    return this._withApiLock(() =>
      this._postRequest(`${base}${endpoint}`, { headers, rawData: contents })
    );
  }

  async route() {
    this._routedProxy = null;
    const routers = [
      [
        '/v1/unitcenter/router/user/name',
        {
          clientType: 8,
          clientSrc: 8,
          userType: '0',
          userName: smartHomeEncryptAccount(this._account),
        },
      ],
      [
        '/v1/multicloud/platform/user/route',
        { userType: '0', userName: this._account },
      ],
    ];

    for (const [endpoint, data] of routers) {
      try {
        const answer = await this._apiRequest(
          endpoint,
          this._buildRequestBody({ platformId: '1', ...data })
        );
        console.debug(
          `[midea] routeur ${endpoint} → masUrl=${answer?.masUrl ?? '(absent)'}`
        );
        const proxy = smartHomeProxyBase(answer?.masUrl);
        if (proxy) {
          this._routedProxy = proxy;
          console.debug(`[midea] proxy régional = ${proxy}`);
          return;
        }
      } catch (err) {
        console.debug(
          `[midea] routeur ${endpoint} en échec (${err?.code ?? 'réseau'}) : ${err.message}`
        );
        // Réseau HS : inutile d'essayer l'autre routeur, le login échouera aussi.
        if (err?.code == null) return;
      }
    }
  }

  async login(force = false) {
    if (!this._routed) {
      await this.route();
      this._routed = true;
    }
    return super.login(force);
  }

  async getToken(udpid, applianceId) {
    const data = { udpid };
    if (applianceId != null) data.applianceCodes = String(applianceId);

    const response = await this._apiRequest(
      '/v1/iot/secure/getToken',
      this._buildRequestBody(data)
    );
    if (response == null) {
      throw new CloudError('Failed to get token: null response.');
    }
    for (const item of response.tokenlist ?? []) {
      if (item?.udpId === udpid) return [item.token, item.key];
    }
    throw new CloudError(`No token/key found for udpid ${udpid}.`);
  }
}

function createCloud(appName, { account, password }) {
  if (appName === 'nethome') {
    const CloudClass = withApplianceToken(NetHomePlusCloud);
    return new CloudClass(REGION(), { account, password });
  }
  return new MideaSmartHomeCloud(REGION(), { account, password });
}

function describeCloudError(appName, err) {
  const code = err?.code != null ? ` (${err.code})` : '';
  let message = `${appName}${code} : ${err.message}`;
  if (err?.code === 3102) {
    message +=
      ' — email/mot de passe SmartHome refusé. Vérifie la connexion dans l’app, ou réinitialise le mot de passe. Le compte doit être un compte SmartHome (pas NetHome Plus).';
  }
  return message;
}

/**
 * Récupère token/key depuis le compte Midea et authentifie l'appareil.
 * `app` : 'smarthome' (défaut), 'nethome' ou 'auto' (essaie les deux).
 */
async function authenticateWithCloud(device, { account, password, app }) {
  const apps =
    app === 'auto' ? ['smarthome', 'nethome'] : [app === 'nethome' ? 'nethome' : 'smarthome'];
  const errors = [];

  for (const appName of apps) {
    let cloud;
    try {
      cloud = createCloud(appName, { account, password });
      await cloud.login();
    } catch (err) {
      errors.push(describeCloudError(`${appName} login`, err));
      continue;
    }

    for (const endian of ['little', 'big']) {
      const udpid = udpIdFor(device, endian);
      let token;
      let key;
      try {
        [token, key] = await cloud.getToken(udpid, device.id);
      } catch (err) {
        errors.push(`${appName}/${endian} token : ${err.message}`);
        continue;
      }

      try {
        await device.authenticate(token, key);
        return { token, key, app: appName, region: REGION(), udpid };
      } catch (err) {
        errors.push(`${appName}/${endian} auth : ${err.message}`);
      }
    }
  }

  throw new MideaUnavailableError(
    `Impossible d'obtenir le token/key Midea. ${errors.join(' | ')}`,
    { code: 'CLOUD_AUTH_FAILED' }
  );
}

// ── API publique ─────────────────────────────────────────────────────────────

/** Découverte locale (sans cloud) : utile pour vérifier IP / SN / protocole. */
export async function discoverMidea(host = HOST()) {
  try {
    const device = await discoverDevice(host);
    return [
      {
        ip: device.ip,
        port: device.port,
        id: device.id,
        sn: device.sn,
        name: device.name,
        version: device.version,
        configured: Boolean(loadCredentials().token && loadCredentials().key),
      },
    ];
  } catch (err) {
    if (err instanceof MideaUnavailableError) return [];
    throw err;
  }
}

/**
 * Login cloud one-shot : récupère token/key, vérifie l'accès local et persiste.
 * À lancer via `npm run midea:auth`.
 */
export async function authenticateMidea({
  host = HOST(),
  account = ACCOUNT(),
  password = PASSWORD(),
  app = APP(),
} = {}) {
  if (!account || !password) {
    throw new MideaUnavailableError(
      'MIDEA_ACCOUNT et MIDEA_PASSWORD doivent être renseignés dans .env pour le premier appairage.'
    );
  }

  const device = await discoverDevice(host);
  try {
    const credentials = await authenticateWithCloud(device, { account, password, app });

    // Vérifie que l'appareil répond réellement avec ces identifiants.
    await device.refresh();

    const stored = {
      host: device.ip,
      port: device.port,
      id: device.id,
      sn: device.sn,
      name: device.name,
      version: device.version,
      token: credentials.token,
      key: credentials.key,
      app: credentials.app,
      region: credentials.region,
      savedAt: new Date().toISOString(),
    };
    writeStore(stored);

    const status = mapDeviceToOrion(device);
    cachedDevice = device;
    cachedIdentity = identityOf(stored);

    return {
      host: stored.host,
      port: stored.port,
      id: stored.id,
      sn: stored.sn,
      name: stored.name,
      version: stored.version,
      app: stored.app,
      region: stored.region,
      status,
    };
  } finally {
    // Le script CLI doit pouvoir se terminer (pas de socket TCP ouvert).
    releaseDevice(device);
  }
}

/** État normalisé pour Orion : { on, targetTemp, currentTemp, mode, fanSpeed }. */
export function getStatus() {
  return serialize(async () => {
    let device = await ensureDevice();
    device = await refreshDevice(device);
    try {
      return mapDeviceToOrion(device);
    } finally {
      releaseDevice(device);
    }
  });
}

/** Détail diagnostic (capacités, modes et vitesses supportés). */
export function getDiagnostics() {
  return serialize(async () => {
    let device = await ensureDevice();
    device = await refreshDevice(device);
    try {
      return {
        ...mapDeviceToOrion(device),
        ip: device.ip,
        port: device.port,
        id: device.id,
        sn: device.sn,
        name: device.name,
        version: device.version,
        supportedModes: device.supportedOperationModes,
        supportedFanSpeeds: device.supportedFanSpeeds,
        supportsHeat: device.supportedOperationModes?.includes(OPERATIONAL_MODE.HEAT) ?? null,
        capabilities: safeRead(() => device.capabilitiesDict()),
      };
    } finally {
      releaseDevice(device);
    }
  });
}

/**
 * Envoie un patch Orion { on?, targetTemp?, mode?, fanSpeed? } à la clim.
 * Renvoie l'état relu après application.
 */
export function sendControl(patch) {
  return serialize(async () => {
    let device = await ensureDevice();
    device = await refreshDevice(device);

    try {
      const commands = buildPatch(device, patch ?? {});
      if (Object.keys(commands).length === 0) {
        throw new MideaUnavailableError('Aucune commande Midea à envoyer (patch vide)');
      }

      applyPatch(device, commands);
      await device.apply();

      // Relit l'état réel (la clim peut arrondir la température ou refuser un mode).
      try {
        await device.refresh();
      } catch {
        // La commande est partie : on renvoie au moins l'état local.
      }
      return mapDeviceToOrion(device);
    } finally {
      releaseDevice(device);
    }
  });
}
