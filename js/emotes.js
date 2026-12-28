'use strict';
// Emotes: moves recorded from real people (clip) and poses built with the hands (pose). T = seconds, fx = what floats around, beat = a rhythm plays along.
const EMOTES = {
  hi: { name: 'Hi', clip: 'hi', open: 1 }, bye: { name: 'Bye', clip: 'bye', open: 1 }, propose: { name: 'Propose', T: 5, fx: 'heart', at: 1.6 }, heart: { name: 'Big Heart', T: 3.6, fx: 'heart', at: .5 },
  right: { name: 'Right', T: 2.6 }, okay: { name: 'Okay', T: 2.6 }, nope: { name: 'No No', T: 2.8 }, laugh: { name: 'Laugh', clip: 'laugh', say: 'laugh' }, cry: { name: 'Cry', clip: 'cry', fx: 'tear', at: .8, say: 'cry' }, sad: { name: 'Sad', clip: 'sad', say: 'sad' },
  clap: { name: 'Clap', T: 3.2 }, salute: { name: 'Salute', T: 2.8 }, bow: { name: 'Respect', clip: 'bow' }, come: { name: 'Follow Me', T: 2.8 },
  desi: { name: 'Desi Dance', clip: 'desi', beat: 1 }, twist: { name: 'Twist', clip: 'twist', n: 2, beat: 2 }, chicken: { name: 'Chicken Dance', clip: 'chicken', beat: 2 }, moon: { name: 'Moonwalk', clip: 'moon', n: 6, beat: 3 }, squat: { name: 'Squat Kick', clip: 'squat', beat: 1 }, swing: { name: 'Swing Step', clip: 'swing', n: 5, beat: 2 }, hands: { name: 'Hand Dance', clip: 'hands', beat: 3 }, spin: { name: 'Head Spin', clip: 'spin', beat: 3 }, flip: { name: 'Back Flip', clip: 'flip' },
};
const EMOTE_IDS = Object.keys(EMOTES);
// the moment that makes the best small picture, and whether to come close
for (const [k, t, n] of [['hi', 1.1, 1], ['bye', 1.3, 1], ['propose', 2.4, 0], ['heart', 1.6, 1], ['right', 1.3, 1], ['okay', 1.3, 1], ['nope', 1.2, 1], ['laugh', 2, 1], ['cry', 2.6, 1], ['sad', 2.6, 0], ['clap', 1.2, 1], ['salute', 1.4, 1], ['bow', 1.5, 0], ['come', 1.3, 1], ['desi', 3, 0], ['twist', 1.4, 0], ['chicken', 2, 0], ['moon', .5, 0], ['squat', 1.6, 0], ['swing', .6, 0], ['hands', 2, 0], ['spin', 2.2, 0], ['flip', 1.1, 0]]) EMOTES[k].pic = [t, n];

