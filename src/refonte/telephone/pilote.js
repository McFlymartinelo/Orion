import Pilote from '../appart3d/pilote';
import { situer } from '../appart3d/camera';

/** Largeur de l'image à l'échelle 1, en pixels ; son format est 16/9. */
const LARGEUR = 1250;
const HAUTEUR = LARGEUR * 0.5625;
/** Scène pour laquelle les cadrages ont été réglés. */
const SCENE = { l: 424, h: 500 };

/** Part de la hauteur de l'image occupée par l'appartement entier. */
const PLEIN = 0.95;
/** Demi-hauteur de la pastille de la clim, avec son espace sous le titre. */
const PASTILLE = 30;

/** Point visé (en %) et agrandissement pour chaque pièce. */
const CADRAGES = {
  tout: [50, 50, 0.39],
  sejour: [71, 31, 0.64],
  cuisine: [54, 36, 0.98],
  chambre2: [42, 50, 0.95],
  chambre1: [28, 62, 0.95],
  sdb: [41, 82, 1.05],
  entree: [66, 57, 1.05],
  degagement: [52, 62, 1.1],
  wc: [55, 76, 1.15],
};

/** Vue de l'appartement cadrée en hauteur : une pièce remplit la largeur du téléphone. */
export default class PiloteTelephone extends Pilote {
  /** @param {Array<{id: string, centre: number[]}>} pieces */
  constructor(pieces) {
    super([]);
    this.pieces = pieces;
  }

  monter(surEtat) {
    super.monter(surEtat);
    // Un titre qui passe sur deux lignes repousse l'appartement.
    const { titre } = this.noeuds;
    if (!titre || typeof ResizeObserver === 'undefined') return;
    this.guet = new ResizeObserver(() => this.placer());
    this.guet.observe(titre);
  }

  demonter() {
    this.guet?.disconnect();
    this.guet = null;
    super.demonter();
  }

  /** Pose l'image, le ciel et la pastille de la clim. */
  placer() {
    const { scene, zoom, titre, bas } = this.noeuds;
    if (!scene || !zoom) return false;
    const { offsetWidth: l, offsetHeight: h } = scene;
    const [x0, y0, agrandi] = CADRAGES[this.piece ?? 'tout'];
    const piece = this.pieces.find((p) => p.id === this.piece);
    // Place libre entre le titre et les pièces ; couché, les pièces sont à côté.
    const haut = titre ? titre.offsetTop + titre.offsetHeight : 0;
    const libre = Math.max(120, (bas?.offsetTop || h) - haut);
    let k = agrandi * Math.min(1.15, l / SCENE.l, h / SCENE.h);
    if (!piece) k = Math.min(k, libre / (HAUTEUR * PLEIN));
    const [x, y] = piece ? situer({ ...piece, x: x0, y: y0 }, this.vue) : [x0, y0];
    const milieu = haut + libre / 2;
    const enX = (p) => ((p - x) / 100) * LARGEUR * k;
    const enY = (p) => milieu + ((p - y) / 100) * HAUTEUR * k;
    zoom.style.transform = `translate(${enX(0)}px, ${enY(0)}px) scale(${k})`;
    scene.style.background = `linear-gradient(var(--r-haut) ${enY(0)}px, var(--r-milieu) ${enY(50)}px, var(--r-bas) ${enY(100)}px)`;

    scene.style.setProperty('--r-sous-titre', `${haut}px`);

    const clim = this.elements.clim;
    if (clim) {
      const [cx, cy] = situer({ id: 'clim' }, this.vue);
      const marge = l / 2 - 76;
      const visible = !piece || piece.id === 'sejour';
      clim.style.left = `${l / 2 + Math.max(-marge, Math.min(marge, enX(cx)))}px`;
      clim.style.top = `${Math.max(haut + PASTILLE, enY(cy))}px`;
      clim.style.visibility = visible ? 'visible' : 'hidden';
      clim.style.opacity = visible ? 1 : 0;
    }
    return false;
  }
}

/** Sur un petit écran, un même geste du pouce doit tourner davantage. */
PiloteTelephone.prototype.pixels = 19;
