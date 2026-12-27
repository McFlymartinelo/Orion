import { describe, expect, it } from 'vitest';
import useOrionStore from '../../store/useOrionStore';
import { graduer } from '../format';
import {
  courbeDuJour,
  moyennes,
  moisVoisin,
  premierMois,
  prevision,
  ranger,
  rangs,
  totalDe,
  troncons,
} from './calculs';
import { lirePostes } from './postes';

// 23 décembre 2026 à midi : la moitié de la journée est passée.
const now = new Date(2026, 11, 23, 12).getTime();
const jour = (n) => `2026-12-${String(n).padStart(2, '0')}`;
const reponse = {
  plugs: [{ id: 'tplink-verres', error: 'délai dépassé' }],
  series: [
    {
      id: 'matter-prise-pc',
      days: [
        { date: jour(18), kwh: 1 },
        { date: jour(22), kwh: 2 },
        { date: jour(23), kwh: 0.5 },
      ],
      months: [{ month: '2026-12', kwh: 3.5 }],
    },
    {
      id: 'tplink-clim',
      days: Array.from({ length: 23 }, (_, i) => ({ date: jour(i + 1), kwh: i === 22 ? 1 : 2 })),
      months: [
        { month: '2026-10', kwh: 5 },
        { month: '2026-11', kwh: 60 },
        { month: '2026-12', kwh: 45 },
      ],
    },
  ],
};
const hist = ranger([reponse]);
const base = { mois: '2026-12', resteW: 100, now };

describe('historique des prises', () => {
  it('range les relevés par source et signale les prises muettes', () => {
    expect(hist.jours.pc[jour(18)]).toBe(1);
    expect(hist.mois.pc).toEqual({ '2026-12': 3.5 });
    expect(hist.muettes).toEqual(['Verres']);
  });

  it('donne un rang par jour, sans inventer de zéro', () => {
    const l = rangs(hist, { ...base, periode: 'mois' });
    expect(l).toHaveLength(23);
    expect(l[9]).toMatchObject({ pc: null, tv: null, clim: 2, reste: 2.4 });
    expect(l[22].reste).toBeCloseTo(1.2);
    expect(totalDe(l[22])).toBeCloseTo(0.5 + 1 + 1.2);
    expect(totalDe(l[9], 'pc')).toBeNull();
    expect(rangs(hist, { ...base, periode: 'sem' })[0].cle).toBe(jour(17));
  });

  it('fait la moyenne des seuls jours complets et mesurés', () => {
    const l = rangs(hist, { ...base, periode: 'mois' });
    const m = moyennes(hist, l, { ...base, periode: 'mois' });
    expect(m).toMatchObject({ pc: 1.5, clim: 2, tv: null, reste: 2.4 });
    expect(m.total).toBeCloseTo(5.9);
    // Clim : 45 consommés, puis 2 kWh par jour pendant 8,5 jours.
    expect(prevision(l, m.clim, 'clim', now)).toBeCloseTo(45 + 17);
    expect(prevision(l, m.clim, 'clim', new Date(2026, 11, 2).getTime())).toBeNull();
  });

  it('va du premier mois mesuré au mois en cours, premier mois hors moyenne', () => {
    expect(premierMois(hist, now)).toBe('2026-10');
    const l = rangs(hist, { ...base, periode: 'an' });
    expect(l.map((r) => r.cle)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(l[1].reste).toBeCloseTo(72);
    // Novembre (60 sur 30 jours) et 22 jours de décembre à 2 ; octobre est écarté.
    expect(moyennes(hist, l, { ...base, periode: 'an' }).clim).toBeCloseTo(2);
    expect(moisVoisin('2026-12', 1)).toBe('2027-01');
  });
});

describe('courbe du jour', () => {
  it('moyenne par demi-heure et laisse les trous', () => {
    const t = (h) => new Date(2026, 11, 23).getTime() + h * 3_600_000;
    const c = courbeDuJour(
      [
        [t(-1), 50, { 'tplink-clim': 999 }],
        [t(0.1), 50, { 'tplink-clim': 100 }],
        [t(0.2), 50, { 'tplink-clim': 300 }],
        [t(0.6), 50, { 'tplink-clim': 60 }],
        [t(2), 50],
        [t(5), 50, { 'matter-prise-pc': 10 }],
      ],
      100,
      now
    );
    expect(c).toHaveLength(25);
    expect(c[0]).toMatchObject({ clim: 200, pc: null, reste: 100 });
    expect(c[4]).toBeNull();
    expect(troncons(c)).toEqual([[0, 1], [10, 10]]);
  });

  it('gradue sur des nombres ronds', () => {
    expect(graduer(0, 540, 3).valeurs).toEqual([0, 200, 400, 600]);
    expect(graduer(18.3, 21.4).valeurs).toEqual([18, 19, 20, 21, 22]);
  });
});

describe('où part le courant', () => {
  it('distingue mesuré, estimé et injoignable, et retrouve le total', () => {
    const { devices, tv } = useOrionStore.getState();
    const connus = {
      ...devices,
      'tplink-clim': { ...devices['tplink-clim'], pending: false, offline: false, on: true, watts: 70 },
      'matter-prise-pc': { ...devices['matter-prise-pc'], pending: false, offline: true },
      'tplink-serveur': { ...devices['tplink-serveur'], pending: false, offline: true },
      'tplink-verres': { ...devices['tplink-verres'], pending: false, offline: false, on: true, watts: 40 },
      'matter-prise-tv': { ...devices['matter-prise-tv'], pending: false, offline: false, on: true, watts: 65 },
      'matter-prise-pc-accessoires': {
        ...devices['matter-prise-pc-accessoires'],
        pending: false,
        offline: false,
        on: true,
        watts: 25,
      },
    };
    const { postes, bulles, totalW, mesureW } = lirePostes(connus, tv, { moyennes: {}, climJour: null });
    const p = Object.fromEntries(postes.map((x) => [x.id, x]));
    expect(p.clim).toMatchObject({ w: 70 });
    expect(p.pc.w).toBeNull();
    expect(p.accessoires).toMatchObject({ w: 25 });
    expect(bulles.find((b) => b.id === 'bureau').w).toBeGreaterThanOrEqual(25);
    expect(p.tv).toMatchObject({ w: 65, estime: false });
    expect(p.serveur.estime).toBe(true);
    expect(mesureW).toBeCloseTo(200);
    expect(postes.reduce((t, x) => t + (x.w ?? 0), 0)).toBeCloseTo(totalW);

    const serveur = { ...devices['tplink-serveur'], pending: false, offline: false, on: true, watts: 50 };
    const avec = lirePostes({ ...connus, 'tplink-serveur': serveur }, tv, { moyennes: {}, climJour: null });
    const poste = avec.postes.find((x) => x.id === 'serveur');
    expect(poste).toMatchObject({ w: 50, estime: false });
    expect(poste.inter).toBeUndefined();
    expect(avec.postes.reduce((t, x) => t + (x.w ?? 0), 0)).toBeCloseTo(avec.totalW);
  });
});
