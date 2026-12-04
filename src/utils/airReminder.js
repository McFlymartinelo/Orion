const STORAGE_KEY = 'orion-air-reminder-at';

const storage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

/**
 * Programme un rappel d'aération local (aucun serveur requis).
 * @param {number} [minutes=30]
 * @returns {number} Échéance en millisecondes.
 */
export function setAirReminder(minutes = 30) {
  const dueAt = Date.now() + Math.max(1, minutes) * 60_000;
  try {
    storage()?.setItem(STORAGE_KEY, String(dueAt));
  } catch {
    /* stockage indisponible : le rappel reste local au composant */
  }
  return dueAt;
}

/**
 * Rappel arrivé à échéance, ou `null`.
 * @param {number} [now=Date.now()]
 * @returns {number|null}
 */
export function getDueAirReminder(now = Date.now()) {
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const dueAt = Number(raw);
    if (!Number.isFinite(dueAt) || dueAt > now) return null;
    return dueAt;
  } catch {
    return null;
  }
}

/** Efface le rappel local. */
export function clearAirReminder() {
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    /* rien à effacer */
  }
}

/** Indique si un rappel est programmé (même s'il n'est pas encore dû). */
export function hasAirReminder(now = Date.now()) {
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return false;
    const dueAt = Number(raw);
    return Number.isFinite(dueAt) && dueAt > now;
  } catch {
    return false;
  }
}
