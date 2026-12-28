'use strict';
// World: collision, static geometry batches, terrain tiles, vegetation, sky and water. Places are built in places.js.
// ---------------------------------------------------------------- collision
const Col = {
  cell: 12, grid: new Map(), stamp: 0, walls: [], movers: [], skip: null, // movers = boxes that follow the rides, skip = one of them to look through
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
  // box turned by yaw around its centre
  obox(x, z, yaw, hx, hz, y0, y1, kind) { const c = Math.cos(yaw), s = Math.sin(yaw), X = Math.abs(hx * c) + Math.abs(hz * s), Z = Math.abs(hx * s) + Math.abs(hz * c), o = { t: 3, x, z, ca: c, sa: s, hx, hz, y0, y1, kind }; // `s` is taken by the ray stamp
    this._add(o, x - X - .5, x + X + .5, z - Z - .5, z + Z + .5); return o; },
  at(x, z) { const c = this.cell; return this.grid.get(this._k(Math.floor(x / c), Math.floor(z / c))); },

  ground(x, z, feet) {
    let y = Math.max(-1.05, groundH(x, z)); const l = this.at(x, z);
    if (l) for (const o of l) {
      if (o.t === 0) { if (x > o.x0 - .15 && x < o.x1 + .15 && z > o.z0 - .15 && z < o.z1 + .15 && o.y1 <= feet + .5 && o.y1 > y) y = o.y1; }
      else if (o.t === 2 && x > o.x0 - .1 && x < o.x1 + .1 && z > o.z0 - .2 && z < o.z1 + .2) {
        const t = o.axis === 'x' ? (x - o.x0) / (o.x1 - o.x0) : (z - o.z0) / (o.z1 - o.z0), ry = lerp(o.ya, o.yb, clamp(t, 0, 1));
        if (ry <= feet + .8 && ry > y) y = ry;
      } else if (o.t === 3 && o.y1 <= feet + .5 && o.y1 > y) { const a = x - o.x, b = z - o.z; if (Math.abs(a * o.ca - b * o.sa) < o.hx + .15 && Math.abs(a * o.sa + b * o.ca) < o.hz + .15) y = o.y1; }
    }
    for (const o of this.movers) { if (o.y1 > feet + .5 || o.y1 <= y) continue; const a = x - o.x, b = z - o.z; if (a * a + b * b < o.R && Math.abs(a * o.ca - b * o.sa) < o.hx + .1 && Math.abs(a * o.sa + b * o.ca) < o.hz + .1) y = o.y1; }
    return y;
  },
  ceiling(x, z, feet, h) {
    let y = 999; const l = this.at(x, z);
    if (l) for (const o of l) if (o.t === 0 && x > o.x0 - .1 && x < o.x1 + .1 && z > o.z0 - .1 && z < o.z1 + .1 && o.y0 >= feet + h * .6 && o.y0 < y) y = o.y0;
    return y;
  },
  // would a body of radius r and height h fit here without touching a wall?
  free(x, y, z, r, h) { const q = this.fq || (this.fq = { x: 0, y: 0, z: 0 }); q.x = x; q.y = y; q.z = z; this.resolve(q, r, h); return Math.abs(q.x - x) + Math.abs(q.z - z) < .02; },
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
        } else if (o.t === 3 && o.y1 > lo && o.y0 < hi) {
          const dx = p.x - o.x, dz = p.z - o.z; let u = dx * o.ca - dz * o.sa, v = dx * o.sa + dz * o.ca; const cu = clamp(u, -o.hx, o.hx), cv = clamp(v, -o.hz, o.hz), eu = u - cu, ev = v - cv, d = Math.hypot(eu, ev); if (d >= r) continue;
          if (d > 1e-5) { u = cu + eu / d * r; v = cv + ev / d * r; } else if (o.hx - Math.abs(u) < o.hz - Math.abs(v)) u = (u < 0 ? -1 : 1) * (o.hx + r); else v = (v < 0 ? -1 : 1) * (o.hz + r);
          p.x = o.x + u * o.ca + v * o.sa; p.z = o.z - u * o.sa + v * o.ca;
        }
      }
    }
    for (const o of this.movers) {
      const dx = p.x - o.x, dz = p.z - o.z; if (dx * dx + dz * dz > o.R + 1 || o.y1 <= lo || o.y0 >= hi) continue; let u = dx * o.ca - dz * o.sa, v = dx * o.sa + dz * o.ca; const cu = clamp(u, -o.hx, o.hx), cv = clamp(v, -o.hz, o.hz), eu = u - cu, ev = v - cv, d = Math.hypot(eu, ev); if (d >= r) continue;
      if (d > 1e-5) { u = cu + eu / d * r; v = cv + ev / d * r; } else if (o.hx - Math.abs(u) < o.hz - Math.abs(v)) u = (u < 0 ? -1 : 1) * (o.hx + r); else v = (v < 0 ? -1 : 1) * (o.hz + r); p.x = o.x + u * o.ca + v * o.sa; p.z = o.z - u * o.sa + v * o.ca;
    }
    for (const w of this.walls) {
      if (p.y > w.y + 2.1 || hi < w.y) continue;
      const dx = p.x - w.x, dz = p.z - w.z; if (dx * dx + dz * dz > 9) continue;
      let u = dx * w.c - dz * w.s, v = dx * w.s + dz * w.c; const cu = clamp(u, -w.hw, w.hw), cv = clamp(v, -.1, .1);
      const eu = u - cu, ev = v - cv, d = Math.hypot(eu, ev); if (d >= r) continue;
      if (d > 1e-5) { u = cu + eu / d * r; v = cv + ev / d * r; } else v = v >= 0 ? .1 + r : -.1 - r;
      p.x = w.x + u * w.c + v * w.s; p.z = w.z - u * w.s + v * w.c;
    }
    p.x = clamp(p.x, -EDGE, EDGE); p.z = clamp(p.z, -EDGE, EDGE);
  },
  hit: { dist: 0, kind: '', wall: null, ride: null, o: null, x: 0, y: 0, z: 0 },
  // Nearest solid along a ray. Returns the shared hit object, or null.
  ray(ox, oy, oz, dx, dy, dz, max, walls = true) {
    let best = max, kind = null, wall = null, ride = null, obj = null; const st = ++this.stamp, c = this.cell;
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    let cx = Math.floor(ox / c), cz = Math.floor(oz / c); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    let tx = ((cx + (dx > 0 ? 1 : 0)) * c - ox) * ix, tz = ((cz + (dz > 0 ? 1 : 0)) * c - oz) * iz; const ddx = Math.abs(c * ix), ddz = Math.abs(c * iz);
    for (let t = 0, n = 0; t < best && n < 160; n++) {
      const l = this.grid.get(this._k(cx, cz));
      if (l) for (const o of l) {
        if (o.s === st) continue; o.s = st;
        if (o.t === 0) {
          const a = (o.x0 - ox) * ix, b = (o.x1 - ox) * ix, e = (o.y0 - oy) * iy, f = (o.y1 - oy) * iy, g = (o.z0 - oz) * iz, h = (o.z1 - oz) * iz;
          const n0 = Math.max(Math.min(a, b), Math.min(e, f), Math.min(g, h)), n1 = Math.min(Math.max(a, b), Math.max(e, f), Math.max(g, h));
          if (n0 <= n1 && n0 >= 0 && n0 < best) { best = n0; kind = o.kind; obj = o; }
        } else if (o.t === 1) {
          const x = ox - o.x, z = oz - o.z, A = dx * dx + dz * dz; if (A < 1e-8) continue;
          const B = x * dx + z * dz, D = B * B - A * (x * x + z * z - o.r * o.r); if (D < 0) continue;
          const q = (-B - Math.sqrt(D)) / A, y = oy + dy * q; if (q >= 0 && q < best && y >= o.y0 && y <= o.y1) { best = q; kind = o.kind; obj = o; }
        } else if (o.t === 3) {
          const rx = ox - o.x, rz = oz - o.z, u = rx * o.ca - rz * o.sa, v = rx * o.sa + rz * o.ca, iu = 1 / ((dx * o.ca - dz * o.sa) || 1e-9), iv = 1 / ((dx * o.sa + dz * o.ca) || 1e-9), a = (-o.hx - u) * iu, b = (o.hx - u) * iu, e = (o.y0 - oy) * iy, f = (o.y1 - oy) * iy, g = (-o.hz - v) * iv, h = (o.hz - v) * iv;
          const n0 = Math.max(Math.min(a, b), Math.min(e, f), Math.min(g, h)), n1 = Math.min(Math.max(a, b), Math.max(e, f), Math.max(g, h)); if (n0 <= n1 && n0 >= 0 && n0 < best) { best = n0; kind = o.kind; obj = o; }
        }
      }
      if (tx < tz) { t = tx; tx += ddx; cx += sx; } else { t = tz; tz += ddz; cz += sz; }
    }
    if (walls) for (const w of this.walls) {
      const rx = ox - w.x, rz = oz - w.z, u = rx * w.c - rz * w.s, v = rx * w.s + rz * w.c, du = dx * w.c - dz * w.s, dv = dx * w.s + dz * w.c;
      if (Math.abs(dv) < 1e-6) continue;
      const q = -v / dv; if (q < 0 || q >= best) continue;
      const y = oy + dy * q; if (Math.abs(u + du * q) < w.hw && y > w.y - .3 && y < w.y + 2.1) { best = q; kind = 'tin'; wall = w.own; obj = w; }
    }
    if (walls) for (const o of this.movers) {
      if (o === this.skip) continue; const rx = ox - o.x, rz = oz - o.z, m = -(rx * dx + rz * dz); if (m < -3 || m - 3 > best) continue; const px = rx + dx * m, pz = rz + dz * m; if (px * px + pz * pz > o.R * 1.2 && Math.abs(dy) < .8) continue;
      const u = rx * o.ca - rz * o.sa, v = rx * o.sa + rz * o.ca, iu = 1 / ((dx * o.ca - dz * o.sa) || 1e-9), iv = 1 / ((dx * o.sa + dz * o.ca) || 1e-9), a = (-o.hx - u) * iu, b = (o.hx - u) * iu, e = (o.y0 - oy) * iy, f = (o.yr - oy) * iy, g = (-o.hz - v) * iv, h = (o.hz - v) * iv;
      const n0 = Math.max(Math.min(a, b), Math.min(e, f), Math.min(g, h)), n1 = Math.min(Math.max(a, b), Math.max(e, f), Math.max(g, h)); if (n0 <= n1 && n0 >= 0 && n0 < best) { best = n0; kind = o.kind; wall = null; ride = o.v; obj = o; }
    }
    if (oy + dy * best < 75 || oy < 75) {
      const st2 = best > 60 ? 3 : 1.5; let prev = 0;
      for (let t = st2; ; t += st2) {
        const e = Math.min(t, best);
        if (oy + dy * e < groundH(ox + dx * e, oz + dz * e)) {
          let lo = prev, hi = e; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (oy + dy * m < groundH(ox + dx * m, oz + dz * m)) hi = m; else lo = m; }
          best = hi; kind = 'dirt'; wall = ride = obj = null; break;
        }
        if (e >= best) break; prev = e;
      }
    }
    if (!kind) return null;
    const h = this.hit; h.dist = best; h.kind = kind; h.wall = wall; h.ride = ride; h.o = obj; h.x = ox + dx * best; h.y = oy + dy * best; h.z = oz + dz * best; return h;
  },
  // which way the surface faces where a ray ended; d = direction of the ray
  norm(h, d, n) {
    const o = h.o; if (!o) { const e = .35; return n.set(groundH(h.x - e, h.z) - groundH(h.x + e, h.z), 2 * e, groundH(h.x, h.z - e) - groundH(h.x, h.z + e)).normalize(); }
    if (o.t === undefined) { n.set(o.s, 0, o.c); } else if (o.t === 1) { n.set(h.x - o.x, 0, h.z - o.z).normalize(); } else {
      const u = o.t === 3 ? (h.x - o.x) * o.ca - (h.z - o.z) * o.sa : h.x - (o.x0 + o.x1) / 2, v = o.t === 3 ? (h.x - o.x) * o.sa + (h.z - o.z) * o.ca : h.z - (o.z0 + o.z1) / 2, X = o.t === 3 ? o.hx : (o.x1 - o.x0) / 2, Z = o.t === 3 ? o.hz : (o.z1 - o.z0) / 2, a = X - Math.abs(u), b = Z - Math.abs(v), c = Math.min(Math.abs(h.y - o.y0), Math.abs(h.y - o.y1));
      if (c <= a && c <= b) n.set(0, h.y - o.y0 < o.y1 - h.y ? -1 : 1, 0); else { const p = a < b ? Math.sign(u) : 0, q = a < b ? 0 : Math.sign(v); o.t === 3 ? n.set(p * o.ca + q * o.sa, 0, -p * o.sa + q * o.ca) : n.set(p, 0, q); }
    } if (n.dot(d) > 0) n.negate(); return n;
  },
  sees(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
    return d < .3 || !this.ray(ax, ay, az, dx / d, dy / d, dz / d, d - .3);
  },
};

