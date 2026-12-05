import { create } from 'zustand';
import {
  fetchClimateProgram,
  saveClimateProgram,
  setClimateProgramEnabled,
} from '../services/climateScheduleApi';

const REFRESH_MS = 60 * 1000;

/**
 * Programme de climat **serveur** : il continue de tourner quand la tablette
 * est éteinte. Le store ne fait que refléter l'état du serveur et sert de
 * source de vérité à l'interface.
 */
const useClimateProgramStore = create((set, get) => ({
  program: null,
  status: 'idle',
  error: null,
  saving: false,
  fetchedAt: 0,
  inFlight: null,

  fetchProgram: async ({ force = false } = {}) => {
    const { inFlight, fetchedAt, status } = get();
    if (inFlight) return inFlight;
    if (!force && status === 'ready' && Date.now() - fetchedAt < REFRESH_MS) {
      return get().program;
    }
    const request = fetchClimateProgram()
      .then((program) => {
        set({
          program,
          status: 'ready',
          error: null,
          fetchedAt: Date.now(),
          inFlight: null,
        });
        return program;
      })
      .catch((err) => {
        set({ status: 'error', error: err.message, inFlight: null });
        return null;
      });
    set({ inFlight: request });
    return request;
  },

  saveProgram: async (program) => {
    set({ saving: true, error: null });
    try {
      const saved = await saveClimateProgram(program);
      set({
        program: saved,
        status: 'ready',
        error: null,
        saving: false,
        fetchedAt: Date.now(),
      });
      return saved;
    } catch (err) {
      set({ saving: false, error: err.message });
      throw err;
    }
  },

  setEnabled: async (enabled) => {
    set({ saving: true, error: null });
    try {
      const saved = await setClimateProgramEnabled(enabled);
      set({
        program: saved,
        status: 'ready',
        error: null,
        saving: false,
        fetchedAt: Date.now(),
      });
      return saved;
    } catch (err) {
      set({ saving: false, error: err.message });
      throw err;
    }
  },
}));

/** True si le serveur exécute réellement le programme. */
export const selectServerProgramActive = (state) =>
  state.status === 'ready' && state.program?.enabled === true;

export default useClimateProgramStore;
