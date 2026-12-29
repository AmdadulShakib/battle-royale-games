'use strict';
// Every building type and the layout of every place on the map.
// Inside at(x, z, q, fn) coordinates are local: the front of a building is +z and q turns it by quarter turns.
const PAL = ['#ead2a4', '#d2805c', '#8dbac2', '#dcb25a', '#a8bb92', '#d8cfbd', '#c06f58', '#86a5bb'], TRIM = ['#7d4431', '#2f5a5c', '#e9e2d0', '#5a4a3a', '#38506a'];

Object.assign(World.prototype, {
  // ------------------------------------------------------------ houses
  // Brick building with fl storeys, rooms, inside stairs all the way up and a walled roof
  flats: [], // every house of this kind, so soldiers can find the stairs
  block(x, z, q, o = {}) {
    const { w = 12, d = 10, fl = 2, shop = null, y = groundH(x, z) } = o, seed = hash2(Math.round(x), Math.round(z)), P = 'paint:' + (o.c || PAL[seed * PAL.length | 0]), T = 'trim:' + (o.t || TRIM[seed * 37 % TRIM.length | 0]), W = 'trim:' + ['#a89a7c', '#5f7466', '#6d4c36', '#54697a', '#8c8a80'][seed * 91 % 5 | 0], IN = 'paint:' + ['#d3c8ae', '#a9b7a6', '#b9c3c4', '#cdb79c'][seed * 53 % 4 | 0];
    this.flats.push({ x, z, q, w, d, fl, y });
    this.at(x, z, q, () => {
      const X = w / 2, Z = d / 2, h = 3, H = 3.2, th = .24, L = 1.65, sx = X - 2 * L, mw = sx + X, z0 = -Z + 1.6, z1 = Z - 1.6, nb = Math.max(1, Math.round(mw / 3.3)), bx = i => -X + (i + .5) * mw / nb, door = nb >> 1, Y0 = y + .12, R = n => hash2(Math.round(x * 3) + n * 7, Math.round(z * 3) + n * 13);
      this.clear(0, 0, Math.max(w, d) * .72); this.box(0, y - .74, 0, w + .9, 1.72, d + .9, 'concrete');
      const win = c => ({ c, w: 1.5, b: .95, t: 2.15 });
      for (let f = 0; f < fl; f++) {
        const Y = Y0 + f * H, front = [], back = [], bal = f > 0 && (f + (seed * 10 | 0)) % 2 === 0;
        for (let i = 0; i < nb; i++) { front.push(f === 0 ? (i === door ? { c: bx(i), w: 1.8, b: 0, t: 2.45 } : shop ? { c: bx(i), w: 2.5, b: .8, t: 2.5 } : win(bx(i))) : bal && i === door ? { c: bx(i), w: 1.5, b: 0, t: 2.35 } : win(bx(i))); back.push(f === 0 && i === 0 ? { c: bx(i), w: 1.6, b: 0, t: 2.4 } : win(bx(i))); }
        if (f) front.push(win(X - L)); this.wall('x', Z, -X, X, Y, h, th, P, front, W); this.wall('x', -Z, -X, X, Y, h, th, P, back, W); this.wall('z', -X, -Z, Z, Y, h, th, P, [win(-d * .24), win(d * .24)], W); this.wall('z', X, -Z, Z, Y, h, th, P, [win(0)], W);
        this.wall('z', sx, -Z + 2.3, Z - 2.3, Y, h, .14, IN); if (mw > 9) { this.wall('z', -X + mw / 2, -Z, Z, Y, h, .14, IN, [{ c: R(f) > .5 ? 1.2 : -1.2, w: 1.5, b: 0, t: 2.4 }]); if (d > 12) this.wall('x', 0, -X + mw / 2, sx, Y, h, .14, IN, [{ c: sx - 1.6, w: 1.5, b: 0, t: 2.4 }]); } else this.wall('x', 0, -X, sx, Y, h, .14, IN, [{ c: -X + mw * (R(f) > .5 ? .3 : .7), w: 1.5, b: 0, t: 2.4 }]);
        // slab above, open over the flight that climbs through it
        const even = f % 2 === 0, hl = even ? X - L : sx, sl = even ? sx : X - L, S = Y + h + .1; this.box((sx - X) / 2 - .06, S, 0, mw + .12, .2, d + .24, 'concrete'); this.box(sl + L / 2 + (even ? 0 : .06), S, 0, L + (even ? 0 : .12), .2, d + .24, 'concrete');
        for (const s of [-1, 1]) this.box(hl + L / 2 + (even ? .06 : 0), S, s * (Z - .74), L + (even ? .12 : 0), .2, 1.72, 'concrete'); this.stairs(hl + .06, hl + L - .06, z0, z1, even ? Y : Y + H, even ? Y + H : Y, 'z');
        for (const s of [-1, 1]) { this.box(0, S, s * (Z + .17), w + .42, .26, .12, T, { col: false }); this.box(s * (X + .17), S, 0, .12, .26, d + .3, T, { col: false }); }
        for (let i = 0; i < nb; i++) if (!(f === 0 && shop) && !(bal && i === door)) this.box(bx(i), Y + 2.36, Z + .34, 1.9, .08, .62, T, { col: false, detail: true });
        if (bal) { const bw = Math.min(4.2, mw * .8), c = bx(door); this.box(c, Y - .1, Z + .82, bw, .18, 1.5, 'concrete'); this.box(c, Y + .5, Z + 1.52, bw, 1, .08, T); for (const s of [-1, 1]) this.box(c + s * (bw / 2 - .04), Y + .5, Z + .82, .08, 1, 1.4, T); }
        // what the years added: open wooden shutters, some hanging loose, coolers under the windows, a door left open
        const V = { col: false, detail: true }, SL = 'slat:' + (o.t || TRIM[seed * 71 % TRIM.length | 0]), shut = (c, s, ax, k) => { const g = R(k) > .8 ? (R(k + 1) - .5) * .22 : 0, u = c + s * 1.12; ax ? this.box(ax * (X + .15), Y + 1.55 - Math.abs(g) * .5, u, .045, 1.2, .7, SL, { ...V, rot: [g, 0, 0] }) : this.box(u, Y + 1.55 - Math.abs(g) * .5, Z + .15, .7, 1.2, .045, SL, { ...V, rot: [0, 0, g] }); };
        for (let i = 0; i < nb; i++) if (f || !shop && i !== door) for (const s of [-1, 1]) if (R(f * 31 + i * 5 + s) > .28 && !(bal && Math.abs(i - door) < 2)) shut(bx(i), s, 0, f * 17 + i * 3 + s); for (const s of [-1, 1]) { if (R(f * 13 + s) > .3) shut(-d * .24, s, -1, f * 7 + s); if (R(f * 19 + s) > .3) shut(0, s, 1, f * 9 + s + 40); }
        if (R(f + 61) > .45) { const a = R(f + 62) > .5 ? 1 : -1, u = a > 0 ? 1.9 : d * .24 - 1.9; this.box(a * (X + .32), Y + .75, u, .36, .6, .86, 'mpaint:#b8b3a4', V); this.push(new THREE.CylinderGeometry(.22, .22, .02, 14).rotateZ(1.5708), 'trim:#2b2d2b', this.m4(a * (X + .505), Y + .75, u - .1), true); }
        if (!f && !shop) this.box(bx(door) - .92, Y + 1.2, Z + .56, .05, 2.36, .86, 'planks', V);
        // furniture gives cover inside rooms
        const wood = 'planks'; if (f && R(f + 9) > .3) this.box(-X + 1.1, Y + .28, -Z + 1.5, 1.4, .56, 2.1, wood, { detail: true }), this.box(-X + 1.1, Y + .62, -Z + 1.5, 1.3, .14, 2, 'trim:' + PAL[R(f) * 8 | 0], { col: false, detail: true }); if (R(f + 21) > .35) this.box(-X + 2.6, Y + .42, Z - 1.4, 1.5, .84, .9, wood, { detail: true }); if (R(f + 33) > .4) this.box(sx - .45, Y + .95, 1.2, .5, 1.9, 1.5, wood, { detail: true });
        this.loot(-X * .5, Y, -Z * .35, 1 + f * .12); this.loot(sx - 1.4, Y, Z * .55, 1 + f * .12);
      }
      const T0 = Y0 + fl * H, odd = fl % 2, hl = odd ? X - L : sx; for (const s of [-1, 1]) { this.box(0, T0 + .45, s * Z, w + .24, .9, .18, P); this.box(s * X, T0 + .45, 0, .18, .9, d, P); this.box(0, T0 + .94, s * Z, w + .36, .1, .32, T, { col: false }); this.box(s * X, T0 + .94, 0, .32, .1, d + .3, T, { col: false }); }
      for (const [a, b] of [[X + .1, Z - .5], [-X - .1, -Z + .5], [-X + mw * .02 + .25, Z + .1]]) if (R(a * 9 | 0) > .25) this.tube(a, Y0 - .1, b, .055, .055, T0 - Y0 + .3, 'mpaint:#7d776a', { seg: 6, col: false, detail: true }); this.bills(sx, X, Y0, Z + .125, 1, R); this.bills(sx, X, Y0, -Z - .125, -1, n => R(n + 200));
      for (let i = 0; i < 5; i++) if (R(i + 71) > .42) { const a = R(i + 72) > .5, u = (R(i + 73) - .5) * (a ? w : d), e = i % 2 ? 1 : -1, p = this.w(a ? u : e * (X + .06), a ? e * (Z + .06) : u), top = i < 3; this.weeds.push({ x: p[0], y: top ? T0 + .86 : y - .05, z: p[1], r: i * 2, s: top ? .22 + R(i + 74) * .25 : .3 + R(i + 74) * .35 }); }
      if (fl < 4 && R(88) > .4) { for (const s of [-1, 1]) this.box(-X * .4 + s * 1.9, T0 + .9, -Z * .5, .06, 1.8, .06, 'planks', { col: false, detail: true }); this.box(-X * .4, T0 + 1.74, -Z * .5, 3.8, .015, .015, 'trim:#3a3a36', { col: false, detail: true }); for (let i = 0; i < 4; i++) this.box(-X * .4 - 1.35 + i * .9, T0 + 1.4 - R(i + 90) * .12, -Z * .5, .62, .66 + R(i + 91) * .3, .015, 'trim:' + ['#a9563f', '#c9bfa4', '#4f6d78', '#7f8a5b'][(i + seed * 9 | 0) % 4], { col: false, detail: true, rot: [(R(i + 95) - .5) * .3, 0, 0] }); }
      // stair head
      const e = odd ? -1 : 1; this.box(hl + L / 2, T0 + 2.5, 0, L + .5, .16, d - .8, 'concrete'); this.box(odd ? hl : hl + L, T0 + 1.2, e * .3, .14, 2.44, z1 - z0 - .6, P); this.box(hl + L / 2, T0 + 1.2, e * (Z - 1.2), L, 2.44, .14, P);
      this.tube(-X + 1.4, T0, -Z + 1.5, .75, .75, 1.5, 'trim:#2c3438', { kind: 'metal' }); this.box(-X + 3.6, T0 + .4, -Z + .8, 1, .8, .6, 'trim:#d5d8d6', { kind: 'metal' }); this.loot(-X * .3, T0, Z * .35, 1.7); if (fl > 3) this.loot(-X * .6, T0, -Z * .1, 1.8);
      if (shop) { this.box(-X + mw / 2, Y0 + 2.95, Z + .3, mw * .94, .8, .14, 'trim:' + shop[1], { col: false }); this.sign(shop[0], -X + mw / 2, Y0 + 2.95, Z + .42, 0, mw * .6, shop[1], true); this.box(-X + mw / 2, Y0 + 2.45, Z + .95, mw * .94, .06, 1.4, 'trim:' + shop[2], { col: false, rot: [.18, 0, 0] }); }
    }, y);
    return y + .12 + fl * 3.2;
  },
  // Next point on the way from p to (x, z) when a house from block() is in between: down the stairs, out of the door, round the corner. Follows the same measures as block().
  // Two flights lie side by side and the landing changes ends on every floor. Result: [x, z, walk straight there without feeling for obstacles, may run]
  route(p, x, z) {
    for (const b of this.flats) {
      const X = b.w / 2, Z = b.d / 2, far = X + Z + 2; if (Math.abs(b.x - p.x) > far || Math.abs(b.z - p.z) > far || p.y > b.y + b.fl * 3.2 + 2) continue; const an = b.q * Math.PI / 2, c = Math.round(Math.cos(an)), s = Math.round(Math.sin(an)), to = (u, v) => [(u - b.x) * c - (v - b.z) * s, (u - b.x) * s + (v - b.z) * c], at = (u, v, near, run) => [b.x + u * c + v * s, b.z - u * s + v * c, near, run];
      const [lx, lz] = to(p.x, p.z), [gx, gz] = to(x, z), r = (p.y - b.y - .12) / 3.2, L = 1.65, sx = X - 2 * L, mw = sx + X, xm = -X + mw / 2, E = Z - .8, D = Z - 1.15; if (Math.abs(gx) < X && Math.abs(gz) < Z || r < -.4) continue;
      if (Math.abs(lx) > X || Math.abs(lz) > Z) { // outside: does the straight line cross the house? then take the better corner
        if (r > .6) continue; const cut = (u0, v0, u1, v1, m) => { let t0 = 0, t1 = 1; for (const [o, d, h] of [[u0, u1 - u0, X + m], [v0, v1 - v0, Z + m]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) return false; continue; } const a = (-h - o) / d, e = (h - o) / d; t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e)); } return t0 < t1; }; if (!cut(lx, lz, gx, gz, 0)) continue;
        let best = 1e9, w = null; for (const i of [-1, 1]) for (const j of [-1, 1]) { const u = i * (X + 1), v = j * (Z + 1), d = Math.hypot(u - lx, v - lz); if (cut(lx, lz, u, v, -.05) || d < .7) continue; const l = d + Math.hypot(gx - u, gz - v); if (l < best) { best = l; w = at(u, v, false, true); } } if (w) return w; continue;
      }
      const door = (u, v, wx, k) => wx ? (Math.abs(lz - v) < .4 && k * (lx - u) > -1.1 ? at(u + k * .9, v, true) : at(u - k * .8, v)) : Math.abs(lx - u) < .35 && k * (lz - v) > -1.3 ? at(u, v + k * .95, true) : at(u, v - k * .95), hs = f => hash2(Math.round(b.x * 3) + f * 7, Math.round(b.z * 3) + f * 13) > .5;
      const g = Math.floor(r), k = r - g, col = g => (g % 2 ? sx : X - L) + L / 2; if (lx > sx && r > .05 && Math.abs(lz) < Z - 1.9) { let n = g; if (Math.abs(n % 2) !== (lx > X - L ? 0 : 1)) n += k > .5 ? 1 : -1; if (n >= 0 && n < b.fl) return at(col(n), n % 2 ? E : -E, true); } /* on a flight, right up to its first and last step */ const f = Math.round(r);
      if (f < 1) {
        const nb = Math.max(1, Math.round(mw / 3.3)), bx = i => -X + (i + .5) * mw / nb, front = bx(nb >> 1) + (mw > 9 && nb % 2 ? .5 : 0); if (lx > sx - .1) return at(sx - .9, (lz > 0 ? 1 : -1) * D, true);
        if (mw > 9) return lx < xm ? door(bx(0), -Z, false, -1) : b.d > 12 && lz < 0 ? door(sx - 1.6, 0, false, 1) : door(front, Z, false, 1); return lz > 0 ? door(front, Z, false, 1) : door(bx(0), -Z, false, -1);
      }
      const e = f % 2 ? 1 : -1, m = col(f - 1), roof = f === b.fl; if (e * lz > Z - 1.9 && lx > sx - .2) return at(m, Math.abs(lx - m) < .4 ? -e * E : e * E, true); if (lx > sx) return roof ? at(lx, e * E, true) : at(sx - .9, -e * D, true);
      if (!roof) { if (mw > 9) { if (lx < xm) return door(xm, hs(f) ? 1.2 : -1.2, true, 1); if (b.d > 12 && e * lz < 0) return door(sx - 1.6, 0, false, e); } else if (e * lz < 0) return door(-X + mw * (hs(f) ? .3 : .7), 0, false, e); }
      return at(sx + (e * lz > Z - 1.7 ? .5 : -.8), e * D);
    } return null;
  },
  weeds: [], m4: (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z),
  // old handbills pasted on a wall along x, s = the side it faces
  bills(x0, x1, y, z, s, R) { for (let i = 0; i < 3; i++) { if (R(i + 41) < .4) continue; const n = R(i + 43) * 8 | 0, w = .5 + R(i + 44) * .25, g = new THREE.PlaneGeometry(w, w * 1.32), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (n % 4 + u.getX(k)) / 4, (n >> 2) / 2 + u.getY(k) / 2); if (s < 0) g.rotateY(Math.PI); this.push(g.rotateZ((R(i + 45) - .5) * .12), 'bill', this.m4(lerp(x0 + .5, x1 - .5, (i + R(i + 46) * .5) / 3), y + 1.55 + R(i + 47) * .35, z + s * .012 * (i + 1)), true); } },
  billTex() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 672; const g = c.getContext('2d'); let sd = 5; const R = () => hash2(sd++, 313), W = 256, H = 336;
    [['TO LET', '2 rooms, ground floor', '#cfc4a0', '#3a2a22'], ['THEATRE', 'Tonight at 8', '#c9a24e', '#7a2018'], ['CIRCUS', 'At the fair ground', '#a8462f', '#f0dfae'], ['TUITION', 'Maths and English', '#b9c4c0', '#1f3e58'], ['FOOTBALL', 'Big field, Friday', '#7d9168', '#f3ead0'], ['MISSING', 'Red cow, white face', '#d6ccb2', '#33302a'], ['BOAT RACE', 'River port', '#4f7480', '#f0e3bc'], ['CINEMA', 'The Last Squad', '#5e2f3e', '#e8c45e']].forEach(([a, b, bg, fg], i) => {
      const x = i % 4 * W, y = (i >> 2) * H; g.save(); g.beginPath(); for (let k = 0; k < 44; k++) { const t = k / 44 * 4, e = t | 0, f = t - e, j = 9 + (R() > .82 ? R() * 46 : R() * 7), p = [[f * W, j], [W - j, f * H], [W - f * W, H - j], [j, H - f * H]][e]; k ? g.lineTo(x + p[0], y + p[1]) : g.moveTo(x + p[0], y + p[1]); } g.clip(); g.fillStyle = bg; g.fillRect(x, y, W, H); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 18, y + 18, W - 36, H - 36); g.fillStyle = fg; g.textAlign = 'center'; g.font = '600 78px Teko,sans-serif'; g.fillText(a, x + W / 2, y + 96, W - 50); g.font = '500 32px Teko,sans-serif'; g.fillText(b, x + W / 2, y + H - 62, W - 50);
      g.globalAlpha = .8; g.beginPath(); if (i % 3 === 0) { for (let k = 0; k < 5; k++) g.rect(x + 56, y + 128 + k * 24, W - 112 - (k % 2) * 40, 7); } else if (i % 3 === 1) g.arc(x + W / 2, y + 180, 52, 0, 7); else { g.moveTo(x + 60, y + 230); g.lineTo(x + W / 2, y + 126); g.lineTo(x + W - 60, y + 230); } g.fill(); g.globalAlpha = 1; for (let k = 0; k < 26; k++) { g.fillStyle = k % 2 ? 'rgba(60,44,26,.16)' : 'rgba(230,220,196,.18)'; g.fillRect(x + R() * W, y + R() * H, 2 + R() * 40, 1 + R() * 60); } g.restore(); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  },
  slatTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { const q = g.createLinearGradient(0, i * 8, 0, i * 8 + 8); q.addColorStop(0, '#fff'); q.addColorStop(.6, '#b4b4b4'); q.addColorStop(.8, '#2c2c2c'); q.addColorStop(1, '#6a6a6a'); g.fillStyle = q; g.fillRect(0, i * 8, 64, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; },
  house(cx, cz, w, d, c, q = 0, fl = 2) { return this.block(cx, cz, q, { w, d, fl, c }); },
  // Unfinished concrete frame: open floors, great sight lines
  skeleton(x, z, q, fl = 4, w = 15, d = 12) {
    const y = groundH(x, z); this.at(x, z, q, () => {
      const X = w / 2, Z = d / 2, H = 3.3; this.clear(0, 0, w * .75); this.box(0, y - .7, 0, w + .6, 1.64, d + .6, 'concrete');
      for (let f = 0; f < fl; f++) { const Y = y + .12 + f * H; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) this.box(a * (X - .3), Y + (H - .2) / 2, b * (Z - .3), .45, H - .2, .45, 'concrete'); const L = 1.8, even = f % 2 === 0, x0 = even ? X - L - .6 : X - 2 * L - .6; this.box((x0 - X) / 2, Y + H - .1, 0, x0 + X, .2, d, 'concrete'); this.box((x0 + L + X) / 2, Y + H - .1, 0, X - x0 - L, .2, d, 'concrete'); for (const s of [-1, 1]) this.box(x0 + L / 2, Y + H - .1, s * (Z - .9), L, .2, 1.8, 'concrete'); this.stairs(x0, x0 + L, -Z + 1.8, Z - 1.8, even ? Y : Y + H, even ? Y + H : Y, 'z'); if (f) { this.box(-X + 2.5, Y + .5, Z - .2, 4, 1, .2, 'brick'); this.box(-X + .2, Y + .5, -2, .2, 1, 4, 'brick'); this.box(1, Y + .5, -Z + .2, 4, 1, .2, 'brick'); } this.loot(-X * .5, Y, f % 2 ? 2 : -2, 1.2 + f * .15); this.box(-1.5, Y + .5, f % 2 ? -3 : 3, 1.3, 1, 1, f % 2 ? 'planks' : 'brick'); }
      const T = y + .12 + fl * H; for (const a of [-1, 0, 1]) for (const b of [-1, 1]) this.box(a * (X - .3), T + .5, b * (Z - .3), .4, 1, .4, 'concrete'); this.loot(-3, T, 0, 1.9); for (let i = 0; i < 4; i++) this.box(-X - .7, y + 1.6 + i * 3.2, 0, .08, .08, d + 2, 'planks', { col: false }); this.box(-X - .7, y + 6.6, Z, .1, 13.2, .1, 'planks', { col: false }); this.box(-X - .7, y + 6.6, -Z, .1, 13.2, .1, 'planks', { col: false });
    }); return y + .12 + fl * 3.3;
  },
  gable(cx, y, cz, w, d, rise, mat, over = .5) { // ridge runs along x
    const hw = w / 2 + over, hd = d / 2 + over, len = Math.hypot(hd, rise), a = Math.atan2(rise, hd);
    for (const s of [1, -1]) this.box(cx, y + rise / 2, cz + s * hd / 2, hw * 2, .1, len + .06, mat, { col: false, rot: [s * a, 0, 0] }); this.box(cx, y + rise + .03, cz, hw * 2, .1, .3, 'trim:#4a3a2c', { col: false });
    for (const s of [1, -1]) { const g = new THREE.BufferGeometry(), X = cx + s * (w / 2), k = rise * d / 2 / hd, o = s > 0 ? [X, y, cz + d / 2, X, y, cz - d / 2, X, y + k, cz] : [X, y, cz - d / 2, X, y, cz + d / 2, X, y + k, cz]; g.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, d / 2.4, 0, d / 4.8, rise / 2.4], 2)); g.computeVertexNormals(); this.push(g, 'planks'); }
    const [X, Z] = this.w(cx, cz), odd = this.F && this.F.q & 1, a2 = (odd ? d : w) / 2, b2 = (odd ? w : d) / 2; Col.box(X - a2, y, Z - b2, X + a2, y + rise * .55, Z + b2, 'metal');
  },
  hut(x, z, w, d, wallM, roofM, q = 0) {
    this.at(x, z, q, g => {
      const h = 2.8, X = w / 2, Z = d / 2, F = 'trim:' + ['#2f6d6a', '#8a3f2c', '#c79a3a', '#36506e'][hash2(x | 0, z | 0) * 4 | 0]; this.clear(0, 0, Math.max(w, d) * .75); this.box(0, g - .4, 0, w + 1, 1.1, d + 1, 'mudwall'); const y = g + .15, win = c => ({ c, w: 1.1, b: 1, t: 2 }), door = c => ({ c, w: 1.5, b: 0, t: 2.25 });
      this.wall('x', Z, -X, X, y, h, .16, wallM, [door(0), win(-w * .32), win(w * .32)], F); this.wall('x', -Z, -X, X, y, h, .16, wallM, [door(-w * .25), win(w * .25)], F); this.wall('z', -X, -Z, Z, y, h, .16, wallM, [win(0)], F); this.wall('z', X, -Z, Z, y, h, .16, wallM, [win(0)], F);
      this.gable(0, y + h, 0, w, d, d * .32, roofM, .7); this.box(X - .9, y + .28, -Z + 1.3, 1.3, .5, 2, 'planks', { detail: true }); this.box(-X + .7, y + .5, .4, .8, 1, .8, 'planks', { detail: true }); for (const s of [-1, 1]) this.box(s * (X - .3), y + 1.25, Z + 1.1, .1, 2.6, .1, 'planks', { col: false }); this.box(0, y + 2.62, Z + .75, w, .07, 1.7, roofM, { col: false, rot: [.2, 0, 0] });
      this.loot(-w * .15, y, 0); this.loot(w * .22, y, .6);
    });
  },
  // ------------------------------------------------------------ industry and military
  shed(x, z, w, d, h, mat, q = 0, roof = 'tin') {
    this.at(x, z, q, g => {
      const X = w / 2, Z = d / 2; this.clear(0, 0, Math.max(w, d) * .65); this.box(0, g - .5, 0, w + 1, 1.1, d + 1, 'concrete'); const y = g + .05, gate = c => ({ c, w: 4, b: 0, t: 3.6 }), win = c => ({ c, w: 2, b: 1.6, t: 2.8 }), F = 'trim:#3a4346';
      this.wall('x', Z, -X, X, y, h, .2, mat, [gate(-w * .2), win(w * .25)], F); this.wall('x', -Z, -X, X, y, h, .2, mat, [gate(w * .2), win(-w * .25)], F); this.wall('z', -X, -Z, Z, y, h, .2, mat, [{ c: 0, w: 1.8, b: 0, t: 2.4 }], F); this.wall('z', X, -Z, Z, y, h, .2, mat, [win(0)], F); this.gable(0, y + h, 0, w, d, d * .2, roof);
      for (let i = 0; i < 5; i++) this.box(-X + 2 + i * (w - 4) / 4, y + .6, (i % 2 ? 1 : -1) * d * .22, 1.6, 1.2, 1.4, i % 2 ? 'planks' : 'thatch'); for (let i = 0; i < 4; i++) this.loot(-X + 3 + i * (w - 6) / 3, y, (i % 2 ? -1 : 1) * d * .05, 1.2);
    });
  },
  // Arched aircraft hangar, open at the front
  hangar(x, z, q, w = 26, d = 26, c = '#7f8f86') {
    this.at(x, z, q, g => {
      const X = w / 2, Z = d / 2, y = g + .06, M = 'mpaint:' + c, rise = 7.5, n = 12, pt = i => { const a = Math.PI * (1 - i / n); return [Math.cos(a) * X, y + 2.6 + Math.sin(a) * rise]; }; this.clear(0, 0, w * .72); this.box(0, g - .5, 0, w + 1, 1.12, d + 4, 'concrete');
      for (const s of [-1, 1]) this.box(s * X, y + 1.35, 0, .22, 2.7, d, M);
      for (let i = 0; i < n; i++) { const a = pt(i), b = pt(i + 1), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; this.box(mx, my, 0, Math.hypot(b[0] - a[0], b[1] - a[1]) + .1, .16, d, M, { col: false, rot: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])] }); const p = this.w(mx, 0), odd = this.F.q & 1, sx = Math.abs(b[0] - a[0]) / 2 + .05, lo = Math.min(a[1], b[1]) - .05, hi = Math.max(a[1], b[1]) + .08; Col.box(p[0] - (odd ? Z : sx), lo, p[1] - (odd ? sx : Z), p[0] + (odd ? Z : sx), hi, p[1] + (odd ? sx : Z), 'metal'); for (const k of [-1, 0, 1]) this.box(mx, my - .2, k * (Z - .4), Math.hypot(b[0] - a[0], b[1] - a[1]), .22, .22, 'trim:#3a4346', { col: false, detail: true, rot: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])] }); this.box(mx, (y + hi) / 2, -Z + .1, sx * 2, hi - y, .2, M); }
      for (const [a, b, s] of [[-X + 3, -Z + 3, 1.6], [-X + 5.2, -Z + 2.6, 1.2], [X - 3, 2, 1.8], [X - 3, -5, 1.3], [-X + 3, 5, 1.5]]) { this.box(a, y + s / 2, b, s, s, s, 'planks'); } this.loot(-X + 6, y, 0, 1.4); this.loot(X - 6, y, -Z + 5, 1.4); this.loot(0, y, -Z + 4, 1.4); this.loot(4, y, 6, 1.3);
    });
  },
  watch(x, z, q) { // wooden watch tower with a stair and an open platform
    const g = groundH(x, z), y = g + 7; this.at(x, z, q, () => {
      this.clear(0, 0, 4); for (const a of [-1, 1]) for (const b of [-1, 1]) this.box(a * 1.9, g + 4.6, b * 1.9, .24, 9.8, .24, 'planks'); for (let i = 0; i < 2; i++) for (const s of [-1, 1]) { this.box(s * 1.9, g + 1.9 + i * 3.2, 0, .1, .1, 4.6, 'planks', { col: false, rot: [i % 2 ? .7 : -.7, 0, 0] }); this.box(0, g + 1.9 + i * 3.2, -1.9, 4.6, .1, .1, 'planks', { col: false, rot: [0, 0, s * .7] }); }
      this.box(0, y - .1, 0, 4.4, .2, 4.4, 'planks'); this.box(0, y + .5, -2.1, 4.4, 1, .12, 'planks'); for (const s of [-1, 1]) this.box(s * 2.1, y + .5, 0, .12, 1, 4.4, 'planks'); this.box(1.2, y + .5, 2.1, 1.9, 1, .12, 'planks'); this.box(0, y + 2.7, 0, 5, .14, 5, 'rusttin'); this.stairs(-1.9, -.5, 2.2, 10.6, y, g, 'z', 'planks'); this.loot(.4, y, -.4, 1.7);
    }); return y;
  },
  fence(x0, z0, x1, z1, mat = 'concrete', h = 2.2) { const len = Math.hypot(x1 - x0, z1 - z0), along = Math.abs(x1 - x0) > Math.abs(z1 - z0), n = Math.max(1, Math.round(len / 6)); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), y = Math.min(...[-.5, 0, .5].map(k => groundH(...this.w(x + (along ? k * len / n : 0), z + (along ? 0 : k * len / n))))); this.box(x, y + h / 2 - .3, z, along ? len / n : .2, h + .6, along ? .2 : len / n, mat); } },
  tent(x, z, q, c = '#5f6b45') { this.at(x, z, q, g => { this.clear(0, 0, 4); for (const s of [-1, 1]) this.box(s * 1.15, g + 1.15, 0, .06, 3.2, 5, 'trim:' + c, { col: false, rot: [0, 0, s * .78] }); this.box(0, g + 1.1, -2.45, 2.2, 2.1, .06, 'trim:' + c, { col: false }); this.box(0, g + .25, -1.4, 1.8, .5, .9, 'planks'); this.loot(0, g, .6, 1.1); }); },
  sandbags(x, z, q, w = 4) { this.at(x, z, q, g => { for (let r = 0; r < 3; r++) for (let i = 0; i < w * 1.6; i++) this.box(-w / 2 + .3 + i * .62 + (r % 2 ? .3 : 0), g + .16 + r * .3, 0, .6, .3, .42 - r * .03, 'paint:#a8936a', { col: false }); this.box(0, g + .5, 0, w, 1, .4, 'mudwall', { kind: 'dirt' }); this.clear(0, 0, 2); }); },
  container(x, z, c, q = 0, y = groundH(x, z), open = true) {
    this.at(x, z, q, () => { const L = 6.4, W = 2.5, H = 2.6, M = 'mpaint:' + c; this.clear(0, 0, 4.2); if (!open) return this.box(0, y + H / 2, 0, L, H, W, M); this.box(0, y + .06, 0, L, .12, W, 'planks'); this.box(0, y + H, 0, L, .1, W, M); for (const s of [-1, 1]) this.box(0, y + H / 2, s * W / 2, L, H, .1, M); this.box(-L / 2, y + H / 2, 0, .1, H, W, M); this.loot(0, y + .12, 0, 1.1); }, y);
  },
  stall(x, z, q, c) {
    this.at(x, z, q, y => { const w = 3.6, d = 2.6; for (const a of [-1, 1]) for (const b of [-1, 1]) this.box(a * w / 2, y + 1.25, b * d / 2, .1, 2.5, .1, 'planks', { col: false }); this.box(0, y + 2.55, 0, w + .8, .06, d + .8, 'trim:' + c, { col: false, rot: [.14, 0, 0] }); this.box(0, y + .45, 0, w * .8, .9, d * .5, 'planks'); for (let i = 0; i < 3; i++) this.box((i - 1) * w * .24, y + 1, 0, .5, .22, .45, 'trim:' + ['#d9a22e', '#b0432f', '#7e9a46'][i], { col: false, detail: true }); this.clear(0, 0, 2.6); });
  },
  cooling(x, z, H = 26, r = 9) { const g = groundH(x, z), p = []; for (let i = 0; i <= 14; i++) { const t = i / 14; p.push(new THREE.Vector2(r * (1 - .42 * Math.sin(t * 2.2) * (t < .9 ? 1 : .97)), t * H)); } const L = new THREE.LatheGeometry(p, 28), u = L.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 12, u.getY(i) * 6); this.push(L, 'concrete', new THREE.Matrix4().makeTranslation(x, g, z)); this.push(L.clone().scale(.97, 1, .97), 'concrete', new THREE.Matrix4().makeTranslation(x, g, z)); const [X, Z] = this.w(x, z); Col.cyl(X, Z, r * .82, g, g + H, 'stone'); this.clear(x, z, r + 2); },
  dome(x, y, z, r, c) { this.push(new THREE.SphereGeometry(r, 22, 10, 0, 6.2832, 0, 1.5708), 'trim:' + c, new THREE.Matrix4().makeTranslation(x, y, z)); this.box(x, y + r + .5, z, .12, 1.2, .12, 'trim:#d8b455', { col: false }); const [X, Z] = this.w(x, z); Col.cyl(X, Z, r * .8, y, y + r * .7, 'stone'); },
  sign(text, x, y, z, ry, w = 5, bg = '#123c36', flat) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, 128); if (!flat) { g.strokeStyle = '#e9dfc4'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112); } g.fillStyle = '#f7efd9'; g.font = '600 92px Teko, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text.toUpperCase(), 256, 74, 470); g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(128,128,128,.35)'; g.fillRect(0, 0, 512, 128); g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 150; i++) { const a = hash2(i, text.length * 7 + x), b = hash2(i + 500, z), k = hash2(i, 77); g.fillStyle = i < 60 ? `rgba(28,20,12,${.06 + k * .16})` : i < 110 ? `rgba(190,170,136,${.05 + k * .14})` : `rgba(92,46,22,${.3 + k * .5})`; i < 60 ? g.fillRect(a * 512, 0, 2 + k * 9, 30 + b * 98) : i < 110 ? g.fillRect(a * 512, b * 128, 10 + k * 90, 2 + k * 16) : (g.beginPath(), g.ellipse(a * 512, b < .5 ? b * 26 : 128 - (1 - b) * 26, 2 + k * 9, 2 + k * 5, 0, 0, 7), g.fill()); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const [X, Z] = this.w(x, z), m = new THREE.Mesh(new THREE.BoxGeometry(w, flat ? .74 : w / 4, .08), new THREE.MeshStandardMaterial({ map: t, roughness: .96, color: 0xcfc8b8 })); m.position.set(X, y, Z); m.rotation.y = ry + (this.F ? this.F.q * Math.PI / 2 : 0); m.castShadow = !flat; this.scene.add(m); this.cells.push({ x: X, z: Z, near: m, D: 320 }); if (flat) return;
    for (const s of [-1, 1]) this.box(x + Math.cos(ry) * s * w * .4, y - 1.6, z - Math.sin(ry) * s * w * .4, .12, 3.4, .12, 'planks', { col: false });
  },
  lamp(x, z, s = 1) { const [X, Z] = this.w(x, z), g = groundH(X, Z); this.tube(x, g, z, .1, .06, 6, 'trim:#3a4346', { seg: 7, kind: 'metal' }); this.box(x + s * .8, g + 6, z, 1.8, .08, .1, 'trim:#3a4346', { col: false }); this.box(x + s * 1.5, g + 5.92, z, .6, .1, .22, 'glow:#fff0c4', { col: false }); },
  boat(x, z, yaw, c = '#2f5f7a') { const y = Math.max(groundH(x, z), -.25); this.push(new THREE.SphereGeometry(1, 14, 8, 0, 6.2832, 1.5708, 1.5708).scale(1.1, 1, 4.4), 'planks', new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y + 1, z)); this.obox(x, y + .92, z, 1.5, .12, 6.2, yaw, 'planks'); this.obox(x, y + 1.7, z, 1.3, .08, 2.4, yaw, 'trim:' + c, { col: false }); for (const s of [-1, 1]) this.obox(x + Math.cos(yaw) * s * .6, y + 1.3, z - Math.sin(yaw) * s * .6, .07, .8, 2, yaw, 'planks', { col: false }); },
  airframe(x, y, z, yaw) { const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z); for (const [g, c] of Plane.parts(true)) this.push(g, 'trim:' + c, m); const d = Plane.decals(); d.applyMatrix4(m); this.scene.add(d); this.cells.push({ x, z, near: d, D: 240 }); Col.obox(x, z, yaw, 2.1, 11, y - 2.1, y + 2.1, 'metal'); Col.obox(x, z, yaw, 16.5, 1.5, y + 1.9, y + 2.3, 'metal'); },

  // ------------------------------------------------------------ zip lines
  // Ends can be on the ground or on a roof (y given). The line is lifted until it clears everything between.
  zip(ax, az, bx, bz, ay, by) {
    const ya = ay ?? groundH(ax, az), yb = by ?? groundH(bx, bz), L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L; let up = 0;
    for (; up < 24; up += 1.5) { const h0 = ya + 3 + up, h1 = yb + 3 + up, l = Math.hypot(L, h1 - h0), ok = [0, -2.6].every(o => { const h = Col.ray(ax + dx * 1.2, h0 + o, az + dz * 1.2, (bx - ax) / l, (h1 - h0) / l, (bz - az) / l, l - 2.6, false); return !h; }); if (ok) break; }
    const A = V3(ax, ya + 3 + up, az), B = V3(bx, yb + 3 + up, bz), C = B.clone().sub(A), l = C.length();
    for (const [x, y, z] of [[ax, ya, az], [bx, yb, bz]]) { this.tube(x + dz * .5, y, z - dx * .5, .13, .1, 3.3 + up, 'trim:#d9a22e', { seg: 8, kind: 'metal' }); this.box(x + dz * .3, y + 3.2 + up, z - dx * .3, .7, .16, .7, 'trim:#3a4346', { col: false }); this.box(x, y + .05, z, 1.8, .1, 1.8, 'trim:#d9a22e', { col: false }); this.clear(x, z, 3); }
    this.push(new THREE.CylinderGeometry(.035, .035, l, 5, 1, true), 'trim:#20262a', new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), C.clone().normalize())).setPosition(A.clone().addScaledVector(C, .5)));
    for (let d = 6; d < l; d += 8) { const t = d / l, x = lerp(ax, bx, t), z = lerp(az, bz, t); if (lerp(A.y, B.y, t) - groundH(x, z) < 13) this.clear(x, z, 3.2); } this.zips.push({ a: A, b: B, ya, yb, l });
  },

  // ------------------------------------------------------------ places
  buildPOIs() {
    const P = PLACE, on = (p, f) => f.call(this, p.x, p.z, p.y); // f(x, z, y) of the place centre
    this.buildTown();
    // Haat Bazaar: market street between pucca houses
    on(P.haat, (x, z, y) => {
      this.block(x - 30, z - 22, 0, { w: 13, d: 10, fl: 2, shop: ['Sweet House', '#8a3524', '#d9a22e'] }); this.block(x + 30, z - 24, 0, { w: 14, d: 11, fl: 3, c: PAL[2] }); this.block(x - 30, z + 24, 2, { w: 13, d: 10, fl: 3, c: PAL[1] }); this.block(x + 32, z + 24, 2, { w: 13, d: 10, fl: 2, shop: ['Cloth Store', '#2f5a5c', '#e9e2d0'] });
      for (let i = 0; i < 7; i++) { if (i !== 3) this.stall(x - 14.4 + i * 4.8, z - 8, 0, ['#b5482f', '#2f6d8a', '#d9a22e'][i % 3]); if (i !== 2) this.stall(x - 14.4 + i * 4.8, z + 8, 2, ['#d9a22e', '#b5482f', '#2f6d8a'][i % 3]); } this.hut(x, z + 32, 8, 5.5, 'tin', 'rusttin', 2); this.hut(x + 2, z - 32, 8, 5.5, 'rusttin', 'tin');
      this.tube(x + 46, y, z, .3, .3, 9, 'steel', { kind: 'metal' }); this.tube(x + 46, y + 9, z, 2.4, 2.4, 3, 'mpaint:#b5482f', { kind: 'metal' }); this.sign(P.haat.name, x - 46, y + 3.6, z + 9, Math.PI / 2); for (const [a, b] of [[-6, 0], [6, 1], [19, 0], [-20, -1]]) { this.box(x + a, y + .5, z + b, 1.2, 1, 1.2, 'planks'); this.loot(x + a + 1.6, y, z + b, .9); }
    });
    // Launch Ghat: quay, sheds, containers and a river ferry
    on(P.ghat, (x, z, y) => {
      this.box(x, 1.6, z + 34, 74, 2, 22, 'concrete'); for (let i = -3; i < 4; i++) this.clear(x + i * 11, z + 34, 14); this.shed(x - 22, z + 6, 18, 11, 4.4, 'rusttin'); this.block(x + 26, z - 10, 0, { w: 13, d: 10, fl: 3, shop: ['Ticket Office', '#2f5a5c', '#d9a22e'] }); this.block(x - 24, z - 24, 0, { w: 12, d: 10, fl: 2 });
      this.container(x + 6, z + 12, '#b0432f', 0); this.container(x + 15, z + 19, '#3f8c86', 1); this.container(x + 6, z + 12, '#c99a3e', 0, groundH(x + 6, z + 12) + 2.66, false); this.container(x - 4, z + 19, '#c99a3e', 0); this.container(x + 25, z + 17, '#4a6a8a', 0); this.ferry(x - 4, z + 52); this.sign(P.ghat.name, x + 6, y + 3.4, z - 30, 0); for (let i = 0; i < 8; i++) this.tube(x - 32 + i * 9, 2.4, z + 44, .22, .22, .7, 'steel', { kind: 'metal' });
      this.box(x - 34, 10.6, z + 34, 1, 16, 1, 'mpaint:#c99a3e'); this.box(x - 26, 18.6, z + 34, 18, .8, .8, 'mpaint:#c99a3e', { col: false }); this.box(x - 18.5, 15.6, z + 34, .06, 5.4, .06, 'trim:#20262a', { col: false });
    });
    // Itbhata: brick kiln with chimneys and drying rows
    on(P.kiln, (x, z, y) => {
      this.tube(x, y, z, 2.3, 1.1, 34, 'brick', { seg: 18 }); for (const s of [-1, 1]) { this.wall('x', z + s * 9, x - 18, x + 18, y, 2.4, 1.2, 'brick', s > 0 ? [{ c: x - 10, w: 2, b: 0, t: 2.4 }, { c: x + 8, w: 2, b: 0, t: 2.4 }] : [{ c: x, w: 2, b: 0, t: 2.4 }]); this.wall('z', x + s * 18, z - 9, z + 9, y, 2.4, 1.2, 'brick', [{ c: z, w: 2, b: 0, t: 2.4 }]); }
      for (let i = 0; i < 14; i++) { const a = x - 30 + (i % 7) * 9.5, b = z + (i < 7 ? 20 : -21) + (i % 2) * 5; this.box(a, y + .75, b, 4.4, 1.5, 1.1, 'brick'); if (i % 3 === 0) this.loot(a, y, b + 1.4); } this.hut(x - 28, z + 2, 8, 5.5, 'brick', 'rusttin', 1); this.shed(x + 33, z - 4, 14, 9, 4, 'rusttin', 3); this.block(x - 14, z + 34, 2, { w: 12, d: 10, fl: 2 }); this.loot(x - 8, y, z + 4, 1.4); this.loot(x + 8, y, z - 4, 1.4); this.clear(x, z, 24); this.sign(P.kiln.name, x + 28, y + 3.4, z + 32, Math.PI / 4);
    });
    // Cha Bagan: bungalow and factory above tea rows
    on(P.tea, (x, z, y) => { this.block(x - 12, z + 6, 0, { w: 14, d: 11, fl: 2, c: '#efe6d0', t: '#2f5a3c' }); this.shed(x + 15, z - 8, 18, 11, 4.6, 'mpaint:#7fa07a'); this.hut(x + 12, z + 18, 7.5, 5.5, 'mudwall', 'thatch', 3); this.watch(x - 20, z - 16, 1); this.sign(P.tea.name, x - 4, y + 3.4, z + 26, 0); });
    // Ship Yard: beached hulls
    on(P.yard, (x, z, y) => {
      for (const [ox, oz, L] of [[-8, -16, 28], [6, 18, 22]]) {
        const cx = x + ox, cz = z + oz; this.wall('x', cz - 4.5, cx - L / 2, cx + L / 2, y, 6, .3, 'rust', [{ c: cx - 4, w: 2.6, b: 0, t: 2.6 }]); this.wall('x', cz + 4.5, cx - L / 2, cx + L / 2, y, 6, .3, 'rust', [{ c: cx + 5, w: 2.6, b: 0, t: 2.6 }]); for (let i = 0; i < 5; i++) this.box(cx - L / 2 + 2 + i * (L - 4) / 4, y + 5.9, cz, .35, .35, 9, 'rust', { col: false });
        this.box(cx + L * .28, y + 3, cz, L * .4, .2, 9, 'rust'); this.stairs(cx - L * .1, cx + L * .08, cz - 3.9, cz - 2.2, y, y + 3.1, 'x', 'rust'); this.loot(cx + L * .3, y + 3.1, cz, 1.7); this.loot(cx - L * .3, y, cz, 1.2); this.loot(cx + L * .3, y, cz + 1); this.clear(cx, cz, L * .6);
      } this.shed(x - 34, z + 14, 13, 10, 4.2, 'tin', 1); this.container(x - 28, z - 14, '#b0432f', 1); this.container(x + 16, z, '#3f8c86', 0); this.box(x + 24, y + 9, z - 28, 1, 18, 1, 'mpaint:#c99a3e'); this.box(x + 16, y + 18, z - 28, 20, .8, .8, 'mpaint:#c99a3e', { col: false }); this.block(x - 2, z - 37, 0, { w: 12, d: 10, fl: 3 }); this.sign(P.yard.name, x - 44, y + 3.6, z + 6, Math.PI / 2);
    });
    // Shonagram: village homes, haystacks
    on(P.gram, (x, z, y) => {
      for (const [a, b, m, r, q] of [[-28, -20, 'mudwall', 'thatch', 1], [-10, -30, 'tin', 'rusttin', 0], [13, -28, 'mudwall', 'thatch', 0], [32, -15, 'tin', 'tin', 3], [-36, 6, 'tin', 'rusttin', 1], [-28, 30, 'mudwall', 'thatch', 2], [-6, 34, 'rusttin', 'tin', 2], [18, 32, 'mudwall', 'thatch', 2], [36, 14, 'tin', 'rusttin', 3]]) this.hut(x + a, z + b, 8, 5.6, m, r, q);
      this.block(x - 2, z, 0, { w: 13, d: 10, fl: 2, c: PAL[1] }); for (const [a, b] of [[-19, -7], [18, 0], [-15, 16], [24, 22], [2, -15]]) { this.tube(x + a, y, z + b, 1.7, 1.9, 1.9, 'thatch', { kind: 'wood' }); this.push(new THREE.ConeGeometry(2.2, 1.6, 14), 'thatch', new THREE.Matrix4().setPosition(x + a, y + 2.7, z + b)); this.clear(x + a, z + b, 2.6); } this.sign(P.gram.name, x + 46, y + 3.4, z - 4, Math.PI / 2);
    });
    // Betar Pahar: radio mast on the highest peak
    on(P.tower, (x, z, y) => {
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.box(x + a * 1.1, y + 17, z + b * 1.1, .18, 34, .18, 'mpaint:#b0432f'); for (let i = 0; i < 16; i++) { const h = y + 1.5 + i * 2.1, c = i % 2 ? 'trim:#eee8da' : 'trim:#b0432f'; this.box(x, h, z + 1.1, 2.9, .1, .1, c, { col: false, rot: [0, 0, i % 2 ? .7 : -.7] }); this.box(x + 1.1, h, z, .1, .1, 2.9, c, { col: false, rot: [i % 2 ? .7 : -.7, 0, 0] }); } this.box(x, y + 34.4, z, .3, 1, .3, 'glow:#ff5a3c', { col: false });
      this.block(x - 12, z + 4, 1, { w: 12, d: 10, fl: 2, c: '#c9c2b4' }); this.dome(x + 12, y + 2.8, z - 8, 3.4, '#e8e6de'); this.tube(x + 12, y, z - 8, 3, 3, 2.8, 'concrete'); this.sandbags(x + 14, z + 8, 1); this.sandbags(x, z + 18, 0, 5); this.loot(x + 5, y, z + 5, 1.8); this.loot(x + 3, y, z - 9, 1.6); this.loot(x + 12, y, z + 7, 1.6);
    });
    this.shelterHall(P.shelter); const c = P.shelter; this.hut(c.x + 27, c.z + 16, 8, 5.5, 'tin', 'rusttin', 3); this.hut(c.x - 26, c.z - 20, 8, 5.5, 'mudwall', 'thatch', 1); this.block(c.x + 22, c.z - 20, 0, { w: 12, d: 10, fl: 2 });
    // Rice Mill
    on(P.mill, (x, z, y) => { this.shed(x, z, 20, 12, 5, 'brick'); for (let i = 0; i < 3; i++) { this.tube(x - 15, y, z - 14 + i * 5.5, 2.2, 2.2, 6.5, 'steel', { kind: 'metal' }); this.push(new THREE.ConeGeometry(2.3, 1.2, 16), 'steel', new THREE.Matrix4().makeTranslation(x - 15, y + 7.1, z - 14 + i * 5.5)); } this.block(x + 22, z + 14, 3, { w: 13, d: 10, fl: 3 }); this.hut(x - 18, z + 18, 8, 5.5, 'tin', 'rusttin', 1); this.watch(x + 22, z - 18, 0); this.sign(P.mill.name, x - 4, y + 3.4, z - 28, 0); });
    this.buildNew(on); this.bridges(); this.homes(); this.parking(); this.buildStart();
    // zip lines across the island
    const t = P.tower, p = (id, a = 0, b = 0) => [P[id].x + a, P[id].z + b], r = this.roofs;
    this.zip(t.x + 20, t.z + 6, ...p('tea', -24, -2)); this.zip(t.x - 20, t.z + 14, ...p('shelter', 30, 2)); this.zip(t.x - 4, t.z + 24, ...p('kar', 26, -40)); this.zip(...p('college', 10, 40), ...p('shohor', -46, -74)); this.zip(...p('ghonta', -26, -26), ...p('haat', 50, 24)); this.zip(...p('sena', 40, -26), ...p('kiln', -34, 24)); this.zip(...p('raj', 30, -34), ...p('haat', -14, 48)); this.zip(...p('bidyut', -30, 32), ...p('ghati', 96, -34));
    this.zip(r.a[0], r.a[1], r.b[0], r.b[1], r.a[2], r.b[2]);
  },

  // Notun Shohor: cross streets lined with 2 to 5 storey buildings
  buildTown() {
    const s = PLACE.shohor, B = (dx, dz, q, o) => this.block(s.x + dx, s.z + dz, q, o);
    const top = B(17, -16, 0, { w: 15, d: 13, fl: 5, c: PAL[2], t: '#e9e2d0', shop: ['City Mart', '#2f5a5c', '#d9a22e'] }); B(-17, -16, 0, { w: 15, d: 13, fl: 4, c: PAL[1], t: '#e9e2d0', shop: ['Book Corner', '#5a3a6a', '#e9e2d0'] }); B(17, 16, 2, { w: 15, d: 13, fl: 4, c: PAL[3], t: '#7d4431', shop: ['Pharmacy', '#2f7a4c', '#e9e2d0'] }); B(-17, 16, 2, { w: 15, d: 13, fl: 5, c: PAL[5], t: '#8a3f2c', shop: ['Restaurant', '#8a3524', '#d9a22e'] });
    B(40, -15, 0, { w: 16, d: 12, fl: 3, c: PAL[4] }); B(-40, -15, 0, { w: 14, d: 12, fl: 2, c: PAL[7], shop: ['Mobile Shop', '#234a7a', '#d9a22e'] }); B(40, 15, 2, { w: 15, d: 12, fl: 3, c: PAL[6] }); B(-40, 15, 2, { w: 15, d: 12, fl: 4, c: PAL[0] }); B(63, -15, 0, { w: 14, d: 11, fl: 2, c: PAL[0], shop: ['Tea Stall', '#7d4431', '#e9e2d0'] }); B(63, 15, 2, { w: 13, d: 11, fl: 2, c: PAL[2] }); B(-63, -15, 0, { w: 14, d: 12, fl: 3, c: PAL[3] });
    B(15, -42, 3, { w: 15, d: 12, fl: 3, c: PAL[0] }); B(-15, -42, 1, { w: 15, d: 12, fl: 4, c: PAL[6], t: '#e9e2d0' }); B(15, 42, 3, { w: 14, d: 12, fl: 2, c: PAL[7], shop: ['Tailor', '#8a3524', '#e9e2d0'] }); B(-15, 42, 1, { w: 15, d: 12, fl: 3, c: PAL[4] }); B(14, -65, 3, { w: 13, d: 11, fl: 2, c: PAL[1] }); B(-14, -65, 1, { w: 14, d: 11, fl: 2, c: PAL[3] }); B(-14, 66, 1, { w: 13, d: 11, fl: 2, c: PAL[5] }); B(15, 65, 3, { w: 13, d: 11, fl: 3, c: PAL[2] });
    const sk = this.skeleton(s.x + 48, s.z + 46, 3, 4); B(-48, -46, 0, { w: 16, d: 12, fl: 3, c: PAL[2] }); this.roofs = { a: [s.x + 13, s.z - 14, top], b: [s.x + 44, s.z + 42, sk] };
    const P = [['#b0432f', 42, -42, 0], ['#3f8c86', 52, -44, 1], ['#c99a3e', 44, -52, 0], ['#4a6a8a', 58, -52, 1]]; for (const [c, a, b, q] of P) this.container(s.x + a, s.z + b, c, q); this.fence(s.x + 34, s.z - 34, s.x + 64, s.z - 34, 'brick', 1.6); this.fence(s.x + 34, s.z - 60, s.x + 60, s.z - 60, 'brick', 1.6);
    // petrol pump
    this.at(s.x - 63, s.z + 17, 2, y => { this.clear(0, 0, 11); this.box(0, y - .4, 0, 17, .95, 15, 'concrete'); for (const a of [-1, 1]) { this.box(a * 5, y + 2.2, 0, .4, 4.4, .4, 'trim:#e9e2d0'); this.box(a * 2.6, y + .9, 0, .8, 1.7, .5, 'mpaint:#b0432f'); } this.box(0, y + 4.6, 0, 14, .5, 8, 'trim:#b5482f'); this.box(0, y + 4.6, 0, 14.1, .16, 8.1, 'trim:#f2e9d2', { col: false }); this.sign('Petrol Pump', 0, y + 4.65, 4.1, 0, 5, '#b5482f', true); this.loot(3, y + .08, -2, 1.1); this.loot(-4, y + .08, 2); });
    // park
    for (let i = 0; i < 4; i++) { const a = s.x - 40 - (i % 2) * 14, b = s.z + 40 + (i >> 1) * 14; this.box(a, s.y + .45, b, 2.2, .12, .6, 'planks'); this.box(a, s.y + .2, b, 1.8, .4, .4, 'concrete'); } this.tube(s.x - 47, s.y, s.z + 47, 3, 3, .7, 'concrete'); this.tube(s.x - 47, s.y, s.z + 47, .5, .3, 2.4, 'concrete'); this.loot(s.x - 43, s.y, s.z + 44); this.loot(s.x - 52, s.y, s.z + 50);
    for (let i = -4; i <= 4; i++) if (i) { this.lamp(s.x + i * 18 + 2, s.z + (i % 2 ? 5.2 : -5.2), 0); this.at(s.x + (i % 2 ? 5.2 : -5.2), s.z + i * 18 + 2, 0, () => this.lamp(0, 0, i % 2 ? -1 : 1)); }
  },

  buildNew(on) {
    const P = PLACE;
    // Biman Ghati: runway, hangars, control tower and a parked transport
    on(P.ghati, (x, z, y) => {
      this.hangar(x - 68, z - 38, 0, 26, 26, '#8a9a90'); this.hangar(x - 34, z - 38, 0, 26, 26, '#9a8f7c'); this.hangar(x + 2, z - 40, 0, 28, 28, '#7f8f9a'); for (let i = 0; i < 3; i++) this.clear(x - 68 + i * 34, z - 18, 14);
      const T = this.block(x + 36, z - 32, 0, { w: 11, d: 10, fl: 4, c: '#e6dfcc', t: '#b0432f' }); this.at(x + 36, z - 32, 0, () => { for (const s of [-1, 1]) this.box(s * 3.6 - 1.2, T + 4.2, -.4, .2, 2.4, 5, 'trim:#3a4346', { col: false }); this.box(-1.2, T + 5.5, -.4, 8.4, .25, 6.4, 'mpaint:#b0432f'); this.box(-1.2, T + 2.9, -.4, 7.6, .2, 5.6, 'concrete'); this.box(-1.2, T + 4.2, -3, 7.2, 2.2, .06, 'trim:#1d3038', { col: false }); this.box(-1.2, T + 7.4, 0, .1, 3.8, .1, 'trim:#d5d8d6', { col: false }); });
      this.block(x - 58, z + 34, 2, { w: 22, d: 12, fl: 2, c: '#e6dfcc', t: '#2f5a5c', shop: ['Terminal', '#2f5a5c', '#d9a22e'] }); this.airframe(x + 72, y + 2.6, z + 1, Math.PI / 2 + .12); this.clear(x + 72, z, 22); this.watch(x + 84, z - 44, 3); this.watch(x + 60, z + 44, 2); for (let i = 0; i < 4; i++) this.container(x + 4 + i * 9, z + 36 + (i % 2) * 5, ['#b0432f', '#4a6a8a', '#c99a3e', '#3f8c86'][i], i % 2); this.shed(x + 74, z + 22, 16, 10, 4.4, 'mpaint:#9a8f7c', 2); for (let i = 0; i < 8; i++) { this.box(x - 98 + i * 28, y + .2, z - 10.6, .3, .4, .3, 'glow:#ffe9a8', { col: false }); this.box(x - 98 + i * 28, y + .2, z + 10.6, .3, .4, .3, 'glow:#ffe9a8', { col: false }); }
      for (const [a, b] of [[-34, 16], [30, -12], [60, 14], [-84, 18]]) { this.box(x + a, y + .6, z + b, 1.8, 1.2, 1.4, 'planks'); this.loot(x + a + 1.8, y, z + b, 1.2); } this.sign(P.ghati.name, x - 34, y + 3.6, z + 24, 0, 7);
    });
    // Karkhana: textile factory
    on(P.kar, (x, z, y) => {
      this.block(x - 4, z - 22, 0, { w: 28, d: 14, fl: 3, c: '#c9c2b4', t: '#8a3f2c' }); this.shed(x + 32, z - 8, 24, 13, 5.4, 'mpaint:#9db0ae', 1); this.shed(x - 34, z + 4, 22, 13, 5, 'brick', 1); this.block(x + 6, z + 26, 2, { w: 14, d: 11, fl: 2 }); for (const s of [0, 1]) this.tube(x + 24 + s * 6, y, z - 32, 1.3, .9, 24, 'brick', { seg: 12 }); this.container(x - 10, z + 6, '#b0432f', 1); this.container(x + 2, z + 4, '#4a6a8a', 0); this.container(x + 2, z + 4, '#c99a3e', 0, groundH(x + 2, z + 4) + 2.66, false); this.container(x - 16, z + 30, '#3f8c86', 0);
      this.tube(x + 16, y, z + 10, 2.6, 2.6, 7, 'steel', { kind: 'metal' }); this.fence(x - 50, z - 38, x + 18, z - 38, 'brick', 2); this.fence(x - 50, z - 38, x - 50, z + 20, 'brick', 2); this.sign(P.kar.name, x - 14, y + 3.4, z + 44, 0);
    });
    // Kalchor College: three storey hall around a field
    on(P.college, (x, z, y) => { this.block(x, z - 24, 0, { w: 36, d: 12, fl: 3, c: '#d8a25a', t: '#e9e2d0' }); this.block(x - 28, z + 4, 1, { w: 26, d: 11, fl: 2, c: '#d8a25a', t: '#e9e2d0' }); this.block(x + 28, z + 6, 3, { w: 18, d: 11, fl: 2, c: '#cf8b52', t: '#e9e2d0' }); this.tube(x, y, z - 8, .1, .07, 9, 'trim:#e9e2d0', { kind: 'metal' }); this.box(x + .75, y + 8.2, z - 8, 1.5, .9, .04, 'trim:#1f6b48', { col: false }); for (const s of [-1, 1]) { this.box(x - 3.6 * s, y + 1.2, z + 26, .12, 2.4, .12, 'trim:#eee'); this.loot(x + s * 8, y, z + 4); } this.box(x, y + 2.4, z + 26, 7.3, .12, .12, 'trim:#eee', { col: false }); this.clear(x, z + 10, 18); this.sign(P.college.name, x + 16, y + 3.6, z + 32, 0, 6); });
    // Sena Camp: walled camp with towers
    on(P.sena, (x, z, y) => {
      for (const [a, b, c, d] of [[-40, -38, -6, -38], [6, -38, 40, -38], [-40, 38, -6, 38], [6, 38, 40, 38], [-40, -38, -40, 38], [40, -38, 40, -6], [40, 6, 40, 38]]) this.fence(x + a, z + b, x + c, z + d, 'concrete', 2.6); this.watch(x - 34, z - 32, 0); this.watch(x + 34, z - 32, 0); this.watch(x - 34, z + 32, 2); this.watch(x + 34, z + 32, 2);
      this.shed(x - 24, z - 14, 20, 9, 3.8, 'mpaint:#6f7a55', 1, 'mpaint:#59633f'); this.shed(x - 24, z + 14, 20, 9, 3.8, 'mpaint:#6f7a55', 1, 'mpaint:#59633f'); this.block(x + 14, z - 20, 0, { w: 14, d: 11, fl: 2, c: '#9aa37c', t: '#4a5238' }); for (let i = 0; i < 4; i++) this.tent(x + 10 + (i % 2) * 11, z + 14 + (i >> 1) * 10, i % 2 ? 3 : 1); this.sandbags(x + 34, z - 9, 1); this.sandbags(x + 34, z + 9, 1); this.sandbags(x - 6, z, 1, 5); this.loot(x - 4, y, z + 3, 1.6); this.loot(x + 28, y, z - 4, 1.4); this.sign(P.sena.name, x + 46, y + 3.6, z + 12, Math.PI / 2);
    });
    // Bidyut Kendra: cooling towers and switch yard
    on(P.bidyut, (x, z, y) => { this.cooling(x + 20, z - 22); this.cooling(x + 26, z + 4, 24, 8.4); this.shed(x - 12, z - 18, 26, 14, 7, 'mpaint:#a9b6b8'); this.block(x - 24, z + 14, 1, { w: 13, d: 11, fl: 3, c: '#d8cfbd' }); for (let i = 0; i < 6; i++) { const a = x - 6 + (i % 3) * 7, b = z + 14 + (i / 3 | 0) * 10; this.box(a, y + 1, b, 2.2, 2, 1.8, 'mpaint:#7f8f9a'); for (const s of [-1, 0, 1]) this.tube(a + s * .6, y + 2, b, .1, .1, .9, 'trim:#8a3f2c', { col: false, seg: 6 }); if (i % 2) this.loot(a, y, b + 2.2, 1.2); } this.fence(x - 12, z + 32, x + 20, z + 32, 'concrete', 2); this.watch(x + 30, z + 24, 2); this.sign(P.bidyut.name, x - 40, y + 3.4, z - 4, Math.PI / 2, 6); });
    // Ghontaghor: clock tower square
    on(P.ghonta, (x, z, y) => {
      const T = this.block(x, z, 0, { w: 10.5, d: 10, fl: 5, c: '#c8694c', t: '#efe6d0' }); const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#c8694c'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#f4ecd8'; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = '#2a2420'; g.lineWidth = 8; g.stroke(); for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 6); g.fillRect(-4, -100, 8, i % 3 ? 14 : 24); g.restore(); } g.lineWidth = 11; g.beginPath(); g.moveTo(128, 128); g.lineTo(82, 90); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(178, 62); g.stroke();
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const cm = new THREE.MeshStandardMaterial({ map: t, roughness: .8 }); for (const a of [-1, 1]) for (const b of [-1, 1]) this.box(x - 1.6 + a * 2.1, T + 2.5, z + b * 2.1, .5, 5, .5, 'paint:#c8694c'); this.box(x - 1.6, T + 6.4, z, 5, 4, 5, 'paint:#c8694c'); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), cm); m.position.set(x - 1.6 + Math.sin(i * Math.PI / 2) * 2.53, T + 6.4, z + Math.cos(i * Math.PI / 2) * 2.53); m.rotation.y = i * Math.PI / 2; this.scene.add(m); } this.push(new THREE.ConeGeometry(4, 4.4, 4).rotateY(Math.PI / 4), 'trim:#2f5a5c', new THREE.Matrix4().makeTranslation(x - 1.6, T + 10.6, z));
      this.block(x - 28, z + 12, 1, { w: 14, d: 11, fl: 3 }); this.block(x + 28, z - 14, 3, { w: 13, d: 11, fl: 2, shop: ['Flower Shop', '#8a3f6a', '#e9e2d0'] }); this.block(x + 27, z + 16, 3, { w: 14, d: 11, fl: 3 }); this.block(x + 2, z - 32, 0, { w: 14, d: 10, fl: 2 }); this.block(x - 2, z + 33, 2, { w: 14, d: 10, fl: 2 }); for (let i = 0; i < 4; i++) this.stall(x - 16 + (i % 2) * 32, z - 10 + (i >> 1) * 20, i % 2 ? 3 : 1, ['#b5482f', '#2f6d8a', '#d9a22e', '#2f7a4c'][i]); this.sign(P.ghonta.name, x - 30, y + 3.4, z - 14, Math.PI / 2);
    });
    // Rajbari: old palace with a columned front and domes
    on(P.raj, (x, z, y) => {
      const T = this.block(x, z - 18, 0, { w: 32, d: 14, fl: 2, c: '#d9a06a', t: '#f0e6cf' }); this.block(x - 26, z + 4, 1, { w: 18, d: 11, fl: 2, c: '#d9a06a', t: '#f0e6cf' }); this.block(x + 26, z + 4, 3, { w: 18, d: 11, fl: 2, c: '#d9a06a', t: '#f0e6cf' }); for (let i = 0; i < 6; i++) this.tube(x - 11 + i * 4.4, y, z - 8.6, .42, .36, 6.4, 'paint:#f0e6cf', { seg: 12 }); this.box(x, y + 6.6, z - 9.4, 25, .5, 3, 'paint:#f0e6cf'); this.box(x, y - .1, z - 8, 26, .5, 3.6, 'concrete'); this.dome(x - 8, T + .9, z - 19, 3, '#e8dcc0'); this.dome(x - 14.6, T + .9, z - 23.4, 1.2, '#e8dcc0');
      this.tube(x, y, z + 12, 4.4, 4.4, .8, 'concrete', { seg: 24 }); this.tube(x, y, z + 12, 1, .5, 3, 'paint:#f0e6cf'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) this.box(x + s * (8 + (i % 2) * 3), y + .6, z + 4 + i * 6, 3.4, 1.2, 1, 'thatch', { kind: 'wood' }); this.fence(x - 34, z + 34, x - 5, z + 34, 'brick', 2); this.fence(x + 5, z + 34, x + 22, z + 34, 'brick', 2); this.loot(x + 6, y, z + 12, 1.4); this.loot(x - 6, y, z + 14, 1.4); this.clear(x, z + 12, 14); this.sign(P.raj.name, x + 12, y + 3.6, z + 40, 0);
    });
    // Jele Para: fishing huts, drying racks and boats on the west beach
    on(P.jele, (x, z, y) => { for (const [a, b, q] of [[-8, -20, 1], [14, -16, 3], [-12, 4, 1], [16, 6, 3], [-6, 24, 2], [14, 24, 2]]) this.hut(x + a, z + b, 7.5, 5.4, a < 0 ? 'planks' : 'tin', a < 0 ? 'thatch' : 'rusttin', q); for (let i = 0; i < 4; i++) { this.box(x + 2, y + 1.7, z - 12 + i * 7, .06, .06, 5, 'planks', { col: false }); this.box(x + 2, y + 1.1, z - 12 + i * 7, .04, 1.1, 4.6, 'trim:#7d9aa0', { col: false, detail: true }); } for (let i = 0; i < 5; i++) { let bx = x - 24; while (groundH(bx, z - 26 + i * 13) > .1 && bx > x - 90) bx -= 2; this.boat(bx - 3, z - 26 + i * 13, 1.2 + i * .3, ['#2f5f7a', '#b0432f', '#d9a22e'][i % 3]); } this.watch(x + 26, z - 6, 0); this.sign(P.jele.name, x + 24, y + 3.4, z + 16, Math.PI / 2); });
  },
  shelterHall(c) { // raised concrete hall on pillars
    const cy = c.y, W = 24, D = 13; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) this.box(c.x - 11 + i * 5.5, cy + 1.6, c.z - 5.5 + j * 5.5, .6, 3.2, .6, 'concrete'); const fy = cy + 3.4, Y = fy + .05, w2 = q => ({ c: q, w: 2, b: 1, t: 2.3 }), F = 'trim:#2f5a5c', M = 'paint:#e6dfcc'; this.box(c.x, fy - .1, c.z, W, .3, D, 'concrete');
    this.wall('x', c.z + D / 2, c.x - W / 2, c.x + W / 2, Y, 3.2, .3, M, [w2(c.x - 8), w2(c.x - 3), { c: c.x + 4, w: 2, b: 0, t: 2.5 }, w2(c.x + 9)], F); this.wall('x', c.z - D / 2, c.x - W / 2, c.x + W / 2, Y, 3.2, .3, M, [w2(c.x - 8), w2(c.x), w2(c.x + 8)], F); this.wall('z', c.x - W / 2, c.z - D / 2, c.z + D / 2, Y, 3.2, .3, M, [{ c: c.z, w: 2, b: 0, t: 2.5 }], F); this.wall('z', c.x + W / 2, c.z - D / 2, c.z + D / 2, Y, 3.2, .3, M, [w2(c.z)], F); this.wall('z', c.x, c.z - D / 2, c.z + D / 2, Y, 3.2, .2, M, [{ c: c.z + 1, w: 2, b: 0, t: 2.5 }]);
    this.box(c.x, Y + 3.3, c.z, W + 1, .25, D + 1, 'concrete'); this.stairs(c.x - W / 2 - 9, c.x - W / 2 - 1.6, c.z - 1.3, c.z + 1.3, cy, Y, 'x'); this.box(c.x - W / 2 - .8, fy - .1, c.z, 1.7, .3, 2.6, 'concrete'); this.stairs(c.x + 3, c.x + 5, c.z + D / 2 + 1.6, c.z + D / 2 + 9, Y, cy, 'z'); this.box(c.x + 4, fy - .1, c.z + D / 2 + .8, 2, .3, 1.7, 'concrete');
    for (const [x, z] of [[-9, -3], [-4, 3], [5, -3], [9, 3]]) this.loot(c.x + x, Y, c.z + z, 1.3); this.loot(c.x - 4, cy, c.z); this.loot(c.x + 6, cy, c.z + 2); this.clear(c.x, c.z, 22); this.sign(c.name, c.x - 14, cy + 3.4, c.z + 26, 0, 6);
  },
  bridges() {
    for (const b of BRIDGES) {
      const dx = b.b.x - b.a.x, dz = b.b.z - b.a.z, L = Math.hypot(dx, dz) + 7, yaw = Math.atan2(dx, dz), x = (b.a.x + b.b.x) / 2, z = (b.a.z + b.b.z) / 2, w = b.hw * 2 + 1.8, sx = Math.cos(yaw), sz = -Math.sin(yaw), fx = dx / (L - 7), fz = dz / (L - 7); this.obox(x, b.y - .17, z, w, .44, L, yaw, 'concrete');
      for (const s of [-1, 1]) { const ex = x + sx * s * (w / 2 - .1), ez = z + sz * s * (w / 2 - .1); this.obox(ex, b.y + .85, ez, .14, .14, L, yaw, 'mpaint:#b0432f', { col: false }); this.obox(ex, b.y + .4, ez, .1, .8, L, yaw, 'mpaint:#d9d2c0', { kind: 'metal' }); for (let i = -1; i < 2; i++) this.tube(ex + fx * i * L * .28 - sx * s * .6, -4, ez + fz * i * L * .28 - sz * s * .6, .42, .42, b.y + 3.7, 'concrete'); } this.clear(x, z, L * .6);
    }
  },
  // Homes along the roads between places
  homes() {
    let n = 0; for (const r of ROADPTS) for (let i = 45; i < r.P.length - 30; i += 62) {
      const p = r.P[i], q = r.P[Math.min(i + 3, r.P.length - 1)], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, R = hash2(p.x | 0, p.z | 0), s = R > .5 ? 1 : -1, off = r.hw + 10 + R * 5, x = Math.round(p.x - dz / l * off * s), z = Math.round(p.z + dx / l * off * s), h = groundH(x, z), tilt = Math.max(...[[7, 0], [-7, 0], [0, 7], [0, -7]].map(([a, b]) => Math.abs(groundH(x + a, z + b) - h)));
      if (h < 2.2 || tilt > 2.1 || riverDist(x, z) < 30 || roadDist(x, z) < 6.5 || POIS.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 14) || this.keepOut.some(k => Math.hypot(k[0] - x, k[1] - z) < k[2] + 9)) continue;
      const tx = p.x - x, tz = p.z - z, face = Math.abs(tx) > Math.abs(tz) ? (tx > 0 ? 1 : 3) : tz > 0 ? 0 : 2, k = hash2(z, x); n++; k < .3 ? this.block(x, z, face, { w: 12, d: 10, fl: k < .1 ? 3 : 2 }) : k < .65 ? this.hut(x, z, 8, 5.6, 'tin', 'rusttin', face) : this.hut(x, z, 8, 5.6, 'mudwall', 'thatch', face);
    } this.homeCount = n;
  },
  // Places where a ride can stand at the start of a match: road shoulders, and stables in the villages
  parking() {
    const q = { x: 0, y: 0, z: 0 }, free = (x, z, r) => { const h = groundH(x, z); if (h < 1.6 || riverDist(x, z) < 24 || [[2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4]].some(([a, b]) => Math.abs(groundH(x + a, z + b) - h) > .8)) return false; for (const a of [-1.3, 0, 1.3]) for (const b of [-1.3, 0, 1.3]) { q.x = x + a; q.z = z + b; q.y = h; Col.resolve(q, r, 2); if (Math.hypot(q.x - x - a, q.z - z - b) > .01) return false; } return !this.parks.some(p => Math.hypot(p.x - x, p.z - z) < 14); };
    const add = (x, z, yaw, kinds) => { this.parks.push({ x, z, yaw, kinds }); this.clear(x, z, 3); };
    for (const r of ROADPTS) { const L = r.P.length; for (let i = 7; i < L - 6; i += 38) { const p = r.P[i], o = r.P[Math.min(L - 1, i + 3)], dx = o.x - p.x, dz = o.z - p.z, l = Math.hypot(dx, dz) || 1, s = hash2(p.x * 3 | 0, p.z * 3 | 0) > .5 ? 1 : -1, yaw = Math.atan2(-dx, -dz); for (const k of [s, -s]) { const x = p.x - dz / l * (r.hw + .5) * k, z = p.z + dx / l * (r.hw + .5) * k; if (free(x, z, 1)) { add(x, z, yaw, r.hw > 3 ? ['car', 'car', 'cng', 'jeep', 'bike'] : ['jeep', 'jeep', 'bike', 'horse']); break; } } } }
    for (const [id, n] of [['gram', 3], ['tea', 2], ['raj', 3], ['college', 2], ['jele', 2], ['shelter', 2], ['ghonta', 1], ['kiln', 1]]) { const P = PLACE[id]; for (let i = 0, k = 0; i < 60 && k < n; i++) { const a = hash2(i, P.x) * 6.28, d = P.r * (.25 + .7 * hash2(i, P.z)), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (roadDist(x, z) > 2 && free(x, z, .9)) { add(x, z, a, ['horse']); k++; } } }
  },
  ferry(cx, cz) {
    const L = 46, W = 9, y = .9, R = 'mpaint:#b0432f', C = 'mpaint:#efe9da', G = 'mpaint:#3f8c86'; this.clear(cx, cz, 26); this.box(cx, y - 1, cz, L, 2.4, W, R);
    for (let d = 0; d < 3; d++) {
      const Y = y + .2 + d * 2.9, l = L - 4 - d * 7; if (d) this.box(cx - 1.2, Y - .1, cz, l - 2.4, .2, W, C); for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) this.box(cx - l / 2 + i * l / 8, Y + 1.4, cz + s * (W / 2 - .15), .14, 2.8, .14, C, { col: false }); for (const s of [-1, 1]) this.wall('x', cz + s * (W / 2 - .1), cx - l / 2, cx + l / 2, Y, 1, .1, d % 2 ? G : C, [{ c: cx - 2, w: 3, b: 0, t: 1 }]);
      if (d < 2) this.stairs(cx + l / 2 - 8, cx + l / 2 - 2.6, cz - 1, cz + 1, Y + 2.9, Y, 'x', C); this.box(cx - 6, Y + 1.2, cz, 8, 2.4, 3.4, C); this.loot(cx + 3, Y, cz + 2.4, 1.3); this.loot(cx - 12, Y, cz - 2.6, 1.2);
    } this.box(cx - 1.2, y + 8.9, cz, L - 21, .16, W, C); this.tube(cx - 12, y + 9, cz, .9, .8, 3, 'mpaint:#c99a3e', { kind: 'metal' }); this.box(cx - 2, 1.6, cz - 6, 3, .16, 5, 'planks');
  },
});
