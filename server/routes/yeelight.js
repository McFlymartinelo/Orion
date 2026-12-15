// Routes Yeelight (rubans LED LAN).

import {
  getStripStatus,
  getAllStripStatuses,
  setStripState,
  discoverStrips,
  probeHost as probeYeelightHost,
  isYeelightConfigured,
  YeelightUnavailableError,
} from '../yeelightClient.js';

export function registerYeelightRoutes(app) {
  /** GET /api/yeelight/devices — statut de tous les rubans listés dans YEELIGHT_DEVICES. */
  app.get('/api/yeelight/devices', async (_req, res) => {
    try {
      if (!isYeelightConfigured()) {
        return res.status(503).json({
          error: 'YEELIGHT_DEVICES manquant dans .env (ex. yeelight-tv:192.168.1.60)',
        });
      }
      const devices = await getAllStripStatuses();
      res.json(devices);
    } catch (err) {
      const code = err instanceof YeelightUnavailableError ? 503 : 502;
      console.error('[yeelight]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** GET /api/yeelight/devices/:id — statut d'un ruban (id Orion). */
  app.get('/api/yeelight/devices/:id', async (req, res) => {
    try {
      const status = await getStripStatus(req.params.id);
      res.json(status);
    } catch (err) {
      const code = err instanceof YeelightUnavailableError ? 503 : 502;
      console.error('[yeelight]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** PUT /api/yeelight/devices/:id — Body : { on?, brightness?, color? }. */
  app.put('/api/yeelight/devices/:id', async (req, res) => {
    try {
      const result = await setStripState(req.params.id, req.body ?? {});
      res.json(result);
    } catch (err) {
      const code = err instanceof YeelightUnavailableError ? 503 : 502;
      console.error('[yeelight]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** GET /api/yeelight/discover — SSDP puis scan TCP port 55443 (peut prendre ~10-20 s). */
  app.get('/api/yeelight/discover', async (_req, res) => {
    try {
      const result = await discoverStrips(4000);
      res.json(result);
    } catch (err) {
      console.error('[yeelight]', err.message);
      res.status(502).json({ error: err.message });
    }
  });

  /** GET /api/yeelight/probe?host=192.168.1.60 — teste une IP sans discovery. */
  app.get('/api/yeelight/probe', async (req, res) => {
    try {
      const status = await probeYeelightHost(String(req.query.host || ''));
      res.json(status);
    } catch (err) {
      const code = err instanceof YeelightUnavailableError ? 503 : 502;
      console.error('[yeelight]', err.message);
      res.status(code).json({ error: err.message });
    }
  });
}
