// Serveur Express Orion : point d'entrée. Les routes /api/* sont enregistrées
// par `routes/index.js`, les intégrations vivent dans leurs modules dédiés.
// Les clés API restent côté serveur, le frontend n'appelle que /api/*.

import 'dotenv/config';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { registerRoutes } from './routes/index.js';
import { startEnergyCollector } from './routes/energy.js';
import { flush as flushEnergyHistory } from './energyHistory.js';
import { flush as flushRoomClimateHistory } from './roomClimateHistory.js';
import { startRoomClimateCollector } from './routes/zigbee.js';
import { flushClimateSchedule, startClimateScheduler } from './climateSchedule.js';
import { flushSchedules, startScheduleScheduler } from './schedules.js';
import { startNotificationWatcher } from './notificationDispatcher.js';
import { getVinoraBaseUrl, isVinoraConfigured } from './vinoraClient.js';
import { isTuyaConfigured } from './tuyaClient.js';
import { isMideaConfigured } from './mideaClient.js';
import { isKasaConfigured } from './kasaClient.js';
import { isYeelightConfigured } from './yeelightClient.js';
import { isMatterConfigured } from './matterClient.js';
import { isZigbeeConfigured } from './zigbeeClient.js';
import { ensureAlexa, isAlexaConfigured } from './alexaClient.js';
import { isPhilipsTvConfigured } from './philipsTvClient.js';

const app = express();
app.use(express.json({ limit: '1mb' }));
const PORT = Number(process.env.PORT || process.env.NETATMO_PROXY_PORT || 4000);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.resolve(__dirname, '../dist');

registerRoutes(app);

// L'historique de puissance et les programmations sont écrits de façon groupée :
// on force un flush quand Docker arrête le conteneur (rebuild, `docker compose down`…).
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    flushEnergyHistory();
    flushRoomClimateHistory();
    flushClimateSchedule();
    flushSchedules();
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
  startRoomClimateCollector();
  startClimateScheduler();
  startScheduleScheduler();
  startNotificationWatcher();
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
      '[zigbee] ZIGBEE_DEVICES / ZIGBEE_SENSORS manquant — têtes et capteurs Zigbee simulés (ex. ZIGBEE_SENSORS=sejour:capteur_sejour, MQTT_URL vers Zigbee2MQTT)'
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
  if (!isVinoraConfigured()) {
    console.warn(
      '[vinora] VINORA_API_URL / VINORA_API_TOKEN manquants — compteur de bouteilles indisponible'
    );
  } else {
    console.log(`[vinora] Pont configuré : ${getVinoraBaseUrl()}`);
  }
});
