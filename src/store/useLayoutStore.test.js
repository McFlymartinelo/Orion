import { describe, expect, it } from 'vitest';
import useLayoutStore, { UI_SCALES, uiScaleFactor } from './useLayoutStore';

describe('uiScale', () => {
  it('expose les trois paliers d’échelle', () => {
    expect(UI_SCALES.map((scale) => scale.factor)).toEqual([1, 1.1, 1.2]);
    expect(uiScaleFactor('large')).toBe(1.1);
    expect(uiScaleFactor('inconnu')).toBe(1);
  });

  it('persiste le choix et retombe sur normal pour une valeur invalide', () => {
    useLayoutStore.getState().setUiScale('xlarge');
    expect(useLayoutStore.getState().uiScale).toBe('xlarge');
    useLayoutStore.getState().setUiScale('n’importe quoi');
    expect(useLayoutStore.getState().uiScale).toBe('normal');
  });
});
