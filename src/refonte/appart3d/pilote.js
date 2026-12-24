import Moteur from './moteur';
import { PLONGEE, cadrer, deFace, nouvelleVue, situer, tour36 } from './camera';

/** Agrandissement et position (en %) de la pièce ouverte. */
const ZOOM = 1.45;
const CENTRE_X = 36;
const CENTRE_Y = 50;
/** Largeur prise à droite par un panneau ouvert, avec une marge, en pixels. */
const PANNEAU = 436;
/** Pixels de glissement pour dix degrés de rotation. */
const PIXELS_PAR_PAS = 34;
const PLONGEE_MIN = 20;
const PLONGEE_MAX = 72;
/** Au-delà, la 3D est abandonnée jusqu'au prochain chargement de la page. */
const PERTES_MAX = 3;

const borner = (v, min, max) => Math.max(min, Math.min(max, v));

/**
 * Conduit la vue de l'appartement : gestes, élan, dessin et étiquettes.
 * Tout se passe hors de React pour rester fluide ; seuls `cote` (vue tournée) et
 * `toile` (canevas à recréer) lui sont remontés par `surEtat`.
 */
export default class Pilote {
  constructor(etiquettes) {
    this.etiquettes = etiquettes;
    this.vue = nouvelleVue();
    this.elements = {};
    this.ecarts = {};
    this.noeuds = {};
    this.lampes = { lum: {}, teintes: {}, jour: false };
    this.piece = null;
    this.pertes = 0;
    this.surEtat = () => {};
  }

  /** Mémorise un nœud de la scène (`scene`, `zoom`, `photos`, `toile`, `mot`). */
  noeud(nom) {
    this.refs ??= {};
    return (this.refs[nom] ??= (el) => {
      this.noeuds[nom] = el;
    });
  }

  /** Mémorise l'élément d'une étiquette. */
  etiquette(id) {
    this.refsE ??= {};
    return (this.refsE[id] ??= (el) => {
      this.elements[id] = el;
    });
  }

  monter(surEtat) {
    this.fini = false;
    this.surEtat = surEtat;
    this.surTaille = () => {
      this.placer(0);
      if (this.actif) this.peindre();
    };
    window.addEventListener('resize', this.surTaille);
    this.placer(0);
  }

  demonter() {
    this.fini = true;
    this.surEtat = () => {};
    window.removeEventListener('resize', this.surTaille);
    cancelAnimationFrame(this.image);
    cancelAnimationFrame(this.fondu);
    [this.t1, this.t2, this.t3].forEach(clearTimeout);
    this.image = 0;
    this.moteur?.fermer();
    this.moteur = null;
    this.actif = false;
    this.vue = nouvelleVue();
  }

  calme() {
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  }

  mot(texte) {
    const el = this.noeuds.mot;
    if (!el) return;
    el.textContent = texte;
    el.style.opacity = texte ? 1 : 0;
  }

  // --- Chargement et dessin -------------------------------------------------

  /** Charge la 3D au premier contact ; sans effet ensuite. */
  preparer() {
    const { vue } = this;
    const { toile } = this.noeuds;
    if (this.moteur || vue.echec || !toile || this.fini) return;
    this.t1 = setTimeout(() => {
      if (!vue.pret && !deFace({ s: vue.a, es: vue.e })) this.mot('La 3D se charge…');
    }, 350);
    try {
      const moteur = new Moteur(toile);
      this.moteur = moteur;
      toile.addEventListener('webglcontextlost', () => this.perdre(moteur), { once: true });
      moteur.voulu = this.lampes;
      moteur
        .charger()
        .then(() => {
          if (this.fini || this.moteur !== moteur || !moteur.pret) return;
          clearTimeout(this.t1);
          this.mot('');
          vue.pret = true;
          if (moteur.voulu !== this.lampes) this.eclairer(this.lampes);
          this.rattrape = 500;
          this.animer();
        })
        .catch((err) => this.moteur === moteur && this.renoncer(err));
    } catch (err) {
      this.renoncer(err);
    }
  }

