// Fonctions pures du programmateur de climat : validation, heure active et
// détection des événements dus. Séparées du client Midea pour être testables.

export const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const CLIMATE_MODES = new Set(['cool', 'heat', 'fan', 'dry', 'auto']);

/**
 * Consigne de la clim au degré entier : elle ne connaît pas les demi-degrés.
 * Une demie descend (20,5 donne 20). Même règle dans `src/utils/consigne.js`.
 */
export const arrondirConsigne = (value) => Math.ceil(Number(value) - 0.5);

/** Accorde un libellé enregistré avant l'arrondi : « Confort soir · 20,5° » → « 20° ». */
export const libelleEntier = (label) => label.replace(/(\d+)[.,]5(?=\s?°)/g, '$1');

const clampTemp = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.min(30, Math.max(16, arrondirConsigne(n)));
};

const clampClock = (value, fallback) => (TIME_RE.test(value) ? value : fallback);

/** Minutes depuis minuit pour une heure « HH:MM ». */
export function clockMinutes(at) {
  const match = TIME_RE.exec(String(at ?? ''));
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Clé locale d'un jour : 2026-12-05. */
export function dayKey(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** « HH:MM » local. */
export function currentHhmm(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Valide un événement de programmation (heure, marche/arrêt, mode, consigne). */
export function sanitizeEvent(raw) {
  if (!raw || typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (!TIME_RE.test(raw.at)) return null;
  if (typeof raw.device !== 'string' || !raw.device.trim()) return null;
  if (typeof raw.on !== 'boolean') return null;

  const event = {
    id: raw.id.trim(),
    at: raw.at,
    label:
      typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : 'Programmation clim',
    device: raw.device.trim(),
    on: raw.on,
  };
  if (typeof raw.mode === 'string' && CLIMATE_MODES.has(raw.mode)) event.mode = raw.mode;
  const targetTemp = clampTemp(raw.targetTemp);
  if (targetTemp != null) {
    event.targetTemp = targetTemp;
    event.label = libelleEntier(event.label);
  }
  return event;
}

/**
 * Valide le programme complet. Les événements sont triés par heure et les
 * identifiants dupliqués sont ignorés.
 */
export function sanitizeProgram(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const days = Array.isArray(source.days)
    ? [
        ...new Set(
          source.days
            .map(Number)
            .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
        ),
      ]
    : [1, 2, 3, 4, 5];

  const seen = new Set();
  const events = (Array.isArray(source.events) ? source.events : [])
    .map(sanitizeEvent)
    .filter(Boolean)
    .filter((event) => {
      if (seen.has(event.id)) return false;
      seen.add(event.id);
      return true;
    })
    .sort((a, b) => clockMinutes(a.at) - clockMinutes(b.at));

  return {
    version: 1,
    enabled: Boolean(source.enabled),
    days: days.length ? days : [1, 2, 3, 4, 5],
    events,
    updatedAt: Date.now(),
  };
}

/**
 * Vrai si le programme s'applique ce jour-là. Un événement à 00:00 (coupure
 * de nuit) appartient à la journée précédente : il doit encore s'exécuter le
 * samedi 00:00 quand le programme est en semaine.
 */
export function isProgramDayAllowed(program, date, event = null) {
  if (!program || !Array.isArray(program.days)) return false;
  const day = date.getDay();
  if (program.days.includes(day)) return true;
  if (event?.at === '00:00') {
    const previous = new Date(date);
    previous.setDate(date.getDate() - 1);
    return program.days.includes(previous.getDay());
  }
  return false;
}

/** Événement actif à un instant donné : le dernier dont l'heure est passée. */export function getActiveEvent(events, date) {
  if (!Array.isArray(events) || !events.length) return null;
  const minutes = date.getHours() * 60 + date.getMinutes();
  const ordered = events
    .map((event) => ({ event, min: clockMinutes(event.at) }))
    .filter((item) => item.min != null)
    .sort((a, b) => a.min - b.min);
  if (!ordered.length) return null;

  let active = null;
  for (const item of ordered) {
    if (item.min <= minutes) active = item.event;
  }
  return active ?? ordered[ordered.length - 1].event;
}

/**
 * Événement dû maintenant (ou dans la grâce de quelques minutes), pas encore
 * exécuté aujourd'hui.
 */
export function findDueEvent(events, date, lastRun = {}, graceMinutes = 2) {
  if (!Array.isArray(events) || !events.length) return null;
  const minutes = date.getHours() * 60 + date.getMinutes();
  const today = dayKey(date);
  let due = null;
  for (const event of events) {
    const eventMinutes = clockMinutes(event.at);
    if (eventMinutes == null) continue;
    const delta = minutes - eventMinutes;
    if (delta < 0 || delta > graceMinutes) continue;
    if (lastRun[event.id] === today) continue;
    if (!due || eventMinutes > clockMinutes(due.at)) due = event;
  }
  return due;
}

/** Normalise les jours autorisés pour un profil de confort. */
export function sanitizeDays(days) {
  const valid = Array.isArray(days)
    ? [...new Set(days.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))]
    : [];
  return valid.length ? valid : [1, 2, 3, 4, 5];
}

export { clampClock, clampTemp };
