'use strict';
// From the start island to the ground: Shuru Char, the transport plane, clouds, wind, smoke trails and parachutes.

// ---------------------------------------------------------------- start island
Object.assign(World.prototype, {
  buildStart() {
    const X = START.x, Z = START.z, y = START.y, Y = y + .1, n = this.anchors.length, line = (x, z, w, d) => this.box(X + x, Y + .012, Z + z, w, .02, d, 'trim:#d9a22e', { col: false }); this.targets = []; this.startGuns = [];
    // apron with the parked transport; the lobby squad stands on the ring in front of it
    this.box(X, y - .2, Z + 1, 48, .6, 40, 'concrete'); this.push(new THREE.RingGeometry(3.3, 3.55, 56).rotateX(-Math.PI / 2), 'trim:#d9a22e', new THREE.Matrix4().makeTranslation(X, Y + .02, Z + 13)); for (const s of [-1, 1]) line(s * 22.6, 1, .22, 36); line(0, -17.6, 45, .22); for (let i = 0; i < 7; i++) line(-19 + i * 6.3, 19.4, 3.4, .22);
    this.airframe(X + 2, Y + 2.6, Z - 11, Math.PI / 2 + .42); for (const s of [-1, 1]) this.flag(X + s * 7.4, Z + 6.5, s < 0 ? '#1c5a4c' : '#a8321f'); this.lamp(X - 22, Z + 18.5, 1); this.lamp(X + 22, Z + 18.5, -1); this.sign(START.bn, X - 13.5, y + 3.7, Z - .5, .25, 5.4);
    for (const [a, b, c] of [[13.2, 1, '#b0432f'], [14, 1.8, '#3f6f8a'], [14.3, .8, '#b0432f'], [-17.5, 4.6, '#3f6f8a']]) this.tube(X + a, Y, Z + b, .3, .3, .88, 'mpaint:' + c, { kind: 'metal', seg: 16 }); for (const [a, b, w, h] of [[16.4, 2.6, 1.2, 1], [17.7, 2.2, 1.1, 1.1], [16.9, 2.4, .9, 1.9], [-19, 6.8, 1.3, 1.1], [-19.2, 8.3, 1, .8]]) this.box(X + a, Y + h / 2, Z + b, w, h, w, 'planks');
    // two tables with one of every gun and attachment
    for (const x of [X - 14, X - 16.8]) { this.box(x, Y + .82, Z + 13, 1.2, .1, 9.4, 'planks'); for (const s of [-4.3, 0, 4.3]) this.box(x, Y + .38, Z + 13 + s, .9, .78, .14, 'planks'); }
    const ids = Object.keys(GUNS), long = ids.filter(i => GUNS[i].cls !== 'Pistol' && GUNS[i].cls !== 'SMG'), put = (id, x, z, yaw) => this.startGuns.push({ id, x, y: Y + .88, z: Z + z, yaw }); long.forEach((id, i) => put(id, X - 13.9 - (GUNS[id].cls === 'Pistol' ? .2 : 0), 8.65 + i * 8.7 / (long.length - 1), Math.PI / 2)); ids.filter(i => !long.includes(i)).forEach((id, i) => put(id, X - 16.8, 8.7 + i * .56, Math.PI / 2)); Object.keys(ATTACH).forEach((id, i) => put(id, X - 16.8 + (i % 2 ? .28 : -.28), 13.3 + (i >> 1) * .74, Math.PI / 2));
    // shooting range
    this.sandbags(X + 31, Z + 8.2, 0, 15); for (let i = 0; i < 5; i++) {
      const x = X + 24.4 + i * 3.4, z = Z - (i % 2 ? 21 : 13), g = groundH(x, z), c = g + 1.35, disc = (r, k, col) => this.push(new THREE.CylinderGeometry(r, r, .02, 22).rotateX(Math.PI / 2), 'trim:' + col, new THREE.Matrix4().makeTranslation(x, c, z + .04 + k * .012));
      for (const s of [-.36, .36]) this.box(x + s, g + .75, z - .05, .07, 1.6, .07, 'planks', { col: false }); this.box(x, c, z, .96, 1.2, .07, 'paint:#efe6cf', { kind: 'wood' }); disc(.4, 0, '#a8321f'); disc(.28, 1, '#efe6cf'); disc(.16, 2, '#a8321f'); this.targets.push({ x, y: c, z });
    } this.container(X + 25, Z - 32, '#b0432f', 0); this.container(X + 32.4, Z - 31, '#4a6a8a', 0, undefined, false); this.container(X + 39, Z - 27, '#c99a3e', 1, undefined, false);
    // climbing yard and a short zip line
    this.container(X - 31, Z + 15, '#3f8c86', 0); this.container(X - 31, Z + 18.2, '#c99a3e', 0); this.container(X - 31, Z + 15, '#4a6a8a', 0, y + 2.66, false); for (const [a, b, h] of [[-26.6, 18.2, .9], [-26.7, 16.6, 1.75], [-26.6, 14.8, 2.5]]) this.box(X + a, y + h / 2, Z + b, 1.5, h, 1.5, 'planks');
    const dx = X - 34, dz = Z - 13, dy = y + 5; for (const a of [-1, 1]) for (const b of [-1, 1]) this.box(dx + a * 1.9, y + 2.5, dz + b * 1.9, .24, 5, .24, 'planks'); this.box(dx, dy, dz, 4.4, .2, 4.4, 'planks'); this.box(dx - 2.1, dy + .55, dz, .1, .9, 4.4, 'planks'); this.box(dx, dy + .55, dz - 2.1, 4.4, .9, .1, 'planks'); this.stairs(dx - 1.9, dx - .4, dz + 2.2, dz + 11, dy + .1, y, 'z', 'planks'); this.zip(dx + 1, dz, X - 12, Z + 35, dy + .1);
    this.tent(X - 22, Z - 26, 0); this.tent(X - 14, Z - 31, 0, '#7a6a48'); this.stall(X - 27, Z + 28, 1, '#b5482f');
    // jetty and boats
    this.box(X + 12, 1.9, Z + 57, 2.8, .2, 32, 'planks'); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) this.tube(X + 12 + s * 1.2, -4, Z + 45 + i * 6.6, .13, .13, 6.7, 'planks', { seg: 8, kind: 'wood' }); [[15.6, 64, .1], [-24, 50, 1.9], [-54, 14, .3], [53, 22, 2.7]].forEach(([a, b, r], i) => this.boat(X + a, Z + b, r, ['#2f5f7a', '#b0432f', '#d9a22e', '#1c5a4c'][i]));
    this.anchors.length = n; // nothing from here joins the match loot
  },
  flag(x, z, bg) { // tall banner with the game's mark
    const c = document.createElement('canvas'); c.width = 160; c.height = 448; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 160, 448); g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 6; i++) g.fillRect(0, i * 80 + 30, 160, 14); g.fillStyle = '#e8b64a'; g.fillRect(0, 0, 160, 12); g.fillRect(0, 436, 160, 12); g.beginPath(); g.arc(80, 120, 50, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(80, 120, 40, 0, 7); g.fill(); g.fillStyle = '#f7efd9'; for (let i = 0; i < 4; i++) { const a = i * 16 - 24; g.beginPath(); g.moveTo(80 + a, 92 + Math.abs(i - 1.5) * 5); g.lineTo(80 + a + 6, 146); g.lineTo(80 + a - 6, 146); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 62px "Nirmala UI","Noto Sans Bengali",sans-serif'; g.fillText('শেষ', 80, 252); g.fillStyle = '#e8b64a'; g.fillText('দল', 80, 332); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const y = groundH(x, z) + .1, geo = new THREE.PlaneGeometry(1.35, 3.8, 6, 10), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3.4 + p.getY(i) * 1.1) * .06); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .85 })); m.position.set(x, y + 3.6, z); m.castShadow = true; this.scene.add(m); this.cells.push({ x, z, near: m, D: 260 }); this.tube(x - .74, y, z, .05, .04, 5.9, 'steel', { seg: 8, kind: 'metal' }); this.box(x, y + 5.55, z, 1.5, .05, .05, 'steel', { col: false }); this.tube(x - .74, y, z, .3, .24, .22, 'concrete', { seg: 12 });
  },
});

