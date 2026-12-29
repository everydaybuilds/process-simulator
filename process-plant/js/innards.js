// What is inside the vessels and machines: weirs, tubes, trays, coils and rotors. Drawn only while the shells are see-through.
const T = window.THREE, PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z);
export function innards(b) {
  const g = new T.Group(); g.visible = false; b.s.add(g); b.groups = b.groups || {}; b.groups.inn = g; const old = b.grp; b.grp = 'inn';
  const M = (c, e, r = .45, m = .45, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: e, envMapIntensity: .8, ...o });
  Object.assign(b.m, { xs: M('#b4c6c9', .10), xt: M('#dc9352', .20), xh: M('#ea5f28', .55, .5, .2), xb: M('#69aede', .28, .4, .2), xm: M('#e6efed', .12, .9, 0, { transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false }) });
  // a plate across a horizontal drum, from height h0 to h1 above its bottom
  const seg = (mat, x, y, z, R, h0, h1, t) => { const n = 18, a = h => Math.asin(Math.max(-1, Math.min(1, (h - R) / R))), a0 = a(h0), a1 = a(h1), P = []; for (let i = 0; i <= n; i++) { const q = a0 + (a1 - a0) * i / n; P.push([Math.cos(q) * R, Math.sin(q) * R]); } for (let i = n; i >= 0; i--) { const q = a0 + (a1 - a0) * i / n; P.push([-Math.cos(q) * R, Math.sin(q) * R]); } const s = new T.Shape(); s.moveTo(...P[0]); P.slice(1).forEach(q => s.lineTo(...q)); const e = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); e.rotateY(PI / 2); e.translate(-t / 2, 0, 0); b.put(e, mat, x, y, z); };
  const tube = (P, r, m) => b.pipeS(P, r, m), cross = (x, y, z, w = .5) => { b.bx('xs', x, y, z, w, .22, .025); b.bx('xs', x, y, z, .025, .22, w); };
  // V-101: inlet diverter, calming baffle, weir, mist pad, vortex breakers
  b.bx('xs', -54.6, 4.12, 16, 1.2, .05, 1.3); for (const s of [-1, 1]) b.bx('xs', -54.6, 4.3, 16 + s * .65, 1.2, .4, .04); b.bx('xs', -54.02, 4.3, 16, .04, .4, 1.3); seg('xm', -53, 3.4, 16, 1.54, 0, 2.35, .05); seg('xs', -47.8, 3.4, 16, 1.54, 0, 1.32, .05); seg('xm', -46.35, 3.4, 16, 1.54, 2.3, 3.06, .24); seg('xs', -46.5, 3.4, 16, 1.55, 2.26, 2.34, .1); cross(-46.5, 1.98, 16); cross(-49, 1.98, 16, .4);
  // E-201: tubes and baffles in both shells
  for (const y of [1.75, 3.15]) { for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const u = (i + (j & 1) * .5) * .125, v = j * .108; if (Math.hypot(u, v) < .43) b.cy(j > 0 ? 'xt' : 'xb', -32, y + v, 21 + u, .028, 6.3, 'x', .028, 6); } for (let k = 0; k < 7; k++) seg('xs', -34.6 + k * .82, y, 21, .53, k % 2 ? .3 : 0, k % 2 ? 1.06 : .76, .025); b.cy('xs', -29.3, y, 21, .54, .06, 'x', .54, 32); }
  // E-202: hot U tubes and the overflow weir
  for (let k = -3; k <= 3; k++) for (const d of [.12, .27, .42]) { const z = 23.5 + k * .15; if (Math.hypot(k * .15, d) < .6) tube([[-14.7, 2.15 + d, z], [-10.35 + d, 2.15 + d, z], [-10.35 + d, 2.15 - d, z], [-14.7, 2.15 - d, z]], .03, 'xh'); } for (const x of [-13.2, -12, -10.9]) seg('xs', x, 2.6, 23.5, 1.06, 0, 1.1, .025); seg('xs', -9.55, 2.6, 23.5, 1.07, 0, 1.3, .05);
  // T-201 and T-401: trays with downcomers, mist pads
  for (let i = 0; i < 10; i++) { const y = 4.5 + i * 1.75, s = i % 2 ? 1 : -1; b.cy('xs', -20, y - .05, 18, 1.36, .04, 'y', 1.36, 30); b.bx('xs', -20 + s * .86, y - .62, 18, .03, 1.42, 2.05); b.bx('xs', -20 + s * .86, y + .07, 18, .03, .2, 2.05); } b.cy('xm', -20, 23.3, 18, 1.36, .2, 'y', 1.36, 30);
  for (let i = 0; i < 8; i++) { const y = 5.5 + i * 1.2, s = i % 2 ? 1 : -1; b.cy('xs', 52, y - .05, -13, .61, .035, 'y', .61, 22); b.bx('xs', 52 + s * .4, y - .42, -13, .025, .95, .9); for (let k = 0; k < 6; k++) b.cy('xs', 52 + Math.cos(k * PI / 3) * .3, y + .03, -13 + Math.sin(k * PI / 3) * .3, .07, .09, 'y', .05, 8); } b.cy('xm', 52, 15.3, -13, .61, .2, 'y', .61, 22); b.cy('xs', 52, 4.4, -13, .61, .04, 'y', .61, 22);
  // catch drums: mist pads
  for (const [x, z, R, y] of [[16, -13, .86, 5.7], [38.5, -12, .71, 4.95], [44, -12, .66, 4.7], [2, -13, .56, 4.05]]) { b.cy('xm', x, y, z, R, .2, 'y', R, 26); b.cy('xs', x, y - .14, z, R, .03, 'y', R, 26); }
  // H-501: radiant coil on both walls, convection bank above
  for (const s of [-1, 1]) { const P = []; for (let i = 0; i < 9; i++) { const y = 2.95 + i * .5, a = i % 2 ? 3.25 : -3.25; P.push([-44 + a, y, -20 + s * 2.5], [-44 - a, y, -20 + s * 2.5]); } tube(P, .085, 'xh'); } for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) b.cy(j > 2 ? 'xt' : 'xh', -44, 9.4 + j * .5, -21.1 + i * .44, .06, 4.2, 'x', .06, 8);
  // tanks: roof columns, inlet diffuser, suction elbow
  for (const x of [50, 98]) { b.cy('xs', x, 7.4, 56, .2, 14.2, 'y', .2, 12); for (let i = 0; i < 6; i++) b.cy('xs', x + Math.cos(i * PI / 3) * 9, 7.1, 56 + Math.sin(i * PI / 3) * 9, .16, 13.5, 'y', .16, 10); b.tor('xs', x, 13.7, 56, 9, .1, 'y', PI * 2, 48); tube([[x - 16, 1.05, 56], [x - 11, 1.05, 56], [x - 11, .7, 56], [x - 11, .7, 60]], .14, 'xt'); }
  // K-301: two rotors
  const R = b.rotors = []; for (const [x, r, L, n] of [[22, .66, 2.9, 4], [26.6, .52, 2.6, 4]]) { const q = new T.Group(); q.position.set(x, 2.05, -17); g.add(q); const k = 'rot' + R.length; b.groups[k] = q; R.push(q); b.grp = k; b.cy('xs', 0, 0, 0, .1, L, 'x', .1, 16); for (let i = 0; i < n; i++) { const X = -.75 + i * .48; b.cy('xt', X + .12, 0, 0, r, .035, 'x', r, 36); const c = new T.CylinderGeometry(.16, r * .93, .2, 28, 1, true); c.rotateZ(PI / 2); b.put(c, 'xs', X - .02, 0, 0); for (let j = 0; j < 12; j++) { const a = j / 12 * 2 * PI, G = new T.BoxGeometry(.13, r * .62, .02); G.translate(0, r * .64, 0); G.rotateX(a); b.put(G, 'xt', X + .05, 0, 0); } } } b.grp = 'inn';
  b.grp = old; b.dyn.push(dt => { if (g.visible) for (const q of R) q.rotation.x += dt * 9 * (b.p.s.k301?.N || 0); });
}
// after the parts are merged: lit from everywhere, casting nothing
export const settle = b => b.groups.inn.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; } });
