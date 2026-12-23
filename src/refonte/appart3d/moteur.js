import { ACTIFS, CIEL } from './donnees';

/** Images et modèle ; changer de dossier si le modèle change (cache hors ligne). */
export const BASE = '/models/appart3d-v1';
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
/** Moteur d'affichage WebGL2 de l'appartement : modèle et lumières précalculés sous Blender. */
export default class Moteur {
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
  async image(nom) { const r = await fetch(`${BASE}/${nom}.webp`); if (!r.ok) throw new Error('image ' + r.status); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
  async charger() {
    const gl = this.gl;
    const [m, alb] = await Promise.all([fetch(BASE + '/modele.json').then((r) => { if (!r.ok) throw new Error('modele ' + r.status); return r.json(); }), this.image('albedo')]);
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
    return (c.attente = this.image(n).then((im) => {
      if (this.mort) return;
      const gl = this.gl, rvb = n === 'jour_soleil' || n === 'nuit'; c.t = this.tex(gl.TEXTURE_2D, gl.LINEAR); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, rvb ? gl.RGB8 : gl.R8, rvb ? gl.RGB : gl.RED, gl.UNSIGNED_BYTE, im); im.close();
    }).catch((err) => { delete this.cartes[n]; throw err; }));
  }
  /** voulu = { lum, teintes, jour } ; fondu court vers le nouvel eclairage. */
  async eclairer(v, net) {
    this.voulu = v; if (!this.fb) return;
    const c = {}, E = Array.from({ length: 8 }, () => [0, 0, 0]), jour = v.jour ? 1 : 0, kl = jour ? 0.25 : 1;
    c[jour ? 'jour_soleil' : 'nuit'] = [1, 1, 1]; E[2] = [1, 1, 1].map(() => (jour ? FORCEJ[2] : 0)); E[7] = [1.2, 1.2, 1.2]; if (jour) E[1] = [1.5, 1.5, 1.5];
    Object.keys(CARTES).forEach((k) => {
      const f = Math.pow(v.lum[k] || 0, 1.5) * kl * (GAIN[k] || 1); if (!f) return;
      const te = v.teintes[k] && couleur(v.teintes[k]);
      CARTES[k].forEach((n) => { const t = te || ACTIFS[n][1]; c[n] = t.map((x) => x * f); });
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
    Object.keys(c).forEach((n) => { const e = ACTIFS[n][0], rvb = n === 'jour_soleil' || n === 'nuit'; gl.bindTexture(gl.TEXTURE_2D, this.cartes[n].t); if (this.pp.u.k) gl.uniform3fv(this.pp.u.k, c[n].map((x) => x * e)); gl.uniform1f(this.pp.u.g, rvb ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); });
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
