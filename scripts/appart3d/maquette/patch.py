t=open('gen_v1.py',encoding='utf-8').read()
def r(a,b):
    global t
    assert a in t,a[:80]
    t=t.replace(a,b)
# ---- logique partagée
r("const ON = '#ffdca8';","""const SERVICES = ['Philips Hue', 'Netatmo', 'Prises Kasa', 'Clim Midea', 'Yeelight', 'Alexa', 'TV Philips', 'Zigbee', 'Météo'];
const ETAPES = [['07:00', 'Matin', 20], ['09:00', 'Départ', null], ['16:00', 'Soir', 21], ['18:30', 'Première baisse', 20.5], ['21:00', 'Deuxième baisse', 20], ['00:00', 'Nuit', null]];
const ENCEINTES = [['salon', 'Salon', 50], ['cuisine', 'Cuisine', 35], ['bureau', 'Bureau', 25], ['chambre', 'Chambre', 40], ['sdb', 'Salle de bain', 30]];
const PROGS = [['chauffage', 'Chauffage de la semaine', 'Six étapes, du lundi au vendredi', true], ['reveil', 'Réveil', '07:30, du lundi au vendredi', true], ['lumieres', 'Lumières éteintes', '23:00, tous les jours', true], ['depart', 'Départ', '09:00, du lundi au vendredi', false]];
const ALERTES = [['air', 'Air du séjour', 'CO₂ au-dessus de 1 000 ppm'], ['panne', 'Appareil injoignable', 'Après 10 minutes sans réponse'], ['clim', 'Chauffage', 'Démarrage et coupure']];
const AMBI = [['Suivre l’image', 'video', 'conic-gradient(#ff4a3d, #ffdca8, #6fe08a, #6f93ff, #b07bff, #ff4a3d)'], ['Chaud', 'chaud', '#ffdca8'], ['Rouge', 'rouge', '#ff4a3d'], ['Bleu', 'bleu', '#6f93ff'], ['Violet', 'violet', '#b07bff'], ['Éteint', 'off', '#2b2940']];
const ON = '#ffdca8';""")
r("consigne: 21, clim:","consigne: 20.5, modeClim: 'Chauffer', vent: 'Moyenne', etapes: ETAPES.map((e) => e[2]), joursProg: [1, 1, 1, 1, 1, 0, 0], source: 'TV', vol: 24, ambi: s && s.tv ? 'video' : 'off', tvMsg: '', progs: PROGS.map((p) => p[3]), alertes: [true, true, false], volumes: ENCEINTES.map((e) => e[2]), muet: ENCEINTES.map(() => false), absent: !!props.absent, feuille: props.feuille || null, telec: !!props.telec, prog: !!props.prog, clim: !props.absent && ")
r("jouer(id) {\n    const s = SCENES[id];","jouer(id) {\n    if (id === 'depart') { this.setState({ feuille: 'depart' }); return; }\n    const s = SCENES[id];")
r("  inter(name,","""  partir() {
    this.setState((s) => ({ absent: true, feuille: null, lum: {}, scene: null, tv: false, clim: false, piece: null, telec: false }));
  }
  tele(m) { return () => this.setState({ tvMsg: m }); }
  inter(name,""")
r("if (allumees.length === 1) titre","if (s.absent && !allumees.length) titre = 'Personne à la maison';\n    else if (allumees.length === 1) titre")
r("Math.max(16, st.consigne - 1)","Math.max(16, st.consigne - 0.5)")
r("Math.min(26, st.consigne + 1)","Math.min(30, st.consigne + 0.5)")
r("consigne: s.clim ? s.consigne + '°' : 'Coupé'","consigne: s.clim ? fr(s.consigne, s.consigne % 1 ? 1 : 0) + '°' : 'Coupé'")
r("  commun() {","""  extras() {
    const s = this.state, t = (x) => fr(x, x % 1 ? 1 : 0) + '°';
    const seg = (liste, cle) => liste.map((n) => ({ n, on: s[cle] === n, bg: s[cle] === n ? ON : 'transparent', fg: s[cle] === n ? '#1b1830' : '#f6f2ff', choisir: () => this.setState({ [cle]: n }) }));
    const maj = (cle, i, f) => this.setState((st) => ({ [cle]: st[cle].map((v, j) => (j === i ? f(v) : v)) }));
    const tch = (n) => ({ n, presser: this.tele(n) });
    return {
      absent: s.absent, present: !s.absent, revenir: () => this.setState({ absent: false }), partir: () => this.partir(), fermerF: () => this.setState({ feuille: null }), fDepart: s.feuille === 'depart',
      tv: { on: s.tv, off: !s.tv, op: s.tv ? 1 : 0.35, pe: s.tv ? 'auto' : 'none', etat: s.tv ? (s.source === 'TV' ? 'Allumée' : 'Allumée, ' + s.source) : 'En veille', msg: s.tvMsg, vol: s.vol, sw: this.inter('TV Philips', '', s.tv, () => this.setState((st) => ({ tv: !st.tv, tvMsg: '' }))),
        haut: tch('Haut'), bas: tch('Bas'), gauche: tch('Gauche'), droite: tch('Droite'), ok: tch('OK'), retour: tch('Retour'), accueil: tch('Accueil'), lecture: tch('Lecture ou pause'), chp: tch('Chaîne suivante'), chm: tch('Chaîne précédente'), clavier: tch('Clavier'),
        volp: () => this.setState((st) => ({ vol: Math.min(60, st.vol + 1), tvMsg: 'Volume' })), volm: () => this.setState((st) => ({ vol: Math.max(0, st.vol - 1), tvMsg: 'Volume' })),
        sources: seg(['TV', 'HDMI 1', 'HDMI 2', 'HDMI 3', 'HDMI 4'], 'source'), ambis: AMBI.map(([n, id, c]) => ({ n: 'Ambilight : ' + n, c, bord: s.ambi === id ? '#ffffff' : 'transparent', on: s.ambi === id, choisir: () => this.setState({ ambi: id }) })), ambiN: AMBI.find((a) => a[1] === s.ambi)[0] },
      modes: seg(['Chauffer', 'Rafraîchir', 'Sécher', 'Ventiler'], 'modeClim'), vents: seg(['Faible', 'Moyenne', 'Forte'], 'vent'),
      etapes: ETAPES.map(([h, n], i) => ({ h, n, t: s.etapes[i] === null ? 'Coupé' : t(s.etapes[i]), regle: s.etapes[i] !== null, mAria: 'Baisser : ' + n, pAria: 'Monter : ' + n, moins: () => maj('etapes', i, (v) => Math.max(16, v - 0.5)), plus: () => maj('etapes', i, (v) => Math.min(26, v + 0.5)) })),
      joursProg: ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((n, i) => ({ n, aria: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'][i], on: !!s.joursProg[i], bg: s.joursProg[i] ? ON : 'rgba(255,255,255,.1)', fg: s.joursProg[i] ? '#1b1830' : '#f6f2ff', basculer: () => maj('joursProg', i, (v) => (v ? 0 : 1)) })),
      progs: PROGS.map(([, n, d], i) => this.inter(n, d, s.progs[i], () => maj('progs', i, (v) => !v))), progsN: s.progs.filter(Boolean).length + ' actives',
      alertes: ALERTES.map(([, n, d], i) => this.inter(n, d, s.alertes[i], () => maj('alertes', i, (v) => !v))),
      enceintes: ENCEINTES.map(([, n], i) => ({ n, v: s.volumes[i], vp: s.volumes[i] + '%', etat: s.muet[i] ? 'Ne pas déranger' : 'Volume ' + s.volumes[i] + ' %', lab: 'Volume : ' + n, regler: (e) => { const v = Number(e.target.value); maj('volumes', i, () => v); }, sw: this.inter('Ne pas déranger : ' + n, '', s.muet[i], () => maj('muet', i, (v) => !v)) })),
      services: SERVICES.map((n) => { const ko = !!this.props.panne && n === 'Netatmo'; return { n, etat: ko ? 'Ne répond plus' : 'En ligne', c: ko ? '#ffb35c' : '#c3bdd2', ko }; }), servicesTxt: this.props.panne ? '1 service ne répond plus' : '9 services en ligne'
    };
  }
  commun() {""")
