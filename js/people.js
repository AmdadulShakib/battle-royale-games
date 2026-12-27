'use strict';
// The eight operators as people. Bodies, faces, hair, clothes, vests, helmets and bags come ready from lib/people.data.js; here they are unpacked, dyed and worn out.
// Body space: centimetres, x = the soldier's right, y = forward, z = up.

// Three outfits for every operator. top, two, trim = jacket, second colour, piping; leg, boot; pat = printed pattern
const LOOKS = {
  rudro:   [{ name: 'Ferry deck', price: 0, top: '#2f6b74', two: '#e6dcc2', trim: '#c8321f', leg: '#8b7a58', boot: '#4a3423', pat: 'plain' }, { name: 'Storm signal', price: 600, top: '#d9742a', two: '#23282b', trim: '#f4e9cf', leg: '#2c3338', boot: '#1d1c1b', pat: 'river' }, { name: 'Rickshaw king', price: 1400, top: '#a81f3d', two: '#f2b134', trim: '#1f8a83', leg: '#173f49', boot: '#3a2218', pat: 'rickshaw' }],
  shefali: [{ name: 'Field coat', price: 0, top: '#d8ccb0', two: '#2f7d5b', trim: '#2f7d5b', leg: '#3f5b4c', boot: '#5b4029', pat: 'plain' }, { name: 'Shiuli dawn', price: 700, top: '#e98a3c', two: '#fff3df', trim: '#fff3df', leg: '#7a3b22', boot: '#4a2b1b', pat: 'flower' }, { name: 'Nokshi night', price: 1400, top: '#233a63', two: '#e9d9b0', trim: '#d9512a', leg: '#1b2536', boot: '#22201f', pat: 'nokshi' }],
  mizan:   [{ name: 'Tin workshop', price: 0, top: '#c08b2c', two: '#6b4527', trim: '#3a2a1b', leg: '#3d4247', boot: '#3a2a1e', pat: 'plain' }, { name: 'Blue collar', price: 500, top: '#33557c', two: '#a8743a', trim: '#e8dcc0', leg: '#23303f', boot: '#2a211b', pat: 'check' }, { name: 'Puran Dhaka', price: 1200, top: '#7c2f2a', two: '#d8b25a', trim: '#f3e4be', leg: '#2b2420', boot: '#1f1815', pat: 'jamdani' }],
  tara:    [{ name: 'Track day', price: 0, top: '#8a2c45', two: '#f0e6cf', trim: '#f0e6cf', leg: '#272a35', boot: '#e9e4d6', pat: 'stripe' }, { name: 'Green wind', price: 600, top: '#0f7a55', two: '#e23b2e', trim: '#f6f1e2', leg: '#123026', boot: '#d9d4c4', pat: 'stripe' }, { name: 'Royal stripes', price: 1500, top: '#e08a1e', two: '#1c1713', trim: '#fff0d0', leg: '#1d1a19', boot: '#e2a23a', pat: 'tiger' }],
  nishi:   [{ name: 'Firefly', price: 0, top: '#343c5e', two: '#1c2036', trim: '#a9d43c', leg: '#242839', boot: '#17181f', pat: 'plain' }, { name: 'Moon tide', price: 700, top: '#8d99ab', two: '#404b5c', trim: '#5fd2e6', leg: '#39424f', boot: '#23272e', pat: 'river' }, { name: 'Black kite', price: 1500, top: '#201d1f', two: '#5b1f1f', trim: '#e8452c', leg: '#1a1a1d', boot: '#0f0f10', pat: 'digital' }],
  borhan:  [{ name: 'Shipyard', price: 0, top: '#9a5229', two: '#5b6b73', trim: '#e0b23a', leg: '#8a4a27', boot: '#332720', pat: 'plain' }, { name: 'Steel mill', price: 600, top: '#4b565c', two: '#c8a02e', trim: '#c8a02e', leg: '#40494e', boot: '#231f1c', pat: 'digital' }, { name: 'Red furnace', price: 1300, top: '#7e1d16', two: '#2a2a2c', trim: '#ff8a2c', leg: '#2b2526', boot: '#191616', pat: 'tiger' }],
  joya:    [{ name: 'Hill watch', price: 0, top: '#5c7142', two: '#3c4a2c', trim: '#d8602a', leg: '#4a4634', boot: '#46331f', pat: 'camo' }, { name: 'Tea garden', price: 600, top: '#a83b52', two: '#2e5b3a', trim: '#f2dfae', leg: '#2e5b3a', boot: '#3a2a1c', pat: 'check' }, { name: 'Haor mist', price: 1300, top: '#8ea6a1', two: '#4c6a6c', trim: '#f0efe2', leg: '#4d5d5e', boot: '#3a3f3d', pat: 'camo' }],
  kabir:   [{ name: 'Night duty', price: 0, top: '#51718c', two: '#e8ecec', trim: '#e8ecec', leg: '#2d3a48', boot: '#23262a', pat: 'plain' }, { name: 'Rescue orange', price: 600, top: '#e0601f', two: '#f4f1e6', trim: '#f4e23a', leg: '#30343a', boot: '#1f1f21', pat: 'plain' }, { name: 'White river', price: 1200, top: '#dfe3e0', two: '#2f7fa3', trim: '#2f7fa3', leg: '#5b6a72', boot: '#3a3d40', pat: 'jamdani' }],
};
// clothes that have been worn and washed for years
for (const k in LOOKS) for (const l of LOOKS[k]) for (const c of ['top', 'two', 'leg', 'boot', 'trim']) { const v = [1, 3, 5].map(i => parseInt(l[c].substr(i, 2), 16)), g = v[0] * .3 + v[1] * .59 + v[2] * .11, q = c === 'trim' ? .16 : .32, w = [1.03, .99, .89]; l[c] = '#' + v.map((x, i) => Math.min(255, Math.round((x + (g * w[i] - x) * q) * .93)).toString(16).padStart(2, '0')).join(''); }

