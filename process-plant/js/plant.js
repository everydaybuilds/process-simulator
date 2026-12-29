// Dynamic model of the whole plant. Pure simulation: no graphics, runs in Node for testing.
// State lives in this.s as plain JSON. Flows are kmol/s and kg/s inside, engineering units in this.t.
import * as th from './thermo.js';
import { ALARMS, FEED, DES } from './data.js';
const N = th.N, A = 1.01325, K0 = 273.15, RB = 0.0831446, MW = th.MW, abs = Math.abs;
export const DT = 0.25;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, zero = () => new Array(N).fill(0);
const sum = v => { let s = 0; for (let i = 0; i < N; i++) s += v[i]; return s; };
const mwt = v => { let s = 0, m = 0; for (let i = 0; i < N; i++) { s += v[i]; m += v[i] * MW[i]; } return s > 0 ? m / s : 24; };
const lag = (x, y, tau, dt = DT) => x + (y - x) * Math.min(1, dt / tau);
const sq = x => x >= 0 ? Math.sqrt(x) : -Math.sqrt(-x);
const FZ = FEED, F0 = sum(FEED), FM = FEED.reduce((a, v, i) => a + v * MW[i], 0);
// ---- controllers: [tag, measured tag, span, direction (+1 = output rises when PV is above SP), gain, reset s, output, eu lo, eu hi]
export const PIDS = {
  'LIC-101': ['LI-101', 2, 1, 1.6, 150, 'LV-101', 0, 3], 'LIC-102': ['LI-102', 1.2, 1, 1.6, 200, 'LV-102', 0, 1.5],
  'PIC-101A': ['PI-101', 6, 1, 3.0, 60, 'SIC-301', 0, 16], 'PIC-101B': ['PI-101', 6, 1, 3.5, 40, 'PV-101B', 0, 16],
  'TIC-201': ['TI-201', 100, 1, .8, 90, 'TV-201', 0, 150], 'TIC-202': ['TI-202', 60, -1, 1.7, 260, 'FIC-201', 0, 200],
  'FIC-201': ['FI-201', 320, -1, .5, 12, 'FV-201', 0, 320], 'PIC-201': ['PI-201', 4, -1, 1.8, 60, 'PV-205', 0, 8],
  'PIC-204': ['PI-201', 4, 1, 4, 40, 'PV-204', 0, 8], 'LIC-201': ['LI-201', 100, 1, 1.2, 240, 'LV-201', 0, 100],
  'TIC-203': ['TI-203', 60, 1, 1.4, 60, 'E-203', 0, 120], 'TIC-303': ['TI-305', 80, 1, 1.0, 50, 'E-303', 0, 160],
  'UIC-301': ['UX-301', 60, -1, 2.6, 14, 'FV-301', -50, 100], 'UIC-302': ['UX-302', 60, -1, 2.6, 14, 'FV-302', -50, 100],
  'TIC-301': ['TI-306', 80, 1, 1.0, 50, 'E-301', 0, 160], 'TIC-302': ['TI-307', 80, 1, 1.0, 50, 'E-302', 0, 160],
  'PIC-401': ['PI-401', 12, 1, 1.6, 40, 'PV-401', 0, 90], 'LIC-401': ['LI-401', 100, 1, 1, 200, 'LV-401', 0, 100],
  'FIC-402': ['FI-402', 4, -1, .5, 10, 'P-402', 0, 4], 'TIC-402': ['TI-402', 80, -1, 2.5, 200, 'A-401', 0, 260],
  'FIC-401': ['FI-401', 500, -1, 2, 15, 'FV-401', 0, 600], 'PIC-403': ['PI-403', 40, 1, .8, 20, 'PV-403', 0, 45],
  'TIC-501': ['TI-501', 140, -1, 2.6, 420, 'FV-501', 0, 300], 'AIC-501': ['AI-501', 21, -1, .5, 20, 'CAF-501', 0, 21],
  'PIC-701': ['PI-701', 5, -1, 1, 8, 'PCV-701', 0, 8], 'LIC-601': ['LI-601', 100, 1, 1, 120, 'LV-601', 0, 100],
};
const SP0 = { 'LIC-101': 1.8, 'LIC-102': .8, 'PIC-101A': 10, 'PIC-101B': 10.8, 'TIC-201': 90, 'TIC-202': 133.6, 'FIC-201': 277, 'PIC-201': 3, 'PIC-204': 3.5, 'LIC-201': 50, 'TIC-203': 45, 'TIC-303': 45, 'UIC-301': 10, 'UIC-302': 10, 'TIC-301': 45, 'TIC-302': 45, 'PIC-401': 71, 'LIC-401': 50, 'FIC-402': 1.8, 'TIC-402': 200, 'FIC-401': 142, 'PIC-403': 25, 'TIC-501': 220, 'AIC-501': 3, 'PIC-701': 4, 'LIC-601': 50 };
// ---- valves: stroke time s, failure position (0 closed, 1 open)
export const VALVES = { 'LV-101': [8, 0], 'LV-102': [6, 0], 'PV-101B': [2.5, 1], 'LV-201': [8, 0], 'FV-201': [8, 0], 'TV-201': [8, 0], 'PV-204': [3, 1], 'PV-205': [5, 1], 'FV-301': [2, 1], 'FV-302': [2, 1], 'PV-401': [6, 0], 'PV-403': [8, 0], 'FV-401': [4, 1], 'PCV-701': [4, 1], 'FV-501': [5, 0], 'LV-401': [5, 0], 'LV-601': [6, 0], 'CAF-501': [5, 1] };
export const ESDV = { 'ESDV-101': 'Well fluid inlet', 'ESDV-102': 'Oil from V-101', 'ESDV-103': 'Water from V-101', 'ESDV-401': 'Gas export', 'ESDV-402': 'Crude to tank', 'ESDV-701': 'Fuel gas to H-501' };
export const HAND = { 'HV-100': 'Well choke', 'HV-211': 'P-201A suction', 'HV-221': 'P-201B suction', 'HV-411': 'P-401A suction', 'HV-412': 'P-401A discharge', 'HV-421': 'P-401B suction', 'HV-422': 'P-401B discharge', 'HV-302': 'K-302 suction', 'HV-402': 'Lean glycol to T-401', 'HV-101': 'Block valve under PSV-101', 'HV-701': 'Fuel gas to V-701' };
export const MOTORS = { 'K-301': 'Export gas compressor', 'K-302': 'Flash gas compressor', 'P-201A': 'Stabilised crude pump A', 'P-201B': 'Stabilised crude pump B', 'P-401A': 'Crude export pump A', 'P-401B': 'Crude export pump B', 'P-501A': 'Hot oil pump A', 'P-501B': 'Hot oil pump B', 'K-901A': 'Instrument air compressor A', 'K-901B': 'Instrument air compressor B', 'P-402': 'Glycol pump', 'A-401': 'Glycol reboiler heater', 'E-203': 'Crude cooler fans', 'E-301': 'Stage 1 cooler fans', 'E-302': 'Stage 2 cooler fans', 'E-303': 'Flash gas cooler fans', 'H-501': 'Hot oil heater burner' };
const EFF = [['v', 'ESDV-101'], ['v', 'ESDV-102'], ['v', 'ESDV-103'], ['m', 'K-301'], ['m', 'K-302'], ['v', 'ESDV-401'], ['p', 'P-201'], ['v', 'ESDV-402'], ['p', 'P-401'], ['m', 'H-501'], ['m', 'A-401'], ['b', 'BDV']];
export const ALM = Object.fromEntries(ALARMS.map(a => [a[0], { tag: a[0], name: a[1], unit: a[2], LL: a[3][0], L: a[3][1], n: a[3][2], H: a[3][3], HH: a[3][4], trips: Object.fromEntries(a[4].map(t => [t[0], { why: t[1], eff: t[2] }])) }]));
ALM['LI-601'] = { tag: 'LI-601', name: 'V-601 level', unit: '%', LL: null, L: 20, n: 50, H: 80, HH: null, trips: {} };
ALM['AI-201'] = { tag: 'AI-201', name: 'Crude vapour pressure (RVP)', unit: 'psi', LL: null, L: null, n: 8, H: 9.5, HH: 10, trips: {} };
ALM['AI-501'] = { tag: 'AI-501', name: 'H-501 flue gas oxygen', unit: 'vol%', LL: null, L: 1.5, n: 3, H: null, HH: null, trips: {} };
ALM['AI-601'] = { tag: 'AI-601', name: 'Oil in produced water', unit: 'mg/L', LL: null, L: null, n: 18, H: 30, HH: null, trips: {} };
// LL trips stay inhibited until the plant has first come up through the low alarm
const RUNCOND = { 'PI-204': 'K-302', 'PI-301': 'K-301', 'BI-501': 'H-501', 'FI-501': 'H-501', 'PI-701': 'H-501' };
// ---- geometry
const seg = (h, D) => { const R = D / 2, x = clamp(h, 0, D), a = Math.acos((R - x) / R); return R * R * (a - Math.sin(2 * a) / 2); };
const VL = 12, VD = 3.2, tab = Array.from({ length: 321 }, (_, i) => seg(i / 100, VD) * VL);
const hOf = v => { if (v <= 0) return 0; if (v >= tab[320]) return 3.2; let lo = 0, hi = 320; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m] > v) hi = m; else lo = m; } return (lo + (v - tab[lo]) / (tab[hi] - tab[lo])) / 100; };
export const V101 = { D: VD, L: VL, vol: tab[320] };
const NST = 5, REBV = 40, KH1 = DES.K301.h1, KH2 = DES.K301.h2, QD1 = DES.K301.Q1 / 3600 / .9, QD2 = DES.K301.Q2 / 3600 / .9;
export const QS = .65;                                  // surge point, fraction of design flow coefficient
export const kmap = q => q >= QS ? 1.18 - 1.81 * Math.pow(q - QS, 2.2) : q >= 0 ? 1.18 - 1.136 * (QS - q) ** 2 : .7 + 5 * q * q;
const LHV = DES.H501.lhv * 1000;

