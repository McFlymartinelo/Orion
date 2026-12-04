import { DEVICE_TYPES, initialDevices } from '../../data/mockData';
import { buildHueState, hueLightToPatch, setHueLightState } from '../../services/hueApi';
import { buildMideaPatch, sendMideaControl } from '../../services/mideaApi';
import { buildTuyaPatch, sendTuyaControl } from '../../services/tuyaApi';
import useActivityStore from '../useActivityStore';

/**
 * @typedef {Object} OrionDevice
 * @property {string} id
 * @property {string} name
 * @property {string} type
 * @property {string} room
 * @property {boolean} [on]
 * @property {number} [brightness]
 * @property {number} [watts]
 * @property {number} [hueId]
 * @property {number} [targetTemp]
 */

/**
 * Journal local : les widgets et actions restent utilisables sans serveur.
 * @param {string} label Texte lisible de l'action.
 * @param {'device'|'scene'|'schedule'|'system'} [kind]
 */
export const logActivity = (label, kind = 'device') =>
  useActivityStore.getState().log(label, { kind });

/**
 * Libellé du journal pour une bascule d'équipement.
 * @param {OrionDevice} device
 * @param {boolean} on
 * @returns {string}
 */
export function deviceActionLabel(device, on) {
  if (device.type === DEVICE_TYPES.ALEXA) return `${device.name} · ${on ? 'activée' : 'coupée'}`;
  return `${device.name} · ${on ? 'allumée' : 'éteinte'}`;
}

/**
 * Met à jour le bridge Hue si le device a un hueId, en mode fire-and-forget.
 * L'état local est déjà mis à jour de façon optimiste avant cet appel.
 * @param {OrionDevice} device
 * @param {Object} patch
 */
export function syncHue(device, patch) {
  if (!device?.hueId) return;
  const hueState = buildHueState(patch);
  if (hueState) setHueLightState(device.hueId, hueState).catch(console.warn);
}

// Le slider de température appelle setTargetTemp à chaque déplacement : on
// regroupe les valeurs Midea pour n'envoyer que la dernière (LAN = 1 requête
// TCP par commande, inutile de saturer la clim).
let mideaTempTimer = null;
let pendingMideaTemp = null;

function sendMideaTempDebounced(value) {
  pendingMideaTemp = value;
  if (mideaTempTimer) clearTimeout(mideaTempTimer);
  mideaTempTimer = setTimeout(() => {
    const next = pendingMideaTemp;
    mideaTempTimer = null;
    pendingMideaTemp = null;
    if (next != null) sendMideaControl({ targetTemp: next }).catch(console.warn);
  }, 350);
}

/**
 * Annule une consigne Midea encore en attente.
 * @returns {void}
 */
export function clearPendingMideaTemp() {
  if (mideaTempTimer) clearTimeout(mideaTempTimer);
  mideaTempTimer = null;
  pendingMideaTemp = null;
}

/**
 * Envoie un patch clim vers le bon backend : Midea LAN en priorité (PortaSplit),
 * sinon Tuya Cloud (DrPrepare, conservé en secours).
 * @param {OrionDevice} device
 * @param {Object} patch
 */
export function syncClimate(device, patch) {
  if (device?.mideaId) {
    const mideaPatch = buildMideaPatch(patch);
    if (!mideaPatch) return;
    const keys = Object.keys(mideaPatch);
    if (keys.length === 1 && keys[0] === 'targetTemp') {
      sendMideaTempDebounced(mideaPatch.targetTemp);
      return;
    }
    clearPendingMideaTemp();
    sendMideaControl(mideaPatch).catch(console.warn);
    return;
  }
  if (device?.tuyaId) {
    const tuyaPatch = buildTuyaPatch(patch);
    if (tuyaPatch) sendTuyaControl(tuyaPatch).catch(console.warn);
  }
}

/**
 * Applique l'état réel des lumières Hue aux équipements mappés.
 * @param {Record<string, OrionDevice>} devices
 * @param {Record<string, { state?: Object }>} lights
 * @returns {Record<string, OrionDevice>}
 */
export function applyHueLightsToDevices(devices, lights) {
  const valid = Boolean(lights) && typeof lights === 'object' && !Array.isArray(lights);
  let next = devices;
  let changed = false;
  for (const device of Object.values(devices)) {
    if (!device.hueId) continue;
    const light = valid ? lights[String(device.hueId)] : null;
    const patch = hueLightToPatch(light) ?? {};
    if (!changed) {
      next = { ...devices };
      changed = true;
    }
    next[device.id] = {
      ...next[device.id],
      ...patch,
      pending: false,
      offline: Object.keys(patch).length === 0,
    };
  }
  return next;
}

/**
 * Borne une valeur numérique.
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const INTEGRATION_KEYS = ['kasaId', 'mideaId', 'hueId', 'yeelightId', 'alexaId', 'tvId'];

/**
 * Indique si un équipement possède au moins une intégration serveur.
 * @param {OrionDevice} device
 * @returns {boolean}
 */
export const hasIntegration = (device) => INTEGRATION_KEYS.some((key) => Boolean(device[key]));

/**
 * Au chargement, un équipement intégré n'est pas encore connu : on le grise.
 * @type {Record<string, OrionDevice>}
 */
export const initialHydratedDevices = Object.fromEntries(
  Object.entries(initialDevices).map(([id, device]) => [
    id,
    { ...device, pending: hasIntegration(device), offline: false },
  ])
);

/**
 * Applique un patch aux équipements qui correspondent au prédicat.
 * @param {Record<string, OrionDevice>} devices
 * @param {(device: OrionDevice) => boolean} predicate
 * @param {Object} patch
 * @returns {Record<string, OrionDevice>}
 */
export function markDevices(devices, predicate, patch) {
  let next = devices;
  let changed = false;
  for (const device of Object.values(devices)) {
    if (!predicate(device)) continue;
    if (!changed) {
      next = { ...devices };
      changed = true;
    }
    next[device.id] = { ...next[device.id], ...patch };
  }
  return next;
}
