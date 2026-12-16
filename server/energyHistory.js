// Historique de la puissance mesurée (total + détail par prise), relevé côté
// serveur toutes les 30 s et persisté sur disque. C'est ce qui évite les trous
// de la page Énergie quand le navigateur est fermé : le serveur continue de
// collecter, et le fichier survit aux rebuilds Docker (volume orion-data).

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ORION_DATA_DIR || __dirname;
export const STORE_PATH = path.join(dataDir, '.energy-samples.json');

/** Durée d'historique conservée et cadence de relevé. */
export const HISTORY_MS = 24 * 60 * 60 * 1000;
export const SAMPLE_INTERVAL_MS = 30 * 1000;

/** Deux relevés plus proches que ça sont fusionnés (client + serveur, etc.). */
const MIN_GAP_MS = 10 * 1000;
/** Écriture disque groupée pour ne pas marteler le volume. */
const SAVE_DEBOUNCE_MS = 15 * 1000;

/** @type {(number | { [deviceId: string]: number })[][]} */
let samples = [];
let saveTimer = null;

const round1 = (value) => Math.round(value * 10) / 10;

/**
 * Nettoie la carte des puissances par prise d'un relevé.
 * @param {unknown} raw
 * @returns {Record<string, number> | null}
 */
function normalizePlugs(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const plugs = {};
  for (const [id, value] of Object.entries(raw)) {
    const watts = Number(value);
    if (!id || !Number.isFinite(watts) || watts < 0) continue;
    plugs[id] = round1(watts);
  }
  return Object.keys(plugs).length ? plugs : null;
}

/**
 * Normalise un relevé : `[t, total]` (ancien format) ou
 * `[t, total, { idPrise: watts }]`. Le troisième élément est optionnel pour
 * rester compatible avec les relevés déjà enregistrés sur disque.
 * @param {unknown} sample
 * @returns {any | null}
 */
export function normalizeSample(sample) {
  if (!Array.isArray(sample)) return null;
  const timestamp = Number(sample[0]);
  const watts = Number(sample[1]);
  if (!Number.isFinite(timestamp) || !Number.isFinite(watts) || watts < 0) return null;
  const t = Math.round(timestamp);
  const total = round1(watts);
  const plugs = normalizePlugs(sample[2]);
  return plugs ? [t, total, plugs] : [t, total];
}

function load() {
  if (!existsSync(STORE_PATH)) return [];
  try {
    const raw = JSON.parse(readFileSync(STORE_PATH, 'utf-8'));
    const list = Array.isArray(raw) ? raw : raw?.samples;
    const cutoff = Date.now() - HISTORY_MS;
    return (Array.isArray(list) ? list : [])
      .map(normalizeSample)
      .filter((sample) => sample && sample[0] >= cutoff)
      .sort((a, b) => a[0] - b[0]);
  } catch {
    return [];
  }
}

samples = load();

function persist() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    mkdirSync(dataDir, { recursive: true });
    const tmp = `${STORE_PATH}.tmp`;
    writeFileSync(tmp, JSON.stringify(samples), 'utf-8');
    renameSync(tmp, STORE_PATH);
  } catch (err) {
    console.warn('[energy] écriture de l’historique impossible :', err.message);
  }
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    persist();
  }, SAVE_DEBOUNCE_MS);
  saveTimer.unref?.();
}

/**
 * Ajoute un relevé [timestamp, watts, plugs?] en respectant la fenêtre de 24 h.
 * `plugs` associe chaque prise mesurée joignable à sa puissance en watts.
 */
export function addSample(t, watts, plugs = null) {
  const sample = normalizeSample([t, watts, plugs]);
  if (!sample) return;
  const last = samples[samples.length - 1];
  if (last && sample[0] - last[0] < MIN_GAP_MS) return;
  const cutoff = sample[0] - HISTORY_MS;
  if (samples.length && samples[0][0] < cutoff) {
    samples = samples.filter(([ts]) => ts >= cutoff);
  }
  samples.push(sample);
  scheduleSave();
}

/** Relevés de la fenêtre demandée (par défaut les 24 dernières heures). */
export function getSamples(since) {
  const from = Number.isFinite(Number(since)) ? Number(since) : Date.now() - HISTORY_MS;
  if (!samples.length) return [];
  let lo = 0;
  let hi = samples.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid][0] < from) lo = mid + 1;
    else hi = mid;
  }
  return samples.slice(lo).map((sample) =>
    sample[2] ? [sample[0], sample[1], { ...sample[2] }] : [sample[0], sample[1]]
  );
}

export function getMeta() {
  return {
    firstSample: samples[0]?.[0] ?? null,
    lastSample: samples[samples.length - 1]?.[0] ?? null,
    count: samples.length,
    storePath: STORE_PATH,
  };
}

/** Force l'écriture (arrêt du conteneur, SIGTERM…). */
export function flush() {
  persist();
}
