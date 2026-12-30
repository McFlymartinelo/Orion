import { describe, expect, it } from 'vitest';
import {
  findDueSchedules,
  isScheduleDayAllowed,
  sanitizeServerSchedule,
  sanitizeServerSchedules,
} from './scheduleCore.js';

describe('sanitizeServerSchedule', () => {
  it('nettoie une programmation de scène', () => {
    const clean = sanitizeServerSchedule({
      id: ' s-1 ',
      at: '23:00',
      label: ' Lumières off ',
      scene: 'lights-off',
      enabled: true,
    });
    expect(clean).toEqual({
      id: 's-1',
      at: '23:00',
      label: 'Lumières off',
      enabled: true,
      scene: 'lights-off',
    });
  });

  it('borne la consigne et ignore un mode inconnu', () => {
    const clean = sanitizeServerSchedule({
      id: 's-2',
      at: '07:00',
      device: 'clim-mobile',
      on: true,
      mode: 'inconnu',
      targetTemp: 99,
      days: [1, 1, 2, 9, 'x'],
    });
    expect(clean.targetTemp).toBe(30);
    expect(clean.mode).toBeUndefined();
    expect(clean.days).toEqual([1, 2]);
  });

  it('ramène une consigne enregistrée en demi-degré au degré entier', () => {
    const clean = sanitizeServerSchedule({
      id: 's-3',
      at: '18:30',
      label: 'Confort soir · 20,5°',
      device: 'clim-mobile',
      targetTemp: 20.5,
    });
    expect(clean).toMatchObject({ targetTemp: 20, label: 'Confort soir · 20°' });
  });

  it('refuse une heure invalide ou une scène supprimée', () => {
    expect(sanitizeServerSchedule({ id: 'a', at: '25:00' })).toBeNull();
    expect(sanitizeServerSchedule({ id: 'b', at: '08:00', scene: 'reveil' })).toBeNull();
    expect(sanitizeServerSchedule(null)).toBeNull();
  });
});

describe('sanitizeServerSchedules', () => {
  it('dédoublonne par identifiant et tolère une entrée invalide', () => {
    const list = sanitizeServerSchedules([
      { id: 'a', at: '07:00', label: 'A' },
      { id: 'a', at: '08:00', label: 'Doublon' },
      { id: 'b', at: '99:99', label: 'Invalide' },
      { id: 'c', at: '09:00', label: 'C', scene: 'depart' },
    ]);
    expect(list.map((item) => item.id)).toEqual(['a', 'c']);
  });
});

describe('isScheduleDayAllowed', () => {
  it('autorise tous les jours sans days', () => {
    expect(isScheduleDayAllowed({ at: '09:00' }, new Date(2026, 11, 6, 9, 0))).toBe(true);
  });

  it('gère la coupure de nuit du vendredi au samedi', () => {
    const schedule = { at: '00:00', days: [1, 2, 3, 4, 5] };
    expect(isScheduleDayAllowed(schedule, new Date(2026, 11, 5, 0, 0))).toBe(true); // samedi 00:00 (vendredi)
    expect(isScheduleDayAllowed(schedule, new Date(2026, 11, 6, 0, 0))).toBe(false); // dimanche 00:00
  });
});

describe('findDueSchedules', () => {
  const date = new Date(2026, 11, 7, 23, 0, 10); // lundi 23:00

  it('renvoie les programmations actives dues à cette minute', () => {
    const due = findDueSchedules(
      [
        { id: 'a', at: '23:00', enabled: true, scene: 'lights-off' },
        { id: 'b', at: '23:00', enabled: true, scene: 'nuit' },
        { id: 'c', at: '23:00', enabled: false, scene: 'nuit' },
        { id: 'd', at: '22:00', enabled: true, scene: 'nuit' },
      ],
      date,
      {}
    );
    expect(due.map((item) => item.id)).toEqual(['a', 'b']);
  });

  it('ignore ce qui a déjà tourné aujourd’hui et respecte les jours', () => {
    const schedules = [
      { id: 'a', at: '23:00', enabled: true, days: [1, 2, 3, 4, 5] },
      { id: 'b', at: '23:00', enabled: true, days: [0, 6] },
      { id: 'c', at: '23:00', enabled: true },
    ];
    const due = findDueSchedules(schedules, date, { c: '2026-12-07' });
    expect(due.map((item) => item.id)).toEqual(['a']);
  });

  it('ne déclenche rien en dehors de la fenêtre de grâce', () => {
    const late = new Date(2026, 11, 7, 23, 5, 0);
    expect(findDueSchedules([{ id: 'a', at: '23:00', enabled: true }], late, {})).toEqual([]);
  });
});
