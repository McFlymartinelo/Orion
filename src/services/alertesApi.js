// Alertes d'Orion : journal du jour, rappel et réglages (/api/notifications).

async function demander(chemin, options = {}) {
  const res = await fetch(`/api/notifications/${chemin}`, {
    ...options,
    signal: AbortSignal.timeout(10_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json;
}

/** @returns {Promise<{journal: Array<Object>, calme: boolean}>} */
export const lireJournal = () => demander('journal');

/** Met une alerte en sourdine pendant 30 minutes, sur tous les écrans. @param {string} id */
export const rappelerAlerte = (id) =>
  demander('rappel', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, minutes: 30 }),
  });

/** @returns {Promise<{reglages: Object<string, boolean|string>, canaux: string[], seuilConso?: number}>} */
export const lireReglagesAlertes = () => demander('reglages');

/** @param {Object} patch Alertes à activer ou à couper, heures calmes. */
export const changerReglagesAlertes = (patch) =>
  demander('reglages', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });

/** Montre une alerte de test et l'envoie au téléphone s'il est relié. @returns {Promise<{ok: boolean}>} */
export const testerAlertes = () => demander('test', { method: 'POST' });
