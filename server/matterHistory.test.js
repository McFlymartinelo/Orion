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

  it('ajoute la prise aux totaux Kasa', () => {
    const kasa = { days: [{ date: '2026-12-19', kwh: 1 }], months: [], series: [], plugs: [] };
    const merged = mergeMatterHistories(kasa, ['matter-prise-tv'], now);
    expect(merged.todayKwh).toBe(1.6);
    expect(merged.series).toHaveLength(1);
  });
});
