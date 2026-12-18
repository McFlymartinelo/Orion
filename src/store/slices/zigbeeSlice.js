import { fetchZigbeeSensorStatuses, fetchZigbeeStatuses } from '../../services/zigbeeApi';

// Écart minimal (°C) entre deux relevés pour afficher une tendance.
const TREND_DELTA = 0.05;

/**
 * Tendance d'un capteur à partir de ses deux derniers relevés.
 * @param {Object|null|undefined} previous Capteur précédent.
 * @param {number|null|undefined} temperature Nouvelle température.
 * @returns {'up'|'down'|'stable'|null}
 */
function nextTrend(previous, temperature) {
  if (!Number.isFinite(temperature) || !Number.isFinite(previous?.temperature)) {
    return previous?.trend ?? null;
  }
  const delta = temperature - previous.temperature;
  if (delta > TREND_DELTA) return 'up';
  if (delta < -TREND_DELTA) return 'down';
  return 'stable';
}

/**
 * Fusionne un statut serveur avec le dernier état connu du capteur.
 * En cas d'erreur, on conserve la dernière mesure en la marquant hors ligne.
 * @param {Object} status Statut renvoyé par `/api/zigbee/sensors`.
 * @param {Object|undefined} previous Capteur précédent.
 * @returns {Object}
 */
function buildSensorEntry(status, previous) {
  if (status.error) {
    return {
      ...(previous ?? {}),
      room: status.room,
      name: status.name ?? previous?.name ?? null,
      temperature: Number.isFinite(previous?.temperature) ? previous.temperature : null,
      humidity: Number.isFinite(previous?.humidity) ? previous.humidity : null,
      battery: previous?.battery ?? null,
      linkQuality: previous?.linkQuality ?? null,
      lastSeen: previous?.lastSeen ?? null,
      trend: previous?.trend ?? null,
      available: false,
      error: status.error,
    };
  }
  return {
    room: status.room,
    name: status.name ?? null,
    temperature: status.temperature ?? null,
    humidity: status.humidity ?? null,
    battery: status.battery ?? null,
    linkQuality: status.linkQuality ?? null,
    lastSeen: status.lastSeen ?? null,
    trend: nextTrend(previous, status.temperature),
    available: status.available !== false,
    error: null,
  };
}

function sensorsToMap(statuses, previousSensors) {
  const sensors = {};
  for (const status of statuses) {
    if (!status?.room) continue;
    sensors[status.room] = buildSensorEntry(status, previousSensors?.[status.room]);
  }
  return sensors;
}

function markSensorsOffline(sensors) {
  return Object.fromEntries(
    Object.entries(sensors ?? {}).map(([room, sensor]) => [room, { ...sensor, available: false }])
  );
}

/**
 * Têtes thermostatiques et thermomètres Zigbee (SONOFF TRVZB, SNZB-02D/02P
 * via Zigbee2MQTT).
 * @param {Function} set  Setter Zustand.
 * @param {Function} get  Getter Zustand.
 * @returns {Object}
 */
export function createZigbeeSlice(set, get) {
  return {
    zigbee: {
      connected: false,
      bridgeOnline: null,
      syncing: false,
      error: null,
      lastSeen: null,
      sensors: {}, // pièce → { room, name, temperature, humidity, battery… }
      sensorsError: null,
    },

    /**
     * Récupère l'état des têtes (consigne, température, piles, ouverture) et
     * des thermomètres (température, humidité, pile, tendance).
     */
    syncZigbeeStatus: async () => {
      const thermostatHeads = Object.values(get().devices).filter((d) => d.zigbeeId);
      set((state) => ({ zigbee: { ...state.zigbee, syncing: true } }));

      const [headsResult, sensorsResult] = await Promise.allSettled([
        thermostatHeads.length ? fetchZigbeeStatuses() : Promise.resolve(null),
        fetchZigbeeSensorStatuses(),
      ]);

      const previous = get().zigbee;
      const devices = { ...get().devices };
      let anyOk = false;
      let configured = thermostatHeads.length > 0;
      let lastError = null;

      // ── Têtes thermostatiques (ZIGBEE_DEVICES) ─────────────────────────────
      if (headsResult.status === 'fulfilled' && headsResult.value) {
        const statuses = headsResult.value;
        if (statuses.length) configured = true;
        for (const status of statuses) {
          if (!devices[status.id]?.zigbeeId) continue;
          if (status.error) {
            lastError = status.error;
            devices[status.id] = { ...devices[status.id], pending: false, offline: true };
            continue;
          }
          anyOk = true;
          devices[status.id] = {
            ...devices[status.id],
            pending: false,
            offline: false,
            on: status.on,
            mode: status.mode ?? devices[status.id].mode,
            targetTemp: status.targetTemp ?? devices[status.id].targetTemp,
            currentTemp: status.currentTemp ?? null,
            battery: status.battery ?? null,
            valveOpening: status.valveOpening ?? null,
            childLock: status.childLock ?? false,
            openWindow: status.openWindow ?? false,
            runningState: status.runningState ?? null,
          };
        }
      } else if (thermostatHeads.length) {
        lastError = headsResult.reason?.message ?? 'Erreur Zigbee';
        for (const head of thermostatHeads) {
          devices[head.id] = { ...devices[head.id], pending: false, offline: true };
        }
      }

      // ── Thermomètres / hygromètres (ZIGBEE_SENSORS) ────────────────────────
      let sensors = previous.sensors ?? {};
      let sensorsError = null;
      if (sensorsResult.status === 'fulfilled') {
        const statuses = Array.isArray(sensorsResult.value) ? sensorsResult.value : [];
        if (statuses.length) configured = true;
        if (statuses.some((status) => status && !status.error)) anyOk = true;
        sensors = sensorsToMap(statuses, previous.sensors);
        const sensorError = statuses.find((status) => status?.error)?.error ?? null;
        if (sensorError) {
          sensorsError = sensorError;
          lastError = lastError ?? sensorError;
        }
      } else {
        sensorsError = sensorsResult.reason?.message ?? 'Capteurs Zigbee injoignables';
        lastError = lastError ?? sensorsError;
        sensors = markSensorsOffline(previous.sensors);
      }

      const fallbackError = configured
        ? Object.keys(sensors).length > 0 && thermostatHeads.length === 0
          ? 'Aucun capteur Zigbee joignable'
          : 'Aucun appareil Zigbee joignable'
        : null;

      set({
        devices,
        zigbee: {
          ...previous,
          connected: anyOk,
          syncing: false,
          error: anyOk ? null : lastError ?? fallbackError,
          sensors,
          sensorsError,
          lastSeen: anyOk ? Date.now() : previous.lastSeen,
        },
      });
    },
  };
}
