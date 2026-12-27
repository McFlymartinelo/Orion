import { describe, expect, it } from 'vitest';
import {
  aEnvoyer,
  echoirRappels,
  estLaNuit,
  journalDuJour,
  oublierEnvois,
  reporter,
  suivreJournal,
} from './journalAlertesCore.js';

const T = new Date(2026, 11, 27, 16, 0).getTime();
const MIN = 60_000;
const co2 = (ppm, severity = 'warning') => ({
  id: `co2-${severity}-${ppm}`,
  type: 'climate',
  severity,
  title: severity === 'critical' ? 'CO₂ critique' : 'CO₂ élevé',
  message: `${ppm} ppm`,
});
const panne = (id) => ({ id: `panne-${id}`, cle: `panne:${id}:1`, reglage: 'panne', type: 'system', severity: 'warning', title: id });
const suivre = (journal, items, min, plus) => suivreJournal(journal, items, { now: T + min * MIN, ...plus });

describe('journal des alertes', () => {
  it('garde une seule entrée par problème, puis note le retour à la normale', () => {
    let j = suivre([], [co2(1050)], 0);
    j = suivre(j, [co2(1100)], 1);
    expect(j).toHaveLength(1);
    expect(j[0]).toMatchObject({ message: '1100 ppm', fin: null, alerteA: T });
    j = suivre(j, [], 5);
    expect(j[0]).toMatchObject({ fin: T + 5 * MIN, resolue: true });
  });

  it('annonce de nouveau une aggravation et retient le pire à la fin', () => {
    let j = suivre([], [co2(1300)], 0);
    j = suivre(j, [co2(1430, 'critical')], 2);
    expect(j).toHaveLength(1);
    expect(j[0]).toMatchObject({ title: 'CO₂ critique', alerteA: T + 2 * MIN });
    j = suivre(j, [co2(1200)], 10);
    expect(j[0]).toMatchObject({ title: 'CO₂ élevé', alerteA: T + 2 * MIN });
    // De nouveau critique : silence si c'est tout de suite, annonce si c'est bien plus tard.
    expect(suivre(j, [co2(1410, 'critical')], 11)[0].alerteA).toBe(T + 2 * MIN);
    expect(suivre(j, [co2(1410, 'critical')], 30)[0].alerteA).toBe(T + 30 * MIN);
    j = suivre(j, [], 20);
    expect(j[0]).toMatchObject({ title: 'CO₂ critique', message: '1430 ppm' });
  });

  it('continue la même alerte si elle revient vite, en ouvre une autre sinon', () => {
    let j = suivre(suivre([], [co2(1010)], 0), [], 5);
    j = suivre(j, [co2(1010)], 10);
    expect(j).toHaveLength(1);
    expect(j[0]).toMatchObject({ fin: null, alerteA: T });
    j = suivre(suivre(j, [], 12), [co2(1010)], 40);
    expect(j).toHaveLength(2);
  });

  it('ne croit pas au retour à la normale quand le capteur se tait ou la famille est coupée', () => {
    const j = suivre([], [co2(1050)], 0);
    expect(suivre(j, [], 5, { partiel: true })[0].fin).toBeNull();
    const coupee = suivre(j, [], 5, { reglages: { air: false } })[0];
    expect(coupee.fin).not.toBeNull();
    expect(coupee.resolue).toBe(false);
  });

  it('ne dit pas réparé un appareil qui rejoint une panne générale', () => {
    let j = suivre([], [panne('hue'), panne('clim')], 0);
    j = suivre(j, [panne('groupe')], 5);
    expect(j.filter((e) => e.fin != null).map((e) => e.resolue)).toEqual([false, false]);
    // Deux pannes séparées : celle qui se termine est bien réparée.
    const k = suivre(suivre([], [panne('hue'), panne('clim')], 0), [panne('clim')], 5);
    expect(k.find((e) => e.title === 'hue').resolue).toBe(true);
  });

  it('un démarrage de chauffage n’est jamais « revenu à la normale »', () => {
    const feu = { id: 'clim-marche', cle: 'clim:soir', reglage: 'clim', type: 'heating', severity: 'info', title: 'Chauffage démarré' };
    const j = suivre(suivre([], [feu], 0), [], 11);
    expect(j[0]).toMatchObject({ ponctuelle: true, resolue: false });
  });

  it('garde à l’écran le jour même et ce qui dure depuis la veille', () => {
    const hier = suivre([], [panne('hue'), co2(1050)], -24 * 60);
    const j = suivre(hier, [panne('hue')], -23 * 60);
    expect(journalDuJour(j, T).map((e) => e.title)).toEqual(['hue']);
  });
});

describe('rappel et calme de nuit', () => {
  it('se tait pendant le report, puis renvoie l’alerte', () => {
    const items = [co2(1450, 'critical')];
    const j = suivre([], items, 0);
    const reporte = reporter(j, j[0].id, T + 30 * MIN);
    expect(aEnvoyer(items, reporte, false)).toEqual([]);
    expect(echoirRappels(reporte, T + 29 * MIN).rappelees.size).toBe(0);
    const du = echoirRappels(reporte, T + 30 * MIN);
    expect(du.journal[0]).toMatchObject({ rappelA: null, alerteA: T + 30 * MIN });
    expect(aEnvoyer(items, du.journal, false)).toEqual(items);
    expect(oublierEnvois({ 'climate:CO₂ critique': { at: T }, autre: { at: T } }, items, du.rappelees)).toEqual({
      autre: { at: T },
    });
    expect(reporter(j, 'inconnue', T)).toBeNull();
  });

  it('ne laisse passer que l’urgent la nuit', () => {
    const items = [co2(1450, 'critical'), panne('hue')];
    expect(aEnvoyer(items, [], true)).toEqual([items[0]]);
  });

  it('suit les heures choisies, minute par minute', () => {
    const nuit = (h, m, nuitDebut, nuitFin) =>
      estLaNuit(new Date(2026, 11, 27, h, m).getTime(), { nuitDebut, nuitFin });
    const passeMinuit = [[22, 29], [22, 30], [0, 0], [6, 59], [7, 0]].map(([h, m]) => nuit(h, m, '22:30', '07:00'));
    expect(passeMinuit).toEqual([false, true, true, true, false]);
    const apresMidi = [[12, 59], [13, 0], [14, 59], [15, 0]].map(([h, m]) => nuit(h, m, '13:00', '15:00'));
    expect(apresMidi).toEqual([false, true, true, false]);
    expect(nuit(8, 0, '08:00', '08:00')).toBe(false);
  });
});
