import { describe, expect, it } from 'vitest';
import {
  alertesAir,
  alertesCapteurs,
  alertesChauffage,
  alertesPannes,
  filtrerAlertes,
  nettoyerReglages,
  suivreCapteurs,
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

describe('humidité et froid', () => {
  const ids = (climat, avant = []) => alertesAir(climat, new Set(avant), T).map((a) => a.id);

  it('prévient au-delà des seuils, avec un message lisible', () => {
    expect(ids({ indoorHumidity: 65, indoorTemp: 17 })).toEqual([]);
    const [h, f] = alertesAir({ indoorHumidity: 71, indoorTemp: 15.8 }, new Set(), T);
    expect(h).toMatchObject({ title: 'Humidité élevée', message: '71 % d’humidité à la maison.' });
    expect(f).toMatchObject({ title: 'Intérieur frais', message: '15,8° à l’intérieur.' });
  });

  it('ne s’arrête qu’une fois la mesure nettement revenue', () => {
    expect(ids({ indoorHumidity: 64, indoorTemp: 17.2 })).toEqual([]);
    expect(ids({ indoorHumidity: 64, indoorTemp: 17.2 }, ['humidite', 'froid'])).toEqual(['humidite', 'froid']);
    expect(ids({ indoorHumidity: 62, indoorTemp: 17.5 }, ['humidite', 'froid'])).toEqual([]);
  });

  it('se tait sans mesure et suit le réglage de l’air', () => {
    expect(ids({ indoorHumidity: null, indoorTemp: null })).toEqual([]);
    expect(ids({})).toEqual([]);
    const items = alertesAir({ indoorHumidity: 80 }, new Set(), T);
    expect(filtrerAlertes(items, { air: false })).toEqual([]);
  });
});

describe('thermomètres Zigbee', () => {
  const HEURE = 60 * MIN;
  const releve = (battery, lastSeen = T) => [
    { room: 'sejour', name: 'capteur_sejour', battery, lastSeen: new Date(lastSeen).toISOString() },
  ];
  const titres = (suivi, now = T) => alertesCapteurs(suivi, now).map((a) => a.title);

  it('prévient à 20 % de pile ou moins, sous le réglage des piles', () => {
    expect(titres(suivreCapteurs({}, releve(21), T))).toEqual([]);
    const items = alertesCapteurs(suivreCapteurs({}, releve(20), T), T);
    expect(items[0]).toMatchObject({
      title: 'Pile faible : Séjour',
      message: 'Il reste 20 % au thermomètre.',
      severity: 'warning',
    });
    expect(filtrerAlertes(items, { pile: false })).toEqual([]);
  });

  it('ne s’arrête qu’au-dessus de 25 %', () => {
    let suivi = suivreCapteurs({}, releve(19), T);
    suivi = suivreCapteurs(suivi, releve(23), T);
    expect(titres(suivi)).toEqual(['Pile faible : Séjour']);
    expect(titres(suivreCapteurs(suivi, releve(26), T))).toEqual([]);
  });

  it('signale un capteur sans nouvelles depuis six heures', () => {
    const suivi = suivreCapteurs({}, releve(80), T);
    expect(titres(suivi, T + 6 * HEURE - MIN)).toEqual([]);
    expect(titres(suivi, T + 6 * HEURE)).toEqual(['Thermomètre muet : Séjour']);
  });

  it('compte le silence depuis le premier relevé quand rien n’a été reçu', () => {
    const erreur = [{ room: 'sejour', name: 'capteur_sejour', error: 'Aucun état' }];
    let suivi = suivreCapteurs({}, erreur, T);
    suivi = suivreCapteurs(suivi, erreur, T + 7 * HEURE);
    expect(titres(suivi, T + 7 * HEURE)).toEqual(['Thermomètre muet : Séjour']);
  });

  it('garde la dernière pile connue d’un capteur devenu muet', () => {
    let suivi = suivreCapteurs({}, releve(10), T);
    suivi = suivreCapteurs(suivi, [{ room: 'sejour', error: 'Aucun état' }], T + HEURE);
    expect(titres(suivi, T + HEURE)).toEqual(['Pile faible : Séjour']);
  });

  it('ne renvoie la même alerte qu’après une semaine', () => {
    const [a] = alertesCapteurs(suivreCapteurs({}, releve(15), T), T);
    const envoyees = { [a.cle]: { at: T } };
    expect(selectNotificationsToSend([a], envoyees, T + 6 * 24 * HEURE)).toEqual([]);
  });
});

describe('réglages', () => {
  it('ignore les valeurs inconnues et garde les défauts', () => {
    expect(nettoyerReglages({ air: false, panne: 'oui', autre: true })).toEqual({
      air: false,
      panne: true,
      pile: true,
      clim: false,
      conso: true,
      nuit: true,
      nuitDebut: '23:00',
      nuitFin: '07:00',
    });
  });

  it('garde l’heure précédente si la nouvelle est invalide', () => {
    const avant = nettoyerReglages({ nuitDebut: '22:15', air: false });
    const lire = (patch) => nettoyerReglages(patch, avant);
    expect(lire({ nuitFin: '06:30' })).toEqual({ ...avant, nuitFin: '06:30' });
    for (const nuitDebut of ['24:00', '9:00', '', null, 7, true]) {
      expect(lire({ nuitDebut })).toEqual(avant);
    }
  });

  it('filtre par famille', () => {
    const items = [
      { id: 'co2-warning-1200', type: 'climate' },
      { id: 'netatmo-stale', type: 'climate' },
      { id: 'overconsumption-2600', type: 'energy' },
    ];
    const ids = (r) => filtrerAlertes(items, r).map((i) => i.id);
    expect(ids({ air: false, panne: true, clim: false })).toEqual(['netatmo-stale', 'overconsumption-2600']);
    expect(ids({ air: true, panne: false, clim: false, conso: false })).toEqual(['co2-warning-1200']);
  });
});
