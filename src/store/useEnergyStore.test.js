import { describe, expect, it } from 'vitest';
import { mergeSamples, normalizeSample } from './useEnergyStore';

describe('historique de puissance par prise', () => {
  const now = Date.now();

  it('normalise le format par prise et l’ancien format total seul', () => {
    expect(normalizeSample([now, 228.34, { 'matter-prise-pc': '219.04' }])).toEqual([
      now,
      228.3,
      { 'matter-prise-pc': 219 },
    ]);
    expect(normalizeSample([now, 120.4])).toEqual([now, 120.4]);
    expect(normalizeSample([now, 50, { 'matter-prise-pc': -3, '': 2 }])).toEqual([now, 50]);
    expect(normalizeSample(['date', 10])).toBeNull();
  });

  it('fusionne les relevés locaux et serveur sans perdre le détail par prise', () => {
    const local = [[now - 30_000, 100]];
    const server = [
      [now - 60_000, 80, { 'matter-prise-pc': 70 }],
      [now - 30_000, 100, { 'matter-prise-pc': 90 }],
    ];

    expect(mergeSamples(local, server)).toEqual([
      [now - 60_000, 80, { 'matter-prise-pc': 70 }],
      [now - 30_000, 100, { 'matter-prise-pc': 90 }],
    ]);
  });

  it('garde le relevé le plus récent quand les deux ont le détail', () => {
    const a = [[now - 30_000, 100, { 'matter-prise-pc': 90 }]];
    const b = [[now - 31_000, 98, { 'matter-prise-pc': 88 }]];

    expect(mergeSamples(a, b)).toEqual([[now - 30_000, 100, { 'matter-prise-pc': 90 }]]);
  });
});
