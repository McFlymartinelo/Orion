const DAY_LABEL = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' });
const WEEKDAY_LABEL = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' });
const MONTH_LABEL = new Intl.DateTimeFormat('fr-FR', { month: 'short' });

/**
 * « 2025-12-24 » → « 24/12 ».
 * @param {string} date Date ISO `yyyy-mm-dd`.
 * @returns {string} Date courte au format français.
 */
export function shortDate(date) {
  return DAY_LABEL.format(new Date(`${date}T12:00:00`));
}

/**
 * « mercredi » → « Mercredi ».
 * @param {string} date Date ISO `yyyy-mm-dd`.
 * @returns {string} Jour de la semaine capitalisé.
 */
export function weekdayLabel(date) {
  const label = WEEKDAY_LABEL.format(new Date(`${date}T12:00:00`));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * « 2025-12 » → « déc. » (année ajoutée si ce n'est pas l'année en cours).
 * @param {string} monthKey Mois ISO `yyyy-mm`.
 * @returns {string} Libellé court du mois.
 */
export function shortMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const label = MONTH_LABEL.format(new Date(year, month - 1, 1)).replace('.', '');
  return year === new Date().getFullYear() ? label : `${label} ${String(year).slice(-2)}`;
}
