'use strict';
const _nose = { x: 0, y: 0, z: 0 };
// One soldier: movement, inventory, shooting, damage, knock/revive. The player and every bot share these rules.
class Actor {
  constructor(game, id, name, op, squad, isPlayer, perks = [], look = 0) {
    Object.assign(this, { game, id, name, op, squad, isPlayer, perks, look });
    this.pos = V3(); this.mv = { x: 0, z: 0 }; this.rig = new Rig(op, game.scene, look); this.rig.root.visible = false; this.kills = 0; this.dealt = 0; this.heads = 0; this.revives = 0; this.assists = 0; this.hits = new Map(); this.rank = 0;
    this.reset();
  }
  reset() {
    Object.assign(this, { state: 'ground', alive: true, vy: 0, yaw: 0, pitch: 0, hp: CFG.MAX_HP, en: 0, vest: { lv: 0, dur: 0 }, helm: { lv: 0, dur: 0 }, pack: 0, guns: [null, null, null], parts: [], slot: KNIFE, last: 0, inv: { light: 0, rifle: 0, shell: 0, heavy: 0, med: 0, band: 0, cha: 0, wall: 2, nade: 0, smoke: 0, flash: 0 }, bomb: 'nade', aimToss: false, toss: 0, blind: 0, emo: null,
      crouch: false, prone: false, slide: 0, slideCd: 0, cl: null, downT: 0, airT: 0, dipT: 0, dipK: 0, grade: 0, grab: false, sprint: false, ads: false, grounded: true, speed: 0, moveYaw: 0, cd: 0, rel: 0, relT: 1, melee: 0, use: null, aimK: 0, drawT: 0, drawD: 1, cdT: 1, act: '', brass: false, bq: 0, shotN: 0, shotAt: -9, empty: false, dry: false, bloom: 0, skillCd: 0, skillT: 0, speedT: 0, plateT: 0, marked: 0, bleed: 0, landT: 0, dive: 0, dv: 0, vx: 0, vz: 0, knocks: 0, reviver: null, veh: null, seat: 0, revT: 0, zoneT: 0, enT: 0, firing: 0, lastHit: -99, lastShot: -99, lastFrom: null, deadT: 0, hurtBy: null });
    if (this.has('mizan')) this.inv.wall += 2; this.refit();
  }
  has(s) { return this.op === s || this.perks.includes(s); }
  get gun() { return this.slot < KNIFE ? this.guns[this.slot] : null; }
  get active() { return this.alive && this.state !== 'plane'; }
  get fit() { return this.alive && this.state === 'ground'; }
  // hands free: on foot, or a passenger in a ride
  get able() { return this.alive && (this.state === 'ground' || (this.state === 'veh' && this.seat > 0)); }
  headY() { return this.state === 'knocked' ? .32 : this.state === 'veh' ? 1.22 : this.prone ? .46 : this.slide > 0 ? .86 : this.crouch ? 1.2 : 1.64; }
  // how far the head sits in front of the feet, for hits
  headF() { return this.prone || this.state === 'knocked' ? .6 : this.slide > 0 ? -.2 : this.crouch ? .16 : .05; }
  // how steady the stance is: scales spread and recoil
  get steady() { return this.prone ? .55 : this.slide > 0 ? 1.25 : this.crouch ? .72 : 1; }
  mates() { return this.game.actors.filter(a => a.squad === this.squad && a !== this); }
  refit() { const G = this.guns, s = this.slot; this.rig.setGun(this.gun, s === 0 ? G[1] : s === 1 ? G[0] : G[0] || G[1]); this.rig.setGear(this.vest.lv, this.helm.lv, this.pack); }

