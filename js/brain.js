'use strict';
// Bot behaviour: drop, loot, rotate with the storm, fight, heal, and look after squadmates.
class Brain {
  constructor(a, skill) { this.a = a; this.k = skill; a.brain = this; this.reset(); }
  reset() { Object.assign(this, { think: rnd(.4), foe: null, seen: -99, react: 0, los: false, err: 1, goal: null, item: null, skip: new Set(), side: Math.random() < .5 ? 1 : -1, det: 0, feelT: 0, stuck: 0, lastP: null, lastT: 0, strafeT: 0, strafe: 1, burst: 0, lootT: 0, dest: null, jumpQ: 0, delay: rnd(.3, 1.4), off: { x: rnd(-9, 9), z: rnd(-9, 9) }, spot: null, job: null, car: null, carT: 0, rideT: this.a.game.time + rnd(4, 40), trip: null, wait: 0, party: null, jam: 0, jams: 0, rev: 0, out: false, way: 0, clear: 9 }); }
  onHurt(from) { const G = this.a.game; if (!from || from.squad === this.a.squad || !from.alive) return; if (!this.foe || G.time - this.seen > 1.2) { this.foe = from; this.seen = G.time; this.spot = from.pos.clone(); this.react = G.time + lerp(.7, .28, this.k) + rnd(.2); this.err = 1; } }
  leader() { const a = this.a, P = a.game.player; if (!a.game.squadMode) return null; if (P.squad === a.squad) return P.alive ? P : null; for (const m of a.game.actors) if (m.squad === a.squad && m.alive) return m === a ? null : m; return null; }

  blocked(ang, L = 2.1) { const p = this.a.pos, dx = -Math.sin(ang), dz = -Math.cos(ang); if (groundH(p.x + dx * 4, p.z + dz * 4) < -1.6) return true; const h = Col.ray(p.x, p.y + .8, p.z, dx, 0, dz, L); return !!h && h.kind !== 'dirt'; }
  go(x, z, sprint) {
    const a = this.a, now = a.game.time; if (a.grounded && now > (this.wayT || 0)) { this.wayT = now + .1; this.w = a.game.world.route(a.pos, x, z); } const w = a.grounded && this.w; if (!w) return this.walk(x, z, sprint);
    if (w[2]) { this.det = 0; this.feelT = now + .1; } this.walk(w[0], w[1], sprint && w[3]); return false;
  }
  walk(x, z, sprint) {
    const a = this.a, p = a.pos, G = a.game, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (a.state === 'climb') return false; if (d < .5) { a.mv.x = a.mv.z = 0; return true; } let ang = Math.atan2(-dx, -dz);
    if (G.time > this.feelT) { this.feelT = G.time + .16 + rnd(.06); this.det = 0; const L = Math.min(2.1, d); if (this.blocked(ang, L)) { const V = d > 2.5 && G.time > (this.hopT || 0) && a.ledge(dx / d, dz / d, 1.4, 2.1); if (V && V.over && V.top - V.y < 2 && Math.abs(V.y - groundH(V.x, V.z)) < 1) { this.hop = G.time + 1.1; this.hopT = G.time + 3; } else for (const o of [.55, 1.05, 1.6, -.55, -1.05, -1.6, 2.3, -2.3]) if (!this.blocked(ang + o * this.side)) { this.det = o * this.side; if (o < 0) this.side *= -1; this.feelT += .22; break; } } }
    if (G.time - this.lastT > 1) { if (this.lastP && Math.hypot(p.x - this.lastP.x, p.z - this.lastP.z) < .9) { this.stuck++; this.side *= -1; a.jump(); this.det = this.side * rnd(1.2, 2.4); this.feelT = G.time + .7; if (this.stuck > 3) { if (this.item) { this.skip.add(this.item); this.item = null; } this.goal = null; this.stuck = 0; } } else this.stuck = Math.max(0, this.stuck - 1); this.lastP = p.clone(); this.lastT = G.time; }
    if (this.hop > G.time) { this.det = 0; a.mv.x = dx / d; a.mv.z = dz / d; if (a.climb(1.4)) { this.hop = 0; return false; } } if (sprint && G.time - a.lastHit < 1 && Math.random() < this.dt * .7) a.startSlide();
    ang += this.det; a.mv.x = -Math.sin(ang); a.mv.z = -Math.cos(ang); a.sprint = !!sprint; if (!this.los) this.look(ang, 0, 4.5); return false;
  }
  // turning starts and ends softly, like a head and not like a door
  look(yaw, pitch, rate) { const a = this.a, dt = this.dt, e = 1 - Math.exp(-dt * rate * 1.7), d = angDiff(yaw, a.yaw), want = clamp(d * e / dt, -rate, rate); this.wy = lerp(this.wy || 0, want, 1 - Math.exp(-dt * 16)); const s = this.wy * dt; a.yaw += Math.abs(d) < .004 ? d : s; a.pitch += clamp((pitch - a.pitch) * e, -rate * dt, rate * dt); }

