# vraie 3D : remplace tour.py (images tournees)
import json,os,glob
from tour import e,boutons
R3='../r3d/' if os.path.exists('../r3d/moteur.js') else '../../r3d/'
IDS=json.load(open('ids.json'))
def actifs():
    I=json.load(open(R3+'ids3d.json')) if os.path.exists(R3+'ids3d.json') else {}
    A={'modele':I.get('modele','modele'),'albedo':I.get('albedo','albedo')}
    for f in sorted(glob.glob(R3+'web/*.json')):
        n=os.path.basename(f)[:-5];d=json.load(open(f));A[n]=[I.get(n,n),round(d['e'],4),[round(x,3) for x in d['t']]]
    return A
APP_JS='''
class Component extends DCLogic {
  vue() { if (this.props.vue) return this.props.vue; const v = this.v = this.v || neuve(this.props.angle || 0); if (v.pa !== this.props.angle) { v.pa = this.props.angle; v.a = v.s = this.props.angle || 0; } return v; }
  jour() { return this.props.moment === 'jour'; }
  lampes() { return { lum: this.props.lum || LUM0, teintes: this.props.teintes || {}, jour: this.jour() }; }
  componentDidMount() {
    this.taille = () => { if (this.actif) this.peindre(); }; window.addEventListener('resize', this.taille); const v = this.vue();
    this.poser(v); if (!deFace(v)) this.preparer();
  }
  poser(v) { this.lie = v; v.dessiner = () => this.peindre(); v.preparer = () => this.preparer(); }
  componentDidUpdate() {
    const v = this.vue(); if (this.lie !== v) this.poser(v);
    if (!deFace(v)) this.preparer();
    const cle = JSON.stringify(this.lampes());
    if (this.m && this.m.pret && cle !== this.cle) { this.cle = cle; this.m.eclairer(this.lampes()).then(() => this.peindre()).catch(() => {}); }
    if (!this.props.vue) this.peindre();
  }
  componentWillUnmount() { this.fini = true; window.removeEventListener('resize', this.taille); cancelAnimationFrame(this.rf); clearTimeout(this.t1); clearTimeout(this.t2); if (this.lie) { this.lie.pret = false; this.lie.dessiner = this.lie.preparer = null; } if (this.m) this.m.fermer(); }
  mot(t) { if (this.motEl) { this.motEl.textContent = t; this.motEl.style.opacity = t ? 1 : 0; } }
  preparer() {
    const v = this.vue(); if (this.m || this.rate || !this.toile) return;
    this.t1 = setTimeout(() => { if (!v.pret && !deFace({ ...v, s: v.a, es: v.e })) this.mot('La 3D se charge…'); }, 350);
    const rater = (err) => { if (this.fini) return; this.rate = true; v.pret = false; v.echec = true; v.a = v.s = 0; v.e = v.es = E0; this.toile.style.opacity = 0; this.photos.style.visibility = 'visible'; this.mot('La 3D ne marche pas sur cet appareil : la vue de face reste affichée.'); this.t2 = setTimeout(() => this.mot(''), 5000); if (v.suite) v.suite(); if (typeof console !== 'undefined') console.warn('3D', err && err.message); };
    try {
      this.m = new Moteur(this.toile); this.toile.addEventListener('webglcontextlost', () => { if (!this.fini) rater(new Error('contexte perdu')); });
      this.cle = JSON.stringify(this.lampes()); this.m.voulu = this.lampes();
      this.m.charger().then(() => { if (this.fini || !this.m.pret) return; clearTimeout(this.t1); this.mot(''); v.pret = true; if (JSON.stringify(this.lampes()) !== this.cle) this.componentDidUpdate(); if (v.suite) v.suite(); this.peindre(); }).catch(rater);
    } catch (err) { rater(err); }
  }
  /** Une image de la vue courante ; ne redessine que si on tourne ou si la lumiere change. */
  peindre() {
    const v = this.vue(), m = this.m; if (!m || !m.pret || this.fini) return;
    const face = deFace(v) && !v.bouge;
    if (face) {
      if (this.actif) { this.actif = false; this.dessin(v, 1); this.photos.style.visibility = 'visible'; this.toile.style.transition = 'opacity .3s ease'; this.toile.style.opacity = 0; }
      return;
    }
    const now = performance.now();
    if (v.bouge) { const d = now - (this.tp || 0); if (d < 120) { this.moy = (this.moy || 16) * 0.85 + d * 0.15; if (this.moy > 23 && (this.q || 1) > 0.5) { this.q = Math.max(0.5, (this.q || 1) * 0.85); this.moy = 16; } } this.tp = now; }
    const encore = this.dessin(v, v.bouge ? this.q || 1 : 1);
    if (!this.actif) { this.actif = true; this.toile.style.transition = 'opacity .12s linear'; this.toile.style.opacity = 1; clearTimeout(this.t2); this.t2 = setTimeout(() => { if (this.actif) this.photos.style.visibility = 'hidden'; }, 160); }
    if (encore && !v.bouge) { cancelAnimationFrame(this.rf); this.rf = requestAnimationFrame(() => this.peindre()); }
  }
  dessin(v, q) {
    const r = this.toile.getBoundingClientRect(), d = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, 2.25) * q, l = Math.max(16, Math.max(r.width, v.bouge ? 0 : this.toile.offsetWidth) * d), k = Math.min(1, Math.sqrt(2600000 / (l * l * 0.5625)));
    const w = Math.round((l * k) / 16) * 16; return this.m.dessiner(cadrer(v.s, v.es), w, (w / 16) * 9);
  }
  renderVals() {
    const lum = this.props.lum || LUM0;'''
