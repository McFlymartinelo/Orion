// Serveur Express proxy : Netatmo + Hue + Midea + Tuya + Kasa + Yeelight + Alexa.
// Les clés API restent côté serveur, le frontend n'appelle que /api/*.

import 'dotenv/config';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { getCachedIndoorOutdoorTemperatures, getClimateHistory } from './netatmoClient.js';
import { getWeatherForecast } from './weatherClient.js';
import { getOrionNotifications } from './notificationsService.js';
import {
  getLights,
  setLightState,
  pairBridge,
  listPersistentScenes,
  recallScene,
  getScenes,
  HueUnavailableError,
} from './hueClient.js';
import {
  getDeviceStatus,
  getDeviceSpecification,
  getDeviceDetail,
  sendClimateCommands,
  isTuyaConfigured,
  TuyaUnavailableError,
} from './tuyaClient.js';
import {
  getStatus as getMideaStatus,
  getDiagnostics as getMideaDiagnostics,
  sendControl as sendMideaControl,
  discoverMidea,
  isMideaConfigured,
  MideaUnavailableError,
} from './mideaClient.js';
import {
  flushClimateSchedule,
  getClimateProgram,
  saveClimateProgram,
  setClimateProgramEnabled,
  startClimateScheduler,
} from './climateSchedule.js';
import {
  getPlugStatus,
  getAllPlugStatuses,
  getPlugHistory,
  getAllPlugHistories,
  setPlugPower,
  discoverPlugs,
  probeHost,
  isKasaConfigured,
  KasaUnavailableError,
} from './kasaClient.js';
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
} from './matterClient.js';
import {
  getAllZigbeeStatuses,
  getZigbeeDeviceStatus,
  getZigbeeStatus,
  setZigbeeState,
  setZigbeeExternalTemperature,
  isZigbeeConfigured,
  ZigbeeUnavailableError,
} from './zigbeeClient.js';
import {
  addSample as addEnergySample,
  getSamples as getEnergySamples,
  getMeta as getEnergyMeta,
  flush as flushEnergyHistory,
  HISTORY_MS as ENERGY_HISTORY_MS,
  SAMPLE_INTERVAL_MS as ENERGY_SAMPLE_INTERVAL_MS,
} from './energyHistory.js';
import {
  getStripStatus,
  getAllStripStatuses,
  setStripState,
  discoverStrips,
  probeHost as probeYeelightHost,
  isYeelightConfigured,
  YeelightUnavailableError,
} from './yeelightClient.js';
import {
  ensureAlexa,
  getAlexaStatus,
  listEchoDevices,
  getMappedStatuses,
  setDeviceState as setAlexaDeviceState,
  isAlexaConfigured,
  AlexaUnavailableError,
} from './alexaClient.js';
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
} from './philipsTvClient.js';

const app = express();
app.use(express.json());
const PORT = Number(process.env.PORT || process.env.NETATMO_PROXY_PORT || 4000);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.resolve(__dirname, '../dist');

// Le cache mémoire (60 s) est porté par netatmoClient afin que /api/netatmo et
// /api/notifications partagent la même lecture et n'appellent Netatmo qu'une
// fois par minute.
const historyCache = new Map();
const HISTORY_CACHE_TTL_MS = 5 * 60_000;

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

app.get('/api/notifications', async (_req, res) => {
  try {
    const payload = await getOrionNotifications();
    res.json(payload);
  } catch (err) {
    console.error('[notifications]', err.message);
    res.status(502).json({ available: false, items: [], error: err.message });
  }
});

// ── Philips Hue ─────────────────────────────────────────────────────────────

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

// ── Philips TV (jointSPACE local) ───────────────────────────────────────────

const tvErrorStatus = (err) => (err instanceof PhilipsTvUnavailableError ? 503 : 502);

// Appairage en deux temps (demande → PIN → validation). L'état reste en mémoire
// côté serveur : le auth_key n'est jamais exposé au navigateur.
let pendingTvPairing = null;
let pendingTvPairingAt = 0;
const TV_PAIRING_TTL_MS = 2 * 60 * 1000;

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

// ── Tuya / Clim DrPrepare ────────────────────────────────────────────────────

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

// ── Midea / Clim PortaSplit (LAN local) ─────────────────────────────────────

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

// ── Programme de chauffage côté serveur ─────────────────────────────────────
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

// ── TP-Link Kasa (prises locales) ────────────────────────────────────────────

