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
  cache: {},
  get(k, c) { const id = k + c; return this.cache[id] || (this.cache[id] = this[k](VEHICLES[k].paint[c])); },
  mats() {
    return this.M || (this.M = { body: Worn.ride(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .1, envMapIntensity: .85 }), 'body'), wheel: Worn.ride(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 'wheel'), hide: Worn.ride(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0 }), 'hide'), burnt: new THREE.MeshStandardMaterial({ vertexColors: true, color: '#3b332d', roughness: 1, metalness: 0 }), glass: new THREE.MeshStandardMaterial({ color: '#8d958a', transparent: true, opacity: .34, roughness: .3, metalness: .2, side: THREE.DoubleSide, depthWrite: false }) });
  },
  jeep(c) {
    const { box, prof, soft, rod, disc, ring, tyre } = Kit, D = '#23272a', K = '#3a3f41', L = '#403c36', S = '#85898a', P = [];
    P.push(box(0, .44, .05, .9, .16, 3.7, D), box(0, .53, .62, 1.5, .07, 2.55, K)); P.push(Kit.sheet(prof([[-.68, .5], [-1.93, .5], [-1.95, .98], [-1.8, 1.06], [-.68, 1.13]], 1.2, c, 0, .05))); P.push(soft(0, 1.0, -.64, 1.56, .3, .2, c)); P.push(box(0, 1.105, -1.25, .5, .02, .8, c));
    for (const s of [-1, 1]) {
      P.push(Kit.sheet(prof([[-.55, .52], ['a', -1.25, .42, .5, .25, Math.PI - .1], [-1.98, .5], [-2.0, .9], [-1.8, .97], [-.7, .97], [-.52, .8]], .36, c, s * .74, .045))); P.push(Kit.sheet(prof([[1.88, .46], ['a', 1.2, .42, .5, 0, Math.PI], [-.56, .46], [-.56, .98], [-.42, .98], [-.3, .74], [.36, .74], [.48, 1.04], [1.86, 1.06]], .08, c, s * .78, .02))); P.push(Kit.sheet(prof([[1.88, .84], ['a', 1.2, .42, .5, .95, Math.PI - .95], [.62, .84], [.72, .97], [1.88, .97]], .3, c, s * .84, .045)));
      P.push(disc(s * .4, .84, -1.95, .115, .1, S), disc(s * .4, .84, -2.0, .095, .03, '#b3aa84'), disc(s * .68, .8, -1.99, .04, .05, '#e08a2a'), soft(s * .66, .82, 1.92, .1, .16, .04, '#b8281c')); P.push(rod([s * .72, 1.1, -.6], [s * .66, 1.68, -.4], .028, D), rod([s * .72, .95, .56], [s * .68, 1.76, .6], .034, D), rod([s * .7, .95, 1.74], [s * .64, 1.74, 1.55], .034, D), rod([s * .68, 1.76, .6], [s * .64, 1.74, 1.55], .03, D), rod([s * .66, 1.68, -.4], [s * .68, 1.76, .6], .026, D), rod([s * .9, .66, -.4], [s * .9, .66, .55], .035, D)); P.push(rod([s * .8, 1.1, -.5], [s * .98, 1.18, -.52], .014, D), soft(s * 1.0, 1.22, -.52, .05, .15, .18, D));
      P.push(soft(s * .37, .64, .24, .5, .16, .52, L), soft(s * .37, .94, .52, .48, .56, .12, L, .035, .14)); P.push(soft(s * .37, .64, 1.22, .54, .16, .48, L), soft(s * .37, .94, 1.52, .54, .52, .11, L, .035, .12));
    }
    for (const y of [1.12, 1.68]) P.push(rod([-.7, y, y > 1.2 ? -.4 : -.6], [.7, y, y > 1.2 ? -.4 : -.6], .028, D)); P.push(rod([-.68, 1.76, .6], [.68, 1.76, .6], .034, D), rod([-.64, 1.74, 1.55], [.64, 1.74, 1.55], .034, D)); for (let i = -3; i <= 3; i++) P.push(box(i * .085, .82, -1.965, .04, .24, .02, D));
    P.push(soft(0, .56, -2.08, 1.62, .15, .14, D), soft(0, .54, 2.0, 1.5, .14, .12, D), soft(0, .8, 1.86, 1.52, .54, .07, c), box(0, 1.02, -.46, 1.36, .2, .1, D), rod([-.62, .62, -2.12], [-.62, .95, -2.1], .022, D), rod([.62, .62, -2.12], [.62, .95, -2.1], .022, D), rod([-.62, .95, -2.1], [.62, .95, -2.1], .022, D)); P.push(ring(.37, 1.06, -.24, .17, .017, D, -.5), rod([.37, 1.05, -.24], [.37, .92, -.46], .018, D)); for (const s of [-1, 1]) { P.push(box(s * .52, 1.097, -1.28, .01, .012, 1.12, '#15181a', -.064), box(s * .822, .7, -.52, .006, .4, .014, D), box(s * .822, .64, .44, .006, .3, .014, D), box(s * .83, .92, .78, .02, .05, .1, K), box(s * .83, .62, .78, .02, .05, .1, K), box(s * .79, .34, 1.68, .24, .26, .015, D), rod([s * .4, .5, -2.1], [s * .4, .5, -2.22], .025, K), ring(s * .4, .5, -2.24, .04, .012, K), ring(s * .4, .84, -2.0, .105, .014, D)); for (let i = 0; i < 5; i++) P.push(box(s * .995, .955, .74 + i * .22, .012, .02, .02, S)); }
    P.push(rod([-.85, .9, -.2], [-.85, .86, 1.2], .018, '#6b5030'), soft(-.86, .86, 1.36, .03, .2, .28, '#4b4d48', .01), box(0, 1.0, -2.0, .5, .1, .012, '#c9b46a'), rod([-.3, 1.79, .62], [.3, 1.79, .62], .07, '#6f6a4c', .07, 10), rod([-.42, 1.79, .62], [-.3, 1.79, .62], .05, '#5a5540'), rod([.42, 1.79, .62], [.3, 1.79, .62], .05, '#5a5540'), soft(.36, .8, 1.98, .26, .34, .13, '#4e5a38'), box(.36, .99, 1.98, .1, .05, .04, D));
    P.push(soft(-.5, .92, 2.0, .3, .4, .14, '#6d3a2a'), rod([.7, 1.0, 1.8], [.74, 2.3, 1.95], .007, D, .004, 5));
    const body = THREE.mergeGeometries([Kit.bend(P, p => { const f = clamp((-p[2] - .5) / 1.6, 0, 1), k = p[0] / .9; p[0] *= 1 - .07 * f * f; p[1] += .022 * (1 - k * k) * smooth(.8, 1, p[1]) * smooth(1.4, 1.1, p[1]); if (p[2] < -1.7) p[2] += .07 * k * k * smooth(-1.7, -2, p[2]); }), tyre(.36, .22, K).rotateY(Math.PI / 2).translate(.12, .95, 2.02)]), g = tyre(.4, .25, S), W = (x, z, turn) => ({ geo: g, p: [x, .4, z], turn });
    return { body, glass: Kit.glass([[[-.68, 1.12, -.6], [.68, 1.12, -.6], [.64, 1.67, -.41], [-.64, 1.67, -.41]]]), wheels: [W(-.76, -1.25, 1), W(.76, -1.25, 1), W(-.76, 1.2), W(.76, 1.2)] };
  },
  car(c) {
    const { box, prof, soft, rod, ring, tyre } = Kit, D = '#1d2123', S = '#c9cfcf', P = [], r = .33;
    P.push(Kit.sheet(prof([[2.02, .36], [1.7, .28], ['a', 1.27, .33, .42, -.1, Math.PI + .1], [-.86, .27], ['a', -1.28, .33, .42, -.1, Math.PI + .1], [-1.98, .34], [-2.08, .5], [-2.05, .66], [-1.9, .75], [-.98, .9], [1.3, .94], [1.92, .9], [2.08, .76], [2.1, .5]], 1.7, c, 0, .09))); P.push(Kit.sheet(prof([[-.42, 1.385], [-.2, 1.45], [.55, 1.475], [1.0, 1.42], [1.08, 1.36], [.5, 1.415], [-.2, 1.39]], 1.3, c, 0, .025))); P.push(box(0, .925, .2, 1.36, .03, 2.3, D), box(0, .3, 0, 1.5, .12, 3.4, D));
    for (const s of [-1, 1]) {
      P.push(rod([s * .74, .88, -1.0], [s * .6, 1.4, -.34], .034, c), rod([s * .77, .9, .3], [s * .62, 1.42, .3], .036, D), rod([s * .74, .9, 1.56], [s * .6, 1.39, 1.02], .06, c), rod([s * .6, 1.4, -.34], [s * .62, 1.44, .5], .035, c), rod([s * .62, 1.44, .5], [s * .6, 1.39, 1.02], .035, c));
      P.push(soft(s * .56, .655, -2.0, .4, .165, .13, '#7d8282', .03), soft(s * .56, .655, -2.012, .36, .13, .13, '#84867a', .02), soft(s * .795, .655, -1.955, .08, .13, .13, '#c4762a', .02), soft(s * .62, .73, 2.045, .42, .17, .1, D, .03), soft(s * .67, .73, 2.052, .28, .13, .1, '#8e2219', .03), soft(s * .49, .73, 2.052, .08, .13, .1, '#b9b4a2', .02), soft(s * .84, .47, 0, .06, .1, 1.62, D, .02)); for (const z of [-1.28, 1.27]) P.push([new THREE.TorusGeometry(.432, .02, 6, 20, Math.PI * 1.02).rotateZ(-.03).rotateY(Math.PI / 2).translate(s * .845, .33, z), c]); for (let i = 0; i < 3; i++) P.push(box(s * .56, .62 + i * .035, -2.088, .36, .004, .004, '#5d5f57')); for (const z of [-.72, .3, 1.02]) P.push(box(s * .852, .68, z, .006, .42, .012, D)); for (const z of [.12, .86]) P.push(soft(s * .86, .8, z, .03, .035, .16, S, .012)); P.push(rod([s * .74, .96, -.7], [s * .94, 1.0, -.72], .016, D), soft(s * .96, 1.02, -.72, .08, .13, .14, c, .03));
      P.push(soft(s * .36, 1.0, .3, .46, .5, .12, '#3b342c', .04, .14), soft(s * .36, 1.0, 1.22, .5, .4, .12, '#3b342c', .04, .2));
    }
    for (const s of [-1, 1]) { P.push(box(s * .853, .56, .1, .012, .05, 1.75, D), box(s * .62, .822, -1.46, .008, .012, .82, '#101314', -.162), box(s * .62, .955, 1.62, .008, .01, .5, '#101314', .03), rod([s * .5, 1.5, -.1], [s * .5, 1.56, -.1], .014, D), rod([s * .5, 1.5, .85], [s * .5, 1.56, .85], .014, D), rod([s * .52, 1.57, -.24], [s * .52, 1.57, .98], .015, '#5b5a54'), rod([s * .52, 1.66, -.24], [s * .52, 1.66, .98], .012, '#5b5a54')); }
    for (let i = 0; i < 6; i++) P.push(rod([-.52, 1.57, -.24 + i * .244], [.52, 1.57, -.24 + i * .244], .011, '#5b5a54')); P.push(box(0, .79, -1.955, 1.3, .012, .01, D, .4), box(0, .915, 1.62, 1.36, .012, .012, D), soft(-.2, 1.69, .2, .52, .22, .62, '#6e6248', .07), soft(.27, 1.66, .3, .3, .16, .5, '#7a4a35', .03), soft(.05, 1.67, .78, .74, .17, .3, '#80755a', .07), rod([-.5, 1.66, .02], [.5, 1.76, .1], .008, '#a08a5c'), rod([-.5, 1.76, .5], [.5, 1.66, .4], .008, '#a08a5c'));
    P.push(soft(0, .47, -2.07, 1.62, .15, .12, D, .04), soft(0, .46, 2.09, 1.62, .15, .12, D, .04), soft(0, .655, -2.03, .7, .15, .08, '#101314', .02), ...[0, 1, 2, 3].map(i => box(0, .602 + i * .035, -2.076, .68, .01, .012, S)), box(0, .655, -2.082, .05, .13, .012, S), ...[-1, 1].map(s => rod([s * .1, .945, -.86], [s * .55, .985, -.8], .008, '#101314')), box(0, .5, -2.14, .44, .1, .01, '#e9e6da'), box(0, .56, 2.16, .44, .1, .01, '#e9e6da'), soft(0, .96, -.72, 1.3, .1, .3, D, .04), ring(.36, 1.02, -.42, .165, .016, D, -.5)); P.push(rod([-.45, .27, 1.7], [-.45, .27, 2.2], .035, S));
    const g = tyre(r, .21, S), W = (x, z, turn) => ({ geo: g, p: [x, r, z], turn }), q = (s, a, b, d, e) => [[s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], [s * d[0], d[1], d[2]], [s * e[0], e[1], e[2]]], sides = []; for (const s of [-1, 1]) sides.push(q(s, [.74, .92, -.94], [.76, .92, .28], [.62, 1.41, .28], [.6, 1.39, -.32]), q(s, [.76, .92, .32], [.74, .92, 1.5], [.6, 1.39, 1.0], [.62, 1.42, .32]));
    // narrower and swept back at the corners, barrel sides, crowned bonnet and roof, curved windscreens
    const warp = p => { const [x, y, z] = p, t = Math.max(0, Math.abs(z) - 1.1), k = x / .85, u = clamp((y - .6) / .33, -1, 1), g = smooth(.88, 1, y); p[0] = x * (1 - (z < 0 ? .13 : .09) * t * t) * (1 - .05 * u * u * (1 - g)); p[1] = y + .035 * (1 - k * k) * smooth(.66, .86, y); p[2] = z - Math.sign(z) * .15 * k * k * t + g * (1 - k * k * 1.3) * (z < .3 ? -.07 * smooth(.1, -.4, z) : .05 * smooth(.9, 1.2, z)); };
    return { body: Kit.bend(P, warp), glass: Kit.form(Kit.glass([[[-.72, .92, -.98], [.72, .92, -.98], [.59, 1.4, -.35], [-.59, 1.4, -.35]], [[-.72, .93, 1.54], [.72, .93, 1.54], [.59, 1.39, 1.03], [-.59, 1.39, 1.03]], ...sides]), warp, .3), wheels: [W(-.76, -1.28, 1), W(.76, -1.28, 1), W(-.76, 1.27), W(.76, 1.27)] };
  },
  cng(c) {
    const { box, prof, soft, rod, disc, tyre } = Kit, D = '#1f2425', Y = '#d9a22e', L = '#3a2f28', S = '#b9bfbf', P = [];
    P.push(soft(0, .4, 0, 1.2, .12, 2.3, D), Kit.sheet(prof([[-1.08, .42], [-1.3, .55], [-1.42, .82], [-1.32, 1.04], [-1.12, 1.08], [-1.0, .6]], 1.02, c, 0, .07)), prof([[-1.5, .58], [-1.32, .66], [-1.0, .62], [-1.0, .54], [-1.3, .58], [-1.48, .5]], .34, c, 0, .03)); P.push(Kit.sheet(prof([[-1.0, 1.66], [-.7, 1.79], [.75, 1.82], [1.2, 1.7], [1.2, 1.63], [.75, 1.74], [-.7, 1.71], [-.98, 1.6]], 1.36, D, 0, .03))); P.push(Kit.sheet(soft(0, .82, 1.18, 1.26, .72, .08, c)), box(0, 1.02, 1.23, 1.0, .1, .01, Y));
    for (const s of [-1, 1]) {
      P.push(Kit.sheet(prof([[1.2, .36], ['a', .82, .3, .33, 0, Math.PI], [.28, .36], [.28, .98], [.36, 1.04], [1.2, 1.06]], .08, c, s * .62, .02)), soft(s * .64, .66, .82, .1, .06, .8, D, .02), box(s * .665, .94, .75, .006, .06, .86, Y)); P.push(rod([s * .5, 1.05, -1.12], [s * .52, 1.66, -.86], .026, c), rod([s * .6, .42, -.62], [s * .6, 1.68, -.6], .022, c), rod([s * .62, 1.0, .3], [s * .62, 1.72, .3], .026, c), rod([s * .62, 1.04, 1.14], [s * .62, 1.68, 1.1], .03, c), rod([s * .52, 1.66, -.86], [s * .62, 1.72, .3], .02, c)); for (let i = 1; i < 6; i++) P.push(rod([s * .62, 1.04, .3 + i * .14], [s * .62, 1.7, .3 + i * .14], .007, S, .007, 5));
      P.push(disc(s * .32, .86, -1.41, .085, .08, '#7d8282'), disc(s * .32, .86, -1.45, .07, .02, '#b3aa84'), soft(s * .5, .72, 1.24, .12, .12, .03, '#b8281c')); P.push(rod([s * .5, 1.1, -1.08], [s * .72, 1.2, -1.06], .01, D), soft(s * .74, 1.24, -1.06, .09, .13, .03, D, .012), rod([0, 1.0, -.82], [s * .34, 1.06, -.7], .016, D), rod([s * .26, 1.045, -.73], [s * .36, 1.065, -.69], .023, L));
    }
    P.push(rod([-.52, 1.66, -.86], [.52, 1.66, -.86], .024, c), rod([0, .5, -1.0], [0, 1.0, -.82], .03, D), soft(0, .6, -.28, .56, .14, .42, L), soft(0, .88, -.04, .5, .36, .08, L), box(0, .72, .12, 1.16, .56, .04, D), soft(0, .62, .66, 1.12, .16, .5, L), soft(0, .92, .98, 1.12, .52, .12, L, .035, .1)); P.push(soft(0, 1.87, .1, .5, .12, .05, Y, .02));
    const g = tyre(.25, .13, S), W = (x, z, turn) => ({ geo: g, p: [x, .25, z], turn }), warp = p => { const [x, y, z] = p, k = x / .6, t = smooth(-.6, -1.4, z), h = smooth(1.6, 1.8, y); p[2] = z + .2 * k * k * t * (1 - h); p[0] = x * (1 - .1 * t * smooth(1.2, .8, y)); p[1] = y + .07 * (1 - k * k * .8) * h; }; return { body: Kit.bend(P, warp), glass: Kit.form(Kit.glass([[[-.5, 1.07, -1.11], [.5, 1.07, -1.11], [.51, 1.65, -.87], [-.51, 1.65, -.87]], [[-.5, 1.22, 1.2], [.5, 1.22, 1.2], [.5, 1.62, 1.14], [-.5, 1.62, 1.14]]]), warp, .3), wheels: [W(0, -1.18, 1), W(-.56, .82), W(.56, .82)] };
  },
  bike(c) {
    const { box, soft, rod, disc, ball, sweep, tyre, prof } = Kit, D = '#1f2325', S = '#a9b0b1', L = '#2b2422', P = [], F = [], arc = (z, y, r, a0, a1, w, col) => [new THREE.TorusGeometry(r, w, 5, 14, a1 - a0).rotateZ(a0).rotateY(Math.PI / 2).scale(2.6, 1, 1).translate(0, y, z), col];
    P.push(sweep([[.8, -.42, .02, .02], [.85, -.38, .1, .07], [.88, -.24, .15, .12], [.86, -.06, .13, .12], [.8, .1, .08, .07], [.78, .16, .02, .02]], c)); P.push(prof([[.02, .74], [.0, .81], [.3, .8], [.42, .86], [.82, .9], [.86, .84], [.5, .76]], .27, L, 0, .045)); P.push(sweep([[.72, .3, .03, .03], [.74, .45, .1, .08], [.8, .75, .07, .05], [.84, .95, .02, .02]], c)); P.push(soft(0, .84, .98, .12, .07, .06, '#b8281c', .02));
    P.push(soft(0, .42, -.08, .24, .26, .34, D), rod([0, .5, -.12], [0, .78, -.2], .085, S, .08, 14)); for (let i = 0; i < 4; i++) P.push(rod([0, .57 + i * .05, -.137 - i * .014], [0, .585 + i * .05, -.141 - i * .014], .115, D, .115, 14)); P.push(disc(.14, .42, -.06, .1, .02, S)); P[P.length - 1][0].rotateY(Math.PI / 2).translate(.2, 0, .14); for (const s of [-1, 1]) { P.push(rod([s * .09, .9, -.42], [s * .1, .34, .02], .02, D), rod([s * .1, .38, .02], [s * .1, .33, .66], .022, D), rod([s * .12, .33, .64], [s * .14, .72, .48], .026, S), rod([s * .1, .72, .06], [s * .1, .78, .72], .018, D), rod([s * .1, .36, .1], [s * .26, .36, .1], .016, S), rod([s * .1, .42, .5], [s * .27, .42, .5], .014, S), soft(s * .13, .6, .22, .03, .2, .3, c, .012)); }
    P.push(rod([.14, .5, -.16], [.16, .3, -.05], .024, S), rod([.16, .3, -.05], [.17, .38, .95], .038, S, .045)); P.push(arc(.66, .32, .36, -.35, 1.9, .02, D));
    // the fork turns with the handlebar; its pivot is the steering head at z -.42
    for (const s of [-1, 1]) F.push(rod([s * .085, .32, -.68], [s * .085, .94, -.42], .024, S), rod([s * .085, .32, -.68], [s * .085, .56, -.58], .034, D), rod([0, 1.0, -.4], [s * .22, 1.06, -.42], .016, D), rod([s * .22, 1.06, -.42], [s * .36, 1.04, -.32], .016, D), rod([s * .25, 1.055, -.4], [s * .37, 1.038, -.31], .024, L), rod([s * .2, 1.06, -.42], [s * .28, 1.22, -.44], .007, D), soft(s * .29, 1.25, -.44, .1, .08, .025, D, .01)); F.push(ball(0, .92, -.56, .11, .11, .09, c), disc(0, .92, -.635, .085, .03, '#b3aa84'), box(0, .94, -.42, .2, .05, .08, D), box(0, 1.0, -.46, .14, .06, .06, D), arc(-.68, .32, .36, .6, 2.5, .018, c));
    const g = tyre(.31, .13, S, true); return { body: Models.merge(P), front: Models.merge(F), pivot: [0, 0, -.42], wheels: [{ geo: g, p: [0, .31, -.68], turn: 1 }, { geo: g, p: [0, .31, .66] }] };
  },
  horse(c) {
    const { sweep, ball, rod, soft } = Kit, H = '#1b1512', L = '#5a3017', R = '#a02a20', G = '#d9a22e', col = new THREE.Color(c), dk = '#' + col.clone().multiplyScalar(.55).getHexString(), P = [], N = [], T = [];
    P.push(sweep([[1.27, .84, .02, .02], [1.27, .8, .11, .12], [1.23, .66, .22, .25], [1.18, .42, .28, .31], [1.13, .08, .285, .31], [1.13, -.26, .265, .32], [1.17, -.5, .22, .31], [1.2, -.68, .12, .19], [1.2, -.75, .02, .03]], c, 0, 18)); P.push(sweep([[1.147, .34, .296, .325], [1.137, .08, .3, .326], [1.137, -.2, .284, .335]], R, 0, 18), sweep([[1.15, .37, .296, .324], [1.147, .33, .3, .33]], G, 0, 18), sweep([[1.137, -.19, .287, .338], [1.137, -.23, .283, .336]], G, 0, 18));
    P.push(sweep([[1.5, .27, .1, .03], [1.52, .2, .17, .05], [1.485, .02, .15, .045], [1.52, -.15, .09, .05], [1.56, -.2, .04, .03]], L)); for (const s of [-1, 1]) P.push(rod([s * .27, 1.34, 0], [s * .34, 1.02, -.02], .012, L), rod([s * .29, .92, -.02], [s * .41, .92, -.02], .012, '#9aa0a0'), rod([s * .29, .92, -.02], [s * .34, 1.03, -.02], .009, '#9aa0a0'), rod([s * .41, .92, -.02], [s * .34, 1.03, -.02], .009, '#9aa0a0'), soft(s * .295, 1.28, 0, .03, .3, .3, L, .012));
    N.push(sweep([[1.12, -.4, .15, .24], [1.3, -.56, .145, .24], [1.52, -.7, .115, .185], [1.74, -.83, .09, .145], [1.9, -.92, .08, .12], [1.98, -.93, .03, .05]], c, 0, 14)); N.push(sweep([[1.93, -.82, .03, .03], [1.93, -.89, .085, .1], [1.85, -1.0, .088, .12], [1.75, -1.12, .068, .09], [1.65, -1.24, .056, .068], [1.6, -1.31, .05, .058], [1.575, -1.345, .015, .02]], c, 0, 14), ball(0, 1.615, -1.305, .052, .055, .05, dk)); N.push(sweep([[2.03, -.95, .02, .03], [2.0, -.86, .032, .07], [1.84, -.7, .035, .09], [1.62, -.55, .035, .1], [1.44, -.4, .02, .05]], H), sweep([[2.02, -.92, .03, .03], [1.95, -1.03, .025, .03], [1.85, -1.1, .006, .01]], H));
    for (const s of [-1, 1]) { N.push([new THREE.ConeGeometry(.035, .13, 8).rotateX(-.15).rotateZ(-s * .2).translate(s * .055, 2.03, -.9), c], ball(s * .08, 1.86, -1.01, .014, .02, .022, '#0c0a09'), ball(s * .035, 1.625, -1.34, .009, .012, .012, '#0c0a09'), rod([s * .062, 1.68, -1.22], [s * .08, 1.9, -.92], .009, L), rod([s * .062, 1.67, -1.23], [s * .06, 1.63, -.45], .007, L)); } N.push(rod([-.066, 1.72, -1.2], [.066, 1.72, -1.2], .009, L));
    T.push(sweep([[1.3, .78, .03, .03], [1.26, .9, .05, .05], [1.0, .98, .075, .07], [.68, .98, .055, .05], [.5, .95, .008, .01]], H));
    const leg = (up, lo) => [Models.merge([sweep(up, c)]), Models.merge([sweep(lo.slice(0, 5), lo.dark || c), sweep([[.11, lo.z, .045, .05], [.06, lo.z - .015, .055, .066], [.005, lo.z - .02, .062, .078]], '#2a2320')])], sock = hash2(c.length * 7 + col.r * 99 | 0, 3) > .4 ? '#d9cfbd' : dk;
    const F = [[1.18, -.44, .06, .1], [1.05, -.44, .085, .13], [.82, -.44, .062, .082], [.62, -.44, .05, .056], [.54, -.44, .05, .056]], f = [[.57, -.44, .048, .054], [.46, -.44, .036, .04], [.24, -.44, .033, .037], [.17, -.44, .043, .048], [.1, -.45, .043, .048]], B = [[1.3, .5, .08, .14], [1.12, .52, .13, .2], [.88, .54, .085, .13], [.68, .62, .052, .07], [.58, .66, .046, .06]], b = [[.62, .67, .045, .058], [.5, .67, .036, .044], [.26, .64, .034, .038], [.18, .63, .043, .048], [.1, .62, .043, .048]]; f.z = -.45; b.z = .62; f.dark = b.dark = sock;
    const [fu, fl] = leg(F, f), [bu, bl] = leg(B, b); return { body: Models.merge(P), neck: Models.merge(N), tail: Models.merge(T), legs: [[-.14, fu, fl, [1.05, -.44], [.56, -.44]], [.14, fu, fl, [1.05, -.44], [.56, -.44]], [-.16, bu, bl, [1.12, .52], [.6, .66]], [.16, bu, bl, [1.12, .52], [.6, .66]]], wheels: [] };
  },
};