COMMUN='''const E0 = 35;
const tour36 = (a) => ((a % 36) + 36) % 36;
const COINS = [[[-0.35, -11.32, -0.25], [5.73, 0.25, 2.51]], [[-1.86, -3.42, -0.20], [-0.35, 0.25, 1.04]]].flatMap(([a, b]) => [a[0], b[0]].flatMap((x) => [a[1], b[1]].flatMap((y) => [a[2], b[2]].map((z) => [x, y, z]))));
/** Camera pour l'angle i (dizaines de degres) et la plongee el (degres) ; recule si le logement depasse du cadre. */
const cadrer = (i, el) => { const h = ((-45 + 10 * i) * Math.PI) / 180, e = ((el === undefined ? E0 : el) * Math.PI) / 180, x = Math.cos(h), y = Math.sin(h), se = Math.sin(e), ce = Math.cos(e), m = tour36(i), t = Math.min(1, Math.min(m, 36 - m) / 5), k = t * t * (3 - 2 * t), r = [-y, x, 0], u = [-se * x, -se * y, ce], c = [1.94 + 0.44 * k, -5.54, 0.8 + 0.18 * k], p = (a, q) => a[0] * (q[0] - c[0]) + a[1] * (q[1] - c[1]) + a[2] * (q[2] - c[2]), large = Math.max(...COINS.map((q) => Math.abs(p(u, q)))) * 3.556, s0 = 16.9177 + 1.3851 * k; return { r, u, d: [ce * x, ce * y, se], c, s: Math.max(s0, large) }; };
const neuve = (a) => ({ a, s: a, e: E0, es: E0, pret: false, bouge: false });
const deFace = (v) => { const m = tour36(v.s); return Math.min(m, 36 - m) < 0.002 && Math.abs(v.es - E0) < 0.05; };
'''
BASE='''const projeter = (q, i, el) => { const v = cadrer(i, el), p = [q[0] - v.c[0], q[1] - v.c[1], q[2] - v.c[2]], s = (m) => m[0] * p[0] + m[1] * p[1] + m[2] * p[2]; return [50 + (s(v.r) / v.s) * 100, 50 - (s(v.u) / (v.s * 0.5625)) * 100]; };
const ancrer = (x, y, h) => { const v = cadrer(0), m = ((x - 50) / 100) * v.s, n = ((50 - y) / 100) * v.s * 0.5625, w = (h - v.c[2] - n * v.u[2]) / v.d[2]; return [0, 1, 2].map((j) => v.c[j] + m * v.r[j] + n * v.u[j] + w * v.d[j]); };
const CENTRES = { sejour: [2.4, -2.2], cuisine: [1.5, -4.6], bureau: [1.6, -7], chambre: [1.6, -9.4], sdb: [4.6, -10], wc: [4.9, -8.3], degagement: [3.7, -7.2], entree: [4.4, -4.6] };
const suivre = (x, y, v, id) => { if (!v.pret || deFace(v)) return [x, y]; const a = ancrer(x, y, 0.5), c = CENTRES[id], m = tour36(v.s), k = Math.min(1, Math.min(m, 36 - m) / 4); return projeter(c ? [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, 0.5] : a, v.s, v.es); };
class Base extends DCLogic {
  /** Point de vue partage avec Appart : a, e = vise ; s, es = affiche. Modifie sans passer par React. */
  vue() { if (!this.v3) { this.v3 = neuve(this.props.angle || 0); this.v3.suite = () => { this.rattrape = 500; this.animer(); }; } return this.v3; }
  calme() { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  chauffer() { const v = this.vue(); if (v.preparer && !v.pret && !v.echec) v.preparer(); }
  veiller() { this.touche = (e) => { const r = this.scene && this.scene.closest && this.scene.closest('.o'); if (r && r.contains(e.target)) { this.chauffer(); document.removeEventListener('pointerdown', this.touche, true); } }; if (typeof document !== 'undefined') document.addEventListener('pointerdown', this.touche, true); }
  componentDidMount() { this.veiller(); }
  componentWillUnmount() { cancelAnimationFrame(this.raf); this.raf = 0; if (this.touche) document.removeEventListener('pointerdown', this.touche, true); }
  animer() { if (!this.raf) { this.t0 = 0; this.raf = requestAnimationFrame((t) => this.tic(t)); } }
  tic(t) {
    const v = this.vue(), dt = this.t0 ? Math.min(50, t - this.t0) : 16; this.t0 = t; this.raf = 0;
    if (!v.pret) { this.elan = null; if (v.echec) this.but = null; return; }
    if (this.but) { const b = this.but; b.k = Math.min(1, b.k + dt / b.d); const q = 1 - Math.pow(1 - b.k, 3); v.a = b.a0 + (b.a1 - b.a0) * q; v.e = b.e0 + (b.e1 - b.e0) * q; if (b.k >= 1) this.but = null; }
    else if (this.elan) { const w = this.elan; v.a += w[0] * dt; v.e = Math.max(20, Math.min(72, v.e + w[1] * dt)); const f = Math.exp(-dt / 300); w[0] *= f; w[1] *= f; if (Math.hypot(w[0], w[1] / 10) < 0.0004) { this.elan = null; const m = tour36(v.a), p = Math.min(m, 36 - m); if (p < 0.6 && Math.abs(v.e - E0) < 5) this.viser(Math.round(v.a / 36) * 36, E0, 350); } }
    const k = 1 - Math.exp(-dt / (this.rattrape > 0 ? 130 : 20)); this.rattrape -= dt;
    v.s += (v.a - v.s) * k; v.es += (v.e - v.es) * k;
    const fini = !this.p && !this.but && !this.elan && Math.abs(v.a - v.s) < 0.003 && Math.abs(v.e - v.es) < 0.03;
    if (fini) { v.a = v.s = tour36(v.a) < 0.004 || tour36(v.a) > 35.996 ? 0 : tour36(v.a); v.es = v.e; }
    v.bouge = !fini; const cote = !deFace(v); if ((!this.state.bouge && !fini) || !!this.state.cote !== cote) this.setState({ bouge: !fini, cote });
    if (v.dessiner) v.dessiner();
    const reste = this.placer ? this.placer(dt) : false;
    if (!fini || reste) this.raf = requestAnimationFrame((q) => this.tic(q)); else this.setState({ bouge: false });
  }
  viser(a, e, d) { const v = this.vue(); this.elan = null; if (this.calme() || typeof requestAnimationFrame === 'undefined') { v.a = v.s = a; v.e = v.es = e; } else this.but = { a0: v.a, a1: a, e0: v.e, e1: e, k: 0, d: d || 800 }; this.chauffer(); this.animer(); }
  pivoter(n) { const v = this.vue(), d = this.but ? this.but.a1 : v.a; this.viser(d + n, v.e); }
  saisir(e, w) { const v = this.vue(); this.chauffer(); this.but = this.elan = null; this.p = { x: e.clientX, y: e.clientY, a: v.a, e: v.e, w: w || 34, h: [] }; }
  glisser(e) {
    const p = this.p, v = this.vue(); if (!p || v.echec) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y, t = e.timeStamp || 0;
    if (!p.on) { if (Math.hypot(dx, dy) < 7) return; p.on = true; p.x = e.clientX; p.y = e.clientY; if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId); return; }
    v.a = p.a - dx / p.w; v.e = Math.max(20, Math.min(72, p.e + dy * 0.16));
    p.h.push([t, v.a, v.e]); while (p.h.length > 2 && t - p.h[0][0] > 90) p.h.shift(); this.animer();
  }
  lacher(e) {
    const p = this.p; this.p = null; if (!p || !p.on) return;
    const h = p.h, f = h[h.length - 1], d = h[0], dt = f && f[0] - d[0];
    if (!this.calme()) this.elan = dt > 5 && (e.timeStamp || 0) - f[0] < 60 ? [Math.max(-0.03, Math.min(0.03, (f[1] - d[1]) / dt)), Math.max(-0.12, Math.min(0.12, (f[2] - d[2]) / dt))] : [0, 0];
    this.animer();
  }
  rotation() {
    const v = this.vue(), face = !v.pret || deFace(v);
    return { vue: v, face, deFace: !face, aGauche: () => this.pivoter(4.5), aDroite: () => this.pivoter(-4.5), versFace: () => this.viser(Math.round(v.a / 36) * 36, E0, 900), trans: this.state.bouge ? 'none' : 'left .55s cubic-bezier(.2,.8,.2,1), top .55s cubic-bezier(.2,.8,.2,1), opacity .3s', transC: this.state.bouge ? 'none' : 'transform .6s cubic-bezier(.2,.8,.2,1)',
      sceneRef: (this.sr = this.sr || ((el) => { this.scene = el; })), sceneBas: (e) => this.saisir(e), sceneBouge: (e) => this.glisser(e), sceneHaut: (e) => this.lacher(e), scenePerdu: () => { this.p = null; this.animer(); } };
  }
'''
def appliquer(t):
    import re
    def r(a,b,n=1):
        nonlocal t
        assert t.count(a)>=1,a[:110]
        t=t.replace(a,b,n)
    t=re.sub(r"\nB=\{.*?\}\n",lambda m:"\nB="+repr(IDS['face'])+"\n",t,1)
    r("""<img src="/_blob/{B['base']}" alt="L’appartement vu en coupe\"""",e("""<div ref="{{refPhotos}}" style="position: absolute; inset: 0; isolation: isolate">""")+"""\n<img src="/_blob/{B['base']}" alt="L’appartement vu en coupe\"""")
    r("{layers}</div>'''","{layers}</div>\n"+e('''<canvas ref="{{refToile}}" aria-hidden="true" style="position: absolute; inset: 0; width: 100%; height: 100%; display: block; opacity: 0; pointer-events: none"></canvas></div>
<div ref="{{refMot}}" role="status" style="position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); max-width: 70%; padding: 12px 20px; border-radius: 24px; background: rgba(16,15,32,.9); color: #fff; font: 600 16px 'Instrument Sans', sans-serif; text-align: center; opacity: 0; transition: opacity .2s; pointer-events: none"></div>''')+"</div>'''")
    # le masque des bords entoure photos et 3D
    m=re.search(r'<div style="position: relative; width: 100%; aspect-ratio: 16 / 9; isolation: isolate; overflow: hidden; (clip-path:[^"]*)">',t);assert m
    t=t.replace(m.group(0),'<div style="position: relative; width: 100%; aspect-ratio: 16 / 9"><div style="position: absolute; inset: 0; isolation: isolate; overflow: hidden; '+m.group(1)+'">',1)
    r('"teintes":{"editor":None},"$preview":{"width":960','"teintes":{"editor":None},"angle":{"editor":"range","default":0,"min":0,"max":36,"step":0.5},"vue":{"editor":None},"$preview":{"width":960')
    i=t.index("""'''class Component extends DCLogic {
  renderVals() {
    const lum = this.props.lum ||""");j=t.index(";",i)
    lum0=t[i:j].split("this.props.lum ||")[1].strip()
    mot=open(R3+'moteur.js',encoding='utf-8').read()
    js='const LUM0 = '+lum0+';\nconst ACTIFS = '+json.dumps(actifs())+';\nconst CIEL = '+open(R3+'ciel.json').read()+';\n'+COMMUN+mot+APP_JS
    assert "'''" not in js
    t=t[:i]+"r'''"+js+t[j+1:]
    r("    return { o, f, t, jour: jour ? 1 : 0 };","    return { o, f, t, jour: jour ? 1 : 0, refToile: (this.r1 = this.r1 || ((el) => { this.toile = el || this.toile; })), refPhotos: (this.r2 = this.r2 || ((el) => { this.photos = el || this.photos; })), refMot: (this.r3 = this.r3 || ((el) => { this.motEl = el; })) };")
    r("class Base extends DCLogic {",COMMUN+BASE)
    r("return { ...this.extras(), lum,","return { ...this.extras(), ...this.rotation(), lum,")
    # tablette
    r("const z = 1.45, cx = 36, cy = 50;","const z = 1.45, cx = 36, cy = 50, ang = !c.face, places = this.disposer(0), mire = pc && places.find((p) => p.id === pc.id);")
    r("const pieces = PIECES.map((p) => {\n      const on = c.pieceOn(p.id);","const pieces = places.map((p) => {\n      const on = c.pieceOn(p.id);")
    r("const left = pc ? cx + z * (p.x - pc.x) : p.x;","const left = pc ? cx + z * (p.x - mire.x) : p.x;")
    r("const top = pc ? cy + z * (p.y - pc.y) : p.y;","const top = pc ? cy + z * (p.y - mire.y) : p.y;")
    r("return { ...p, on, left:","return { ...p, on, ref: this.refP(p.id), left:")
    r("zoom: pc ? 'translate(' + (cx - pc.x) + '%, ' + (cy - pc.y) + '%) scale(' + z + ')' : 'none', origine: pc ? pc.x + '% ' + pc.y + '%' : '50% 50%',","zoom: pc ? 'translate(' + (cx - z * mire.x) + '%, ' + (cy - z * mire.y) + '%) scale(' + z + ')' : 'none', origine: '0 0', refZoom: (this.rz = this.rz || ((el) => { this.zoomEl = el; })),")
    r(e('''<div style="position: relative; width: min(100cqw, 177.78cqh); aspect-ratio: 16 / 9">'''),e('''<div ref="{{sceneRef}}" onPointerDown="{{sceneBas}}" onPointerMove="{{sceneBouge}}" onPointerUp="{{sceneHaut}}" onPointerCancel="{{scenePerdu}}" style="position: relative; width: min(100cqw, 177.78cqh); aspect-ratio: 16 / 9; touch-action: none; cursor: grab">'''))
    r(e('<div style="position: absolute; inset: 0; transform: {{zoom}};'),e('<div ref="{{refZoom}}" style="position: absolute; inset: 0; transform: {{zoom}};'))
    r("transition: transform .55s cubic-bezier(.2,.8,.2,1)\"><dc-import name=\"Appart\"",e("transition: {{transC}}\"><dc-import name=\"Appart\" vue=\"{{vue}}\""))
    r(e('<div style="position: absolute; left: {{p.left}}; top: {{p.top}};'),e('<div ref="{{p.ref}}" style="position: absolute; left: {{p.left}}; top: {{p.top}};'))
    r("transition: left .55s cubic-bezier(.2,.8,.2,1), top .55s cubic-bezier(.2,.8,.2,1), opacity .3s",e("transition: {{trans}}"))
    r(e('<sc-if value="{{accueil}}" hint-placeholder-val="{{true}}">\n'),e('<sc-if value="{{accueil}}" hint-placeholder-val="{{true}}">\n'+'<div role="group" aria-label="Tourner l’appartement" style="position: absolute; right: 32px; top: 12px; display: flex; gap: 8px">'+boutons(48,'{{','}}')+'</div>\n'))
    k=t.index('<div style="position: absolute; right: 32px; bottom: 8px; width: 300px');q=t.index('</sc-if>',k)
    t=t[:k]+e('<sc-if value="{{pose}}" hint-placeholder-val="{{true}}">')+t[k:q]+'</sc-if>\n'+t[q:]
    k=t.index('</footer>',t.index('aria-label="Ambiances"'))
    bt='width: 48px; height: 48px; border: 0; border-radius: 50%; background: rgba(255,255,255,.12); font-size: 24px; line-height: 1; padding: 0'
    chi=lambda go,v,l:'<button onClick="{{'+go+'}}" style="min-height: 48px; border: 0; background: transparent; padding: 0; text-align: left; line-height: 1.15; white-space: nowrap"><span style="display: block; font-family: \'Bricolage Grotesque\', sans-serif; font-weight: 600; font-size: 26px; letter-spacing: -.02em">'+v+'</span><span style="display: block; font-size: 14px; color: #c3bdd2">'+l+'</span></button>'
    t=t[:k]+e('<sc-if value="{{mesuresBas}}" hint-placeholder-val="{{false}}"><div style="margin-left: auto; display: flex; align-items: center; gap: 24px">'+chi('versConfort','21,4°','au séjour')+'<div style="display: flex; align-items: center; gap: 8px"><button onClick="{{moins}}" aria-label="Baisser la consigne" style="'+bt+'">−</button><span style="min-width: 64px; text-align: center; line-height: 1.2"><span style="display: block; font-weight: 600; font-size: 17px">{{consigne}}</span><span style="display: block; font-size: 14px; color: #c3bdd2">consigne</span></span><button onClick="{{plus}}" aria-label="Monter la consigne" style="'+bt+'">+</button></div>'+chi('versEnergie','{{wattsTxt}} W','en ce moment')+'</div></sc-if>\n')+t[k:]
    r("accueil: page === 'maison' && !pc,","accueil: page === 'maison' && !pc, pose: !ang, mesuresBas: ang && page === 'maison' && !pc,")
    k=t.index("const z = 1.45");k=t.rindex("  renderVals() {",0,k)
    t=t[:k]+'''  refP(id) { this.rp = this.rp || {}; return (this.rp[id] = this.rp[id] || ((el) => { this.els = this.els || {}; this.els[id] = el; })); }
  /** Place les noms des pieces sur la vue affichee ; l'ecartement glisse au lieu de sauter. */
  disposer(dt) {
    const v = this.vue(), L = PIECES.map((p) => { const q = suivre(p.x, p.y, v, p.id); return { ...p, x: q[0], y: q[1], y0: q[1], l: (62 + p.n.length * 8.6) / 11 }; });
    if (v.pret && !deFace(v)) for (let k = 0; k < 30; k++) L.forEach((a, i) => L.slice(i + 1).forEach((b) => { const ex = (a.l + b.l) / 2 + 0.4 - Math.abs(a.x - b.x), ey = 7.9 - Math.abs(a.y - b.y); if (ex > 0 && ey > 0) { const s = a.y <= b.y ? 1 : -1; a.y -= (s * ey) / 2; b.y += (s * ey) / 2; } }));
    const d = (this.ecarts = this.ecarts || {}), f = dt ? 1 - Math.exp(-dt / 110) : v.bouge || this.raf ? 0 : 1; this.reste = false;
    L.forEach((p) => { const vise = p.y - p.y0; const g = (vise - (d[p.id] || 0)) * f, lim = dt ? dt * 0.035 : 99; d[p.id] = (d[p.id] || 0) + Math.max(-lim, Math.min(lim, g)); if (Math.abs(vise - d[p.id]) > 0.04) this.reste = true; else d[p.id] = vise; p.y = p.y0 + d[p.id]; });
    return L;
  }
  placer(dt) {
    const L = this.disposer(dt), id = this.state.piece === undefined ? this.props.piece : this.state.piece, m = id && L.find((p) => p.id === id), z = 1.45;
    L.forEach((p) => { const el = this.els && this.els[p.id]; if (!el) return; const x = m ? 36 + z * (p.x - m.x) : p.x, y = m ? 50 + z * (p.y - m.y) : p.y, vis = !m || (x < 63 && x > 3 && y > 5 && y < 96); el.style.left = x + '%'; el.style.top = y + '%'; el.style.opacity = vis ? 1 : 0; });
    if (m && this.zoomEl) this.zoomEl.style.transform = 'translate(' + (36 - z * m.x) + '%, ' + (50 - z * m.y) + '%) scale(' + z + ')';
    return this.reste;
  }
'''+t[k:]
    return t
