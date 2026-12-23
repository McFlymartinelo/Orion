# bouton pose sur la clim + commandes ; applique aux fichiers produits par gen.py
def lire(f): return open('project/'+f,encoding='utf-8').read()
H="font-family: 'Bricolage Grotesque', system-ui, sans-serif; font-weight: 600; letter-spacing: -.02em; margin: 0"
def ic(d,c='currentColor',t=22): return f'<svg aria-hidden="true" width="{t}" height="{t}" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display: block; flex: none"><path d="{d}"></path></svg>'
def pil(pos,extra=''): return f'''<div ref="{{{{refClim}}}}" style="position: absolute; {pos}; transform: translate(-50%, -50%); display: flex; align-items: center; height: 44px; border-radius: 22px; background: {{{{cl.fond}}}}; box-shadow: 0 0 0 1.5px {{{{cl.bord}}}}; transition: {{{{trans}}}}{extra}">
<button onClick="{{{{cl.basculer}}}}" aria-label="{{{{cl.aria}}}}" aria-pressed="{{{{cl.on}}}}" style="width: 44px; height: 44px; border: 0; border-radius: 50%; background: transparent; padding: 0; display: grid; place-items: center">{ic('{{cl.d}}','{{cl.c}}')}</button>
<button onClick="{{{{ouvrirClim}}}}" aria-label="Régler la clim" style="height: 44px; border: 0; border-radius: 0 22px 22px 0; background: transparent; padding: 0 16px 0 0; font-weight: 600; font-size: 15px; white-space: nowrap">{{{{cl.pastille}}}}</button>
</div>
'''
SW='<button onClick="{{cl.basculer}}" aria-pressed="{{cl.on}}" aria-label="Climatisation" style="position: relative; width: 56px; height: 32px; border: 0; border-radius: 16px; flex: none; padding: 0; background: {{cl.bg}}; transition: background .2s"><span style="position: absolute; top: 4px; left: {{cl.x}}; width: 24px; height: 24px; border-radius: 50%; background: {{cl.knob}}; transition: left .2s"></span></button>'
RB='opacity: {{cl.opB}}; width: 68px; height: 68px; border-radius: 50%; border: 0; background: rgba(255,255,255,.1); font-size: 30px; line-height: 1; padding: 0'
CORPS=f'''<div style="display: flex; align-items: center; justify-content: space-between; opacity: {{{{cl.op}}}}; transition: opacity .2s"><button onClick="{{{{cl.moins}}}}" aria-label="Baisser la consigne" aria-disabled="{{{{cl.fixe}}}}" style="{RB}">−</button><div role="status" style="text-align: center"><div style="{H}; font-size: 64px; line-height: 1">{{{{cl.grand}}}}</div><div style="margin-top: 4px; color: #c3bdd2">{{{{cl.sous}}}}</div></div><button onClick="{{{{cl.plus}}}}" aria-label="Monter la consigne" aria-disabled="{{{{cl.fixe}}}}" style="{RB}">+</button></div>
<div role="group" aria-label="Mode" style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px"><sc-for list="{{{{cl.modes}}}}" as="m" hint-placeholder-count="4"><button onClick="{{{{m.choisir}}}}" aria-pressed="{{{{m.on}}}}" style="height: 56px; border: 0; border-radius: 28px; padding: 0 18px; display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 15px; background: {{{{m.bg}}}}; color: {{{{m.fg}}}}">{ic('{{m.d}}')}{{{{m.n}}}}</button></sc-for></div>
<div style="display: flex; align-items: center; gap: 16px"><span style="font-weight: 600">Souffle</span><div role="group" aria-label="Souffle" style="flex: 1; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-radius: 24px; background: rgba(255,255,255,.1)"><sc-for list="{{{{vents}}}}" as="m" hint-placeholder-count="3"><button onClick="{{{{m.choisir}}}}" aria-pressed="{{{{m.on}}}}" style="height: 48px; border: 0; border-radius: 24px; padding: 0; font-weight: 600; font-size: 14px; background: {{{{m.bg}}}}; color: {{{{m.fg}}}}">{{{{m.n}}}}</button></sc-for></div></div>
'''
JS='''  /** Etat et commandes de la clim, partages par la pastille et le panneau. */
  climat() {
    const s = this.state, m = CLIMS[s.modeClim], cons = fr(s.consigne, s.consigne % 1 ? 1 : 0) + '°', regle = s.modeClim === 'Chauffer' || s.modeClim === 'Rafraîchir';
    const ecart = s.modeClim === 'Chauffer' ? s.consigne - 21.4 : 21.4 - s.consigne, bouge = (d) => () => { if (regle) this.setState((st) => ({ clim: true, consigne: Math.max(16, Math.min(30, st.consigne + d)) })); };
    const verbe = regle ? m[0] + ' à ' + cons : m[0];
    return { climVerbe: verbe, cl: { ...this.inter('Climatisation', '', s.clim, () => this.setState((st) => ({ clim: !st.clim }))), basculer: () => this.setState((st) => ({ clim: !st.clim })), aria: (s.clim ? 'Éteindre' : 'Allumer') + ' la clim',
      d: s.clim ? m[1] : MARCHE, c: s.clim ? m[2] : '#c3bdd2', pastille: s.clim && regle ? 'Clim ' + cons : 'Clim', fond: 'rgba(16,15,32,.88)', bord: s.climP ? '#ffdca8' : 'transparent',
      etat: 'Séjour, 21,4°. ' + (s.clim ? verbe + '.' : 'Éteinte.'), grand: regle ? cons : '21,4°', sous: !regle ? 'au séjour, sans consigne' : !s.clim ? 'Consigne, clim éteinte' : ecart > 0.15 ? 'Encore ' + fr(ecart, 1) + '° à ' + (s.modeClim === 'Chauffer' ? 'monter' : 'baisser') : 'Consigne atteinte',
      opB: regle ? 1 : 0.35, fixe: regle ? 'false' : 'true', op: s.clim ? 1 : 0.55, moins: bouge(-0.5), plus: bouge(0.5),
      modes: Object.keys(CLIMS).map((n) => { const a = s.clim && s.modeClim === n; return { n, d: CLIMS[n][1], on: a, bg: a ? ON : 'rgba(255,255,255,.1)', fg: a ? '#1b1830' : '#f6f2ff', choisir: () => this.setState({ modeClim: n, clim: true }) }; }) } };
  }
'''
CONST='''const CLIM3 = [0.19, -1.18, 0.65], MARCHE = 'M12 3v9M6.3 7a8 8 0 1011.4 0';
const CLIMS = { Chauffer: ['Chauffe', 'M12 3c1 4 6 5.5 6 11a6 6 0 01-12 0c0-2 1-3.500 2-4.500.3 1.800 1.200 2.700 2.200 3C9.500 8.500 10.500 5 12 3z', '#ffb35c'], 'Rafraîchir': ['Rafraîchit', 'M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500', '#8fc4ff'], 'Sécher': ['Sèche l’air', 'M12 3.500c3.500 4 6 7 6 10.500a6 6 0 01-12 0c0-3.500 2.500-6.500 6-10.500z', '#9fe0c8'], Ventiler: ['Brasse l’air', 'M3 9h11a3 3 0 10-3-3M3 14h15a3 3 0 11-3 3', '#c9b8ff'] };
'''
def commun(t):
    def r(a,b):
        nonlocal t
        assert t.count(a)==1,(t.count(a),a[:90]);t=t.replace(a,b)
    r('class Base extends DCLogic {',CONST+'class Base extends DCLogic {')
    r('  extras() {\n',JS+'  extras() {\n')
    r('absent: s.absent, present: !s.absent,','...this.climat(), absent: s.absent, present: !s.absent,')
    r("'Chauffe à ' + c.consigne","c.climVerbe")
    r(": 'Chauffage coupé', clim: s.clim",": 'Clim éteinte', clim: s.clim")
    r("climPhrase: s.clim ? '","climPhrase: s.clim && s.modeClim !== 'Chauffer' ? c.climVerbe + ' au séjour. Aujourd’hui : 2,04 kWh, soit 0,41 €.' : s.clim ? '")
    return t,r
