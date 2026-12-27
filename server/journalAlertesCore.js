// Logique pure du journal des alertes : ouverture, retour à la normale, rappel.

import { reglageDe } from './alertesCore.js';
import { notificationKey } from './notificationCore.js';

/** Un même problème qui revient dans ce délai continue l'alerte précédente. */
const REPRISE_MS = 15 * 60 * 1000;
const GARDE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX = 200;
const GRAVITE = { info: 0, warning: 1, critical: 2 };
/** Familles mesurées : sans relevé, on ne sait pas si l'alerte est finie. */
const MESUREES = ['climate', 'energy'];

/** Le CO₂ élevé puis critique est un seul problème, qui s'aggrave. */
function sujetDe(item) {
  if (String(item.id).startsWith('co2-')) return 'co2';
  return String(item.id).startsWith('panne-') ? item.id : notificationKey(item);
}

const estPanne = (sujet) => sujet.startsWith('panne-');
const estGroupe = (sujet) => sujet === 'panne-groupe';

/** Une panne qui rejoint (ou quitte) l'alerte groupée n'est pas réparée pour autant. */
const changeDeGroupe = (sujet, presents) =>
  estPanne(sujet) &&
  [...presents].some((s) => estPanne(s) && (estGroupe(sujet) || estGroupe(s)));

/** Démarrages et coupures sont des faits, pas des problèmes qui durent. */
const estPonctuelle = (item) => item.type === 'heating';

function terminer(entree, now, resolue) {
  const { pic, ...reste } = entree;
  return { ...reste, ...pic, fin: now, resolue: resolue && !entree.ponctuelle, rappelA: null };
}

/**
 * Met le journal à jour d'après les alertes en cours.
 * `alerteA` est l'heure de la dernière annonce : elle change quand il faut
 * montrer un nouveau bandeau (nouvelle alerte, aggravation, rappel).
 * @param {Array<Object>} journal Du plus récent au plus ancien.
 * @param {Array<Object>} items Alertes en cours, déjà filtrées par les réglages.
 * @param {{now: number, reglages?: Object, partiel?: boolean}} contexte `partiel` : capteurs muets.
 * @returns {Array<Object>}
 */
export function suivreJournal(journal, items, { now, reglages = {}, partiel = false }) {
  const parSujet = new Map(items.map((item) => [sujetDe(item), item]));
  const presents = new Set(parSujet.keys());

  const suite = journal.map((e) => {
    const item = parSujet.get(e.sujet);
    const reprise = e.fin != null && !e.ponctuelle && now - e.fin < REPRISE_MS;
    if (item && (e.fin == null || reprise)) {
      parSujet.delete(e.sujet);
      const contenu = {
        severity: item.severity,
        title: item.title,
        message: item.message ?? '',
        conseil: item.conseil ?? '',
      };
      const avant = e.pic ?? e;
      // Un CO₂ qui oscille autour du seuil ne relance pas un bandeau à chaque relevé.
      const aggravee =
        GRAVITE[item.severity] > GRAVITE[e.severity] &&
        (GRAVITE[item.severity] > GRAVITE[avant.severity] || now - e.alerteA >= REPRISE_MS);
      const pic = GRAVITE[item.severity] >= GRAVITE[avant.severity] ? contenu : avant;
      return {
        ...e,
        ...contenu,
        pic: { severity: pic.severity, title: pic.title, message: pic.message, conseil: pic.conseil },
        fin: null,
        resolue: false,
        ...(aggravee && { alerteA: now, rappelA: null }),
      };
    }
    if (item || e.fin != null) return e;
    const coupee = reglages[e.reglage] === false;
    if (partiel && !coupee && MESUREES.includes(e.type)) return e;
    return terminer(e, now, !coupee && !changeDeGroupe(e.sujet, presents));
  });

  const nouvelles = [...parSujet].map(([sujet, item]) => ({
    id: `${sujet}@${now}`,
    sujet,
    reglage: reglageDe(item),
    type: item.type ?? 'system',
    severity: item.severity ?? 'info',
    title: item.title,
    message: item.message ?? '',
    conseil: item.conseil ?? '',
    ponctuelle: estPonctuelle(item),
    debut: now,
    fin: null,
    resolue: false,
    alerteA: now,
    rappelA: null,
  }));

  return [...nouvelles, ...suite]
    .filter((e) => e.fin == null || now - e.fin < GARDE_MS)
    .slice(0, MAX);
}

/**
 * Met une alerte en sourdine jusqu'à `rappelA`.
 * @returns {Array<Object>|null} `null` si l'alerte n'est plus en cours.
 */
export function reporter(journal, id, rappelA) {
  if (!journal.some((e) => e.id === id && e.fin == null)) return null;
  return journal.map((e) => (e.id === id ? { ...e, rappelA } : e));
}

/**
 * Réveille les alertes dont le rappel est arrivé.
 * @returns {{journal: Array<Object>, rappelees: Set<string>}} `rappelees` : sujets à renvoyer.
 */
export function echoirRappels(journal, now) {
  const dus = journal.filter((e) => e.fin == null && e.rappelA != null && e.rappelA <= now);
  const ids = new Set(dus.map((e) => e.id));
  return {
    journal: ids.size
      ? journal.map((e) => (ids.has(e.id) ? { ...e, alerteA: now, rappelA: null } : e))
      : journal,
    rappelees: new Set(dus.map((e) => e.sujet)),
  };
}

/**
 * Heure comprise dans la plage calme, qui peut passer minuit. Deux heures égales : pas de calme.
 * @param {number} now
 * @param {{nuitDebut: string, nuitFin: string}} reglages Heures « HH:MM ».
 */
export function estLaNuit(now, { nuitDebut, nuitFin }) {
  const d = new Date(now);
  const heure = [d.getHours(), d.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':');
  return nuitDebut <= nuitFin
    ? heure >= nuitDebut && heure < nuitFin
    : heure >= nuitDebut || heure < nuitFin;
}

/**
 * Alertes à envoyer au téléphone : ni reportées, ni retenues par le calme de nuit.
 * @param {Array<Object>} items
 * @param {Array<Object>} journal
 * @param {boolean} calme
 */
export function aEnvoyer(items, journal, calme) {
  const reportes = new Set(
    journal.filter((e) => e.fin == null && e.rappelA != null).map((e) => e.sujet)
  );
  return items.filter(
    (item) => !reportes.has(sujetDe(item)) && (!calme || item.severity === 'critical')
  );
}

/** Retire des envois passés ceux des sujets à rappeler. */
export function oublierEnvois(sent, items, sujets) {
  const cles = items.filter((i) => sujets.has(sujetDe(i))).map(notificationKey);
  return Object.fromEntries(Object.entries(sent).filter(([cle]) => !cles.includes(cle)));
}

/** Entrées utiles à l'écran : en cours, ou d'aujourd'hui. */
export function journalDuJour(journal, now) {
  const minuit = new Date(now).setHours(0, 0, 0, 0);
  return journal.filter((e) => e.fin == null || e.debut >= minuit || e.fin >= minuit);
}
