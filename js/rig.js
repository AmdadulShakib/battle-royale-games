'use strict';
// Weapon models and the animated soldier rig (skinned model + aim, crouch, parachute poses solved with IK).
const Models = {
  guns: {}, items: {},
  async load() {
    this.clips = {}; this.moves();
    this.gunMat = this.metal();
    this.itemMat = Worn.item(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: .04 }));
    for (const id of [...Object.keys(GUNS), 'dao']) this.guns[id] = this.gun(id);
    this.buildItems(); this.bits();
  },
  // movement recorded from real people, see lib/motion.data.js: one clip per kind, plus how the bones lie when the soldier stands in a T
  moves() {
    const M = MOTION, raw = atob(M.data), u = new Uint8Array(raw.length), names = M.bones; for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i); const D = new Int16Array(u.buffer), nb = M.bones.length, st = nb * 3 + 3;
    this.gait = M.clips; for (const n in M.clips) {
      const c = M.clips[n], T = new Float32Array(c.n), H = new Float32Array(c.n * 3), Q = M.bones.map(() => new Float32Array(c.n * 4)); c.T = (c.n - 1) / c.fps;
      for (let i = 0; i < c.n; i++) { let a = c.at + i * st; T[i] = i / c.fps; for (let e = 0; e < 3; e++) H[i * 3 + e] = D[a++] / 100; for (let b = 0; b < nb; b++) { const q = Q[b], j = i * 4; let x = D[a++] / 32767, y = D[a++] / 32767, z = D[a++] / 32767, w = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)); if (i && x * q[j - 4] + y * q[j - 3] + z * q[j - 2] + w * q[j - 1] < 0) { x = -x; y = -y; z = -z; w = -w; } q[j] = x; q[j + 1] = y; q[j + 2] = z; q[j + 3] = w; } }
      this.clips[n] = new THREE.AnimationClip(n, c.T, [new THREE.VectorKeyframeTrack('Hips.position', T, H), ...names.map((b, i) => new THREE.QuaternionKeyframeTrack(b + '.quaternion', T, Q[i]))]);
    }
    const arm = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2); this.r0 = {}; this.ri = {}; for (const [n, p, , , , x, y, z, w] of PEOPLE.nodes) { const q = this.r0[n] = (p ? this.r0[p] : arm).clone().multiply(new THREE.Quaternion(x, y, z, w)); this.ri[n] = q.clone().invert(); }
    // breathing at rest, fingers included
    { const I = PEOPLE.idle, u2 = Uint8Array.from(atob(I.data), c => c.charCodeAt(0)), E = new Int16Array(u2.buffer), nb2 = I.names.length, T = new Float32Array(I.n), H = new Float32Array(I.n * 3), Q = I.names.map(() => new Float32Array(I.n * 4)); let a = 0; for (let i = 0; i < I.n; i++) { T[i] = i / (I.n - 1) * I.T; for (let e = 0; e < 3; e++) H[i * 3 + e] = E[a++] / 100; for (let b = 0; b < nb2; b++) { const x = E[a++] / 32767, y = E[a++] / 32767, z = E[a++] / 32767; Q[b].set([x, y, z, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z))], i * 4); } } this.clips.Idle = new THREE.AnimationClip('Idle', I.T, [new THREE.VectorKeyframeTrack('Hips.position', T, H), ...I.names.map((n, i) => new THREE.QuaternionKeyframeTrack(n + '.quaternion', T, Q[i]))]); }
    // at rest the arms hang down as they do in the middle of a walk, instead of standing off with the hands on the hips
    for (const c of [this.clips.Idle, this.clips.idle]) for (const t of c.tracks) if (/^(Left|Right)(Arm|ForeArm|Hand)\.q/.test(t.name)) { const w = this.clips.walk.tracks.find(q => q.name === t.name); if (!w) continue; const m = new THREE.Quaternion(0, 0, 0, 0), v = w.values, q = new THREE.Quaternion(); for (let i = 0; i < v.length; i += 4) { const g = i && v[i] * v[0] + v[i + 1] * v[1] + v[i + 2] * v[2] + v[i + 3] * v[3] < 0 ? -1 : 1; m.x += v[i] * g; m.y += v[i + 1] * g; m.z += v[i + 2] * g; m.w += v[i + 3] * g; } m.normalize(); for (let i = 0; i < t.values.length; i += 4) q.fromArray(t.values, i).slerp(m, .8).toArray(t.values, i); }
  },
  // a move for the legs of this person: the hips ride as high as the legs are long
  clip(S, n) { const C = this.fits || (this.fits = {}), k = S.body + n; if (!C[k]) { const c = this.clips[n], [h, ...r] = c.tracks, f = S.hip; C[k] = new THREE.AnimationClip(n, c.duration, [new THREE.VectorKeyframeTrack(h.name, h.times, h.values.map(v => v * f)), ...r]); } return C[k]; },
  matOf(id) { const m = /^(vest|helm|pack)(\d)$/.exec(id); return m ? Folk.kitMat(m[1], +m[2], 1) : ATTACH[id] ? this.gunMat : this.itemMat; },
  merge(parts) {
    return THREE.mergeGeometries(parts.map(([g, col]) => {
      g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
    }));
  },
  buildItems() {
    const B = (x, y, z, w, h, l, c) => [new THREE.BoxGeometry(w, h, l).translate(x, y, z), c], C = (x, y, z, r, h, c, s = 14) => [new THREE.CylinderGeometry(r, r, h, s).translate(x, y, z), c], I = this.items;
    const ammo = (c, t) => this.merge([B(0, .08, 0, .26, .16, .17, c), B(0, .168, 0, .27, .02, .18, '#2a2d28'), B(0, .09, .087, .14, .07, .004, t)]);
    I.light = ammo('#5c6a3a', '#e3d9a8'); I.rifle = ammo('#7a5a2c', '#efd9a0'); I.shell = ammo('#7e2d22', '#f0d8c0'); I.heavy = ammo('#3a4656', '#d5dbe2');
    I.med = this.merge([B(0, .11, 0, .34, .22, .22, '#e8e2d2'), B(0, .11, .112, .13, .04, .004, '#2c7a55'), B(0, .11, .112, .04, .13, .005, '#2c7a55'), B(0, .235, 0, .12, .025, .03, '#33403a')]);
    I.band = this.merge([C(0, .05, 0, .07, .1, '#efe8d8'), C(0, .05, 0, .025, .102, '#b9ad94')]); I.cha = this.merge([C(0, .13, 0, .055, .24, '#a63a26'), C(0, .275, 0, .045, .05, '#d9d2c0'), C(0, .05, 0, .057, .03, '#d9d2c0')]);
    const F = (x, y, z, r, d, c, s = 18) => [new THREE.CylinderGeometry(r, r, d, s).rotateX(Math.PI / 2).translate(x, y, z), c]; I.wall = this.merge([B(0, .19, 0, .46, .34, .03, '#1d8076'), B(0, .345, 0, .48, .05, .036, '#c23a24'), B(0, .035, 0, .48, .05, .036, '#c23a24'), F(0, .19, .001, .1, .036, '#f2b134'), F(0, .19, .002, .07, .038, '#d9512a'), F(-.17, .2, .001, .035, .036, '#f4d9a0', 8), F(.17, .2, .001, .035, .036, '#f4d9a0', 8), B(0, .385, 0, .44, .03, .03, '#8ff5e2'), B(-.245, .19, 0, .025, .38, .045, '#6b4a2a'), B(.245, .19, 0, .025, .38, .045, '#6b4a2a')]);
    I.nade = this.merge([[new THREE.SphereGeometry(.055, 12, 10).scale(1, 1.2, 1).translate(0, .07, 0), '#3d4a30'], C(0, .145, 0, .018, .04, '#9aa0a0'), B(.03, .12, 0, .012, .08, .018, '#9aa0a0'), [new THREE.TorusGeometry(.056, .006, 5, 16).rotateX(1.57).translate(0, .075, 0), '#d9472f']]);
    I.smoke = this.merge([C(0, .08, 0, .042, .14, '#7f8c86'), C(0, .08, 0, .0428, .035, '#e2ddcf'), C(0, .158, 0, .024, .02, '#40484a'), C(0, .18, 0, .012, .03, '#9aa0a0'), B(.03, .14, 0, .01, .1, .016, '#9aa0a0')]);
    I.flash = this.merge([C(0, .08, 0, .036, .13, '#2c3438', 6), C(0, .02, 0, .044, .022, '#c9a23c', 6), C(0, .14, 0, .044, .022, '#c9a23c', 6), C(0, .172, 0, .012, .03, '#9aa0a0'), B(.028, .135, 0, .01, .09, .016, '#9aa0a0')]);
    for (let l = 1; l < 4; l++) {
      for (const k of ['vest', 'helm', 'pack']) I[k + l] = Folk.item(k, l);
    }
  },
};

