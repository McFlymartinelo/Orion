// Historique de la puissance mesurée (somme des prises Kasa), relevé côté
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

/** @type {[number, number][]} */
let samples = [];
let saveTimer = null;

const isPair = (p) =>
  Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);

function load() {
  if (!existsSync(STORE_PATH)) return [];
  try {
    const raw = JSON.parse(readFileSync(STORE_PATH, 'utf-8'));
    const list = Array.isArray(raw) ? raw : raw?.samples;
    const cutoff = Date.now() - HISTORY_MS;
    return (Array.isArray(list) ? list : [])
      .filter((p) => isPair(p) && p[0] >= cutoff)
      .map(([t, w]) => [Math.round(t), Math.round(w * 10) / 10])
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

/** Ajoute un relevé [timestamp, watts] en respectant la fenêtre de 24 h. */
export function addSample(t, watts) {
  if (!Number.isFinite(t) || !Number.isFinite(watts) || watts < 0) return;
  const last = samples[samples.length - 1];
  if (last && t - last[0] < MIN_GAP_MS) return;
  const cutoff = t - HISTORY_MS;
  if (samples.length && samples[0][0] < cutoff) {
    samples = samples.filter(([ts]) => ts >= cutoff);
  }
  samples.push([Math.round(t), Math.round(watts * 10) / 10]);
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
  return samples.slice(lo).map(([t, w]) => [t, w]);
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