// ---------------------------------------------------------------- world building
const FACES = [[1, 0, 0, 0, 0, -1, 0, 1, 0], [-1, 0, 0, 0, 0, 1, 0, 1, 0], [0, 1, 0, 1, 0, 0, 0, 0, -1], [0, -1, 0, 1, 0, 0, 0, 0, 1], [0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, -1, -1, 0, 0, 0, 1, 0]];
class World {
  constructor(scene, renderer) { this.scene = scene; this.renderer = renderer; this.batches = new Map(); this.anchors = []; this.parks = []; this.keepOut = []; this.zips = []; this.cells = []; this.time = { value: 0 }; this.F = null; this.mc = new Map(); this.visT = 0; buildMap(); }
  async loadTextures() {
    const loader = new THREE.TextureLoader(); this.tex = {}; await Load.world(); const ASSETS = Load.D.assets; Load.D.assets = null;
    await Promise.all(Object.entries(ASSETS.tex).map(async ([k, url]) => {
      const t = await loader.loadAsync(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      if (!k.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace; this.tex[k] = t;
    })); this.pic = {}; await Promise.all(Object.keys(ASSETS.pic).map(async k => { const t = this.pic[k] = await loader.loadAsync(ASSETS.pic[k]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; }));
    const T = this.tex, M = (map, o = {}) => Worn.matte({ map: T[map], normalMap: T[map + '_n'] || null, ...o });
    this.mats = {
      // take a colour after a colon, for example 'paint:#d98a72'
      paint: M('plaster', { vertexColors: true, color: new THREE.Color(2.7, 2.85, 3.3) }), trim: Worn.matte({ vertexColors: true }), mpaint: M('tin', { vertexColors: true, color: new THREE.Color(2.5, 2.5, 2.5) }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      brick: M('brick', { color: new THREE.Color(.42, .56, .66) }), plaster: M('plaster', { color: new THREE.Color(1.95, 1.9, 1.75) }), tin: M('tin', { color: 0xa9aaa4 }), rusttin: M('rusttin'),
      planks: M('planks', { color: new THREE.Color(1.15, 1.5, 1.9) }), concrete: M('concrete', { color: new THREE.Color(.74, .76, .78) }), roof: M('roof'), thatch: M('thatch', { color: 0xe6cfa0 }), mudwall: M('clay', { color: new THREE.Color(1.15, 1.1, 1.2) }),
      rust: M('rust'), steel: M('bluemetal'), bark: M('bark'), palm: M('palm'), rock: M('rock'),
    };
    this.mats.slat = Worn.matte({ map: this.slatTex(), vertexColors: true }); this.mats.bill = Worn.matte({ map: this.billTex(), alphaTest: .5, color: 0xc4bba6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); this.weeds = [];
    const old = { slat: { fade: .4, streak: .4, peel: .74 }, bill: { fade: .3, streak: .8 }, paint: { fade: .42, streak: 1, base: .7, moss: .55, peel: .715, brick: 1 }, plaster: { fade: .3, streak: 1, base: .7, moss: .5, peel: .71, brick: 1 }, trim: { fade: .4, streak: .7, base: .4, peel: .75 }, mpaint: { fade: .3, streak: .6, base: .6, rust: .66 }, brick: { streak: .7, base: .6, moss: .8 }, tin: { streak: .6, base: .6, rust: .64 }, rusttin: { streak: .5, base: .4, rust: .6 }, planks: { fade: .5, streak: .6, base: .5, moss: .4 }, concrete: { streak: .95, base: .5, moss: .5 }, roof: { fade: .25, moss: .85 }, thatch: { fade: .4, moss: .6 }, mudwall: { streak: .6, base: .4, moss: .4 }, rust: { streak: .5 }, steel: { fade: .3, streak: .7, base: .5, rust: .66 }, rock: { moss: .9 } };
    for (const k in old) Worn.wall(this.mats[k], k, old[k], T);
    this.tile = { mpaint: 2, brick: 2.4, tin: 2.2, rusttin: 2.6, planks: 2, concrete: 4, roof: 2.5, thatch: 2, rust: 4, rock: 4, steel: 3, slat: .5 };
  }

  // ---- local frames: build around (0,0) and place it at x,z turned by q quarter turns. The front of a building is +z.
  at(x, z, q, fn, y) { const o = this.F, a = q * Math.PI / 2; if (y === undefined) y = groundH(x, z); this.F = { x, z, y, q, c: Math.round(Math.cos(a)), s: Math.round(Math.sin(a)), m: new THREE.Matrix4().makeRotationY(a).setPosition(x, 0, z) }; fn(y); this.F = o; }
  w(x, z) { const F = this.F; return F ? [F.x + x * F.c + z * F.s, F.z - x * F.s + z * F.c] : [x, z]; }
  mat(s) { let r = this.mc.get(s); if (!r) { const [base, c] = s.split(':'), k = new THREE.Color(c || '#fff'), l = (k.r * .3 + k.g * .59 + k.b * .11) * 1.02; if (base !== 'glow') { k.r = lerp(k.r, l * 1.04, .34); k.g = lerp(k.g, l, .34); k.b = lerp(k.b, l * .9, .34); k.multiplyScalar(.86); } this.mc.set(s, r = { base, c: [k.r, k.g, k.b], tint: !!this.mats[base].vertexColors }); } return r; }
  // ---- batching: static geometry is merged by material and 180 m area; detail batches are hidden when far away
  batch(mat, x, z, detail) { const k = `${mat.base}|${Math.round(x / 180)}|${Math.round(z / 180)}|${detail ? 1 : 0}`; let b = this.batches.get(k); if (!b) this.batches.set(k, b = { mat: mat.base, detail, tint: mat.tint, x: Math.round(x / 180) * 180, z: Math.round(z / 180) * 180, p: [], n: [], u: [], c: [], w: [], i: [] }); return b; }
  push(geo, mat, m4, detail) {
    const M = this.mat(mat), m = (this.F ? this.F.m.clone() : new THREE.Matrix4()); if (m4) m.multiply(m4); const g = geo.clone().applyMatrix4(m), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; g.computeBoundingBox(); const bb = g.boundingBox, b = this.batch(M, (bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2, detail), o = b.p.length / 3, Y = this.F ? this.F.y : groundH((bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2);
    for (let i = 0; i < p.count; i++) { b.p.push(p.getX(i), p.getY(i), p.getZ(i)); b.n.push(n.getX(i), n.getY(i), n.getZ(i)); b.u.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); b.w.push(5 - p.getY(i) + Y, 3 - (Math.abs(n.getY(i)) > .7 ? 3 : bb.max.y - p.getY(i))); if (M.tint) b.c.push(...M.c); } if (g.index) for (const i of g.index.array) b.i.push(o + i); else for (let i = 0; i < p.count; i++) b.i.push(o + i);
  }
  box(cx, cy, cz, sx, sy, sz, mat, o = {}) {
    const M = this.mat(mat), F = this.F, m = this._m || (this._m = new THREE.Matrix4()); if (o.rot) m.makeRotationFromEuler(new THREE.Euler(...o.rot)); else m.identity(); m.setPosition(cx, cy, cz); if (F) m.premultiply(F.m);
    const e = m.elements, t = this.tile[M.base] || 3, b = this.batch(M, e[12], e[14], o.detail), gy = F ? F.y : groundH(e[12], e[14]), hx = sx / 2, hy = sy / 2, hz = sz / 2;
    for (const f of FACES) {
      const k = b.p.length / 3, nx = f[0], ny = f[1], nz = f[2], du = Math.abs(f[3]) * sx + Math.abs(f[5]) * sz, dv = Math.abs(f[7]) * sy + Math.abs(f[8]) * sz, wx = e[0] * nx + e[4] * ny + e[8] * nz, wy = e[1] * nx + e[5] * ny + e[9] * nz, wz = e[2] * nx + e[6] * ny + e[10] * nz;
      for (let q = 0; q < 4; q++) { const a = q === 1 || q === 2 ? 1 : -1, c = q > 1 ? 1 : -1, X = (nx + f[3] * a) * hx, Y = (ny + f[7] * c) * hy, Z = (nz + f[5] * a + f[8] * c) * hz; b.p.push(e[0] * X + e[4] * Y + e[8] * Z + e[12], e[1] * X + e[5] * Y + e[9] * Z + e[13], e[2] * X + e[6] * Y + e[10] * Z + e[14]); b.n.push(wx, wy, wz); b.u.push((a + 1) / 2 * du / t, (c + 1) / 2 * dv / t); b.w.push(5 - b.p[b.p.length - 2] + gy, ny ? 0 : c > 0 ? 3 : 3 - sy); if (M.tint) b.c.push(M.c[0], M.c[1], M.c[2]); }
      b.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    if (o.col !== false) { const odd = F && F.q & 1, X = (odd ? sz : sx) / 2, Z = (odd ? sx : sz) / 2; Col.box(e[12] - X, cy - hy, e[14] - Z, e[12] + X, cy + hy, e[14] + Z, o.kind || (/^(tin|rusttin|rust|steel|mpaint)$/.test(M.base) ? 'metal' : M.base === 'planks' ? 'wood' : 'stone')); }
  }
  // Box turned by any angle, with matching collision (bridges, wrecks, rails)
  obox(cx, cy, cz, sx, sy, sz, yaw, mat, o = {}) { this.box(cx, cy, cz, sx, sy, sz, mat, { rot: [0, yaw, 0], col: false, detail: o.detail }); if (o.col !== false) { const [x, z] = this.w(cx, cz); Col.obox(x, z, yaw + (this.F ? this.F.q * Math.PI / 2 : 0), sx / 2, sz / 2, cy - sy / 2, cy + sy / 2, o.kind || 'stone'); } }
  tube(x, y, z, r0, r1, h, mat, o = {}) {
    const g = new THREE.CylinderGeometry(r1, r0, h, o.seg || 14, 1, !!o.open), uv = g.attributes.uv, t = this.tile[this.mat(mat).base] || 3;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6.28 * r0 / t, uv.getY(i) * h / t);
    const m = new THREE.Matrix4(); if (o.rot) m.makeRotationFromEuler(new THREE.Euler(...o.rot)); m.setPosition(x, y + (o.rot ? 0 : h / 2), z); this.push(g, mat, m, o.detail);
    if (o.col !== false && !o.rot) { const [X, Z] = this.w(x, z); Col.cyl(X, Z, Math.max(r0, r1), y, y + h, o.kind || 'stone'); }
  }
  // Wall along x (axis 'x', at z=f) or along z (axis 'z', at x=f) with openings {c: centre, w: width, b: sill, t: top}. fr = frame colour.
  wall(axis, f, a, b, y, h, th, mat, ops = [], fr) {
    const put = (p, q, y0, y1) => { if (q - p < .02 || y1 - y0 < .02) return; const m = (p + q) / 2, l = q - p; axis === 'x' ? this.box(m, (y0 + y1) / 2, f, l, y1 - y0, th, mat) : this.box(f, (y0 + y1) / 2, m, th, y1 - y0, l, mat); };
    const bar = (c, l, y0, y1) => axis === 'x' ? this.box(c, (y0 + y1) / 2, f, l, y1 - y0, th + .1, fr, { col: false, detail: true }) : this.box(f, (y0 + y1) / 2, c, th + .1, y1 - y0, l, fr, { col: false, detail: true });
    let p = a; for (const o of ops.slice().sort((u, v) => u.c - v.c)) { const l = o.c - o.w / 2, r = o.c + o.w / 2; put(p, l, y, y + h); if (o.b) put(l, r, y, y + o.b); put(l, r, y + o.t, y + h); p = r; if (fr) { bar(l + .04, .08, y + o.b, y + o.t); bar(r - .04, .08, y + o.b, y + o.t); bar(o.c, o.w, y + o.t - .08, y + o.t); if (o.b) { bar(o.c, o.w + .16, y + o.b - .08, y + o.b); bar(o.c, .05, y + o.b, y + o.t); } } }
    put(p, b, y, y + h);
  }
  stairs(x0, x1, z0, z1, ya, yb, axis, mat = 'concrete') {
    const n = Math.max(4, Math.round(Math.abs(yb - ya) / .25)), lo = Math.min(ya, yb);
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, y = lerp(ya, yb, t) + .06, H = Math.min(.5, y - lo + .1);
      axis === 'x' ? this.box(lerp(x0, x1, t), y - H / 2, (z0 + z1) / 2, (x1 - x0) / n, H, z1 - z0, mat, { col: false }) : this.box((x0 + x1) / 2, y - H / 2, lerp(z0, z1, t), x1 - x0, H, (z1 - z0) / n, mat, { col: false });
    }
    const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, a = axis === 'x' ? this.w(x0, zm) : this.w(xm, z0), b = axis === 'x' ? this.w(x1, zm) : this.w(xm, z1), hw = (axis === 'x' ? z1 - z0 : x1 - x0) / 2, ax = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 'x' : 'z', i = ax === 'x' ? 0 : 1, up = a[i] < b[i], L = up ? a : b, R = up ? b : a;
    ax === 'x' ? Col.ramp(L[0], R[0], L[1] - hw, L[1] + hw, up ? ya : yb, up ? yb : ya, 'x') : Col.ramp(L[0] - hw, L[0] + hw, L[1], R[1], up ? ya : yb, up ? yb : ya, 'z');
  }
  clear(x, z, r) { this.keepOut.push([...this.w(x, z), r]); }
  loot(x, y, z, q = 1) { const p = this.w(x, z); this.anchors.push({ x: p[0], y, z: p[1], q }); }
  flush() {
    for (const b of this.batches.values()) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('wr', new THREE.Float32BufferAttribute(b.w, 2)); if (b.tint) g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.p.length > 196600 ? new THREE.Uint32BufferAttribute(b.i, 1) : new THREE.Uint16BufferAttribute(b.i, 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this.mats[b.mat]); m.castShadow = !b.detail && b.mat !== 'glow'; m.receiveShadow = true; m.matrixAutoUpdate = false; this.scene.add(m); if (b.detail) this.cells.push({ x: b.x, z: b.z, near: m, D: 230 });
    } this.batches.clear();
  }

  // ---- terrain in 100 m tiles, each with three levels of detail
  buildTerrain() {
    const N = HN + 1, S = HSIZE / HN, C = 32, K = HN / C, H = (i, j) => HGT[clamp(j, 0, HN) * N + clamp(i, 0, HN)], W = this.splat = new Uint8Array(N * N * 4), NR = new Float32Array(N * N * 3), mudOf = { shohor: .6, ghati: .12, college: .25, tower: .3, raj: .4 };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = (i - HN / 2) * S, z = (j - HN / 2) * S, h = HGT[k], a = H(i - 1, j) - H(i + 1, j), b = H(i, j - 1) - H(i, j + 1), l = Math.hypot(a, 2 * S, b); NR[k * 3] = a / l; NR[k * 3 + 1] = 2 * S / l; NR[k * 3 + 2] = b / l; if (h < -4) { W[k * 4 + 2] = 255; continue; }
      const s = Math.hypot(a, b) / (2 * S); let mud = 0; for (const q of POIS) { const d = Math.hypot(x - q.x, z - q.z); if (d < q.r * 1.2) mud = Math.max(mud, (1 - smooth(q.r * .55, q.r * .98, d + (noise2(x * .15, z * .15) - .5) * 14)) * (mudOf[q.id] || .85)); }
      const sand = 1 - smooth(1.4, 2.7, h + (noise2(x * .1, z * .1) - .5) * 1.2), rock = smooth(.52, .82, s + (noise2(x * .09, z * .09) - .5) * .2); W[k * 4 + 1] = mud * (1 - sand) * (1 - rock) * 255; W[k * 4 + 2] = sand * 255; W[k * 4 + 3] = rock * (1 - sand) * 255; W[k * 4] = Math.max(0, 1 - mud - sand - rock) * 255;
    }
    const rd = new Uint8Array(RN * RN * 2); for (let i = 0; i < RN * RN; i++) { rd[i * 2] = clamp((ROADMAP[0][i] + 12) / 24, 0, 1) * 255; rd[i * 2 + 1] = clamp((ROADMAP[1][i] + 12) / 24, 0, 1) * 255; } const rt = new THREE.DataTexture(rd, RN, RN, THREE.RGFormat); rt.minFilter = rt.magFilter = THREE.LinearFilter; rt.needsUpdate = true;
    const T = this.tex, m = this.groundMat = new THREE.MeshLambertMaterial({ map: T.grass });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tGn: { value: T.grass_n }, tMn: { value: T.mud_n }, tG: { value: T.grass }, tD: { value: T.dry }, tM: { value: T.mud }, tS: { value: T.sand }, tR: { value: T.rock }, tA: { value: T.asphalt }, tRd: { value: rt } });
      s.vertexShader = 'attribute vec4 splat; varying vec4 vS; varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS=splat; vP=position.xz;');
      s.fragmentShader = 'uniform sampler2D tG,tD,tM,tS,tR,tA,tRd,tGn,tMn; varying vec4 vS; varying vec2 vP;\nfloat h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}\n' + s.fragmentShader.replace('#include <map_fragment>', `
        vec2 u=vP*.34, u2=mat2(.83,.56,-.56,.83)*vP*.071; float big=n1(vP*.028), mid=n1(vP*.16), fd=length(vViewPosition), fr=1.-smoothstep(12.,70.,fd)*.6;
        vec2 rd=texture2D(tRd,vP/${HSIZE.toFixed(1)}+.5).rg*24.-12.; float wob=(mid-.5)*1.6;
        vec4 q=vS+vec4(0.,(mid-.5)*.3*step(.02,vS.y),0.,0.); q.y=max(q.y,1.-smoothstep(-.7,1.2,rd.y+wob)); q.y=max(q.y,(1.-smoothstep(.2,2.,rd.x+wob))*.8); q.x*=1.-smoothstep(.4,1.,q.y); q=max(q,0.); q/=max(.001,q.x+q.y+q.z+q.w);
        float pv=1.-smoothstep(-.1,.12,rd.x+wob*.12), dk=smoothstep(.42,.80,big*.7+mid*.35); vec3 c=vec3(0.);
        // only the kinds of ground that are really here are looked up
        if(pv<.999){
          if(q.x>.003){ vec3 gr=vec3(0.); if(dk<.997){ vec3 g2=texture2D(tG,u2).rgb; gr=mix(g2,texture2D(tG,u).rgb*(.62+1.45*g2.g),fr)*vec3(.38,.62,.30); } if(dk>.003){ vec3 d2=texture2D(tD,u2).rgb; gr=mix(gr,mix(d2,texture2D(tD,u*.9).rgb*(.62+1.2*d2.g),fr)*vec3(.48,.60,.38),dk); } c+=gr*(.66+.5*big)*q.x; }
          if(q.y>.003){ vec3 m2=texture2D(tM,u2).rgb; c+=mix(m2,texture2D(tM,u*.8).rgb*(.6+1.45*m2.g),fr)*vec3(.36,.46,.56)*q.y; }
          if(q.z>.003) c+=texture2D(tS,u*.7).rgb*vec3(1.06,.98,.82)*q.z;
          if(q.w>.003) c+=mix(texture2D(tR,u*.45).rgb,texture2D(tR,u*.11).rgb,.4)*q.w;
        }
        if(pv>0.){ vec3 as=mix(texture2D(tA,u*.9).rgb,texture2D(tA,u*.23).rgb,.5)*(.62+.25*big); float dash=smoothstep(.42,.46,fract((vP.x*.72+vP.y)*.085)), ln=(1.-smoothstep(.07,.13,abs(rd.x+3.55)))*dash+(1.-smoothstep(.05,.11,abs(rd.x+.35)))*.8; as=mix(as,vec3(.72,.69,.60),ln*(.55+.45*mid)); c=mix(c,as,pv); }
        diffuseColor.rgb=c; gN=vec4(q.x*(1.-pv),q.y*(1.-pv),fd,0.);`).replace('#include <normal_fragment_maps>', `if(gN.z<45.){ vec2 u=vP*.34, b=(texture2D(tGn,u).xy*2.-1.)*gN.x*1.1+(texture2D(tMn,u*.8).xy*2.-1.)*gN.y*1.3; b*=1.-smoothstep(18.,45.,gN.z); normal=normalize(normal+(viewMatrix*vec4(b.x,0.,-b.y,0.)).xyz); }`).replace('void main() {', 'vec4 gN;\nvoid main() {'); Worn.soft(s);
    };
    // index lists shared by every tile, one per detail level, with a skirt that hides seams
    const V = C + 1, idx = [1, 2, 4].map(st => { const I = [], v = (i, j) => j * V + i, sk = (e, i) => V * V + e * V + i; for (let j = 0; j < C; j += st) for (let i = 0; i < C; i += st) I.push(v(i, j), v(i, j + st), v(i + st, j), v(i, j + st), v(i + st, j + st), v(i + st, j)); for (let i = 0; i < C; i += st) { const E = [[v(i + st, 0), v(i, 0), sk(0, i + st), sk(0, i)], [v(i, C), v(i + st, C), sk(1, i), sk(1, i + st)], [v(0, i), v(0, i + st), sk(2, i), sk(2, i + st)], [v(C, i + st), v(C, i), sk(3, i + st), sk(3, i)]]; for (const [a, b, c, d] of E) I.push(a, c, b, b, c, d); } return new THREE.Uint16BufferAttribute(I, 1); });
    this.tiles = [];
    for (let J = 0; J < K; J++) for (let I = 0; I < K; I++) {
      const n = V * V + 4 * V, p = new Float32Array(n * 3), nr = new Float32Array(n * 3), sp = new Uint8Array(n * 4); let top = -99, o = 0; const put = (i, j, dy) => { const k = j * N + i; p[o * 3] = (i - HN / 2) * S; p[o * 3 + 1] = HGT[k] - dy; p[o * 3 + 2] = (j - HN / 2) * S; for (let q = 0; q < 3; q++) nr[o * 3 + q] = NR[k * 3 + q]; for (let q = 0; q < 4; q++) sp[o * 4 + q] = W[k * 4 + q]; top = Math.max(top, HGT[k]); o++; };
      const i0 = I * C, j0 = J * C; for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) put(i0 + i, j0 + j, 0); for (let i = 0; i < V; i++) put(i0 + i, j0, 6); for (let i = 0; i < V; i++) put(i0 + i, j0 + C, 6); for (let i = 0; i < V; i++) put(i0, j0 + i, 6); for (let i = 0; i < V; i++) put(i0 + C, j0 + i, 6); if (top < -5) continue;
      const P = new THREE.BufferAttribute(p, 3), Q = new THREE.BufferAttribute(nr, 3), R = new THREE.BufferAttribute(sp, 4, true), geos = idx.map(ix => { const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normal', Q); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('splat', R); g.setIndex(ix); return g; }); geos[0].computeBoundingSphere(); geos[1].boundingSphere = geos[2].boundingSphere = geos[0].boundingSphere;
      const t = new THREE.Mesh(geos[2], m); t.receiveShadow = true; t.matrixAutoUpdate = false; t.renderOrder = 1; this.scene.add(t); this.tiles.push({ m: t, geos, x: (i0 + C / 2 - HN / 2) * S, z: (j0 + C / 2 - HN / 2) * S });
    }
    Nature.water(this);
  }