/** GET /api/kasa/devices — statut de toutes les prises listées dans KASA_DEVICES. */
app.get('/api/kasa/devices', async (_req, res) => {
  try {
    if (!isKasaConfigured()) {
      return res.status(503).json({
        error: 'KASA_DEVICES manquant dans .env (ex. tplink-verres:192.168.1.50)',
      });
    }
    const devices = await getAllPlugStatuses();
    recordEnergyFromStatuses(devices);
    res.json(devices);
  } catch (err) {
    const code = err instanceof KasaUnavailableError ? 503 : 502;
    console.error('[kasa]', err.message);
    res.status(code).json({ error: err.message });
  }
});

/** GET /api/kasa/devices/:id — statut d'une prise (id Orion, ex. tplink-verres). */
app.get('/api/kasa/devices/:id', async (req, res) => {
  try {
    const status = await getPlugStatus(req.params.id);
    res.json(status);
  } catch (err) {
    const code = err instanceof KasaUnavailableError ? 503 : 502;
    console.error('[kasa]', err.message);
    res.status(code).json({ error: err.message });
  }
});

/** GET /api/kasa/history — historique jour/mois agrégé de toutes les prises. */
app.get('/api/kasa/history', async (req, res) => {
  try {
    const year = req.query.year ? Number(req.query.year) : undefined;
    const month = req.query.month ? Number(req.query.month) : undefined;
    const history = await getAllPlugHistories({ year, month });
    res.json(history);
  } catch (err) {
    const code = err instanceof KasaUnavailableError ? 503 : 502;
    console.error('[kasa]', err.message);
    res.status(code).json({ error: err.message });
  }
});

/** GET /api/kasa/devices/:id/history — historique jour/mois stocké par la prise. */
app.get('/api/kasa/devices/:id/history', async (req, res) => {
  try {
    const year = req.query.year ? Number(req.query.year) : undefined;
    const month = req.query.month ? Number(req.query.month) : undefined;
    const history = await getPlugHistory(req.params.id, { year, month });
    res.json(history);
  } catch (err) {
    const code = err instanceof KasaUnavailableError ? 503 : 502;
    console.error('[kasa]', err.message);
    res.status(code).json({ error: err.message });
  }
});

/** PUT /api/kasa/devices/:id — Body : { on: boolean }. */
app.put('/api/kasa/devices/:id', async (req, res) => {
  try {
    if (typeof req.body?.on !== 'boolean') {
      return res.status(400).json({ error: 'Body attendu : { on: true|false }' });
    }
    const result = await setPlugPower(req.params.id, req.body.on);
    res.json(result);
  } catch (err) {
    const code = err instanceof KasaUnavailableError ? 503 : 502;
    console.error('[kasa]', err.message);
    res.status(code).json({ error: err.message });
  }
});

/**
 * GET /api/kasa/discover — scan UDP ~8 s sur les broadcasts LAN (ex. 192.168.1.255).
 * Renvoie { devices, broadcastsTried, hint }.
 */
app.get('/api/kasa/discover', async (_req, res) => {
  try {
    const result = await discoverPlugs(8000);
    res.json(result);
  } catch (err) {
    console.error('[kasa]', err.message);
    res.status(502).json({ error: err.message });
  }
});

/** GET /api/kasa/probe?host=192.168.1.50 — teste une IP sans discovery. */
app.get('/api/kasa/probe', async (req, res) => {
  try {
    const status = await probeHost(String(req.query.host || ''));
    res.json(status);
  } catch (err) {
    const code = err instanceof KasaUnavailableError ? 503 : 502;
    console.error('[kasa]', err.message);
    res.status(code).json({ error: err.message });
  }
});

// ── Historique de puissance mesurée ──────────────────────────────────────────
// La somme des prises est relevée côté serveur : la courbe continue de se
// remplir même si aucun navigateur n'est ouvert (et l'historique survit aux
// rebuilds Docker grâce au volume ORION_DATA_DIR).

let energyCollecting = false;

/** Enregistre un relevé à partir de statuts Kasa déjà récupérés. */
function recordEnergyFromStatuses(statuses) {
  const measured = (statuses ?? []).filter(
    (s) => s && !s.error && (s.hasEmeter ?? s.hasMeter)
  );
  if (!measured.length) return null; // aucune prise joignable : surtout pas un faux 0 W
  const watts = measured.reduce((sum, s) => sum + (s.on ? s.watts || 0 : 0), 0);
  addEnergySample(Date.now(), watts);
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
    recordEnergyFromStatuses([...kasa, ...matter]);
  } catch (err) {
    console.warn('[energy] relevé ignoré :', err.message);
  } finally {
    energyCollecting = false;
  }
}

