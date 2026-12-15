// Appairage PIN de la TV Philips (digest_auth_pairing).

import { createHmac, randomBytes } from 'node:crypto';
import { loadConfig, readStore, writeStore } from './config.js';
import { PhilipsTvPairingError } from './errors.js';
import { publicRequest, request } from './digest.js';
import { resolveMac } from './wol.js';

// Clé partagée utilisée pour signer la demande d'appairage (identique à
// haphilipsjs / Home Assistant).
const AUTH_SHARED_KEY = Buffer.from(
  'ZmVay1EQVFOaZhwQ4Kv81ypLAZNczV9sG4KkseXWn1NEk6cXmPKO/MCa9sryslvLCFMnNe4Z4CPXzToowvhHvA==',
  'base64'
);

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