const _re = new THREE.Euler(0, 0, 0, 'YXZ'), near0 = (v, d) => v > d ? v - d : v < -d ? v + d : 0;
class Ride {
  constructor(game, k, x, z, yaw, c = 0) {
    const D = VEHICLES[k], A = Garage.get(k, c % D.paint.length), M = Garage.mats(), hide = D.horse ? M.hide : M.body; this.g = game; this.k = k; this.D = D; this.pos = V3(x, 0, z); this.yaw = yaw; this.q = new THREE.Quaternion();
    Object.assign(this, { pitch: 0, roll: 0, lean: 0, vx: 0, vy: 0, vz: 0, u: 0, w: 0, st: 0, rate: 0, air: 0, hp: D.hp, dead: false, burn: 0, spin: 0, ph: rnd(6), sq: 0, foe: null, foeT: -99, jumpT: 0, seats: D.seats.map(() => null), inp: { t: 0, s: 0, b: false }, crashT: 0, hoof: 0 });
    const m = this.mesh = new THREE.Group(), add = (geo, mat, to = m) => { const o = new THREE.Mesh(geo, mat); o.receiveShadow = true; to.add(o); return o; }, joint = (y, z, to, x = 0) => { const j = new THREE.Group(); j.position.set(x, y, z); to.add(j); return j; }; m.rotation.order = 'YXZ'; this.solid = [add(A.body, hide)]; if (A.glass) { this.pane = add(A.glass, M.glass); this.pane.receiveShadow = false; }
    if (A.front) { this.fork = joint(0, A.pivot[2], m); const f = add(A.front, hide, this.fork); f.position.z = -A.pivot[2]; this.solid.push(f); }
    this.wheels = A.wheels.map(w => { const j = joint(w.p[1], A.front && w.turn ? w.p[2] - A.pivot[2] : w.p[2], A.front && w.turn ? this.fork : m, w.p[0]); j.rotation.order = 'YXZ'; j.turn = !!w.turn && !A.front; j.r = w.p[1]; this.solid.push(add(w.geo, M.wheel, j)); return j; });
    if (A.neck) { const hang = (geo, y, z) => { const j = joint(y, z, m), o = add(geo, hide, j); o.position.set(0, -y, -z); this.solid.push(o); return j; }; this.neck = hang(A.neck, 1.2, -.5); this.tail = hang(A.tail, 1.3, .8); this.legs = A.legs.map(([lx, up, lo, a, b]) => { const j = joint(a[0], a[1], m, lx), o = add(up, hide, j); o.position.set(0, -a[0], -a[1]); const j2 = joint(b[0] - a[0], b[1] - a[1], j), o2 = add(lo, hide, j2); o2.position.set(0, -b[0], -b[1]); this.solid.push(o, o2); return [j, j2]; }); }
    this.box = { x, z, y0: 0, y1: 0, yr: 0, ca: 1, sa: 0, hx: D.hx, hz: D.hz, R: (Math.hypot(D.hx, D.hz) + .3) ** 2, kind: D.horse ? 'flesh' : 'metal', v: this }; game.scene.add(m); this.settle(); this.place();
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
    const P = this.pos, D = this.D, B = this.box, o = this.mesh; let bob = 0; if (this.legs && !this.dead) bob = Math.abs(Math.sin(this.ph)) * Math.min(1, Math.abs(this.u) / 9) * .09;
    _re.set(this.pitch + this.sq, this.yaw, this.roll + this.lean); this.q.setFromEuler(_re); if (this.fall !== undefined) { this.fall = Math.min(1, this.fall + .03); this.q.multiply(Ride.fq.setFromAxisAngle(Ride.ax, this.fall * 1.45)); } o.quaternion.copy(this.q); o.position.set(P.x, P.y + bob + (this.fall || 0) * .24, P.z); B.x = P.x; B.z = P.z; B.y0 = P.y + .1; B.y1 = P.y + (this.fall ? .5 : D.hy); B.yr = P.y + (this.fall ? .5 : D.by); B.ca = Math.cos(this.yaw); B.sa = Math.sin(this.yaw);
    for (const a of this.seats) if (a) { this.at(D.seats[a.seat].p, a.pos); a.pos.y -= .5; a.speed = Math.abs(this.u); a.vx = a.vz = a.vy = 0; }
  }
  animate(dt) {
    const st = this.st * this.D.steer / (1 + Math.abs(this.u) * .04); for (const w of this.wheels) { w.rotation.x = -this.spin / w.r; if (w.turn) w.rotation.y = -st; } if (this.fork) this.fork.rotation.y = -st;
    if (this.legs) { const k = Math.min(1, Math.abs(this.u) / 1.5), g = smooth(5, 8, Math.abs(this.u)), A = (.3 + .34 * g) * k; if (!this.dead) this.ph += dt * (Math.abs(this.u) * (1.9 - g * .85)) * Math.sign(this.u || 1); const off = [0, lerp(Math.PI, .7, g), lerp(Math.PI, 2.7, g), lerp(0, 3.4, g)]; this.legs.forEach(([a, b], i) => { const p = this.ph + off[i], back = i > 1; a.rotation.x = Math.sin(p) * A; b.rotation.x = -Math.max(0, Math.cos(p)) * (back ? .8 : 1.15) * k * (.6 + g * .5) + (back ? .12 * k : 0); }); if (this.air > .1) for (const [a, b] of this.legs) { a.rotation.x = .35; b.rotation.x = -.8; } const t = this.g.time; this.neck.rotation.x = Math.sin(this.ph * (g > .5 ? 1 : 2)) * .06 * k - g * .16 + (k < .1 ? Math.sin(t * .6 + this.ph) * .05 : 0); this.neck.rotation.y = -this.st * .25 + (k < .1 ? Math.sin(t * .37 + this.ph * 2) * .12 : 0); this.tail.rotation.x = -g * .7 - k * .15 + Math.sin(t * 2.2 + this.ph) * .07; this.tail.rotation.z = Math.sin(t * 1.7) * .1; }
  }
  // detail by distance: shadows close by, glass and wheels dropped far away
  lod(cam, zoom) { const T = game.tier, d = this.mesh.position.distanceTo(cam) / zoom, v = d < [430, 330, 240][T], s = d < [55, 32, 22][T]; this.mesh.visible = v; if (this.pane) this.pane.visible = d < 140; if (this.shade !== s) { this.shade = s; for (const o of this.solid) o.castShadow = s; } return d; }
}
Ride.q = { x: 0, y: 0, z: 0 }; Ride.fq = new THREE.Quaternion(); Ride.ax = new THREE.Vector3(0, 0, 1);

class Rides {
  constructor(game) { this.g = game; this.list = []; }
  clear() { for (const v of this.list) this.g.scene.remove(v.mesh); this.list = []; Col.movers.length = 0; Col.skip = null; this.snd = null; }
  add(k, x, z, yaw, c) { const v = new Ride(this.g, k, x, z, yaw, c ?? Math.random() * 9 | 0); this.list.push(v); Col.movers.push(v.box); return v; }
  // fill part of the parking spots so every match differs
  spawn() { this.clear(); const L = this.g.world.parks.slice().sort(() => Math.random() - .5), n = { road: 0, stable: 0 }; for (const s of L) { const t = s.kinds.length === 1 ? 'stable' : 'road'; if (n[t] >= CFG.RIDES[t]) continue; n[t]++; this.add(pick(s.kinds), s.x, s.z, s.yaw + (Math.random() < .5 ? Math.PI : 0)); } }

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
