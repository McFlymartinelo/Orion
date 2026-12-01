import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Durée d'historique conservée (24 h) et espacement minimal entre deux relevés. */
export const HISTORY_MS = 24 * 60 * 60 * 1000;
const MIN_GAP_MS = 20 * 1000;
/** Deux relevés plus proches que ça (client + serveur) sont fusionnés. */
const MERGE_MS = 15 * 1000;

const isSample = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);

/**
 * Fusionne deux séries [timestamp ms, watts] triées. Quand deux relevés se
 * chevauchent (le navigateur et le serveur mesurent la même prise), on garde le
 * plus récent pour ce créneau.
 */
export function mergeSamples(a = [], b = []) {
  if (!b.length) return a;
  if (!a.length) return b.slice().sort((x, y) => x[0] - y[0]);
  const merged = [...a, ...b].sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const p of merged) {
    const last = out[out.length - 1];
    if (last && p[0] - last[0] < MERGE_MS) out[out.length - 1] = p;
    else out.push(p);
  }
  const cutoff = Date.now() - HISTORY_MS;
  return out.filter(([t]) => t >= cutoff);
}

/**
 * Historique de la puissance mesurée (somme des prises Kasa).
 *
 * La source principale est le serveur (`/api/energy/samples`) : il relève les
 * prises toutes les 30 s et persiste l'historique sur disque, donc la courbe
 * continue même navigateur fermé et ne repart pas de zéro après un rebuild
 * Docker. `addSample` reste utilisé en secours (mode dev sans serveur, ou si
 * l'API ne répond pas) et la copie locale sert de cache au rechargement.
 * Malgré cela, les périodes où Orion est complètement arrêté restent des trous
 * (aucune mesure n'existe) : la page les affiche comme telles.
 */
const useEnergyStore = create(
  persist(
    (set) => ({
      samples: [],
      /** true dès qu'un appel à /api/energy/samples a réussi. */
      serverBacked: false,
      lastSync: null,

      addSample: (t, watts) =>
        set((s) => {
          const last = s.samples[s.samples.length - 1];
          if (last && t - last[0] < MIN_GAP_MS) return s;
          const cutoff = t - HISTORY_MS;
          const kept = s.samples.filter(([ts]) => ts >= cutoff);
          kept.push([t, Math.round(watts * 10) / 10]);
          return { samples: kept };
        }),

      /** Récupère les relevés du serveur et les fusionne avec le cache local. */
      fetchSamples: async () => {
        try {
          const res = await fetch('/api/energy/samples');
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          const incoming = Array.isArray(data?.samples) ? data.samples.filter(isSample) : [];
          set((s) => ({
            samples: mergeSamples(s.samples, incoming),
            serverBacked: true,
            lastSync: Date.now(),
          }));
          return data;
        } catch {
          set({ serverBacked: false });
          return null;
        }
      },

      clearHistory: () => set({ samples: [] }),
    }),
    {
      name: 'orion-energy-v1',
      version: 1,
      partialize: (s) => ({ samples: s.samples }),
      merge: (persisted, current) => {
        const raw = Array.isArray(persisted?.samples) ? persisted.samples : [];
        const cutoff = Date.now() - HISTORY_MS;
        const samples = raw
          .filter((p) => isSample(p) && p[0] >= cutoff)
          .sort((a, b) => a[0] - b[0]);
        return { ...current, samples };
      },
    }
  )
);

export default useEnergyStore;
