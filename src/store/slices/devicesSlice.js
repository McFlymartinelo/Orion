import { rooms } from '../../data/mockData';
import { deviceActionLabel, dropHueScene, initialHydratedDevices, logActivity } from './helpers';

/**
 * État et actions génériques des équipements (sélection, bascule, mise à jour).
 * @param {Function} set  Setter Zustand.
 * @param {Function} get  Getter Zustand.
 * @param {ReturnType<import('./deviceSync').createDeviceSync>} sync
 * @returns {Object}
 */
export function createDevicesSlice(set, get, sync) {
  return {
    // --- État statique du plan ---
    rooms,

    // --- État des équipements ---
    devices: initialHydratedDevices,

    // --- Sélection contextuelle (overlay du panneau droit) ---
    selectedDeviceId: null,
    floorPlanMode: '2d',

    /**
     * Sélectionne un équipement et ferme la scène active.
     * @param {string} id
     */
    selectDevice: (id) => set({ selectedDeviceId: id, activeScene: null }),

    /** Ferme l'overlay de détail. */
    clearSelection: () => set({ selectedDeviceId: null }),

    /**
     * Change le mode du plan (2D / 3D).
     * @param {'2d'|'3d'} mode
     */
    setFloorPlanMode: (mode) => set({ floorPlanMode: mode }),

    /**
     * Allume / éteint un équipement et synchronise ses intégrations.
     * @param {string} id
     */
    toggleDevice: (id) => {
      const device = get().devices[id];
      if (!device || (device.alwaysOn && device.on)) return;
      const on = !device.on;
      logActivity(deviceActionLabel(device, on));
      set((state) => ({
        ...dropHueScene(state, [device]),
        devices: { ...state.devices, [id]: { ...state.devices[id], on } },
      }));
      // Les synchronisations partent après la mise à jour optimiste : certaines
      // (Midea) écrivent aussitôt `controlling` dans le store, et un appel
      // depuis l'updater `set` serait écrasé par son résultat.
      sync.syncHue(device, { on });
      sync.syncClimate(device, { on });
      sync.syncKasa(device, { on });
      sync.syncMatter(device, { on });
      sync.syncZigbee(device, { on });
      sync.syncYeelight(device, { on });
      sync.syncAlexa(device, { on });
      // Clim et prise Kasa restent indépendants (pas de syncPowerPlug).
    },

    /**
     * Met à jour partiellement un équipement (volume Alexa inclus).
     * @param {string} id
     * @param {Object} patch
     */
    updateDevice: (id, patch) =>
      set((state) => {
        const device = state.devices[id];
        if (!device) return {};
        if ('volume' in patch && device.alexaId) {
          sync.syncAlexa(device, { volume: patch.volume });
        }
        return { devices: { ...state.devices, [id]: { ...device, ...patch } } };
      }),

    /**
     * Liste les équipements d'une pièce.
     * @param {string} roomId
     * @returns {Array<Object>}
     */
    getDevicesByRoom: (roomId) =>
      Object.values(get().devices).filter((d) => d.room === roomId),

    /**
     * Puissance instantanée de tous les équipements allumés.
     * @returns {number} Watts
     */
    getTotalWatts: () =>
      Object.values(get().devices).reduce((sum, d) => sum + (d.on ? d.watts || 0 : 0), 0),
  };
}
