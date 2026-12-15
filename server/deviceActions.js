// Exécution d'actions domotiques côté serveur (programmations même tablette
// éteinte). Le mapping id Orion → intégration vient de `src/data/mockData.js`,
// seule source de vérité des équipements et des scènes.

import { initialDevices, scenes } from '../src/data/mockData.js';
import { buildHueState } from './hueState.js';
import { setLightState } from './hueClient.js';
import { setStripState } from './yeelightClient.js';
import { setPlugPower } from './kasaClient.js';
import { setMatterState } from './matterClient.js';
import { setZigbeeState } from './zigbeeClient.js';
import { sendControl as sendMideaControl } from './mideaClient.js';
import { sendClimateCommands } from './tuyaClient.js';
import { setDeviceState as setAlexaDeviceState } from './alexaClient.js';
import { setPower as setTvPower, setAmbilight as setTvAmbilight } from './philipsTvClient.js';

function pick(source, keys) {
  const out = {};
  for (const key of keys) {
    if (source[key] !== undefined) out[key] = source[key];
  }
  return out;
}

/**
 * Applique un patch à un équipement Orion en appelant la bonne intégration
 * serveur. Les intégrations non concernées sont ignorées silencieusement.
 * @param {string} deviceId Identifiant Orion (ex. `hue-salon-1`).
 * @param {Object} patch Champs à modifier (`on`, `brightness`, `color`, `targetTemp`…).
 * @returns {Promise<{applied: string[], failed: Array<{integration: string, error: string}>}>}
 */
export async function applyDevicePatch(deviceId, patch = {}) {
  const device = initialDevices[deviceId];
  if (!device) throw new Error(`Équipement inconnu : ${deviceId}`);

  /** @type {Array<{integration: string, run: () => Promise<unknown>}>} */
  const tasks = [];

  if (device.tvId) {
    if (typeof patch.on === 'boolean') {
      tasks.push({ integration: 'tv', run: () => setTvPower(patch.on) });
    }
    if (patch.ambilight && typeof patch.ambilight === 'object') {
      tasks.push({ integration: 'tv-ambilight', run: () => setTvAmbilight(patch.ambilight) });
    }
  }

  if (device.mideaId) {
    const body = pick(patch, ['on', 'targetTemp', 'mode', 'fanSpeed']);
    if (Object.keys(body).length) {
      tasks.push({ integration: 'midea', run: () => sendMideaControl(body) });
    }
  } else if (device.tuyaId) {
    const body = pick(patch, ['on', 'targetTemp', 'mode', 'fanSpeed']);
    if (Object.keys(body).length) {
      tasks.push({ integration: 'tuya', run: () => sendClimateCommands(body) });
    }
  }

  if (device.hueId) {
    const state = buildHueState(patch);
    if (state) {
      tasks.push({
        integration: 'hue',
        run: () => setLightState(String(device.hueId), state),
      });
    }
  }

  if (device.yeelightId) {
    const body = pick(patch, ['on', 'brightness', 'color']);
    if (Object.keys(body).length) {
      tasks.push({ integration: 'yeelight', run: () => setStripState(device.id, body) });
    }
  }

  if (device.kasaId && typeof patch.on === 'boolean') {
    tasks.push({ integration: 'kasa', run: () => setPlugPower(device.id, patch.on) });
  }

  if (device.matterId) {
    const body = pick(patch, ['on', 'brightness']);
    if (Object.keys(body).length) {
      tasks.push({ integration: 'matter', run: () => setMatterState(device.id, body) });
    }
  }

  if (device.zigbeeId) {
    const body = {};
    if (typeof patch.on === 'boolean') body.on = patch.on;
    if (patch.targetTemp != null) body.targetTemp = patch.targetTemp;
    if (['off', 'heat', 'auto'].includes(patch.mode)) body.mode = patch.mode;
    if (Object.keys(body).length) {
      tasks.push({ integration: 'zigbee', run: () => setZigbeeState(device.id, body) });
    }
  }

  if (device.alexaId && typeof patch.on === 'boolean') {
    tasks.push({ integration: 'alexa', run: () => setAlexaDeviceState(device.id, { on: patch.on }) });
  }

  const applied = [];
  const failed = [];
  for (const task of tasks) {
    try {
      await task.run();
      applied.push(task.integration);
    } catch (err) {
      failed.push({ integration: task.integration, error: err?.message ?? String(err) });
    }
  }
  return { applied, failed };
}

/**
 * Applique une scène Orion côté serveur (tous ses `deviceStates`).
 * @param {string} sceneId
 * @returns {Promise<{applied: string[], failed: Array<{integration: string, error: string}>}>}
 */
export async function applySceneOnServer(sceneId) {
  const scene = scenes.find((item) => item.id === sceneId);
  if (!scene) throw new Error(`Scène inconnue : ${sceneId}`);
  const applied = [];
  const failed = [];
  for (const [deviceId, patch] of Object.entries(scene.deviceStates ?? {})) {
    if (!initialDevices[deviceId]) continue;
    try {
      const result = await applyDevicePatch(deviceId, patch);
      applied.push(...result.applied);
      failed.push(...result.failed);
    } catch (err) {
      failed.push({ integration: deviceId, error: err?.message ?? String(err) });
    }
  }
  return { applied, failed };
}

/**
 * Applique une programmation d'équipement côté serveur.
 * @param {{device: string, on?: boolean, mode?: string, targetTemp?: number}} schedule
 */
export async function applyDeviceScheduleOnServer(schedule) {
  const patch = {};
  if (typeof schedule.on === 'boolean') patch.on = schedule.on;
  if (typeof schedule.mode === 'string') patch.mode = schedule.mode;
  if (Number.isFinite(schedule.targetTemp)) patch.targetTemp = schedule.targetTemp;
  if (!Object.keys(patch).length) return { applied: [], failed: [] };
  return applyDevicePatch(schedule.device, patch);
}
