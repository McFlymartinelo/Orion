// Commandes de pilotage de la TV Philips (touches, alimentation, volume,
// sources, navigateur, Ambilight).

import { loadConfig } from './config.js';
import { request } from './digest.js';
import { PhilipsTvUnavailableError } from './errors.js';
import { readCastPower, softGet } from './state.js';
import { resolveMac, sendMagicPacket } from './wol.js';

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