// dye per level: vest, helmet, bag (0 = the small bag everybody starts with)
const KIT = { vest: ['', '#6d6a52', '#4e5a63', '#2f3133'], helm: ['', '#5f6146', '#4a565f', '#2b2d2f'], pack: ['#575140', '#6b6248', '#55604a', '#3d4238'] };
const BAG_W = [13, 20, 22, 24.5]; // half as wide as each bag, side pockets included

const Folk = {
  geos: {}, mats: {}, pics: {}, inv: {},
  // the painted pictures: one for each person, one for all the gear
  async load() {
    const half = Thumbs.small || Save.d.set.q === 'low';
    await Promise.all(Object.keys(PEOPLE.pics).map(async k => { const im = new Image(); im.src = 'data:image/webp;base64,' + PEOPLE.pics[k]; await im.decode(); let s = im; if (half) { s = document.createElement('canvas'); s.width = s.height = im.width / 2; const g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, s.width, s.height); } const t = this.pics[k] = new THREE.Texture(s); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; }));
  },
  // 22 bytes a point: place, direction, part, place on the picture, bones, weights; then the triangles. o = other places and directions for the same points (a vest cut for one person)
  read(d, o) {
    const u = Uint8Array.from(atob(d.data), c => c.charCodeAt(0)), v = new DataView(u.buffer), n = d.n, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2), K = new Float32Array(n), J = new Uint8Array(n * 4), W = new Float32Array(n * 4), q = o && Uint8Array.from(atob(o.vest), c => c.charCodeAt(0)), w = q && new DataView(q.buffer), mn = o ? o.vmn : d.mn, mx = o ? o.vmx : d.mx;
    for (let i = 0; i < n; i++) { const a = i * 22, b = i * 9; for (let e = 0; e < 3; e++) { P[i * 3 + e] = mn[e] + (w ? w.getUint16(b + e * 2, true) : v.getUint16(a + e * 2, true)) / 65535 * (mx[e] - mn[e]); N[i * 3 + e] = (w ? w.getInt8(b + 6 + e) : v.getInt8(a + 6 + e)) / 127; } K[i] = u[a + 9]; T[i * 2] = v.getUint16(a + 10, true) / 65535; T[i * 2 + 1] = 1 - v.getUint16(a + 12, true) / 65535; for (let e = 0; e < 4; e++) { J[i * 4 + e] = u[a + 14 + e]; W[i * 4 + e] = u[a + 18 + e] / 255; } }
    for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['part', K, 1], ['skinIndex', J, 4], ['skinWeight', W, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(u.buffer.slice(n * 22)), 1)); return g;
  },
  // the same points with only some of the triangles
  cut(g, r) { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.setDrawRange(r[0], r[1]); return o; },
  get(k, make) { return this.geos[k] || (this.geos[k] = make()); },
  // low = for people far away, helm = without the hair and hat that would stick out of a helmet
  build(op, low, helm) { const d = PEOPLE.ops[op], k = (helm ? 'h' : 'f') + (low ? 1 : 0); return this.get(op + k, () => this.cut(this.get(op, () => this.read(d)), d.rng[k])); },
  vest(op, lv, low) { const o = PEOPLE.ops[op].gear, d = PEOPLE.kit['vest' + o.sex], k = (lv < 2 ? 'p' : 'f') + (low ? 1 : 0); return this.get(op + 'v' + k, () => this.cut(this.get(op + 'v', () => this.read(d, o)), d.rng[k])); },
  gear(n, low) { const d = PEOPLE.kit[n]; return this.get(n + (low ? 1 : 0), () => this.cut(this.get(n, () => this.read(d)), d.rng[low ? 'f1' : 'f0'])); },
  // shoulder straps, over = worn over a vest
  strap(op, over) { return this.get(op + 's' + over, () => this.read(PEOPLE.ops[op].gear.st[over])); },
  // how gear that hangs on one bone is moved to fit this person
  seat(op, kind, lv, over, m) { const o = PEOPLE.ops[op], g = o.gear; if (kind === 'pack') return m.makeTranslation(0, g.back[over] - .3, g.top); const h = o.bones[PEOPLE.bones.indexOf('Head')]; return m.makeScale(...g.hs).setPosition(g.ho[0] + h[3], g.ho[1] + h[4], g.ho[2] + h[5]); },
  // a new skeleton with the build of this person
  frame(op) {
    const root = new THREE.Group(), b = {}, B = PEOPLE.bones, O = PEOPLE.ops[op].bones; root.rotation.x = -Math.PI / 2; root.scale.setScalar(.01); for (const [n, p, x, y, z, i, j, k, w] of PEOPLE.nodes) { const o = b[n] = new THREE.Bone(); o.name = n; o.position.set(x, y, z); o.quaternion.set(i, j, k, w); (p ? b[p] : root).add(o); }
    B.forEach((n, i) => b[n].position.set(O[i][0], O[i][1], O[i][2])); const inv = this.inv[op] || (this.inv[op] = O.map(v => new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(v[6], v[7], v[8], v[9])).multiply(new THREE.Matrix4().makeTranslation(-v[3], -v[4], -v[5]))));
    return { root, b, skeleton: new THREE.Skeleton(B.map(n => b[n]), inv) };
  },
  // cloth is painted grey and takes its colour here: skin, top, two, leg, boot, trim, hair, eye, ready coloured
  dye(l) { return [0, l.top, l.two, l.leg, l.boot, l.trim, 0, 0, 0].map(c => { const q = new THREE.Vector3(1, 1, 1); if (c) { const k = new THREE.Color(c); q.set(k.r, k.g, k.b).divideScalar(.3); } return q; }); },
  cloth(pic, dye, o) { const small = Thumbs.small, m = new THREE.MeshStandardMaterial({ map: this.pics[pic], roughness: .94, metalness: 0, envMapIntensity: .85, side: THREE.DoubleSide, ...o.m }); if (!small) { m.bumpMap = this.pics[pic]; m.bumpScale = o.bump || .9; } const w = { dye, pat: o.pat || 0, unit: o.unit || .01, kit: o.kit || 0 }; m.userData.far = () => m.userData.f || (m.userData.f = Worn.folk(new THREE.MeshLambertMaterial({ map: m.map, side: THREE.DoubleSide, alphaTest: m.alphaTest }), { ...w, far: 1 })); return Worn.folk(m, w); },
  mat(op, look = 0) { const l = LOOKS[op][look], pat = { camo: 1, digital: 1, tiger: 1, river: 1, check: 2, stripe: 0, plain: 0 }[l.pat] ?? 3; return this.mats[op + look] || (this.mats[op + look] = this.cloth(op, this.dye(l), { pat, m: { alphaTest: .42 } })); },
  // kind = vest, helm or pack; lying = on the ground, in metres
  kitMat(kind, lv, lying) { const k = kind + lv + (lying ? 'l' : ''), c = KIT[kind][lv], d = kind === 'helm' ? '#1d1d1b' : '#2b2a24'; return this.mats[k] || (this.mats[k] = this.cloth('kit', this.dye({ top: c, two: d, leg: kind === 'vest' ? '#' + new THREE.Color(c).multiplyScalar(.78).getHexString() : c, boot: c, trim: '#4a4434' }), { unit: lying ? 1 : .01, kit: kind === 'helm' ? 2 : 1, bump: kind === 'helm' ? .35 : .9 })); },
  // the same piece lying on the ground or in a menu picture: metres, y up, standing on 0
  item(kind, lv) {
    const d = PEOPLE.kit[kind === 'vest' ? 'vestM' : kind + lv], r = d.rng[kind === 'vest' && lv < 2 ? 'p0' : 'f0'], g = kind === 'vest' ? this.get('rudrov', () => this.read(d, PEOPLE.ops.rudro.gear)) : this.get(kind + lv, () => this.read(d)), p = g.attributes.position, n = g.attributes.normal, N = p.count, P = new Float32Array(N * 3), Q = new Float32Array(N * 3), o = new THREE.BufferGeometry(); g.computeBoundingBox(); const b = g.boundingBox, cy = (b.min.y + b.max.y) / 2;
    for (let i = 0; i < N; i++) { P.set([-p.getX(i) / 100, (p.getZ(i) - b.min.z) / 100, (p.getY(i) - cy) / 100], i * 3); Q.set([-n.getX(i), n.getZ(i), n.getY(i)], i * 3); } o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); o.setAttribute('uv', g.attributes.uv); o.setAttribute('part', g.attributes.part); o.setIndex(new THREE.BufferAttribute(g.index.array.slice(r[0], r[0] + r[1]), 1)); return o;
  },
};
