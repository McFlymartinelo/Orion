import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ addSample: vi.fn() }));

vi.mock('../energyHistory.js', () => ({
  addSample: mocks.addSample,
  getSamples: vi.fn(() => []),
  getMeta: vi.fn(() => ({ lastSample: null })),
  HISTORY_MS: 1000,
  SAMPLE_INTERVAL_MS: 1000,
}));
vi.mock('../kasaClient.js', () => ({
  getAllPlugStatuses: vi.fn(),
  isKasaConfigured: vi.fn(() => true),
}));
vi.mock('../matterClient.js', () => ({
  getAllMatterStatuses: vi.fn(),
  isMatterConfigured: vi.fn(() => false),
}));

import { recordEnergyFromStatuses } from './energy.js';

describe('recordEnergyFromStatuses', () => {
  beforeEach(() => mocks.addSample.mockClear());

  it('enregistre le total et la puissance de chaque prise joignable', () => {
    const watts = recordEnergyFromStatuses([
      { id: 'matter-prise-pc', on: true, watts: 219.04, hasEmeter: true },
      { id: 'tplink-verres', on: false, watts: 0, hasEmeter: true },
      { id: 'tplink-clim', error: 'hors ligne', hasEmeter: true },
    ]);

    expect(watts).toBeCloseTo(219.04, 2);
    expect(mocks.addSample).toHaveBeenCalledWith(expect.any(Number), 219.04, {
      'matter-prise-pc': 219,
      'tplink-verres': 0,
    });
  });

  it('ignore un relevé sans aucune prise joignable', () => {
    expect(recordEnergyFromStatuses([{ id: 'matter-prise-pc', error: 'timeout' }])).toBeNull();
    expect(mocks.addSample).not.toHaveBeenCalled();
  });
});
