'use strict';
// One soldier: movement, inventory, shooting, damage, knock/revive. The player and every bot share these rules.
class Actor {
  constructor(game, id, name, op, squad, isPlayer, perks = []) {
    Object.assign(this, { game, id, name, op, squad, isPlayer, perks });
    this.pos = V3(); this.mv = { x: 0, z: 0 }; this.rig = new Rig(op, game.scene); this.rig.root.visible = false; this.kills = 0; this.dealt = 0; this.heads = 0; this.revives = 0; this.rank = 0;
    this.reset();
  }
  reset() {
    Object.assign(this, { state: 'ground', alive: true, vy: 0, yaw: 0, pitch: 0, hp: CFG.MAX_HP, en: 0, vest: { lv: 0, dur: 0 }, helm: { lv: 0, dur: 0 }, pack: 0, guns: [null, null], slot: 2, inv: { light: 0, rifle: 0, shell: 0, heavy: 0, med: 0, band: 0, cha: 0, wall: 1, nade: 0 },
      crouch: false, sprint: false, ads: false, grounded: true, speed: 0, moveYaw: 0, cd: 0, rel: 0, relT: 1, melee: 0, use: null, bloom: 0, skillCd: 0, skillT: 0, speedT: 0, plateT: 0, marked: 0, bleed: 0, knocks: 0, reviver: null, revT: 0, zoneT: 0, enT: 0, firing: 0, lastHit: -99, lastShot: -99, lastFrom: null, deadT: 0, hurtBy: null });
    if (this.has('mizan')) this.inv.wall += 2; this.refit();
  }
  has(s) { return this.op === s || this.perks.includes(s); }
  get gun() { return this.slot < 2 ? this.guns[this.slot] : null; }
  get active() { return this.alive && this.state !== 'plane'; }
  get fit() { return this.alive && this.state === 'ground'; }
  headY() { return this.state === 'knocked' ? .32 : this.crouch ? 1.2 : 1.64; }
  mates() { return this.game.actors.filter(a => a.squad === this.squad && a !== this); }
  refit() { const g = this.gun, o = this.guns[this.slot === 0 ? 1 : this.slot === 1 ? 0 : (this.guns[0] ? 0 : 1)]; this.rig.setGun(g ? g.id : 'dao', g && g.att.scope, o && o.id); this.rig.setGear(this.vest.lv, this.helm.lv, this.pack); }

