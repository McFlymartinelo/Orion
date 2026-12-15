// Routes TV Philips (jointSPACE local) + appairage PIN.

import {
  getStatus as getTvStatus,
  setPower as setTvPower,
  setVolume as setTvVolume,
  setSource as setTvSource,
  setAmbilight as setTvAmbilight,
  sendKey as sendTvKey,
  sendText as sendTvText,
  browse as browseTv,
  listSources as listTvSources,
  pairRequest as requestTvPairing,
  pairGrant as grantTvPairing,
  isPhilipsTvConfigured,
  PhilipsTvUnavailableError,
} from '../philipsTvClient.js';

const tvErrorStatus = (err) => (err instanceof PhilipsTvUnavailableError ? 503 : 502);

// Appairage en deux temps (demande → PIN → validation). L'état reste en mémoire
// côté serveur : le auth_key n'est jamais exposé au navigateur.
let pendingTvPairing = null;
let pendingTvPairingAt = 0;
const TV_PAIRING_TTL_MS = 2 * 60 * 1000;

export function registerTvRoutes(app) {
  /** POST /api/tv/pair/request — affiche le PIN sur la TV. */
  app.post('/api/tv/pair/request', async (_req, res) => {
    try {
      pendingTvPairing = await requestTvPairing({
        deviceName: 'Orion',
        appId: 'orion',
        appName: 'Orion',
      });
      pendingTvPairingAt = Date.now();
      res.json({ ok: true, host: pendingTvPairing.host });
    } catch (err) {
      console.error('[tv]', err.message);
      res.status(tvErrorStatus(err)).json({ error: err.message, errorId: err.errorId ?? null });
    }
  });

  /** POST /api/tv/pair/grant — Body : { pin }. */
  app.post('/api/tv/pair/grant', async (req, res) => {
    const pin = String(req.body?.pin ?? '').trim();
    if (!pendingTvPairing) {
      return res.status(409).json({ error: 'Aucune demande d’appairage en cours.' });
    }
    if (Date.now() - pendingTvPairingAt > TV_PAIRING_TTL_MS) {
      pendingTvPairing = null;
      return res.status(410).json({ error: 'La demande a expiré — relance l’appairage.' });
    }
    try {
      await grantTvPairing(pendingTvPairing, pin);
      pendingTvPairing = null;
      res.json({ ok: true });
    } catch (err) {
      console.error('[tv]', err.message);
      // Un PIN invalide laisse la demande ouverte pour réessayer.
      res.status(400).json({ error: err.message, errorId: err.errorId ?? null });
    }
  });

  /** DELETE /api/tv/pair — annule une demande en cours. */
  app.delete('/api/tv/pair', (_req, res) => {
    pendingTvPairing = null;
    res.json({ ok: true });
  });

  /** GET /api/tv/status — état normalisé (veille, volume, source, Ambilight). */
  app.get('/api/tv/status', async (_req, res) => {
    try {
      res.json(await getTvStatus());
    } catch (err) {
      console.error('[tv]', err.message);
      res.status(tvErrorStatus(err)).json({
        available: false,
        paired: isPhilipsTvConfigured(),
        error: err.message,
      });
    }
  });

  /** GET /api/tv/sources — entrées proposées (TV, HDMI 1-4). */
  app.get('/api/tv/sources', (_req, res) => {
    res.json({ sources: listTvSources() });
  });

  /** POST /api/tv/key — Body : { key: "CursorUp" | "Confirm" | … }. */
  app.post('/api/tv/key', async (req, res) => {
    try {
      await sendTvKey(req.body?.key);
      res.json({ ok: true });
    } catch (err) {
      console.error('[tv]', err.message);
      res.status(tvErrorStatus(err)).json({ error: err.message });
    }
  });

  /** POST /api/tv/text — saisie de texte dans le champ actif. */
  app.post('/api/tv/text', async (req, res) => {
    try {
      await sendTvText(req.body?.text);
      res.json({ ok: true });
    } catch (err) {
      console.error('[tv]', err.message);
      res.status(tvErrorStatus(err)).json({ error: err.message });
    }
  });

  /** PUT /api/tv/power — Body : { on: true|false }. */
  app.put('/api/tv/power', async (req, res) => {
    try {
      const result = await setTvPower(Boolean(req.body?.on));
      res.json({ ok: true, ...result });
    } catch (err) {
      console.error('[tv]', err.message);
      res.status(tvErrorStatus(err)).json({ error: err.message });
    }
  });

  /** PUT /api/tv/volume — Body : { level?: number, muted?: boolean }. */
  app.put('/api/tv/volume', async (req, res) => {
    try {
      await setTvVolume(req.body ?? {});
      res.json({ ok: true });
    } catch (err) {
      console.error('[tv]', err.message);
      res.status(tvErrorStatus(err)).json({ error: err.message });
    }
  });

  /** PUT /api/tv/source — Body : { source: "tv" | "hdmi-1" … }. */
  app.put('/api/tv/source', async (req, res) => {
    try {
      await setTvSource(req.body?.source);
      res.json({ ok: true });
    } catch (err) {
      console.error('[tv]', err.message);
      res.status(tvErrorStatus(err)).json({ error: err.message });
    }
  });

  /** PUT /api/tv/ambilight — Body : { power?, mode?, color?: {r,g,b} }. */
  app.put('/api/tv/ambilight', async (req, res) => {
    try {
      const result = await setTvAmbilight(req.body ?? {});
      res.json({ ok: true, result });
    } catch (err) {
      console.error('[tv]', err.message);
      res.status(tvErrorStatus(err)).json({ error: err.message });
    }
  });

  /** POST /api/tv/browse — Body : { url } (navigateur de la TV). */
  app.post('/api/tv/browse', async (req, res) => {
    try {
      await browseTv(req.body?.url);
      res.json({ ok: true });
    } catch (err) {
      console.error('[tv]', err.message);
      res.status(tvErrorStatus(err)).json({ error: err.message });
    }
  });
}
