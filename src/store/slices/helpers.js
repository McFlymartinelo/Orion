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

/** Ne garde que les champs d'état renvoyés par le serveur Midea. */
function mideaStatusPatch(status) {
  const patch = {};
  if (!status) return patch;
  if (status.on != null) patch.on = status.on;
  if (status.targetTemp != null) patch.targetTemp = status.targetTemp;
  if (status.currentTemp != null) patch.currentTemp = status.currentTemp;
  if (status.mode != null) patch.mode = status.mode;
  if (status.fanSpeed != null) patch.fanSpeed = status.fanSpeed;
  if (status.humidity != null) patch.humidity = status.humidity;
  return patch;
}

/**
 * Applique la réponse de la clim (état réel relu) ou remonte l'erreur au widget.
 * @param {string} id
 * @param {{status?: Object}|null} result
 * @param {Function} [applyResult]
 */
function applyMideaResult(id, result, applyResult) {
  if (!applyResult) return;
  if (result?.status) {
    applyResult(id, {
      ...mideaStatusPatch(result.status),
      pending: false,
      offline: false,
      controlling: false,
      controlError: null,
    });
  } else {
    applyResult(id, { controlling: false });
  }
}

/**
 * Envoie une commande Midea et reflète l'état relu dans le store. Le widget
 * affiche « Synchro… » pendant l'aller-retour et l'erreur éventuelle ensuite.
 * @param {string} id
 * @param {Object} patch
 * @param {Function} [applyResult]
 */
function sendMideaControlPatch(id, patch, applyResult) {
  applyResult?.(id, { controlling: true, controlError: null });
  sendMideaControl(patch)
    .then((result) => applyMideaResult(id, result, applyResult))
    .catch((err) => {
      console.warn('[midea] contrôle :', err.message);
      applyResult?.(id, {
        controlling: false,
        pending: false,
        controlError: err.message ?? 'Commande Midea refusée',
      });
    });
}

function sendMideaTempDebounced(id, value, applyResult) {
  pendingMideaTemp = { id, value, applyResult };
  if (mideaTempTimer) clearTimeout(mideaTempTimer);
  mideaTempTimer = setTimeout(() => {
    const next = pendingMideaTemp;
    mideaTempTimer = null;
    pendingMideaTemp = null;
    if (next) sendMideaControlPatch(next.id, { targetTemp: next.value }, next.applyResult);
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
 * @param {(id: string, patch: Object) => void} [applyResult] Met à jour le store
 *   avec l'état réellement relu après la commande.
 */
export function syncClimate(device, patch, applyResult) {
  if (device?.mideaId) {
    const mideaPatch = buildMideaPatch(patch);
    if (!mideaPatch) return;
    const keys = Object.keys(mideaPatch);
    if (keys.length === 1 && keys[0] === 'targetTemp') {
      sendMideaTempDebounced(device.id, mideaPatch.targetTemp, applyResult);
      return;
    }
    clearPendingMideaTemp();
    sendMideaControlPatch(device.id, mideaPatch, applyResult);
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
      // Le pont garde le dernier état connu d'une lampe coupée au mur.
      offline: Object.keys(patch).length === 0 || light.state.reachable === false,
    };
  }
  return next;
}

/**
 * Oublie la scène Hue active si l'un des équipements modifiés en fait partie.
 * @param {{hue: {activeSceneId: string|null, scenes: Array<Object>}}} state
 * @param {Array<OrionDevice>} changed
 * @returns {Object} Patch de store, vide si rien ne change.
 */
export function dropHueScene(state, changed) {
  const scene = state.hue.scenes.find((s) => s.id === state.hue.activeSceneId);
  if (!scene || !changed.some((d) => d?.hueId && scene.lights.includes(d.hueId))) return {};
  return { hue: { ...state.hue, activeSceneId: null } };
}

/**
 * Borne une valeur numérique.
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const INTEGRATION_KEYS = [
  'kasaId',
  'matterId',
  'zigbeeId',
  'mideaId',
  'hueId',
  'yeelightId',
  'alexaId',
  'tvId',
];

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
