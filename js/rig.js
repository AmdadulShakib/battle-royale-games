'use strict';
// Weapon models and the animated soldier rig (skinned model + aim, crouch, parachute poses solved with IK).
const Models = {
  guns: {}, items: {},
  async load() {
    const bin = Uint8Array.from(atob(ASSETS.model), c => c.charCodeAt(0));
    this.gltf = await new Promise((ok, no) => new THREE.GLTFLoader().parse(bin.buffer, '', ok, no));
    this.clips = Object.fromEntries(this.gltf.animations.map(a => [a.name, a]));
    this.gunMat = this.metal();
    this.itemMat = Worn.item(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: .04 }));
    this.wearMat = Worn.wear(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, envMapIntensity: .85 }));
    for (const id of [...Object.keys(GUNS), 'dao']) this.guns[id] = this.gun(id);
    this.buildItems(); this.bits();
  },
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
    const soft = (x, y, z, w, h, d, c) => { const r = Math.min(w, h, d) * .3, X = w / 2 - r, Y = h / 2 - r, s = new THREE.Shape(); s.moveTo(-X, -Y - r * .4); s.lineTo(X, -Y - r * .4); s.quadraticCurveTo(X + r * .4, -Y - r * .4, X + r * .4, -Y); s.lineTo(X + r * .4, Y); s.quadraticCurveTo(X + r * .4, Y + r * .4, X, Y + r * .4); s.lineTo(-X, Y + r * .4); s.quadraticCurveTo(-X - r * .4, Y + r * .4, -X - r * .4, Y); s.lineTo(-X - r * .4, -Y); s.quadraticCurveTo(-X - r * .4, -Y - r * .4, -X, -Y - r * .4); return [new THREE.ExtrudeGeometry(s, { depth: d - r * 1.2, bevelThickness: r * .6, bevelSize: r * .6, bevelSegments: 3, curveSegments: 4 }).translate(x, y, z - d / 2 + r * .6), c]; };
    for (let l = 1; l < 4; l++) {
      const c = ['#6d7568', '#48586a', '#2a2c2e'][l - 1], e = RARITY[l];
      I['vest' + l] = Folk.item(Folk.armour('vest', l, 'm')); I['helm' + l] = Folk.item(Folk.armour('helm', l, 'm'));
      const k = ['#6b6248', '#55604a', '#3d4238'][l - 1], pd = .11 + l * .022, ph = .27 + l * .035; I['pack' + l] = this.merge([soft(0, .19, 0, .29, ph, pd, k), soft(0, .2 + ph / 2, 0, .27, .075, pd + .025, '#33352a'), soft(0, .12, pd / 2 + .02, .2, .14, .06, '#4a4736'), soft(-.16, .13, 0, .055, .16, .09, '#4a4736'), soft(.16, .13, 0, .055, .16, .09, '#4a4736'), B(-.07, .2, pd / 2 + .012, .022, ph * .9, .008, '#2a2b22'), B(.07, .2, pd / 2 + .012, .022, ph * .9, .008, '#2a2b22'), B(0, .15, pd / 2 + .053, .07, .014, .004, e)]);
    }
  },
};

