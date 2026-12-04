import { useEffect, useRef } from 'react';

const isHidden = () =>
  typeof document !== 'undefined' && document.visibilityState === 'hidden';

/** Multiplicateur appliqué aux intervalles pendant la veille. */
const STANDBY_MULTIPLIER = 4;

/**
 * Boucle de rafraîchissement économe.
 *
 * - S'exécute immédiatement au montage (ou après `initialDelayMs`).
 * - Se met en pause quand l'onglet est caché (`document.visibilityState`),
 *   puis reprend avec un rafraîchissement immédiat au retour.
 * - `intervalMs` peut être un nombre ou une fonction, pour les cas où le délai
 *   dépend de l'état courant (ex. ralentissement Tuya après un 412).
 * - `standby` ralentit les tours suivants (×4) jusqu'au prochain réveil.
 *
 * @param {() => void | Promise<void>} fn Fonction appelée à chaque tour.
 * @param {number | (() => number)} intervalMs Délai entre deux tours (ms).
 * @param {{ enabled?: boolean, initialDelayMs?: number, standby?: boolean }} [options]
 */
export default function usePolling(
  fn,
  intervalMs,
  { enabled = true, initialDelayMs = 0, standby = false } = {}
) {
  const fnRef = useRef(fn);
  const intervalRef = useRef(intervalMs);
  const standbyRef = useRef(standby);

  useEffect(() => {
    standbyRef.current = standby;
  }, [standby]);

  useEffect(() => {
    fnRef.current = fn;
  }, [fn]);

  useEffect(() => {
    intervalRef.current = intervalMs;
  }, [intervalMs]);

  useEffect(() => {
    if (!enabled) return undefined;

    let timer = null;
    let stopped = false;
    let inFlight = false;

    const clear = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const resolveDelay = () => {
      const value =
        typeof intervalRef.current === 'function' ? intervalRef.current() : intervalRef.current;
      const base = Number.isFinite(value) && value > 0 ? value : 0;
      return base * (standbyRef.current ? STANDBY_MULTIPLIER : 1);
    };

    const schedule = (delay = resolveDelay()) => {
      clear();
      if (stopped || isHidden()) return;
      timer = setTimeout(tick, Math.max(0, delay));
    };

    const tick = async () => {
      timer = null;
      if (stopped || isHidden() || inFlight) return;
      inFlight = true;
      try {
        await fnRef.current();
      } catch {
        // Une erreur ponctuelle ne doit pas arrêter la boucle.
      } finally {
        inFlight = false;
      }
      if (!stopped) schedule();
    };

    const onVisibilityChange = () => {
      if (isHidden()) clear();
      else tick();
    };

    if (!isHidden()) {
      if (initialDelayMs > 0) schedule(initialDelayMs);
      else tick();
    }

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      stopped = true;
      clear();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [enabled, initialDelayMs]);
}
