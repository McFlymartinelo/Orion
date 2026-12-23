// Programmateur de climat côté serveur : il continue de tourner quand la
// tablette est éteinte. Le programme est persisté dans ORION_DATA_DIR et les
// commandes partent directement vers la clim Midea (LAN / tunnel Tailscale).

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMideaConfigured, sendControl } from './mideaClient.js';
import {
  currentHhmm,
  dayKey,
  findDueEvent,
  getActiveEvent,
  isProgramDayAllowed,
  sanitizeProgram,
} from './climateScheduleCore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ORION_DATA_DIR || __dirname;
export const STORE_PATH = path.join(dataDir, '.climate-schedule.json');
const TICK_MS = 20_000;

const EMPTY_PROGRAM = {
  version: 1,
  enabled: false,
  days: [1, 2, 3, 4, 5],
  events: [],
  updatedAt: 0,
};

/** @type {{program: Object, lastRun: Object}} */
let state = load();
let lastApplied = null;
let timer = null;
let applying = false;

function load() {
  if (!existsSync(STORE_PATH)) {
    return { program: { ...EMPTY_PROGRAM }, lastRun: {} };
  }
  try {
    const raw = JSON.parse(readFileSync(STORE_PATH, 'utf-8'));
    return {
      program: sanitizeProgram(raw?.program),
      lastRun: raw?.lastRun && typeof raw.lastRun === 'object' ? raw.lastRun : {},
    };
  } catch (err) {
    console.warn('[climate] programme illisible, on repart à vide :', err.message);
    return { program: { ...EMPTY_PROGRAM }, lastRun: {} };
  }
}

function persist() {
  try {
    mkdirSync(dataDir, { recursive: true });
    const tmp = `${STORE_PATH}.tmp`;
    writeFileSync(tmp, JSON.stringify(state), 'utf-8');
    renameSync(tmp, STORE_PATH);
  } catch (err) {
    console.warn('[climate] écriture du programme impossible :', err.message);
  }
}

/** État courant du programme, exposé à l'interface. */
export function getClimateProgram() {
  return {
    ...state.program,
    lastRun: state.lastRun,
    lastApplied,
    serverTime: Date.now(),
    mideaConfigured: isMideaConfigured(),
  };
}

/** Enregistre un nouveau programme et l'active immédiatement. */
export function saveClimateProgram(raw) {
  const program = sanitizeProgram(raw);
  state = { program: { ...program, enabled: true }, lastRun: {} };
  lastApplied = null;
  persist();
  console.log(
    `[climate] programme enregistré : ${program.events.length} événement(s), jours ${program.days.join(',')}`
  );
  return getClimateProgram();
}

/** Désactive le programme sans effacer les événements. */
export function setClimateProgramEnabled(enabled) {
  state = { ...state, program: { ...state.program, enabled: Boolean(enabled), updatedAt: Date.now() } };
  persist();
  return getClimateProgram();
}

async function applyEvent(event, reprise = false) {
  if (!event) return false;
  const patch = { on: event.on };
  if (event.mode) patch.mode = event.mode;
  if (event.targetTemp != null) patch.targetTemp = event.targetTemp;
  try {
    await sendControl(patch);
    lastApplied = {
      id: event.id,
      at: event.at,
      label: event.label,
      appliedAt: Date.now(),
      ok: true,
      reprise,
    };
    console.log(
      `[climate] ${currentHhmm(new Date())} · ${event.label} · ${
        event.on ? `on ${event.targetTemp ?? ''}° ${event.mode ?? ''}` : 'off'
      }`
    );
    return true;
  } catch (err) {
    lastApplied = {
      id: event.id,
      at: event.at,
      label: event.label,
      appliedAt: Date.now(),
      ok: false,
      reprise,
      error: err.message,
    };
    console.warn(`[climate] ${event.label} : ${err.message}`);
    return false;
  }
}

async function tick() {
  if (applying || !state.program.enabled || !isMideaConfigured()) return;
  const now = new Date();
  const due = findDueEvent(state.program.events, now, state.lastRun, 5);
  if (!due) return;
  if (!isProgramDayAllowed(state.program, now, due)) return;

  applying = true;
  try {
    const ok = await applyEvent(due);
    if (ok) {
      state.lastRun = { ...state.lastRun, [due.id]: dayKey(now) };
      persist();
    }
  } finally {
    applying = false;
  }
}

/**
 * Au démarrage du serveur, on applique l'événement actif pour ne pas rester
 * dans un état incohérent après une coupure ou un rebuild Docker.
 */
async function reconcile() {
  if (!state.program.enabled || !isMideaConfigured()) return;
  const now = new Date();
  const active = getActiveEvent(state.program.events, now);
  if (!active) return;
  if (!isProgramDayAllowed(state.program, now, active)) return;

  applying = true;
  try {
    const ok = await applyEvent(active, true);
    if (ok) {
      state.lastRun = { ...state.lastRun, [active.id]: dayKey(now) };
      persist();
    }
  } finally {
    applying = false;
  }
}

export function startClimateScheduler() {
  if (timer) return;
  reconcile().catch((err) => console.warn('[climate] reprise :', err.message));
  timer = setInterval(tick, TICK_MS);
  timer.unref?.();
  console.log('[climate] programmateur serveur démarré');
}

export function flushClimateSchedule() {
  persist();
}
