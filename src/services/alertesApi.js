// Réglages des alertes envoyées sur le téléphone (/api/notifications).

async function demander(chemin, options = {}) {
  const res = await fetch(`/api/notifications/${chemin}`, {
    ...options,
    signal: AbortSignal.timeout(10_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json;
}

/** @returns {Promise<{reglages: {air: boolean, panne: boolean, clim: boolean}, canaux: string[]}>} */
export const lireReglagesAlertes = () => demander('reglages');

/** @param {Object} patch Alertes à activer ou à couper. */
export const changerReglagesAlertes = (patch) =>
  demander('reglages', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });

/** Envoie une vraie notification de test. @returns {Promise<{ok: boolean}>} */
export const testerAlertes = () => demander('test', { method: 'POST' });
