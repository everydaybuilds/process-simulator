// Lessons. A crew member talks, the plant shows it, then you try it. One idea at a time, and every step can be skipped.
import { LESSONS, DAYS, SHOTS } from './lessons.js';
import { MINIS, QUIZ } from './minis.js';
import { Ride } from './ride.js';
import { gloss, face, range, nick } from './plain.js';
import { info, fmt } from './hmi.js';
import { ALM } from './plant.js';
import { shiftView } from './see.js';
export { LESSONS, DAYS };
const T = window.THREE, V = a => new T.Vector3(...a), $ = s => document.querySelector(s), shuf = a => a.map(q => [Math.random(), q]).sort((x, y) => x[0] - y[0]).map(q => q[1]);
export const ROLE = { Asha: 'Field operator', Daniel: 'Mechanical technician', Meera: 'Lab technician', Tomas: 'Instrument technician', 'Shift lead': 'Runs the shift', Dispatch: 'Pipeline control' };
const HOUR = { oil: 9.4, names: 10.5, four: 11.5, sep: 9, loop: 10.5, pump: 13.5, comp: 15, heat: 8.4, tower: 16.4, safe: 17.4, hour: 10 };
// a live number with a strip that shows whether it is where it should be
export const reading = (p, t, name) => { const v = p.t[t], r = range(v, ALM[t]); return `<div class="rd ${r ? r.st : ''}"><span>${name || info(t)[0]}</span><b>${fmt(t, v)} <small>${info(t)[1]}</small></b>${r ? `${r.html}<em>${r.word}</em>` : ''}</div>`; };
const NAMES = { 'PI-101': 'Separator pressure', 'LI-101': 'Oil level in the separator', 'PI-403': 'Pump outlet pressure', 'FI-404': 'Oil to the pipeline', 'UX-301': 'Distance from surge', 'PI-303': 'Compressor outlet pressure', 'TI-202': 'Bottom of the tower', 'AI-201': 'Fizz left in the oil', 'FI-801': 'Gas going to the flare' };
export class Guide {
  constructor(h) { this.h = h; this.el = $('#talk'); this.top = $('#lbar'); this.done = h.store.get('learn', {}); this.L = null; this.sh = 0; addEventListener('resize', () => { this.dh = 0; }); this.el.addEventListener('input', e => { const d = e.target.dataset; if (d.dl != null) this.dial(+e.target.value); else if (d.in != null) h.see.set(+e.target.value / 100); }); }
  get on() { return !!this.L; }
  get count() { return LESSONS.filter(l => this.done[l.id]).length; }
  get upNext() { return LESSONS.find(l => !this.done[l.id]); }
  start(id) {
    const h = this.h, L = LESSONS.find(q => q.id === id); if (!L) return; h.keep(); h.practice(HOUR[id] || 9); this.L = L; this.i = -1; h.app.classList.add('learn'); const w = h.w; w.setMode('labels', false); w.setMode('flow', false); w.setMode('xray', false); L.prep?.(h.p);
    this.el.hidden = this.top.hidden = false; this.go(0);
  }
  clean() { const h = this.h, w = h.w; if (this.ride) { this.ride.dispose(); this.ride = null; } this.m = null; this.word = 0; w.rig = null; w.wp = null; if (w.xray) w.setMode('xray', false); this.el.querySelectorAll('.ar *').forEach(e => { e.disabled = true; }); }
  go(i, back) {
    const h = this.h, w = h.w, L = this.L; this.clean(); if (i >= L.beats.length) return this.finish(); i = Math.max(0, i); const b = this.b = L.beats[i], first = this.i < 0; this.i = i; this.ok = !this.task(b); this.t = 0; this.held = 0; this.fb = null; this.show_ = 0; this.who = b.who || L.who; this.cap = ''; this.acted = 0; this.sent = '';
    if (b.view === 'ctrl') { h.see.close(); h.setView('ctrl'); h.setPage(b.page || 'glance'); if ('panel' in b) h.openPanel(b.panel, 1); } else { if (h.view !== 'field') h.setView('field'); h.openPanel(null); }
    if (b.inside) { h.see.lesson(b.inside, { focus: b.focus || [], v: b.v }); if (b.ctl) h.see.v.to = { ...h.see.v.home }; if (!b.sw && h.see.v.on && !(b.focus || []).length) h.see.v.toggle(false); } else if (!b.view) h.see.close();
    if (b.shot) this.look(b.shot, !(b.find || b.walk), first); else if (!b.inside && !b.ride && !b.view && this.held_) w.rig = this.held_;
    if (b.near) w.POS.SPOT = { x: b.near[0], y: 1, z: b.near[1], w: .6, h: 2, d: .6 }; if (b.dial) { L.prep?.(h.p, 1); this.dv = h.p.s.pid[b.dial.pid].sp; }
    b.run?.(h.p); h.setSpd(b.spd || 1); if (b.ride) { const R = this.ride = new Ride(w, b.ride); w.rig = R.fn = dt => R.frame(dt); this.cap = R.stop.cap; } this.draw(); if (b.mini || b.quiz) this.play(); if (!first && !back) h.beep(620, .05, .02);
  }
  task(b) { return !!(b.ride || b.ask || b.order || b.quiz || b.mini || b.find || b.walk || b.goal); }
  look(k, hold, first) {
    const w = this.h.w, S = SHOTS[k]; let to; if (S) { const a = V(S.pos), d = V(S.at).sub(a); to = { pos: a, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) }; } else to = w.spot(k); if (!to) return; if (w.wh[0] < w.wh[1] && S) to.pos.add(V(S.at).sub(to.pos).multiplyScalar(-.12)); if (hold === true && this.at === k && !first && w.pos.distanceTo(to.pos) < .6) { w.rig = this.held_; return; }
    if (first) { const f = V([-Math.sin(to.yaw), 0, -Math.cos(to.yaw)]); w.pos.copy(to.pos).addScaledVector(f, -5); w.pos.y = to.pos.y + 1.2; w.yaw = to.yaw - .06; w.pitch = to.pitch; w.glide(to, hold, 3.4); } else w.glide(to, hold); this.held_ = hold ? w.rig : null; this.at = hold ? k : null;
  }
  // ---- the dialog
  draw() {
    const b = this.b, L = this.L, n = L.beats.length, h = this.h, w = this.who, last = this.i === n - 1; const txt = b.ride ? this.cap : this.ok && b.y ? b.y : b.ask ? b.ask[0] : b.t; let a = '';
    if (b.cards) a += `<div class="cds n${b.cards.length}">${b.cards.map(c => `<div><b>${c[0]}</b><span>${c[1]}</span>${c[2] ? `<small>${c[2]}</small>` : ''}</div>`).join('')}</div>`;
    if (b.gauge) a += `<div class="rds">${b.gauge.map(t => `<div data-rd="${t}">${reading(h.p, t, NAMES[t])}</div>`).join('')}</div>`;
    if (b.dial) { const d = b.dial; a += `<div class="ctl"><label><b>${d.n} <output>${this.dv.toFixed(d.step < .1 ? 2 : 0)} ${d.u}</output></b><input type="range" min="${d.min}" max="${d.max}" step="${d.step}" value="${this.dv}" data-dl aria-label="${d.n}"></label></div>`; }
    if (b.ctl) a += h.see.control(b.sw); if (b.acts && !this.ok) a += `<div class="row acts">${b.acts.map((q, i) => `<button class="pri" data-ga="${i}" ${b.ready && !b.ready(h.p) || this.acted ? 'disabled' : ''}>${q[0]}</button>`).join('')}<span class="rt">${b.ready && !b.ready(h.p) ? b.rt : this.sent}</span></div>`;
    if (b.ask) { this.op = this.op && this.op.i === this.i ? this.op : { i: this.i, L: shuf(b.ask[1].map((_, k) => k)), x: [] }; a += `<div class="ops">${this.op.L.map(k => `<button data-gq="${k}" class="${this.ok && k === b.ask[2] ? 'ok' : this.op.x.includes(k) ? 'no' : ''}" ${this.ok || this.op.x.includes(k) ? 'disabled' : ''}>${b.ask[1][k]}</button>`).join('')}</div>${this.ok ? `<p class="fb g">${gloss(b.ask[3], 1)}</p>` : this.fb ? `<p class="fb">${this.fb}</p>` : ''}`; }
    if (b.order) { this.od = this.od && this.od.i === this.i ? this.od : { i: this.i, L: shuf(b.order), k: 0 }; if (this.od.k === 0 && this.od.L.join() === b.order.join()) this.od.L.reverse(); a += `<div class="ords">${this.od.L.map(q => { const k = b.order.indexOf(q); return `<button data-or="${k}" class="${k < this.od.k ? 'ok' : ''}" ${k < this.od.k ? 'disabled' : ''}>${k < this.od.k ? `<i>${k + 1}</i>` : ''}${q}</button>`; }).join('')}</div>`; }
    if (b.mini || b.quiz) a += '<div class="mn"></div>'; if (b.wait && !this.ok) a += '<div class="wt"><i></i><i></i><i></i></div>'; if (b.ride) a += '<div class="hold rp"><i></i></div>'; if ((b.find || b.walk) && !this.ok) a += `<p class="fb">${this.fb || (this.show_ ? b.hint || '' : '')}</p>`;
    const btn = b.next || (last ? 'Finish' : 'Next'), keep = this.el.querySelector('.mn'), minis = keep && this.m && !b.ride ? keep : null;
    this.el.innerHTML = `<div class="tk ${this.ok && (b.y || b.ask) ? 'good' : ''} ${b.mini || b.quiz ? 'roomy' : ''}"><div class="pf">${face(w, 84)}</div><div class="bd"><p class="nm"><b>${w}</b> <span>${ROLE[w] || ''}</span></p><p class="tx">${gloss(txt || '', 2)}</p><div class="ar">${a}</div><div class="nv">${this.i ? '<button data-g="back">Back</button>' : ''}${b.ride && !this.ok ? `<button data-g="fast" class="${this.ride?.speed > 1 ? 'on' : ''}">Faster</button>` : ''}${(b.find || b.walk) && !this.ok ? '<button data-g="show">Show me</button>' : ''}<span></span>${this.ok ? `<button class="pri" data-g="next">${btn}</button>` : '<button data-g="skip">Skip this</button>'}</div></div></div>`;
    if (minis) this.el.querySelector('.mn').replaceWith(minis); this.top.innerHTML = `<b>${L.n}</b><div class="pg" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${this.i + 1}" aria-label="Lesson progress">${L.beats.map((_, i) => `<i class="${i < this.i ? 'd' : i === this.i ? 'c' : ''}"></i>`).join('')}</div><button data-g="leave">Leave lesson</button>`; h.see.tick(true); if (this.ok) this.el.querySelector('[data-g=next]')?.focus({ preventScroll: true });
  }
  pass() { if (this.ok) return; this.ok = true; const b = this.b, w = this.h.w; this.h.chime([659, 880]); w.wp = null; w.setMode('labels', false); if (b.find) this.look(b.find, true); this.draw(); }
  play() {
    const b = this.b, el = this.el.querySelector('.mn'), beep = g => g ? this.h.beep(880, .09, .04) : this.h.beep(240, .18, .05), ok = t => { if (this.ok || this.b !== b || !el.isConnected) return; el.insertAdjacentHTML('beforeend', `<p class="fb g">${t}</p>`); this.pass(); };
    if (b.mini) { this.m = MINIS[b.mini]({ el, ok, beep }, b.opt || {}); return; }
    const Q = QUIZ[b.quiz](); let k = 0, right = 0; const show = () => { const q = Q[k]; el.innerHTML = `<div class="qz"><p class="cnt">${k + 1} of ${Q.length}</p><b class="bigt">${q.big}</b><p>${q.q}</p><div class="op3 n${q.o.length}">${q.o.map((o, i) => `<button data-mo="${i}">${o}</button>`).join('')}</div><p class="fb" role="status"></p></div>`; }; show(); let miss = 0;
    this.m = { click: (i, btn) => { if (this.lock) return; const q = Q[k], f = el.querySelector('.fb'); if (i === q.a) { btn.classList.add('ok'); beep(1); if (!miss) right++; miss = 0; this.lock = 1; f.className = 'fb g'; f.textContent = q.y; setTimeout(() => { this.lock = 0; if (!el.isConnected) return; if (++k >= Q.length) { el.innerHTML = ''; ok(`${right} of ${Q.length} right first time. ${right === Q.length ? 'You have it.' : 'It comes quickly once you see the tags every day.'}`); } else show(); }, 1050); } else { miss = 1; btn.classList.add('no'); btn.disabled = true; beep(0); f.textContent = q.y; } } };
  }
  dial(v) { const d = this.b.dial; this.dv = v; this.h.p.setPid(d.pid, { sp: v, m: d.pid === 'FIC-201' ? 'C' : 'A' }); const o = this.el.querySelector('output'); if (o) o.textContent = `${v.toFixed(d.step < .1 ? 2 : 0)} ${d.u}`; }
  // ---- every frame
  frame(dt) {
    if (!this.on) return; const h = this.h, w = h.w, b = this.b, H = w.wh[1]; this.t += dt; if (!this.dh || this.t - (this.dt_ || 0) > .3 || this.t < .1) { this.dt_ = this.t; this.dh = this.el.firstElementChild?.offsetHeight || 0; } const want = this.dh ? Math.min(H * .3, (this.dh + 14) / 2 - 20) : 0; this.sh += (want - this.sh) * Math.min(1, dt * 5); if (h.see.on) { shiftView(h.see.v.cam, w.wh[0], H, this.sh); h.see.v.want = Math.max(1, Math.min(1.7, .74 / Math.max(.3, (H - this.dh - 18) / H))); } else shiftView(w.cam, w.wh[0], H, this.sh); h.app.style.setProperty('--tk', (this.dh + 14) + 'px');
    if (this.ride) { const R = this.ride; const c = R.stop.cap; if (c !== this.cap) { this.cap = c; const e = this.el.querySelector('.tx'); if (e) { e.innerHTML = gloss(c, 2); e.classList.remove('nw'); void e.offsetWidth; e.classList.add('nw'); } } const e = this.el.querySelector('.rp i'); if (e) e.style.width = (R.s / R.len * 100).toFixed(1) + '%'; if (R.done && !this.ok) { this.ok = true; h.chime([659, 880]); this.draw(); const e2 = this.el.querySelector('.rp i'); if (e2) e2.style.width = '100%'; } }
    this.m?.tick?.(dt); if (!this.ok) b.tick?.(h.p, this.t);
    if (!this.ok && b.goal) { let g = false; if (b.inside) { const v = h.see.v, a = v.api || {}; if (this.t > .8) g = b.goal({ v: v.v, on: v.on, surge: !!a.surge?.(), opened: !!a.opened?.() }); } else g = b.goal(h.p) && this.t > (b.acts || b.dial ? .2 : 3); this.held = g ? this.held + dt : 0; if (this.held > (b.inside ? 1.1 : .5)) this.pass(); }
    if (!this.ok && b.walk) { const q = b.near || [w.POS[b.walk].x, w.POS[b.walk].z]; if (Math.hypot(w.pos.x - q[0], w.pos.z - q[1]) < 1.9) this.pass(); }
    if (this.show_ || b.walk && !this.ok) w.wp = b.near ? 'SPOT' : b.find || b.walk;
  }
  // four times a second
  upd() { if (!this.on) return; const b = this.b, p = this.h.p; this.el.querySelectorAll('[data-rd]').forEach(e => { const x = reading(p, e.dataset.rd, NAMES[e.dataset.rd]); if (e._h !== x) { e._h = x; e.innerHTML = x; } }); if (b.acts && b.ready && !this.ok && !this.acted) { const r = b.ready(p); if (r) { const e = this.el.querySelector('[data-ga]'); if (e?.disabled) { e.disabled = false; this.el.querySelector('.rt').textContent = 'Ready.'; this.h.beep(760, .1); this.h.setSpd(5); } } } }
  tags() { return this.on && !this.ok && (this.show_ || this.b.walk) ? [this.b.near ? 'SPOT' : this.b.find || this.b.walk] : []; }
  // ---- input
  click(d, btn) {
    const h = this.h, b = this.b; if (!this.on) return false;
    if (d.g) { if (d.g === 'next') this.go(this.i + 1); else if (d.g === 'back') this.go(this.i - 1, 1); else if (d.g === 'skip') this.skip(); else if (d.g === 'leave') this.leave(); else if (d.g === 'fast') { this.ride.speed = this.ride.speed > 1 ? 1 : 2.4; btn.classList.toggle('on', this.ride.speed > 1); } else if (d.g === 'show') { this.show_ = 1; h.w.setMode('labels', true); if (b.find) this.look(b.find, false); this.draw(); } return true; }
    if (d.gq != null) { const k = +d.gq; if (k === b.ask[2]) this.pass(); else { this.op.x.push(k); this.fb = b.ask[4]?.[k] || 'Not quite. Try another.'; h.beep(240, .18, .05); this.draw(); } return true; }
    if (d.or != null) { const k = +d.or; if (k === this.od.k) { this.od.k++; h.beep(560 + k * 80, .09, .04); if (this.od.k === b.order.length) this.pass(); else this.draw(); } else { btn.classList.remove('sk'); void btn.offsetWidth; btn.classList.add('sk'); h.beep(240, .15, .05); } return true; }
    if (d.ga != null) { const r = b.acts[+d.ga][1](h.p); this.acted = 1; this.sent = typeof r === 'string' ? r : ''; if (typeof r === 'string' && r) this.acted = 0; this.draw(); return true; }
    if (d.mo != null) { this.m?.click?.(+d.mo, btn); return true; } if (d.pin != null) { h.see.pin(+d.pin); return true; } return false;
  }
  pick(tag) { const b = this.b; if (!tag) return; if (b.find && !this.ok) { if (tag === b.find) return this.pass(); this.fb = `That is ${tag}, ${nick(tag).toLowerCase()}. Keep looking.`; this.h.beep(260, .15, .04); this.draw(); } }
  skip() { const b = this.b, h = this.h; if (b.ride) return this.go(this.i + 1); if (b.goal && !b.inside) { b.tick?.(h.p, 99); b.acts?.forEach(q => q[1](h.p)); if (b.dial) this.dial(b.dial.max - b.dial.step * 2); } this.go(this.i + 1); }
  key(k) { if (k === 'enter' && this.ok) { this.go(this.i + 1); return true; } if (k === 'escape') return true; return false; }
  stop() { const h = this.h, w = h.w; this.clean(); h.see.close(); this.L = null; this.el.hidden = this.top.hidden = true; this.el.innerHTML = ''; h.app.classList.remove('learn'); shiftView(w.cam, w.wh[0], w.wh[1], 0); if (h.see._v) shiftView(h.see._v.cam, w.wh[0], w.wh[1], 0); this.sh = 0; this.at = this.held_ = null; w.setMode('labels', true); w.pos.y = 1.75; }
  leave() { this.stop(); this.h.week(); }
  finish() { const L = this.L, h = this.h, was = !!this.done[L.id]; this.done[L.id] = 1; h.store.set('learn', this.done); this.stop(); h.lessonDone(L, was, LESSONS.length === this.count); }
}
