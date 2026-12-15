// Routes Matter (contrôleur local : matterjs-server / python-matter-server).

import {
  getAllMatterStatuses,
  getMatterNodeStatus,
  getMatterNodes,
  getMatterStatus,
  setMatterState,
  commissionMatterDevice,
  openMatterPairingWindow,
  removeMatterNode,
  isMatterConfigured,
  MatterUnavailableError,
} from '../matterClient.js';

export function registerMatterRoutes(app) {
  /** GET /api/matter/status - configuration + état de la connexion WebSocket. */
  app.get('/api/matter/status', (_req, res) => {
    res.json(getMatterStatus());
  });

  /**
   * GET /api/matter/nodes - tous les nœuds vus par le serveur Matter.
   * Sert à remplir MATTER_DEVICES (id Orion : node_id).
   */
  app.get('/api/matter/nodes', async (_req, res) => {
    try {
      res.json(await getMatterNodes());
    } catch (err) {
      const code = err instanceof MatterUnavailableError ? 503 : 502;
      console.error('[matter]', err.message);
      res.status(code).json({
        error: err.message,
        hint: 'Lancez `npm run matter:server` (WebSocket ws://127.0.0.1:5580/ws)',
      });
    }
  });

  /**
   * POST /api/matter/commission - Body : { code, ssid?, password? }.
   * `code` = code du QR Sonoff ou code manuel à 11 chiffres.
   */
  app.post('/api/matter/commission', async (req, res) => {
    try {
      const result = await commissionMatterDevice(req.body ?? {});
      res.json(result);
    } catch (err) {
      const code = err instanceof MatterUnavailableError ? 503 : 502;
      console.error('[matter]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** GET /api/matter/devices - statut de tous les appareils listés dans MATTER_DEVICES. */
  app.get('/api/matter/devices', async (_req, res) => {
    try {
      if (!isMatterConfigured()) {
        return res.status(503).json({
          error: 'MATTER_DEVICES manquant dans .env (ex. matter-prise:12)',
        });
      }
      res.json(await getAllMatterStatuses());
    } catch (err) {
      const code = err instanceof MatterUnavailableError ? 503 : 502;
      console.error('[matter]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** GET /api/matter/devices/:id - statut d'un appareil (id Orion). */
  app.get('/api/matter/devices/:id', async (req, res) => {
    try {
      res.json(await getMatterNodeStatus(req.params.id));
    } catch (err) {
      const code = err instanceof MatterUnavailableError ? 503 : 502;
      console.error('[matter]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** PUT /api/matter/devices/:id - Body : { on?, brightness?, channel? }. */
  app.put('/api/matter/devices/:id', async (req, res) => {
    const body = req.body ?? {};
    if (typeof body.on !== 'boolean' && body.brightness == null) {
      return res.status(400).json({ error: 'Body attendu : { on: true|false } et/ou { brightness: 0-100 }' });
    }
    try {
      res.json(await setMatterState(req.params.id, body));
    } catch (err) {
      const code = err instanceof MatterUnavailableError ? 503 : 502;
      console.error('[matter]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /**
   * POST /api/matter/devices/:id/pairing-window - Body : { timeout? }.
   * Renvoie le code à saisir dans Alexa (Appareil → Autres assistants et applis
   * → Add Another) pour partager l'appareil en multi-admin.
   */
  app.post('/api/matter/devices/:id/pairing-window', async (req, res) => {
    try {
      res.json(await openMatterPairingWindow(req.params.id, Number(req.body?.timeout)));
    } catch (err) {
      const code = err instanceof MatterUnavailableError ? 503 : 502;
      console.error('[matter]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** DELETE /api/matter/devices/:id - retire l'appareil du fabric Orion. */
  app.delete('/api/matter/devices/:id', async (req, res) => {
    try {
      res.json(await removeMatterNode(req.params.id));
    } catch (err) {
      const code = err instanceof MatterUnavailableError ? 503 : 502;
      console.error('[matter]', err.message);
      res.status(code).json({ error: err.message });
    }
  });
}
