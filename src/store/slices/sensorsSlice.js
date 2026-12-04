import { weather } from '../../data/mockData';
import { fetchNetatmoData, NetatmoUnavailableError } from '../../services/netatmoApi';

/**
 * Capteurs Netatmo et ambiance météo simulée.
 * @param {Function} set  Setter Zustand.
 * @param {Function} get  Getter Zustand.
 * @returns {Object}
 */
export function createSensorsSlice(set, get) {
  return {
    // --- Météo / ambiance (condition ciel simulée, températures via Netatmo) ---
    outdoorCondition: weather.condition,

    // --- Station météo Netatmo (intérieur/extérieur) ---
    // `connected` indique si les dernières données proviennent réellement de l'API
    // Netatmo (via le proxy /server) ou des valeurs de secours simulées.
    netatmo: {
      indoorTemp: weather.indoorTemp,
      indoorHumidity: weather.indoorHumidity,
      outdoorTemp: weather.outdoorTemp,
      outdoorHumidity: weather.outdoorHumidity,
      co2: null,
      pressure: null,
      absolutePressure: null,
      noise: null,
      pressureTrend: null,
      tempTrend: null,
      outdoorTempTrend: null,
      moduleName: null,
      lastSeen: null,
      connected: false,
      syncing: false,
      error: null,
    },

    /** Récupère les mesures Netatmo via le proxy local. */
    syncNetatmo: async () => {
      set((state) => ({ netatmo: { ...state.netatmo, syncing: true } }));
      try {
        const data = await fetchNetatmoData();
        set((state) => ({
          netatmo: {
            ...state.netatmo,
            ...Object.fromEntries(Object.entries(data).filter(([, v]) => v !== null)),
            connected: true,
            syncing: false,
            error: null,
          },
        }));
      } catch (err) {
        const message = err instanceof NetatmoUnavailableError ? err.message : 'Erreur inconnue';
        set((state) => ({
          netatmo: { ...state.netatmo, connected: false, syncing: false, error: message },
        }));
      }
    },

    /**
     * Température de référence du séjour (Netatmo, sinon sonde de la clim).
     * @returns {number|null}
     */
    getSalonTemp: () => {
      const { netatmo } = get();
      if (netatmo.indoorTemp != null) return netatmo.indoorTemp;
      const clim = get().devices['clim-mobile'];
      return clim ? clim.currentTemp : null;
    },
  };
}