let energyTimer = null;
function startEnergyCollector() {
  if ((!isKasaConfigured() && !isMatterConfigured()) || energyTimer) return;
  collectEnergySample();
  energyTimer = setInterval(collectEnergySample, ENERGY_SAMPLE_INTERVAL_MS);
  energyTimer.unref?.();
}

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

// ── Yeelight (rubans LED LAN) ────────────────────────────────────────────────

/** GET /api/yeelight/devices — statut de tous les rubans listés dans YEELIGHT_DEVICES. */
app.get('/api/yeelight/devices', async (_req, res) => {
  try {
    if (!isYeelightConfigured()) {
      return res.status(503).json({
        error: 'YEELIGHT_DEVICES manquant dans .env (ex. yeelight-tv:192.168.1.60)',
      });
    }
    const devices = await getAllStripStatuses();
    res.json(devices);
  } catch (err) {
    const code = err instanceof YeelightUnavailableError ? 503 : 502;
    console.error('[yeelight]', err.message);
    res.status(code).json({ error: err.message });
  }
});

/** GET /api/yeelight/devices/:id — statut d'un ruban (id Orion). */
app.get('/api/yeelight/devices/:id', async (req, res) => {
  try {
    const status = await getStripStatus(req.params.id);
    res.json(status);
  } catch (err) {
    const code = err instanceof YeelightUnavailableError ? 503 : 502;
    console.error('[yeelight]', err.message);
    res.status(code).json({ error: err.message });
  }
});

/** PUT /api/yeelight/devices/:id — Body : { on?, brightness?, color? }. */
app.put('/api/yeelight/devices/:id', async (req, res) => {
  try {
    const result = await setStripState(req.params.id, req.body ?? {});
    res.json(result);
  } catch (err) {
    const code = err instanceof YeelightUnavailableError ? 503 : 502;
    console.error('[yeelight]', err.message);
    res.status(code).json({ error: err.message });
  }
});

/** GET /api/yeelight/discover — SSDP puis scan TCP port 55443 (peut prendre ~10-20 s). */
app.get('/api/yeelight/discover', async (_req, res) => {
  try {
    const result = await discoverStrips(4000);
    res.json(result);
  } catch (err) {
    console.error('[yeelight]', err.message);
    res.status(502).json({ error: err.message });
  }
});

/** GET /api/yeelight/probe?host=192.168.1.60 — teste une IP sans discovery. */
app.get('/api/yeelight/probe', async (req, res) => {
  try {
    const status = await probeYeelightHost(String(req.query.host || ''));
    res.json(status);
  } catch (err) {
    const code = err instanceof YeelightUnavailableError ? 503 : 502;
    console.error('[yeelight]', err.message);
    res.status(code).json({ error: err.message });
  }
});

// ── Amazon Alexa (API non officielle) ────────────────────────────────────────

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

// ── Matter (contrôleur local : matterjs-server / python-matter-server) ──────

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

// ── Zigbee (têtes thermostatiques via Zigbee2MQTT) ───────────────────────────

/** GET /api/zigbee/status - configuration MQTT + état du pont Zigbee2MQTT. */
app.get('/api/zigbee/status', (_req, res) => {
  res.json(getZigbeeStatus());
});

/** GET /api/zigbee/devices - statut de toutes les têtes listées dans ZIGBEE_DEVICES. */
app.get('/api/zigbee/devices', async (_req, res) => {
  try {
    if (!isZigbeeConfigured()) {
      return res.status(503).json({
        error: 'ZIGBEE_DEVICES manquant dans .env (ex. trv-chambre1:trv_chambre1)',
      });
    }
    res.json(await getAllZigbeeStatuses());
  } catch (err) {
    const code = err instanceof ZigbeeUnavailableError ? 503 : 502;
    console.error('[zigbee]', err.message);
    res.status(code).json({ error: err.message });
  }
});

/** GET /api/zigbee/devices/:id - statut d'une tête (id Orion). */
app.get('/api/zigbee/devices/:id', async (req, res) => {
  try {
    res.json(await getZigbeeDeviceStatus(req.params.id));
  } catch (err) {
    const code = err instanceof ZigbeeUnavailableError ? 503 : 502;
    console.error('[zigbee]', err.message);
    res.status(code).json({ error: err.message });
  }
});

