import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { arrondirConsigne, libelleEntier } from '../utils/consigne';

/** Programmations proposées par défaut, désactivées tant que l'utilisateur ne les active pas. */
export const DEFAULT_SCHEDULES = [
  // Repère de réveil (aucune action) : affiché sur l'écran de veille.
  { id: 's-reveil', at: '07:30', label: 'Réveil', enabled: true, days: [1, 2, 3, 4, 5] },
  // Programme de chauffage : les heures sont recalculées par « Conseils conso ».
  { id: 's-comfort-night', at: '00:00', label: 'Clim off · nuit', device: 'clim-mobile', on: false, enabled: false, days: [1, 2, 3, 4, 5] },
  { id: 's-comfort-morning', at: '07:00', label: 'Préchauffage matin', device: 'clim-mobile', on: true, mode: 'heat', targetTemp: 20, enabled: false, days: [1, 2, 3, 4, 5] },
  { id: 's-comfort-leave', at: '09:00', label: 'Clim off · départ', device: 'clim-mobile', on: false, enabled: false, days: [1, 2, 3, 4, 5] },
  { id: 's-comfort-evening', at: '16:00', label: 'Préchauffage soir', device: 'clim-mobile', on: true, mode: 'heat', targetTemp: 21, enabled: false, days: [1, 2, 3, 4, 5] },
  { id: 's-comfort-evening-mid', at: '18:30', label: 'Confort soir · 20°', device: 'clim-mobile', on: true, mode: 'heat', targetTemp: 20, enabled: false, days: [1, 2, 3, 4, 5] },
  { id: 's-comfort-evening-low', at: '21:00', label: 'Confort soir · 20°', device: 'clim-mobile', on: true, mode: 'heat', targetTemp: 20, enabled: false, days: [1, 2, 3, 4, 5] },
  { id: 's-depart', at: '09:00', label: 'Départ', scene: 'depart', enabled: false, days: [1, 2, 3, 4, 5] },
  { id: 's-lights-off', at: '23:00', label: 'Lumières off', scene: 'lights-off', enabled: false },
];

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const CLIMATE_MODES = new Set(['cool', 'heat', 'fan', 'dry', 'auto']);
const REMOVED_SCENE_IDS = new Set(['reveil', 'lecture', 'diner']);
const clampTemp = (value) => Math.min(30, Math.max(16, arrondirConsigne(value)));

let idCounter = 0;
const makeScheduleId = () =>
  `s-${Date.now().toString(36)}${(idCounter++).toString(36)}`;

export const sanitizeSchedule = (raw) => {
  if (!raw || typeof raw.id !== 'string' || !TIME_RE.test(raw.at)) return null;
  if (typeof raw.scene === 'string' && REMOVED_SCENE_IDS.has(raw.scene)) return null;
  const hasTarget =
    raw.targetTemp != null && raw.targetTemp !== '' && Number.isFinite(Number(raw.targetTemp));
  const targetTemp = hasTarget ? clampTemp(raw.targetTemp) : null;
  const label = typeof raw.label === 'string' && raw.label.trim() ? raw.label : 'Programmation';
  return {
    id: raw.id,
    at: raw.at,
    label: hasTarget ? libelleEntier(label) : label,
    ...(typeof raw.scene === 'string' ? { scene: raw.scene } : {}),
    ...(typeof raw.device === 'string' ? { device: raw.device } : {}),
    ...(typeof raw.on === 'boolean' ? { on: raw.on } : {}),
    ...(typeof raw.mode === 'string' && CLIMATE_MODES.has(raw.mode) ? { mode: raw.mode } : {}),
    ...(hasTarget ? { targetTemp } : {}),
    enabled: Boolean(raw.enabled),
    ...(Array.isArray(raw.days)
      ? { days: raw.days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) }
      : {}),
  };
};

/**
 * Programmations locales : elles s'exécutent tant qu'Orion est ouvert.
 * `lastRun` mémorise le dernier jour d'exécution pour éviter un double déclenchement.
 */
