'use strict';
// The people of the game. A person is a bare body, a face and separate pieces: hair, beard, shirt, trousers, shoes, gloves, mask, glasses, hat.
// The pieces lie in lib/wear/ (one file each), js/tailor.js fits them on the body, here they are chosen, loaded and dyed.
// Body space: centimetres, x = the soldier's right, y = forward, z = up.

// who the operators are when nobody has dressed them yet. tone = skin, hc = hair
const CAST = {
  rudro:   { sex: 'M', body: 'ma', face: 'm1', hair: 'grump', beard: '', brow: 'brow1', tone: '#a8714d', hc: '#1c1411' },
  shefali: { sex: 'F', body: 'fa', face: 'f1', hair: 'keylth', beard: '', brow: 'brow5', tone: '#b9825b', hc: '#1f1512' },
  mizan:   { sex: 'M', body: 'mb', face: 'm3', hair: 'short1', beard: 'mous', brow: 'brow2', tone: '#935f40', hc: '#2a211c' },
  tara:    { sex: 'F', body: 'fa', face: 'f2', hair: 'pony', beard: '', brow: 'brow8', tone: '#b27a55', hc: '#2a1a12' },
  nishi:   { sex: 'F', body: 'fa', face: 'f3', hair: 'bangs', beard: '', brow: 'brow5', tone: '#c08c68', hc: '#15121a' },
  borhan:  { sex: 'M', body: 'mc', face: 'm4', hair: 'short4', beard: 'boxed', brow: 'brow3', tone: '#744831', hc: '#16110f' },
  joya:    { sex: 'F', body: 'fb', face: 'f5', hair: 'lara', beard: '', brow: 'brow8', tone: '#a06a48', hc: '#241712' },
  kabir:   { sex: 'M', body: 'ma', face: 'm5', hair: 'maxw', beard: '', brow: 'brow3', tone: '#b27e59', hc: '#1a1513' },
};
// Three outfits for every operator: the pieces, then the colours (see PART), pat = printed pattern
const LOOKS = {
  rudro:   [{ name: 'Ferry deck', price: 0, top: 'jacket', pants: 'cargo', shoes: 'boots', c: { top: '#3c5f66', two: '#c9bfa4', trim: '#a3402c', leg: '#7c7058', leg2: '#5d5341', shoe: '#4d3828', sole: '#2a221c' } }, { name: 'Storm signal', price: 600, top: 'parka', pants: 'rugged', shoes: 'boots', c: { top: '#b0592c', two: '#30363a', trim: '#d8cdb0', leg: '#3b4044', leg2: '#2c3033', shoe: '#2d2825', sole: '#1c1a19' } }, { name: 'Rickshaw king', price: 1400, top: 'shirt', pants: 'jeans', shoes: 'tennis', pat: 'rickshaw', c: { top: '#8a2a3d', two: '#d3a243', trim: '#2f7d78', leg: '#2d4350', leg2: '#22333d', shoe: '#c9bfa8', sole: '#b9ae96' } }],
  shefali: [{ name: 'Field coat', price: 0, top: 'parkaf', pants: 'dutyf', shoes: 'bootsf', c: { top: '#b9ad92', two: '#3d6f58', trim: '#3d6f58', leg: '#4c5a4d', leg2: '#39453b', shoe: '#5a4230', sole: '#2c231c' } }, { name: 'Shiuli dawn', price: 700, top: 'hoodie', pants: 'jeansf', shoes: 'tennis', c: { top: '#c97a45', two: '#eadfc8', trim: '#eadfc8', leg: '#5a4638', leg2: '#46362b', shoe: '#e0d6c2', sole: '#c9bfa8' } }, { name: 'Nokshi night', price: 1400, top: 'racer', shoes: 'bootsf', pat: 'nokshi', c: { top: '#2f4468', two: '#cbbd98', trim: '#b5502f', leg: '#2f4468', leg2: '#22314c', shoe: '#2f2a28', sole: '#1c1a19' } }],
  mizan:   [{ name: 'Tin workshop', price: 0, top: 'worksuit', shoes: 'boots', c: { top: '#a3823e', two: '#6b4d33', trim: '#3f3226', leg: '#a3823e', leg2: '#6b4d33', shoe: '#433227', sole: '#241e1a' } }, { name: 'Blue collar', price: 500, top: 'shirt', pants: 'jeans', shoes: 'boots', pat: 'check', c: { top: '#41597a', two: '#9a7147', trim: '#cfc5ab', leg: '#39434e', leg2: '#2b333b', shoe: '#3b2e25', sole: '#221c18' } }, { name: 'Puran Dhaka', price: 1200, top: 'coverall', shoes: 'boots', c: { top: '#6e3a34', two: '#b99a5c', trim: '#d7cba9', leg: '#6e3a34', leg2: '#4c2824', shoe: '#2c2420', sole: '#1a1614' } }],
  tara:    [{ name: 'Track day', price: 0, top: 'hoodie', pants: 'jeansf', shoes: 'runner', c: { top: '#83344a', two: '#ddd2ba', trim: '#ddd2ba', leg: '#33363f', leg2: '#272a31', shoe: '#d9d2c0', sole: '#c4bba6' } }, { name: 'Green wind', price: 600, top: 'racer', shoes: 'tennis', c: { top: '#2f6b52', two: '#dcd3bd', trim: '#b8392e', leg: '#2f6b52', leg2: '#21493a', shoe: '#d5ccb8', sole: '#bdb39c' } }, { name: 'Royal stripes', price: 1500, top: 'hoodie', pants: 'jeansf', shoes: 'bootsf', pat: 'tiger', c: { top: '#b9772f', two: '#2b2521', trim: '#e6d8b6', leg: '#2a2625', leg2: '#1f1c1b', shoe: '#8f6a35', sole: '#3a2d20' } }],
  nishi:   [{ name: 'Firefly', price: 0, top: 'racer', shoes: 'bootsf', c: { top: '#3f4560', two: '#8ea04a', trim: '#8ea04a', leg: '#3f4560', leg2: '#2c3044', shoe: '#25252b', sole: '#19191d' } }, { name: 'Moon tide', price: 700, top: 'parkaf', pants: 'dutyf', shoes: 'bootsf', c: { top: '#8c95a3', two: '#4d5766', trim: '#5fa3b2', leg: '#454d58', leg2: '#353b44', shoe: '#2d3036', sole: '#1c1e22' } }, { name: 'Black kite', price: 1500, top: 'hoodie', pants: 'jeansf', shoes: 'kicks', c: { top: '#2b2829', two: '#5b2b2b', trim: '#b5412f', leg: '#262628', leg2: '#1c1c1e', shoe: '#2a2829', sole: '#8f8a82' } }],
  borhan:  [{ name: 'Shipyard', price: 0, top: 'coverall', shoes: 'boots', c: { top: '#8c5535', two: '#5f6b71', trim: '#bd9a45', leg: '#8c5535', leg2: '#5c3a26', shoe: '#3b2f27', sole: '#211c18' } }, { name: 'Steel mill', price: 600, top: 'teew', pants: 'rugged', shoes: 'boots', c: { top: '#565f64', two: '#b09345', trim: '#b09345', leg: '#4a5155', leg2: '#383e41', shoe: '#2b2623', sole: '#1a1816' } }, { name: 'Red furnace', price: 1300, top: 'jacket', pants: 'cargo', shoes: 'boots', c: { top: '#70302a', two: '#343436', trim: '#c97b40', leg: '#363032', leg2: '#292426', shoe: '#231f1e', sole: '#171514' } }],
  joya:    [{ name: 'Hill watch', price: 0, top: 'hoodie', pants: 'dutyf', shoes: 'bootsf', pat: 'camo', c: { top: '#5f6e48', two: '#434f33', trim: '#a5583a', leg: '#545040', leg2: '#403d31', shoe: '#4a3828', sole: '#272019' } }, { name: 'Tea garden', price: 600, top: 'parkaf', pants: 'jeansf', shoes: 'tennis', c: { top: '#8c4354', two: '#3f6348', trim: '#d8cba0', leg: '#3a4f41', leg2: '#2c3c31', shoe: '#cfc5ae', sole: '#b9ae96' } }, { name: 'Haor mist', price: 1300, top: 'hoodie', pants: 'jeansf', shoes: 'bootsf', c: { top: '#8b9c98', two: '#546c6e', trim: '#d9d8cb', leg: '#535f60', leg2: '#404a4b', shoe: '#3f4442', sole: '#242726' } }],
  kabir:   [{ name: 'Night duty', price: 0, top: 'jacket', pants: 'duty', shoes: 'boots', c: { top: '#566f85', two: '#cfd2cd', trim: '#cfd2cd', leg: '#38434f', leg2: '#2a333c', shoe: '#2b2c2f', sole: '#1b1c1e' } }, { name: 'Rescue orange', price: 600, top: 'parka', pants: 'duty', shoes: 'boots', c: { top: '#bd5f2e', two: '#dcd8c9', trim: '#cfc24a', leg: '#3b3f44', leg2: '#2d3033', shoe: '#29282a', sole: '#1a1a1b' } }, { name: 'White river', price: 1200, top: 'polo', pants: 'jeans', shoes: 'tennis', c: { top: '#cfd2cd', two: '#3f7590', trim: '#3f7590', leg: '#5d6a71', leg2: '#485258', shoe: '#c9c7bf', sole: '#aeaca4' } }],
};
// which colour each part of a picture takes; 0 = skin, 14 = keeps its own colours
const PART = { top: 1, two: 2, trim: 3, leg: 4, leg2: 5, shoe: 6, sole: 7, hat: 8, mask: 9, glove: 10, glass: 11 };
const PLAIN = { top: '#6b6f68', two: '#8a8577', trim: '#a59f8c', leg: '#4c4f4c', leg2: '#3b3d3b', shoe: '#3d342c', sole: '#221e1b', hat: '#54523f', mask: '#3a3d3d', glove: '#38332d', glass: '#1a1a1a' };