const _a = V3Lazy(), _b = V3Lazy(), _c = V3Lazy(), _d = V3Lazy(), _e = V3Lazy(), _f = V3Lazy(), _g = V3Lazy(), _h = V3Lazy();
function V3Lazy() { return new THREE.Vector3(); }
const _q4 = new THREE.Quaternion(), _q5 = new THREE.Quaternion(), _cq = new THREE.Quaternion(), _hq = new THREE.Quaternion(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _m = new THREE.Matrix4(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');

const _RX = new THREE.Vector3(1, .04, -.04), _RY = new THREE.Vector3(-.04, -.27, -.95), _LX = new THREE.Vector3(-.25, -1, .1), _LY = new THREE.Vector3(.8, .1, -.6), _PX = new THREE.Vector3(-1, .05, -.15), _PY = new THREE.Vector3(.12, -.22, -.95), _MX = new THREE.Vector3(-.35, -.25, -.9), _MY = new THREE.Vector3(.85, .35, -.4), _hx = new THREE.Vector3(), _hy = new THREE.Vector3(); // hands on a gun: back of the hand, fingers

// How a hand closes on a thing. The palm is laid on it, then every finger bends joint by joint until it touches; the thumb comes from the other side.
// In a hand the fingers run along y, the palm looks to -x and the first finger is on the thumb's side. Lengths in cm, result in the frame of the thing.
const Grasp = {
  F: ['Index', 'Middle', 'Ring', 'Pinky'], R: [.78, .8, .76, .66],
  // bone lengths of this pair of hands
  hand(b, S) { const o = {}; for (const n of [...this.F, 'Thumb']) o[n] = [1, 2, 3, 4].map(i => { const j = b[S + 'Hand' + n + (i > 3 ? 3 : i)], p = i > 3 ? j.children[0] : j; return p ? p.position.clone() : V3(0, 2, 0); }); return o; },
  // triangles near the hand, as numbers
  near(geo, c, r) { const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, T = []; for (let i = 0; i < n; i += 3) { const t = []; let a = 9, b = 9, d = 9, A = -9, B = -9, D = -9; for (let j = 0; j < 3; j++) { const q = I ? I.getX(i + j) : i + j, x = P.getX(q), y = P.getY(q), z = P.getZ(q); t.push(x, y, z); a = Math.min(a, x); A = Math.max(A, x); b = Math.min(b, y); B = Math.max(B, y); d = Math.min(d, z); D = Math.max(D, z); } if (a < c.x + r && A > c.x - r && b < c.y + r && B > c.y - r && d < c.z + r && D > c.z - r) T.push({ t: new THREE.Triangle(V3(t[0], t[1], t[2]), V3(t[3], t[4], t[5]), V3(t[6], t[7], t[8])), a, A, b, B, d, D }); } return T; },
  hits(T, p, r) { for (const q of T) { if (q.o) { if (q.o.distanceToSquared(p) < (q.r + r) ** 2) return true; continue; } if (p.x < q.a - r || p.x > q.A + r || p.y < q.b - r || p.y > q.B + r || p.z < q.d - r || p.z > q.D + r) continue; if (q.t.closestPointToPoint(p, _h).distanceToSquared(p) < r * r) return true; } return false; },
  // y, x = where fingers and back of the hand point; at = the wrist, or the point that lies in the palm when `reach` (cm from the wrist) is given; trig = first finger lies along the trigger
  solve(geo, H, S, scale, y, x, at, reach, trig, balls) {
    const Y = y.clone().normalize(), X = x.clone().addScaledVector(Y, -x.dot(Y)).normalize(), Z = V3().crossVectors(X, Y), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)), s = S === 'Right' ? 1 : -1, p = at.clone(); if (reach) p.addScaledVector(Y, -reach * scale);
    const T = this.near(geo, p.clone().addScaledVector(Y, 10 * scale), .2).concat(balls || []), W = v => v.multiplyScalar(scale).applyQuaternion(q).add(p), hit = (v, r) => this.hits(T, W(v), r * scale);
    // the palm: from outside until it touches
    p.addScaledVector(X, 7 * scale); for (let i = 0; i < 90; i++) { let on = false; for (const u of [6, 8, 10, 11.6]) for (const w of trig ? [-3, -1, 1] : [-2.6, 0, 2.6]) if (hit(V3(-.2, u, w * s), 1.25)) on = true; if (on) break; p.addScaledVector(X, -.15 * scale); if (i === 89) p.addScaledVector(X, 6.5 * scale); }
    const out = { p, q, f: [], t: [], b: [] }, Zq = a => new THREE.Quaternion().setFromAxisAngle(_z, a);
    this.F.forEach((n, k) => { const L = H[n], a = [-.12, 0, 0], stop = [1.65, 1.85, 1.25], done = [0, 0, 0]; if (trig && !k) { out.f.push([.3, .62, .42]); return; }
      for (let i = 0; i < 80 && !(done[0] && done[1] && done[2]); i++) { for (let j = 0; j < 3; j++) if (!done[j]) { a[j] += [.045, .05, .032][j]; if (a[j] > stop[j]) done[j] = 1; } const v = L[0].clone(), u = new THREE.Quaternion(); for (let j = 0; j < 3; j++) { u.multiply(Zq(a[j])); const g = L[j + 1].clone().applyQuaternion(u); let on = false; for (const e of j ? [.4, .75, 1] : [.55, .95]) if (hit(v.clone().addScaledVector(g, e), this.R[k])) on = true; if (on) for (let m = 0; m <= j; m++) done[m] = 1; v.add(g); } } out.f.push(a); });
    // a finger caught on the guard follows the one beside it
    for (let k = 3; k >= 0; k--) if (!(trig && !k) && out.f[k][0] < .55 && (trig || trig === 0 || balls)) { const g = out.f.slice(k + 1).find(a => a[0] >= .55); out.f[k] = g ? g.map((v, i) => v * [.97, 1, 1][i]) : [1.05, 1.3, .7]; }
    this.F.forEach((n, k) => { const L = H[n], v = L[0].clone(), u = new THREE.Quaternion(); for (let j = 0; j < 3; j++) { u.multiply(Zq(out.f[k][j])); const g = L[j + 1].clone().applyQuaternion(u); for (const e of [.35, .8]) out.b.push({ o: W(v.clone().addScaledVector(g, e)), r: .75 * scale }); v.add(g); } }); for (const u of [5, 7.5, 10]) for (const w of [-2.4, 0, 2.4]) out.b.push({ o: W(V3(0, u, w)), r: 1.2 * scale });
    // the thumb: stands away from the palm and closes toward the fingers
    const L = H.Thumb, D = (trig !== undefined ? [V3(-.86, .3, .22 * s), V3(-.98, .1, -.1 * s), V3(-.98, .1, -.12 * s)] : [V3(-.8, .12, .6 * s), V3(-.95, .1, .3 * s), V3(-.97, .1, .2 * s)]).map(v => v.normalize()), c = [0, 0, 0], done = [0, 0, 0], stop = [1, 1.5, 2.1];
    for (let i = 0; i < 70 && !(done[0] && done[1] && done[2]); i++) { for (let j = 0; j < 3; j++) if (!done[j]) { c[j] = Math.max(c[j] + [.03, .04, .055][j], j ? c[j - 1] : 0); if (c[j] > stop[j]) done[j] = 1; } const v = L[0].clone(); for (let j = 0; j < 3; j++) { const g = D[j].clone().applyAxisAngle(_z, -c[j]).multiplyScalar(L[j + 1].length()); let on = false; for (const e of j ? [.45, .8, 1.05] : [.9]) if (hit(v.clone().addScaledVector(g, e), .85)) on = true; if (on) for (let m = 0; m <= j; m++) done[m] = 1; v.add(g); } }
    const w = new THREE.Quaternion(); for (let j = 0; j < 3; j++) { const g = D[j].clone().applyAxisAngle(_z, -c[j]).applyQuaternion(w.clone().invert()), e = new THREE.Quaternion().setFromUnitVectors(L[j + 1].clone().normalize(), g); out.t.push(e); w.multiply(e); } return out;
  },
  // the holds of one gun for one build of body: r = on the grip, l = under the fore-end or on a front grip, m = round the magazine
  of(G, rig) {
    const C = G.holds || (G.holds = {}), k = rig.suit.body, n = this.kin && this.kin[rig.suit.sex], o = n && n !== k ? '~' + n : k; if (C[k]) return C[k]; if (C[o]) return C[o];
    // the same gun with another sight is held in the same way
    const S = this.S || (this.S = {}), id = k => [rig.weapon, k, G.post ? 1 : 0, ...[...(G.fore || []), G.bed || 0, ...(G.hold || [])].map(n => (+n).toFixed(2))].join(), i = id(k); if (o !== k && !S[i] && S[id(n)]) return C[o] = S[id(n)]; return C[k] = S[i] || (S[i] = this.fit(G, rig, k));
  },
  // On the start island: one gun at a time, so that nothing has to be worked out in the middle of a fight
  // The player's body and one of the other sex are worked out; in a match the others with that sex use the same grip (kin)
  *ahead(list) { const N = this.kin = {}; for (const a of list) { const r = a.rig, k = r.suit.body, x = r.suit.sex; if (N[x]) continue; N[x] = k; for (const g of Object.keys(GUNS)) for (const att of [{}, { grip: 'grip' }]) { const w = r.weapon, G = Models.gun(g, att); r.weapon = g; if (!(G.holds && G.holds[k])) { this.of(G, r); r.weapon = w; yield; } r.weapon = w; } } },
  fit(G, rig, k) {
    const C = {}, b = rig.b; b.RightHand.updateWorldMatrix(true, false); const c = b.RightHand.matrixWorld.getMaxScaleOnAxis(), R = this.H || (this.H = {}), hr = R[k + 'R'] || (R[k + 'R'] = this.hand(b, 'Right')), hl = R[k + 'L'] || (R[k + 'L'] = this.hand(b, 'Left')), arm = (b.LeftForeArm.position.length() + b.LeftHand.position.length()) * c, o = [0, G.fore[1], Math.max(G.fore[2], -arm * .56)], dao = G === Models.guns.dao, M = G.hold;
    let r = this.solve(G.geo, hr, 'Right', c, _RY, _RX, V3(.022, dao ? .004 : -.027, dao ? .112 : .08), 0, dao ? 0 : 1); if (!dao && r.f[2][0] > 1.45 && r.f[3][0] > 1.45) r = this.solve(G.geo, hr, 'Right', c, V3(-.05, -.6, -.8), _RX, V3(.022, .022, .108), 0, 1); if (dao) return C[k] = { r };
    const l = G.pist ? this.solve(G.geo, hl, 'Left', c, _PY, _PX, V3(-.06, -.052, .072), 0, undefined, r.b) : G.post ? this.solve(G.geo, hl, 'Left', c, _PY, _PX, V3(0, Math.max(o[1], G.bed + .045), o[2]), 9.5) : this.solve(G.geo, hl, 'Left', c, _LY, _LX, V3(0, G.bed, o[2]), 9.4);
    return C[k] = { r, l, m: this.solve(G.loose ? G.loose() : G.geo, hl, 'Left', c, _MY, _MX, V3(...M), 9.5) };
  },
};
const _z = new THREE.Vector3(0, 0, 1);

