'use strict';
// Rides: jeep, car, CNG, bike and horse. Models, driving physics, seats, crashes and explosions.
// A ride faces -z like the soldiers. Numbers for each kind are in VEHICLES (config.js).
const Kit = {
  m4: (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z),
  box: (x, y, z, w, h, l, c, rx, ry, rz) => [new THREE.BoxGeometry(w, h, l).applyMatrix4(Kit.m4(x, y, z, rx, ry, rz)), c],
  // side profile in z (left to right) and y, given width along x. ['a', z, y, r] cuts a wheel arch.
  prof(pts, w, c, x = 0, bev = .04) {
    const s = new THREE.Shape(); pts.forEach((p, i) => p[0] === 'a' ? s.absarc(p[1], p[2], p[3], p[4] ?? 0, p[5] ?? Math.PI, false) : i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath();
    return [new THREE.ExtrudeGeometry(s, { depth: Math.max(.002, w - bev * 2), bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -Math.max(.002, w - bev * 2) / 2).rotateY(-Math.PI / 2).translate(x, 0, 0), c];
  },
  soft: (x, y, z, w, h, l, c, bev = .035, rx = 0) => { const g = Kit.prof([[l / 2, -h / 2], [-l / 2, -h / 2], [-l / 2, h / 2], [l / 2, h / 2]], w, c, 0, Math.min(bev, w * .45, h * .45, l * .45)); g[0].applyMatrix4(Kit.m4(x, y, z, rx)); return g; },
  rod(a, b, r, c, r2 = r, n = 8) { const A = V3(...a), B = V3(...b), d = B.clone().sub(A), L = d.length(); return [new THREE.CylinderGeometry(r2, r, L, n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), c]; },
  disc: (x, y, z, r, l, c, n = 18, r2 = r) => [new THREE.CylinderGeometry(r2, r, l, n).rotateX(-Math.PI / 2).translate(x, y, z), c],
  ball: (x, y, z, rx, ry, rz, c, n = 14) => [new THREE.SphereGeometry(1, n, n * .7 | 0).scale(rx, ry, rz).translate(x, y, z), c],
  ring: (x, y, z, r, t, c, rx = 0) => [new THREE.TorusGeometry(r, t, 6, 22).applyMatrix4(Kit.m4(x, y, z, rx)), c],
  // smooth body part swept through rows of [y, z, half width, half height] in the plane x = const
  sweep(rows, c, x = 0, seg = 14, sub = 4) {
    const cr = (a, b, d, e, t) => .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t), R = [], n = rows.length, at = i => rows[clamp(i, 0, n - 1)];
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) R.push([0, 1, 2, 3].map(q => { const v = cr(at(i - 1)[q], at(i)[q], at(i + 1)[q], at(i + 2)[q], k / sub); return q > 1 ? Math.max(.004, v) : v; })); R.push(rows[n - 1]);
    const p = [], ix = []; R.forEach((r, i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], ty = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(ty, tz) || 1, ny = -tz / l, nz = ty / l; for (let j = 0; j < seg; j++) { const an = j / seg * Math.PI * 2, u = Math.cos(an) * r[2], v = Math.sin(an) * r[3]; p.push(x + u, r[0] + ny * v, r[1] + nz * v); if (i) { const o = (i - 1) * seg, k = (j + 1) % seg; ix.push(o + j, o + seg + j, o + k, o + k, o + seg + j, o + seg + k); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    // rows may run either way: make sure the skin faces outward
    const N = g.attributes.normal, m = (R.length >> 1) * seg; if (N.getX(m) < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(ix); g.computeVertexNormals(); } g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); return [g, c];
  },
  // flat panes for windows
  glass(quads) { const p = []; for (const q of quads) for (const i of [0, 1, 2, 0, 2, 3]) p.push(...q[i]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; },
  // Real bodywork is never flat: parts marked with sheet() are cut into small triangles, every point goes through `warp` (it changes p = [x, y, z]) and normals are smoothed over all edges flatter than `crease`
  sheet: p => [p[0], p[1], 1],
  form(g, warp, max = 0, crease = .7) {
    const a = (g.index ? g.toNonIndexed() : g).attributes.position.array, st = [], T = [], L = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]; for (let i = 0; i < a.length; i += 9) st.push([[a[i], a[i + 1], a[i + 2]], [a[i + 3], a[i + 4], a[i + 5]], [a[i + 6], a[i + 7], a[i + 8]]]);
    while (st.length) { const [A, B, C] = st.pop(), x = max && L(A, B) > max, y = max && L(B, C) > max, z = max && L(C, A) > max, n = x + y + z; if (!n) { T.push([A, B, C]); continue; } if (n === 3) { const m = mid(A, B), q = mid(B, C), r = mid(C, A); st.push([A, m, r], [m, B, q], [r, q, C], [m, q, r]); continue; } const [P, Q, R] = n === 1 ? (x ? [A, B, C] : y ? [B, C, A] : [C, A, B]) : (!x ? [B, C, A] : !y ? [C, A, B] : [A, B, C]), m = mid(P, Q); if (n === 1) st.push([P, m, R], [m, Q, R]); else { const q = mid(Q, R); st.push([m, Q, q], [P, m, q], [P, q, R]); } }
    const N = T.length, p = new Float32Array(N * 9), n = new Float32Array(N * 9), F = [], at = new Map(), u = V3(), v = V3(), cs = Math.cos(crease), key = (x, y, z) => Math.round(x * 5e3) + ',' + Math.round(y * 5e3) + ',' + Math.round(z * 5e3); T.forEach((t, i) => { for (let k = 0; k < 3; k++) { const q = t[k].slice(); if (warp) warp(q); p.set(q, i * 9 + k * 3); } const o = i * 9; u.set(p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]); v.set(p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]); const f = V3().crossVectors(u, v), l = f.length(); F.push([f, f.clone().divideScalar(l || 1)]); for (let k = 0; k < 3; k++) { const id = key(p[o + k * 3], p[o + k * 3 + 1], p[o + k * 3 + 2]); let e = at.get(id); if (!e) at.set(id, e = []); e.push(i); } });
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const o = i * 9 + k * 3; u.set(0, 0, 0); for (const j of at.get(key(p[o], p[o + 1], p[o + 2]))) if (F[i][1].dot(F[j][1]) > cs) u.add(F[j][0]); u.normalize(); n[o] = u.x; n[o + 1] = u.y; n[o + 2] = u.z; }
    const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return r;
  },
  bend: (parts, warp, max = .17) => Models.merge(parts.map(([g, c, cut]) => [Kit.form(g, warp, cut ? max : 0), c])),
  tyre(r, w, rim, thin) {
    const R = r * (thin ? .8 : .64), T = [[R, -w * .40], [r * .82, -w * .5], [r * .93, -w * .5], [r * .985, -w * .42], [r, -w * .3], [r, w * .3], [r * .985, w * .42], [r * .93, w * .5], [r * .82, w * .5], [R, w * .40]].map(p => new THREE.Vector2(p[0], p[1])), P = [[new THREE.LatheGeometry(T, 28).rotateZ(Math.PI / 2), '#1b1c1c']], C = (R2, l, c, n = 20) => P.push([new THREE.CylinderGeometry(R2, R2, l, n).rotateZ(Math.PI / 2), c]);
    if (thin) { for (const s of [-1, 1]) P.push([new THREE.TorusGeometry(R, .014, 5, 24).rotateY(Math.PI / 2).translate(s * w * .3, 0, 0), rim]); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; P.push(Kit.rod([0, 0, 0], [0, Math.cos(a) * R, Math.sin(a) * R], .014, rim, .01, 5)); } C(.045, w * 1.5, '#7c8284', 12); C(R * .5, .012, '#6d7273'); }
    else { C(R * 1.02, w * .62, '#2a2c2d'); C(R * .9, w * .74, rim); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; P.push([new THREE.CylinderGeometry(R * .17, R * .17, w * .78, 8).rotateZ(Math.PI / 2).translate(0, Math.cos(a) * R * .56, Math.sin(a) * R * .56), '#232526']); } C(R * .24, w * .9, '#8b9192', 12); } return Models.merge(P);
  },
};

