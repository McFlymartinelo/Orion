import { beforeEach, describe, expect, it } from 'vitest';
import useEnergyLayoutStore, { DEFAULT_ENERGY_WIDGETS } from './useEnergyLayoutStore';

const initialState = useEnergyLayoutStore.getState();

beforeEach(() => {
  useEnergyLayoutStore.setState(initialState, true);
});

describe('swapWidgets', () => {
  it('échange deux widgets dans l’ordre (ce qui change leur place)', () => {
    useEnergyLayoutStore.getState().swapWidgets('energy-advice', 'energy-plugs');

    const widgets = useEnergyLayoutStore.getState().widgets;
    expect(widgets[0]).toMatchObject({ id: 'energy-plugs', type: 'energy-plugs', w: 4 });
    expect(widgets[2]).toMatchObject({ id: 'energy-advice', type: 'energy-advice', w: 12 });
  });

  it('ignore un identifiant inconnu', () => {
    useEnergyLayoutStore.getState().swapWidgets('energy-advice', 'inconnu');

    expect(useEnergyLayoutStore.getState().widgets).toEqual(DEFAULT_ENERGY_WIDGETS);
  });
});