class Rig {
  constructor(opId, scene, look = 0) {
    // while the picture is drawn, the bones of people nobody sees are left alone
    this.scene = scene; this.op = opId; this.spec = Folk.spec(opId, look); this.suit = Folk.suit(this.spec); this.suit.use++; this.low = 0; this.root = new THREE.Group(); const up = this.root.updateMatrixWorld; this.root.updateMatrixWorld = function (f) { if (this.visible || !Rig.idle) up.call(this, f); }; this.inner = new THREE.Group(); this.root.add(this.inner);
    const F = Folk.frame(this.suit), B = this.b = F.b; this.model = F.root; this.skel = F.skeleton; this.inner.add(this.model);
    const put = (geo, mat) => { const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.mat = mat; this.model.add(m); m.bind(this.skel, new THREE.Matrix4()); return m; }; const S = this.suit; this.skin = put(Tailor.geo(S, 0), Folk.mat(S, this.spec)); this.vest = put(Tailor.vest(S, 1, 0), Folk.kitMat('vest', 1, 0, S.sex)); this.helm = put(Folk.gear('helm1'), Folk.kitMat('helm', 1)); this.pack = put(Folk.gear('pack0'), Folk.kitMat('pack', 0)); this.strap = put(Tailor.strap(S, 0), Folk.kitMat('strap', 0)); this.strap.castShadow = false; this.meshes = [this.skin, this.vest, this.helm, this.pack, this.strap]; this.lv = [0, 0, 0];
    this.mixer = new THREE.AnimationMixer(this.model); this.act = {}; this.wt = {}; this.tw = {}; for (const n of GAITS) { const a = this.mixer.clipAction(Models.clip(S, n)); a.play(); this.wt[n] = this.tw[n] = n === 'Idle' ? 1 : 0; a.setEffectiveWeight(this.wt[n]); this.act[n] = a; } this.ph = Math.random(); this.hot = this.rdy = this.move = this.turnK = this.acc = this.v0 = 0; this.gp = V3(); this.gq = new THREE.Quaternion(); this.arms = ['Left', 'Right'].flatMap(s => ['Shoulder', 'Arm', 'ForeArm', 'Hand'].map(n => ({ b: B[s + n], q: new THREE.Quaternion(), s }))); this.mixer.update(Math.random() * 3);
    this.gun = new THREE.Group(); this.gunMesh = new THREE.Mesh(Models.guns.dao.geo, Models.gunMat); this.gunMesh.castShadow = true; this.clip = new THREE.Mesh(Models.guns.dao.geo, Models.gunMat); this.clip.visible = false; this.bomb = new THREE.Mesh(Models.items.nade, Models.itemMat); this.bomb.visible = false; this.root.add(this.bomb); this.jolt = 0; this.gun.add(this.gunMesh, this.clip); this.root.add(this.gun); this.weapon = 'dao'; this.G = Models.guns.dao; this.slung = new THREE.Mesh(Models.guns.dao.geo, Models.gunMat); this.sling = new THREE.Group(); this.sling.position.set(-15, -22, -17); this.sling.rotation.set(1.62, .16, 0, 'ZXY'); this.sling.scale.setScalar(100); this.slung.visible = false; this.sling.add(this.slung); B.Spine2.add(this.sling); this.setGear(0, 0, 0);
    this.kick = 0; this.crouch = 0; this.aim = 0; this.leg = 0; this.lean = 0; this.fall = 0; this.t = Math.random() * 9;
    scene.add(this.root);
  }
  dispose() { this.scene.remove(this.root); if (this.chute) this.scene.remove(this.chute); this.mixer.stopAllAction(); this.skel.dispose(); this.suit.use--; }
  // g = gun in hand or null for the dao, back = gun on the back; both { id, att }
  setGun(g, back, bare = false) { this.bare = bare; this.weapon = g ? g.id : 'dao'; const G = this.G = g ? Models.gun(g.id, g.att) : Models.guns.dao, K = q => Models.skin(q && this.skinOf ? this.skinOf(q.id) : 0); this.gunMesh.material = this.clip.material = K(g); if (back) this.slung.material = K(back); this.cut = false; this.clip.visible = false; this.gunMesh.geometry = G.geo; this.tmpBack = false; this.slung.visible = !!back; if (back) { const q = Models.gun(back.id, back.att); this.slung.geometry = q.geo; this.slung.position.z = -(q.muz + .3) / 2; } }
  // take the magazine (or pump handle) off the model so the left hand can carry it
  split(on) { const G = this.G; if (!G.bare) on = false; if (on !== this.cut) { this.cut = on; this.gunMesh.geometry = on ? G.bare() : G.geo; if (on) this.clip.geometry = G.loose(); this.clip.visible = on; } return on; }
  // levels of vest, helmet and bag; there is always a bag, level 0 is the small one. The gun on the back hangs beside it
  setGear(v, h, p) {
    this.lv = [v, h, p]; const S = this.suit, o = v ? 1 : 0; if (v) Tailor.vest(S, v, 0); this.vest.visible = v > 0; if (v) this.vest.mat = Folk.kitMat('vest', v, 0, S.sex); this.helm.visible = h > 0; if (h) { this.helm.mat = Folk.kitMat('helm', h); Folk.seat(S, 'helm', o, this.helm.bindMatrix); }
    this.pack.mat = Folk.kitMat('pack', p); this.strap.mat = Folk.kitMat('strap', p); Folk.seat(S, 'pack', o, this.pack.bindMatrix); this.sling.position.set(-BAG_W[p] - 3, -22, S.back[o] - S.bones[3][4] - 5 - p); this.tone(); this.fit();
  }
  // low = 0 close, 1 some way off, 2 far away; thin = through a scope in the middle of a fight
  detail(low, plain, thin = false) { if (low !== this.low || thin !== this.thin) { this.low = low; this.thin = thin; this.fit(); } if (plain !== this.plain) { this.plain = plain; this.tone(); } }
  // plain = a cheaper surface, for people more than a few steps away
  tone() { for (const m of this.meshes) m.material = this.plain ? m.mat.userData.far() : m.mat; }
  fit() { const [v, h0, p] = this.lv, l = this.low, h = this.thin ? 0 : h0; this.vest.visible = v > 0 && !this.thin; this.helm.visible = h > 0; this.skin.geometry = Tailor.geo(this.suit, l, h > 0, v > 0 && !this.thin); if (v) this.vest.geometry = Tailor.vest(this.suit, v, l); if (h) this.helm.geometry = Folk.gear('helm' + h, l); this.pack.geometry = Folk.gear('pack' + p, l); this.strap.visible = !l; if (!l) this.strap.geometry = Tailor.strap(this.suit, v ? 1 : 0); }
  // rotate `bone` by world-space quaternion q
  // One step of the recorded moves. three.js writes a bone only when its recorded value changed, so on the stage, where the
  // soldier stands still, everything added on top (breath, hands, look) would pile up frame after frame: put the bones back first
  mix(dt) {
    if (this.still === undefined) return this.mixer.update(dt); const L = this.bones0 || (this.bones0 = Object.values(this.b).filter(o => o && o.isBone)), P = this.pose0; if (P) L.forEach((o, i) => { o.quaternion.copy(P[i].q); o.position.copy(P[i].p); }); this.mixer.update(dt); if (P) L.forEach((o, i) => { P[i].q.copy(o.quaternion); P[i].p.copy(o.position); }); else this.pose0 = L.map(o => ({ q: o.quaternion.clone(), p: o.position.clone() }));
  }
  turn(bone, q) { bone.getWorldQuaternion(_q2); _q2.premultiply(q); bone.parent.getWorldQuaternion(_q3).invert(); bone.quaternion.copy(_q3.multiply(_q2)); bone.updateMatrixWorld(true); }
  // A shoulder sinks and comes in as its arm goes down; left where it is with the arms spread, it stands out like a pad under the clothes
  droop(k) {
    if (!k) return; const b = this.b; for (const [S, q] of [['Left', -1], ['Right', 1]]) {
      const A = b[S + 'Arm'], o = A.droop || (A.droop = { p: A.position.clone(), d: .8, v: V3(-q * Rig.DROOP[0], -Rig.DROOP[1], 0).applyQuaternion(this.facing('Spine2', _cq)).applyQuaternion(b[S + 'Shoulder'].getWorldQuaternion(_q3).invert()) });
      _a.setFromMatrixPosition(A.matrixWorld); _b.setFromMatrixPosition(b[S + 'ForeArm'].matrixWorld).sub(_a).normalize().applyQuaternion(this.facing('Spine2', _cq).invert()); o.d = lerp(o.d, smooth(.25, -.75, _b.y), k); A.position.copy(o.p).addScaledVector(o.v, o.d);
    }
  }
  // Two-bone IK: place `end` at world point t, bending toward pole
  ik(up, lo, end, t, pole) {
    const A = _a.setFromMatrixPosition(up.matrixWorld), B = _b.setFromMatrixPosition(lo.matrixWorld), C = _c.setFromMatrixPosition(end.matrixWorld), l1 = A.distanceTo(B), l2 = B.distanceTo(C), dir = _d.subVectors(t, A); let L = dir.length(); dir.divideScalar(L || 1); L = clamp(L, .05, (l1 + l2) * .999);
    const cs = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), sn = Math.sqrt(1 - cs * cs), p = _e.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize(), E = _f.copy(A).addScaledVector(dir, cs * l1).addScaledVector(p, sn * l1), T = _h.copy(A).addScaledVector(dir, L);
    this.turn(up, _q.setFromUnitVectors(_g.subVectors(B, A).normalize(), E.sub(A).normalize())); B.setFromMatrixPosition(lo.matrixWorld); C.setFromMatrixPosition(end.matrixWorld);
    this.turn(lo, _q.setFromUnitVectors(_g.subVectors(C, B).normalize(), T.sub(B).normalize()));
  }
  // A change of stance glides: the last pose is kept and blended into the new one.
  // s: {x,y,z,yaw,pitch,speed,moveYaw,crouch,prone,slide,climb,tilt,dip,hop,ads,state,grounded,melee,reload,busy,armed,cheer}, in the air also {vx,vy,vz,dive}
  update(dt, s) {
    const lay = s.state === 'ground' && s.prone, flat = !s.emote && s.state === 'ground' && !s.slide && s.grounded; if (lay !== this.lay0) { this.kneel = this.lay0 === undefined || !flat ? 0 : lay ? .2 : .24; this.lay0 = lay; } this.kneel = flat ? Math.max(0, this.kneel - dt) : 0; const m = s.emote ? 'emote' : s.state !== 'ground' ? s.state : this.kneel > 0 ? 'kneel' : s.prone ? 'prone' : s.slide ? 'slide' : 'stand', K = this.keep || (this.keep = BLEND.map(n => ({ b: this.b[n], q: new THREE.Quaternion(), f: new THREE.Quaternion() })).filter(o => o.b).concat([this.inner, this.gun].map(o => ({ b: o, q: new THREE.Quaternion(), f: new THREE.Quaternion(), p: V3(), g: V3() })))), h = this.b.Hips, H = this.hipK || (this.hipK = { p: V3(), g: V3() });
    if (m !== this.mode) { const t = this.mode && GLIDE[this.mode] && GLIDE[m]; this.fadeT = this.fadeL = t || 0; if (t) { for (const o of K) { o.f.copy(o.q); if (o.p) o.g.copy(o.p); } H.g.copy(H.p); } if (this.mode === 'climb' || m === 'climb' || this.mode === 'emote' || m === 'emote') this.onBack(m === 'emote' || m === 'climb' && !(s.climb && s.climb.low && !s.climb.win)); if (this.mode === 'emote') Emote.end(this); this.mode = m; }
    this.pose(dt, s); if (this.fadeT > 0) { this.fadeT -= dt; const e = smooth(0, 1, this.fadeT / this.fadeL); for (const o of K) { o.b.quaternion.slerp(o.f, e); if (o.p) o.b.position.lerp(o.g, e); } h.position.lerp(H.g, e); } for (const o of K) { o.q.copy(o.b.quaternion); if (o.p) o.p.copy(o.b.position); } H.p.copy(h.position);
  }
  // both hands needed: hang the gun on the back
  onBack(on) { if (on) { if (this.slung.visible || this.weapon === 'dao') return; this.tmpBack = true; this.slung.visible = true; this.slung.geometry = this.G.geo; this.slung.position.z = -(this.G.muz + .3) / 2; } else if (this.tmpBack) { this.tmpBack = false; this.slung.visible = false; } }
  pose(dt, s) {
    const b = this.b, st = s.state, k = 1 - Math.exp(-dt * 11), W = this.tw, on = st === 'ground' && !s.prone && !s.slide && !s.emote && !(this.kneel > 0); this.t += dt; this.root.position.set(s.x, s.y, s.z); this.bomb.visible = false; this.bomb.scale.setScalar(1);
    // Gun up and body turned to the aim while fighting. Otherwise the soldier faces where they are going and carries the gun across the chest.
    if (s.firing || s.ads) this.hot = 1.25; else if (s.toss > 0 || s.melee > 0) this.hot = .3; else this.hot = Math.max(0, this.hot - dt); const hot = this.hot > 0 || s.pose === 'aim', going = s.speed > .35 && on, want = hot || !going ? s.yaw : s.moveYaw; if (this.face === undefined || !on) this.face = s.yaw;
    const dy = angDiff(want, this.face), step = clamp(dy * (1 - Math.exp(-dt * (hot ? 24 : going ? 11 : 9))), -dt * (hot ? 30 : 13), dt * (hot ? 30 : 13)); this.face += step; const yr = clamp(step / Math.max(dt, .001), -8, 8); this.root.rotation.set(0, this.face, 0);
    this.rdy = lerp(this.rdy, hot ? 1 : s.reload > 0 ? .72 : s.pose === 'show' ? .2 : 0, 1 - Math.exp(-dt * (hot ? 19 : 7))); this.aim = lerp(this.aim, s.ads || s.firing ? 1 : hot ? .6 : 0, 1 - Math.exp(-dt * 15));
    this.crouch = lerp(this.crouch, s.crouch ? 1 : 0, k); this.dip = s.dip || 0; this.hop = lerp(this.hop || 0, s.hop ? 1 : 0, Math.min(1, dt * (s.hop ? 13 : 20))); if (s.hop && !this.hop0) this.lead = -(this.lead || 1); this.hop0 = s.hop; this.kick = Math.max(0, this.kick - dt * 9); this.jolt = Math.max(0, this.jolt - dt * 5.5);
    // which recorded walk or run, and how much of each
    for (const n in W) W[n] = 0; const v = on ? s.speed : 0, mv = smooth(.12, .85, v), rel = mv ? angDiff(s.moveYaw, this.face) : 0; let off = 0; this.move = lerp(this.move, mv, k);
    if (!on) W[s.emote ? 'idle' : 'Idle'] = 1; else {
      const fw = Math.cos(rel) > (this.bk ? .15 : -.25); this.bk = !fw; off = clamp(fw ? rel : angDiff(rel, Math.PI), -1.15, 1.15); W.idle = 1 - mv;
      if (s.crouch) { const a = fw ? .5 * smooth(.7, 1.7, v) : 0; W[fw ? 'cwalk' : 'cback'] = mv * (1 - a); W.jog = mv * a; } else { const sd = (1 - smooth(3, 4.3, v)) * smooth(.4, .92, Math.abs(Math.sin(rel))), q = mv * (1 - sd), a = smooth(1.5, 2.9, v), c = smooth(4.1, 5.7, v); W[rel > 0 ? 'left' : 'right'] = mv * sd; off *= 1 - sd; if (fw) { W.walk = q * (1 - a); W.jog = q * a * (1 - c); W.sprint = q * a * c; } else W.back = q; }
    }
    // standing still the feet stay planted and step round only when the body has turned far enough
    if (going || !on) { this.leg = lerp(this.leg, off, k); this.shuf = 0; } else { this.leg = clamp(this.leg - step, -1.25, 1.25); const lim = this.rdy > .5 ? .5 : .8; if (Math.abs(this.leg) > lim) this.shuf = 1; if (this.shuf) { this.leg *= Math.exp(-dt * 7); if (Math.abs(this.leg) < .07) this.shuf = 0; else { W.walk = .6; W.idle = .4; } } }
    let L = 0, n = 0; for (const g of GAITS) { const w = this.wt[g] = lerp(this.wt[g], W[g], k), c = Models.gait[g]; this.act[g].setEffectiveWeight(w < .004 ? 0 : w); if (c && c.sp > .3) { L += w * c.sp * c.T; n += w; } }
    this.ph = (this.ph + dt * (st === 'ground' && !s.grounded ? .15 : 1) * Math.min(2.5, this.shuf ? 1.05 : n > .01 ? v / (L / n) : 0)) % 1; for (const g of GAITS) { const c = Models.gait[g]; if (c && c.sp > .3) this.act[g].time = this.ph * c.T; } const calm = s.pose === 'show'; if (calm) this.act.idle.time = this.still ?? Rig.STILL; this.mix(!calm && (this.wt.idle > .01 || !on) ? dt : 0); for (const g of GAITS) { const c = Models.gait[g]; if (c && c.sp > .3) this.act[g].time = this.ph * c.T; }
    const run = this.wt.jog + this.wt.sprint, acc = clamp((v - this.v0) / Math.max(dt, .004), -26, 26); this.v0 = v; this.acc = lerp(this.acc, on && s.grounded ? acc * (Math.abs(rel) > 1.6 ? -1 : 1) : 0, 1 - Math.exp(-dt * 7)); this.roll = lerp(this.roll || 0, on && s.grounded ? clamp(yr * s.speed * .009, -.17, .17) : 0, 1 - Math.exp(-dt * 6)); this.lean = lerp(this.lean, s.sprint ? .1 : 0, k);
    this.inner.rotation.set(0, 0, 0); this.inner.position.set(0, 0, 0); this.gun.visible = true; this.droop(st === 'dead' ? 0 : k);
    if (st === 'dead') return this.drop(dt, s); this.fall = 0; if (s.emote) return Emote.play(this, dt, s);
    if (st === 'veh' && s.veh) return this.sit(dt, s, k); if (st === 'sky' || st === 'chute' || st === 'zip') return this.air(dt, s); if (st === 'climb') return s.climb.win ? this.window(dt, s, s.climb) : this.scale(dt, s, s.climb); if (this.kneel > 0) return this.knee(s, k); if (st === 'knocked' || s.prone) return this.lie(dt, s, k); if (s.slide) return this.skid(dt, s, k);
    // Legs. Shooting from a stand: left foot ahead, hips turned aside, knees soft. Speeding up leans in, braking leans back.
    const cr = this.crouch * (1 - Math.min(1, this.wt.cwalk + this.wt.cback)), hop = this.hop, gun = this.weapon !== 'dao', stand = this.rdy * (1 - this.move) * (gun ? 1 : .6), low = .4 * cr + .24 * this.dip * (1 - this.crouch * .6) + .07 * hop + .055 * stand * (1 - cr), side = -.42 * stand * (1 - this.crouch * .5) - .16 * this.rdy * this.move; this.side = side;
    this.inner.rotation.set(-clamp(this.acc * .011, -.13, .15) - this.lean, this.leg + side, this.roll); this.root.updateMatrixWorld(true);
    // the recorded runners bend far forward: stand the hips up, so that the knees come up in front
    const pel = .3 * run * (1 - hop); if (pel > .02 && this.low < 2) { const fy = () => Math.min(_g.setFromMatrixPosition(b.LeftFoot.matrixWorld).y, _h.setFromMatrixPosition(b.RightFoot.matrixWorld).y), y0 = fy(); this.turn(b.Hips, _q.setFromAxisAngle(this.dir(Math.cos(this.leg), 0, -Math.sin(this.leg)), pel)); this.sink(fy() - y0); }
    if (hop > .02) this.leap(s, hop, low); else {
      const near = !this.low && s.grounded && Math.abs(s.y) < 400, hl = near ? this.step('Left', s) : 0, hr = near ? this.step('Right', s) : 0; this.fl = lerp(this.fl || 0, hl, 1 - Math.exp(-dt * 16)); this.fr = lerp(this.fr || 0, hr, 1 - Math.exp(-dt * 16)); const dn = Math.max(0, -Math.min(this.fl, this.fr));
      if (low > .006 || stand > .02 || Math.abs(this.fl) + Math.abs(this.fr) > .012) {
        const F = _tgt[0].setFromMatrixPosition(b.LeftFoot.matrixWorld), R = _tgt[1].setFromMatrixPosition(b.RightFoot.matrixWorld), y = this.face + this.leg, fx = -Math.sin(y), fz = -Math.cos(y), rx = -fz, rz = fx, a = .2 * cr + .13 * stand * (1 - cr), c = .2 * cr + .15 * stand * (1 - cr), w = .05 * stand + .03 * cr;
        F.x += fx * a - rx * w; F.z += fz * a - rz * w; R.x += rx * w - fx * c; R.z += rz * w - fz * c; F.y += this.fl; R.y += this.fr + .075 * cr; b.LeftFoot.getWorldQuaternion(_q4); b.RightFoot.getWorldQuaternion(_q5); this.sink(low + dn); const pole = _tgt[2].set(fx, .1, fz); this.ik(b.LeftUpLeg, b.LeftLeg, b.LeftFoot, F, pole); this.ik(b.RightUpLeg, b.RightLeg, b.RightFoot, R, _tgt[2].set(fx + rx * .25 * stand, .1 - .5 * cr, fz + rz * .25 * stand));
        this.set(b.LeftFoot, _q4); if (cr > .01) _q5.premultiply(_q.setFromAxisAngle(_g.set(rx, 0, rz), -.95 * cr)); this.set(b.RightFoot, _q5);
      }
    }
    s.cheer ? this.cheer(s) : this.upper(s, dt, k, run);
  }
  // height of the ground under a foot, against the height the soldier stands at
  step(S, s) { const p = _h.setFromMatrixPosition(this.b[S + 'Foot'].matrixWorld), g = Col.ground(p.x, p.z, s.y + .2) - s.y; return Math.abs(g) < .42 ? g : 0; }
  // give a bone this place in the world
  set(bone, q, w = 1) { if (w < 1) { bone.getWorldQuaternion(_q2); _q2.slerp(q, w); } else _q2.copy(q); bone.parent.getWorldQuaternion(_q3).invert(); bone.quaternion.copy(_q3.multiply(_q2)); bone.updateMatrixWorld(true); }
  // how the chest (or head) is turned in the world; the identity looks along -z
  facing(n, o) { return this.b[n].getWorldQuaternion(o).multiply(Models.ri[n]); }
  // a point in the soldier's own frame (right, up, back) in world space, and a direction
  at(x, y, z) { return this.root.localToWorld(V3(x, y, z)); }
  dir(x, y, z) { return V3(x, y, z).applyQuaternion(this.root.quaternion); }
  hipTo(p) { const h = this.b.Hips; h.position.copy(h.parent.worldToLocal(p)); h.updateMatrixWorld(true); }
  foot(S, p, pole) { this.ik(this.b[S + 'UpLeg'], this.b[S + 'Leg'], this.b[S + 'Foot'], p, pole); }
  hand(S, p, pole) { this.ik(this.b[S + 'Arm'], this.b[S + 'ForeArm'], this.b[S + 'Hand'], p, pole); }
  // In the air after a jump: one knee drives up while running, both tuck when hopping on the spot; legs reach down before landing
  leap(s, k, low) {
    const y = this.face + this.leg, fx = -Math.sin(y), fz = -Math.cos(y), run = smooth(1, 3.4, s.speed) * (Math.abs(angDiff(s.moveYaw, this.face)) > 1.75 ? -.4 : 1), dn = smooth(1, -6, s.vy), pole = V3(fx, .2, fz); this.sink(low);
    for (const [S, q] of [['Left', -1], ['Right', 1]]) { const F = V3().setFromMatrixPosition(this.b[S + 'Foot'].matrixWorld), a = q === (this.lead || 1), f = run * (a ? lerp(.34, .3, dn) : lerp(-.46, -.2, dn)) + (1 - run) * lerp(-.12, .05, dn), h = lerp(run * (a ? .36 : .27) + (1 - run) * (a ? .27 : .17), a ? .1 : .16, dn); F.lerp(V3(s.x + fx * f + Math.cos(y) * q * .11, s.y + .08 + h, s.z + fz * f - Math.sin(y) * q * .11), k); this.foot(S, F, pole); }
  }
  // Half way to the ground or back: right knee down, left hand on the grass, rifle in the right
  knee(s, k) {
    this.crouch = .8; this.lean = this.leg = 0; const D = (x, y, z) => this.dir(x, y, z); this.inner.rotation.set(-.8, 0, 0); this.root.updateMatrixWorld(true); this.hipTo(this.at(0, .47, .1)); for (const n of ['Neck', 'Head']) this.turn(this.b[n], _q.setFromAxisAngle(D(1, 0, 0), .3));
    this.foot('Left', this.at(-.14, .1, -.16), D(-.35, .5, -1)); this.foot('Right', this.at(.13, .1, .6), D(.1, -.6, -1)); this.hold({ ...s, pitch: -.12, ads: false, reload: 0 }, 1, [.04, -.06, .02], D(1, -.4, .3), true); this.hand('Left', this.at(-.24, .07, -.62), D(-1, .2, .6)); this.curl('Left', .15);
  }
  // On the belly: chest up on the elbows with the rifle forward, or crawling hand over hand when knocked down
  lie(dt, s, k) {
    const b = this.b, hurt = s.state === 'knocked', T = s.tilt || 0, mv = Math.min(1, s.speed / .9), bk = Math.abs(angDiff(s.moveYaw, s.yaw)) > 1.75 ? -1 : 1; this.cr = (this.cr || 0) + dt * s.speed * 4.2 * bk; const ph = Math.sin(this.cr) * mv, sway = Math.cos(this.cr) * mv, P = (x, y, z) => { z -= .2; return this.at(x, y * Math.cos(T) - z * Math.sin(T), y * Math.sin(T) + z * Math.cos(T)); }, D = (x, y, z) => this.dir(x, y, z);
    this.crouch = this.lean = 0; this.inner.rotation.set(-1.52 + T, 0, 0); this.root.updateMatrixWorld(true); this.hipTo(P(sway * .03, .15, .16)); const rt = D(1, 0, 0), up = D(0, 1, 0), rise = (hurt ? .3 : .44) + clamp(s.pitch, -.3, .6) * .4;
    for (const n of ['Spine', 'Spine1', 'Spine2']) { this.turn(b[n], _q.setFromAxisAngle(rt, rise / 3)); this.turn(b[n], _q.setFromAxisAngle(up, sway * .05)); } this.turn(b.Neck, _q.setFromAxisAngle(rt, .42)); this.turn(b.Head, _q.setFromAxisAngle(rt, hurt ? .25 : .5 + clamp(s.pitch, -.4, .4) * .3));
    for (const [S, q] of [['Left', -1], ['Right', 1]]) { const u = Math.max(0, q * ph); this.foot(S, P(q * (.17 + .12 * u), .07, 1.03 - .36 * u), D(q, -.25 + .2 * u, -.35)); }
    if (hurt || s.busy) { this.gun.visible = false; for (const [S, q] of [['Left', -1], ['Right', 1]]) { this.hand(S, P(q * (.27 - .04 * Math.abs(ph)), .05 + .05 * Math.max(0, -q * sway), -.7 + q * ph * .17), D(q, .1, .5)); this.curl(S, .25); } return; }
    this.hold(s, k, [ph * .05 * mv, -.05 * mv - .02, .02 + sway * .05], D(1, -.35, .25));
  }
  // Sliding: sitting back on one bent leg with the other stretched ahead
  skid(dt, s, k) {
    const T = s.tilt || 0, y = clamp(angDiff(s.moveYaw, s.yaw), -.9, .9); this.crouch = this.lean = 0; this.inner.rotation.set(.62 + T, y, 0, 'YXZ'); this.root.updateMatrixWorld(true); const c = Math.cos(y), n = Math.sin(y), P = (a, h, z) => this.at(a * c + z * n, h - z * Math.sin(T), z * c - a * n), D = (a, h, z) => this.dir(a * c + z * n, h, z * c - a * n), j = Math.sin(this.t * 31) * .008;
    this.hipTo(P(0, .3 + j, .1)); this.foot('Right', P(.13, .12 + j, -.74), D(.2, 1, -.2)); this.foot('Left', P(.1, .09, -.16), D(-1, .35, -.7)); this.upper(s, 0, k, 0);
    if (this.aim < .4 && s.reload <= 0) { this.hand('Left', P(-.46, .1, .34), D(-.6, .3, 1)); this.curl('Left', .3); }
  }
  // Where the hips are on the way through a window: metres past the sill, height in the world
  static through(c, k) { const a = Math.hypot(c.hx - c.sx, c.hz - c.sz), e = Math.hypot(c.x - c.hx, c.z - c.hz), t = c.top, lo = Math.max(c.y, t - 1.05); return [track([[0, -a], [.2, -.42], [.42, -.1], [.6, .16], [.8, e * .72], [1, e]], k), track([[0, c.sy + .93], [.12, c.sy + .84], [.4, t + .43], [.58, t + .42], [.84, Math.max(lo + .72, Math.min(t + .1, lo + .8))], [1, lo + .93]], k)]; }
  // Through a window: both hands on the sill, a foot up on it, head down under the frame, then the other leg first to the floor
  window(dt, s, c) {
    const b = this.b, k = c.t, R = this.root, y = s.yaw + angDiff(c.yaw, s.yaw) * smooth(0, .15, k) * (1 - smooth(.88, 1, k)); this.crouch = this.lean = this.leg = 0; R.rotation.set(0, y, 0); const [d, h] = Rig.through(c, k), rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), P = (q, e, v) => V3(c.hx + rx * q + c.dx * e, v, c.hz + rz * q + c.dz * e), D = (x, u, z) => this.dir(x, u, z), t = c.top, a = -Math.hypot(c.hx - c.sx, c.hz - c.sz), e = Math.hypot(c.x - c.hx, c.z - c.hz), lo = Math.max(c.y, t - 1.05), T = (K, q) => { const n = [0, 1].map(i => track(K.map(o => [o[0], o[i + 1]]), k)); return P(q, n[0], n[1]); };
    this.inner.rotation.set(track([[0, 0], [.2, -.3], [.42, -.72], [.62, -.82], [.82, -.4], [1, 0]], k), 0, 0); R.updateMatrixWorld(true); this.hipTo(P(0, d, h)); this.gun.visible = false; const bow = Math.sin(smooth(.1, .95, k) * Math.PI); for (const n of ['Spine', 'Spine1', 'Spine2']) this.turn(b[n], _q.setFromAxisAngle(D(1, 0, 0), -.16 * bow)); this.turn(b.Head, _q.setFromAxisAngle(D(1, 0, 0), .5 * bow));
    this.foot('Left', T([[0, a, c.sy + .09], [.1, a, c.sy + .1], [.26, -.36, t - .22], [.38, -.04, t + .1], [.66, .02, t + .1], [.82, e * .6, lo + .42], [1, e - .12, lo + .09]], -.12), D(-.4, .5, -1)); this.foot('Right', T([[0, a, c.sy + .09], [.2, a + .1, c.sy + .12], [.4, -.42, t - .42], [.56, .12, t + .2], [.7, e * .62, t - .1], [.86, e + .06, lo + .1], [1, e + .06, lo + .09]], .13), D(.35, .4, -1));
    for (const [S, q, r0, r1] of [['Left', -1, .66, .84], ['Right', 1, .5, .72]]) { const sh = V3().setFromMatrixPosition(b[S + 'Arm'].matrixWorld), rest = sh.clone().add(D(q * .1, -.4, -.2)), on = smooth(.02, .17, k) * (1 - smooth(r0, r1, k)); this.hand(S, rest.lerp(P(q * .27, -.03, t + .04), on), D(q * .8, -.2, .7)); this.curl(S, .25 + .35 * (1 - on)); }
  }
  // Climbing: hands stay on the ledge while the body comes up and over
  scale(dt, s, c) {
    const b = this.b, k = c.t, R = this.root; this.crouch = this.lean = this.leg = 0; const y = s.yaw + angDiff(c.yaw, s.yaw) * smooth(0, .12, k) * (1 - smooth(.85, 1, k)); R.rotation.set(0, y, 0); const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), G = (q, d = 0, h = .02) => V3(c.hx + rx * q + c.dx * d, c.top + h, c.hz + rz * q + c.dz * d), D = (x, h, z) => this.dir(x, h, z);
    if (c.low && c.over) { // one hand on top, both legs swung over the side
      const q = Math.sin(Math.min(1, k * 1.05) * Math.PI); this.inner.rotation.set(-.2 * q, 0, .5 * q); R.updateMatrixWorld(true); this.sink(.12 * q); this.foot('Right', this.at(.42 * q + .08, .5 * q + .06, -.34 * q), D(.4, .6, -1)); this.foot('Left', this.at(.3 * q - .1, .44 * q + .06, .3 * q), D(.4, .5, -1));
      if (k < .74) { this.hand('Left', G(-.24, .02), D(-1, .2, .4)); this.curl('Left', .3); } this.gun.visible = true; this.hold({ ...s, yaw: y, pitch: .25 * q, sprint: false, ads: false, reload: 0 }, Math.min(1, dt * 11), [.12, -.12, .02], null, k < .74); return;
    }
    const a = c.low ? .45 : .62, up = smooth(0, a, k), on = smooth(a, .96, k); this.inner.rotation.x = -.14 - .5 * Math.sin(on * Math.PI); R.updateMatrixWorld(true); this.sink(.32 * Math.sin(on * Math.PI)); this.gun.visible = false;
    for (const [S, q] of [['Left', -1], ['Right', 1]]) {
      const st = Math.sin(k * 21 + (q > 0 ? 1.6 : 4.7)), hang = V3(this.at(q * .13, 0, 0).x, c.top - lerp(1.25, .62, up) + st * .14 * (1 - on), this.at(q * .13, 0, 0).z).addScaledVector(D(0, 0, -1), -.02 + .1 * up), land = q > 0 ? G(.13, .16, .1) : this.at(-.12, .08, .22 * (1 - on)); hang.lerp(q > 0 ? land : hang, smooth(a - .16, a + .1, k)); hang.lerp(this.at(q * .11, .08, 0), smooth(.72, 1, k)); if (hang.y < s.y + .06) hang.y = s.y + .06; this.foot(S, hang, D(q * .35, .2, -1));
      const sh = V3().setFromMatrixPosition(b[S + 'Arm'].matrixWorld), rel = smooth(.78, .98, k), h = G(q * .24, .02).lerp(sh.add(D(q * .12, -.42, -.12)), rel); this.hand(S, h, D(q * .9, up > .7 ? .5 : -.4, .5)); this.curl(S, 1 - rel * .5);
    }
    this.turn(b.Head, _q.setFromAxisAngle(D(1, 0, 0), .35 * (1 - on)));
  }
  // Winners: 1 holds the gun up, 2 throws both arms up, 3 pumps the left fist
  cheer(s) {
    const b = this.b, k = s.cheer, t = this.t * 5.2, r = V3(Math.cos(s.yaw), 0, -Math.sin(s.yaw)), f = V3(-Math.sin(s.yaw), 0, -Math.cos(s.yaw)); this.gun.visible = k === 1; this.sink(.03 + .03 * Math.sin(t)); this.turn(b.Head, _q.setFromAxisAngle(r, .22 + .06 * Math.sin(t)));
    for (const [S, q] of [['Left', -1], ['Right', 1]]) { const sh = V3().setFromMatrixPosition(b[S + 'Arm'].matrixWorld), up = k === 2 || (k === 1 ? q > 0 : q < 0), h = up ? sh.addScaledVector(r, q * (k === 2 ? .3 : .12)).addScaledVector(f, .06).add(V3(0, .43 + .06 * Math.sin(t + q), 0)) : sh.addScaledVector(r, q * .13).addScaledVector(f, .1).add(V3(0, -.36, 0)); this.ik(b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand'], h, r.clone().multiplyScalar(q).add(V3(0, up ? .2 : -.2, up ? 0 : 0)).addScaledVector(f, up ? .1 : -.5)); this.curl(S, 1.4); if (k === 1 && q > 0) { this.gun.position.copy(this.root.worldToLocal(h)); this.gun.rotation.set(1.05, 0, .25); } }
  }
  // Sitting in a ride: hips on the seat, feet on the floor or pegs, hands on the wheel or on the gun
  sit(dt, s, k) {
    const v = s.veh, S = v.D.seats[s.seat], b = this.b, root = this.root, W = (p, o) => v.at(p, o); this.crouch = this.lean = 0; root.position.copy(v.mesh.position); root.quaternion.copy(v.q); const gun = s.armed || s.busy, tw = angDiff(s.yaw, v.yaw), hy = gun ? tw - clamp(tw, -.95, .95) : 0; this.hy = lerp(this.hy || 0, hy, k); this.inner.rotation.y = this.hy; root.updateMatrixWorld(true);
    const h = b.Hips; h.position.copy(h.parent.worldToLocal(W(S.p, _tgt[0]))); h.updateMatrixWorld(true); const fw = V3(0, 0, -1).applyQuaternion(v.q), rt = V3(1, 0, 0).applyQuaternion(v.q), up = V3(0, 1, 0).applyQuaternion(v.q), wide = S.wide || .25, back = Math.abs(this.hy) > 1.2;
    for (const [n, q, i] of [['Left', -1, 0], ['Right', 1, 1]]) { const F = S.f[back ? 1 - i : i]; this.ik(b[n + 'UpLeg'], b[n + 'Leg'], b[n + 'Foot'], W(F, _tgt[1]), V3().addScaledVector(fw, back ? .5 : 1).addScaledVector(up, .75).addScaledVector(rt, q * wide * (back ? -1 : 1))); }
    if (gun) return this.upper(s, 0, k, 0);
    const lean = -(S.lean || .04) + (s.seat ? 0 : clamp(v.sq * 2, -.1, .1)), look = clamp(tw, -1.1, 1.1); for (const n of ['Spine', 'Spine1', 'Spine2']) this.turn(b[n], _q.setFromAxisAngle(rt, lean / 3)); this.turn(b.Neck, _q.setFromAxisAngle(rt, -lean * .8)); this.turn(b.Head, _q.setFromAxisAngle(up, look * .7)); this.gun.visible = false;
    const st = -v.st * (v.k === 'bike' ? .3 : v.D.horse ? 0 : v.k === 'cng' ? .4 : 1.1); for (const [n, q, i] of [['Left', -1, 0], ['Right', 1, 1]]) {
      let t; if (S.g) { const g = S.g[i], c = (S.g[0][0] + S.g[1][0]) / 2, dx = g[0] - c; t = v.fork && !v.bar ? W(Ride.grip(v, g), _tgt[2]) : v.k === 'cng' ? W([c + dx * Math.cos(st), g[1], g[2] - dx * Math.sin(st)], _tgt[2]) : W([c + dx * Math.cos(st), g[1] + dx * Math.sin(st) * .94, g[2] + dx * Math.sin(st) * .3], _tgt[2]); } else t = W([S.p[0] + q * .16, S.p[1] + .14, S.p[2] - .36], _tgt[2]);
      this.ik(b[n + 'Arm'], b[n + 'ForeArm'], b[n + 'Hand'], t, V3().addScaledVector(rt, q * .8).addScaledVector(up, -1)); this.curl(n, S.g ? 1.1 : .4);
    }
  }
  // Upper body: chest toward the aim, then the head, then the gun with both hands.
  upper(s, dt, k, run) {
    const b = this.b, D = GUNS[this.weapon], r = dt > 0 ? this.rdy : 1, right = _tgt[3].set(Math.cos(s.yaw), 0, -Math.sin(s.yaw)), j = this.jolt * this.jolt, blade = D ? D.cls === 'Pistol' ? .1 : .36 : .1; let f = _g.set(0, 0, -1).applyQuaternion(this.facing('Spine2', _cq));
    const now = Math.atan2(-f.x, -f.z), up = Math.asin(clamp(f.y, -1, 1)), t = s.melee > 0 ? 1 - s.melee : 1, sw = t < 1 && !D ? lerp(lerp(0, -.55, smooth(0, .2, t)), .6, smooth(.2, .42, t)) * (1 - smooth(.65, 1, t)) : 0, tw = clamp(angDiff(s.yaw - blade, now), -1.7, 1.7) * r + sw, bend = (s.pitch * .62 - up * .55 - .1 * this.aim) * r - (this.dip || 0) * .2 + j * .25 + this.kick * .02 * r + (1 - r) * (-.04 * run);
    for (const n of ['Spine', 'Spine1', 'Spine2']) { this.turn(b[n], _q.setFromAxisAngle(_up, tw / 3 + (n === 'Spine1' ? j * (this.joltS || 0) : 0))); this.turn(b[n], _q.setFromAxisAngle(right, bend / 3)); }
    if (s.pose === 'show') { const q = Math.sin(this.t * 1.7); this.turn(b.Spine1, _q.setFromAxisAngle(right, q * .007)); this.turn(b.Spine2, _q.setFromAxisAngle(right, q * .009)); }
    if (!this.low || r > .5) this.gaze(s, r); if (s.toss > 0) this.lob(s, k); else this.hold(s, k, null, null, false, dt, run);
  }
  // eyes on the aim as far as the neck allows; cheek on the stock when aiming
  gaze(s, r) {
    const f = _g.set(0, 0, -1).applyQuaternion(this.facing('Spine2', _cq)), c = Math.atan2(-f.x, -f.z), d = angDiff(s.yaw, c), w = 1 - smooth(1.5, 2.3, Math.abs(d)), y = c + clamp(d, -1.15, 1.15) * w, D = GUNS[this.weapon], ck = D && D.cls !== 'Pistol' ? this.aim * r : 0; _eu.set(clamp(s.pitch, -.8, .8) * lerp(.55, 1, r) - ck * .06 - (this.rk || 0) * .38, y, -ck * .16); _hq.setFromEuler(_eu);
    this.set(this.b.Neck, _q4.copy(_hq).multiply(Models.r0.Neck), .42); this.set(this.b.Head, _q4.copy(_hq).multiply(Models.r0.Head), lerp(.78, .96, r));
  }
  // Where the gun is when nobody is being shot at. m = 0 standing, 1 running. Fixed to the chest, so it swings with the body.
  carry(sp, m, k, gp, gq) {
    const D = GUNS[this.weapon], l = this.G.muz + .3, e = smooth(.75, 1.25, l), t = this.t, br = Math.sin(t * 1.7) * .006 * (1 - m); this.facing('Spine2', _cq);
    gp.set(lerp(-.1, -.055, m) - e * .01, lerp(-.335, -.29, m) + br, lerp(-.2, -.235, m)).applyQuaternion(_cq).add(sp); _eu.set(lerp(-.5, .3, m) + br + this.crouch * .5, lerp(.72, 1.02, m), lerp(.12, -.28, m)); gq.copy(_cq).multiply(_q4.setFromEuler(_eu));
  }
  // Weapon and both hands. o3 = extra offset right, up, forward; el = right elbow direction; one = left hand is busy elsewhere; dt is given on foot only
  hold(s, k, o3, el, one, dt, run = 0) {
    const b = this.b, right = _tgt[3].set(Math.cos(s.yaw), 0, -Math.sin(s.yaw)), pit = s.pitch, id = this.weapon, G = this.G, D = GUNS[id], sp = _tgt[4].setFromMatrixPosition(b.RightArm.matrixWorld), f = _tgt[5].set(-Math.sin(s.yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(s.yaw) * Math.cos(pit)), up = _tgt[6].crossVectors(right, f);
    const gun = this.gun, a = this.aim, pistol = D && D.cls === 'Pistol', foot = dt > 0, r = foot ? this.rdy : 1, small = !D || pistol; let gp = _tgt[7], gq = gun.quaternion;
    if (this.bare && !(s.melee > 0)) { gun.visible = false; if (s.pose === 'show') { this.turn(b.LeftArm, _q.setFromAxisAngle(f, Rig.IN)); this.turn(b.RightArm, _q.setFromAxisAngle(f, -Rig.IN)); } this.curl('Left', .32); this.curl('Right', .32); return; }
    if (s.busy && s.use) return this.treat(s, sp, f, up, right); if (s.busy) { gun.visible = false; const h = gp.copy(sp).addScaledVector(f, .34).addScaledVector(up, -.2).addScaledVector(right, -.1); this.ik(b.RightArm, b.RightForeArm, b.RightHand, h, _tgt[8].copy(right).multiplyScalar(.5).addScaledVector(_up, -1)); this.ik(b.LeftArm, b.LeftForeArm, b.LeftHand, h.addScaledVector(right, -.12), _tgt[8].copy(right).multiplyScalar(-.5).addScaledVector(_up, -1)); return; }
    if (foot && small) for (const q of this.arms) q.q.copy(q.b.quaternion); // the arms as they were recorded
    if (!D) { // dao: swings in the hand; a cut goes from behind the shoulder down across the body
      const t = s.melee > 0 ? 1 - s.melee : 1, cut = s.melee > 0; if (foot && !cut) { this.fist(gp, gq); const tip = -_h.set(0, 0, 1).applyQuaternion(gq).y, w = clamp((tip + .35) * 1.35, 0, 1.15); if (w > .02) { this.turn(b.RightHand, _q.setFromAxisAngle(this.dir(1, 0, 0), -w)); this.fist(gp, gq); } this.clasp('Right', Grasp.of(this.G, this).r); this.curl('Left', lerp(.35, 1.1, run)); gun.position.copy(this.root.worldToLocal(gp)); gun.quaternion.premultiply(_q.copy(this.root.quaternion).invert()); return; }
      const w = smooth(0, .2, t), h = smooth(.2, .42, t), z = smooth(.6, 1, t); gp.copy(sp).addScaledVector(f, lerp(lerp(.26, -.08, w), .5, Math.sin(h * Math.PI * .62)) - z * .2).addScaledVector(up, lerp(lerp(-.32, .34, w), -.3, h)).addScaledVector(right, lerp(lerp(.06, .2, w), -.36, h) + z * .3); this.hand('Right', gp, _tgt[8].copy(right).multiplyScalar(.8).addScaledVector(_up, -.6)); _eu.set(pit + lerp(lerp(.5, 1.9, w), -.7, h), s.yaw + lerp(lerp(0, -.7, w), 1.1, h), lerp(0, 1.1, h)); gq.setFromEuler(_eu); this.wrist('Right', gq, Grasp.of(this.G, this).r.q); this.fist(gp, gq);
      if (o3 && !one) this.hand('Left', _tgt[9].copy(sp).addScaledVector(f, .4).addScaledVector(up, -.3).addScaledVector(right, -.42), _tgt[8].copy(right).negate()); this.clasp('Right', Grasp.of(this.G, this).r); this.curl('Left', .45); gun.position.copy(this.root.worldToLocal(gp)); gun.quaternion.premultiply(_q.copy(this.root.quaternion).invert()); return;
    }
    const sway = Math.sin(this.t * 2) * .004, rl = this.rk = lerp(this.rk || 0, s.reload > 0 ? 1 : 0, Math.min(1, k * 1.3)), cy = s.cyc || 0, bolt = s.act === 'bolt' ? smooth(.1, .24, cy) * (1 - smooth(.7, .84, cy)) : 0;
    // in the shoulder, along the aim
    const st = pistol ? .44 : clamp((G.butt ? G.butt[0] : .3) - .015, .19, .315), F = lerp(st - .02, st, a) + (pistol ? .1 * (1 - a) : 0) - this.kick * .04, U = lerp(-.1, -.012, a) + sway - rl * .05 - bolt * .02, X = lerp(-.05, pistol ? -.17 : -.1, a);
    gp.copy(sp).addScaledVector(f, F + (o3 ? o3[2] : 0)).addScaledVector(up, U + (o3 ? o3[1] : 0)).addScaledVector(right, X + (o3 ? o3[0] : 0)); _eu.set(pit + this.kick * .05 + rl * .34, s.yaw + rl * .2, rl * .5 + bolt * .16); gq.setFromEuler(_eu);
    // or carried: blend with the pose across the chest, which trails the body a little
    let kr = r; if (foot && !pistol && r < .999) { const e = r * r * (3 - 2 * r); this.carry(sp, Math.min(1, this.move * lerp(.35, 1, run)), k, _tgt[10], _q5); gp.lerp(_tgt[10], 1 - e); gq.slerp(_q5, 1 - e); if (this.gl) { gq.slerp(this.gl, Math.exp(-dt * 20) * (1 - e) * .8); } }
    if (!pistol && !one) { const H = Grasp.of(G, this).l, w = _h.copy(H.p).applyQuaternion(gq).add(gp), sl = _g.setFromMatrixPosition(b.LeftArm.matrixWorld), c = b.LeftHand.matrixWorld.getMaxScaleOnAxis(), L = (b.LeftForeArm.position.length() + b.LeftHand.position.length()) * c * .985; sl.sub(w); const d = sl.length(); if (d > L) gp.addScaledVector(sl, Math.min(.16, d - L) / d); }
    if (foot) (this.gl || (this.gl = new THREE.Quaternion())).copy(gq);
    // changing guns: the hand goes over the shoulder (or to the hip) and comes back with the other one
    const dw = s.draw || 0; let dq = 0; if (dw > 0) { dq = smooth(.04, .62, dw); const P = _tgt[10].copy(sp).addScaledVector(right, pistol ? .1 : .06).addScaledVector(_up, pistol ? -.52 : .16); P.x += Math.sin(s.yaw) * (pistol ? .02 : .13); P.z += Math.cos(s.yaw) * (pistol ? .02 : .13); gp.lerp(P, dq); _eu.set(pistol ? -1.4 : 1.25, s.yaw, pistol ? 0 : .5); gq.slerp(_q5.setFromEuler(_eu), dq); gun.visible = dw < .56; }
    const B = G.bolt, q = bolt * (smooth(.28, .42, cy) - smooth(.5, .64, cy)), HO = Grasp.of(G, this), h = _tgt[9].copy(HO.r.p).lerp(_tgt[10].set(B[0] + .03, B[1] - .01, B[2] + .06 + q * .09), bolt).applyQuaternion(gq).add(gp), low = 1 - r; this.ik(b.RightArm, b.RightForeArm, b.RightHand, h, el ? _tgt[8].copy(el) : _tgt[8].copy(right).multiplyScalar(lerp(.62, .85, low)).addScaledVector(_up, -1).addScaledVector(f, -.45 * low)); this.wrist('Right', gq, HO.r.q);
    if (!one) {
      // left hand: on the fore-end, or working the magazine: down with the old one, to the belt, up with a new one, then the bolt
      const o = G.fore, M = G.hold, R = s.reload, inv = _qi.copy(gq).invert(), belt = _tgt[10].copy(sp).addScaledVector(f, .1).addScaledVector(_up, -.5).addScaledVector(right, -.32).sub(gp).applyQuaternion(inv), mg = R > 0 && !s.shell ? smooth(0, .12, R) * (1 - (s.dry ? smooth(.66, .74, R) : smooth(.7, .86, R))) : 0, { x: wx, y: wy, z: wz } = HO.l.p, mp = HO.m.p, p = h.set(wx, wy, wz); let z = 0, cut = false;
      if (R > 0 && s.shell) { const w = smooth(.1, .62, R) * (1 - smooth(.86, 1, R)); p.copy(belt).lerp(_tgt[11].set(-.02, -.05, -.1), w); } else if (R > 0) { const to = _tgt[11].copy(mp), out = smooth(.18, .34, R) * (1 - smooth(.42, .58, R)), on = smooth(0, .13, R); p.lerp(to, on).lerp(belt, out); const e = s.dry ? smooth(.68, .77, R) : 0; if (e) p.lerp(_tgt[11].set(-.045, B[1], B[2] - .02 + .07 * smooth(.78, .86, R)), e * (1 - smooth(.86, .9, R))); p.lerp(_tgt[11].set(wx, wy, wz), s.dry ? smooth(.88, 1, R) : smooth(.68, .95, R)); if (this.split(R > .15 && R < .6)) { this.clip.position.set(p.x - mp.x, p.y - mp.y, p.z - mp.z); this.clip.visible = !(R > .34 && R < .42); } cut = true; }
      else if (s.act === 'pump') { z = .085 * (smooth(.2, .42, cy) - smooth(.48, .7, cy)); if (this.split(z > .001)) this.clip.position.set(0, 0, z); cut = true; } if (!cut) this.split(false);
      p.z += z; p.applyQuaternion(gq).add(gp); if (dq > .02) p.lerp(_tgt[10].copy(sp).addScaledVector(right, -.34).addScaledVector(f, .26).addScaledVector(_up, -.3), dq); this.ik(b.LeftArm, b.LeftForeArm, b.LeftHand, p, _tgt[8].copy(right).multiplyScalar(-.55).addScaledVector(_up, el ? -.35 : -1)); this.pw = lerp(this.pw ?? 1, R > .16 && R < .56 || R > .74 && R < .92 || dq > .3 ? .5 : 1, Math.min(1, k * 1.4)); const op = dq > .02 ? dq : R > 0 ? Math.max(0, 1 - Math.abs(R - .4) * 14) * .5 : 0; this.wrist('Left', gq, _q5.copy(HO.l.q).slerp(HO.m.q, mg), this.pw); this.clasp('Left', HO.l, 1, op); if (mg) this.clasp('Left', HO.m, mg, op);
    }
    this.clasp('Right', HO.r, 1, bolt * .35, [.3 + .12 * Math.min(1, this.kick), .62 + .15 * Math.min(1, this.kick), .42]);
    // a pistol hangs in the right hand while the arms swing
    if (foot && pistol && kr < .995 && !(s.reload > 0) && !dw) { const e = kr * kr * (3 - 2 * kr); for (const q of this.arms) q.b.quaternion.slerp(q.q, 1 - e); for (const S of ['Left', 'Right']) b[S + 'Shoulder'].updateMatrixWorld(true); this.fist(_tgt[10], _q5); gp.lerp(_tgt[10], 1 - e); gq.slerp(_q5, 1 - e); this.curl('Left', lerp(.4, 1, run)); }
    gun.position.copy(this.root.worldToLocal(gp)); gun.quaternion.premultiply(_q.copy(this.root.quaternion).invert());
  }
  // First aid: a bandage goes round the left arm; tea is drunk from the flask with the head back
  treat(s, sp, f, up, right) {
    const b = this.b, t = this.t, cha = s.use === 'cha', B = this.bomb, P = (S, a, u, r) => V3().setFromMatrixPosition(b[S + 'Arm'].matrixWorld).addScaledVector(f, a).addScaledVector(_up, u).addScaledVector(right, r); this.gun.visible = false; B.visible = true; B.geometry = Models.items[cha ? 'cha' : 'band']; B.scale.setScalar(cha ? .82 : .55);
    if (cha) { const q = .5 + .5 * Math.sin(t * 2.6 - 1.2), k = smooth(.25, .7, q); this.turn(b.Head, _q.setFromAxisAngle(right, .3 * k)); const hd = V3().setFromMatrixPosition(b.Head.matrixWorld), mouth = hd.addScaledVector(f, .15).addScaledVector(_up, .0), h = P('Right', .34, -.22, -.08).lerp(mouth.clone().addScaledVector(right, .07).addScaledVector(_up, -.05).addScaledVector(f, .04), k); this.hand('Right', h, V3().addScaledVector(right, .9).addScaledVector(_up, -.8)); this.palm('Right', this.root.quaternion, V3(-.75, .1, -.55), V3(.45, -.2, -.85), .9); this.grasp('Right', .7, .9, .6); this.hand('Left', P('Left', .14, -.44, -.06), V3().addScaledVector(right, -.7).addScaledVector(_up, -.6)); this.curl('Left', .4);
      B.position.copy(this.root.worldToLocal(V3().setFromMatrixPosition(b.RightHandMiddle1.matrixWorld).addScaledVector(right, -.035).addScaledVector(f, -.02))); B.rotation.set(-.2 + 1.9 * k, 0, 0); B.translateY(-.13); return; }
    const L = P('Left', .3, -.24, .2); this.hand('Left', L, V3().addScaledVector(right, -.9).addScaledVector(_up, -.5)); this.curl('Left', 1.1); const c = V3().setFromMatrixPosition(b.LeftForeArm.matrixWorld).lerp(L, .62 + .2 * Math.sin(t * .9)), a = t * 6.5; this.hand('Right', c.addScaledVector(_up, .02 + Math.sin(a) * .085).addScaledVector(f, .05 + Math.cos(a) * .085).addScaledVector(right, .08), V3().addScaledVector(right, .8).addScaledVector(_up, -.7)); this.grasp('Right', .6, .8, .5); B.position.copy(this.root.worldToLocal(V3().setFromMatrixPosition(b.RightHandMiddle2.matrixWorld).addScaledVector(_up, -.03))); B.rotation.set(0, 0, 1.2); this.turn(b.Head, _q.setFromAxisAngle(right, -.4));
  }
  // place of a weapon lying in the right hand as the hand is now
  fist(gp, gq) {
    const h = this.b.RightHand, H = Grasp.of(this.G, this).r; h.getWorldQuaternion(gq).multiply(_qi.copy(H.q).invert()); gp.copy(H.p).applyQuaternion(gq).negate().add(_h.setFromMatrixPosition(h.matrixWorld));
  }
  // Throwing: toss 1 = arm drawn back with the bomb in hand, then it whips over the shoulder down to 0. The gun hangs in the left hand.
  lob(s, k) {
    const b = this.b, cs = Math.cos(s.yaw), sn = Math.sin(s.yaw), rt = V3(cs, 0, -sn), f = V3(-sn, 0, -cs), sp = V3().setFromMatrixPosition(b.RightArm.matrixWorld), q = 1 - s.toss, w = smooth(0, .55, q), e = smooth(.5, 1, q); this.split(false); const tw = lerp(-.42, .5, w) * (1 - e); this.turn(b.Spine1, _q.setFromAxisAngle(_up, tw)); sp.setFromMatrixPosition(b.RightArm.matrixWorld);
    const a = lerp(2.35, .35, w), h = sp.clone().addScaledVector(f, Math.cos(a) * .5).addScaledVector(rt, .16 - w * .2).add(V3(0, Math.sin(a) * .46 + .04 - e * .5, 0)); this.hand('Right', h, rt.clone().multiplyScalar(.9).add(V3(0, .1, 0)).addScaledVector(f, -.4 * (1 - w))); this.curl('Right', q < .45 ? 1 : .3);
    if (q < .45) { this.bomb.visible = true; this.bomb.geometry = Models.items[s.bomb || 'nade']; this.bomb.position.copy(this.root.worldToLocal(V3().setFromMatrixPosition(b.RightHandMiddle1.matrixWorld))); this.bomb.position.y -= .06; }
    const sl = V3().setFromMatrixPosition(b.LeftArm.matrixWorld), l = sl.clone().addScaledVector(f, lerp(.4, .16, w)).addScaledVector(rt, -.1).add(V3(0, lerp(-.02, -.34, w), 0)); this.gun.visible = this.weapon !== 'dao'; this.hand('Left', l, rt.clone().multiplyScalar(-.8).add(V3(0, -.8, 0))); this.curl('Left', 1); this.gun.position.copy(this.root.worldToLocal(l)); _eu.set(-.5 - w * .3, .5, .2); this.gun.quaternion.setFromEuler(_eu);
  }
  sink(d) { const h = this.b.Hips, p = _h.setFromMatrixPosition(h.matrixWorld); p.y -= d; h.position.copy(h.parent.worldToLocal(p)); h.updateMatrixWorld(true); }
  // turn a hand: fingers along y, back of the hand along x, both given in the gun's own frame
  palm(S, gq, y, x, k = 1) { const h = this.b[S + 'Hand'], Y = _d.copy(y).applyQuaternion(gq).normalize(), X = _e.copy(x).applyQuaternion(gq), Z = _f.crossVectors(X.addScaledVector(Y, -X.dot(Y)).normalize(), Y); _m.makeBasis(X, Y, Z); _q.setFromRotationMatrix(_m); h.parent.getWorldQuaternion(_q3).invert(); h.quaternion.slerp(_q3.multiply(_q), k); h.updateMatrixWorld(true); }
  // fingers closed round something: base, middle and tip joint; f = the first finger on its own (on a trigger)
  grasp(S, a, c, d, f) { const b = this.b; for (const n of Grasp.F) { const v = f && n === 'Index' ? f : [a, c, d]; for (let i = 1; i < 4; i++) { const j = b[S + 'Hand' + n + i]; if (j) j.rotation.set(0, 0, v[i - 1]); } } this.thumb(S, Math.min(1, a)); }
  curl(S, v) { this.grasp(S, v * .8, v, v * .7); }
  // thumb: 0 = beside the open hand, 1 = across the closed fist
  thumb(S, k) { const b = this.b, s = S === 'Right' ? 1 : -1, w = _qi.identity(); for (let i = 1; i < 4; i++) { const j = b[S + 'HandThumb' + i], c = b[S + 'HandThumb' + (i + 1)] || j && j.children[0]; if (!j || !c) continue; _d.set(...[[-.34, .8, .5], [-.22, .95, .22], [-.12, 1, .06]][i - 1]).lerp(_e.set(...[[-.72, .66, .3], [-.62, .72, -.34], [-.1, .5, -.85]][i - 1]), k); _d.z *= s; _d.normalize().applyQuaternion(_q3.copy(w).invert()); j.quaternion.setFromUnitVectors(_e.copy(c.position).normalize(), _d); w.multiply(j.quaternion); } }
  // the three parts of the thumb pointed by hand, in the frame of the hand (z = to the first finger's side)
  point(S, L, k = 1) { const b = this.b, s = S === 'Right' ? 1 : -1, w = new THREE.Quaternion(); L.forEach((v, i) => { const j = b[S + 'HandThumb' + (i + 1)], c = j && (b[S + 'HandThumb' + (i + 2)] || j.children[0]); if (!c) return; const g = V3(v[0], v[1], v[2] * s).normalize().applyQuaternion(w.clone().invert()), q = new THREE.Quaternion().setFromUnitVectors(c.position.clone().normalize(), g); j.quaternion.slerp(q, k); w.multiply(j.quaternion); }); }
  // a hold worked out by Grasp: k = how much of it, over what the fingers do now; w = lets go of it a little
  clasp(S, h, k = 1, open = 0, trig) { const b = this.b; Grasp.F.forEach((n, i) => { for (let e = 0; e < 3; e++) { const j = b[S + 'Hand' + n + (e + 1)]; if (j) j.rotation.set(0, 0, lerp(j.rotation.z, (trig && !i ? trig[e] : h.f[i][e]) * (1 - open), k)); } }); h.t.forEach((q, i) => { const j = b[S + 'HandThumb' + (i + 1)]; if (j) j.quaternion.slerp(q, k); }); }
  wrist(S, gq, q, k = 1) { const h = this.b[S + 'Hand']; h.parent.getWorldQuaternion(_q3).invert(); h.quaternion.slerp(_q3.multiply(_q.copy(gq).multiply(q)), k); const a = _d.copy(h.position).normalize(), u = h.quaternion, t = u.x * a.x + u.y * a.y + u.z * a.z; let g = 2 * Math.atan2(t, u.w); if (g > Math.PI) g -= 2 * Math.PI; if (g < -Math.PI) g += 2 * Math.PI; _q.setFromAxisAngle(a, g * .55); h.parent.quaternion.multiply(_q); u.premultiply(_q.invert()); h.parent.updateMatrixWorld(true); }
// Falling dead: knees give way, then flat on the back, or on the face when hit from behind. Arms and legs end up on the ground.
  drop(dt, s) {
    const b = this.b, F = this.fall = Math.min(1, this.fall + dt * 1.75), f = F * F * (3 - 2 * F), T = s.tilt || 0, e = s.face ? -1 : 1, P = (x, y, z) => this.at(x, y * Math.cos(T) - z * Math.sin(T), y * Math.sin(T) + z * Math.cos(T)), D = (x, y, z) => this.dir(x, y, z), buckle = Math.sin(f * Math.PI) * .22, k = smooth(.25, .95, f); this.gun.visible = false;
    this.inner.rotation.x = f * (e * 1.5 + T); this.root.updateMatrixWorld(true); const h = V3().setFromMatrixPosition(b.Hips.matrixWorld); h.y -= buckle; this.hipTo(h.lerp(P(0, .13, e * .82), k));
    const L = [[-.34, .07, e * .3], [.17, .07, e * -.06], [-.5, .06, e * 1.02], [.6, .06, e * 1.5]], leg = [D(-1, .5, 0), D(.4, .6 * e, 0)]; ['Left', 'Right'].forEach((S, i) => { const q = i ? 1 : -1; this.foot(S, V3().setFromMatrixPosition(b[S + 'Foot'].matrixWorld).lerp(P(...L[i]), k), leg[i]); this.hand(S, V3().setFromMatrixPosition(b[S + 'Hand'].matrixWorld).lerp(P(...L[i + 2]), k), D(q, .15, i ? .4 : -.5)); this.curl(S, .5); }); this.turn(b.Head, _q.setFromAxisAngle(D(0, 0, 1), .5 * k));
  }
  // Falling and hanging under the canopy. The whole body banks into turns; limbs are placed in body space.
  air(dt, s) {
    const b = this.b, R = this.root, sky = s.state === 'sky', chute = s.state === 'chute', k = Math.min(1, dt * 4), w = Math.sin(this.t * 7) * .03, sn = Math.sin(s.yaw), c = Math.cos(s.yaw), vx = s.vx || 0, vz = s.vz || 0, fw = -(vx * sn + vz * c), sd = vx * c - vz * sn, D = this.dv = lerp(this.dv || 0, s.dive || 0, k), L = (x, y, z) => _g.set(x, y, z).applyQuaternion(R.quaternion);
    this.gun.visible = false; this.bank = lerp(this.bank || 0, sky ? clamp(-sd / 34, -1, 1) * .55 : chute ? clamp(-sd / 16, -1, 1) * .42 : 0, k); this.tip = lerp(this.tip || 0, chute ? -clamp(fw / 16, -1, 1) * .24 - D * .12 : 0, k); const jerk = chute ? smooth(.2, .5, this.open || 0) * Math.exp(-Math.max(0, (this.open || 0) - .4) * 2.4) * .62 * Math.cos(Math.max(0, (this.open || 0) - .4) * 5) : 0; R.rotation.set(this.tip + jerk + (chute ? Math.sin(this.t * 1.3) * .03 : 0), s.yaw, this.bank + (chute ? Math.sin(this.t * 1.7) * .04 : 0), 'YXZ');
    if (sky) { this.inner.rotation.x = -1.3 + clamp(-fw / 34, 0, 1) * .3 - D * .5; this.inner.position.y = 1; } else this.inner.rotation.x = .1; R.updateMatrixWorld(true);
    for (const [S, q] of [['Left', -1], ['Right', 1]]) {
      const sh = V3().setFromMatrixPosition(b[S + 'Arm'].matrixWorld), hip = V3().setFromMatrixPosition(b[S + 'UpLeg'].matrixWorld), pole = (x, y, z) => L(x, y, z).clone();
      if (sky) { const o = 1 - D * .88, fl = w * q; sh.add(L(q * (.12 + .3 * o), .12 * o + .05 + fl, -.24 * o + .4 * D)); this.ik(b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand'], sh, pole(q * .3, .4, 1)); hip.add(L(q * .24 * o, .3 * o + .12 * D + w, .72 + .06 * D)); this.ik(b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], hip, pole(0, -1, 0)); }
      else { const pull = chute ? clamp(this.bank * q * -1.1, 0, .3) : 0; sh.add(L(q * .1, .47 - pull, -.06)); this.ik(b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand'], sh, pole(q, -.1, .3)); this.curl(S, 1.3); hip.add(L(q * .03, -.74 + w * .5, q > 0 ? -.26 : -.12)); this.ik(b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], hip, pole(0, 0, -1)); }
    }
    // the canopy: pulled out long and thin, then the cells fill from the middle, swing once and settle
    if (chute && !this.chute) { const o = OPERATORS[this.op]; this.chute = makeChute(o.scarf, o.tint); this.open = 0; R.add(this.chute); } if (this.chute) { const o = this.open = Math.min(1.6, this.open + dt), out = smooth(0, .34, o), e = smooth(.3, .86, o), pop = 1 + Math.sin(clamp((o - .62) / .6, 0, 1) * Math.PI) * .13, w = Math.exp(-o * 2.2) * Math.sin(o * 15); this.chute.scale.set(lerp(.09, 1, e) * pop, lerp(.25, 1.16, out) - e * .16 * pop, lerp(.13, 1, e) * pop); this.chute.rotation.set((1 - e) * .5 + w * .12, 0, Math.sin(this.t * 1.9) * .035 + w * .1); }
  }
  // take the canopy off; with an Air it is left to fall where the soldier landed
  land(air, a) { const c = this.chute; this.tip = this.bank = this.dv = 0; if (!c) return; this.chute = null; this.open = 0; if (air) return air.silk(c, a); this.root.remove(c); }
  muzzle(out) { return this.gun.localToWorld(out.set(0, this.G.my, this.G.muz)); }
  // where spent cases leave the gun
  port(out) { return this.gun.localToWorld(out.set(...this.G.port)); }
}
// a smooth line through points [k, value]
function track(K, k) { let i = 0; while (i < K.length - 2 && k > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], w = b[0] - a[0], t = clamp((k - a[0]) / w, 0, 1), s = j => { const p = K[j - 1], n = K[j + 1]; if (!p || !n || (K[j][1] - p[1]) * (n[1] - K[j][1]) <= 0) return 0; return (n[1] - p[1]) / (n[0] - p[0]); }, t2 = t * t, t3 = t2 * t; return a[1] * (2 * t3 - 3 * t2 + 1) + s(i) * w * (t3 - 2 * t2 + t) + b[1] * (3 * t2 - 2 * t3) + s(i + 1) * w * (t3 - t2); }
Rig.DROOP = [4.2, 2.6]; Rig.IN = -.13; Rig.STILL = .4; // the moment of the recorded standing that is held on the stage
const BLEND = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['Left', 'Right'].flatMap(s => ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'].map(n => s + n))], GAITS = ['Idle', 'idle', 'walk', 'jog', 'sprint', 'back', 'left', 'right', 'cwalk', 'cback'], GLIDE = { emote: .3, stand: .24, prone: .34, kneel: .2, slide: .18, climb: .13, knocked: .34, dead: .16, chute: .3, zip: .22 };
const _up = new THREE.Vector3(0, 1, 0), _tgt = Array.from({ length: 12 }, () => new THREE.Vector3());
