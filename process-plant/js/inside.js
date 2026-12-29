// "See inside": a small studio that shows one cutaway model at a time, with labelled parts and something to try.
import { MODELS } from './models.js';
const T = window.THREE, PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;

// ---- materials shared by every model
export const MT = {};
function materials() {
  if (MT.steel) return MT; const M = (color, roughness = .5, metalness = .1, o = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: .9, ...o }), D = { side: T.DoubleSide };
  Object.assign(MT, {
    steel: M('#c9d0cd', .42, .12, D), inner: M('#98a3a0', .55, .35, D), cut: M('#e2561f', .6, 0, { side: T.DoubleSide, emissive: '#e2561f', emissiveIntensity: .12 }), ss: M('#d5dad9', .24, .9, D), iron: M('#7c8785', .5, .5), dark: M('#2a3233', .6, .3), green: M('#3f7a63', .45, .1, D), blue: M('#2f6b8f', .42, .1, D), red: M('#b7301f', .45, .05), yellow: M('#e3ab10', .45, .05), brass: M('#c39a45', .3, .85), base: M('#39484a', .8, .05), brick: M('#e2d6bd', .95, 0, D), tube: M('#b9743c', .35, .75), conc: M('#8f9a97', .92, 0), rubber: M('#1d2324', .8, 0, D), fin: M('#aeb9b8', .4, .7), glass: M('#cfe6ea', .05, 0, { transparent: true, opacity: .13, side: T.DoubleSide, depthWrite: false }), wax: M('#6b4a22', .95, 0, D),
    oil: M('#8a4d18', .14, 0, { transparent: true, opacity: .74, side: T.DoubleSide, depthWrite: false }), water: M('#2f86cc', .1, 0, { transparent: true, opacity: .62, side: T.DoubleSide, depthWrite: false }), teg: M('#5fae6d', .12, 0, { transparent: true, opacity: .66, side: T.DoubleSide, depthWrite: false }), froth: M('#e9d6b2', .8, 0, { transparent: true, opacity: .34, side: T.DoubleSide, depthWrite: false }), film: new T.MeshBasicMaterial({ color: '#d89a4e', transparent: true, opacity: .8 }), wfilm: new T.MeshBasicMaterial({ color: '#8fd0f5', transparent: true, opacity: .8 }), foam: new T.MeshBasicMaterial({ color: '#efe0c0', transparent: true, opacity: .5 }),
  }); return MT;
}
export const COL = { oil: [.30, .095, .02], lite: [1.15, .95, .30], gas: [1.05, .95, .42], water: [.03, .24, .85], hot: [1.1, .10, .03], warm: [1.0, .36, .05], cold: [.05, .30, .95], white: [1.25, 1.3, 1.35], teg: [.08, .60, .20], air: [.62, .86, 1.0], smoke: [.03, .03, .03], n2: [.62, .78, .86], burn: [1.6, .7, .15] };
// colour for a temperature, blue at 35 °C to red at 230 °C
export const tcol = t => { const k = clamp((t - 42) / 92, 0, 1), S = [[.03, .22, .95], [.10, .62, .80], [.95, .80, .22], [1.05, .32, .05], [1.1, .06, .03]], i = Math.min(3, Math.floor(k * 4)), f = k * 4 - i; return S[i].map((v, j) => lerp(v, S[i + 1][j], f)); };

