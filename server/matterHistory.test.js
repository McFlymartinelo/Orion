import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.stubEnv('ORION_DATA_DIR', mkdtempSync(path.join(os.tmpdir(), 'orion-matter-')));
const { recordMatterCounters, getMatterHistory, mergeMatterHistories } = await import('./matterHistory.js');

describe('historique Matter', () => {
  const now = new Date(2026, 11, 19, 12);

  it('cumule les écarts du compteur et ignore une remise à zéro', () => {
    for (const energyKwh of [10, 10.25, 10.5, 0, 0.1]) {
      recordMatterCounters([{ id: 'matter-prise-tv', energyKwh }], now);
    }
    const history = getMatterHistory('matter-prise-tv', now);
    expect(history.todayKwh).toBe(0.6);
    expect(history.months).toEqual([{ month: '2026-12', kwh: 0.6 }]);
  });

  it('calcule l’énergie d’après la puissance quand la prise n’a pas de compteur', () => {
    const id = 'matter-prise-pc';
    const lire = (secondes, status) =>
      recordMatterCounters([{ id, energyKwh: null, ...status }], new Date(now.getTime() + secondes * 1000));
    const total = () => getMatterHistory(id, now).todayKwh;
    // 1 200 W pendant une heure, relevés toutes les 30 s.
    for (let t = 0; t <= 3600; t += 30) lire(t, { on: true, watts: 1200 });
    expect(total()).toBeCloseTo(1.2, 3);
    // Coupure d'une heure, puis prise injoignable : rien n'est compté.
    lire(7200, { on: true, watts: 1200 });
    lire(7230, { available: false, on: true, watts: 1200 });
    lire(7260, { on: true, watts: 1200 });
    expect(total()).toBeCloseTo(1.2, 3);
    // Un compteur qui apparaît prend le relais sans perdre les jours connus.
    lire(7290, { on: true, watts: 1200, energyKwh: 50 });
    lire(7320, { on: true, watts: 1200, energyKwh: 50.3 });
    lire(7350, { on: true, watts: 1200 });
    lire(7380, { on: true, watts: 1200 });
    expect(total()).toBeCloseTo(1.5, 3);
  });

  it('ajoute la prise aux totaux Kasa', () => {
    const kasa = { days: [{ date: '2026-12-19', kwh: 1 }], months: [], series: [], plugs: [] };
    const merged = mergeMatterHistories(kasa, ['matter-prise-tv'], now);
    expect(merged.todayKwh).toBe(1.6);
    expect(merged.series).toHaveLength(1);
  });
});
