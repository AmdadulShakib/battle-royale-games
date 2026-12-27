'use strict';
// Weapon models and the animated soldier rig (skinned model + aim, crouch, parachute poses solved with IK).
const Models = {
  guns: {}, items: {}, bodies: {},
  async load() {
    const bin = Uint8Array.from(atob(ASSETS.model), c => c.charCodeAt(0));
    this.gltf = await new Promise((ok, no) => new THREE.GLTFLoader().parse(bin.buffer, '', ok, no));
    this.gltf.scene.traverse(o => { if (o.isMesh) { const m = o.material; if (/visor/i.test(m.name)) this.visor = m; else this.body = m; } });
    this.clips = Object.fromEntries(this.gltf.animations.map(a => [a.name, a]));
    for (const id of OP_IDS) this.bodies[id] = this.uniform(OPERATORS[id], OP_IDS.indexOf(id));
    this.gunMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .62 });
    this.itemMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .1 });
    for (const id of [...Object.keys(GUNS), 'dao']) this.guns[id] = this.buildGun(id);
    this.buildItems();
  },
  // Re-colour the uniform texture and print a camo pattern that is unique to each operator
  uniform(op, seed) {
    const img = this.body.map.image, S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    g.drawImage(img, 0, 0, S, S); g.globalCompositeOperation = 'color'; g.globalAlpha = .78; g.fillStyle = op.tint; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .62; g.fillStyle = op.tint; g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'multiply'; let s = seed * 97 + 3; const R = () => hash2(s++, 77);
    for (let k = 0; k < 2; k++) { g.globalAlpha = k ? .42 : .3; g.fillStyle = k ? op.dark : op.tint; for (let i = 0; i < 420; i++) { const x = R() * S, y = R() * S, w = 7 + R() * 17; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 5; q++) g.quadraticCurveTo(x + (R() - .5) * w * 2, y + (R() - .5) * w * 1.6, x + (R() - .5) * w * 2, y + (R() - .5) * w); g.fill(); } }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = this.body.map.flipY; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    // gamcha: woven check scarf
    const k = document.createElement('canvas'); k.width = k.height = 64; const q = k.getContext('2d'); q.fillStyle = op.scarf; q.fillRect(0, 0, 64, 64); q.fillStyle = 'rgba(245,236,214,.5)'; for (let i = 0; i < 4; i++) { q.fillRect(i * 16, 0, 3, 64); q.fillRect(0, i * 16, 64, 3); }
    const st = new THREE.CanvasTexture(k); st.colorSpace = THREE.SRGBColorSpace; st.wrapS = st.wrapT = THREE.RepeatWrapping; st.repeat.set(5, 2);
    return { body: new THREE.MeshStandardMaterial({ map: t, normalMap: this.body.normalMap, roughness: .82, metalness: .04 }), visor: new THREE.MeshStandardMaterial({ color: op.scarf, roughness: .15, metalness: .75 }), scarf: new THREE.MeshStandardMaterial({ map: st, roughness: .95, side: THREE.DoubleSide }) };
  },
  merge(parts) {
    return THREE.mergeGeometries(parts.map(([g, col]) => {
      g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
    }));
  },
  // Guns point along -Z with the grip at the origin.
  buildGun(id) {
    const P = [], B = (x, y, z, w, h, l, c, rx = 0) => P.push([new THREE.BoxGeometry(w, h, l).rotateX(rx).translate(x, y, z), c]);
    const T = (y, z, r, l, c, r2 = r, x = 0) => P.push([new THREE.CylinderGeometry(r2, r, l, 12).rotateX(-Math.PI / 2).translate(x, y, z), c]);
    const K = '#24282a', D = '#14171a', W = '#7a4a26', W2 = '#5a3319', G = '#4d5743', S = '#8c9296', O = '#b8762b'; let fore = [0, .02, -.3], muz = -.6, sight = .1;
    const grip = (c = D) => B(0, -.055, .018, .034, .12, .05, c, -.28), guard = () => { B(0, -.035, -.055, .012, .008, .075, D); B(0, -.018, -.09, .012, .035, .008, D); };
    const irons = (a, b, y) => { B(0, y + .018, a, .006, .03, .008, D); B(-.012, y + .016, b, .006, .026, .012, D); B(.012, y + .016, b, .006, .026, .012, D); };
    const rail = (z0, z1, y) => { for (let z = z0; z > z1; z -= .024) B(0, y, z, .024, .008, .013, D); };
    if (id === 'dao') { B(0, 0, 0, .03, .04, .15, W); B(0, 0, -.09, .045, .055, .02, O); B(0, .006, -.26, .008, .055, .32, S); B(0, .02, -.45, .008, .085, .12, S, .16); return { geo: this.merge(P), fore, muz: -.5, sight: .1 }; }
    if (id === 'chorui') { B(0, .045, -.06, .03, .036, .2, K); B(0, .02, -.05, .026, .022, .17, D); grip(W2); guard(); T(.047, -.17, .008, .03, D); irons(-.15, .03, .06); fore = [-.02, -.05, .0]; muz = -.19; sight = .085; }
    if (id === 'bolta') { B(0, .035, -.09, .044, .075, .26, G); T(.045, -.29, .02, .16, D); T(.045, -.4, .011, .08, S); B(0, -.09, -.13, .026, .2, .042, D, .06); grip(); guard(); B(0, .05, .12, .016, .016, .16, K); B(0, .0, .2, .02, .11, .018, K); rail(.02, -.2, .077); irons(-.33, .02, .07); B(0, -.03, -.27, .026, .09, .03, K); fore = [0, -.02, -.27]; muz = -.45; }
    if (id === 'jhinuk') { B(0, .035, -.08, .046, .08, .3, K); T(.045, -.32, .024, .2, G); T(.045, -.45, .011, .07, S); B(0, -.085, -.16, .026, .19, .046, G, .14); grip(); guard(); B(0, .03, .16, .03, .07, .17, G); B(0, .0, .25, .03, .13, .02, D); rail(.04, -.2, .08); irons(-.38, .03, .074); fore = [0, .015, -.31]; muz = -.49; }
    if (id === 'baaj') { B(0, .035, -.08, .046, .08, .3, G); B(0, .04, -.36, .05, .062, .27, G); for (let i = 0; i < 5; i++) B(0, .04, -.27 - i * .045, .054, .012, .02, D); T(.045, -.58, .011, .18, K); T(.045, -.69, .017, .06, D); B(0, -.085, -.14, .026, .17, .062, D, .2); grip(); guard(); T(.04, .14, .017, .14, K); B(0, .015, .24, .034, .11, .15, G); rail(.05, -.48, .08); irons(-.46, .03, .076); fore = [0, .0, -.36]; muz = -.72; }
    if (id === 'shimul') { B(0, .03, -.08, .042, .075, .3, K); B(0, .035, -.33, .046, .055, .2, W); T(.066, -.38, .011, .26, K); T(.035, -.57, .012, .3, K); B(0, .07, -.64, .01, .07, .014, D); T(.035, -.74, .018, .05, D); for (let i = 0; i < 4; i++) B(0, -.05 - i * .043, -.15 - i * i * .009, .027, .052, .062, D, .1 + i * .13); grip(W); guard(); B(0, .0, .2, .034, .085, .26, W, .1); B(0, -.015, .33, .036, .12, .014, D); irons(-.64, -.2, .07); fore = [0, .005, -.34]; muz = -.77; }
    if (id === 'garo') { B(0, .035, -.1, .06, .1, .38, K); B(0, .1, -.1, .062, .02, .26, G); T(.045, -.5, .014, .5, K); for (let i = 0; i < 6; i++) T(.045, -.34 - i * .045, .026, .014, D); T(.045, -.78, .02, .07, D); B(.0, -.09, -.13, .1, .14, .12, G); B(-.03, -.08, -.6, .01, .22, .012, S, .5); B(.03, -.08, -.6, .01, .22, .012, S, .5); grip(); guard(); B(0, .01, .21, .036, .12, .24, G); irons(-.7, .03, .108); fore = [0, -.02, -.32]; muz = -.82; sight = .13; }
    if (id === 'dhol') { B(0, .035, -.08, .046, .08, .26, K); T(.052, -.47, .015, .56, K); T(.02, -.42, .014, .46, D); T(.02, -.37, .027, .17, W); for (let i = 0; i < 5; i++) T(.02, -.31 - i * .03, .029, .008, W2); grip(W); guard(); B(0, .0, .19, .036, .095, .28, W, .12); B(0, -.018, .33, .038, .125, .014, D); irons(-.73, -.0, .066); fore = [0, .0, -.37]; muz = -.76; }
    if (id === 'machranga') { B(0, .035, -.1, .046, .08, .36, G); B(0, .035, -.42, .048, .06, .3, G); T(.045, -.72, .012, .34, K); T(.045, -.91, .019, .08, D); B(0, -.075, -.16, .027, .14, .075, D, .08); grip(); guard(); B(0, .01, .23, .036, .1, .3, G); B(0, .072, .2, .03, .03, .13, D); rail(.05, -.5, .08); fore = [0, .0, -.42]; muz = -.96; }
    if (id === 'shokun') { B(0, .02, -.16, .052, .07, .62, W); T(.055, -.1, .022, .32, K); T(.055, -.62, .015, .8, K, .012); T(.055, -1.04, .022, .09, D); P.push([new THREE.CylinderGeometry(.006, .006, .07, 6).rotateZ(1.2).translate(.05, .045, .0), S]); P.push([new THREE.SphereGeometry(.012, 8, 6).translate(.082, .033, .0), D]); B(0, -.045, -.17, .03, .07, .1, D); grip(W2); guard(); B(0, .005, .25, .04, .1, .34, W); B(0, .068, .22, .034, .035, .16, W2); B(0, -.005, .43, .042, .125, .016, D); rail(.02, -.24, .08); fore = [0, .0, -.38]; muz = -1.09; }
    const geo = this.merge(P); geo.computeBoundingBox(); return { geo, fore, muz, sight };
  },
  scopeGeo(z) { // attached above the receiver
    const T = (y, zz, r, l, c, r2 = r) => [new THREE.CylinderGeometry(r2, r, l, 14).rotateX(-Math.PI / 2).translate(0, y, zz), c], B = (y, zz, w, h, l, c) => [new THREE.BoxGeometry(w, h, l).translate(0, y, zz), c], D = '#15181a';
    return z > 2 ? this.merge([T(.13, -.06, .017, .2, D), T(.13, -.19, .026, .08, D, .024), T(.13, .06, .022, .06, D), B(.1, -.02, .02, .03, .03, D), B(.1, -.1, .02, .03, .03, D), B(.152, -.06, .016, .02, .024, '#a8482a')]) : this.merge([T(.122, -.05, .024, .11, D), B(.096, -.05, .026, .022, .06, D), T(.122, -.106, .021, .004, '#5b8c86')]);
  },
  buildItems() {
    const B = (x, y, z, w, h, l, c) => [new THREE.BoxGeometry(w, h, l).translate(x, y, z), c], C = (x, y, z, r, h, c, s = 14) => [new THREE.CylinderGeometry(r, r, h, s).translate(x, y, z), c], I = this.items;
    const ammo = (c, t) => this.merge([B(0, .08, 0, .26, .16, .17, c), B(0, .168, 0, .27, .02, .18, '#2a2d28'), B(0, .09, .087, .14, .07, .004, t)]);
    I.light = ammo('#5c6a3a', '#e3d9a8'); I.rifle = ammo('#7a5a2c', '#efd9a0'); I.shell = ammo('#7e2d22', '#f0d8c0'); I.heavy = ammo('#3a4656', '#d5dbe2');
    I.med = this.merge([B(0, .11, 0, .34, .22, .22, '#e8e2d2'), B(0, .11, .112, .13, .04, .004, '#2c7a55'), B(0, .11, .112, .04, .13, .005, '#2c7a55'), B(0, .235, 0, .12, .025, .03, '#33403a')]);
    I.band = this.merge([C(0, .05, 0, .07, .1, '#efe8d8'), C(0, .05, 0, .025, .102, '#b9ad94')]); I.cha = this.merge([C(0, .13, 0, .055, .24, '#a63a26'), C(0, .275, 0, .045, .05, '#d9d2c0'), C(0, .05, 0, .057, .03, '#d9d2c0')]);
    I.wall = this.merge([B(0, .16, 0, .5, .32, .03, '#aeb6b8'), B(0, .16, .02, .52, .03, .02, '#6b4a2a'), B(0, .3, .02, .52, .03, .02, '#6b4a2a'), B(0, .02, .02, .52, .03, .02, '#6b4a2a')]);
    I.nade = this.merge([[new THREE.SphereGeometry(.055, 12, 10).scale(1, 1.2, 1).translate(0, .07, 0), '#3d4a30'], C(0, .145, 0, .018, .04, '#9aa0a0'), B(.03, .12, 0, .012, .08, .018, '#9aa0a0')]);
    const soft = (x, y, z, w, h, d, c) => { const r = Math.min(w, h, d) * .3, X = w / 2 - r, Y = h / 2 - r, s = new THREE.Shape(); s.moveTo(-X, -Y - r * .4); s.lineTo(X, -Y - r * .4); s.quadraticCurveTo(X + r * .4, -Y - r * .4, X + r * .4, -Y); s.lineTo(X + r * .4, Y); s.quadraticCurveTo(X + r * .4, Y + r * .4, X, Y + r * .4); s.lineTo(-X, Y + r * .4); s.quadraticCurveTo(-X - r * .4, Y + r * .4, -X - r * .4, Y); s.lineTo(-X - r * .4, -Y); s.quadraticCurveTo(-X - r * .4, -Y - r * .4, -X, -Y - r * .4); return [new THREE.ExtrudeGeometry(s, { depth: d - r * 1.2, bevelThickness: r * .6, bevelSize: r * .6, bevelSegments: 3, curveSegments: 4 }).translate(x, y, z - d / 2 + r * .6), c]; };
    for (let l = 1; l < 4; l++) {
      const c = ['#6d7568', '#48586a', '#2a2c2e'][l - 1], e = RARITY[l];
      I['vest' + l] = this.merge([soft(0, .19, 0, .36, .36, .1, c), soft(-.1, .1, .06, .085, .12, .05, '#2a2e26'), soft(0, .1, .06, .085, .12, .05, '#2a2e26'), soft(.1, .1, .06, .085, .12, .05, '#2a2e26'), B(0, .29, .052, .16, .016, .006, e)]);
      I['helm' + l] = this.merge([[new THREE.SphereGeometry(.15, 18, 10, 0, 6.3, 0, 1.75).scale(1, .95, 1.15).translate(0, .06, 0), c], B(0, .06, .16, .2, .015, .08, c), [new THREE.TorusGeometry(.152, .008, 5, 22).rotateX(1.57).scale(1, 1, 1.15).translate(0, .075, 0), e]]);
      const k = ['#6b6248', '#55604a', '#3d4238'][l - 1], pd = .11 + l * .022, ph = .27 + l * .035; I['pack' + l] = this.merge([soft(0, .19, 0, .29, ph, pd, k), soft(0, .2 + ph / 2, 0, .27, .075, pd + .025, '#33352a'), soft(0, .12, pd / 2 + .02, .2, .14, .06, '#4a4736'), soft(-.16, .13, 0, .055, .16, .09, '#4a4736'), soft(.16, .13, 0, .055, .16, .09, '#4a4736'), B(-.07, .2, pd / 2 + .012, .022, ph * .9, .008, '#2a2b22'), B(.07, .2, pd / 2 + .012, .022, ph * .9, .008, '#2a2b22'), B(0, .15, pd / 2 + .053, .07, .014, .004, e)]);
    }
    I.mag = this.merge([B(0, .1, 0, .04, .2, .07, '#23272a'), B(0, .02, 0, .046, .03, .076, '#a8482a')]); I.grip = this.merge([B(0, .06, 0, .035, .12, .04, '#23272a'), B(0, .125, 0, .04, .02, .09, '#23272a')]);
    I.muzzle = this.merge([[new THREE.CylinderGeometry(.022, .022, .1, 12).rotateZ(1.57).translate(0, .03, 0), '#3b4044']]); I.scope2 = this.scopeGeo(2).translate(0, -.08, 0); I.scope4 = this.scopeGeo(4).translate(0, -.08, 0);
    this.scopes = { scope2: this.scopeGeo(2), scope4: this.scopeGeo(4) };
  },
};

