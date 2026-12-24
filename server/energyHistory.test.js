import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dirs = [];

async function loadFresh(dir) {
  process.env.ORION_DATA_DIR = dir;
  vi.resetModules();
  return import('./energyHistory.js');
}

afterEach(() => {
  delete process.env.ORION_DATA_DIR;
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('energyHistory · historique par prise', () => {
  it('relit les anciens relevés (total seul) et les nouveaux avec détail par prise', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'orion-energy-'));
    dirs.push(dir);
    const now = Date.now();
    writeFileSync(
      path.join(dir, '.energy-samples.json'),
      JSON.stringify([
        [now - 90_000, 120.4],
        [now - 60_000, 219.7, { 'matter-prise-pc': 210.2, 'tplink-clim': 9.5 }],
        [now - 30_000, 50, { 'matter-prise-pc': 'invalide', '': 3 }],
      ])
    );

    const { getSamples } = await loadFresh(dir);
    const samples = getSamples(now - 120_000);

    expect(samples[0]).toEqual([now - 90_000, 120.4]);
    expect(samples[1]).toEqual([
      now - 60_000,
      219.7,
      { 'matter-prise-pc': 210.2, 'tplink-clim': 9.5 },
    ]);
    // Carte par prise invalide : le relevé reste lisible en total seul.
    expect(samples[2]).toEqual([now - 30_000, 50]);
  });

  it('enregistre et persiste le détail par prise', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'orion-energy-'));
    dirs.push(dir);
    const { addSample, flush, getSamples } = await loadFresh(dir);
    const t = Date.now();

    addSample(t, 228.34, { 'matter-prise-pc': 219.04, 'tplink-verres': 0, 'tplink-clim': 9.3 });
    flush();

    expect(getSamples(t - 1000)).toEqual([
      [t, 228.3, { 'matter-prise-pc': 219, 'tplink-verres': 0, 'tplink-clim': 9.3 }],
    ]);
    const persisted = JSON.parse(readFileSync(path.join(dir, '.energy-samples.json'), 'utf-8'));
    expect(persisted).toEqual([
      [t, 228.3, { 'matter-prise-pc': 219, 'tplink-verres': 0, 'tplink-clim': 9.3 }],
    ]);
  });
});
