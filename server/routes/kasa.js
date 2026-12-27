// Routes TP-Link Kasa (prises locales).

import {
  getPlugStatus,
  getAllPlugStatuses,
  getPlugHistory,
  getAllPlugHistories,
  setPlugPower,
  discoverPlugs,
  probeHost,
  isKasaConfigured,
  KasaUnavailableError,
  KasaProtectedError,
} from '../kasaClient.js';
import { isMatterConfigured, parseMatterDevices } from '../matterClient.js';
import { getMatterHistory, mergeMatterHistories } from '../matterHistory.js';
import { recordEnergyFromStatuses } from './energy.js';

export function registerKasaRoutes(app) {
  /** GET /api/kasa/devices — statut de toutes les prises listées dans KASA_DEVICES. */
  app.get('/api/kasa/devices', async (_req, res) => {
    try {
      if (!isKasaConfigured()) {
        return res.status(503).json({
          error: 'KASA_DEVICES manquant dans .env (ex. tplink-verres:192.168.1.50)',
        });
      }
      const devices = await getAllPlugStatuses();
      // Avec des prises Matter, seul le collecteur serveur relève : un relevé
      // Kasa seul les ferait manquer dans la courbe.
      if (!isMatterConfigured()) recordEnergyFromStatuses(devices);
      res.json(devices);
    } catch (err) {
      const code = err instanceof KasaUnavailableError ? 503 : 502;
      console.error('[kasa]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** GET /api/kasa/devices/:id — statut d'une prise (id Orion, ex. tplink-verres). */
  app.get('/api/kasa/devices/:id', async (req, res) => {
    try {
      const status = await getPlugStatus(req.params.id);
      res.json(status);
    } catch (err) {
      const code = err instanceof KasaUnavailableError ? 503 : 502;
      console.error('[kasa]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** GET /api/kasa/history — historique jour/mois agrégé de toutes les prises. */
  app.get('/api/kasa/history', async (req, res) => {
    try {
      const year = req.query.year ? Number(req.query.year) : undefined;
      const month = req.query.month ? Number(req.query.month) : undefined;
      const history = await getAllPlugHistories({ year, month });
      res.json(mergeMatterHistories(history, [...parseMatterDevices().keys()]));
    } catch (err) {
      const code = err instanceof KasaUnavailableError ? 503 : 502;
      console.error('[kasa]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** GET /api/kasa/devices/:id/history — historique jour/mois stocké par la prise. */
  app.get('/api/kasa/devices/:id/history', async (req, res) => {
    try {
      // Prise Matter : série construite par le serveur (voir matterHistory.js).
      if (req.params.id.startsWith('matter-')) {
        return res.json(getMatterHistory(req.params.id));
      }
      const year = req.query.year ? Number(req.query.year) : undefined;
      const month = req.query.month ? Number(req.query.month) : undefined;
      const history = await getPlugHistory(req.params.id, { year, month });
      res.json(history);
    } catch (err) {
      const code = err instanceof KasaUnavailableError ? 503 : 502;
      console.error('[kasa]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** PUT /api/kasa/devices/:id — Body : { on: boolean }. */
  app.put('/api/kasa/devices/:id', async (req, res) => {
    try {
      if (typeof req.body?.on !== 'boolean') {
        return res.status(400).json({ error: 'Body attendu : { on: true|false }' });
      }
      const result = await setPlugPower(req.params.id, req.body.on);
      res.json(result);
    } catch (err) {
      if (err instanceof KasaProtectedError) return res.status(403).json({ error: err.message });
      const code = err instanceof KasaUnavailableError ? 503 : 502;
      console.error('[kasa]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /**
   * GET /api/kasa/discover — scan UDP ~8 s sur les broadcasts LAN (ex. 192.168.1.255).
   * Renvoie { devices, broadcastsTried, hint }.
   */
  app.get('/api/kasa/discover', async (_req, res) => {
    try {
      const result = await discoverPlugs(8000);
      res.json(result);
    } catch (err) {
      console.error('[kasa]', err.message);
      res.status(502).json({ error: err.message });
    }
  });

  /** GET /api/kasa/probe?host=192.168.1.50 — teste une IP sans discovery. */
  app.get('/api/kasa/probe', async (req, res) => {
    try {
      const status = await probeHost(String(req.query.host || ''));
      res.json(status);
    } catch (err) {
      const code = err instanceof KasaUnavailableError ? 503 : 502;
      console.error('[kasa]', err.message);
      res.status(code).json({ error: err.message });
    }
  });
}
