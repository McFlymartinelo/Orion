// Routes Zigbee (têtes thermostatiques et capteurs via Zigbee2MQTT).

import {
  getAllZigbeeSensorStatuses,
  getAllZigbeeStatuses,
  getZigbeeDeviceStatus,
  getZigbeeStatus,
  setZigbeeState,
  setZigbeeExternalTemperature,
  isZigbeeConfigured,
  parseZigbeeSensors,
  ZigbeeUnavailableError,
} from '../zigbeeClient.js';
import { addRoomSample, getRoomHistory, SAMPLE_INTERVAL_MS } from '../roomClimateHistory.js';

/** Un relevé plus vieux que ça n'est pas réenregistré (capteur muet). */
const STALE_READING_MS = 60 * 60 * 1000;
let roomTimer = null;

async function collectRoomSample() {
  try {
    const now = Date.now();
    const readings = {};
    for (const sensor of await getAllZigbeeSensorStatuses()) {
      if (!sensor?.room || sensor.error || sensor.available === false) continue;
      const seenAt = sensor.lastSeen ? Date.parse(sensor.lastSeen) : NaN;
      if (Number.isFinite(seenAt) && now - seenAt > STALE_READING_MS) continue;
      readings[sensor.room] = { temperature: sensor.temperature, humidity: sensor.humidity };
    }
    addRoomSample(now, readings);
  } catch (err) {
    console.warn('[zigbee] relevé des pièces impossible :', err.message);
  }
}

/**
 * Démarre le relevé périodique des thermomètres Zigbee (historique de la page
 * Air). Ne fait rien si ZIGBEE_SENSORS est vide.
 */
export function startRoomClimateCollector() {
  if (parseZigbeeSensors().size === 0 || roomTimer) return;
  collectRoomSample();
  roomTimer = setInterval(collectRoomSample, SAMPLE_INTERVAL_MS);
  roomTimer.unref?.();
}

export function registerZigbeeRoutes(app) {
  /** GET /api/zigbee/status - configuration MQTT + état du pont Zigbee2MQTT. */
  app.get('/api/zigbee/status', (_req, res) => {
    res.json(getZigbeeStatus());
  });

  /** GET /api/zigbee/devices - statut de toutes les têtes listées dans ZIGBEE_DEVICES. */
  app.get('/api/zigbee/devices', async (_req, res) => {
    try {
      if (!isZigbeeConfigured()) {
        return res.status(503).json({
          error: 'ZIGBEE_DEVICES manquant dans .env (ex. trv-chambre1:trv_chambre1)',
        });
      }
      res.json(await getAllZigbeeStatuses());
    } catch (err) {
      const code = err instanceof ZigbeeUnavailableError ? 503 : 502;
      console.error('[zigbee]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /**
   * GET /api/zigbee/sensors - températures / humidités des capteurs listés
   * dans ZIGBEE_SENSORS (mapping pièce:nom Zigbee2MQTT). Renvoie [] si aucun
   * capteur n'est configuré.
   */
  app.get('/api/zigbee/sensors', async (_req, res) => {
    try {
      res.json(await getAllZigbeeSensorStatuses());
    } catch (err) {
      const code = err instanceof ZigbeeUnavailableError ? 503 : 502;
      console.error('[zigbee]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /**
   * GET /api/zigbee/sensors/history?metric=temperature|humidity&range=24h|7d
   * - historique par pièce : { metric, range, unit, rooms: { pièce: [{ at, value }] } }.
   */
  app.get('/api/zigbee/sensors/history', (req, res) => {
    const metric = req.query.metric === 'humidity' ? 'humidity' : 'temperature';
    const range = req.query.range === '7d' ? '7d' : '24h';
    res.json({
      available: true,
      metric,
      range,
      unit: metric === 'humidity' ? '%' : '°C',
      rooms: getRoomHistory(metric, range),
    });
  });

  /** GET /api/zigbee/devices/:id - statut d'une tête (id Orion). */
  app.get('/api/zigbee/devices/:id', async (req, res) => {
    try {
      res.json(await getZigbeeDeviceStatus(req.params.id));
    } catch (err) {
      const code = err instanceof ZigbeeUnavailableError ? 503 : 502;
      console.error('[zigbee]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /**
   * PUT /api/zigbee/devices/:id - Body :
   * { on?, mode?, targetTemp?, childLock?, openWindow?, externalTemp?, temperatureSource? }
   */
  app.put('/api/zigbee/devices/:id', async (req, res) => {
    const body = req.body ?? {};
    if (!Object.keys(body).length) {
      return res.status(400).json({
        error: 'Body attendu : { on } | { targetTemp } | { mode } | { childLock } …',
      });
    }
    try {
      res.json(await setZigbeeState(req.params.id, body));
    } catch (err) {
      const code = err instanceof ZigbeeUnavailableError ? 503 : 502;
      console.error('[zigbee]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /**
   * PUT /api/zigbee/devices/:id/external-temperature - Body : { temperature, setSource? }.
   * Pousse la température d'un capteur de pièce (Netatmo…) dans la valve.
   */
  app.put('/api/zigbee/devices/:id/external-temperature', async (req, res) => {
    const temperature = Number(req.body?.temperature);
    if (!Number.isFinite(temperature)) {
      return res.status(400).json({ error: 'Body attendu : { temperature: 19.5 }' });
    }
    try {
      res.json(
        await setZigbeeExternalTemperature(req.params.id, temperature, {
          setSource: req.body?.setSource !== false,
        })
      );
    } catch (err) {
      const code = err instanceof ZigbeeUnavailableError ? 503 : 502;
      console.error('[zigbee]', err.message);
      res.status(code).json({ error: err.message });
    }
  });
}
