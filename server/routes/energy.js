// Routes et collecteur de l'historique de puissance mesurée.
// La somme des prises est relevée côté serveur : la courbe continue de se
// remplir même si aucun navigateur n'est ouvert (et l'historique survit aux
// rebuilds Docker grâce au volume ORION_DATA_DIR).

import {
  addSample as addEnergySample,
  getSamples as getEnergySamples,
  getMeta as getEnergyMeta,
  HISTORY_MS as ENERGY_HISTORY_MS,
  SAMPLE_INTERVAL_MS as ENERGY_SAMPLE_INTERVAL_MS,
} from '../energyHistory.js';
import { getAllPlugStatuses, isKasaConfigured } from '../kasaClient.js';
import { getAllMatterStatuses, isMatterConfigured } from '../matterClient.js';
import { recordMatterCounters } from '../matterHistory.js';

let energyCollecting = false;
let energyTimer = null;

/**
 * Enregistre un relevé à partir de statuts Kasa / Matter déjà récupérés.
 * La puissance de chaque prise joignable est conservée en plus du total ;
 * une prise hors ligne est simplement absente du relevé.
 */
export function recordEnergyFromStatuses(statuses) {
  const measured = (statuses ?? []).filter(
    (s) => s && !s.error && (s.hasEmeter ?? s.hasMeter)
  );
  if (!measured.length) return null; // aucune prise joignable : surtout pas un faux 0 W
  const plugs = {};
  let watts = 0;
  for (const status of measured) {
    const value = status.on ? Number(status.watts) || 0 : 0;
    watts += value;
    if (status.id) plugs[status.id] = Math.round(value * 10) / 10;
  }
  addEnergySample(Date.now(), watts, plugs);
  return watts;
}

async function collectEnergySample() {
  if (energyCollecting) return;
  if (!isKasaConfigured() && !isMatterConfigured()) return;
  // Un client vient peut-être de relever les prises : on ne double pas l'appel.
  const { lastSample } = getEnergyMeta();
  if (lastSample && Date.now() - lastSample < ENERGY_SAMPLE_INTERVAL_MS * 0.7) return;
  energyCollecting = true;
  try {
    const [kasa, matter] = await Promise.all([
      isKasaConfigured() ? getAllPlugStatuses().catch(() => []) : [],
      isMatterConfigured() ? getAllMatterStatuses().catch(() => []) : [],
    ]);
    recordMatterCounters(matter);
    recordEnergyFromStatuses([...kasa, ...matter]);
  } catch (err) {
    console.warn('[energy] relevé ignoré :', err.message);
  } finally {
    energyCollecting = false;
  }
}

export function startEnergyCollector() {
  if ((!isKasaConfigured() && !isMatterConfigured()) || energyTimer) return;
  collectEnergySample();
  energyTimer = setInterval(collectEnergySample, ENERGY_SAMPLE_INTERVAL_MS);
  energyTimer.unref?.();
}

export function registerEnergyRoutes(app) {
  /** GET /api/energy/samples?since=<ms> — relevés de puissance (24 h par défaut). */
  app.get('/api/energy/samples', (req, res) => {
    const since = req.query.since != null ? Number(req.query.since) : undefined;
    res.json({
      available: true,
      sampling: isKasaConfigured() || isMatterConfigured(),
      historyMs: ENERGY_HISTORY_MS,
      intervalMs: ENERGY_SAMPLE_INTERVAL_MS,
      now: Date.now(),
      ...getEnergyMeta(),
      samples: getEnergySamples(since),
    });
  });
}
