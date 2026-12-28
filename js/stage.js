'use strict';
// The 3D stage on the start island: lobby squad with their rides, and the winners with fireworks and confetti.
class Stage {
  constructor(game) { this.g = game; this.rigs = []; this.x = START.x; this.z = START.z + 13; this.spin = 0; this.t = 0; this.party = new Party(game.scene); }
  get y() { return Col.ground(this.x, this.z, START.y + .6); }
  // the soldiers in front show an emote; a dance is for everybody
  play(id, quiet) { const e = EMOTES[id]; this.rigs.forEach((r, i) => { if (!r.veh && (!i || e.beat && !quiet)) r.emo = { id, t: -i * .12, n: 0, quiet }; }); if (e.say && !quiet) Sound.mood(e.say); this.next = this.t + 14; }
  clear() { for (const r of this.rigs) r.rig.dispose(); this.rigs = []; if (this.gun) { this.g.scene.remove(this.gun); this.gun = null; } this.party.stop(); }
  // people: [operator, gun on the back, name]. They stand in a wedge; the fourth waits in the jeep.
  set() {
    const G = this.g, s = Save.d, res = G.phase === 'over' && G.res, team = G.ui.tab === 'play' && s.mode === 'squad', ops = team ? [s.op, ...OP_IDS.filter(o => o !== s.op).slice(0, 3)] : [G.ui.look], own = o => G.ui.tab === 'style' ? Wardrobe.spec(o) : G.ui.tab === 'ops' && G.ui.dress !== undefined ? Folk.mine(o, G.ui.dress) : Folk.mine(o), miss = ops.map((o, i) => i ? Folk.spec(o) : own(o)).filter(o => !Folk.has(o));
    // somebody whose files are still on the way: the old picture stays until they are here
    if (!res && miss.length) { Promise.all(miss.map(o => Folk.need(o))).then(() => G.stage()).catch(() => { }); return; } this.clear(); if (G.ui.tab !== 'style') this.spin = 0; const y = this.y, GUN = ['baaj', 'dhol', 'machranga', 'jhinuk'], add = (op, i, at, name, o = {}) => { const r = new Rig(op, G.scene, o.look ?? (i ? Folk.spec(op) : own(op))); r.setGun({ id: i ? GUN[i] : s.fav, att: i === 2 ? {} : { scope: 'dot' } }, i ? null : { id: 'shokun' }); r.setGear(i ? 1 : 2, 0, 1 + i % 2); if (G.ui.tab === 'style') { r.setGun(null, null); r.setGear(0, 0, 0); r.pack.visible = r.strap.visible = false; } this.rigs.push({ rig: r, name, op, at: { x: this.x + at[0], y, z: this.z + at[1], yaw: Math.PI + at[2] }, ...o }); };
    if (!Garage.ok) Garage.load().then(() => G.stage()).catch(() => { }); if (!G.rides.list.length && Garage.ok) { G.rides.add('jeep', this.x + 4.5, this.z - 2.3, 2.52, 1); G.rides.add('bike', this.x - 3.9, this.z - 2.1, Math.PI + .62, 0); }
    if (res) { const T = res.team, n = T.length, P = [[0, 0, .1], [-1.25, -.45, .22], [1.25, -.45, -.2], [2.45, -.9, -.3]]; T.forEach((m, i) => add(m.op, i, P[i], m.name, { dance: res.win ? ['desi', 'twist', 'hands', 'swing'][i % 4] : null, look: m.look })); if (res.win) this.party.start(this.x, y, this.z); return; }
    if (G.ui.tab === 'arms') { const g = this.gun = new THREE.Mesh(Models.gun(G.ui.gsel, G.ui.gatt).geo, Models.gunMat), b = g.geometry.boundingBox, l = b.max.z - b.min.z; g.castShadow = true; g.scale.setScalar(Math.min(2.6, 1.46 / l)); g.geometry.computeBoundingSphere(); this.mid = (b.max.z + b.min.z) / 2; g.rotation.order = 'YXZ'; G.scene.add(g); return; }
    const jeep = G.rides.list[0]; ops.forEach((o, i) => i === 3 && !jeep ? 0 : add(o, i, [[0, 0, .14], [-1.35, -.8, .4], [1.3, -.75, -.42], [0, 0, 0]][i], i ? OPERATORS[o].name : s.name, i === 3 ? { veh: jeep } : {}));
  }
  update(dt) {
    this.t += dt; const C = this.g.camera.position, g = this.gun; if (g) { const a = -Math.PI / 2 + this.spin + Math.sin(this.t * .5) * .16; g.rotation.set(.0, a, 0); g.position.set(this.x - Math.sin(a) * this.mid * g.scale.x, this.y + 1.3 + Math.sin(this.t * 1.1) * .018, this.z - Math.cos(a) * this.mid * g.scale.x); } for (const v of this.g.rides.list) v.lod(C, 1);
    if (this.t > (this.next || (this.next = this.t + 8)) && this.g.phase === 'lobby' && this.rigs.length) { const L = this.rigs.filter(r => !r.veh && !r.emo), r = L.length && pick(L); this.next = this.t + rnd(7, 13); if (r && this.g.ui.tab !== 'emotes' && this.g.ui.tab !== 'style') r.emo = { id: pick(['hi', 'clap', 'okay', 'laugh', 'salute', 'heart', 'come', 'right']), t: 0, n: 0, quiet: 1 }; }
    this.rigs.forEach((r, i) => { if (r.dance && !r.emo && this.t > .8) r.emo = { id: r.dance, t: 0, n: 0, quiet: i > 0 }; const E = r.emo, e = E && EMOTES[E.id]; if (E && (E.t += dt) >= Emote.len(E.id)) r.emo = null; else if (E && e.beat && !E.quiet && !i && E.t < Emote.len(E.id) - .3) while (E.n * Sound.BEAT[e.beat] < E.t + .05) { Sound.groove(e.beat, E.n, null, Math.max(0, E.n * Sound.BEAT[e.beat] - E.t)); E.n++; }
      const yaw = r.veh ? r.veh.yaw : r.at.yaw + (i ? 0 : this.spin); r.rig.update(dt, { ...r.at, yaw, pitch: -.32, speed: 0, moveYaw: yaw, state: r.veh ? 'veh' : 'ground', veh: r.veh, seat: 0, grounded: true, emote: r.emo && r.emo.t >= 0 ? r.emo : null, pose: r.emo ? null : 'show' }); }); this.party.update(dt);
  }
  // place to hang a name plate above soldier i
  head(i, o) { const r = this.rigs[i]; return r.veh ? o.setFromMatrixPosition(r.rig.b.Head.matrixWorld).add(this.up || (this.up = V3(0, .42, 0))) : o.set(r.at.x, r.at.y + 2.12, r.at.z); }
  // the fashion page comes close to the place being dressed
  near(far) { const r = this.rigs[0], x = this.x, y = this.y, z = this.z, h = r ? r.rig.b.Head.matrixWorld.elements[13] - y : 1.6, f = Math.max(1, far * .9); return { head: [x + .1, y + h + .12, z + 1.75 * f, x, y + h + .05, z, 27], chest: [x + .15, y + 1.45, z + 2.5 * f, x, y + 1.16, z, 34], legs: [x + .2, y + 1, z + 2.9 * f, x, y + .55, z, 34], feet: [x + .35, y + .75, z + 1.75 * f, x, y + .14, z, 32], full: [x + .2, y + 1.4, z + 3.9 * f, x, y + .93, z, 36] }[Wardrobe.view]; }
  cam(dt) {
    const G = this.g, C = G.camera, x = this.x, y = START.y + .1, z = this.z, tab = G.ui.tab, w = G.W / G.H, far = Math.max(1, 1.62 / w), win = G.phase === 'over', L = this.t, one = G.phase !== 'matching' && tab !== 'play';
    const T = win ? [x + Math.sin(L * .25) * .5, y + 1.3, z + 6.8 * far, x, y + .62, z, 41] : one ? tab === 'style' ? this.near(far) : tab === 'arms' ? [x - .2, y + 1.5, z + 3.35 * far, x - .2, y + 1.08, z, 38] : tab === 'ops' ? [x + .3, y + 1.45, z + 4.0 * far, x, y + .98, z, 38] : [x - .4, y + 1.5, z + 4.6 * far, x - 1.35, y + 1.05, z, 38] : [x + Math.sin(L * .22) * .22, y + 1.62, z + (G.phase === 'matching' ? 4.7 : 5.1) * far, x + .1, y + 1.0, z, 40];
    if (!this.c || G.focusLost) { this.c = T.slice(); G.focusLost = false; } const k = Math.min(1, dt * 4.5); this.c = this.c.map((v, i) => lerp(v, T[i], k)); const c = this.c; C.position.set(c[0], c[1], c[2]); C.up.set(0, 1, 0); C.lookAt(c[3], c[4], c[5]); C.fov = c[6]; C.updateProjectionMatrix(); G.zoom = 1; G.focus = this.f || (this.f = V3(x, y, z));
  }
}

