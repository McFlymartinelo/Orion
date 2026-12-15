// Mode Absent : un seul bouton qui applique la scène « Départ » (lumières, TV,
// prises, clim) et mémorise l'état pour l'afficher dans l'en-tête.

import useOrionStore from '../store/useOrionStore';
import useLayoutStore from '../store/useLayoutStore';
import useToastStore from '../store/useToastStore';

/** Active le mode absent (scène Départ + drapeau persistant, annulable). */
export function activateAwayMode() {
  useLayoutStore.getState().setAwayMode(true);
  useOrionStore.getState().applyScene('depart', {
    toastMessage: 'Mode absent activé',
    onUndo: () => useLayoutStore.getState().setAwayMode(false),
  });
}

/** Désactive le mode absent sans rallumer les équipements. */
export function deactivateAwayMode() {
  useLayoutStore.getState().setAwayMode(false);
  useToastStore.getState().show({ message: 'Mode absent désactivé' });
}

/** Bascule le mode absent. */
export function toggleAwayMode() {
  if (useLayoutStore.getState().awayMode) deactivateAwayMode();
  else activateAwayMode();
}
