// Sauvegarde serveur d'un instantané de configuration Orion (dispositions,
// programmations, réglages). Permet de retrouver ses réglages après avoir vidé
// le navigateur ou de les partager entre appareils.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { broadcast } from './events.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ORION_DATA_DIR || __dirname;
export const CONFIG_STORE_PATH = path.join(dataDir, '.orion-config.json');
const MAX_CONFIG_BYTES = 512 * 1024;

/** Snapshot de configuration sauvegardé, ou null s'il n'y en a pas. */
export function getStoredConfig() {
  if (!existsSync(CONFIG_STORE_PATH)) {
    return { available: false, config: null, updatedAt: 0 };
  }
  try {
    const raw = JSON.parse(readFileSync(CONFIG_STORE_PATH, 'utf-8'));
    return {
      available: true,
      config: raw?.config && typeof raw.config === 'object' ? raw.config : null,
      updatedAt: Number(raw?.updatedAt) || 0,
    };
  } catch (err) {
    console.warn('[config] sauvegarde illisible :', err.message);
    return { available: false, config: null, updatedAt: 0 };
  }
}

/**
 * Enregistre un instantané de configuration.
 * @param {Object} config
 * @returns {{available: true, config: Object, updatedAt: number}}
 */
export function saveStoredConfig(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    throw new Error('Configuration attendue : objet JSON.');
  }
  const serialized = JSON.stringify({ version: 1, updatedAt: Date.now(), config });
  if (Buffer.byteLength(serialized, 'utf-8') > MAX_CONFIG_BYTES) {
    throw new Error('Configuration trop volumineuse (512 Ko maximum).');
  }
  mkdirSync(dataDir, { recursive: true });
  const tmp = `${CONFIG_STORE_PATH}.tmp`;
  writeFileSync(tmp, serialized, 'utf-8');
  renameSync(tmp, CONFIG_STORE_PATH);
  const result = getStoredConfig();
  broadcast('config', { updatedAt: result.updatedAt });
  return result;
}

/** Supprime la sauvegarde serveur. */
export function clearStoredConfig() {
  try {
    const raw = JSON.stringify({ version: 1, updatedAt: Date.now(), config: null });
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(CONFIG_STORE_PATH, raw, 'utf-8');
  } catch (err) {
    console.warn('[config] suppression impossible :', err.message);
  }
  return { available: false, config: null, updatedAt: Date.now() };
}