// ---- building blocks handed to the models
export class Kit {
  constructor(scene, lite) { this.g = new T.Group(); scene.add(this.g); this.m = materials(); this.lite = lite; this.flows = []; this.tick = []; this.pins = []; this.sg = lite ? .6 : 1; }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, par) { const o = new T.Mesh(geo, typeof mat === 'string' ? this.m[mat] : mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = !o.material.transparent; (par || this.g).add(o); return o; }
  box(w, h, d, mat, x, y, z, rx, ry, rz, par) { return this.add(new T.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz, par); }
  cyl(r, h, mat, x, y, z, ax = 'y', r2 = r, n = 40, par) { return this.add(new T.CylinderGeometry(r2, r, h, Math.round(n * this.sg)), mat, x, y, z, ax === 'z' ? PI / 2 : 0, 0, ax === 'x' ? -PI / 2 : 0, par); }
  tube(pts, r, mat, n = 20, par, seg = 90) { const c = new T.CatmullRomCurve3(this.round(pts, r * 2.6), false, 'centripetal'); return this.add(new T.TubeGeometry(c, seg, r, n), mat, 0, 0, 0, 0, 0, 0, par); }
  // a pipe with flange pairs at the ends listed in f
  pipe(pts, r, mat = 'steel', f = [0, 1]) { const P = pts.map(q => q.isVector3 ? q : V(...q)); this.tube(P, r, mat); for (const e of f) { const a = e ? P.at(-1) : P[0], b = e ? P.at(-2) : P[1], d = b.clone().sub(a).normalize(); this.flange(a.clone().addScaledVector(d, .05), d, r); } }
  flange(p, d, r, mat = 'iron') { const o = this.cyl(r * 1.55, .09, mat, p.x, p.y, p.z, 'y', r * 1.55, 30); o.quaternion.setFromUnitVectors(V(0, 1, 0), d); return o; }
  // half of a solid disc or cylinder, closed at the cut plane
  half(r, h, mat, x, y, ax = 'y', face = 'cut', n = 40) { const g = new T.CylinderGeometry(r, r, h, n, 1, false, PI / 2, PI); if (ax === 'x') g.rotateZ(PI / 2); this.add(g, mat, x, y, 0); const a = ax === 'x' ? h / 2 : r, b = ax === 'x' ? r : h / 2; return this.add(new T.ShapeGeometry(this.shape([[-a, -b], [a, -b], [a, b], [-a, b]])), face, x, y, .003); }
  // straight runs joined by short bends
  round(pts, R) { const P = pts.map(q => q.isVector3 ? q.clone() : V(...q)), O = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1].clone().sub(P[i]), b = P[i + 1].clone().sub(P[i]), k = Math.min(R, a.length() * .45, b.length() * .45); a.setLength(k); b.setLength(k); const A = P[i].clone().add(a), B = P[i].clone().add(b); for (let j = 0; j <= 5; j++) { const t = j / 5; O.push(A.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(P[i], 2 * t * (1 - t)).addScaledVector(B, t * t)); } } O.push(P.at(-1)); return O.filter((q, i) => !i || q.distanceTo(O[i - 1]) > 1e-3); }
  shape(pts, holes = []) { const s = new T.Shape(pts.map(q => new T.Vector2(...q))); for (const h of holes) s.holes.push(new T.Path(h.map(q => new T.Vector2(...q)))); return s; }
  // slab of a given outline: front face in the cut colour, the rest as mat
  slab(sh, depth, mat, x, y, z, face = 'cut', par) { return this.add(new T.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 40 }), 0, x, y, z, 0, 0, 0, par, 0) && this.last(par, [this.m[face], this.m[mat]]); }
  last(par, mats) { const o = (par || this.g).children.at(-1); o.material = mats; o.castShadow = o.receiveShadow = true; return o; }
  // vessel with its front half taken away (everything at z > 0). ax: long axis
  vessel(x, y, R, L, hd, t = .07, ax = 'x', mat = 'steel', ends = [1, 1]) {
    const g = new T.Group(); g.position.set(x, y, 0); if (ax === 'y') g.rotation.z = PI / 2; this.g.add(g); const n = Math.round(72 * this.sg);
    for (const [r, h, m] of [[R, hd, mat], [R - t, hd - t, 'inner']]) { const c = new T.CylinderGeometry(r, r, L, n, 1, true, PI / 2, PI); c.rotateZ(PI / 2); this.add(c, m, 0, 0, 0, 0, 0, 0, g); [-1, 1].forEach((s, i) => { if (!ends[i]) return; const q = new T.SphereGeometry(1, n, 18, PI, PI, 0, PI / 2); q.scale(r, h, r); q.rotateZ(-s * PI / 2); this.add(q, m, s * L / 2, 0, 0, 0, 0, 0, g); }); }
    const ring = (S, r, h) => { S.moveTo(-L / 2, -r); S.lineTo(L / 2, -r); ends[1] ? S.absellipse(L / 2, 0, h, r, -PI / 2, PI / 2, false) : S.lineTo(L / 2, r); S.lineTo(-L / 2, r); ends[0] ? S.absellipse(-L / 2, 0, h, r, PI / 2, PI * 1.5, false) : S.lineTo(-L / 2, -r); return S; };
    const S = ring(new T.Shape(), R, hd); S.holes.push(ring(new T.Path(), R - t, hd - t)); this.add(new T.ShapeGeometry(S, 40), 'cut', 0, 0, .002, 0, 0, 0, g); return g;
  }
  // liquid behind the cut plane: front face plus surface, redrawn as the level moves
  liquid(x0, x1, bot, dep, mat, line, n = 60) {
    const N = n + 1, P = new Float32Array(N * 4 * 3), I = []; for (let i = 0; i < n; i++) { I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); const o = N * 2; I.push(o + i * 2, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(I); const m = this.add(g, mat); m.frustumCulled = false; m.renderOrder = 2; m.castShadow = false;
    const LP = new Float32Array(N * 2 * 3), LI = []; for (let i = 0; i < n; i++) LI.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(LP, 3)); lg.setIndex(LI); const lm = this.add(lg, line || 'film'); lm.frustumCulled = false; lm.renderOrder = 3; lm.castShadow = false;
    return { m, lm, set: (top, low) => { let ok = false; for (let i = 0; i < N; i++) { const x = lerp(typeof x0 === 'function' ? x0() : x0, typeof x1 === 'function' ? x1() : x1, i / n), b = Math.max(bot(x), low ? low(x) : -1e9), t = Math.max(b, top(x)), d = -dep(x, t); if (t - b > .004) ok = true; P.set([x, b, .004, x, t, .004], i * 6); P.set([x, t, .004, x, t, d], N * 6 + i * 6); LP.set([x, t - .010, .012, x, t + .006, .012], i * 6); } g.attributes.position.needsUpdate = true; lg.attributes.position.needsUpdate = true; g.computeVertexNormals(); m.visible = lm.visible = ok; } };
  }
  // dots that travel along a path. col can be one colour, two (blend) or a function of u and seed
  flow(o) { const f = { n: 40, r: .08, v: 1, s: .045, k: 1, pts: [], z: 1, ...o, d: [] }; f.n = Math.round(f.n * (this.lite ? .6 : 1)); f.path = P => { const Q = f.sharp ? P.map(q => V(...q)) : this.round(P, f.bend ?? .3); const L = [0]; for (let i = 1; i < Q.length; i++) L.push(L[i - 1] + Q[i].distanceTo(Q[i - 1])); f.Q = Q; f.L = L; }; f.path(f.pts); for (let i = 0; i < f.n; i++) f.d.push({ u: (i + Math.random()) / f.n, a: Math.random() * PI * 2, q: Math.sqrt(Math.random()), g: .8 + Math.random() * .4, h: Math.random() }); f.i0 = this.count || 0; this.count = f.i0 + f.n; this.flows.push(f); return f; }
  // dots that rise, fall or drift inside a box
  drift(o) { const f = { n: 30, box: [-1, 1, -1, 1, -.4, .05], dir: [0, 1, 0], v: .4, s: .035, k: 1, col: COL.gas, wob: .03, ...o, d: [], drift: 1 }; f.n = Math.round(f.n * (this.lite ? .6 : 1)); for (let i = 0; i < f.n; i++) f.d.push({ x: Math.random(), y: Math.random(), z: Math.random(), g: .7 + Math.random() * .6, h: Math.random() }); f.i0 = this.count || 0; this.count = f.i0 + f.n; this.flows.push(f); return f; }
  // dots moved by the model itself
  free(n, fn) { n = Math.round(n * (this.lite ? .6 : 1)); const f = { n, fn, d: Array.from({ length: n }, () => ({ h: Math.random(), g: .8 + Math.random() * .4 })), i0: this.count || 0 }; this.count = f.i0 + n; this.flows.push(f); return f; }
  finish() {
    const n = this.count || 0; if (!n) return; const g = new T.IcosahedronGeometry(1, 1), m = new T.MeshStandardMaterial({ roughness: .35, metalness: 0 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance+=vColor*.42;\n#endif\n#ifdef USE_INSTANCING_COLOR\ntotalEmissiveRadiance+=vColor*.42;\n#endif'); };
    const I = this.dots = new T.InstancedMesh(g, m, n); I.instanceMatrix.setUsage(T.DynamicDrawUsage); I.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); I.instanceColor.setUsage(T.DynamicDrawUsage); I.frustumCulled = false; I.renderOrder = 4; this.g.add(I); this.M = I.instanceMatrix.array; this.C = I.instanceColor.array; this.M.fill(0);
  }
  dot(i, x, y, z, s, c) { const M = this.M, o = i * 16; M[o] = M[o + 5] = M[o + 10] = s; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1; const q = i * 3; this.C[q] = c[0]; this.C[q + 1] = c[1]; this.C[q + 2] = c[2]; }
  step(dt, t) {
    for (const f of this.flows) {
      const k = typeof f.k === 'function' ? f.k() : f.k;
      if (f.fn) { for (let i = 0; i < f.n; i++) f.fn(f.d[i], f.i0 + i, dt, t, i); continue; }
      if (f.drift) { const [x0, x1, y0, y1, z0, z1] = typeof f.box === 'function' ? f.box() : f.box, D = f.dir, show = Math.min(1, Math.abs(k)); for (let i = 0; i < f.n; i++) { const p = f.d[i], H = Math.max(.05, y1 - y0); p.y += D[1] * f.v * p.g * dt / H; p.x += D[0] * f.v * p.g * dt / Math.max(.05, x1 - x0); if (p.y > 1 || p.y < 0) { p.y = ((p.y % 1) + 1) % 1; p.x = Math.random(); p.h = Math.random(); } if (p.x > 1 || p.x < 0) p.x = ((p.x % 1) + 1) % 1; const e = Math.min(1, Math.min(p.y, 1 - p.y) * 9), vis = i / f.n < show && y1 > y0 + .03; this.dot(f.i0 + i, lerp(x0, x1, p.x) + Math.sin(t * 3 + p.h * 30) * f.wob, lerp(y0, y1, p.y), lerp(z0, z1, p.z), vis ? f.s * p.g * e : 0, typeof f.col === 'function' ? f.col(p, lerp(y0, y1, p.y)) : f.col); } continue; }
      const L = f.L, Q = f.Q, len = L.at(-1), show = Math.min(1, Math.abs(k)), r = f.r;
      for (let i = 0; i < f.n; i++) {
        const p = f.d[i]; p.u += f.v * k * p.g * dt / len; if (p.u > 1 || p.u < 0) { p.u = ((p.u % 1) + 1) % 1; p.a = Math.random() * PI * 2; p.q = Math.sqrt(Math.random()); p.h = Math.random(); }
        const s = p.u * len; let j = p.j || 1; if (L[j - 1] > s) j = 1; while (j < L.length - 1 && L[j] < s) j++; p.j = j; const A = Q[j - 1], B = Q[j], w = (s - L[j - 1]) / Math.max(1e-6, L[j] - L[j - 1]), dx = B.x - A.x, dy = B.y - A.y, dl = Math.hypot(dx, dy) || 1, R = typeof r === 'function' ? r(p.u) : r, o = Math.cos(p.a) * p.q * R, oz = Math.sin(p.a) * p.q * R * f.z, e = Math.min(1, Math.min(p.u, 1 - p.u) * 14), c = typeof f.col === 'function' ? f.col(p.u, p.h, p) : Array.isArray(f.col[0]) ? f.col[0].map((v, q) => lerp(v, f.col[1][q], p.u)) : f.col;
        const vis = p.h < show || i / f.n < show ? 1 : 0; this.dot(f.i0 + i, lerp(A.x, B.x, w) - dy / dl * o, lerp(A.y, B.y, w) + dx / dl * o, lerp(A.z, B.z, w) + oz, vis * e * (typeof f.s === 'function' ? f.s(p.u, p.h) : f.s) * p.g, c);
      }
    }
    if (this.dots) { this.dots.instanceMatrix.needsUpdate = true; this.dots.instanceColor.needsUpdate = true; }
    for (const q of this.tick) q(dt, t);
  }
  pin(id, x, y, z, name, text, dx = 60, dy = -50) { this.pins.push({ id, p: V(x, y, z), name, text, dx, dy }); }
  dispose() { this.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); this.g.parent?.remove(this.g); }
}