// ---------------------------------------------------------------- transport plane
class Plane {
  constructor(scene) {
    const g = this.mesh = new THREE.Group(), M = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: 2, depthWrite: false }); g.add(new THREE.Mesh(Models.merge(Plane.parts()), Worn.plane(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .1 }))), Plane.decals());
    this.props = []; const bl = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), blur = M(0x20262a, .16), bg = Plane.blades(); for (const x of Plane.ENG) { const p = new THREE.Mesh(bg, bl), d = new THREE.Mesh(new THREE.CircleGeometry(1.95, 26), blur); p.position.set(x, 1.98, -4.72); d.position.copy(p.position); g.add(p, d); this.props.push(p); }
    // position lights and the haze behind the wing tips
    this.lights = [['#ff3b2a', -16.9, 2.7, -.9], ['#39e07a', 16.9, 2.7, -.9], ['#ffffff', 0, 6.7, 16]].map(([c, x, y, z]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Air.dot(), color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(x, y, z); s.scale.setScalar(1.3); g.add(s); return s; }); for (const s of [-1, 1]) { const m = new THREE.Mesh(Air.cone(), new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: .13, side: 2, depthWrite: false })); m.rotation.x = Math.PI / 2; m.scale.set(.5, 46, .5); m.position.set(s * 16.7, 2.6, .4); g.add(m); }
    g.visible = false; scene.add(g); this.pos = V3(); this.a = V3(); this.b = V3(); this.dir = V3();
  }
  // Geometry and colour of every body part; also used for the parked planes
  static parts(gear) {
    const P = [], { box, prof, ball } = Kit, W = '#dcddd2', G = '#1c5a4c', D = '#262c2e', O = '#e0a02a', N = '#15252b', pi = Math.PI, H = [[.02, -10.9], [.5, -10.75], [1.02, -10.3], [1.5, -9.5], [1.83, -8.5], [2.04, -7.1], [2.1, -5.4], [2.1, 6.4], [2, 8.4], [1.72, 10.4], [1.3, 12.4], [.85, 14.2], [.45, 15.6], [.02, 16.2]], R = z => { for (let i = 1; i < H.length; i++) if (z <= H[i][1]) return lerp(H[i - 1][0], H[i][0], (z - H[i - 1][1]) / (H[i][1] - H[i - 1][1])); return 0; };
    // strip of the hull between two lengths and two angles (0 = belly, pi = top), grown outward by e
    const skin = (c, e = 0, a0 = 0, a1 = pi * 2, z0 = -10.9, z1 = 16.2) => { const g = new THREE.LatheGeometry([z0, ...H.map(h => h[1]).filter(z => z > z0 && z < z1), z1].map(z => new THREE.Vector2(R(z) + e, z)), a1 - a0 > 6 ? 30 : 12, a0, a1 - a0).rotateX(pi / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z > 6.4) p.setY(i, p.getY(i) + ((z - 6.4) / 9.8) ** 2 * 1.3); } P.push([g, c]); };
    // half wing from the root (x0) outward
    const foil = (s, x0, span, root, tip, th, y, z, sweep, dih, c) => { const [g] = prof([[.5, -.02], [-.1, -.4], [-.38, -.34], [-.5, 0], [-.4, .4], [-.12, .6], [.25, .3], [.5, .06]].map(([a, b]) => [a * root, b * th]), span, c, 0, .015), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), u = clamp(s * x / span + .5, 0, 1), k = lerp(1, tip / root, u); p.setXYZ(i, x + s * (x0 + span / 2), p.getY(i) * k + y + dih * u, p.getZ(i) * k + z + sweep * u); } g.computeVertexNormals(); P.push([g, c]); };
    skin(W); skin(G, .014, -1.25, 1.25, -10.2, 14.6); for (const s of [-1, 1]) skin(O, .018, s * 1.29 - .045, s * 1.29 + .045, -10.2, 14.6); skin(D, .016, 0, pi * 2, -10.9, -10.35); skin(N, .02, pi - 1.3, pi + 1.3, -9.75, -8.55); for (const a of [-.86, -.43, 0, .43, .86]) skin(W, .034, pi + a - .035, pi + a + .035, -9.8, -8.5);
    for (const s of [-1, 1]) {
      foil(s, 0, 16.6, 3.5, 1.9, .5, 2.2, -1.3, .25, .55, W); foil(s, 13.6, 3.1, 2.16, 1.86, .33, 2.66, -1.08, .05, .1, G); foil(s, 0, 5.8, 2.2, 1.3, .3, 6.55, 15.4, .35, .05, W); P.push(ball(s * 1.8, -1.5, 1.6, .72, .62, 3.2, G)); for (let i = 0; i < 9; i++) P.push([new THREE.CylinderGeometry(.17, .17, .1, 14).rotateZ(pi / 2).translate(s * 1.9, .9, -6.2 + i * 1.35), N]); P.push(box(s * 2.07, -.1, 6.8, .06, 1.9, 1, '#c4c6bb'));
      if (gear) for (const z of [.7, 2.3]) P.push([new THREE.CylinderGeometry(.52, .52, .4, 20).rotateZ(pi / 2).translate(s * 1.8, -2.08, z), '#1b1c1c'], [new THREE.CylinderGeometry(.22, .22, .43, 14).rotateZ(pi / 2).translate(s * 1.8, -2.08, z), '#9aa0a0']);
    }
    P.push(prof([[10, 1.5], [15.6, 1.7], [16.8, 6.6], [14.4, 6.6], [12.2, 3.2]], .3, W, 0, .06), prof([[14.1, 5.2], [16.4, 5.2], [16.8, 6.6], [14.4, 6.6]], .32, G, 0, .06), box(0, 2.2, -1.3, 3, .6, 3.7, W)); P.push([new THREE.CylinderGeometry(.62, .62, .36, 26).rotateZ(pi / 2).translate(0, 3.9, 14.3), O]);
    for (const x of Plane.ENG) { P.push([new THREE.LatheGeometry([[.3, -2.3], [.52, -2.1], [.6, -1.5], [.57, .2], [.36, 1.7], [.12, 2.2]].map(a => new THREE.Vector2(...a)), 18).rotateX(pi / 2).translate(x, 1.98, -2.4), D], ball(x, 1.98, -4.72, .26, .26, .5, O, 14), box(x, 2.3, -2, .5, .4, 2.6, W)); }
    // open cargo door under the tail
    skin('#101415', .022, -.66, .66, 8.4, 12.8); P.push(box(0, -2.2, 9.9, 2.4, .12, 3.3, D, .2)); if (gear) P.push([new THREE.CylinderGeometry(.42, .42, .34, 20).rotateZ(pi / 2).translate(0, -2.18, -7.5), '#1b1c1c'], box(0, -1.7, -7.5, .16, 1, .16, '#8b9192')); if (gear) for (const x of Plane.ENG) P.push([Plane.blades(true).translate(x, 1.98, -4.72), D]); return P;
  }
  static blades(plain) { const P = []; for (let i = 0; i < 4; i++) for (const [y, h, c] of [[.95, 1.7, '#23282a'], [1.86, .16, '#e0a02a']]) P.push([new THREE.BoxGeometry(.24, h, .05).rotateY(.5).translate(0, y, 0).rotateZ(i * Math.PI / 2 + .4), c]); return plain ? THREE.mergeGeometries(P.map(p => p[0].toNonIndexed())) : Models.merge(P); }
  static decals() {
    const c = document.createElement('canvas'); c.width = 768; c.height = 128; const x = c.getContext('2d'); x.font = '700 92px "Nirmala UI","Noto Sans Bengali",sans-serif'; x.textBaseline = 'middle'; x.fillStyle = '#12302c'; x.fillText('শেষ দল', 6, 70); x.font = '700 44px Bahnschrift,sans-serif'; x.fillStyle = '#a8321f'; x.fillText('KALCHOR AIR LIFT', 402, 72, 360); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .6, depthWrite: false }), G = new THREE.Group();
    for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(6.9, 1.15, 1, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sqrt(2.125 ** 2 - (p.getY(i) + .06) ** 2)); g.translate(0, .06, 0).rotateY(s * Math.PI / 2).translate(0, 0, -2.2); G.add(new THREE.Mesh(g, m)); } return G;
  }
  start() { const a = rnd(6.28), o = rnd(-190, 190), c = Math.cos(a), s = Math.sin(a), h = CFG.PLANE_HALF; this.a.set(c * h - s * o, CFG.PLANE_ALT, s * h + c * o); this.b.set(-c * h - s * o, CFG.PLANE_ALT, -s * h + c * o); this.dir.subVectors(this.b, this.a).normalize(); this.pos.copy(this.a); this.q = 0; this.t = 0; this.L = this.a.distanceTo(this.b); this.on = true; this.mesh.visible = true; this.mesh.rotation.y = Math.atan2(-this.dir.x, -this.dir.z); }
  get q0() { return CFG.PLANE_HALF - ISLAND + 40; } // doors open
  get q1() { return this.L - (CFG.PLANE_HALF - ISLAND) - 90; } // everybody out
  get open() { return this.on && this.q > this.q0; }
  get last() { return this.q > this.q1; }
  update(dt) {
    if (!this.on) return; this.q += CFG.PLANE_SPEED * dt; this.t += dt; this.pos.copy(this.a).addScaledVector(this.dir, this.q); const m = this.mesh; m.position.copy(this.pos); m.position.y += Math.sin(this.t * .9) * .35; m.rotation.z = Math.sin(this.t * .6) * .018; this.props.forEach((p, i) => { p.rotation.z = this.t * 31 + i; }); this.lights.forEach((l, i) => { l.material.opacity = i < 2 ? .9 : (this.t % 1.2) < .12 ? 1 : 0; });
    if (this.q > this.L + 200) { this.on = false; m.visible = false; }
  }
  tAt(x, z) { return (x - this.a.x) * this.dir.x + (z - this.a.z) * this.dir.z; }
}
Plane.ENG = [-9.6, -4.9, 4.9, 9.6];

