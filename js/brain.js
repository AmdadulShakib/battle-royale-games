'use strict';
// Bot behaviour: drop, loot, rotate with the storm, fight, heal, and look after squadmates.
class Brain {
  constructor(a, skill) { this.a = a; this.k = skill; a.brain = this; this.reset(); }
  reset() { Object.assign(this, { think: rnd(.4), foe: null, seen: -99, react: 0, los: false, err: 1, goal: null, item: null, skip: new Set(), side: Math.random() < .5 ? 1 : -1, det: 0, feelT: 0, stuck: 0, lastP: null, lastT: 0, strafeT: 0, strafe: 1, burst: 0, lootT: 0, dest: null, jumpQ: 0, delay: rnd(.3, 1.4), off: { x: rnd(-9, 9), z: rnd(-9, 9) }, spot: null }); }
  onHurt(from) { const G = this.a.game; if (!from || from.squad === this.a.squad || !from.alive) return; if (!this.foe || G.time - this.seen > 1.2) { this.foe = from; this.seen = G.time; this.spot = from.pos.clone(); this.react = G.time + lerp(.7, .28, this.k) + rnd(.2); this.err = 1; } }
  leader() { const a = this.a, P = a.game.player; if (!a.game.squadMode) return null; if (P.squad === a.squad) return P.alive ? P : null; for (const m of a.game.actors) if (m.squad === a.squad && m.alive) return m === a ? null : m; return null; }

