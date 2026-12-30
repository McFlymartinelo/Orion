import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { arrondirConsigne } from '../utils/consigne';

/**
 * Profil de confort du logement : heures de présence et consignes souhaitées.
 * Il pilote le calcul du programme de chauffage (préchauffage matin/soir,
 * coupure de nuit et d'absence) sans rien commander directement.
 */
export const DEFAULT_COMFORT_PROFILE = {
  morningReadyAt: '08:00',
  morningTarget: 20,
  leaveAt: '09:00',
  returnAt: '17:00',
  eveningTarget: 21,
  eveningMidAt: '18:30',
  eveningMidTarget: 20,
  eveningLowAt: '21:00',
  eveningLowTarget: 20,
  nightOffAt: '00:00',
  nightEndAt: '07:00',
  days: [1, 2, 3, 4, 5],
};

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const clampTarget = (value, fallback) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(24, Math.max(16, arrondirConsigne(n)));
};

const sanitizeProfile = (raw) => {
  const source = raw && typeof raw === 'object' ? raw : {};
  const time = (key) =>
    TIME_RE.test(source[key]) ? source[key] : DEFAULT_COMFORT_PROFILE[key];
  const days = Array.isArray(source.days)
    ? [...new Set(source.days.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))]
    : DEFAULT_COMFORT_PROFILE.days;
  return {
    morningReadyAt: time('morningReadyAt'),
    morningTarget: clampTarget(source.morningTarget, DEFAULT_COMFORT_PROFILE.morningTarget),
    leaveAt: time('leaveAt'),
    returnAt: time('returnAt'),
    eveningTarget: clampTarget(source.eveningTarget, DEFAULT_COMFORT_PROFILE.eveningTarget),
    eveningMidAt: time('eveningMidAt'),
    eveningMidTarget: clampTarget(
      source.eveningMidTarget,
      DEFAULT_COMFORT_PROFILE.eveningMidTarget
    ),
    eveningLowAt: time('eveningLowAt'),
    eveningLowTarget: clampTarget(
      source.eveningLowTarget,
      DEFAULT_COMFORT_PROFILE.eveningLowTarget
    ),
    nightOffAt: time('nightOffAt'),
    nightEndAt: time('nightEndAt'),
    days: days.length ? days : DEFAULT_COMFORT_PROFILE.days,
  };
};

const useComfortStore = create(
  persist(
    (set) => ({
      profile: DEFAULT_COMFORT_PROFILE,
      setProfile: (patch) =>
        set((state) => ({
          profile: sanitizeProfile({ ...state.profile, ...patch }),
        })),
      resetProfile: () => set({ profile: DEFAULT_COMFORT_PROFILE }),
    }),
    {
      name: 'orion-comfort-v1',
      version: 1,
      partialize: (state) => ({ profile: state.profile }),
      merge: (persisted, current) => ({
        ...current,
        profile: sanitizeProfile(persisted?.profile),
      }),
    }
  )
);

export default useComfortStore;