// ---------------------------------------------------------------- the sky on the way down
class Air {
  static dot() { if (this._d) return this._d; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return this._d = new THREE.CanvasTexture(c); }
  // unit cone along +y that fades out toward the far end
  static cone() { if (this._c) return this._c; const g = new THREE.CylinderGeometry(1, .16, 1, 8, 5, true).translate(0, .5, 0), p = g.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = 1; a[i * 4 + 3] = (1 - p.getY(i)) ** 1.5; } g.setAttribute('color', new THREE.BufferAttribute(a, 4)); return this._c = g; }
  constructor(game) {
    this.g = game; this.root = new THREE.Group(); game.scene.add(this.root); this.trails = new Map(); this.silks = []; this.up = V3(0, 1, 0); this.v = V3();
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); for (let i = 0; i < 90; i++) { const a = hash2(i, 5) * 6.28, d = Math.sqrt(hash2(i, 6)), x = S / 2 + Math.cos(a) * d * S * .33, y = S * .54 + Math.sin(a) * d * S * .17, R = S * (.05 + .11 * (1 - d) + hash2(i, 7) * .05), r = g.createRadialGradient(x, y, 0, x, y, R), l = y < S * .55 ? 255 : 226; r.addColorStop(0, `rgba(${l},${l},${l + 0},.3)`); r.addColorStop(1, `rgba(${l},${l},${l},0)`); g.fillStyle = r; g.fillRect(0, 0, S, S); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.clouds = []; for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0, fog: false })); s.visible = false; this.root.add(s); this.clouds.push(s); }
    this.N = 80; this.w = Array.from({ length: this.N }, () => V3(rnd(-11, 11), rnd(-11, 11), rnd(-11, 11))); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', this.wp = new THREE.BufferAttribute(new Float32Array(this.N * 6), 3)); this.wind = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false })); this.wind.frustumCulled = false; this.wind.visible = false; this.root.add(this.wind);
  }
  // clouds lie beside the flight path, a little below the plane
  start() { const P = this.g.plane, r = this.up; for (const s of this.clouds) { const q = rnd(120, P.L - 120), o = (Math.random() < .5 ? -1 : 1) * rnd(45, 330), w = rnd(70, 150); s.position.set(P.a.x + P.dir.x * q - P.dir.z * o, rnd(185, 258), P.a.z + P.dir.z * q + P.dir.x * o); s.scale.set(w, w * rnd(.5, .7), 1); s.visible = true; } }
  clear() { for (const s of this.clouds) s.visible = false; for (const t of this.trails.values()) this.root.remove(t); this.trails.clear(); for (const s of this.silks) this.g.scene.remove(s.m); this.silks = []; this.wind.visible = false; }
  // a landed soldier's canopy: it falls ahead of them to one side, flattens and is packed away
  silk(m, a) { this.g.scene.attach(m); m.rotation.order = 'YXZ'; m.rotation.set(0, a.yaw + (a.id % 2 ? .8 : -.8), 0); m.scale.set(1, 1, 1); this.silks.push({ m, t: 0, y: m.position.y, vx: a.vx * .3, vz: a.vz * .3 }); }
  update(dt) {
    const G = this.g, C = G.camera.position, a = G.view, sky = a.state === 'sky', hi = a.state === 'plane' || a.pos.y > 60;
    for (const s of this.clouds) if (s.visible) { const d = s.position.distanceTo(C); s.material.opacity = hi || d > 160 ? .8 * smooth(18, 95, d) * (1 - smooth(560, 900, d)) : Math.max(0, s.material.opacity - dt); }
    const v = this.v; if (a.state === 'plane') v.copy(G.plane.dir).multiplyScalar(CFG.PLANE_SPEED); else v.set(a.vx || 0, a.vy, a.vz || 0); const sp = v.length(), k = sky ? smooth(16, 50, sp) : a.state === 'chute' ? .1 : 0, W = this.wind; W.visible = k > .01; if (W.visible) { W.material.opacity = .1 + k * .36; W.position.copy(C); const p = this.wp.array, l = .016 + k * .03; this.w.forEach((q, i) => { q.addScaledVector(v, -dt); for (const x of ['x', 'y', 'z']) { if (q[x] > 11) q[x] -= 22; else if (q[x] < -11) q[x] += 22; } const j = i * 6, near = q.x * q.x + q.y * q.y + q.z * q.z < 5 ? 0 : l; p[j] = q.x; p[j + 1] = q.y; p[j + 2] = q.z; p[j + 3] = q.x - v.x * near; p[j + 4] = q.y - v.y * near; p[j + 5] = q.z - v.z * near; }); this.wp.needsUpdate = true; }
    // coloured smoke behind everyone else who is falling; squadmates in their own colour
    for (const o of G.actors) {
      let t = this.trails.get(o); const on = o.state === 'sky' && o !== a; if (!t) { if (!on) continue; const own = G.squadMode && o.squad === G.player.squad; t = new THREE.Mesh(Air.cone(), new THREE.MeshBasicMaterial({ color: own ? SQUAD_COL[o.id % CFG.SQUAD] : '#f4f1e8', vertexColors: true, transparent: true, opacity: own ? .8 : .34, side: 2, depthWrite: false, fog: false })); t.k = 0; t.o = t.material.opacity; t.w = own ? .9 : .6; this.trails.set(o, t); this.root.add(t); }
      t.k = clamp(t.k + (on ? dt * 1.4 : -dt * 1.2), 0, 1); if (t.k <= 0 && !on) { this.root.remove(t); t.material.dispose(); this.trails.delete(o); continue; } if (on) { v.set(o.vx, o.vy, o.vz).multiplyScalar(-1); t.position.copy(o.pos); t.position.y += .8; t.quaternion.setFromUnitVectors(this.up, v.normalize()); } t.scale.set(t.w, 5 + 23 * t.k, t.w); const near = o.pos.distanceTo(C); t.material.opacity = t.o * t.k * smooth(9, 48, near); t.visible = near < 800;
    }
    for (let i = this.silks.length - 1; i >= 0; i--) { const s = this.silks[i], m = s.m, q = smooth(0, 1.15, s.t += dt); m.rotation.x = -q * 1.5; m.scale.set(1 - q * .12, 1 - q * .25, 1 - q * .8); m.position.x += s.vx * dt * (1 - q); m.position.z += s.vz * dt * (1 - q); m.position.y = s.y + q * .25 - smooth(2.6, 4, s.t) * 1.2; if (s.t > 4) { G.scene.remove(m); this.silks.splice(i, 1); } }
  }
}

