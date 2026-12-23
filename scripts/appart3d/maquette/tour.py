# rotation : appliquee au texte de gen.py (a) avant ecriture
import json
C=json.load(open('../r3d/cam.json'));IDS=json.load(open('ids.json'))
def e(x): return x.replace('{{','{{{{').replace('}}','}}}}')
def appliquer(t):
    def r(a,b,n=1):
        nonlocal t
        assert t.count(a)>=1,a[:90]
        t=t.replace(a,b,n)
    import re
    t=re.sub(r"\nB=\{.*?\}\n",lambda m:"\nB="+repr(IDS['face'])+"\n",t,1)
    # Appart
    r("""<img src="/_blob/{B['base']}" alt="L’appartement vu en coupe\"""",e("""<div style="position: absolute; inset: 0; isolation: isolate; visibility: {{vFace}}">""")+"""\n<img src="/_blob/{B['base']}" alt="L’appartement vu en coupe\"""")
    IM="position: absolute; left: {{gx}}; top: {{gy}}; width: 200%; height: 300%; max-width: none; display: block; user-select: none"
    r("{layers}</div>'''","{layers}</div>\n"+e(f'''<sc-if value="{{{{tourne}}}}" hint-placeholder-val="{{{{false}}}}"><div style="position: absolute; left: 9%; width: 82%; top: 0; bottom: 0; clip-path: inset(0 3px); isolation: isolate; overflow: hidden">
<sc-for list="{{{{plans}}}}" as="p" hint-placeholder-count="1"><div style="position: absolute; inset: 0; overflow: hidden; isolation: isolate; mix-blend-mode: {{{{p.b}}}}; opacity: {{{{p.o}}}}"><img src="{{{{p.src}}}}" alt="{{{{p.alt}}}}" decoding="sync" draggable="false" style="{IM}; filter: {{{{p.f}}}}"><div style="position: absolute; inset: 0; mix-blend-mode: multiply; background: {{{{p.t}}}}"></div></div></sc-for>
</div></sc-if>''')+"</div>'''")
    r('"teintes":{"editor":None},"$preview":{"width":960','"teintes":{"editor":None},"angle":{"editor":"range","default":0,"min":0,"max":35,"step":1},"chaud":{"editor":None},"$preview":{"width":960')
    r("""'''class Component extends DCLogic {
  renderVals() {
    const lum = this.props.lum ||""","""'''const PL = """+json.dumps(IDS['tour'])+""";
class Component extends DCLogic {
  charger() {
    if (!this.props.chaud && !this.props.angle) return;
    this.cache = this.cache || {};
    const lum = this.props.lum || {}, jour = this.props.moment === 'jour';
    Object.keys(PL).filter((k) => k === (jour ? 'jour' : 'base') || lum[k] > 0).forEach((k) => PL[k].forEach((id) => {
      if (this.cache[id]) return;
      const im = this.cache[id] = new Image();
      im.src = '/_blob/' + id;
      if (im.decode) im.decode().catch(() => {});
    }));
  }
  componentDidMount() { this.charger(); }
  componentDidUpdate() { this.charger(); }
  renderVals() {
    const lum = this.props.lum ||""")
    r("    return { o, f, t, jour: jour ? 1 : 0 };","""    const a = (((this.props.angle || 0) % 36) + 36) % 36, pl = Math.floor(a / 6), n = a % 6;
    const plan = (k, op, b) => ({ src: '/_blob/' + PL[k][pl], alt: b === 'normal' ? 'L’appartement vu sous un autre angle' : '', b, o: op, f: f[k] || 'none', t: t[k] || '#ffffff' });
    const plans = a ? [plan(jour ? 'jour' : 'base', 1, 'normal'), ...Object.keys(o).filter((k) => o[k] > 0).map((k) => plan(k, o[k], 'plus-lighter'))] : [];
    return { o, f, t, jour: jour ? 1 : 0, tourne: a > 0, vFace: a ? 'hidden' : 'visible', plans, gx: -(n % 2) * 100 + '%', gy: -Math.floor(n / 2) * 100 + '%' };""")
    # logique partagee
    r("class Base extends DCLogic {","const EL = "+repr(C['el'])+", VUES = "+json.dumps(C['cam'])+""";
const axes = (i) => { const h = ((-45 + 10 * i) * Math.PI) / 180, x = Math.cos(h), y = Math.sin(h), se = Math.sin(EL), ce = Math.cos(EL); return { r: [-y, x, 0], u: [-se * x, -se * y, ce], d: [ce * x, ce * y, se] }; };
const projeter = (q, i) => { const a = axes(i), v = VUES[i], p = [q[0] - v[0], q[1] - v[1], q[2] - v[2]], s = (m) => m[0] * p[0] + m[1] * p[1] + m[2] * p[2]; return [50 + (s(a.r) / v[3]) * 100, 50 - (s(a.u) / (v[3] * 0.5625)) * 100]; };
const ancrer = (x, y, h) => { const a = axes(0), v = VUES[0], m = ((x - 50) / 100) * v[3], n = ((50 - y) / 100) * v[3] * 0.5625, w = (h - v[2] - n * a.u[2]) / a.d[2]; return [0, 1, 2].map((j) => v[j] + m * a.r[j] + n * a.u[j] + w * a.d[j]); };
const CENTRES = { sejour: [2.4, -2.2], cuisine: [1.5, -4.6], bureau: [1.6, -7], chambre: [1.6, -9.4], sdb: [4.6, -10], wc: [4.9, -8.3], degagement: [3.7, -7.2], entree: [4.4, -4.6] };
const suivre = (x, y, i, id) => { if (!i) return [x, y]; const a = ancrer(x, y, 0.5), c = CENTRES[id], k = Math.min(1, Math.min(i, 36 - i) / 4); return projeter(c ? [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, 0.5] : a, i); };
class Base extends DCLogic {
  angle() { return this.state.angle === undefined ? this.props.angle || 0 : this.state.angle; }
  viser(i) { const a = ((i % 36) + 36) % 36; if (a !== this.angle()) this.setState({ angle: a }); }
  arreter() { clearTimeout(this.minuteur); this.minuteur = null; }
  pivoter(n) {
    this.arreter();
    const calme = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calme) { this.viser(this.angle() + n); return; }
    this.setState({ chaud: true, bouge: true });
    let reste = Math.abs(n);
    const pas = () => { if (!reste) { this.setState({ bouge: false }); this.minuteur = null; return; } reste -= 1; this.viser(this.angle() + Math.sign(n)); this.minuteur = setTimeout(pas, 45 + (reste < 4 ? (4 - reste) * 22 : 0)); };
    pas();
  }
  saisir(e, w) { this.arreter(); this.p = { x: e.clientX, y: e.clientY, a: this.angle(), w: w || 26, t: e.timeStamp || 0, dx: 0, v: 0 }; this.setState({ chaud: true }); }
  glisser(e) {
    const p = this.p; if (!p) return;
    const dx = e.clientX - p.x, dt = Math.max(1, (e.timeStamp || 0) - p.t);
    if (!p.on) { if (Math.abs(dx) < 8 || Math.abs(e.clientY - p.y) > Math.abs(dx) * 1.5) return; p.on = true; this.setState({ bouge: true }); if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId); }
    p.v = 0.6 * ((dx - p.dx) / dt) + 0.4 * p.v; p.dx = dx; p.t = e.timeStamp || 0;
    this.viser(p.a - Math.round(dx / p.w));
  }
  lacher(e) {
    const p = this.p; this.p = null; if (!p || !p.on) return;
    const elan = (e.timeStamp || 0) - p.t > 80 ? 0 : Math.max(-6, Math.min(6, Math.round((-p.v * 160) / p.w)));
    if (elan) this.pivoter(elan); else this.setState({ bouge: false });
  }
  componentWillUnmount() { this.arreter(); }
  rotation() {
    const a = this.angle();
    return { angle: a, chaud: !!this.state.chaud, deFace: a !== 0, aGauche: () => this.pivoter(9), aDroite: () => this.pivoter(-9), versFace: () => this.pivoter(a > 18 ? 36 - a : -a), trans: this.state.bouge ? 'none' : 'left .55s cubic-bezier(.2,.8,.2,1), top .55s cubic-bezier(.2,.8,.2,1), opacity .3s', transC: this.state.bouge ? 'none' : 'transform .6s cubic-bezier(.2,.8,.2,1)',
      sceneBas: (e) => this.saisir(e), sceneBouge: (e) => this.glisser(e), sceneHaut: (e) => this.lacher(e), scenePerdu: () => { this.p = null; if (this.state.bouge) this.setState({ bouge: false }); } };
  }
""")
    r("return { ...this.extras(), lum,","return { ...this.extras(), ...this.rotation(), lum,")
    # tablette
    r("const z = 1.45, cx = 36, cy = 50;","""const z = 1.45, cx = 36, cy = 50, ang = c.angle;
    const places = PIECES.map((p) => { const q = suivre(p.x, p.y, ang, p.id); return { ...p, x: q[0], y: q[1], l: (62 + p.n.length * 8.6) / 11 }; });
    if (ang) for (let k = 0; k < 30; k++) places.forEach((a, i) => places.slice(i + 1).forEach((b) => { const ex = (a.l + b.l) / 2 + 0.4 - Math.abs(a.x - b.x), ey = 7.9 - Math.abs(a.y - b.y); if (ex > 0 && ey > 0) { const s = a.y <= b.y ? 1 : -1; a.y -= (s * ey) / 2; b.y += (s * ey) / 2; } }));
    const mire = pc && places.find((p) => p.id === pc.id);""")
    r("const pieces = PIECES.map((p) => {\n      const on = c.pieceOn(p.id);","const pieces = places.map((p) => {\n      const on = c.pieceOn(p.id);")
    r("const left = pc ? cx + z * (p.x - pc.x) : p.x;","const left = pc ? cx + z * (p.x - mire.x) : p.x;")
    r("const top = pc ? cy + z * (p.y - pc.y) : p.y;","const top = pc ? cy + z * (p.y - mire.y) : p.y;")
    r("zoom: pc ? 'translate(' + (cx - pc.x) + '%, ' + (cy - pc.y) + '%) scale(' + z + ')' : 'none', origine: pc ? pc.x + '% ' + pc.y + '%' : '50% 50%',","zoom: pc ? 'translate(' + (cx - z * mire.x) + '%, ' + (cy - z * mire.y) + '%) scale(' + z + ')' : 'none', origine: '0 0',")
    r(e('''<div style="position: relative; width: min(100cqw, 177.78cqh); aspect-ratio: 16 / 9">'''),e('''<div onPointerDown="{{sceneBas}}" onPointerMove="{{sceneBouge}}" onPointerUp="{{sceneHaut}}" onPointerCancel="{{scenePerdu}}" style="position: relative; width: min(100cqw, 177.78cqh); aspect-ratio: 16 / 9; touch-action: none; cursor: grab">'''))
    r("transition: transform .55s cubic-bezier(.2,.8,.2,1)\"><dc-import name=\"Appart\"",e("transition: {{transC}}\"><dc-import name=\"Appart\" angle=\"{{angle}}\" chaud=\"{{chaud}}\""))
    r("transition: left .55s cubic-bezier(.2,.8,.2,1), top .55s cubic-bezier(.2,.8,.2,1), opacity .3s",e("transition: {{trans}}"))
    r(e('<sc-if value="{{accueil}}" hint-placeholder-val="{{true}}">\n'),e('<sc-if value="{{accueil}}" hint-placeholder-val="{{true}}">\n'+'<div role="group" aria-label="Tourner l’appartement" style="position: absolute; right: 32px; top: 12px; display: flex; gap: 8px">'+boutons(48,'{{','}}')+'</div>\n'))
    k=t.index('<div style="position: absolute; right: 32px; bottom: 8px; width: 300px');q=t.index('</sc-if>',k)
    t=t[:k]+e('<sc-if value="{{pose}}" hint-placeholder-val="{{true}}">')+t[k:q]+'</sc-if>\n'+t[q:]
    k=t.index('</footer>',t.index('aria-label="Ambiances"'))
    bt='width: 48px; height: 48px; border: 0; border-radius: 50%; background: rgba(255,255,255,.12); font-size: 24px; line-height: 1; padding: 0'
    chi=lambda go,v,l:'<button onClick="{{'+go+'}}" style="min-height: 48px; border: 0; background: transparent; padding: 0; text-align: left; line-height: 1.15; white-space: nowrap"><span style="display: block; font-family: \'Bricolage Grotesque\', sans-serif; font-weight: 600; font-size: 26px; letter-spacing: -.02em">'+v+'</span><span style="display: block; font-size: 14px; color: #c3bdd2">'+l+'</span></button>'
    t=t[:k]+e('<sc-if value="{{mesuresBas}}" hint-placeholder-val="{{false}}"><div style="margin-left: auto; display: flex; align-items: center; gap: 24px">'+chi('versConfort','21,4°','au séjour')+'<div style="display: flex; align-items: center; gap: 8px"><button onClick="{{moins}}" aria-label="Baisser la consigne" style="'+bt+'">−</button><span style="min-width: 64px; text-align: center; line-height: 1.2"><span style="display: block; font-weight: 600; font-size: 17px">{{consigne}}</span><span style="display: block; font-size: 14px; color: #c3bdd2">consigne</span></span><button onClick="{{plus}}" aria-label="Monter la consigne" style="'+bt+'">+</button></div>'+chi('versEnergie','{{wattsTxt}} W','en ce moment')+'</div></sc-if>\n')+t[k:]
    r("accueil: page === 'maison' && !pc,","accueil: page === 'maison' && !pc, pose: !ang, mesuresBas: !!ang && page === 'maison' && !pc,")
    return t
