import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Durée d'historique conservée (24 h) et espacement minimal entre deux relevés. */
export const HISTORY_MS = 24 * 60 * 60 * 1000;
const MIN_GAP_MS = 20 * 1000;
/** Deux relevés plus proches que ça (client + serveur) sont fusionnés. */
const MERGE_MS = 15 * 1000;

const round1 = (value) => Math.round(value * 10) / 10;

function normalizePlugs(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const plugs = {};
  for (const [id, value] of Object.entries(raw)) {
    const watts = Number(value);
    if (!id || !Number.isFinite(watts) || watts < 0) continue;
    plugs[id] = round1(watts);
  }
  return Object.keys(plugs).length ? plugs : null;
}

/**
 * Normalise un relevé : `[t, total]` (ancien format) ou
 * `[t, total, { idPrise: watts }]`.
 * @param {unknown} sample
 * @returns {any | null}
 */
export function normalizeSample(sample) {
  if (!Array.isArray(sample)) return null;
  const timestamp = Number(sample[0]);
  const watts = Number(sample[1]);
  if (!Number.isFinite(timestamp) || !Number.isFinite(watts) || watts < 0) return null;
  const t = Math.round(timestamp);
  const total = round1(watts);
  const plugs = normalizePlugs(sample[2]);
  return plugs ? [t, total, plugs] : [t, total];
}

/**
 * Fusionne deux séries [timestamp ms, watts, plugs?] triées. Quand deux relevés
 * se chevauchent (le navigateur et le serveur mesurent la même prise), on garde
 * le plus récent ; un relevé sans détail par prise ne remplace pas un relevé
 * qui en contient.
 */
export function mergeSamples(a = [], b = []) {
  const merged = [...a, ...b].map(normalizeSample).filter(Boolean).sort((x, y) => x[0] - y[0]);
  if (!merged.length) return [];
  const out = [];
  for (const p of merged) {
    const last = out[out.length - 1];
    if (last && p[0] - last[0] < MERGE_MS) {
      out[out.length - 1] = p[2] || !last[2] ? p : last;
    } else out.push(p);
  }
  const cutoff = Date.now() - HISTORY_MS;
  return out.filter(([t]) => t >= cutoff);
}

/**
 * Historique de la puissance mesurée : total des prises Kasa + détail par
 * prise (`[t, watts, { idPrise: watts }]`) pour la sélection de courbe.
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

      addSample: (t, watts, plugs = null) =>
        set((s) => {
          const sample = normalizeSample([t, watts, plugs]);
          if (!sample) return s;
          const last = s.samples[s.samples.length - 1];
          if (last && sample[0] - last[0] < MIN_GAP_MS) return s;
          const cutoff = sample[0] - HISTORY_MS;
          const kept = s.samples.filter(([ts]) => ts >= cutoff);
          kept.push(sample);
          return { samples: kept };
        }),

      /** Récupère les relevés du serveur et les fusionne avec le cache local. */
      fetchSamples: async () => {
        try {
          const res = await fetch('/api/energy/samples');
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          const incoming = Array.isArray(data?.samples)
            ? data.samples.map(normalizeSample).filter(Boolean)
            : [];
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
          .map(normalizeSample)
          .filter((sample) => sample && sample[0] >= cutoff)
          .sort((a, b) => a[0] - b[0]);
        return { ...current, samples };
      },
    }
  )
);

export default useEnergyStore;
