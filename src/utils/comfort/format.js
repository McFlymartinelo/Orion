/**
 * Formatage et manipulations d'heures/dates pour le programme de confort.
 */

/** Convertit une valeur en nombre fini, ou null. */
export const num = (value) => {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/** Complète un nombre sur deux chiffres. */
export const pad = (value) => String(value).padStart(2, '0');

/** Nombre avec virgule française, sans zéro inutile : 20 / 20,5. */
export const fmtNumber = (value) => {
  const n = Math.round(Number(value) * 10) / 10;
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
};

/** Température lisible : « 20 °C » / « 20,5 °C ». */
export const fmtTemp = (value) => `${fmtNumber(value)}\u00A0°C`;

/** Heure locale « HH:MM » d'un timestamp. */
export function formatClock(timestamp) {
  const date = new Date(timestamp);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Minutes depuis minuit d'une heure « HH:MM ». */
export function clockMinutes(at) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(at ?? ''));
  return match ? Number(match[1]) * 60 + Number(match[2]) : 8 * 60;
}

/** Durée lisible : « 1 h 20 », « 45 min ». */
export function formatDuration(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours && rest) return `${hours}\u00A0h ${pad(rest)}`;
  if (hours) return `${hours}\u00A0h`;
  return `${rest}\u00A0min`;
}

/**
 * Prochaine occurrence d'une heure, en respectant les jours autorisés.
 * @param {string} at Heure « HH:MM ».
 * @param {number} now Timestamp courant.
 * @param {number[]|undefined} days Jours autorisés (0 = dimanche).
 * @returns {number}
 */
export function nextDailyTime(at, now, days) {
  const totalMinutes = clockMinutes(at);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const allowed = Array.isArray(days)
    ? days.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    : [];
  const start = new Date(now);
  let fallback = null;

  for (let offset = 0; offset <= 8; offset += 1) {
    const candidate = new Date(start);
    candidate.setDate(start.getDate() + offset);
    candidate.setHours(hours, minutes, 0, 0);
    const timestamp = candidate.getTime();
    if (timestamp <= now + 60_000) continue;
    if (!fallback) fallback = timestamp;
    if (!allowed.length || allowed.includes(candidate.getDay())) return timestamp;
  }
  return fallback ?? now + 24 * 3_600_000;
}

/** Même heure, sur le jour calendaire du timestamp fourni. */
export function timeOnDay(timestamp, at) {
  const totalMinutes = clockMinutes(at);
  const date = new Date(timestamp);
  date.setHours(Math.floor(totalMinutes / 60), totalMinutes % 60, 0, 0);
  return date.getTime();
}

/** « aujourd'hui », « demain » ou le nom du jour. */
export function dayLabel(timestamp, now) {
  const target = new Date(timestamp);
  const current = new Date(now);
  const startTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const startCurrent = new Date(
    current.getFullYear(),
    current.getMonth(),
    current.getDate()
  ).getTime();
  const diff = Math.round((startTarget - startCurrent) / 86_400_000);
  if (diff === 0) return "aujourd'hui";
  if (diff === 1) return 'demain';
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long' }).format(target);
}