const useScheduleStore = create(
  persist(
    (set) => ({
      schedules: DEFAULT_SCHEDULES,
      lastRun: {},
      // Synchronisation serveur : quand le serveur exécute les programmations
      // (`serverManaged`), le programmateur local se met en veille.
      serverManaged: false,
      serverStatus: 'idle',

      /**
       * Remplace la liste locale par celle du serveur (source de vérité).
       * @param {Array<Object>} list
       */
      replaceFromServer: (list) =>
        set((state) => ({
          schedules: Array.isArray(list)
            ? list.map(sanitizeSchedule).filter(Boolean)
            : state.schedules,
        })),

      /**
       * Met à jour l'état de la synchro serveur.
       * @param {boolean} managed
       */
      setServerStatus: (managed) =>
        set({
          serverManaged: Boolean(managed),
          serverStatus: managed ? 'ready' : 'offline',
        }),

      toggleSchedule: (id) =>
        set((state) => ({
          schedules: state.schedules.map((schedule) =>
            schedule.id === id ? { ...schedule, enabled: !schedule.enabled } : schedule
          ),
        })),

      updateSchedule: (id, patch) =>
        set((state) => ({
          schedules: state.schedules.map((schedule) => {
            if (schedule.id !== id) return schedule;
            const next = { ...schedule, ...patch };
            if (!TIME_RE.test(next.at)) next.at = schedule.at;
            return next;
          }),
        })),

      /**
       * Ajoute une programmation (créée par un conseil conso, par exemple).
       * @param {Object} input
       * @returns {string|null} Identifiant créé.
       */
      addSchedule: (input) => {
        const clean = sanitizeSchedule({
          ...input,
          id: typeof input?.id === 'string' ? input.id : makeScheduleId(),
        });
        if (!clean) return null;
        set((state) => ({ schedules: [...state.schedules, clean] }));
        return clean.id;
      },

      /**
       * Ajoute ou met à jour une programmation existante (même identifiant).
       * Une programmation mise à jour est activée par défaut.
       * @param {Object} input
       * @returns {string|null}
       */
      upsertSchedule: (input) => {
        const id = typeof input?.id === 'string' ? input.id : makeScheduleId();
        const clean = sanitizeSchedule({
          ...input,
          id,
          enabled: typeof input?.enabled === 'boolean' ? input.enabled : true,
        });
        if (!clean) return null;
        set((state) => {
          const exists = state.schedules.some((schedule) => schedule.id === id);
          return {
            schedules: exists
              ? state.schedules.map((schedule) =>
                  schedule.id === id ? { ...schedule, ...clean } : schedule
                )
              : [...state.schedules, clean],
          };
        });
        return id;
      },

      removeSchedule: (id) =>
        set((state) => ({ schedules: state.schedules.filter((schedule) => schedule.id !== id) })),

      markRun: (id, dayKey) =>
        set((state) => ({ lastRun: { ...state.lastRun, [id]: dayKey } })),

      resetSchedules: () => set({ schedules: DEFAULT_SCHEDULES, lastRun: {} }),
    }),
    {
      name: 'orion-schedules-v1',
      version: 2,
      partialize: (state) => ({ schedules: state.schedules, lastRun: state.lastRun }),
      // v2 : les scènes Réveil / Lecture / Dîner ont été retirées. On repart des
      // nouvelles programmations (marqueur de réveil + programme de chauffage).
      migrate: (persisted) => ({
        ...persisted,
        schedules: DEFAULT_SCHEDULES,
        lastRun: {},
      }),
      merge: (persisted, current) => {
        const saved = Array.isArray(persisted?.schedules)
          ? persisted.schedules.map(sanitizeSchedule).filter(Boolean)
          : null;
        // Conserve les programmations ajoutées par l'utilisateur (conseils
        // conso, par exemple) en plus des modèles livrés avec l'appli.
        const byId = new Map((saved ?? []).map((schedule) => [schedule.id, schedule]));
        const defaults = DEFAULT_SCHEDULES.map((fallback) => byId.get(fallback.id) ?? fallback);
        const extras = (saved ?? []).filter(
          (schedule) => !DEFAULT_SCHEDULES.some((fallback) => fallback.id === schedule.id)
        );
        const schedules = [...defaults, ...extras];
        const lastRun =
          persisted?.lastRun && typeof persisted.lastRun === 'object' ? persisted.lastRun : {};
        return { ...current, schedules, lastRun };
      },
    }
  )
);

export default useScheduleStore;