def boutons(d,o,c,f='rgba(255,255,255,.12)'):
    st=f"height: {d}px; border: 0; border-radius: {d//2}px; background: {f}; font-weight: 600"
    def ic(p): return f'<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display: block; margin: auto"><path d="{p}"></path></svg>'
    return (f'<sc-if value="{o}deFace{c}" hint-placeholder-val="{o}false{c}"><button onClick="{o}versFace{c}" style="{st}; padding: 0 18px; font-size: 15px">De face</button></sc-if>'
     f'<button onClick="{o}aGauche{c}" aria-label="Tourner vers la gauche" style="{st}; width: {d}px; padding: 0">'+ic('M4 5v5h5M4.6 10a8 8 0 111.2 7')+'</button>'
     f'<button onClick="{o}aDroite{c}" aria-label="Tourner vers la droite" style="{st}; width: {d}px; padding: 0">'+ic('M20 5v5h-5M19.4 10a8 8 0 10-1.2 7')+'</button>')
def mobile(m):
    def r(a,b):
        nonlocal m
        assert a in m,a[:90]
        m=m.replace(a,b,1)
    r("const cam = CAM[pid], W","const cb = CAM[pid], cq = pid === 'tout' ? cb : suivre(cb[0], cb[1], c.angle, pid), cam = [cq[0], cq[1], cb[2]], W")
    r("doigtBas: (e) => { this.g =","doigtBas: (e) => { if (!pc) { this.saisir(e, 14); return; } this.g =")
    r("doigtBouge: (e) => { const g","doigtBouge: (e) => { if (!pc) { this.glisser(e); return; } const g")
    r("doigtHaut: (e) => { const g","doigtHaut: (e) => { if (!pc) { this.lacher(e); return; } const g")
    r("doigtPerdu: () => { this.g = null; }","doigtPerdu: () => { this.g = null; c.scenePerdu(); }")
    r("transition: transform .7s cubic-bezier(.2,.8,.2,1)\"><dc-import name=\"Appart\"","transition: [[transC]]\"><dc-import name=\"Appart\" angle=\"[[angle]]\" chaud=\"[[chaud]]\"")
    r("background: linear-gradient([[haut]] 260px, [[bas]] 260px)","background: [[cielM]]")
    r("      maison: ecran === 'maison',","      cielM: 'linear-gradient(' + [[haut, 0], [jour ? '#332a46' : '#110e1e', 0.5], [bas, 1]].map(([q, k]) => q + ' ' + ((pc ? 258 : 288) + (k - cam[1] / 100) * H * cam[2]).toFixed(0) + 'px').join(', ') + ')', aide: pc ? 'Glissez l’image sur le côté pour changer de pièce.' : 'Glissez l’image pour tourner l’appartement.',\n      maison: ecran === 'maison',")
    r("const cb = CAM","const haut = jour ? '#1a3052' : '#000d20', bas = jour ? '#442438' : '#190b1c', cb = CAM")
    r("Glissez l’image sur le côté pour changer de pièce.</","[[aide]]</")
    r('''<div style="position: absolute; left: 0; right: 0; top: 432px;''','''<div role="group" aria-label="Tourner l’appartement" style="position: absolute; right: 20px; top: 372px; display: flex; gap: 8px; z-index: 1">'''+boutons(44,'[[',']]','rgba(38,33,58,.88)')+'''</div>\n<div style="position: absolute; left: 0; right: 0; top: 432px;''')
    return m
