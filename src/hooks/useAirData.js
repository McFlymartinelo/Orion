import { useMemo } from 'react';
import useOrionStore from '../store/useOrionStore';
import { getSimulatedSnapshot, isNetatmoSimulated } from '../services/netatmoSimulation';

/**
 * Résout les mesures à afficher : réelles, simulées (Netatmo non configuré) ou
 * absentes (station injoignable). Évite d'afficher des « — » ou des « NaN ».
 * @param {Object} netatmo État du store.
 * @returns {{data: Object|null, simulated: boolean, disconnected: boolean, syncing: boolean}}
 */
export function resolveAirData(netatmo) {
  if (netatmo?.connected) {
    return {
      data: netatmo,
      simulated: false,
      disconnected: false,
      syncing: Boolean(netatmo.syncing),
    };
  }
  if (netatmo?.syncing) {
    return { data: null, simulated: false, disconnected: false, syncing: true };
  }
  if (isNetatmoSimulated(netatmo)) {
    return {
      data: {
        ...getSimulatedSnapshot(),
        connected: false,
        syncing: false,
        error: null,
      },
      simulated: true,
      disconnected: false,
      syncing: false,
    };
  }
  return { data: null, simulated: false, disconnected: true, syncing: false };
}

/**
 * Données Air effectives, réactives au store Netatmo.
 * @returns {{data: Object|null, simulated: boolean, disconnected: boolean, syncing: boolean}}
 */
export default function useAirData() {
  const netatmo = useOrionStore((state) => state.netatmo);
  return useMemo(() => resolveAirData(netatmo), [netatmo]);
}
