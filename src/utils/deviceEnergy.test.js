import { describe, expect, it } from 'vitest';
import { DEVICE_TYPES, initialDevices } from '../data/mockData';
import { deviceEnergy } from './deviceEnergy';
import { deviceProfile } from '../data/deviceProfiles';

describe('deviceEnergy', () => {
  it('traite la cave à vin comme une charge fixe', () => {
    const cave = initialDevices['cave-a-vin'];
    const energy = deviceEnergy(cave, initialDevices, { profile: deviceProfile(cave) });

    expect(cave.type).toBe(DEVICE_TYPES.WINE_CELLAR);
    expect(energy).toMatchObject({ source: 'fixed', powerW: 8.2 });
    expect(energy.dailyKwh).toBeCloseTo(0.197, 3);
  });

  it('lit la mesure réelle d’une prise Kasa', () => {
    const plug = { ...initialDevices['tplink-verres'], pending: false, watts: 42, energyKwh: 0.51 };
    const energy = deviceEnergy(plug, { ...initialDevices, [plug.id]: plug });

    expect(energy).toMatchObject({ source: 'measured', powerW: 42, todayKwh: 0.51 });
    expect(energy.dailyKwh).toBeCloseTo(0.51);
  });

  it('n’invente pas de mesure pour une prise en synchronisation', () => {
    const plug = { ...initialDevices['tplink-verres'], pending: true };
    const energy = deviceEnergy(plug, { ...initialDevices, [plug.id]: plug });
    expect(energy).toMatchObject({ source: 'offline', powerW: null });
  });

  it('estime une lumière selon sa luminosité', () => {
    const lamp = { ...initialDevices['hue-salon-1'], on: true, brightness: 50 };
    const energy = deviceEnergy(lamp, initialDevices, { profile: deviceProfile(lamp) });

    expect(energy.source).toBe('estimated');
    expect(energy.powerW).toBeCloseTo(4.5);
  });

  it('suit l’état réel de la TV (allumée / veille)', () => {
    const tv = initialDevices.tv;
    const profile = deviceProfile(tv);
    const on = deviceEnergy(tv, initialDevices, { tvState: { powerState: 'on' }, profile });
    const standby = deviceEnergy(tv, initialDevices, { tvState: { powerState: 'standby' }, profile });

    expect(on).toMatchObject({ source: 'estimated', powerW: 110 });
    expect(standby).toMatchObject({ source: 'standby', powerW: 0.3 });
  });

  it('compte la veille permanente d’une Alexa', () => {
    const alexa = initialDevices['alexa-salon'];
    const energy = deviceEnergy(alexa, initialDevices, { profile: deviceProfile(alexa) });

    expect(energy.source).toBe('estimated');
    expect(energy.powerW).toBe(3);
    expect(energy.dailyKwh).toBeCloseTo(0.072);
  });
});
