import { create } from 'zustand';
import { DEVICE_TYPES } from '../data/mockData';
import { createAlexaSlice } from './slices/alexaSlice';
import { createClimateSlice } from './slices/climateSlice';
import { createDevicesSlice } from './slices/devicesSlice';
import { createDeviceSync } from './slices/deviceSync';
import { createLightsSlice } from './slices/lightsSlice';
import { createPlugsSlice } from './slices/plugsSlice';
import { createScenesSlice } from './slices/scenesSlice';
import { createSensorsSlice } from './slices/sensorsSlice';
import { createTvSlice } from './slices/tvSlice';
import { createZigbeeSlice } from './slices/zigbeeSlice';

/**
 * Store principal d'Orion.
 *
 * Le hook public et tous les noms d'actions restent identiques à l'ancien
 * store monolithique : les composants n'ont pas à changer. Le state est
 * simplement composé de slices par domaine.
 *
 * @type {import('zustand').UseBoundStore<import('zustand').StoreApi<Object>>}
 */
const useOrionStore = create((set, get) => {
  const sync = createDeviceSync(set, get);

  return {
    ...createSensorsSlice(set, get),
    ...createDevicesSlice(set, get, sync),
    ...createScenesSlice(set, get, sync),
    ...createLightsSlice(set, get, sync),
    ...createPlugsSlice(set, get),
    ...createClimateSlice(set, get, sync),
    ...createZigbeeSlice(set, get),
    ...createAlexaSlice(set, get, sync),
    ...createTvSlice(set, get),
  };
});

export { DEVICE_TYPES };
export default useOrionStore;
