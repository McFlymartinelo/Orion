import { describe, expect, it } from 'vitest';
import { DEVICE_TYPES } from '../data/mockData';
import {
  selectLightsOnCount,
  selectOfflineServices,
  selectRoomSummary,
  selectTotalPower,
} from './selectors';

const state = {
  rooms: [
    { id: 'sejour', name: 'Séjour' },
    { id: 'cuisine', name: 'Cuisine' },
  ],
  netatmo: { indoorTemp: 21.4, indoorHumidity: 46, connected: false },
  devices: {
    'hue-1': {
      id: 'hue-1',
      room: 'sejour',
      type: DEVICE_TYPES.HUE,
      hueId: 1,
      on: true,
      watts: 0,
    },
    'hue-2': {
      id: 'hue-2',
      room: 'sejour',
      type: DEVICE_TYPES.HUE,
      hueId: 2,
      on: false,
      watts: 0,
    },
    'hue-offline': {
      id: 'hue-offline',
      room: 'sejour',
      type: DEVICE_TYPES.HUE,
      hueId: 3,
      on: true,
      offline: true,
      watts: 0,
    },
    'prise-1': {
      id: 'prise-1',
      room: 'sejour',
      type: DEVICE_TYPES.TPLINK,
      kasaId: true,
      on: true,
      watts: 42,
    },
    'hue-cuisine': {
      id: 'hue-cuisine',
      room: 'cuisine',
      type: DEVICE_TYPES.HUE,
      on: true,
      watts: 0,
    },
  },
  hue: { connected: false },
  kasa: { connected: false },
  yeelight: { connected: true },
  alexa: { connected: true },
  tuya: { connected: true },
  midea: { connected: true },
};

describe('selectLightsOnCount / selectTotalPower', () => {
  it('ne compte que les équipements connus et allumés', () => {
    expect(selectLightsOnCount(state)).toBe(2);
    expect(selectTotalPower(state)).toBe(42);
  });
});

describe('selectRoomSummary', () => {
  it('résume les équipements et le capteur du séjour', () => {
    expect(selectRoomSummary('sejour')(state)).toEqual({
      id: 'sejour',
      name: 'Séjour',
      temperature: 21.4,
      humidity: 46,
      lightsOn: 1,
      lightsTotal: 3,
      plugsOn: 1,
      plugsTotal: 1,
      devicesOn: 2,
      devicesTotal: 4,
      power: 42,
      offline: 1,
    });
  });

  it('n’attribue pas le capteur Netatmo aux autres pièces', () => {
    const summary = selectRoomSummary('cuisine')(state);
    expect(summary.name).toBe('Cuisine');
    expect(summary.temperature).toBeNull();
    expect(summary.humidity).toBeNull();
    expect(summary.lightsOn).toBe(1);
    expect(summary.power).toBe(0);
  });

  it('utilise le capteur Zigbee de la pièce en priorité', () => {
    const withSensors = {
      ...state,
      zigbee: {
        sensors: {
          cuisine: { temperature: 19.6, humidity: 55 },
          sejour: { temperature: 20.9, humidity: 41 },
        },
      },
    };

    expect(selectRoomSummary('cuisine')(withSensors)).toMatchObject({
      temperature: 19.6,
      humidity: 55,
    });
    expect(selectRoomSummary('sejour')(withSensors)).toMatchObject({
      temperature: 20.9,
      humidity: 41,
    });
  });
});

describe('selectOfflineServices', () => {
  it('ne renvoie que les services configurés et déconnectés', () => {
    expect(selectOfflineServices(state)).toEqual([
      { id: 'netatmo', label: 'Netatmo' },
      { id: 'hue', label: 'Hue' },
      { id: 'kasa', label: 'Kasa' },
    ]);
  });

  it('retire un service dès qu’il est connecté', () => {
    const connectedState = {
      ...state,
      netatmo: { ...state.netatmo, connected: true },
      hue: { connected: true },
      kasa: { connected: true },
    };
    expect(selectOfflineServices(connectedState)).toEqual([]);
  });

  it('considère Zigbee configuré dès qu’un capteur est mappé', () => {
    const sensorsState = {
      ...state,
      zigbee: {
        connected: false,
        sensors: { cuisine: { temperature: 19.6, humidity: 55 } },
      },
    };
    expect(selectOfflineServices(sensorsState)).toContainEqual({
      id: 'zigbee',
      label: 'Zigbee',
    });

    const online = {
      ...sensorsState,
      zigbee: { ...sensorsState.zigbee, connected: true },
    };
    expect(selectOfflineServices(online)).not.toContainEqual({
      id: 'zigbee',
      label: 'Zigbee',
    });
  });
});
