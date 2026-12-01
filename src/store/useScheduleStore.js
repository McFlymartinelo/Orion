import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Programmations proposées par défaut, désactivées tant que l'utilisateur ne les active pas. */
export const DEFAULT_SCHEDULES = [
  { id: 's-reveil', at: '07:00', label: 'Réveil', scene: 'reveil', enabled: false, days: [1, 2, 3, 4, 5] },
  { id: 's-clim-off', at: '07:30', label: 'Clim off', device: 'clim-mobile', on: false, enabled: false },
  { id: 's-depart', at: '08:15', label: 'Départ', scene: 'depart', enabled: false },
  { id: 's-lights-off', at: '23:00', label: 'Lumières off', scene: 'lights-off', enabled: false },
];

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const sanitizeSchedule = (raw) => {
  if (!raw || typeof raw.id !== 'string' || !TIME_RE.test(raw.at)) return null;
  return {
    id: raw.id,
    at: raw.at,
    label: typeof raw.label === 'string' && raw.label.trim() ? raw.label : 'Programmation',
    ...(typeof raw.scene === 'string' ? { scene: raw.scene } : {}),
    ...(typeof raw.device === 'string' ? { device: raw.device } : {}),
    ...(typeof raw.on === 'boolean' ? { on: raw.on } : {}),
    enabled: Boolean(raw.enabled),
    ...(Array.isArray(raw.days) ? { days: raw.days.filter((d) => d >= 0 && d <= 6) } : {}),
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

      markRun: (id, dayKey) =>
        set((state) => ({ lastRun: { ...state.lastRun, [id]: dayKey } })),

      resetSchedules: () => set({ schedules: DEFAULT_SCHEDULES, lastRun: {} }),
    }),
    {
      name: 'orion-schedules-v1',
      version: 1,
      partialize: (state) => ({ schedules: state.schedules, lastRun: state.lastRun }),
      merge: (persisted, current) => {
        const saved = Array.isArray(persisted?.schedules)
          ? persisted.schedules.map(sanitizeSchedule).filter(Boolean)
          : null;
        // Conserve d'éventuelles nouvelles programmations livrées avec l'appli.
        const byId = new Map((saved ?? []).map((schedule) => [schedule.id, schedule]));
        const schedules = DEFAULT_SCHEDULES.map((fallback) => byId.get(fallback.id) ?? fallback);
        const lastRun =
          persisted?.lastRun && typeof persisted.lastRun === 'object' ? persisted.lastRun : {};
        return { ...current, schedules, lastRun };
      },
    }
  )
);

export default useScheduleStore;