def mobile(m):
    def r(a,b):
        nonlocal m
        assert a in m,a[:110]
        m=m.replace(a,b,1)
    r("const cam = CAM[pid], W","const cam = this.viseur(pid), W")
    r("doigtBas: (e) => { this.g =","doigtBas: (e) => { if (!pc) { this.saisir(e, 19); return; } this.g =")
    r("doigtBouge: (e) => { const g","doigtBouge: (e) => { if (!pc) { this.glisser(e); return; } const g")
    r("doigtHaut: (e) => { const g","doigtHaut: (e) => { if (!pc) { this.lacher(e); return; } const g")
    r("doigtPerdu: () => { this.g = null; }","doigtPerdu: () => { this.g = null; c.scenePerdu(); }")
    r("transition: transform .7s cubic-bezier(.2,.8,.2,1)\"><dc-import name=\"Appart\"","transition: [[transC]]\"><dc-import name=\"Appart\" vue=\"[[vue]]\"")
    r('<div onPointerDown="[[doigtBas]]"','<div ref="[[sceneRef]]" onPointerDown="[[doigtBas]]"')
    r('<div style="position: absolute; left: 50%; top: 0; width: 1250px;','<div ref="[[refCam]]" style="position: absolute; left: 50%; top: 0; width: 1250px;')
    r("background: linear-gradient([[haut]] 260px, [[bas]] 260px)","background: [[cielM]]")
    r("      maison: ecran === 'maison',","      cielM: this.cielM(cam, jour, pid), refCam: (this.rc = this.rc || ((el) => { this.camEl = el; })), aide: pc ? 'Glissez l’image sur le côté pour changer de pièce.' : 'Glissez l’image pour tourner l’appartement.',\n      maison: ecran === 'maison',")
    r("const cam = this.viseur(pid)","const haut = jour ? '#1a3052' : '#000d20', bas = jour ? '#442438' : '#190b1c', cam = this.viseur(pid)")
    i=m.index("camera: 'translate('");j=m.index("scale(' + cam[2] + ')',",i)+len("scale(' + cam[2] + ')',");m=m[:i]+"camera: this.cameraM(cam, pid),"+m[j:]
    r("Glissez l’image sur le côté pour changer de pièce.</","[[aide]]</")
    r("componentDidMount() { this.centrer(); }","""viseur(pid) { const b = CAM[pid], q = pid === 'tout' ? b : suivre(b[0], b[1], this.vue(), pid); return [q[0], q[1], b[2]]; }
  cameraM(cam, pid) { return 'translate(' + ((-cam[0] / 100) * 1250 * cam[2]).toFixed(1) + 'px, ' + ((pid === 'tout' ? 288 : 258) - (cam[1] / 100) * 703.1 * cam[2]).toFixed(1) + 'px) scale(' + cam[2] + ')'; }
  cielM(cam, jour, pid) { return 'linear-gradient(' + [[jour ? '#1a3052' : '#000d20', 0], [jour ? '#332a46' : '#110e1e', 0.5], [jour ? '#442438' : '#190b1c', 1]].map(([q, k]) => q + ' ' + ((pid === 'tout' ? 288 : 258) + (k - cam[1] / 100) * 703.1 * cam[2]).toFixed(0) + 'px').join(', ') + ')'; }
  placer() { const pid = this.state.piece || this.props.piece || 'tout'; if (pid === 'tout' || !this.camEl) return false; const cam = this.viseur(pid); this.camEl.style.transform = this.cameraM(cam, pid); if (this.scene) this.scene.style.background = this.cielM(cam, this.props.moment === 'jour', pid); return false; }
  componentDidMount() { this.veiller(); this.centrer(); }""")
    r('''<div style="position: absolute; left: 0; right: 0; top: 432px;''','''<div role="group" aria-label="Tourner l’appartement" style="position: absolute; right: 20px; top: 372px; display: flex; gap: 8px; z-index: 1">'''+boutons(44,'[[',']]','rgba(38,33,58,.88)')+'''</div>\n<div style="position: absolute; left: 0; right: 0; top: 432px;''')
    return m