// Fireworks behind the winners and paper confetti over them
class Party {
  constructor(scene) {
    this.s = scene; const N = this.N = 8, M = this.M = 70, n = N * M, g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3).fill(-999); this.c = new Float32Array(n * 4); this.v = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 4)); this.pts = new THREE.Points(g, new THREE.PointsMaterial({ map: Air.dot(), size: .95, vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false })); this.pts.frustumCulled = false; this.b = Array.from({ length: N }, () => ({ t: 9 }));
    this.bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(.075, .13), new THREE.MeshBasicMaterial({ side: 2 }), 170); this.bits.frustumCulled = false; const c = new THREE.Color(); for (let i = 0; i < 170; i++) this.bits.setColorAt(i, c.set(pick(['#f2b134', '#c8321f', '#2f8f6b', '#f1e8d2', '#5aa9d6']))); this.q = Array.from({ length: 170 }, () => ({})); this.o = new THREE.Object3D();
  }
  start(x, y, z) { this.x = x; this.y = y; this.z = z; this.t = 0; this.next = .15; this.i = 0; this.on = true; for (const q of this.q) Object.assign(q, { x: rnd(-5, 5), y: rnd(2.5, 11), z: rnd(-3, 2.6), r: rnd(6), s: rnd(2, 7), v: rnd(.9, 1.7) }); for (const b of this.b) b.t = 9; this.p.fill(-999); this.s.add(this.pts, this.bits); }
  stop() { if (this.on) this.s.remove(this.pts, this.bits); this.on = false; }
  update(dt) {
    if (!this.on) return; this.t += dt; const M = this.M; if ((this.next -= dt) <= 0) {
      this.next = rnd(.25, .7); const k = this.i = (this.i + 1) % this.N, b = this.b[k], x = this.x + rnd(4.2, 9) * (k % 2 ? 1 : -1), y = this.y + rnd(3, 4.6), z = this.z - rnd(5, 9), c = new THREE.Color(pick(['#ffc12e', '#ff4a2c', '#2fd98f', '#fff6d8', '#4fb4ff', '#f06ad0'])), R = rnd(3.4, 5); b.t = 0; b.c = c; for (let i = 0; i < M; i++) { const j = (k * M + i) * 3, u = rnd(-1, 1), a = rnd(6.283), r = Math.sqrt(1 - u * u), s = R * rnd(.8, 1.05); this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = Math.cos(a) * r * s; this.v[j + 1] = u * s; this.v[j + 2] = Math.sin(a) * r * s; } Sound.pop(rnd(-.7, .7));
    }
    for (let k = 0; k < this.N; k++) { const b = this.b[k]; if (b.t > 2.2) continue; b.t += dt; const q = clamp(2 - b.t / .85, 0, 1), d = Math.max(0, 1 - dt * 1.7); for (let i = 0; i < M; i++) { const j = (k * M + i) * 3, f = q * (b.t > .8 && (i + (b.t * 18 | 0)) % 3 === 0 ? .25 : 1), e4 = (k * M + i) * 4; this.v[j] *= d; this.v[j + 1] = this.v[j + 1] * d - 1.5 * dt; this.v[j + 2] *= d; for (let e = 0; e < 3; e++) this.p[j + e] += this.v[j + e] * dt; this.c[e4] = b.c.r; this.c[e4 + 1] = b.c.g; this.c[e4 + 2] = b.c.b; this.c[e4 + 3] = f; } } const A = this.pts.geometry.attributes; A.position.needsUpdate = A.color.needsUpdate = true;
    const o = this.o; this.q.forEach((q, i) => { q.y -= q.v * dt; if (q.y < .02) { if (this.t < 14) { q.y += rnd(6, 9); q.x = rnd(-5, 5); } else q.y = .02; } const f = q.y > .03 ? this.t * q.s + q.r : q.r; o.position.set(this.x + q.x + Math.sin(this.t * 1.3 + q.r) * .25 * (q.y > .03 ? 1 : 0), this.y + q.y, this.z + q.z); o.rotation.set(q.y > .03 ? f : Math.PI / 2, f * .6, q.r); o.updateMatrix(); this.bits.setMatrixAt(i, o.matrix); }); this.bits.instanceMatrix.needsUpdate = true;
  }
}
