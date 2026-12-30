/**
 * Consigne de la clim au degré entier : elle ne connaît pas les demi-degrés.
 * Une demie descend (20,5 donne 20). Même règle dans `server/climateScheduleCore.js`.
 * @param {number} valeur
 * @returns {number}
 */
export const arrondirConsigne = (valeur) => Math.ceil(Number(valeur) - 0.5);

/** Accorde un libellé enregistré avant l'arrondi : « Confort soir · 20,5° » → « 20° ». */
export const libelleEntier = (libelle) => libelle.replace(/(\d+)[.,]5(?=\s?°)/g, '$1');
