// Historique température / humidité des thermomètres Zigbee, par pièce.
// Relevé côté serveur toutes les 5 min et persisté sur disque (volume
// orion-data) : la page Air peut ainsi tracer les chambres comme la station
// Netatmo, même si aucun navigateur n'était ouvert.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ORION_DATA_DIR || __dirname;
export const STORE_PATH = path.join(dataDir, '.room-climate-samples.json');

/** Durée conservée (7 jours, comme le plus long historique de la page Air). */
export const HISTORY_MS = 7 * 24 * 60 * 60 * 1000;
export const SAMPLE_INTERVAL_MS = 5 * 60 * 1000;

const RANGE_MS = { '24h': 24 * 60 * 60 * 1000, '7d': HISTORY_MS };
/** Sur 7 jours, on moyenne par tranches de 30 min pour alléger le tracé. */
const BUCKET_MS = { '24h': 0, '7d': 30 * 60 * 1000 };
const METRIC_INDEX = { temperature: 0, humidity: 1 };

const MIN_GAP_MS = 60 * 1000;
const SAVE_DEBOUNCE_MS = 60 * 1000;

/** @type {Array<[number, Record<string, [number|null, number|null]>]>} */
let samples = [];
let saveTimer = null;

const round1 = (value) => Math.round(value * 10) / 10;
const finiteOrNull = (value) => {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? round1(n) : null;
};

/**
 * Normalise un relevé `[t, { pièce: [température, humidité] }]`.
 * @param {unknown} sample
 * @returns {[number, Record<string, [number|null, number|null]>] | null}
 */
export function normalizeSample(sample) {
  if (!Array.isArray(sample)) return null;
  const t = Number(sample[0]);
  const raw = sample[1];
  if (!Number.isFinite(t) || !raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rooms = {};
  for (const [room, values] of Object.entries(raw)) {
    if (!room || !Array.isArray(values)) continue;
    const temperature = finiteOrNull(values[0]);
    const humidity = finiteOrNull(values[1]);
    if (temperature == null && humidity == null) continue;
    rooms[room] = [temperature, humidity];
  }
  return Object.keys(rooms).length ? [Math.round(t), rooms] : null;
}

function load() {
  if (!existsSync(STORE_PATH)) return [];
  try {
    const raw = JSON.parse(readFileSync(STORE_PATH, 'utf-8'));
    const cutoff = Date.now() - HISTORY_MS;
    return (Array.isArray(raw) ? raw : [])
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
    console.warn('[zigbee] écriture de l’historique des pièces impossible :', err.message);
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
 * Ajoute un relevé, en gardant une fenêtre glissante de 7 jours.
 * @param {number} t Horodatage en ms.
 * @param {Record<string, {temperature?: number|null, humidity?: number|null}>} readings
 */
export function addRoomSample(t, readings) {
  const sample = normalizeSample([
    t,
    Object.fromEntries(
      Object.entries(readings ?? {}).map(([room, value]) => [
        room,
        [value?.temperature, value?.humidity],
      ])
    ),
  ]);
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

/**
 * Historique d'une mesure, par pièce, au format des historiques Netatmo.
 * @param {'temperature'|'humidity'} metric
 * @param {'24h'|'7d'} [range]
 * @param {number} [now]
 * @returns {Record<string, Array<{at: string, value: number}>>}
 */
export function getRoomHistory(metric, range = '24h', now = Date.now()) {
  const index = METRIC_INDEX[metric];
  if (index == null) return {};
  const safeRange = RANGE_MS[range] ? range : '24h';
  const from = now - RANGE_MS[safeRange];
  const bucket = BUCKET_MS[safeRange];
  /** @type {Record<string, Map<number, {sum: number, count: number}>>} */
  const byRoom = {};
  for (const [t, rooms] of samples) {
    if (t < from) continue;
    const key = bucket ? Math.floor(t / bucket) * bucket : t;
    for (const [room, values] of Object.entries(rooms)) {
      const value = values[index];
      if (value == null) continue;
      const buckets = (byRoom[room] ??= new Map());
      const entry = buckets.get(key) ?? { sum: 0, count: 0 };
      entry.sum += value;
      entry.count += 1;
      buckets.set(key, entry);
    }
  }
  return Object.fromEntries(
    Object.entries(byRoom).map(([room, buckets]) => [
      room,
      [...buckets.entries()].map(([at, { sum, count }]) => ({
        at: new Date(at).toISOString(),
        value: round1(sum / count),
      })),
    ])
  );
}

/** Force l'écriture (arrêt du conteneur, SIGTERM…). */
export function flush() {
  persist();
}
