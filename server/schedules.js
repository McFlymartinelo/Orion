// Programmations générales côté serveur : elles continuent de tourner quand la
// tablette est éteinte. Le client synchronise sa liste (`useScheduleStore`)
// vers `/api/schedules`, le serveur la persiste dans ORION_DATA_DIR et exécute
// les scènes / équipements aux heures prévues via `deviceActions.js`.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dayKey } from './climateScheduleCore.js';
import { getClimateProgram } from './climateSchedule.js';
import { findDueSchedules, sanitizeServerSchedules } from './scheduleCore.js';
import { applyDeviceScheduleOnServer, applySceneOnServer } from './deviceActions.js';
import { broadcast } from './events.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ORION_DATA_DIR || __dirname;
export const SCHEDULES_STORE_PATH = path.join(dataDir, '.schedules.json');
const TICK_MS = 20_000;
const MAX_LOG = 20;

let state = load();
let timer = null;
let running = false;

function load() {
  if (!existsSync(SCHEDULES_STORE_PATH)) {
    return { initialized: false, schedules: [], lastRun: {}, lastRuns: [], updatedAt: 0 };
  }
  try {
    const raw = JSON.parse(readFileSync(SCHEDULES_STORE_PATH, 'utf-8'));
    return {
      initialized: true,
      schedules: sanitizeServerSchedules(raw?.schedules),
      lastRun: raw?.lastRun && typeof raw.lastRun === 'object' ? raw.lastRun : {},
      lastRuns: Array.isArray(raw?.lastRuns) ? raw.lastRuns.slice(0, MAX_LOG) : [],
      updatedAt: Number(raw?.updatedAt) || 0,
    };
  } catch (err) {
    console.warn('[schedules] fichier illisible, on repart à vide :', err.message);
    return { initialized: false, schedules: [], lastRun: {}, lastRuns: [], updatedAt: 0 };
  }
}

function persist() {
  try {
    mkdirSync(dataDir, { recursive: true });
    const tmp = `${SCHEDULES_STORE_PATH}.tmp`;
    writeFileSync(tmp, JSON.stringify(state), 'utf-8');
    renameSync(tmp, SCHEDULES_STORE_PATH);
  } catch (err) {
    console.warn('[schedules] écriture impossible :', err.message);
  }
}

/** État courant exposé au client. */
export function getServerSchedules() {
  return {
    initialized: state.initialized,
    schedules: state.schedules,
    lastRun: state.lastRun,
    lastRuns: state.lastRuns,
    updatedAt: state.updatedAt,
    serverTime: Date.now(),
  };
}

/**
 * Enregistre la liste complète des programmations (le client est la source de
 * vérité pour l'édition) et rediffuse l'état aux clients connectés.
 * @param {Array<Object>} rawSchedules
 */
export function saveServerSchedules(rawSchedules) {
  const schedules = sanitizeServerSchedules(rawSchedules);
  const ids = new Set(schedules.map((item) => item.id));
  const lastRun = Object.fromEntries(
    Object.entries(state.lastRun).filter(([id]) => ids.has(id))
  );
  state = {
    ...state,
    initialized: true,
    schedules,
    lastRun,
    updatedAt: Date.now(),
  };
  persist();
  const payload = getServerSchedules();
  broadcast('schedules', payload);
  return payload;
}

async function executeSchedule(schedule) {
  const isClimateDevice = schedule.device === 'clim-mobile';
  const climateProgramActive =
    isClimateDevice && getClimateProgram().program?.enabled === true;
  if (climateProgramActive) {
    return { skipped: true, reason: 'climate-program' };
  }

  try {
    const result = schedule.scene
      ? await applySceneOnServer(schedule.scene)
      : await applyDeviceScheduleOnServer(schedule);
    return { ok: result.failed.length === 0, ...result };
  } catch (err) {
    return { ok: false, error: err?.message ?? String(err) };
  }
}

async function tick() {
  if (running) return;
  const now = new Date();
  const due = findDueSchedules(state.schedules, now, state.lastRun, 2);
  if (!due.length) return;

  running = true;
  try {
    let changed = false;
    for (const schedule of due) {
      const result = await executeSchedule(schedule);
      const today = dayKey(now);
      if (result.skipped) continue;
      state.lastRun = { ...state.lastRun, [schedule.id]: today };
      const entry = {
        id: schedule.id,
        label: schedule.label,
        at: schedule.at,
        executedAt: Date.now(),
        ok: Boolean(result.ok),
        ...(result.error ? { error: result.error } : {}),
        ...(result.failed?.length ? { failed: result.failed.slice(0, 5) } : {}),
      };
      state.lastRuns = [entry, ...state.lastRuns].slice(0, MAX_LOG);
      changed = true;
      console.log(
        `[schedules] ${schedule.at} · ${schedule.label} · ${result.ok ? 'ok' : 'échec partiel'}`
      );
    }
    if (changed) {
      persist();
      broadcast('schedules', getServerSchedules());
      // Les états des équipements viennent de changer côté matériel : on
      // demande aux clients de resynchroniser toutes leurs intégrations.
      broadcast('state', { resource: 'all', at: Date.now() });
    }
  } finally {
    running = false;
  }
}

/** Démarre la boucle de vérification (toutes les 20 s). */
export function startScheduleScheduler() {
  if (timer) return;
  timer = setInterval(() => {
    tick().catch((err) => console.warn('[schedules] tick :', err.message));
  }, TICK_MS);
  timer.unref?.();
  console.log('[schedules] programmateur serveur démarré');
}

/** Force l'écriture du fichier (arrêt propre du serveur). */
export function flushSchedules() {
  if (state.initialized) persist();
}
