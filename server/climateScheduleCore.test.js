import { describe, expect, it } from 'vitest';
import {
  findDueEvent,
  getActiveEvent,
  isProgramDayAllowed,
  sanitizeProgram,
} from './climateScheduleCore.js';

const EVENTS = [
  { id: 'night', at: '00:00', device: 'clim-mobile', on: false, label: 'Nuit' },
  { id: 'morning', at: '06:40', device: 'clim-mobile', on: true, mode: 'heat', targetTemp: 20, label: 'Matin' },
  { id: 'leave', at: '09:00', device: 'clim-mobile', on: false, label: 'Départ' },
  { id: 'evening', at: '15:00', device: 'clim-mobile', on: true, mode: 'heat', targetTemp: 21, label: 'Soir' },
  { id: 'mid', at: '18:30', device: 'clim-mobile', on: true, mode: 'heat', targetTemp: 20.5, label: 'Baisse 1' },
  { id: 'low', at: '21:00', device: 'clim-mobile', on: true, mode: 'heat', targetTemp: 20, label: 'Baisse 2' },
];

describe('sanitizeProgram', () => {
  it('trie les événements, arrondit les demi-degrés et déduplique les ids', () => {
    const program = sanitizeProgram({
      enabled: true,
      days: [1, 2, 3, 4, 5],
      events: [
        { id: 'mid', at: '18:30', device: 'clim-mobile', on: true, mode: 'heat', targetTemp: 20.5 },
        { id: 'morning', at: '06:40', device: 'clim-mobile', on: true, targetTemp: 20 },
        { id: 'morning', at: '07:00', device: 'clim-mobile', on: true, targetTemp: 20 },
        { id: 'bad', at: '25:00', device: 'clim-mobile', on: true },
      ],
    });

    expect(program.enabled).toBe(true);
    expect(program.events.map((event) => event.id)).toEqual(['morning', 'mid']);
    expect(program.events[1].targetTemp).toBe(20);
  });
});

describe('getActiveEvent', () => {
  it('retourne la dernière consigne passée', () => {
    const active = getActiveEvent(EVENTS, new Date(2026, 0, 15, 19, 0, 0));
    expect(active.id).toBe('mid');
  });

  it('retourne la coupure de nuit le matin', () => {
    const active = getActiveEvent(EVENTS, new Date(2026, 0, 15, 3, 0, 0));
    expect(active.id).toBe('night');
  });
});

describe('findDueEvent', () => {
  it('détecte un événement à la minute exacte', () => {
    const due = findDueEvent(EVENTS, new Date(2026, 0, 15, 18, 30, 0), {});
    expect(due.id).toBe('mid');
  });

  it('tolère quelques minutes de retard', () => {
    const due = findDueEvent(EVENTS, new Date(2026, 0, 15, 18, 32, 0), {});
    expect(due.id).toBe('mid');
  });

  it('ne rejoue pas un événement déjà exécuté aujourd’hui', () => {
    const due = findDueEvent(EVENTS, new Date(2026, 0, 15, 18, 30, 0), {
      mid: '2026-01-15',
    });
    expect(due).toBeNull();
  });
});

describe('isProgramDayAllowed', () => {
  it('autorise la coupure de 00:00 du samedi si le vendredi est programmé', () => {
    const program = { days: [1, 2, 3, 4, 5] };
    const saturdayMidnight = new Date(2026, 0, 17, 0, 0, 0);
    expect(
      isProgramDayAllowed(program, saturdayMidnight, { at: '00:00' })
    ).toBe(true);
  });

  it('bloque le programme le samedi en journée', () => {
    const program = { days: [1, 2, 3, 4, 5] };
    const saturdayNoon = new Date(2026, 0, 17, 12, 0, 0);
    expect(isProgramDayAllowed(program, saturdayNoon, { at: '12:00' })).toBe(false);
  });
});