// Ram-air parachute: nine cells with open noses, lines down to the shoulders. a, b = cloth colours.
function makeChute(a, b) {
  const K = a + b, C = makeChute.cache || (makeChute.cache = {}); if (!C[K]) {
    const p = [], n = [], c = [], col = [a, b, '#efe6cf', '#1a1f20'].map(q => new THREE.Color(q)), R = 4, y0 = 2.95, W = 1.02, cells = 9, pt = (cell, f, v, top) => { const an = lerp(-W, W, (cell + f) / cells), puff = Math.sin(f * Math.PI), th = .4 * Math.pow(Math.sin(Math.PI * (.14 + .86 * v)), .75) + puff * .1, r = R + (top ? th : -.02 - puff * .05), z = lerp(-1.3, 1.25, v) + (top && v < .01 ? .16 : 0) - Math.abs(an) * .12; return [Math.sin(an) * r, y0 + Math.cos(an) * r, z, an]; };
    const quad = (q, k, up) => { for (const i of [0, 1, 2, 0, 2, 3]) { const o = q[i], s = Math.sin(o[3]), e = Math.cos(o[3]); p.push(o[0], o[1], o[2]); n.push(s * up, e * up, up < 0 ? 0 : clamp(o[2] * .32, -.4, .4)); c.push(col[k].r, col[k].g, col[k].b); } };
    for (let i = 0; i < cells; i++) { const k = [1, 0, 0, 2, 0, 2, 0, 0, 1][i]; for (let f = 0; f < 4; f++) { const f0 = f / 4, f1 = (f + 1) / 4; for (let v = 0; v < 6; v++) { const v0 = v / 6, v1 = (v + 1) / 6; quad([pt(i, f0, v0, 1), pt(i, f0, v1, 1), pt(i, f1, v1, 1), pt(i, f1, v0, 1)], v === 5 ? 1 : k, 1); quad([pt(i, f0, v0, 0), pt(i, f1, v0, 0), pt(i, f1, v1, 0), pt(i, f0, v1, 0)], k, -1); } quad([pt(i, f0, 0, 0), pt(i, f0, 0, 1), pt(i, f1, 0, 1), pt(i, f1, 0, 0)], 3, 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const l = []; for (let i = 0; i <= cells; i += 1.5) for (const v of [.12, .5, .9]) { const q = pt(Math.min(i, cells - .001) | 0, i % 1, v, 0), s = i < cells / 2 ? -1 : 1; l.push(s * .2, 2.35, .02, q[0], q[1], q[2]); } for (const s of [-1, 1]) for (const z of [-.05, .05]) l.push(s * .2, 1.5, z, s * .2, 2.35, .02); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); C[K] = [g, lg];
  }
  if (!makeChute.mat) { makeChute.mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8, emissive: '#fff', emissiveIntensity: .0 }); makeChute.line = new THREE.LineBasicMaterial({ color: 0x33383a, transparent: true, opacity: .75 }); }
  const g = new THREE.Group(), m = new THREE.Mesh(C[K][0], makeChute.mat); m.castShadow = true; g.add(m, new THREE.LineSegments(C[K][1], makeChute.line)); return g;
}
