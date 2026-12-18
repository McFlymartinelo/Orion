import { DEVICE_TYPES } from '../data/mockData';

/**
 * Capteur Zigbee mappé sur une pièce (clé = id de pièce, ex. `sejour`).
 * @param {Object} state État du store Orion.
 * @param {string} roomId Identifiant de pièce.
 * @returns {Object|null}
 */
export function zigbeeSensorForRoom(state, roomId) {
  return state?.zigbee?.sensors?.[roomId] ?? null;
}

/**
 * Mesure de référence d'une pièce : capteur Zigbee de la pièce en priorité,
 * sinon station Netatmo pour le séjour, sinon sonde de la climatisation.
 * @param {Object} state État du store Orion.
 * @param {string} roomId Identifiant de pièce.
 * @returns {{
 *   temperature: number|null,
 *   humidity: number|null,
 *   source: 'zigbee'|'netatmo'|'clim'|null,
 *   sensor: Object|null
 * }}
 */
export function roomClimate(state, roomId) {
  const sensor = zigbeeSensorForRoom(state, roomId);
  if (sensor && Number.isFinite(sensor.temperature)) {
    return {
      temperature: sensor.temperature,
      humidity: Number.isFinite(sensor.humidity) ? sensor.humidity : null,
      source: 'zigbee',
      sensor,
    };
  }

  if (roomId === 'sejour' && Number.isFinite(state?.netatmo?.indoorTemp)) {
    return {
      temperature: state.netatmo.indoorTemp,
      humidity: Number.isFinite(state.netatmo.indoorHumidity)
        ? state.netatmo.indoorHumidity
        : null,
      source: 'netatmo',
      sensor: null,
    };
  }

  const clim = Object.values(state?.devices ?? {}).find(
    (device) =>
      device.room === roomId &&
      device.type === DEVICE_TYPES.CLIM_MOBILE &&
      Number.isFinite(device.currentTemp)
  );
  if (clim) {
    return { temperature: clim.currentTemp, humidity: null, source: 'clim', sensor: null };
  }

  return { temperature: null, humidity: null, source: null, sensor };
}
