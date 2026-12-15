// Export / import de la configuration locale d'Orion (dispositions, réglages,
// programmations). Ne contient aucun secret ni historique de consommation.

export const BACKUP_VERSION = 1;
export const BACKUP_KEYS = [
  'orion-layout-v1',
  'orion-energy-layout-v3',
  'orion-schedules-v1',
  'orion-comfort-v1',
  'orion-activity-v1',
];

const isPlainObject = (value) =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/**
 * Rassemble les clés de configuration du localStorage dans un instantané.
 * @param {Storage} [storage]
 * @returns {{app: 'orion', version: number, exportedAt: string, local: Object}}
 */
export function collectLocalConfig(storage = globalThis.localStorage) {
  const local = {};
  for (const key of BACKUP_KEYS) {
    const raw = storage?.getItem?.(key);
    if (raw == null) continue;
    try {
      local[key] = JSON.parse(raw);
    } catch {
      // entrée corrompue ignorée
    }
  }
  return {
    app: 'orion',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    local,
  };
}

/**
 * Vérifie la forme d'un instantané. Accepte aussi un objet `local` seul.
 * @param {Object} raw
 * @returns {{ok: boolean, error?: string, snapshot?: Object}}
 */
export function validateBackup(raw) {
  if (!isPlainObject(raw)) return { ok: false, error: 'Fichier de sauvegarde invalide.' };
  const source = raw.app === 'orion' && isPlainObject(raw.local) ? raw.local : raw;
  const local = {};
  for (const key of BACKUP_KEYS) {
    if (source[key] === undefined) continue;
    if (!isPlainObject(source[key]) && !Array.isArray(source[key])) {
      return { ok: false, error: `Entrée invalide pour ${key}.` };
    }
    local[key] = source[key];
  }
  if (!Object.keys(local).length) {
    return { ok: false, error: 'Aucune configuration Orion reconnue dans ce fichier.' };
  }
  return {
    ok: true,
    snapshot: {
      app: 'orion',
      version: BACKUP_VERSION,
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
      local,
    },
  };
}

/**
 * Écrit une sauvegarde dans le localStorage (les stores Zustand la relisent au
 * prochain chargement de la page).
 * @param {Object} raw Instantané (format export ou objet `local` seul).
 * @param {Storage} [storage]
 * @returns {{applied: string[]}}
 */
export function applyConfigSnapshot(raw, storage = globalThis.localStorage) {
  const result = validateBackup(raw);
  if (!result.ok) throw new Error(result.error);
  const applied = [];
  for (const [key, value] of Object.entries(result.snapshot.local)) {
    storage.setItem(key, JSON.stringify(value));
    applied.push(key);
  }
  return { applied };
}

/** Sérialise un instantané en JSON lisible (indenté). */
export function serializeBackup(snapshot) {
  return JSON.stringify(snapshot, null, 2);
}

/** Déclenche le téléchargement d'un fichier JSON dans le navigateur. */
export function downloadBackup(snapshot, filename) {
  const blob = new Blob([serializeBackup(snapshot)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = filename ?? `orion-sauvegarde-${date}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Valide et applique un texte JSON de sauvegarde. Lève une erreur explicite.
 * @param {string} text
 * @param {Storage} [storage]
 */
export function importBackupText(text, storage = globalThis.localStorage) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('JSON illisible : vérifiez le fichier exporté.');
  }
  return applyConfigSnapshot(parsed, storage);
}
