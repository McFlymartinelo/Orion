import { useEffect } from 'react';

/**
 * Empêche la mise en veille de l'écran via l'API Screen Wake Lock.
 * Le verrou est redemandé lorsque l'onglet redevient visible (le navigateur le
 * libère automatiquement en arrière-plan).
 *
 * @param {boolean} enabled
 */
export default function useWakeLock(enabled) {
  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || !navigator.wakeLock?.request) {
      return undefined;
    }

    let sentinel = null;
    let disposed = false;

    const request = async () => {
      if (disposed || document.visibilityState !== 'visible' || sentinel) return;
      try {
        sentinel = await navigator.wakeLock.request('screen');
        sentinel?.addEventListener?.('release', () => {
          sentinel = null;
        });
      } catch {
        // Refus du navigateur (batterie faible, contexte non sécurisé…) :
        // la veille fonctionne normalement sans le verrou.
      }
    };

    request();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') request();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      sentinel?.release?.()?.catch?.(() => {});
      sentinel = null;
    };
  }, [enabled]);
}