  scan() {
    const a = this.a, G = a.game, p = a.pos, g = a.gun; if (a.blind > .5) return null; const view = g && a.stat(g).zoom >= 3 ? 165 : g ? 105 : 40, c = [];
    for (const o of G.actors) { if (o === a || o.squad === a.squad || !o.active || o.state === 'sky') continue; const d = o.pos.distanceTo(p); if (d > view) continue; const f = Math.abs(angDiff(Math.atan2(-(o.pos.x - p.x), -(o.pos.z - p.z)), a.yaw)); const loud = (G.time - o.lastShot < 1.2 || o.veh && o.speed > 5) && d < 95; if (f > 1.25 && d > 10 && !loud) continue; if (o.crouch && o.speed < .5 && d > 60 || o.prone && o.speed < .9 && d > 40) continue; c.push([d + (o.state === 'knocked' ? 60 : 0) + (o === this.foe ? -12 : 0), o]); }
    c.sort((x, y) => x[0] - y[0]); Col.skip = a.veh && a.veh.box; let f = null; for (const [, o] of c.slice(0, 3)) if (Col.sees(p.x, p.y + a.headY(), p.z, o.pos.x, o.pos.y + o.headY() - .1, o.pos.z) && !G.fx.hazy(p.x, p.y + a.headY(), p.z, o.pos.x, o.pos.y + 1, o.pos.z)) { f = o; break; } Col.skip = null; return f;
  }
  // choose the best held gun for this distance
  arm(d) {
    const a = this.a, val = g => { if (!g) return -1; const D = GUNS[g.id]; if (g.mag < 1 && a.inv[D.ammo] < 1) return -1; const far = a.stat(g).zoom >= 4; return { Pistol: d < 12 ? 1.6 : 1, Shotgun: d < 14 ? 6 : .5, SMG: d < 30 ? 4 : 2, Assault: d > 90 && !far ? 3 : 3.8, LMG: 3.4, Marksman: d > 40 ? 5 : 2.2, Sniper: d > 50 ? 6 : 1 }[D.cls] + D.rar * .22 + (g.mag > 0 ? .7 : 0); };
    const v = a.guns.map(val), i = v.indexOf(Math.max(...v)); if (v[i] < 0) { a.equip(KNIFE); return false; } if (a.slot !== i && a.rel <= 0 && (a.slot === KNIFE || a.cd <= 0 && v[i] > v[a.slot] + .9)) a.equip(i); return !!a.gun;
  }

