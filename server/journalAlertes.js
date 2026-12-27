// Journal des alertes, conservé sur disque et montré par tous les écrans.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { journalDuJour, reporter } from './journalAlertesCore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ORION_DATA_DIR || __dirname;
const FICHIER = path.join(dataDir, '.notifications-journal.json');

let journal = lire();

function lire() {
  if (!existsSync(FICHIER)) return [];
  try {
    const raw = JSON.parse(readFileSync(FICHIER, 'utf-8'));
    return Array.isArray(raw)
      ? raw.filter((e) => typeof e?.id === 'string' && typeof e.sujet === 'string')
      : [];
  } catch (err) {
    console.warn('[alertes] journal illisible :', err.message);
    return [];
  }
}

export const getJournal = () => journal;

/** Entrées à montrer aujourd'hui. */
export const getJournalDuJour = () => journalDuJour(journal, Date.now());

/** Remplace le journal ; n'écrit que s'il a changé. */
export function setJournal(suivant) {
  const texte = JSON.stringify(suivant);
  if (texte === JSON.stringify(journal)) return;
  journal = suivant;
  try {
    mkdirSync(dataDir, { recursive: true });
    const tmp = `${FICHIER}.tmp`;
    writeFileSync(tmp, texte, 'utf-8');
    renameSync(tmp, FICHIER);
  } catch (err) {
    console.warn('[alertes] journal non enregistré :', err.message);
  }
}

/**
 * Met une alerte en sourdine sur tous les écrans et le téléphone.
 * @param {string} id
 * @param {number} minutes
 * @returns {boolean} `false` si elle n'est plus en cours.
 */
export function reporterAlerte(id, minutes) {
  const suivant = reporter(journal, id, Date.now() + minutes * 60_000);
  if (suivant) setJournal(suivant);
  return Boolean(suivant);
}
