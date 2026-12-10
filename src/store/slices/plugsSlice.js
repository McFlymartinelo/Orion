import { fetchKasaStatuses } from '../../services/kasaApi';
import { fetchMatterStatuses } from '../../services/matterApi';
import { fetchTuyaStatus } from '../../services/tuyaApi';
import { markDevices } from './helpers';

/**
 * Prises TP-Link Kasa et clim Tuya Cloud (secours du Midea).
 * @param {Function} set  Setter Zustand.
 * @param {Function} get  Getter Zustand.
 * @param {ReturnType<import('./deviceSync').createDeviceSync>} sync
 * @returns {Object}
 */
export function createPlugsSlice(set, get) {
  return {
    // --- Connexion Tuya (clim DrPrepare) ---
    tuya: {
      connected: false,
      syncing: false,
      error: null,
      lastSeen: null,
    },

    /** Récupère l'état de la clim pilotée par Tuya Cloud, si configurée. */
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

    // --- Connexion Kasa (prises TP-Link) ---
    kasa: {
      connected: false,
      syncing: false,
      error: null,
      lastSeen: null,
    },

    /** Récupère l'état et la puissance de toutes les prises Kasa. */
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

    // --- Connexion Matter (appareils Matter locaux) ---
    matter: {
      connected: false,
      syncing: false,
      error: null,
      lastSeen: null,
    },

    /** Récupère l'état et la puissance de tous les appareils Matter. */
    syncMatterStatus: async () => {
      const devicesToSync = Object.values(get().devices).filter((d) => d.matterId);
      if (!devicesToSync.length) return;
      set((state) => ({ matter: { ...state.matter, syncing: true } }));
      try {
        const statuses = await fetchMatterStatuses();
        const devices = { ...get().devices };
        let anyOk = false;
        let lastError = null;

        for (const status of statuses) {
          if (!devices[status.id]?.matterId) continue;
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
            watts: status.watts ?? 0,
            voltage: status.voltage ?? null,
            energyKwh: status.energyKwh ?? null,
            hasMeter: status.hasMeter ?? devices[status.id].hasMeter,
            channels: status.channels ?? [],
          };
        }

        set({
          devices,
          matter: {
            connected: anyOk,
            syncing: false,
            error: anyOk ? null : lastError ?? 'Aucun appareil Matter joignable',
            lastSeen: anyOk ? Date.now() : get().matter.lastSeen,
          },
        });
      } catch (err) {
        set((state) => ({
          devices: markDevices(state.devices, (d) => Boolean(d.matterId), {
            pending: false,
            offline: true,
          }),
          matter: {
            ...state.matter,
            connected: false,
            syncing: false,
            error: err.message ?? 'Erreur Matter',
          },
        }));
      }
    },

    /**
     * Met à jour la puissance instantanée d'une prise.
     * @param {string} id
     * @param {number} watts
     */
    setWatts: (id, watts) =>
      set((state) => {
        const device = state.devices[id];
        if (!device) return {};
        return { devices: { ...state.devices, [id]: { ...device, watts } } };
      }),
  };
}