// ---- the viewer
export class Inside {
  constructor(w, root, snd) {
    this.w = w; this.root = root; this.snd = snd; this.id = null; const s = this.s = new T.Scene(); this.cam = new T.PerspectiveCamera(36, 1, .1, 80); this.o = { yaw: .35, pitch: .14, d: 12, x: 0, y: 0 }; this.to = null; this.t = 0;
    const bg = document.createElement('canvas'); bg.width = 16; bg.height = 256; const g = bg.getContext('2d'), G = g.createLinearGradient(0, 0, 0, 256); G.addColorStop(0, '#0d2529'); G.addColorStop(.52, '#1d4a50'); G.addColorStop(.72, '#24565c'); G.addColorStop(1, '#10292d'); g.fillStyle = G; g.fillRect(0, 0, 16, 256); const bt = new T.CanvasTexture(bg); bt.colorSpace = T.SRGBColorSpace; s.background = bt;
    // softboxes for reflections
    const e = new T.Scene(), B = (c, x, y, z, a, b) => { const m = new T.Mesh(new T.PlaneGeometry(a, b), new T.MeshBasicMaterial({ color: new T.Color(...c), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); }; e.add(new T.Mesh(new T.SphereGeometry(20, 24, 12), new T.MeshBasicMaterial({ color: '#22383b', side: T.BackSide }))); B([7, 6.6, 6], 0, 9, 3, 9, 6); B([4, 4.3, 4.6], -10, 3, 5, 4, 9); B([3.2, 2.6, 2], 10, 2, 4, 4, 9); B([.8, .9, .9], 0, -8, 0, 14, 14); const P = new T.PMREMGenerator(w.r); s.environment = P.fromScene(e, .02).texture; P.dispose();
    const key = this.key = new T.DirectionalLight('#fff1dc', 2.3); key.position.set(4.5, 8, 7); key.castShadow = true; key.shadow.mapSize.set(w.lite ? 1024 : 2048, w.lite ? 1024 : 2048); const c = key.shadow.camera; c.left = -6; c.right = 6; c.top = 6; c.bottom = -6; c.near = 1; c.far = 26; key.shadow.bias = -.0008; key.shadow.normalBias = .03; s.add(key, new T.HemisphereLight('#bfdfe4', '#31423f', .55)); const rim = new T.DirectionalLight('#8fd0ff', .9); rim.position.set(-6, 3, -6); s.add(rim);
    const fl = new T.Mesh(new T.CylinderGeometry(6.4, 6.7, .3, 90), new T.MeshStandardMaterial({ color: '#2b484c', roughness: .85, metalness: 0 })); fl.position.y = -3.15; fl.receiveShadow = true; s.add(fl); const ring = new T.Mesh(new T.TorusGeometry(6.42, .03, 8, 120), new T.MeshBasicMaterial({ color: new T.Color(1.5, .5, .12) })); ring.rotation.x = PI / 2; ring.position.y = -3; s.add(ring);
    this.pinBox = document.createElement('div'); this.pinBox.className = 'pins'; root.append(this.pinBox); this.bind();
  }
  bind() { // drag to turn, wheel or pinch to zoom
    const P = new Map(); let pd = 0; const el = this.root; el.addEventListener('pointerdown', e => { if (e.target.closest('button,input,.trycard,.inh')) return; P.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture?.(e.pointerId); this.idle = -1e9; });
    el.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) return; if (P.size === 1) { const k = .0055; this.o.yaw = clamp(this.o.yaw - (e.clientX - q[0]) * k, -1.15, 1.15); this.o.pitch = clamp(this.o.pitch + (e.clientY - q[1]) * k, -.35, .95); this.to = null; } P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) this.zoom(pd / d); pd = d; } });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => { P.delete(e.pointerId); pd = 0; }); el.addEventListener('wheel', e => { if (e.target.closest('.trycard')) return; this.zoom(Math.exp(e.deltaY * .001)); e.preventDefault(); }, { passive: false });
  }
  zoom(k) { this.o.d = clamp(this.o.d * k, 4.5, 20); this.to = null; }
  open(id, o = {}) {
    if (!MODELS[id]) return false; if (this.id !== id) { this.k?.dispose(); const D = MODELS[id]; this.k = new Kit(this.s, this.w.lite); this.D = D; this.v = D.ctl?.v0 ?? .5; this.on = false; this.api = D.build(this.k, this) || {}; this.k.finish(); this.k.bang = () => this.w.bang?.(id); this.id = id; this.pinBox.innerHTML = ''; this.pe = this.k.pins.map((q, i) => { const e = document.createElement('button'); e.className = 'pn' + (q.dx < 0 ? ' l' : ''); e.dataset.pin = i; e.innerHTML = `<i></i><u></u><b>${q.name}</b>`; e.style.setProperty('--dx', q.dx + 'px'); e.style.setProperty('--dy', q.dy + 'px'); e.style.setProperty('--ln', Math.hypot(q.dx, q.dy) + 'px'); e.style.setProperty('--an', Math.atan2(q.dy, q.dx) + 'rad'); this.pinBox.append(e); return e; }); const c = D.cam || {}; this.home = { yaw: .34, pitch: .13, d: 12, x: 0, y: 0, ...c }; Object.assign(this.o, this.home, { yaw: this.home.yaw - .5, d: this.home.d * 1.25 }); this.to = { ...this.home }; this.t = 0; this.val(this.v); }
    this.lesson = !!o.lesson; this.focus(o.focus ?? null); if (o.v != null) this.val(o.v); this.idle = 0; return true;
  }
  close() { this.k?.dispose(); this.k = null; this.id = null; this.pinBox.innerHTML = ''; this.w.r.shadowMap.needsUpdate = true; }
  val(v) { this.v = v; this.api?.set?.(v); }
  toggle(b) { this.on = b; this.api?.toggle?.(b); }
  status() { return this.api?.status?.() || { s: 'ok', t: '', r: [] }; }
  // show only some labels, and look at them
  focus(ids) { this.foc = ids; (this.pe || []).forEach((e, i) => { const on = !ids || ids.includes(this.k.pins[i].id); e.hidden = !on; e.classList.toggle('one', !!ids && ids.length === 1); }); if (ids && ids.length) { const L = this.k.pins.filter(q => ids.includes(q.id)); if (L.length) { const c = L.reduce((a, q) => a.add(q.p), V(0, 0, 0)).multiplyScalar(1 / L.length), n = L.length === 1; this.to = { yaw: this.home.yaw * .7, pitch: this.home.pitch, d: this.home.d * (n ? .74 : .9), x: c.x * (n ? .55 : .3), y: c.y * (n ? .5 : .3) + this.home.y * (n ? .5 : .7) }; } } else if (this.home) this.to = { ...this.home }; }
  frame(dt) {
    if (!this.k) return; this.t += dt; this.idle += dt; const o = this.o, k = Math.min(1, dt * 2.6); if (this.to) for (const q in this.to) o[q] = lerp(o[q], this.to[q], k); const sway = this.idle > 0 && !this.still ? Math.sin(this.t * .22) * .13 : 0, W = this.w.wh[0], H = this.w.wh[1], asp = W / H, fit = this.fit = lerp(this.fit || 1, this.want || 1, Math.min(1, dt * 4)), pad = Math.max(asp < 1 ? 1.75 : asp < 1.5 ? 1.18 : 1, asp < 1 ? fit * 1.15 : fit);
    if (this.cam.aspect !== asp) { this.cam.aspect = asp; this.cam.updateProjectionMatrix(); } const y = o.yaw + sway, d = o.d * pad, cp = Math.cos(o.pitch), lift = this.drop || 0; this.cam.position.set(o.x + Math.sin(y) * cp * d, o.y + Math.sin(o.pitch) * d - lift, Math.cos(y) * cp * d); this.cam.lookAt(o.x, o.y - lift, 0); this.cam.updateMatrixWorld(); this.k.step(Math.min(dt, .05), this.t);
    const v = V(0, 0, 0); (this.pe || []).forEach((e, i) => { if (e.hidden) return; const q = this.k.pins[i]; v.copy(q.p).project(this.cam); const sx = (v.x * .5 + .5) * W; e.style.transform = `translate(${sx.toFixed(1)}px,${((.5 - v.y * .5) * H).toFixed(1)}px)`; if (W < 900) { const b = e.lastChild, wd = e._w || (e._w = b.offsetWidth), x0 = sx + q.dx * (W < 821 ? .55 : 1) - (q.dx < 0 ? wd : 0); b.style.marginLeft = (x0 < 6 ? 6 - x0 : x0 + wd > W - 6 ? W - 6 - wd - x0 : 0).toFixed(0) + 'px'; } });
    this.draw();
  }
  draw() { const w = this.w; if (w.hold) return; w.r.info.reset(); w.r.shadowMap.needsUpdate = true; if (w.usePost) w.post.render(this.s, this.cam, 1.02, 1.05); else { w.r.toneMappingExposure = 1; w.r.render(this.s, this.cam); } }
}
