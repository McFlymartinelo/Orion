import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dirs = [];

async function loadFresh() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'orion-rooms-'));
  dirs.push(dir);
  process.env.ORION_DATA_DIR = dir;
  vi.resetModules();
  return { dir, mod: await import('./roomClimateHistory.js') };
}

afterEach(() => {
  delete process.env.ORION_DATA_DIR;
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('roomClimateHistory', () => {
  it('rend l’historique par pièce et ignore les valeurs manquantes', async () => {
    const { mod } = await loadFresh();
    const now = Date.now();
    mod.addRoomSample(now - 10 * 60_000, {
      chambre1: { temperature: 19.04, humidity: 52 },
      chambre2: { temperature: null, humidity: 48 },
    });
    mod.addRoomSample(now - 5 * 60_000, { chambre1: { temperature: 19.5, humidity: null } });

    const temps = mod.getRoomHistory('temperature', '24h', now);
    expect(Object.keys(temps)).toEqual(['chambre1']);
    expect(temps.chambre1.map((p) => p.value)).toEqual([19, 19.5]);

    const hums = mod.getRoomHistory('humidity', '24h', now);
    expect(hums.chambre1.map((p) => p.value)).toEqual([52]);
    expect(hums.chambre2.map((p) => p.value)).toEqual([48]);
  });

  it('moyenne par tranches de 30 min sur 7 jours et relit le disque', async () => {
    const { dir } = await loadFresh();
    const base = Math.floor(Date.now() / 1_800_000) * 1_800_000 - 3_600_000;
    writeFileSync(
      path.join(dir, '.room-climate-samples.json'),
      JSON.stringify([
        [base + 60_000, { chambre1: [18, 50] }],
        [base + 360_000, { chambre1: [20, 50] }],
        [base - 8 * 24 * 3_600_000, { chambre1: [10, 50] }],
        'invalide',
      ])
    );
    vi.resetModules();
    const mod = await import('./roomClimateHistory.js');
    const week = mod.getRoomHistory('temperature', '7d');
    expect(week.chambre1).toEqual([{ at: new Date(base).toISOString(), value: 19 }]);
  });
});