// Each builder returns { body, glass, wheels: [{geo, p, turn}], ... } for one paint colour
const Garage = {
  cache: {}, ok: false,
  // the big shapes come quietly, after the lobby is there
  load() { return this.wait || (this.wait = Promise.all([Load.file('lib/rides.data.js', 1030, true), Load.file(Load.small ? 'lib/horse.small.js' : 'lib/horse.data.js', Load.small ? 524 : 680, true)]).then(async () => { const h = Load.D.horse, im = src => { const i = new Image(); i.src = src; return i.decode().then(() => i); }; [h.pic, h.nrm] = await Promise.all([im(h.pic), h.nrm && im(h.nrm)]); this.ok = true; }).catch(e => { this.wait = null; throw e; })); },
  // one shape out of lib/rides.data.js in three levels of detail: 11 bytes a point = place, direction, colour, shade
  shape(o, pal) {
    const u = raw64(o.d), d = new DataView(u.buffer), n = o.n, P = new Float32Array(n * 3), N = new Int8Array(n * 4), K = new Uint16Array(n * 3), C = pal.map(h => new THREE.Color(h)), I = new Uint16Array(raw64(o.i).buffer); for (let i = 0; i < n; i++) { const a = i * 11, c = C[u[a + 9]], s = (.3 + .7 * u[a + 10] / 255) * 65535; for (let e = 0; e < 3; e++) { P[i * 3 + e] = d.getInt16(a + e * 2, true) / 32767 * o.mx; N[i * 4 + e] = d.getInt8(a + 6 + e); } K[i * 3] = c.r * s; K[i * 3 + 1] = c.g * s; K[i * 3 + 2] = c.b * s; }
    const A = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(N, 4, true), color: new THREE.BufferAttribute(K, 3, true) }; let a = 0; return o.idx.map(l => { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new THREE.BufferAttribute(I.subarray(a, a + l), 1)); a += l; return g; });
  },
  real(k, c) { const o = Load.D.rides[k], pal = [c, ...o.pal.slice(1)], w = this.shape(o.wheel || Load.D.rides.jeep.wheel, o.wheel ? pal : [c, ...Load.D.rides.jeep.pal.slice(1)]), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.glass.map(q => q / 1000), 3)); g.computeVertexNormals(); return { body: this.shape(o.body, pal), glass: g, inner: k === 'car', wheels: [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([s, b]) => ({ geo: w, p: [s * o.wx, o.r, o.wz[b]], turn: !b, k: o.r / Load.D.rides.jeep.r, flip: s > 0 })) }; },
  jeep(c) { return this.real('jeep', c); },
  car(c) { return this.real('car', c); },
  get(k, c) { const id = k + c; return this.cache[id] || (this.cache[id] = this[k](VEHICLES[k].paint[c])); },
  mats() {
    return this.M || (this.M = { body: Worn.ride(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .1, envMapIntensity: .85 }), 'body'), inner: Worn.ride(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .1, envMapIntensity: .85, side: THREE.DoubleSide }), 'body'), wheel: Worn.ride(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 'wheel'), hide: Worn.ride(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0 }), 'hide'), burnt: new THREE.MeshStandardMaterial({ vertexColors: true, color: '#8c7566', roughness: 1, metalness: 0 }), glass: new THREE.MeshStandardMaterial({ color: '#8d958a', transparent: true, opacity: .34, roughness: .3, metalness: .2, side: THREE.DoubleSide, depthWrite: false }) });
  },
  // three wheels; the front one turns with its guard, the bar turns less
  cng(c) { const o = Load.D.rides.cng, pal = [c, ...o.pal.slice(1)], w = this.shape(o.wheel, pal), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.glass.map(q => q / 1000), 3)); g.computeVertexNormals(); return { body: this.shape(o.body, pal), glass: g, front: this.shape(o.front, pal), pivot: [0, 0, -1.18], bar: this.shape(o.bar, pal), wheels: [{ geo: w, p: [0, .25, -1.18], turn: 1 }, { geo: w, p: [-.555, .25, .82] }, { geo: w, p: [.555, .25, .82], flip: true }] }; },
  // the fork turns with the handlebar; its pivot is the steering head
  bike(c) { const o = Load.D.rides.bike, pal = [c, ...o.pal.slice(1)], g = this.shape(o.wheel, pal); return { body: this.shape(o.body, pal), front: this.shape(o.front, pal), pivot: [0, 0, -.44], wheels: [{ geo: g, p: [0, o.r, o.wz[0]], turn: 1 }, { geo: g, p: [0, o.r, o.wz[1]] }] }; },
  // the horse: one skin over `bones`, a coat colour laid over the picture
  horse(c) {
    const o = Load.D.horse; if (!this.H) {
      const u = raw64(o.d), d = new DataView(u.buffer), n = o.n, P = new Float32Array(n * 3), N = new Int8Array(n * 4), T = new Uint16Array(n * 2), B = new Uint8Array(n * 4), W = new Uint8Array(n * 4), I = new Uint16Array(raw64(o.i).buffer); for (let i = 0; i < n; i++) { const a = i * 27; for (let e = 0; e < 3; e++) { P[i * 3 + e] = d.getInt16(a + e * 2, true) / 32767 * 2.5; N[i * 4 + e] = d.getInt8(a + 6 + e); } T[i * 2] = d.getUint16(a + 9, true); T[i * 2 + 1] = d.getUint16(a + 11, true); for (let e = 0; e < 4; e++) { B[i * 4 + e] = u[a + 17 + e]; W[i * 4 + e] = u[a + 21 + e]; } }
      const tex = (src, rgb) => { const t = new THREE.Texture(); t.flipY = false; t.anisotropy = 4; if (rgb) t.colorSpace = THREE.SRGBColorSpace; t.image = src; t.needsUpdate = true; return t; }, m = new THREE.MeshStandardMaterial({ map: tex(o.pic, true), vertexColors: true, roughness: .92, metalness: 0, envMapIntensity: .8, alphaTest: .42, side: THREE.DoubleSide }); if (o.nrm) { m.normalMap = tex(o.nrm); m.normalScale.set(.8, -.8); }
      this.H = { u, n, I, mat: m, at: { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(N, 4, true), uv: new THREE.BufferAttribute(T, 2, true), skinIndex: new THREE.BufferAttribute(B, 4), skinWeight: new THREE.BufferAttribute(W, 4, true) } };
    }
    const { u, n, I, at, mat } = this.H, C = new Float32Array(n * 3), t = c; for (let i = 0; i < n; i++) { const a = i * 27, k = u[a + 13], s = .35 + .65 * u[a + 25] / 255; for (let e = 0; e < 3; e++) C[i * 3 + e] = (u[a + 14 + e] / 255) ** 2 * s * (k === 0 ? t[e] : k === 1 ? t[3 + e] : 1); } const col = new THREE.BufferAttribute(C, 3); let a = 0;
    let mt = mat; if (c[6]) mt = this.H.grey || (this.H.grey = (() => { const cv = document.createElement('canvas'), im = o.pic, w = cv.width = Math.min(1024, im.width), h = cv.height = w * im.height / im.width, x = cv.getContext('2d'); x.drawImage(im, 0, 0, w, h); const D = x.getImageData(0, 0, w, h), d = D.data; for (let i = 0; i < d.length; i += 4) { const l = d[i] * .5 + d[i + 1] * .4 + d[i + 2] * .1, k = 255 * Math.pow(l / 255, .72); d[i] = k; d[i + 1] = k * .985; d[i + 2] = k * .95; } x.putImageData(D, 0, 0); const m2 = mat.clone(), t2 = m2.map = new THREE.CanvasTexture(cv); t2.flipY = false; t2.anisotropy = 4; t2.colorSpace = THREE.SRGBColorSpace; return m2; })());
    return { skin: o.idx.map(l => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setAttribute('color', col); g.setIndex(new THREE.BufferAttribute(I.subarray(a, a + l), 1)); a += l; return g; }), mat: mt, bones: o.bones, wheels: [] };
  },
};

