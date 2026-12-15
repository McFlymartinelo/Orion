// État normalisé de la TV (veille, volume, source, Ambilight).

import net from 'node:net';
import { env, loadConfig } from './config.js';
import { request } from './digest.js';
import { getSystemInfo } from './pairing.js';

// Sur les TV Titan OS, `screenstate`/`powerstate` ne reflètent pas toujours la
// réalité (screenstate « Off » écran allumé, powerstate « On » en veille). Le
// récepteur Cast (8009) est le seul signal fiable : il ferme ~11 s après la
// veille et ouvre 15–30 s après le réveil. `0` désactive la sonde.
const CAST_PORT = () => Number(env('PHILIPS_TV_CAST_PORT', '8009')) || 0;
const CAST_PROBE_TIMEOUT_MS = 1200;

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
export function readCastPower(host) {
  return probeTcpPort(host, CAST_PORT());
}

export async function softGet(endpoint) {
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
