// Routes capteurs & services : Netatmo, météo, Vinora, notifications.

import { getCachedIndoorOutdoorTemperatures, getClimateHistory } from '../netatmoClient.js';
import { getWeatherForecast } from '../weatherClient.js';
import { getVinoraSummary, VinoraUnavailableError } from '../vinoraClient.js';
import { changerReglagesAlertes, getAlertes, getReglagesAlertes } from '../alertes.js';
import {
  checkAndDispatchNotifications,
  getEtatNotifications,
  getNotificationChannelInfo,
  reporterNotification,
  sendTestNotification,
} from '../notificationDispatcher.js';
import { seuilConso } from '../notificationsService.js';

const historyCache = new Map();
const HISTORY_CACHE_TTL_MS = 5 * 60_000;

export function registerSensorsRoutes(app) {
  app.get('/api/netatmo', async (_req, res) => {
    try {
      const data = await getCachedIndoorOutdoorTemperatures();
      res.json(data);
    } catch (err) {
      console.error('[netatmo]', err.message);
      res.status(502).json({ error: err.message });
    }
  });

  app.get('/api/netatmo/history', async (req, res) => {
    const range = typeof req.query.range === 'string' ? req.query.range : '24h';
    const metric = typeof req.query.metric === 'string' ? req.query.metric : 'indoorTemp';
    const cacheKey = `${range}:${metric}`;
    const now = Date.now();
    const cached = historyCache.get(cacheKey);

    if (cached && now - cached.fetchedAt < HISTORY_CACHE_TTL_MS) {
      return res.json(cached.payload);
    }

    try {
      const payload = await getClimateHistory(range, metric);
      historyCache.set(cacheKey, { payload, fetchedAt: now });
      res.json(payload);
    } catch (err) {
      console.error('[netatmo/history]', err.message);
      res.status(502).json({
        available: false,
        metric,
        range,
        unit: null,
        points: [],
        error: err.message,
      });
    }
  });

  /** GET /api/weather — prévisions horaires (Open-Meteo) à la position de la station. */
  app.get('/api/weather', async (_req, res) => {
    try {
      res.json(await getWeatherForecast());
    } catch (err) {
      console.error('[weather]', err.message);
      res.status(502).json({ available: false, error: err.message });
    }
  });

  /** GET /api/vinora/summary — nombre de bouteilles et de références dans la cave Vinora. */
  app.get('/api/vinora/summary', async (req, res) => {
    try {
      const summary = await getVinoraSummary({ force: req.query.refresh === '1' });
      res.json({ available: true, ...summary });
    } catch (err) {
      const status = err instanceof VinoraUnavailableError ? 503 : 502;
      console.error('[vinora]', err.message);
      res.status(status).json({ available: false, error: err.message });
    }
  });

  /** GET /api/notifications/journal — alertes du jour, telles que les écrans les montrent. */
  app.get('/api/notifications/journal', (_req, res) => {
    res.json(getEtatNotifications());
  });

  /** POST /api/notifications/rappel — Body : { id, minutes? } ; 30 min par défaut. */
  app.post('/api/notifications/rappel', (req, res) => {
    const { id, minutes = 30 } = req.body ?? {};
    if (typeof id !== 'string' || !(minutes >= 1 && minutes <= 1440)) {
      return res.status(400).json({ error: 'Rappel invalide.' });
    }
    if (!reporterNotification(id, minutes)) {
      return res.status(404).json({ error: 'Cette alerte est déjà terminée.' });
    }
    return res.json({ ok: true });
  });

  app.get('/api/notifications', async (_req, res) => {
    try {
      const payload = await getAlertes();
      res.json({ ...payload, channels: getNotificationChannelInfo() });
    } catch (err) {
      console.error('[notifications]', err.message);
      res.status(502).json({ available: false, items: [], error: err.message });
    }
  });

  /** GET /api/notifications/reglages — alertes voulues et canaux d'envoi (sans leurs adresses). */
  app.get('/api/notifications/reglages', (_req, res) => {
    res.json({
      reglages: getReglagesAlertes(),
      canaux: getNotificationChannelInfo(),
      seuilConso: seuilConso(),
    });
  });

  /** PUT /api/notifications/reglages — Body : { air?, panne?, clim?, conso?, nuit?, nuitDebut?, nuitFin? }. */
  app.put('/api/notifications/reglages', (req, res) => {
    try {
      const reglages = changerReglagesAlertes(req.body);
      res.json({ reglages, canaux: getNotificationChannelInfo() });
      // Les alertes d'une famille coupée quittent les écrans sans attendre une minute.
      checkAndDispatchNotifications().catch((err) => console.warn('[notify]', err.message));
    } catch (err) {
      console.error('[notifications/reglages]', err.message);
      res.status(500).json({ error: 'Réglages non enregistrés.' });
    }
  });

  /** POST /api/notifications/test — alerte de test sur les écrans et les canaux configurés. */
  app.post('/api/notifications/test', async (_req, res) => {
    try {
      const sansCanal = !getNotificationChannelInfo().length;
      const result = await sendTestNotification();
      res.json({ ok: sansCanal || result.ok, channels: result.channels });
    } catch (err) {
      console.error('[notifications/test]', err.message);
      res.status(502).json({ ok: false, error: err.message });
    }
  });
}
