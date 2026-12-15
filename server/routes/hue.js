// Routes Philips Hue (bridge local).

import {
  getLights,
  setLightState,
  pairBridge,
  listPersistentScenes,
  recallScene,
  getScenes,
  HueUnavailableError,
} from '../hueClient.js';

export function registerHueRoutes(app) {
  /** GET /api/hue/lights — liste tous les luminaires du bridge (utile pour récupérer les IDs). */
  app.get('/api/hue/lights', async (_req, res) => {
    try {
      const lights = await getLights();
      res.json(lights);
    } catch (err) {
      const status = err instanceof HueUnavailableError ? 503 : 502;
      console.error('[hue]', err.message);
      res.status(status).json({ error: err.message });
    }
  });

  /** PUT /api/hue/lights/:id — contrôle l'état d'un luminaire.
   *  Body : { on?, bri?, hue?, sat?, ct?, xy? } */
  app.put('/api/hue/lights/:id', async (req, res) => {
    try {
      const result = await setLightState(req.params.id, req.body);
      res.json(result);
    } catch (err) {
      const status = err instanceof HueUnavailableError ? 503 : 502;
      console.error('[hue]', err.message);
      res.status(status).json({ error: err.message });
    }
  });

  /** POST /api/hue/pair — appuyer sur le bouton du bridge AVANT d'appeler cette route.
   *  Renvoie { username } à copier dans HUE_API_KEY du .env. */
  app.post('/api/hue/pair', async (_req, res) => {
    try {
      const result = await pairBridge();
      res.json(result);
    } catch (err) {
      const status = err instanceof HueUnavailableError ? 503 : 502;
      console.error('[hue]', err.message);
      res.status(status).json({ error: err.message });
    }
  });

  /** GET /api/hue/scenes — scènes de l'app Hue (Relax, couleurs perso, etc.). */
  app.get('/api/hue/scenes', async (_req, res) => {
    try {
      const scenes = await listPersistentScenes();
      res.json({ scenes });
    } catch (err) {
      const status = err instanceof HueUnavailableError ? 503 : 502;
      console.error('[hue]', err.message);
      res.status(status).json({ error: err.message, scenes: [] });
    }
  });

  /** PUT /api/hue/scenes/:id — active une scène Hue, puis renvoie l'état des lampes. */
  app.put('/api/hue/scenes/:id', async (req, res) => {
    try {
      const sceneId = req.params.id;
      const scenes = await getScenes();
      const scene = scenes?.[sceneId];
      if (!scene) {
        return res.status(404).json({ error: 'Scène Hue introuvable' });
      }
      await recallScene(sceneId, scene.group || '0');
      const lights = await getLights();
      res.json({ ok: true, id: sceneId, lights });
    } catch (err) {
      const status = err instanceof HueUnavailableError ? 503 : 502;
      console.error('[hue]', err.message);
      res.status(status).json({ error: err.message });
    }
  });
}
