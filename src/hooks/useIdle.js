import { useCallback, useEffect, useRef, useState } from 'react';

/** Interactions qui comptent comme une utilisation de la tablette. */
const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];

/**
 * Détecte l'inactivité de l'utilisateur (pointer, touch, clavier).
 *
 * Le minuteur s'appuie sur un horodatage plutôt que sur un `setTimeout` remis à
 * zéro à chaque mouvement : `wake()` peut ainsi relancer le compte sans avoir
 * besoin d'accéder au minuteur depuis l'extérieur.
 *
 * @param {{ timeoutMs?: number }} [options] `0` désactive complètement la veille.
 * @returns {{ idle: boolean, wake: () => void, sleep: () => void }}
 */
export default function useIdle({ timeoutMs = 3 * 60 * 1000 } = {}) {
  const [idle, setIdle] = useState(false);
  const lastActivityRef = useRef(Date.now());
  const ignoreUntilRef = useRef(0);

  useEffect(() => {
    if (!(timeoutMs > 0)) {
      setIdle(false);
      return undefined;
    }

    // Réactiver la veille ne doit pas déclencher une mise en veille immédiate
    // à cause d'un horodatage antérieur au réglage.
    lastActivityRef.current = Date.now();

    const check = () => {
      setIdle(Date.now() - lastActivityRef.current >= timeoutMs);
    };

    const onActivity = () => {
      // Fin du geste qui vient de demander la veille : ne pas réveiller aussitôt.
      if (Date.now() < ignoreUntilRef.current) return;
      lastActivityRef.current = Date.now();
      // React ignore une mise à jour identique : pas de rendu par mouvement.
      setIdle(false);
    };

    const id = setInterval(check, 1000);
    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, onActivity, { passive: true, capture: true })
    );

    return () => {
      clearInterval(id);
      ACTIVITY_EVENTS.forEach((event) =>
        window.removeEventListener(event, onActivity, { capture: true })
      );
    };
  }, [timeoutMs]);

  const wake = useCallback(() => {
    lastActivityRef.current = Date.now();
    setIdle(false);
  }, []);

  /** Met en veille tout de suite (bouton « Veille »). */
  const sleep = useCallback(() => {
    lastActivityRef.current = 0;
    ignoreUntilRef.current = Date.now() + 800;
    setIdle(true);
  }, []);

  return { idle, wake, sleep };
}
