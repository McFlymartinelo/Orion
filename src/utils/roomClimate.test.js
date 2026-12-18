import { describe, expect, it } from 'vitest';
import { roomClimate, zigbeeSensorForRoom } from './roomClimate';
import { DEVICE_TYPES } from '../data/mockData';

const baseState = {
  netatmo: { indoorTemp: 21.4, indoorHumidity: 46 },
  devices: {
    'clim-mobile': {
      id: 'clim-mobile',
      type: DEVICE_TYPES.CLIM_MOBILE,
      room: 'sejour',
      currentTemp: 23.5,
    },
  },
  zigbee: { sensors: {} },
};

describe('roomClimate', () => {
  it('donne la priorité au capteur Zigbee de la pièce', () => {
    const state = {
      ...baseState,
      zigbee: {
        sensors: {
          chambre1: { temperature: 19.3, humidity: 52, battery: 90 },
          sejour: { temperature: 20.8, humidity: 44, battery: 80 },
        },
      },
    };

    expect(roomClimate(state, 'chambre1')).toMatchObject({
      temperature: 19.3,
      humidity: 52,
      source: 'zigbee',
    });
    expect(roomClimate(state, 'sejour')).toMatchObject({
      temperature: 20.8,
      humidity: 44,
      source: 'zigbee',
    });
  });

  it('retombe sur Netatmo au séjour puis sur la sonde de la clim', () => {
    expect(roomClimate(baseState, 'sejour')).toEqual({
      temperature: 21.4,
      humidity: 46,
      source: 'netatmo',
      sensor: null,
    });
    expect(roomClimate(baseState, 'cuisine')).toEqual({
      temperature: null,
      humidity: null,
      source: null,
      sensor: null,
    });
    const climState = {
      ...baseState,
      devices: {
        ...baseState.devices,
        'clim-cuisine': {
          id: 'clim-cuisine',
          type: DEVICE_TYPES.CLIM_MOBILE,
          room: 'cuisine',
          currentTemp: 22.1,
        },
      },
    };
    expect(roomClimate(climState, 'cuisine')).toMatchObject({
      temperature: 22.1,
      source: 'clim',
    });
  });

  it('expose un capteur Zigbee encore sans mesure', () => {
    const state = {
      ...baseState,
      zigbee: { sensors: { chambre1: { room: 'chambre1', temperature: null, error: 'En attente' } } },
    };
    expect(zigbeeSensorForRoom(state, 'chambre1')).toMatchObject({ room: 'chambre1' });
    expect(roomClimate(state, 'chambre1')).toEqual({
      temperature: null,
      humidity: null,
      source: null,
      sensor: state.zigbee.sensors.chambre1,
    });
  });
});
