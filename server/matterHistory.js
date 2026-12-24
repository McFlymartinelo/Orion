// Historique journalier des prises Matter (Sonoff). Contrairement aux Kasa,
// elles ne stockent pas de série jour/mois : le serveur la construit à partir
// des écarts du compteur cumulé (ou de la puissance, sans compteur), et la
// persiste à côté des relevés de puissance.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ORION_DATA_DIR || __dirname;
const STORE_PATH = path.join(dataDir, '.matter-history.json');
/** Environ 13 mois : la carte Énergie affiche les 12 derniers mois. */
const KEPT_DAYS = 400;
/** Au-delà, l'écart entre deux relevés de puissance est une coupure (relevé toutes les 30 s). */
const MAX_GAP_MS = 2 * 60_000;

/** Dernière puissance lue des prises sans compteur. @type {Map<string, { at: number, watts: number }>} */
const lastPower = new Map();

/** @type {Record<string, { lastKwh?: number, days: Record<string, number> }>} */
let store = load();

function load() {
  try {
    return existsSync(STORE_PATH) ? JSON.parse(readFileSync(STORE_PATH, 'utf-8')) : {};
  } catch {
    return {};
  }
}

function persist() {
  try {
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(`${STORE_PATH}.tmp`, JSON.stringify(store), 'utf-8');
    renameSync(`${STORE_PATH}.tmp`, STORE_PATH);
  } catch (err) {
    console.warn('[matter] écriture de l’historique impossible :', err.message);
  }
}

const round = (value) => Math.round(value * 1000) / 1000;
const dayKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Ajoute une consommation au jour courant et oublie les jours trop anciens. */
function ajouter(entry, kwh, now) {
  const key = dayKey(now);
  // Pas d'arrondi au stockage : les écarts sur 30 s sont de l'ordre du Wh.
  entry.days[key] = (entry.days[key] ?? 0) + kwh;
  for (const old of Object.keys(entry.days).sort().slice(0, -KEPT_DAYS)) delete entry.days[old];
}

/**
 * Énergie d'une prise sans compteur, d'après sa puissance moyenne entre deux
 * relevés. Rien n'est inventé après une coupure de plus de `MAX_GAP_MS`.
 */
function kwhDepuisPuissance(status, now) {
  const previous = lastPower.get(status.id);
  if (status.available === false || !Number.isFinite(status.watts)) {
    lastPower.delete(status.id);
    return 0;
  }
  const watts = status.on === false ? 0 : status.watts;
  const at = now.getTime();
  lastPower.set(status.id, { at, watts });
  if (!previous || at <= previous.at || at - previous.at > MAX_GAP_MS) return 0;
  return (((previous.watts + watts) / 2) * (at - previous.at)) / 3_600_000_000;
}

/**
 * Cumule l'énergie consommée depuis le relevé précédent sur le jour courant.
 * Le premier relevé, ou un compteur remis à zéro, sert seulement de référence.
 * Certaines Sonoff n'exposent pas leur compteur : leur énergie est alors
 * calculée à partir de la puissance.
 * @param {Array<{ id?: string, energyKwh?: number, watts?: number, on?: boolean, available?: boolean, error?: string }>} statuses
 * @param {Date} [now]
 */
export function recordMatterCounters(statuses, now = new Date()) {
  let changed = false;
  for (const status of statuses ?? []) {
    if (!status?.id || status.error) continue;
    const entry = store[status.id];
    if (!Number.isFinite(status.energyKwh)) {
      // Une prise à compteur rattrapera l'écart à son prochain relevé.
      if (entry?.lastKwh != null) continue;
      const kwh = kwhDepuisPuissance(status, now);
      if (!kwh) continue;
      store[status.id] ??= { days: {} };
      ajouter(store[status.id], kwh, now);
    } else if (entry?.lastKwh == null) {
      store[status.id] = { lastKwh: status.energyKwh, days: entry?.days ?? {} };
    } else if (status.energyKwh !== entry.lastKwh) {
      ajouter(entry, Math.max(0, status.energyKwh - entry.lastKwh), now);
      entry.lastKwh = status.energyKwh;
    } else {
      continue;
    }
    changed = true;
  }
  if (changed) persist();
}

/**
 * Historique d'une prise, au même format que celui des Kasa.
 * @param {string} id
 * @param {Date} [now]
 */
export function getMatterHistory(id, now = new Date()) {
  const entries = Object.entries(store[id]?.days ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const months = new Map();
  for (const [date, kwh] of entries) {
    const month = date.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + kwh);
  }
  const today = dayKey(now);
  const month = today.slice(0, 7);
  return {
    id,
    days: entries.map(([date, kwh]) => ({ date, kwh: round(kwh) })),
    months: [...months].map(([key, kwh]) => ({ month: key, kwh: round(kwh) })).slice(-12),
    todayKwh: store[id]?.days[today] != null ? round(store[id].days[today]) : null,
    monthKwh: months.has(month) ? round(months.get(month)) : null,
  };
}

/**
 * Ajoute les prises Matter à l'historique agrégé des Kasa (totaux et séries).
 * @param {object} data Résultat de getAllPlugHistories.
 * @param {string[]} ids Identifiants Orion des appareils Matter.
 */
export function mergeMatterHistories(data, ids, now = new Date()) {
  const histories = ids.map((id) => getMatterHistory(id, now)).filter((h) => h.days.length);
  if (!histories.length) return data;
  const sum = (key, field) => {
    const totals = new Map(data[field].map((item) => [item[key], item.kwh]));
    for (const history of histories) {
      for (const item of history[field]) {
        totals.set(item[key], round((totals.get(item[key]) ?? 0) + item.kwh));
      }
    }
    return [...totals]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, kwh]) => ({ [key]: k, kwh }));
  };
  const days = sum('date', 'days');
  const months = sum('month', 'months');
  const today = dayKey(now);
  return {
    ...data,
    days,
    months,
    todayKwh: days.find((d) => d.date === today)?.kwh ?? data.todayKwh,
    monthKwh: months.find((m) => m.month === today.slice(0, 7))?.kwh ?? data.monthKwh,
    series: [...data.series, ...histories.map(({ id, days: d, months: m }) => ({ id, days: d, months: m }))],
  };
}
