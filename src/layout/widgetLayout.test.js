import { describe, expect, it } from 'vitest';
import { clamp, computeFullMetrics, computeMetrics, fitsWith, pack } from './widgetLayout';

// Types minimalistes : les tests portent sur le moteur de placement, pas sur
// le catalogue réel (qui importe des icônes React).
const TYPES = {
  small: { minW: 100, minH: 50, defR: 6 },
  wide: { minW: 300, minH: 80, defR: 10 },
};

const widget = (id, type = 'small', extra = {}) => ({ id, type, room: 'all', ...extra });

const SCENE = { width: 1280, height: 720, heroW: 400, heroH: 400 };

describe('computeMetrics', () => {
  it('découpe la scène en colonne de droite et bande du bas', () => {
    const metrics = computeMetrics(SCENE);

    expect(metrics.right).toMatchObject({
      ox: 414,
      oy: 0,
      W: 866,
      rows: 73,
      autoRows: 41,
      row: 10,
      gap: 10,
    });
    expect(metrics.right.cw).toBeCloseTo(63);

    expect(metrics.bottom).toMatchObject({
      ox: 0,
      oy: 410,
      W: 1280,
      H: 310,
      rows: 32,
      row: 10,
      gap: 10,
    });
    expect(metrics.bottom.cw).toBeCloseTo(97.5);
  });

  it('respecte rightHeight pour arrêter la colonne à hauteur du plan', () => {
    const metrics = computeMetrics({ ...SCENE, rightHeight: 410 });

    expect(metrics.right.rows).toBe(42);
    expect(metrics.right.autoRows).toBe(41);
    expect(metrics.bottom.rows).toBe(32);
  });
});

describe('pack', () => {
  it('place deux widgets côte à côte dans la colonne de droite', () => {
    const result = pack([widget('a'), widget('b')], computeMetrics(SCENE), TYPES);

    expect(result.ok).toBe(true);
    expect(result.placements).toHaveLength(2);
    expect(result.placements[0]).toMatchObject({
      region: 'right',
      row: 0,
      col: 0,
      span: 6,
      rows: 6,
    });
    expect(result.placements[1]).toMatchObject({ region: 'right', row: 0, col: 6 });
    expect(result.occ).toHaveLength(2);
  });

  it('échoue proprement quand tout ne tient pas (mode strict)', () => {
    const tight = computeMetrics({ width: 800, height: 100, heroW: 300, heroH: 90 });
    const result = pack([widget('a'), widget('b')], tight, TYPES);

    expect(result.ok).toBe(false);
    expect(result.placements).toEqual([]);
  });

  it('conserve les widgets déjà placés en mode lenient', () => {
    const tight = computeMetrics({ width: 800, height: 100, heroW: 300, heroH: 90 });
    const result = pack([widget('a'), widget('b')], tight, TYPES, true);

    expect(result.ok).toBe(false);
    expect(result.placements).toHaveLength(1);
    expect(result.placements[0].widget.id).toBe('a');
  });

  it('étire les widgets du bas jusqu’au bord avec fill', () => {
    const metrics = computeFullMetrics({ width: 1200, height: 600, row: 10, gap: 10 });
    const result = pack(
      [widget('a', 'wide', { w: 6 }), widget('b', 'wide', { w: 6 })],
      metrics,
      TYPES,
      false,
      { fill: true }
    );

    expect(result.ok).toBe(true);
    for (const placement of result.placements) {
      expect(placement.row + placement.rows).toBe(metrics.right.rows);
    }
  });
});

describe('fitsWith', () => {
  it('accepte une modification qui reste dans l’espace disponible', () => {
    const metrics = computeMetrics(SCENE);
    const widgets = [widget('a'), widget('b')];

    expect(fitsWith(widgets, 'a', { w: 3 }, metrics, TYPES)).toBe(true);
  });

  it('refuse une modification quand la scène ne peut rien accueillir', () => {
    const cramped = computeMetrics({ width: 300, height: 50, heroW: 100, heroH: 45 });

    expect(fitsWith([widget('a')], 'a', { w: 6 }, cramped, TYPES)).toBe(false);
  });
});

describe('clamp', () => {
  it('borne une valeur entre le minimum et le maximum', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-2, 0, 10)).toBe(0);
    expect(clamp(42, 0, 10)).toBe(10);
  });
});
