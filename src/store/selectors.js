import { useShallow } from 'zustand/react/shallow';
import { DEVICE_TYPES, LIGHT_DEVICE_TYPES } from '../data/mockData';
import useOrionStore from './useOrionStore';

/** Un équipement est « connu allumé » s'il est ON et joignable. */
const isKnownOn = (device) => Boolean(device.on) && !device.offline && !device.pending;

/** Puissance cumulée des équipements connus et allumés. */
const sumKnownWatts = (devices) =>
  Math.round(devices.reduce((sum, d) => sum + (isKnownOn(d) ? d.watts || 0 : 0), 0));

/**
 * Nombre de lumières connues allumées.
 * @param {Object} state État du store Orion.
 * @returns {number}
 */
export const selectLightsOnCount = (state) =>
  Object.values(state.devices ?? {}).filter(
    (device) => LIGHT_DEVICE_TYPES.has(device.type) && isKnownOn(device)
  ).length;

/**
 * Puissance instantanée connue de tous les équipements allumés.
 * @param {Object} state État du store Orion.
 * @returns {number} Watts (arrondis).
 */
export const selectTotalPower = (state) =>
  sumKnownWatts(Object.values(state.devices ?? {}));

/**
 * Résumé dérivé d'une pièce (lumières, prises, puissance, capteur).
 * Le résultat est un objet : préférer `useRoomSummary` qui applique `useShallow`.
 * @param {string} roomId Identifiant de pièce (`sejour`, `cuisine`…).
 * @returns {(state: Object) => {
 *   id: string,
 *   name: string,
 *   temperature: number|null,
 *   humidity: number|null,
 *   lightsOn: number,
 *   lightsTotal: number,
 *   plugsOn: number,
 *   plugsTotal: number,
 *   devicesOn: number,
 *   devicesTotal: number,
 *   power: number,
 *   offline: number,
 * }}
 */
export const selectRoomSummary = (roomId) => (state) => {
  const devices = Object.values(state.devices ?? {}).filter((d) => d.room === roomId);
  const room = state.rooms?.find((r) => r.id === roomId);
  const lights = devices.filter((d) => LIGHT_DEVICE_TYPES.has(d.type));
  const plugs = devices.filter((d) => d.type === DEVICE_TYPES.TPLINK);
  // Capteur Zigbee de la pièce en priorité ; sinon un seul capteur Netatmo
  // (séjour), qu'on n'attribue pas aux autres pièces.
  const sensor = state.zigbee?.sensors?.[roomId];
  const hasNetatmo = roomId === 'sejour';
  const sensorTemp = Number.isFinite(sensor?.temperature) ? sensor.temperature : null;
  const sensorHumidity = Number.isFinite(sensor?.humidity) ? sensor.humidity : null;

  return {
    id: roomId,
    name: room?.name ?? roomId,
    temperature:
      sensorTemp ?? (hasNetatmo ? state.netatmo?.indoorTemp ?? null : null),
    humidity:
      sensorHumidity ?? (hasNetatmo ? state.netatmo?.indoorHumidity ?? null : null),
    lightsOn: lights.filter(isKnownOn).length,
    lightsTotal: lights.length,
    plugsOn: plugs.filter(isKnownOn).length,
    plugsTotal: plugs.length,
    devicesOn: devices.filter(isKnownOn).length,
    devicesTotal: devices.length,
    power: sumKnownWatts(devices),
    offline: devices.filter((d) => Boolean(d.offline)).length,
  };
};

const SERVICE_DEFINITIONS = [
  {
    id: 'netatmo',
    label: 'Netatmo',
    configured: () => true,
    connected: (state) => Boolean(state.netatmo?.connected),
  },
  {
    id: 'hue',
    label: 'Hue',
    configured: (devices) => devices.some((d) => Boolean(d.hueId)),
    connected: (state) => Boolean(state.hue?.connected),
  },
  {
    id: 'yeelight',
    label: 'Yeelight',
    configured: (devices) => devices.some((d) => Boolean(d.yeelightId)),
    connected: (state) => Boolean(state.yeelight?.connected),
  },
  {
    id: 'kasa',
    label: 'Kasa',
    configured: (devices) => devices.some((d) => Boolean(d.kasaId)),
    connected: (state) => Boolean(state.kasa?.connected),
  },
  {
    id: 'matter',
    label: 'Matter',
    configured: (devices) => devices.some((d) => Boolean(d.matterId)),
    connected: (state) => Boolean(state.matter?.connected),
  },
  {
    id: 'zigbee',
    label: 'Zigbee',
    configured: (devices, state) =>
      devices.some((d) => Boolean(d.zigbeeId)) ||
      Object.keys(state.zigbee?.sensors ?? {}).length > 0,
    connected: (state) => Boolean(state.zigbee?.connected),
  },
  {
    id: 'tuya',
    label: 'Tuya · Clim',
    configured: (devices) => devices.some((d) => Boolean(d.tuyaId)),
    connected: (state) => Boolean(state.tuya?.connected),
  },
  {
    id: 'midea',
    label: 'Midea',
    configured: (devices) => devices.some((d) => Boolean(d.mideaId)),
    connected: (state) => Boolean(state.midea?.connected),
  },
  {
    id: 'alexa',
    label: 'Alexa',
    configured: (devices) => devices.some((d) => Boolean(d.alexaId)),
    connected: (state) => Boolean(state.alexa?.connected),
  },
];

// Références stables : `useShallow` peut ainsi comparer les éléments du
// tableau sans re-rendre à chaque passage du sélecteur.
const SERVICE_VIEWS = Object.fromEntries(
  SERVICE_DEFINITIONS.map(({ id, label }) => [id, { id, label }])
);

/**
 * Services configurés mais actuellement déconnectés.
 * Le résultat est un tableau : préférer `useOfflineServices` qui applique `useShallow`.
 * @param {Object} state État du store Orion.
 * @returns {Array<{ id: string, label: string }>}
 */
export const selectOfflineServices = (state) => {
  const devices = Object.values(state.devices ?? {});
  return SERVICE_DEFINITIONS.filter(
    (service) => service.configured(devices, state) && !service.connected(state)
  ).map(({ id }) => SERVICE_VIEWS[id]);
};

/**
 * Hook : nombre de lumières allumées.
 * @returns {number}
 */
export function useLightsOnCount() {
  return useOrionStore(selectLightsOnCount);
}

/**
 * Hook : puissance instantanée totale connue.
 * @returns {number} Watts
 */
export function useTotalPower() {
  return useOrionStore(selectTotalPower);
}

/**
 * Hook : résumé dérivé d'une pièce (objet comparé en shallow).
 * @param {string} roomId
 * @returns {ReturnType<ReturnType<typeof selectRoomSummary>>}
 */
export function useRoomSummary(roomId) {
  return useOrionStore(useShallow(selectRoomSummary(roomId)));
}

/**
 * Hook : services configurés hors ligne (tableau comparé en shallow).
 * @returns {Array<{ id: string, label: string }>}
 */
export function useOfflineServices() {
  return useOrionStore(useShallow(selectOfflineServices));
}