const _a = V3Lazy(), _b = V3Lazy(), _c = V3Lazy(), _d = V3Lazy(), _e = V3Lazy(), _f = V3Lazy(), _g = V3Lazy(), _h = V3Lazy();
function V3Lazy() { return new THREE.Vector3(); }
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _m = new THREE.Matrix4(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');

const _RX = new THREE.Vector3(1, .12, 0), _RY = new THREE.Vector3(-.1, -.5, -.85), _LX = new THREE.Vector3(-.25, -1, .1), _LY = new THREE.Vector3(.78, .05, -.62); // hands on a gun: back of the hand, fingers

class Rig {
  constructor(opId, scene, look = 0) {
    this.scene = scene; this.op = opId; this.root = new THREE.Group(); this.inner = new THREE.Group(); this.root.add(this.inner);
    this.model = THREE.SkeletonUtils.clone(Models.gltf.scene); this.inner.add(this.model); const B = this.b = {}; let old = [];
    this.model.traverse(o => { if (o.isMesh) old.push(o); if (/^mixamorig/.test(o.name)) B[o.name.replace(/^mixamorig:?/, '')] = o; });
    // the body from people.js takes the place of the mesh that came with the skeleton
    const sk = old[0], put = (geo, mat = Folk.mat(opId, look)) => { const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; sk.parent.add(m); m.bind(sk.skeleton, sk.bindMatrix); return m; }; this.skin = put(Folk.build(opId)); this.hat = this.skin.geometry.hat ? put(this.skin.geometry.hat) : null; this.body = FOLK[opId].build; this.vest = put(Folk.armour('vest', 1, this.body), Models.wearMat); this.helm = put(Folk.armour('helm', 1), Models.wearMat); this.meshes = [this.skin, this.vest, this.helm]; if (this.hat) this.meshes.push(this.hat); for (const o of old) o.parent.remove(o);
    this.mixer = new THREE.AnimationMixer(this.model); this.act = {}; for (const n of ['Idle', 'Walk', 'Run']) { const a = this.mixer.clipAction(Models.clips[n]); a.play(); a.setEffectiveWeight(n === 'Idle' ? 1 : 0); this.act[n] = a; } this.mixer.update(Math.random() * 3);
    // gear hangs off the bones; bones are in centimetres
    const hang = (bone, geo, mat, p, s = 1, r = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(p[0] * 100, p[1] * 100, p[2] * 100); m.scale.setScalar(100 * s); m.rotation.set(...r); m.castShadow = true; bone.add(m); return m; };
    this.pack = hang(B.Spine2, Models.items.pack1, Models.itemMat, [0, -.2, -.2], 1, [0, Math.PI, 0]); this.vest.visible = this.pack.visible = this.helm.visible = false;
    this.gun = new THREE.Group(); this.gunMesh = new THREE.Mesh(Models.guns.dao.geo, Models.gunMat); this.gunMesh.castShadow = true; this.clip = new THREE.Mesh(Models.guns.dao.geo, Models.gunMat); this.clip.visible = false; this.bomb = new THREE.Mesh(Models.items.nade, Models.itemMat); this.bomb.visible = false; this.root.add(this.bomb); this.jolt = 0; this.gun.add(this.gunMesh, this.clip); this.root.add(this.gun); this.weapon = 'dao'; this.G = Models.guns.dao; this.slung = new THREE.Mesh(Models.guns.dao.geo, Models.gunMat); this.sling = new THREE.Group(); this.sling.position.set(-15, -22, -17); this.sling.rotation.set(1.62, .16, 0, 'ZXY'); this.sling.scale.setScalar(100); this.slung.visible = false; this.sling.add(this.slung); B.Spine2.add(this.sling);
    this.kick = 0; this.w = { Idle: 1, Walk: 0, Run: 0 }; this.crouch = 0; this.aim = 0; this.leg = 0; this.lean = 0; this.fall = 0; this.t = Math.random() * 9;
    scene.add(this.root);
  }
  dispose() { this.scene.remove(this.root); if (this.chute) this.scene.remove(this.chute); this.mixer.stopAllAction(); }
  // g = gun in hand or null for the dao, back = gun on the back; both { id, att }
  setGun(g, back) { this.weapon = g ? g.id : 'dao'; const G = this.G = g ? Models.gun(g.id, g.att) : Models.guns.dao; this.cut = false; this.clip.visible = false; this.gunMesh.geometry = G.geo; this.tmpBack = false; this.slung.visible = !!back; if (back) { const q = Models.gun(back.id, back.att); this.slung.geometry = q.geo; this.slung.position.z = -(q.muz + .3) / 2; } }
  // take the magazine (or pump handle) off the model so the left hand can carry it
  split(on) { const G = this.G; if (!G.bare) on = false; if (on !== this.cut) { this.cut = on; this.gunMesh.geometry = on ? G.bare() : G.geo; if (on) this.clip.geometry = G.loose(); this.clip.visible = on; } return on; }
  setGear(v, h, p) { this.vest.visible = v > 0; if (v) this.vest.geometry = Folk.armour('vest', v, this.body); this.helm.visible = h > 0; if (h) this.helm.geometry = Folk.armour('helm', h); if (this.hat) this.hat.visible = !h; this.fit(); this.pack.visible = p > 0; if (p) this.pack.geometry = Models.items['pack' + p]; }
  // fewer triangles for people far away
  detail(low) { if (low !== this.low) { this.low = low; this.fit(); } }
  fit() { this.skin.geometry = Folk.build(this.op, this.low, this.helm.visible); }
  // rotate `bone` by world-space quaternion q
  turn(bone, q) { bone.getWorldQuaternion(_q2); _q2.premultiply(q); bone.parent.getWorldQuaternion(_q3).invert(); bone.quaternion.copy(_q3.multiply(_q2)); bone.updateMatrixWorld(true); }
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
    const m = s.state !== 'ground' ? s.state : s.prone ? 'prone' : s.slide ? 'slide' : 'stand', K = this.keep || (this.keep = BLEND.map(n => ({ b: this.b[n], q: new THREE.Quaternion(), f: new THREE.Quaternion() })).filter(o => o.b).concat([this.inner, this.gun].map(o => ({ b: o, q: new THREE.Quaternion(), f: new THREE.Quaternion(), p: V3(), g: V3() })))), h = this.b.Hips, H = this.hipK || (this.hipK = { p: V3(), g: V3() });
    if (m !== this.mode) { const t = this.mode && GLIDE[this.mode] && GLIDE[m]; this.fadeT = this.fadeL = t || 0; if (t) { for (const o of K) { o.f.copy(o.q); if (o.p) o.g.copy(o.p); } H.g.copy(H.p); } if (this.mode === 'climb' || m === 'climb') this.onBack(m === 'climb' && !(s.climb && s.climb.low)); this.mode = m; }
    this.pose(dt, s); if (this.fadeT > 0) { this.fadeT -= dt; const e = smooth(0, 1, this.fadeT / this.fadeL); for (const o of K) { o.b.quaternion.slerp(o.f, e); if (o.p) o.b.position.lerp(o.g, e); } h.position.lerp(H.g, e); } for (const o of K) { o.q.copy(o.b.quaternion); if (o.p) o.p.copy(o.b.position); } H.p.copy(h.position);
  }
  // both hands needed: hang the gun on the back
  onBack(on) { if (on) { if (this.slung.visible || this.weapon === 'dao') return; this.tmpBack = true; this.slung.visible = true; this.slung.geometry = this.G.geo; this.slung.position.z = -(this.G.muz + .3) / 2; } else if (this.tmpBack) { this.tmpBack = false; this.slung.visible = false; } }
  pose(dt, s) {
    const b = this.b, st = s.state, k = Math.min(1, dt * 11); this.t += dt; this.root.position.set(s.x, s.y, s.z); this.root.rotation.set(0, s.yaw, 0);
    const run = smooth(3.4, 6, s.speed), walk = smooth(.2, 1.6, s.speed) * (1 - run); this.w.Run = lerp(this.w.Run, run, k); this.w.Walk = lerp(this.w.Walk, walk, k); this.w.Idle = Math.max(0, 1 - this.w.Run - this.w.Walk);
    let off = 0, back = 1; if (s.speed > .3) { off = angDiff(s.moveYaw, s.yaw); if (Math.abs(off) > 1.75) { off = angDiff(off, Math.PI); back = -1; } off = clamp(off, -1.1, 1.1); }
    // standing still the feet stay planted and step round only when the body has turned far enough
    const dy = this.yaw0 === undefined ? 0 : angDiff(s.yaw, this.yaw0); this.yaw0 = s.yaw; if (s.speed > .3 || st !== 'ground' || s.prone) { this.leg = lerp(this.leg, off, k); this.shuf = 0; } else { this.leg = clamp(this.leg - dy, -1.25, 1.25); if (Math.abs(this.leg) > .8) this.shuf = 1; if (this.shuf) { this.leg *= Math.exp(-dt * 8); if (Math.abs(this.leg) < .07) this.shuf = 0; else this.w.Walk = Math.max(this.w.Walk, .55); } }
    const yr = clamp(dy / Math.max(dt, .001), -6, 6); this.roll = lerp(this.roll || 0, st === 'ground' && s.grounded ? clamp(yr * s.speed * .011, -.2, .2) : 0, Math.min(1, dt * 5)); this.dip = s.dip || 0; this.hop = lerp(this.hop || 0, s.hop ? 1 : 0, Math.min(1, dt * (s.hop ? 13 : 20))); if (s.hop && !this.hop0) this.lead = -(this.lead || 1); this.hop0 = s.hop; this.crouch = lerp(this.crouch, s.crouch ? 1 : 0, k); this.aim = lerp(this.aim, s.ads || s.firing ? 1 : 0, Math.min(1, dt * 14)); this.lean = lerp(this.lean, s.sprint ? .24 : 0, k); this.kick = Math.max(0, this.kick - dt * 9); this.jolt = Math.max(0, this.jolt - dt * 5.5); this.bomb.visible = false;
    for (const n in this.act) this.act[n].setEffectiveWeight(this.w[n]); const cad = st === 'ground' && !s.grounded ? .15 : 1; this.act.Walk.setEffectiveTimeScale(back * cad * clamp(s.speed / 1.65, .6, 1.9)); this.act.Run.setEffectiveTimeScale(back * cad * clamp(s.speed / 5.0, .7, 1.5)); this.mixer.update(dt);
    this.inner.rotation.set(0, 0, 0); this.inner.position.set(0, 0, 0); this.gun.visible = true;
    if (st === 'dead') return this.drop(dt, s); this.fall = 0;
    if (st === 'veh' && s.veh) return this.sit(dt, s, k); if (st === 'sky' || st === 'chute' || st === 'zip') return this.air(dt, s); if (st === 'climb') return this.scale(dt, s, s.climb); if (st === 'knocked' || s.prone) return this.lie(dt, s, k); if (s.slide) return this.skid(dt, s, k);
    // legs face travel, upper body faces aim
    this.inner.rotation.y = this.leg; this.inner.rotation.z = this.roll; const cr = this.crouch, hop = this.hop, low = .4 * cr + .24 * this.dip * (1 - cr * .6) + .07 * hop; this.root.updateMatrixWorld(true);
    if (hop > .02) this.leap(s, hop, low); else if (low > .008) {
      const L = _tgt[0].setFromMatrixPosition(b.LeftFoot.matrixWorld), R = _tgt[1].setFromMatrixPosition(b.RightFoot.matrixWorld), fx = -Math.sin(s.yaw + this.leg), fz = -Math.cos(s.yaw + this.leg); L.x += fx * .2 * cr; L.z += fz * .2 * cr; R.x -= fx * .16 * cr; R.z -= fz * .16 * cr; R.y += .05 * cr;
      this.sink(low); const pole = _tgt[2].set(fx, .15, fz); this.ik(b.LeftUpLeg, b.LeftLeg, b.LeftFoot, L, pole); this.ik(b.RightUpLeg, b.RightLeg, b.RightFoot, R, pole);
    }
    s.cheer ? this.cheer(s) : this.upper(s, -this.leg, k);
  }
  // a point in the soldier's own frame (right, up, back) in world space, and a direction
  at(x, y, z) { return this.root.localToWorld(V3(x, y, z)); }
  dir(x, y, z) { return V3(x, y, z).applyQuaternion(this.root.quaternion); }
  hipTo(p) { const h = this.b.Hips; h.position.copy(h.parent.worldToLocal(p)); h.updateMatrixWorld(true); }
  foot(S, p, pole) { this.ik(this.b[S + 'UpLeg'], this.b[S + 'Leg'], this.b[S + 'Foot'], p, pole); }
  hand(S, p, pole) { this.ik(this.b[S + 'Arm'], this.b[S + 'ForeArm'], this.b[S + 'Hand'], p, pole); }
  // In the air after a jump: one knee drives up while running, both tuck when hopping on the spot; legs reach down before landing
  leap(s, k, low) {
    const y = s.yaw + this.leg, fx = -Math.sin(y), fz = -Math.cos(y), run = smooth(1, 4.5, s.speed) * (Math.abs(angDiff(s.moveYaw, s.yaw)) > 1.75 ? -.4 : 1), dn = smooth(1, -6, s.vy), pole = V3(fx, .2, fz); this.sink(low);
    for (const [S, q] of [['Left', -1], ['Right', 1]]) { const F = V3().setFromMatrixPosition(this.b[S + 'Foot'].matrixWorld), a = q === (this.lead || 1), f = run * (a ? lerp(.34, .3, dn) : lerp(-.46, -.2, dn)) + (1 - run) * lerp(-.1, .06, dn), h = lerp(run * (a ? .42 : .3) + (1 - run) * .36, a ? .1 : .16, dn); F.lerp(V3(s.x + fx * f + Math.cos(y) * q * .11, s.y + .08 + h, s.z + fz * f - Math.sin(y) * q * .11), k); this.foot(S, F, pole); }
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
    this.hipTo(P(0, .3 + j, .1)); this.foot('Right', P(.13, .12 + j, -.74), D(.2, 1, -.2)); this.foot('Left', P(.1, .09, -.16), D(-1, .35, -.7)); this.arch = -.42; this.upper(s, -y, k); this.arch = 0;
    if (this.aim < .4 && s.reload <= 0) { this.hand('Left', P(-.46, .1, .34), D(-.6, .3, 1)); this.curl('Left', .3); }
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
    if (gun) return this.upper(s, tw - this.hy, k);
    const lean = -(S.lean || .04) + (s.seat ? 0 : clamp(v.sq * 2, -.1, .1)), look = clamp(tw, -1.1, 1.1); for (const n of ['Spine', 'Spine1', 'Spine2']) this.turn(b[n], _q.setFromAxisAngle(rt, lean / 3)); this.turn(b.Neck, _q.setFromAxisAngle(rt, -lean * .8)); this.turn(b.Head, _q.setFromAxisAngle(up, look * .7)); this.gun.visible = false;
    const st = -v.st * (v.k === 'bike' ? .3 : v.D.horse ? 0 : v.k === 'cng' ? .4 : 1.1); for (const [n, q, i] of [['Left', -1, 0], ['Right', 1, 1]]) {
      let t; if (S.g) { const g = S.g[i], c = (S.g[0][0] + S.g[1][0]) / 2, dx = g[0] - c; t = v.k === 'bike' || v.k === 'cng' ? W([c + dx * Math.cos(st), g[1], g[2] - dx * Math.sin(st)], _tgt[2]) : W([c + dx * Math.cos(st), g[1] + dx * Math.sin(st) * .94, g[2] + dx * Math.sin(st) * .3], _tgt[2]); } else t = W([S.p[0] + q * .16, S.p[1] + .14, S.p[2] - .36], _tgt[2]);
      this.ik(b[n + 'Arm'], b[n + 'ForeArm'], b[n + 'Hand'], t, V3().addScaledVector(rt, q * .8).addScaledVector(up, -1)); this.curl(n, S.g ? 1.1 : .4);
    }
  }
  // Aim the upper body: tw turns the spine from the hips to the aim, then the gun and both hands follow
  upper(s, tw, k) {
    const b = this.b, cr = this.crouch, right = _tgt[3].set(Math.cos(s.yaw), 0, -Math.sin(s.yaw)), pit = s.pitch;
    _q.setFromAxisAngle(_up, tw); this.turn(b.Spine, _q.clone()); const j = this.jolt * this.jolt, bend = pit * .55 - this.lean - cr * .16 + (this.arch || 0) - (this.dip || 0) * .22 + j * .3; if (j) this.turn(b.Spine1, _q.setFromAxisAngle(_up, j * (this.joltS || 0))); for (const n of ['Spine', 'Spine1', 'Spine2']) this.turn(b[n], _q.setFromAxisAngle(right, bend / 3)); this.turn(b.Neck, _q.setFromAxisAngle(right, -bend * .5 + pit * .3)); s.toss > 0 ? this.lob(s, k) : this.hold(s, k);
  }
  // Weapon and both hands. o = extra offset right, up, forward; el = right elbow direction; one = left hand is busy elsewhere
  hold(s, k, o3, el, one) {
    const b = this.b, right = _tgt[3].set(Math.cos(s.yaw), 0, -Math.sin(s.yaw)), pit = s.pitch, id = this.weapon, G = this.G, D = GUNS[id], sp = _tgt[4].setFromMatrixPosition(b.RightArm.matrixWorld), f = _tgt[5].set(-Math.sin(s.yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(s.yaw) * Math.cos(pit)), up = _tgt[6].crossVectors(right, f);
    const gun = this.gun, melee = !D, a = this.aim, pistol = D && D.cls === 'Pistol'; let gp, gq;
    if (melee || s.busy) {
      const sw = s.melee > 0 ? Math.sin((1 - s.melee) * Math.PI) : 0; if (s.busy) { this.gun.visible = false; const h = _tgt[7].copy(sp).addScaledVector(f, .34).addScaledVector(up, -.2).addScaledVector(right, -.1); this.ik(b.RightArm, b.RightForeArm, b.RightHand, h, _tgt[8].copy(right).multiplyScalar(.5).addScaledVector(_up, -1)); this.ik(b.LeftArm, b.LeftForeArm, b.LeftHand, h.addScaledVector(right, -.12), _tgt[8].copy(right).multiplyScalar(-.5).addScaledVector(_up, -1)); return; }
      const sg = Math.sin(this.t * 9) * .1 * this.w.Run; gp = _tgt[7].copy(sp).addScaledVector(f, .22 + sw * .42 + sg).addScaledVector(up, -.42 + sw * .4).addScaledVector(right, .1 - sw * .34); this.ik(b.RightArm, b.RightForeArm, b.RightHand, gp, _tgt[8].copy(right).multiplyScalar(.6).addScaledVector(_up, -1)); _eu.set(pit + .55 - sw * 1.1, s.yaw + sw * .9, 0); gun.quaternion.setFromEuler(_eu); if (o3 && !one) this.hand('Left', _tgt[9].copy(sp).addScaledVector(f, .4).addScaledVector(up, -.3).addScaledVector(right, -.42), _tgt[8].copy(right).negate());
    } else {
      const sway = Math.sin(this.t * (s.speed > 3 ? 10 : 2)) * (.004 + .014 * this.w.Run), low = s.sprint ? 1 : 0, rl = this.rk = lerp(this.rk || 0, s.reload > 0 ? 1 : 0, Math.min(1, k * 1.3)), cy = s.cyc || 0, bolt = s.act === 'bolt' ? smooth(.1, .24, cy) * (1 - smooth(.7, .84, cy)) : 0, dw = s.draw || 0, dq = dw * dw * (3 - 2 * dw); this.low = lerp(this.low || 0, low, k);
      const L = this.low, st = pistol ? .44 : clamp((G.butt ? G.butt[0] : .3) - .015, .19, .315), F = lerp(st - .02, st, a) + (pistol ? .16 * (1 - a) : 0) - this.kick * .035 - dq * .05, U = lerp(-.13, -.015, a) - L * .16 + sway - rl * .05 - bolt * .02 - dq * .3, X = lerp(-.05, pistol ? -.17 : -.1, a) - L * .1 + (L ? Math.sin(this.t * 10.5) * .03 * L * this.w.Run : 0);
      gp = _tgt[7].copy(sp).addScaledVector(f, F + (o3 ? o3[2] : 0)).addScaledVector(up, U + (o3 ? o3[1] : 0)).addScaledVector(right, X + (o3 ? o3[0] : 0)); _eu.set(pit + this.kick * .05 - L * .35 + rl * .2 - dq * .95, s.yaw + L * .75 + dq * .3, rl * .4 + bolt * .16); gq = gun.quaternion.setFromEuler(_eu);
      const B = G.bolt, q = bolt * (smooth(.28, .42, cy) - smooth(.5, .64, cy)), h = _tgt[9].set(lerp(.022, B[0] + .03, bolt), lerp(-.018, B[1] - .01, bolt), lerp(.07, B[2] + .06 + q * .09, bolt)).applyQuaternion(gq).add(gp); this.ik(b.RightArm, b.RightForeArm, b.RightHand, h, el ? _tgt[8].copy(el) : _tgt[8].copy(right).multiplyScalar(.75).addScaledVector(_up, -1)); this.palm('Right', gq, _RY, _RX);
      if (!one) {
        // left hand: on the fore-end, or working the magazine: down with the old one, to the belt, up with a new one, then the bolt
        const o = G.fore, M = G.hold, R = s.reload, inv = _qi.copy(gq).invert(), belt = _tgt[10].copy(sp).addScaledVector(f, .1).addScaledVector(_up, -.5).addScaledVector(right, -.32).sub(gp).applyQuaternion(inv), p = h.set(o[0] - .055, o[1] - .042, o[2] + .055); let z = 0, cut = false;
        if (R > 0 && s.shell) { const w = smooth(.1, .62, R) * (1 - smooth(.86, 1, R)); p.copy(belt).lerp(_tgt[11].set(-.02, -.05, -.1), w); } else if (R > 0) { const to = _tgt[11].set(M[0] - .02, M[1], M[2]), out = smooth(.18, .34, R) * (1 - smooth(.42, .58, R)), on = smooth(0, .13, R); p.lerp(to, on).lerp(belt, out); const e = s.dry ? smooth(.68, .77, R) : 0; if (e) p.lerp(_tgt[11].set(-.045, B[1], B[2] - .02 + .07 * smooth(.78, .86, R)), e * (1 - smooth(.86, .9, R))); p.lerp(_tgt[11].set(o[0] - .055, o[1] - .042, o[2] + .055), s.dry ? smooth(.88, 1, R) : smooth(.68, .95, R)); if (this.split(R > .15 && R < .6)) { this.clip.position.set(p.x - to.x, p.y - to.y, p.z - to.z); this.clip.visible = !(R > .34 && R < .42); } cut = true; }
        else if (s.act === 'pump') { z = .085 * (smooth(.2, .42, cy) - smooth(.48, .7, cy)); if (this.split(z > .001)) this.clip.position.set(0, 0, z); cut = true; } if (!cut) this.split(false);
        p.z += z; p.applyQuaternion(gq).add(gp); this.ik(b.LeftArm, b.LeftForeArm, b.LeftHand, p, _tgt[8].copy(right).multiplyScalar(-.55).addScaledVector(_up, el ? -.35 : -1)); this.pw = lerp(this.pw ?? 1, R > .08 && R < .9 ? .35 : 1, Math.min(1, k * 1.4)); this.palm('Left', gq, _LY, _LX, this.pw); this.curl('Left', .85);
      }
    }
    this.curl('Right', 1.05); gun.position.copy(this.root.worldToLocal(gp)); gun.quaternion.premultiply(_q.copy(this.root.quaternion).invert());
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
  curl(S, v) { const b = this.b; for (const n of ['Index', 'Middle', 'Ring', 'Pinky']) for (let i = 1; i < 4; i++) { const j = b[S + 'Hand' + n + i]; if (j) j.rotation.set(v, 0, 0); } }
// Falling dead: knees give way, then flat on the back, or on the face when hit from behind. Arms and legs end up on the ground.
  drop(dt, s) {
    const b = this.b, F = this.fall = Math.min(1, this.fall + dt * 1.75), f = F * F * (3 - 2 * F), T = s.tilt || 0, e = s.face ? -1 : 1, P = (x, y, z) => this.at(x, y * Math.cos(T) - z * Math.sin(T), y * Math.sin(T) + z * Math.cos(T)), D = (x, y, z) => this.dir(x, y, z), buckle = Math.sin(f * Math.PI) * .22, k = smooth(.25, .95, f); this.gun.visible = false;
    this.inner.rotation.x = f * (e * 1.5 + T); this.root.updateMatrixWorld(true); const h = V3().setFromMatrixPosition(b.Hips.matrixWorld); h.y -= buckle; this.hipTo(h.lerp(P(0, .13, e * .82), k));
    const L = [[-.34, .07, e * .3], [.17, .07, e * -.06], [-.5, .06, e * 1.02], [.6, .06, e * 1.5]], leg = [D(-1, .5, 0), D(.4, .6 * e, 0)]; ['Left', 'Right'].forEach((S, i) => { const q = i ? 1 : -1; this.foot(S, V3().setFromMatrixPosition(b[S + 'Foot'].matrixWorld).lerp(P(...L[i]), k), leg[i]); this.hand(S, V3().setFromMatrixPosition(b[S + 'Hand'].matrixWorld).lerp(P(...L[i + 2]), k), D(q, .15, i ? .4 : -.5)); this.curl(S, .5); }); this.turn(b.Head, _q.setFromAxisAngle(D(0, 0, 1), .5 * k));
  }
  // Falling and hanging under the canopy. The whole body banks into turns; limbs are placed in body space.
  air(dt, s) {
    const b = this.b, R = this.root, sky = s.state === 'sky', chute = s.state === 'chute', k = Math.min(1, dt * 4), w = Math.sin(this.t * 7) * .03, sn = Math.sin(s.yaw), c = Math.cos(s.yaw), vx = s.vx || 0, vz = s.vz || 0, fw = -(vx * sn + vz * c), sd = vx * c - vz * sn, D = this.dv = lerp(this.dv || 0, s.dive || 0, k), L = (x, y, z) => _g.set(x, y, z).applyQuaternion(R.quaternion);
    this.gun.visible = false; this.w.Run = this.w.Walk = 0; this.bank = lerp(this.bank || 0, sky ? clamp(-sd / 34, -1, 1) * .55 : chute ? clamp(-sd / 16, -1, 1) * .42 : 0, k); this.tip = lerp(this.tip || 0, chute ? -clamp(fw / 16, -1, 1) * .24 - D * .12 : 0, k); R.rotation.set(this.tip + (chute ? Math.sin(this.t * 1.3) * .03 : 0), s.yaw, this.bank + (chute ? Math.sin(this.t * 1.7) * .04 : 0), 'YXZ');
    if (sky) { this.inner.rotation.x = -1.3 + clamp(-fw / 34, 0, 1) * .3 - D * .5; this.inner.position.y = 1; } else this.inner.rotation.x = .1; R.updateMatrixWorld(true);
    for (const [S, q] of [['Left', -1], ['Right', 1]]) {
      const sh = V3().setFromMatrixPosition(b[S + 'Arm'].matrixWorld), hip = V3().setFromMatrixPosition(b[S + 'UpLeg'].matrixWorld), pole = (x, y, z) => L(x, y, z).clone();
      if (sky) { const o = 1 - D * .88, fl = w * q; sh.add(L(q * (.12 + .3 * o), .12 * o + .05 + fl, -.24 * o + .4 * D)); this.ik(b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand'], sh, pole(q * .3, .4, 1)); hip.add(L(q * .24 * o, .3 * o + .12 * D + w, .72 + .06 * D)); this.ik(b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], hip, pole(0, -1, 0)); }
      else { const pull = chute ? clamp(this.bank * q * -1.1, 0, .3) : 0; sh.add(L(q * .1, .47 - pull, -.06)); this.ik(b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand'], sh, pole(q, -.1, .3)); this.curl(S, 1.3); hip.add(L(q * .03, -.74 + w * .5, q > 0 ? -.26 : -.12)); this.ik(b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], hip, pole(0, 0, -1)); }
    }
    if (chute && !this.chute) { const o = OPERATORS[this.op]; this.chute = makeChute(o.scarf, o.tint); this.open = .06; R.add(this.chute); } if (this.chute) { this.open = Math.min(1, this.open + dt * 1.7); const o = this.open, e = 1 - (1 - o) ** 3, pop = 1 + Math.sin(o * Math.PI) * .14; this.chute.scale.set(e * pop, .45 + e * .55, e * pop); this.chute.rotation.z = Math.sin(this.t * 1.9) * .035; }
  }
  // take the canopy off; with an Air it is left to fall where the soldier landed
  land(air, a) { const c = this.chute; this.tip = this.bank = this.dv = 0; if (!c) return; this.chute = null; if (air && this.open > .6) return air.silk(c, a); this.root.remove(c); }
  muzzle(out) { return this.gun.localToWorld(out.set(0, this.G.my, this.G.muz)); }
  // where spent cases leave the gun
  port(out) { return this.gun.localToWorld(out.set(...this.G.port)); }
}
const BLEND = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['Left', 'Right'].flatMap(s => ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'].map(n => s + n))], GLIDE = { stand: .24, prone: .36, slide: .15, climb: .13, knocked: .34, dead: .16, chute: .3, zip: .22 };
const _up = new THREE.Vector3(0, 1, 0), _tgt = Array.from({ length: 12 }, () => new THREE.Vector3());