const _a = V3Lazy(), _b = V3Lazy(), _c = V3Lazy(), _d = V3Lazy(), _e = V3Lazy(), _f = V3Lazy(), _g = V3Lazy(), _h = V3Lazy();
function V3Lazy() { return new THREE.Vector3(); }
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');

class Rig {
  constructor(opId, scene) {
    this.scene = scene; this.op = opId; this.root = new THREE.Group(); this.inner = new THREE.Group(); this.root.add(this.inner);
    this.model = THREE.SkeletonUtils.clone(Models.gltf.scene); this.inner.add(this.model); const M = Models.bodies[opId], B = this.b = {};
    this.meshes = []; this.model.traverse(o => { if (o.isMesh) { o.material = /visor/i.test(o.material.name) ? M.visor : M.body; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.meshes.push(o); } if (/^mixamorig/.test(o.name)) B[o.name.replace(/^mixamorig:?/, '')] = o; });
    this.mixer = new THREE.AnimationMixer(this.model); this.act = {}; for (const n of ['Idle', 'Walk', 'Run']) { const a = this.mixer.clipAction(Models.clips[n]); a.play(); a.setEffectiveWeight(n === 'Idle' ? 1 : 0); this.act[n] = a; } this.mixer.update(Math.random() * 3);
    // gear hangs off the bones; bones are in centimetres
    const hang = (bone, geo, mat, p, s = 1, r = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(p[0] * 100, p[1] * 100, p[2] * 100); m.scale.setScalar(100 * s); m.rotation.set(...r); m.castShadow = true; bone.add(m); return m; };
    this.scarf = hang(B.Neck, new THREE.TorusGeometry(.098, .036, 8, 20).rotateX(1.57).scale(1.06, .95, 1.0), M.scarf, [0, .015, .012]);
    const tail = new THREE.PlaneGeometry(.12, .34, 3, 5), tp = tail.attributes.position; for (let i = 0; i < tp.count; i++) tp.setZ(i, Math.sin(tp.getY(i) * 9 + tp.getX(i) * 14) * .012); tail.computeVertexNormals(); hang(B.Spine2, tail, M.scarf, [.07, .06, .165], 1, [-.12, 0, .1]);
    this.vest = hang(B.Spine2, Models.items.vest1, Models.itemMat, [0, -.2, .1], .96); this.pack = hang(B.Spine2, Models.items.pack1, Models.itemMat, [0, -.2, -.19], 1, [0, Math.PI, 0]); this.helm = hang(B.Head, Models.items.helm1, Models.itemMat, [0, .1, .02], .98); this.vest.visible = this.pack.visible = this.helm.visible = false;
    this.gun = new THREE.Group(); this.gunMesh = new THREE.Mesh(Models.guns.dao.geo, Models.gunMat); this.gunMesh.castShadow = true; this.scopeMesh = new THREE.Mesh(Models.scopes.scope2, Models.gunMat); this.scopeMesh.visible = false; this.gun.add(this.gunMesh, this.scopeMesh); this.root.add(this.gun); this.weapon = 'dao'; this.slung = new THREE.Mesh(Models.guns.dao.geo, Models.gunMat); this.sling = new THREE.Group(); this.sling.position.set(-15, -22, -17); this.sling.rotation.set(1.62, .16, 0, 'ZXY'); this.sling.scale.setScalar(100); this.slung.visible = false; this.sling.add(this.slung); B.Spine2.add(this.sling);
    this.kick = 0; this.w = { Idle: 1, Walk: 0, Run: 0 }; this.crouch = 0; this.aim = 0; this.leg = 0; this.lean = 0; this.fall = 0; this.t = Math.random() * 9;
    scene.add(this.root);
  }
  dispose() { this.scene.remove(this.root); if (this.chute) this.scene.remove(this.chute); this.mixer.stopAllAction(); }
  setGun(id, scope, back) { this.weapon = id; this.gunMesh.geometry = Models.guns[id].geo; this.scopeMesh.visible = !!scope; if (scope) this.scopeMesh.geometry = Models.scopes[scope]; this.slung.visible = !!back; if (back) { this.slung.geometry = Models.guns[back].geo; this.slung.position.z = -(Models.guns[back].muz + .3) / 2; } }
  setGear(v, h, p) { this.vest.visible = v > 0; if (v) this.vest.geometry = Models.items['vest' + v]; this.helm.visible = h > 0; if (h) this.helm.geometry = Models.items['helm' + h]; this.pack.visible = p > 0; if (p) this.pack.geometry = Models.items['pack' + p]; }
  // rotate `bone` by world-space quaternion q
  turn(bone, q) { bone.getWorldQuaternion(_q2); _q2.premultiply(q); bone.parent.getWorldQuaternion(_q3).invert(); bone.quaternion.copy(_q3.multiply(_q2)); bone.updateMatrixWorld(true); }
  // Two-bone IK: place `end` at world point t, bending toward pole
  ik(up, lo, end, t, pole) {
    const A = _a.setFromMatrixPosition(up.matrixWorld), B = _b.setFromMatrixPosition(lo.matrixWorld), C = _c.setFromMatrixPosition(end.matrixWorld), l1 = A.distanceTo(B), l2 = B.distanceTo(C), dir = _d.subVectors(t, A); let L = dir.length(); dir.divideScalar(L || 1); L = clamp(L, .05, (l1 + l2) * .999);
    const cs = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), sn = Math.sqrt(1 - cs * cs), p = _e.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize(), E = _f.copy(A).addScaledVector(dir, cs * l1).addScaledVector(p, sn * l1), T = _h.copy(A).addScaledVector(dir, L);
    this.turn(up, _q.setFromUnitVectors(_g.subVectors(B, A).normalize(), E.sub(A).normalize())); B.setFromMatrixPosition(lo.matrixWorld); C.setFromMatrixPosition(end.matrixWorld);
    this.turn(lo, _q.setFromUnitVectors(_g.subVectors(C, B).normalize(), T.sub(B).normalize()));
  }
  // s: {x,y,z,yaw,pitch,speed,moveYaw,crouch,ads,state,grounded,melee,reload,busy,armed}
  update(dt, s) {
    const b = this.b, st = s.state, k = Math.min(1, dt * 11); this.t += dt; this.root.position.set(s.x, s.y, s.z); this.root.rotation.y = s.yaw;
    const run = smooth(3.4, 6, s.speed), walk = smooth(.2, 1.6, s.speed) * (1 - run); this.w.Run = lerp(this.w.Run, run, k); this.w.Walk = lerp(this.w.Walk, walk, k); this.w.Idle = Math.max(0, 1 - this.w.Run - this.w.Walk);
    let off = 0, back = 1; if (s.speed > .3) { off = angDiff(s.moveYaw, s.yaw); if (Math.abs(off) > 1.75) { off = angDiff(off, Math.PI); back = -1; } off = clamp(off, -1.1, 1.1); }
    this.leg = lerp(this.leg, off, k); this.crouch = lerp(this.crouch, s.crouch ? 1 : 0, k); this.aim = lerp(this.aim, s.ads || s.firing ? 1 : 0, Math.min(1, dt * 14)); this.lean = lerp(this.lean, s.sprint ? .16 : 0, k); this.kick = Math.max(0, this.kick - dt * 9);
    for (const n in this.act) this.act[n].setEffectiveWeight(this.w[n]); const cad = st === 'ground' && !s.grounded ? .15 : 1; this.act.Walk.setEffectiveTimeScale(back * cad * clamp(s.speed / 1.65, .6, 1.9)); this.act.Run.setEffectiveTimeScale(back * cad * clamp(s.speed / 5.0, .7, 1.5)); this.mixer.update(dt);
    this.inner.rotation.set(0, 0, 0); this.inner.position.set(0, 0, 0); this.gun.visible = true;
    if (st === 'dead') { this.fall = Math.min(1, this.fall + dt * 1.9); const f = this.fall * this.fall * (3 - 2 * this.fall); this.inner.rotation.x = f * 1.5; this.inner.position.y = f * .16; this.gun.visible = false; this.root.updateMatrixWorld(true); this.limp(f); return; } this.fall = 0;
    if (st === 'sky' || st === 'chute') return this.air(dt, s);
    if (st === 'knocked') { this.inner.rotation.x = -1.36; this.inner.position.set(0, .2, .75); this.gun.visible = false; this.act.Walk.setEffectiveTimeScale(s.speed > .1 ? .8 : 0); this.root.updateMatrixWorld(true); const f = _g.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw)).clone(), r = V3(-f.z, 0, f.x), ph = Math.sin(this.t * 4) * (s.speed > .1 ? .16 : .02); for (const [S, q] of [['Left', -1], ['Right', 1]]) this.ik(b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand'], V3(s.x, s.y + .07, s.z).addScaledVector(f, .62 + ph * q).addScaledVector(r, q * .3), r.clone().multiplyScalar(q).add(V3(0, .4, 0))); return; }
    // legs face travel, upper body faces aim
    this.inner.rotation.y = this.leg; const cr = this.crouch; this.root.updateMatrixWorld(true);
    if (cr > .02) {
      const L = _tgt[0].setFromMatrixPosition(b.LeftFoot.matrixWorld), R = _tgt[1].setFromMatrixPosition(b.RightFoot.matrixWorld), fx = -Math.sin(s.yaw + this.leg), fz = -Math.cos(s.yaw + this.leg); L.x += fx * .2 * cr; L.z += fz * .2 * cr; R.x -= fx * .16 * cr; R.z -= fz * .16 * cr; R.y += .05 * cr;
      this.sink(.4 * cr); const pole = _tgt[2].set(fx, .15, fz); this.ik(b.LeftUpLeg, b.LeftLeg, b.LeftFoot, L, pole); this.ik(b.RightUpLeg, b.RightLeg, b.RightFoot, R, pole);
    }
    const right = _tgt[3].set(Math.cos(s.yaw), 0, -Math.sin(s.yaw)), pit = s.pitch, tw = -this.leg;
    _q.setFromAxisAngle(_up, tw); this.turn(b.Spine, _q.clone()); const bend = pit * .55 - this.lean - cr * .16; for (const n of ['Spine', 'Spine1', 'Spine2']) this.turn(b[n], _q.setFromAxisAngle(right, bend / 3)); this.turn(b.Neck, _q.setFromAxisAngle(right, -bend * .5 + pit * .3));
    // weapon placement in the actor frame
    const id = this.weapon, G = Models.guns[id], sp = _tgt[4].setFromMatrixPosition(b.RightArm.matrixWorld), f = _tgt[5].set(-Math.sin(s.yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(s.yaw) * Math.cos(pit)), up = _tgt[6].crossVectors(right, f);
    const gun = this.gun, melee = id === 'dao', a = this.aim, pistol = id === 'chorui'; let gp, gq;
    if (melee || s.busy) {
      const sw = s.melee > 0 ? Math.sin((1 - s.melee) * Math.PI) : 0; if (s.busy) { this.gun.visible = false; const h = _tgt[7].copy(sp).addScaledVector(f, .34).addScaledVector(up, -.2).addScaledVector(right, -.1); this.ik(b.RightArm, b.RightForeArm, b.RightHand, h, _tgt[8].copy(right).multiplyScalar(.5).addScaledVector(_up, -1)); this.ik(b.LeftArm, b.LeftForeArm, b.LeftHand, h.addScaledVector(right, -.12), _tgt[8].copy(right).multiplyScalar(-.5).addScaledVector(_up, -1)); return; }
      const sg = Math.sin(this.t * 9) * .1 * this.w.Run; gp = _tgt[7].copy(sp).addScaledVector(f, .22 + sw * .42 + sg).addScaledVector(up, -.42 + sw * .4).addScaledVector(right, .1 - sw * .34); this.ik(b.RightArm, b.RightForeArm, b.RightHand, gp, _tgt[8].copy(right).multiplyScalar(.6).addScaledVector(_up, -1)); _eu.set(pit + .55 - sw * 1.1, s.yaw + sw * .9, 0); gun.quaternion.setFromEuler(_eu);
    } else {
      const sway = Math.sin(this.t * (s.speed > 3 ? 10 : 2)) * (.004 + .014 * this.w.Run), low = s.sprint ? 1 : 0, rl = s.reload > 0 ? Math.sin(s.reload * Math.PI) : 0; this.low = lerp(this.low || 0, low, k);
      const L = this.low, F = lerp(.2, pistol ? .44 : .22, a) + (pistol ? .16 * (1 - a) : 0) - this.kick * .035, U = lerp(-.13, -.015, a) - L * .16 + sway - rl * .06, X = lerp(-.05, pistol ? -.17 : -.1, a) - L * .1;
      gp = _tgt[7].copy(sp).addScaledVector(f, F).addScaledVector(up, U).addScaledVector(right, X); _eu.set(pit + this.kick * .05 - L * .35 + rl * .28, s.yaw + L * .75, rl * .5); gq = gun.quaternion.setFromEuler(_eu);
      const h = _tgt[9].set(0, -.045, .03).applyQuaternion(gq).add(gp); this.ik(b.RightArm, b.RightForeArm, b.RightHand, h, _tgt[8].copy(right).multiplyScalar(.75).addScaledVector(_up, -1));
      const o = G.fore, dz = rl * .16; h.set(o[0] - .015, o[1] - .035 - rl * .1, o[2] + .06 + dz).applyQuaternion(gq).add(gp); this.ik(b.LeftArm, b.LeftForeArm, b.LeftHand, h, _tgt[8].copy(right).multiplyScalar(-.55).addScaledVector(_up, -1)); this.curl('Left', .7);
    }
    this.curl('Right', 1.05); gun.position.copy(gp).sub(this.root.position).applyAxisAngle(_up, -s.yaw); gun.quaternion.premultiply(_q.setFromAxisAngle(_up, -s.yaw));
  }
  sink(d) { const h = this.b.Hips, p = _h.setFromMatrixPosition(h.matrixWorld); p.y -= d; h.position.copy(h.parent.worldToLocal(p)); h.updateMatrixWorld(true); }
  curl(S, v) { const b = this.b; for (const n of ['Index', 'Middle', 'Ring', 'Pinky']) for (let i = 1; i < 4; i++) { const j = b[S + 'Hand' + n + i]; if (j) j.rotation.set(v, 0, 0); } }
  limp(f) { const b = this.b; b.LeftArm.rotation.z += .5 * f; b.RightArm.rotation.z -= .7 * f; b.LeftLeg.rotation.x -= .5 * f; }
  air(dt, s) {
    const b = this.b, sky = s.state === 'sky', f = V3(-Math.sin(s.yaw), 0, -Math.cos(s.yaw)), r = V3(-f.z, 0, f.x), w = Math.sin(this.t * 7) * .03; this.gun.visible = false; this.w.Run = this.w.Walk = 0;
    if (sky) { this.inner.rotation.x = -1.3 - (s.dive ? .3 : 0); this.inner.position.y = 1; } else { this.inner.rotation.x = .1; this.inner.rotation.z = Math.sin(this.t * 1.7) * .05; } this.root.updateMatrixWorld(true);
    for (const [S, q] of [['Left', -1], ['Right', 1]]) {
      const sh = V3().setFromMatrixPosition(b[S + 'Arm'].matrixWorld), hip = V3().setFromMatrixPosition(b[S + 'UpLeg'].matrixWorld);
      if (sky) { const d = s.dive ? .1 : 1; this.ik(b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand'], sh.addScaledVector(r, q * (.14 + .28 * d)).addScaledVector(f, s.dive ? -.42 : .2).add(V3(0, .12 + w * q, 0)), f.clone().multiplyScalar(-1).add(V3(0, .4, 0))); this.ik(b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], hip.addScaledVector(r, q * .22 * d).addScaledVector(f, -.72).add(V3(0, .28 + w, 0)), V3(0, -1, 0)); }
      else { this.ik(b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand'], sh.addScaledVector(r, q * .16).addScaledVector(f, .1).add(V3(0, .46, 0)), r.clone().multiplyScalar(q)); this.ik(b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], hip.addScaledVector(f, q > 0 ? .3 : .16).add(V3(0, -.72 + w, 0)), f); }
    }
    if (!sky && !this.chute) this.chute = makeChute(Models.bodies[this.op].scarf); if (this.chute) { if (!sky && !this.chute.parent) this.root.add(this.chute); this.chute.visible = !sky; this.open = sky ? .1 : Math.min(1, (this.open || .1) + dt * 1.8); this.chute.scale.set(this.open, .5 + this.open * .5, this.open); this.chute.rotation.z = Math.sin(this.t * 1.7) * .06; }
  }
  land() { if (this.chute) { this.root.remove(this.chute); this.chute = null; this.open = 0; } }
  muzzle(out) { return this.gun.localToWorld(out.set(0, .045, Models.guns[this.weapon].muz)); }
}
const _up = new THREE.Vector3(0, 1, 0), _tgt = Array.from({ length: 10 }, () => new THREE.Vector3());
function makeChute(mat) { // ram-air canopy with ribs and lines
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(6, 2.3, 26, 7), p = geo.attributes.position, m = new THREE.MeshStandardMaterial({ map: mat.map, side: THREE.DoubleSide, roughness: .85 });
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 3, v = p.getY(i) / 1.15, a = u * 1.05; p.setXYZ(i, Math.sin(a) * 3.4, 3.1 + Math.cos(a) * 3.1 + (1 - v * v) * .22 + Math.abs(Math.sin(u * 20.4)) * .1, -v * 1.15); } geo.computeVertexNormals(); const c = new THREE.Mesh(geo, m); c.castShadow = true; g.add(c);
  const l = []; for (let i = -3; i <= 3; i++) for (const z of [-1, 1]) { const a = i / 3 * 1.05; l.push(i < 0 ? -.22 : .22, 1.75, 0, Math.sin(a) * 3.4, 3.1 + Math.cos(a) * 3.1, z); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a2d2a }))); return g;
}
