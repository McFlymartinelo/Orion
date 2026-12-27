// Vérifie les alertes toutes les minutes, tient le journal montré par les écrans
// et envoie les alertes vers l'extérieur (ntfy, webhook Discord/Slack/générique)
// avec anti-spam. Les écrans sont prévenus même sans canal extérieur.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getAlertes, getReglagesAlertes } from './alertes.js';
import { getJournal, getJournalDuJour, reporterAlerte, setJournal } from './journalAlertes.js';
import {
  aEnvoyer,
  echoirRappels,
  estLaNuit,
  oublierEnvois,
  suivreJournal,
} from './journalAlertesCore.js';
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

const estCalme = (now) => getReglagesAlertes().nuit && estLaNuit(now, getReglagesAlertes());

/** Ce que les écrans affichent : journal du jour et calme de nuit. */
export function getEtatNotifications() {
  return {
    journal: getJournalDuJour(),
    calme: estCalme(Date.now()),
    channels: configuredChannels(),
  };
}

/** Prévient les écrans si ce qu'ils montrent a changé. */
function diffuser() {
  const etat = getEtatNotifications();
  const signature = JSON.stringify(etat);
  if (signature === lastSignature) return;
  lastSignature = signature;
  broadcast('notifications', etat);
}

/** Met une alerte en sourdine et l'indique aux autres écrans. */
export function reporterNotification(id, minutes) {
  const ok = reporterAlerte(id, minutes);
  if (ok) diffuser();
  return ok;
}

/**
 * Vérifie les alertes courantes et envoie celles qui sont nouvelles ou dont le
 * délai de refroidissement est écoulé.
 */
export async function checkAndDispatchNotifications() {
  if (checking) return { dispatched: [] };
  checking = true;
  try {
    const payload = await getAlertes({ releve: true });
    const items = Array.isArray(payload?.items) ? payload.items : [];
    const now = Date.now();
    const suivi = suivreJournal(getJournal(), items, {
      now,
      reglages: getReglagesAlertes(),
      partiel: payload?.partiel,
    });
    const { journal, rappelees } = echoirRappels(suivi, now);
    setJournal(journal);
    diffuser();
    if (!configuredChannels().length) return { dispatched: [] };

    if (rappelees.size) state.sent = oublierEnvois(state.sent, items, rappelees);
    const due = selectNotificationsToSend(aEnvoyer(items, journal, estCalme(now)), state.sent, now);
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

/** Montre une alerte de test sur les écrans et l'envoie sur les canaux configurés. */
export async function sendTestNotification() {
  const item = {
    id: `test-${Date.now()}`,
    type: 'system',
    severity: 'info',
    title: 'Test Orion',
    message: 'Les notifications fonctionnent.',
    at: new Date().toISOString(),
  };
  broadcast('notification-test', item);
  return dispatchNotification(item);
}

/** Démarre la surveillance périodique. */
export function startNotificationWatcher() {
  if (timer) return;
  checkAndDispatchNotifications().catch((err) => console.warn('[notify]', err.message));
  timer = setInterval(() => {
    checkAndDispatchNotifications().catch((err) => console.warn('[notify]', err.message));
  }, CHECK_INTERVAL_MS);
  timer.unref?.();
  const canaux = configuredChannels().join(', ') || 'écrans seulement';
  console.log(`[notify] Surveillance des alertes démarrée (${canaux})`);
}
