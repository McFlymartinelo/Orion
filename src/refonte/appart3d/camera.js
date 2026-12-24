/** Plongée de la vue de face, en degrés. */
export const PLONGEE = 35;

/** Angle ramené dans [0, 36[ : un tour complet vaut 36 dizaines de degrés. */
export const tour36 = (angle) => ((angle % 36) + 36) % 36;

/** Écart à la vue de face, en dizaines de degrés. */
const ecartFace = (angle) => {
  const m = tour36(angle);
  return Math.min(m, 36 - m);
};

const coinsDe = ([a, b]) =>
  [a[0], b[0]].flatMap((x) => [a[1], b[1]].flatMap((y) => [a[2], b[2]].map((z) => [x, y, z])));

/** Coins du logement et du balcon, en mètres. */
const COINS = [
  [[-0.35, -11.32, -0.25], [5.73, 0.25, 2.51]],
  [[-1.86, -3.42, -0.2], [-0.35, 0.25, 1.04]],
].flatMap(coinsDe);

/**
 * Caméra orthographique ; elle recule si le logement dépasse du cadre.
 * @param {number} angle Dizaines de degrés.
 * @param {number} [plongee] Degrés.
 * @returns {{r: number[], u: number[], d: number[], c: number[], s: number}}
 */
export function cadrer(angle, plongee = PLONGEE) {
  const h = ((-45 + 10 * angle) * Math.PI) / 180;
  const e = (plongee * Math.PI) / 180;
  const [x, y, se, ce] = [Math.cos(h), Math.sin(h), Math.sin(e), Math.cos(e)];
  const t = Math.min(1, ecartFace(angle) / 5);
  const k = t * t * (3 - 2 * t);
  const r = [-y, x, 0];
  const u = [-se * x, -se * y, ce];
  const c = [1.94 + 0.44 * k, -5.54, 0.8 + 0.18 * k];
  const hauteur = (q) => u[0] * (q[0] - c[0]) + u[1] * (q[1] - c[1]) + u[2] * (q[2] - c[2]);
  const large = Math.max(...COINS.map((q) => Math.abs(hauteur(q)))) * 3.556;
  return { r, u, d: [ce * x, ce * y, se], c, s: Math.max(16.9177 + 1.3851 * k, large) };
}

/** Vue de départ : `a`, `e` = visés ; `s`, `es` = affichés. */
export const nouvelleVue = () => ({
  a: 0,
  s: 0,
  e: PLONGEE,
  es: PLONGEE,
  pret: false,
  bouge: false,
  echec: false,
});

/** La vue affichée est-elle exactement celle des images de face ? */
export const deFace = (vue) => ecartFace(vue.s) < 0.002 && Math.abs(vue.es - PLONGEE) < 0.05;

/** Point du logement (mètres) → position dans l'image, en %. */
export function projeter(q, angle, plongee) {
  const v = cadrer(angle, plongee);
  const sur = (m) => m[0] * (q[0] - v.c[0]) + m[1] * (q[1] - v.c[1]) + m[2] * (q[2] - v.c[2]);
  return [50 + (sur(v.r) / v.s) * 100, 50 - (sur(v.u) / (v.s * 0.5625)) * 100];
}

/** Inverse de `projeter` pour la vue de face, à une hauteur donnée. */
function ancrer(x, y, hauteur) {
  const v = cadrer(0);
  const m = ((x - 50) / 100) * v.s;
  const n = ((50 - y) / 100) * v.s * 0.5625;
  const w = (hauteur - v.c[2] - n * v.u[2]) / v.d[2];
  return [0, 1, 2].map((j) => v.c[j] + m * v.r[j] + n * v.u[j] + w * v.d[j]);
}

/** Appareils étiquetés : position dans le logement (m) et décalage vers le haut (%). */
const APPAREILS = {
  clim: { point: [0.19, -1.18, 0.65], monte: 6 },
  cave: { point: [5.41, -0.1, 1.27], monte: 4 },
};

/**
 * Position d'une étiquette (en %) pour la vue affichée. De face, on garde la
 * place réglée à la main ; en tournant, elle glisse vers le centre de la pièce.
 * @param {{id: string, x?: number, y?: number, centre?: number[]}} etiquette
 * @param {Object} vue
 * @returns {number[]}
 */
export function situer({ id, x, y, centre }, vue) {
  const appareil = APPAREILS[id];
  if (appareil) {
    const [cx, cy] = projeter(appareil.point, vue.s, vue.es);
    return [cx, cy - appareil.monte];
  }
  if (!vue.pret || deFace(vue)) return [x, y];
  const a = ancrer(x, y, 0.5);
  const k = Math.min(1, ecartFace(vue.s) / 4);
  return projeter(
    [a[0] + (centre[0] - a[0]) * k, a[1] + (centre[1] - a[1]) * k, 0.5],
    vue.s,
    vue.es
  );
}
