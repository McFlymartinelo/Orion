// Routes des programmations générales exécutées côté serveur.

import { getServerSchedules, saveServerSchedules } from '../schedules.js';

export function registerSchedulesRoutes(app) {
  /** GET /api/schedules — liste des programmations connues du serveur. */
  app.get('/api/schedules', (_req, res) => {
    res.json(getServerSchedules());
  });

  /**
   * PUT /api/schedules — remplace la liste complète.
   * Body : { schedules: [...] } ou directement le tableau.
   */
  app.put('/api/schedules', (req, res) => {
    const raw = Array.isArray(req.body) ? req.body : req.body?.schedules;
    if (!Array.isArray(raw)) {
      return res.status(400).json({ error: 'Body attendu : { schedules: [...] }' });
    }
    try {
      res.json(saveServerSchedules(raw));
    } catch (err) {
      console.error('[schedules]', err.message);
      res.status(400).json({ error: err.message });
    }
  });
}
