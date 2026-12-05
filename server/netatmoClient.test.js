import { describe, expect, it } from 'vitest';
import { parseMeasureBody } from './netatmoClient.js';

describe('parseMeasureBody', () => {
  it('lit le format optimisé (beg_time / step_time / value)', () => {
    const body = [
      {
        beg_time: 1_000,
        step_time: 1_800,
        value: [[20.6], [20.5], [20.4]],
      },
    ];

    const points = parseMeasureBody(body);

    expect(points).toHaveLength(3);
    expect(points[0]).toEqual({
      at: new Date(1_000 * 1_000).toISOString(),
      value: 20.6,
    });
    expect(points[2]).toEqual({
      at: new Date(1_000 * 1_000 + 2 * 1_800 * 1_000).toISOString(),
      value: 20.4,
    });
  });

  it('lit aussi l’ancien format [[timestamp, [valeur]]]', () => {
    const body = [
      [1_000, [19.2]],
      [2_800, [18.9]],
    ];

    expect(parseMeasureBody(body)).toEqual([
      { at: new Date(1_000 * 1_000).toISOString(), value: 19.2 },
      { at: new Date(2_800 * 1_000).toISOString(), value: 18.9 },
    ]);
  });

  it('accepte une série de valeurs scalaires', () => {
    const body = [{ beg_time: 1_000, step_time: 1_800, value: [20.6, 20.5] }];

    expect(parseMeasureBody(body).map((point) => point.value)).toEqual([20.6, 20.5]);
  });

  it('ignore les valeurs non numériques', () => {
    const body = [{ beg_time: 1_000, step_time: 1_800, value: [[20], [null], ['x']] }];

    expect(parseMeasureBody(body)).toHaveLength(1);
  });

  it('accepte un body objet seul', () => {
    const body = { beg_time: 1_000, step_time: 1_800, value: [[20]] };

    expect(parseMeasureBody(body)).toHaveLength(1);
  });
});