  // ---------------------------------------------------------------- inventory
  stat(g) {
    const d = GUNS[g.id], a = g.att, j = this.has('joya') ? .8 : 1, r = (a.grip ? .82 : 1) * (a.muzzle ? .84 : 1) * j;
    return { mag: Math.round(d.mag * (a.mag ? 1.4 : 1)), zoom: a.scope ? Math.max(d.zoom, ATTACH[a.scope].zoom) : d.zoom, rv: d.rv * r, rh: d.rh * r, ads: d.ads * (a.muzzle ? .9 : 1), hip: d.hip * (a.grip ? .9 : 1) };
  }
  load() { let w = 0; for (const k in this.inv) w += this.inv[k] * STACK[k].w; return w; }
  room(k) { return Math.floor((PACK_CAP[this.pack] - this.load()) / STACK[k].w); }
  fitsAtt(id) { const s = ATTACH[id].slot; return this.guns.findIndex(g => g && !g.att[s] && !(NOATT[GUNS[g.id].cls] || []).includes(s)); }
  // Would picking this up help? Used by auto pickup and by bots.
  wants(it) {
    if (it.k === 'gun') { if (!this.guns[0] || !this.guns[1]) return !this.guns.some(g => g && g.id === it.id); const w = Math.min(...this.guns.map(g => GUNS[g.id].rar)); return !this.isPlayer && GUNS[it.id].rar > w; }
    if (it.k === 'vest' || it.k === 'helm') { const c = this[it.k]; return it.lv > c.lv || (it.lv === c.lv && it.dur > c.dur + 25); }
    if (it.k === 'pack') return it.lv > this.pack;
    if (it.k === 'att') return this.fitsAtt(it.id) >= 0 || (it.id === 'scope4' && this.guns.some(g => g && g.att.scope === 'scope2'));
    const id = it.id, have = this.inv[id]; if (this.room(id) < 1) return false;
    if (AMMO[id]) return this.guns.some(g => g && GUNS[g.id].ammo === id) && have < { light: 240, rifle: 210, shell: 40, heavy: 30 }[id];
    return have < { med: 4, band: 6, cha: 4, wall: 6, nade: 3 }[id];
  }
  // Returns true when the item (or part of it) was taken. Swapped gear is dropped on the ground.
  take(it) {
    const L = this.game.loot;
    if (it.k === 'gun') {
      let i = this.guns.indexOf(null); if (i < 0) { i = this.slot < 2 ? this.slot : 0; if (!this.isPlayer) i = GUNS[this.guns[0].id].rar <= GUNS[this.guns[1].id].rar ? 0 : 1; this.dropGun(i); }
      this.guns[i] = { id: it.id, mag: it.mag, att: { ...it.att } }; if (this.slot === 2 || this.slot === i) { this.slot = i; this.rel = 0; }
    } else if (it.k === 'vest' || it.k === 'helm') { const c = this[it.k]; if (c.lv && c.dur > 0) L.drop({ k: it.k, lv: c.lv, dur: c.dur }, this.pos); this[it.k] = { lv: it.lv, dur: it.dur }; }
    else if (it.k === 'pack') { if (this.pack >= it.lv) return false; this.pack = it.lv; }
    else if (it.k === 'att') { let i = this.fitsAtt(it.id); const s = ATTACH[it.id].slot; if (i < 0) { i = this.guns.findIndex(g => g && g.att[s] && g.att[s] !== it.id); if (i < 0) return false; L.drop({ k: 'att', id: this.guns[i].att[s] }, this.pos); } this.guns[i].att[s] = it.id; }
    else { const n = Math.min(it.n, this.room(it.id)); if (n < 1) return false; this.inv[it.id] += n; it.n -= n; if (it.n > 0) return true; }
    it.gone = true; this.refit(); return true;
  }
  dropGun(i) { const g = this.guns[i]; if (!g) return; this.game.loot.drop({ k: 'gun', id: g.id, mag: g.mag, att: g.att }, this.pos); this.guns[i] = null; if (this.slot === i) this.slot = this.guns[1 - i] ? 1 - i : 2; this.refit(); }
  dropStack(id, n) { n = Math.min(n, this.inv[id]); if (n < 1) return; this.inv[id] -= n; this.game.loot.drop({ k: 'stack', id, n }, this.pos); }
  equip(i) { if (i === this.slot || (i < 2 && !this.guns[i]) || !this.fit) return; this.slot = i; this.rel = 0; this.ads = false; this.use = null; this.cd = Math.max(this.cd, .28); this.refit(); if (this.isPlayer) Sound.click(); }

