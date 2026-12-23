import Pilote from '../appart3d/pilote';
import { situer } from '../appart3d/camera';

/** Largeur de l'image à l'échelle 1, en pixels ; son format est 16/9. */
const LARGEUR = 1250;
const HAUTEUR = LARGEUR * 0.5625;
/** Scène pour laquelle les cadrages ont été réglés. */
const SCENE = { l: 424, h: 500 };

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

  /** Pose l'image, le ciel et la pastille de la clim. */
  placer() {
    const { scene, zoom } = this.noeuds;
    if (!scene || !zoom) return false;
    const { offsetWidth: l, offsetHeight: h } = scene;
    const [x0, y0, agrandi] = CADRAGES[this.piece ?? 'tout'];
    const k = agrandi * Math.min(1.15, l / SCENE.l, h / SCENE.h);
    const piece = this.pieces.find((p) => p.id === this.piece);
    const [x, y] = piece ? situer({ ...piece, x: x0, y: y0 }, this.vue) : [x0, y0];
    const milieu = h * (piece ? 0.516 : 0.576);
    const enX = (p) => ((p - x) / 100) * LARGEUR * k;
    const enY = (p) => milieu + ((p - y) / 100) * HAUTEUR * k;
    zoom.style.transform = `translate(${enX(0)}px, ${enY(0)}px) scale(${k})`;
    scene.style.background = `linear-gradient(var(--r-haut) ${enY(0)}px, var(--r-milieu) ${enY(50)}px, var(--r-bas) ${enY(100)}px)`;

    const clim = this.elements.clim;
    if (clim) {
      const [cx, cy] = situer({ id: 'clim' }, this.vue);
      const marge = l / 2 - 76;
      const visible = !piece || piece.id === 'sejour';
      clim.style.left = `${l / 2 + Math.max(-marge, Math.min(marge, enX(cx)))}px`;
      clim.style.top = `${Math.max(piece ? 150 : 110, enY(cy))}px`;
      clim.style.visibility = visible ? 'visible' : 'hidden';
      clim.style.opacity = visible ? 1 : 0;
    }
    return false;
  }
}

/** Sur un petit écran, un même geste du pouce doit tourner davantage. */
PiloteTelephone.prototype.pixels = 19;
