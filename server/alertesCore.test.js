import { describe, expect, it } from 'vitest';
import {
  alertesChauffage,
  alertesPannes,
  filtrerAlertes,
  nettoyerReglages,
  suivrePannes,
} from './alertesCore.js';
import { selectNotificationsToSend } from './notificationCore.js';

const T = new Date(2026, 11, 23, 16, 0).getTime();
const MIN = 60_000;
const muet = (id) => ({ id, nom: id, ok: false });

describe('appareils injoignables', () => {
  it('prévient après dix minutes, une seule fois par panne', () => {
    let pannes = suivrePannes({}, [muet('clim')], T);
    expect(alertesPannes(pannes, T + 9 * MIN)).toEqual([]);
    pannes = suivrePannes(pannes, [muet('clim')], T + 10 * MIN);
    const [a] = alertesPannes(pannes, T + 10 * MIN);
    expect(a.title).toBe('clim ne répond plus');
    const envoyees = { [a.cle]: { at: T + 10 * MIN } };
    const suite = alertesPannes(pannes, T + 120 * MIN);
    expect(selectNotificationsToSend(suite, envoyees, T + 120 * MIN)).toEqual([]);
  });

  it('repart de zéro quand l’appareil a répondu entre-temps', () => {
    let pannes = suivrePannes({}, [muet('clim')], T);
    pannes = suivrePannes(pannes, [{ id: 'clim', nom: 'clim', ok: true }], T + 5 * MIN);
    pannes = suivrePannes(pannes, [muet('clim')], T + 7 * MIN);
    expect(alertesPannes(pannes, T + 12 * MIN)).toEqual([]);
    expect(alertesPannes(pannes, T + 17 * MIN)).toHaveLength(1);
  });

  it('regroupe une coupure générale en un message', () => {
    const pannes = suivrePannes({}, ['a', 'b', 'c'].map(muet), T);
    const alertes = alertesPannes(pannes, T + 11 * MIN);
    expect(alertes).toHaveLength(1);
    expect(alertes[0].message).toContain('a, b, c');
  });
});

describe('chauffage', () => {
  const events = [
    { id: 'nuit', at: '00:00', on: false },
    { id: 'soir', at: '16:00', on: true, mode: 'heat', targetTemp: 20.5 },
    { id: 'baisse', at: '21:00', on: true, mode: 'heat', targetTemp: 20 },
  ];
  const apres = (id, plus = {}, delai = MIN) =>
    alertesChauffage({ events, lastApplied: { id, appliedAt: T, ok: true, ...plus } }, T + delai);

  it('signale le démarrage et la coupure, pas un changement de consigne', () => {
    expect(apres('soir')[0]).toMatchObject({ title: 'Chauffage démarré', severity: 'info' });
    expect(apres('soir')[0].message).toContain('20,5°');
    expect(apres('nuit')[0].title).toBe('Chauffage coupé');
    expect(apres('baisse')).toEqual([]);
  });

  it('se tait après un redémarrage du serveur ou trop tard', () => {
    expect(apres('soir', { reprise: true })).toEqual([]);
    expect(apres('soir', {}, 11 * MIN)).toEqual([]);
  });

  it('ne signale un échec qu’une fois les essais terminés', () => {
    expect(apres('soir', { ok: false }, 20_000)).toEqual([]);
    expect(apres('soir', { ok: false }, 2 * MIN)[0].title).toBe('Chauffage non démarré');
  });
});

describe('réglages', () => {
  it('ignore les valeurs inconnues et garde les défauts', () => {
    expect(nettoyerReglages({ air: false, panne: 'oui', autre: true })).toEqual({
      air: false,
      panne: true,
      clim: false,
    });
  });

  it('filtre par famille et laisse toujours passer la surconsommation', () => {
    const items = [
      { id: 'co2-warning-1200', type: 'climate' },
      { id: 'netatmo-stale', type: 'climate' },
      { id: 'overconsumption-2600', type: 'energy' },
    ];
    const ids = (r) => filtrerAlertes(items, r).map((i) => i.id);
    expect(ids({ air: false, panne: true, clim: false })).toEqual(['netatmo-stale', 'overconsumption-2600']);
    expect(ids({ air: true, panne: false, clim: false })).toEqual(['co2-warning-1200', 'overconsumption-2600']);
  });
});
