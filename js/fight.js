'use strict';
// Fighting tools: tin walls that unfold, throwables with a visible path, smoke, flash, bullet marks, debris and petals.
const BOMBS = ['nade', 'smoke', 'flash'];
const BOMB = { nade: { fuse: 2.7, r: 6.5 }, smoke: { fuse: 1.6, r: 4.8 }, flash: { fuse: 1.5, r: 3 } }; // seconds until it goes off, radius of the ring shown while aiming
const PANEL = { mid: 1.7, side: 1.2, bend: .6, h: 2.1 }; // tin wall: width of the middle and side panels, angle between them, height

// Small loose things that fly and fall: tin shards, clods of earth, marigold petals
class Bits {
  constructor(scene, N = 170) { this.N = N; this.q = Array.from({ length: N }, () => ({ t: 0, p: V3(), v: V3() })); this.i = 0; this.o = new THREE.Object3D(); this.c = new THREE.Color(); const m = this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), N); m.frustumCulled = false; m.visible = false; for (let i = 0; i < N; i++) m.setColorAt(i, this.c.set('#fff')); scene.add(m); this.clear(); }
  clear() { this.o.scale.setScalar(0); this.o.updateMatrix(); this.q.forEach((q, i) => { q.t = 0; this.m.setMatrixAt(i, this.o.matrix); }); this.m.instanceMatrix.needsUpdate = true; this.m.visible = false; }
  // s = size [x, y, z], g = gravity, d = drag, y = height of the ground
  add(p, v, s, color, t, y, g = 14, d = .4) { const i = this.i = (this.i + 1) % this.N, q = this.q[i]; q.p.copy(p); q.v.copy(v); q.s = s; q.t = q.T = t; q.y = y; q.g = g; q.d = d; q.a = rnd(6.28); q.b = rnd(6.28); q.w = rnd(4, 13); q.f = rnd(6); this.m.setColorAt(i, this.c.set(color)); this.m.instanceColor.needsUpdate = true; this.m.visible = true; }
  update(dt) {
    if (!this.m.visible) return; let on = false; const o = this.o; this.q.forEach((q, i) => {
      if (q.t <= 0) return; on = true; q.t -= dt; q.v.y -= q.g * dt; q.v.multiplyScalar(1 - Math.min(1, dt * q.d)); q.p.addScaledVector(q.v, dt); if (q.g < 5 && q.p.y > q.y + .05) { q.p.x += Math.sin(q.t * 5 + q.f) * dt * .5; q.p.z += Math.cos(q.t * 4 + q.f) * dt * .5; } q.a += q.w * dt; if (q.p.y < q.y + .02) { q.p.y = q.y + .02; if (q.v.y < -2.5 && q.g > 5) { q.v.y *= -.3; q.v.x *= .6; q.v.z *= .6; } else { q.v.set(0, 0, 0); q.g = 0; q.w = 0; q.a = 0; } }
      const k = Math.max(0, Math.min(1, q.t * 3)); o.position.copy(q.p); o.rotation.set(q.a, q.b, q.a * .7); o.scale.set(q.s[0] * k, q.s[1] * k, q.s[2] * k); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix);
    }); this.m.instanceMatrix.needsUpdate = true; this.m.visible = on;
  }
}

