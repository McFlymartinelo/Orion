import { create } from 'zustand';
import {
  initialDevices,
  rooms,
  scenes,
  weather,
  DEVICE_TYPES,
  LIGHT_DEVICE_TYPES,
} from '../data/mockData';
import { fetchNetatmoData, NetatmoUnavailableError } from '../services/netatmoApi';
import { setHueLightState, buildHueState, fetchHueLights, fetchHueScenes, recallHueScene, hueLightToPatch } from '../services/hueApi';
import { fetchTuyaStatus, sendTuyaControl, buildTuyaPatch } from '../services/tuyaApi';
import { fetchMideaStatus, sendMideaControl, buildMideaPatch } from '../services/mideaApi';
import { fetchKasaStatuses, syncKasa } from '../services/kasaApi';
import { fetchYeelightStatuses, syncYeelight } from '../services/yeelightApi';
import { fetchAlexaDevices, syncAlexa } from '../services/alexaApi';
import useActivityStore from './useActivityStore';

/** Journal local : les widgets et actions restent utilisables sans serveur. */
const logActivity = (label, kind = 'device') =>
  useActivityStore.getState().log(label, { kind });

function deviceActionLabel(device, on) {
  if (device.type === DEVICE_TYPES.ALEXA) return `${device.name} · ${on ? 'activée' : 'coupée'}`;
  return `${device.name} · ${on ? 'allumée' : 'éteinte'}`;
}

// Met à jour le bridge Hue si le device a un hueId, en mode fire-and-forget.
// L'état local est déjà mis à jour de façon optimiste avant cet appel.
function syncHue(device, patch) {
  if (!device?.hueId) return;
  const hueState = buildHueState(patch);
  if (hueState) setHueLightState(device.hueId, hueState).catch(console.warn);
}

/** Applique le résultat Yeelight dans le store après un PUT. */
function applyYeelightResult(id, patch) {
  useOrionStore.setState((state) => {
    const device = state.devices[id];
    if (!device) return {};
    return { devices: { ...state.devices, [id]: { ...device, ...patch } } };
  });
}