  decide() {
    const a = this.a, G = a.game, now = G.time, f = this.scan();
    if (f) { if (f !== this.foe) { this.foe = f; this.react = now + lerp(.8, .3, this.k) + rnd(.3); this.err = 1; } this.los = true; this.seen = now; this.spot = f.pos.clone(); } else { this.los = false; if (this.foe && (!this.foe.alive || now - this.seen > 5)) this.foe = null; }
    if (now > this.lootT && !this.los && !a.veh) {
      this.lootT = now + .5; for (const i of G.loot.near(a.pos, 1.9)) if (a.wants(i) && !(i.keep > now)) a.take(i);
      if (this.item && (this.item.gone || !a.wants(this.item))) this.item = null;
      if (!this.item) { const L = this.leader(), armed = a.armed, R = armed ? (L ? 20 : 34) : 90; let best = R; for (const i of G.loot.items) { if (i.gone || Math.abs(i.y - a.pos.y) > (Math.hypot(i.x - a.pos.x, i.z - a.pos.z) > 6 ? 3.5 : 1.3) || i.y - groundH(i.x, i.z) > 1.3) continue; const d = Math.hypot(i.x - a.pos.x, i.z - a.pos.z) * (armed ? 1 : i.k === 'gun' ? .5 : AMMO[i.id] ? .4 : 1); if (d < best && !this.skip.has(i) && !G.zone.outside(i.x, i.z) && a.wants(i)) { best = d; this.item = i; } } for (const c of G.loot.crates) { const d = Math.hypot(c.x - a.pos.x, c.z - a.pos.z) * .7; if (d > best || Math.abs(c.y - a.pos.y) > 1.5 || c.y - groundH(c.x, c.z) > 1.3 || G.zone.outside(c.x, c.z)) continue; const i = c.list.find(i => !i.gone && i.n !== 0 && !this.skip.has(i) && a.wants(i)); if (i) { best = d; i.x = c.x; i.y = c.y; i.z = c.z; this.item = i; } } this.stuck = 0; }
    }
  }
  update(dt) {
    this.dt = dt; const a = this.a, G = a.game, P = G.player, p = a.pos; if (!a.alive) return;
    if (a.state === 'plane') { if (!G.plane.open) return; if (a.squad === P.squad && !P.isBot && P.alive) { if (P.state !== 'plane' && (this.delay -= dt) <= 0) G.jump(a); } else if (G.plane.q >= this.jumpQ || G.plane.last) G.jump(a); return; }
    if (a.state === 'sky' || a.state === 'chute') { const t = a.squad === P.squad && P.alive && !P.isBot ? { x: P.pos.x + this.off.x, z: P.pos.z + this.off.z } : this.dest || p, dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz); a.dive = d < 30 && a.state === 'sky'; a.mv.x = d > 2 ? dx / d : 0; a.mv.z = d > 2 ? dz / d : 0; a.yaw += clamp(angDiff(Math.atan2(-dx, -dz), a.yaw), -2 * dt, 2 * dt); return; }
    a.mv.x = a.mv.z = 0; a.ads = false; if (a.state === 'climb') return; const lay = !!this.lay; this.lay = false; if (lay !== a.prone && a.fit && a.grounded) a.stance(lay ? 2 : 0);
    // answer a friend's emote, or celebrate a kill, as long as nobody shoots
    const J = this.party; if (J && G.time > J.at) { this.party = null; if (!this.foe && G.time - a.lastHit > 3) a.emote(J.id); } if (a.emo) { if (this.foe) a.emo = null; else { if ((this.think -= dt) <= 0 && G.phase === 'play') { this.think = .25; this.decide(); } return; } }
    if (G.phase === 'warmup') return this.idle(dt);
    if (a.state === 'knocked') { const m = a.mates().filter(x => x.fit).sort((x, y) => x.pos.distanceTo(p) - y.pos.distanceTo(p))[0]; if (m && m.pos.distanceTo(p) > 1.8 && !(a.reviver)) this.go(m.pos.x, m.pos.z); return; }
    if ((this.think -= dt) <= 0) { this.think = rnd(.2, .36); this.decide(); } if (a.veh) return this.riding(dt);
    const Z = G.zone, now = G.time, out = Z.outside(p.x, p.z), dn = Math.hypot(p.x - Z.nx, p.z - Z.nz), away = Z.on && dn > Z.nr * .92, rush = out || (away && (Z.state === 'close' ? Math.hypot(p.x - Z.x, p.z - Z.z) > Z.r - 25 : Z.t < dn / 4.2 + 8)); a.crouch = false; if (this.dodge(dt)) return;
    if (this.foe && this.foe.alive && now - this.seen < 5 && !(out && (!this.los || a.hp < 100))) return this.fight(rush);
    const calm = now - a.lastHit > 2.5, m = G.squadMode && calm && a.mates().find(x => x.state === 'knocked' && x.alive && x.pos.distanceTo(p) < 60);
    if (m && !out) { if (m.pos.distanceTo(p) < 1.9) { if (a.inv.smoke && now - m.lastHit < 12 && !m.revT && !G.fx.fogAt(p)) { a.pitch = -.7; a.throwNade(.25, 'smoke'); a.pitch = 0; } a.revive(m, dt); return; } if (!m.reviver || m.reviver === a) { this.go(m.pos.x, m.pos.z, true); return; } }
    const V = calm && this.leader(), vc = V && (V.veh || V.brain && V.brain.car); if (vc && this.board(vc, V)) return;
    if (a.use) { if (rush && !out) a.use = null; else return; }
    if (rush) { if (a.op === 'rudro') a.skill(); const g = this.ring || (this.ring = { x: 0, z: 0, i: -1 }); if (g.i !== Z.i) { const an = rnd(6.28), r = Math.sqrt(Math.random()) * Z.nr * .7; g.x = Z.nx + Math.cos(an) * r; g.z = Z.nz + Math.sin(an) * r; g.i = Z.i; } if (!this.hail(g.x, g.z)) this.go(g.x, g.z, true); return; }
    if (calm) { if (a.hp < 110 && a.op === 'shefali' && a.skill()) return; if (a.hp < 130 && a.inv.med && a.startUse('med')) return; if (a.hp < 145 && a.inv.band && a.startUse('band')) return; if (a.en < 60 && a.hp < 190 && a.inv.cha && a.startUse('cha')) return; } const g = a.gun; if (g && g.mag < a.stat(g).mag * .6) a.startReload(); else if (!g) this.arm(30);
    if (this.spot && now - this.seen < 9 && this.k > .4 && a.hp > 120) { this.go(this.spot.x, this.spot.z, false); if (Math.hypot(this.spot.x - p.x, this.spot.z - p.z) < 5) this.spot = null; return; }
    const L = this.leader(), far = L ? L.pos.distanceTo(p) : 0; if (this.item && far < 45) { const i = this.item; if (Math.hypot(i.x - p.x, i.z - p.z) < 1.5) { if (a.wants(i)) a.take(i); this.skip.add(i); this.item = null; } else this.go(i.x, i.z, true); return; }
    if (L) { const x = L.pos.x + this.off.x * .6, z = L.pos.z + this.off.z * .6, d = Math.hypot(x - p.x, z - p.z); if (d > 4) this.go(x, z, d > 12); else { if (L.crouch) a.crouch = true; if (Math.random() < dt * .4) this.gaze = rnd(6.28); if (this.gaze !== undefined) this.look(this.gaze, 0, 2); } return; }
    if (!this.goal || Math.hypot(this.goal.x - p.x, this.goal.z - p.z) < 5) { const last = Z.i > 2; if (last && Math.random() > dt * .5 && this.goal) { if (this.low = this.low ?? Math.random() < .4) this.lay = true; else a.crouch = true; if (Math.random() < dt * .6) this.gaze = rnd(6.28); if (this.gaze !== undefined) this.look(this.gaze, 0, 2.4); return; } for (let q = 0; q < 12; q++) { const an = rnd(6.28), r = Math.sqrt(Math.random()) * Math.min(Z.nr, 150) * .85, s = Math.random() < .5 && Z.i < 2 ? pick(POIS) : null, x = s ? s.x + rnd(-20, 20) : Z.nx + Math.cos(an) * r, z = s ? s.z + rnd(-20, 20) : Z.nz + Math.sin(an) * r; if (groundH(x, z) > 1 && Math.hypot(x - Z.nx, z - Z.nz) < Z.nr) { this.goal = { x, z }; break; } } }
    if (this.goal && !this.hail(this.goal.x, this.goal.z)) this.go(this.goal.x, this.goal.z, Math.hypot(this.goal.x - p.x, this.goal.z - p.z) > 25);
  }
  // Waiting on the start island: some shoot at the range, some stroll, some stand around and fool about
  idle(dt) {
    const a = this.a, G = a.game, p = a.pos, now = G.time, T = G.world.targets, near = this.goal && Math.hypot(this.goal.x - p.x, this.goal.z - p.z) < .9; if (!this.job) { this.job = a.id % 8 === 5 ? 'range' : pick(['walk', 'walk', 'stand', 'fool']); this.lane = (a.id / 8 | 0) % T.length; }
    if (this.job === 'range' && a.gun) { const t = T[this.lane]; this.goal = { x: t.x + (a.id > 40 ? 1.2 : 0), z: START.z + 10 }; if (!near) return this.go(this.goal.x, this.goal.z, false); const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz), ey = p.y + a.headY(); this.look(Math.atan2(-dx, -dz), Math.atan2(t.y - ey, d), 6); if (now > (this.fireT || 0)) { a.ads = true; if (a.shoot(V3(p.x, ey, p.z), V3(dx, t.y - ey, dz).normalize(), .012) && Math.random() < .22) this.fireT = now + rnd(1.2, 4); } if (a.gun.mag < 1) a.startReload(); return; }
    if (!this.goal || near && now > (this.restT || 0)) { const an = rnd(6.28), r = rnd(6, START.r - 24), x = START.x + Math.cos(an) * r, z = START.z + Math.sin(an) * r; if (Math.abs(Col.ground(x, z, START.y + 1) - START.y) < .3 && x < START.x + 20) { this.goal = { x, z }; this.restT = now + 9 + (this.job === 'walk' ? rnd(1, 3) : rnd(6, 16)); } return; }
    if (!near) return this.go(this.goal.x, this.goal.z, this.job !== 'stand'); if (this.job !== 'walk' && !this.lay && !a.prone && Math.random() < dt * .09) { a.crouch = false; if (a.emote(pick(['hi', 'desi', 'twist', 'laugh', 'chicken', 'moon', 'clap', 'swing', 'hands', 'flip', 'squat', 'bow', 'okay', 'heart']))) return; } this.gazeT = (this.gazeT || 0) - dt; if (this.gazeT <= 0) { this.gazeT = rnd(1, 3.5); const m = G.actors[Math.random() * G.actors.length | 0]; this.gaze = Math.atan2(-(m.pos.x - p.x), -(m.pos.z - p.z)); this.bob = this.job === 'fool' && Math.random() < .5 ? now + 1.2 : 0; } this.look(this.gaze || 0, 0, 3.5); a.crouch = now < this.bob && (now * 5 | 0) % 2 === 0; if (this.job === 'fool') { if (Math.random() < dt * .35) a.jump(); if (Math.random() < dt * .08) this.layT = now + rnd(2, 5); this.lay = now < (this.layT || 0); }
  }
  // ---- rides
  // A leader with a long way to go takes a free ride nearby. True while walking up to one.
  hail(x, z) {
    const a = this.a, G = a.game, p = a.pos, now = G.time, D = Math.hypot(x - p.x, z - p.z), v = this.car;
    if (v) { if (v.dead || v.seats.some(o => o) || now > this.carT) { this.car = null; this.rideT = now + 25; return false; } if (G.rides.gap(v, p) < 2.1) { this.car = null; if (G.rides.enter(a, v)) { this.trip = { x, z }; this.wait = now + 6; this.jam = this.jams = this.rev = 0; this.out = false; } else this.rideT = now + 20; return true; } this.go(v.pos.x, v.pos.z, true); return true; }
    if (now < this.rideT || D < 130) return false; this.rideT = now + 3; const L = this.leader(); if (L && L.pos.distanceTo(p) < 70) return false; let best = 55; for (const o of G.rides.list) { if (o.dead || o.hp < o.D.hp * .4 || o.seats.some(q => q) || Math.abs(o.pos.y - p.y) > 8 || o.speed > 1) continue; const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z); if (d < best) { best = d; this.car = o; } } this.carT = now + 18; return !!this.car;
  }
  // Get in with the squad leader
  board(v, L) { const a = this.a, G = a.game; if (v.dead || v.full || L.veh !== v && (!a.armed || G.rides.gap(v, L.pos) > 16)) return false; const g = G.rides.gap(v, a.pos), s = v.speed; if (g > 45 || s > 5 && g > 12) return false; if (g < 2.1 || L.veh !== v && g < 3) { if (s < 6 && L.veh === v) G.rides.enter(a, v); return true; } this.item = null; this.go(v.pos.x, v.pos.z, true); return true; }
  riding(dt) {
    const a = this.a, G = a.game, v = a.veh, P = G.player, now = G.time, p = a.pos, R = G.rides, Z = G.zone, sp = v.speed, ours = a.squad === P.squad && P.alive && !P.isBot, mine = ours && P.veh === v, f = this.foe && this.foe.alive && now - this.seen < 4 ? this.foe : null, sick = !v.D.horse && v.hp < v.D.hp * .2;
    if (a.seat) {
      const d0 = v.seats[0]; if (!d0 || sick) { if (mine && !d0 && !sick && P.seat) R.shift(a, 0); else if (sp < 3.5 && (!mine || sick)) R.leave(a); return; } if (f && this.los) { const dx = f.pos.x - p.x, dz = f.pos.z - p.z, d = Math.hypot(dx, dz); if (d < 110 && this.arm(d)) this.shootAt(f, dx, dz, d); return; }
      this.look(v.yaw + (a.seat === 1 ? .5 : -.7), 0, 2.5); if (a.use || now - a.lastHit < 2) return; if (a.hp < 130 && a.inv.med && a.startUse('med')) return; if (a.hp < 145 && a.inv.band && a.startUse('band')) return; const g = a.gun; if (g && g.mag < a.stat(g).mag * .6) a.startReload(); else if (!g) this.arm(30); return;
    }
    if (mine) { // chauffeur for the player: to the marker, or to the safe area
      if (now > (this.askT || 0)) { this.askT = now + 1; this.trip = G.marker ? { ...G.marker } : Z.on && Math.hypot(p.x - Z.nx, p.z - Z.nz) > Z.nr * .7 ? { x: Z.nx, z: Z.nz } : null; }
    } else { if (ours || sick || f && this.los && f.pos.distanceTo(p) < 50) this.out = true; if (this.trip && Z.on && Math.hypot(this.trip.x - Z.nx, this.trip.z - Z.nz) > Z.nr) { const an = rnd(6.28), r = Math.sqrt(Math.random()) * Z.nr * .7; this.trip = { x: Z.nx + Math.cos(an) * r, z: Z.nz + Math.sin(an) * r }; } }
    const T = this.trip, d = T ? Math.hypot(T.x - v.pos.x, T.z - v.pos.z) : 0, I = v.inp; if (!T || d < 11 || this.out) { I.t = v.u > 1.5 ? -1 : 0; I.s = 0; I.b = v.u < 6; if (sp < 3.5 && !mine) { R.leave(a); this.out = false; this.trip = null; this.goal = null; this.rideT = now + 25; } return; }
    if (now < this.wait && !v.full && a.mates().some(m => m.fit && m.pos.distanceTo(p) < 32)) { I.t = I.s = 0; I.b = true; return; } this.steer(T, d, dt);
  }
  // Feel ahead with rays and pick the clearest way toward T
  steer(T, d, dt) {
    const a = this.a, v = a.veh, now = a.game.time, P = v.pos, I = v.inp, D = v.D, k = Math.abs(v.u); I.b = false;
    if (now > this.feelT) {
      this.feelT = now + .13 + rnd(.04); const base = Math.atan2(-(T.x - P.x), -(T.z - P.z)), L = clamp(8 + k * 1.2, 10, 32), side = D.r * .95; let best = -1e9; Col.skip = v.box;
      for (const o of [0, .2, -.2, .48, -.48, .85, -.85, 1.35, -1.35]) {
        const an = v.yaw + o, dx = -Math.sin(an), dz = -Math.cos(an), gy = Math.max(groundH(P.x + dx * L, P.z + dz * L), P.y - L * .5), len = Math.hypot(L, gy - P.y); let c = L; for (const w of Math.abs(o) < .3 ? [-1, -.5, 0, .5, 1] : Math.abs(o) < .6 ? [-1, 0, 1] : [0]) { const h = Col.ray(P.x - dz * w * side, P.y + .85, P.z + dx * w * side, dx * L / len, (gy - P.y) / len, dz * L / len, L); if (h && h.kind !== 'dirt' && h.dist < c) c = h.dist; }
        for (const q of [.35, .7, 1]) { const g = groundH(P.x + dx * L * q, P.z + dz * L * q), sl = (g - P.y) / (L * q); if (g < -1.8 || sl > .6 || sl < -.8) { c = Math.min(c, L * q * .5); break; } } const s = c / L * 2.4 - Math.abs(angDiff(base, an)) * .85 - Math.abs(o) * .12 + (roadDist(P.x + dx * L * .6, P.z + dz * L * .6) < .3 ? .4 : 0); if (s > best) { best = s; this.way = o; this.clear = c; }
      } Col.skip = null; this.wayY = v.yaw + this.way;
    }
    if (now < this.rev) { I.t = -1; I.s = this.revS; return; } const e = angDiff(this.wayY ?? v.yaw, v.yaw), want = Math.min(D.top * .92, 3 + this.clear * .72, 5 + d * .45) * (1 - Math.min(.66, Math.abs(e) * .95)); I.t = v.u < want ? 1 : v.u > want + 3 ? -1 : 0; I.s = clamp(-e * 2.4, -1, 1);
    if (k < 1.1 && I.t > 0) this.jam += dt; else this.jam = Math.max(0, this.jam - dt * 2); this.jams = Math.max(0, this.jams - dt * .08); if (this.jam > 1.1) { this.jam = 0; this.jams++; this.rev = now + rnd(1, 1.7); this.revS = e > 0 ? 1 : -1; if (this.jams > 3.5) this.out = true; }
  }
  // turn toward the enemy and fire in bursts; accuracy follows skill, distance and how long they have been in view
  shootAt(f, dx, dz, d) {
    const a = this.a, G = a.game, now = G.time, dt = this.dt, p = a.pos, yaw = Math.atan2(-dx, -dz), g = a.gun, D = GUNS[g.id];
    const hy = f.pos.y + (f.state === 'knocked' ? .3 : f.prone ? .26 : f.headY() - (this.k > .55 && this.aimHead ? .05 : f.veh ? .3 : .45)), ey = p.y + a.headY(), pit = Math.atan2(hy - ey, d); this.look(yaw, pit, lerp(5, 9, this.k)); this.err = Math.max(0, this.err - dt * lerp(.55, 1.1, this.k));
    const slow = !D.auto && D.cls !== 'Shotgun'; if (this.los && d > 12 && !a.veh && (slow ? now > this.react - .5 : this.burst > 0)) a.ads = true;
    if (this.los && now > this.react && a.cd <= 0 && !(slow && a.ads && a.aimK < .9) && Math.abs(angDiff(yaw, a.yaw)) < .12) {
      if (this.burst <= 0 && now > (this.rest || 0)) { this.burst = D.auto ? (d < 15 ? 12 : d < 40 ? 6 : 3) + (rnd(3) | 0) : D.cls === 'Shotgun' ? 2 : 1; this.aimHead = Math.random() < this.k * .35; }
      if (this.burst > 0) { const mv = f.speed > 3.2 ? 1.35 : 1, e = lerp(.066, .027, this.k) * (.45 + this.err * .8) * mv * (d < 8 ? 1.7 : 1) * (D.cls === 'Sniper' || D.cls === 'Marksman' ? .55 : 1) * (f.isPlayer ? 1.18 : 1), v = V3(dx, hy - ey, dz).normalize(); if (a.shoot(V3(p.x, ey, p.z), v, e)) { this.burst--; if (this.burst <= 0) this.rest = now + (D.auto ? rnd(.35, .95) : D.cls === 'Shotgun' ? .3 : rnd(.35, .9)) * lerp(1.5, .9, this.k); } }
    }
    if (g.mag < 1) a.startReload();
  }
  // tries a few throws in its head and uses the one that lands closest; no throw when a wall or roof is in the way
  lob(k, yaw, d) {
    const a = this.a, G = a.game, F = G.fx, p = a.pos, tx = p.x - Math.sin(yaw) * d, tz = p.z - Math.cos(yaw) * d; if (G.time < (this.lobT || 0)) return false; this.lobT = G.time + 1.2; let best = 5, bp, ba; a.yaw = yaw;
    for (const q of [.08, .38, .75]) for (const w of [.35, .55, .75, .95, 1.15]) { a.pitch = q; const n = { ...F.launch(a, w), n: 0 }; for (let t = 0; t < BOMB[k].fuse && n.n < 5; t += .04) F.fly(n, .04); const e = Math.hypot(n.p.x - tx, n.p.z - tz); if (e < best && (k === 'smoke' || Math.hypot(n.p.x - p.x, n.p.z - p.z) > 8.5)) { best = e; bp = w; ba = q; } }
    if (!bp) { a.pitch = 0; return false; } a.pitch = ba; const ok = a.throwNade(bp, k); a.pitch = 0; return ok;
  }
  // run from a live grenade, stumble about when blinded
  dodge(dt) {
    const a = this.a, G = a.game, p = a.pos, now = G.time; if (a.blind > .3) { this.los = false; if (now > (this.dizzy || 0)) { this.dizzy = now + rnd(.4, .9); this.spin = a.yaw + rnd(-1.6, 1.6); } this.look(this.spin || a.yaw, .1, 3); a.mv.x = -Math.sin(this.spin); a.mv.z = -Math.cos(this.spin); if (a.gun && Math.random() < dt * 1.4) a.shoot(V3(p.x, p.y + a.headY(), p.z), V3(-Math.sin(a.yaw), rnd(-.1, .1), -Math.cos(a.yaw)).normalize(), .12); return true; }
    if (!G.fx.nades.length) return false; const n = G.fx.nades.find(n => n.k === 'nade' && n.t < 2.1 - (1 - this.k) * .7 && (n.owner === a || n.owner.squad !== a.squad) && Math.hypot(n.p.x - p.x, n.p.z - p.z) < 7.5 && Math.abs(n.p.y - p.y) < 3); if (!n) return false; const dx = p.x - n.p.x || .1, dz = p.z - n.p.z, d = Math.hypot(dx, dz); a.use = null; const l = this.los; this.los = false; this.go(p.x + dx / d * 9, p.z + dz / d * 9, true); this.los = l; return true;
  }
  fight(rush) {
    const a = this.a, G = a.game, now = G.time, dt = this.dt, f = this.foe, p = a.pos, T = this.los ? f.pos : this.spot, dx = T.x - p.x || .01, dz = T.z - p.z, d = Math.hypot(dx, dz), yaw = Math.atan2(-dx, -dz), armed = this.arm(d), g = a.gun, D = g && GUNS[g.id]; const hot = now - a.lastHit < 1.4;
    if (!armed) { if (this.item && !this.item.gone && d > 3) { if (Math.hypot(this.item.x - p.x, this.item.z - p.z) < 1.6) { if (a.wants(this.item)) a.take(this.item); this.item = null; } else this.go(this.item.x, this.item.z, true); return; } if (d < 4) { this.look(yaw, 0, 9); a.mv.x = dx / d; a.mv.z = dz / d; if (d < 2 && Math.abs(angDiff(yaw, a.yaw)) < .5) a.swing(); } else { this.los = false; this.go(p.x - dx, p.z - dz, true); } return; }
    if (hot && a.hp < 135 && a.inv.wall && this.los && d > 5 && Math.random() < dt * (2 + this.k * 3.5)) { a.yaw = yaw; a.placeWall(); this.hide = now + 6; } if (hot && (a.op === 'borhan' || a.op === 'rudro')) a.skill(); if (a.hp < 100 && a.op === 'shefali') a.skill();
    if (this.hide > now && a.hp < 140 && !this.los && !a.use) { if (a.inv.med) a.startUse('med'); else if (a.inv.band) a.startUse('band'); } if (a.use) { a.crouch = true; return; }
    this.shootAt(f, dx, dz, d); const hid = !this.los && now - this.seen > .8 && now - this.seen < 5 && d > 10 && d < 30; if (hid && a.inv.nade && Math.random() < dt * 2.2) this.lob('nade', yaw, d); else if (hid && a.inv.flash && this.k > .35 && Math.random() < dt * 1.6) this.lob('flash', yaw, d - 2); else if (hot && this.los && a.hp < 95 && a.inv.smoke && d > 12 && Math.random() < dt * 3) this.lob('smoke', yaw, 6);
    if ((this.strafeT -= dt) <= 0) { this.strafeT = rnd(1.1, 2.9); this.strafe = Math.random() < .22 && d > 9 ? 0 : (this.strafe || this.side) * (Math.random() < .7 ? -1 : 1); this.duck = Math.random() < .28 && d > 14; this.flat = d > 45 && this.los && !hot && Math.random() < .3; if (Math.random() < this.k * .14 && d < 18) a.jump(); }
    const ideal = { Shotgun: 7, SMG: 14, Pistol: 14, Assault: 30, LMG: 34, Marksman: 65, Sniper: 85 }[D.cls], fx = dx / (d || 1), fz = dz / (d || 1), fwd = !this.los ? .9 : d > ideal * 1.3 ? .8 : d < ideal * .55 ? -.6 : 0; let mx = fx * fwd - fz * this.strafe * .8, mz = fz * fwd + fx * this.strafe * .8;
    if (rush) { const Z = G.zone, q = Math.hypot(Z.nx - p.x, Z.nz - p.z) || 1; mx = (Z.nx - p.x) / q; mz = (Z.nz - p.z) / q; } if (this.flat && !rush && this.los && d > 30) { this.lay = true; return; } a.crouch = this.duck && !rush && this.los; const an = Math.atan2(-mx, -mz); if (now > (this.wT || 0)) { this.wT = now + .2; this.wall = this.blocked(an, 1.2); if (this.wall) this.strafe *= -1; } const q = this.fm || (this.fm = { x: 0, z: 0, t: 0 }); if (now - q.t > .3) { q.x = mx; q.z = mz; } q.t = now; const e = 1 - Math.exp(-dt * 4.5); q.x = lerp(q.x, mx, e); q.z = lerp(q.z, mz, e); if (!this.wall) { a.mv.x = q.x; a.mv.z = q.z; } else if (!this.los) this.go(T.x, T.z, false);
  }
}