  /** Revient aux images de face et libère la carte graphique. */
  arreter3d() {
    const { vue, noeuds } = this;
    clearTimeout(this.t1);
    clearTimeout(this.t2);
    cancelAnimationFrame(this.fondu);
    this.moteur?.fermer();
    this.moteur = null;
    this.actif = false;
    this.but = this.elan = null;
    Object.assign(vue, { pret: false, bouge: false, a: 0, s: 0, e: PLONGEE, es: PLONGEE });
    if (noeuds.toile) noeuds.toile.style.opacity = 0;
    if (noeuds.photos) noeuds.photos.style.visibility = 'visible';
    this.signaler();
    this.placer(0);
  }

  /** L'appareil a repris la carte graphique (mise en veille…) : on repart d'un canevas neuf. */
  perdre(moteur) {
    if (this.fini || this.moteur !== moteur) return;
    this.pertes += 1;
    if (this.pertes >= PERTES_MAX) {
      this.renoncer(new Error('contexte perdu'));
      return;
    }
    this.arreter3d();
    this.surEtat({ toile: this.pertes });
  }

  renoncer(err) {
    if (this.fini) return;
    console.warn('[3D]', err?.message);
    this.arreter3d();
    this.vue.echec = true;
    this.mot('La 3D ne marche pas sur cet appareil : la vue de face reste affichée.');
    this.t3 = setTimeout(() => this.mot(''), 5000);
  }

  /** @param {{lum: Object, teintes: Object, jour: boolean}} lampes */
  eclairer(lampes) {
    this.lampes = lampes;
    if (!this.moteur?.pret) return;
    this.moteur
      .eclairer(lampes)
      .then(() => this.peindre())
      .catch((err) => console.warn('[3D] lumière', err?.message));
  }

  /** Dessine la vue si elle est tournée ; de face, les images suffisent. */
  peindre() {
    const { vue, moteur } = this;
    const { toile, photos } = this.noeuds;
    if (!moteur?.pret || this.fini || !toile) return;
    if (deFace(vue) && !vue.bouge) {
      if (!this.actif) return;
      this.actif = false;
      clearTimeout(this.t2);
      this.dessiner(1);
      photos.style.visibility = 'visible';
      toile.style.transition = 'opacity .3s ease';
      toile.style.opacity = 0;
      return;
    }
    if (vue.bouge) this.mesurer();
    const encore = this.dessiner(vue.bouge ? this.qualite : 1);
    if (!this.actif) {
      this.actif = true;
      toile.style.transition = 'opacity .12s linear';
      toile.style.opacity = 1;
      clearTimeout(this.t2);
      this.t2 = setTimeout(() => {
        if (this.actif) photos.style.visibility = 'hidden';
      }, 160);
    }
    if (encore && !vue.bouge) {
      cancelAnimationFrame(this.fondu);
      this.fondu = requestAnimationFrame(() => this.peindre());
    }
  }

  /** Baisse la finesse pendant la rotation si l'appareil peine. */
  mesurer() {
    const maintenant = performance.now();
    const duree = maintenant - (this.precedent || 0);
    this.precedent = maintenant;
    if (duree >= 120) return;
    this.moyenne = (this.moyenne || 16) * 0.85 + duree * 0.15;
    if (this.moyenne > 23 && this.qualite > 0.5) {
      this.qualite = Math.max(0.5, this.qualite * 0.85);
      this.moyenne = 16;
    }
  }

  dessiner(qualite) {
    const { toile } = this.noeuds;
    const { vue } = this;
    const densite = Math.min(window.devicePixelRatio || 1, 2.25) * qualite;
    const affichee = toile.getBoundingClientRect().width;
    const l = Math.max(16, Math.max(affichee, vue.bouge ? 0 : toile.offsetWidth) * densite);
    const k = Math.min(1, Math.sqrt(2600000 / (l * l * 0.5625)));
    const w = Math.max(1, Math.round((l * k) / 16)) * 16;
    return this.moteur.dessiner(cadrer(vue.s, vue.es), w, (w / 16) * 9);
  }

  // --- Mouvement ------------------------------------------------------------

  animer() {
    if (this.image || this.fini) return;
    this.t0 = 0;
    this.image = requestAnimationFrame((t) => this.avancer(t));
  }

