import { fetchMideaStatus } from '../../services/mideaApi';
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

    // --- Climatisation (thermostat / Tuya) ---
    /**
     * Règle la consigne de température (16-30 °C).
     * @param {string} id
     * @param {number} temp
     */
    setTargetTemp: (id, temp) =>
      set((state) => {
        const device = state.devices[id];
        if (!device) return {};
        const value = clamp(Math.round(temp), 16, 30);
        sync.syncClimate(device, { targetTemp: value });
        return {
          devices: {
            ...state.devices,
            [id]: { ...device, targetTemp: value },
          },
        };
      }),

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
    setClimateMode: (id, mode) =>
      set((state) => {
        const device = state.devices[id];
        if (!device) return {};
        const modeLabel = { cool: 'Froid', fan: 'Ventilation', dry: 'Déshumidification' }[mode] ?? mode;
        logActivity(`${device.name} · mode ${modeLabel}`);
        sync.syncClimate(device, { mode });
        return { devices: { ...state.devices, [id]: { ...device, mode } } };
      }),

    /**
     * Change la vitesse de ventilation (1-3).
     * @param {string} id
     * @param {number} fanSpeed
     */
    setFanSpeed: (id, fanSpeed) =>
      set((state) => {
        const device = state.devices[id];
        if (!device) return {};
        const value = clamp(fanSpeed, 1, 3);
        sync.syncClimate(device, { fanSpeed: value });
        return {
          devices: {
            ...state.devices,
            [id]: { ...device, fanSpeed: value },
          },
        };
      }),
  };
}
