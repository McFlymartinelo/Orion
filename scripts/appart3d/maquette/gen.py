import json
B={'jour': '2bebbf3ced611db6f1684baf7c1b36c3', 'base': '0ea4bfba00fc5ff6df190f755d7f1a3b', 'lustre': '114a9ba5c10bddb2f6739c0f1f6862a6', 'bande': '00412b50c382d005751d6561376abab1', 'hueplay': '0632c3af15c129fdcd4384dc0c1cd2c8', 'ruban': '8c822890eedd96483dd91d30d93bb443', 'cuisine': 'd1eecc5d3907cddf20b9e417a5733173', 'entree': 'cf7cf0ccdc3127c33fbb4bf111f07178', 'degagement': 'f2ab9f78413627f17df4e1eeff681c6b', 'bureau': 'd4ec8d0e2e4738def61093e22dec6d5d', 'lampes': '59f49c5f40d428b1632b4feff2341c97', 'chambre': 'e375d33c69a053055a6d253b748c9540', 'sdb': '01fe2f26bd0b279220385b86644d4ecc', 'wc': '94eb1ec3611acd94df719e5b393ef024', 'cave': '59b91b27e3241f1b320e8fe2bcc31f40'}
FONT='<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..700&amp;family=Instrument+Sans:wght@400..700&amp;display=swap">'
def page(title,helmet,body,props,script):
    return f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{helmet}
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{json.dumps(props,ensure_ascii=False).replace("'","&#39;")}'>
{script}
</script>
</body>
</html>
'''
IMG='position: absolute; inset: 0; width: 100%; height: 100%; display: block; user-select: none'
tinted=['bande','hueplay','lampes','ruban']
layers=''
for k in ['lustre','bande','hueplay','ruban','cuisine','entree','degagement','bureau','lampes','chambre','sdb','wc','cave']:
    if k in tinted:
        layers+=f'''<div style="position: absolute; inset: 0; isolation: isolate; mix-blend-mode: plus-lighter; opacity: {{{{o.{k}}}}}; transition: opacity .6s ease"><img src="/_blob/{B[k]}" alt="" draggable="false" style="{IMG}; filter: {{{{f.{k}}}}}"><div style="position: absolute; inset: 0; mix-blend-mode: multiply; background: {{{{t.{k}}}}}; transition: background .6s ease"></div></div>\n'''
    else:
        layers+=f'<img src="/_blob/{B[k]}" alt="" draggable="false" style="{IMG}; mix-blend-mode: plus-lighter; opacity: {{{{o.{k}}}}}; transition: opacity .6s ease">\n'
open('Appart.dc.html','w',encoding='utf-8').write(page('Rendu de l’appartement','<style>body{margin:0;background:#0d0d1d}</style>',
f'''<div style="position: relative; width: 100%; aspect-ratio: 16 / 9"><div style="position: absolute; inset: 0; isolation: isolate; overflow: hidden; clip-path: inset(3px 0 5px); mask-image: linear-gradient(90deg, transparent 0, #000 8%, #000 92%, transparent 100%); -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 8%, #000 92%, transparent 100%)">
<div ref="{{{{refPhotos}}}}" style="position: absolute; inset: 0; isolation: isolate">
<img src="/_blob/{B['base']}" alt="L’appartement vu en coupe" draggable="false" style="{IMG}">
<img src="/_blob/{B['jour']}" alt="" draggable="false" style="{IMG}; opacity: {{{{jour}}}}; transition: opacity 1.2s ease">
{layers}</div>
<canvas ref="{{{{refToile}}}}" aria-hidden="true" style="position: absolute; inset: 0; width: 100%; height: 100%; display: block; opacity: 0; pointer-events: none"></canvas></div>
<div ref="{{{{refMot}}}}" role="status" style="position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); max-width: 70%; padding: 12px 20px; border-radius: 24px; background: rgba(16,15,32,.9); color: #fff; font: 600 16px 'Instrument Sans', sans-serif; text-align: center; opacity: 0; transition: opacity .2s; pointer-events: none"></div></div>''',
{"moment":{"editor":"enum","options":["soir","jour"],"default":"soir"},"lum":{"editor":None},"teintes":{"editor":None},"angle":{"editor":"range","default":0,"min":0,"max":36,"step":0.5},"vue":{"editor":None},"$preview":{"width":960,"height":540}},
r'''const LUM0 = { lustre: 0.75, ruban: 0.6, bureau: 0.5, cuisine: 0.5, cave: 1 };
const ACTIFS = {"modele": "bc28af907cb551e09a43fdf8824e0c17", "albedo": "f5c64117d6127332258c7d0d7f35e6fd", "bande_sejour": ["e51ad4f29fd23a1d7f9b8027b0be84f2", 1.0328, [0.581, 0.362, 1.0]], "cave": ["14e07f14feb583b4bf5022f1cf478931", 3.0785, [1.0, 0.829, 0.552]], "hueplay_tv_droite": ["9459930f56ef417c41dad5487218ac2d", 5.0211, [0.216, 0.563, 1.0]], "hueplay_tv_gauche": ["ef8699f7a327f88163baa8b632f5aae0", 5.0271, [1.0, 0.252, 0.827]], "jour_soleil": ["bc7a9403a17a68c6c2401906ca7ca611", 2.3431, [1.0, 0.897, 0.82]], "lampes_bureau": ["669d58ed9a0cc154b2287dca21d768e1", 5.4128, [1.0, 0.381, 0.949]], "lustre_sejour": ["ecbe51350a6849a238fb328719bed965", 2.0934, [1.0, 0.752, 0.484]], "nuit": ["bc715e681bcf7ea520c8a1e3c6144cdb", 0.0555, [0.417, 0.45, 1.0]], "plafonnier_bureau": ["4a5cbb9f6e4e5db25ce054ce718f31d0", 1.2919, [1.0, 0.757, 0.488]], "plafonnier_chambre1": ["f0fdd977d09bcf09a120654aa98375f2", 1.4045, [1.0, 0.761, 0.493]], "plafonnier_cuisine": ["bcfac3a0209ca5faef51cd60a98811ee", 2.3132, [1.0, 0.761, 0.494]], "plafonnier_degagement": ["38cff4e60c1bfd70b415f5e0025a37d4", 1.2535, [1.0, 0.766, 0.497]], "plafonnier_entree": ["7004135ef0fab5b2451e7c68d2fb440d", 2.0761, [1.0, 0.767, 0.499]], "plafonnier_sdb": ["3bd67007e761fadea02c514d1d29428d", 1.8256, [1.0, 0.771, 0.507]], "plafonnier_wc": ["e2393b1ef1f3c5c614286eed0efcfdaf", 3.6644, [1.0, 0.771, 0.504]], "ruban_tv": ["9139aef402024bad501f4ee5206fb495", 0.9451, [0.273, 0.469, 1.0]]};
const CIEL = [[0.0029, 0.0502, 0.1245, 0.0105, 0.0503, 0.1238, 0.0225, 0.0503, 0.1228, 0.03, 0.0502, 0.1221, 0.0382, 0.0498, 0.1209, 0.0464, 0.0498, 0.1199, 0.054, 0.0496, 0.1188, 0.0607, 0.0496, 0.1178, 0.0665, 0.0495, 0.1166, 0.0728, 0.0497, 0.1159, 0.0792, 0.0498, 0.1147, 0.0845, 0.0492, 0.1135, 0.0897, 0.0488, 0.1122, 0.0945, 0.0487, 0.1111, 0.0993, 0.0488, 0.11, 0.1035, 0.0488, 0.1085], [0.0992, 0.1891, 0.318, 0.1151, 0.1863, 0.3123, 0.1315, 0.1833, 0.3064, 0.1493, 0.1801, 0.3008, 0.1645, 0.1768, 0.2945, 0.1763, 0.1732, 0.288, 0.1879, 0.1702, 0.2816, 0.1994, 0.1672, 0.2754, 0.21, 0.164, 0.2694, 0.2203, 0.1613, 0.2633, 0.2286, 0.1579, 0.2566, 0.2375, 0.1543, 0.2496, 0.2466, 0.1507, 0.2424, 0.2557, 0.1473, 0.2352, 0.2644, 0.144, 0.2274, 0.2719, 0.1402, 0.2201]];
const E0 = 35;
const tour36 = (a) => ((a % 36) + 36) % 36;
const COINS = [[[-0.35, -11.32, -0.25], [5.73, 0.25, 2.51]], [[-1.86, -3.42, -0.20], [-0.35, 0.25, 1.04]]].flatMap(([a, b]) => [a[0], b[0]].flatMap((x) => [a[1], b[1]].flatMap((y) => [a[2], b[2]].map((z) => [x, y, z]))));
/** Camera pour l'angle i (dizaines de degres) et la plongee el (degres) ; recule si le logement depasse du cadre. */
const cadrer = (i, el) => { const h = ((-45 + 10 * i) * Math.PI) / 180, e = ((el === undefined ? E0 : el) * Math.PI) / 180, x = Math.cos(h), y = Math.sin(h), se = Math.sin(e), ce = Math.cos(e), m = tour36(i), t = Math.min(1, Math.min(m, 36 - m) / 5), k = t * t * (3 - 2 * t), r = [-y, x, 0], u = [-se * x, -se * y, ce], c = [1.94 + 0.44 * k, -5.54, 0.8 + 0.18 * k], p = (a, q) => a[0] * (q[0] - c[0]) + a[1] * (q[1] - c[1]) + a[2] * (q[2] - c[2]), large = Math.max(...COINS.map((q) => Math.abs(p(u, q)))) * 3.556, s0 = 16.9177 + 1.3851 * k; return { r, u, d: [ce * x, ce * y, se], c, s: Math.max(s0, large) }; };
const neuve = (a) => ({ a, s: a, e: E0, es: E0, pret: false, bouge: false });
const deFace = (v) => { const m = tour36(v.s); return Math.min(m, 36 - m) < 0.002 && Math.abs(v.es - E0) < 0.05; };
const CARTES = { lustre: ['lustre_sejour'], bande: ['bande_sejour'], hueplay: ['hueplay_tv_gauche', 'hueplay_tv_droite'], ruban: ['ruban_tv'], cuisine: ['plafonnier_cuisine'], entree: ['plafonnier_entree'], degagement: ['plafonnier_degagement'], bureau: ['plafonnier_bureau'], lampes: ['lampes_bureau'], chambre: ['plafonnier_chambre1'], sdb: ['plafonnier_sdb'], wc: ['plafonnier_wc'], cave: ['cave'] };
const GAIN = { lustre: 1.15, bande: 2.6, hueplay: 2.6, ruban: 2.6, lampes: 1.6 };
const EMIS = { lustre: [], cave: [1], lampes: [3], ruban: [4], hueplay: [5, 6] };
const FORCE = [0, 8, 0, 2.2, 4, 4, 4, 1.2], FORCEJ = [0, 1.5, 4, 0, 0, 0, 0, 1.2];
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 p; layout(location=1) in vec2 uv; layout(location=2) in vec3 n;
uniform vec3 mn, ce, R, U, D; uniform float pas, demi, H[5];
out vec2 t; out vec3 no; flat out int em;
void main() {
  int w = int(p.w + .5); vec3 q = mn + p.xyz * pas; float h = H[w & 7]; em = w >> 3;
  if (q.z > h) q.z = h + (q.z - h) * .0006;
  q -= ce; t = uv; no = n;
  gl_Position = vec4(dot(q, R) / demi, dot(q, U) / (demi * .5625), -dot(q, D) / 24., 1.);
}`;
const FS = `#version 300 es
precision highp float; precision highp sampler3D;
in vec2 t; in vec3 no; flat in int em; out vec4 o;
uniform sampler2D alb, lum; uniform sampler3D lut; uniform vec3 D, face, E[8]; uniform float expo, verre;
vec3 voir(vec3 c) { vec3 s = clamp((log2(max(c * expo, 1e-6)) + 12.) / 17., 0., 1.); return texture(lut, s * 31. / 32. + .5 / 32.).rgb; }
void main() {
  if (verre > 0.) { o = vec4(vec3(.42, .55, .68) * verre * .16, .16); return; }
  vec3 a = texture(alb, t).rgb;
  vec3 L = texture(lum, t).rgb + face * max(0., dot(normalize(no), D) * .92 + .08);
  vec3 c = a * L;
  if (em > 0) { float g = dot(a, vec3(.33)); c = mix(vec3(g) * .5 * L, vec3(0.), step(1e-4, E[em].r + E[em].g + E[em].b)) + a * E[em]; }
  o = vec4(voir(c), 1.);
}`;
const PV = `#version 300 es
out vec2 t; void main() { t = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(t * 2. - 1., .9999, 1.); }`;
const PF = `#version 300 es
precision highp float; in vec2 t; out vec4 o; uniform sampler2D c; uniform vec3 k; uniform float g;
void main() { vec3 v = texture(c, t).rgb; if (g > .5) v = v.rrr; o = vec4(v * v * k, 1.); }`;
const CF = `#version 300 es
precision highp float; in vec2 t; out vec4 o; uniform vec3 ciel[16]; uniform vec3 cielJ[16]; uniform float jour;
void main() { float y = clamp((1. - t.y) * 15., 0., 14.999); int i = int(y); float f = fract(y);
  vec3 c = mix(mix(ciel[i], ciel[i + 1], f), mix(cielJ[i], cielJ[i + 1], f), jour);
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) / 255.; o = vec4(c, 1.); }`;
const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const couleur = (h) => { const c = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)), m = Math.max(...c, 0.001); return c.map((x) => x / m); };
const doux = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
class Moteur {
  constructor(toile) {
    const gl = this.gl = toile.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('3D indisponible');
    gl.getExtension('EXT_float_blend'); this.toile = toile; this.cartes = {}; this.etat = {}; this.but = null; this.sale = true;
  }
  prog(v, f) {
    const gl = this.gl, p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
    return { p, u };
  }
  tex(cible, min, mag) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(cible, t); gl.texParameteri(cible, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(cible, gl.TEXTURE_MAG_FILTER, mag || gl.LINEAR); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].concat(cible === gl.TEXTURE_3D ? [gl.TEXTURE_WRAP_R] : []).forEach((w) => gl.texParameteri(cible, w, gl.CLAMP_TO_EDGE)); return t; }
  async image(id) { const r = await fetch('/_blob/' + id); if (!r.ok) throw new Error('image ' + r.status); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
  async charger() {
    const gl = this.gl;
    const [m, alb] = await Promise.all([fetch('/_blob/' + ACTIFS.modele).then((r) => { if (!r.ok) throw new Error('modele ' + r.status); return r.json(); }), this.image(ACTIFS.albedo)]);
    const b = atob(m.z), z = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) z[i] = b.charCodeAt(i);
    const d = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    if (this.mort) return;
    let o = 0;
    const col = (n, bits, cible, pas, dec) => { const by = bits / 8, mask = bits === 24 ? 0xffffff : (1 << bits) - 1; let v = 0; for (let i = 0; i < n; i++) { let x = d[o + i]; for (let k = 1; k < by; k++) x |= d[o + k * n + i] << (8 * k); v = (v + x) & mask; cible[i * pas + dec] = v; } o += n * by; };
    const P = new Uint16Array(m.n * 4), T = new Uint16Array(m.n * 2), N = new Int8Array(m.n * 4), I = new Uint32Array(m.t * 3);
    for (let k = 0; k < 4; k++) col(m.n, 16, P, 4, k); for (let k = 0; k < 2; k++) col(m.n, 16, T, 2, k); for (let k = 0; k < 3; k++) col(m.n, 8, N, 4, k); col(m.t * 3, 24, I, 1, 0);
    const VP = new Uint16Array(m.vn * 4), VI = new Uint32Array(m.vt * 3); for (let k = 0; k < 4; k++) col(m.vn, 16, VP, 4, k); col(m.vt * 3, 24, VI, 1, 0);
    const L = d.subarray(o, o + 98304);
    this.m = m;
    const vao = (attrs, idx) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); attrs.forEach(([a, n, ty, norm], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, ty, norm, 0, 0); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return v; };
    this.corps = vao([[P, 4, gl.UNSIGNED_SHORT, false], [T, 2, gl.UNSIGNED_SHORT, true], [N, 4, gl.BYTE, true]], I);
    this.vitres = vao([[VP, 4, gl.UNSIGNED_SHORT, false]], VI); this.vide = gl.createVertexArray();
    this.pi = this.prog(VS, FS); this.pp = this.prog(PV, PF); this.pc = this.prog(PV, CF);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.alb = this.tex(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, alb); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 2); gl.generateMipmap(gl.TEXTURE_2D); alb.close();
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    this.lut = this.tex(gl.TEXTURE_3D, gl.LINEAR); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB8, 32, 32, 32, 0, gl.RGB, gl.UNSIGNED_BYTE, L);
    this.lum = this.tex(gl.TEXTURE_2D, gl.LINEAR); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 2048, 2048);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.lum, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('3D indisponible');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    await this.eclairer(this.voulu, true); this.pret = true;
  }
  carte(n) {
    if (this.cartes[n]) return this.cartes[n].attente;
    const c = this.cartes[n] = {};
    return (c.attente = this.image(ACTIFS[n][0]).then((im) => {
      if (this.mort) return;
      const gl = this.gl, rvb = n === 'jour_soleil' || n === 'nuit'; c.t = this.tex(gl.TEXTURE_2D, gl.LINEAR); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, rvb ? gl.RGB8 : gl.R8, rvb ? gl.RGB : gl.RED, gl.UNSIGNED_BYTE, im); im.close();
    }));
  }
  /** voulu = { lum, teintes, jour } ; fondu court vers le nouvel eclairage. */
  async eclairer(v, net) {
    this.voulu = v; if (!this.fb) return;
    const c = {}, E = Array.from({ length: 8 }, () => [0, 0, 0]), jour = v.jour ? 1 : 0, kl = jour ? 0.25 : 1;
    c[jour ? 'jour_soleil' : 'nuit'] = [1, 1, 1]; E[2] = [1, 1, 1].map(() => (jour ? FORCEJ[2] : 0)); E[7] = [1.2, 1.2, 1.2]; if (jour) E[1] = [1.5, 1.5, 1.5];
    Object.keys(CARTES).forEach((k) => {
      const f = Math.pow(v.lum[k] || 0, 1.5) * kl * (GAIN[k] || 1); if (!f) return;
      const te = v.teintes[k] && couleur(v.teintes[k]);
      CARTES[k].forEach((n, i) => { const t = te || ACTIFS[n][2]; c[n] = t.map((x) => x * f); });
      (EMIS[k] || []).forEach((i) => { E[i] = (te || [1, 1, 1]).map((x) => x * FORCE[i] * Math.max(0.35, v.lum[k])); });
    });
    await Promise.all(Object.keys(c).map((n) => this.carte(n)));
    if (this.voulu !== v || this.mort) return;
    const de = this.etat.c || {}, dE = this.etat.E || E, dj = this.etat.jour === undefined ? jour : this.etat.jour, noms = [...new Set([...Object.keys(de), ...Object.keys(c)])], z = [0, 0, 0];
    this.but = { t0: performance.now(), d: net || !this.pret ? 0 : 450, de: { c: de, E: dE, jour: dj }, a: { c, E, jour }, noms, z };
    this.sale = true;
  }
  fondre(t) {
    const b = this.but; if (!b) return false;
    const k = b.d ? doux(0, 1, (t - b.t0) / b.d) : 1, m = (p, q) => p.map((x, i) => x + (q[i] - x) * k), c = {};
    b.noms.forEach((n) => { const x = m(b.de.c[n] || b.z, b.a.c[n] || b.z); if (x[0] + x[1] + x[2] > 1e-5) c[n] = x; });
    this.etat = { c, E: b.de.E.map((e, i) => m(e, b.a.E[i])), jour: b.de.jour + (b.a.jour - b.de.jour) * k };
    if (k >= 1) this.but = null;
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, 2048, 2048); gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.pp.p); gl.bindVertexArray(this.vide); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(this.pp.u.c, 0);
    Object.keys(c).forEach((n) => { const e = ACTIFS[n][1], rvb = n === 'jour_soleil' || n === 'nuit'; gl.bindTexture(gl.TEXTURE_2D, this.cartes[n].t); if (this.pp.u.k) gl.uniform3fv(this.pp.u.k, c[n].map((x) => x * e)); gl.uniform1f(this.pp.u.g, rvb ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); });
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return !!this.but;
  }
  /** Dessine la vue ; rend true s'il faut une autre image (fondu en cours). */
  dessiner(v, l, h) {
    const gl = this.gl, encore = this.but ? this.fondre(performance.now()) : false, u = this.pi.u, x = this.toile;
    if (x.width !== l || x.height !== h) { x.width = l; x.height = h; }
    const j = this.etat.jour; this.sale = false;
    gl.viewport(0, 0, l, h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE);
    gl.useProgram(this.pi.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.alb); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.lum); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, this.lut); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(u.alb, 0); gl.uniform1i(u.lum, 1); gl.uniform1i(u.lut, 2);
    gl.uniform3fv(u.mn, this.m.min); gl.uniform1f(u.pas, this.m.pas); gl.uniform3fv(u.ce, v.c); gl.uniform1f(u.demi, v.s / 2); gl.uniform3fv(u.R, v.r); gl.uniform3fv(u.U, v.u); gl.uniform3fv(u.D, v.d);
    const bas = (n) => 0.302 + (2.52 - 0.302) * (1 - doux(-0.1, 0.24, n)); const he = Math.hypot(v.d[0], v.d[1]) || 1, dx = v.d[0] / he, dy = v.d[1] / he;
    gl.uniform1fv(u.H, [99, bas(dy), bas(dx), bas(-dy), bas(-dx)]);
    gl.uniform1f(u.expo, Math.pow(2, -0.1 * j)); gl.uniform3fv(u.face, [[0.6, 1], [0.7, 0.95], [1, 0.88]].map(([a, b]) => (a * 0.16 * (1 - j) + b * 0.55 * j) / Math.PI));
    gl.uniform3fv(u.E, this.etat.E.flat()); gl.uniform1f(u.verre, 0);
    gl.bindVertexArray(this.corps); gl.drawElements(gl.TRIANGLES, this.m.t * 3, gl.UNSIGNED_INT, 0);
    gl.useProgram(this.pc.p); gl.uniform3fv(this.pc.u.ciel, CIEL[0]); gl.uniform3fv(this.pc.u.cielJ, CIEL[1]); gl.uniform1f(this.pc.u.jour, j); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(this.vide); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(this.pi.p); gl.uniform1f(u.verre, 0.25 + 0.75 * j); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.vitres); gl.drawElements(gl.TRIANGLES, this.m.vt * 3, gl.UNSIGNED_INT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
    return encore;
  }
  fermer() { this.mort = true; const e = this.gl && this.gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
}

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
    const lum = this.props.lum || LUM0;
    const teintes = this.props.teintes || {};
    const jour = this.props.moment === 'jour';
    const o = {}, f = {}, t = {};
    ['lustre','bande','hueplay','ruban','cuisine','entree','degagement','bureau','lampes','chambre','sdb','wc','cave'].forEach((k) => {
      o[k] = (lum[k] || 0) * (jour ? 0.38 : 1);
      f[k] = teintes[k] ? 'grayscale(1) brightness(1.5)' : 'none';
      t[k] = teintes[k] || '#ffffff';
    });
    return { o, f, t, jour: jour ? 1 : 0, refToile: (this.r1 = this.r1 || ((el) => { this.toile = el || this.toile; })), refPhotos: (this.r2 = this.r2 || ((el) => { this.photos = el || this.photos; })), refMot: (this.r3 = this.r3 || ((el) => { this.motEl = el; })) };
  }
}'''))

STYLE=FONT+'''
<style>
body{margin:0;background:#0d0d1d}
a{color:#ffdca8}a:hover{color:#fff}
.o button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.o button:focus-visible,.o input:focus-visible{outline:3px solid #ffdca8;outline-offset:2px}
.o input[type=range]{-webkit-appearance:none;appearance:none;margin:0;height:32px;background:transparent;cursor:pointer}
.o input[type=range]::-webkit-slider-runnable-track{height:12px;border-radius:6px;background:linear-gradient(90deg,var(--c) var(--v),rgba(255,255,255,.16) var(--v))}
.o input[type=range]::-moz-range-track{height:12px;border-radius:6px;background:linear-gradient(90deg,var(--c) var(--v),rgba(255,255,255,.16) var(--v))}
.o input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;margin-top:-8px;border-radius:50%;background:#fff;border:0}
.o input[type=range]::-moz-range-thumb{width:28px;height:28px;border-radius:50%;background:#fff;border:0}
@media (prefers-reduced-motion:reduce){.o *{transition:none!important}}
</style>'''
D="font-family: 'Bricolage Grotesque', system-ui, sans-serif"
MUT='#c3bdd2'
GHOST='background: rgba(255,255,255,.1); border: 0'
PAN='background: rgba(16,15,32,.88)'
SW='position: relative; width: 56px; height: 32px; border: 0; border-radius: 16px; flex: none; padding: 0; background: {{%s.bg}}; transition: background .2s'
def switch(p): return f'<button onClick="{{{{{p}.toggle}}}}" aria-pressed="{{{{{p}.on}}}}" aria-label="{{{{{p}.name}}}}" style="{SW%p}"><span style="position: absolute; top: 4px; left: {{{{{p}.x}}}}; width: 24px; height: 24px; border-radius: 50%; background: {{{{{p}.knob}}}}; transition: left .2s"></span></button>'

LOGIC='''
const LAMPES = {
  lustre: { n: 'Lustre', d: '5 ampoules', w: 45, p: 'sejour' },
  bande: { n: 'Ruban du salon', w: 14, p: 'sejour', c: 1 },
  hueplay: { n: 'Lampes de la TV', w: 13, p: 'sejour', c: 1 },
  ruban: { n: 'Ruban de la TV', w: 14, p: 'sejour', c: 1 },
  cuisine: { n: 'Plafonnier', w: 9, p: 'cuisine' },
  bureau: { n: 'Plafonnier', w: 9, p: 'bureau' },
  lampes: { n: 'Lampes du bureau', w: 13, p: 'bureau', c: 1 },
  chambre: { n: 'Plafonnier', w: 9, p: 'chambre' },
  sdb: { n: 'Plafonnier', w: 9, p: 'sdb' },
  entree: { n: 'Plafonnier', w: 9, p: 'entree' },
  degagement: { n: 'Plafonnier', w: 9, p: 'degagement' },
  wc: { n: 'Plafonnier', w: 9, p: 'wc' }
};
const PIECES = [
  { id: 'sejour', n: 'Séjour', x: 70, y: 36, t: '21,4°, 46 % d’humidité' },
  { id: 'cuisine', n: 'Cuisine', f: 1, x: 52.5, y: 41, t: 'Pas de thermomètre' },
  { id: 'bureau', n: 'Bureau', x: 42, y: 53, t: '20,8°, 47 % d’humidité' },
  { id: 'entree', n: 'Entrée', f: 1, x: 67, y: 56, t: 'Pas de thermomètre' },
  { id: 'chambre', n: 'Chambre', f: 1, x: 27, y: 66, t: '19,2°, 51 % d’humidité' },
  { id: 'degagement', n: 'Dégagement', x: 52, y: 64, t: 'Pas de thermomètre' },
  { id: 'wc', n: 'WC', x: 56, y: 75, t: 'Pas de thermomètre' },
  { id: 'sdb', n: 'Salle de bain', f: 1, x: 40, y: 83, t: 'Pas de thermomètre' }
];
const SCENES = {
  sejour: { n: 'Séjour', dots: ['#ffe2b8', '#b79bff', '#ff9ad5'], l: { lustre: 0.7, bande: 0.5, hueplay: 0.7, ruban: 0.55 } },
  cinema: { n: 'Cinéma', dots: ['#d8453f', '#4d6fd0'], l: { lustre: 0, bande: 0, hueplay: 0.6, ruban: 0.6 }, c: { hueplay: '#ff4a3d', ruban: '#6f93ff' }, tv: true },
  nuit: { n: 'Nuit', dots: ['#4a4666'], all: 0, tv: false },
  depart: { n: 'Départ', dots: [], all: 0, tv: false, clim: false }
};
const SERVICES = ['Philips Hue', 'Netatmo', 'Prises Kasa', 'Clim Midea', 'Yeelight', 'Alexa', 'TV Philips', 'Zigbee', 'Météo'];
const ETAPES = [['07:00', 'Matin', 20], ['09:00', 'Départ', null], ['16:00', 'Soir', 21], ['18:30', 'Première baisse', 20.5], ['21:00', 'Deuxième baisse', 20], ['00:00', 'Nuit', null]];
const ENCEINTES = [['salon', 'Salon', 50], ['cuisine', 'Cuisine', 35], ['bureau', 'Bureau', 25], ['chambre', 'Chambre', 40], ['sdb', 'Salle de bain', 30]];
const PROGS = [['chauffage', 'Chauffage de la semaine', 'Six étapes, du lundi au vendredi', true], ['reveil', 'Réveil', '07:30, du lundi au vendredi', true], ['lumieres', 'Lumières éteintes', '23:00, tous les jours', true], ['depart', 'Départ', '09:00, du lundi au vendredi', false]];
const ALERTES = [['air', 'Air du séjour', 'CO₂ au-dessus de 1 000 ppm'], ['panne', 'Appareil injoignable', 'Après 10 minutes sans réponse'], ['clim', 'Chauffage', 'Démarrage et coupure']];
const AMBI = [['Suivre l’image', 'video', 'conic-gradient(#ff4a3d, #ffdca8, #6fe08a, #6f93ff, #b07bff, #ff4a3d)'], ['Chaud', 'chaud', '#ffdca8'], ['Rouge', 'rouge', '#ff4a3d'], ['Bleu', 'bleu', '#6f93ff'], ['Violet', 'violet', '#b07bff'], ['Éteint', 'off', '#2b2940']];
const ON = '#ffdca8';
const fr = (v, d) => v.toFixed(d === undefined ? 0 : d).replace('.', ',');
const DEPART = { lustre: 0.7, ruban: 0.55, cuisine: 0.5, lampes: 0.7 };
const E0 = 35;
const tour36 = (a) => ((a % 36) + 36) % 36;
const COINS = [[[-0.35, -11.32, -0.25], [5.73, 0.25, 2.51]], [[-1.86, -3.42, -0.20], [-0.35, 0.25, 1.04]]].flatMap(([a, b]) => [a[0], b[0]].flatMap((x) => [a[1], b[1]].flatMap((y) => [a[2], b[2]].map((z) => [x, y, z]))));
/** Camera pour l'angle i (dizaines de degres) et la plongee el (degres) ; recule si le logement depasse du cadre. */
const cadrer = (i, el) => { const h = ((-45 + 10 * i) * Math.PI) / 180, e = ((el === undefined ? E0 : el) * Math.PI) / 180, x = Math.cos(h), y = Math.sin(h), se = Math.sin(e), ce = Math.cos(e), m = tour36(i), t = Math.min(1, Math.min(m, 36 - m) / 5), k = t * t * (3 - 2 * t), r = [-y, x, 0], u = [-se * x, -se * y, ce], c = [1.94 + 0.44 * k, -5.54, 0.8 + 0.18 * k], p = (a, q) => a[0] * (q[0] - c[0]) + a[1] * (q[1] - c[1]) + a[2] * (q[2] - c[2]), large = Math.max(...COINS.map((q) => Math.abs(p(u, q)))) * 3.556, s0 = 16.9177 + 1.3851 * k; return { r, u, d: [ce * x, ce * y, se], c, s: Math.max(s0, large) }; };
const neuve = (a) => ({ a, s: a, e: E0, es: E0, pret: false, bouge: false });
const deFace = (v) => { const m = tour36(v.s); return Math.min(m, 36 - m) < 0.002 && Math.abs(v.es - E0) < 0.05; };
const projeter = (q, i, el) => { const v = cadrer(i, el), p = [q[0] - v.c[0], q[1] - v.c[1], q[2] - v.c[2]], s = (m) => m[0] * p[0] + m[1] * p[1] + m[2] * p[2]; return [50 + (s(v.r) / v.s) * 100, 50 - (s(v.u) / (v.s * 0.5625)) * 100]; };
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

  constructor(props) {
    super(props);
    const s = SCENES[props.scene];
    this.state = { lum: props.scene === 'eteint' ? {} : s ? this.lumScene(s, {}) : { ...DEPART }, mem: { ...DEPART }, teintes: s && s.c ? { ...s.c } : {}, scene: s ? props.scene : null, consigne: 20.5, modeClim: 'Chauffer', vent: 'Moyenne', etapes: ETAPES.map((e) => e[2]), joursProg: [1, 1, 1, 1, 1, 0, 0], source: 'TV', vol: 24, ambi: s && s.tv ? 'video' : 'off', tvMsg: '', progs: PROGS.map((p) => p[3]), alertes: [true, true, false], volumes: ENCEINTES.map((e) => e[2]), muet: ENCEINTES.map(() => false), absent: !!props.absent, feuille: props.feuille || null, telec: !!props.telec, prog: !!props.prog, hist: !!props.hist, per: props.per || 'mois', clim: !props.absent &&  !(s && s.clim === false), tv: !!(s && s.tv), sel: null, mesure: 'temp', h: null, jourSel: 6 };
  }
  lumScene(s, lum) {
    if (s.all === 0) return {};
    return { ...lum, ...s.l };
  }
  setLampe(k, v) {
    this.setState((s) => ({ scene: null, lum: { ...s.lum, [k]: v }, mem: v > 0 ? { ...s.mem, [k]: v } : s.mem }));
  }
  basculerPiece(id) {
    this.setState((s) => {
      const ks = Object.keys(LAMPES).filter((k) => LAMPES[k].p === id);
      const on = ks.some((k) => s.lum[k] > 0);
      const lum = { ...s.lum };
      const connus = ks.filter((k) => s.mem[k]);
      ks.forEach((k) => { lum[k] = on ? 0 : (connus.length ? (s.mem[k] || 0) : 0.7); });
      return { lum, scene: null };
    });
  }
  jouer(id) {
    if (id === 'depart') { this.setState({ feuille: 'depart' }); return; }
    const s = SCENES[id];
    this.setState((st) => ({ scene: id, lum: this.lumScene(s, st.lum), mem: { ...st.mem, ...(s.l || {}) }, teintes: s.c ? { ...st.teintes, ...s.c } : (s.l ? {} : st.teintes), tv: s.tv === undefined ? st.tv : s.tv, clim: s.clim === undefined ? st.clim : s.clim }));
  }
  partir() {
    this.setState((s) => ({ absent: true, feuille: null, lum: {}, scene: null, tv: false, clim: false, piece: null, telec: false }));
  }
  tele(m) { return () => this.setState({ tvMsg: m }); }
  inter(name, detail, on, toggle) {
    return { name, detail, on, toggle, bg: on ? ON : 'rgba(255,255,255,.18)', knob: on ? '#1b1830' : '#ffffff', x: on ? '28px' : '4px' };
  }
  extras() {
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
  commun() {
    const s = this.state;
    const lum = { ...s.lum, cave: 1 };
    const pieceOn = (id) => Object.keys(LAMPES).some((k) => LAMPES[k].p === id && s.lum[k] > 0);
    const allumees = PIECES.filter((p) => pieceOn(p.id));
    let titre = 'Tout est éteint';
    if (s.absent && !allumees.length) titre = 'Personne à la maison';
    else if (allumees.length === 1) titre = allumees[0].n + (allumees[0].f ? ' allumée' : ' allumé');
    else if (allumees.length > 1 && allumees.length < 4) {
      const noms = allumees.map((p, i) => (i ? (p.id === 'wc' ? p.n : p.n.toLowerCase()) : p.n));
      titre = noms.slice(0, -1).join(', ') + ' et ' + noms[noms.length - 1] + (allumees.every((p) => p.f) ? ' allumées' : ' allumés');
    } else if (allumees.length >= 4) titre = allumees.length + ' pièces allumées';
    const wLum = Object.keys(LAMPES).reduce((a, k) => a + LAMPES[k].w * (s.lum[k] || 0), 0);
    const wTv = s.tv ? 102 : 0;
    const watts = 210.3 + (s.verres ? 42 : 0) + (s.clim ? 69 : 0) + wLum + wTv;
    const scenes = Object.keys(SCENES).map((id) => ({ id, n: SCENES[id].n, dots: SCENES[id].dots, ecart: SCENES[id].dots.length ? '16px' : '0', on: s.scene === id, bg: s.scene === id ? ON : 'rgba(255,255,255,.1)', fg: s.scene === id ? '#1b1830' : '#f6f2ff', jouer: () => this.jouer(id) }));
    return { ...this.extras(), ...this.rotation(), lum, teintes: s.teintes, pieceOn, titre, wLum, wTv, watts, wattsTxt: fr(watts), scenes, consigne: s.clim ? fr(s.consigne, s.consigne % 1 ? 1 : 0) + '°' : 'Coupé', consigneL: s.clim ? 'Consigne ' + fr(s.consigne, s.consigne % 1 ? 1 : 0) + '°' : 'Chauffage coupé', clim: s.clim,
      moins: () => this.setState((st) => ({ clim: true, consigne: Math.max(16, st.consigne - 0.5) })),
      plus: () => this.setState((st) => ({ clim: true, consigne: Math.min(30, st.consigne + 0.5) })) };
  }
}
'''
MAIN_S=LOGIC+'''
const TEMP = [20.2,20,19.8,19.6,19.4,19.2,19.1,19.4,20,20.1,19.9,19.8,19.8,19.9,19.9,19.8,20,20.6,21.1,21.3,21.4];
const CO2 = [820,860,890,910,930,940,900,760,620,540,500,490,520,560,540,510,500,560,610,630,640];
const HUM = [50,50,51,51,52,52,51,49,47,46,45,45,46,47,46,45,45,45,46,46,46];
const MESURES = {
  temp: { n: 'Température', v: '21,4', u: '°', s: TEMP, s2: [20.4,20.3,20.2,20,19.9,19.8,19.7,19.7,19.8,19.9,20.1,20.3,20.4,20.5,20.5,20.5,20.5,20.6,20.7,20.8,20.8], s3: [19.4,19.5,19.5,19.4,19.3,19.2,19.1,19,18.8,18.6,18.6,18.7,18.8,18.9,19,19,19,19.1,19.1,19.2,19.2], min: 17, max: 23, ticks: [18, 20, 22], note: 'Séjour' },
  co2: { n: 'CO₂', v: '640', u: ' ppm', s: CO2, min: 400, max: 1200, ticks: [600, 800, 1000], note: 'Mesuré au séjour, bon' },
  hum: { n: 'Humidité', v: '46', u: ' %', s: HUM, s2: [48,48,48,49,49,49,49,48,48,47,46,46,46,47,47,47,46,46,47,47,47], s3: [52,53,54,55,56,56,57,56,52,48,47,47,48,49,49,50,50,50,51,51,51], min: 30, max: 70, ticks: [40, 50, 60], note: 'Confortable entre 40 et 60' }
};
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
const SEM = [['mer.', 7.6], ['jeu.', 8.1], ['ven.', 7.8], ['sam.', 9.1], ['dim.', 9.6], ['lun.', 8], ['auj.', 6.7]];
class Component extends Base {
  refP(id) { this.rp = this.rp || {}; return (this.rp[id] = this.rp[id] || ((el) => { this.els = this.els || {}; this.els[id] = el; })); }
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
  renderVals() {
    const c = this.commun();
    const s = this.state;
    const page = s.page || this.props.page || 'maison';
    const pid = s.piece !== undefined ? s.piece : (this.props.piece && this.props.piece !== 'aucune' ? this.props.piece : null);
    const moment = s.moment || this.props.moment || 'soir';
    const jour = moment === 'jour';
    const pc = page === 'maison' ? PIECES.find((p) => p.id === pid) : null;
    const veille = page === 'veille';
    const z = 1.45, cx = 36, cy = 50, ang = !c.face, places = this.disposer(0), mire = pc && places.find((p) => p.id === pc.id);
    const pieces = places.map((p) => {
      const on = c.pieceOn(p.id);
      const left = pc ? cx + z * (p.x - mire.x) : p.x;
      const top = pc ? cy + z * (p.y - mire.y) : p.y;
      const vis = !pc || (left < 63 && left > 3 && top > 5 && top < 96);
      return { ...p, on, ref: this.refP(p.id), left: left + '%', top: top + '%', op: vis ? 1 : 0, pe: vis ? 'auto' : 'none', dot: on ? ON : 'transparent', ring: on ? ON : '#c3bdd2', halo: on ? '0 0 14px rgba(255,220,168,.9)' : 'none',
        aria: (on ? 'Éteindre : ' : 'Allumer : ') + p.n, ouvrir: () => this.setState({ piece: p.id, sel: null, telec: false }), basculer: () => this.basculerPiece(p.id) };
    });
    const nav = [['maison', 'Maison'], ['confort', 'Confort'], ['energie', 'Énergie']].map(([id, n]) => ({ n, bg: page === id ? 'rgba(255,255,255,.14)' : 'transparent', fg: page === id ? '#ffffff' : '#c3bdd2', cur: page === id ? 'page' : 'false', aller: () => this.setState({ page: id, piece: null }) }));
    let piece = null;
    if (pc) {
      const ks = Object.keys(LAMPES).filter((k) => LAMPES[k].p === pc.id);
      const app = {
        sejour: [
          this.inter('TV Philips 65"', s.tv ? 'Allumée, 102 W' : 'En veille', s.tv, () => this.setState((st) => ({ tv: !st.tv }))),
          this.inter('Climatisation', s.clim ? 'Chauffe à ' + c.consigne + ', 69 W' : 'Coupée', s.clim, () => this.setState((st) => ({ clim: !st.clim })))
        ]
      }[pc.id] || [];
      const lire = { sejour: ['Cave à vin', '12,5°'], bureau: ['Prise du PC', 'Allumée'] }[pc.id];
      piece = { n: pc.n, t: pc.t, on: c.pieceOn(pc.id), bouton: c.pieceOn(pc.id) ? 'Tout éteindre' : 'Tout allumer', basculer: () => this.basculerPiece(pc.id), app, hasApp: app.length > 0 || !!lire, lire: !!lire, lireN: lire ? lire[0] : '', lireV: lire ? lire[1] : '',
        lampes: ks.map((k) => {
          const v = s.lum[k] || 0, l = LAMPES[k], teinte = s.teintes[k] || ON;
          return { n: l.n, d: l.d || '', pct: v ? Math.round(v * 100) + ' %' : 'Éteint', v: Math.round(v * 100), vp: Math.round(v * 100) + '%', c: teinte, dot: v ? teinte : 'transparent', ring: v ? teinte : '#c3bdd2', on: v > 0,
            aria: (v ? 'Éteindre : ' : 'Allumer : ') + l.n, lab: 'Luminosité : ' + l.n,
            basculer: () => this.setLampe(k, v ? 0 : (s.mem[k] || 0.7)), regler: (e) => this.setLampe(k, Number(e.target.value) / 100),
            ouvrir: () => this.setState({ sel: s.sel === k ? null : k }), libre: !l.c, choix: !!l.c, exp: s.sel === k ? 'true' : 'false', couleurs: !!l.c && s.sel === k, sw: l.c ? [['D’origine', null, '#ffdca8'], ['Rouge', '#ff4a3d', '#ff4a3d'], ['Vert', '#6fe08a', '#6fe08a'], ['Bleu', '#6f93ff', '#6f93ff'], ['Violet', '#b07bff', '#b07bff']].map(([n, val, vue]) => ({ n: n + ' : ' + l.n, vue, bord: (s.teintes[k] || null) === val ? '#ffffff' : 'transparent', choisir: () => { this.setState((st) => ({ teintes: { ...st.teintes, [k]: val } })); if (!v) this.setLampe(k, s.mem[k] || 0.7); } })) : [] };
        }) };
    }
    const m = MESURES[s.mesure];
    const X = (h) => (h / 24) * 1000, Y = (v) => 300 - ((v - m.min) / (m.max - m.min)) * 300;
    const ligne = m.s.map((v, i) => (i ? 'L' : 'M') + X(i) + ' ' + Y(v).toFixed(1)).join(' ');
    const trace = (t) => t ? t.map((v, i) => (i ? 'L' : 'M') + X(i) + ' ' + Y(v).toFixed(1)).join(' ') : 'M0 0';
    const hs = s.h === null ? 20 : s.h;
    const series = [['Séjour', '#c98500', m.s], ['Bureau', '#3987e5', m.s2], ['Chambre', '#d55181', m.s3]].filter((x) => x[2]).map(([n, c2, t]) => ({ n, c: c2, y: (Y(t[hs]) / 3) + '%', v: fr(t[hs], s.mesure === 'temp' ? 1 : 0) + m.u, l: Y(t[20]) }));
    // noms en bout de courbe : jamais plus proches que 30 unités (10 % de la hauteur)
    const tri = [...series].sort((a, b) => a.l - b.l);
    for (let i = 1; i < tri.length; i++) if (tri[i].l - tri[i - 1].l < 30) { const d = (30 - (tri[i].l - tri[i - 1].l)) / 2; tri[i - 1].l -= d; tri[i].l += d; }
    for (let i = 1; i < tri.length; i++) tri[i].l = Math.max(tri[i].l, tri[i - 1].l + 30);
    series.forEach((x) => { x.ly = (x.l / 3) + '%'; });
    const cons = s.etapes[4];
    const consigneP = s.mesure === 'temp' ? [[7, 9, 0], [16, 18.5, 2], [18.5, 21, 3], [21, 24, 4]].map(([a, b, i]) => 'M' + X(a) + ' ' + Y(s.etapes[i]) + ' H' + X(b)).join(' ') : 'M0 0';
    const hi = s.h === null ? 20 : s.h;
    const mesures = Object.keys(MESURES).map((k) => ({ ...MESURES[k], on: k === s.mesure, bg: k === s.mesure ? 'rgba(255,255,255,.14)' : 'transparent', choisir: () => this.setState({ mesure: k, h: null }) }));
    const postes = [['Serveur Debian', 80], ['Climatisation', s.clim ? 69 : 0], ['Frigo, chargeurs et divers', 43.6], ['Lumières', c.wLum], ['Télévision', c.wTv], ['NAS et réseau', 33.5], ['Freebox et décodeur', 20], ['Xbox en veille', 13], ['Enceintes Alexa', 12], ['Cave à vin', 8.2]].filter((p) => p[1] >= 0.5).sort((a, b) => b[1] - a[1]).map(([n, w]) => ({ n, w: fr(w) + ' W', l: (w / Math.max(80, c.wTv, c.wLum)) * 100 + '%' }));
    const js = SEM[s.jourSel];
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
    };
    return { ...c, moment, jour, page, veille, normal: !veille, maison: page === 'maison', accueil: page === 'maison' && !pc, pose: !ang, mesuresBas: ang && page === 'maison' && !pc, confort: page === 'confort', energie: page === 'energie', reglages: page === 'reglages', versReglages: () => this.setState({ page: 'reglages', piece: null }), telec: s.telec, ficheP: !s.telec, estSejour: !!pc && pc.id === 'sejour', ouvrirTelec: () => this.setState({ telec: true }), fermerTelec: () => this.setState({ telec: false }), prog: s.prog, courbe: !s.prog, basculerProg: () => this.setState((st) => ({ prog: !st.prog })), progTxt: s.prog ? 'Revenir aux mesures' : 'Modifier le programme', sousTitre: s.absent ? 'Lumières, TV, prises et chauffage coupés. Le PC reste alimenté.' : this.props.panne ? '8° dehors. Mesures du séjour figées à 20:10.' : '8° dehors. L’air du séjour est bon, rien à faire.', rendu: page === 'maison' || veille, ouverte: !!pc, piece: piece || { lampes: [], app: [] }, pieces, nav,
      panne: !!this.props.panne,
      ciel: jour ? 'linear-gradient(#1a3052, #332a46 50%, #442438)' : 'linear-gradient(#000d20, #110e1e 50%, #190b1c)',
      haut: jour ? '#1a3052' : '#000d20', bas: jour ? '#442438' : '#190b1c',
      heure: jour ? '14:10' : '20:42', momentAria: jour ? 'Voir la version du soir' : 'Voir la version de jour', momentTxt: jour ? 'Jour' : 'Soir',
      basculerMoment: () => this.setState({ moment: jour ? 'soir' : 'jour' }), fermer: () => this.setState({ piece: null, telec: false }), dormir: () => this.setState({ page: 'veille', piece: null }), reveiller: () => this.setState({ page: 'maison' }), versEnergie: () => this.setState({ page: 'energie' }), versConfort: () => this.setState({ page: 'confort' }),
      zoom: pc ? 'translate(' + (cx - z * mire.x) + '%, ' + (cy - z * mire.y) + '%) scale(' + z + ')' : 'none', origine: '0 0', refZoom: (this.rz = this.rz || ((el) => { this.zoomEl = el; })),
      climPhrase: s.clim ? 'Le chauffage vise ' + c.consigne + '. Prochaine étape à 21 h, puis coupure à minuit. Aujourd’hui : 2,04 kWh, soit 0,41 €.' : 'Le chauffage est coupé. Appuyez sur + pour le relancer.',
      mesures, series, ligne2: trace(m.s2), ligne3: trace(m.s3), survol: s.h !== null, bH: hs + ' h', bG: hs < 11 ? (hs / 24) * 100 + '%' : 'auto', bD: hs < 11 ? 'auto' : (1 - hs / 24) * 100 + '%', courbesAria: m.n + ' depuis minuit. ' + series.map((x) => x.n + ' ' + x.v).join(', '), temp: s.mesure === 'temp', mN: m.n, ligne, consigneP, consY: (Y(cons) / 3) + '%', consTxt: 'Programme', ticks: m.ticks.map((t) => ({ t: String(t), y: (Y(t) / 3) + '%' })),
      ptX: (hi / 24) * 100 + '%', ptY: (Y(m.s[hi]) / 3) + '%', bulle: hi + ' h : ' + fr(m.s[hi], s.mesure === 'temp' ? 1 : 0) + m.u,
      cols: m.s.map((v, i) => ({ left: ((i - 0.5) / 24) * 100 + '%', entrer: () => this.setState({ h: i }) })), sortir: () => this.setState({ h: null }),
      postes, jours: SEM.map(([n, v], i) => ({ n, fg: i === s.jourSel ? '#f6f2ff' : '#c3bdd2', h: (v / 10) * 100 + '%', bg: i === s.jourSel ? ON : 'rgba(255,220,168,.38)', on: i === s.jourSel, aria: n + ' ' + fr(v, 1) + ' kWh', choisir: () => this.setState({ jourSel: i }) })),
      jourTxt: fr(js[1], 1) + ' kWh', jourEur: fr(js[1] * 0.2001, 2) + ' €', jourN: s.jourSel === 6 ? 'Aujourd’hui' : ['Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche', 'Lundi'][s.jourSel], ...energie
    };
  }
}'''
H1=f"{D}; font-weight: 600; font-size: 46px; line-height: 1.04; letter-spacing: -.02em; margin: 0; text-wrap: balance"
H2=f"{D}; font-weight: 600; font-size: 22px; line-height: 1.2; margin: 0"
ROND='width: 48px; height: 48px; border-radius: 50%; '+GHOST+'; font-size: 24px; line-height: 1; padding: 0'
BT='border: 0; background: rgba(255,255,255,.1); font-weight: 600; padding: 0'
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
main=f'''<div class="o" style="position: relative; width: 100%; height: 100vh; min-width: 1100px; min-height: 740px; box-sizing: border-box; overflow: hidden; display: flex; flex-direction: column; color: #f6f2ff; font-family: 'Instrument Sans', system-ui, sans-serif; font-size: 16px; line-height: 1.45; background: linear-gradient({{{{haut}}}} 50%, {{{{bas}}}} 50%)">

<sc-if value="{{{{normal}}}}" hint-placeholder-val="{{{{true}}}}">
<header style="position: relative; z-index: 5; background: linear-gradient({{{{haut}}}} 72%, transparent); flex: none; height: 72px; box-sizing: border-box; padding: 0 32px; display: flex; align-items: center; justify-content: space-between; gap: 24px">
<nav aria-label="Pages" style="display: flex; gap: 4px; margin-left: -16px">
<sc-for list="{{{{nav}}}}" as="n" hint-placeholder-count="3"><button onClick="{{{{n.aller}}}}" aria-current="{{{{n.cur}}}}" style="height: 48px; padding: 0 20px; border: 0; border-radius: 24px; font-weight: 600; font-size: 17px; background: {{{{n.bg}}}}; color: {{{{n.fg}}}}">{{{{n.n}}}}</button></sc-for>
</nav>
<div style="display: flex; align-items: center; gap: 12px">
<sc-if value="{{{{panne}}}}" hint-placeholder-val="{{{{false}}}}"><button style="height: 48px; padding: 0 18px; border: 0; border-radius: 24px; background: #ffb35c; color: #1b1830; font-weight: 600">Netatmo ne répond plus. Réessayer</button></sc-if>
<button onClick="{{{{basculerMoment}}}}" aria-label="{{{{momentAria}}}}" style="height: 48px; padding: 0 18px; border-radius: 24px; font-weight: 600; {GHOST}">{{{{momentTxt}}}}</button>
<button onClick="{{{{dormir}}}}" style="height: 48px; padding: 0 18px; border-radius: 24px; font-weight: 600; {GHOST}">Veille</button>
<button onClick="{{{{versReglages}}}}" aria-label="Réglages" style="width: 48px; height: 48px; border-radius: 50%; padding: 0; display: grid; place-items: center; {GHOST}"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"></path><circle cx="16" cy="7" r="3"></circle><circle cx="8" cy="17" r="3"></circle></svg></button>
<time style="{D}; font-weight: 600; font-size: 30px; margin-left: 12px; letter-spacing: -.01em">{{{{heure}}}}</time>
</div>
</header>
</sc-if>

<sc-if value="{{{{rendu}}}}" hint-placeholder-val="{{{{true}}}}">
<main style="position: relative; flex: 1 1 0; min-height: 0; container-type: size; display: grid; place-items: center">
<div ref="{{{{sceneRef}}}}" onPointerDown="{{{{sceneBas}}}}" onPointerMove="{{{{sceneBouge}}}}" onPointerUp="{{{{sceneHaut}}}}" onPointerCancel="{{{{scenePerdu}}}}" style="position: relative; width: min(100cqw, 177.78cqh); aspect-ratio: 16 / 9; touch-action: none; cursor: grab">
<div style="position: absolute; top: 0; bottom: 0; left: -100vw; right: -100vw; background: {{{{ciel}}}}"></div>
<div ref="{{{{refZoom}}}}" style="position: absolute; inset: 0; transform: {{{{zoom}}}}; transform-origin: {{{{origine}}}}; transition: {{{{transC}}}}"><dc-import name="Appart" vue="{{{{vue}}}}" lum="{{{{lum}}}}" teintes="{{{{teintes}}}}" moment="{{{{moment}}}}" hint-size="100%,100%"></dc-import></div>
<sc-if value="{{{{maison}}}}" hint-placeholder-val="{{{{true}}}}">
<sc-for list="{{{{pieces}}}}" as="p" hint-placeholder-count="8">
<div ref="{{{{p.ref}}}}" style="position: absolute; left: {{{{p.left}}}}; top: {{{{p.top}}}}; transform: translate(-50%, -50%); display: flex; align-items: center; height: 44px; border-radius: 22px; {PAN}; opacity: {{{{p.op}}}}; pointer-events: {{{{p.pe}}}}; transition: {{{{trans}}}}">
<button onClick="{{{{p.basculer}}}}" aria-label="{{{{p.aria}}}}" aria-pressed="{{{{p.on}}}}" style="width: 44px; height: 44px; border: 0; border-radius: 50%; background: transparent; padding: 0; display: grid; place-items: center"><span style="width: 16px; height: 16px; box-sizing: border-box; border-radius: 50%; border: 2px solid {{{{p.ring}}}}; background: {{{{p.dot}}}}; box-shadow: {{{{p.halo}}}}"></span></button>
<button onClick="{{{{p.ouvrir}}}}" style="height: 44px; border: 0; border-radius: 0 22px 22px 0; background: transparent; padding: 0 16px 0 0; font-weight: 600; font-size: 15px; white-space: nowrap">{{{{p.n}}}}</button>
</div>
</sc-for>
</sc-if>
</div>

<sc-if value="{{{{accueil}}}}" hint-placeholder-val="{{{{true}}}}">
<div role="group" aria-label="Tourner l’appartement" style="position: absolute; right: 32px; top: 12px; display: flex; gap: 8px"><sc-if value="{{{{deFace}}}}" hint-placeholder-val="{{{{false}}}}"><button onClick="{{{{versFace}}}}" style="height: 48px; border: 0; border-radius: 24px; background: rgba(255,255,255,.12); font-weight: 600; padding: 0 18px; font-size: 15px">De face</button></sc-if><button onClick="{{{{aGauche}}}}" aria-label="Tourner vers la gauche" style="height: 48px; border: 0; border-radius: 24px; background: rgba(255,255,255,.12); font-weight: 600; width: 48px; padding: 0"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display: block; margin: auto"><path d="M4 5v5h5M4.6 10a8 8 0 111.2 7"></path></svg></button><button onClick="{{{{aDroite}}}}" aria-label="Tourner vers la droite" style="height: 48px; border: 0; border-radius: 24px; background: rgba(255,255,255,.12); font-weight: 600; width: 48px; padding: 0"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display: block; margin: auto"><path d="M20 5v5h-5M19.4 10a8 8 0 10-1.2 7"></path></svg></button></div>
<div style="position: absolute; left: 32px; top: 16px; width: 390px; display: flex; flex-direction: column; gap: 12px; pointer-events: none">
<h1 style="{H1}">{{{{titre}}}}</h1>
<p style="margin: 0; font-size: 17px; color: {MUT}; max-width: 320px; text-wrap: balance">{{{{sousTitre}}}}</p>
</div>
<sc-if value="{{{{pose}}}}" hint-placeholder-val="{{{{true}}}}"><div style="position: absolute; right: 32px; bottom: 8px; width: 300px; display: flex; flex-direction: column; gap: 20px">
<div style="display: flex; flex-direction: column; gap: 8px">
<button onClick="{{{{versConfort}}}}" style="border: 0; background: transparent; padding: 0; text-align: left; display: flex; align-items: baseline; gap: 12px"><span style="{D}; font-weight: 600; font-size: 64px; line-height: 1; letter-spacing: -.03em">21,4°</span><span style="color: {MUT}">au séjour</span></button>
<div style="display: flex; align-items: center; gap: 12px"><button onClick="{{{{moins}}}}" aria-label="Baisser la consigne" style="{ROND}">−</button><span style="min-width: 120px; text-align: center; font-weight: 600">{{{{consigneL}}}}</span><button onClick="{{{{plus}}}}" aria-label="Monter la consigne" style="{ROND}">+</button></div>
</div>
<button onClick="{{{{versEnergie}}}}" style="border: 0; background: transparent; padding: 0; min-height: 44px; text-align: left; display: flex; align-items: baseline; gap: 12px"><span style="{D}; font-weight: 600; font-size: 40px; line-height: 1; letter-spacing: -.02em">{{{{wattsTxt}}}} W</span><span style="color: {MUT}">en ce moment</span></button>
</div>
</sc-if>
</sc-if>

<sc-if value="{{{{ouverte}}}}" hint-placeholder-val="{{{{false}}}}">
<sc-if value="{{{{telec}}}}" hint-placeholder-val="{{{{false}}}}"><section aria-label="Télécommande" style="position: absolute; z-index: 2; right: 24px; top: 0; bottom: -72px; width: 400px; box-sizing: border-box; padding: 24px; border-radius: 28px; background: #100f20; display: flex; flex-direction: column; gap: 16px; overflow-y: auto"><div style="display: flex; align-items: center; gap: 12px"><button onClick="{{{{fermerTelec}}}}" aria-label="Revenir au séjour" style="{ROND}; flex: none">{LF}</button><div style="flex: 1; line-height: 1.25"><h1 style="{H2}">TV Philips 65"</h1><span style="color: {MUT}">{{{{tv.etat}}}}</span></div>{switch('tv.sw')}</div>{teleco(220)}</section></sc-if>
<section aria-label="Pièce" style="position: absolute; right: 24px; top: 0; bottom: -68px; z-index: 1; width: 400px; box-sizing: border-box; padding: 24px; border-radius: 28px; background: rgba(16,15,32,.94); display: flex; flex-direction: column; gap: 18px; overflow-y: auto">
<div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px"><div><h1 style="{H1}; font-size: 36px">{{{{piece.n}}}}</h1><p style="margin: 4px 0 0; color: {MUT}">{{{{piece.t}}}}</p></div><button onClick="{{{{fermer}}}}" aria-label="Revenir à l’appartement" style="{ROND}"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" style="display: block; margin: auto"><path d="M6 6l12 12M18 6L6 18"></path></svg></button></div>
<button onClick="{{{{piece.basculer}}}}" style="flex: none; height: 48px; border: 0; border-radius: 24px; background: #ffdca8; color: #1b1830; font-weight: 600">{{{{piece.bouton}}}}</button>
<div style="display: flex; flex-direction: column; gap: 10px">
<sc-for list="{{{{piece.lampes}}}}" as="l" hint-placeholder-count="4">
<div style="display: flex; align-items: flex-start; gap: 8px">
<button onClick="{{{{l.basculer}}}}" aria-label="{{{{l.aria}}}}" aria-pressed="{{{{l.on}}}}" style="flex: none; width: 48px; height: 48px; margin-left: -12px; border: 0; background: transparent; padding: 0; display: grid; place-items: center"><span style="width: 22px; height: 22px; box-sizing: border-box; border-radius: 50%; border: 2px solid {{{{l.ring}}}}; background: {{{{l.dot}}}}"></span></button>
<div style="flex: 1; min-width: 0">
<div style="display: flex; justify-content: space-between; gap: 8px"><span style="font-weight: 600">{{{{l.n}}}} <span style="font-weight: 400; color: {MUT}">{{{{l.d}}}}</span></span><span style="color: {MUT}">{{{{l.pct}}}}</span></div>
<div style="display: flex; align-items: center; gap: 4px"><input type="range" min="0" max="100" value="{{{{l.v}}}}" onChange="{{{{l.regler}}}}" aria-label="{{{{l.lab}}}}" style="flex: 1; min-width: 0; --v: {{{{l.vp}}}}; --c: {{{{l.c}}}}"><sc-if value="{{{{l.choix}}}}" hint-placeholder-val="{{{{false}}}}"><button onClick="{{{{l.ouvrir}}}}" aria-expanded="{{{{l.exp}}}}" style="height: 44px; margin: -6px -12px -6px 0; padding: 0 12px; border: 0; background: transparent; color: #ffdca8; font-weight: 600; font-size: 15px">Couleur</button></sc-if></div>
<sc-if value="{{{{l.couleurs}}}}" hint-placeholder-val="{{{{false}}}}"><div style="display: flex; margin-left: -10px"><sc-for list="{{{{l.sw}}}}" as="w" hint-placeholder-count="5"><button onClick="{{{{w.choisir}}}}" aria-label="{{{{w.n}}}}" style="width: 44px; height: 36px; border: 0; background: transparent; padding: 0; display: grid; place-items: center"><span style="width: 18px; height: 18px; border-radius: 50%; background: {{{{w.vue}}}}; outline: 2px solid {{{{w.bord}}}}; outline-offset: 3px"></span></button></sc-for></div></sc-if>
</div></div>
</sc-for>
</div>
<sc-if value="{{{{piece.hasApp}}}}" hint-placeholder-val="{{{{true}}}}"><div style="display: flex; flex-direction: column; gap: 12px; border-top: 1px solid rgba(255,255,255,.14); padding-top: 16px">
<sc-for list="{{{{piece.app}}}}" as="a" hint-placeholder-count="2"><div style="display: flex; align-items: center; justify-content: space-between; min-height: 44px"><div style="line-height: 1.3"><div style="font-weight: 600">{{{{a.name}}}}</div><div style="color: {MUT}; font-size: 15px">{{{{a.detail}}}}</div></div>{switch('a')}</div></sc-for>
<sc-if value="{{{{estSejour}}}}" hint-placeholder-val="{{{{false}}}}"><button onClick="{{{{ouvrirTelec}}}}" style="flex: none; height: 48px; border-radius: 24px; {BT}">Ouvrir la télécommande</button></sc-if>
<sc-if value="{{{{piece.lire}}}}" hint-placeholder-val="{{{{true}}}}"><div style="display: flex; justify-content: space-between"><span style="font-weight: 600">{{{{piece.lireN}}}}</span><span style="color: {MUT}">{{{{piece.lireV}}}}</span></div></sc-if>
</div></sc-if>
</section>
</sc-if>

<sc-if value="{{{{veille}}}}" hint-placeholder-val="{{{{false}}}}">
<button onClick="{{{{reveiller}}}}" aria-label="Réveiller l’écran" style="position: absolute; inset: 0; border: 0; background: rgba(5,6,16,.3)"></button>
<div style="position: absolute; left: 48px; top: 40px; pointer-events: none"><div style="{D}; font-weight: 500; font-size: 168px; line-height: .9; letter-spacing: -.025em">{{{{heure}}}}</div><div style="font-size: 22px; margin-top: 16px">Mardi 22 décembre</div></div>
<div style="position: absolute; right: 48px; bottom: 40px; text-align: right; pointer-events: none; font-size: 22px"><div style="{D}; font-weight: 600; font-size: 56px; line-height: 1.1">21,4°</div><div>8° dehors</div></div>
</sc-if>
</main>
</sc-if>

<sc-if value="{{{{maison}}}}" hint-placeholder-val="{{{{true}}}}">
<footer style="position: relative; z-index: 4; flex: none; height: 84px; box-sizing: border-box; padding: 12px 32px 16px; display: flex; gap: 12px; align-items: center" aria-label="Ambiances">
<sc-if value="{{{{absent}}}}" hint-placeholder-val="{{{{false}}}}"><button onClick="{{{{revenir}}}}" style="height: 56px; padding: 0 28px; border-radius: 28px; font-size: 17px; {PLEIN}">Désactiver le mode absent</button></sc-if>
<sc-if value="{{{{present}}}}" hint-placeholder-val="{{{{true}}}}"><sc-for list="{{{{scenes}}}}" as="s" hint-placeholder-count="4"><button onClick="{{{{s.jouer}}}}" aria-pressed="{{{{s.on}}}}" style="height: 56px; padding: 0 24px; border: 0; border-radius: 28px; font-weight: 600; font-size: 17px; display: flex; align-items: center; background: {{{{s.bg}}}}; color: {{{{s.fg}}}}; transition: background .2s"><span aria-hidden="true" style="display: flex; margin-right: {{{{s.ecart}}}}"><sc-for list="{{{{s.dots}}}}" as="d" hint-placeholder-count="2"><span style="width: 14px; height: 14px; border-radius: 50%; margin-right: -4px; background: {{{{d}}}}; box-shadow: 0 0 0 1px rgba(16,15,32,.5)"></span></sc-for></span>{{{{s.n}}}}</button></sc-for></sc-if>
<sc-if value="{{{{mesuresBas}}}}" hint-placeholder-val="{{{{false}}}}"><div style="margin-left: auto; display: flex; align-items: center; gap: 24px"><button onClick="{{{{versConfort}}}}" style="min-height: 48px; border: 0; background: transparent; padding: 0; text-align: left; line-height: 1.15; white-space: nowrap"><span style="display: block; font-family: 'Bricolage Grotesque', sans-serif; font-weight: 600; font-size: 26px; letter-spacing: -.02em">21,4°</span><span style="display: block; font-size: 14px; color: #c3bdd2">au séjour</span></button><div style="display: flex; align-items: center; gap: 8px"><button onClick="{{{{moins}}}}" aria-label="Baisser la consigne" style="width: 48px; height: 48px; border: 0; border-radius: 50%; background: rgba(255,255,255,.12); font-size: 24px; line-height: 1; padding: 0">−</button><span style="min-width: 64px; text-align: center; line-height: 1.2"><span style="display: block; font-weight: 600; font-size: 17px">{{{{consigne}}}}</span><span style="display: block; font-size: 14px; color: #c3bdd2">consigne</span></span><button onClick="{{{{plus}}}}" aria-label="Monter la consigne" style="width: 48px; height: 48px; border: 0; border-radius: 50%; background: rgba(255,255,255,.12); font-size: 24px; line-height: 1; padding: 0">+</button></div><button onClick="{{{{versEnergie}}}}" style="min-height: 48px; border: 0; background: transparent; padding: 0; text-align: left; line-height: 1.15; white-space: nowrap"><span style="display: block; font-family: 'Bricolage Grotesque', sans-serif; font-weight: 600; font-size: 26px; letter-spacing: -.02em">{{{{wattsTxt}}}} W</span><span style="display: block; font-size: 14px; color: #c3bdd2">en ce moment</span></button></div></sc-if>
</footer>
</sc-if>

<sc-if value="{{{{confort}}}}" hint-placeholder-val="{{{{false}}}}">
<main style="flex: 1 1 0; min-height: 0; background: {{{{ciel}}}}; padding: 16px 32px 32px; box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 32px 56px; grid-template-rows: auto 1fr">
<div><h1 style="{H1}">21,4° au séjour, l’air est bon</h1><p style="margin: 12px 0 0; font-size: 17px; color: {MUT}; max-width: 620px; text-wrap: balance">{{{{climPhrase}}}}</p></div>
<div style="display: flex; align-items: center; justify-content: space-between; align-self: center"><button onClick="{{{{moins}}}}" aria-label="Baisser la consigne" style="{ROND}; width: 64px; height: 64px">−</button><div style="text-align: center"><div style="{D}; font-weight: 600; font-size: 48px; line-height: 1">{{{{consigne}}}}</div><div style="color: {MUT}">Consigne</div></div><button onClick="{{{{plus}}}}" aria-label="Monter la consigne" style="{ROND}; width: 64px; height: 64px">+</button></div>
<sc-if value="{{{{prog}}}}" hint-placeholder-val="{{{{false}}}}"><section aria-label="Programme de chauffage" style="display: flex; flex-direction: column; gap: 16px"><div style="display: flex; justify-content: space-between; align-items: center"><h2 style="{H2}">Programme de chauffage</h2>{JRS}</div><div>{ETP}</div><p style="margin: 0; color: {MUT}">Le serveur suit ce programme, même tablette éteinte.</p></section></sc-if>
<sc-if value="{{{{courbe}}}}" hint-placeholder-val="{{{{true}}}}"><section aria-label="Mesures du jour" style="display: flex; flex-direction: column; gap: 24px; min-height: 0">
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0 -16px">
<sc-for list="{{{{mesures}}}}" as="m" hint-placeholder-count="3"><button onClick="{{{{m.choisir}}}}" aria-pressed="{{{{m.on}}}}" style="border: 0; border-radius: 20px; padding: 14px 16px; text-align: left; background: {{{{m.bg}}}}"><span style="display: block; font-weight: 600">{{{{m.n}}}}</span><span style="display: block; {D}; font-weight: 600; font-size: 32px; line-height: 1.2">{{{{m.v}}}}{{{{m.u}}}}</span><span style="display: block; color: {MUT}; font-size: 14px">{{{{m.note}}}}</span></button></sc-for>
</div>
<div onMouseLeave="{{{{sortir}}}}" style="position: relative; flex: 1; min-height: 200px; margin: 12px 0 28px 44px">
<sc-for list="{{{{ticks}}}}" as="t" hint-placeholder-count="3"><div style="position: absolute; left: 0; right: 0; top: {{{{t.y}}}}; border-top: 1px solid rgba(255,255,255,.12)"><span style="position: absolute; right: 100%; margin-right: 10px; transform: translateY(-50%); font-size: 14px; color: {MUT}">{{{{t.t}}}}</span></div></sc-for>
<svg role="img" aria-label="Évolution depuis minuit" viewBox="0 0 1000 300" preserveAspectRatio="none" style="position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible"><path d="{{{{consigneP}}}}" fill="none" stroke="#c3bdd2" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round" vector-effect="non-scaling-stroke"></path><path d="{{{{ligne}}}}" fill="none" stroke="#ffdca8" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"></path></svg>
<sc-if value="{{{{temp}}}}" hint-placeholder-val="{{{{true}}}}"><span style="position: absolute; right: 0; top: {{{{consY}}}}; transform: translateY(8px); font-size: 14px; color: {MUT}">{{{{consTxt}}}}</span></sc-if>
<span style="position: absolute; left: {{{{ptX}}}}; top: {{{{ptY}}}}; width: 12px; height: 12px; border-radius: 50%; background: #ffdca8; box-shadow: 0 0 0 3px #110e1e; transform: translate(-50%, -50%); pointer-events: none"></span>
<span style="position: absolute; left: {{{{ptX}}}}; top: {{{{ptY}}}}; transform: translate(-50%, calc(-100% - 16px)); white-space: nowrap; background: #f6f2ff; color: #1b1830; font-weight: 600; font-size: 14px; padding: 4px 10px; border-radius: 10px; pointer-events: none">{{{{bulle}}}}</span>
<sc-for list="{{{{cols}}}}" as="c" hint-placeholder-count="21"><div onMouseEnter="{{{{c.entrer}}}}" onClick="{{{{c.entrer}}}}" style="position: absolute; top: 0; bottom: 0; left: {{{{c.left}}}}; width: 4.17%"></div></sc-for>
<div style="position: absolute; top: 100%; left: 0; right: 0; display: flex; justify-content: space-between; padding-top: 8px; font-size: 14px; color: {MUT}"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>24 h</span></div>
</div>
</section></sc-if>
<aside style="display: flex; flex-direction: column; gap: 16px"><h2 style="{H2}">Pièce par pièce</h2>
<div style="display: flex; flex-direction: column">
<div style="display: flex; justify-content: space-between; align-items: center; height: 56px; border-bottom: 1px solid rgba(255,255,255,.12)"><span>Séjour</span><span style="{D}; font-weight: 600; font-size: 24px">21,4°</span></div>
<div style="display: flex; justify-content: space-between; align-items: center; height: 56px; border-bottom: 1px solid rgba(255,255,255,.12)"><span>Bureau</span><span style="{D}; font-weight: 600; font-size: 24px">20,8°</span></div>
<div style="display: flex; justify-content: space-between; align-items: center; height: 56px; border-bottom: 1px solid rgba(255,255,255,.12)"><span>Chambre</span><span style="{D}; font-weight: 600; font-size: 24px">19,2°</span></div>
<div style="display: flex; justify-content: space-between; align-items: center; height: 56px"><span>Dehors</span><span style="{D}; font-weight: 600; font-size: 24px">8°</span></div>
</div>
<button onClick="{{{{basculerProg}}}}" style="height: 52px; border-radius: 26px; font-weight: 600; {GHOST}">{{{{progTxt}}}}</button>
<p style="margin: auto 0 0; font-size: 14px; color: {MUT}">Maquette : mesures d’exemple.</p>
</aside>
</main>
</sc-if>

<sc-if value="{{{{energie}}}}" hint-placeholder-val="{{{{false}}}}">
<main style="flex: 1 1 0; min-height: 0; background: {{{{ciel}}}}; padding: 16px 32px 32px; box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 1fr) 420px; gap: 28px 64px; grid-template-rows: auto 1fr">
<div style="grid-column: 1 / -1"><h1 style="{H1}">{{{{wattsTxt}}}} W en ce moment</h1><p style="margin: 12px 0 0; font-size: 17px; color: {MUT}">4,6 kWh depuis minuit, soit 0,92 €.</p></div>
<section style="display: flex; flex-direction: column; gap: 16px; min-height: 0"><h2 style="{H2}">Où part le courant</h2>
<div style="display: flex; flex-direction: column; gap: 6px">
<sc-for list="{{{{postes}}}}" as="p" hint-placeholder-count="9"><div style="display: grid; grid-template-columns: 210px minmax(0, 1fr) 64px; align-items: center; gap: 16px; height: 42px"><span>{{{{p.n}}}}</span><span style="height: 14px"><span style="display: block; height: 14px; min-width: 4px; width: {{{{p.l}}}}; border-radius: 0 4px 4px 0; background: #ffdca8; transition: width .4s"></span></span><span style="text-align: right; font-weight: 600">{{{{p.w}}}}</span></div></sc-for>
</div></section>
<section style="display: flex; flex-direction: column; gap: 28px; min-height: 0">
<div style="display: flex; flex-direction: column; gap: 16px"><div style="display: flex; justify-content: space-between; align-items: baseline"><h2 style="{H2}">Sept derniers jours</h2><span style="color: {MUT}">{{{{jourN}}}}</span></div>
<div style="display: flex; align-items: baseline; gap: 12px"><span style="{D}; font-weight: 600; font-size: 40px; line-height: 1">{{{{jourTxt}}}}</span><span style="color: {MUT}">{{{{jourEur}}}}</span></div>
<div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; height: 170px"><sc-for list="{{{{jours}}}}" as="j" hint-placeholder-count="7"><button onClick="{{{{j.choisir}}}}" aria-label="{{{{j.aria}}}}" aria-pressed="{{{{j.on}}}}" style="border: 0; background: transparent; padding: 0; display: flex; flex-direction: column; gap: 8px; align-items: center"><span style="flex: 1; width: 100%; display: flex; align-items: flex-end; justify-content: center"><span style="width: 24px; height: {{{{j.h}}}}; border-radius: 4px 4px 0 0; background: {{{{j.bg}}}}"></span></span><span style="font-size: 14px; color: {MUT}">{{{{j.n}}}}</span></button></sc-for></div></div>
<div style="display: flex; flex-direction: column; gap: 12px"><h2 style="{H2}">À regarder</h2>
<p style="margin: 0"><strong style="font-weight: 600">Le serveur Debian coûte 11,53 € par mois.</strong> <span style="color: {MUT}">Il tourne jour et nuit à 80 W environ.</span></p>
<p style="margin: 0"><strong style="font-weight: 600">La Xbox en veille : 1,80 € à gagner par mois.</strong> <span style="color: {MUT}">Passez-la en arrêt économie d’énergie.</span></p></div>
<p style="margin: auto 0 0; font-size: 14px; color: {MUT}">Maquette : historique d’exemple, puissances estimées par Orion.</p>
</section>
</main>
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
</div>'''
PROPS={"page":{"editor":"enum","options":["maison","confort","energie","reglages","veille"],"default":"maison","section":"Écran"},"piece":{"editor":"enum","options":["aucune","sejour","cuisine","bureau","chambre","sdb","entree","degagement","wc"],"default":"aucune","section":"Écran"},"moment":{"editor":"enum","options":["soir","jour"],"default":"soir","section":"Écran"},"panne":{"editor":"boolean","default":False,"section":"Écran"},"scene":{"editor":None},"telec":{"editor":None},"prog":{"editor":None},"hist":{"editor":None},"per":{"editor":None},"absent":{"editor":None},"feuille":{"editor":None},"$preview":{"width":1097,"height":640}}
exec(open('../compact.py',encoding='utf-8').read())
open('Main.dc.html','w',encoding='utf-8').write(page('Orion, tablette murale',STYLE,main,PROPS,MAIN_S))

boards={'Main.dc.html':dict(x=0,y=0,w=1097,h=640,title='Maison (prototype à manipuler)',expand='fill',is_interactive=True)}
def var(f,title,x,y,attrs):
    open(f+'.dc.html','w',encoding='utf-8').write(page(title,STYLE,f'<div style="width: 100%; height: 100vh; min-height: 560px"><dc-import name="Main" {attrs} hint-size="100%,100%"></dc-import></div>',{"$preview":{"width":1097,"height":640}},'class Component extends DCLogic {\n  renderVals() { return {}; }\n}'))
    boards[f+'.dc.html']=dict(x=x//1360*1177,y=y//920*760,w=1097,h=640,title=title,expand='fill',is_interactive=True)
var('Sejour','Une pièce ouverte',1360,0,'piece="sejour" scene="sejour"')
var('Cinema','Ambiance Cinéma',2720,0,'scene="cinema"')
var('Confort','Confort (remplace Air et chauffage)',0,920,'page="confort"')
var('Energie','Énergie',1360,920,'page="energie"')
var('Jour','Maison, de jour',2720,920,'moment="jour" scene="eteint"')
var('Veille','Veille',0,1840,'page="veille"')

import sys;sys.path.insert(0,'..');M=open('../mob.py',encoding='utf-8').read();import os;os.chdir('..');import trois as tour;os.chdir('project');exec(tour.mobile(M))
