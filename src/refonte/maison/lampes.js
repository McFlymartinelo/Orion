import { DEVICE_TYPES } from '../../data/mockData';
import useOrionStore from '../../store/useOrionStore';
import { hexToRgb, kelvinToHex } from '../../utils/hueColor';

/** Blanc chaud des lampes et couleur d'accent de l'interface. */
export const CHAUD = '#ffdca8';

/** Luminosité donnée à une lampe rallumée alors qu'elle était réglée à zéro. */
const NIVEAU_DEFAUT = 60;

/**
 * Luminaires tels qu'on les voit chez soi. La clé est celle des lumières 3D ;
 * `couleur` : le luminaire est coloré, on propose donc un choix de teintes.
 */
export const LAMPES = {
  lustre: {
    nom: 'Lustre',
    piece: 'sejour',
    ids: ['hue-salon-1', 'hue-salon-2', 'hue-sam-3', 'hue-sam-2', 'hue-sam-1'],
  },
  bande: { nom: 'Ruban du salon', piece: 'sejour', ids: ['yeelight-sejour'], couleur: true },
  hueplay: {
    nom: 'Lampes de la TV',
    piece: 'sejour',
    ids: ['hueplay-tv-gauche', 'hueplay-tv-droite'],
    couleur: true,
  },
  ruban: { nom: 'Ruban de la TV', piece: 'sejour', ids: ['yeelight-tv'], couleur: true },
  cuisine: { nom: 'Plafonnier', piece: 'cuisine', ids: ['hue-cuisine'] },
  bureau: { nom: 'Plafonnier', piece: 'chambre2', ids: ['hue-bureau'] },
  lampes: {
    nom: 'Lampes du bureau',
    piece: 'chambre2',
    ids: ['hueplay-bureau-gauche', 'hueplay-bureau-droite'],
    couleur: true,
  },
  chambre: { nom: 'Plafonnier', piece: 'chambre1', ids: ['hue-chambre-1'] },
  sdb: { nom: 'Plafonnier', piece: 'sdb', ids: ['yeelight-sdb'] },
  entree: { nom: 'Plafonnier', piece: 'entree', ids: ['hue-entree'] },
  degagement: { nom: 'Plafonnier', piece: 'degagement', ids: ['hue-degagement'] },
  wc: { nom: 'Plafonnier', piece: 'wc', ids: ['hue-wc'] },
};

const CLES = Object.keys(LAMPES);

/**
 * Pièces du plan : place du nom sur la vue de face (en %) et centre au sol
 * (en mètres). `f` : le nom est féminin.
 */
export const PIECES = [
  { id: 'sejour', nom: 'Séjour', x: 70, y: 36, centre: [2.4, -2.2] },
  { id: 'cuisine', nom: 'Cuisine', f: true, x: 52.5, y: 41, centre: [1.5, -4.6] },
  { id: 'chambre2', nom: 'Bureau', x: 42, y: 53, centre: [1.6, -7] },
  { id: 'entree', nom: 'Entrée', f: true, x: 67, y: 56, centre: [4.4, -4.6] },
  { id: 'chambre1', nom: 'Chambre', f: true, x: 27, y: 66, centre: [1.6, -9.4] },
  { id: 'degagement', nom: 'Dégagement', x: 52, y: 64, centre: [3.7, -7.2] },
  { id: 'wc', nom: 'WC', x: 56, y: 75, centre: [4.9, -8.3] },
  { id: 'sdb', nom: 'Salle de bain', f: true, x: 40, y: 83, centre: [4.6, -10] },
];

/** Une lampe sans identifiant Hue ou Yeelight n'est pas reliée : la commander ne ferait rien. */
const reliee = (d) => Boolean(d?.hueId || d?.yeelightId);
/** @returns {boolean} la lampe est reliée et répond. @param {Object} d */
export const joignable = (d) => reliee(d) && !d.offline && !d.pending;
const allumee = (d) => joignable(d) && Boolean(d.on);

/** Une teinte franche se voit sur l'image ; un blanc garde celle d'origine. */
function estColoree(hex) {
  const [r, g, b] = hexToRgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max <= 0 || (max - min) / max < 0.35) return false;
  // Orangé clair d'une ampoule chaude : rouge > vert > bleu, vert encore fort.
  return !(r === max && g >= b && g / max > 0.6);
}

/**
 * État d'un luminaire, tous appareils confondus.
 * @param {Object} devices Appareils du store.
 * @param {string} cle Clé de `LAMPES`.
 * @returns {{reliee: boolean, joignable: boolean, attente: boolean, on: boolean, niveau: number, allumees: number, total: number, hex: string|null}}
 */
