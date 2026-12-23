import useOrionStore from '../../store/useOrionStore';
import { LIGHT_DEVICE_TYPES } from '../../data/mockData';
import { joignable } from './lampes';

/** Ambiances d'Orion, avec leurs couleurs. */
export const AMBIANCES = [
  { id: 'salon-sam', nom: 'Séjour', points: ['#ffe2b8', '#b79bff', '#ff9ad5'] },
  { id: 'cinema', nom: 'Cinéma', points: ['#d8453f', '#4d6fd0'] },
  { id: 'nuit', nom: 'Nuit', points: ['#4a4666'] },
];

/** L'ambiance est-elle toujours en place ? Non dès qu'une de ses lampes a changé. */
export function enPlace(state, id) {
  if (state.activeScene !== id) return false;
  const { deviceStates } = state.scenes.find((s) => s.id === id);
  return Object.entries(deviceStates).every(([cle, voulu]) => {
    const d = state.devices[cle];
    // Une lampe coupée au mur garde son ancien état : elle ne défait pas l'ambiance.
    return !d || !LIGHT_DEVICE_TYPES.has(d.type) || !joignable(d) || Boolean(d.on) === voulu.on;
  });
}

/** Joue une ambiance. @param {string} id */
export function jouer(id) {
  const state = useOrionStore.getState();
  // Une ambiance défaite entre-temps se remet au lieu de s'éteindre.
  if (state.activeScene === id && !enPlace(state, id)) {
    useOrionStore.setState({ activeScene: null });
  }
  state.applyScene(id);
}
