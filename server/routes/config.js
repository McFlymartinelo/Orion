// Routes de sauvegarde serveur de la configuration Orion.

import { clearStoredConfig, getStoredConfig, saveStoredConfig } from '../configStore.js';

export function registerConfigRoutes(app) {
  /** GET /api/config — dernier instantané sauvegardé (ou available:false). */
  app.get('/api/config', (_req, res) => {
    res.json(getStoredConfig());
  });

  /** PUT /api/config — Body : { config: { ... } }. */
  app.put('/api/config', (req, res) => {
    try {
      res.json(saveStoredConfig(req.body?.config));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  /** DELETE /api/config — efface la sauvegarde serveur. */
  app.delete('/api/config', (_req, res) => {
    res.json(clearStoredConfig());
  });
}