const Emote = {
  len(id) { const e = EMOTES[id]; return e.clip ? Models.gait[e.clip].T * (e.n || 1) : e.T; },
  // pose rig r for this frame; s.emote = { id, t }
  play(r, dt, s) {
    const { id, t } = s.emote, e = EMOTES[id], T = this.len(id); r.gun.visible = false; r.crouch = r.lean = 0; if (r.emo !== id) { this.end(r); r.emo = id; }
    if (e.clip) {
      const a = r.act[e.clip] || (r.act[e.clip] = r.mixer.clipAction(Models.clip(r.suit, e.clip))); if (!a.isRunning()) a.play(); for (const g of GAITS) r.act[g].setEffectiveWeight(0); a.setEffectiveWeight(1); const L = Models.gait[e.clip].T; a.time = e.n ? t % L : Math.min(t, L - .001); r.mixer.update(0); r.root.updateMatrixWorld(true); for (const S of ['Left', 'Right']) r.curl(S, e.open ? .12 : .4);
    } else { r.root.updateMatrixWorld(true); for (const S of ['Left', 'Right']) r.curl(S, .35); this[id](r, t, smooth(0, .4, t) * (1 - smooth(T - .4, T, t)), s); }
    this.bits(r, e, t, dt);
  },
  end(r) { const e = r.emo && EMOTES[r.emo]; if (e && e.clip && r.act[e.clip]) { r.act[e.clip].setEffectiveWeight(0); r.act[e.clip].stop(); } r.emo = null; if (r.rose) r.rose.visible = false; if (r.fx) { for (const b of r.fx) b.s.visible = false; } },
  // ---- poses made with the hands. k rises to 1 and falls again at the end.
  reach(r, S, x, y, z, px, py, pz, k) { const b = r.b[S + 'Hand'], p = V3().setFromMatrixPosition(b.matrixWorld).lerp(r.at(x, y, z), k); r.hand(S, p, r.dir(px, py, pz)); },
  // fingers along y, back of the hand along x, both in the soldier's own frame
  flat(r, S, y, x, k) { r.palm(S, r.root.quaternion, V3(...y), V3(...x), k); },
  fingers(r, S, list) { ['Index', 'Middle', 'Ring', 'Pinky'].forEach((n, i) => { for (let j = 1; j < 4; j++) { const q = r.b[S + 'Hand' + n + j]; if (q) q.rotation.set(list[i], 0, 0); } }); },
  nod(r, a, y = 0) { r.turn(r.b.Head, _q.setFromAxisAngle(r.dir(1, 0, 0), a)); if (y) r.turn(r.b.Head, _q.setFromAxisAngle(_up, y)); },
  propose(r, t, k) {
    const b = r.b, d = smooth(0, .7, t) * (1 - smooth(4.4, 5, t)), g = smooth(.7, 1.3, t) * (1 - smooth(4.3, 4.7, t)), F = V3().setFromMatrixPosition(b.LeftFoot.matrixWorld).lerp(r.at(-.13, .12, -.34), d), R = V3().setFromMatrixPosition(b.RightFoot.matrixWorld).lerp(r.at(.13, .2, .42), d); b.LeftFoot.getWorldQuaternion(_q4); b.RightFoot.getWorldQuaternion(_q5); r.sink(.52 * d); r.foot('Left', F, r.dir(-.1, .2, -1)); r.foot('Right', R, r.dir(.15, -.7, -1)); r.set(b.LeftFoot, _q4); r.set(b.RightFoot, _q5.premultiply(_q.setFromAxisAngle(r.dir(1, 0, 0), -1.1 * d)));
    for (const n of ['Spine', 'Spine1']) r.turn(b[n], _q.setFromAxisAngle(r.dir(1, 0, 0), -.07 * d)); this.nod(r, .26 * g); this.reach(r, 'Right', .12, 1.02 + .02 * Math.sin(t * 2.4), -.56, .8, -.9, .2, Math.max(g, d * .5)); this.flat(r, 'Right', [-.35, .15, -1], [.8, -.6, 0], g); r.curl('Right', 1.2); this.reach(r, 'Left', .03, .93, -.2, -.9, -.5, .1, d); this.flat(r, 'Left', [1, .25, -.1], [0, .1, -1], d);
    const q = r.rose || (r.rose = this.rose(r)); q.visible = t > .5 && t < 4.6; if (q.visible) { const h = r.root.worldToLocal(V3().setFromMatrixPosition(b.RightHandMiddle1.matrixWorld)); q.position.copy(h); q.rotation.set(-.35, 0, -.12); }
  },
  heart(r, t, k) { const w = Math.sin(t * 3.4) * k; r.inner.rotation.z = w * .06; r.root.updateMatrixWorld(true); const c = w * .05; this.reach(r, 'Right', .045 - c, 1.93, -.03, 1, .25, 0, k); this.reach(r, 'Left', -.045 - c, 1.93, -.03, -1, .25, 0, k); this.flat(r, 'Right', [-.55, -.8, 0], [.8, .5, .1], k); this.flat(r, 'Left', [.55, -.8, 0], [-.8, .5, .1], k); for (const S of ['Left', 'Right']) r.curl(S, .5); this.nod(r, .08 * k, 0); },
  right(r, t, k) { const p = Math.sin(clamp((t - .4) * 7, 0, Math.PI)) * .06; this.reach(r, 'Right', .2, 1.3, -.4 - p, .8, -.8, .2, k); this.flat(r, 'Right', [-.12, .12, -1], [1, .05, 0], k); r.curl('Right', 1.5); this.thumb(r, k); this.nod(r, -Math.max(0, Math.sin(t * 6)) * .16 * k); },
  okay(r, t, k) { this.reach(r, 'Right', .3, 1.4 + .015 * Math.sin(t * 5), -.28, .7, -.9, .1, k); this.flat(r, 'Right', [.08, 1, -.12], [.1, .1, 1], k); this.fingers(r, 'Right', [lerp(.3, .95, k), .12, .06, .02]); this.nod(r, -Math.max(0, Math.sin(t * 5.4)) * .18 * k, 0); },
  nope(r, t, k) { const w = Math.sin(t * 9) * k; this.reach(r, 'Right', .27 + w * .05, 1.42, -.32, .7, -.9, .1, k); this.flat(r, 'Right', [w * .5, 1, -.1], [0, .1, 1], k); this.fingers(r, 'Right', [.05, 1.5, 1.55, 1.6]); this.nod(r, .03, Math.sin(t * 7) * .32 * k); },
  salute(r, t, k) { const h = r.root.worldToLocal(V3().setFromMatrixPosition(r.b.Head.matrixWorld)); this.reach(r, 'Right', h.x + .13, h.y + .1, h.z - .12, 1, -.25, .1, k); this.flat(r, 'Right', [-.8, .55, -.12], [.35, .75, -.5], k); r.curl('Right', .04); for (const n of ['Spine1', 'Spine2']) r.turn(r.b[n], _q.setFromAxisAngle(r.dir(1, 0, 0), .05 * k)); },
  clap(r, t, k) { const c = Math.abs(Math.sin(t * 8.5)), d = .035 + .13 * c, y = 1.27 + .02 * Math.sin(t * 2); for (const [S, q] of [['Right', 1], ['Left', -1]]) { this.reach(r, S, q * d, y, -.34, q, -.9, .2, k); this.flat(r, S, [q * -.12, .75, -.65], [q, .1, 0], k); r.curl(S, .15); } if (c < .22 && !r.clapT) { r.clapT = 1; Sound.clap(r.root.position); } else if (c > .5) r.clapT = 0; this.nod(r, .06 * Math.sin(t * 4) * k); },
  come(r, t, k) { const a = t * 5.4, u = Math.sin(a); this.reach(r, 'Right', .32 - .06 * u, 1.62 + .12 * Math.cos(a), -.22 - .24 * u, .9, -.3, .4, k); this.flat(r, 'Right', [-.1, .7 + .3 * Math.cos(a), -.7 * u], [.4, .3, .9], k * .7); r.curl('Right', .2); r.turn(r.b.Spine1, _q.setFromAxisAngle(_up, .22 * k)); },
  thumb(r, k) { for (const n of [1, 2, 3]) { const j = r.b['RightHandThumb' + n]; if (j) { j.rest = j.rest || j.quaternion.clone(); j.quaternion.copy(j.rest); } } },
  // ---- a red rose, hearts and tears
  rose(r) {
    const P = [[new THREE.CylinderGeometry(.006, .006, .34, 6).translate(0, .1, 0), '#3f6a35'], [new THREE.SphereGeometry(.03, 8, 6).scale(1.6, .3, .8).translate(.04, .12, 0), '#4b7a3d'], [new THREE.SphereGeometry(.03, 8, 6).scale(1.6, .3, .8).translate(-.035, .17, .01), '#4b7a3d'], [new THREE.SphereGeometry(.036, 10, 8).scale(1, .95, 1).translate(0, .295, 0), '#8e1424']]; for (let i = 0; i < 7; i++) { const a = i * 2.4; P.push([new THREE.SphereGeometry(.03, 8, 6).scale(1, 1.05, .38).translate(0, .012 + (i % 3) * .006, .026).rotateX(.25).rotateY(a).translate(0, .28, 0), i % 2 ? '#b01c30' : '#9c1729']); }
    const m = new THREE.Mesh(Models.merge(P), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })); m.scale.setScalar(1.25); m.castShadow = true; r.root.add(m); return m;
  },
  tex(kind) { const K = this.T || (this.T = {}); if (K[kind]) return K[kind]; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); if (kind === 'heart') { g.beginPath(); g.moveTo(32, 56); g.bezierCurveTo(4, 36, 4, 10, 20, 9); g.bezierCurveTo(27, 9, 31, 14, 32, 19); g.bezierCurveTo(33, 14, 37, 9, 44, 9); g.bezierCurveTo(60, 10, 60, 36, 32, 56); g.fillStyle = '#d42a45'; g.fill(); g.strokeStyle = 'rgba(255,225,225,.85)'; g.lineWidth = 3; g.stroke(); } else { g.beginPath(); g.moveTo(32, 6); g.bezierCurveTo(44, 28, 48, 34, 48, 42); g.arc(32, 42, 16, 0, Math.PI); g.bezierCurveTo(16, 34, 20, 28, 32, 6); g.fillStyle = 'rgba(170,215,240,.9)'; g.fill(); } const t = K[kind] = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; },
  bits(r, e, t, dt) {
    if (!e.fx) return; const F = r.fx || (r.fx = Array.from({ length: 12 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.visible = false; r.root.add(s); return { s, a: 9 }; })), heart = e.fx === 'heart', L = heart ? 1.7 : .55;
    r.fxT = (r.fxT || 0) - dt; if (t > e.at && t < this.len(r.emo) - .6 && r.fxT <= 0) { const b = F.find(b => b.a > L); r.fxT = heart ? .22 : .16; if (b) { b.a = 0; b.s.material.map = this.tex(e.fx); b.s.material.needsUpdate = true; b.s.visible = true; if (heart) { const p = r.root.worldToLocal(V3().setFromMatrixPosition(r.b.Head.matrixWorld)); b.x = p.x + rnd(-.3, .3); b.y = p.y + rnd(.1, .4); b.z = p.z - rnd(.1, .3); b.v = rnd(.35, .6); b.w = rnd(6); } else { const p = r.root.worldToLocal(V3().setFromMatrixPosition(r.b.Head.matrixWorld)); b.x = p.x + (Math.random() < .5 ? -.05 : .05); b.y = p.y + .03; b.z = p.z - .1; b.v = 0; b.w = rnd(-.25, .25); } } }
    for (const b of F) { if (b.a > L) { b.s.visible = false; continue; } b.a += dt; const u = b.a / L; if (heart) { b.y += b.v * dt; b.s.position.set(b.x + Math.sin(b.a * 3 + b.w) * .06, b.y, b.z); b.s.scale.setScalar(.15 * Math.min(1, u * 6)); b.s.material.opacity = 1 - smooth(.6, 1, u); } else { b.v -= 5 * dt; b.y += b.v * dt; b.x += b.w * dt; b.z -= .3 * dt; b.s.position.set(b.x, b.y, b.z); b.s.scale.setScalar(.035); b.s.material.opacity = 1 - u; } }
  },
};