export function etatLampe(devices, cle) {
  const tous = LAMPES[cle].ids.map((id) => devices[id]);
  const connus = tous.filter(joignable);
  const on = connus.filter(allumee);
  const forte = on.reduce(
    (max, d) => (max && (max.brightness ?? NIVEAU_DEFAUT) >= (d.brightness ?? NIVEAU_DEFAUT) ? max : d),
    null
  );
  return {
    reliee: tous.some(reliee),
    joignable: connus.length > 0,
    attente: tous.some((d) => d?.pending),
    on: on.length > 0,
    niveau: forte ? (forte.brightness ?? NIVEAU_DEFAUT) : 0,
    allumees: on.length,
    total: tous.length,
    hex: forte ? (forte.color ?? kelvinToHex(forte.kelvin)) : null,
  };
}

/**
 * Lumières à montrer sur l'appartement.
 * @param {Object} devices
 * @returns {{lum: Object<string, number>, teintes: Object<string, string>}}
 */
export function lumieres(devices) {
  // La cave à vin est toujours éclairée.
  const lum = { cave: 1 };
  const teintes = {};
  CLES.forEach((cle) => {
    const e = etatLampe(devices, cle);
    lum[cle] = e.on ? e.niveau / 100 : 0;
    if (e.on && e.hex && (LAMPES[cle].couleur || estColoree(e.hex))) teintes[cle] = e.hex;
  });
  return { lum, teintes };
}

/**
 * Appareils pour estimer la consommation : une lampe injoignable compte pour
 * éteinte, puisque son état affiché peut dater.
 * @param {Object} devices
 */
export function sansLampesMuettes(devices) {
  const copie = { ...devices };
  Object.values(LAMPES)
    .flatMap((l) => l.ids)
    .filter((id) => copie[id]?.on && !joignable(copie[id]))
    .forEach((id) => {
      copie[id] = { ...copie[id], on: false };
    });
  return copie;
}

/** Clés des luminaires d'une pièce. @param {string} piece */
export const lampesDe = (piece) => CLES.filter((cle) => LAMPES[cle].piece === piece);

/** @returns {boolean} au moins une lampe connue est allumée dans la pièce. */
export const pieceAllumee = (devices, piece) =>
  lampesDe(piece).some((cle) => etatLampe(devices, cle).on);

function regler(ids, on) {
  const { devices, setBrightness, toggleDevice } = useOrionStore.getState();
  ids.forEach((id) => {
    const d = devices[id];
    if (!joignable(d)) return;
    if (on && !d.on && !((d.brightness ?? NIVEAU_DEFAUT) > 0)) setBrightness(id, NIVEAU_DEFAUT);
    else if (Boolean(d.on) !== on) toggleDevice(id);
  });
}

/** Allume ou éteint un luminaire entier. @param {string} cle */
export function basculerLampe(cle) {
  regler(LAMPES[cle].ids, !etatLampe(useOrionStore.getState().devices, cle).on);
}

/** Allume ou éteint toutes les lampes joignables d'une pièce. @param {string} piece */
export function basculerPiece(piece) {
  const on = !pieceAllumee(useOrionStore.getState().devices, piece);
  regler(lampesDe(piece).flatMap((cle) => LAMPES[cle].ids), on);
}

/** Règle la luminosité d'un luminaire. @param {string} cle @param {number} niveau 0 à 100. */
export function reglerNiveau(cle, niveau) {
  const { devices, setBrightness } = useOrionStore.getState();
  LAMPES[cle].ids.filter((id) => joignable(devices[id])).forEach((id) => setBrightness(id, niveau));
}

/**
 * Luminaires qu'un réglage de pièce doit toucher : ceux allumés, sinon tous.
 * @param {string} piece
 */
export function ciblesDe(piece) {
  const { devices } = useOrionStore.getState();
  const cles = lampesDe(piece).filter((cle) => etatLampe(devices, cle).joignable);
  const on = cles.filter((cle) => etatLampe(devices, cle).on);
  return on.length ? on : cles;
}

/** Niveau de la lampe la plus forte d'une pièce, 0 si tout est éteint. */
export const niveauPiece = (devices, piece) =>
  Math.max(0, ...lampesDe(piece).map((cle) => etatLampe(devices, cle).niveau));

/** @returns {boolean} au moins une lampe connue est allumée quelque part. */
export const uneAllumee = (devices) => CLES.some((cle) => etatLampe(devices, cle).on);

