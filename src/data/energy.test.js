import { describe, expect, it } from 'vitest';
import {
  estimateConsumption,
  FIXED_LOAD_KWH_PER_DAY,
  FIXED_LOAD_W,
  measuredPlugWatts,
} from './energy';
import { initialDevices } from './mockData';

describe('estimateConsumption', () => {
  it('intègre la cave à vin comme charge fixe dans le total', () => {
    const estimate = estimateConsumption(initialDevices);

    expect(estimate.fixedW).toBeCloseTo(FIXED_LOAD_W);
    expect(estimate.fixedLoads).toHaveLength(1);
    expect(estimate.fixedKwhPerDay).toBeCloseTo(FIXED_LOAD_KWH_PER_DAY, 3);
    expect(FIXED_LOAD_KWH_PER_DAY).toBeCloseTo(0.197, 3);
    // Le total estimé inclut bien les charges fixes en plus de la mesure.
    expect(estimate.totalW).toBeCloseTo(estimate.measuredW + estimate.estimatedW);
    expect(estimate.estimatedW).toBeGreaterThanOrEqual(FIXED_LOAD_W);
  });

  it('rattache la cave au séjour et détaille ses sous-éléments', () => {
    const estimate = estimateConsumption(initialDevices);
    const sejour = estimate.byRoom.find((room) => room.id === 'sejour');

    expect(sejour).toBeTruthy();
    expect(sejour.fixedW).toBeCloseTo(FIXED_LOAD_W);
    expect(sejour.fixedLoads.map((load) => load.id)).toContain('cave-a-vin');
    expect(sejour.totalW).toBeCloseTo(
      sejour.measuredW +
        sejour.lightsW +
        sejour.alexaW +
        sejour.fixedW +
        sejour.groupEstimatedW
    );
    // La prise clim est exposée sous un libellé court pour le dépliage.
    expect(sejour.plugs.some((plug) => plug.name === 'Clim')).toBe(true);
    // La cave n'est pas une pièce à part.
    expect(estimate.byRoom.some((room) => room.id === 'cave-a-vin')).toBe(false);
  });

  it('découpe le meuble TV en deux multiprises, une estimée et une mesurée', () => {
    const estimate = estimateConsumption(initialDevices);
    const sejour = estimate.byRoom.find((room) => room.id === 'sejour');

    expect(sejour.powerGroups).toHaveLength(2);
    const [serveur, tv] = sejour.powerGroups;

    // Multiprise 1 : serveur + FreeBox + décodeur, toujours estimée.
    expect(serveur.measured).toBe(false);
    expect(serveur.totalW).toBeCloseTo(100, 0);
    expect(serveur.devices.map((device) => device.name)).toContain('Serveur Debian');

    // Multiprise 2 : Sonoff hors ligne dans les données initiales → estimée.
    expect(tv.measured).toBe(false);
    expect(tv.totalW).toBeCloseTo(50.15, 1);
    // La TV suit son état réel (veille ici), pas une valeur fixe.
    expect(tv.devices.find((device) => device.id === 'tv')?.watts).toBeCloseTo(0.5);

    // Alexa Salon est dans le groupe : plus comptée dans l'Alexa du séjour.
    expect(sejour.alexaW).toBe(0);
    // Les groupes sont bien inclus dans le total estimé global.
    expect(estimate.groupEstimatedW).toBeCloseTo(100 + 50.15, 1);
  });

  it('remplace l’estimation du serveur par sa prise, sans le compter deux fois', () => {
    const prise = { ...initialDevices['tplink-serveur'], on: true, watts: 50 };
    const avec = (patch) =>
      estimateConsumption({ ...initialDevices, 'tplink-serveur': { ...prise, ...patch } });
    const mesure = avec({ pending: false, offline: false });
    const muette = avec({ pending: false, offline: true });
    expect(mesure.powerGroups[0].totalW).toBeCloseTo(20);
    expect(muette.powerGroups[0].totalW).toBeCloseTo(100);
    expect(mesure.totalW - muette.totalW).toBeCloseTo(50 - 80);
  });

  it('allume la Xbox en streaming et l’ampli avec la TV', () => {
    const devices = { ...initialDevices, tv: { ...initialDevices.tv, on: true } };
    const estimate = estimateConsumption(devices);
    const sejour = estimate.byRoom.find((room) => room.id === 'sejour');
    const tvGroup = sejour.powerGroups.find((group) => group.id === 'meuble-tv-2');

    // TV 102 + Xbox streaming 48 + NAS 20 + switch 12 + Hue 1,5 + Alexa 3 + ampli 100.
    expect(tvGroup.totalW).toBeCloseTo(286.5, 1);
    expect(tvGroup.devices.find((device) => device.id === 'xbox-series-x')?.watts).toBe(48);
    expect(tvGroup.devices.find((device) => device.id === 'ampli-pioneer')?.watts).toBe(100);
  });
});

describe('parc des prises', () => {
  it('a remplacé la prise cave à vin par la prise PC', () => {
    expect(initialDevices['matter-prise-pc']).toMatchObject({
      name: 'Prise PC',
      room: 'chambre2',
      type: 'tplink',
    });
    expect(initialDevices['tplink-tv']).toBeUndefined();
  });

  it('compte la prise PC mesurée dans la puissance et le détail de Bureau', () => {
    const devices = {
      ...initialDevices,
      'matter-prise-pc': {
        ...initialDevices['matter-prise-pc'],
        on: true,
        watts: 219,
        pending: false,
        offline: false,
      },
    };
    const estimate = estimateConsumption(devices);
    const chambre2 = estimate.byRoom.find((room) => room.id === 'chambre2');

    expect(chambre2).toBeTruthy();
    expect(chambre2.measuredW).toBeCloseTo(219, 1);
    expect(chambre2.plugs).toContainEqual(
      expect.objectContaining({ id: 'matter-prise-pc', name: 'Prise PC', watts: 219 })
    );
  });

  it('détaille la puissance par prise mesurée joignable', () => {
    const devices = {
      pc: { id: 'matter-prise-pc', type: 'tplink', hasEmeter: true, on: true, watts: 219.04 },
      verres: { id: 'tplink-verres', type: 'tplink', hasEmeter: true, on: false, watts: 0 },
      clim: {
        id: 'tplink-clim',
        type: 'tplink',
        hasEmeter: true,
        on: true,
        watts: 9,
        offline: true,
      },
    };

    expect(measuredPlugWatts(devices)).toEqual({ 'matter-prise-pc': 219, 'tplink-verres': 0 });
  });

  it('garde la prise PC dans Bureau même hors ligne ou en synchro', () => {
    const devices = {
      ...initialDevices,
      'matter-prise-pc': {
        ...initialDevices['matter-prise-pc'],
        watts: 0,
        pending: true,
        offline: false,
      },
    };
    const estimate = estimateConsumption(devices);
    const chambre2 = estimate.byRoom.find((room) => room.id === 'chambre2');

    expect(chambre2.measuredW).toBe(0);
    expect(chambre2.plugs).toContainEqual(
      expect.objectContaining({
        id: 'matter-prise-pc',
        name: 'Prise PC',
        watts: 0,
        pending: true,
      })
    );
  });
});
