import { fetchZigbeeStatuses } from '../../services/zigbeeApi';
import { markDevices } from './helpers';

/**
 * Têtes thermostatiques Zigbee (SONOFF TRVZB via Zigbee2MQTT).
 * @param {Function} set  Setter Zustand.
 * @param {Function} get  Getter Zustand.
 * @returns {Object}
 */
export function createZigbeeSlice(set, get) {
  return {
    zigbee: {
      connected: false,
      bridgeOnline: null,
      syncing: false,
      error: null,
      lastSeen: null,
    },

    /** Récupère l'état des têtes (consigne, température, piles, ouverture). */
    syncZigbeeStatus: async () => {
      const thermostatHeads = Object.values(get().devices).filter((d) => d.zigbeeId);
      if (!thermostatHeads.length) return;
      set((state) => ({ zigbee: { ...state.zigbee, syncing: true } }));
      try {
        const statuses = await fetchZigbeeStatuses();
        const devices = { ...get().devices };
        let anyOk = false;
        let lastError = null;

        for (const status of statuses) {
          if (!devices[status.id]?.zigbeeId) continue;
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
            mode: status.mode ?? devices[status.id].mode,
            targetTemp: status.targetTemp ?? devices[status.id].targetTemp,
            currentTemp: status.currentTemp ?? null,
            battery: status.battery ?? null,
            valveOpening: status.valveOpening ?? null,
            childLock: status.childLock ?? false,
            openWindow: status.openWindow ?? false,
            runningState: status.runningState ?? null,
          };
        }

        set({
          devices,
          zigbee: {
            connected: anyOk,
            bridgeOnline: get().zigbee.bridgeOnline,
            syncing: false,
            error: anyOk ? null : lastError ?? 'Aucune tête Zigbee joignable',
            lastSeen: anyOk ? Date.now() : get().zigbee.lastSeen,
          },
        });
      } catch (err) {
        set((state) => ({
          devices: markDevices(state.devices, (d) => Boolean(d.zigbeeId), {
            pending: false,
            offline: true,
          }),
          zigbee: {
            ...state.zigbee,
            connected: false,
            syncing: false,
            error: err.message ?? 'Erreur Zigbee',
          },
        }));
      }
    },
  };
}
