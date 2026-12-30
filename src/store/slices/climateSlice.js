import { fetchMideaStatus } from '../../services/mideaApi';
import { arrondirConsigne } from '../../utils/consigne';
import { clamp, logActivity } from './helpers';

/**
 * Climatisation Midea PortaSplit (LAN local).
 * @param {Function} set  Setter Zustand.
 * @param {Function} get  Getter Zustand.
 * @param {ReturnType<import('./deviceSync').createDeviceSync>} sync
 * @returns {Object}
 */
export function createClimateSlice(set, get, sync) {
  return {
    // --- Connexion Midea (clim PortaSplit, LAN local) ---
    midea: {
      connected: false,
      syncing: false,
      error: null,
      lastSeen: null,
    },

    /** Récupère l'état de la clim Midea si elle est configurée. */
    syncMideaStatus: async () => {
      const clim = get().devices['clim-mobile'];
      if (!clim?.mideaId) return;
      // Une commande est en cours : ne pas écraser l'état optimiste avec un
      // relevé parti avant elle (la clim met un instant à appliquer le patch).
      if (clim.controlling) return;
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
              controlError: null,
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

    /**
     * Applique un patch clim (marche, consigne, mode, ventilation) en une seule
     * commande. Évite deux requêtes concurrentes quand on allume la clim et
     * qu'on choisit un mode dans le même geste.
     * @param {string} id
     * @param {{on?: boolean, targetTemp?: number, mode?: string, fanSpeed?: number}} patch
     */
    setClimateState: (id, patch) => {
      const device = get().devices[id];
      if (!device) return;
      const next = {};
      if ('on' in patch) next.on = Boolean(patch.on);
      if ('targetTemp' in patch) {
        // Les têtes Zigbee acceptent le demi-degré, pas la clim.
        const consigne = device.zigbeeId
          ? Math.round(patch.targetTemp * 2) / 2
          : arrondirConsigne(patch.targetTemp);
        next.targetTemp = clamp(consigne, 16, 30);
      }
      if ('mode' in patch) next.mode = patch.mode;
      if ('fanSpeed' in patch) next.fanSpeed = clamp(Math.round(patch.fanSpeed), 1, 3);
      set((state) => ({
        devices: { ...state.devices, [id]: { ...state.devices[id], ...next } },
      }));
      // Après le set : la synchronisation Midea pose `controlling` dans le store.
      sync.syncClimate(get().devices[id], patch);
      sync.syncZigbee(get().devices[id], patch);
    },

    // --- Climatisation (thermostat / Tuya) ---
    /**
     * Règle la consigne de température (16-30 °C).
     * @param {string} id
     * @param {number} temp
     */
    setTargetTemp: (id, temp) => get().setClimateState(id, { targetTemp: temp }),

    /**
     * Incrémente / décrémente la consigne.
     * @param {string} id
     * @param {number} delta
     */
    adjustTargetTemp: (id, delta) => {
      const device = get().devices[id];
      if (!device) return;
      get().setTargetTemp(id, (device.targetTemp ?? 21) + delta);
    },

    /**
     * Change le mode de la climatisation.
     * @param {string} id
     * @param {'cool'|'fan'|'dry'} mode
     */
    setClimateMode: (id, mode) => {
      const device = get().devices[id];
      if (!device) return;
      const modeLabel =
        { cool: 'Froid', heat: 'Chaud', fan: 'Ventilation', dry: 'Déshumidification' }[mode] ??
        mode;
      logActivity(`${device.name} · mode ${modeLabel}`);
      get().setClimateState(id, { mode });
    },

    /**
     * Change la vitesse de ventilation (1-3).
     * @param {string} id
     * @param {number} fanSpeed
     */
    setFanSpeed: (id, fanSpeed) => get().setClimateState(id, { fanSpeed }),
  };
}