const _re = new THREE.Euler(0, 0, 0, 'YXZ'), near0 = (v, d) => v > d ? v - d : v < -d ? v + d : 0;
class Ride {
  constructor(game, k, x, z, yaw, c = 0) {
    const D = VEHICLES[k], A = Garage.get(k, c % D.paint.length), M = Garage.mats(), hide = D.horse ? M.hide : A.inner ? M.inner : M.body; this.g = game; this.k = k; this.D = D; this.pos = V3(x, 0, z); this.yaw = yaw; this.q = new THREE.Quaternion();
    Object.assign(this, { pitch: 0, roll: 0, lean: 0, vx: 0, vy: 0, vz: 0, u: 0, w: 0, st: 0, rate: 0, air: 0, hp: D.hp, dead: false, burn: 0, spin: 0, ph: rnd(6), sq: 0, off: rnd(40), foe: null, foeT: -99, jumpT: 0, seats: D.seats.map(() => null), inp: { t: 0, s: 0, b: false }, crashT: 0, hoof: 0 });
    const m = this.mesh = new THREE.Group(), add = (geo, mat, to = m) => { const o = new THREE.Mesh(geo[0] || geo, mat); if (geo[0]) o.L = geo; o.receiveShadow = true; to.add(o); return o; }, joint = (y, z, to, x = 0) => { const j = new THREE.Group(); j.position.set(x, y, z); to.add(j); return j; }; m.rotation.order = 'YXZ'; this.solid = []; if (A.body) this.solid.push(add(A.body, hide)); if (A.glass) { this.pane = add(A.glass, M.glass); this.pane.receiveShadow = false; }
    if (A.front) { this.fork = joint(0, A.pivot[2], m); const f = add(A.front, hide, this.fork); f.position.z = -A.pivot[2]; this.solid.push(f); }
    if (A.bar) { this.bar = joint(0, -.71, m); const f = add(A.bar, hide, this.bar); f.position.z = .71; this.solid.push(f); }
    this.wheels = A.wheels.map(w => { const j = joint(w.p[1], A.front && w.turn ? w.p[2] - A.pivot[2] : w.p[2], A.front && w.turn ? this.fork : m, w.p[0]); j.rotation.order = 'YXZ'; j.turn = !!w.turn && !A.front; j.r = w.p[1]; const o = add(w.geo, M.wheel, j); if (w.k) o.scale.setScalar(w.k); if (w.flip) o.rotation.y = Math.PI; this.solid.push(o); return j; });
    if (A.skin) this.rig(A, m);
    this.box = { x, z, y0: 0, y1: 0, yr: 0, ca: 1, sa: 0, hx: D.hx, hz: D.hz, R: (Math.hypot(D.hx, D.hz) + .3) ** 2, kind: D.horse ? 'flesh' : 'metal', v: this }; game.scene.add(m); this.settle(); this.place();
  }
  // one skinned mesh; legs are remembered as [shoulder, elbow, knee, hoof] with their lengths, to be bent backwards from where the hoof must be
  rig(A, m) {
    const B = this.bone = {}, L = A.bones.map(([n, p, x, y, z]) => { const b = B[n] = new THREE.Bone(), q = p < 0 ? [0, 0, 0, 0, 0] : A.bones[p]; b.position.set(x - q[2], y - q[3], z - q[4]); b.at = [x, y, z]; if (p >= 0) B[q[0]].add(b); return b; }), o = new THREE.SkinnedMesh(A.skin[0], A.mat); o.L = A.skin; o.receiveShadow = true; o.add(L[0]); m.add(o); o.updateMatrixWorld(true); o.bind(new THREE.Skeleton(L)); o.boundingSphere = new THREE.Sphere(V3(0, 1, 0), 2.4); this.solid.push(o); this.hips = B.hips.position.clone(); this.amp = 0; this.rock = 0; this.bob = 0;
    this.legs = ['FL', 'FR', 'HL', 'HR'].map((n, i) => { const J = [0, 1, 2, 3].map(k => B[n + k]), [, e, k, h] = J.map(b => b.at), an = (a, b) => Math.atan2(b[2] - a[2], a[1] - b[1]), le = (a, b) => Math.hypot(b[2] - a[2], a[1] - b[1]); return { J, e, h, a1: an(e, k), a2: an(k, h), l1: le(e, k), l2: le(k, h), s: i < 2 ? -1 : 1, f: 0, up: 0, z: 0 }; });
  }
  // gaits by speed: walk, trot, gallop. A hoof on the ground moves back exactly as fast as the horse goes forward
  trot(dt) {
    const B = this.bone, v = Math.abs(this.u), t = this.g.time + this.off, q = Math.min(1, dt * 8), tr = smooth(2, 3, v), ga = smooth(5.6, 7.4, v), turn = Math.min(1, Math.abs(this.rate) * .5), go = this.dead ? 0 : Math.min(1, v / .7 + turn * (1 - Math.min(1, v))), str = lerp(lerp(.75 + v * .5, 1.35 + v * .24, tr), 2.3 + v * .24, ga), duty = lerp(lerp(.63, .46, tr), .3, ga); this.amp = lerp(this.amp, go, q); const A = this.amp; if (!this.dead) this.ph = (this.ph + dt * (v / str + (v < .7 ? turn * .5 : 0)) * (this.u < 0 ? -1 : 1) + 10) % 1;
    const p = this.ph, W2 = Math.PI * 2, wave = (k, o) => Math.sin((p * k + o) * W2), fly = this.air > .12 ? 1 : 0; this.bob = A * lerp(lerp(.012 * wave(2, 0), .035 * wave(2, .1), tr), .06 * wave(1, .55), ga) - A * lerp(.03, .055, tr) + (this.dead ? 0 : (1 - A) * .004 * Math.sin(t * 1.4) - (1 - A) * .008); this.rock = A * ga * .075 * wave(1, .3) + fly * .06;
    B.hips.position.set(this.hips.x, this.hips.y, this.hips.z); B.hips.rotation.x = A * ga * .07 * wave(1, .05); B.trunk.rotation.x = -B.hips.rotation.x; B.hips.rotation.z = A * (1 - ga) * .022 * wave(1, 0); B.trunk.rotation.z = -B.hips.rotation.z;
    const W = [.25, .75, 0, .5], T = [0, .5, .5, 0], G = [.42, .56, 0, .13], S = Math.min(.92, str * duty), cr = Math.cos(this.rock), sr = Math.sin(this.rock); this.legs.forEach((L, i) => {
      const off = ga > .5 ? G[i] : tr > .5 ? T[i] : W[i], f = (p - off + 2) % 1, fr = i < 2; let z, y = 0; if (f < duty) z = (f / duty - .5) * S; else { const k = (f - duty) / (1 - duty), e = k * k * (3 - 2 * k); z = (.5 - e) * S; y = Math.sin(Math.PI * Math.pow(k, .8)) * lerp(lerp(.11, .2, tr), fr ? .34 : .26, ga); z += Math.sin(Math.PI * k) * .06 * ga * (fr ? -1 : 1); }
      z *= A; y *= A; if (fly) { z = fr ? .02 : .3; y = fr ? .5 : .3; } if (this.dead) { z = fr ? -.12 : .1; y = .12; } if (A < .1 && !this.dead && !fly && i === 3) { const r = smooth(.55, .8, Math.sin(t * .21)); y += .06 * r; z -= .05 * r; }
      const kq = Math.min(1, dt * lerp(12, 26, A)); L.z = lerp(L.z, z, kq); L.up = lerp(L.up, y, kq); const sw = clamp(L.z * (fr ? .42 : .16), -.24, .24); L.J[0].rotation.x = -sw * (fr ? 1 : 1); const o = L.J[0].at, dy = L.e[1] - o[1], dz = L.e[2] - o[2], c = Math.cos(-sw), s = Math.sin(-sw), ey = o[1] + dy * c - dz * s, ez = o[2] + dy * s + dz * c;
      const wy = L.h[1] + L.up - this.bob, wz = L.h[2] + L.z, ty = wy * cr + wz * sr, tz = -wy * sr + wz * cr, ry = ty - ey, rz = tz - ez, d = clamp(Math.hypot(ry, rz), .3, (L.l1 + L.l2) * .9985), ba = Math.atan2(rz, -ry), al = Math.acos(clamp((L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), -1, 1)), be = Math.acos(clamp((L.l2 * L.l2 + d * d - L.l1 * L.l1) / (2 * L.l2 * d), -1, 1)), a1 = ba + L.s * al, a2 = ba - L.s * be, r0 = -sw, r1 = L.a1 - a1; L.J[1].rotation.x = r1 - r0; L.J[2].rotation.x = L.a2 - a2 - r1;
    });
    const nod = A * lerp(lerp(.05 * wave(2, .15), .02 * wave(2, 0), tr), .085 * wave(1, .75), ga), gr = this.seats[0] || this.dead ? 0 : smooth(.2, .75, Math.sin(t * .13)) * (1 - A), nk = lerp(B.neck.rotation.x, this.dead ? .25 : -.14 * ga + nod - gr * 1.0 + (1 - A) * .025 * Math.sin(t * .7), Math.min(1, dt * (gr || A < .2 ? 2.5 : 14))); B.neck.rotation.x = nk; B.head.rotation.x = -nk * (gr > .1 ? .05 : .55) - .1 * ga + (1 - A) * .03 * Math.sin(t * .53); B.neck.rotation.y = lerp(B.neck.rotation.y, -this.st * .24 + (1 - A) * (1 - gr) * .13 * Math.sin(t * .37), q); B.head.rotation.y = B.neck.rotation.y * .5;
    const tl = this.dead ? 0 : .10 * tr + .42 * ga, sw2 = smooth(.75, 1, Math.sin(t * .9)) * (1 - ga); B.tail0.rotation.x = -tl + .03 * wave(1, 0) * A; B.tail1.rotation.x = -tl * .7 + .05 * wave(1, .2) * A; B.tail2.rotation.x = tl * .2 + .08 * wave(1, .4) * A; B.tail3.rotation.x = tl * .5 + .1 * wave(1, .6) * A; ['tail0', 'tail1', 'tail2', 'tail3'].forEach((n, i) => { B[n].rotation.z = Math.sin(t * (1.3 + sw2 * 3) - i * .6) * (.03 + .16 * sw2) * (1 + i * .4) + A * (1 - ga) * .03 * wave(1, -i * .1); });
  }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get full() { return !this.seats.includes(null); }
  // world position of a point given in ride coordinates
  at(p, o = V3()) { return o.set(p[0], p[1], p[2]).applyQuaternion(this.q).add(this.mesh.position); }
  feel(x, z) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), P = this.pos; return Math.max(Col.ground(P.x + x * c + z * s, P.z - x * s + z * c, P.y + .15), P.y - 1.4); }
  stand() { const D = this.D, a = -D.wb / 2, b = D.wb / 2; let F, B, L, R; if (D.tw) { const p = this.feel(-D.tw, a), q = this.feel(D.tw, a), r = this.feel(-D.tw, b), s = this.feel(D.tw, b); F = (p + q) / 2; B = (r + s) / 2; L = (p + r) / 2; R = (q + s) / 2; } else { F = this.feel(0, a); B = this.feel(0, b); L = R = 0; } return [(F + B) / 2, clamp(Math.atan2(F - B, D.wb), -.9, .9), D.tw ? clamp(Math.atan2(R - L, D.tw * 2), -.6, .6) : 0]; }
  settle() { this.pos.y = Col.ground(this.pos.x, this.pos.z, groundH(this.pos.x, this.pos.z) + .3); const [y, p, r] = this.stand(); this.pos.y = y; this.pitch = p; this.roll = r; this.vx = this.vy = this.vz = 0; }

  step(dt) {
    const me = this.seats[0], v = this.speed; if (this.crashT > 0) this.crashT -= dt; if (!me && v < .25 && this.air <= 0 || this.dead && v < .3 && this.air <= 0) { this.vx = this.vz = this.u = this.w = this.rate = 0; this.st = lerp(this.st, 0, Math.min(1, dt * 4)); return; }
    if (!me || !me.alive || this.dead) { this.inp.t = this.inp.s = 0; this.inp.b = true; } this.road = roadDist(this.pos.x, this.pos.z) < .6 || this.pos.y > groundH(this.pos.x, this.pos.z) + .25; const n = clamp(Math.ceil(v * dt / .4), 1, 6), u0 = this.u; for (let i = 0; i < n; i++) this.sub(dt / n); this.sq = lerp(this.sq, clamp((this.u - u0) / dt * .0045, -.05, .05), Math.min(1, dt * 6)); this.spin += this.u * dt;
  }
  sub(h) {
    const D = this.D, P = this.pos, I = this.inp, s = Math.sin(this.yaw), c = Math.cos(this.yaw), live = !this.dead && !!this.seats[0], wet = P.y < -.4; let u = -this.vx * s - this.vz * c, w = this.vx * c - this.vz * s;
    if (this.air < .12) {
      const top = D.top * (this.road ? 1 : D.off) * (wet ? .34 : 1), t = I.t, k = Math.abs(u);
      if (t > 0) u += (u < -.5 ? D.brk : D.acc * t * clamp(1.08 - u / top, -1, 1) * (this.road ? 1 : .55 + D.off * .45)) * h; else if (t < 0) u -= (u > .5 ? D.brk : D.acc * .6 * clamp(1 + u / (top * .34), 0, 1)) * h; else u = near0(u, (live ? 1.4 + k * .08 : 6) * h); if (u > top) u = Math.max(top, u - 8 * h); if (I.b && !D.horse) u = near0(u, 7.5 * h); if (k > .8 || t) u -= 12 * Math.sin(this.pitch) * h;
      this.st += clamp(I.s - this.st, -h * 5.5, h * 5.5); const g = D.grip * (I.b && !D.horse ? .2 : 1) * (this.road ? 1 : .72); this.rate = D.horse ? -this.st * 2.7 / (1 + k * .1) : clamp(-u * Math.tan(this.st * D.steer / (1 + k * .075)) / D.wb, -D.hold / Math.max(k, 1), D.hold / Math.max(k, 1)) * (I.b && k > 5 ? 1.5 : 1); this.yaw += this.rate * h; w *= Math.exp(-g * h);
    }
    this.vx = -s * u + c * w; this.vz = -c * u - s * w; this.u = u; this.w = w; P.x += this.vx * h; P.z += this.vz * h; this.bump();
    const [y, p, r] = this.stand(), was = this.air <= 0; this.vy -= 22 * h; const ny = P.y + this.vy * h;
    if (ny <= y + (was ? .16 : 0)) { if (!was && this.vy < -9 && !this.dead) { this.g.rides.harm(this, (-this.vy - 9) * 26, null); Sound.crash(P, .5); } P.y = ny + (y - ny) * Math.min(1, h * 22); if (y - P.y > .3) P.y = y - .3; this.vy = clamp(this.u * Math.sin(p), -14, 9); if (this.jumpT > 0) { this.jumpT = 0; this.vy = 8.2; this.air = .2; } else this.air = 0; } else { P.y = ny; this.air += h; }
    const q = Math.min(1, h * (this.air > 0 ? 1.2 : 13)); this.pitch = lerp(this.pitch, this.air > 0 ? clamp(this.vy * .03, -.4, .3) : p, q); this.roll = lerp(this.roll, this.air > 0 ? 0 : r, q); this.lean = lerp(this.lean, D.horse ? clamp(this.rate * Math.abs(this.u) * .02, -.14, .14) : D.tw ? clamp(-this.rate * this.u * .0065, -.09, .09) : clamp(this.rate * this.u * .075, -.62, .62), Math.min(1, h * 7));
  }
  // solid world: circles along the length keep the ride out of walls and trees
  bump() {
    const D = this.D, P = this.pos, q = Ride.q, v = this.speed; let hit = 0, nx = 0, nz = 0;
    if (v > 5 && Col.walls.length) for (const w of new Set(Col.walls.filter(w => w.own && Math.abs(w.y - P.y) < 2.4 && Math.hypot(w.x - P.x, w.z - P.z) < D.hz + 1).map(w => w.own))) { this.g.fx.hurtWall(w, v * 34 * D.mass); this.vx *= .72; this.vz *= .72; }
    for (const z of D.c) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), ox = P.x + z * s, oz = P.z + z * c; q.x = ox; q.z = oz; q.y = P.y - z * Math.sin(this.pitch) + .1; Col.resolve(q, D.r, D.hy); const dx = q.x - ox, dz = q.z - oz, d = Math.hypot(dx, dz); if (d < 1e-4) continue; P.x += dx; P.z += dz; this.yaw += clamp((z * c * dx - z * s * dz) * .16, -.05, .05); const vn = (this.vx * dx + this.vz * dz) / d; if (vn < 0) { this.vx -= vn * dx / d * 1.18; this.vz -= vn * dz / d * 1.18; if (-vn > hit) { hit = -vn; nx = dx / d; nz = dz / d; } } }
    if (hit > 5.5 && this.crashT <= 0 && !this.dead) { this.crashT = .35; this.crash(hit, P.x - nx * D.hz * .8, P.z - nz * D.hz * .8); }
  }
  crash(k, x, z) { const G = this.g, R = G.rides; Sound.crash(this.pos, Math.min(1, k / 16)); if (this.pos.distanceTo(G.camera.position) < 90) for (let i = 0; i < 4; i++) G.fx.puff(x, this.pos.y + .7, z, { c: i % 2 ? '#ffd28a' : '#8f7656', s: i % 2 ? .07 : .3, g: 2, t: .5, v: 5, add: !!(i % 2), o: .8, w: -8 }); if (this.seats.includes(G.view)) G.quake = Math.max(G.quake || 0, Math.min(.8, k / 20)); R.harm(this, (k - 5.5) * (this.D.horse ? 7 : 17), null); const hurt = (k - (this.D.open ? 9 : 12)) * (this.D.open ? 5 : 3.5) * (this.seats[0] && this.seats[0].brain ? .4 : 1); if (hurt > 1) for (const a of this.seats.slice()) if (a) a.hurt(hurt, null, false, 'Crash'); }

  // put the mesh, the collision box and everyone on board where the ride is now
  place() {
    const P = this.pos, D = this.D, B = this.box, o = this.mesh; const bob = this.legs && !this.dead ? this.bob : 0;
    _re.set(this.pitch + this.sq + (this.legs && !this.dead ? this.rock : 0), this.yaw, this.roll + this.lean); this.q.setFromEuler(_re); if (this.fall !== undefined) { this.fall = Math.min(1, this.fall + .03); this.q.multiply(Ride.fq.setFromAxisAngle(Ride.ax, this.fall * 1.45)); } o.quaternion.copy(this.q); o.position.set(P.x, P.y + bob + (this.fall || 0) * .24, P.z); B.x = P.x; B.z = P.z; B.y0 = P.y + .1; B.y1 = P.y + (this.fall ? .5 : D.hy); B.yr = P.y + (this.fall ? .5 : D.by); B.ca = Math.cos(this.yaw); B.sa = Math.sin(this.yaw);
    for (const a of this.seats) if (a) { this.at(D.seats[a.seat].p, a.pos); a.pos.y -= .5; a.speed = Math.abs(this.u); a.vx = a.vz = a.vy = 0; }
  }
  animate(dt) {
    const st = this.st * this.D.steer / (1 + Math.abs(this.u) * .04); for (const w of this.wheels) { w.rotation.x = -this.spin / w.r; if (w.turn) w.rotation.y = -st; } if (this.fork) this.fork.rotation.y = -st; if (this.bar) this.bar.rotation.y = -this.st * .4;
    if (this.legs) this.trot(Math.min(dt, .05));
  }
  // detail by distance: shadows close by, glass and wheels dropped far away
  lod(cam, zoom) { const T = game.tier, d = this.mesh.position.distanceTo(cam) / zoom, v = d < [430, 330, 240][T], s = d < [55, 32, 22][T]; this.mesh.visible = v; if (this.pane) this.pane.visible = d < 140; const l = d < [26, 20, 11][T] ? 0 : d < [90, 70, 48][T] ? 1 : 2; if (l !== this.lv) { this.lv = l; for (const o of this.solid) if (o.L) o.geometry = o.L[l]; } if (this.shade !== s) { this.shade = s; for (const o of this.solid) o.castShadow = s; } return d; }
}
Ride.q = { x: 0, y: 0, z: 0 }; Ride.grip = (v, g) => { const a = v.fork.rotation.y, z0 = v.fork.position.z, c = Math.cos(a), s = Math.sin(a), z = g[2] - z0; return [g[0] * c + z * s, g[1], z0 + z * c - g[0] * s]; }; Ride.fq = new THREE.Quaternion(); Ride.ax = new THREE.Vector3(0, 0, 1);