// dye per level: vest, helmet, bag (0 = the small bag everybody starts with)
const KIT = { vest: ['', '#6d6a52', '#4e5a63', '#2f3133'], helm: ['', '#5f6146', '#4a565f', '#2b2d2f'], pack: ['#403f3b', '#43474a', '#565238', '#54523a'] };
const BAG_W = [11, 13, 16, 19]; // half as wide as each bag, side pockets included

let PEOPLE = null;
const Folk = {
  geos: {}, mats: {}, pics: {}, suits: {}, wait: {}, ok: {}, done: false,
  // ---- who wears what. look = number of an outfit, or a whole description made in the wardrobe
  spec(op, look = 0) { if (typeof look === 'object') return look; const c = CAST[op], { name, price, c: k, ...l } = LOOKS[op][look] || LOOKS[op][0]; return { lash: c.sex === 'F' ? 'lash2' : 'lash1', eyes: 'eyes', ...c, ...l, c: k }; },
  // bots: the pieces of the first outfit in the colours of any
  bot(op, look) { const a = this.spec(op), l = LOOKS[op][look]; return { ...a, pat: l.pat, c: l.c }; },
  // the player's own style: an outfit with whatever was changed in the wardrobe
  // look = another outfit on the same person (face and hair stay)
  mine(op, look) { const o = this.spec(op, look ?? Save.d.look[op] ?? 0), m = { ...(Save.d.style || {})[op] }; for (const k in m) if (look !== undefined && !BODY_KEYS.includes(k) || PIECES.includes(k) && k !== 'brow' && m[k] && !WEAR[m[k]] || k === 'face' && !WEAR['f-' + m[k]] || k === 'body' && !WEAR['b-' + m[k]]) delete m[k]; return Object.keys(m).length ? { ...o, ...m, c: { ...o.c, ...m.c } } : o; },
  files(s) { const L = ['core', 'bits', 'b-' + s.body, 'f-' + s.face, 's-' + WEAR['f-' + s.face].skin, 'vest' + s.sex]; for (const k of ['hair', 'beard', 'top', 'pants', 'shoes', 'gloves', 'mask', 'glasses', 'hat']) if (s[k] && !(k === 'pants' && (WEAR[s.top] || {}).full)) L.push(s[k]); return L; },
  has(s) { return this.files(typeof s === 'string' ? this.spec(s) : s).every(f => this.ok[f]); },
  // one file with its pictures; unpacked pictures wait in Load.D['p.…']
  async file(f, quiet) {
    const w = WEAR[f]; await Load.file(`lib/wear/${f}${Load.small && w.k[0] !== w.k[1] ? '.s' : ''}.js`, w.k[Load.small ? 1 : 0], quiet); const L = f === 'bits' ? Object.keys(Load.D).filter(k => k.startsWith('p.')) : f.startsWith('s-') ? ['p.s.' + f.slice(2)] : ['p.' + f];
    await Promise.all(L.filter(k => Load.D[k]).flatMap(k => Object.keys(Load.D[k]).map(async e => { const v = Load.D[k][e]; if (typeof v !== 'string') return; const im = new Image(); im.src = 'data:image/webp;base64,' + v; Load.D[k][e] = im; await im.decode(); }))); if (f === 'core') { PEOPLE = Load.D.people; Tailor.core(Load.D.core); delete Load.D.core; } this.ok[f] = true;
  },
  need(s, quiet = true) { if (typeof s === 'string') s = this.spec(s); return Promise.all(this.files(s).map(f => this.wait[f] || (this.wait[f] = this.file(f, quiet).catch(e => { delete this.wait[f]; throw e; })))); },
  async kit() { await Promise.all([this.hide(), this.bags()]); },
  // the backpacks: their shapes take the place of the old ones, and they have a picture of their own
  async bags() { const s = Load.small ? '.small' : ''; await Load.file(`lib/people/bag${s}.js`, Load.KB['bag' + s]); const d = Load.D.bag, im = new Image(); im.src = 'data:image/webp;base64,' + d.pic; d.pic = ''; await im.decode(); const t = this.pics.bag = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; },
  async hide() { await Load.file(`lib/people/kit.pic${Load.small ? '.small' : ''}.js`, Load.KB['pic' + (Load.small ? '.small' : '')]); const im = new Image(); im.src = 'data:image/webp;base64,' + Load.D['pic.kit']; await im.decode(); delete Load.D['pic.kit']; const t = this.pics.kit = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; },
  // the player and the three who stand beside them
  async load() { const me = Save.d.op; Load.first = [me, ...OP_IDS.filter(o => o !== me).slice(0, 3)]; const L = [this.kit(), this.need(this.mine(me), false).catch(() => this.need(me, false)), ...Load.first.slice(1).map(o => this.need(o, false))]; Load.folk(); await Promise.all(L); },
  // everybody else, one after the other, so that the lobby stays smooth
  async rest() { const nap = ms => new Promise(r => setTimeout(r, ms)); for (const id of OP_IDS) for (let i = 0; i < 5; i++) try { await this.need(id); await nap(60); this.suit(this.spec(id)); await nap(120); break; } catch (e) { await nap(3000); } this.done = true; },

  // ---- dressed bodies. The same pieces are sewn together only once
  key(s) { return [s.body, s.face, ...PIECES.map(k => s[k] || '')].join(); },
  suit(s) { const k = this.key(s); let S = this.suits[k]; if (!S) { S = this.suits[k] = Tailor.make(s); S.key = k; S.use = 0; this.pics[k] = S.tex; this.sweep(k); } S.at = this.n = (this.n || 0) + 1; return S; },
  // things tried on in the wardrobe do not pile up on the graphics card
  sweep(keep) { const base = new Set([keep, ...OP_IDS.map(o => this.key(this.spec(o)))]), L = Object.values(this.suits).filter(S => !S.use && !base.has(S.key)).sort((a, b) => b.at - a.at); for (const S of L.slice(2)) { delete this.suits[S.key]; delete this.pics[S.key]; S.tex.dispose(); if (S.nrm) S.nrm.dispose(); for (const k in S.geo) S.geo[k].dispose(); for (const k in S.vests) S.vests[k].dispose(); for (const k in this.mats) if (this.mats[k].userData.suit === S) { (this.mats[k].userData.f || this.mats[k]).dispose(); this.mats[k].dispose(); delete this.mats[k]; } } },
  frame(S) {
    const root = new THREE.Group(), b = {}, B = PEOPLE.bones, O = S.bones; root.rotation.x = -Math.PI / 2; root.scale.setScalar(.01); for (const [n, p, x, y, z, i, j, k, w] of PEOPLE.nodes) { const o = b[n] = new THREE.Bone(); o.name = n; o.position.set(x, y, z); o.quaternion.set(i, j, k, w); (p ? b[p] : root).add(o); }
    B.forEach((n, i) => b[n].position.set(O[i][0], O[i][1], O[i][2])); const inv = S.inv || (S.inv = O.map(v => new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(v[6], v[7], v[8], v[9])).multiply(new THREE.Matrix4().makeTranslation(-v[3], -v[4], -v[5]))));
    return { root, b, skeleton: new THREE.Skeleton(B.map(n => b[n]), inv) };
  },
  // the sixteen dyes of a person. Cloth is painted grey (.30) and skin at .5, both take their colour here
  dye(s) {
    const c = { ...PLAIN, ...s.c }, V = (h, k) => { const q = new THREE.Color(h); return new THREE.Vector3(q.r / k, q.g / k, q.b / k); }, D = Array.from({ length: 16 }, () => new THREE.Vector3(1, 1, 1)); for (const k in PART) D[PART[k]] = V(c[k], .3); D[0] = V(s.tone, .5); D[12] = V(s.hc, .3); D[15] = V(s.hc, .3); return D;
  },
  mat(S, s) {
    const pat = { camo: 1, tiger: 1, river: 1, check: 2 }[s.pat] ?? (s.pat ? 3 : 0), k = S.key + '|' + [s.tone, s.hc, pat, JSON.stringify(s.c)].join('|'); if (this.mats[k]) return this.mats[k];
    const u = { dye: this.dye(s), pat }, m = this.mats[k] = new THREE.MeshStandardMaterial({ map: S.tex, normalMap: S.nrm, roughness: 1, metalness: 0, envMapIntensity: .9, side: THREE.DoubleSide, alphaTest: .4, alphaToCoverage: true }); if (S.nrm) m.normalScale.set(.8, .8); m.userData.suit = S; m.userData.far = () => m.userData.f || (m.userData.f = Worn.person(new THREE.MeshLambertMaterial({ map: S.tex, side: THREE.DoubleSide, alphaTest: .4 }), { ...u, far: 1 })); return Worn.person(m, u);
  },

  // ---- gear: bags and helmets from one picture
  raw: raw64,
  // 22 bytes a point: place, direction, part, place on the picture, bones, weights; then the triangles
  read(d) {
    const u = raw64(d.data), v = new DataView(u.buffer), n = d.n, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2), K = new Float32Array(n), J = new Uint8Array(n * 4), W = new Float32Array(n * 4), { mn, mx } = d;
    for (let i = 0; i < n; i++) { const a = i * 22; for (let e = 0; e < 3; e++) { P[i * 3 + e] = mn[e] + v.getUint16(a + e * 2, true) / 65535 * (mx[e] - mn[e]); N[i * 3 + e] = v.getInt8(a + 6 + e) / 127; } K[i] = u[a + 9]; T[i * 2] = v.getUint16(a + 10, true) / 65535; T[i * 2 + 1] = 1 - v.getUint16(a + 12, true) / 65535; for (let e = 0; e < 4; e++) { J[i * 4 + e] = u[a + 14 + e]; W[i * 4 + e] = u[a + 18 + e] / 255; } }
    for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['part', K, 1], ['skinIndex', J, 4], ['skinWeight', W, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(u.buffer.slice(n * 22)), 1)); return g;
  },
  // the same points with only some of the triangles
  cut(g, r) { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.setDrawRange(r[0], r[1]); return o; },
  get(k, make) { return this.geos[k] || (this.geos[k] = make()); },
  kitOf(n) { return n.startsWith('pack') ? Load.D.bag.kit[n] : PEOPLE.kit[n]; },
  gear(n, low) { const d = this.kitOf(n); return this.get(n + (low ? 1 : 0), () => this.cut(this.get(n, () => this.read(d)), d.rng[low ? 'f1' : 'f0'])); },
  // how gear that hangs on one bone is moved to fit this person
  seat(S, kind, over, m) { if (kind === 'pack') return m.makeTranslation(0, S.back[over] - .3, S.top); const h = S.bones[PEOPLE.bones.indexOf('Head')], k = Tailor.head(S); return m.makeScale(...k.s).setPosition(k.o[0] + h[3], k.o[1] + h[4], k.o[2] + h[5]); },
  gearDye(l) { return [0, l.top, l.two, l.leg, l.boot, l.trim, 0, 0, 0].map(c => { const q = new THREE.Vector3(1, 1, 1); if (c) { const k = new THREE.Color(c); q.set(k.r, k.g, k.b).divideScalar(.3); } return q; }); },
  cloth(map, dye, o) { const small = Thumbs.small, m = new THREE.MeshStandardMaterial({ map, roughness: .94, metalness: 0, envMapIntensity: .85, side: THREE.DoubleSide }); if (!small) { m.bumpMap = map; m.bumpScale = o.bump || .9; } const w = { dye, unit: o.unit || .01, kit: o.kit || 0 }; m.userData.far = () => m.userData.f || (m.userData.f = Worn.folk(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }), { ...w, far: 1 })); return Worn.folk(m, w); },
  // kind = vest, helm or pack; lying = on the ground, in metres
  kitMat(kind, lv, lying, sex = 'M') {
    const k = kind + lv + (lying ? 'l' : '') + (kind === 'vest' ? sex : ''), bag = kind === 'pack', c = KIT[kind === 'strap' ? 'pack' : kind][lv], d = kind === 'helm' ? '#1d1d1b' : kind === 'vest' ? '#' + new THREE.Color(c).multiplyScalar(.8).getHexString() : '#2b2a24'; if (this.mats[k]) return this.mats[k]; let map = bag ? this.pics.bag : this.pics.kit; if (kind === 'vest') { map = this.pics['vest' + sex]; if (!map) { map = this.pics['vest' + sex] = new THREE.CanvasTexture((() => { const im = Load.D['p.vest' + sex].p, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalAlpha = .8; g.globalCompositeOperation = 'lighten'; g.fillStyle = '#5c5c58'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'darken'; g.fillStyle = '#9a9a92'; g.fillRect(0, 0, c.width, c.height); return c; })()); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true; } }
    return this.mats[k] = this.cloth(map, this.gearDye({ top: c, two: d, leg: c, boot: c, trim: '#4a4434' }), { unit: lying ? 1 : .01, kit: kind === 'helm' ? 2 : 1, bump: kind === 'helm' ? .35 : .9 });
  },
  // the same piece lying on the ground or in a menu picture: metres, y up, standing on 0
  item(kind, lv) {
    let g, r; if (kind === 'vest') { g = Tailor.vest(this.suit(this.spec(Object.keys(CAST).find(o => CAST[o].sex === 'M' && this.has(o)))), lv, 0); r = [0, g.index.count]; } else { const d = this.kitOf(kind + lv); g = this.get(kind + lv, () => this.read(d)); r = d.rng.f0; }
    const p = g.attributes.position, n = g.attributes.normal, N = p.count, P = new Float32Array(N * 3), Q = new Float32Array(N * 3), o = new THREE.BufferGeometry(); g.computeBoundingBox(); const b = g.boundingBox, cy = (b.min.y + b.max.y) / 2;
    for (let i = 0; i < N; i++) { const f = kind === 'pack' ? -1 : 1; P.set([-p.getX(i) / 100 * f, (p.getZ(i) - b.min.z) / 100, (p.getY(i) - cy) / 100 * f], i * 3); Q.set([-n.getX(i) * f, n.getZ(i), n.getY(i) * f], i * 3); } o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); o.setAttribute('uv', g.attributes.uv); o.setAttribute('part', g.attributes.part); o.setIndex(new THREE.BufferAttribute(g.index.array.slice(r[0], r[0] + r[1]), 1)); return o;
  },
};