  signaler() {
    const { scene } = this.noeuds;
    if (scene) scene.dataset.bouge = this.vue.bouge ? 'oui' : 'non';
    const cote = !deFace(this.vue);
    if (cote !== this.cote) {
      this.cote = cote;
      this.surEtat({ cote });
    }
  }

  avancer(t) {
    const { vue } = this;
    const dt = this.t0 ? Math.min(50, t - this.t0) : 16;
    this.t0 = t;
    this.image = 0;
    if (!vue.pret) {
      // Le geste fait pendant le chargement est gardé, pas son élan.
      this.elan = null;
      if (vue.echec) this.but = null;
      return;
    }
    if (this.but) this.approcher(dt);
    else if (this.elan) this.glisserSeul(dt);
    const k = 1 - Math.exp(-dt / (this.rattrape > 0 ? 130 : 20));
    this.rattrape = (this.rattrape || 0) - dt;
    vue.s += (vue.a - vue.s) * k;
    vue.es += (vue.e - vue.es) * k;
    const fini =
      !this.geste &&
      !this.but &&
      !this.elan &&
      Math.abs(vue.a - vue.s) < 0.003 &&
      Math.abs(vue.e - vue.es) < 0.03;
    if (fini) {
      const m = tour36(vue.a);
      vue.a = vue.s = m < 0.004 || m > 35.996 ? 0 : m;
      vue.es = vue.e;
    }
    vue.bouge = !fini;
    this.signaler();
    this.peindre();
    const reste = this.placer(dt);
    if (!fini || reste) this.image = requestAnimationFrame((q) => this.avancer(q));
  }

  approcher(dt) {
    const { but, vue } = this;
    but.k = Math.min(1, but.k + dt / but.duree);
    const q = 1 - (1 - but.k) ** 3;
    vue.a = but.a0 + (but.a1 - but.a0) * q;
    vue.e = but.e0 + (but.e1 - but.e0) * q;
    if (but.k >= 1) this.but = null;
  }

  glisserSeul(dt) {
    const { elan, vue } = this;
    vue.a += elan[0] * dt;
    vue.e = borner(vue.e + elan[1] * dt, PLONGEE_MIN, PLONGEE_MAX);
    const frein = Math.exp(-dt / 300);
    elan[0] *= frein;
    elan[1] *= frein;
    if (Math.hypot(elan[0], elan[1] / 10) >= 0.0004) return;
    this.elan = null;
    const m = tour36(vue.a);
    // Lâchée tout près de la face, la vue s'y remet d'elle-même.
    if (Math.min(m, 36 - m) < 0.6 && Math.abs(vue.e - PLONGEE) < 5) {
      this.viser(Math.round(vue.a / 36) * 36, PLONGEE, 350);
    }
  }

  viser(a, e, duree = 800) {
    const { vue } = this;
    if (vue.echec) return;
    this.elan = null;
    if (this.calme()) {
      vue.a = vue.s = a;
      vue.e = vue.es = e;
    } else {
      this.but = { a0: vue.a, a1: a, e0: vue.e, e1: e, k: 0, duree };
    }
    this.preparer();
    this.animer();
  }

  /** Tourne d'un huitième de tour environ. @param {number} pas */
  pivoter(pas) {
    this.viser((this.but ? this.but.a1 : this.vue.a) + pas, this.vue.e);
  }

  revenirDeFace() {
    this.viser(Math.round(this.vue.a / 36) * 36, PLONGEE, 900);
  }

  saisir(e) {
    this.preparer();
    this.but = this.elan = null;
    this.geste = { x: e.clientX, y: e.clientY, a: this.vue.a, e: this.vue.e, traces: [] };
  }

  glisser(e) {
    const { geste, vue } = this;
    if (!geste || vue.echec) return;
    const dx = e.clientX - geste.x;
    const dy = e.clientY - geste.y;
    if (!geste.lance) {
      if (Math.hypot(dx, dy) < 7) return;
      // On ne capture qu'une fois le glissement certain : un simple toucher
      // doit continuer d'atteindre les boutons posés sur la vue.
      Object.assign(geste, { lance: true, x: e.clientX, y: e.clientY });
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }
    vue.a = geste.a - dx / this.pixels;
    vue.e = borner(geste.e + dy * 0.16, PLONGEE_MIN, PLONGEE_MAX);
    const { traces } = geste;
    traces.push([e.timeStamp, vue.a, vue.e]);
    while (traces.length > 2 && e.timeStamp - traces[0][0] > 90) traces.shift();
    this.animer();
  }