/**
 * PUT /api/zigbee/devices/:id - Body :
 * { on?, mode?, targetTemp?, childLock?, openWindow?, externalTemp?, temperatureSource? }
 */
app.put('/api/zigbee/devices/:id', async (req, res) => {
  const body = req.body ?? {};
  if (!Object.keys(body).length) {
    return res.status(400).json({
      error: 'Body attendu : { on } | { targetTemp } | { mode } | { childLock } …',
    });
  }
  try {
    res.json(await setZigbeeState(req.params.id, body));
  } catch (err) {
    const code = err instanceof ZigbeeUnavailableError ? 503 : 502;
    console.error('[zigbee]', err.message);
    res.status(code).json({ error: err.message });
  }
});

/**
 * PUT /api/zigbee/devices/:id/external-temperature - Body : { temperature, setSource? }.
 * Pousse la température d'un capteur de pièce (Netatmo…) dans la valve.
 */
app.put('/api/zigbee/devices/:id/external-temperature', async (req, res) => {
  const temperature = Number(req.body?.temperature);
  if (!Number.isFinite(temperature)) {
    return res.status(400).json({ error: 'Body attendu : { temperature: 19.5 }' });
  }
  try {
    res.json(
      await setZigbeeExternalTemperature(req.params.id, temperature, {
        setSource: req.body?.setSource !== false,
      })
    );
  } catch (err) {
    const code = err instanceof ZigbeeUnavailableError ? 503 : 502;
    console.error('[zigbee]', err.message);
    res.status(code).json({ error: err.message });
  }
});

// ── Santé ────────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// L'historique de puissance est écrit de façon groupée : on force un flush
// quand Docker arrête le conteneur (rebuild, `docker compose down`…).
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    flushEnergyHistory();
    flushClimateSchedule();
    process.exit(0);
  });
}

// En production (Docker / npm run build), Express sert le frontend Vite.
if (existsSync(distPath)) {
  app.use(express.static(distPath, { index: false }));
  app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[orion-server] À l'écoute sur http://0.0.0.0:${PORT}`);
  startEnergyCollector();
  startClimateScheduler();
  if (existsSync(distPath)) {
    console.log(`[orion-server] Frontend servi depuis ${distPath}`);
  }
  if (!process.env.HUE_BRIDGE_IP || !process.env.HUE_API_KEY) {
    console.warn('[hue] HUE_BRIDGE_IP ou HUE_API_KEY manquant dans .env — Hue désactivé');
  }
  if (!isTuyaConfigured()) {
    console.warn(
      '[tuya] TUYA_ACCESS_ID / TUYA_ACCESS_SECRET / TUYA_DEVICE_ID manquants — clim DrPrepare simulée'
    );
  }
  if (!isMideaConfigured()) {
    console.warn(
      '[midea] Aucun token/key PortaSplit — lance `npm run midea:auth` (ou renseigne MIDEA_TOKEN / MIDEA_KEY)'
    );
  }
  if (!isKasaConfigured()) {
    console.warn(
      '[kasa] KASA_DEVICES manquant — prises TP-Link simulées (ex. tplink-verres:192.168.1.50)'
    );
  }
  if (!isYeelightConfigured()) {
    console.warn(
      '[yeelight] YEELIGHT_DEVICES manquant — rubans simulés (ex. yeelight-tv:192.168.1.60)'
    );
  }
  if (!isMatterConfigured()) {
    console.warn(
      '[matter] MATTER_DEVICES manquant — appareils Matter simulés (ex. matter-prise:12, lance `npm run matter:server`)'
    );
  }
  if (!isZigbeeConfigured()) {
    console.warn(
      '[zigbee] ZIGBEE_DEVICES manquant — têtes thermostatiques simulées (ex. trv-chambre1:trv_chambre1, MQTT_URL vers Zigbee2MQTT)'
    );
  }
  if (!isAlexaConfigured()) {
    console.warn(
      '[alexa] Pas de cookie / ALEXA_DEVICES — lance npm run alexa:auth puis mappe les serials'
    );
  } else {
    ensureAlexa().catch(() => {});
  }
  if (!isPhilipsTvConfigured()) {
    console.warn(
      '[tv] TV Philips non appairée — lance `npm run tv:auth` (TV allumée) pour saisir le PIN'
    );
  }
});
