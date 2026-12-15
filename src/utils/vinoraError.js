/**
 * Libellé court et lisible pour la carte Cave à vin, à partir de l'erreur
 * remontée par le pont serveur (distingue une config manquante d'un jeton ou
 * d'un problème réseau sans exposer de détail technique dans la carte).
 * @param {string|null|undefined} message
 * @returns {string}
 */
export function vinoraErrorLabel(message) {
  if (!message) return 'Vinora indisponible';
  if (/non configurée/i.test(message)) return 'Vinora non configuré';
  if (/jeton|401|403|invalide/i.test(message)) return 'Vinora : jeton refusé';
  if (/délai|abort|timeout/i.test(message)) return 'Vinora : délai dépassé';
  if (/injoignable|ECONNREFUSED|ENOTFOUND|fetch failed|network/i.test(message)) {
    return 'Vinora injoignable';
  }
  if (/introuvable|404/i.test(message)) return 'Vinora : pont introuvable';
  return 'Vinora indisponible';
}