export class Plant {
  constructor(state) { this.K = {}; this.t = {}; this.listeners = []; this.cache = {}; this.s = state ? JSON.parse(JSON.stringify(state)) : this.cold(); for (const k in HAND) if (this.s.h[k] == null) this.s.h[k] = 1; this.derive(); }
  get r() { return this.s.r || {}; }
  on(f) { this.listeners.push(f); }
  emit(type, tag, msg, data) { const e = { time: this.s.time, type, tag, msg, ...data }; this.s.log.push(e); if (this.s.log.length > 400) this.s.log.shift(); for (const f of this.listeners) f(e); }
  cold() {
    const n2 = v => { const a = zero(); a[0] = v; return a; }, Ta = 303;
    const s = { time: 0, log: [], in: {}, r: null, v101: { n: n2(96.5 * A / (RB * Ta)), T: Ta, Mw: 0, H: null, P: A }, col: { st: [], reb: { n: n2(.001), T: Ta, H: null }, g: n2(100 * A / (RB * Ta)), Tg: Ta },
      k301: { Q1: 0, Q2: 0, N: 0, n2: 20 * A / (RB * Ta), n3: 40 * A / (RB * Ta), T1: Ta, T2: Ta, surge: [], in: false, in2: false }, y: n2(1), lv: { V204: 5, V301: 5, V302: 5, V303: 5, V501: 50, V601: 0, V801: 5, V401: 50 },
      ho: { Ts: Ta, Tr: Ta, F: 0, Fr: 0 }, heater: { st: 'off', tm: 0, fl: 0, o2: 20.9, tube: Ta }, tk: { A: { h: 5, T: 313, n: null }, B: { h: 3.5, T: 308, n: null }, in: 'A', out: 'A', P: 10 }, ex: { Q: 0, Qr: 0, vib: 0 }, e: { Tc: Ta, Th: Ta, Tr: Ta, foul: 1 }, w201: 0, wc: { T305: Ta, T306: Ta, T307: Ta },
      teg: { T: 303, w: 900, F: 0 }, ia: { P: 1, }, fg: 0, w601: 18, rvp: 0, tvp: 0, flare: 0, fcomp: [0, 0, 0, 0], exp: { gas: 0, oil: 0 }, pow: true,
      m: {}, v: {}, x: {}, h: {}, pid: {}, alm: {}, arm: {}, esd: { active: {}, latched: {} }, byp: {},
      up: { slug: 0, choke: 1, wc: 1, feedT: 45, foul: 1, air: 35, iaLeak: 0, strA: 0, strB: 0, gasBlock: 0, k302eff: 1, fanFail: 0, pline: 70, fanF: 1 }, tot: { oil: 0, gas: 0, flare: 0, on: 0, off: 0, kwh: 0, trips: 0, psv: 0, blow: 0, spill: 0, fuel: 0 } };
    for (let i = 0; i < NST; i++) s.col.st.push({ n: n2(.001), T: Ta, H: null });
    for (const m in MOTORS) s.m[m] = { run: false, spd: 0, fault: false };
    for (const v in VALVES) s.v[v] = { pos: 0, cmd: 0 };
    for (const v of ['PV-101B', 'PV-204', 'FV-301', 'FV-302', 'FV-401', 'PV-205', 'CAF-501']) s.v[v] = { pos: 1, cmd: 1 };
    for (const v in ESDV) s.x[v] = { pos: 0, cmd: 0 }; s.x.BDV = { pos: 0, cmd: 0 };
    for (const h in HAND) s.h[h] = h === 'HV-100' ? 0 : 1; s.h['HV-421'] = 1;
    for (const p in PIDS) s.pid[p] = { m: p === 'FIC-201' ? 'C' : 'A', sp: SP0[p], op: 0, i: 0 };
    for (const a in ALM) s.alm[a] = { st: 0, ack: true, t: 0 };
    // both tanks start with on-spec crude so the export pump can run on day one
    const cr = [0, 0, 0, .002, 2.1, 1.1, 4.4, 2.7, 3.7, 5.8, 31.2, 28.8, 19.2]; const f = sum(cr); for (const k of 'AB') { const t = s.tk[k]; t.n = cr.map(x => x / f * t.h * 804 * 809 / 186.6); }
    return s;
  }
  // ---- helpers
  fl(slot, T, P, n) { const k = this.K[slot]; const f = th.flash(T, P, n, k && k.ok ? k.K : undefined, 1e-5, k && k.ok ? 8 : 60); this.K[slot] = { K: f.K, ok: f.V > 1e-5 && f.V < 1 - 1e-5 }; return f; }
  hOfN(T, P, n, slot) { const f = this.fl(slot, T, P, n); return f; }
  run(m) { const x = this.s.m[m]; return x.run ? x.spd : x.spd; }
  start(m) {
    const s = this.s, x = s.m[m], no = r => { this.emit('info', m, `${m} will not start: ${r}`); return r; };
    if (!s.pow) return no('no electrical power.'); if (x.fault) return no('motor fault. Use the standby.');
    const lt = this.lockout(m); if (lt) return no(`${lt} is still tripped. Clear it and reset the shutdown.`);
    if (m === 'K-301') { if (this.t['PI-301'] < 7) return no(`suction pressure is ${this.t['PI-301'].toFixed(1)} barg. It needs at least 7 barg.`); if (s.v['FV-301'].pos < .5 || s.v['FV-302'].pos < .5) return no('open both anti-surge valves first.'); if (s.lv.V301 > 60) return no('V-301 level is high.'); if (this.t['PI-303'] > 17) return no(`its discharge loop is still at ${this.t['PI-303'].toFixed(0)} barg. It vents to flare on its own. Wait until it is below 17 barg.`); s.k301.surge = []; }
    if (m === 'K-302' && this.t['PI-201'] < 1.8) return no(`suction pressure is ${this.t['PI-201'].toFixed(1)} barg. It needs at least 1.8 barg.`);
    if (m === 'H-501') { if (this.t['FI-501'] < 200) return no('hot oil flow is below 200 t/h. Start P-501 first.'); if (this.t['PI-701'] < 3) return no(`fuel gas header is ${this.t['PI-701'].toFixed(1)} barg. It needs at least 3 barg.`); if (s.x['ESDV-701'].pos < .9) { s.x['ESDV-701'].cmd = 1; } if (s.heater.st === 'off') { s.heater.st = 'purge'; s.heater.tm = 0; this.emit('info', m, 'H-501 air purge started. 30 s, then the burner lights.'); } x.run = true; return null; }
    x.run = true; this.emit('op', m, `${m} started`); return null;
  }
  stop(m, why) { const x = this.s.m[m]; if (!why && this.s.was) this.s.was[m] = false; if (m === 'H-501') { this.s.heater.st = 'off'; this.s.x['ESDV-701'].cmd = 0; } if (x.run) { x.run = false; this.emit(why ? 'trip' : 'op', m, `${m} ${why ? 'tripped by ' + why : 'stopped'}`, { why }); if (why) { this.s.tot.trips++; const kick = { 'K-301': ['PIC-101B', 72, 8], 'K-302': ['PIC-204', 60, 6] }[m]; if (kick && this.s.pid[kick[0]].m === 'A') { const q = this.s.pid[kick[0]]; q.op = kick[1]; q.i = null; this.s.v[PIDS[kick[0]][5]].kick = kick[2]; if (m === 'K-301') q.after = 62; } } } }
  esdv(v, open) { if (open) { const l = this.lockout(v); if (l) { this.emit('info', v, `${v} stays closed: ${l} is still tripped.`); return l; } } this.s.x[v].cmd = open ? 1 : 0; this.emit('op', v, `${v} ${open ? 'opened' : 'closed'}`); return null; }
  lockout(x) { const base = x.replace(/[AB]$/, ''); for (const k in this.s.esd.latched) { if (k === 'LSHH-101' && ['ESDV-102', 'ESDV-402', 'P-201'].includes(base === 'P-201' ? base : x)) continue; // the drain route out of a flooded V-101 stays available
      const e = this.s.esd.latched[k]; if (e.some(i => EFF[i][1] === x || EFF[i][1] === base)) return k; } return null; }
  setPid(p, o) { const q = this.s.pid[p], c = PIDS[p]; if (o.m) { if (o.m !== 'M') q.i = q.op / c[3] - 0; q.m = o.m; if (o.m === 'A') q.i = null; } if (o.sp != null) q.sp = clamp(o.sp, c[6], c[7]); if (o.op != null) { if (q.m !== 'M') { q.m = 'M'; } q.op = clamp(o.op, 0, 100); } }
  // tripping logic
  trip(key, eff, manual) {
    const s = this.s; if (s.esd.latched[key]) return; s.esd.latched[key] = eff; this.emit('trip', key, manual || `${key} trip`, { eff }); s.tot.trips++;
    for (const i of eff) { const [k, x] = EFF[i]; if (k === 'v') s.x[x].cmd = 0; else if (k === 'm') this.stop(x, key); else if (k === 'p') { this.stop(x + 'A', key); this.stop(x + 'B', key); } else s.x.BDV.cmd = 1; }
    if (key === 'LSLL-401') s.pid['LIC-401'].op = 0;
  }
  reset() { const s = this.s; let left = []; for (const k in s.esd.latched) { if (s.esd.active[k]) left.push(k); else delete s.esd.latched[k]; } if (!Object.keys(s.esd.latched).length) s.x.BDV.cmd = 0; this.emit('op', 'ESD', left.length ? `Reset refused. Still active: ${left.join(', ')}` : 'Shutdown system reset'); return left; }
  static tripTag(tag, lim) { return tag.replace('I-', 'S' + lim + '-'); }

