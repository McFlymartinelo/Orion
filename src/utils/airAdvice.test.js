import { describe, expect, it } from 'vitest';
import { airAdvice, co2Rise, triggeredAirAlerts } from './airAdvice';

const NOW = new Date('2026-01-15T18:00:00.000Z').getTime();
const history = [
  { at: new Date(NOW - 4 * 3_600_000).toISOString(), value: 550 },
  { at: new Date(NOW - 3 * 3_600_000).toISOString(), value: 600 },
  { at: new Date(NOW - 30 * 60_000).toISOString(), value: 900 },
];

const base = {
  co2: 600,
  indoorHumidity: 50,
  indoorTemp: 21,
  outdoorTemp: 9.5,
};

describe('airAdvice', () => {
  it('priorise le CO₂ élevé et cite la température extérieure', () => {
    const advice = airAdvice({ ...base, co2: 1200 }, { now: NOW });
    expect(advice.id).toBe('co2-high');
    expect(advice.title).toBe('Aérez 10 min');
    expect(advice.detail).toContain('9,5°');
  });

  it('priorise le CO₂ élevé avant l’humidité', () => {
    const advice = airAdvice({ ...base, co2: 1500, indoorHumidity: 80 }, { now: NOW });
    expect(advice.id).toBe('co2-high');
  });

  it('détecte une hausse de CO₂ supérieure à 250 ppm sur 3 h', () => {
    const advice = airAdvice({ ...base, co2: 900 }, { co2History: history, now: NOW });
    expect(advice.id).toBe('co2-rise');
    expect(advice.title).toContain('Le CO₂ monte depuis');
    expect(advice.title).toContain('pensez à aérer');
  });

  it('ignore une hausse trop faible', () => {
    const slowHistory = [
      { at: new Date(NOW - 4 * 3_600_000).toISOString(), value: 500 },
      { at: new Date(NOW - 3 * 3_600_000).toISOString(), value: 550 },
      { at: new Date(NOW - 30 * 60_000).toISOString(), value: 700 },
    ];
    const advice = airAdvice({ ...base, co2: 750 }, { co2History: slowHistory, now: NOW });
    expect(advice.id).toBe('good');
  });

  it('signale l’humidité élevée', () => {
    const advice = airAdvice({ ...base, indoorHumidity: 70 }, { now: NOW });
    expect(advice.id).toBe('humidity-high');
    expect(advice.title).toContain('salle de bain');
  });

  it('signale l’air sec', () => {
    const advice = airAdvice({ ...base, indoorHumidity: 30 }, { now: NOW });
    expect(advice.id).toBe('humidity-low');
    expect(advice.title).toBe('Air sec');
  });

  it('signale une pièce fraîche', () => {
    const advice = airAdvice({ ...base, indoorTemp: 16.5 }, { now: NOW });
    expect(advice.id).toBe('indoor-cold');
    expect(advice.title).toBe('Il fait frais');
  });

  it('retourne le conseil par défaut quand tout va bien', () => {
    const advice = airAdvice(base, { now: NOW });
    expect(advice.id).toBe('good');
    expect(advice.title).toContain('Tout va bien');
  });

  it('ne déclenche pas l’alerte à exactement 1 000 ppm', () => {
    const advice = airAdvice({ ...base, co2: 1000 }, { now: NOW });
    expect(advice.id).not.toBe('co2-high');
  });
});

describe('co2Rise', () => {
  it('calcule l’écart sur trois heures', () => {
    const rise = co2Rise(history);
    expect(rise).not.toBeNull();
    expect(rise.delta).toBe(350);
  });

  it('retourne null sans historique exploitable', () => {
    expect(co2Rise([])).toBeNull();
    expect(co2Rise([{ at: NOW, value: 700 }])).toBeNull();
  });
});

describe('triggeredAirAlerts', () => {
  it('liste les trois alertes', () => {
    const alerts = triggeredAirAlerts({ co2: 1100, indoorHumidity: 70, indoorTemp: 16 });
    expect(alerts.map((alert) => alert.id)).toEqual(['co2', 'humidity', 'cold']);
  });

  it('ne signale rien quand les mesures sont bonnes', () => {
    expect(triggeredAirAlerts(base)).toEqual([]);
  });
});
