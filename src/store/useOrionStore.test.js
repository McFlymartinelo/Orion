import { beforeEach, describe, expect, it } from 'vitest';
import useOrionStore from './useOrionStore';
import useActivityStore from './useActivityStore';
import useToastStore from './useToastStore';

// État de référence capturé au chargement : les actions créent de nouveaux
// objets, donc cette copie reste intacte entre les tests.
const initialState = useOrionStore.getState();

beforeEach(() => {
  useOrionStore.setState(initialState, true);
  useActivityStore.setState({ entries: [] });
  for (const toast of useToastStore.getState().toasts) useToastStore.getState().dismiss(toast.id);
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

  it('propose un toast « Annuler » qui restaure l’état précédent', () => {
    const before = useOrionStore.getState().devices;
    useOrionStore.getState().applyScene('salon-sam');

    const toast = useToastStore.getState().toasts.at(-1);
    expect(toast.message).toBe('Scène « Salon + SAM » appliquée');
    expect(toast.actionLabel).toBe('Annuler');

    useToastStore.getState().act(toast.id);

    const state = useOrionStore.getState();
    expect(state.devices['hue-salon-1']).toBe(before['hue-salon-1']);
    expect(state.devices['hue-salon-1'].on).toBe(false);
    expect(state.activeScene).toBeNull();
    expect(useToastStore.getState().toasts).toHaveLength(0);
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
    expect(state.devices['matter-prise-pc'].on).toBe(true);
    expect(state.devices['alexa-salon'].on).toBe(true);
  });
});