/** Éteint toutes les lampes allumées. */
export function toutEteindre() {
  const { devices } = useOrionStore.getState();
  CLES.filter((cle) => etatLampe(devices, cle).on).forEach((cle) => regler(LAMPES[cle].ids, false));
}

/** Teintes proposées ; `null` : blanc chaud. */
export const TEINTES = [
  { nom: 'Blanc chaud', hex: null, vue: CHAUD },
  { nom: 'Rouge', hex: '#ff4a3d', vue: '#ff4a3d' },
  { nom: 'Vert', hex: '#6fe08a', vue: '#6fe08a' },
  { nom: 'Bleu', hex: '#6f93ff', vue: '#6f93ff' },
  { nom: 'Violet', hex: '#b07bff', vue: '#b07bff' },
];

/** Change la teinte d'un luminaire et l'allume au besoin. */
export function choisirTeinte(cle, hex) {
  const { devices, setBrightness, setColor, setKelvin } = useOrionStore.getState();
  LAMPES[cle].ids.filter((id) => joignable(devices[id])).forEach((id) => {
    const d = devices[id];
    const niveau = d.brightness > 0 ? d.brightness : NIVEAU_DEFAUT;
    if (hex) setColor(id, hex);
    else if (d.type === DEVICE_TYPES.YEELIGHT_STRIP) setColor(id, CHAUD);
    else setKelvin(id, 2700);
    // Un changement de couleur Hue remet la lampe à pleine puissance et ne
    // l'allume pas : on renvoie donc la luminosité, qui fait les deux.
    setBrightness(id, niveau);
  });
}

/** Blancs proposés pour les plafonniers. */
export const BLANCS = [
  { nom: 'Chaud', kelvin: 2700 },
  { nom: 'Neutre', kelvin: 4000 },
  { nom: 'Froid', kelvin: 6000 },
].map((b) => ({ ...b, vue: kelvinToHex(b.kelvin) }));

/** Un ruban Yeelight imite les blancs par une couleur ; une ampoule Hue doit savoir les faire. */
const faitLesBlancs = (d) => joignable(d) && Boolean(d.hueId ? d.supportsKelvin : d.yeelightId);

/**
 * Blancs proposés pour un luminaire ; aucun si ses ampoules ne font que varier.
 * @param {Object} devices
 * @param {string} cle
 * @returns {Array<{nom: string, kelvin: number, vue: string, actif: boolean}>}
 */
export function blancsDe(devices, cle) {
  const lampes = LAMPES[cle].ids.map((id) => devices[id]).filter(faitLesBlancs);
  if (LAMPES[cle].couleur || !lampes.length) return [];
  const temoin = lampes.find((d) => d.on);
  return BLANCS.map((b) => ({
    ...b,
    // Le blanc du pont est arrondi, et `kelvin` est vide dès qu'une couleur est posée.
    actif: Boolean(
      temoin &&
        (temoin.hueId
          ? temoin.kelvin && Math.abs(temoin.kelvin - b.kelvin) < 300
          : temoin.color === b.vue)
    ),
  }));
}

/** Change le blanc d'un luminaire et l'allume au besoin. @param {string} cle @param {number} kelvin */
export function choisirBlanc(cle, kelvin) {
  const { devices, setBrightness, setColor, setKelvin } = useOrionStore.getState();
  LAMPES[cle].ids.filter((id) => faitLesBlancs(devices[id])).forEach((id) => {
    if (devices[id].hueId) setKelvin(id, kelvin);
    else setColor(id, kelvinToHex(kelvin));
    setBrightness(id, devices[id].brightness > 0 ? devices[id].brightness : NIVEAU_DEFAUT);
  });
}

/**
 * Titre de la page : ce qui est allumé, en toutes lettres.
 * @param {Object} devices
 * @param {boolean} absent
 */
export function titreMaison(devices, absent) {
  const on = PIECES.filter((p) => pieceAllumee(devices, p.id));
  if (!on.length) {
    if (absent) return 'Personne à la maison';
    const connues = CLES.some((cle) => etatLampe(devices, cle).joignable);
    return connues ? 'Tout est éteint' : 'Lampes injoignables';
  }
  if (on.length === 1) return `${on[0].nom} ${on[0].f ? 'allumée' : 'allumé'}`;
  if (on.length >= 4) return `${on.length} pièces allumées`;
  const noms = on.map((p, i) => (i && p.id !== 'wc' ? p.nom.toLowerCase() : p.nom));
  const accord = on.every((p) => p.f) ? 'allumées' : 'allumés';
  return `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)} ${accord}`;
}
