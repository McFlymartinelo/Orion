// Configuration et persistance des identifiants Philips TV.
//
// Les identifiants (device id + auth_key) sont persistés dans
// server/.philips-tv-token.json (ou ORION_DATA_DIR en Docker), comme pour
// Hue / Midea.

import 'dotenv/config';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Le store historique est à la racine de `server/` : on remonte d'un dossier
// depuis `server/philipsTv/` pour conserver exactement le même emplacement.
const serverDir = path.join(__dirname, '..');
const dataDir = process.env.ORION_DATA_DIR || serverDir;
const STORE_PATH = path.join(dataDir, '.philips-tv-token.json');

/** Lit une variable d'environnement (trimée), avec repli. */
export const env = (key, fallback = '') => (process.env[key] ?? fallback).trim();

/** Version de l'API jointSPACE (relue à chaque appel). */
export const API_VERSION = () => env('PHILIPS_TV_API', '6') || '6';

// ── Persistance des identifiants ────────────────────────────────────────────

export function readStore() {
  if (!existsSync(STORE_PATH)) return null;
  try {
    return JSON.parse(readFileSync(STORE_PATH, 'utf-8'));
  } catch {
    return null;
  }
}

export function writeStore(data) {
  mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

export function patchStore(patch) {
  writeStore({ ...(readStore() || {}), ...patch });
}

export function getPhilipsTvStorePath() {
  return STORE_PATH;
}

export function loadConfig() {
  const stored = readStore() || {};
  return {
    host: env('PHILIPS_TV_HOST') || stored.host || '',
    // Le jeton issu de l'appairage est prioritaire : d'anciennes variables
    // PHILIPS_TV_USER/PASS ne doivent pas casser un appairage réussi.
    username: stored.username || env('PHILIPS_TV_USER') || '',
    password: stored.password || env('PHILIPS_TV_PASS') || '',
    mac: env('PHILIPS_TV_MAC') || stored.mac || '',
  };
}

export function isPhilipsTvConfigured() {
  const { username, password } = loadConfig();
  return Boolean(username && password);
}
