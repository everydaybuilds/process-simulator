// Peng-Robinson thermodynamics for the plant simulator. Units: K, bara, kmol, kJ, kg, m3.
export const R = 8.314462618;            // kJ/kmol/K  (= 0.08314 m3 bar/kmol/K *100)
const RB = 0.08314462618;                // m3 bar/kmol/K
const KW = (tb, sg) => Math.cbrt(tb * 1.8) / sg;
// Lee-Kesler critical properties for petroleum fractions (Tb in K, SG at 15.6 C)
function pseudo(name, mw, tb, sg) {
  const T = tb * 1.8, K = KW(tb, sg);
  const Tc = (341.7 + 811 * sg + (0.4244 + 0.1174 * sg) * T + (0.4669 - 3.2623 * sg) * 1e5 / T) / 1.8;
  const lnP = 8.3634 - 0.0566 / sg - (0.24244 + 2.2898 / sg + 0.11857 / sg ** 2) * 1e-3 * T
    + (1.4685 + 3.648 / sg + 0.47227 / sg ** 2) * 1e-7 * T * T - (0.42019 + 1.6977 / sg ** 2) * 1e-10 * T ** 3;
  const Pc = Math.exp(lnP) * 0.0689476, tr = tb / Tc;
  let w;
  if (tr < 0.8) w = (-Math.log(Pc / 1.01325) - 5.92714 + 6.09648 / tr + 1.28862 * Math.log(tr) - 0.169347 * tr ** 6)
    / (15.2518 - 15.6875 / tr - 13.4721 * Math.log(tr) + 0.43577 * tr ** 6);
  else w = -7.904 + 0.1352 * K - 0.007465 * K * K + 8.359 * tr + (1.408 - 0.01063 * K) / tr;
  // Kesler-Lee ideal-gas Cp, Btu/lb/R with T in R -> kJ/kmol/K with T in K
  const f = 4.1868 * mw;
  const cp = [f * (-0.32646 + 0.02678 * K), -f * (1.3892 - 1.2122 * K + 0.03803 * K * K) * 1e-4 * 1.8, -f * 1.5393e-7 * 3.24, 0];
  return { name, mw, Tc, Pc, w, cp, rho: sg * 999, tb };
}
export const COMP = [
  { name: 'N2',  mw: 28.014, Tc: 126.2, Pc: 34.0,  w: 0.0377, cp: [31.15, -1.357e-2, 2.680e-5, -1.168e-8], zra: 0.2900 },
  { name: 'CO2', mw: 44.010, Tc: 304.13,Pc: 73.77, w: 0.2239, cp: [19.80, 7.344e-2, -5.602e-5, 1.715e-8], zra: 0.2736 },
  { name: 'C1',  mw: 16.043, Tc: 190.56,Pc: 45.99, w: 0.0115, cp: [19.25, 5.213e-2, 1.197e-5, -1.132e-8], zra: 0.2876 },
  { name: 'C2',  mw: 30.070, Tc: 305.32,Pc: 48.72, w: 0.0995, cp: [5.409, 1.781e-1, -6.938e-5, 8.713e-9], zra: 0.2789 },
  { name: 'C3',  mw: 44.097, Tc: 369.83,Pc: 42.48, w: 0.1523, cp: [-4.224, 3.063e-1, -1.586e-4, 3.215e-8], rho: 507 },
  { name: 'iC4', mw: 58.123, Tc: 407.8, Pc: 36.40, w: 0.1835, cp: [-1.390, 3.847e-1, -1.846e-4, 2.895e-8], rho: 563 },
  { name: 'nC4', mw: 58.123, Tc: 425.12,Pc: 37.96, w: 0.2002, cp: [9.487, 3.313e-1, -1.108e-4, -2.822e-9], rho: 584 },
  { name: 'iC5', mw: 72.150, Tc: 460.4, Pc: 33.80, w: 0.2275, cp: [-9.525, 5.066e-1, -2.729e-4, 5.723e-8], rho: 625 },
  { name: 'nC5', mw: 72.150, Tc: 469.7, Pc: 33.70, w: 0.2515, cp: [-3.626, 4.873e-1, -2.580e-4, 5.305e-8], rho: 631 },
  { name: 'C6',  mw: 86.177, Tc: 507.6, Pc: 30.25, w: 0.3013, cp: [-4.413, 5.820e-1, -3.119e-4, 6.494e-8], rho: 664 },
  pseudo('C7-C10', 110, 400, 0.745),
  pseudo('C11-C18', 200, 555, 0.830),
  pseudo('C19+', 420, 780, 0.925),
];
export const N = COMP.length, MW = COMP.map(c => c.mw);
const k = Array.from({ length: N }, () => new Float64Array(N));
const setk = (i, j, v) => { k[i][j] = k[j][i] = v; };
for (let j = 2; j < N; j++) { setk(0, j, j < 4 ? 0.035 : 0.09); setk(1, j, 0.115); }
setk(0, 1, -0.02); setk(2, 10, 0.03); setk(2, 11, 0.04); setk(2, 12, 0.055); setk(3, 11, 0.01); setk(3, 12, 0.015);
const ac = COMP.map(c => 0.45724 * (RB * c.Tc) ** 2 / c.Pc), b = COMP.map(c => 0.0778 * RB * c.Tc / c.Pc);
const m = COMP.map(c => c.w <= 0.49 ? 0.37464 + 1.54226 * c.w - 0.26992 * c.w ** 2 : 0.379642 + 1.48503 * c.w - 0.164423 * c.w ** 2 + 0.016666 * c.w ** 3);
const S2 = Math.SQRT2;

