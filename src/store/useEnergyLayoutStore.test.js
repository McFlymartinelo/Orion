import { beforeEach, describe, expect, it } from 'vitest';
import useEnergyLayoutStore, { DEFAULT_ENERGY_WIDGETS } from './useEnergyLayoutStore';

const initialState = useEnergyLayoutStore.getState();

beforeEach(() => {
  useEnergyLayoutStore.setState(initialState, true);
});

describe('locked', () => {
  it('verrouille puis déverrouille les positions', () => {
    expect(useEnergyLayoutStore.getState().locked).toBe(false);

    useEnergyLayoutStore.getState().toggleLocked();
    expect(useEnergyLayoutStore.getState().locked).toBe(true);

    useEnergyLayoutStore.getState().setLocked(false);
    expect(useEnergyLayoutStore.getState().locked).toBe(false);
  });
});

describe('moveWidgetTo', () => {
  it('insère la carte à la place de celle survolée', () => {
    useEnergyLayoutStore.getState().moveWidgetTo('energy-advice', 'energy-plugs');

    const widgets = useEnergyLayoutStore.getState().widgets;
    expect(widgets.map((w) => w.id)).toEqual([
      'energy-power',
      'energy-plugs',
      'energy-advice',
      'energy-history',
      'energy-rooms',
    ]);
    expect(widgets[2]).toMatchObject({ type: 'energy-advice', w: 4 });
  });

  it('ignore un identifiant inconnu', () => {
    useEnergyLayoutStore.getState().moveWidgetTo('energy-advice', 'inconnu');

    expect(useEnergyLayoutStore.getState().widgets).toEqual(DEFAULT_ENERGY_WIDGETS);
  });
});
