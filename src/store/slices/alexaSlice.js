import { fetchAlexaDevices } from '../../services/alexaApi';
import { logActivity, markDevices } from './helpers';

/**
 * Enceintes Amazon Alexa (état, volume, TTS).
 * @param {Function} set  Setter Zustand.
 * @param {Function} get  Getter Zustand.
 * @param {ReturnType<import('./deviceSync').createDeviceSync>} sync
 * @returns {Object}
 */
export function createAlexaSlice(set, get, sync) {
  return {
    // --- Connexion Alexa ---
    alexa: {
      connected: false,
      syncing: false,
      error: null,
      lastSeen: null,
      authUrl: null,
    },

    /** Récupère l'état des enceintes Echo configurées. */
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
          if (status.serial) patch.serial = status.serial;
          if (status.name) patch.echoName = status.name;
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

    /**
     * Fait parler un Echo (TTS).
     * @param {string} id
     * @param {string} text
     */
    speakAlexa: (id, text) => {
      const device = get().devices[id];
      if (!device?.alexaId || !text?.trim()) return;
      logActivity(`${device.name} · message vocal`);
      sync.syncAlexa(device, { speak: text.trim() });
    },

    /**
     * Coupe la lecture / TTS en cours sur un Echo.
     * @param {string} id
     */
    stopAlexa: (id) => {
      const device = get().devices[id];
      if (!device?.alexaId) return;
      sync.syncAlexa(device, { stop: true });
    },
  };
}