  step() {
    const s = this.s, t = this.t, dt = DT, m = s.m, v = s.v, x = s.x, up = s.up, h = s.h, md = s.mod || {}; s.time += dt;
    const every = n => Math.round(s.time / dt) % Math.round(n / dt) === 0;
    // ---- power, motors, instrument air
    for (const k in m) { const q = m[k]; if (!s.pow && q.run) this.stop(k, 'JI-001'); const tau = k === 'K-301' ? (q.run ? 14 : 22) : k === 'K-302' ? 6 : 2.5; { const g = q.run ? 1 : 0; q.spd = clamp(q.spd + clamp(g - q.spd, -dt / tau, dt / tau), 0, 1); } if (abs(q.spd - (q.run ? 1 : 0)) < .02) q.spd = q.run ? 1 : 0; }
    if (!s.pow && !s.esd.latched['JI-001']) { s.esd.active['JI-001'] = true; this.trip('JI-001', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'Total power failure'); } if (s.pow) delete s.esd.active['JI-001'];
    if (!up.noAuto && s.ia.P < 6.2 + A && m['K-901A'].run && !m['K-901B'].run && !m['K-901B'].fault && s.pow && s.time > 60) { m['K-901B'].run = true; this.emit('info', 'K-901B', 'K-901B auto-started on low instrument air pressure'); }
    if (md.auto) for (const q of ['P-401', 'P-201', 'P-501']) for (const [A1, B1] of [['A', 'B'], ['B', 'A']]) { const w = s.was || (s.was = {}); if (w[q + A1] && !m[q + A1].run && !m[q + B1].run && !m[q + B1].fault && s.pow && !this.lockout(q + B1)) { m[q + B1].run = true; this.emit('info', q + B1, `${q}${B1} auto-started when ${q}${A1} stopped`); } } if (md.auto) for (const q of ['P-401', 'P-201', 'P-501']) for (const e of 'AB') s.was[q + e] = m[q + e].run && !s.man?.[q + e];
    s.ia.P = clamp(s.ia.P + dt * ((m['K-901A'].spd + m['K-901B'].spd) * .13 * clamp((8.15 - s.ia.P) / .6, 0, 1) - .028 * (s.ia.P > A ? sq((s.ia.P - A) / 7) : 0) - up.iaLeak * (s.ia.P > A ? sq((s.ia.P - A) / 7) : 0)), A, 9); const air = clamp((s.ia.P - A - 2.2) / 1.6, 0, 1);
    // ---- valves
    for (const k in v) { const q = v[k], [st, fo] = VALVES[k]; if (q.stuck) continue; if (q.kick > 0) q.kick -= dt; const tgt = fo + (clamp(q.cmd, 0, 1) - fo) * air; q.pos += clamp(tgt - q.pos, -dt / st, dt / st); }
    for (const k in x) { const q = x[k]; const tgt = k === 'BDV' ? q.cmd : q.cmd * (air > .3 ? 1 : 0); if (q.stuck) continue; q.pos = clamp(q.pos + clamp(tgt - q.pos, -dt / 6, dt / 6), 0, 1); }
    const vp = k => v[k].pos, xp = k => x[k].pos;
    // ---- well feed
    const v1 = s.v101, P1 = v1.P, Pw = 45; let gasF = 1, liqF = 1;
    if (up.slug > 0) { up.slug -= dt; liqF = up.slug > 40 ? 1.95 : .6; gasF = up.slug > 40 ? .55 : 1.7; }
    s.chk = s.chk == null ? h['HV-100'] : s.chk + clamp(h['HV-100'] - s.chk, -.004 * dt, .004 * dt); const ch = s.chk * up.choke * xp('ESDV-101') * (P1 < Pw ? sq((Pw * Pw - P1 * P1) / (Pw * Pw - 121)) : 0), wF = ch * 27.56 * up.wc * (liqF * .5 + .5) * dt; // kg water
    const dn = zero(), fn = zero(); for (let i = 0; i < N; i++) { fn[i] = FZ[i] * ch * (i < 6 ? gasF : liqF) * dt; dn[i] += fn[i]; }
    const Tf = up.feedT + K0; if (!this.cache.hf || every(5)) { this.cache.hf = th.flash(Tf, 11.0, FZ).h; } let dH = sum(fn) * this.cache.hf + wF * 4.19 * (Tf - 298.15); const feedKg = fn.reduce((a, q, i) => a + q * MW[i], 0) / dt;
    // ---- V-101 flash at current pressure
    const f1 = this.fl('v1', v1.T, P1, v1.n), n1 = sum(v1.n), nl = n1 * (1 - f1.V), ng = n1 * f1.V, Vw = v1.Mw / 992, Vo = nl * f1.L.v, hw = hOf(Vw), ho = hOf(Vw + Vo), yv = Array.from(f1.y), xl = Array.from(f1.x);
    const kg = f1.G.mw, rhoG = f1.G.rho || 1, rhoO = f1.L.rho;
    if (ng > .5) for (let i = 0; i < N; i++) s.y[i] = lag(s.y[i], yv[i], 8);
    const Hv = f1.G.h, Hl = f1.L.h; const Cm1 = 32000;
    // ---- compressor K-301, sub-stepped; r101 gas leaves V-101 with composition yv
    const c = s.k301, mg = mwt(s.y), Z1 = .955, Z2 = .9; const spC = .72 + (.33 + (md.k301 || 0)) * clamp(s.pid['PIC-101A'].op / 100, 0, 1); c.N = m['K-301'].spd * (m['K-301'].run ? lag(c.N || .72, spC, 5) : c.N || 0) || 0; if (!m['K-301'].run) c.N = Math.max(0, (c.N || 0) - dt / 25); else if (m['K-301'].spd < 1) c.N = spC * m['K-301'].spd;
    const V2 = 20, V3 = 40, mm = .2165; let P2 = c.n2 * Z1 * RB * 318 / V2, P3 = c.n3 * .83 * RB * 318 / V3; const Ts = v1.T; let g1 = 0, r1 = 0, r2 = 0, g2 = 0, gx = 0, bd = 0, psv3 = 0, psv2 = 0;
    const cv = (cvr, pos, pa, pb, T, M, k = 1.24) => { if (pos <= .001 || pa <= pb) return 0; const Fk = k / 1.4, xx = Math.min((pa - pb) / pa, Fk * .7), Y = 1 - xx / (3 * Fk * .7), rho = pa * M / (.93 * RB * T); return 27.3 * cvr * pos * Y * Math.sqrt(xx * pa * rho) / 3600 / M; };
    const iso = m['K-301'].run ? 1 : .1, vf1 = vp('FV-301') * iso, vf2 = vp('FV-302') * (iso < 1 ? .025 : 1), // a tripped machine is isolated and settles out slowly
       v4 = vp('PV-401') * xp('ESDV-401') * (1 - up.gasBlock), pl = up.pline + A;
    const Ps1 = Math.max(.9, P1 - .3 * (c.Q1 * P1 / (1.65 * 11)) ** 2 * Math.sign(c.Q1)), nsub = 5, ds = dt / nsub, T2d = c.T1, T3d = c.T2;
    let q1 = 0, q2 = 0;
    for (let j = 0; j < nsub; j++) {
      const N1 = c.N, rs = (H, T, z) => Math.pow(Math.max(.2, 1 + H * mg * mm / (z * 8.314 * T)), 1 / mm);
      q1 = N1 > .05 ? c.Q1 / QD1 / N1 : 0; q2 = N1 > .05 ? c.Q2 / QD2 / N1 : 0;
      const H1 = N1 > .05 ? KH1 * N1 * N1 / .81 / kmap(1 / 1) * kmap(q1) * kmapN : 0, H2 = N1 > .05 ? KH2 * N1 * N1 / .81 * kmap(q2) * kmapN : 0;
      const D1 = Ps1 * rs(H1, Ts, Z1) - .7 * abs(c.Q1) * c.Q1 / 2.72 - P2, D2 = P2 * rs(H2, 318, Z2) - .7 * abs(c.Q2) * c.Q2 / .337 - P3;
      c.Q1 += ds * .09 * D1; c.Q2 += ds * .012 * D2; if (N1 < .3) { c.Q1 = Math.max(0, c.Q1); c.Q2 = Math.max(0, c.Q2); } c.Q1 = clamp(c.Q1, -.35, 3.2); c.Q2 = clamp(c.Q2, -.12, 1.3);
      const w1 = c.Q1 * Ps1 / (Z1 * RB * Ts), w2 = c.Q2 * P2 / (Z1 * RB * 318), a1 = cv(270, vf1, P2, Ps1, 318, mg), a2 = cv(110, vf2, P3, P2, 318, mg), ex = cv(400, v4, P3, pl, 318, mg);
      const b3 = x.BDV.pos * cv(26, 1, P3, A + .3, 318, mg) + (!m['K-301'].run && P3 > 14 ? cv(70, 1, P3, A + .3, 318, mg) : 0), b2 = x.BDV.pos * cv(20, 1, P2, A + .3, 318, mg), p3 = this.psv(P3, 82, 60660 / 3600 / mg), p2 = this.psv(P2, 35, 60990 / 3600 / mg);
      c.n2 = Math.max(.5, c.n2 + ds * (w1 - w2 - a1 + a2 - b2 - p2)); c.n3 = Math.max(1, c.n3 + ds * (w2 - a2 - ex - b3 - p3)); P2 = c.n2 * Z1 * RB * 318 / V2; P3 = c.n3 * .83 * RB * 318 / V3;
      g1 += (w1 - a1) / nsub; r1 += a1 / nsub; r2 += a2 / nsub; g2 += w2 / nsub; gx += ex / nsub; bd += (b3 + b2) / nsub; psv3 += p3 / nsub; psv2 += p2 / nsub;
      if (N1 > .5) { if (!c.in && q1 < .25) { c.in = true; c.surge.push(s.time); this.emit('surge', 'K-301', 'Stage 1 surged'); } if (c.in && q1 > QS) c.in = false; if (!c.in2 && q2 < .25) { c.in2 = true; c.surge.push(s.time); this.emit('surge', 'K-301', 'Stage 2 surged'); } if (c.in2 && q2 > QS) c.in2 = false; } else c.in = c.in2 = false;
    }
    while (c.surge.length && c.surge[0] < s.time - 600) c.surge.shift(); if (!m['K-301'].run && c.N < .05) c.surge = []; c.q1 = q1; c.q2 = q2; c.vib = lag(c.vib || 0, c.N > .4 ? 18 + 6 * c.N + (c.in || c.in2 ? 60 : 0) + (s.lv.V301 > 75 ? 40 : 0) : 0, 2);
    const Hh1 = c.N > .05 ? KH1 * c.N * c.N / .81 * kmap(q1) * kmapN : 0, Hh2 = c.N > .05 ? KH2 * c.N * c.N / .81 * kmap(q2) * kmapN : 0; c.T1 = lag(c.T1, c.N > .3 ? Ts * Math.pow(Math.max(1, P2 / Ps1), mm) + (q1 < QS ? 25 : 0) : 318, 12); c.T2 = lag(c.T2, c.N > .3 ? 318 * Math.pow(Math.max(1, P3 / P2), mm) + (q2 < QS ? 25 : 0) : 318, 12);
    c.kW = (Math.max(0, g1 + r1) * Hh1 + Math.max(0, g2) * Hh2) * mg / .77 / .97 * (c.N > .05 ? 1 : 0); c.P2 = P2; c.P3 = P3; c.Ps = Ps1; c.H1 = Hh1; c.H2 = Hh2; c.w1 = g1 + r1; c.w2 = g2; c.gx = gx; c.r1 = r1; c.r2 = r2;
    // ---- gas leaving V-101 to flare, blowdown, relief, fuel
    const pv1 = cv(640, vp('PV-101B'), P1, A + .25, v1.T, kg), bd1 = x.BDV.pos * cv(60, 1, P1, A + .3, v1.T, kg), ps1 = this.psv(P1, 14, 61990 / 3600 / kg) * (h['HV-101'] ?? 1);
    const h5 = s.heater, burn = h5.st === 'on' ? h5.fl : 0, fuelKg = burn + (P1 > 3 + A ? 60 / 3600 : 0), fuel = fuelKg / kg; let gout = g1 + pv1 + bd1 + ps1 + (P1 > 2 ? fuel : 0);
    // liquid carry-over to V-301 when the level is above 2.45 m
    let carry = ho > 2.45 && gout > .05 ? .06 * (ho - 2.45) * nl : 0;
    // ---- oil outlet, and gas blow-by if the level is lost
    const Pc = this.s.in.Pc ?? A; let oilK = 0, blow = 0, wOut = 0, oilW = 0; const dpl = P1 - Pc - 2.4 * clamp(P1 / 11, .2, 1), lp = vp('LV-101') * xp('ESDV-102');
    if (ho > .12 && nl > .3 && dpl > 0) oilK = 95.4 * (lp / .685) * sq(dpl / 4.6) / f1.L.mw * clamp((ho - hw) / .14, 0, 1); blow = cv(400, lp, P1, Pc, v1.T, kg) * (nl > .3 ? clamp(1 - (ho - Math.max(hw, .05)) / .14, 0, 1) : 1); if (blow < .003) blow = 0;
    if (hw > .04) wOut = 27.53 * (vp('LV-102') * xp('ESDV-103') / .686) * sq(Math.max(0, P1 - A - 2) / 8); else if (ho > .1) oilW = 12 * vp('LV-102') * xp('ESDV-103') / f1.L.mw;
    if (blow > .02) { s.tot.blow += dt; }
    for (let i = 0; i < N; i++) dn[i] -= (yv[i] * (gout + blow) + xl[i] * (oilK + oilW + carry)) * dt; dH -= ((gout + blow) * Hv + (oilK + oilW + carry) * Hl) * dt + wOut * dt * 4.19 * (v1.T - 298.15);
    // recycles into V-101
    const fg = s.fcomp; let Fg = s.fgF || 0; const ytop = s.col.g, ntop = Math.max(1e-9, sum(ytop)); if (Fg > 1e-6) { if (!this.cache.hr || every(2)) { const tz = ytop.map(q => q / ntop); this.cache.hr = th.flash(s.wc.T305, Math.max(P1, 2), tz, undefined, 1e-5, 60).h; } for (let i = 0; i < N; i++) dn[i] += Fg * ytop[i] / ntop * dt; dH += Fg * this.cache.hr * dt; }
    // condensate from scrubbers
    if (every(3) && ng > .5) { const z = Array.from(s.y), a = th.flash(clamp(s.wc.T306, 280, 400), Math.max(P2, 2), z, undefined, 1e-5, 60), b = th.flash(clamp(s.wc.T307, 280, 400), Math.max(P3, 2), a.y, undefined, 1e-5, 60); this.cache.c2 = { f: 1 - a.V, x: Array.from(a.x), mw: a.L.mw, r: a.L.rho, h: a.L.h }; this.cache.c3 = { f: 1 - b.V, x: Array.from(b.x), mw: b.L.mw, r: b.L.rho, h: b.L.h }; }
    for (const [C, F, l, vol] of [[this.cache.c2, Math.max(0, g1), 'V302', 2.4], [this.cache.c3, Math.max(0, gx), 'V303', 2]]) if (C) { const q = Math.min(.12, C.f) * F; const lv = s.lv; lv[l] += q * C.mw / C.r / vol * 100 * dt + (l === 'V302' ? .00007 : .00003) / vol * 100 * dt * (F > .1 ? 1 : 0); if (lv[l] > 32) s.dump = { ...s.dump, [l]: true }; if (s.dump && s.dump[l]) { lv[l] -= .8 * dt; if (lv[l] < 26) s.dump[l] = false; } for (let i = 0; i < N; i++) dn[i] += q * C.x[i] * dt; dH += q * C.h * dt; }
    s.lv.V301 = Math.max(3, s.lv.V301 + (carry * f1.L.mw / rhoO / 4 * 100 + (g1 > .05 ? .002 : 0)) * dt); if (s.lv.V301 > 32) s.d301 = true; if (s.d301) { s.lv.V301 -= .35 * dt; if (s.lv.V301 < 26) s.d301 = false; }
    // ---- update V-101
    for (let i = 0; i < N; i++) v1.n[i] = Math.max(0, v1.n[i] + dn[i]); v1.Mw = Math.max(0, v1.Mw + wF - wOut * dt);
    if (v1.H == null) v1.H = n1 * f1.h + Cm1 * (v1.T - 298.15) + v1.Mw * 4.19 * (v1.T - 298.15); else v1.H += dH; v1.H -= .8 * (v1.T - 303) * dt;
    const Hc = n1 * f1.h + Cm1 * (v1.T - 298.15) + v1.Mw * 4.19 * (v1.T - 298.15); v1.T = clamp(v1.T + clamp((v1.H - Hc - dH) / (Cm1 + v1.Mw * 4.19 + nl * f1.L.mw * 2.2 + ng * 45), -1, 1), 230, 420);
    { const n = sum(v1.n), Vav = Math.max(1, 96.5 - Vw), Vg = Math.max(.8, Vav - n * (1 - f1.V) * f1.L.v), Vgc = n * f1.V * f1.G.v; v1.P = clamp(P1 * (1 + clamp((Vgc - Vg) / Vg * .7, -.08, .08)), .6, 40); if (f1.V <= 1e-6) v1.P = clamp(P1 * (Vo > Vav ? 1.02 : .97), A * .8, 40); }
    // ---- column
    const cl = s.col, e = s.e, r = cl.reb, Mo = oilK * f1.L.mw, Mb = s.w201;                    // kg/s cold and hot
    const byp = vp('TV-201') * .85, Mh = Mb * (1 - byp); let Q201 = 0; if (Mo > .5 && Mh > .5) { const Cc = Mo * 2.23, Ch = Mh * 2.336, Cm = Math.min(Cc, Ch), Cr = Cm / Math.max(Cc, Ch), UA = 253 * e.foul * up.foul * Math.pow(clamp(Mo / 95 * Mh / 91, .02, 3), .35), nt = UA / Cm, ef = abs(1 - Cr) < 1e-3 ? nt / (1 + nt) : (1 - Math.exp(-nt * (1 - Cr))) / (1 - Cr * Math.exp(-nt * (1 - Cr))); Q201 = ef * Cm * Math.max(0, r.T - v1.T); e.UA = UA; e.eff = ef; }
    e.Q = lag(e.Q || 0, Q201, 12); const oT = Mo > .5 ? v1.T + e.Q / (Mo * 2.23) : v1.T; e.Tc = lag(e.Tc, oT, 8); const Thx = Mh > .5 ? Math.max(v1.T, r.T - e.Q / (Mh * 2.336)) : e.Th; e.Th = lag(e.Th, Mb > .5 ? (Thx * Mh + r.T * (Mb - Mh)) / Mb : 310, 10);
    const Pn = Math.max(.7, sum(cl.g) * .955 * RB * cl.Tg / 100); this.s.in.Pc = Pn; let Lin = xl.map(q => q * oilK * dt), Hin = oilK * dt * Hl + (Mo > .5 ? e.Q * dt : 0); if (blow > 0) for (let i = 0; i < N; i++) { Lin[i] += yv[i] * blow * dt; } if (blow > 0) Hin += blow * Hv * dt;
    const stage = (S, k, nin, hin, tauV, lw, tauL, Cs) => { let n = 0; for (let i = 0; i < N; i++) { S.n[i] += nin[i]; n += S.n[i]; } const f = this.fl(k, S.T, Pn, S.n), Hn = n * f.h + Cs * (S.T - 298.15); if (S.H == null) S.H = Hn; else S.H += hin; const Nl = n * (1 - f.V), Ng = n * f.V, dT = clamp((S.H - Hn) / (Cs + Nl * f.L.mw * 2.6 + Ng * 60 + 5), -3, 3); S.T = clamp(S.T + dT, 240, 520); const vo = Math.min(1, dt / tauV) * Ng, lo = Math.max(0, Nl - lw) * Math.min(1, dt / tauL), vv = zero(), ll = zero(); for (let i = 0; i < N; i++) { vv[i] = f.y[i] * vo; ll[i] = f.x[i] * lo; S.n[i] = Math.max(0, S.n[i] - vv[i] - ll[i]); } S.H -= vo * f.G.h + lo * f.L.h; return { f, vv, ll, hv: vo * f.G.h, hl: lo * f.L.h, Nl, vo, lo, k: f }; };
    // boil-up from the reboiler
    const Vr0 = this.s.in.rebV || 0, Cho = s.ho.Fr * 2.5, cov = clamp(this.s.in.rebL / 12, 0, 1), Qr = Cho > .1 ? Cho * Math.max(-20, s.ho.Ts - r.T) * (1 - Math.exp(-190 * cov / Cho)) : 0; s.ho.Q = Qr;
    // tray stages are solved from the top down; vapour arriving is from the last step
    let li = Lin, hi = Hin; const cv0 = s.in.cv || (s.in.cv = Array.from({ length: NST + 1 }, () => ({ v: zero(), h: 0 }))); let topo;
    for (let j = 0; j < NST; j++) { const S = cl.st[j], u = cv0[j + 1], nin = zero(); for (let i = 0; i < N; i++) nin[i] = li[i] + u.v[i]; const o = stage(S, 's' + j, nin, hi + u.h, 3, 6, 9, 600); cv0[j] = { v: o.vv, h: o.hv }; li = o.ll; hi = o.hl; if (j === 0) topo = o; s.col.V = (s.col.V || []); s.col.V[j] = o.vo / dt; }
    const ro = stage(r, 'rb', li, hi + (Qr - .25 * (r.T - 303)) * dt, 4, 1e9, 1, 9000); cv0[NST] = { v: ro.vv, h: ro.hv }; this.s.in.rebV = ro.vo / dt; const Vrl = ro.Nl * ro.f.L.v; this.s.in.rebL = Vrl / REBV * 100; const xb = Array.from(ro.f.x), mb = ro.f.L.mw, rb = ro.f.L.rho;
    // overhead gas node
    for (let i = 0; i < N; i++) cl.g[i] += cv0[0].v[i]; if (topo.vo > 1e-6) cl.Tg = lag(cl.Tg, cl.st[0].T, 10); const gn = sum(cl.g), ym = cl.g.map(q => q / gn), mt = mwt(ym);
    const k2 = m['K-302'].spd * h['HV-302'], rr = (P1 + .7) / Math.max(.8, Pn - .2), F302 = k2 * .895 * up.k302eff * Math.max(.05, 1 - .045 * (Math.pow(rr, .9) - 2.75)) * (Pn - .2) / (.955 * RB * cl.Tg), spb = k2 > .05 ? cv(195, vp('PV-205'), P1 + .7, Pn, 318, mt, 1.12) : 0, net = Math.max(k2 > .05 ? -F302 : 0, F302 - Math.min(spb, F302)), pv2 = cv(400, vp('PV-204'), Pn, A + .2, cl.Tg, mt, 1.12), ps2 = this.psv(Pn, 7, 47518 / 3600 / 24);
    const ov = Math.min(gn * .5 / dt, net + pv2 + ps2); for (let i = 0; i < N; i++) cl.g[i] = Math.max(1e-9, cl.g[i] - ym[i] * ov * dt); s.fgF = ov > 0 ? net * ov / (net + pv2 + ps2) : 0; cl.F302 = F302; cl.spb = spb; cl.r302 = rr; s.k302T = lag(s.k302T || 303, k2 > .3 ? cl.Tg * Math.pow(Math.max(1, rr), .125) / up.k302eff ** .3 : 303, 12); s.k302kW = F302 * mt * (Math.pow(Math.max(1, rr), .125) - 1) * .96 * 8.314 * cl.Tg / mt / .125 / .8 / .95 * 1.05;
    s.lv.V204 = Math.max(3, s.lv.V204 + (F302 > .02 ? .002 : 0) * dt + (blow > .1 ? .05 : 0) * dt); if (s.lv.V204 > 32) s.lv.V204 = 26;
    // ---- bottoms, P-201, E-203, tank
    const pA = m['P-201A'].spd * h['HV-211'], pB = m['P-201B'].spd * h['HV-221'], np = pA + pB, qb = s.w201 / 91, npshR = clamp(this.s.in.rebL / 12, 0, 1), dpP = np > .05 ? Math.min(1, np) ** 2 * (6 - 1.1 * (qb / Math.max(1, np)) ** 2) * npshR : 0; const tin = s.tk[s.tk.in], pTot = Pn + dpP - A - .5 - tin.h * .08 - 1.4 * qb * qb - (np < .05 ? .6 : 0), wv = 91 * (vp('LV-201') * xp('ESDV-402') / .49) * sq(Math.max(0, pTot) / 6.2);
    s.w201 = lag(s.w201, this.s.in.rebL > 1 ? wv : 0, 3); { const q = Math.min(s.w201 / mb * dt, sum(r.n) * .1), hL = ro.f.L.h; for (let i = 0; i < N; i++) r.n[i] = Math.max(0, r.n[i] - xb[i] * q); r.H -= q * hL; }
    const cool = (Tin, fan, F, ntu) => { if (F < .01) return null; const a = up.air + K0, f = m[fan].spd * (s.pid[{ 'E-203': 'TIC-203', 'E-301': 'TIC-301', 'E-302': 'TIC-302', 'E-303': 'TIC-303' }[fan]].op / 100) * up.fanF * (1 + (md.fan || 0)) * (fan === 'E-203' ? 1 - up.fanFail : 1); return a + (Tin - a) * Math.exp(-ntu * (Math.pow(f / .7, .55) + .12) / Math.pow(clamp(F, .15, 3), .55)); };
    const T3 = cool(e.Th, 'E-203', s.w201 / 91, 1.5); if (T3) e.Tr = lag(e.Tr, T3, 14); const T305 = cool(s.k302T, 'E-303', F302 / .12, 2.2); s.wc.T305 = lag(s.wc.T305, T305 || 308, 10); const T6 = cool(c.T1, 'E-301', c.w1 / .7, 1.95); s.wc.T306 = lag(s.wc.T306, T6 || 312, 10); const T7 = cool(c.T2, 'E-302', c.w2 / .7, 1.95); s.wc.T307 = lag(s.wc.T307, T7 || 312, 10);
    const oilIn = s.w201 / 809; if (oilIn > 1e-5) { const Mk = tin.h * 804 * 809; tin.T += (e.Tr - tin.T) * s.w201 * dt / Math.max(Mk, 1e4); for (let i = 0; i < N; i++) tin.n[i] += s.w201 / mb * xb[i] * dt; tin.h += oilIn * dt / 804; } if (tin.h > 14) { tin.h = 14; s.tot.spill += s.w201 * dt; }
    // ---- export pumps
    const E = s.ex, to = s.tk[s.tk.out], Aa = m['P-401A'].spd, Bb = m['P-401B'].spd; const one = (sp, sv, dv, st) => { if (sp < .05 || dv < .01) return null; return { sp, sv, dv, st }; }; let act = [one(Aa, h['HV-411'], h['HV-412'], up.strA), one(Bb, h['HV-421'], h['HV-422'], up.strB)].filter(Boolean); if (act.length > 1) { const top = Math.max(...act.map(a => a.sp)); act = act.filter(a => a.sp > .93 * top); } const nP = act.length; // a pump that is still running up or down sits behind its closed check valve
    const tvp = s.tk.tvp ?? .8, qp = (E.Q + E.Qr) / 404 / Math.max(1, nP); E.npsha = (1.023 - tvp) * 1e5 / (809 * 9.81) + to.h - .3 - (nP ? .8 * qp * qp * (1 + 24 * Math.max(...act.map(a => a.st))) / Math.max(.03, Math.min(...act.map(a => a.sv))) ** 2 : 0); E.npshr = 1.5 + 1.5 * qp * qp;
    const cav = nP ? clamp(1 - (E.npshr - E.npsha) / 2.2, .12, 1) : 1; E.cav = 1 - cav; const dpx = nP ? Math.min(...act.map(a => a.sp)) ** 2 * (31 - 6.1 * qp * qp) * cav : 0; const Pd4 = Math.max(0, dpx + to.h * .08); E.P = lag(E.P || 0, nP ? Pd4 : 0, 1.5); const pv3 = vp('PV-403'), Pl4 = 13 + 10 * (E.Q / 404) ** 2, qq = nP ? 404 * pv3 / .465 * sq(Math.max(0, E.P - Pl4) / 2) : 0; E.Q = clamp(lag(E.Q, qq, 2.5), 0, 900); E.Qr = lag(E.Qr, nP ? 46 * vp('FV-401') * .865 * sq(Math.max(0, E.P) / .81) : 0, 1.5); E.kW = nP ? (E.Q + E.Qr) * Math.max(E.P, 1) * 100 / 3600 / .75 / cav ** .5 : 0; E.nP = nP; E.vib = lag(E.vib || 0, nP ? 1.8 + 9 * E.cav : 0, 3);
    const qo = E.Q / 3600; if (to.h > .3) { const fr = qo * dt / (to.h * 804); to.h -= qo * dt / 804; for (let i = 0; i < N; i++) to.n[i] *= 1 - fr; }
    if (every(20) || s.tk.tvp == null) { s.tk.tvp = this.tvp(to.T, to.n); s.tk.rvp = this.rvp(to.n); if (Mb > 5) { s.rvp = this.rvp(xb); s.tvpR = this.tvp(e.Tr, xb); } }
    const boil = s.tk[s.tk.in]; s.tk.vap = Mb > 5 ? Math.max(0, (s.tvpR || 0) - 1.02) * 3500 : 0; s.tk.P = clamp(lag(s.tk.P, 10 + (oilIn * 3600 - E.Q) * .012 + s.tk.vap * .006 - (s.n2f ? 30 : 0), 30), -5, 21);
    // ---- hot oil loop and heater
    const O = s.ho, pq = m['P-501A'].spd + m['P-501B'].spd; O.F = lag(O.F, 85 * (1 + (md.oil || 0)) * (pq > 1 ? 1.18 : pq), 3); const cvw = 85 * (1 + (md.oil || 0)) * vp('FV-201') / .88 * Math.min(1.1, pq); O.Fr = Math.min(O.F, cvw);
    const TrM = O.F > 1 ? O.Ts - Qr / (O.F * 2.5) : O.Tr; O.Tr = lag(O.Tr, TrM, O.F > 1 ? 25 * 81 / Math.max(10, O.F) : 1e4);
    if (h5.st === 'purge') { h5.tm += dt; if (h5.tm > 30) { if (t['PI-701'] > 2 && x['ESDV-701'].pos > .8) { h5.st = 'on'; h5.fl = .03; this.emit('info', 'H-501', 'H-501 burner lit'); } else { this.stop('H-501', 'no fuel at light-up'); } } }
    const fuelMax = .375, air5 = vp('CAF-501'); if (h5.st === 'on') { const fm = fuelMax * (.02 + .98 * vp('FV-501')) * clamp((s.fg - 0) / 4, 0, 1.2) * x['ESDV-701'].pos; h5.fl = lag(h5.fl, fm, 3); h5.o2 = lag(h5.o2, clamp(21 * (1 - 1 / Math.max(1.0, 1 + (air5 * .68 - h5.fl / fuelMax * .52) / Math.max(.05, h5.fl / fuelMax * .52) * 1)), 0, 20.9), 5); } else { h5.fl = 0; h5.o2 = lag(h5.o2, 20.9, 10); }
    h5.eff = h5.st === 'on' ? .885 - .012 * h5.o2 * (h5.o2 > 1.2 ? 1 : 3) : 0; h5.Q = h5.fl * LHV * h5.eff; O.Ts += dt * (O.F * 2.5 * (O.Tr - O.Ts) + h5.Q - 1.5 * (O.Ts - 303)) / (9000 * 2.5); O.Ts = clamp(O.Ts, 290, 620); h5.tube = lag(h5.tube || 303, O.Ts + h5.Q / Math.max(60, 174 * Math.pow(Math.max(O.F, 3) / 81, .8)), 15); if (h5.o2 < .6 && h5.st === 'on' && s.time % 60 < dt) this.emit('info', 'H-501', 'H-501 is making smoke: not enough air');
    // fuel gas header, drawn from V-101
    { const av = Math.max(0, P1 - .3 - A), tg = (h['HV-701'] ?? 1) * Math.min(av, 8 * vp('PCV-701') / .48 * (av > 4 ? .5 : .5)); s.fg = lag(s.fg, P1 > 1.5 + A ? tg : 0, 2); }
    // ---- glycol
    const g = s.teg, thF = m['P-402'].spd * h['HV-402'] * 3.6 * (1 + (md.teg || 0)) * clamp(s.pid['FIC-402'].op / 100, 0, 1); g.F = lag(g.F, thF, 3); g.T += dt * ((m['A-401'].spd * s.pid['TIC-402'].op / 100 * 260) - g.F / 3.6 * 1.1 * 2.5 * (g.T - 423) * (g.T > 423 ? 1 : .2) - .09 * (g.T - 303) - (g.F > .1 ? Math.max(0, gx) * .043 * 1000 * clamp((g.T - 380) / 80, 0, 1) * .5 : 0)) / 1400;
    const pur = clamp(.95 + .045 * (g.T - K0 - 140) / 60, .9, .9965), satw = th.waterContent(clamp(s.wc.T307, 285, 350), Math.max(20, P3)), wr = satw * gx * 23.645 / 1e6, circ = wr > 1e-5 ? g.F / 3.6 / wr : 99; g.pur = pur; g.eq = satw * clamp((1 - pur) * 8.3 * .65 * 1.0, 0, 1); g.wt = gx > .02 ? g.eq + (satw - g.eq) * Math.exp(-Math.max(0, circ) / 7.0) : g.w; g.w = lag(g.w, g.wt, 60); g.sat = satw; g.circ = circ;
    s.lv.V401 = clamp(s.lv.V401 + dt * (g.F * .05 - vp('LV-401') * .18 * (P3 > 5 ? 1 : 0)), 0, 100);
    // ---- produced water and flare
    s.lv.V601 = clamp(s.lv.V601 + dt * (wOut / 992 - .0555 * vp('LV-601')) / 25 * 100, 0, 100); s.w601 = lag(s.w601, 14 + 4 * ch + Math.max(0, .55 - hw) * 90 + (oilW > 0 ? 900 : 0) + (wOut > 30 ? (wOut - 30) * .8 : 0), 40); if (oilW > 0) s.tot.spill += oilW * f1.L.mw * dt * .02;
    const fl = (pv1 + bd1 + ps1) * kg + (pv2 + ps2) * mt + (bd + psv3 + psv2) * mg + s.tk.vap * 0 + .012; s.flare = fl; s.lv.V801 = clamp(s.lv.V801 + dt * ((ps1 > 0 && ho > 2.5 ? .4 : 0) + (ho > 2.7 && pv1 > .05 ? .25 : 0) - (s.lv.V801 > 10 ? .05 : 0)), 5, 100);
    const lift = { 'PSV-101': ps1, 'PSV-201': ps2, 'PSV-301': psv2, 'PSV-302': psv3 }; s.psv = s.psv || {}; for (const k in lift) { if (lift[k] > 0 && !s.psv[k]) { this.emit('psv', k, `${k} lifted`); s.tot.psv++; } s.psv[k] = lift[k] > 0 ? 1 : 0; }
    // ---- totals
    const T = s.tot, hr = dt / 3600; T.oil += E.Q * hr; T.gas += gx * 23.645 * dt; T.flare += Math.max(0, fl - .02 - (md.fgr || 0)) * dt; T.fuel += h5.fl * dt; const oilOk = s.rvp <= 10 && s.rvp > 0; if (Mb > 5) { if (oilOk) T.on += oilIn * dt; else T.off += oilIn * dt; } s.kW = c.kW + (s.k302kW || 0) * k2 + E.kW + 80 * np + 75 * pq + ['E-203', 'E-301', 'E-302', 'E-303'].reduce((a, k) => a + m[k].spd * 40, 0) + 45 * (m['K-901A'].spd + m['K-901B'].spd) + 140 * m['A-401'].spd; T.kwh += s.kW * hr;
    // ---- keep raw values for displays
    Object.assign(s, { r: { ch, feedKg, wF: wF / dt, gout, g1, pv1, ps1, blow, oilK, Mo, wOut, oilW, hw, ho, nl, ng, Vo, Vw, kg, rhoG, rhoO, carry, Q201: e.Q, byp, Mh, Qr, Fg: s.fgF, ov, pv2, ps2, mt, F302, spb, wv, tvp, pTot, lift, bd1, bd, psv3, psv2, mw: mg, xb, rb, mb, yv, xl, Hh1, Hh2, air, topV: topo.vo / dt, boil: this.s.in.rebV, lpos: lp } });
    s.gxl = lag(s.gxl || 0, gx, 90); this.control(dt); this.derive(); this.protect(dt);
  }
  psv(P, set, cap) { const p = P - A, k = 'p' + set, o = this.s.pz || (this.s.pz = {}); if (!o[k] && p >= set) o[k] = 1; if (o[k] && p < set * .93) o[k] = 0; return o[k] ? cap * 1.25 * clamp((p - set * .93) / (set * .12), .15, 1.2) : 0; }
  tvp(T, n) { let P = this.cache.tv || .8, z = th.norm(n), k; for (let i = 0; i < 12; i++) { const l = th.phase(T, P, z, true); let y = Float64Array.from(z, (q, j) => q * (k ? k[j] : th.wilson(T, P)[j])); const ys = y.reduce((a, b) => a + b, 0); const g = th.phase(T, P, y.map(q => q / ys), false); k = l.lnphi.map((q, j) => Math.exp(q - g.lnphi[j])); let S = 0; for (let j = 0; j < N; j++) S += z[j] * k[j]; P = clamp(P * S, .01, 40); if (abs(S - 1) < 1e-4) break; } this.cache.tv = P; return P; }
  rvp(n) { const T = 310.93, z = th.norm(n); let P = clamp((this.cache.rv || 8) / 14.5, .05, 5), a = null; for (let i = 0; i < 14; i++) { const f = th.flash(T, P, z, undefined, 1e-5, 40), r = f.V <= 0 ? .01 : f.V >= 1 ? 1e4 : f.V * f.G.v / ((1 - f.V) * f.L.v), e = Math.log(r / 4); if (abs(e) < .01) break; if (a && abs(Math.log(P / a.P)) > 1e-6) { const sl = (e - a.e) / Math.log(P / a.P); const nP = P * Math.exp(clamp(-e / (sl < -.1 ? sl : -2), -.35, .35)); a = { P, e }; P = nP; } else { a = { P, e }; P *= Math.exp(clamp(e / 3, -.35, .35)); } } this.cache.rv = P * 14.5038; return P * 14.5038; }
  control(dt) {
    const s = this.s, t = this.t;
    for (const p in PIDS) {
      const c = PIDS[p], q = s.pid[p]; let pv = t[c[0]]; if (pv == null || !isFinite(pv)) continue; if (q.m === 'C' && p === 'FIC-201') q.sp = Math.min(s.pid['TIC-202'].op, clamp((153 - t['TI-202']) / 9, 0, 1) * 100) * 3.2; // high temperature override
      if (s.v[c[5]] && s.v[c[5]].kick > 0 && q.m === 'A') { s.v[c[5]].cmd = q.op / 100; q.i = null; continue; } if (q.after) { q.op = q.after; q.i = null; q.after = 0; }
      const e = (pv - q.sp) / c[1] * c[2]; const Kc = q.Kc ?? c[3], Ti = q.Ti ?? c[4];
      if (q.m === 'M') { q.i = q.op / 100 - Kc * e; } else { if (q.i == null) q.i = q.op / 100 - Kc * e; q.i += Kc * e * dt / Ti; let o = Kc * e + q.i; if (o > 1) { q.i -= o - 1; if (q.i < 1 - Kc * e) q.i = Math.min(1, Math.max(q.i, 1 - Kc * e)); o = 1; } else if (o < 0) { q.i -= o; o = 0; } q.i = clamp(q.i, -2, 2); q.op = o * 100; }
      const out = c[5]; if (s.v[out]) { let o = q.op / 100; if (out === 'CAF-501') o = clamp(.01 + .892 * Math.max(.02 + .98 * s.v['FV-501'].cmd, s.heater.fl / .375) * (1 + (q.op - 50) / 150), .02, 1); if (out === 'FV-301' || out === 'FV-302') { if (s.k301.N < .55 || !s.m['K-301'].run) { o = 1; if (q.m !== 'M') { q.i = 1 - Kc * e; q.op = 100; } } } if (s.esd.latched['LSLL-401'] && out === 'LV-401') o = 0; s.v[out].cmd = o; }
    }
    if (!s.m['K-301'].run) { const q = s.pid['PIC-101A']; if (q.m === 'A') { q.op = 40; q.i = null; } }
    for (const [k, mk, o] of [['TIC-402', 'A-401', 15], ['TIC-203', 'E-203', 60], ['TIC-301', 'E-301', 60], ['TIC-302', 'E-302', 60], ['TIC-303', 'E-303', 60], ['FIC-402', 'P-402', 50]]) if (!s.m[mk].run && s.pid[k].m === 'A') { s.pid[k].op = o; s.pid[k].i = null; } // idle loops do not wind up
    if (s.heater.st !== 'on') { const a = s.pid['AIC-501']; if (a.m === 'A') { a.op = 50; a.i = null; } const q = s.pid['TIC-501']; if (q.m === 'A') { q.op = 10; q.i = null; } }
    // the reboiler heats up on a ramp, so the column is not shocked at start-up
  }
  derive() {
    const s = this.s, t = this.t, r = s.r || {}, c = s.k301, b = P => P - A, C = T => T - K0, up = s.up; const kg = 3.6;
    t['LI-101'] = Math.max(0, (r.ho || 0) + (up.drift || 0)); t['LI-102'] = r.hw || 0; t['PI-101'] = b(s.v101.P); t['TI-101'] = C(s.v101.T); t['FI-100'] = (r.feedKg || 0) * 3.6 + (r.wF || 0) * 3.6; t['FI-101'] = (r.Mo || 0) * 3.6; t['FI-102'] = (r.wOut || 0) * 3.6; t['FI-103'] = (r.gout || 0) * (r.kg || 24) * 3.6;
    t['PI-201'] = b(this.s.in.Pc ?? A); t['LI-201'] = clamp(this.s.in.rebL || 0, 0, 100); t['TI-201'] = C(s.e.Tc); t['TI-202'] = C(s.col.reb.T); t['TI-203'] = C(s.e.Tr); t['TI-204'] = C(s.col.Tg); t['TI-205'] = C(s.e.Th); t['FI-201'] = s.ho.Fr * 3.6; t['FI-202'] = s.w201 * 3.6; t['AI-201'] = s.rvp;
    t['PI-204'] = b((this.s.in.Pc ?? A) - .2 * (s.m['K-302'].spd)); t['LI-204'] = s.lv.V204; t['TI-304'] = C(s.k302T || 303); t['PI-304'] = b(s.v101.P) + .7 * s.m['K-302'].spd; t['TI-305'] = C(s.wc.T305); t['FI-302'] = (r.F302 || 0) * (r.mt || 44) * 3.6;
    t['LI-301'] = s.lv.V301; t['LI-302'] = s.lv.V302; t['LI-303'] = s.lv.V303; t['PI-301'] = b(c.Ps || s.v101.P); t['PI-302'] = b(c.P2 || A) + .7 * clamp(c.N, 0, 1); t['PI-303'] = b(c.P3 || A) + .7 * clamp(c.N, 0, 1); t['TI-301'] = C(c.T1); t['TI-302'] = C(c.T2); t['TI-306'] = C(s.wc.T306); t['TI-307'] = C(s.wc.T307); t['VI-301'] = c.vib || 0; t['UI-301'] = c.surge.length; t['SI-301'] = c.N * 100; t['JI-301'] = (c.kW || 0) / 1000; t['FI-301'] = c.Q1 * 3600; t['FI-303'] = c.Q2 * 3600;
    t['UX-301'] = c.N > .3 ? ((c.q1 || 0) / QS - 1) * 100 : 60; t['UX-302'] = c.N > .3 ? ((c.q2 || 0) / QS - 1) * 100 : 60;
    t['PI-401'] = b(c.P3 || A) - .3; t['FI-403'] = (c.gx || 0) * 23.645 * 86400 * 35.3147 / 1e6; t['AI-401'] = s.teg.w; t['LI-401'] = s.lv.V401; t['TI-402'] = C(s.teg.T); t['FI-402'] = s.teg.F;
    const tk = s.tk[s.tk.in], to = s.tk[s.tk.out]; t['LI-403'] = to.h; t['LI-404'] = tk.h; t['TI-403'] = C(to.T); t['PI-402'] = s.tk.P; t['PI-403'] = s.ex.P || 0; t['FI-404'] = s.ex.Q; t['FI-401'] = s.ex.nP ? s.ex.Q + s.ex.Qr : 600; t['NI-401'] = s.ex.npsha || 0; t['VI-401'] = s.ex.vib || 0;
    t['TI-501'] = C(s.ho.Ts); t['TI-502'] = C(s.ho.Tr); t['FI-501'] = s.ho.F * 3.6; t['BI-501'] = s.heater.st === 'on' ? 90 : 0; t['AI-501'] = s.heater.o2; t['TI-503'] = C(s.heater.tube || 303); t['FI-502'] = s.heater.fl * 3600; t['PI-701'] = s.fg; t['PI-901'] = b(s.ia.P); t['LI-601'] = s.lv.V601; t['AI-601'] = s.w601; t['LI-801'] = s.lv.V801; t['FI-801'] = s.flare * 3.6; t['JI-100'] = (s.kW || 0) / 1000; t['TI-900'] = up.air;
  }
  running(tag) { const r = RUNCOND[tag]; return !r || (r === 'H-501' ? this.s.heater.st === 'on' : this.s.m[r].run && this.s.m[r].spd > .95); }
  relevant(tag, lim) { // alarms that mean nothing while the unit is down are held off
    const s = this.s, m = s.m; if (tag === 'AI-401') return (s.gxl || 0) > .15; if (tag === 'AI-201' || tag === 'TI-203') return s.w201 > 15; if (tag === 'AI-501') return s.heater.st === 'on'; if (tag === 'PI-403' && (lim === 'L' || lim === 'LL')) return s.ex.nP > 0; if (tag === 'TI-402' && lim === 'L') return m['A-401'].run && s.time > 0; return true; }
  protect(dt) {
    const s = this.s, t = this.t;
    for (const a in ALM) {
      const d = ALM[a], v = t[a], st = s.alm[a]; if (v == null) continue; const ar = s.arm[a]; // arm low limits once normal operation is reached
      if ((d.L != null || d.LL != null) && !ar && this.running(a) && v > (d.L ?? d.LL) * 1.0 + 1e-6) { st.arm = (st.arm || 0) + dt; if (st.arm > 20) s.arm[a] = true; } else if (!ar) st.arm = 0; if (ar && !this.running(a)) s.arm[a] = false;
      let n = 0; const db = (Math.abs((d.H ?? d.n) - (d.L ?? d.n)) || 1) * .03; const was = st.st;
      if (d.HH != null && v >= d.HH - (was === 2 ? db : 0) && this.relevant(a, 'HH')) n = 2; else if (d.H != null && v >= d.H - (was >= 1 ? db : 0) && this.relevant(a, 'H')) n = 1; else if (s.arm[a]) { if (d.LL != null && v <= d.LL + (was === -2 ? db : 0) && this.relevant(a, 'LL')) n = -2; else if (d.L != null && v <= d.L + (was <= -1 ? db : 0) && this.relevant(a, 'L')) n = -1; }
      if (n !== was) { st.tm = (st.tm || 0) + dt; if (st.tm >= (abs(n) > abs(was) ? (a === 'TI-203' ? 45 : 1) : 3)) { st.st = n; st.tm = 0; if (abs(n) > abs(was) || (n !== 0 && Math.sign(n) !== Math.sign(was))) { st.ack = false; st.t = s.time; this.emit('alarm', a, `${d.name} ${['low-low', 'low', '', 'high', 'high-high'][n + 2]}: ${v.toFixed(d.unit === 'count' ? 0 : abs(v) < 20 ? 1 : 0)} ${d.unit}`, { lv: n }); } } } else st.tm = 0;
      for (const L of ['LL', 'HH']) { const tr = d.trips[L]; if (!tr) continue; const key = Plant.tripTag(a, L), on = st.st === (L === 'HH' ? 2 : -2); if (on) { s.esd.active[key] = true; if (!s.byp[a]) this.trip(key, tr.eff, `${d.name} ${L === 'HH' ? 'high-high' : 'low-low'} tripped at ${v.toFixed(1)} ${d.unit}`); } else delete s.esd.active[key]; }
    }
    // after a process shutdown the low trips re-arm only when the plant is back up
    if (Object.values(s.esd.latched).some(e => e.includes(0) && e.includes(3))) { for (const a of ['PI-101', 'LI-101', 'LI-102', 'LI-201', 'PI-301', 'PI-901', 'LI-403', 'PI-403', 'TI-501', 'PI-701', 'TI-202', 'PI-201']) if (a !== 'PI-901' && a !== 'LI-403') { s.arm[a] = false; if (s.alm[a].st < 0) { s.alm[a].st = 0; delete s.esd.active[Plant.tripTag(a, 'LL')]; } } }
  }
  ack(a) { if (a) this.s.alm[a].ack = true; else for (const k in this.s.alm) this.s.alm[k].ack = true; }
  save() { return JSON.parse(JSON.stringify(this.s)); }
}
const kmapN = 1 / kmap(1);
