import { LIGHT_DEVICE_TYPES } from '../../data/mockData';
import { fetchHueLights, fetchHueScenes, recallHueScene } from '../../services/hueApi';
import { fetchYeelightStatuses } from '../../services/yeelightApi';
import {
  applyHueLightsToDevices,
  clamp,
  dropHueScene,
  logActivity,
  markDevices,
} from './helpers';

/**
 * Lumières Hue / Hue Play et rubans Yeelight.
 * @param {Function} set  Setter Zustand.
 * @param {Function} get  Getter Zustand.
 * @param {ReturnType<import('./deviceSync').createDeviceSync>} sync
 * @returns {Object}
 */
export function createLightsSlice(set, get, sync) {
  return {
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

    /** Récupère les scènes déclarées dans l'application Philips Hue. */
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

    /**
     * Applique une scène Hue et met à jour les lampes concernées.
     * @param {string} sceneId
     * @returns {Promise<boolean>} `false` si la scène n'a pas été appliquée (raison dans `hue.error`).
     */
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
        return true;
      } catch (err) {
        set((state) => ({
          hue: { ...state.hue, error: err.message ?? 'Impossible d’appliquer la scène Hue' },
        }));
        return false;
      }
    },

    // --- Connexion Yeelight (rubans LED) ---
    yeelight: {
      connected: false,
      syncing: false,
      error: null,
      lastSeen: null,
    },

    /** Récupère l'état réel des rubans Yeelight configurés. */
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

    // --- Lumières (Hue / Hue Play / Yeelight) ---
    /**
     * Règle l'intensité d'une lampe (0-100).
     * @param {string} id
     * @param {number} brightness
     */
    setBrightness: (id, brightness) =>
      set((state) => {
        const device = state.devices[id];
        if (!device) return {};
        const value = clamp(Math.round(brightness), 0, 100);
        const on = value > 0;
        sync.scheduleBrightnessSync(device, value, on);
        return {
          ...dropHueScene(state, [device]),
          devices: { ...state.devices, [id]: { ...device, brightness: value, on } },
        };
      }),

    /**
     * Applique une couleur RGB à une lampe.
     * @param {string} id
     * @param {string} color  Couleur hexadécimale.
     */
    setColor: (id, color) =>
      set((state) => {
        const device = state.devices[id];
        if (!device) return {};
        // Le pont refuse la couleur d'une lampe éteinte : on l'allume dans la même commande.
        sync.syncHue(device, device.on ? { color } : { on: true, color });
        const yeelightPatch = { color };
        if (!device.on) yeelightPatch.on = true;
        sync.syncYeelight(device, yeelightPatch);
        return {
          ...dropHueScene(state, [device]),
          devices: { ...state.devices, [id]: { ...device, color, kelvin: undefined, on: true } },
        };
      }),

    /**
     * Applique une température de couleur à une lampe Hue, et l'allume au besoin.
     * @param {string} id
     * @param {number} kelvin
     */
    setKelvin: (id, kelvin) =>
      set((state) => {
        const device = state.devices[id];
        if (!device) return {};
        sync.syncHue(device, device.on ? { kelvin } : { on: true, kelvin });
        return {
          ...dropHueScene(state, [device]),
          devices: { ...state.devices, [id]: { ...device, kelvin, color: undefined, on: true } },
        };
      }),

    /**
     * Allume / éteint toutes les lumières d'une pièce.
     * Si au moins une est allumée → tout éteint, sinon tout allume.
     * @param {string} roomId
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
          sync.syncHue(current, patch);
          sync.syncYeelight(current, patch);
        }

        return { ...dropHueScene(state, lights), devices, activeScene: null };
      }),

    /**
     * Allume ou éteint explicitement toutes les lumières d'une pièce.
     * @param {string} roomId
     * @param {boolean} on
     */
    setRoomLights: (roomId, on) =>
      set((state) => {
        const lights = Object.values(state.devices).filter(
          (d) => d.room === roomId && LIGHT_DEVICE_TYPES.has(d.type)
        );
        if (!lights.length) return {};

        const turnOn = Boolean(on);
        if (lights.every((light) => Boolean(light.on) === turnOn)) return {};

        const roomName = state.rooms.find((room) => room.id === roomId)?.name ?? roomId;
        logActivity(`${roomName} · lumières ${turnOn ? 'allumées' : 'éteintes'}`, 'scene');
        let devices = { ...state.devices };

        for (const light of lights) {
          const patch = { on: turnOn };
          const current = devices[light.id];
          devices[light.id] = { ...current, ...patch };
          sync.syncHue(current, patch);
          sync.syncYeelight(current, patch);
        }

        return { ...dropHueScene(state, lights), devices, activeScene: null };
      }),
  };
}
