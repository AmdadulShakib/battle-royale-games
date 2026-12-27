'use strict';
// Kalchor: terrain, collision, buildings, vegetation, sky and water.
const WATER_Y = 0, HN = 256, HSIZE = 720;
const HGT = new Float32Array((HN + 1) * (HN + 1));

const POIS = [
  { id: 'haat', name: 'Haat Bazaar', bn: 'হাট বাজার', x: 0, z: 10, r: 46, y: 5 },
  { id: 'ghat', name: 'Launch Ghat', bn: 'লঞ্চ ঘাট', x: -25, z: 232, r: 40, y: 2.4 },
  { id: 'kiln', name: 'Itbhata', bn: 'ইটভাটা', x: -170, z: -60, r: 42, y: 5.5 },
  { id: 'tea', name: 'Cha Bagan', bn: 'চা বাগান', x: 160, z: -140, r: 30, y: 13 },
  { id: 'yard', name: 'Ship Yard', bn: 'জাহাজ ভাঙা', x: 232, z: 62, r: 40, y: 2.6 },
  { id: 'gram', name: 'Shonagram', bn: 'সোনাগ্রাম', x: -150, z: 118, r: 46, y: 4.5 },
  { id: 'tower', name: 'Betar Tila', bn: 'বেতার টিলা', x: 48, z: -212, r: 17, y: 25 },
  { id: 'shelter', name: 'Cyclone Shelter', bn: 'আশ্রয় কেন্দ্র', x: -62, z: -148, r: 34, y: 7 },
  { id: 'mill', name: 'Rice Mill', bn: 'চালকল', x: 140, z: 160, r: 30, y: 4.5 },
];
const ROADS = [[0, 1], [0, 2], [0, 5], [0, 7], [7, 6], [6, 3], [3, 4], [0, 4], [1, 5], [8, 4], [0, 8], [2, 7], [2, 5]];

function hash2(x, z) { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), u = smooth(0, 1, x - ix), v = smooth(0, 1, z - iz);
  return lerp(lerp(hash2(ix, iz), hash2(ix + 1, iz), u), lerp(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), u), v);
}
const fbm = (x, z) => noise2(x, z) * .55 + noise2(x * 2.1 + 9, z * 2.1) * .28 + noise2(x * 4.3, z * 4.3 + 5) * .17;
const canalX = z => 84 + Math.sin(z * .018) * 26;

function roadDist(x, z) {
  let best = 1e9;
  for (const [a, b] of ROADS) {
    const A = POIS[a], B = POIS[b], dx = B.x - A.x, dz = B.z - A.z;
    const t = clamp(((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz), 0, 1);
    const bend = Math.sin(t * Math.PI * 2) * 9, l = Math.hypot(dx, dz);
    const d = Math.hypot(x - (A.x + dx * t - dz / l * bend), z - (A.z + dz * t + dx / l * bend));
    if (d < best) best = d;
  }
  return best;
}
function rawHeight(x, z) {
  const d = Math.hypot(x, z), a = Math.atan2(z, x);
  const R = 292 + Math.sin(a * 3 + .6) * 15 + Math.sin(a * 5 + 2) * 10 + Math.sin(a * 9) * 5;
  let h = 5.2 + (fbm(x * .009 + 10, z * .009 + 4) - .5) * 15 + (fbm(x * .04, z * .04) - .5) * 2.4;
  h += 21 * Math.exp(-((x - 48) ** 2 + (z + 212) ** 2) / 3400) + 9 * Math.exp(-((x - 160) ** 2 + (z + 140) ** 2) / 5200);
  if (h < 2.2) h = 2.2 + (h - 2.2) * .25;
  const cw = (1 - smooth(4, 14, Math.abs(x - canalX(z)))) * smooth(-100, -70, z);
  h = lerp(h, -1.1, cw);
  h = lerp(h, -6, smooth(R - 44, R + 14, d)); if (d > R + 14) h -= Math.min(40, (d - R - 14) * .9);
  for (const p of POIS) {
    const pd = Math.hypot(x - p.x, z - p.z);
    if (pd < p.r + 22) h = lerp(h, p.y, 1 - smooth(p.r, p.r + 22, pd));
  }
  return h;
}
function groundH(x, z) {
  const gx = clamp((x / HSIZE + .5) * HN, 0, HN - .001), gz = clamp((z / HSIZE + .5) * HN, 0, HN - .001);
  const ix = gx | 0, iz = gz | 0, u = gx - ix, v = gz - iz, i = iz * (HN + 1) + ix;
  const a = HGT[i], d = HGT[i + 1], b = HGT[i + HN + 1], c = HGT[i + HN + 2];
  return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
}

// ---------------------------------------------------------------- collision
const Col = {
  cell: 12, grid: new Map(), stamp: 0, walls: [],
  _k: (ix, iz) => (ix + 100) * 256 + iz + 100,
  _add(o, x0, x1, z0, z1) {
    o.s = 0; const c = this.cell;
    for (let ix = Math.floor(x0 / c); ix <= Math.floor(x1 / c); ix++) for (let iz = Math.floor(z0 / c); iz <= Math.floor(z1 / c); iz++) {
      const k = this._k(ix, iz); let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(o);
    }
  },
  box(x0, y0, z0, x1, y1, z1, kind) { this._add({ t: 0, x0, y0, z0, x1, y1, z1, kind }, x0 - .5, x1 + .5, z0 - .5, z1 + .5); },
  cyl(x, z, r, y0, y1, kind) { this._add({ t: 1, x, z, r, y0, y1, kind }, x - r - .5, x + r + .5, z - r - .5, z + r + .5); },
  // axis 'x' or 'z'; height goes from ya (min side) to yb (max side)
  ramp(x0, x1, z0, z1, ya, yb, axis) { this._add({ t: 2, x0, x1, z0, z1, ya, yb, axis }, x0 - .3, x1 + .3, z0 - .3, z1 + .3); },
  at(x, z) { const c = this.cell; return this.grid.get(this._k(Math.floor(x / c), Math.floor(z / c))); },

  ground(x, z, feet) {
    let y = Math.max(-1.05, groundH(x, z)); const l = this.at(x, z);
    if (l) for (const o of l) {
      if (o.t === 0) { if (x > o.x0 - .15 && x < o.x1 + .15 && z > o.z0 - .15 && z < o.z1 + .15 && o.y1 <= feet + .5 && o.y1 > y) y = o.y1; }
      else if (o.t === 2 && x > o.x0 - .1 && x < o.x1 + .1 && z > o.z0 - .2 && z < o.z1 + .2) {
        const t = o.axis === 'x' ? (x - o.x0) / (o.x1 - o.x0) : (z - o.z0) / (o.z1 - o.z0), ry = lerp(o.ya, o.yb, clamp(t, 0, 1));
        if (ry <= feet + .8 && ry > y) y = ry;
      }
    }
    return y;
  },
  ceiling(x, z, feet, h) {
    let y = 999; const l = this.at(x, z);
    if (l) for (const o of l) if (o.t === 0 && x > o.x0 - .1 && x < o.x1 + .1 && z > o.z0 - .1 && z < o.z1 + .1 && o.y0 >= feet + h * .6 && o.y0 < y) y = o.y0;
    return y;
  },
  resolve(p, r, h) {
    const lo = p.y + .5, hi = p.y + h;
    for (let pass = 0; pass < 2; pass++) {
      const l = this.at(p.x, p.z); if (!l) break;
      for (const o of l) {
        if (o.t === 0) {
          if (o.y1 <= lo || o.y0 >= hi) continue;
          const cx = clamp(p.x, o.x0, o.x1), cz = clamp(p.z, o.z0, o.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
          if (d2 >= r * r) continue;
          if (d2 > 1e-7) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
          else {
            const a = p.x - o.x0, b = o.x1 - p.x, c = p.z - o.z0, e = o.z1 - p.z, m = Math.min(a, b, c, e);
            if (m === a) p.x = o.x0 - r; else if (m === b) p.x = o.x1 + r; else if (m === c) p.z = o.z0 - r; else p.z = o.z1 + r;
          }
        } else if (o.t === 1 && p.y < o.y1 && hi > o.y0) {
          const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = r + o.r;
          if (d < m && d > 1e-5) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; }
        }
      }
    }
    for (const w of this.walls) {
      if (p.y > w.y + 2.1 || hi < w.y) continue;
      const dx = p.x - w.x, dz = p.z - w.z; if (dx * dx + dz * dz > 9) continue;
      let u = dx * w.c - dz * w.s, v = dx * w.s + dz * w.c; const cu = clamp(u, -w.hw, w.hw), cv = clamp(v, -.1, .1);
      const eu = u - cu, ev = v - cv, d = Math.hypot(eu, ev); if (d >= r) continue;
      if (d > 1e-5) { u = cu + eu / d * r; v = cv + ev / d * r; } else v = v >= 0 ? .1 + r : -.1 - r;
      p.x = w.x + u * w.c + v * w.s; p.z = w.z - u * w.s + v * w.c;
    }
    p.x = clamp(p.x, -345, 345); p.z = clamp(p.z, -345, 345);
  },
  hit: { dist: 0, kind: '', wall: null, x: 0, y: 0, z: 0 },
  // Nearest solid along a ray. Returns the shared hit object, or null.
  ray(ox, oy, oz, dx, dy, dz, max, walls = true) {
    let best = max, kind = null, wall = null; const st = ++this.stamp, c = this.cell;
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    let cx = Math.floor(ox / c), cz = Math.floor(oz / c); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    let tx = ((cx + (dx > 0 ? 1 : 0)) * c - ox) * ix, tz = ((cz + (dz > 0 ? 1 : 0)) * c - oz) * iz; const ddx = Math.abs(c * ix), ddz = Math.abs(c * iz);
    for (let t = 0, n = 0; t < best && n < 90; n++) {
      const l = this.grid.get(this._k(cx, cz));
      if (l) for (const o of l) {
        if (o.s === st) continue; o.s = st;
        if (o.t === 0) {
          const a = (o.x0 - ox) * ix, b = (o.x1 - ox) * ix, e = (o.y0 - oy) * iy, f = (o.y1 - oy) * iy, g = (o.z0 - oz) * iz, h = (o.z1 - oz) * iz;
          const n0 = Math.max(Math.min(a, b), Math.min(e, f), Math.min(g, h)), n1 = Math.min(Math.max(a, b), Math.max(e, f), Math.max(g, h));
          if (n0 <= n1 && n0 >= 0 && n0 < best) { best = n0; kind = o.kind; }
        } else if (o.t === 1) {
          const x = ox - o.x, z = oz - o.z, A = dx * dx + dz * dz; if (A < 1e-8) continue;
          const B = x * dx + z * dz, D = B * B - A * (x * x + z * z - o.r * o.r); if (D < 0) continue;
          const q = (-B - Math.sqrt(D)) / A, y = oy + dy * q; if (q >= 0 && q < best && y >= o.y0 && y <= o.y1) { best = q; kind = o.kind; }
        }
      }
      if (tx < tz) { t = tx; tx += ddx; cx += sx; } else { t = tz; tz += ddz; cz += sz; }
    }
    if (walls) for (const w of this.walls) {
      const rx = ox - w.x, rz = oz - w.z, u = rx * w.c - rz * w.s, v = rx * w.s + rz * w.c, du = dx * w.c - dz * w.s, dv = dx * w.s + dz * w.c;
      if (Math.abs(dv) < 1e-6) continue;
      const q = -v / dv; if (q < 0 || q >= best) continue;
      const y = oy + dy * q; if (Math.abs(u + du * q) < w.hw && y > w.y - .3 && y < w.y + 2.1) { best = q; kind = 'tin'; wall = w; }
    }
    if (oy + dy * best < 34 || oy < 34) {
      const st2 = best > 60 ? 3 : 1.5; let prev = 0;
      for (let t = st2; ; t += st2) {
        const e = Math.min(t, best);
        if (oy + dy * e < groundH(ox + dx * e, oz + dz * e)) {
          let lo = prev, hi = e; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (oy + dy * m < groundH(ox + dx * m, oz + dz * m)) hi = m; else lo = m; }
          best = hi; kind = 'dirt'; wall = null; break;
        }
        if (e >= best) break; prev = e;
      }
    }
    if (!kind) return null;
    const h = this.hit; h.dist = best; h.kind = kind; h.wall = wall; h.x = ox + dx * best; h.y = oy + dy * best; h.z = oz + dz * best; return h;
  },
  sees(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
    return d < .3 || !this.ray(ax, ay, az, dx / d, dy / d, dz / d, d - .3);
  },
};

