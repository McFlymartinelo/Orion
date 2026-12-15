import { describe, expect, it } from 'vitest';
import {
  applyConfigSnapshot,
  collectLocalConfig,
  importBackupText,
  serializeBackup,
  validateBackup,
} from './configBackup';

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
    removeItem: (key) => {
      delete data[key];
    },
    _data: data,
  };
}

describe('collectLocalConfig', () => {
  it('ne garde que les clés de configuration connues', () => {
    const storage = memoryStorage({
      'orion-layout-v1': JSON.stringify({ state: { theme: 'orion' } }),
      'cle-inconnue': JSON.stringify({ x: 1 }),
      'orion-schedules-v1': 'JSON cassé',
    });
    const snapshot = collectLocalConfig(storage);
    expect(Object.keys(snapshot.local)).toEqual(['orion-layout-v1']);
    expect(snapshot.local['orion-layout-v1']).toEqual({ state: { theme: 'orion' } });
    expect(snapshot.app).toBe('orion');
  });
});

describe('validateBackup / applyConfigSnapshot', () => {
  it('refuse un fichier étranger ou illisible', () => {
    expect(validateBackup(null).ok).toBe(false);
    expect(validateBackup({ foo: 1 }).ok).toBe(false);
    expect(() => importBackupText('{oops', memoryStorage())).toThrow(/JSON illisible/);
  });

  it('applique une sauvegarde exportée', () => {
    const source = memoryStorage({
      'orion-layout-v1': JSON.stringify({ state: { awayMode: true } }),
      'orion-comfort-v1': JSON.stringify([1, 2, 3]),
    });
    const snapshot = collectLocalConfig(source);
    const target = memoryStorage();
    const { applied } = applyConfigSnapshot(JSON.parse(serializeBackup(snapshot)), target);
    expect(applied.sort()).toEqual(['orion-comfort-v1', 'orion-layout-v1']);
    expect(JSON.parse(target.getItem('orion-layout-v1'))).toEqual({ state: { awayMode: true } });
  });

  it('ignore les clés inconnues d’un fichier importé', () => {
    const target = memoryStorage();
    const { applied } = applyConfigSnapshot(
      { app: 'orion', local: { 'orion-layout-v1': { state: {} }, pirate: { x: 1 } } },
      target
    );
    expect(applied).toEqual(['orion-layout-v1']);
    expect(target.getItem('pirate')).toBeNull();
  });
});