r("return { lum, teintes: s.teintes, pieceOn,","return { ...this.extras(), lum, teintes: s.teintes, pieceOn,")
# ---- tablette
r("[19.8,19.6,19.4,19.2,19,18.9,19.1,19.8,20.4,20.8,20.9,21,21.1,21.2,21.2,21.1,21,21,21.2,21.3,21.4]","[20.2,20,19.8,19.6,19.4,19.2,19.1,19.4,20,20.1,19.9,19.8,19.8,19.9,19.9,19.8,20,20.6,21.1,21.3,21.4]")
r("""'M0 ' + Y(18) + ' H' + X(6) + ' V' + Y(cons) + ' H' + X(24)""","""[[7, 9, 0], [16, 18.5, 2], [18.5, 21, 3], [21, 24, 4]].map(([a, b, i]) => 'M' + X(a) + ' ' + Y(s.etapes[i]) + ' H' + X(b)).join(' ')""")
r("const cons = s.consigne;","const cons = s.etapes[4];")
r("consTxt: 'Consigne ' + cons + '°'","consTxt: 'Programme'")
r("'Le chauffage vise ' + s.consigne + '° jusqu’à minuit, puis se coupe. Aujourd’hui : 2,04 kWh, soit 0,41 €.'","'Le chauffage vise ' + c.consigne + '. Prochaine étape à 21 h, puis coupure à minuit. Aujourd’hui : 2,04 kWh, soit 0,41 €.'")
r("'Chauffe à ' + s.consigne + '°, 69 W'","'Chauffe à ' + c.consigne + ', 69 W'")
r("energie: page === 'energie',","energie: page === 'energie', reglages: page === 'reglages', versReglages: () => this.setState({ page: 'reglages', piece: null }), telec: s.telec, ficheP: !s.telec, estSejour: !!pc && pc.id === 'sejour', ouvrirTelec: () => this.setState({ telec: true }), fermerTelec: () => this.setState({ telec: false }), prog: s.prog, courbe: !s.prog, basculerProg: () => this.setState((st) => ({ prog: !st.prog })), progTxt: s.prog ? 'Revenir aux mesures' : 'Modifier le programme', sousTitre: s.absent ? 'Lumières, TV, prises et chauffage coupés. Le PC reste alimenté.' : this.props.panne ? '8° dehors. Mesures du séjour figées à 20:10.' : '8° dehors. L’air du séjour est bon, rien à faire.',")
r("fermer: () => this.setState({ piece: null })","fermer: () => this.setState({ piece: null, telec: false })")
r("ouvrir: () => this.setState({ piece: p.id, sel: null })","ouvrir: () => this.setState({ piece: p.id, sel: null, telec: false })")
r("8° dehors. L’air du séjour est bon, rien à faire.</p>","{{{{sousTitre}}}}</p>")
r('<button aria-label="Réglages" style="','<button onClick="{{{{versReglages}}}}" aria-label="Réglages" style="')
r('Modifier le programme</button>','{{{{progTxt}}}}</button>')
r('<button style="height: 52px; border-radius: 26px','<button onClick="{{{{basculerProg}}}}" style="height: 52px; border-radius: 26px')
# télécommande
r("main=f'''","""BT='border: 0; background: rgba(255,255,255,.1); font-weight: 600; padding: 0'
def fl(d): return f'<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="display: block; margin: auto"><path d="{d}"></path></svg>'
UP,DN,LF,RT=fl('M6 15l6-6 6 6'),fl('M6 9l6 6 6-6'),fl('M15 6l-6 6 6 6'),fl('M9 6l6 6-6 6')
def pas(lab,m,p,val,am,ap): return f'<div style="display: flex; align-items: center; height: 56px; border-radius: 28px; background: rgba(255,255,255,.1)"><button onClick="{{{{{m}}}}}" aria-label="{am}" style="width: 56px; height: 56px; border: 0; background: transparent; font-size: 24px; padding: 0">−</button><span style="flex: 1; text-align: center; line-height: 1.2"><span style="display: block; font-weight: 600; font-size: 15px">{lab}</span><span style="display: block; font-size: 14px; color: {MUT}">{val}</span></span><button onClick="{{{{{p}}}}}" aria-label="{ap}" style="width: 56px; height: 56px; border: 0; background: transparent; font-size: 24px; padding: 0">+</button></div>'
def teleco(d): return f'''<div style="display: flex; flex-direction: column; gap: 16px; opacity: {{{{tv.op}}}}; pointer-events: {{{{tv.pe}}}}; transition: opacity .3s">
<div role="group" aria-label="Source" style="display: grid; grid-template-columns: 44px repeat(4, minmax(0, 1fr)); border-radius: 24px; background: rgba(255,255,255,.1)"><sc-for list="{{{{tv.sources}}}}" as="s" hint-placeholder-count="5"><button onClick="{{{{s.choisir}}}}" aria-pressed="{{{{s.on}}}}" style="height: 48px; border: 0; border-radius: 24px; padding: 0; font-weight: 600; font-size: 14px; background: {{{{s.bg}}}}; color: {{{{s.fg}}}}">{{{{s.n}}}}</button></sc-for></div>
<div style="align-self: center; position: relative; width: {d}px; height: {d}px; border-radius: 50%; background: rgba(255,255,255,.1)">
<button onClick="{{{{tv.haut.presser}}}}" aria-label="Haut" style="position: absolute; left: 30%; top: 0; width: 40%; height: 30%; border: 0; background: transparent">{UP}</button><button onClick="{{{{tv.bas.presser}}}}" aria-label="Bas" style="position: absolute; left: 30%; bottom: 0; width: 40%; height: 30%; border: 0; background: transparent">{DN}</button><button onClick="{{{{tv.gauche.presser}}}}" aria-label="Gauche" style="position: absolute; left: 0; top: 30%; width: 30%; height: 40%; border: 0; background: transparent">{LF}</button><button onClick="{{{{tv.droite.presser}}}}" aria-label="Droite" style="position: absolute; right: 0; top: 30%; width: 30%; height: 40%; border: 0; background: transparent">{RT}</button>
<button onClick="{{{{tv.ok.presser}}}}" style="position: absolute; inset: 31%; border: 0; border-radius: 50%; background: #ffdca8; color: #1b1830; font-weight: 700; font-size: 20px; padding: 0">OK</button></div>
<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px"><button onClick="{{{{tv.retour.presser}}}}" style="height: 48px; border-radius: 24px; font-size: 14px; {BT}">Retour</button><button onClick="{{{{tv.accueil.presser}}}}" style="height: 48px; border-radius: 24px; font-size: 14px; {BT}">Accueil</button><button onClick="{{{{tv.lecture.presser}}}}" aria-label="Lecture ou pause" style="height: 48px; border-radius: 24px; {BT}"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" style="display: block; margin: auto"><path d="M3 5l9 7-9 7zM14 5h3v14h-3zM19 5h3v14h-3z"></path></svg></button><button onClick="{{{{tv.clavier.presser}}}}" style="height: 48px; border-radius: 24px; font-size: 14px; {BT}">Clavier</button></div>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px">{pas('Volume','tv.volm','tv.volp','{{tv.vol}}','Baisser le volume','Monter le volume')}{pas('Chaîne','tv.chm.presser','tv.chp.presser','TNT','Chaîne précédente','Chaîne suivante')}</div>
<div><div style="display: flex; justify-content: space-between"><span style="font-weight: 600">Ambilight</span><span style="color: {MUT}">{{{{tv.ambiN}}}}</span></div><div style="display: flex; justify-content: space-between; margin: 4px -8px 0"><sc-for list="{{{{tv.ambis}}}}" as="w" hint-placeholder-count="6"><button onClick="{{{{w.choisir}}}}" aria-label="{{{{w.n}}}}" aria-pressed="{{{{w.on}}}}" style="width: 48px; height: 48px; border: 0; background: transparent; padding: 0; display: grid; place-items: center"><span style="width: 26px; height: 26px; border-radius: 50%; background: {{{{w.c}}}}; outline: 2px solid {{{{w.bord}}}}; outline-offset: 3px"></span></button></sc-for></div></div>
</div>'''
def segm(l,lab): return f'<div role="group" aria-label="{lab}" style="display: flex; border-radius: 24px; background: rgba(255,255,255,.1)"><sc-for list="{{{{{l}}}}}" as="m" hint-placeholder-count="3"><button onClick="{{{{m.choisir}}}}" aria-pressed="{{{{m.on}}}}" style="flex: 1 1 auto; height: 48px; border: 0; border-radius: 24px; padding: 0 6px; font-weight: 600; font-size: 14px; background: {{{{m.bg}}}}; color: {{{{m.fg}}}}">{{{{m.n}}}}</button></sc-for></div>'
LIG='border-bottom: 1px solid rgba(255,255,255,.12)'
def bascules(l): return f'<sc-for list="{{{{{l}}}}}" as="a" hint-placeholder-count="3"><div style="display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 68px; {LIG}"><div style="line-height: 1.3"><div style="font-weight: 600">{{{{a.name}}}}</div><div style="color: {MUT}; font-size: 15px">{{{{a.detail}}}}</div></div>{switch('a')}</div></sc-for>'
ETP=f'<sc-for list="{{{{etapes}}}}" as="e" hint-placeholder-count="6"><div style="display: flex; align-items: center; gap: 14px; height: 60px; {LIG}"><span style="{D}; font-weight: 600; font-size: 20px; width: 60px">{{{{e.h}}}}</span><span style="flex: 1; line-height: 1.2">{{{{e.n}}}}</span><sc-if value="{{{{e.regle}}}}" hint-placeholder-val="{{{{true}}}}"><button onClick="{{{{e.moins}}}}" aria-label="{{{{e.mAria}}}}" style="width: 44px; height: 44px; border-radius: 50%; font-size: 20px; {BT}">−</button></sc-if><span style="min-width: 54px; text-align: center; font-weight: 600">{{{{e.t}}}}</span><sc-if value="{{{{e.regle}}}}" hint-placeholder-val="{{{{true}}}}"><button onClick="{{{{e.plus}}}}" aria-label="{{{{e.pAria}}}}" style="width: 44px; height: 44px; border-radius: 50%; font-size: 20px; {BT}">+</button></sc-if></div></sc-for>'
JRS=f'<div role="group" aria-label="Jours du programme" style="display: flex; gap: 6px"><sc-for list="{{{{joursProg}}}}" as="j" hint-placeholder-count="7"><button onClick="{{{{j.basculer}}}}" aria-label="{{{{j.aria}}}}" aria-pressed="{{{{j.on}}}}" style="width: 44px; height: 44px; border: 0; border-radius: 50%; padding: 0; font-weight: 600; background: {{{{j.bg}}}}; color: {{{{j.fg}}}}">{{{{j.n}}}}</button></sc-for></div>'
PLEIN='border: 0; background: #ffdca8; color: #1b1830; font-weight: 600'
DEPTXT=f'<p style="margin: 0; color: {MUT}">Orion coupe les lumières, la TV, la prise des verres et le chauffage. Le PC, le serveur et la cave à vin restent allumés.</p>'
main=f'''""")
r('''<section aria-label="Pièce" style="''','''<sc-if value="{{{{telec}}}}" hint-placeholder-val="{{{{false}}}}"><section aria-label="Télécommande" style="position: absolute; z-index: 2; right: 24px; top: 0; bottom: -72px; width: 400px; box-sizing: border-box; padding: 24px; border-radius: 28px; background: #100f20; display: flex; flex-direction: column; gap: 16px; overflow-y: auto"><div style="display: flex; align-items: center; gap: 12px"><button onClick="{{{{fermerTelec}}}}" aria-label="Revenir au séjour" style="{ROND}; flex: none">{LF}</button><div style="flex: 1; line-height: 1.25"><h1 style="{H2}">TV Philips 65"</h1><span style="color: {MUT}">{{{{tv.etat}}}}</span></div>{switch('tv.sw')}</div>{teleco(220)}</section></sc-if>
<section aria-label="Pièce" style="''')
r('''<sc-if value="{{{{piece.lire}}}}"''','''<sc-if value="{{{{estSejour}}}}" hint-placeholder-val="{{{{false}}}}"><button onClick="{{{{ouvrirTelec}}}}" style="flex: none; height: 48px; border-radius: 24px; {BT}">Ouvrir la télécommande</button></sc-if>
<sc-if value="{{{{piece.lire}}}}"''')
r('<section aria-label="Mesures du jour" style="','''<sc-if value="{{{{prog}}}}" hint-placeholder-val="{{{{false}}}}"><section aria-label="Programme de chauffage" style="display: flex; flex-direction: column; gap: 16px"><div style="display: flex; justify-content: space-between; align-items: center"><h2 style="{H2}">Programme de chauffage</h2>{JRS}</div><div>{ETP}</div><p style="margin: 0; color: {MUT}">Le serveur suit ce programme, même tablette éteinte.</p></section></sc-if>
<sc-if value="{{{{courbe}}}}" hint-placeholder-val="{{{{true}}}}"><section aria-label="Mesures du jour" style="''')
r('<span>18 h</span><span>24 h</span></div>\n</div>\n</section>','<span>18 h</span><span>24 h</span></div>\n</div>\n</section></sc-if>')
r('<sc-for list="{{{{scenes}}}}" as="s" hint-placeholder-count="4"><button onClick="{{{{s.jouer}}}}" aria-pressed="{{{{s.on}}}}" style="height: 56px','<sc-if value="{{{{absent}}}}" hint-placeholder-val="{{{{false}}}}"><button onClick="{{{{revenir}}}}" style="height: 56px; padding: 0 28px; border-radius: 28px; font-size: 17px; {PLEIN}">Désactiver le mode absent</button></sc-if>\n<sc-if value="{{{{present}}}}" hint-placeholder-val="{{{{true}}}}"><sc-for list="{{{{scenes}}}}" as="s" hint-placeholder-count="4"><button onClick="{{{{s.jouer}}}}" aria-pressed="{{{{s.on}}}}" style="height: 56px')
r('{{{{s.n}}}}</button></sc-for>\n</footer>','{{{{s.n}}}}</button></sc-for></sc-if>\n</footer>')
r('''</main>
</sc-if>
</div>\'\'\'
PROPS=''','''</main>
</sc-if>

<sc-if value="{{{{reglages}}}}" hint-placeholder-val="{{{{false}}}}">
<main style="flex: 1 1 0; min-height: 0; overflow-y: auto; background: {{{{ciel}}}}; padding: 16px 32px 32px; box-sizing: border-box; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px 56px; grid-template-rows: auto 1fr">
<h1 style="{H1}; grid-column: 1 / -1">Réglages</h1>
<section><h2 style="{H2}">Programmations</h2><div style="margin-top: 8px">{bascules('progs')}</div></section>
<section><h2 style="{H2}">Alertes sur le téléphone</h2><div style="margin-top: 8px">{bascules('alertes')}</div>
<h2 style="{H2}; margin-top: 32px">Écran</h2><div style="display: flex; justify-content: space-between; align-items: center; height: 60px; {LIG}"><span style="font-weight: 600">Mise en veille</span><span style="color: {MUT}">Après 5 min</span></div><div style="display: flex; justify-content: space-between; align-items: center; height: 60px; {LIG}"><span style="font-weight: 600">Taille de l’interface</span><span style="color: {MUT}">Normale</span></div><div style="display: flex; justify-content: space-between; align-items: center; height: 60px"><span style="font-weight: 600">Sauvegarde</span><span style="color: {MUT}">Exporter ou restaurer</span></div></section>
<section><h2 style="{H2}">{{{{servicesTxt}}}}</h2><div style="margin-top: 8px"><sc-for list="{{{{services}}}}" as="v" hint-placeholder-count="9"><div style="display: flex; justify-content: space-between; align-items: center; height: 52px; {LIG}"><span style="font-weight: 600">{{{{v.n}}}}</span><span style="color: {{{{v.c}}}}">{{{{v.etat}}}}</span></div></sc-for></div></section>
</main>
</sc-if>

<sc-if value="{{{{fDepart}}}}" hint-placeholder-val="{{{{false}}}}">
<div style="position: absolute; inset: 0; z-index: 10; background: rgba(5,6,16,.7); display: grid; place-items: center"><section role="dialog" aria-label="Départ" style="width: 460px; box-sizing: border-box; padding: 32px; border-radius: 28px; background: #1b1830; display: flex; flex-direction: column; gap: 20px"><h1 style="{H1}; font-size: 34px">Vous partez ?</h1>{DEPTXT}<div style="display: flex; gap: 12px"><button onClick="{{{{partir}}}}" style="flex: 1; height: 56px; border-radius: 28px; font-size: 17px; {PLEIN}">Tout couper</button><button onClick="{{{{fermerF}}}}" style="flex: 1; height: 56px; border-radius: 28px; font-size: 17px; {BT}">Annuler</button></div></section></div>
</sc-if>
</div>\'\'\'
PROPS=''')
r('"options":["maison","confort","energie","veille"]','"options":["maison","confort","energie","reglages","veille"]')
r('"scene":{"editor":None},"$preview":{"width":1280','"scene":{"editor":None},"telec":{"editor":None},"prog":{"editor":None},"absent":{"editor":None},"feuille":{"editor":None},"$preview":{"width":1280')
r('position: absolute; right: 24px; top: 0; bottom: 0; width: 400px','position: absolute; right: 24px; top: 0; bottom: -68px; z-index: 1; width: 400px')
r('>Consigne {{{{consigne}}}}<','>{{{{consigneL}}}}<')
r(", clim: s.clim,\n",", consigneL: s.clim ? 'Consigne ' + fr(s.consigne, s.consigne % 1 ? 1 : 0) + '°' : 'Chauffage coupé', clim: s.clim,\n")
r('isolation: isolate; overflow: hidden; mask-image','isolation: isolate; overflow: hidden; clip-path: inset(3px 0 5px); mask-image')
r("s: TEMP, min","s: TEMP, s2: [20.4,20.3,20.2,20,19.9,19.8,19.7,19.7,19.8,19.9,20.1,20.3,20.4,20.5,20.5,20.5,20.5,20.6,20.7,20.8,20.8], s3: [19.4,19.5,19.5,19.4,19.3,19.2,19.1,19,18.8,18.6,18.6,18.7,18.8,18.9,19,19,19,19.1,19.1,19.2,19.2], min")
r("s: HUM, min","s: HUM, s2: [48,48,48,49,49,49,49,48,48,47,46,46,46,47,47,47,46,46,47,47,47], s3: [52,53,54,55,56,56,57,56,52,48,47,47,48,49,49,50,50,50,51,51,51], min")
r("note: 'Bon, aérez au-delà de 1 000'","note: 'Mesuré au séjour, bon'")
r("const cons = s.etapes[4];","""const trace = (t) => t ? t.map((v, i) => (i ? 'L' : 'M') + X(i) + ' ' + Y(v).toFixed(1)).join(' ') : 'M0 0';
    const hs = s.h === null ? 20 : s.h;
    const series = [['Séjour', '#c98500', m.s], ['Bureau', '#3987e5', m.s2], ['Chambre', '#d55181', m.s3]].filter((x) => x[2]).map(([n, c2, t]) => ({ n, c: c2, y: (Y(t[hs]) / 3) + '%', v: fr(t[hs], s.mesure === 'temp' ? 1 : 0) + m.u, l: Y(t[20]) }));
    // noms en bout de courbe : jamais plus proches que 30 unités (10 % de la hauteur)
    const tri = [...series].sort((a, b) => a.l - b.l);
    for (let i = 1; i < tri.length; i++) if (tri[i].l - tri[i - 1].l < 30) { const d = (30 - (tri[i].l - tri[i - 1].l)) / 2; tri[i - 1].l -= d; tri[i].l += d; }
    for (let i = 1; i < tri.length; i++) tri[i].l = Math.max(tri[i].l, tri[i - 1].l + 30);
    series.forEach((x) => { x.ly = (x.l / 3) + '%'; });
    const cons = s.etapes[4];""")
