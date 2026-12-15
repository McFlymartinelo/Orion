import { describe, expect, it } from 'vitest';
import {
  buildAllColorsGradient,
  buildPlugColors,
  colorForPlug,
  softenColor,
  TOTAL_COLOR,
} from './kasaHistoryColors';
import { computeBubbleLayout, computeHistoryMetrics, getDaySegments } from './kasaHistoryMath';
import { shortDate, shortMonth, weekdayLabel } from './kasaHistoryFormat';

describe('couleurs des prises', () => {
  it('adoucit une couleur hexadécimale et laisse passer les autres formats', () => {
    expect(softenColor('#38bdf8')).toBe('rgb(110, 177, 207)');
    expect(softenColor('rgb(1, 2, 3)')).toBe('rgb(1, 2, 3)');
    expect(softenColor(null)).toBeNull();
  });

  it('attribue une couleur de secours par prise et la couleur de repli', () => {
    const colors = buildPlugColors([{ id: 'a' }, { id: 'b', color: '#ff0000' }]);
    expect(colors.get('a')).toBe('rgb(110, 177, 207)');
    expect(colors.get('b')).toBe('rgb(207, 110, 110)');
    expect(colorForPlug(colors, 'inconnue')).toBe(TOTAL_COLOR);
  });

  it('construit le dégradé de toutes les prises', () => {
    const plugs = [{ id: 'a', color: '#ff0000' }, { id: 'b', color: '#00ff00' }];
    const colors = buildPlugColors(plugs);
    const colorFor = (id) => colorForPlug(colors, id);
    expect(buildAllColorsGradient(plugs, colorFor)).toBe(
      `conic-gradient(${colorFor('a')} 0% 50%, ${colorFor('b')} 50% 100%)`
    );
    expect(buildAllColorsGradient([], colorFor)).toBe(TOTAL_COLOR);
  });
});

describe('libellés de dates', () => {
  it('formate une date courte, un jour de semaine et un mois court', () => {
    expect(shortDate('2026-12-16')).toBe('16/12');
    expect(weekdayLabel('2026-12-16')).toBe('Mercredi');
    const currentYear = new Date().getFullYear();
    expect(shortMonth(`${currentYear}-12`)).toBe('déc');
    expect(shortMonth('2020-01')).toBe('janv 20');
  });
});

describe('segments journaliers', () => {
  it('renvoie les segments positifs uniquement en mode empilé', () => {
    const seriesByPlug = new Map([
      ['a', new Map([['2026-12-10', 1.2]])],
      ['b', new Map([['2026-12-10', 0]])],
    ]);
    const params = {
      date: '2026-12-10',
      allPlugs: [
        { id: 'a', name: 'Prise A' },
        { id: 'b', name: 'Prise B' },
      ],
      colorFor: (id) => `couleur-${id}`,
      seriesByPlug,
    };
    expect(getDaySegments({ ...params, stacked: true })).toEqual([
      { id: 'a', name: 'Prise A', color: 'couleur-a', kwh: 1.2 },
    ]);
    expect(getDaySegments({ ...params, stacked: false })).toEqual([]);
  });
});

describe('métriques de l’historique', () => {
  const NOW = new Date(2026, 11, 12, 6, 0);
  const DAYS = [
    { date: '2026-11-29', kwh: 2 },
    { date: '2026-11-30', kwh: 2 },
    { date: '2026-12-09', kwh: 1 },
    { date: '2026-12-10', kwh: 1 },
    { date: '2026-12-11', kwh: 1 },
    { date: '2026-12-12', kwh: 0.5 },
  ];
  const DATA = {
    days: DAYS,
    months: [
      { month: '2026-11', kwh: 4 },
      { month: '2026-12', kwh: 3.5 },
    ],
    series: [{ id: 'a', days: DAYS, months: [] }],
    plugs: [],
    todayKwh: 0.5,
    monthKwh: 3.5,
  };
  const allPlugs = [{ id: 'a', name: 'Prise A' }];
  const colorFor = () => 'rgb(1, 2, 3)';

  it('calcule les cumuls, la moyenne et la prévision du mois', () => {
    const metrics = computeHistoryMetrics({
      data: DATA,
      view: '7d',
      allPlugs,
      colorFor,
      effectiveSelection: 'all',
      now: NOW,
    });

    expect(metrics.totalLabel).toBe('7 derniers jours');
    expect(metrics.sevenTotal).toBeCloseTo(7.5, 5);
    expect(metrics.monthTotal).toBeCloseTo(3.5, 5);
    expect(metrics.monthDays).toHaveLength(4);
    // Trois jours terminés (9, 10, 11) à 1 kWh.
    expect(metrics.dailyAvg).toBeCloseTo(1, 5);
    expect(metrics.avgBasis).toBe('3 jours terminés');
    // 3,5 kWh réalisés + 1 kWh × (19 jours restants + 18 h restantes / 24).
    expect(metrics.predictedKwh).toBeCloseTo(3.5 + (19 + 18 / 24), 5);
    expect(metrics.stacked).toBe(true);
    expect(metrics.legendPlugs).toEqual(allPlugs);
    expect(metrics.showMonthStat).toBe(true);
    expect(metrics.showTodayStat).toBe(true);
  });

  it('adapte le libellé du total et la moyenne selon la vue', () => {
    const year = computeHistoryMetrics({
      data: DATA,
      view: 'year',
      allPlugs,
      colorFor,
      effectiveSelection: 'all',
      now: NOW,
    });
    expect(year.totalLabel).toBe('12 derniers mois');
    expect(year.total).toBeCloseTo(7.5, 5);

    const month = computeHistoryMetrics({
      data: DATA,
      view: 'month',
      allPlugs,
      colorFor,
      effectiveSelection: 'a',
      now: NOW,
    });
    expect(month.totalLabel).toBe('Ce mois');
    expect(month.total).toBeCloseTo(3.5, 5);
    expect(month.stacked).toBe(false);
    expect(month.showMonthStat).toBe(false);
  });
});

describe('position de la bulle', () => {
  const sevenDays = [
    { date: '2026-12-10', kwh: 1 },
    { date: '2026-12-11', kwh: 2 },
    { date: '2026-12-12', kwh: 0.5 },
  ];

  it('borne la bulle aux bords du graphique en pixels', () => {
    const layout = computeBubbleLayout({
      activeDay: sevenDays[0],
      activeIndex: 0,
      sevenDays,
      max: 2,
      w: 400,
    });
    expect(layout.compactWidth).toBe(false);
    expect(layout.bubbleStyle).toEqual({ left: '102px', bottom: 'calc(50% + 10px)' });
    expect(layout.bubbleArrowLeft).toBeCloseTo(62.667, 3);
  });

  it('passe en mode compact et en pourcentage sans largeur connue', () => {
    const layout = computeBubbleLayout({
      activeDay: sevenDays[1],
      activeIndex: 1,
      sevenDays,
      max: 2,
      w: null,
    });
    expect(layout.compactWidth).toBe(false);
    expect(layout.bubbleStyle).toEqual({ left: '50%', bottom: 'calc(100% + 10px)' });
    expect(layout.bubbleArrowLeft).toBe(98);
    expect(
      computeBubbleLayout({ activeDay: null, activeIndex: -1, sevenDays, max: 2, w: 300 })
    ).toMatchObject({ compactWidth: true, bubbleStyle: null });
  });
});