class Rides {
  constructor(game) { this.g = game; this.list = []; }
  clear() { for (const v of this.list) { this.g.scene.remove(v.mesh); for (const o of v.solid) if (o.skeleton) o.skeleton.dispose(); } this.list = []; Col.movers.length = 0; Col.skip = null; this.snd = null; }
  add(k, x, z, yaw, c) { const v = new Ride(this.g, k, x, z, yaw, c ?? Math.random() * 9 | 0); this.list.push(v); Col.movers.push(v.box); return v; }
  // fill part of the parking spots so every match differs
  spawn() { this.clear(); const L = this.g.world.parks.slice().sort(() => Math.random() - .5), n = { road: 0, stable: 0 }; for (const s of L) { const t = s.kinds.length === 1 ? 'stable' : 'road'; if (n[t] >= CFG.RIDES[t]) continue; n[t]++; if (Garage.ok) this.add(pick(s.kinds), s.x, s.z, s.yaw + (Math.random() < .5 ? Math.PI : 0)); } }

  // ---- seats
  gap(v, p) { const B = v.box, dx = p.x - B.x, dz = p.z - B.z; if (Math.abs(p.y - v.pos.y) > 2.2) return 99; return Math.hypot(Math.max(0, Math.abs(dx * B.ca - dz * B.sa) - B.hx), Math.max(0, Math.abs(dx * B.sa + dz * B.ca) - B.hz)); }
  open(a, v) { return !v.dead && v.seats.every(o => !o || o.squad === a.squad) && (!v.full || a.isPlayer && v.seats.some(o => o && o.brain)); }
  near(a, r = 2.3) { let b = null, d = r; for (const v of this.list) { if (Math.abs(v.pos.x - a.pos.x) > 6 || Math.abs(v.pos.z - a.pos.z) > 6) continue; const g = this.gap(v, a.pos); if (g < d && v.speed < 9 && this.open(a, v)) { d = g; b = v; } } return b; }
  enter(a, v, i = v.seats.indexOf(null)) {
    if (!a.fit || !this.open(a, v)) return false; const S = v.seats; if (a.isPlayer && S[0]) { const f = S.indexOf(null); if (f > 0) { this.sit(S[0], v, f); S[0] = null; i = 0; } } if (i < 0) return false;
    a.use = null; a.rel = 0; a.rest(); a.mv.x = a.mv.z = 0; this.sit(a, v, i); a.state = 'veh'; a.yaw = v.yaw; a.pitch = -.12; a.grounded = true; v.place(); if (a.isPlayer) { this.hint = this.g.time + 9; this.g.camY = undefined; } Sound.door(v.pos, v.k, a.isPlayer); return true;
  }
  sit(a, v, i) { const o = v.seats.indexOf(a); if (o >= 0) v.seats[o] = null; v.seats[i] = a; a.veh = v; a.seat = i; if (!i) { a.use = null; a.rel = 0; a.ads = false; } }
  // next seat; swaps with a bot squadmate when it is taken
  shift(a, to) { const v = a.veh, n = v.seats.length; if (n < 2) return; const i = to ?? (a.seat + 1) % n, o = v.seats[i], from = a.seat; if (o === a || o && !o.brain) return; v.seats[from] = null; if (o) { v.seats[i] = null; this.sit(o, v, from); } this.sit(a, v, i); v.place(); if (a.isPlayer) { Sound.click(); this.hint = this.g.time + 6; } }
  leave(a, thrown) {
    const v = a.veh; if (!v) return; const S = v.D.seats[a.seat].p, B = v.box, sp = v.speed, q = { x: 0, y: 0, z: 0 }; v.seats[a.seat] = null; a.veh = null; a.seat = 0; a.state = 'ground'; a.use = null; a.rel = 0; a.ads = false; const side = S[0] < -.05 ? -1 : 1, out = v.D.hx + .6, spots = [[side * out, S[2]], [-side * out, S[2]], [side * out, S[2] - 1.2], [0, v.D.hz + .7], [0, -v.D.hz - .7]]; let ok = false; Col.skip = B;
    for (const [x, z] of spots) { q.x = v.pos.x + x * B.ca + z * B.sa; q.z = v.pos.z - x * B.sa + z * B.ca; q.y = Col.ground(q.x, q.z, v.pos.y + .7); if (Math.abs(q.y - v.pos.y) > 1.7) continue; const x0 = q.x, z0 = q.z, dx = q.x - v.pos.x, dz = q.z - v.pos.z, d = Math.hypot(dx, dz); Col.resolve(q, CFG.RADIUS, 1.7); if (Math.hypot(q.x - x0, q.z - z0) > .3 || Col.ray(v.pos.x, v.pos.y + 1.1, v.pos.z, dx / d, 0, dz / d, d)) continue; ok = true; break; }
    Col.skip = null; if (!ok) { q.x = v.pos.x; q.z = v.pos.z; q.y = v.box.y1; } a.pos.set(q.x, q.y, q.z); a.vx = v.vx * .45; a.vz = v.vz * .45; a.vy = 0; a.grounded = true; a.speed = 0; a.pitch = clamp(a.pitch, -.3, .3); if (!v.seats[0]) { v.inp.t = v.inp.s = 0; v.inp.b = true; }
    if (!thrown) { Sound.door(v.pos, v.k, a.isPlayer); if (sp > 7) a.hurt((sp - 7) * 7, null, false, 'Fall'); }
  }

