import { describe, expect, it } from 'vitest';
import {
  co2Level,
  co2Ratio,
  formatPctFr,
  formatTempFr,
  humidityLevel,
  noiseLevel,
  trendArrow,
  trendInfo,
  trendLabel,
} from './airQuality';

describe('co2Level', () => {
  it('retourne null sans mesure', () => {
    expect(co2Level(null)).toBeNull();
    expect(co2Level(undefined)).toBeNull();
    expect(co2Level('abc')).toBeNull();
  });

  it('applique les seuils de la charte', () => {
    expect(co2Level(400).id).toBe('good');
    expect(co2Level(799).id).toBe('good');
    expect(co2Level(800).id).toBe('fair');
    expect(co2Level(999).id).toBe('fair');
    expect(co2Level(1000).id).toBe('poor');
    expect(co2Level(1400).id).toBe('poor');
    expect(co2Level(1401).id).toBe('bad');
  });

  it('fournit libellé et couleur', () => {
    expect(co2Level(500)).toMatchObject({ label: 'Air bon', color: '#4ade80' });
    expect(co2Level(900)).toMatchObject({ label: 'Air correct', color: '#facc15' });
    expect(co2Level(1200)).toMatchObject({ label: 'À aérer', color: '#fb923c' });
    expect(co2Level(1800)).toMatchObject({ label: 'Air vicié', color: '#f43f5e' });
  });
});

describe('humidityLevel', () => {
  it('classe sec / confort / humide', () => {
    expect(humidityLevel(39).id).toBe('dry');
    expect(humidityLevel(40).id).toBe('comfort');
    expect(humidityLevel(60).id).toBe('comfort');
    expect(humidityLevel(61).id).toBe('humid');
    expect(humidityLevel(null)).toBeNull();
  });
});

describe('noiseLevel', () => {
  it('classe calme / animé / bruyant', () => {
    expect(noiseLevel(44).label).toBe('Calme');
    expect(noiseLevel(45).label).toBe('Animé');
    expect(noiseLevel(60).label).toBe('Animé');
    expect(noiseLevel(61).label).toBe('Bruyant');
    expect(noiseLevel(null)).toBeNull();
  });
});

describe('tendances', () => {
  it('convertit les tendances Netatmo', () => {
    expect(trendArrow('up')).toBe('↗');
    expect(trendArrow('down')).toBe('↘');
    expect(trendArrow('stable')).toBe('→');
    expect(trendArrow(null)).toBe('→');
    expect(trendLabel('up')).toBe('en hausse');
    expect(trendLabel('down')).toBe('en baisse');
    expect(trendLabel('stable')).toBe('stable');
    expect(trendInfo('up')).toEqual({ arrow: '↗', label: 'en hausse' });
  });
});

describe('formatage', () => {
  it('utilise la virgule française et le degré collé', () => {
    expect(formatTempFr(21.4)).toBe('21,4°');
    expect(formatTempFr(21.4)).not.toContain('21.4');
  });

  it('met une espace insécable avant le pourcentage', () => {
    expect(formatPctFr(37)).toBe('37\u00A0%');
    expect(formatPctFr(48.6, 1)).toBe('48,6\u00A0%');
    expect(formatPctFr(null)).toBe('');
  });

  it('borne la position CO₂ sur 0–2 000 ppm', () => {
    expect(co2Ratio(1000)).toBeCloseTo(0.5);
    expect(co2Ratio(-10)).toBe(0);
    expect(co2Ratio(3000)).toBe(1);
    expect(co2Ratio(null)).toBe(0);
  });
});
