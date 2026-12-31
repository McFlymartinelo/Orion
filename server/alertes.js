// Alertes d'Orion : air et consommation (notificationsService), appareils muets,
// thermomètres Zigbee et programme de chauffage. Les réglages sont communs à tous les appareils.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initialDevices } from '../src/data/mockData.js';
import {
  alertesCapteurs,
  alertesChauffage,
  alertesPannes,
  filtrerAlertes,
  nettoyerReglages,
  suivreCapteurs,
  suivrePannes,
} from './alertesCore.js';
import { getClimateProgram } from './climateSchedule.js';
import { getLights } from './hueClient.js';
import { getAllPlugStatuses, isKasaConfigured } from './kasaClient.js';
import { getAllMatterStatuses, isMatterConfigured } from './matterClient.js';
import { getStatus as getMideaStatus, isMideaConfigured } from './mideaClient.js';
import { getOrionNotifications } from './notificationsService.js';
import { getAllStripStatuses, isYeelightConfigured } from './yeelightClient.js';
import { getAllZigbeeSensorStatuses, parseZigbeeSensors } from './zigbeeClient.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ORION_DATA_DIR || __dirname;
const FICHIER = path.join(dataDir, '.notifications-settings.json');
const RELEVE_MS = 2 * 60 * 1000;

const clim = Object.values(initialDevices).find((d) => d.mideaId);
const nomDe = (id) => initialDevices[id]?.name ?? id;

let reglages = lire();
let pannes = {};
let capteurs = {};
let dernierReleve = 0;
let priseClimCoupee = false;

function lire() {
  if (!existsSync(FICHIER)) return nettoyerReglages();
  try {
    return nettoyerReglages(JSON.parse(readFileSync(FICHIER, 'utf-8')));
  } catch (err) {
    console.warn('[alertes] réglages illisibles :', err.message);
    return nettoyerReglages();
  }
}

/** Alertes que l'on veut recevoir. */
export const getReglagesAlertes = () => reglages;

/** @param {{air?: boolean, panne?: boolean, pile?: boolean, clim?: boolean, conso?: boolean, nuit?: boolean,
 *   nuitDebut?: string, nuitFin?: string}} patch Une valeur invalide est ignorée. */
export function changerReglagesAlertes(patch) {
  const suivants = nettoyerReglages(patch, reglages);
  mkdirSync(dataDir, { recursive: true });
  const tmp = `${FICHIER}.tmp`;
  writeFileSync(tmp, JSON.stringify(suivants), 'utf-8');
  renameSync(tmp, FICHIER);
  reglages = suivants;
  return reglages;
}

/** Lit une liste d'appareils ; si l'intégration entière échoue, elle compte pour un. */
async function lireListe(lecture, id, nom) {
  try {
    const liste = await lecture();
    return liste.map((a) => ({
      id: a.id,
      nom: nomDe(a.id),
      ok: !a.error && a.available !== false,
      on: a.on,
    }));
  } catch {
    return [{ id, nom, ok: false }];
  }
}

const lireUn = (lecture, id, nom) =>
  lecture().then(
    () => [{ id, nom, ok: true }],
    () => [{ id, nom, ok: false }]
  );

/** Interroge les appareils du logement, sans rien leur commander. */
async function relever(now) {
  const prises = isKasaConfigured() ? await lireListe(getAllPlugStatuses, 'kasa', 'Prises Kasa') : [];
  priseClimCoupee = prises.some((p) => p.id === clim?.powerPlugId && p.ok && p.on === false);
  const listes = await Promise.all([
    process.env.HUE_BRIDGE_IP && process.env.HUE_API_KEY
      ? lireUn(getLights, 'hue', 'Pont Philips Hue')
      : [],
    isYeelightConfigured() ? lireListe(getAllStripStatuses, 'yeelight', 'Rubans Yeelight') : [],
    isMatterConfigured() ? lireListe(getAllMatterStatuses, 'matter', 'Prises Matter') : [],
    // Prise coupée (départ) : la clim se tait, ce n'est pas une panne.
    isMideaConfigured() && !priseClimCoupee ? lireUn(getMideaStatus, 'midea', 'Clim Midea') : [],
  ]);
  // Broker injoignable : un seul message, et le suivi des thermomètres reste en l'état.
  let zigbee = [];
  if (parseZigbeeSensors().size) {
    try {
      capteurs = suivreCapteurs(capteurs, await getAllZigbeeSensorStatuses(), now);
    } catch {
      zigbee = [{ id: 'zigbee', nom: 'Thermomètres Zigbee', ok: false }];
    }
  }
  pannes = suivrePannes(pannes, [...prises, ...listes.flat(), ...zigbee], now);
}

/**
 * Alertes en cours, selon les réglages.
 * @param {{releve?: boolean}} [options] `releve` : interroge aussi les appareils (toutes les 2 min).
 */
export async function getAlertes({ releve = false } = {}) {
  const now = Date.now();
  if (releve && (reglages.panne || reglages.pile || reglages.clim) && now - dernierReleve >= RELEVE_MS) {
    dernierReleve = now;
    await relever(now);
  }
  const { available, items, partiel = false } = await getOrionNotifications();
  const chauffage = priseClimCoupee ? [] : alertesChauffage(getClimateProgram(), now);
  return {
    available,
    partiel,
    items: filtrerAlertes(
      [...items, ...alertesPannes(pannes, now), ...alertesCapteurs(capteurs, now), ...chauffage],
      reglages
    ),
  };
}
