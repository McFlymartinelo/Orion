// Routes climatisation : Tuya Cloud (secours), Midea LAN (PortaSplit) et
// programme de chauffage serveur.

import {
  getDeviceStatus,
  getDeviceSpecification,
  getDeviceDetail,
  sendClimateCommands,
  TuyaUnavailableError,
} from '../tuyaClient.js';
import {
  getStatus as getMideaStatus,
  getDiagnostics as getMideaDiagnostics,
  sendControl as sendMideaControl,
  discoverMidea,
  isMideaConfigured,
  MideaUnavailableError,
} from '../mideaClient.js';
import {
  getClimateProgram,
  saveClimateProgram,
  setClimateProgramEnabled,
} from '../climateSchedule.js';

export function registerClimateRoutes(app) {
  // ── Tuya / Clim DrPrepare ──────────────────────────────────────────────────

  /** GET /api/tuya/status — état normalisé de la clim (on, temp, mode, fan). */
  app.get('/api/tuya/status', async (_req, res) => {
    try {
      const status = await getDeviceStatus();
      res.json(status);
    } catch (err) {
      const code = err instanceof TuyaUnavailableError ? 503 : 502;
      console.error('[tuya]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** GET /api/tuya/device — détail + specs DP (utile pour calibrer le mapping). */
  app.get('/api/tuya/device', async (_req, res) => {
    try {
      const [detail, specification] = await Promise.all([
        getDeviceDetail(),
        getDeviceSpecification().catch((e) => ({ error: e.message })),
      ]);
      res.json({ detail, specification });
    } catch (err) {
      const code = err instanceof TuyaUnavailableError ? 503 : 502;
      console.error('[tuya]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** PUT /api/tuya/control — Body : { on?, targetTemp?, mode?, fanSpeed? }. */
  app.put('/api/tuya/control', async (req, res) => {
    try {
      const result = await sendClimateCommands(req.body ?? {});
      res.json({ ok: true, result });
    } catch (err) {
      const code = err instanceof TuyaUnavailableError ? 503 : 502;
      console.error('[tuya]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  // ── Midea / Clim PortaSplit (LAN local) ───────────────────────────────────

  /** GET /api/midea/status — état normalisé de la clim (on, temp, mode, fan). */
  app.get('/api/midea/status', async (_req, res) => {
    try {
      const status = await getMideaStatus();
      res.json(status);
    } catch (err) {
      const code = err instanceof MideaUnavailableError ? 503 : 502;
      console.error('[midea]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** GET /api/midea/device — diagnostic : capacités, modes et vitesses supportés. */
  app.get('/api/midea/device', async (_req, res) => {
    try {
      const detail = await getMideaDiagnostics();
      res.json(detail);
    } catch (err) {
      const code = err instanceof MideaUnavailableError ? 503 : 502;
      console.error('[midea]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** GET /api/midea/discover — découverte LAN (utile pour retrouver l'IP). */
  app.get('/api/midea/discover', async (_req, res) => {
    try {
      const devices = await discoverMidea();
      res.json({ devices, configured: isMideaConfigured() });
    } catch (err) {
      const code = err instanceof MideaUnavailableError ? 503 : 502;
      console.error('[midea]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  /** PUT /api/midea/control — Body : { on?, targetTemp?, mode?, fanSpeed? }. */
  app.put('/api/midea/control', async (req, res) => {
    try {
      const status = await sendMideaControl(req.body ?? {});
      res.json({ ok: true, status });
    } catch (err) {
      const code = err instanceof MideaUnavailableError ? 503 : 502;
      console.error('[midea]', err.message);
      res.status(code).json({ error: err.message });
    }
  });

  // ── Programme de chauffage côté serveur ───────────────────────────────────
  // Il continue de tourner tablette éteinte : le serveur envoie directement les
  // commandes Midea aux heures prévues.

  /** GET /api/climate/schedule — programme actif, derniers passages. */
  app.get('/api/climate/schedule', (_req, res) => {
    res.json(getClimateProgram());
  });

  /** PUT /api/climate/schedule — Body : { enabled?, days?, events:[…] }. */
  app.put('/api/climate/schedule', (req, res) => {
    const events = req.body?.events;
    if (!Array.isArray(events) || events.length === 0) {
      return res.status(400).json({ error: 'Le programme doit contenir au moins un événement.' });
    }
    try {
      const program = saveClimateProgram(req.body);
      res.json(program);
    } catch (err) {
      console.error('[climate]', err.message);
      res.status(400).json({ error: err.message });
    }
  });

  /** POST /api/climate/schedule/enabled — Body : { enabled: boolean }. */
  app.post('/api/climate/schedule/enabled', (req, res) => {
    if (typeof req.body?.enabled !== 'boolean') {
      return res.status(400).json({ error: 'enabled doit être un booléen.' });
    }
    res.json(setClimateProgramEnabled(req.body.enabled));
  });
}
