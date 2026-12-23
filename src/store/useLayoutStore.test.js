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

describe('passage à la nouvelle interface', () => {
  const { migrate, merge } = useLayoutStore.persist.getOptions();

  it('l’active une fois sur les appareils existants, sans toucher à leur disposition', () => {
    const widgets = [{ id: 'w1', type: 'clim' }];
    const migre = migrate({ newInterface: false, widgets, theme: 'x' }, 5);
    expect(migre).toMatchObject({ newInterface: true, widgets });
  });

  it('garde ensuite le choix de l’ancienne interface', () => {
    const actuel = useLayoutStore.getState();
    expect(merge({ newInterface: false }, actuel).newInterface).toBe(false);
    expect(merge(undefined, actuel).newInterface).toBe(true);
  });
});