  // ---------------------------------------------------------------- actions
  startReload() { const g = this.gun; if (!g || this.rel > 0 || !this.fit) return; const d = GUNS[g.id], m = this.stat(g).mag; if (g.mag >= m || this.inv[d.ammo] < 1) return; this.rel = this.relT = d.rel; this.use = null; Sound.reload(this.pos, this.isPlayer, d.rel); }
  startUse(k) {
    if (!this.fit || this.use || !this.inv[k] || !STACK[k].time) return false; if (k === 'cha' ? this.en >= CFG.MAX_EN : this.hp >= (k === 'band' ? 150 : CFG.MAX_HP)) { if (this.isPlayer) this.game.ui.toast(k === 'band' && this.hp < 200 ? 'Bandages only heal up to 150 HP' : 'Already full'); return false; }
    const t = STACK[k].time * (this.has('kabir') ? .7 : 1); this.use = { k, t, T: t }; this.rel = 0; this.ads = false; return true;
  }
  placeWall() {
    if (!this.fit || !this.inv.wall || this.wallCd > this.game.time) return false; this.wallCd = this.game.time + .7; const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), x = this.pos.x + fx * 1.35, z = this.pos.z + fz * 1.35;
    this.inv.wall--; this.use = null; this.game.fx.wall(x, Col.ground(x, z, this.pos.y + .6), z, this.yaw, this); return true;
  }
  throwNade(power = 1) {
    if (!this.fit || !this.inv.nade || this.cd > 0) return false; this.inv.nade--; this.cd = .8; this.melee = 1; const c = Math.cos(this.pitch + .16), v = 19 * power;
    this.game.fx.nade(V3(this.pos.x, this.pos.y + 1.6, this.pos.z), V3(-Math.sin(this.yaw) * c * v, Math.sin(this.pitch + .16) * v + 2.5, -Math.cos(this.yaw) * c * v), this); return true;
  }
  skill() {
    const o = OPERATORS[this.op]; if (o.kind !== 'active' || this.skillCd > 0 || !this.fit) return false; this.skillCd = o.cd; this.skillT = o.dur; const near = r => this.game.actors.filter(a => a.squad === this.squad && a.alive && a.pos.distanceTo(this.pos) < r);
    if (this.op === 'rudro') near(8).forEach(a => a.speedT = o.dur); if (this.op === 'borhan') this.plateT = o.dur; if (this.op === 'shefali') this.game.fx.lantern(this.pos, this, o.dur);
    if (this.op === 'nishi') { this.game.fx.fireflies(this.pos); for (const a of this.game.actors) if (a.alive && a.squad !== this.squad && a.pos.distanceTo(this.pos) < 55) { if (this.squad === this.game.player.squad) a.marked = o.dur; } } Sound.skill(this.pos, this.isPlayer); return true;
  }
  swing() {
    if (this.cd > 0 || !this.fit) return; this.cd = MELEE.rate; this.melee = 1; this.use = null; Sound.swing(this.pos, this.isPlayer); const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    for (const a of this.game.actors) { if (!a.alive || a === this || a.squad === this.squad || !a.active) continue; const dx = a.pos.x - this.pos.x, dz = a.pos.z - this.pos.z, d = Math.hypot(dx, dz); if (d < MELEE.range && Math.abs(a.pos.y - this.pos.y) < 1.6 && (dx * fx + dz * fz) / (d || 1) > .5) { this.game.hit(this, a, MELEE.dmg, false, MELEE.name, V3(a.pos.x, a.pos.y + 1.2, a.pos.z)); break; } }
    const h = Col.ray(this.pos.x, this.pos.y + 1.2, this.pos.z, fx, 0, fz, MELEE.range); if (h && h.wall) this.game.fx.hurtWall(h.wall, 90);
  }
  // Fire one trigger pull toward `dir` from the eye. `spread` adds to weapon spread.
  shoot(origin, dir, extra = 0) {
    const g = this.gun; if (!g) return this.swing(); if (this.cd > 0 || this.rel > 0 || !this.fit) return false; const d = GUNS[g.id], s = this.stat(g);
    if (g.mag < 1) { if (this.inv[d.ammo] > 0) this.startReload(); else if (this.isPlayer) { this.cd = .3; Sound.dry(); } return false; }
    g.mag--; this.cd = 60 / d.rpm; this.use = null; this.firing = .35; this.lastShot = this.game.time; this.rig.kick = Math.min(1.6, .6 + d.rv * 28);
    const mv = this.speed > 5 ? 1.7 : this.speed > .5 ? 1.25 : 1, sp = ((this.ads ? s.ads : s.hip) * mv * (this.crouch ? .72 : 1) * (this.grounded ? 1 : 2.2) + this.bloom + extra); this.bloom = Math.min(.03, this.bloom + d.rv * (this.ads ? .12 : .32));
    const mz = this.rig.root.visible ? this.rig.muzzle(V3()) : V3(this.pos.x - Math.sin(this.yaw) * .7, this.pos.y + this.headY() - .2, this.pos.z - Math.cos(this.yaw) * .7), n = d.pellets || 1;
    for (let i = 0; i < n; i++) { const r = Math.sqrt(Math.random()) * sp, a = Math.random() * 6.283, u = V3(-dir.z, 0, dir.x).normalize(), v = V3().crossVectors(u, dir), q = dir.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).normalize(); this.game.bullet(this, d, origin, q, mz, i); }
    this.game.fx.muzzle(mz, d); Sound.shot(d, this.pos, this.isPlayer); this.game.noise(this, d); if (g.mag < 1 && this.inv[d.ammo] > 0) this.startReload(); return true;
  }

  // ---------------------------------------------------------------- damage
  hurt(dmg, from, head, how, dir) {
    if (!this.alive || this.state === 'plane' || this.game.phase === 'warmup' || this.game.phase === 'over') return 0;
    if (how !== 'Storm' && this.state !== 'knocked') { const g = head ? this.helm : this.vest, T = head ? HELM : VEST; if (g.lv && g.dur > 0) { const ab = dmg * T.red[g.lv]; g.dur -= ab; dmg -= ab; if (g.dur <= 0) { g.dur = 0; if (this.isPlayer) this.game.ui.toast(head ? 'Helmet broken' : 'Vest broken'); } } }
    if (this.plateT > 0 && from && dir && dir.x * -Math.sin(this.yaw) + dir.z * -Math.cos(this.yaw) < -.35) dmg *= .5;
    dmg = Math.min(dmg, this.hp); this.hp -= dmg; this.lastHit = this.game.time; if (from) { this.hurtBy = from; this.lastFrom = from.pos.clone(); if (from !== this) from.dealt += dmg; } if (this.isPlayer) this.game.ui.damaged(from, dmg); if (this.brain) this.brain.onHurt(from);
    if (this.hp <= .01) { const up = this.game.squadMode && this.state !== 'knocked' && this.mates().some(a => a.alive && a.state !== 'knocked'); up ? this.knock(from, how, head) : this.die(from || this.hurtKnock, how, head); } return dmg;
  }
  knock(from, how, head) {
    if (this.state === 'sky' || this.state === 'chute') { this.pos.y = Col.ground(this.pos.x, this.pos.z, 1e3); this.rig.land(); }
    this.state = 'knocked'; this.hp = 100; this.bleed = 100 / Math.max(14, CFG.BLEED - this.knocks * 10); this.knocks++; this.use = null; this.rel = 0; this.ads = false; this.crouch = false; this.hurtKnock = from; this.revT = 0; this.game.feed(from, this, how, head, true); if (this.isPlayer) this.game.ui.alert('Knocked down. Crawl to a squadmate.');
  }
  getUp(by) { this.state = 'ground'; this.hp = 40; this.reviver = null; this.revT = 0; this.hurtKnock = null; if (by) by.revives++; if (this.isPlayer) this.game.ui.alert('Back on your feet'); }
  die(from, how, head) {
    if (!this.alive) return; this.alive = false; const was = this.state; this.state = 'dead'; this.hp = 0; this.deadT = this.game.time; this.rig.land(); const g = Col.ground(this.pos.x, this.pos.z, this.pos.y + .5); if (was === 'sky' || was === 'chute') this.pos.y = g;
    const k = from && from !== this ? from : this.hurtKnock; if (k && k !== this && k.squad !== this.squad) k.kills++; this.game.loot.crate(this); this.game.onDeath(this, k, how, head);
  }

  // ---------------------------------------------------------------- simulation
  maxSpeed() {
    if (this.state === 'knocked') return CFG.KNOCKED; let s = this.use ? 2 : this.crouch ? CFG.CROUCH : this.ads ? CFG.ADS : this.sprint ? CFG.SPRINT * (this.has('tara') ? 1.08 : 1) : CFG.WALK; if (this.slot === 2 && !this.crouch) s *= 1.07; if (this.speedT > 0) s *= 1.3; if (this.pos.y < -.35) s *= .55; return s;
  }
  jump() { if (this.fit && this.grounded) { if (this.crouch) { this.crouch = false; return; } this.vy = CFG.JUMP; this.grounded = false; this.use = null; } }
  step(dt) {
    const G = this.game; if (!this.alive) { this.pos.y = Math.max(Col.ground(this.pos.x, this.pos.z, this.pos.y + .3), this.pos.y - 9 * dt); return; }
    for (const k of ['cd', 'skillCd', 'skillT', 'speedT', 'plateT', 'marked', 'firing']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt); if (this.melee > 0) this.melee = Math.max(0, this.melee - dt * 3.2); this.bloom = Math.max(0, this.bloom - dt * .05);
    if (this.state === 'plane') { this.pos.copy(G.plane.pos); return; }
    const m = this.mv, ml = Math.hypot(m.x, m.z), mx = ml > .01 ? m.x / Math.max(1, ml) : 0, mz = ml > .01 ? m.z / Math.max(1, ml) : 0;
    if (this.state === 'sky' || this.state === 'chute') {
      const sky = this.state === 'sky', sp = sky ? CFG.SKY_STEER * (this.dive ? 1.1 : 1) : CFG.CHUTE_STEER; this.vx = lerp(this.vx || 0, mx * sp, Math.min(1, dt * 2.2)); this.vz = lerp(this.vz || 0, mz * sp, Math.min(1, dt * 2.2)); this.vy = lerp(this.vy, sky ? -(this.dive ? CFG.SKY_DIVE : CFG.SKY_FALL) : -CFG.CHUTE_FALL, Math.min(1, dt * (sky ? 1.4 : 3)));
      this.pos.x = clamp(this.pos.x + this.vx * dt, -335, 335); this.pos.z = clamp(this.pos.z + this.vz * dt, -335, 335); this.pos.y += this.vy * dt; const g = Col.ground(this.pos.x, this.pos.z, this.pos.y + .4); if (sky && this.pos.y - g < CFG.CHUTE_OPEN) this.openChute(); if (!sky) Col.resolve(this.pos, CFG.RADIUS, 1.7);
      if (this.pos.y <= g + .05) { this.pos.y = g; this.vy = 0; this.state = 'ground'; this.grounded = true; this.rig.land(); if (this.isPlayer) G.onLand(); } this.speed = 0; return;
    }
    if (this.state === 'knocked') { if (!this.reviver) { this.hp -= this.bleed * dt; if (this.hp <= 0) return this.die(this.hurtKnock, 'Bled out'); } this.reviver = null; }
    if (this.sprint && (ml < .1 || this.ads || this.crouch)) this.sprint = false; const top = this.maxSpeed(), ac = Math.min(1, dt * (this.grounded ? 12 : 2.5)); this.vx = lerp(this.vx || 0, mx * top, ac); this.vz = lerp(this.vz || 0, mz * top, ac); const ox = this.pos.x, oz = this.pos.z, H = this.state === 'knocked' ? .6 : this.crouch ? 1.25 : 1.78;
    this.vy += CFG.GRAVITY * dt; this.pos.x += this.vx * dt; this.pos.z += this.vz * dt; this.pos.y += this.vy * dt; Col.resolve(this.pos, CFG.RADIUS, H); if (this.vy > 0) { const c = Col.ceiling(this.pos.x, this.pos.z, this.pos.y, H); if (this.pos.y + H > c) { this.pos.y = c - H; this.vy = 0; } }
    const g = Col.ground(this.pos.x, this.pos.z, this.pos.y), was = this.grounded; if (this.pos.y <= g || (was && this.vy <= 0 && this.pos.y - g < .42)) { if (!was && this.vy < -15) this.hurt((-this.vy - 15) * 9, null, false, 'Fall'); this.pos.y = this.pos.y < g ? Math.min(g, this.pos.y + Math.max(.02, dt * 9)) : g; if (g - this.pos.y > .6) this.pos.y = g; this.vy = 0; this.grounded = true; } else this.grounded = false; if (!this.alive) return;
    this.speed = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-4); if (this.speed > .2) this.moveYaw = Math.atan2(-this.vx, -this.vz); if (this.grounded && this.speed > 2.6 && this.state === 'ground') Sound.steps(this, dt);
    if (this.rel > 0) { this.rel -= dt; if (this.rel <= 0) { const w = this.gun; this.rel = 0; if (w) { const a = GUNS[w.id].ammo, n = Math.min(this.stat(w).mag - w.mag, this.inv[a]); w.mag += n; this.inv[a] -= n; } } }
    if (this.use) { this.use.t -= dt; if (this.use.t <= 0) { const k = this.use.k, d = STACK[k]; this.use = null; this.inv[k]--; if (d.hp) this.hp = Math.min(k === 'band' ? Math.max(this.hp, 150) : CFG.MAX_HP, this.hp + d.hp); if (d.en) this.en = Math.min(CFG.MAX_EN, this.en + d.en); if (this.isPlayer) Sound.heal(); } }
    if (this.en > 0 && this.hp < CFG.MAX_HP && this.state === 'ground') { const h = Math.min(4 * dt, this.en, CFG.MAX_HP - this.hp); this.en -= h; this.hp += h; }
    if (G.phase === 'play' && G.zone.outside(this.pos.x, this.pos.z)) { this.zoneT += dt; if (this.zoneT >= 1) { this.zoneT -= 1; this.hurt(G.zone.dps, null, false, 'Storm'); } }
  }
  openChute() { if (this.state === 'sky') { this.state = 'chute'; if (this.isPlayer) Sound.chute(); } }
  // Hold to revive a knocked squadmate; call every frame while reviving.
  revive(t, dt) { if (!this.fit || t.state !== 'knocked' || t.pos.distanceTo(this.pos) > 2.4) return false; t.reviver = this; const need = CFG.REVIVE * (this.has('kabir') ? .65 : 1); t.revT += dt / need; this.reviving = this.game.time; if (t.revT >= 1) t.getUp(this); return true; }
  pose(dt) {
    const p = this.pos, r = this.reviving > this.game.time - .15; this.rig.update(dt, { x: p.x, y: p.y, z: p.z, yaw: this.yaw, pitch: this.pitch, speed: this.speed, moveYaw: this.moveYaw, crouch: this.crouch || r, ads: this.ads, firing: this.firing > 0, sprint: this.sprint && this.speed > 4.6, state: this.state, grounded: this.grounded, melee: this.melee, reload: this.rel > 0 ? 1 - this.rel / this.relT : 0, busy: !!this.use || r, dive: this.dive });
  }
}
