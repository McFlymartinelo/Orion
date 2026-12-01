import { create } from 'zustand';
import { fetchWeather } from '../services/weatherApi';

const REFRESH_MS = 15 * 60 * 1000;

/** Prévisions météo (Open-Meteo), partagées par tous les widgets météo. */
const useWeatherStore = create((set, get) => ({
  data: null,
  status: 'idle',
  error: null,
  fetchedAt: 0,
  inFlight: null,

  syncWeather: async ({ force = false } = {}) => {
    const { data, fetchedAt, inFlight } = get();
    if (inFlight) return inFlight;
    if (!force && data && Date.now() - fetchedAt < REFRESH_MS) return data;

    set({ status: 'loading', error: null });
    const request = fetchWeather()
      .then((payload) => {
        set({
          data: payload,
          status: 'ready',
          error: null,
          fetchedAt: Date.now(),
          inFlight: null,
        });
        return payload;
      })
      .catch((err) => {
        set({ status: 'error', error: err.message, inFlight: null });
        return null;
      });

    set({ inFlight: request });
    return request;
  },
}));

export default useWeatherStore;
