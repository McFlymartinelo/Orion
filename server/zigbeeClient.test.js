import { afterEach, describe, expect, it } from 'vitest';
import {
  buildZigbeeCommand,
  isZigbeeConfigured,
  normalizeZigbeeDevice,
  normalizeZigbeeSensor,
  parseZigbeeDevices,
  parseZigbeeSensors,
  roundSetpoint,
} from './zigbeeClient.js';

const trvState = {
  battery: 87,
  child_lock: 'UNLOCK',
  linkquality: 120,
  local_temperature: 19.4,
  occupied_heating_setpoint: 20,
  open_window: 'OFF',
  running_state: 'idle',
  system_mode: 'heat',
  temperature_sensor_select: 'local_temperature',
  external_temperature_input: 19.4,
  valve_opening_degree: 100,
};

describe('parseZigbeeDevices', () => {
  it('lit le mapping id:nom séparé par des virgules', () => {
    const map = parseZigbeeDevices('trv-chambre1:trv_chambre1, trv-chambre2:trv_chambre2');

    expect(map.get('trv-chambre1')).toBe('trv_chambre1');
    expect(map.get('trv-chambre2')).toBe('trv_chambre2');
    expect(map.size).toBe(2);
  });

  it('ignore les entrées invalides', () => {
    expect([...parseZigbeeDevices('sans-deux-points,a:,b:x').entries()]).toEqual([['b', 'x']]);
  });

  it('renvoie une Map vide sans configuration', () => {
    expect(parseZigbeeDevices('').size).toBe(0);
    expect(parseZigbeeDevices(undefined).size).toBe(0);
  });
});

describe('parseZigbeeSensors', () => {
  it('lit le mapping pièce:nom séparé par des virgules', () => {
    const map = parseZigbeeSensors('sejour:capteur_sejour, chambre1:capteur_chambre1');

    expect(map.get('sejour')).toBe('capteur_sejour');
    expect(map.get('chambre1')).toBe('capteur_chambre1');
    expect(map.size).toBe(2);
  });

  it('ignore les entrées invalides', () => {
    expect([...parseZigbeeSensors('sans-deux-points,:x,y:').entries()]).toEqual([]);
  });
});

describe('isZigbeeConfigured', () => {
  const saved = {
    devices: process.env.ZIGBEE_DEVICES,
    sensors: process.env.ZIGBEE_SENSORS,
  };
  afterEach(() => {
    if (saved.devices === undefined) delete process.env.ZIGBEE_DEVICES;
    else process.env.ZIGBEE_DEVICES = saved.devices;
    if (saved.sensors === undefined) delete process.env.ZIGBEE_SENSORS;
    else process.env.ZIGBEE_SENSORS = saved.sensors;
  });

  it('reste faux sans aucune configuration', () => {
    delete process.env.ZIGBEE_DEVICES;
    delete process.env.ZIGBEE_SENSORS;
    expect(isZigbeeConfigured()).toBe(false);
  });

  it('devient vrai avec seulement des capteurs', () => {
    delete process.env.ZIGBEE_DEVICES;
    process.env.ZIGBEE_SENSORS = 'sejour:capteur_sejour';
    expect(isZigbeeConfigured()).toBe(true);
  });
});

describe('normalizeZigbeeSensor', () => {
  it('lit un capteur SNZB-02D / SNZB-02P', () => {
    const status = normalizeZigbeeSensor(
      { battery: 92, humidity: 47.5, linkquality: 120, temperature: 21.4, voltage: 3020 },
      { room: 'sejour', name: 'capteur_sejour' }
    );

    expect(status).toEqual({
      room: 'sejour',
      name: 'capteur_sejour',
      temperature: 21.4,
      humidity: 47.5,
      battery: 92,
      voltage: 3020,
      linkQuality: 120,
      available: true,
    });
  });

  it('tolère une mesure partielle et marque un lien mort', () => {
    expect(
      normalizeZigbeeSensor({ temperature: 19, linkquality: 0 }, { room: 'chambre1' })
    ).toMatchObject({
      room: 'chambre1',
      temperature: 19,
      humidity: null,
      battery: null,
      available: false,
    });
    expect(normalizeZigbeeSensor(null)).toBeNull();
  });
});