class Fight extends Effects {
  constructor(game) {
    super(game); const s = game.scene, tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    this.bits = new Bits(s); this.buildWall(); this.smokes = []; const P = (n, m) => Array.from({ length: n }, m);
    // smoke: a cloud is a heap of soft cards
    const cloud = tex(128, 128, (g, S) => { for (let i = 0; i < 26; i++) { const a = rnd(6.28), d = Math.sqrt(Math.random()) * S * .27, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, r = S * rnd(.12, .24), q = g.createRadialGradient(x, y, 0, x, y, r), v = 205 + rnd(50) | 0; q.addColorStop(0, `rgba(${v},${v},${v - 6},.5)`); q.addColorStop(1, `rgba(${v},${v},${v - 6},0)`); g.fillStyle = q; g.fillRect(0, 0, S, S); } });
    this.cl = P(4, () => P(15, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloud, color: 0xc9c6bb, transparent: true, depthWrite: false })); m.visible = false; m.renderOrder = 3; s.add(m); return m; })); this.cli = 0;
    // blast rings that race over the ground
    const ring = tex(128, 128, (g, S) => { const r = g.createRadialGradient(S / 2, S / 2, S * .3, S / 2, S / 2, S / 2); r.addColorStop(0, 'rgba(255,220,170,0)'); r.addColorStop(.72, 'rgba(255,226,180,.9)'); r.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = r; g.fillRect(0, 0, S, S); }); this.rings = P(3, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ring, transparent: true, depthWrite: false, side: 2 })); m.visible = false; s.add(m); return { m, t: 0 }; }); this.ri = 0;
    // bullet marks and burnt ground
    const hole = tex(64, 64, (g, S) => { const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); r.addColorStop(0, 'rgba(8,8,8,1)'); r.addColorStop(.26, 'rgba(18,16,14,1)'); r.addColorStop(.36, 'rgba(190,182,168,.75)'); r.addColorStop(.62, 'rgba(120,112,100,.32)'); r.addColorStop(1, 'rgba(120,112,100,0)'); g.fillStyle = r; g.fillRect(0, 0, S, S); }), N = this.HN = 80;
    this.hm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ map: hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), N); this.hm.frustumCulled = false; this.hm.renderOrder = 1; s.add(this.hm); this.ho = new THREE.Object3D(); this.hq = P(N, () => ({ own: null })); this.hi = 0;
    const burn = tex(128, 128, (g, S) => { for (let i = 0; i < 60; i++) { const a = rnd(6.28), l = S * rnd(.18, .47); g.strokeStyle = `rgba(20,16,12,${rnd(.05, .22)})`; g.lineWidth = rnd(2, 9); g.beginPath(); g.moveTo(S / 2, S / 2); g.lineTo(S / 2 + Math.cos(a) * l, S / 2 + Math.sin(a) * l); g.stroke(); } const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * .42); r.addColorStop(0, 'rgba(14,11,8,.85)'); r.addColorStop(.5, 'rgba(24,19,14,.55)'); r.addColorStop(1, 'rgba(30,24,18,0)'); g.fillStyle = r; g.fillRect(0, 0, S, S); }), bm = new THREE.MeshBasicMaterial({ map: burn, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: true });
    this.burns = P(6, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4, 8, 8).rotateX(-Math.PI / 2), bm); m.visible = false; m.renderOrder = 1; s.add(m); return m; }); this.bi = 0; this.wipe();
    // path of a throw: dots, and a ring where it goes off
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xfff2cf, transparent: true, opacity: .85, depthWrite: false }), 44); this.dots.frustumCulled = false; this.dots.visible = false; s.add(this.dots); this.goal = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2b134, transparent: true, opacity: .85, side: 2, depthWrite: false })); this.goal.visible = false; s.add(this.goal);
  }

  // ---------------------------------------------------------------- tin wall
  // One picture holds the painted sheets, the wood and the lamp strip. Three wear stages: painted, dented, full of holes.
  buildWall() {
    const T = this.g.world.tex.tin.image, W = 1024, H = 512, A = 440, paint = stage => {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let sd = 5; const R = () => hash2(sd++, 913); for (let x = 0; x < W; x += 256) for (let y = 0; y < A; y += 256) g.drawImage(T, x, y, 256, 256); g.save(); g.beginPath(); g.rect(0, 0, W, A); g.clip(); g.globalAlpha = .8; g.fillStyle = '#1f6f68'; g.fillRect(0, 0, W, A);
      // rickshaw style painting: a border, a rising sun over the river, and marigolds
      g.globalAlpha = .95; g.fillStyle = '#c23a24'; g.fillRect(0, 0, W, 34); g.fillRect(0, A - 40, W, 40); g.fillStyle = '#f2b134'; for (let x = 16; x < W; x += 32) for (const y of [17, A - 20]) { g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 11, y); g.lineTo(x, y + 11); g.lineTo(x - 11, y); g.fill(); }
      const cx = W / 2; g.fillStyle = '#f6c453'; for (let i = 0; i < 17; i++) { const a = Math.PI + i / 16 * Math.PI; g.beginPath(); g.moveTo(cx + Math.cos(a - .05) * 96, 290 + Math.sin(a - .05) * 96); g.lineTo(cx + Math.cos(a) * (i % 2 ? 190 : 156), 290 + Math.sin(a) * (i % 2 ? 190 : 156)); g.lineTo(cx + Math.cos(a + .05) * 96, 290 + Math.sin(a + .05) * 96); g.fill(); } g.fillStyle = '#e2562b'; g.beginPath(); g.arc(cx, 290, 84, Math.PI, 0); g.fill();
      for (let k = 0; k < 4; k++) { g.strokeStyle = ['#f1e8d2', '#8fd8c8', '#f1e8d2', '#5aa9d6'][k]; g.lineWidth = 9; g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, 304 + k * 25 + Math.sin(x * .033 + k * 1.7) * 7); g.stroke(); }
      const bloom = (x, y, r, c1, c2) => { for (const [q, n, col] of [[1, 12, c1], [.72, 10, c2], [.44, 8, c1]]) { g.fillStyle = col; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + q * 3; g.beginPath(); g.ellipse(x + Math.cos(a) * r * q * .62, y + Math.sin(a) * r * q * .62, r * q * .42, r * q * .26, a, 0, 7); g.fill(); } } g.fillStyle = '#7a2a12'; g.beginPath(); g.arc(x, y, r * .16, 0, 7); g.fill(); }; const leaf = (x, y, a, l) => { g.fillStyle = '#7fb04a'; g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(l / 2, 0, l / 2, l * .2, 0, 0, 7); g.fill(); g.restore(); };
      for (const [x, y, r] of [[130, 170, 62], [270, 236, 40], [W - 130, 170, 62], [W - 270, 236, 40], [60, 262, 30], [W - 60, 262, 30], [262, 106, 30], [W - 262, 106, 30]]) { for (let i = 0; i < 3; i++) leaf(x, y, i * 2.1 + x, r * 1.5); bloom(x, y, r, r > 50 ? '#f2932b' : '#f6c453', r > 50 ? '#ffd257' : '#e2562b'); }
      // the sheet still looks like old metal under the paint
      g.globalCompositeOperation = 'multiply'; g.globalAlpha = .5; for (let x = 0; x < W; x += 256) for (let y = 0; y < A; y += 256) g.drawImage(T, x, y, 256, 256); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; for (let i = 0; i < 46 + stage * 90; i++) { const x = R() * W, y = R() * A, r = 2 + R() * (stage ? 17 : 6); g.fillStyle = `rgba(${stage ? '66,52,42' : '205,210,208'},${.16 + R() * .3})`; g.beginPath(); g.ellipse(x, y, r, r * (.4 + R() * .6), R() * 3, 0, 7); g.fill(); }
      if (stage) for (let i = 0; i < stage * 11; i++) { const x = R() * W, y = 30 + R() * (A - 60), r = 11 + R() * 20, q = g.createRadialGradient(x, y - r * .2, 0, x, y, r); q.addColorStop(0, 'rgba(12,12,12,.75)'); q.addColorStop(.7, 'rgba(30,28,26,.35)'); q.addColorStop(.85, 'rgba(230,234,232,.6)'); q.addColorStop(1, 'rgba(230,234,232,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
      if (stage > 1) { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 17; i++) { const x = R() * W, y = 40 + R() * (A - 90), r = 7 + R() * 19; g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, d = r * (.6 + R() * .6); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.fill(); } } g.restore();
      g.fillStyle = '#6b4a2a'; g.fillRect(0, A + 8, W / 2, H - A - 8); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${i % 2 ? '40,26,14' : '150,110,66'},.3)`; g.fillRect(0, A + 8 + R() * 60, W / 2, 1 + R() * 2); } g.fillStyle = '#1c2826'; g.fillRect(W / 2 + 8, A + 8, W / 2 - 8, H - A - 8);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
    }, gl = document.createElement('canvas'); gl.width = 128; gl.height = 64; { const g = gl.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#fff'; g.fillRect(66, 57, 62, 7); } const gt = new THREE.CanvasTexture(gl); gt.magFilter = gt.minFilter = THREE.NearestFilter; gt.generateMipmaps = false;
    this.wm = ['#10d8b0', '#ff9a14', '#ff2a10'].map((c, i) => new THREE.MeshStandardMaterial({ map: paint(i), roughness: .55, metalness: .25, side: 2, alphaTest: .5, emissive: new THREE.Color(c), emissiveMap: gt, emissiveIntensity: 1.35 }));
    const put = (g, u0, v0, u1, v1) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, lerp(u0, u1, u.getX(i)), lerp(v0, v1, u.getY(i))); return g; }, wood = g => put(g, .02, .01, .45, .1), lamp = g => put(g, .56, .01, .98, .09), a0 = 1 - A / H, P = PANEL;
    // x0 to x1 = width of the panel, u0 to u1 = its share of the painting
    const panel = (x0, x1, u0, u1) => { const w = x1 - x0, m = (x0 + x1) / 2, n = Math.round(w * 26), s = new THREE.PlaneGeometry(w, P.h + .5, n, 1), p = s.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + m) * 41) * .022); s.computeVertexNormals(); const v = s.attributes.uv; for (let i = 0; i < v.count; i++) v.setXY(i, lerp(u0, u1, v.getX(i)), Math.max(a0 + .002, lerp(a0 - .2, 1, v.getY(i)))); s.translate(m, P.h / 2 - .25, 0); const L = [s]; for (const x of [x0 + .05, x1 - .05]) L.push(wood(new THREE.BoxGeometry(.09, P.h + .62, .09).translate(x, P.h / 2 - .24, .07))); for (const y of [.42, 1.6]) L.push(wood(new THREE.BoxGeometry(w - .04, .09, .06).translate(m, y, .06))); L.push(lamp(new THREE.BoxGeometry(w, .055, .1).translate(m, P.h + .02, 0))); return THREE.mergeGeometries(L); };
    const W2 = P.mid / 2, t = P.mid + P.side * 2, e = P.side / t; this.pg = [panel(-W2, W2, e, 1 - e), panel(-P.side, 0, 0, e), panel(0, P.side, 1 - e, 1)]; this.gm = new THREE.MeshBasicMaterial({ color: 0x5fe3a0, transparent: true, opacity: .42, side: 2, depthWrite: false });
  }
  // the three panels standing on the ground at a spot; r = angle of the side panels
  frame(mat) { const g = new THREE.Group(), k = [0, 1, 2].map(i => { const m = new THREE.Mesh(this.pg[i], mat), h = new THREE.Group(); h.add(m); g.add(h); h.position.x = [0, -PANEL.mid / 2, PANEL.mid / 2][i]; return { h, m }; }); g.rotation.order = 'YXZ'; return { g, k }; }
  parts(x, y, z, yaw) { const P = PANEL, c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], q = P.mid / 2 + P.side / 2 * Math.cos(P.bend), d = P.side / 2 * Math.sin(P.bend), side = (sx, r) => { const [X, Z] = at(sx * q, d), g = Col.ground(X, Z, y + .8); return { x: X, z: Z, y: clamp(g, y - 1, y + .8), c: Math.cos(yaw + r), s: Math.sin(yaw + r), hw: P.side / 2 + .04 }; }; return [{ x, y, z, c, s, hw: P.mid / 2 }, side(-1, P.bend), side(1, -P.bend)]; }
  // where a wall would go. far = follow the crosshair up to 7 m, otherwise right in front
  spot(a, far) {
    const p = a.pos, fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw); let d = 1.5; if (far) { const C = this.g.camera.position, v = this.g.aimDir(this.sv || (this.sv = V3())), h = Col.ray(C.x, C.y, C.z, v.x, v.y, v.z, 30, false); d = clamp(h ? (h.x - p.x) * fx + (h.z - p.z) * fz : 7, 1.5, 7); } const h = Col.ray(p.x, p.y + .9, p.z, fx, 0, fz, d + .3); if (h && h.kind !== 'dirt') d = Math.max(.9, h.dist - .35);
    const x = p.x + fx * d, z = p.z + fz * d, y = Col.ground(x, z, p.y + (d > 2 ? 1.4 : .6)); return { x, y, z, yaw: a.yaw, ok: Math.abs(y - p.y) < 2.2 && !(h && h.wall && h.dist < .8) };
  }
  ghost(s) {
    let G = this.gh; if (!s) { if (G) G.g.visible = false; return; } if (!G) { G = this.gh = this.frame(this.gm); this.g.scene.add(G.g); } const L = this.parts(s.x, s.y, s.z, s.yaw), P = PANEL; G.g.visible = true; G.g.position.set(s.x, s.y, s.z); G.g.rotation.y = s.yaw; G.k.forEach((k, i) => { k.h.position.y = L[i].y - s.y; k.h.rotation.y = i ? i === 1 ? P.bend : -P.bend : 0; }); this.gm.color.set(s.ok ? '#5fe3a0' : '#ff5a3c');
  }
  wall(x, y, z, yaw, owner) {
    const F = this.frame(this.wm[0]), hp = CFG.WALL_HP * (owner.has('mizan') ? 1.5 : 1), L = this.parts(x, y, z, yaw), w = { x, y, z, yaw, hp, max: hp, m: F.g, k: F.k, L, t: 0, sh: 0, st: 0, owner }; F.g.position.set(x, y, z); F.g.rotation.y = yaw; F.k.forEach((k, i) => { k.m.castShadow = k.m.receiveShadow = true; k.h.position.y = L[i].y - y; if (i) k.h.visible = false; }); this.g.scene.add(F.g); this.walls.push(w); for (const q of L) { q.own = w; Col.walls.push(q); }
    Sound.wall(V3(x, y, z), owner.isPlayer); for (let i = 0; i < 6; i++) this.puff(x + rnd(-1, 1), y + .1, z + rnd(-1, 1), { s: .45, g: 2.6, t: .6, v: 1.6, o: .35 }); if (this.walls.length > 40) this.kill(this.walls[0]); return w;
  }
  hurtWall(w, d) { if (w.dead) return; w.hp -= d; w.sh = Math.min(1, w.sh + .25 + d / 220); if (w.hp <= 0) return this.kill(w); const st = w.hp > w.max * .66 ? 0 : w.hp > w.max * .33 ? 1 : 2; if (st !== w.st) { w.st = st; for (const k of w.k) k.m.material = this.wm[st]; } }
  kill(w) {
    w.dead = true; const i = this.walls.indexOf(w); if (i >= 0) this.walls.splice(i, 1); for (const q of w.L) { const n = Col.walls.indexOf(q); if (n >= 0) Col.walls.splice(n, 1); } this.g.scene.remove(w.m); this.hq.forEach((h, n) => { if (h.own === w) this.unmark(n); }); Sound.tin(V3(w.x, w.y, w.z)); if (Math.hypot(w.x - this.g.camera.position.x, w.z - this.g.camera.position.z) > 90) return;
    for (const q of w.L) for (let k = 0; k < 7; k++) { const u = rnd(-q.hw, q.hw); this.bits.add(V3(q.x + u * q.c, q.y + rnd(.2, 2), q.z - u * q.s), V3(rnd(-3, 3), rnd(1, 4.5), rnd(-3, 3)), [rnd(.14, .4), rnd(.16, .5), .012], pick(['#1f6f68', '#c23a24', '#aeb6b8', '#8a9290', '#6b4a2a']), rnd(1.6, 2.6), q.y); } for (let k = 0; k < 6; k++) this.puff(w.x, w.y + 1, w.z, { c: '#c2c7c6', s: .5, g: 2.4, t: .7, v: 3.5, o: .45, w: -3 });
  }
  stand(w, dt) {
    if (w.t < .4) { w.t += dt; const e = clamp(w.t / .13, 0, 1), b = 1 + Math.sin(e * Math.PI) * .12; w.k[0].h.scale.y = Math.max(.05, e * b); const q = smooth(.05, .22, w.t), o = q + Math.sin(q * Math.PI) * .14; for (const i of [1, 2]) { const h = w.k[i].h, s = i === 1 ? 1 : -1; h.visible = w.t > .05; h.scale.y = Math.max(.05, Math.min(1, e)); h.rotation.y = s * lerp(-2.9, PANEL.bend, o); } }
    if (w.sh > 0) { w.sh = Math.max(0, w.sh - dt * 5); w.m.rotation.z = rnd(-.012, .012) * w.sh; w.m.rotation.x = rnd(-.02, .02) * w.sh + (w.st > 1 ? .03 : 0); }
  }

  // ---------------------------------------------------------------- marks
  // h = result of Col.ray, d = direction of the bullet
  mark(h, d) {
    if (h.ride || h.kind === 'dirt' && h.y < .2) return; const n = Col.norm(h, d, this.mn || (this.mn = V3())), o = this.ho, i = this.hi = (this.hi + 1) % this.HN, s = rnd(.75, 1.2) * ({ dirt: .16, wood: .085, stone: .12 }[h.kind] || .09); o.position.set(h.x + n.x * .012, h.y + n.y * .012, h.z + n.z * .012); o.lookAt(o.position.x + n.x, o.position.y + n.y, o.position.z + n.z); o.rotateZ(rnd(6)); o.scale.setScalar(s); o.updateMatrix(); this.hm.setMatrixAt(i, o.matrix); this.hm.instanceMatrix.needsUpdate = true; this.hq[i].own = h.wall || null;
  }
  unmark(i) { this.ho.scale.setScalar(0); this.ho.updateMatrix(); this.hm.setMatrixAt(i, this.ho.matrix); this.hm.instanceMatrix.needsUpdate = true; this.hq[i].own = null; }
  wipe() { for (let i = 0; i < this.HN; i++) this.unmark(i); for (const b of this.burns) b.visible = false; }
  burn(p) { const m = this.burns[this.bi = (this.bi + 1) % 6], g = m.geometry.attributes.position, c = 4.4 / 8; if (p.y < -.2) return; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const x = (i - 4) * c, z = (j - 4) * c; g.setXYZ(j * 9 + i, x, Col.ground(p.x + x, p.z + z, p.y + .1) - p.y + .03, z); } g.needsUpdate = true; m.geometry.computeBoundingSphere(); m.position.copy(p); m.visible = true; }

  // ---------------------------------------------------------------- throwables
  // where a throw starts and how fast it leaves the hand
  launch(a, power = 1) { const c = Math.cos(a.pitch + .16), v = 19 * power, sn = Math.sin(a.yaw), cs = Math.cos(a.yaw); return { p: V3(a.pos.x + cs * .22, a.pos.y + a.headY() + .06, a.pos.z - sn * .22), v: V3(-sn * c * v, Math.sin(a.pitch + .16) * v + 2.5, -cs * c * v) }; }
  toss(a, k, power) { const { p, v } = this.launch(a, power), m = new THREE.Mesh(Models.items[k], Models.itemMat); m.castShadow = true; m.scale.setScalar(1.3); m.position.copy(p); this.g.scene.add(m); this.nades.push({ k, m, p, v, owner: a, t: BOMB[k].fuse, n: 0 }); }
  // one step of flight with bounces; also used to draw the path before the throw
  fly(n, dt) {
    n.v.y -= 16 * dt; const L = n.v.length() * dt, d = this.fd || (this.fd = V3()); d.copy(n.v).normalize(); const h = L > 1e-4 && Col.ray(n.p.x, n.p.y, n.p.z, d.x, d.y, d.z, L + .06); if (h) { n.n++; if (h.kind === 'dirt' || Math.abs(d.y) > .75) { n.v.y *= -.32; n.v.x *= .62; n.v.z *= .62; } else { n.v.x *= -.35; n.v.z *= -.35; } } else n.p.addScaledVector(n.v, dt);
    const g = groundH(n.p.x, n.p.z); if (n.p.y < g + .02) { n.p.y = g + .02; if (n.v.y < 0) n.n++; n.v.y = Math.abs(n.v.y) * .3; n.v.x *= .8; n.v.z *= .8; }
  }
  path(a, k, power) {
    if (!a) { this.dots.visible = this.goal.visible = false; return; } const n = { ...this.launch(a, power), n: 0 }, o = this.co, C = this.g.camera.position, dt = 1 / 45; let i = 0; for (let t = 0, q = 0; t < BOMB[k].fuse; t += dt, q++) { this.fly(n, dt); if (q % 3 === 1 && i < 44 && n.p.distanceTo(C) > 1.1) { o.position.copy(n.p); o.rotation.set(0, 0, 0); o.scale.setScalar(.007 + .0052 * n.p.distanceTo(C)); o.updateMatrix(); this.dots.setMatrixAt(i++, o.matrix); } if (n.n > 3 || n.v.lengthSq() < .6) break; }
    this.dots.count = i; this.dots.instanceMatrix.needsUpdate = true; this.dots.visible = this.goal.visible = true; this.goal.position.set(n.p.x, n.p.y + .08, n.p.z); this.goal.scale.setScalar(BOMB[k].r);
  }
  boom(p, owner, how = 'Grenade') {
    const g = this.g, C = g.camera.position, y = Col.ground(p.x, p.z, p.y + .3), low = p.y - y < 1.2; Sound.boom(p); this.light.position.copy(p); this.light.position.y += 1; this.light.intensity = 200; const f = this.fl[this.fi = (this.fi + 1) % 12]; f.life = .09; f.m.position.copy(p).setY(p.y + .6); f.m.scale.setScalar(5.5); f.m.visible = true;
    if (p.distanceTo(C) < 220) { for (let i = 0; i < 10; i++) this.puff(p.x, p.y + .5, p.z, { c: i % 3 ? '#ff9a3c' : '#ffe2a0', s: 1, g: 2.8, t: rnd(.22, .4), v: 8, add: true, o: .95 }); for (let i = 0; i < 13; i++) this.puff(p.x, p.y + .6, p.z, { c: i % 2 ? '#3f3a33' : '#75695a', s: 1.1, g: 3, t: rnd(1.2, 2.1), v: 5, vy: 1.6, o: .6, w: .5 }); if (low) { const R = this.rings[this.ri = (this.ri + 1) % 3]; R.t = .42; R.m.position.set(p.x, y + .12, p.z); R.m.visible = true; for (let i = 0; i < 16; i++) { const a = rnd(6.28), v = rnd(2, 7); this.bits.add(V3(p.x, y + .1, p.z), V3(Math.cos(a) * v, rnd(4, 10), Math.sin(a) * v), [rnd(.04, .14), rnd(.04, .12), rnd(.04, .14)], pick(['#6b5436', '#4b3c28', '#857050']), rnd(1.2, 2.2), y); } this.burn(V3(p.x, y, p.z)); } } g.shake(p, 1.1);
    for (const a of g.actors) { if (!a.active || (owner && a.squad === owner.squad && a !== owner)) continue; const d = a.pos.distanceTo(p); if (d < 7.5 && Col.sees(p.x, p.y + .5, p.z, a.pos.x, a.pos.y + 1, a.pos.z)) g.hit(owner, a, 170 * Math.pow(1 - d / 8, 1.2), false, how, V3(a.pos.x, a.pos.y + 1, a.pos.z)); } g.rides.blast(p, 420, owner); for (const w of this.walls.slice()) { const d = Math.hypot(w.x - p.x, w.z - p.z); if (d < 6) this.hurtWall(w, 320 * (1 - d / 7)); }
  }
  // flash: blinds everyone who can see it, longer when looking straight at it
  flash(p, owner) {
    const g = this.g; Sound.flash(p); this.light.position.copy(p).setY(p.y + 1); this.light.intensity = 420; const f = this.fl[this.fi = (this.fi + 1) % 12]; f.life = .16; f.m.position.copy(p).setY(p.y + .3); f.m.scale.setScalar(9); f.m.visible = true; for (let i = 0; i < 6; i++) this.puff(p.x, p.y + .3, p.z, { c: '#fff7e0', s: 1.2, g: 2, t: .35, v: 5, add: true, o: 1 }); for (let i = 0; i < 4; i++) this.puff(p.x, p.y + .3, p.z, { c: '#dcdad2', s: .6, g: 3, t: 1.2, v: 1.4, o: .4, w: .6 });
    for (const a of g.actors) { if (!a.active || owner && a.squad === owner.squad && a !== owner) continue; const d = a.pos.distanceTo(p); if (d > 26) continue; const hy = a.pos.y + a.headY(); if (!Col.sees(p.x, p.y + .4, p.z, a.pos.x, hy, a.pos.z)) continue; const e = Math.abs(angDiff(Math.atan2(-(p.x - a.pos.x), -(p.z - a.pos.z)), a.yaw)), k = (1 - d / 30) * (e < 1 ? 1 : e < 1.8 ? .6 : .3), t = 3.4 * k; if (t > .35 && g.phase !== 'warmup' || a === g.player) { a.blind = Math.max(a.blind, t); a.ads = false; if (a === g.player) g.ui.dazzle(k); else if (owner === g.player) g.ui.toast(`Blinded ${a.name}`); } }
  }
  smoke(p) {
    const y = Col.ground(p.x, p.z, p.y + .4), L = this.cl[this.cli = (this.cli + 1) % this.cl.length], old = this.smokes.find(s => s.L === L); if (old) this.smokes.splice(this.smokes.indexOf(old), 1); const s = { p: V3(p.x, y, p.z), r: 0, R: BOMB.smoke.r, t: 15, T: 15, L, q: L.map((m, i) => { const a = i * 2.4, k = Math.sqrt((i + .5) / L.length); return { x: Math.cos(a) * k * .74, y: .16 + (i * .37 % 1) * .44 * (1.25 - k), z: Math.sin(a) * k * .74, w: rnd(-.12, .12), f: rnd(6) }; }) }; s.q.forEach((q, i) => { L[i].material.rotation = q.f; }); this.smokes.push(s); Sound.hiss(p);
  }
  // does a line of sight go through smoke? Two people close together inside it can still see each other.
  hazy(ax, ay, az, bx, by, bz) {
    for (const s of this.smokes) { if (s.r < 1.4 || s.t < 1.6) continue; const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz; if (l < 5) continue; const x = s.p.x - ax, y = s.p.y + 1.3 - ay, z = s.p.z - az, k = clamp((x * dx + y * dy + z * dz) / l, 0, 1), ex = x - dx * k, ey = (y - dy * k) * 1.5, ez = z - dz * k; if (ex * ex + ey * ey + ez * ez < s.r * s.r * .62) return true; } return false;
  }
  // how thick the smoke is around a point, 0 to 1
  fogAt(p) { let k = 0; for (const s of this.smokes) { const d = Math.hypot(p.x - s.p.x, (p.y - s.p.y - 1.2) * 1.3, p.z - s.p.z); k = Math.max(k, smooth(s.r * .98, s.r * .5, d) * smooth(0, 2.2, s.t)); } return k; }

  // ---------------------------------------------------------------- the farewell: marigold petals and a soft light
  petals(p, n = 24) { const C = this.g.camera.position; if (p.distanceTo(C) > 85) return; const y = p.y; for (let i = 0; i < n; i++) { const a = rnd(6.28), v = rnd(.5, 2.3); this.bits.add(V3(p.x + Math.cos(a) * .25, y + rnd(.2, 1.1), p.z + Math.sin(a) * .25), V3(Math.cos(a) * v, rnd(2.2, 5), Math.sin(a) * v), [rnd(.05, .095), .006, rnd(.035, .06)], pick(['#f28a1c', '#ffb52e', '#ffd257', '#e8641c']), rnd(1.8, 3.2), y, 3.4, 1.5); } for (let i = 0; i < 6; i++) this.puff(p.x, y + .4 + i * .28, p.z, { c: '#ffc860', s: .8 - i * .06, g: 1.3, t: .55 + i * .06, v: .3, vy: 1.6, add: true, o: .5, w: 1 }); }

  clear() { super.clear(); this.bits.clear(); this.wipe(); this.path(null); this.ghost(null); for (const s of this.smokes) for (const m of s.L) m.visible = false; this.smokes = []; for (const r of this.rings) { r.t = 0; r.m.visible = false; } }
  update(dt) {
    super.update(dt); this.bits.update(dt); for (const w of this.walls) if (w.t < .4 || w.sh > 0) this.stand(w, dt);
    for (const n of this.nades.slice()) { n.t -= dt; const b = n.n; this.fly(n, dt); if (n.n > b && n.n < 5) Sound.clink(n.p); n.m.position.copy(n.p); n.m.rotation.x += dt * Math.min(16, n.v.length() * 2); if (n.t <= 0) { this.g.scene.remove(n.m); this.nades.splice(this.nades.indexOf(n), 1); n.k === 'smoke' ? this.smoke(n.p) : n.k === 'flash' ? this.flash(n.p, n.owner) : this.boom(n.p, n.owner); } }
    for (const r of this.rings) if (r.t > 0) { r.t -= dt; const k = 1 - Math.max(0, r.t) / .42; r.m.scale.setScalar(.6 + 8.5 * (1 - (1 - k) ** 2)); r.m.material.opacity = (1 - k) * .85; if (r.t <= 0) r.m.visible = false; }
    const C = this.g.camera.position; for (const s of this.smokes.slice()) { s.t -= dt; s.r = lerp(s.r, s.R, Math.min(1, dt * 1.9)); const o = smooth(0, 2.4, s.t) * .93; s.L.forEach((m, i) => { const q = s.q[i]; m.visible = o > .01; m.position.set(s.p.x + q.x * s.r, s.p.y + q.y * s.r + Math.sin(s.t * .5 + q.f) * .12, s.p.z + q.z * s.r); m.scale.setScalar(Math.max(.1, s.r * 1.02)); m.material.rotation += q.w * dt; m.material.opacity = o * smooth(.5, 2.6, m.position.distanceTo(C)); }); if (s.t <= 0) { for (const m of s.L) m.visible = false; this.smokes.splice(this.smokes.indexOf(s), 1); } }
  }
}
