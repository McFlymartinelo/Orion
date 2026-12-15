// Envoi des alertes Orion vers l'extérieur (ntfy, webhook Discord/Slack/générique)
// même quand personne n'est devant la tablette. Vérifie les alertes toutes les
// minutes avec anti-spam et persiste les derniers envois.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getOrionNotifications } from './notificationsService.js';
import {
  buildChannelRequest,
  configuredChannels,
  notificationKey,
  pruneSentState,
  selectNotificationsToSend,
} from './notificationCore.js';
import { broadcast } from './events.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ORION_DATA_DIR || __dirname;
export const NOTIFICATIONS_STATE_PATH = path.join(dataDir, '.notifications-state.json');
const CHECK_INTERVAL_MS = 60_000;

let state = load();
let timer = null;
let checking = false;
let lastSignature = null;

function load() {
  if (!existsSync(NOTIFICATIONS_STATE_PATH)) return { sent: {} };
  try {
    const raw = JSON.parse(readFileSync(NOTIFICATIONS_STATE_PATH, 'utf-8'));
    return { sent: raw?.sent && typeof raw.sent === 'object' ? raw.sent : {} };
  } catch {
    return { sent: {} };
  }
}

function persist() {
  try {
    mkdirSync(dataDir, { recursive: true });
    const tmp = `${NOTIFICATIONS_STATE_PATH}.tmp`;
    writeFileSync(tmp, JSON.stringify(state), 'utf-8');
    renameSync(tmp, NOTIFICATIONS_STATE_PATH);
  } catch (err) {
    console.warn('[notify] écriture de l’état impossible :', err.message);
  }
}

async function postWithTimeout(url, { headers, body }, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: 'POST', headers, body, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return true;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Envoie une alerte sur tous les canaux configurés.
 * @param {Object} item
 * @returns {Promise<{ok: boolean, channels: Record<string, boolean|string>}>}
 */
export async function dispatchNotification(item) {
  const channels = configuredChannels();
  const results = {};
  let ok = false;
  for (const channel of channels) {
    const req = buildChannelRequest(channel, item);
    if (!req) continue;
    try {
      await postWithTimeout(req.url, req);
      results[channel] = true;
      ok = true;
    } catch (err) {
      results[channel] = err?.message ?? 'erreur';
      console.warn(`[notify] ${channel} : ${results[channel]}`);
    }
  }
  return { ok, channels: results };
}

/** Infos publiques sur les canaux (sans exposer les URL secrètes). */
export function getNotificationChannelInfo() {
  return configuredChannels();
}

/**
 * Vérifie les alertes courantes et envoie celles qui sont nouvelles ou dont le
 * délai de refroidissement est écoulé.
 */
export async function checkAndDispatchNotifications() {
  if (checking) return { dispatched: [] };
  checking = true;
  try {
    const payload = await getOrionNotifications();
    const items = Array.isArray(payload?.items) ? payload.items : [];
    const signature = JSON.stringify(items.map((item) => [notificationKey(item), item.message]));
    if (signature !== lastSignature) {
      lastSignature = signature;
      broadcast('notifications', { ...payload, channels: configuredChannels() });
    }

    const due = selectNotificationsToSend(items, state.sent, Date.now());
    const dispatched = [];
    for (const item of due) {
      const result = await dispatchNotification(item);
      if (!result.ok) continue;
      const key = notificationKey(item);
      state.sent = { ...state.sent, [key]: { at: Date.now(), severity: item.severity ?? 'info' } };
      dispatched.push(key);
    }
    if (dispatched.length) {
      state.sent = pruneSentState(state.sent);
      persist();
      console.log(
        `[notify] ${dispatched.length} alerte(s) envoyée(s) : ${dispatched.join(', ')}`
      );
    }
    return { dispatched };
  } finally {
    checking = false;
  }
}

/** Envoie une alerte de test sur les canaux configurés. */
export async function sendTestNotification() {
  const item = {
    id: `test-${Date.now()}`,
    type: 'system',
    severity: 'info',
    title: 'Test Orion',
    message: 'Les notifications hors écran fonctionnent.',
    at: new Date().toISOString(),
  };
  return dispatchNotification(item);
}

/** Démarre la surveillance périodique (uniquement si un canal est configuré). */
export function startNotificationWatcher() {
  if (timer) return;
  if (!configuredChannels().length) {
    console.log('[notify] Aucun canal configuré (NOTIFY_NTFY_URL / NOTIFY_WEBHOOK_URL)');
    return;
  }
  checkAndDispatchNotifications().catch((err) => console.warn('[notify]', err.message));
  timer = setInterval(() => {
    checkAndDispatchNotifications().catch((err) => console.warn('[notify]', err.message));
  }, CHECK_INTERVAL_MS);
  timer.unref?.();
  console.log(`[notify] Surveillance des alertes démarrée (${configuredChannels().join(', ')})`);
}