describe('normalizeZigbeeDevice', () => {
  it('lit une tête TRVZB', () => {
    const status = normalizeZigbeeDevice(trvState, { id: 'trv-chambre1', name: 'trv_chambre1' });

    expect(status).toMatchObject({
      id: 'trv-chambre1',
      name: 'trv_chambre1',
      available: true,
      on: true,
      mode: 'heat',
      targetTemp: 20,
      currentTemp: 19.4,
      battery: 87,
      childLock: false,
      openWindow: false,
      runningState: 'idle',
      valveOpening: 100,
      temperatureSource: 'local_temperature',
      externalTemp: 19.4,
      hasExternalSensor: true,
    });
  });

  it('gère un thermostat générique ON/OFF', () => {
    const status = normalizeZigbeeDevice(
      { state: 'OFF', current_heating_setpoint: 18, current_temperature: 17.5, position: 0 },
      { id: 'trv-sejour' }
    );

    expect(status.mode).toBe('off');
    expect(status.on).toBe(false);
    expect(status.targetTemp).toBe(18);
    expect(status.currentTemp).toBe(17.5);
    expect(status.valveOpening).toBe(0);
    expect(status.hasExternalSensor).toBe(false);
  });

  it('marque l’appareil hors ligne si linkquality vaut 0', () => {
    expect(normalizeZigbeeDevice({ ...trvState, linkquality: 0 }).available).toBe(false);
  });

  it('refuse un état vide', () => {
    expect(normalizeZigbeeDevice(null)).toBeNull();
    expect(normalizeZigbeeDevice({})).not.toBeNull();
  });
});

describe('roundSetpoint', () => {
  it('arrondit au demi-degré et borne la plage', () => {
    expect(roundSetpoint(21.26)).toBe(21.5);
    expect(roundSetpoint(19.2)).toBe(19);
    expect(roundSetpoint(40)).toBe(35);
    expect(roundSetpoint(1)).toBe(4);
    expect(roundSetpoint(null)).toBeNull();
  });
});

describe('buildZigbeeCommand', () => {
  it('traduit marche / arrêt en system_mode', () => {
    expect(buildZigbeeCommand({ on: true })).toEqual({ system_mode: 'heat' });
    expect(buildZigbeeCommand({ on: false })).toEqual({ system_mode: 'off' });
  });

  it('accepte un mode explicite', () => {
    expect(buildZigbeeCommand({ mode: 'auto' })).toEqual({ system_mode: 'auto' });
    expect(buildZigbeeCommand({ mode: 'inconnu' })).toEqual({});
  });

  it('arrondit la consigne', () => {
    expect(buildZigbeeCommand({ targetTemp: 21.26 })).toEqual({
      occupied_heating_setpoint: 21.5,
    });
  });

  it('borne et arrondit la température externe', () => {
    expect(buildZigbeeCommand({ externalTemp: 19.44 })).toEqual({
      external_temperature_input: 19.4,
    });
    expect(buildZigbeeCommand({ externalTemp: 150 })).toEqual({
      external_temperature_input: 99.9,
    });
  });

  it('valide la source de température', () => {
    expect(buildZigbeeCommand({ temperatureSource: 'remote_temperature' })).toEqual({
      temperature_sensor_select: 'remote_temperature',
    });
    expect(() => buildZigbeeCommand({ temperatureSource: 'nimporte' })).toThrow();
  });

  it('traduit verrouillage et détection de fenêtre', () => {
    expect(buildZigbeeCommand({ childLock: true, openWindow: false })).toEqual({
      child_lock: 'LOCK',
      open_window: 'OFF',
    });
  });

  it('renvoie une commande vide sans patch utile', () => {
    expect(buildZigbeeCommand({})).toEqual({});
  });
});