/** Applique le résultat Alexa dans le store après un PUT. */
function applyAlexaResult(id, patch) {
  useOrionStore.setState((state) => {
    const device = state.devices[id];
    if (!device) return {};
    return { devices: { ...state.devices, [id]: { ...device, ...patch } } };
  });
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

function clearPendingMideaTemp() {
  if (mideaTempTimer) clearTimeout(mideaTempTimer);
  mideaTempTimer = null;
  pendingMideaTemp = null;
}

// Envoie un patch clim vers le bon backend : Midea LAN en priorité (PortaSplit),
// sinon Tuya Cloud (DrPrepare, conservé en secours).
function syncClimate(device, patch) {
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

function applyHueLightsToDevices(devices, lights) {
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

function applyKasaResult(id, patch) {
  useOrionStore.setState((state) => {
    const device = state.devices[id];
    if (!device) return {};
    return { devices: { ...state.devices, [id]: { ...device, ...patch } } };
  });
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const INTEGRATION_KEYS = ['kasaId', 'mideaId', 'hueId', 'yeelightId', 'alexaId'];
const hasIntegration = (device) => INTEGRATION_KEYS.some((key) => Boolean(device[key]));

/** Au chargement, un équipement intégré n'est pas encore connu : on le grise. */
const initialHydratedDevices = Object.fromEntries(
  Object.entries(initialDevices).map(([id, device]) => [
    id,
    { ...device, pending: hasIntegration(device), offline: false },
  ])
);

/** Applique un patch aux équipements qui correspondent au prédicat. */
function markDevices(devices, predicate, patch) {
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

const useOrionStore = create((set, get) => ({
  // --- État statique du plan ---
  rooms,
  scenes,

  // --- Météo / ambiance (condition ciel simulée, températures via Netatmo) ---
  outdoorCondition: weather.condition,

  // --- Station météo Netatmo (intérieur/extérieur) ---
  // `connected` indique si les dernières données proviennent réellement de l'API
  // Netatmo (via le proxy /server) ou des valeurs de secours simulées.
  netatmo: {
    indoorTemp: weather.indoorTemp,
    indoorHumidity: weather.indoorHumidity,
    outdoorTemp: weather.outdoorTemp,
    outdoorHumidity: weather.outdoorHumidity,
    co2: null,
    pressure: null,
    absolutePressure: null,
    noise: null,
    pressureTrend: null,
    tempTrend: null,
    outdoorTempTrend: null,
    moduleName: null,
    lastSeen: null,
    connected: false,
    syncing: false,
    error: null,
  },

  syncNetatmo: async () => {
    set((state) => ({ netatmo: { ...state.netatmo, syncing: true } }));
    try {
      const data = await fetchNetatmoData();
      set((state) => ({
        netatmo: {
          ...state.netatmo,
          ...Object.fromEntries(Object.entries(data).filter(([, v]) => v !== null)),
          connected: true,
          syncing: false,
          error: null,
        },
      }));
    } catch (err) {
      const message = err instanceof NetatmoUnavailableError ? err.message : 'Erreur inconnue';
      set((state) => ({
        netatmo: { ...state.netatmo, connected: false, syncing: false, error: message },
      }));
    }
  },

  // --- État des équipements ---
  devices: initialHydratedDevices,

  // --- Sélection contextuelle (overlay du panneau droit) ---
  selectedDeviceId: null,
  activeScene: null,
  floorPlanMode: '2d',

  selectDevice: (id) => set({ selectedDeviceId: id, activeScene: null }),
  clearSelection: () => set({ selectedDeviceId: null }),
  setFloorPlanMode: (mode) => set({ floorPlanMode: mode }),

  // --- Connexion Hue (scènes de l'app Philips) ---
  hue: {
    connected: false,
    syncing: false,
    error: null,
    scenes: [],
    lastSeen: null,
    activeSceneId: null,
  },

  /** Récupère l'état réel des lampes Hue et écrase les valeurs mock du store. */
  syncHueStatus: async () => {
    set((state) => ({ hue: { ...state.hue, syncing: true } }));
    try {
      const lights = await fetchHueLights();
      const devices = applyHueLightsToDevices(get().devices, lights);
      set((state) => ({
        devices,
        hue: {
          ...state.hue,
          connected: true,
          syncing: false,
          error: null,
          lastSeen: Date.now(),
        },
      }));
    } catch (err) {
      set((state) => ({
        devices: markDevices(state.devices, (d) => Boolean(d.hueId), {
          pending: false,
          offline: true,
        }),
        hue: {
          ...state.hue,
          connected: false,
          syncing: false,
          error: err.message ?? 'Erreur Hue',
        },
      }));
    }
  },

  syncHueScenes: async () => {
    set((state) => ({ hue: { ...state.hue, syncing: true } }));
    try {
      const data = await fetchHueScenes();
      const scenes = Array.isArray(data.scenes) ? data.scenes : [];
      set((state) => ({
        hue: {
          ...state.hue,
          connected: true,
          syncing: false,
          error: null,
          scenes,
          lastSeen: Date.now(),
        },
      }));
    } catch (err) {
      set((state) => ({
        hue: {
          ...state.hue,
          connected: false,
          syncing: false,
          error: err.message ?? 'Erreur Hue',
        },
      }));
    }
  },

  applyHueScene: async (sceneId) => {
    try {
      const result = await recallHueScene(sceneId);
      const devices = applyHueLightsToDevices(get().devices, result.lights);
      logActivity('Scène Hue · appliquée', 'scene');
      set((state) => ({
        devices,
        activeScene: null,
        hue: { ...state.hue, connected: true, error: null, activeSceneId: sceneId },
      }));
    } catch (err) {
      set((state) => ({
        hue: { ...state.hue, error: err.message ?? 'Impossible d’appliquer la scène Hue' },
      }));
    }
  },

  // --- Connexion Tuya (clim DrPrepare) ---
  tuya: {
    connected: false,
    syncing: false,
    error: null,
    lastSeen: null,
  },

  syncTuyaStatus: async () => {
    const clim = get().devices['clim-mobile'];
    if (!clim?.tuyaId) return;
    set((state) => ({ tuya: { ...state.tuya, syncing: true } }));
    try {
      const status = await fetchTuyaStatus();
      const patch = {};
      if (status.on != null) patch.on = status.on;
      if (status.targetTemp != null) patch.targetTemp = status.targetTemp;
      if (status.currentTemp != null) patch.currentTemp = status.currentTemp;
      if (status.mode != null) patch.mode = status.mode;
      if (status.fanSpeed != null) patch.fanSpeed = status.fanSpeed;

      set((state) => ({
        devices: {
          ...state.devices,
          'clim-mobile': { ...state.devices['clim-mobile'], ...patch },
        },
        tuya: {
          connected: true,
          syncing: false,
          error: null,
          lastSeen: Date.now(),
        },
      }));
    } catch (err) {
      set((state) => ({
        tuya: {
          ...state.tuya,
          connected: false,
          syncing: false,
          error: err.message ?? 'Erreur Tuya',
        },
      }));
    }
  },

  // --- Connexion Midea (clim PortaSplit, LAN local) ---
  midea: {
    connected: false,
    syncing: false,
    error: null,
    lastSeen: null,
  },

  syncMideaStatus: async () => {
    const clim = get().devices['clim-mobile'];
    if (!clim?.mideaId) return;
    set((state) => ({ midea: { ...state.midea, syncing: true } }));
    try {
      const status = await fetchMideaStatus();
      const patch = {};
      if (status.on != null) patch.on = status.on;
      if (status.targetTemp != null) patch.targetTemp = status.targetTemp;
      if (status.currentTemp != null) patch.currentTemp = status.currentTemp;
      if (status.mode != null) patch.mode = status.mode;
      if (status.fanSpeed != null) patch.fanSpeed = status.fanSpeed;

      set((state) => ({
        devices: {
          ...state.devices,
          'clim-mobile': {
            ...state.devices['clim-mobile'],
            ...patch,
            pending: false,
            offline: false,
          },
        },
        midea: {
          connected: true,
          syncing: false,
          error: null,
          lastSeen: Date.now(),
        },
      }));
    } catch (err) {
      set((state) => ({
        devices: {
          ...state.devices,
          'clim-mobile': {
            ...state.devices['clim-mobile'],
            pending: false,
            offline: true,
          },
        },
        midea: {
          ...state.midea,
          connected: false,
          syncing: false,
          error: err.message ?? 'Erreur Midea',
        },
      }));
    }
  },

  // --- Connexion Kasa (prises TP-Link) ---
  kasa: {
    connected: false,
    syncing: false,
    error: null,
    lastSeen: null,
  },

  syncKasaStatus: async () => {
    const plugs = Object.values(get().devices).filter((d) => d.kasaId);
    if (!plugs.length) return;
    set((state) => ({ kasa: { ...state.kasa, syncing: true } }));
    try {
      const statuses = await fetchKasaStatuses();
      const devices = { ...get().devices };
      let anyOk = false;
      let lastError = null;

      for (const status of statuses) {
        if (!devices[status.id]?.kasaId) continue;
        if (status.error) {
          lastError = status.error;
          devices[status.id] = { ...devices[status.id], pending: false, offline: true };
          continue;
        }
        anyOk = true;
        devices[status.id] = {
          ...devices[status.id],
          pending: false,
          offline: false,
          on: status.on,
          watts: status.watts ?? 0,
          voltage: status.voltage ?? null,
          energyKwh: status.energyKwh ?? null,
          hasEmeter: status.hasEmeter ?? devices[status.id].hasEmeter,
        };
      }

      set({
        devices,
        kasa: {
          connected: anyOk,
          syncing: false,
          error: anyOk ? null : lastError ?? 'Aucune prise Kasa joignable',
          lastSeen: anyOk ? Date.now() : get().kasa.lastSeen,
        },
      });
    } catch (err) {
      set((state) => ({
        devices: markDevices(state.devices, (d) => Boolean(d.kasaId), {
          pending: false,
          offline: true,
        }),
        kasa: {
          ...state.kasa,
          connected: false,
          syncing: false,
          error: err.message ?? 'Erreur Kasa',
        },
      }));
    }
  },

  // --- Connexion Yeelight (rubans LED) ---
  yeelight: {
    connected: false,
    syncing: false,
    error: null,
    lastSeen: null,
  },

  syncYeelightStatus: async () => {
    const strips = Object.values(get().devices).filter((d) => d.yeelightId);
    if (!strips.length) return;
    set((state) => ({ yeelight: { ...state.yeelight, syncing: true } }));
    try {
      const statuses = await fetchYeelightStatuses();
      const devices = { ...get().devices };
      let anyOk = false;
      let lastError = null;

      for (const status of statuses) {
        if (!devices[status.id]?.yeelightId) continue;
        if (status.error) {
          lastError = status.error;
          devices[status.id] = { ...devices[status.id], pending: false, offline: true };
          continue;
        }
        anyOk = true;
        devices[status.id] = {
          ...devices[status.id],
          pending: false,
          offline: false,
          on: status.on,
          brightness: status.brightness ?? devices[status.id].brightness,
          color: status.color ?? devices[status.id].color,
        };
      }

      set({
        devices,
        yeelight: {
          connected: anyOk,
          syncing: false,
          error: anyOk ? null : lastError ?? 'Aucun ruban Yeelight joignable',
          lastSeen: anyOk ? Date.now() : get().yeelight.lastSeen,
        },
      });
    } catch (err) {
      set((state) => ({
        devices: markDevices(state.devices, (d) => Boolean(d.yeelightId), {
          pending: false,
          offline: true,
        }),
        yeelight: {
          ...state.yeelight,
          connected: false,
          syncing: false,
          error: err.message ?? 'Erreur Yeelight',
        },
      }));
    }
  },

  // --- Connexion Alexa ---
  alexa: {
    connected: false,
    syncing: false,
    error: null,
    lastSeen: null,
    authUrl: null,
  },

  syncAlexaStatus: async () => {
    const echoes = Object.values(get().devices).filter((d) => d.alexaId);
    if (!echoes.length) return;
    set((state) => ({ alexa: { ...state.alexa, syncing: true } }));
    try {
      const statuses = await fetchAlexaDevices();
      const devices = { ...get().devices };
      let anyOk = false;
      let lastError = null;

      for (const status of statuses) {
        if (!devices[status.id]?.alexaId) continue;
        if (status.error) {
          lastError = status.error;
          devices[status.id] = { ...devices[status.id], pending: false, offline: true };
          continue;
        }
        anyOk = true;
        const patch = { pending: false, offline: false };
        if (status.on != null) patch.on = status.on;
        if (status.volume != null) patch.volume = status.volume;
        devices[status.id] = { ...devices[status.id], ...patch };
      }

      set({
        devices,
        alexa: {
          connected: anyOk,
          syncing: false,
          error: anyOk ? null : lastError ?? 'Aucun Echo joignable',
          lastSeen: anyOk ? Date.now() : get().alexa.lastSeen,
          authUrl: null,
        },
      });
    } catch (err) {
      set((state) => ({
        devices: markDevices(state.devices, (d) => Boolean(d.alexaId), {
          pending: false,
          offline: true,
        }),
        alexa: {
          ...state.alexa,
          connected: false,
          syncing: false,
          error: err.message ?? 'Erreur Alexa',
          authUrl: null,
        },
      }));
    }
  },

  // --- Actions génériques ---
  toggleDevice: (id) =>
    set((state) => {
      const device = state.devices[id];
      if (!device) return {};
      const on = !device.on;
      logActivity(deviceActionLabel(device, on));
      syncHue(device, { on });
      syncClimate(device, { on });
      syncKasa(device, { on }, applyKasaResult);
      syncYeelight(device, { on }, applyYeelightResult);
      syncAlexa(device, { on }, applyAlexaResult);
      // Clim et prise Kasa restent indépendants (pas de syncPowerPlug).
      return { devices: { ...state.devices, [id]: { ...device, on } } };
    }),

  updateDevice: (id, patch) =>
    set((state) => {
      const device = state.devices[id];
      if (!device) return {};
      if ('volume' in patch && device.alexaId) {
        syncAlexa(device, { volume: patch.volume }, applyAlexaResult);
      }
      return { devices: { ...state.devices, [id]: { ...device, ...patch } } };
    }),

  /** Fait parler un Echo (TTS). */
  speakAlexa: (id, text) => {
    const device = get().devices[id];
    if (!device?.alexaId || !text?.trim()) return;
    logActivity(`${device.name} · message vocal`);
    syncAlexa(device, { speak: text.trim() }, applyAlexaResult);
  },

  /** Coupe la lecture / TTS en cours sur un Echo. */
  stopAlexa: (id) => {
    const device = get().devices[id];
    if (!device?.alexaId) return;
    syncAlexa(device, { stop: true }, applyAlexaResult);
  },

  // --- Lumières (Hue / Hue Play / Yeelight) ---
  setBrightness: (id, brightness) =>
    set((state) => {
      const device = state.devices[id];
      if (!device) return {};
      const value = clamp(Math.round(brightness), 0, 100);
      const on = value > 0;
      syncHue(device, { on, brightness: value });
      // Yeelight : éviter un set_power à chaque slider (cause un clignotement)
      const yeelightPatch = { brightness: value };
      if (on !== Boolean(device.on)) yeelightPatch.on = on;
      syncYeelight(device, yeelightPatch, applyYeelightResult);
      return { devices: { ...state.devices, [id]: { ...device, brightness: value, on } } };
    }),

  setColor: (id, color) =>
    set((state) => {
      const device = state.devices[id];
      if (!device) return {};
      syncHue(device, { color });
      const yeelightPatch = { color };
      if (!device.on) yeelightPatch.on = true;
      syncYeelight(device, yeelightPatch, applyYeelightResult);
      return { devices: { ...state.devices, [id]: { ...device, color, kelvin: undefined, on: true } } };
    }),

  setKelvin: (id, kelvin) =>
    set((state) => {
      const device = state.devices[id];
      if (!device) return {};
      syncHue(device, { kelvin });
      return { devices: { ...state.devices, [id]: { ...device, kelvin, color: undefined } } };
    }),

  // --- Prises TP-Link ---
  setWatts: (id, watts) =>
    set((state) => {
      const device = state.devices[id];
      if (!device) return {};
      return { devices: { ...state.devices, [id]: { ...device, watts } } };
    }),

  // --- Climatisation (thermostat / Tuya) ---
  setTargetTemp: (id, temp) =>
    set((state) => {
      const device = state.devices[id];
      if (!device) return {};
      const value = clamp(Math.round(temp), 16, 30);
      syncClimate(device, { targetTemp: value });
      return {
        devices: {
          ...state.devices,
          [id]: { ...device, targetTemp: value },
        },
      };
    }),

  adjustTargetTemp: (id, delta) => {
    const device = get().devices[id];
    if (!device) return;
    get().setTargetTemp(id, (device.targetTemp ?? 21) + delta);
  },

  setClimateMode: (id, mode) =>
    set((state) => {
      const device = state.devices[id];
      if (!device) return {};
      const modeLabel = { cool: 'Froid', fan: 'Ventilation', dry: 'Déshumidification' }[mode] ?? mode;
      logActivity(`${device.name} · mode ${modeLabel}`);
      syncClimate(device, { mode });
      return { devices: { ...state.devices, [id]: { ...device, mode } } };
    }),

  setFanSpeed: (id, fanSpeed) =>
    set((state) => {
      const device = state.devices[id];
      if (!device) return {};
      const value = clamp(fanSpeed, 1, 3);
      syncClimate(device, { fanSpeed: value });
      return {
        devices: {
          ...state.devices,
          [id]: { ...device, fanSpeed: value },
        },
      };
    }),

  // --- Scènes globales (1-tap) ---
  // Si scene.toggle et déjà active → applique l'extinction (deviceStatesOff ou on:false).
  applyScene: (sceneId) =>
    set((state) => {
      const scene = state.scenes.find((s) => s.id === sceneId);
      if (!scene) return {};

      const turningOff = Boolean(scene.toggle && state.activeScene === sceneId);
      logActivity(
        `Scène « ${scene.label} »${turningOff ? ' · extinction' : ''}`,
        'scene'
      );
      const states = turningOff
        ? scene.deviceStatesOff ??
          Object.fromEntries(Object.keys(scene.deviceStates).map((id) => [id, { on: false }]))
        : scene.deviceStates;

      let devices = { ...state.devices };
      Object.entries(states).forEach(([deviceId, patch]) => {
        const device = devices[deviceId];
        if (!device) return;
        devices[deviceId] = { ...device, ...patch };
        syncHue(device, patch);
        syncClimate(device, patch);
        syncKasa(device, patch, applyKasaResult);
        syncYeelight(device, patch, applyYeelightResult);
      });
      return { devices, activeScene: turningOff ? null : sceneId };
    }),

  /**
   * Allume / éteint toutes les lumières (Hue, Hue Play, Yeelight) d'une pièce.
   * Si au moins une est allumée → tout éteint, sinon tout allume.
   */
  toggleRoomLights: (roomId) =>
    set((state) => {
      const lights = Object.values(state.devices).filter(
        (d) => d.room === roomId && LIGHT_DEVICE_TYPES.has(d.type)
      );
      if (!lights.length) return {};

      const turnOn = !lights.some((d) => d.on);
      const roomName = state.rooms.find((room) => room.id === roomId)?.name ?? roomId;
      logActivity(`${roomName} · lumières ${turnOn ? 'allumées' : 'éteintes'}`, 'scene');
      let devices = { ...state.devices };

      for (const light of lights) {
        const patch = { on: turnOn };
        const current = devices[light.id];
        devices[light.id] = { ...current, ...patch };
        syncHue(current, patch);
        syncYeelight(current, patch, applyYeelightResult);
      }

      return { devices, activeScene: null };
    }),

  // --- Sélecteurs dérivés ---
  getSalonTemp: () => {
    const { netatmo } = get();
    if (netatmo.indoorTemp != null) return netatmo.indoorTemp;
    const clim = get().devices['clim-mobile'];
    return clim ? clim.currentTemp : null;
  },

  getDevicesByRoom: (roomId) =>
    Object.values(get().devices).filter((d) => d.room === roomId),

  getTotalWatts: () =>
    Object.values(get().devices).reduce((sum, d) => sum + (d.on ? d.watts || 0 : 0), 0),
}));

export { DEVICE_TYPES };
export default useOrionStore;
