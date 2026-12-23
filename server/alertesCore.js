// Logique pure des alertes « appareil injoignable » et « chauffage », et choix
// des alertes que l'on veut recevoir.

export const REGLAGES_PAR_DEFAUT = { air: true, panne: true, clim: false };

/** Durée sans réponse avant de prévenir. */
export const PANNE_MS = 10 * 60 * 1000;
/** Une panne qui dure n'est rappelée qu'une fois par jour. */
const RAPPEL_MS = 24 * 60 * 60 * 1000;
/** À partir de ce nombre, un seul message : c'est sans doute la box ou le réseau. */
const GROUPE = 3;
/** Durée pendant laquelle un changement du chauffage reste à signaler. */
const RECENT_MS = 10 * 60 * 1000;
/** Le programmateur réessaie toutes les 20 s : un échec n'est définitif qu'après. */
const ESSAIS_FINIS_MS = 60 * 1000;

/**
 * Garde les réglages connus, complétés par ceux par défaut.
 * @param {Object} raw
 * @returns {{air: boolean, panne: boolean, clim: boolean}}
 */
export function nettoyerReglages(raw) {
  return Object.fromEntries(
    Object.entries(REGLAGES_PAR_DEFAUT).map(([cle, defaut]) => [
      cle,
      typeof raw?.[cle] === 'boolean' ? raw[cle] : defaut,
    ])
  );
}

/**
 * Réglage dont dépend une alerte ; `null` : toujours envoyée.
 * @param {Object} item
 * @returns {'air'|'panne'|'clim'|null}
 */
export function reglageDe(item) {
  if (item?.reglage) return item.reglage;
  if (String(item?.id).startsWith('netatmo-')) return 'panne';
  return item?.type === 'climate' ? 'air' : null;
}

/** Retire les alertes dont on ne veut pas. */
export const filtrerAlertes = (items, reglages) =>
  items.filter((item) => reglages[reglageDe(item)] !== false);

/**
 * Met à jour les pannes en cours d'après le dernier relevé.
 * @param {Record<string, {nom: string, depuis: number}>} pannes
 * @param {Array<{id: string, nom: string, ok: boolean}>} releves
 * @param {number} now
 */
export function suivrePannes(pannes, releves, now) {
  return Object.fromEntries(
    releves
      .filter((r) => !r.ok)
      .map(({ id, nom }) => [id, { nom, depuis: pannes[id]?.depuis ?? now }])
  );
}

/**
 * Alertes des appareils muets depuis plus de dix minutes.
 * @param {Record<string, {nom: string, depuis: number}>} pannes
 * @param {number} now
 * @returns {Array<Object>}
 */
export function alertesPannes(pannes, now) {
  const longues = Object.entries(pannes).filter(([, p]) => now - p.depuis >= PANNE_MS);
  const alerte = (cle, title, depuis) => ({
    id: `panne-${cle}`,
    cle: `panne:${cle}:${depuis}`,
    delaiMs: RAPPEL_MS,
    reglage: 'panne',
    type: 'system',
    severity: 'warning',
    title,
    message: `Sans réponse depuis ${Math.round((now - depuis) / 60_000)} min.`,
    at: new Date(now).toISOString(),
  });
  if (longues.length < GROUPE) {
    return longues.map(([id, p]) => alerte(id, `${p.nom} ne répond plus`, p.depuis));
  }
  const depuis = Math.min(...longues.map(([, p]) => p.depuis));
  const groupe = alerte('groupe', `${longues.length} appareils ne répondent plus`, depuis);
  return [
    {
      ...groupe,
      message: `${longues.map(([, p]) => p.nom).join(', ')}. Vérifiez la box ou le réseau.`,
    },
  ];
}

/**
 * Démarrage, coupure ou échec du programme de chauffage.
 * @param {{events: Array<Object>, lastApplied: Object|null}} programme
 * @param {number} now
 * @returns {Array<Object>}
 */
export function alertesChauffage(programme, now) {
  const { events = [], lastApplied: fait } = programme ?? {};
  // Au redémarrage du serveur, l'étape en cours est rejouée : rien de neuf à dire.
  if (!fait || fait.reprise || now - fait.appliedAt > RECENT_MS) return [];
  const i = events.findIndex((e) => e.id === fait.id);
  if (i < 0) return [];
  const etape = events[i];
  const nom = etape.mode === 'cool' ? 'Clim' : 'Chauffage';
  const accord = nom === 'Clim' ? 'e' : '';
  const alerte = (suite, severity, title, message) => ({
    id: `clim-${suite}`,
    cle: `clim:${etape.id}:${suite}:${new Date(fait.appliedAt).toDateString()}`,
    delaiMs: RAPPEL_MS,
    reglage: 'clim',
    type: 'heating',
    severity,
    title,
    message,
    at: new Date(fait.appliedAt).toISOString(),
  });

  if (!fait.ok) {
    if (now - fait.appliedAt < ESSAIS_FINIS_MS) return [];
    const action = etape.on ? 'démarré' : 'coupé';
    return [
      alerte('echec', 'warning', `${nom} non ${action}${accord}`, `La clim n'a pas répondu à ${etape.at}.`),
    ];
  }
  // Un simple changement de consigne n'est ni un démarrage ni une coupure.
  const avant = events[(i - 1 + events.length) % events.length];
  if (events.length > 1 && avant.on === etape.on) return [];
  if (!etape.on) return [alerte('coupe', 'info', `${nom} coupé${accord}`, `Programme de ${etape.at}.`)];
  const consigne =
    etape.targetTemp == null ? '' : `Consigne ${String(etape.targetTemp).replace('.', ',')}°. `;
  return [
    alerte('marche', 'info', `${nom} démarré${accord}`, `${consigne}Programme de ${etape.at}.`),
  ];
}