r("mesures, temp: s.mesure","mesures, series, ligne2: trace(m.s2), ligne3: trace(m.s3), survol: s.h !== null, bH: hs + ' h', bG: hs < 11 ? (hs / 24) * 100 + '%' : 'auto', bD: hs < 11 ? 'auto' : (1 - hs / 24) * 100 + '%', courbesAria: m.n + ' depuis minuit. ' + series.map((x) => x.n + ' ' + x.v).join(', '), temp: s.mesure")
r("[['mer.', 5.9], ['jeu.', 6.4], ['ven.', 6.1], ['sam.', 7.8], ['dim.', 8.3], ['lun.', 6.6], ['auj.', 4.6]]","[['mer.', 7.6], ['jeu.', 8.1], ['ven.', 7.8], ['sam.', 9.1], ['dim.', 9.6], ['lun.', 8], ['auj.', 6.7]]")
r("h: (v / 9) * 100","fg: i === s.jourSel ? '#f6f2ff' : '#c3bdd2', h: (v / 10) * 100")
r("jourN: s.jourSel === 6 ? 'depuis minuit' : js[0]","jourN: s.jourSel === 6 ? 'Aujourd’hui' : ['Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche', 'Lundi'][s.jourSel], ...energie")
r("const js = SEM[s.jourSel];","""const js = SEM[s.jourSel];
    const mob = typeof CAM !== 'undefined', ens = s.ens || null;
    const euro = (k, d) => fr(k * 0.2001, d === undefined ? 2 : d) + ' €', mois = (w) => euro(w * 0.72) + ' par mois';
    const wBur = 3 + LAMPES.bureau.w * (s.lum.bureau || 0) + LAMPES.lampes.w * (s.lum.lampes || 0), wCha = 3 + LAMPES.chambre.w * (s.lum.chambre || 0), vise = (g) => !!ens && ens.split(' ').some((x) => g.split(' ').includes(x));
    const rep = [['bureau', 'Bureau', wBur, 40, 55, 'h'], ['chambre', 'Chambre', wCha, mob ? 30.5 : 28, 65, 'b'], ['frigo', 'Frigo', 43.6, 54.4, 42, 'b'], ['cave', 'Cave', 8.2, 87, 43, mob ? 'bd' : 'b'], ['clim', 'Clim', s.clim ? 69 : 0, 64.5, 22, 'g'], ['tv', mob ? 'TV' : 'Meuble TV', 146.5 + c.wTv, 74, 34, mob ? 'b' : 'd']].filter((x) => x[2] > 0).sort((x, y) => y[2] - x[2]);
    const basculer = { clim: () => this.setState((st) => ({ clim: !st.clim })), lum: () => this.setState(c.wLum > 0 ? { lum: {}, scene: null } : { lum: { lustre: 0.7 }, scene: null }), tele: () => this.setState((st) => ({ tv: !st.tv })), verres: () => this.setState((st) => ({ verres: !st.verres })) };
    const coulP = (id) => COULS[{ clim: 'clim', tele: 'tv', nas: 'tv', xbox: 'tv', verres: 'verres', pc: 'pc' }[id] || 'reste'];
    const nuit = (w) => mois(w) + ', branché jour et nuit.';
    const POSTES = [['clim', 'Climatisation', s.clim ? 69 : 0, 'clim', 'Coupée', '2,04 kWh depuis minuit, soit 0,41 €.'], ['lum', 'Lumières', c.wLum, 'lum bureau chambre', 'Éteintes', 'Touchez une pièce dans Maison pour choisir lesquelles éteindre.'], ['tele', 'Télévision', c.wTv, 'tv', 'En veille', 'Environ ' + euro(0.102) + ' par heure allumée.'], ['verres', 'Verres', s.verres ? 42 : 0, 'verres', 'Éteints', 'Mesuré par sa prise : 0,11 kWh par jour en moyenne.'], ['pc', 'PC du bureau', 0, 'bureau', 'Éteint', 'Mesuré par sa prise, protégée contre les coupures.'],
      ['serveur', 'Serveur Debian', 80, 'tv', '', nuit(80)], ['frigo', 'Frigo, chargeurs et divers', 43.6, 'frigo', '', nuit(43.6)], ['nas', 'NAS et réseau', 33.5, 'tv', '', nuit(33.5)], ['box', 'Freebox et décodeur', 20, 'tv', '', nuit(20)], ['xbox', 'Xbox en veille', 13, 'tv', '', mois(13) + '. En arrêt complet : 1,80 € de moins.'], ['alexa', 'Enceintes Alexa', 12, 'alexa bureau chambre', '', nuit(12)], ['cave', 'Cave à vin', 8.2, 'cave', '', nuit(8.2)]];
    const wMax = Math.max(...POSTES.map((x) => x[2]));
    const src = s.src || null, gs = s.gs === undefined ? null : s.gs, hist = !!s.hist, per = s.per || 'mois', mo = s.mo === undefined ? 11 : s.mo, enEuro = s.u === 'eur';
    const HP = { reste: HREST.map((v, i) => i === 20 ? 163.8 + c.wLum : 163.8 + v), verres: HVER.map((v, i) => i === 20 ? (s.verres ? 42 : 0) : v), clim: HCLIM.map((v, i) => i === 20 ? (s.clim ? 69 : 0) : v), tv: HCLIM.map((v, i) => i === 20 ? 46.5 + c.wTv : 46.5), pc: HPC };
    const jMax = src ? { reste: 300, verres: 60, clim: 450, tv: 180, pc: 90 }[src] : 750, jy = (v) => 300 - (v / jMax) * 300;
    const cumul = Array(21).fill(0);
    const aires = IDS.map((id) => { if (src && id !== src) return 'M0 0'; const bas = cumul.slice(); HP[id].forEach((v, i) => { cumul[i] += v; }); const pt = (t, i) => ((i / 24) * 1000).toFixed(1) + ' ' + jy(t[i]).toFixed(1); const ii = [...Array(21).keys()]; return 'M' + ii.map((i) => pt(cumul, i)).join(' L') + ' L' + ii.slice().reverse().map((i) => pt(bas, i)).join(' L') + ' Z'; });
    const hx = gs === null ? 20 : Math.min(gs, 20);
    const dec = joursDe(11), jourK = src ? dec[21][src] : somme(dec[21]);
    const rangs = per === 'sem' ? dec.slice(-7) : per === 'mois' ? joursDe(mo) : MOISN.map((n, i) => { const l = joursDe(i), t = { d: i, m: i, nb: l.length }; IDS.forEach((id) => { t[id] = l.reduce((x, y) => x + y[id], 0); }); return t; });
    const val = (x) => src ? x[src] : somme(x), tot = rangs.reduce((x, y) => x + val(y), 0);
    const nomL = (x) => per === 'an' ? MOISN[x.m][0].toUpperCase() + MOISN[x.m].slice(1) + (x.m === 11 ? ', en cours' : '') : x.m === 11 && x.d === 22 ? 'Aujourd’hui' : JOURN[new Date(2026, x.m, x.d).getDay()] + ' ' + x.d;
    const vMax = Math.max(...rangs.map(val)), grMax = [0.2, 0.4, 0.8, 1.6, 2, 4, 8, 12, 16, 20, 40, 80, 120, 200, 300, 400].find((v) => v >= vMax * 1.02) || 400, pas = grMax / 4;
    const complets = per === 'an' ? rangs : rangs.filter((x) => !(x.m === 11 && x.d === 22)), nbJ = per === 'an' ? rangs.reduce((x, y) => x + y.nb, 0) : complets.length;
    const moy = (id) => complets.reduce((x, y) => x + (id ? y[id] : somme(y)), 0) / nbJ;
    const kwh = (v) => fr(v, v >= 100 ? 0 : v >= 10 ? 1 : 2) + ' kWh', cel = (v) => enEuro ? fr(v * 0.2001, 2) : fr(v, per === 'an' ? 1 : 2);
    const vu = gs === null ? null : rangs[gs], NOMS = { reste: 'Reste', verres: 'Verres', clim: 'Clim', tv: 'TV et NAS', pc: 'PC' };
    const bouton = (n, a, choisir) => ({ n, a, bg: a ? '#ffdca8' : 'transparent', fg: a ? '#1b1830' : '#f6f2ff', choisir });
    const allerMois = (d) => () => this.setState((st) => ({ mo: Math.max(0, Math.min(11, (st.mo === undefined ? 11 : st.mo) + d)), gs: null }));
    const prevision = tot + (31 - 21.86) * moy(src);
    const energie = {
      leg1: ens === 'bureau' ? 'Bureau : PC éteint,' : ens === 'chambre' ? (wCha > 3 ? 'Chambre : plafonnier ' + fr(wCha - 3) + ' W,' : 'Chambre : lumière éteinte,') : 'Dont ' + Math.round((146.5 + c.wTv) / c.watts * 100) + ' %', leg2: ens === 'bureau' ? 'lampes ' + fr(wBur - 3) + ' W, enceinte 3 W' : ens === 'chambre' ? 'enceinte 3 W' : 'au meuble TV',
      partTv: Math.round((146.5 + c.wTv) / c.watts * 100) + ' %',
      conso: rep.map(([id, n, w, x, y, cote]) => { const d = Math.max(20, Math.round(Math.sqrt(w) * (mob ? 5.8 : 6.2))), a = vise(id), h = Math.max(44, d), e = (h - d) / 2; return { n: d < 40 && cote !== 'bd' ? n + ' ' + fr(w) + ' W' : n, dans: d < 40 ? '' : d < 46 ? fr(w) : fr(w) + ' W', x: x + '%', y: y + '%', d: d + 'px', hit: h + 'px', fs: d > 80 ? '19px' : d > 56 ? '16px' : '14px', a, bg: a ? '#ffdca8' : 'rgba(27,24,48,.78)', fg: a ? '#1b1830' : '#f6f2ff', aria: n + ', ' + fr(w) + ' W', choisir: () => this.setState({ ens: a ? null : id, rang: null }),
        lx: cote === 'd' ? 'calc(100% + 6px)' : cote === 'b' || cote === 'h' ? '50%' : 'auto', rx: cote === 'g' ? 'calc(100% + 6px)' : cote === 'bd' ? '0' : 'auto', ty: cote === 'h' ? (e - 6) + 'px' : cote[0] === 'b' ? 'calc(100% + ' + (6 - e) + 'px)' : '50%', tr: cote === 'h' ? 'translate(-50%, -100%)' : cote === 'bd' ? 'none' : cote === 'b' ? 'translateX(-50%)' : 'translateY(-50%)' }; }),
      postesE: POSTES.map(([id, n, w, g, zero, det]) => { const u = basculer[id], a = s.rang === id; return { ...(u ? this.inter(n, '', id === 'clim' ? s.clim : w > 0, u) : {}), inter: !!u, n, w: w > 0 ? fr(w) + ' W' : zero, wc: w > 0 ? '#f6f2ff' : '#c3bdd2', l: (w / wMax) * 100 + '%', c: coulP(id), op: ens && !vise(g) ? 0.35 : 1, a, detailE: det, choisir: () => this.setState({ rang: a ? null : id, ens: a ? null : g }) }; }),
      hist, direct: !hist, ouvrirHist: () => this.setState({ hist: true, gs: null }), fermerHist: () => this.setState({ hist: false, gs: null }), grSortir: () => { if (!hist) this.setState({ gs: null }); },
      sources: [[null, 'Tout'], ...[...IDS].reverse().map((id) => [id, NOMS[id]])].map(([id, n]) => ({ n, a: src === id, c: id ? COULS[id] : 'transparent', p: id ? '12px' : '0', dsp: id ? 'block' : 'none', bg: src === id ? '#f6f2ff' : 'rgba(255,255,255,.1)', fg: src === id ? '#1b1830' : '#f6f2ff', choisir: () => this.setState({ src: id }) })),
      aire0: aires[0], aire1: aires[1], aire2: aires[2], aire3: aires[3], aire4: aires[4], grX: (hx / 24) * 100 + '%', grO: gs === null ? 0 : 0.6,
      jTicks: [0, 1, 2, 3].map((i) => ({ y: (100 - i * 33.333) + '%', t: Math.round(jMax * i / 3) + (i === 3 ? ' W' : '') })),
      jT: gs === null ? euro(jourK) + ' aujourd’hui' : fr(src ? HP[src][hx] : IDS.reduce((x, id) => x + HP[id][hx], 0)) + ' W à ' + hx + ' h', jD: gs === null ? (src ? NOMS[src] + ', ' : '') + kwh(jourK) + ' depuis minuit' : src ? NOMS[src] : ['clim', 'tv', 'pc', 'verres'].filter((id) => HP[id][hx] > 0).map((id) => NOMS[id] + ' ' + fr(HP[id][hx])).join(', '),
      jCols: Array.from({ length: 24 }, (_, i) => ({ n: i % 6 === 0 ? i + ' h' : '', aria: i > 20 ? 'À venir' : i + ' h', voir: () => this.setState({ gs: Math.min(i, 20) }) })),
      periodes: [['sem', '7 jours'], ['mois', 'Mois'], ['an', '12 mois']].map(([id, n]) => bouton(n, per === id, () => this.setState({ per: id, gs: null }))), unites: [['kwh', 'kWh'], ['eur', '€']].map(([id, n]) => bouton(n, enEuro === (id === 'eur'), () => this.setState({ u: id }))),
      hMois: per === 'mois', moisN: MOISN[mo][0].toUpperCase() + MOISN[mo].slice(1) + ' 2026', moisAv: allerMois(-1), moisAp: allerMois(1), moisAvO: mo > 0 ? 1 : 0.35, moisApO: mo < 11 ? 1 : 0.35,
      grT: euro(vu ? val(vu) : tot), grD: (vu ? nomL(vu) : (src ? NOMS[src] + ', ' : '') + (per === 'sem' ? '7 derniers jours' : per === 'mois' ? (mo === 11 ? 'ce mois-ci' : 'en ' + MOISN[mo]) : 'depuis janvier')) + ', ' + kwh(vu ? val(vu) : tot),
      grTicks: [0, 1, 2, 3, 4].map((i) => ({ y: (100 - i * 25) + '%', t: enEuro ? fr(pas * i * 0.2001, grMax > 100 ? 0 : 2) + (i === 4 ? ' €' : '') : String(+(pas * i).toFixed(2)).replace('.', ',') + (i === 4 ? ' kWh' : '') })),
      grCols: rangs.map((x, i) => { const l = [...IDS].reverse().filter((id) => (!src || id === src) && x[id] > 0); return { n: per === 'an' ? MOISN[x.m][0].toUpperCase() : per === 'sem' ? (i === 6 ? 'auj.' : JOURN[new Date(2026, x.m, x.d).getDay()].slice(0, 3).toLowerCase() + '.') : x.d === 1 || x.d % 5 === 0 ? String(x.d) : '', aria: nomL(x) + ', ' + kwh(val(x)) + ', ' + euro(val(x)), o: gs === null || gs === i ? 1 : 0.4, fg: gs === i ? '#f6f2ff' : '#c3bdd2', voir: () => this.setState({ gs: i }), segs: l.map((id, k) => ({ h: (x[id] / grMax) * 100 + '%', c: COULS[id], r: k === 0 ? '4px 4px 0 0' : '0' })) }; }),
      moyB: per === 'an' ? 'Sur ' + Math.round(nbJ) + ' jours. Reste : estimé, sans prise' : 'Sur ' + nbJ + ' jours complets. Reste : estimé, sans prise', moyennes: [...[...IDS].reverse(), null].map((id) => ({ n: id ? NOMS[id] : 'Toute la maison', c: id ? COULS[id] : 'transparent', p: id ? '12px' : '0', dsp: id ? 'block' : 'none', g: id ? 400 : 700, k: fr(moy(id), 2) + ' kWh', e: euro(moy(id)), op: src && id && id !== src ? 0.4 : 1 })),
      prevu: per === 'mois' && mo === 11, prevuT: 'Prévision au 31 décembre : ' + kwh(prevision) + ', ' + euro(prevision),
      fondT: this.props.moment === 'jour' || s.moment === 'jour' ? '#3a2b46' : '#130f1f', colT: per === 'an' ? 'Mois' : 'Jour', colT2: per === 'an' ? 'Mois par mois' : 'Jour par jour', entetes: [...IDS].reverse().map((id) => ({ n: NOMS[id], c: COULS[id] })),
      lignes: rangs.map((x, i) => { const t = somme(x), l = [...IDS].reverse(); return { n: nomL(x), v: l.map((id) => cel(x[id])), t: kwh(t), e: euro(t), a: gs === i, bg: gs === i ? 'rgba(255,255,255,.12)' : 'transparent', voir: () => this.setState({ gs: gs === i ? null : i }), w: (t / Math.max(...rangs.map(somme))) * 100 + '%', parts: l.map((id) => ({ n: NOMS[id], c: COULS[id], w: (x[id] / t) * 100 + '%', k: kwh(x[id]), e: euro(x[id]) })) }; }).reverse()
    };""")