  // ---------------------------------------------------------------- inventory
  // the gun's numbers with everything fitted to it; kept until something is changed
  stat(g) {
    if (g.st) return g.st; const d = GUNS[g.id], j = this.has('joya') ? .8 : 1, s = g.st = { mag: d.mag, zoom: d.zoom, lens: d.lens || '', rv: d.rv * j, rh: d.rh * j, hip: d.hip, ads: d.ads, at: d.at, rel: d.rel, noise: d.quiet || 1, sway: 1 };
    for (const q in SLOTS) { const A = ATTACH[g.att[q]]; if (!A) continue; for (const k of ['mag', 'rv', 'rh', 'hip', 'ads', 'at', 'rel', 'noise', 'sway']) if (A[k]) s[k] *= A[k]; if (A.lens) { s.zoom = Math.max(d.zoom, A.zoom); s.lens = A.lens; } } s.mag = Math.round(s.mag); return s;
  }
  load() { let w = this.parts.length * 5; for (const k in this.inv) w += this.inv[k] * STACK[k].w; return w; }
  space(k) { return Math.floor((PACK_CAP[this.pack] - this.load()) / (k ? STACK[k].w : 5)); }
  get armed() { return this.guns.some(g => g && (g.mag > 0 || this.inv[GUNS[g.id].ammo] > 0)); }
  // which place a gun goes to: pistols have their own
  slotFor(id) { const g = this.guns; return GUNS[id].cls === 'Pistol' ? 2 : !g[0] ? 0 : !g[1] ? 1 : this.isPlayer ? (this.slot < 2 ? this.slot : 0) : GUNS[g[0].id].rar <= GUNS[g[1].id].rar ? 0 : 1; }
  // a gun with an empty place for this attachment, the one in hand first
  fitsAtt(id) { const s = ATTACH[id].slot, ok = i => { const g = this.guns[i]; return !!g && !g.att[s] && fits(g.id, id); }; return ok(this.slot) ? this.slot : [0, 1, 2].findIndex(ok); }
  // a gun whose scope is weaker than this one
  weaker(id) { const A = ATTACH[id]; return A.slot === 'scope' ? this.guns.findIndex(g => g && g.att.scope && fits(g.id, id) && ATTACH[g.att.scope].zoom < A.zoom) : -1; }
  // Would picking this up help? Used by auto pickup and by bots.
  wants(it) {
    if (it.k === 'gun') { const g = this.guns[this.slotFor(it.id)]; return g ? !this.isPlayer && (GUNS[it.id].rar > GUNS[g.id].rar || it.mag > 0 && !this.armed) : !this.guns.some(o => o && o.id === it.id); }
    if (it.k === 'vest' || it.k === 'helm') { const c = this[it.k]; return it.lv > c.lv || (it.lv === c.lv && it.dur > c.dur + 25); }
    if (it.k === 'pack') return it.lv > this.pack;
    if (it.k === 'att') return this.fitsAtt(it.id) >= 0 || !this.isPlayer && this.weaker(it.id) >= 0;
    const id = it.id, have = this.inv[id]; if (this.space(id) < 1) return false;
    if (AMMO[id]) return this.guns.some(g => g && GUNS[g.id].ammo === id) && have < { light: 240, rifle: 210, shell: 40, heavy: 30 }[id];
    return have < { med: 4, band: 6, cha: 4, wall: 6, nade: 3, smoke: 3, flash: 3 }[id];
  }
  // Returns true when the item (or part of it) was taken. Swapped gear is dropped on the ground.
  // `at` = place chosen by the player.
  take(it, at) {
    const L = this.game.loot;
    if (it.k === 'gun') {
      const i = at !== undefined && at < KNIFE && (at === 2) === (GUNS[it.id].cls === 'Pistol') ? at : this.slotFor(it.id), o = this.guns[i], n = { id: it.id, mag: it.mag, att: { ...it.att }, mode: 0 };
      if (o) { for (const s in o.att) if (o.att[s] && !n.att[s] && fits(n.id, o.att[s])) { n.att[s] = o.att[s]; delete o.att[s]; } this.tune(o); this.lay(i); } this.guns[i] = n; for (let k = this.parts.length - 1; k >= 0; k--) { const p = this.parts[k]; if (!n.att[ATTACH[p].slot] && fits(n.id, p)) { n.att[ATTACH[p].slot] = p; this.parts.splice(k, 1); } }
      if (this.slot === KNIFE || this.slot === i) this.hand(i);
    } else if (it.k === 'vest' || it.k === 'helm') { const c = this[it.k]; if (c.lv && c.dur > 0) L.drop({ k: it.k, lv: c.lv, dur: c.dur }, this.pos); this[it.k] = { lv: it.lv, dur: it.dur }; }
    else if (it.k === 'pack') { if (this.pack >= it.lv) return false; this.pack = it.lv; }
    else if (it.k === 'att') {
      if (at === 'bag') { if (this.space() < 1) return false; this.parts.push(it.id); it.gone = true; return true; }
      let i = at !== undefined && this.guns[at] && fits(this.guns[at].id, it.id) ? at : this.fitsAtt(it.id); const s = ATTACH[it.id].slot; if (i < 0 && !this.isPlayer) i = this.weaker(it.id);
      if (i < 0) { if (!this.isPlayer || this.space() < 1) return false; this.parts.push(it.id); } else { const g = this.guns[i], o = g.att[s]; g.att[s] = it.id; if (o) this.stow(o); this.tune(g); }
    }
    else { const n = Math.min(it.n, this.space(it.id)); if (n < 1) return false; this.inv[it.id] += n; it.n -= n; if (it.n > 0) return true; }
    it.gone = true; this.refit(); return true;
  }
  lay(i) { const g = this.guns[i]; this.game.loot.drop({ k: 'gun', id: g.id, mag: g.mag, att: g.att }, this.pos); this.guns[i] = null; }
  dropGun(i) { if (!this.guns[i]) return; this.lay(i); if (this.slot === i) { const n = this.guns.findIndex(g => g); this.hand(n < 0 ? KNIFE : n); } else this.refit(); }
  // ---- attachments: fit one from the backpack, take one off, or put one down
  tune(g) { g.st = g.z = null; const m = this.stat(g).mag; if (g.mag > m) { this.inv[GUNS[g.id].ammo] += g.mag - m; g.mag = m; } if (g === this.gun) this.rel = 0; }
  stow(id) { if (this.space() > 0) this.parts.push(id); else this.game.loot.drop({ k: 'att', id }, this.pos); }
  mount(i, n) { const g = this.guns[i], id = this.parts[n]; if (!g || !id || !fits(g.id, id)) return false; const s = ATTACH[id].slot, o = g.att[s]; this.parts.splice(n, 1); if (o) this.parts.push(o); g.att[s] = id; this.tune(g); this.refit(); return true; }
  strip(i, s, out) { const g = this.guns[i], id = g && g.att[s]; if (!id) return; delete g.att[s]; this.tune(g); out ? this.game.loot.drop({ k: 'att', id }, this.pos) : this.stow(id); this.refit(); }
  // move a fitted attachment straight to another gun; what was there comes back in exchange when it fits
  shift(i, s, j) { const a = this.guns[i], b = this.guns[j], id = a && a.att[s]; if (!b || !id || i === j || !fits(b.id, id)) return false; const o = b.att[s]; delete a.att[s]; b.att[s] = id; if (o) { if (fits(a.id, o)) a.att[s] = o; else this.stow(o); } this.tune(a); this.tune(b); this.refit(); return true; }
  swap() { const g = this.guns; [g[0], g[1]] = [g[1], g[0]]; if (this.slot < 2) this.slot = g[1 - this.slot] ? 1 - this.slot : this.slot; this.refit(); }
  dropPart(n) { const id = this.parts[n]; if (!id) return; this.parts.splice(n, 1); this.game.loot.drop({ k: 'att', id }, this.pos); }
  dropStack(id, n) { n = Math.min(n, this.inv[id]); if (n < 1) return; this.inv[id] -= n; this.game.loot.drop({ k: 'stack', id, n }, this.pos); }
  equip(i) { if (i === this.slot || (i < KNIFE && !this.guns[i]) || !this.able) return false; this.hand(i); Sound.draw(this.pos, this.isPlayer, i); return true; }
  // bring slot i into the hands. A bolt that was still being worked has to be finished when the gun comes back.
  hand(i) { const now = this.game.time, o = this.gun; if (o) o.wait = now + Math.max(0, this.cd); if (this.slot !== i) this.last = this.slot; this.slot = i; const g = this.gun; this.ads = this.aimToss = false; this.use = null; this.act = ''; this.rel = this.bq = this.shotN = this.aimK = 0; this.drawT = this.drawD = g ? GUNS[g.id].eq : .26; this.cd = Math.max(this.drawT, g && g.wait ? g.wait - now : 0); this.empty = !!g && g.mag < 1; this.refit(); }
  mode(g) { return GUNS[g.id].modes[g.mode || 0]; }
  nextMode() { const g = this.gun; if (!g || !this.able) return ''; const m = GUNS[g.id].modes; if (m.length > 1) { g.mode = ((g.mode || 0) + 1) % m.length; this.bq = 0; Sound.click(); } return m[g.mode || 0]; }

