// See inside: the cutaway viewer on screen, with labels to tap, one slider to play with and a plain sentence that says what it means.
import { Inside } from './inside.js';
import { MODELS } from './models.js';
import { gloss, nick } from './plain.js';
const T = window.THREE;
export const CUTS = Object.entries(MODELS).map(([id, D]) => ({ id, n: D.n, sum: D.sum, tags: D.tags }));
// slide the picture so the subject sits clear of the panels on top of it
export const shiftView = (cam, W, H, y, x = 0) => { const v = cam.view; if (v && v.enabled && v.fullWidth === W && v.fullHeight === H && Math.abs(v.offsetY - y) < .5 && Math.abs(v.offsetX - x) < .5) return; if (y < .5 && Math.abs(x) < .5) { if (v?.enabled) cam.clearViewOffset(); return; } cam.setViewOffset(W, H, x, y, W, H); };
export class See {
  constructor(h) {
    this.h = h; this.el = document.querySelector('#ins'); this.on = false; this.id = null; this.el.insertAdjacentHTML('beforeend', '<div class="inh"></div><div class="ino" hidden></div><div class="trycard" hidden></div>'); const q = s => this.el.querySelector(s); this.head = q('.inh'); this.note = q('.ino'); this.tryc = q('.trycard');
    this.el.addEventListener('input', e => { if (e.target.dataset.in != null) this.set(+e.target.value / 100); });
  }
  get v() { return this._v || (this._v = new Inside(this.h.w, this.el)); }
  // on its own, from a panel or the library
  open(id, tag) {
    const h = this.h, D = MODELS[id]; if (!D) return; if (!this.on) this.back = { view: h.view, menu: h.menuOpen }; h.hide(); if (h.view !== 'field') h.setView('field'); this.show(); this.solo = true; const bar = h.setOf?.(tag) || 14; if (id === 'psv' && this.v.bar !== bar) { this.v.close(); this.v.bar = bar; } this.v.open(id, { focus: null }); this.id = id; this.pinned = null; this.note.hidden = true;
    this.head.innerHTML = `<div><h2>${D.n}</h2><p>${D.tags.map(t => `<span class="tg">${t}</span>`).join('')}</p><p>${gloss(D.sum)}</p></div><button class="pri" data-see="close">${this.back.menu ? 'Back' : 'Back to the plant'}</button>`; this.head.hidden = false; this.tryc.hidden = false; this.tryc.innerHTML = this.control(true) + `<div class="alt"><span>Look inside another</span><select data-see-pick aria-label="Look inside another">${CUTS.map(c => `<option value="${c.id}" ${c.id === id ? 'selected' : ''}>${c.n}</option>`).join('')}</select></div>`; this.tick(true); this.tag = tag;
  }
  // as part of a lesson: the dialog holds the text and the slider
  lesson(id, o) { this.show(); this.solo = false; this.head.hidden = this.tryc.hidden = this.note.hidden = true; this.v.open(id, { lesson: 1, ...o }); this.id = id; }
  show() { if (this.on) return; this.on = true; this.el.hidden = false; this.h.app.classList.add('seein'); this.h.resize(); }
  close() { if (!this.on) return; this.on = false; this.el.hidden = true; this.h.app.classList.remove('seein'); this._v?.close(); this.id = null; if (this.solo) { this.solo = false; if (this.back.menu) this.h.library(); else if (this.back.view !== 'field') this.h.setView(this.back.view); } }
  control(sw) { const D = MODELS[this.id || this.v.id], c = D.ctl; return `<div class="ctl"><label><b>${c.n}</b><input type="range" min="0" max="100" value="${Math.round(this.v.v * 100)}" data-in aria-label="${c.n}"></label><div class="lh"><span>${c.lo}</span><span>${c.hi}</span></div>${c.sw && sw ? `<button data-see="sw" class="${this.v.on ? 'on' : ''}">${c.sw}</button>` : ''}<div class="ss" role="status"></div></div>`; }
  set(v) { this.v.val(v); this.tick(true); }
  toggle() { this.v.toggle(!this.v.on); document.querySelectorAll('[data-see=sw]').forEach(b => b.classList.toggle('on', this.v.on)); this.tick(true); }
  // refresh the plain sentence and the readings
  tick(now) { if (!this.on) return; const t = performance.now(); if (!now && t - (this.tk || 0) < 180) return; this.tk = t; const s = this.v.status(), h = `<p class="${s.s}"><i></i>${s.t}</p>${(s.r || []).length ? `<div class="rr">${s.r.map(q => `<span>${q[0]} <b>${q[1]}</b></span>`).join('')}</div>` : ''}`; document.querySelectorAll('.ctl .ss').forEach(e => { if (e._h !== h) { e._h = h; e.innerHTML = h; } }); }
  frame(dt) { if (!this.on) return; const v = this.v, W = this.h.w.wh[0], H = this.h.w.wh[1]; if (this.solo) { const b = this.tryc.offsetHeight + 12, t = this.head.offsetHeight + 8, side = W > 980; v.want = side ? 1 : Math.min(1.7, H / Math.max(180, H - b - t)); shiftView(v.cam, W, H, side ? 0 : Math.max(0, (b - t) / 2), side ? -this.tryc.offsetWidth * .52 : 0); } v.frame(dt); this.tick(); }
  pin(i) { const q = this.v.k.pins[i]; if (!q) return; this.pinned = this.pinned === i ? null : i; this.v.pe.forEach((e, k) => e.classList.toggle('on', k === this.pinned)); this.note.hidden = this.pinned == null; if (this.pinned != null) this.note.innerHTML = `<b>${q.name}</b><p>${gloss(q.text)}</p>`; this.note.style.bottom = this.solo && innerWidth < 821 ? this.tryc.offsetHeight + 18 + 'px' : ''; if (!this.solo && this.pinned != null) this.note.hidden = false; }
  click(d) { if (d.pin != null) { this.pin(+d.pin); return true; } if (d.see === 'close') { this.close(); return true; } if (d.see === 'sw') { this.toggle(); return true; } if (d.see) { this.open(d.see, d.t); return true; } return false; }
}
