import { cleBandeau } from '../../store/useNotificationsStore';

/** Une alerte ordinaire plus vieille que ça ne s'annonce plus : elle est dans la liste. */
const FRAICHE_MS = 2 * 60 * 1000;
const HEURE = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

export const heureDe = (t) => HEURE.format(t);
export const estUrgente = (a) => a.severity === 'critical';

/** Problèmes encore présents ; les simples informations n'en sont pas. */
export const enCours = (journal) =>
  journal.filter((a) => a.fin == null && a.severity !== 'info');

/** Le reste de la journée, du plus récent au plus ancien. */
export function plusTot(journal, now) {
  const minuit = new Date(now).setHours(0, 0, 0, 0);
  return journal
    .filter((a) => (a.fin != null || a.severity === 'info') && a.debut >= minuit)
    .sort((a, b) => b.debut - a.debut);
}

/** Texte d'une alerte en cours, avec son conseil. */
export const texteEnCours = (a) => [a.message, a.conseil].filter(Boolean).join(' ');

/** Texte d'une alerte passée. */
export const textePasse = (a) =>
  [a.message, a.resolue && a.fin != null && `Retour à la normale à ${heureDe(a.fin)}.`]
    .filter(Boolean)
    .join(' ');

/**
 * Alerte à annoncer maintenant : l'urgente d'abord, sinon la plus récente.
 * @param {{journal: Array, fermes: string[], calme: boolean, test: Object|null}} etat
 * @param {number} now
 * @returns {Object|null}
 */
export function aAnnoncer({ journal, fermes, calme, test }, now) {
  const candidates = journal.filter((a) => {
    if (a.fin != null || a.rappelA > now || fermes.includes(cleBandeau(a))) return false;
    return estUrgente(a) || (!calme && now - a.alerteA < FRAICHE_MS);
  });
  candidates.sort((a, b) => estUrgente(b) - estUrgente(a) || b.alerteA - a.alerteA);
  const premiere = candidates[0] ?? null;
  return premiere && estUrgente(premiere) ? premiere : (test ?? premiere);
}
