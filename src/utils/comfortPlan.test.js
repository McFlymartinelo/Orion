import { describe, expect, it } from 'vitest';
import {
  buildClimateProgram,
  buildComfortPlan,
  buildComfortSchedules,
  heatCop,
  maintenanceElectricW,
  nextDailyTime,
  passiveTemp,
} from './comfortPlan';

const PROFILE = {
  wakeAt: '07:30',
  morningReadyAt: '08:00',
  morningTarget: 20,
  leaveAt: '09:00',
  returnAt: '17:00',
  eveningTarget: 21,
  eveningMidAt: '18:30',
  eveningMidTarget: 20.5,
  eveningLowAt: '21:00',
  eveningLowTarget: 20,
  nightOffAt: '00:00',
  nightEndAt: '07:00',
  days: [1, 2, 3, 4, 5],
};

const NOW = new Date(2026, 0, 15, 18, 0, 0).getTime(); // jeudi 18 h
const BASE = {
  clim: { id: 'clim-mobile', on: true, mode: 'heat', targetTemp: 20, currentTemp: 21.4 },
  netatmo: { indoorTemp: 21.4, outdoorTemp: 4, connected: true },
  weather: { current: { temp: 4 }, hourly: [] },
  profile: PROFILE,
};

describe('modèle thermique', () => {
  it('dégrade le COP quand il fait plus froid', () => {
    expect(heatCop(7)).toBeGreaterThan(heatCop(0));
    expect(heatCop(0)).toBeGreaterThan(heatCop(-5));
  });

  it('augmente la puissance de maintien quand il fait plus froid', () => {
    expect(maintenanceElectricW('heat', 20, -5)).toBeGreaterThan(
      maintenanceElectricW('heat', 20, 10)
    );
  });

  it('refroidit passivement une pièce sans chauffage', () => {
    const start = new Date(2026, 0, 15, 0, 0, 0).getTime();
    const end = new Date(2026, 0, 15, 8, 0, 0).getTime();
    const temp = passiveTemp({ fromTs: start, toTs: end, fromTemp: 21, outdoor: 4 });
    expect(temp).toBeLessThan(21);
    expect(temp).toBeGreaterThan(4);
  });

  it('compte les apports internes pendant la coupure comme pendant le maintien', () => {
    // À l'équilibre (100 W d'apports pour 31 W/K), la pièce ne bouge pas.
    const temp = passiveTemp({ fromTs: 0, toTs: 8 * 3_600_000, fromTemp: 10 + 100 / 31, outdoor: 10 });
    expect(temp).toBeCloseTo(10 + 100 / 31);
  });

  it('respecte les jours autorisés', () => {
    const fridayEvening = new Date(2026, 0, 16, 20, 0, 0).getTime();
    const next = new Date(nextDailyTime('08:00', fridayEvening, [1, 2, 3, 4, 5]));
    expect(next.getDay()).toBe(1); // lundi
  });
});

describe('buildComfortPlan', () => {
  it('construit le programme d’une journée de semaine', () => {
    const plan = buildComfortPlan({ ...BASE, now: NOW });

    expect(plan.mode).toBe('heat');
    expect(plan.morning.startAt).toMatch(/^\d{2}:\d{2}$/);
    expect(plan.evening.startAt).toMatch(/^\d{2}:\d{2}$/);
    expect(plan.morning.feasible).toBe(true);
    expect(plan.evening.feasible).toBe(true);
    expect(plan.totals.kwh).toBeGreaterThan(0);
    expect(plan.totals.savingsKwh).toBeGreaterThan(0);
  });

  it('reste dans un ordre de grandeur réaliste (calibrage 30 W/K)', () => {
    const plan = buildComfortPlan({ ...BASE, now: NOW });
    // À 4 °C dehors, la clim doit tourner autour de 3–3,5 kWh/j, pas 7 kWh.
    expect(plan.totals.kwh).toBeGreaterThan(2.5);
    expect(plan.totals.kwh).toBeLessThan(4.5);
  });

  it('affiche la nuit à 3 h', () => {
    const plan = buildComfortPlan({
      ...BASE,
      now: new Date(2026, 0, 15, 3, 0, 0).getTime(),
    });
    expect(plan.hero.kind).toBe('night');
  });

  it('affiche le maintien du matin à 8 h 30', () => {
    const plan = buildComfortPlan({
      ...BASE,
      now: new Date(2026, 0, 15, 8, 30, 0).getTime(),
    });
    expect(plan.hero.kind).toBe('hold');
    expect(plan.hero.id).toBe('morning-hold');
  });

  it('affiche le préchauffage du soir à 16 h 30', () => {
    const plan = buildComfortPlan({
      ...BASE,
      netatmo: { indoorTemp: 18.5, outdoorTemp: 4, connected: true },
      now: new Date(2026, 0, 15, 16, 30, 0).getTime(),
    });
    expect(plan.hero.kind).toBe('evening-preheat');
  });

  it('signale les températures douces', () => {
    const plan = buildComfortPlan({
      ...BASE,
      netatmo: { indoorTemp: 21, outdoorTemp: 20, connected: true },
      weather: { current: { temp: 20 }, hourly: [] },
      now: NOW,
    });
    expect(plan.mode).toBe('mild');
    expect(plan.hero.title).toContain('Températures douces');
  });

  it('met le programme en pause le week-end', () => {
    const plan = buildComfortPlan({
      ...BASE,
      now: new Date(2026, 11, 5, 18, 36, 0).getTime(), // samedi
    });
    expect(plan.paused).toBe(true);
  });

  it('baisse progressivement la consigne le soir', () => {
    const plan = buildComfortPlan({
      ...BASE,
      now: new Date(2026, 0, 15, 19, 0, 0).getTime(),
    });
    expect(plan.hero.id).toBe('evening-hold');
    expect(plan.hero.title).toContain('20,5');
    expect(plan.evening.midAt).toBe('18:30');
    expect(plan.evening.lowAt).toBe('21:00');
  });

  it('produit 6 programmations cohérentes', () => {
    const plan = buildComfortPlan({ ...BASE, now: NOW });
    const schedules = buildComfortSchedules({
      morning: plan.morning,
      evening: plan.evening,
      profile: PROFILE,
    });

    expect(schedules.map((schedule) => schedule.id)).toEqual([
      's-comfort-morning',
      's-comfort-leave',
      's-comfort-evening',
      's-comfort-evening-mid',
      's-comfort-evening-low',
      's-comfort-night',
    ]);
    expect(schedules[0].at).toBe(plan.morning.startAt);
    expect(schedules[0].targetTemp).toBe(20);
    expect(schedules[2].at).toBe(plan.evening.startAt);
    expect(schedules[2].targetTemp).toBe(21);
    expect(schedules[3]).toMatchObject({ at: '18:30', targetTemp: 20.5 });
    expect(schedules[4]).toMatchObject({ at: '21:00', targetTemp: 20 });
    expect(schedules[5].at).toBe('00:00');
  });

  it('construit le programme serveur avec les baisses du soir', () => {
    const plan = buildComfortPlan({ ...BASE, now: NOW });
    const program = buildClimateProgram({
      morning: plan.morning,
      evening: plan.evening,
      profile: PROFILE,
      direction: 'heat',
    });

    expect(program.enabled).toBe(true);
    expect(program.events.map((event) => event.id)).toContain('s-comfort-evening-mid');
    expect(program.events.map((event) => event.id)).toContain('s-comfort-evening-low');
  });
});
