// Fonctions pures du programmateur général côté serveur : validation des
// programmations, jours autorisés et détection des entrées dues.

import { TIME_RE, CLIMATE_MODES, clockMinutes, dayKey } from './climateScheduleCore.js';

const MAX_SCHEDULES = 100;
const REMOVED_SCENE_IDS = new Set(['reveil', 'lecture', 'diner']);

const clampTemp = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.min(30, Math.max(16, Math.round(n * 2) / 2));
};

/**
 * Valide une programmation venue du client (même forme que
 * `useScheduleStore` : scène OU équipement + patch).
 * @param {Object} raw
 * @returns {Object|null}
 */
export function sanitizeServerSchedule(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (!TIME_RE.test(raw.at)) return null;
  if (typeof raw.scene === 'string' && REMOVED_SCENE_IDS.has(raw.scene)) return null;

  const schedule = {
    id: raw.id.trim(),
    at: raw.at,
    label:
      typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim().slice(0, 120) : 'Programmation',
    enabled: Boolean(raw.enabled),
  };
  if (typeof raw.scene === 'string' && raw.scene.trim()) schedule.scene = raw.scene.trim();
  if (typeof raw.device === 'string' && raw.device.trim()) schedule.device = raw.device.trim();
  if (typeof raw.on === 'boolean') schedule.on = raw.on;
  if (typeof raw.mode === 'string' && CLIMATE_MODES.has(raw.mode)) schedule.mode = raw.mode;
  const targetTemp = clampTemp(raw.targetTemp);
  if (targetTemp != null) schedule.targetTemp = targetTemp;
  if (Array.isArray(raw.days)) {
    const days = [
      ...new Set(
        raw.days.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
      ),
    ];
    if (days.length) schedule.days = days;
  }
  return schedule;
}

/**
 * Valide la liste complète : identifiants uniques, borne de taille.
 * @param {Array<Object>} rawList
 * @returns {Array<Object>}
 */
export function sanitizeServerSchedules(rawList) {
  const list = Array.isArray(rawList) ? rawList : [];
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const clean = sanitizeServerSchedule(raw);
    if (!clean || seen.has(clean.id)) continue;
    seen.add(clean.id);
    out.push(clean);
    if (out.length >= MAX_SCHEDULES) break;
  }
  return out;
}

/**
 * Vrai si la programmation s'applique ce jour-là. Sans `days`, elle s'applique
 * tous les jours. Une entrée à 00:00 appartient à la journée précédente.
 * @param {Object} schedule
 * @param {Date} date
 */
export function isScheduleDayAllowed(schedule, date) {
  if (!Array.isArray(schedule.days) || !schedule.days.length) return true;
  if (schedule.days.includes(date.getDay())) return true;
  if (schedule.at === '00:00') {
    const previous = new Date(date);
    previous.setDate(date.getDate() - 1);
    return schedule.days.includes(previous.getDay());
  }
  return false;
}

/**
 * Programmations à exécuter maintenant (ou dans la grâce de quelques minutes),
 * pas encore passées aujourd'hui. Peut renvoyer plusieurs entrées à la même minute.
 * @param {Array<Object>} schedules
 * @param {Date} date
 * @param {Record<string, string>} lastRun
 * @param {number} [graceMinutes]
 * @returns {Array<Object>}
 */
export function findDueSchedules(schedules, date, lastRun = {}, graceMinutes = 2) {
  if (!Array.isArray(schedules) || !schedules.length) return [];
  const minutes = date.getHours() * 60 + date.getMinutes();
  const today = dayKey(date);
  const due = [];
  for (const schedule of schedules) {
    if (!schedule.enabled) continue;
    const at = clockMinutes(schedule.at);
    if (at == null) continue;
    const delta = minutes - at;
    if (delta < 0 || delta > graceMinutes) continue;
    if (lastRun[schedule.id] === today) continue;
    if (!isScheduleDayAllowed(schedule, date)) continue;
    due.push(schedule);
  }
  return due.sort((a, b) => clockMinutes(a.at) - clockMinutes(b.at));
}