// ---------------------------------------------------------------- world building
class World {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer; this.batches = new Map(); this.anchors = []; this.keepOut = []; this.time = { value: 0 };
    for (let j = 0; j <= HN; j++) for (let i = 0; i <= HN; i++) HGT[j * (HN + 1) + i] = rawHeight((i / HN - .5) * HSIZE, (j / HN - .5) * HSIZE);
  }
  async loadTextures() {
    const loader = new THREE.TextureLoader(); this.tex = {};
    await Promise.all(Object.entries(ASSETS.tex).map(async ([k, url]) => {
      const t = await loader.loadAsync(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      if (!k.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace; this.tex[k] = t;
    }));
    const T = this.tex, M = (map, o = {}) => new THREE.MeshStandardMaterial({ map: T[map], normalMap: T[map + '_n'] || null, roughness: .9, ...o });
    this.mats = {
      brick: M('brick'), plaster: M('plaster', { color: 0xf0e6d2 }), blue: M('plaster', { color: 0x9fc4c9 }), green: M('plaster', { color: 0xa9bf97 }), pink: M('plaster', { color: 0xd9a58f }),
      tin: M('tin', { roughness: .5, metalness: .55, color: 0xc9d0d2 }), rusttin: M('rusttin', { roughness: .75, metalness: .3 }),
      planks: M('planks'), concrete: M('concrete', { color: new THREE.Color(1.9, 1.85, 1.72) }), roof: M('roof'), thatch: M('thatch', { color: 0xe6cfa0 }), mudwall: M('mud', { color: 0xe2c09a }),
      rust: M('rust', { roughness: .8, metalness: .35 }), steel: M('bluemetal', { roughness: .6, metalness: .3 }), white: M('bluemetal', { color: 0xffffff, map: null, roughness: .6 }),
      red: M('tin', { color: 0xb0432f, roughness: .7, metalness: .15 }), teal: M('tin', { color: 0x3f8c86, roughness: .7, metalness: .15 }),
      yellow: M('tin', { color: 0xc99a3e, roughness: .7, metalness: .15 }), bark: M('bark'), rock: M('rock'), glass: new THREE.MeshStandardMaterial({ color: 0x16242a, roughness: .12, metalness: .4 }),
      cloth1: M('thatch', { map: null, color: 0xb5482f, side: 2 }), cloth2: M('thatch', { map: null, color: 0x2f6d8a, side: 2 }), cloth3: M('thatch', { map: null, color: 0xd9a22e, side: 2 }),
    };
    this.tile = { red: 2, teal: 2, yellow: 2, brick: 2.4, tin: 2.2, rusttin: 2.6, planks: 2, concrete: 4, roof: 2.5, thatch: 2, rust: 4, rock: 4, steel: 3 };
  }

  // ---- batching: static geometry is merged by material and 180 m area
  push(geo, mat, m4) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m4) g.applyMatrix4(m4);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.computeBoundingBox(); const b = g.boundingBox, key = mat + '|' + Math.round((b.min.x + b.max.x) / 360) + '|' + Math.round((b.min.z + b.max.z) / 360);
    let l = this.batches.get(key); if (!l) this.batches.set(key, l = []); l.push(g);
  }
  box(cx, cy, cz, sx, sy, sz, mat, o = {}) {
    const g = new THREE.BoxGeometry(sx, sy, sz), uv = g.attributes.uv, t = this.tile[mat] || 3, D = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
    for (let i = 0; i < 24; i++) { const f = D[i >> 2]; uv.setXY(i, uv.getX(i) * f[0] / t, uv.getY(i) * f[1] / t); }
    const m = new THREE.Matrix4(); if (o.rot) m.makeRotationFromEuler(new THREE.Euler(...o.rot)); m.setPosition(cx, cy, cz); this.push(g, mat, m);
    if (o.col !== false) Col.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, o.kind || (/(tin|rust|steel|red|teal|yellow|white)/.test(mat) ? 'metal' : mat === 'planks' ? 'wood' : 'stone'));
  }
  tube(x, y, z, r0, r1, h, mat, o = {}) {
    const g = new THREE.CylinderGeometry(r1, r0, h, o.seg || 14, 1, !!o.open), uv = g.attributes.uv, t = this.tile[mat] || 3;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6.28 * r0 / t, uv.getY(i) * h / t);
    const m = new THREE.Matrix4(); if (o.rot) m.makeRotationFromEuler(new THREE.Euler(...o.rot)); m.setPosition(x, y + (o.rot ? 0 : h / 2), z); this.push(g, mat, m);
    if (o.col !== false && !o.rot) Col.cyl(x, z, Math.max(r0, r1), y, y + h, o.kind || 'stone');
  }
  // Wall along x (axis 'x', at z=f) or along z (axis 'z', at x=f) with openings {c: centre, w: width, b: sill, t: top}
  wall(axis, f, a, b, y, h, th, mat, ops = []) {
    const put = (p, q, y0, y1) => { if (q - p < .02 || y1 - y0 < .02) return; const m = (p + q) / 2, l = q - p; axis === 'x' ? this.box(m, (y0 + y1) / 2, f, l, y1 - y0, th, mat) : this.box(f, (y0 + y1) / 2, m, th, y1 - y0, l, mat); };
    let p = a; for (const o of ops.slice().sort((u, v) => u.c - v.c)) { const l = o.c - o.w / 2, r = o.c + o.w / 2; put(p, l, y, y + h); if (o.b) put(l, r, y, y + o.b); put(l, r, y + o.t, y + h); p = r; }
    put(p, b, y, y + h);
  }
  stairs(x0, x1, z0, z1, ya, yb, axis, mat = 'concrete') {
    const n = Math.max(4, Math.round(Math.abs(yb - ya) / .22)), lo = Math.min(ya, yb);
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, y = lerp(ya, yb, t) + .06, H = Math.min(.5, y - lo + .1);
      axis === 'x' ? this.box(lerp(x0, x1, t), y - H / 2, (z0 + z1) / 2, (x1 - x0) / n, H, z1 - z0, mat, { col: false }) : this.box((x0 + x1) / 2, y - H / 2, lerp(z0, z1, t), x1 - x0, H, (z1 - z0) / n, mat, { col: false });
    }
    Col.ramp(x0, x1, z0, z1, ya, yb, axis);
  }
  clear(x, z, r) { this.keepOut.push([x, z, r]); }
  loot(x, y, z, q = 1) { this.anchors.push({ x, y, z, q }); }

  gable(cx, y, cz, w, d, rise, mat, over = .5) { // ridge runs along x
    const hw = w / 2 + over, hd = d / 2 + over, len = Math.hypot(hd, rise), a = Math.atan2(rise, hd);
    for (const s of [1, -1]) this.box(cx, y + rise / 2, cz + s * hd / 2, hw * 2, .1, len + .06, mat, { col: false, rot: [s * a, 0, 0] });
    for (const s of [1, -1]) { // end triangles
      const g = new THREE.BufferGeometry(), X = cx + s * (w / 2), v = [X, y, cz - d / 2, X, y, cz + d / 2, X, y + rise * d / 2 / hd, cz]; if (s > 0) v.push(...v.splice(3, 3));
      const o = s > 0 ? [v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8]] : v;
      g.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, d / 2.4, 0, d / 4.8, rise / 2.4], 2)); g.computeVertexNormals(); this.push(g, 'planks');
    }
    Col.box(cx - w / 2, y, cz - d / 2, cx + w / 2, y + rise * .55, cz + d / 2, 'metal');
  }
  hut(cx, cz, w, d, wallM, roofM, y = groundH(cx, cz)) {
    const h = 2.8, X = w / 2, Z = d / 2; this.clear(cx, cz, Math.max(w, d) * .75);
    this.box(cx, y - .4, cz, w + 1, 1.1, d + 1, 'mudwall');
    y += .15; const win = c => ({ c, w: 1.1, b: 1, t: 2 }), door = c => ({ c, w: 1.5, b: 0, t: 2.25 });
    this.wall('x', cz + Z, cx - X, cx + X, y, h, .16, wallM, [door(cx), win(cx - w * .32), win(cx + w * .32)]);
    this.wall('x', cz - Z, cx - X, cx + X, y, h, .16, wallM, [door(cx - w * .25), win(cx + w * .25)]);
    this.wall('z', cx - X, cz - Z, cz + Z, y, h, .16, wallM, [win(cz)]); this.wall('z', cx + X, cz - Z, cz + Z, y, h, .16, wallM, [win(cz)]);
    this.gable(cx, y + h, cz, w, d, d * .3, roofM);
    this.box(cx + X - .9, y + .28, cz - Z + 1.3, 1.3, .5, 2, 'planks'); this.box(cx - X + .7, y + .5, cz + .4, .8, 1, .8, 'planks');
    this.loot(cx - w * .15, y, cz); this.loot(cx + w * .22, y, cz + .6);
  }
  // Two-storey pucca house with inside stairs and a roof you can stand on
  house(cx, cz, w, d, mat, y = groundH(cx, cz)) {
    const h = 3.2, X = w / 2, Z = d / 2, t = .26; this.clear(cx, cz, Math.max(w, d) * .75);
    this.box(cx, y - .5, cz, w + .6, 1.2, d + .6, 'concrete'); y += .1;
    const win = c => ({ c, w: 1.5, b: 1, t: 2.2 }), door = c => ({ c, w: 1.7, b: 0, t: 2.4 });
    for (let f = 0; f < 2; f++) {
      const Y = y + f * (h + .2);
      this.wall('x', cz + Z, cx - X, cx + X, Y, h, t, mat, f ? [win(cx - w * .28), { c: cx + w * .1, w: 1.7, b: 0, t: 2.4 }] : [door(cx - w * .1), win(cx + w * .28)]);
      this.wall('x', cz - Z, cx - X, cx + X, Y, h, t, mat, f ? [win(cx - w * .25), win(cx + w * .1)] : [door(cx + w * .02), win(cx - w * .32)]);
      this.wall('z', cx - X, cz - Z, cz + Z, Y, h, t, mat, [win(cz - d * .2), win(cz + d * .24)]); this.wall('z', cx + X, cz - Z, cz + Z, Y, h, t, mat, [win(cz)]);
      this.box(cx, Y + 2.35, cz + Z + .4, w + .3, .1, .8, 'concrete', { col: false }); // sun shade
      // slab above with a stair hole on the east side
      const S = 1.7, sy = Y + h + .1, x1 = cx + X, hz0 = cz - Z + 1.2, hz1 = cz + Z - 1.2;
      this.box(cx - S / 2, sy, cz, w - S + t, .2, d + t, 'concrete'); this.box(x1 - S / 2, sy, cz - Z + .6, S + t, .2, 1.2 + t, 'concrete'); this.box(x1 - S / 2, sy, cz + Z - .6, S + t, .2, 1.2 + t, 'concrete');
      this.stairs(x1 - S + .15, x1 - .15, hz0, hz1, f ? Y + h + .2 : Y, f ? Y : Y + h + .2, 'z');
      this.loot(cx - w * .25, Y, cz - d * .15); this.loot(cx + .2, Y, cz + d * .25);
    }
    const R = y + 2 * (h + .2);
    this.box(cx, R + .45, cz + Z, w + t, .9, .18, mat); this.box(cx, R + .45, cz - Z, w + t, .9, .18, mat); this.box(cx - X, R + .45, cz, .18, .9, d, mat); this.box(cx + X, R + .45, cz, .18, .9, d, mat);
    this.tube(cx - X + 1.3, R, cz - Z + 1.3, .7, .7, 1.4, 'steel', { kind: 'metal' }); this.loot(cx - 1, R, cz + 1, 1.5);
    this.box(cx, y + h + .1, cz + Z + .7, w * .5, .16, 1.4, 'concrete'); this.box(cx, y + h + .7, cz + Z + 1.35, w * .5, 1, .1, mat); // balcony
  }
  stall(cx, cz, rot, cloth) {
    const y = groundH(cx, cz), w = rot ? 2.6 : 3.6, d = rot ? 3.6 : 2.6;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.box(cx + a * w / 2, y + 1.25, cz + b * d / 2, .1, 2.5, .1, 'planks', { col: false });
    this.box(cx, y + 2.55, cz, w + .8, .06, d + .8, cloth, { col: false, rot: rot ? [0, 0, .14] : [.14, 0, 0] });
    this.box(cx, y + .45, cz, w * .8, .9, d * .5, 'planks'); for (let i = 0; i < 3; i++) this.box(cx + (i - 1) * w * .24, y + 1, cz, .5, .22, .45, ['cloth3', 'red', 'thatch'][i], { col: false });
    this.clear(cx, cz, 2.6);
  }
  shed(cx, cz, w, d, h, mat, y = groundH(cx, cz)) {
    const X = w / 2, Z = d / 2; this.clear(cx, cz, Math.max(w, d) * .65); this.box(cx, y - .5, cz, w + 1, 1.1, d + 1, 'concrete'); y += .05;
    const gate = c => ({ c, w: 4, b: 0, t: 3.6 }), win = c => ({ c, w: 2, b: 1.6, t: 2.8 });
    this.wall('x', cz + Z, cx - X, cx + X, y, h, .2, mat, [gate(cx - w * .2), win(cx + w * .25)]); this.wall('x', cz - Z, cx - X, cx + X, y, h, .2, mat, [gate(cx + w * .2), win(cx - w * .25)]);
    this.wall('z', cx - X, cz - Z, cz + Z, y, h, .2, mat, [{ c: cz, w: 1.8, b: 0, t: 2.4 }]); this.wall('z', cx + X, cz - Z, cz + Z, y, h, .2, mat, [win(cz)]);
    this.gable(cx, y + h, cz, w, d, d * .2, 'tin');
    for (let i = 0; i < 5; i++) { const x = cx - X + 2 + i * (w - 4) / 4, z = cz + (i % 2 ? 1 : -1) * d * .22; this.box(x, y + .6, z, 1.6, 1.2, 1.4, i % 2 ? 'planks' : 'thatch'); }
    for (let i = 0; i < 4; i++) this.loot(cx - X + 3 + i * (w - 6) / 3, y, cz + (i % 2 ? -1 : 1) * d * .05, 1.2);
  }
  container(cx, cz, mat, rot, y = groundH(cx, cz), open = true) {
    const L = 6.4, W = 2.5, H = 2.6, sx = rot ? W : L, sz = rot ? L : W; this.clear(cx, cz, 4.2);
    if (!open) return this.box(cx, y + H / 2, cz, sx, H, sz, mat);
    this.box(cx, y + .06, cz, sx, .12, sz, 'planks'); this.box(cx, y + H, cz, sx, .1, sz, mat);
    if (rot) { this.box(cx - W / 2, y + H / 2, cz, .1, H, L, mat); this.box(cx + W / 2, y + H / 2, cz, .1, H, L, mat); this.box(cx, y + H / 2, cz - L / 2, W, H, .1, mat); }
    else { this.box(cx, y + H / 2, cz - W / 2, L, H, .1, mat); this.box(cx, y + H / 2, cz + W / 2, L, H, .1, mat); this.box(cx - L / 2, y + H / 2, cz, .1, H, W, mat); }
    this.loot(cx, y + .12, cz, 1.1);
  }
  sign(text, x, y, z, ry, w = 5) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#123c36'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#e9dfc4'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112);
    g.fillStyle = '#f3ead2'; g.font = '700 66px "Nirmala UI", "Noto Sans Bengali", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 68);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, w / 4, .08), new THREE.MeshStandardMaterial({ map: t, roughness: .7 })); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; this.scene.add(m);
    for (const s of [-1, 1]) this.box(x + Math.cos(ry) * s * w * .4, y - 1.6, z - Math.sin(ry) * s * w * .4, .12, 3.4, .12, 'planks', { col: false });
  }

  buildPOIs() {
    const P = Object.fromEntries(POIS.map(p => [p.id, p])), at = (id, dx, dz) => [P[id].x + dx, P[id].z + dz];
    // Haat Bazaar: market street between pucca houses
    this.house(...at('haat', -27, -20), 11, 9, 'plaster'); this.house(...at('haat', 26, -22), 12, 9, 'blue'); this.house(...at('haat', -26, 24), 11, 9.5, 'pink'); this.house(...at('haat', 27, 22), 12, 9, 'green');
    for (let i = 0; i < 6; i++) { this.stall(...at('haat', -12 + i * 4.8, -7), 0, ['cloth1', 'cloth2', 'cloth3'][i % 3]); if (i !== 2) this.stall(...at('haat', -12 + i * 4.8, 7), 0, ['cloth3', 'cloth1', 'cloth2'][i % 3]); }
    this.hut(...at('haat', 0, 30), 8, 5.5, 'tin', 'rusttin'); this.hut(...at('haat', 0, -30), 8, 5.5, 'rusttin', 'tin');
    this.tube(P.haat.x + 40, 5, P.haat.z, .25, .25, 9, 'steel'); this.tube(P.haat.x + 40, 14, P.haat.z, 2.2, 2.2, 2.6, 'steel', { kind: 'metal' });
    this.sign(P.haat.bn, P.haat.x - 40, 8.4, P.haat.z, Math.PI / 2);
    for (const [x, z] of [[-6, 0], [6, 1], [17, 0], [-18, -1]]) { this.box(P.haat.x + x, 5.5, P.haat.z + z, 1.2, 1, 1.2, 'planks'); this.loot(P.haat.x + x + 1.6, 5, P.haat.z + z, .9); }

    // Launch Ghat: quay, sheds, containers and a river ferry
    const g = P.ghat; this.box(g.x, 1.6, g.z + 34, 74, 2, 22, 'concrete'); for (let i = -3; i < 4; i++) this.clear(g.x + i * 11, g.z + 34, 14);
    this.shed(g.x - 20, g.z + 6, 18, 11, 4.4, 'rusttin'); this.house(g.x + 22, g.z - 8, 11, 9, 'plaster');
    this.container(g.x + 6, g.z + 12, 'red', 0); this.container(g.x + 14, g.z + 20, 'teal', 1); this.container(g.x + 6, g.z + 12, 'yellow', 0, groundH(g.x + 6, g.z + 12) + 2.66, false); this.container(g.x - 2, g.z + 24, 'yellow', 0);
    this.ferry(g.x - 4, g.z + 52); this.sign(g.bn, g.x + 2, 5.8, g.z - 26, 0);
    for (let i = 0; i < 8; i++) this.tube(g.x - 32 + i * 9, 2.4, g.z + 44, .22, .22, .7, 'steel', { kind: 'metal' });

    // Itbhata: brick kiln with chimney and drying rows
    const k = P.kiln; this.tube(k.x, k.y, k.z, 2.3, 1.1, 32, 'brick', { seg: 18 });
    this.wall('x', k.z + 9, k.x - 18, k.x + 18, k.y, 2.4, 1.2, 'brick', [{ c: k.x - 10, w: 2, b: 0, t: 2.4 }, { c: k.x + 8, w: 2, b: 0, t: 2.4 }]); this.wall('x', k.z - 9, k.x - 18, k.x + 18, k.y, 2.4, 1.2, 'brick', [{ c: k.x, w: 2, b: 0, t: 2.4 }]);
    this.wall('z', k.x - 18, k.z - 9, k.z + 9, k.y, 2.4, 1.2, 'brick', [{ c: k.z, w: 2, b: 0, t: 2.4 }]); this.wall('z', k.x + 18, k.z - 9, k.z + 9, k.y, 2.4, 1.2, 'brick', [{ c: k.z, w: 2, b: 0, t: 2.4 }]);
    for (let i = 0; i < 14; i++) { const x = k.x - 30 + (i % 7) * 9.5, z = k.z + (i < 7 ? 20 : -21) + (i % 2) * 5; this.box(x, k.y + .75, z, 4.4, 1.5, 1.1, 'brick'); if (i % 3 === 0) this.loot(x, k.y, z + 1.4); }
    this.hut(k.x - 28, k.z + 2, 8, 5.5, 'brick', 'rusttin'); this.shed(k.x + 32, k.z - 2, 14, 9, 4, 'rusttin'); this.loot(k.x - 8, k.y, k.z + 4, 1.4); this.loot(k.x + 8, k.y, k.z - 4, 1.4); this.clear(k.x, k.z, 24); this.sign(k.bn, k.x + 30, k.y + 3.4, k.z + 30, Math.PI / 4);

    // Cha Bagan: bungalow and factory above tea rows
    const t = P.tea; this.house(t.x - 12, t.z + 4, 13, 10, 'plaster'); this.shed(t.x + 14, t.z - 6, 18, 11, 4.6, 'green'); this.hut(t.x + 4, t.z + 22, 7.5, 5.5, 'mudwall', 'thatch'); this.sign(t.bn, t.x - 24, t.y + 3.4, t.z + 16, .7);

    // Ship Yard: beached hulls
    const s = P.yard;
    for (const [ox, oz, L] of [[-8, -16, 26], [6, 16, 20]]) {
      const cx = s.x + ox, cz = s.z + oz; this.wall('x', cz - 4.5, cx - L / 2, cx + L / 2, s.y, 6, .3, 'rust', [{ c: cx - 4, w: 2.6, b: 0, t: 2.6 }]); this.wall('x', cz + 4.5, cx - L / 2, cx + L / 2, s.y, 6, .3, 'rust', [{ c: cx + 5, w: 2.6, b: 0, t: 2.6 }]);
      for (let i = 0; i < 5; i++) this.box(cx - L / 2 + 2 + i * (L - 4) / 4, s.y + 5.9, cz, .35, .35, 9, 'rust', { col: false });
      this.box(cx + L * .28, s.y + 3, cz, L * .4, .2, 9, 'rust'); this.stairs(cx - L * .1, cx + L * .08, cz - 3.9, cz - 2.2, s.y, s.y + 3.1, 'x', 'rust'); this.loot(cx + L * .3, s.y + 3.1, cz, 1.7); this.loot(cx - L * .3, s.y, cz, 1.2); this.loot(cx + L * .3, s.y, cz + 1); this.clear(cx, cz, L * .6);
    }
    this.shed(s.x - 30, s.z + 12, 12, 9, 4.2, 'tin'); this.container(s.x - 26, s.z - 12, 'red', 1); this.container(s.x + 14, s.z - 4, 'teal', 0); this.box(s.x + 22, s.y + 8, s.z - 26, 1, 16, 1, 'yellow'); this.box(s.x + 15, s.y + 16, s.z - 26, 17, .8, .8, 'yellow', { col: false }); this.sign(s.bn, s.x - 38, s.y + 3.6, s.z - 2, Math.PI / 2);

    // Shonagram: village homes, haystacks
    const v = P.gram; const H = [[-28, -20, 'mudwall', 'thatch'], [-10, -26, 'tin', 'rusttin'], [12, -24, 'mudwall', 'thatch'], [30, -14, 'tin', 'tin'], [-32, 6, 'tin', 'rusttin'], [-26, 28, 'mudwall', 'thatch'], [4, 28, 'rusttin', 'tin'], [28, 14, 'mudwall', 'thatch']];
    for (const [x, z, a, b] of H) this.hut(v.x + x, v.z + z, 8, 5.6, a, b);
    this.house(v.x - 2, v.z, 10.5, 9, 'pink'); for (const [x, z] of [[-18, -6], [18, 0], [-14, 16], [18, 28], [0, -14]]) { this.tube(v.x + x, v.y, v.z + z, 1.7, 1.9, 1.9, 'thatch', { kind: 'wood' }); const c = new THREE.ConeGeometry(2.2, 1.6, 14); this.push(c, 'thatch', new THREE.Matrix4().setPosition(v.x + x, v.y + 2.7, v.z + z)); this.clear(v.x + x, v.z + z, 2.6); }
    this.sign(v.bn, v.x + 42, v.y + 3.4, v.z - 6, Math.PI / 2);

    // Betar Tila: radio mast
    const m = P.tower; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.box(m.x + a * 1.1, m.y + 17, m.z + b * 1.1, .18, 34, .18, 'red', { kind: 'metal' });
    for (let i = 0; i < 16; i++) { const y = m.y + 1.5 + i * 2.1; this.box(m.x, y, m.z + 1.1, 2.9, .1, .1, i % 2 ? 'white' : 'red', { col: false, rot: [0, 0, i % 2 ? .7 : -.7] }); this.box(m.x + 1.1, y, m.z, .1, .1, 2.9, i % 2 ? 'white' : 'red', { col: false, rot: [i % 2 ? .7 : -.7, 0, 0] }); }
    this.hut(m.x - 9, m.z + 2, 7.5, 5.5, 'brick', 'tin'); this.loot(m.x + 5, m.y, m.z + 5, 1.8); this.loot(m.x + 3, m.y, m.z - 7, 1.4); this.box(m.x + 7, m.y + .6, m.z, 1, 1.2, 6, 'concrete');

    // Cyclone Shelter: raised concrete hall on pillars
    const c = P.shelter, cy = c.y, W = 24, D = 13;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) this.box(c.x - 11 + i * 5.5, cy + 1.6, c.z - 5.5 + j * 5.5, .6, 3.2, .6, 'concrete');
    const fy = cy + 3.4; this.box(c.x, fy - .1, c.z, W, .3, D, 'concrete'); fy; const Y = fy + .05, w2 = q => ({ c: q, w: 2, b: 1, t: 2.3 });
    this.wall('x', c.z + D / 2, c.x - W / 2, c.x + W / 2, Y, 3.2, .3, 'plaster', [w2(c.x - 8), w2(c.x - 3), { c: c.x + 4, w: 2, b: 0, t: 2.5 }, w2(c.x + 9)]); this.wall('x', c.z - D / 2, c.x - W / 2, c.x + W / 2, Y, 3.2, .3, 'plaster', [w2(c.x - 8), w2(c.x), w2(c.x + 8)]);
    this.wall('z', c.x - W / 2, c.z - D / 2, c.z + D / 2, Y, 3.2, .3, 'plaster', [{ c: c.z, w: 2, b: 0, t: 2.5 }]); this.wall('z', c.x + W / 2, c.z - D / 2, c.z + D / 2, Y, 3.2, .3, 'plaster', [w2(c.z)]); this.wall('z', c.x, c.z - D / 2, c.z + D / 2, Y, 3.2, .2, 'plaster', [{ c: c.z + 1, w: 2, b: 0, t: 2.5 }]);
    this.box(c.x, Y + 3.3, c.z, W + 1, .25, D + 1, 'concrete'); this.stairs(c.x - W / 2 - 9, c.x - W / 2 - 1.6, c.z - 1.3, c.z + 1.3, cy, Y, 'x'); this.box(c.x - W / 2 - .8, fy - .1, c.z, 1.7, .3, 2.6, 'concrete');
    this.stairs(c.x + 3, c.x + 5, c.z + D / 2 + 1.6, c.z + D / 2 + 9, Y, cy, 'z'); this.box(c.x + 4, fy - .1, c.z + D / 2 + .8, 2, .3, 1.7, 'concrete');
    for (const [x, z] of [[-9, -3], [-4, 3], [5, -3], [9, 3]]) this.loot(c.x + x, Y, c.z + z, 1.3); this.loot(c.x - 4, cy, c.z); this.loot(c.x + 6, cy, c.z + 2); this.clear(c.x, c.z, 22);
    this.hut(c.x + 26, c.z + 14, 8, 5.5, 'tin', 'rusttin'); this.hut(c.x - 24, c.z - 18, 8, 5.5, 'mudwall', 'thatch'); this.sign(c.bn, c.x - 14, cy + 3.4, c.z + 26, 0, 6);

    // Rice Mill
    const r = P.mill; this.shed(r.x, r.z, 20, 12, 5, 'brick'); for (let i = 0; i < 3; i++) this.tube(r.x - 14, r.y, r.z - 14 + i * 5.5, 2.2, 2.2, 6.5, 'steel', { kind: 'metal' }); this.house(r.x + 20, r.z + 14, 11, 9, 'green'); this.hut(r.x - 16, r.z + 18, 8, 5.5, 'tin', 'rusttin'); this.sign(r.bn, r.x + 4, r.y + 3.4, r.z - 24, 0);
    // Canal bridges
    for (const z of [22, 150, -40]) { const x = canalX(z), y0 = Math.max(groundH(x - 15, z), 2), y1 = Math.max(groundH(x + 15, z), 2), y = Math.max(y0, y1) + .3; this.box(x, y - .15, z, 18, .3, 4.4, 'concrete'); this.stairs(x - 17, x - 9, z - 2.2, z + 2.2, groundH(x - 17, z), y, 'x'); this.stairs(x + 9, x + 17, z - 2.2, z + 2.2, y, groundH(x + 17, z), 'x'); for (const s of [-1, 1]) this.box(x, y + .45, z + s * 2.1, 18, .9, .14, 'concrete'); this.clear(x, z, 14); }
    // Scattered homes along the roads
    for (const [x, z] of [[-90, 40], [-70, -50], [48, 82], [-85, 178], [150, -20], [-215, 40], [105, -90], [190, 120], [-20, -80], [-110, -110], [60, -130], [-200, -130]]) { if (groundH(x, z) < 1.5) continue; hash2(x, z) > .5 ? this.hut(x, z, 8, 5.6, 'tin', 'rusttin') : this.hut(x, z, 8, 5.6, 'mudwall', 'thatch'); }
  }
  ferry(cx, cz) {
    const L = 46, W = 9, y = .9; this.clear(cx, cz, 26);
    this.box(cx, y - 1, cz, L, 2.4, W, 'red'); for (let d = 0; d < 3; d++) {
      const Y = y + .2 + d * 2.9, l = L - 4 - d * 7; if (d) this.box(cx - (d ? 1.2 : 0), Y - .1, cz, l - 2.4, .2, W, 'white');
      for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) this.box(cx - l / 2 + i * l / 8, Y + 1.4, cz + s * (W / 2 - .15), .14, 2.8, .14, 'white', { col: false });
      for (const s of [-1, 1]) this.wall('x', cz + s * (W / 2 - .1), cx - l / 2, cx + l / 2, Y, 1, .1, d % 2 ? 'teal' : 'white', [{ c: cx - 2, w: 3, b: 0, t: 1 }]);
      if (d < 2) this.stairs(cx + l / 2 - 8, cx + l / 2 - 2.6, cz - 1, cz + 1, Y + 2.9, Y, 'x', 'white');
      this.box(cx - 6, Y + 1.2, cz, 8, 2.4, 3.4, 'white'); this.loot(cx + 3, Y, cz + 2.4, 1.3); this.loot(cx - 12, Y, cz - 2.6, 1.2);
    }
    this.box(cx - 1.2, y + 8.9, cz, L - 21, .16, W, 'white'); this.tube(cx - 12, y + 9, cz, .9, .8, 3, 'yellow', { kind: 'metal' });
    this.box(cx - 2, 1.6, cz - 6, 3, .16, 5, 'planks');
  }

  buildTerrain() {
    const g = new THREE.PlaneGeometry(HSIZE, HSIZE, HN, HN); g.rotateX(-Math.PI / 2); const p = g.attributes.position, w = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = HGT[i]; p.setY(i, h);
      const s = Math.hypot(groundH(x + 1.5, z) - groundH(x - 1.5, z), groundH(x, z + 1.5) - groundH(x, z - 1.5)) / 3;
      let mud = 1 - smooth(1.6, 4.2, roadDist(x, z) + (noise2(x * .3, z * .3) - .5) * 2); for (const q of POIS) mud = Math.max(mud, (1 - smooth(q.r * .55, q.r * .95, Math.hypot(x - q.x, z - q.z) + (noise2(x * .15, z * .15) - .5) * 14)) * .85);
      const sand = 1 - smooth(1.3, 2.5, h + (noise2(x * .1, z * .1) - .5) * 1.2), rock = smooth(.5, .85, s);
      w[i * 4 + 1] = mud * (1 - sand) * (1 - rock); w[i * 4 + 2] = sand; w[i * 4 + 3] = rock * (1 - sand); w[i * 4] = Math.max(0, 1 - mud - sand - rock);
    }
    g.setAttribute('splat', new THREE.BufferAttribute(w, 4)); g.computeVertexNormals();
    const T = this.tex, m = new THREE.MeshStandardMaterial({ roughness: .96, map: T.grass });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tG: { value: T.grass }, tD: { value: T.dry }, tM: { value: T.mud }, tS: { value: T.sand }, tR: { value: T.rock } });
      s.vertexShader = 'attribute vec4 splat; varying vec4 vS; varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS=splat; vP=position.xz;');
      s.fragmentShader = 'uniform sampler2D tG,tD,tM,tS,tR; varying vec4 vS; varying vec2 vP;\nfloat h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}\n' + s.fragmentShader.replace('#include <map_fragment>', `
        vec2 u=vP*.34; float big=n1(vP*.035), mid=n1(vP*.16);
        vec3 gr=mix(texture2D(tG,u).rgb,texture2D(tG,u*.21+.3).rgb,.45)*vec3(.80,.98,.56);
        vec3 dr=mix(texture2D(tD,u*.9).rgb,texture2D(tD,u*.2).rgb,.4)*vec3(.92,.95,.66);
        gr=mix(gr,dr,smoothstep(.45,.8,big*.7+mid*.35)); gr*=.72+.5*big;
        vec3 md=mix(texture2D(tM,u*.8).rgb,texture2D(tM,u*.17).rgb,.4)*vec3(1.05,.92,.78);
        vec3 sd=texture2D(tS,u*.7).rgb*vec3(1.02,.96,.84); vec3 rk=texture2D(tR,u*.45).rgb;
        vec4 q=vS+vec4(0.,(mid-.5)*.3*step(.02,vS.y),0.,0.); q=max(q,0.); q/=max(.001,q.x+q.y+q.z+q.w);
        diffuseColor.rgb=gr*q.x+md*q.y+sd*q.z+rk*q.w;`);
    };
    const t = this.terrain = new THREE.Mesh(g, m); t.receiveShadow = true; t.matrixAutoUpdate = false; this.scene.add(t);
    const n = T.water_n; n.repeat.set(90, 90);
    this.waterMat = new THREE.MeshStandardMaterial({ color: 0x2b5a52, roughness: .14, metalness: .1, normalMap: n, normalScale: new THREE.Vector2(.55, .55), transparent: true, opacity: .95, envMapIntensity: 1 });
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), this.waterMat); wm.position.y = WATER_Y; this.scene.add(wm);
  }

  // ---- vegetation
  leafTex(draw, size = 256) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
  leafMat(tex, sway, color = 0xffffff) {
    const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .42, side: THREE.DoubleSide, roughness: .85, color });
    m.onBeforeCompile = s => {
      s.uniforms.uT = this.time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip=vec3(instanceMatrix[3]); float k=${sway.toFixed(3)}*max(0.,position.y); transformed.x+=sin(uT*1.6+ip.x*.35+position.y)*k; transformed.z+=cos(uT*1.3+ip.z*.3+position.x)*k*.7;`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.0; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); // soft foliage shading on both sides
    }; return m;
  }
  instanced(geo, mat, list, shadow = true) {
    const cells = new Map(); for (const i of list) { const k = Math.floor(i.x / 120) + ',' + Math.floor(i.z / 120); (cells.get(k) || cells.set(k, []).get(k)).push(i); }
    const d = new THREE.Object3D(), c = new THREE.Color();
    for (const l of cells.values()) {
      const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((i, n) => { d.position.set(i.x, i.y, i.z); d.rotation.set(i.tilt || 0, i.r, 0); d.scale.set(i.s, i.sy || i.s, i.s); d.updateMatrix(); m.setMatrixAt(n, d.matrix); m.setColorAt(n, c.setHSL(0, 0, .72 + .28 * hash2(i.x * 9 | 0, i.z * 9 | 0))); });
      m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); this.scene.add(m);
    }
  }
  cards(list) { // list of {p, n, u: right, v: up, w, h, uv}
    const pos = [], nor = [], uv = [], idx = []; for (const q of list) { const b = pos.length / 3; for (const [a, c] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(q.p.x + q.u.x * a * q.w / 2 + q.v.x * c * q.h, q.p.y + q.u.y * a * q.w / 2 + q.v.y * c * q.h, q.p.z + q.u.z * a * q.w / 2 + q.v.z * c * q.h); nor.push(q.n.x, q.n.y, q.n.z); uv.push((a + 1) / 2, q.uv ? lerp(q.uv[0], q.uv[1], c) : c); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }
  buildPlants() {
    let sd = 7; const R = () => hash2(sd++, 4711);
    const cluster = this.leafTex((g, S) => { for (let i = 0; i < 230; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * S * .43, x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r; g.save(); g.translate(x, y); g.rotate(R() * 6.28); const l = 26 + R() * 26; g.fillStyle = `hsl(${74 + l * .45},${26 + R() * 14}%,${l * .98}%)`; g.beginPath(); g.ellipse(0, 0, 13, 5, 0, 0, 7); g.fill(); g.restore(); } });
    const frond = this.leafTex((g, S) => { g.strokeStyle = '#7d8a3c'; g.lineWidth = 5; g.beginPath(); g.moveTo(S / 2, S); g.lineTo(S / 2, 0); g.stroke(); for (let i = 0; i < 46; i++) { const y = S - i * S / 46, L = S * .47 * Math.sin(Math.min(1, (i + 6) / 18) * 1.57) * (1 - Math.pow(i / 46, 4)); for (const s of [-1, 1]) { g.strokeStyle = `hsl(${70 + R() * 16},34%,${20 + R() * 14}%)`; g.lineWidth = 4.4; g.beginPath(); g.moveTo(S / 2, y); g.quadraticCurveTo(S / 2 + s * L * .6, y - 14, S / 2 + s * L, y + 8); g.stroke(); } } });
    const banana = this.leafTex((g, S) => { g.fillStyle = '#56762f'; g.beginPath(); g.ellipse(S / 2, S / 2, S * .3, S * .49, 0, 0, 7); g.fill(); for (let i = 0; i < 40; i++) { g.strokeStyle = i % 2 ? '#6f9b40' : '#4c7429'; g.lineWidth = 3; g.beginPath(); g.moveTo(S / 2, i * 6.4); g.lineTo(S / 2 + (i % 2 ? 1 : -1) * S * .33, i * 6.4 - 16); g.stroke(); } g.strokeStyle = '#a9bd68'; g.lineWidth = 6; g.beginPath(); g.moveTo(S / 2, S); g.lineTo(S / 2, 4); g.stroke(); });
    const blades = this.leafTex((g, S) => { for (let i = 0; i < 46; i++) { const x = S * (.08 + R() * .84), h = S * (.45 + R() * .5), b = (R() - .5) * 60; g.fillStyle = `hsl(${68 + R() * 22},${34 + R() * 16}%,${28 + R() * 20}%)`; g.beginPath(); g.moveTo(x - 4, S); g.quadraticCurveTo(x + b * .3, S - h * .6, x + b, S - h); g.quadraticCurveTo(x + b * .3 + 6, S - h * .5, x + 5, S); g.fill(); } }, 256);
    // broadleaf tree
    const cards = []; for (let i = 0; i < 34; i++) { const a = R() * 6.28, e = R() * 2 - .75, r = 1.1 + R() * 1.3, n = V3(Math.cos(a) * Math.sqrt(Math.max(.05, 1 - e * e * .6)), e * .75, Math.sin(a) * Math.sqrt(Math.max(.05, 1 - e * e * .6))).normalize(); const u = V3(R() - .5, (R() - .5) * .5, R() - .5).normalize(), v = V3().crossVectors(n, u).normalize(), h = 2.5 + R() * .8; cards.push({ p: V3(n.x * r, 5.4 + n.y * r * 1.1, n.z * r).addScaledVector(v, -h / 2), n: V3(n.x, n.y + .55, n.z).normalize(), u, v, w: h, h }); }
    const crown = this.cards(cards), limbs = [new THREE.CylinderGeometry(.17, .34, 4.4, 8).translate(0, 2.1, 0)]; for (let i = 0; i < 4; i++) limbs.push(new THREE.CylinderGeometry(.05, .13, 2.4, 5).translate(0, 1.2, 0).rotateZ(.75).rotateY(i * 1.6).translate(0, 3.5, 0)); const trunk = THREE.mergeGeometries(limbs);
    // coconut palm: bent trunk, arching fronds
    const pt = new THREE.CylinderGeometry(.13, .23, 8.4, 7, 7).translate(0, 4.2, 0), pp = pt.attributes.position; const bend = y => .018 * y * y; for (let i = 0; i < pp.count; i++) pp.setX(i, pp.getX(i) + bend(pp.getY(i))); pt.computeVertexNormals();
    const fr = []; for (let i = 0; i < 13; i++) { const a = i * 2.4, up = .25 + (i % 4) * .22, dir = V3(Math.cos(a), 0, Math.sin(a)), u = V3(-dir.z, 0, dir.x); let q = V3(bend(8.4), 8.35, 0), el = up; for (let s = 0; s < 4; s++) { const v = dir.clone().multiplyScalar(Math.cos(el)).add(V3(0, Math.sin(el), 0)); fr.push({ p: q.clone(), n: V3(dir.x * .3, 1, dir.z * .3).normalize(), u, v, w: 1.7, h: .95, uv: [s / 4, (s + 1) / 4] }); q = q.clone().addScaledVector(v, .95); el -= .42; } } const palm = this.cards(fr);
    const bn = []; for (let i = 0; i < 8; i++) { const a = i * 2.4, dir = V3(Math.cos(a), 0, Math.sin(a)), u = V3(-dir.z, 0, dir.x); let q = V3(0, 1.7, 0), el = 1.15 - (i % 3) * .2; for (let s = 0; s < 3; s++) { const v = dir.clone().multiplyScalar(Math.cos(el)).add(V3(0, Math.sin(el), 0)); bn.push({ p: q.clone(), n: V3(dir.x * .4, 1, dir.z * .4).normalize(), u, v, w: 1, h: .75, uv: [s / 3, (s + 1) / 3] }); q = q.clone().addScaledVector(v, .75); el -= .62; } } const ban = this.cards(bn);
    const free = (x, z, r = 0) => { for (const k of this.keepOut) if (Math.hypot(x - k[0], z - k[1]) < k[2] + r) return false; return true; };
    const A = [], B = [], C = [], T = [], K = [];
    for (let i = 0; i < 9000 && A.length + B.length < 760; i++) {
      const x = (R() - .5) * 640, z = (R() - .5) * 640, h = groundH(x, z); if (h < 1.7 || !free(x, z, 1.5) || roadDist(x, z) < 4.5) continue;
      let poi = false; for (const p of POIS) if (Math.hypot(x - p.x, z - p.z) < p.r) poi = true; if (fbm(x * .014 + 40, z * .014) < (poi ? .62 : .44)) continue;
      const s = .8 + R() * .65; if (h < 3.4 || R() < .25) { B.push({ x, y: h - .15, z, r: R() * 6.28, s: s * .95 }); Col.cyl(x, z, .24, h - 1, h + 7.5 * s, 'wood'); } else { A.push({ x, y: h - .15, z, r: R() * 6.28, s }); Col.cyl(x, z, .32 * s, h - 1, h + 4 * s, 'wood'); }
    }
    for (let i = 0; i < 2500 && C.length < 150; i++) { const p = POIS[[5, 0, 8, 1][i % 4]], x = p.x + (R() - .5) * 120, z = p.z + (R() - .5) * 120, h = groundH(x, z); if (h > 1.8 && free(x, z, .4) && roadDist(x, z) > 3) C.push({ x, y: h, z, r: R() * 6.28, s: .85 + R() * .6 }); }
    const tp = POIS[3]; for (let r = 0; r < 22; r++) for (let c = 0; c < 60; c++) { const x = tp.x - 62 + c * 2.05 + R() * .2, z = tp.z - 60 + r * 5.6, h = groundH(x, z); if (h > 5 && free(x, z, .6) && roadDist(x, z) > 3 && Math.hypot(x - tp.x, z - tp.z) > 24) T.push({ x, y: h - .1, z, r: R() * 6.28, s: 1, sy: .92 + R() * .2 }); }
    for (let i = 0; i < 1400 && K.length < 120; i++) { const x = (R() - .5) * 600, z = (R() - .5) * 600, h = groundH(x, z); if (h < 1.4 || !free(x, z, 2) || roadDist(x, z) < 5) continue; const s = .7 + R() * 1.3; K.push({ x, y: h + s * .15, z, r: R() * 6.28, s, sy: s * (.7 + R() * .5), tilt: R() * .4 }); Col.box(x - s * .72, h - 1, z - s * .72, x + s * .72, h + s * .8, z + s * .72, 'stone'); }
    const M = this.mats; this.instanced(trunk, M.bark, A); this.instanced(crown, this.leafMat(cluster, .012), A); this.instanced(pt, M.bark, B); this.instanced(palm, this.leafMat(frond, .012), B); this.instanced(ban, this.leafMat(banana, .03), C); this.instanced(new THREE.CylinderGeometry(.1, .15, 1.8, 7).translate(0, .9, 0), M.bark, C);
    const bush = new THREE.IcosahedronGeometry(1.05, 2).scale(1, .8, .8).translate(0, .45, 0), bp = bush.attributes.position; for (let i = 0; i < bp.count; i++) { const f = .9 + hash2(bp.getX(i) * 40 | 0, bp.getZ(i) * 40 + bp.getY(i) * 90 | 0) * .2; bp.setXYZ(i, bp.getX(i) * f, bp.getY(i) * f, bp.getZ(i) * f); } bush.computeVertexNormals(); this.instanced(bush, new THREE.MeshStandardMaterial({ map: this.tex.grass, color: 0x9fbe6a, roughness: .9 }), T);
    const rk = new THREE.IcosahedronGeometry(1, 3), rp = rk.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), f = .72 + noise2(x * 1.7 + 9, y * 1.7 + z * 2.3 + 20) * .5; rp.setXYZ(i, x * f, y * f, z * f); } rk.computeVertexNormals(); this.instanced(rk, M.rock, K);
    // grass that follows the camera
    const gc = []; for (let i = 0; i < 3; i++) { const a = i * 1.05; gc.push({ p: V3(), n: V3(0, 1, 0), u: V3(Math.cos(a), 0, Math.sin(a)), v: V3(0, 1, 0), w: 1.05, h: .62 }); }
    this.GN = 62; this.grass = new THREE.InstancedMesh(this.cards(gc), this.leafMat(blades, .1, 0xc4bf8e), this.GN * this.GN); this.grass.frustumCulled = false; this.grass.receiveShadow = true; this.scene.add(this.grass); this.gx = 1e9;
    this.free = free;
  }
  updateGrass(x, z) {
    const st = 1.25, N = this.GN, cx = Math.round(x / st), cz = Math.round(z / st); if (Math.abs(cx - this.gx) < 4 && Math.abs(cz - this.gz) < 4) return; this.gx = cx; this.gz = cz;
    const d = this._gd || (this._gd = new THREE.Object3D()); let n = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const ix = cx + i - N / 2, iz = cz + j - N / 2, a = hash2(ix, iz), b = hash2(ix + 999, iz), px = (ix + a) * st, pz = (iz + b) * st, h = groundH(px, pz); if (h < 1.9) continue;
      const gi = (Math.round((pz / HSIZE + .5) * HN)) * (HN + 1) + Math.round((px / HSIZE + .5) * HN), w = this.terrain.geometry.attributes.splat.array[gi * 4]; if (w < .55) continue;
      if (Math.hypot(ix - cx, iz - cz) > N / 2) continue; let ok = true; const l = Col.at(px, pz); if (l) for (const o of l) if (o.t === 0 && px > o.x0 && px < o.x1 && pz > o.z0 && pz < o.z1 && o.y0 < h + .5) { ok = false; break; } if (!ok) continue;
      d.position.set(px, h - .04, pz); d.rotation.y = a * 6.28; const s = .6 + b * .7; d.scale.set(s, s * (.6 + a * .7), s); d.updateMatrix(); this.grass.setMatrixAt(n++, d.matrix);
    }
    this.grass.count = n; this.grass.instanceMatrix.needsUpdate = true;
  }

  buildSky() {
    this.sunDir = V3(.62, .52, .42).normalize();
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { s: { value: this.sunDir } }, vertexShader: 'varying vec3 d; void main(){d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `
      varying vec3 d; uniform vec3 s; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);} float fb(vec2 p){float a=.5,v=0.;for(int i=0;i<6;i++){v+=a*n(p);p=p*2.03+7.;a*=.5;}return v;}
      void main(){vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(vec3(.74,.76,.70),vec3(.10,.30,.62),pow(y,.42)); float sd=max(dot(v,s),0.); c+=vec3(1.,.72,.40)*(pow(sd,6.)*.22+pow(sd,60.)*.5); vec2 q=v.xz/(y+.14)*1.15; float cl=smoothstep(.50,.78,fb(q)); float sh=fb(q+s.xz*.18); vec3 cc=mix(vec3(1.18,1.12,1.0),vec3(.52,.56,.62),smoothstep(.3,.8,sh)); c=mix(c,cc,cl*smoothstep(.02,.22,v.y)*.88); c+=vec3(9.,7.6,5.4)*smoothstep(.99955,.9998,sd); if(v.y<0.)c=vec3(.74,.76,.70); gl_FragColor=vec4(c,1.);}` });
    const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 40, 24), m));
    const rt = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType }); new THREE.CubeCamera(.1, 50, rt).update(this.renderer, sc); this.scene.background = rt.texture;
    const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(sc).texture; this.scene.environmentIntensity = .62; this.scene.fog = new THREE.Fog(new THREE.Color().setRGB(.74, .76, .70), 120, 760);
    const sun = this.sun = new THREE.DirectionalLight(0xffe2b4, 3.3); sun.castShadow = true; const c = sun.shadow.camera; c.left = c.bottom = -58; c.right = c.top = 58; c.near = 10; c.far = 320; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; this.scene.add(sun, sun.target);
    this.scene.add(new THREE.HemisphereLight(0xcfe0ee, 0x5d5a3c, .55));
  }
  flush() {
    for (const [k, l] of this.batches) { const g = THREE.mergeGeometries(l); const m = new THREE.Mesh(g, this.mats[k.split('|')[0]]); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.scene.add(m); } this.batches.clear();
  }
  build() { this.buildSky(); this.buildTerrain(); this.buildPOIs(); this.flush(); this.buildPlants(); }
  update(dt, focus) {
    this.time.value += dt; const n = this.tex.water_n; n.offset.x += dt * .012; n.offset.y += dt * .008; this.updateGrass(focus.x, focus.z);
    const s = 116 / 2048 * 8, fx = Math.round(focus.x / s) * s, fz = Math.round(focus.z / s) * s; this.sun.target.position.set(fx, focus.y, fz); this.sun.position.set(fx, focus.y, fz).addScaledVector(this.sunDir, 150);
  }
}
