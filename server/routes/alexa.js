// Routes Amazon Alexa (API non officielle).

import {
  getAlexaStatus,
  listEchoDevices,
  getMappedStatuses,
  setDeviceState as setAlexaDeviceState,
  AlexaUnavailableError,
} from '../alexaClient.js';

export function registerAlexaRoutes(app) {
  /** GET /api/alexa/status — session / URL d'auth proxy. */
  app.get('/api/alexa/status', (_req, res) => {
    res.json(getAlexaStatus());
  });

  /** GET /api/alexa/echoes — liste tous les Echo (noms + serials) pour le mapping .env. */
  app.get('/api/alexa/echoes', async (_req, res) => {
    try {
      const echoes = await listEchoDevices();
      res.json({ devices: echoes });
    } catch (err) {
      const code = err instanceof AlexaUnavailableError ? 503 : 502;
      console.error('[alexa]', err.message);
      res.status(code).json({ error: err.message, ...getAlexaStatus() });
    }
  });

  /** GET /api/alexa/devices — statuts des appareils mappés dans ALEXA_DEVICES. */
  app.get('/api/alexa/devices', async (_req, res) => {
    try {
      const devices = await getMappedStatuses();
      res.json(devices);
    } catch (err) {
      const code = err instanceof AlexaUnavailableError ? 503 : 502;
      console.error('[alexa]', err.message);
      res.status(code).json({ error: err.message, ...getAlexaStatus() });
    }
  });

  /**
   * PUT /api/alexa/devices/:id — Body : { volume?, on?, speak?, stop? }
   * on:false = Ne pas déranger ; speak = TTS ; stop = coupe la lecture.
   */
  app.put('/api/alexa/devices/:id', async (req, res) => {
    try {
      const result = await setAlexaDeviceState(req.params.id, req.body ?? {});
      res.json(result);
    } catch (err) {
      const code = err instanceof AlexaUnavailableError ? 503 : 502;
      console.error('[alexa]', err.message);
      res.status(code).json({ error: err.message });
    }
  });
}