  // ---- vegetation
  leafTex(draw, size = 256) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
  leafMat(tex, sway, color = 0xffffff) {
    const m = Worn.matte({ map: tex, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, color });
    m.onBeforeCompile = s => {
      Worn.soft(s); s.uniforms.uT = this.time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip=vec3(instanceMatrix[3]); float k=${sway.toFixed(3)}*max(0.,position.y); transformed.x+=sin(uT*1.6+ip.x*.35+position.y)*k; transformed.z+=cos(uT*1.3+ip.z*.3+position.x)*k*.7;`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.0; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); // soft foliage shading on both sides
    }; m.customProgramCacheKey = () => 'leaf' + sway; return m;
  }
  // lawn: shrinks away towards the edge of its circle, takes the colour of the ground, dark at the roots
  grassMat(tex, i) {
    const m = this.leafMat(tex, i ? .12 : .09), f = m.onBeforeCompile; this.gR = this.gR || { value: 28 }; m.alphaTest = .38; m.customProgramCacheKey = () => 'lawn'; m.onBeforeCompile = s => { f(s); s.uniforms.gR = this.gR; s.vertexShader = 'uniform float gR; float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y*=1.-smoothstep(gR*.62,gR,distance(instanceMatrix[3].xz,cameraPosition.xz));').replace('#include <color_vertex>', '#include <color_vertex>\n { vec2 gp=instanceMatrix[3].xz; float big=n1(gp*.028), mid=n1(gp*.16); vColor.rgb*=mix(vec3(1.62,1.72,1.35),vec3(2.7,2.15,1.75),smoothstep(.42,.80,big*.7+mid*.35))*(.62+.5*big)*(.72+.40*smoothstep(0.,.4,position.y))*(.84+.32*h1(gp)); }'); }; return m;
  }
  // relief for a photo texture, taken from how bright it is
  relief(t, k = 2) { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0, S, S); const im = g.getImageData(0, 0, S, S), d = im.data, h = new Float32Array(S * S); for (let i = 0; i < h.length; i++) h[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, dx = (h[y * S + (x + S - 1) % S] - h[y * S + (x + 1) % S]) * k, dy = (h[(y + 1) % S * S + x] - h[(y + S - 1) % S * S + x]) * k, l = 1 / Math.sqrt(dx * dx + dy * dy + 1); d[i * 4] = (dx * l * .5 + .5) * 255; d[i * 4 + 1] = (dy * l * .5 + .5) * 255; d[i * 4 + 2] = (l * .5 + .5) * 255; } g.putImageData(im, 0, 0); const n = new THREE.CanvasTexture(c); n.wrapS = n.wrapT = THREE.RepeatWrapping; n.anisotropy = 2; return n; }
  cards(list) { // list of {p, n, u: right, v: up, w, h, uv: part of the picture along v, ux: along u, k: shade or [r, g, b]}
    const pos = [], nor = [], uv = [], idx = [], col = []; for (const q of list) { const b = pos.length / 3; for (const [a, c] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(q.p.x + q.u.x * a * q.w / 2 + q.v.x * c * q.h, q.p.y + q.u.y * a * q.w / 2 + q.v.y * c * q.h, q.p.z + q.u.z * a * q.w / 2 + q.v.z * c * q.h); nor.push(q.n.x, q.n.y, q.n.z); uv.push(q.ux ? lerp(q.ux[0], q.ux[1], (a + 1) / 2) : (a + 1) / 2, q.uv ? lerp(q.uv[0], q.uv[1], c) : c); const k = q.k ?? 1; k.length ? col.push(...k) : col.push(k, k, k); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
  }
  buildPlants() {
    let sd = 7; const R = () => hash2(sd++, 4711);
    const hsl = (h, a, l) => `hsl(${h},${a}%,${l}%)`, leaf = (g, x, y, l, w, an, c) => { g.save(); g.translate(x, y); g.rotate(an); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .4, -w, l, 0); g.quadraticCurveTo(l * .4, w, 0, 0); g.fill(); g.restore(); };
    // sprays of real leaves, photographed one by one
    const cluster = this.pic.leaves, small = this.pic.bush;
    // coconut leaf: rib and narrow leaflets with air between them, some of them broken
    const frond = this.leafTex((g, S) => { for (let i = 0; i < 74; i++) { const y = S - 6 - i * (S - 10) / 74, L = S * .47 * Math.sin(Math.min(1, (i + 8) / 26) * 1.57) * (1 - Math.pow(i / 78, 3.2)); for (const s of [-1, 1]) { const l = L * (R() < .1 ? .55 : .9 + R() * .12), up = 26 + i * .5 + R() * 10, c = hsl(66 + R() * 18, 26 + R() * 12, 21 + R() * 14); g.fillStyle = c; g.beginPath(); g.moveTo(S / 2, y - 3); g.quadraticCurveTo(S / 2 + s * l * .5, y - up * .85 - 3, S / 2 + s * l, y - up * .8); g.quadraticCurveTo(S / 2 + s * l * .5, y - up * .6 + 3, S / 2, y + 3); g.fill(); if (R() < .4) { g.strokeStyle = '#7d6a3c'; g.lineWidth = 2; g.beginPath(); g.moveTo(S / 2 + s * l * .86, y - up * .8); g.lineTo(S / 2 + s * l, y - up * .8); g.stroke(); } } } g.strokeStyle = '#8a7a45'; g.lineWidth = 7; g.beginPath(); g.moveTo(S / 2, S); g.lineTo(S / 2, S * .5); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(S / 2, S * .5); g.lineTo(S / 2, 4); g.stroke(); }, 512);
    const banana = this.pic.banana;
    // broadleaf tree: roots, a trunk that is not straight, and branches that each carry their own heap of leaves
    const limb = (a, b, r0, r1, n = 7) => { const g = Kit.rod(a, b, r0, 0, r1, n)[0], u = g.attributes.uv, L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(1, Math.round(r0 * 7)), (u.getY(i) * L + a[1]) * .55); return g; };
    const heaps = [[1.75, 4.55, .5, 1.2], [-1.5, 4.95, 1.0, 1.3], [.3, 5.2, -1.75, 1.25], [-.8, 6.0, -.6, 1.35], [.6, 6.75, .5, 1.25], [.5, 4.45, 1.75, 1.05], [-1.75, 4.25, -.95, 1.05]], cards = [], MID = V3(0, 5, 0);
    heaps.forEach(([x, y, z, r], h) => { for (let i = 0; i < 11; i++) { const e = 1 - (i + .5) / 5.5, a = i * 2.4 + h, c = Math.sqrt(1 - e * e), n = V3(Math.cos(a) * c, e, Math.sin(a) * c), p = V3(x, y, z).addScaledVector(n, r * (.5 + R() * .3)), f = n.clone().add(V3(R() - .5, R() - .5, R() - .5).multiplyScalar(1.7)).normalize(), u = V3(R() - .5, (R() - .5) * .4, R() - .5).cross(f).normalize(), v = V3().crossVectors(f, u).normalize(), s = r * (1.3 + R() * .5), out = p.clone().sub(MID).normalize(); cards.push({ p: p.addScaledVector(v, -s / 2), n: out.multiplyScalar(.8).add(n).add(V3(0, .5, 0)).normalize(), u, v, w: s, h: s, k: clamp(.62 + (y + e * r - 3.4) * .15 + e * .14, .5, 1.35) }); } });
    const stem = (P, n) => { const C = new THREE.CatmullRomCurve3(P.map(p => V3(p[0], p[1], p[2]))), m = (P.length - 1) * 3, g = new THREE.CylinderGeometry(1, 1, 1, n, m), q = g.attributes.position, u = g.attributes.uv, o = V3(); for (let i = 0; i < q.count; i++) { const t = 1 - u.getY(i), s = t * (P.length - 1), k = Math.min(P.length - 2, s | 0), r = lerp(P[k][3], P[k + 1][3], s - k), a = u.getX(i) * 6.28318; C.getPoint(t, o); const f = r * (1 + .30 * Math.max(0, 1 - o.y / .9) * Math.cos(a * 5) + .07 * Math.cos(a * 3 + o.y)); if (Math.abs(q.getX(i)) + Math.abs(q.getZ(i)) > .01) q.setXYZ(i, o.x + Math.cos(a) * f, o.y, o.z + Math.sin(a) * f); else q.setXYZ(i, o.x, o.y, o.z); u.setXY(i, u.getX(i) * 2, o.y * .5); } const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const x = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = x; } g.computeVertexNormals(); return g; };
    const crown = this.cards(cards), limbs = [stem([[.03, -.4, 0, .40], [.05, .25, .02, .31], [.05, 1.1, .05, .235], [-.09, 2.2, .1, .20], [.0, 3.0, .04, .185], [.08, 3.7, 0, .14]], 10)]; for (let i = 0; i < 5; i++) { const a = i * 1.3; limbs.push(limb([Math.cos(a) * .12, .55, Math.sin(a) * .12], [Math.cos(a) * .7, -.14, Math.sin(a) * .7], .13, .04, 5)); } heaps.forEach(([x, y, z], i) => { const a = i % 3 ? [.06, 3.4, 0] : [-.08, 2.5, .08], m = [lerp(a[0], x, .5) * .9, lerp(a[1], y, .6), lerp(a[2], z, .5) * .9]; limbs.push(limb(a, m, .115, .075, 6), limb(m, [x, y + .3, z], .075, .025, 5)); }); const trunk = THREE.mergeGeometries(limbs);
    // coconut palm: bent trunk with a swollen foot, fronds folded along the rib, the oldest ones dead and hanging
    let pt = new THREE.CylinderGeometry(.12, .19, 8.4, 9, 9).translate(0, 4.2, 0); const pp = pt.attributes.position, bend = y => .018 * y * y; for (let i = 0; i < pp.count; i++) pp.setX(i, pp.getX(i) + bend(pp.getY(i))); pt.computeVertexNormals(); { const u = pt.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * 4); } const TOP = V3(bend(8.4), 8.35, 0); pt = THREE.mergeGeometries([pt, limb([0, -.4, 0], [0, .9, 0], .36, .185, 9), ...[0, 1, 2, 3, 4, 5].map(i => new THREE.SphereGeometry(.125, 7, 6).scale(1, 1.15, 1).translate(TOP.x + Math.cos(i * 1.05) * .24, 8.1 - (i % 2) * .12, Math.sin(i * 1.05) * .24))]);
    const fr = []; for (let i = 0; i < 19; i++) { const dead = i > 15, a = i * 2.4 + (i % 3) * .2, dir = V3(Math.cos(a), 0, Math.sin(a)), side = V3(-dir.z, 0, dir.x), len = dead ? .62 : .86 + hash2(i, 5) * .2; let q = TOP.clone(), el = dead ? -.95 : 1.15 - i * .092; for (let s = 0; s < 4; s++) { const v = dir.clone().multiplyScalar(Math.cos(el)).add(V3(0, Math.sin(el), 0)), nn = V3().crossVectors(side, v).normalize(); if (nn.y < 0) nn.negate(); for (const e of [-1, 1]) { const u = side.clone().multiplyScalar(e * .86).addScaledVector(nn, -.5).normalize(), w = .84; fr.push({ p: q.clone().addScaledVector(u, w / 2), n: V3(dir.x * .35 + side.x * e * .35, 1, dir.z * .35 + side.z * e * .35).normalize(), u, v, w, h: len, uv: [s / 4, (s + 1) / 4], ux: [.5, e > 0 ? 1 : 0], k: dead ? [1.15, .78, .5] : lerp(.66, 1.04, clamp((el + .7) / 1.6, 0, 1)) }); } q = q.clone().addScaledVector(v, len); el -= dead ? .16 : .30 + i * .012; } } const palm = this.cards(fr);
    const bn = []; for (let i = 0; i < 8; i++) { const a = i * 2.4, dir = V3(Math.cos(a), 0, Math.sin(a)), u = V3(-dir.z, 0, dir.x); let q = V3(0, 1.7, 0), el = 1.15 - (i % 3) * .2; for (let s = 0; s < 3; s++) { const v = dir.clone().multiplyScalar(Math.cos(el)).add(V3(0, Math.sin(el), 0)); bn.push({ p: q.clone(), n: V3(dir.x * .4, 1, dir.z * .4).normalize(), u, v, w: .95, h: .75, k: .8 + (i % 3) * .12, uv: [s / 3, (s + 1) / 3] }); q = q.clone().addScaledVector(v, .75); el -= .62; } } const ban = this.cards(bn);
    this.clearRoads = (x, z) => roadDist(x, z) > 2.2 && riverDist(x, z) > 16; const hot = new Map(); for (const k of this.keepOut) { const R = k[2] + 6; for (let i = Math.floor((k[0] - R) / 40); i <= Math.floor((k[0] + R) / 40); i++) for (let j = Math.floor((k[1] - R) / 40); j <= Math.floor((k[1] + R) / 40); j++) { const q = i + ',' + j; (hot.get(q) || hot.set(q, []).get(q)).push(k); } }
    const free = (x, z, r = 0) => { for (const k of hot.get(Math.floor(x / 40) + ',' + Math.floor(z / 40)) || []) if (Math.hypot(x - k[0], z - k[1]) < k[2] + r) return false; return true; }, inPoi = (x, z, k = 1) => { for (const p of POIS) if (Math.hypot(x - p.x, z - p.z) < p.r * k) return p; return null; }, W = ISLAND * 2.15;
    const A = [], B = [], C = [], T = [], K = [], U = [], land = (x, z) => x > START.x - 90 && z > START.z - 90 ? -9 : groundH(x, z);
    // palms and bushes around the rim of the start island
    for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + hash2(i, 81) * .1, d = 40 + hash2(i, 82) * 11, dx = Math.cos(a) * d, dz = Math.sin(a) * d, x = START.x + dx, z = START.z + dz, h = groundH(x, z), s = .8 + hash2(i, 83) * .55; if (h < 1 || (dx > 18 && dz < 2) || Math.abs(dx - 12) < 4 && dz > 0 || Math.abs(dx + 12) < 4 && dz > 0 || dx < -28 && Math.abs(dz + 8) < 9) continue; if (i % 4 < 3) { B.push({ x, y: h - .15, z, r: hash2(i, 84) * 6.28, s }); Col.cyl(x, z, .24, h - 1, h + 7.5 * s, 'wood'); } else U.push({ x, y: h - .1, z, r: i, s: s * 1.1, tint: [1, 1, .9] }); } const n0 = B.length, u0 = U.length;
    for (let i = 0; i < 30000 && A.length + B.length - n0 < 2500; i++) {
      const x = (R() - .5) * W, z = (R() - .5) * W, h = land(x, z); if (h < 1.7 || h > 58 || !free(x, z, 1.5) || !this.clearRoads(x, z)) continue; const p = inPoi(x, z); if (p && p.id === 'ghati') continue;
      if (fbm(x * .008 + 40, z * .008) < (p ? .60 : .455) && R() > .05) continue;
      const s = .8 + R() * .7; if (h < 3.6 || R() < .2) { B.push({ x, y: h - .15, z, r: R() * 6.28, s: s * .95 }); Col.cyl(x, z, .24, h - 1, h + 7.5 * s, 'wood'); } else { A.push({ x, y: h - .15, z, r: R() * 6.28, s, sy: s * (.84 + hash2(x, z) * .42), tilt: (hash2(z, x) - .5) * .1, tint: [.68 + R() * .34, .92 + R() * .2, .62 + R() * .3] }); Col.cyl(x, z, .32 * s, h - 1, h + 4 * s, 'wood'); }
    }
    for (let i = 0; i < 4000 && C.length < 260; i++) { const p = POIS[[5, 0, 8, 1, 17, 16][i % 6]], x = p.x + (R() - .5) * 150, z = p.z + (R() - .5) * 150, h = groundH(x, z); if (h > 1.8 && free(x, z, .4) && this.clearRoads(x, z)) C.push({ x, y: h, z, r: R() * 6.28, s: .85 + R() * .6 }); }
    const tp = PLACE.tea; for (let r = 0; r < 30; r++) for (let c = 0; c < 74; c++) { const x = tp.x - 76 + c * 2.05 + R() * .2, z = tp.z - 84 + r * 5.6, h = groundH(x, z); if (h > 8 && free(x, z, .6) && this.clearRoads(x, z) && Math.hypot(x - tp.x, z - tp.z) > 28 && Math.hypot(x - tp.x, z - tp.z) < 84) T.push({ x, y: h - .1, z, r: R() * 6.28, s: 1, sy: .92 + R() * .2 }); }
    // loose bushes: soft cover you can hide in
    for (let i = 0; i < 6000 && U.length - u0 < 620; i++) { const x = (R() - .5) * W, z = (R() - .5) * W, h = land(x, z); if (h < 2.6 || !free(x, z, .8) || !this.clearRoads(x, z) || (inPoi(x, z) || {}).id === 'ghati' || fbm(x * .012 + 90, z * .012) < .42) continue; const s = .8 + R() * .8; U.push({ x, y: h - .1, z, r: R() * 6.28, s, tint: [.8 + R() * .4, .85 + R() * .25, .7 + R() * .4] }); }
    for (let i = 0; i < 5000 && K.length < 420; i++) { const x = (R() - .5) * W, z = (R() - .5) * W, h = land(x, z); if (h < 1.4 || !free(x, z, 2) || !this.clearRoads(x, z) || inPoi(x, z)) continue; const steep = Math.abs(groundH(x + 3, z) - h) + Math.abs(groundH(x, z + 3) - h) > 2.2; if (!steep && R() < .55) continue; const s = (steep ? 1.1 : .7) + R() * (steep ? 2 : 1.3); K.push({ x, y: h + s * .15, z, r: R() * 6.28, s, sy: s * (.7 + R() * .5), tilt: R() * .4 }); Col.box(x - s * .72, h - 1, z - s * .72, x + s * .72, h + s * .8, z + s * .72, 'stone'); }
    for (const k of this.weeds) U.push({ ...k, tint: [.95, .92, .72] }); const M = this.mats, crownM = this.leafMat(cluster, .012), palmB = Worn.matte({ map: this.tex.palm, color: 0xb9ab98 }); if (!Thumbs.small) { M.bark.normalScale.set(.9, .9); } M.bark.color.setRGB(1.25, 1.2, 1.25);
    Worn.on(M.bark, 'bark', 'dc*=.55+.75*texture2D(tW,q*.35).r; float s=smoothstep(.52,.75,texture2D(tW,q*.8).g+.30*(1.-smoothstep(-.2,1.5,vWp.y))-.12); dc=mix(dc,mix(vec3(.05,.06,.02),vec3(.11,.125,.05),texture2D(tW,q*2.).b),s*.75);'); Worn.on(palmB, 'palm', 'float r=fract(vWp.y*5.2+.35*texture2D(tW,q*.6).r); dc=mix(vec3(dot(dc,vec3(.33))),dc,.5)*(.55+.7*texture2D(tW,vec2(q.x*1.5,q.y*.3)).g); dc*=1.-.5*smoothstep(.72,.9,r)*(1.-smoothstep(.95,1.,r)); dc=mix(dc,vec3(.10,.085,.04),smoothstep(7.7,7.9,vWp.y)); dc*=.6+.4*smoothstep(-.2,.9,vWp.y);');
    const farA = this.impostor([[trunk, this.tex.bark], [crown, cluster]], 8.4, 9.4), farB = this.impostor([[pt, this.tex.palm], [palm, frond]], 9.6, 10.6);
    this.instanced([[trunk, M.bark], [crown, crownM]], A, 130, farA); this.instanced([[pt, palmB], [palm, this.leafMat(frond, .012)]], B, 130, farB); this.instanced([[ban, this.leafMat(banana, .03)], [new THREE.CylinderGeometry(.1, .15, 1.8, 7).translate(0, .9, 0), M.bark]], C, 260);
    const bc = []; for (let i = 0; i < 12; i++) { const a = i * 2.4, n = V3(Math.cos(a) * .8, .25 + (i % 3) * .3, Math.sin(a) * .8).normalize(), u = V3(-Math.sin(a), 0, Math.cos(a)), v = V3().crossVectors(n, u).normalize().multiplyScalar(-1); if (v.y < 0) v.multiplyScalar(-1); bc.push({ p: V3(n.x * .45, .02, n.z * .45), n: V3(n.x, 1, n.z).normalize(), u, v, w: 1.7, h: 1.35 }); } this.instanced([[this.cards(bc), this.leafMat(small, .02)]], U, 210);
    // tea: clipped flat on top, leaves outside and shade inside
    const tc = [], core = new THREE.IcosahedronGeometry(.7, 1).scale(1.05, .8, .85).translate(0, .4, 0); for (let i = 0; i < 9; i++) { const a = i * 2.4, top = i < 4, n = top ? V3(Math.cos(a) * .35, 1, Math.sin(a) * .35).normalize() : V3(Math.cos(a), .32, Math.sin(a)).normalize(), u = V3(-Math.sin(a), 0, Math.cos(a)), v = V3().crossVectors(n, u).normalize(); if (v.y < 0) v.negate(); const w = top ? 1.25 : 1.3; tc.push({ p: V3(n.x * (top ? .75 : .88), top ? 1 : .5, n.z * (top ? .75 : .74)).addScaledVector(v, -w / 2), n: V3(n.x * .7, 1, n.z * .7).normalize(), u, v, w, h: w, k: top ? 1.25 : 1 }); }
    const coreM = Worn.matte({ map: this.tex.grass, color: 0x6a7638 }); this.instanced([[core, coreM], [this.cards(tc), this.leafMat(small, .004, 0xcfd6b0)]], T, 90, [new THREE.IcosahedronGeometry(1.05, 0).scale(1, .8, .8).translate(0, .45, 0), Worn.matte({ map: this.tex.grass, color: 0x6e7a42 })]);
    const rock = d => { const rk = new THREE.IcosahedronGeometry(1, d), rp = rk.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), f = .72 + noise2(x * 1.7 + 9, y * 1.7 + z * 2.3 + 20) * .5; rp.setXYZ(i, x * f, y * f, z * f); } rk.computeVertexNormals(); return rk; }; this.instanced([[rock(3), M.rock]], K, 90, [rock(1), M.rock]);
    // grass that follows the camera: low lawn everywhere and single tufts in between, coloured like the ground they stand on
    const gc = [[], []], ts = this.pic.grass_c; for (let i = 0; i < 3; i++) { const a = i * 1.05 + .2, u = V3(Math.cos(a), 0, Math.sin(a)); gc[0].push({ p: V3((i - 1) * .16, 0, (i % 2) * .2 - .1), n: V3(0, 1, 0), u, v: V3(0, 1, 0), w: 1.15, h: .6, uv: [.504, .998], ux: i % 2 ? [.504, .998] : [.002, .496] }); if (i < 2) gc[1].push({ p: V3(), n: V3(0, 1, 0), u, v: V3(0, 1, 0), w: 1.05, h: .56, uv: [.004, .49], ux: i ? [.51, .99] : [.01, .49] }); }
    this.GN = 64; this.grass = gc.map((g, i) => { const m = new THREE.InstancedMesh(this.cards(g), this.grassMat(ts, i), i ? 1100 : this.GN * this.GN); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; this.scene.add(m); return m; }); this.gx = 1e9;
  }
  // Render a plant once into a texture; far away copies are two crossed cards using that picture
  impostor(parts, w, h) {
    const sc = new THREE.Scene(), R = this.renderer, tm = R.toneMapping, col = new THREE.Color(), al = R.getClearAlpha(); R.getClearColor(col); for (const [g, map] of parts) sc.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, side: 2, vertexColors: !!g.attributes.color, alphaTest: g.attributes.color ? .4 : 0 }))); sc.add(new THREE.AmbientLight(0xffffff, 3)); const s = new THREE.DirectionalLight(0xffffff, 1.9); s.position.set(.4, 1, .6); sc.add(s);
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h, 0, -30, 30), rt = new THREE.WebGLRenderTarget(256, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); R.toneMapping = 0; R.setClearColor(0x33401c, 0); R.setRenderTarget(rt); R.clear(); R.render(sc, cam); R.setRenderTarget(null); R.toneMapping = tm; R.setClearColor(col, al);
    return [this.cards([0, 1.57].map(a => ({ p: V3(), n: V3(0, 1, .25).normalize(), u: V3(Math.cos(a), 0, Math.sin(a)), v: V3(0, 1, 0), w, h }))), Object.assign(this.leafMat(rt.texture, 0), { alphaTest: .3 })];
  }
  // parts: [geometry, material] drawn up to D metres; far: one cheaper stand-in beyond that
  instanced(parts, list, D, far) {
    const cells = new Map(); for (const i of list) { const k = Math.floor(i.x / 120) + ',' + Math.floor(i.z / 120); (cells.get(k) || cells.set(k, []).get(k)).push(i); }
    const d = new THREE.Object3D(), c = new THREE.Color();
    // the far pictures of one kind are drawn together; `fill` leaves out the cells that show the real plant
    const F = far && { m: new THREE.InstancedMesh(...far, list.length), a: new Float32Array(list.length * 16), c: new Float32Array(list.length * 3), n: 0, dirty: true }; if (F) { F.m.setColorAt(0, c); F.m.frustumCulled = F.m.matrixAutoUpdate = F.m.castShadow = false; this.scene.add(F.m); (this.fars || (this.fars = [])).push(F); }
    for (const l of cells.values()) {
      const make = ([geo, mat], shadow) => { const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((i, n) => { d.position.set(i.x, i.y, i.z); d.rotation.set(i.tilt || 0, i.r, 0); d.scale.set(i.s, i.sy || i.s, i.s); d.updateMatrix(); m.setMatrixAt(n, d.matrix); const L = .72 + .28 * hash2(i.x * 9 | 0, i.z * 9 | 0), t = i.tint || [1, 1, 1]; m.setColorAt(n, c.setRGB(L * t[0], L * t[1], L * t[2])); }); m.castShadow = shadow; m.receiveShadow = shadow; m.computeBoundingSphere(); m.visible = false; m.matrixAutoUpdate = false; this.scene.add(m); return m; };
      let x = 0, z = 0; for (const i of l) { x += i.x / l.length; z += i.z / l.length; } this.cells.push({ x, z, near: parts.map(p => make(p, true)), D, F, i: F && F.n, n: l.length }); if (F) { const m = this.cells[this.cells.length - 1].near[0]; F.a.set(m.instanceMatrix.array, F.n * 16); F.c.set(m.instanceColor.array, F.n * 3); F.n += l.length; }
    }
  }
  // Pick detail levels for tiles, plants and interiors around the camera
  detail(p, zoom) {
    for (const t of this.tiles) { const d = Math.hypot(t.x - p.x, t.z - p.z, p.y * .6) / zoom, g = t.geos[d < 190 ? 0 : d < 430 ? 1 : 2]; if (t.m.geometry !== g) t.m.geometry = g; }
    for (const c of this.cells) { const on = Math.hypot(c.x - p.x, c.z - p.z, p.y * .5) / zoom < c.D; if (c.on === on) continue; c.on = on; for (const m of Array.isArray(c.near) ? c.near : [c.near]) m.visible = on; if (c.F) c.F.dirty = true; }
    for (const F of this.fars) if (F.dirty) { F.dirty = false; let k = 0; const A = F.m.instanceMatrix, C = F.m.instanceColor; for (const c of this.cells) if (c.F === F && !c.on) { A.array.set(F.a.subarray(c.i * 16, (c.i + c.n) * 16), k * 16); C.array.set(F.c.subarray(c.i * 3, (c.i + c.n) * 3), k * 3); k += c.n; } F.m.count = k; A.needsUpdate = C.needsUpdate = true; }
  }
  // t = 0 to 2, see Game.quality
  thin(t) { this.K = [1, .8, .6][t]; this.gk = [1, .7, 0][t]; for (const g of this.grass) g.visible = t < 2; this.gx = 1e9; this.visT = 0; this.scene.fog.far = [1900, 1700, 1150][t]; }
  updateGrass(x, z) {
    const st = .92, N = this.GN, cx = Math.round(x / st), cz = Math.round(z / st); if (Math.abs(cx - this.gx) < 3 && Math.abs(cz - this.gz) < 3) return; this.gx = cx; this.gz = cz; const lim = N / 2 * this.gk; this.gR.value = (lim - 3) * st;
    const [A, B] = this.grass, a0 = A.instanceMatrix.array, b0 = B.instanceMatrix.array; let n = 0, m = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const di = i - N / 2, dj = j - N / 2; if (di * di + dj * dj > lim * lim) continue; const ix = cx + di, iz = cz + dj, a = hash2(ix, iz), b = hash2(ix + 999, iz), px = (ix + a) * st, pz = (iz + b) * st, h = groundH(px, pz); if (h < 1.9) continue;
      const gi = (Math.round((pz / HSIZE + .5) * HN)) * (HN + 1) + Math.round((px / HSIZE + .5) * HN), w = this.splat[gi * 4]; if (w < 130 || w < 215 && b < .5 || roadDist(px, pz) < .5) continue;
      let ok = true; const l = Col.at(px, pz); if (l) for (const o of l) if (o.t === 0 && px > o.x0 && px < o.x1 && pz > o.z0 && pz < o.z1 && o.y0 < h + .5) { ok = false; break; } if (!ok) continue;
      // lean with the slope, so that a card does not float on one side
      const gx = (groundH(px + .6, pz) - groundH(px - .6, pz)) / 1.2, gz = (groundH(px, pz + .6) - groundH(px, pz - .6)) / 1.2, tuft = a > .84 && m < 1100, s = tuft ? .7 + b * .8 : .8 + b * .45, y = tuft ? s * (.8 + b * .5) : s * (.5 + a * .5), c = Math.cos(b * 40) * s, q = Math.sin(b * 40) * s, k = tuft ? m++ : n++, D = tuft ? b0 : a0, t = k * 16;
      D[t] = c; D[t + 1] = c * gx - q * gz; D[t + 2] = -q; D[t + 3] = 0; D[t + 4] = 0; D[t + 5] = y; D[t + 6] = 0; D[t + 7] = 0; D[t + 8] = q; D[t + 9] = q * gx + c * gz; D[t + 10] = c; D[t + 11] = 0; D[t + 12] = px; D[t + 13] = h - .05; D[t + 14] = pz; D[t + 15] = 1;
    }
    A.count = n; B.count = m; A.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true;
  }

  // tick = lets the loading bar move between two parts
  async build(tick) { Nature.sky(this, Load.small ? 512 : 1024); Nature.birds(this); await tick(); this.buildTerrain(); await tick(); this.buildPOIs(); await tick(); this.flush(); await tick(); this.buildPlants(); await tick(); }
  update(dt, focus, cam, zoom = 1) {
    this.time.value += dt; Nature.update(this, dt, cam); if (this.gk) this.updateGrass(focus.x, focus.z); if ((this.visT -= dt) <= 0) { this.visT = .2; this.detail(cam, zoom * this.K); }
    // in the lobby the light comes from in front of the squad and is a little brighter
    if (this.menu !== !game.playing) { this.menu = !game.playing; const R = this.renderer; this.exp = this.exp || R.toneMappingExposure; R.toneMappingExposure = this.exp * (this.menu ? 1.16 : 1); this.sunDir.copy(this.menu ? this.front || (this.front = V3(-.6, .46, .65).normalize()) : Nature.SUN); }
    const s = 116 / 2048 * 8, fx = Math.round(focus.x / s) * s, fz = Math.round(focus.z / s) * s; this.sun.target.position.set(fx, focus.y, fz); this.sun.position.set(fx, focus.y, fz).addScaledVector(this.sunDir, 150);
  }
}