r("\nconst SEM = [","""
const IDS = ['reste', 'verres', 'clim', 'tv', 'pc'], COULS = { reste: '#8f8a9f', verres: '#199e70', clim: '#c98500', tv: '#3987e5', pc: '#d55181' };
const MOISN = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], JOURN = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const HREST = [0, 0, 0, 0, 0, 0, 0, 30, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 19, 53], HVER = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 10, 0, 0], HCLIM = [0, 0, 0, 0, 0, 0, 40, 400, 280, 90, 0, 0, 0, 0, 0, 0, 410, 320, 240, 181, 69], HPC = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 60, 50, 5, 20, 0, 0, 0, 0, 0];
// 16 au 22 décembre : clim, meuble TV, PC, verres, total (kWh)
const SEMP = [[1.42, 1.55, 0.42, 0.08, 7.6], [1.71, 1.66, 0.5, 0.1, 8.1], [1.55, 1.54, 0.44, 0.07, 7.8], [1.24, 2.55, 1.05, 0.16, 9.1], [1.38, 2.71, 1.24, 0.17, 9.6], [1.66, 1.72, 0.38, 0.08, 8], [2.04, 0.96, 0.15, 0.02, 6.7]];
const CLIMF = [1.7, 1.5, 1.1, 0.5, 0.2, 0.5, 1.3, 1.2, 0.2, 0.4, 1.2, 1];
const somme = (x) => IDS.reduce((a, id) => a + x[id], 0);
const joursDe = (m) => Array.from({ length: m === 11 ? 22 : new Date(2026, m + 1, 0).getDate() }, (_, i) => {
  const d = i + 1;
  if (m === 11 && d >= 16) { const [clim, tv, pc, verres, t] = SEMP[d - 16]; return { d, m, clim, tv, pc, verres, reste: t - clim - tv - pc - verres }; }
  const q = SEMP[[4, 5, 5, 0, 1, 2, 3][new Date(2026, m, d).getDay()]], f = 1 + 0.12 * Math.sin(d * 1.7 + m);
  return { d, m, clim: q[0] * CLIMF[m] * (1 + 0.25 * Math.sin(d * 0.9 + m)), tv: q[1] * f, pc: q[2] * f, verres: q[3] * f, reste: 4.15 + 0.15 * Math.sin(d * 2.3) };
});
const SEM = [""")
r("prog: !!props.prog,","prog: !!props.prog, hist: !!props.hist, per: props.per || 'mois',")
r("const watts = 210.3 +","const watts = 210.3 + (s.verres ? 42 : 0) +")
r('"prog":{"editor":None}','"prog":{"editor":None},"hist":{"editor":None},"per":{"editor":None}')
a,b=t.split("tel_s=LOGIC+",1)
b="boards={"+b.split("\nboards={",1)[1]
b=b.split("boards['Telephone.dc.html']")[0]
a=a.replace("open('Main.dc.html'","exec(open('../compact.py',encoding='utf-8').read())\nopen('Main.dc.html'")
b=b.replace("dict(x=0,y=0,w=1280,h=800","dict(x=0,y=0,w=1097,h=640").replace('"width":1280,"height":800','"width":1097,"height":640').replace("dict(x=x,y=y,w=1280,h=800","dict(x=x//1360*1177,y=y//920*760,w=1097,h=640").replace("min-height: 740px","min-height: 560px")
a=a.replace('"width":1280,"height":800','"width":1097,"height":640')
import sys;sys.path.insert(0,'.')
import trois as tour
ab=tour.appliquer(a+b)
open('gen.py','w',encoding='utf-8').write(ab+"\nimport sys;sys.path.insert(0,'..');M=open('../mob.py',encoding='utf-8').read();import os;os.chdir('..');import trois as tour;os.chdir('project');exec(tour.mobile(M))\n")
