import { describe, expect, it } from 'vitest';
import { addFixedToHistory, buildVirtualHistory } from './fixedHistory';

/** 12 décembre 2026, 06:00 — date fixe pour des totaux déterministes. */
const NOW = new Date(2026, 11, 12, 6, 0);
const CAVE = { id: 'fixed-cave-a-vin', kwhPerDay: 0.197 };

describe('buildVirtualHistory', () => {
  it('génère une valeur constante sur le mois courant et le précédent', () => {
    const history = buildVirtualHistory(CAVE, NOW);

    expect(history.days.find((day) => day.date === '2026-12-10')?.kwh).toBeCloseTo(0.197, 3);
    expect(history.days.find((day) => day.date === '2026-11-30')?.kwh).toBeCloseTo(0.197, 3);
    // 30 jours de novembre + 12 jours de décembre.
    expect(history.days).toHaveLength(42);
    // Novembre complet + décembre jusqu'au 12 (jour en cours au prorata).
    expect(history.monthKwh).toBeCloseTo(2.216, 3);
    expect(history.todayKwh).toBeCloseTo(0.049, 3);
  });
});

describe('addFixedToHistory', () => {
  it('ajoute la charge fixe aux totaux et à la série', () => {
    const data = {
      days: [{ date: '2026-12-10', kwh: 1 }],
      months: [{ month: '2026-12', kwh: 1 }],
      series: [{ id: 'tplink-clim', days: [], months: [] }],
      todayKwh: 0.5,
      monthKwh: 1,
    };

    const out = addFixedToHistory(data, [CAVE], NOW);

    expect(out.days.find((day) => day.date === '2026-12-10')?.kwh).toBeCloseTo(1.197, 3);
    expect(out.months.find((month) => month.month === '2026-12')?.kwh).toBeCloseTo(3.216, 3);
    expect(out.monthKwh).toBeCloseTo(3.216, 3);
    expect(out.series).toHaveLength(2);
    expect(out.series[1]).toMatchObject({ id: CAVE.id, host: null });
  });

  it('renvoie les données inchangées sans charge fixe', () => {
    const data = { days: [], months: [], series: [] };
    expect(addFixedToHistory(data, [], NOW)).toBe(data);
  });
});