# ---- tablette
t=lire('Main.dc.html')
def r(a,b):
    global t
    assert t.count(a)==1,(t.count(a),a[:90]);t=t.replace(a,b)
t,_=commun(t)
i=t.index('{{p.n}}</button>\n</div>\n</sc-for>\n')+len('{{p.n}}</button>\n</div>\n</sc-for>\n')
t=t[:i]+pil('left: {{climX}}; top: {{climY}}','; opacity: {{climO}}; pointer-events: {{climPe}}')+t[i:]
PAN=f'''<sc-if value="{{{{climOuv}}}}" hint-placeholder-val="{{{{false}}}}"><section aria-label="Climatisation" class="k-s" style="position: absolute; z-index: 2; right: 24px; top: 0; bottom: -68px; width: 400px; box-sizing: border-box; padding: 24px; border-radius: 28px; background: #100f20; display: flex; flex-direction: column; justify-content: space-between; gap: 16px; overflow-y: auto">
<div style="display: flex; align-items: center; gap: 16px"><div style="flex: 1; line-height: 1.3"><h1 style="{H}; font-size: 30px; line-height: 1.1">Clim</h1><p style="margin: 4px 0 0; color: #c3bdd2">{{{{cl.etat}}}}</p></div>{SW}<button onClick="{{{{fermerClim}}}}" aria-label="Fermer" style="width: 48px; height: 48px; border-radius: 50%; border: 0; background: rgba(255,255,255,.1); padding: 0; display: grid; place-items: center; flex: none">{ic('M6 6l12 12M18 6L6 18',t=20)}</button></div>
{CORPS}<button onClick="{{{{climProg}}}}" style="flex: none; height: 48px; border: 0; border-radius: 24px; background: rgba(255,255,255,.1); font-weight: 600">Voir le programme</button>
</section></sc-if>
'''
r('<sc-if value="{{telec}}" hint-placeholder-val="{{false}}"><section aria-label="Télécommande"',PAN+'<sc-if value="{{telec}}" hint-placeholder-val="{{false}}"><section aria-label="Télécommande"')
r("const v = this.vue(), L = PIECES.map(","const v = this.vue(), qc = projeter(CLIM3, v.s, v.es), L = [...PIECES, { id: 'clim', n: 'Clim 20,5°', x: 0, y: 0 }].map(")
r("const q = suivre(p.x, p.y, v, p.id);","const q = p.id === 'clim' ? [qc[0], qc[1] - 6] : suivre(p.x, p.y, v, p.id);")
r("const pieces = places.map((p) => {","const pcl = places.find((p) => p.id === 'clim'), clX = pc ? cx + z * (pcl.x - mire.x) : pcl.x, clY = pc ? cy + z * (pcl.y - mire.y) : pcl.y, clV = !pc || (clX < 63 && clX > 3 && clY > 5 && clY < 96);\n    const pieces = places.filter((p) => p.id !== 'clim').map((p) => {")
r("sel: null, telec: false }), basculer: () => this.basculerPiece(p.id)","sel: null, telec: false, climP: null }), basculer: () => this.basculerPiece(p.id)")
r("fermer: () => this.setState({ piece: null, telec: false })","fermer: () => this.setState({ piece: null, telec: false, climP: null }), refClim: this.refP('clim'), climX: clX + '%', climY: clY + '%', climO: clV ? 1 : 0, climPe: clV ? 'auto' : 'none', climOuv: !!s.climP && !!pc && pc.id === 'sejour', ouvrirClim: () => this.setState({ piece: 'sejour', climP: pc && pc.id === 'sejour' ? s.climP || 'piece' : 'vue', telec: false, sel: null }), fermerClim: () => this.setState((st) => ({ climP: null, piece: st.climP === 'vue' ? null : st.piece })), climProg: () => this.setState({ page: 'confort', prog: true, piece: null, climP: null })")
r('@media (max-height:720px){','.k-f{pointer-events:none}.k-f button{pointer-events:auto}\n@media (max-height:720px){')
open('project/Main.dc.html','w',encoding='utf-8',newline='').write(t)
# ---- telephone
t=lire('Telephone.dc.html');t,_=commun(t)
a='background: {{voile}}; pointer-events: none"></div>\n'
r(a,a+'<sc-if value="{{climVue}}" hint-placeholder-val="{{true}}">'+pil('left: {{climX}}; top: {{climY}}')+'</sc-if>\n')
SH=f'''<sc-if value="{{{{fClim}}}}" hint-placeholder-val="{{{{false}}}}"><section role="dialog" aria-label="Climatisation" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 24px 20px 32px; border-radius: 28px 28px 0 0; background: #1b1830; display: flex; flex-direction: column; gap: 22px"><div style="display: flex; align-items: center; gap: 16px"><div style="flex: 1; line-height: 1.3"><h2 style="{H}; font-size: 30px; line-height: 1.1">Clim</h2><p style="margin: 4px 0 0; color: #c3bdd2">{{{{cl.etat}}}}</p></div>{SW}</div>
{CORPS}<button onClick="{{{{fermerF}}}}" style="height: 56px; border-radius: 28px; font-size: 17px; border: 0; background: #ffdca8; color: #1b1830; font-weight: 600">Terminé</button></section></sc-if>
'''
r('<sc-if value="{{fDepart}}" hint-placeholder-val="{{false}}">',SH+'<sc-if value="{{fDepart}}" hint-placeholder-val="{{false}}">')
r("  placer() { const pid = this.state.piece || this.props.piece || 'tout'; if","""  /** Position de la pastille clim dans la scene du telephone. */
  posClim(pid) { const v = this.vue(), cam = this.viseur(pid), q = projeter(CLIM3, v.s, v.es), l = ((this.scene && this.scene.offsetWidth) || 424) / 2 - 76; return ['calc(50% + ' + Math.max(-l, Math.min(l, ((q[0] - cam[0]) / 100) * 1250 * cam[2])).toFixed(1) + 'px)', Math.max(pid === 'tout' ? 0 : 150, (pid === 'tout' ? 288 : 258) + ((q[1] - cam[1]) / 100) * 703.1 * cam[2] - 30).toFixed(1) + 'px']; }
  placer() { const pid = this.state.piece || this.props.piece || 'tout'; if (this.climEl) { const q = this.posClim(pid); this.climEl.style.left = q[0]; this.climEl.style.top = q[1]; } if""")
r("aFeuille: !!feuille,","aFeuille: !!feuille, fClim: feuille === 'clim', ouvrirClim: f('clim'), climVue: pid === 'tout' || pid === 'sejour', climX: this.posClim(pid)[0], climY: this.posClim(pid)[1], refClim: (this.rk = this.rk || ((el) => { this.climEl = el; })),")
r("v: niv, axe: null }; if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId); },","v: niv, axe: null }; },")
r("g.axe = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';","{ g.axe = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'; if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId); }")
open('project/Telephone.dc.html','w',encoding='utf-8',newline='').write(t)