  blocked(ang, L = 2.1) { const p = this.a.pos, dx = -Math.sin(ang), dz = -Math.cos(ang); if (groundH(p.x + dx * 4, p.z + dz * 4) < -1.6) return true; const h = Col.ray(p.x, p.y + .8, p.z, dx, 0, dz, L); return !!h && h.kind !== 'dirt'; }
  go(x, z, sprint) {
    const a = this.a, p = a.pos, G = a.game, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < .5) { a.mv.x = a.mv.z = 0; return true; } let ang = Math.atan2(-dx, -dz);
    if (G.time > this.feelT) { this.feelT = G.time + .16 + rnd(.06); this.det = 0; const L = Math.min(2.1, d); if (this.blocked(ang, L)) { for (const o of [.55, 1.05, 1.6, -.55, -1.05, -1.6, 2.3, -2.3]) if (!this.blocked(ang + o * this.side)) { this.det = o * this.side; if (o < 0) this.side *= -1; this.feelT += .22; break; } } }
    if (G.time - this.lastT > 1) { if (this.lastP && Math.hypot(p.x - this.lastP.x, p.z - this.lastP.z) < .9) { this.stuck++; this.side *= -1; a.jump(); this.det = this.side * rnd(1.2, 2.4); this.feelT = G.time + .7; if (this.stuck > 3) { if (this.item) { this.skip.add(this.item); this.item = null; } this.goal = null; this.stuck = 0; } } else this.stuck = Math.max(0, this.stuck - 1); this.lastP = p.clone(); this.lastT = G.time; }
    ang += this.det; a.mv.x = -Math.sin(ang); a.mv.z = -Math.cos(ang); a.sprint = !!sprint; if (!this.los) this.look(ang, 0, 7); return false;
  }
  look(yaw, pitch, rate) { const a = this.a, m = rate * this.dt; a.yaw += clamp(angDiff(yaw, a.yaw), -m, m); a.pitch += clamp(pitch - a.pitch, -m, m); }

  scan() {
    const a = this.a, G = a.game, p = a.pos, g = a.gun, view = g && GUNS[g.id].zoom >= 3 ? 165 : g ? 105 : 40, c = [];
    for (const o of G.actors) { if (o === a || o.squad === a.squad || !o.active || o.state === 'sky') continue; const d = o.pos.distanceTo(p); if (d > view) continue; const f = Math.abs(angDiff(Math.atan2(-(o.pos.x - p.x), -(o.pos.z - p.z)), a.yaw)); const loud = G.time - o.lastShot < 1.2 && d < 95; if (f > 1.25 && d > 10 && !loud) continue; if (o.crouch && o.speed < .5 && d > 60) continue; c.push([d + (o.state === 'knocked' ? 60 : 0) + (o === this.foe ? -12 : 0), o]); }
    c.sort((x, y) => x[0] - y[0]); for (const [, o] of c.slice(0, 3)) if (Col.sees(p.x, p.y + a.headY(), p.z, o.pos.x, o.pos.y + o.headY() - .1, o.pos.z)) return o; return null;
  }
  // choose the best held gun for this distance
  arm(d) { const a = this.a, val = g => { if (!g) return -1; const D = GUNS[g.id]; if (g.mag < 1 && a.inv[D.ammo] < 1) return -1; const r = { Pistol: 1, Shotgun: d < 14 ? 6 : .5, SMG: d < 30 ? 4 : 2, Assault: 3.6, LMG: 3.2, Marksman: d > 40 ? 5 : 2, Sniper: d > 50 ? 6 : 1 }[D.cls]; return r + (g.mag > 0 ? .6 : 0); }; const v = [val(a.guns[0]), val(a.guns[1])], i = v[0] >= v[1] ? 0 : 1; if (v[i] < 0) { if (a.slot !== 2) a.equip(2); return false; } if (a.slot !== i && a.cd <= 0 && a.rel <= 0 && (a.slot === 2 || v[i] > v[a.slot] + .9 || !a.gun)) a.equip(i); return true; }

  decide() {
    const a = this.a, G = a.game, now = G.time, f = this.scan();
    if (f) { if (f !== this.foe) { this.foe = f; this.react = now + lerp(.8, .3, this.k) + rnd(.3); this.err = 1; } this.los = true; this.seen = now; this.spot = f.pos.clone(); } else { this.los = false; if (this.foe && (!this.foe.alive || now - this.seen > 5)) this.foe = null; }
    if (now > this.lootT && !this.los) {
      this.lootT = now + .5; for (const i of G.loot.near(a.pos, 1.9)) if (a.wants(i) && !(i.keep > now)) a.take(i);
      if (this.item && (this.item.gone || !a.wants(this.item))) this.item = null;
      if (!this.item) { const L = this.leader(), armed = a.guns.some(g => g && (g.mag > 0 || a.inv[GUNS[g.id].ammo] > 0)), R = armed ? (L ? 20 : 34) : 90; let best = R; for (const i of G.loot.items) { if (i.gone || Math.abs(i.y - a.pos.y) > (Math.hypot(i.x - a.pos.x, i.z - a.pos.z) > 6 ? 3.5 : 1.3) || i.y - groundH(i.x, i.z) > 1.3) continue; const d = Math.hypot(i.x - a.pos.x, i.z - a.pos.z) * (i.k === 'gun' && !armed ? .5 : 1); if (d < best && !this.skip.has(i) && !G.zone.outside(i.x, i.z) && a.wants(i)) { best = d; this.item = i; } } this.stuck = 0; }
    }
  }
  update(dt) {
    this.dt = dt; const a = this.a, G = a.game, P = G.player, p = a.pos; if (!a.alive) return;
    if (a.state === 'plane') { if (!G.plane.open) return; if (a.squad === P.squad && !P.isBot && P.alive) { if (P.state !== 'plane' && (this.delay -= dt) <= 0) G.jump(a); } else if (G.plane.q >= this.jumpQ || G.plane.last) G.jump(a); return; }
    if (a.state === 'sky' || a.state === 'chute') { const t = a.squad === P.squad && P.alive && !P.isBot ? { x: P.pos.x + this.off.x, z: P.pos.z + this.off.z } : this.dest || p, dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz); a.dive = d < 30 && a.state === 'sky'; a.mv.x = d > 2 ? dx / d : 0; a.mv.z = d > 2 ? dz / d : 0; a.yaw += clamp(angDiff(Math.atan2(-dx, -dz), a.yaw), -2 * dt, 2 * dt); return; }
    a.mv.x = a.mv.z = 0; a.ads = false;
    if (G.phase === 'warmup') { if (!this.goal || Math.hypot(this.goal.x - p.x, this.goal.z - p.z) < 1.5) this.goal = Math.random() < .012 ? { x: G.pad.x + rnd(-26, 26), z: G.pad.z + rnd(-7, 7) } : this.goal && Math.hypot(this.goal.x - p.x, this.goal.z - p.z) < 1.5 ? null : this.goal; if (this.goal) this.go(this.goal.x, this.goal.z, true); if (Math.random() < .002) a.jump(); return; }
    if (a.state === 'knocked') { const m = a.mates().filter(x => x.fit).sort((x, y) => x.pos.distanceTo(p) - y.pos.distanceTo(p))[0]; if (m && m.pos.distanceTo(p) > 1.8 && !(a.reviver)) this.go(m.pos.x, m.pos.z); return; }
    if ((this.think -= dt) <= 0) { this.think = rnd(.2, .36); this.decide(); }
    const Z = G.zone, now = G.time, out = Z.outside(p.x, p.z), dn = Math.hypot(p.x - Z.nx, p.z - Z.nz), away = Z.on && dn > Z.nr * .92, rush = out || (away && (Z.state === 'close' ? Math.hypot(p.x - Z.x, p.z - Z.z) > Z.r - 25 : Z.t < dn / 5 + 6)); a.crouch = false;
    if (this.foe && this.foe.alive && now - this.seen < 5 && !(out && !this.los)) return this.fight(rush);
    const calm = now - a.lastHit > 2.5, m = G.squadMode && calm && a.mates().find(x => x.state === 'knocked' && x.alive && x.pos.distanceTo(p) < 60);
    if (m && !out) { if (m.pos.distanceTo(p) < 1.9) { a.revive(m, dt); return; } if (!m.reviver || m.reviver === a) { this.go(m.pos.x, m.pos.z, true); return; } }
    if (a.use) { if (rush && !out) a.use = null; else return; }
    if (rush) { if (a.op === 'rudro') a.skill(); const g = this.ring || (this.ring = { x: 0, z: 0, i: -1 }); if (g.i !== Z.i) { const an = rnd(6.28), r = Math.sqrt(Math.random()) * Z.nr * .7; g.x = Z.nx + Math.cos(an) * r; g.z = Z.nz + Math.sin(an) * r; g.i = Z.i; } this.go(g.x, g.z, true); return; }
    if (calm) { if (a.hp < 110 && a.op === 'shefali' && a.skill()) return; if (a.hp < 130 && a.inv.med && a.startUse('med')) return; if (a.hp < 145 && a.inv.band && a.startUse('band')) return; if (a.en < 60 && a.hp < 190 && a.inv.cha && a.startUse('cha')) return; } const g = a.gun; if (g && g.mag < a.stat(g).mag * .6) a.startReload(); else if (!g) this.arm(30);
    if (this.spot && now - this.seen < 9 && this.k > .4 && a.hp > 120) { this.go(this.spot.x, this.spot.z, false); if (Math.hypot(this.spot.x - p.x, this.spot.z - p.z) < 5) this.spot = null; return; }
    const L = this.leader(), far = L ? L.pos.distanceTo(p) : 0; if (this.item && far < 45) { const i = this.item; if (Math.hypot(i.x - p.x, i.z - p.z) < 1.5) { if (a.wants(i)) a.take(i); this.skip.add(i); this.item = null; } else this.go(i.x, i.z, true); return; }
    if (L) { const x = L.pos.x + this.off.x * .6, z = L.pos.z + this.off.z * .6, d = Math.hypot(x - p.x, z - p.z); if (d > 4) this.go(x, z, d > 12); else { if (L.crouch) a.crouch = true; if (Math.random() < dt * .4) this.gaze = rnd(6.28); if (this.gaze !== undefined) this.look(this.gaze, 0, 2); } return; }
    if (!this.goal || Math.hypot(this.goal.x - p.x, this.goal.z - p.z) < 5) { const last = Z.i > 2; if (last && Math.random() > dt * .5 && this.goal) { a.crouch = true; if (Math.random() < dt * .6) this.gaze = rnd(6.28); if (this.gaze !== undefined) this.look(this.gaze, 0, 2.4); return; } for (let q = 0; q < 12; q++) { const an = rnd(6.28), r = Math.sqrt(Math.random()) * Math.min(Z.nr, 150) * .85, s = Math.random() < .5 && Z.i < 2 ? pick(POIS) : null, x = s ? s.x + rnd(-20, 20) : Z.nx + Math.cos(an) * r, z = s ? s.z + rnd(-20, 20) : Z.nz + Math.sin(an) * r; if (groundH(x, z) > 1 && Math.hypot(x - Z.nx, z - Z.nz) < Z.nr) { this.goal = { x, z }; break; } } }
    if (this.goal) this.go(this.goal.x, this.goal.z, Math.hypot(this.goal.x - p.x, this.goal.z - p.z) > 25);
  }
  fight(rush) {
    const a = this.a, G = a.game, now = G.time, dt = this.dt, f = this.foe, p = a.pos, T = this.los ? f.pos : this.spot, dx = T.x - p.x, dz = T.z - p.z, d = Math.hypot(dx, dz), yaw = Math.atan2(-dx, -dz), armed = this.arm(d), g = a.gun, D = g && GUNS[g.id]; const hot = now - a.lastHit < 1.4;
    if (!armed) { if (this.item && !this.item.gone && d > 3) { if (Math.hypot(this.item.x - p.x, this.item.z - p.z) < 1.6) { if (a.wants(this.item)) a.take(this.item); this.item = null; } else this.go(this.item.x, this.item.z, true); return; } if (d < 4) { this.look(yaw, 0, 9); a.mv.x = dx / d; a.mv.z = dz / d; if (d < 2 && Math.abs(angDiff(yaw, a.yaw)) < .5) a.swing(); } else { this.los = false; this.go(p.x - dx, p.z - dz, true); } return; }
    if (hot && a.hp < 125 && a.inv.wall && this.los && d > 5 && Math.random() < dt * (1.5 + this.k * 3)) { a.yaw = yaw; a.placeWall(); this.hide = now + 6; } if (hot && (a.op === 'borhan' || a.op === 'rudro')) a.skill(); if (a.hp < 100 && a.op === 'shefali') a.skill();
    if (this.hide > now && a.hp < 140 && !this.los && !a.use) { if (a.inv.med) a.startUse('med'); else if (a.inv.band) a.startUse('band'); } if (a.use) { a.crouch = true; return; }
    const hy = f.pos.y + (f.state === 'knocked' ? .3 : f.headY() - (this.k > .55 && this.aimHead ? .05 : .45)), ey = p.y + a.headY(), pit = Math.atan2(hy - ey, d); this.look(yaw, pit, lerp(5, 9, this.k)); this.err = Math.max(0, this.err - dt * lerp(.55, 1.1, this.k));
    if (this.los && now > this.react && a.cd <= 0 && Math.abs(angDiff(yaw, a.yaw)) < .12) {
      if (this.burst <= 0 && now > (this.rest || 0)) { this.burst = D.auto ? (d < 15 ? 12 : d < 40 ? 6 : 3) + (rnd(3) | 0) : D.cls === 'Shotgun' ? 2 : 1; this.aimHead = Math.random() < this.k * .35; }
      if (this.burst > 0) { a.ads = d > 12; const mv = f.speed > 4 ? 1.35 : 1, e = lerp(.066, .027, this.k) * (.45 + this.err * .8) * mv * (d < 8 ? 1.7 : 1) * (D.cls === 'Sniper' || D.cls === 'Marksman' ? .55 : 1) * (f.isPlayer ? 1.18 : 1), v = V3(dx, hy - ey, dz).normalize(); if (a.shoot(V3(p.x, ey, p.z), v, e)) { this.burst--; if (this.burst <= 0) this.rest = now + (D.auto ? rnd(.35, .95) : D.cls === 'Shotgun' ? .3 : rnd(.35, .9)) * lerp(1.5, .9, this.k); } }
    }
    if (g && g.mag < 1) a.startReload(); if (!this.los && now - this.seen > 1 && now - this.seen < 3 && d > 10 && d < 30 && a.inv.nade && Math.random() < dt * .9) { a.yaw = yaw; a.pitch = .12 + d * .009; a.throwNade(clamp(d / 24, .55, 1.15)); a.pitch = 0; }
    if ((this.strafeT -= dt) <= 0) { this.strafeT = rnd(.5, 1.5); this.strafe = Math.random() < .5 ? -1 : 1; this.duck = Math.random() < .28 && d > 14; if (Math.random() < this.k * .3 && d < 28) a.jump(); }
    const ideal = { Shotgun: 7, SMG: 14, Pistol: 14, Assault: 30, LMG: 34, Marksman: 65, Sniper: 85 }[D.cls], fx = dx / (d || 1), fz = dz / (d || 1), fwd = !this.los ? .9 : d > ideal * 1.3 ? .8 : d < ideal * .55 ? -.6 : 0; let mx = fx * fwd - fz * this.strafe * .8, mz = fz * fwd + fx * this.strafe * .8;
    if (rush) { const Z = G.zone, q = Math.hypot(Z.nx - p.x, Z.nz - p.z) || 1; mx = (Z.nx - p.x) / q; mz = (Z.nz - p.z) / q; } a.crouch = this.duck && !rush && this.los; const an = Math.atan2(-mx, -mz); if (now > (this.wT || 0)) { this.wT = now + .2; this.wall = this.blocked(an, 1.2); if (this.wall) this.strafe *= -1; } if (!this.wall) { a.mv.x = mx; a.mv.z = mz; } else if (!this.los) this.go(T.x, T.z, false);
  }
}
