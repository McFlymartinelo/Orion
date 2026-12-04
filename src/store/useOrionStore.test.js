import { beforeEach, describe, expect, it } from 'vitest';
import useOrionStore from './useOrionStore';
import useActivityStore from './useActivityStore';

// État de référence capturé au chargement : les actions créent de nouveaux
// objets, donc cette copie reste intacte entre les tests.
const initialState = useOrionStore.getState();

beforeEach(() => {
  useOrionStore.setState(initialState, true);
  useActivityStore.setState({ entries: [] });
});

describe('applyScene', () => {
  it('applique les états attendus d’une scène', () => {
    useOrionStore.getState().applyScene('salon-sam');

    const state = useOrionStore.getState();
    expect(state.activeScene).toBe('salon-sam');
    expect(state.devices['hue-salon-1']).toMatchObject({ on: true, brightness: 65 });
    expect(state.devices['hue-sam-3']).toMatchObject({ on: true, brightness: 70 });
    expect(state.devices['yeelight-sejour']).toMatchObject({ on: true, brightness: 50 });
    // Les pièces hors scène restent inchangées.
    expect(state.devices['hue-cuisine']).toMatchObject({ on: false, brightness: 70 });
  });

  it('reclique une scène « toggle » et éteint ses équipements', () => {
    useOrionStore.getState().applyScene('salon-sam');
    useOrionStore.getState().applyScene('salon-sam');

    const state = useOrionStore.getState();
    expect(state.activeScene).toBeNull();
    expect(state.devices['hue-salon-1'].on).toBe(false);
    expect(state.devices['hueplay-tv-gauche'].on).toBe(false);
    expect(state.devices['yeelight-tv'].on).toBe(false);
  });

  it('ignore un identifiant de scène inconnu', () => {
    useOrionStore.getState().applyScene('inconnue');

    const state = useOrionStore.getState();
    expect(state.activeScene).toBeNull();
    expect(state.devices['hue-salon-1'].on).toBe(false);
  });
});

describe('toggleDevice', () => {
  it('inverse l’état d’un équipement à chaque appel', () => {
    useOrionStore.getState().toggleDevice('hue-salon-1');
    expect(useOrionStore.getState().devices['hue-salon-1'].on).toBe(true);

    useOrionStore.getState().toggleDevice('hue-salon-1');
    expect(useOrionStore.getState().devices['hue-salon-1'].on).toBe(false);
  });

  it('ne touche pas aux autres équipements', () => {
    useOrionStore.getState().toggleDevice('tplink-verres');

    const state = useOrionStore.getState();
    expect(state.devices['tplink-verres'].on).toBe(false);
    expect(state.devices['tplink-tv'].on).toBe(true);
    expect(state.devices['alexa-salon'].on).toBe(true);
  });
});
