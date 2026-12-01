import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Nombre d'actions conservées dans le journal. */
const MAX_ENTRIES = 80;

let idCounter = 0;
const makeEntryId = () => `a-${Date.now().toString(36)}${(idCounter++).toString(36)}`;

/**
 * Journal local des dernières commandes (appareils, scènes, programmations).
 * Il vit dans le navigateur : aucune donnée n'est envoyée au serveur.
 */
const useActivityStore = create(
  persist(
    (set) => ({
      entries: [],

      /**
       * Ajoute une action en tête du journal.
       * @param {string} label  Texte lisible (« Lumière Salon 1 allumée »).
       * @param {{ kind?: 'device'|'scene'|'schedule'|'system' }} [meta]
       */
      log: (label, meta = {}) =>
        set((state) => ({
          entries: [
            {
              id: makeEntryId(),
              at: Date.now(),
              label,
              kind: meta.kind ?? 'device',
            },
            ...state.entries,
          ].slice(0, MAX_ENTRIES),
        })),

      clear: () => set({ entries: [] }),
    }),
    {
      name: 'orion-activity-v1',
      version: 1,
      partialize: (state) => ({ entries: state.entries }),
      merge: (persisted, current) => ({
        ...current,
        entries: Array.isArray(persisted?.entries)
          ? persisted.entries
              .filter(
                (entry) =>
                  entry &&
                  typeof entry.id === 'string' &&
                  typeof entry.label === 'string' &&
                  Number.isFinite(entry.at)
              )
              .slice(0, MAX_ENTRIES)
          : [],
      }),
    }
  )
);

export default useActivityStore;