  // ---------------------------------------------------------------- actions
  startReload() {
    const g = this.gun; if (!g || this.rel > 0 || !this.able) return; const d = GUNS[g.id], s = this.stat(g); if (g.mag >= s.mag || this.inv[d.ammo] < 1) return; if (this.act && this.cd > 0) { this.empty = 2; return; } this.use = null; this.bq = 0; this.empty = false; this.dry = g.mag < 1;
    this.rel = this.relT = d.load ? s.rel + .2 : s.rel * (this.dry ? 1.2 : 1); Sound.reload(this.pos, this.isPlayer, this.rel, d, this.dry);
  }
  startUse(k) {
    if (!this.able || this.use || !this.inv[k] || !STACK[k].time) return false; if (k === 'cha' ? this.en >= CFG.MAX_EN : this.hp >= (k === 'band' ? 150 : CFG.MAX_HP)) { if (this.isPlayer) this.game.ui.toast(k === 'band' && this.hp < 200 ? 'Bandages only heal up to 150 HP' : 'Already full'); return false; }
    const t = STACK[k].time * (this.has('kabir') ? .7 : 1) * (1 - petGift(this, 'banti') / 100); this.use = { k, t, T: t }; this.rel = 0; this.ads = false; return true;
  }
  // at = spot chosen by the player, otherwise right in front
  placeWall(at) {
    if (!this.fit || !this.inv.wall || this.wallCd > this.game.time) return false; const s = at || this.game.fx.spot(this); if (!s.ok) return false; this.wallCd = this.game.time + .5; this.inv.wall--; this.use = null; this.game.fx.wall(s.x, s.y, s.z, s.yaw, this); return true;
  }
  // choose what to throw next: one kind, or the next one in the pack
  pickBomb(k) { if (!k) { const i = BOMBS.indexOf(this.bomb); k = [1, 2, 3].map(n => BOMBS[(i + n) % 3]).find(b => this.inv[b]) || this.bomb; } if (k === this.bomb) return false; this.bomb = k; return true; }
  // draw the arm back; the throw follows when the button is let go
  drawBomb() { if (!this.fit || this.cd > .25 || this.aimToss) return false; if (!this.inv[this.bomb] && !this.pickBomb()) return false; if (!this.inv[this.bomb]) return false; this.aimToss = true; this.toss = 1; this.use = null; this.rel = this.bq = 0; this.ads = false; return true; }
  throwNade(power = 1, k = this.bomb) {
    if (!this.fit || !this.inv[k] || this.cd > 0) return false; this.inv[k]--; this.cd = .55; this.aimToss = false; this.toss = .9; this.tossed = k; this.use = null; this.rel = 0; Sound.swing(this.pos, this.isPlayer); this.game.fx.toss(this, k, power); if (!this.inv[this.bomb]) this.pickBomb(); return true;
  }
  skill() {
    const o = OPERATORS[this.op]; if (o.kind !== 'active' || this.skillCd > 0 || !this.fit) return false; this.skillCd = o.cd; this.skillT = o.dur; const near = r => this.game.actors.filter(a => a.squad === this.squad && a.alive && a.pos.distanceTo(this.pos) < r);
    if (this.op === 'rudro') near(8).forEach(a => a.speedT = o.dur); if (this.op === 'borhan') this.plateT = o.dur; if (this.op === 'shefali') this.game.fx.lantern(this.pos, this, o.dur);
    if (this.op === 'nishi') { this.game.fx.fireflies(this.pos); for (const a of this.game.actors) if (a.alive && a.squad !== this.squad && a.pos.distanceTo(this.pos) < 55) { if (this.squad === this.game.player.squad) a.marked = o.dur; } } Sound.skill(this.pos, this.isPlayer); return true;
  }
  swing() {
    if (this.cd > 0 || !this.fit) return; this.cd = MELEE.rate; this.melee = 1; this.use = null; Sound.swing(this.pos, this.isPlayer); const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    for (const a of this.game.actors) { if (!a.alive || a === this || a.squad === this.squad || !a.active) continue; const dx = a.pos.x - this.pos.x, dz = a.pos.z - this.pos.z, d = Math.hypot(dx, dz); if (d < MELEE.range && Math.abs(a.pos.y - this.pos.y) < 1.6 && (d < .45 || (dx * fx + dz * fz) / d > .5)) { this.game.hit(this, a, MELEE.dmg, false, MELEE.name, V3(a.pos.x, a.pos.y + 1.2, a.pos.z)); break; } }
    const h = Col.ray(this.pos.x, this.pos.y + 1.2, this.pos.z, fx, 0, fz, MELEE.range); if (h && h.wall) this.game.fx.hurtWall(h.wall, 90);
  }
  // how far bullets stray: hip to sights as the aim settles, wider on the move and in the air
  spread() { const g = this.gun, s = this.stat(g); return lerp(s.hip, s.ads, this.aimK) * (this.speed > 4.2 ? 1.7 : this.speed > .5 ? 1.25 : 1) * this.steady * (this.grounded ? 1 : 2.2) + this.bloom; }
  // kick of the last shot in radians [up, right]. Long bursts climb, then drift the way the gun likes to go.
  recoil() { const g = this.gun, D = GUNS[g.id], s = this.stat(g), n = this.shotN, k = lerp(.8, 1, this.aimK) * this.steady; return [s.rv * (n < 1 ? 1 : n < 9 ? 1.1 : .8) * k, s.rh * (D.dr * 1.1 + Math.sin(n * .62) * .55 + rnd(-.55, .55)) * k]; }
  // Fire one round toward `dir` from the eye. `extra` adds to the spread.
  shoot(origin, dir, extra = 0) {
    const g = this.gun, now = this.game.time; if (!g) return this.swing(); const d = GUNS[g.id], s = this.stat(g); if (this.rel > 0 && d.load && g.mag > (this.isPlayer ? 0 : 2)) { this.rel = 0; this.cd = Math.max(this.cd, .16); } if (this.cd > 0 || this.rel > 0 || !this.able) return false;
    if (g.mag < 1) { this.bq = 0; if (this.inv[d.ammo] > 0) this.startReload(); else if (this.isPlayer) { this.cd = .3; Sound.dry(); } return false; }
    const T = this.cdT = 60 / d.rpm, q = s.noise < .5; g.mag--; this.cd = Math.min(0, this.cd) + T; this.act = d.act || ''; this.brass = !!d.act; if (this.mode(g) === 'burst') { if (this.bq < 1) this.bq = 3; if (--this.bq < 1 || g.mag < 1) { this.bq = 0; this.cd += d.gap || .22; } }
    this.shotN = now - this.shotAt < T + .22 ? this.shotN + 1 : 0; this.shotAt = now; this.use = null; this.firing = .35; if (!q) this.lastShot = now; this.empty = g.mag < 1; this.rig.kick = Math.min(1.6, .6 + d.rv * 28);
    const sp = this.spread() + extra; this.bloom = Math.min(.03, this.bloom + d.rv * lerp(.32, .12, this.aimK));
    const mz = this.rig.root.visible ? this.rig.muzzle(V3()) : V3(this.pos.x - Math.sin(this.yaw) * .7, this.pos.y + this.headY() - .2, this.pos.z - Math.cos(this.yaw) * .7), n = d.pellets || 1;
    for (let i = 0; i < n; i++) { const r = Math.sqrt(Math.random()) * sp, a = Math.random() * 6.283, u = V3(-dir.z, 0, dir.x).normalize(), v = V3().crossVectors(u, dir), t = dir.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).normalize(); this.game.bullet(this, d, origin, t, mz, i, q); }
    this.game.fx.muzzle(mz, d, q); if (!d.act && d.mag > 2) this.game.fx.eject(this, d); Sound.shot(d, this.pos, this.isPlayer, q); this.game.noise(this, d, s.noise); return true;
  }

  // ---- emotes: only with both feet on the ground; walking, shooting or getting hit ends them
  emote(id) {
    if (!EMOTES[id] || !this.fit || this.aimToss || this.toss > 0) return false; this.wish = { id, t: 1.8 }; this.perform(0); return true;
  }
  // Getting ready first: stop reloading, stand up, come to a halt. Then the emote begins by itself
  perform(dt) {
    const w = this.wish, id = w.id; w.t -= dt; if (w.t < 0 || !this.fit || this.toss > 0) { this.wish = null; if (this.isPlayer) this.game.ui.toast('Stand still for an emote'); return; } this.use = null; this.rel = 0; this.ads = false; if (this.prone || this.crouch) this.stance(0);
    if (!this.grounded || this.prone || this.crouch || this.slide > 0 || this.speed > 1.2 || this.firing > 0 || this.melee > 0) return; this.wish = null; this.emo = { id, t: 0, n: 0 }; const e = EMOTES[id]; if (e.say) Sound.mood(e.say, this.isPlayer ? null : this.pos);
    if (this.isPlayer) for (const m of this.mates()) if (m.brain && m.pos.distanceTo(this.pos) < 14) { m.brain.party = { at: this.game.time + rnd(.5, 1.3), id: e.beat ? id : { hi: 'hi', bye: 'bye', propose: pick(['heart', 'laugh', 'nope']), heart: 'heart', laugh: 'laugh', come: 'okay', sad: 'nope', salute: 'salute', bow: 'bow' }[id] || pick(['clap', 'right']) }; }
  }
  emoting(dt, moving) {
    const E = this.emo, e = EMOTES[E.id]; E.t += dt; if (moving || !this.fit || !this.grounded || this.crouch || this.prone || this.ads || this.firing > 0 || this.use || this.rel > 0 || this.aimToss || this.toss > 0 || this.melee > 0 || E.t >= Emote.len(E.id)) { this.emo = null; return; }
    if (e.beat && E.t < Emote.len(E.id) - .3) while (E.n * Sound.BEAT[e.beat] < E.t + .05) { Sound.groove(e.beat, E.n, this.isPlayer ? null : this.pos, Math.max(0, E.n * Sound.BEAT[e.beat] - E.t)); E.n++; }
  }

  // ---------------------------------------------------------------- damage
  // ap = share of the armour that is ignored
  hurt(dmg, from, head, how, dir, ap = 0) {
    if (!this.alive || this.state === 'plane' || this.game.phase === 'warmup' || this.game.phase === 'over') return 0;
    if (how !== 'Storm' && this.state !== 'knocked') { const g = head ? this.helm : this.vest, T = head ? HELM : VEST; if (g.lv && g.dur > 0) { const ab = dmg * T.red[g.lv] * (1 - ap); g.dur -= ab; dmg -= ab; if (g.dur <= 0) { g.dur = 0; Sound.crack(this.pos, this.isPlayer || from && from.isPlayer); if (this.isPlayer) this.game.ui.toast(head ? 'Helmet broken' : 'Vest broken'); else if (from && from.isPlayer) this.game.ui.broke(head); } } }
    if (this.plateT > 0 && from && dir && dir.x * -Math.sin(this.yaw) + dir.z * -Math.cos(this.yaw) < -.35) dmg *= .5;
    if (this.pet && /Grenade|xplo/.test(how || '')) dmg *= 1 - petGift(this, 'bhola') / 100; dmg = Math.min(dmg, this.hp); this.hp -= dmg; this.emo = null; this.lastHit = this.game.time; if (dir || how === 'Grenade') { this.rig.jolt = Math.min(1, this.rig.jolt + .35 + dmg / 90); this.rig.joltS = rnd(-.5, .5); } if (from) { this.hurtBy = from; this.lastFrom = from.pos.clone(); if (from !== this) { from.dealt += dmg; this.hits.set(from, this.game.time); } } if (this.isPlayer) this.game.ui.damaged(from, dmg); if (this.brain) this.brain.onHurt(from);
    if (this.hp <= .01) { const up = this.game.squadMode && this.state !== 'knocked' && this.mates().some(a => a.alive && a.state !== 'knocked'); up ? this.knock(from, how, head) : this.die(from || this.hurtKnock, how, head); } return dmg;
  }
  knock(from, how, head) {
    if (this.veh) this.game.rides.leave(this, true);
    if (this.state === 'sky' || this.state === 'chute') { this.pos.y = Col.ground(this.pos.x, this.pos.z, 1e3); this.rig.land(); }
    this.state = 'knocked'; this.hp = 100; this.bleed = 100 / Math.max(14, CFG.BLEED - this.knocks * 10); this.knocks++; this.use = null; this.rel = 0; this.rest(); this.hurtKnock = from; this.revT = 0; this.game.feed(from, this, how, head, true); if (this.isPlayer) this.game.ui.alert('Knocked down. Crawl to a squadmate.');
  }
  getUp(by) { this.state = 'ground'; this.hp = 40; this.reviver = null; this.revT = 0; this.hurtKnock = null; if (by) by.revives++; if (this.isPlayer) this.game.ui.alert('Back on your feet'); }
  die(from, how, head) {
    if (!this.alive) return; if (this.veh) this.game.rides.leave(this, true); this.alive = false; const was = this.state; this.state = 'dead'; this.hp = 0; this.deadT = this.game.time; this.rig.land(); const g = Col.ground(this.pos.x, this.pos.z, this.pos.y + .5); if (was === 'sky' || was === 'chute') this.pos.y = g;
    const k = from && from !== this ? from : this.hurtKnock; if (k && k !== this && k.squad !== this.squad) { k.kills++; for (const [h, t] of this.hits) if (h !== k && h.squad === k.squad && this.deadT - t < 30) h.assists++; } this.game.loot.crate(this); this.game.onDeath(this, k, how, head);
  }

  // ---------------------------------------------------------------- simulation
  maxSpeed() {
    if (this.state === 'knocked') return CFG.KNOCKED; if (this.prone) return CFG.PRONE * (this.downT > 0 ? .2 : this.ads || this.use ? .5 : 1) * (this.speedT > 0 ? 1.3 : 1); let s = this.use ? 1.7 : this.aimToss && !this.crouch ? 2.7 : this.crouch ? CFG.CROUCH : this.ads ? CFG.ADS : this.sprint ? CFG.SPRINT * (this.has('tara') ? 1.08 : 1) * (1 + petGift(this, 'laali') / 100) : CFG.WALK; s *= this.gun ? GUNS[this.gun.id].mob : this.crouch ? 1 : 1.05; if (this.speedT > 0) s *= 1.3; if (this.pos.y < -.35) s *= .55; if (this.downT > 0) s *= .25; else if (this.landT > 0) s *= .7; if (this.isPlayer && !this.sprint && (this.ads || this.firing > 0)) { const f = -Math.sin(this.yaw) * this.mv.x - Math.cos(this.yaw) * this.mv.z; if (f < -.1) s *= .84; } return s * (this.grade > 0 ? 1 - Math.min(.42, this.grade * .45) : 1 - Math.max(-.08, this.grade * .15));
  }
  // ---- stances: 0 stand, 1 crouch, 2 lie down
  rest() { this.aimToss = false; this.ads = this.sprint = this.crouch = this.prone = this.grab = false; this.slide = 0; this.cl = null; }
  room() { return Col.ceiling(this.pos.x, this.pos.z, this.pos.y, 1) - this.pos.y; }
  stance(n) {
    const o = this.prone ? 2 : this.crouch ? 1 : 0, r = n < 2 ? this.room() : 9; if (n < 1 && r < 1.76) n = 1; if (n === 1 && r < 1.22) n = 2; if (n === 2 && this.pos.y < -.3) { if (this.isPlayer) this.game.ui.toast('Too deep to lie down'); n = o === 2 ? 1 : o; } if (n === o) return false;
    this.crouch = n === 1; this.prone = n === 2; this.slide = 0; this.sprint = false; if (n === 2 || o === 2) { this.downT = n === 2 ? .55 : .5; Sound.rustle(this.pos, this.isPlayer); } return true;
  }
  jump() {
    if (!this.fit) return false; if (this.prone) return this.stance(0); if (!this.grounded && (this.airT > .1 || this.vy > 0)) return false; if (this.climb(CFG.CLIMB)) return true; if (this.room() < 2) return false;
    this.vy = CFG.JUMP; this.grounded = false; this.airT = 1; this.use = null; if (this.sprint || this.slide > 0) { const v = Math.hypot(this.vx, this.vz) || 1, k = Math.min(1.08, 6.4 / v); this.vx *= k; this.vz *= k; } this.slide = 0; this.crouch = false; Sound.leap(this.pos, this.isPlayer); return true;
  }
  // Sprint and drop: slide along the ground, longer downhill
  startSlide() {
    if (!this.fit || !this.grounded || this.slideCd > 0 || this.prone || this.pos.y < -.2 || !(this.sprint && this.speed > 4.3)) return false; const v = Math.hypot(this.vx, this.vz) || 1; this.slide = CFG.SLIDE_T; this.slideCd = CFG.SLIDE_T + CFG.SLIDE_CD; this.sx = this.vx / v; this.sz = this.vz / v; this.use = null; this.crouch = false; Sound.slide(this.pos, this.isPlayer); return true;
  }
  sliding(dt, mx, mz) {
    const p = this.pos, k = this.slide / CFG.SLIDE_T, d = (groundH(p.x + this.sx, p.z + this.sz) - groundH(p.x, p.z)), low = d < -.12 ? clamp(-d * 1.6, 0, .75) : 0; this.slide -= dt * (1 - low); this.sx += mx * dt * .9; this.sz += mz * dt * .9; const n = Math.hypot(this.sx, this.sz) || 1; this.sx /= n; this.sz /= n; const v = lerp(3, CFG.SLIDE, Math.pow(Math.max(0, k), .7)) * (1 - clamp(d, 0, .6)); this.vx = this.sx * v; this.vz = this.sz * v; this.sprint = false;
    if ((this.dustT = (this.dustT || 0) - dt) <= 0) { this.dustT = .055; this.game.dust(p, 1, .8); } if (this.slide <= 0 || !this.grounded && this.airT > .2 || this.speed < 1.5 && k < .85) { this.slide = 0; this.crouch = true; }
  }
  // ---- climbing: find a ledge ahead. Low and thin things are hopped over, windows are climbed through, wide or high ones are climbed onto.
  ledge(dx, dz, max, reach = 1.05) {
    const p = this.pos; let D = 9; for (const h of [.62, 1.05, 1.5, 2]) { if (h > max) break; const r = Col.ray(p.x, p.y + h, p.z, dx, 0, dz, reach); if (r && r.kind !== 'dirt' && r.dist < D) { if (r.wall) return null; D = r.dist; } } if (D > reach) return null;
    const at = e => [p.x + dx * (D + e), p.z + dz * (D + e)], [x, z] = at(.13), top = Col.ground(x, z, p.y + max - .5), h = top - p.y; if (h < .56 || h > max || Col.ceiling(p.x, p.z, p.y, 1.2) < top + .85 || !Col.free(x, top - .3, z, .24, 1.15)) return null; const L = { h, top, D, dx, dz, hx: x, hz: z };
    for (let e = .4; e < 1.5; e += .16) { const [a, b] = at(e), g = Col.ground(a, b, top - .4); if (top - g > .45) { if (!Col.free(a, g, b, .34, 1.15)) continue; if (top - g > 3.4) break; L.over = true; L.x = a; L.z = b; L.y = g; L.gap = Col.ceiling(x, z, top, 1) - top < 1.7; return L; } }
    for (const e of [.5, .34, .12]) { const [a, b] = at(e); if (Math.abs(Col.ground(a, b, top) - top) < .12 && Col.free(a, top, b, .3, 1.2) && Col.ceiling(a, b, top, 1) - top > 1.25) { L.x = a; L.z = b; L.y = top; return L; } } return null;
  }
  climb(max) {
    const m = this.mv, l = Math.hypot(m.x, m.z); if (!this.fit || l < .3) return false; const L = this.ledge(m.x / l, m.z / l, max); if (!L || !this.isPlayer && !(L.over && L.h < 1.4 && L.top - L.y < 2)) return false;
    const run = this.speed > 4.2, p = this.pos; this.rest(); this.use = null; this.rel = 0; this.state = 'climb'; L.low = L.h < 1.4; L.win = L.over && L.gap && L.h < 1.65; L.T = L.win ? (run ? 1 : 1.2) : L.low ? (run ? .62 : .78) : .65 + L.h * .24; this.cl = Object.assign(L, { t: 0, sx: p.x, sy: p.y, sz: p.z, run, yaw: Math.atan2(-L.dx, -L.dz) }); this.vx = this.vz = this.vy = 0; Sound.climb(p, this.isPlayer, L.low); return true;
  }
  climbing(dt) {
    const c = this.cl, p = this.pos; c.t = Math.min(1, c.t + dt / c.T); const k = c.t, drop = Math.max(c.y, c.top - 1.05), full = Math.hypot(c.x - c.sx, c.z - c.sz) || 1; this.speed = 0;
    if (c.win) { const [d, h] = Rig.through(c, k); p.x = c.hx + c.dx * d; p.z = c.hz + c.dz * d; p.y = Math.max(k < .3 ? c.sy : Math.min(c.sy, drop), h - .93); if (k >= 1) p.y = drop; }
    else if (c.low && c.over) { const f = clamp((c.D + .12) / full, .3, .7), q = k < f ? k / f : (k - f) / (1 - f), hi = c.top - .32; p.x = lerp(c.sx, c.x, k); p.z = lerp(c.sz, c.z, k); p.y = k < f ? lerp(c.sy, hi, Math.sin(q * Math.PI / 2)) : lerp(hi, drop, 1 - Math.cos(q * Math.PI / 2)); }
    else { const a = c.low ? .45 : .62, w = Math.max(0, c.D - .4), bx = c.sx + c.dx * w, bz = c.sz + c.dz * w; if (k < a) { const q = smooth(0, 1, k / a); p.x = lerp(c.sx, bx, q); p.z = lerp(c.sz, bz, q); p.y = lerp(c.sy, c.top - (c.low ? .3 : .62), q); } else { const q = (k - a) / (1 - a); p.x = lerp(bx, c.x, q * q * (3 - 2 * q)); p.z = lerp(bz, c.z, q * q * (3 - 2 * q)); p.y = c.over ? (q < .45 ? lerp(c.top - .62, c.top - .1, q / .45) : lerp(c.top - .1, drop, ((q - .45) / .55) ** 2)) : lerp(c.top - (c.low ? .3 : .62), c.top, Math.sin(Math.min(1, q * 1.5) * Math.PI / 2)); } }
    if (k >= 1) { const air = c.over && drop > c.y + .05, v = c.run ? 4 : 1.8; this.state = 'ground'; this.cl = null; this.vx = c.dx * v; this.vz = c.dz * v; this.vy = air ? -3 : 0; this.grounded = !air; this.airT = air ? .2 : 0; this.sprint = c.run; if (!air) { this.dipT = .26; this.dipK = .45; } if (this.room() < 1.76) this.crouch = true; }
    this.upkeep(dt);
  }
  step(dt) {
    const G = this.game; if (!this.alive) { this.pos.y = Math.max(Col.ground(this.pos.x, this.pos.z, this.pos.y + .3), this.pos.y - 9 * dt); return; }
    this.cd = Math.max(-dt, this.cd - dt); { const g = this.gun, t = g ? this.stat(g).at : .2; this.aimK = clamp(this.aimK + (this.ads && this.drawT <= 0 ? dt / t : -dt / (t * .6)), 0, 1); } for (const k of ['drawT', 'landT', 'downT', 'dipT', 'slideCd', 'skillCd', 'skillT', 'speedT', 'plateT', 'marked', 'firing', 'blind']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt); if (this.melee > 0) this.melee = Math.max(0, this.melee - dt * 3.2); if (this.toss > 0 && !this.aimToss) this.toss = Math.max(0, this.toss - dt * 2.5); this.bloom = Math.max(0, this.bloom - dt * .05);
    if (this.state === 'plane') { this.pos.copy(G.plane.pos); return; }
    const m = this.mv, ml = Math.hypot(m.x, m.z), mx = ml > .01 ? m.x / Math.max(1, ml) : 0, mz = ml > .01 ? m.z / Math.max(1, ml) : 0; if (this.emo) this.emoting(dt, ml > .12); else if (this.wish) this.perform(dt);
    if (this.state === 'sky' || this.state === 'chute') {
      // dive (0 to 1) trades sideways speed for a faster fall
      const sky = this.state === 'sky', D = this.dv = lerp(this.dv, +this.dive, Math.min(1, dt * 3)), sp = sky ? CFG.SKY_STEER * (1 - D * .3) : CFG.CHUTE_STEER, q = Math.min(1, dt * (sky ? 2.2 : 1.7)); this.vx = lerp(this.vx, mx * sp, q); this.vz = lerp(this.vz, mz * sp, q); this.vy = lerp(this.vy, sky ? -lerp(CFG.SKY_FALL, CFG.SKY_DIVE, D) : -lerp(CFG.CHUTE_FALL, CFG.CHUTE_DIVE, D) * lerp(.55, 1, smooth(1, 7, this.high || 9)), Math.min(1, dt * (sky ? 1.4 : 2.6)));
      this.pos.x = clamp(this.pos.x + this.vx * dt, -EDGE, EDGE); this.pos.z = clamp(this.pos.z + this.vz * dt, -EDGE, EDGE); this.pos.y += this.vy * dt; const g = Col.ground(this.pos.x, this.pos.z, this.pos.y + .4); this.high = this.pos.y - g; if (sky && this.high < CFG.CHUTE_OPEN) this.openChute(); if (!sky) Col.resolve(this.pos, CFG.RADIUS, 1.7);
      if (this.pos.y <= g + .05) { this.pos.y = g; this.vy = 0; this.state = 'ground'; this.grounded = true; this.landT = ml > .1 ? .12 : .5; this.dipT = .3; this.dipK = .9; this.rig.land(G.air, this); G.onLand(this); const v = Math.hypot(this.vx, this.vz) || 1, k = Math.min(1, CFG.WALK / v); this.vx *= k; this.vz *= k; this.speed = v * k; this.moveYaw = Math.atan2(-this.vx, -this.vz); return; } this.speed = 0; return;
    }
    if (this.state === 'zip') return this.ride(dt); if (this.state === 'veh') return this.upkeep(dt); if (this.state === 'climb') return this.climbing(dt);
    if (this.state === 'knocked') { if (!this.reviver) { this.hp -= this.bleed * dt; if (this.hp <= 0) return this.die(this.hurtKnock, 'Bled out'); } this.reviver = null; }
    if (this.state === 'ground') { if (this.grab && !this.grounded && this.airT > .14 && this.climb(CFG.GRAB)) return; if (this.prone) { if (this.pos.y < -.35 || this.airT > .35) { this.prone = false; this.crouch = true; } } else if (this.grounded && !(this.slide > 0)) { const r = this.room(); if (r < 1.2) { this.prone = true; this.crouch = false; } else if (r < 1.76) this.crouch = true; } }
    if (this.sprint && (ml < .1 || this.ads || this.crouch || this.prone)) this.sprint = false; if (this.slide > 0) this.sliding(dt, mx, mz); else { const top = this.maxSpeed(), ac = Math.min(1, dt * (this.grounded ? (ml > .1 ? (this.isPlayer ? 8.5 : 6.5) : 10) : 2.2)); this.vx = lerp(this.vx || 0, mx * top, ac); this.vz = lerp(this.vz || 0, mz * top, ac); } const ox = this.pos.x, oz = this.pos.z, oy = this.pos.y, H = this.state === 'knocked' || this.prone ? .6 : this.slide > 0 ? 1.05 : this.crouch ? 1.25 : 1.78;
    this.vy += CFG.GRAVITY * dt; this.pos.x += this.vx * dt; this.pos.z += this.vz * dt; this.pos.y += this.vy * dt; Col.resolve(this.pos, CFG.RADIUS, H); if (this.prone) { const q = _nose, f = .62, a = q.x = this.pos.x - Math.sin(this.yaw) * f, b = q.z = this.pos.z - Math.cos(this.yaw) * f; q.y = this.pos.y; Col.resolve(q, .26, .62); this.pos.x += q.x - a; this.pos.z += q.z - b; } if (this.vy > 0) { const c = Col.ceiling(this.pos.x, this.pos.z, this.pos.y, H); if (this.pos.y + H > c) { this.pos.y = c - H; this.vy = 0; } }
    const g = Col.ground(this.pos.x, this.pos.z, this.pos.y), was = this.grounded; if (this.pos.y <= g || (was && this.vy <= 0 && this.pos.y - g < .42)) { if (!was && this.vy < -15) this.hurt((-this.vy - 15) * 9 * (1 - petGift(this, 'minu') / 100), null, false, 'Fall'); if (!was && this.vy < -3) { this.dipK = clamp(-this.vy / 13, .3, 1); this.dipT = .3; if (this.vy < -5) { Sound.land(this.pos, this.isPlayer, this.dipK); this.game.dust(this.pos, this.vy < -9 ? 6 : 3, this.dipK); } if (this.vy < -13) this.downT = .35; } this.pos.y = this.pos.y < g ? Math.min(g, this.pos.y + Math.max(.02, dt * 9)) : g; if (g - this.pos.y > .6) this.pos.y = g; this.vy = 0; this.grounded = true; this.airT = 0; } else { this.grounded = false; this.airT += dt; } if (!this.alive) return;
    this.speed = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-4); if (this.speed > .2) this.moveYaw = Math.atan2(-this.vx, -this.vz); this.grade = lerp(this.grade, this.grounded && this.speed > .6 ? clamp((this.pos.y - oy) / (this.speed * dt), -1, 1) : 0, Math.min(1, dt * 7)); if (this.grounded && this.speed > 2.1 && this.state === 'ground' && !(this.slide > 0) && Sound.steps(this, dt) && this.sprint) this.game.dust(this.pos, 1, .35);
    this.upkeep(dt);
  }
  // reloading, healing, energy and the storm; also runs while sitting in a ride
  upkeep(dt) {
    const G = this.game;
    if (this.rel > 0 && (this.rel -= dt) <= 0) { const g = this.gun; this.rel = 0; if (g) { const d = GUNS[g.id], s = this.stat(g), n = Math.min(d.load ? 1 : s.mag - g.mag, this.inv[d.ammo]); g.mag += n; this.inv[d.ammo] -= n; if (d.load) { if (g.mag < s.mag && this.inv[d.ammo] > 0) { this.rel = this.relT = s.rel; Sound.shell(this.pos, this.isPlayer, s.rel); } else if (this.dry) Sound.bolt(this.pos, this.isPlayer, d); } } }
    if (this.act && this.brass && this.cd < this.cdT * .72) { this.brass = false; const d = this.gun && GUNS[this.gun.id]; if (d) { Sound.bolt(this.pos, this.isPlayer, d); G.fx.eject(this, d); } } if (this.act && this.cd <= 0) this.act = ''; if (this.empty && this.cd <= 0 && !this.use) { const r = this.empty === 2; this.empty = false; if (this.gun && (r || this.gun.mag < 1)) this.startReload(); }
    if (this.use) { this.use.t -= dt; if (this.use.t <= 0) { const k = this.use.k, d = STACK[k]; this.use = null; this.inv[k]--; if (d.hp) this.hp = Math.min(k === 'band' ? Math.max(this.hp, 150) : CFG.MAX_HP, this.hp + d.hp); if (d.en) this.en = Math.min(CFG.MAX_EN, this.en + d.en); if (this.isPlayer) Sound.heal(); } }
    if (this.en > 0 && this.hp < CFG.MAX_HP && this.state !== 'knocked') { const h = Math.min(4 * dt, this.en, CFG.MAX_HP - this.hp); this.en -= h; this.hp += h; }
    if (G.phase === 'play' && G.zone.outside(this.pos.x, this.pos.z)) { this.zoneT += dt; if (this.zoneT >= 1) { this.zoneT -= 1; this.hurt(G.zone.dps, null, false, 'Storm'); } }
  }
  // ---- zip lines: hang from the cable, slide to the other end, climb down the post
  zipNear() { const p = this.pos; if (this.fit) for (const z of this.game.world.zips) for (const e of [0, 1]) { const q = e ? z.b : z.a; if (Math.abs(p.y - (e ? z.yb : z.ya)) < 2.5 && Math.hypot(q.x - p.x, q.z - p.z) < 2.6) return { z, e }; } return null; }
  zipOn(q) { const z = q.z, s = q.e ? -1 : 1; this.state = 'zip'; this.use = null; this.rel = 0; this.rest(); this.zip = { z, s, d: q.e ? z.l : 0, v: 0, t: 0, x: this.pos.x, y: this.pos.y, k: this.pos.z }; this.yaw = Math.atan2(-(z.b.x - z.a.x) * s, -(z.b.z - z.a.z) * s); this.pitch = -.1; Sound.zip(this.pos, this.isPlayer); }
  zipOff() { const Z = this.zip, z = Z.z, k = Z.down ? 0 : Z.v * .5 * Z.s / z.l; this.vx = (z.b.x - z.a.x) * k; this.vz = (z.b.z - z.a.z) * k; this.vy = 0; this.zip = null; this.state = 'ground'; this.grounded = false; this.rig.land(); }
  ride(dt) {
    const Z = this.zip, z = Z.z; this.speed = 0; if (Z.down) { const y = Z.s > 0 ? z.yb : z.ya; this.pos.y = Math.max(y, this.pos.y - 11 * dt); if (this.pos.y <= y + .02) this.zipOff(); return; }
    Z.t = Math.min(1, Z.t + dt * 1.7); if (Z.t > .8) { Z.v = Math.min(CFG.ZIP, Z.v + dt * 20); Z.d = clamp(Z.d + Z.s * Z.v * dt, 0, z.l); } const q = Z.d / z.l, k = smooth(0, 1, Z.t); this.pos.set(lerp(Z.x, lerp(z.a.x, z.b.x, q), k), lerp(Z.y, lerp(z.a.y, z.b.y, q) - 2.3, k), lerp(Z.k, lerp(z.a.z, z.b.z, q), k)); if (Z.s > 0 ? Z.d >= z.l - .9 : Z.d <= .9) if (Z.t >= 1) Z.down = true;
  }
  openChute() { if (this.state === 'sky') { this.state = 'chute'; this.dive = 0; Sound.chute(this.isPlayer ? null : this.pos); if (this === this.game.view) this.game.quake = Math.max(this.game.quake || 0, .5); } }
  // Hold to revive a knocked squadmate; call every frame while reviving.
  revive(t, dt) { if (!this.fit || t.state !== 'knocked' || t.pos.distanceTo(this.pos) > 2.4) return false; if (this.prone) this.stance(1); t.reviver = this; const need = CFG.REVIVE * (this.has('kabir') ? .65 : 1); t.revT += dt / need; this.reviving = this.game.time; if (t.revT >= 1) t.getUp(this); return true; }
  pose(dt) {
    const p = this.pos, r = this.reviving > this.game.time - .15; let tilt = 0; if (this.prone || this.slide > 0 || this.state === 'knocked' || !this.alive) { const a = Math.sin(this.yaw) * .8, b = Math.cos(this.yaw) * .8; tilt = clamp(Math.atan2(Col.ground(p.x - a, p.z - b, p.y) - Col.ground(p.x + a, p.z + b, p.y), 1.6), -.7, .7); }
    this.rig.update(dt, { x: p.x, y: p.y, z: p.z, yaw: this.yaw, pitch: this.pitch, veh: this.veh, seat: this.seat, armed: this.able && !!this.gun, speed: this.veh ? 0 : this.speed, moveYaw: this.moveYaw, crouch: this.crouch || r || this.landT > .22 && this.speed < 1, prone: this.prone, emote: this.emo, slide: this.slide > 0, climb: this.cl, tilt, face: !this.alive && !!this.lastFrom && Math.abs(angDiff(Math.atan2(-(this.lastFrom.x - p.x), -(this.lastFrom.z - p.z)), this.yaw)) > 1.6, dip: this.dipT > 0 ? Math.sin(this.dipT / .3 * Math.PI) * this.dipK : 0, hop: !this.grounded && this.airT > .05, ads: this.ads || this.aimK > .5, draw: this.drawT > 0 ? this.drawT / this.drawD : 0, act: this.act, cyc: this.act && this.cd > 0 ? 1 - this.cd / this.cdT : 0, shell: !!this.gun && !!GUNS[this.gun.id].load, dry: this.dry, firing: this.firing > 0, sprint: this.sprint && this.speed > 3.9, state: this.state, grounded: this.grounded, melee: this.melee, toss: this.toss, bomb: this.aimToss ? this.bomb : this.tossed, reload: this.rel > 0 ? 1 - this.rel / this.relT : 0, busy: !!this.use || r, use: this.use ? this.use.k : '', dive: this.dv, vx: this.vx, vy: this.vy, vz: this.vz });
  }
}