function cubic(A, B, liquid) {            // PR compressibility
  const c2 = B - 1, c1 = A - 3 * B * B - 2 * B, c0 = -(A * B - B * B - B ** 3);
  const q = (c2 * c2 - 3 * c1) / 9, r = (2 * c2 ** 3 - 9 * c2 * c1 + 27 * c0) / 54;
  if (r * r < q ** 3) {
    const t = Math.acos(r / Math.sqrt(q ** 3)), s = -2 * Math.sqrt(q);
    const z = [0, 1, 2].map(n => s * Math.cos((t + 2 * Math.PI * (n - 1)) / 3) - c2 / 3).sort((a, b) => a - b);
    return liquid ? (z[0] > B ? z[0] : z[1] > B ? z[1] : z[2]) : z[2];
  }
  const a = -Math.sign(r) * Math.cbrt(Math.abs(r) + Math.sqrt(r * r - q ** 3));
  return a + (a ? q / a : 0) - c2 / 3;
}
// fugacity coefficients, Z, enthalpy (kJ/kmol, ideal gas 298.15 K datum), density
export function phase(T, P, x, liquid) {
  const a = new Float64Array(N), sa = new Float64Array(N), da = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const s = 1 + m[i] * (1 - Math.sqrt(T / COMP[i].Tc));
    a[i] = ac[i] * s * s; sa[i] = Math.sqrt(a[i]);
    da[i] = -ac[i] * m[i] * s / Math.sqrt(T * COMP[i].Tc);
  }
  let am = 0, bm = 0, dam = 0; const sum = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    bm += x[i] * b[i]; let s = 0, d = 0;
    for (let j = 0; j < N; j++) { const t = x[j] * sa[i] * sa[j] * (1 - k[i][j]); s += t; d += t * 0.5 * (da[i] / a[i] + da[j] / a[j]); }
    sum[i] = s; am += x[i] * s; dam += x[i] * d;
  }
  const A = am * P / (RB * T) ** 2, B = bm * P / (RB * T), Z = cubic(A, B, liquid);
  const L = Math.log((Z + (1 + S2) * B) / (Z + (1 - S2) * B));
  const lnphi = new Float64Array(N); let hig = 0, mw = 0, cs = 0, sig = 0;
  for (let i = 0; i < N; i++) {
    lnphi[i] = b[i] / bm * (Z - 1) - Math.log(Z - B) - A / (2 * S2 * B) * (2 * sum[i] / am - b[i] / bm) * L;
    const c = COMP[i].cp, h = t => t * (c[0] + t * (c[1] / 2 + t * (c[2] / 3 + t * c[3] / 4)));
    hig += x[i] * (h(T) - h(298.15)); mw += x[i] * MW[i]; cs += x[i] * shift[i];
  }
  const Hdep = R * T * (Z - 1) + (T * dam - am) / (2 * S2 * bm) * L * 100;
  const v = Z * RB * T / P - cs;          // volume-translated, m3/kmol
  return { Z, lnphi, h: hig + Hdep, mw, v, rho: mw / v, vb: Z * RB * T / P / bm };
}
const shift = new Float64Array(N);
for (let i = 0; i < N; i++) {              // Peneloux shift: matched to liquid density at 15.6 C, or Rackett for light gases
  const c = COMP[i];
  if (c.zra) { shift[i] = 0.40768 * RB * c.Tc / c.Pc * (0.29441 - c.zra); continue; }
  const x = new Float64Array(N); x[i] = 1;
  const P = i < 8 ? 12 : 1.01325, p = phase(288.7, P, x, true);
  shift[i] = p.v - c.mw / c.rho;
}
const norm = z => { let s = 0; for (const v of z) s += v; return Float64Array.from(z, v => v / s); };
export function rr(z, K) {                 // Rachford-Rice, bisection-safeguarded Newton
  let g0 = 0, g1 = 0;
  for (let i = 0; i < N; i++) { g0 += z[i] * (K[i] - 1); g1 += z[i] * (1 - 1 / K[i]); }
  if (g0 <= 0) return 0; if (g1 >= 0) return 1;
  let lo = 0, hi = 1, V = 0.5;
  for (let n = 0; n < 60; n++) {
    let f = 0, d = 0;
    for (let i = 0; i < N; i++) { const e = K[i] - 1, q = 1 + V * e; f += z[i] * e / q; d -= z[i] * e * e / (q * q); }
    if (f > 0) lo = V; else hi = V;
    let nv = V - f / d; if (!(nv > lo && nv < hi)) nv = (lo + hi) / 2;
    if (Math.abs(nv - V) < 1e-13) return nv; V = nv;
  }
  return V;
}
export const wilson = (T, P) => COMP.map(c => c.Pc / P * Math.exp(5.373 * (1 + c.w) * (1 - c.Tc / T)));
export function flash(T, P, z0, K0, tol = 1e-9, nmax = 300) {      // isothermal flash of mole fractions
  const z = norm(z0); let K = K0 ? Float64Array.from(K0) : Float64Array.from(wilson(T, P)), V, x, y, pl, pv;
  for (let n = 0; n < nmax; n++) {
    V = rr(z, K); x = new Float64Array(N); y = new Float64Array(N);
    for (let i = 0; i < N; i++) { x[i] = z[i] / (1 + V * (K[i] - 1)); y[i] = K[i] * x[i]; }
    x = norm(x); y = norm(y); pl = phase(T, P, x, true); pv = phase(T, P, y, false);
    let e = 0;
    for (let i = 0; i < N; i++) { const l = pl.lnphi[i] - pv.lnphi[i]; if (z[i] > 1e-12) e = Math.max(e, Math.abs(l - Math.log(K[i]))); K[i] = Math.exp(l); }
    if (e < tol) break;
  }
  if (V <= 0 || V >= 1) { let tr = 0; for (let i = 0; i < N; i++) if (z[i] > 1e-12) tr = Math.max(tr, Math.abs(Math.log(K[i]))); if (tr < 0.02) V = phase(T, P, z, false).vb > 3.95 ? 1 : 0; } // trivial root: tell gas from liquid by volume
  if (V <= 0) { x = z; pl = phase(T, P, z, true); } if (V >= 1) { y = z; pv = phase(T, P, z, false); }
  return { T, P, V, x, y, K, L: pl, G: pv, h: (V > 0 ? V * pv.h : 0) + (V < 1 ? (1 - V) * pl.h : 0) };
}
export function flashPH(P, z, h, Tg = 330) { // adiabatic flash
  let a = Tg, fa = flash(a, P, z), ea = fa.h - h, t = a - ea / 250, lo = 150, hi = 900;
  if (Math.abs(ea) < 0.01) return fa;
  for (let n = 0; n < 60; n++) {
    if (ea > 0) hi = Math.min(hi, a); else lo = Math.max(lo, a);
    if (!(t > lo && t < hi)) t = (lo + hi) / 2;
    const f = flash(t, P, z, fa.V > 0 && fa.V < 1 ? fa.K : undefined), e = f.h - h;
    if (Math.abs(e) < 0.01) return f;
    const nt = t - e * (t - a) / (e - ea); a = t; ea = e; fa = f; t = nt;
  }
  return fa;
}
export function bubbleP(T, z) {
  let lo = 1e-4, hi = 200; for (let n = 0; n < 60; n++) { const p = Math.sqrt(lo * hi), f = flash(T, p, z); if (f.V > 0) lo = p; else hi = p; } return Math.sqrt(lo * hi);
}
export function vpcr(T, z, ratio) {        // pressure at a given vapour/liquid volume ratio (ratio 4 at 37.8 C ~ RVP)
  let lo = 1e-3, hi = 100;
  for (let n = 0; n < 50; n++) { const p = Math.sqrt(lo * hi), f = flash(T, p, z), r = f.V <= 0 ? 0 : f.V >= 1 ? 1e9 : f.V * f.G.v / ((1 - f.V) * f.L.v); if (r > ratio) lo = p; else hi = p; }
  return Math.sqrt(lo * hi);
}
// water content of sweet gas, Bukacek correlation: mg/Sm3 (15 C, 1 atm)
export function psatW(T) { return Math.exp(23.1964 - 3816.44 / (T - 46.13)) / 1e5 ; } // Antoine, bar
export function waterContent(T, P) {
  const tf = T * 1.8 - 459.67, pp = P * 14.5038, B = 10 ** (-3083.87 / (tf + 459.67) + 6.69449);
  return (47484 * psatW(T) * 14.5038 / pp + B) * 16.018 * 1.0;  // lb/MMscf -> mg/m3
}
export const mwOf = z => { let s = 0; for (let i = 0; i < N; i++) s += z[i] * MW[i]; return s; };
export { norm };
