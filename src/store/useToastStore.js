import { create } from 'zustand';

let idCounter = 0;
const nextId = () => `toast-${Date.now().toString(36)}${(idCounter++).toString(36)}`;

const timers = new Map();

/**
 * Toasts éphémères avec action facultative (« Annuler » après une scène).
 * Non persisté : ils disparaissent au rechargement.
 */
const useToastStore = create((set, get) => ({
  toasts: [],

  /**
   * Affiche un toast.
   * @param {{message: string, actionLabel?: string, onAction?: Function, tone?: 'info'|'success'|'warning', durationMs?: number}} options
   * @returns {string} Identifiant du toast.
   */
  show: ({ message, actionLabel, onAction, tone = 'info', durationMs = 6000 }) => {
    const id = nextId();
    set((state) => ({
      toasts: [...state.toasts.slice(-2), { id, message, actionLabel, onAction, tone }],
    }));
    if (durationMs > 0) {
      const timer = setTimeout(() => get().dismiss(id), durationMs);
      // Les toasts avec action restent un peu plus longtemps.
      timer.unref?.();
      timers.set(id, timer);
    }
    return id;
  },

  /** Ferme un toast par identifiant. */
  dismiss: (id) => {
    const timer = timers.get(id);
    if (timer) clearTimeout(timer);
    timers.delete(id);
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
  },

  /** Exécute l'action d'un toast puis le ferme. */
  act: (id) => {
    const toast = get().toasts.find((item) => item.id === id);
    get().dismiss(id);
    try {
      toast?.onAction?.();
    } catch (err) {
      console.warn('[toast] action :', err.message);
    }
  },
}));

export default useToastStore;