  lacher(e) {
    const { geste } = this;
    this.geste = null;
    if (!geste?.lance) return;
    const debut = geste.traces[0];
    const fin = geste.traces.at(-1);
    const dt = fin ? fin[0] - debut[0] : 0;
    if (!this.calme()) {
      const vif = dt > 5 && e.timeStamp - fin[0] < 60;
      this.elan = vif
        ? [
            borner((fin[1] - debut[1]) / dt, -0.03, 0.03),
            borner((fin[2] - debut[2]) / dt, -0.12, 0.12),
          ]
        : [0, 0];
    }
    this.animer();
  }

  abandonner() {
    this.geste = null;
    this.animer();
  }

  // --- Étiquettes -----------------------------------------------------------

  /** Écarte les étiquettes qui se chevauchent, en glissant plutôt qu'en sautant. */
  disposer(dt) {
    const { vue, ecarts } = this;
    const liste = this.etiquettes.map((p) => {
      const [x, y] = situer(p, vue);
      return { id: p.id, x, y, y0: y, l: (62 + p.nom.length * 8.6) / 11 };
    });
    if (vue.pret && !deFace(vue)) {
      for (let k = 0; k < 30; k += 1) {
        liste.forEach((a, i) =>
          liste.slice(i + 1).forEach((b) => {
            const ex = (a.l + b.l) / 2 + 0.4 - Math.abs(a.x - b.x);
            const ey = 7.9 - Math.abs(a.y - b.y);
            if (ex <= 0 || ey <= 0) return;
            const sens = a.y <= b.y ? 1 : -1;
            a.y -= (sens * ey) / 2;
            b.y += (sens * ey) / 2;
          })
        );
      }
    }
    const force = dt ? 1 - Math.exp(-dt / 110) : vue.bouge || this.image ? 0 : 1;
    const limite = dt ? dt * 0.035 : 99;
    this.reste = false;
    liste.forEach((p) => {
      const vise = p.y - p.y0;
      const avant = ecarts[p.id] || 0;
      ecarts[p.id] = avant + borner((vise - avant) * force, -limite, limite);
      if (Math.abs(vise - ecarts[p.id]) > 0.04) this.reste = true;
      else ecarts[p.id] = vise;
      p.y = p.y0 + ecarts[p.id];
    });
    return liste;
  }

  /** Pose les étiquettes et le zoom. Rend `true` s'il reste du mouvement. */
  placer(dt) {
    const liste = this.disposer(dt);
    const mire = this.piece && liste.find((p) => p.id === this.piece);
    liste.forEach((p) => {
      const el = this.elements[p.id];
      if (!el) return;
      let x = mire ? CENTRE_X + ZOOM * (p.x - mire.x) : p.x;
      const y = mire ? CENTRE_Y + ZOOM * (p.y - mire.y) : p.y;
      const visible = !mire || (x < 63 && x > 3 && y > 5 && y < 96);
      // Au bord du séjour, la pastille de la cave passerait sous le panneau.
      const largeur = this.noeuds.scene?.offsetWidth;
      if (mire && p.id === 'cave' && largeur) {
        x = Math.min(x, 100 - ((PANNEAU + el.offsetWidth / 2) / largeur) * 100);
      }
      el.style.left = `${x}%`;
      el.style.top = `${y}%`;
      el.style.opacity = visible ? 1 : 0;
      el.style.visibility = visible ? 'visible' : 'hidden';
    });
    const { zoom } = this.noeuds;
    if (zoom) {
      zoom.style.transform = mire
        ? `translate(${CENTRE_X - ZOOM * mire.x}%, ${CENTRE_Y - ZOOM * mire.y}%) scale(${ZOOM})`
        : 'none';
    }
    return this.reste;
  }

  /** Approche une pièce ou un appareil étiqueté (`null` : tout l'appartement). */
  ouvrir(piece) {
    this.piece = piece;
    this.placer(0);
  }
}

Pilote.prototype.qualite = 1;
Pilote.prototype.pixels = PIXELS_PAR_PAS;