  // ---- damage
  // damage from a soldier: shots, blasts. Nobody can wreck a ride their own squad sits in.
  shot(v, d, from) { if (v.dead || from && v.seats.some(o => o && o.squad === from.squad)) return false; this.harm(v, d, from); return true; }
  harm(v, d, from) { if (v.dead || d <= 0) return; if (from) { v.foe = from; v.foeT = this.g.time; for (const a of v.seats) if (a && a.brain) a.brain.onHurt(from); } v.hp -= d; if (v.hp <= 0) this.wreck(v); else if (!v.D.horse && v.hp < v.D.hp * .13 && !v.fire) { v.fire = true; if (v.seats.includes(this.g.player)) this.g.ui.alert('The engine is on fire. Get out!', 3); } }
  wreck(v) {
    const G = this.g, own = v.foe && G.time - v.foeT < 25 ? v.foe : null; v.dead = true; v.hp = 0; v.fire = false; for (const a of v.seats.slice()) if (a) this.leave(a, true); v.inp.t = v.inp.s = 0; v.inp.b = true;
    if (v.D.horse) { v.fall = 0; v.gone = G.time + 14; Sound.neigh(v.pos); return; }
    v.burn = 16; for (const o of v.solid) o.material = Garage.mats().burnt; if (v.pane) { v.mesh.remove(v.pane); v.pane = null; } v.vy = 5; v.air = .2; G.fx.boom(V3(v.pos.x, v.pos.y + .5, v.pos.z), own, 'Explosion');
  }
  blast(p, pow, own) { for (const v of this.list) { if (v.dead) continue; const d = v.pos.distanceTo(p); if (d < 7.5) { this.shot(v, pow * (1 - d / 8), own); const k = (1 - d / 8) * 5 / v.D.mass; v.vx += (v.pos.x - p.x) / (d + 1) * k; v.vz += (v.pos.z - p.z) / (d + 1) * k; } } }
  // a moving ride knocks people over
  ram(v) {
    const G = this.g, B = v.box, sp = v.speed, own = v.seats[0]; if (sp < 4 || G.phase !== 'play') return; for (const a of G.actors) {
      if (!a.alive || a.veh || (a.state !== 'ground' && a.state !== 'knocked') || (a.ramT || 0) > G.time) continue; const dx = a.pos.x - B.x, dz = a.pos.z - B.z; if (dx * dx + dz * dz > B.R + 3 || a.pos.y > B.y1 - .2 || a.pos.y < v.pos.y - 1.6) continue; const x = dx * B.ca - dz * B.sa, z = dx * B.sa + dz * B.ca; if (Math.abs(x) > B.hx + .36 || Math.abs(z) > B.hz + .36) continue; if ((v.vx * dx + v.vz * dz) < 0) continue;
      a.ramT = G.time + .8; if (own && own.squad === a.squad) continue; const k = v.D.ram, s = x < 0 ? -1 : 1; a.vx = v.vx * .9 + B.ca * s * 4; a.vz = v.vz * .9 - B.sa * s * 4; a.vy = 4.5; a.grounded = false; G.hit(own, a, (sp - 3) * 11 * k, false, v.D.name, V3(a.pos.x, a.pos.y + 1.1, a.pos.z)); if (a.brain && own) a.brain.onHurt(own); Sound.crash(a.pos, .35); v.vx *= .9; v.vz *= .9;
    }
  }
  clash(v, o) {
    const s = v.speed; for (const z of v.D.c) for (const y of o.D.c) { const ax = v.pos.x + z * v.box.sa, az = v.pos.z + z * v.box.ca, bx = o.pos.x + y * o.box.sa, bz = o.pos.z + y * o.box.ca, dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz) || .01, m = v.D.r + o.D.r; if (d >= m) continue; const nx = dx / d, nz = dz / d, M = v.D.mass + o.D.mass, a = o.D.mass / M, b = 1 - a, e = m - d; v.pos.x += nx * e * a; v.pos.z += nz * e * a; o.pos.x -= nx * e * b; o.pos.z -= nz * e * b; const r = (v.vx - o.vx) * nx + (v.vz - o.vz) * nz; if (r < 0) { v.vx -= r * nx * a * 1.2; v.vz -= r * nz * a * 1.2; o.vx += r * nx * b * 1.2; o.vz += r * nz * b * 1.2; if (r < -5.5 && v.crashT <= 0) { v.crashT = .35; const f = v.seats[0]; v.crash(-r, (ax + bx) / 2, (az + bz) / 2); this.harm(o, (-r - 5) * 16, f && !o.seats.some(q => q && q.squad === f.squad) ? f : null); } } }
  }

  update(dt) {
    const G = this.g, M = Col.movers, cam = G.camera.position, L = this.list; Col.movers = Rides.none; const yaw = L.map(v => v.yaw);
    for (const v of L) v.step(dt); for (const v of L) if (v.speed > .5) for (const o of L) if (o !== v && Math.abs(o.pos.x - v.pos.x) < 5 && Math.abs(o.pos.z - v.pos.z) < 5 && Math.abs(o.pos.y - v.pos.y) < 2) this.clash(v, o);
    Col.movers = M; let loud = 0, S = null; const e = Sound.ears;
    for (let i = L.length - 1; i >= 0; i--) {
      const v = L[i], D = v.D, turn = v.yaw - yaw[i], idle = Math.abs(v.u); v.place(); for (const a of v.seats) if (a) { a.yaw += turn; if (!a.seat && a.isPlayer) { if (G.time - (G.lookT || 0) > 1.1 && idle > 2.5 && v.u > 0) { a.yaw += angDiff(v.yaw, a.yaw) * Math.min(1, dt * 2.6); a.pitch = lerp(a.pitch, -.14, Math.min(1, dt * 1.6)); } } }
      this.ram(v); if (v.fire) { this.harm(v, D.hp * .03 * dt, null); } if (v.gone && G.time > v.gone) { G.scene.remove(v.mesh); M.splice(M.indexOf(v.box), 1); L.splice(i, 1); continue; }
      const d = v.lod(cam, G.zoom || 1); if (d < 430) v.animate(dt); if (d < 170) this.dust(v, dt, d);
      if (v.seats[0] && !D.horse) { const q = Math.hypot(v.pos.x - e.x, v.pos.z - e.z), k = (q < 8 ? 1 : 26 / (18 + q)) * (q < 170 ? 1 : 0) * D.loud; if (k > loud) { loud = k; S = v; } }
      if (D.horse && !v.dead && idle > .6 && v.air <= 0 && (v.hoof += idle * dt) > (idle > 7 ? 1.7 : 1.15)) { v.hoof = 0; Sound.hooves(v.pos, v.seats.includes(G.view), idle); }
    }
    if (S) { const r = Math.min(1, Math.abs(S.u) / S.D.top), g = Math.min(3, r * 4 | 0), a = Math.atan2(-(S.pos.x - e.x), -(S.pos.z - e.z)) - e.yaw, on = S.seats.includes(G.view); this.snd = { v: loud * (.055 + .05 * Math.abs(S.inp.t)), skid: Math.abs(S.w) > 3.2 && S.air <= 0 && S.road ? Math.min(.09, Math.abs(S.w) * .014) * loud : 0 }; Sound.engine(S.D.pitch * (.55 + .16 * g + .55 * (r * 4 - g) + .12 * Math.abs(S.inp.t)), on ? 0 : clamp(-Math.sin(a), -1, 1) * .8, S.k === 'cng'); } else this.snd = null;
  }
  dust(v, dt, d) {
    const fx = this.g.fx, P = v.pos, B = v.box, s = Math.abs(v.u), back = v.D.hz * .8, x = P.x + back * B.sa, z = P.z + back * B.ca; v.puff = (v.puff || 0) - dt; if (v.puff > 0) return; v.puff = .09;
    if (v.burn > 0) { v.burn -= .09; fx.puff(P.x + rnd(-.6, .6), P.y + .8, P.z + rnd(-.6, .6), { c: '#26221f', s: .7, g: 3, t: 1.6, v: .6, vy: 1.6, w: .5, o: .55 }); if (v.burn > 6) fx.puff(P.x + rnd(-.7, .7), P.y + .7, P.z + rnd(-.7, .7), { c: '#ff8a2c', s: .5, g: .8, t: .4, v: 1, vy: 1.4, add: true, o: .8 }); return; } if (v.dead) return;
    if (v.fire) { const h = v.at([rnd(-.4, .4), .9, -v.D.hz * .7]); fx.puff(h.x, h.y, h.z, { c: '#ff8a2c', s: .4, g: .9, t: .35, v: 1, vy: 1.6, add: true, o: .9 }); fx.puff(h.x, h.y + .3, h.z, { c: '#2a2623', s: .5, g: 3, t: 1.2, v: .6, vy: 1.8, w: .4, o: .5 }); } else if (!v.D.horse && v.hp < v.D.hp * .4) { const h = v.at([0, .95, -v.D.hz * .7]); fx.puff(h.x, h.y, h.z, { c: '#5b5650', s: .3, g: 3, t: 1, v: .4, vy: 1.3, w: .3, o: .4 }); }
    if (v.air > 0 || s < 4 || d > 110) return; if (P.y < -.2) fx.puff(x, .1, z, { c: '#dfeceb', s: .5, g: 2.4, t: .6, v: 2.2, vy: 1.6, o: .5, w: -4 }); else if (!v.road || Math.abs(v.w) > 4) fx.puff(x + rnd(-.6, .6), P.y + .15, z + rnd(-.6, .6), { c: v.road ? '#d7d3ca' : '#b59a72', s: .45, g: 3, t: .9, v: .8, vy: .5, o: Math.min(.42, s * .028), w: .1 });
  }
}
Rides.none = [];
