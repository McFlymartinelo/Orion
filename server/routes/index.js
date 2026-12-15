// Enregistrement de toutes les routes /api/* sur l'application Express.

import { broadcastStateMiddleware, registerEventsRoute } from '../events.js';
import { registerSensorsRoutes } from './sensors.js';
import { registerHueRoutes } from './hue.js';
import { registerTvRoutes } from './tv.js';
import { registerClimateRoutes } from './climate.js';
import { registerKasaRoutes } from './kasa.js';
import { registerEnergyRoutes } from './energy.js';
import { registerYeelightRoutes } from './yeelight.js';
import { registerAlexaRoutes } from './alexa.js';
import { registerMatterRoutes } from './matter.js';
import { registerZigbeeRoutes } from './zigbee.js';
import { registerSchedulesRoutes } from './schedules.js';
import { registerConfigRoutes } from './config.js';

/**
 * Branche le middleware SSE puis toutes les routes REST.
 * @param {import('express').Express} app
 */
export function registerRoutes(app) {
  // Après chaque mutation réussie, un événement SSE `state` est diffusé.
  app.use(broadcastStateMiddleware);
  registerEventsRoute(app);

  // Santé
  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  registerSensorsRoutes(app);
  registerHueRoutes(app);
  registerTvRoutes(app);
  registerClimateRoutes(app);
  registerKasaRoutes(app);
  registerEnergyRoutes(app);
  registerYeelightRoutes(app);
  registerAlexaRoutes(app);
  registerMatterRoutes(app);
  registerZigbeeRoutes(app);
  registerSchedulesRoutes(app);
  registerConfigRoutes(app);
}
