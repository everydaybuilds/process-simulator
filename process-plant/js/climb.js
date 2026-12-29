// Ladders and platforms: climb with E, walk about up there, climb down again.
const T = window.THREE, V = (x, y, z) => new T.Vector3(x, y, z);
export const CLIMB = {
  // is there floor under this point at the height the player stands on?
  floorAt(x, z, y, m = .26) { for (const d of this.decks) { if (Math.abs(d.y - y) > .16) continue; if (d.ring) { const r = Math.hypot(x - d.x, z - d.z); if (r > d.r0 + m && r < d.r1 - m * .8) return d; } else if (x > d.x0 + m && x < d.x1 - m && z > d.z0 + m && z < d.z1 - m) return d; } return null; },
  // the ladder within reach, and which way it goes from here
  ladderHere() { if (this.fly || this.drive || this.rig) return null; const y = this.deckY || 0; let b = null, bd = 1.75; for (const l of this.lads || []) { const d = Math.hypot(this.pos.x - l.x - l.ox * .35, this.pos.z - l.z - l.oz * .35); if (d > bd) continue; const up = Math.abs(l.y0 - y) < .4 && l.y1 - y > 1, dn = Math.abs(l.y1 - y) < .4 && y - l.y0 > 1; if (!up && !dn) continue; if (up && !this.landing(l, 1)) continue; if (dn && !this.landing(l, 0)) continue; bd = d; b = { l, up }; } return b; },
  landing(l, up) { const y = up ? l.y1 : l.y0, k = up ? 'L1' : 'L0'; if (l[k] !== undefined) return l[k]; if (y < .5) return l[k] = [l.x + l.ox * .75, l.z + l.oz * .75, 0]; let b = null, bd = 9; for (let r = .3; r < 1.7; r += .1) for (let i = 0; i < 24; i++) { const x = l.x + Math.cos(i * Math.PI / 12) * r, z = l.z + Math.sin(i * Math.PI / 12) * r; if (!this.floorAt(x, z, y)) continue; const c = r + (up ? .4 : 0) * ((x - l.x) * l.ox + (z - l.z) * l.oz); if (c < bd) { bd = c; b = [x, z, y]; } } return l[k] = b; },
  climb(c, done) {
    const { l, up } = c, s = up ? 1 : -1, x = l.x + l.ox * .52, z = l.z + l.oz * .52, y0 = up ? l.y0 : l.y1, y1 = up ? l.y1 : l.y0, E = this.landing(l, up), yaw = Math.atan2(l.ox, l.oz), a = this.pos.clone(), ya = this.yaw, pa = this.pitch; let t = 0, ph = 0; this.climbing = true; this.vel.set(0, 0, 0);
    const dy = Math.atan2(Math.sin(yaw - ya), Math.cos(yaw - ya)), top = Math.max(y0, y1) + 1.75; const f = this.rig = dt => {
      if (ph === 0) { t = Math.min(1, t + dt / .5); const k = t * t * (3 - 2 * t); this.pos.lerpVectors(a, V(x, y0 + 1.75, z), k); this.yaw = ya + dy * k; this.pitch = pa + ((up ? .35 : -.35) - pa) * k; if (t >= 1) { ph = 1; t = 0; } }
      else if (ph === 1) { const v = (this.keys.shift ? 3.4 : 2.3) * dt; this.pos.y += s * v; this.pos.x = x + Math.sin(this.pos.y * 5) * .02; this.pitch += ((up ? .12 : -.2) - this.pitch) * dt; this.kit?.play('climb', this.keys.shift ? 1.5 : 1); const q = Math.floor(this.pos.y / .3); if (q !== f.q) { f.q = q; this.rung?.(); } if (up ? this.pos.y >= y1 + 1.75 : this.pos.y <= y1 + 1.75) { this.pos.y = y1 + 1.75; ph = 2; t = 0; f.b = this.pos.clone(); } }
      else { t = Math.min(1, t + dt / .45); this.pos.lerpVectors(f.b, V(E[0], y1 + 1.75, E[1]), t * t * (3 - 2 * t)); if (t >= 1) { this.deckY = y1 < .5 ? 0 : y1; this.climbing = false; this.rig = null; this.vel.set(0, 0, 0); done?.(up); } }
    };
  },
};
