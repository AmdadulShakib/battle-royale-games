'use strict';
// Kalchor layout: places, roads, river and the height map. Everything here is plain data, no meshes.
const WATER_Y = 0, HN = 512, HSIZE = 1600, ISLAND = 640, EDGE = HSIZE / 2 - 20;
const HGT = new Float32Array((HN + 1) * (HN + 1));

// r = flat radius, y = ground level. Order matters: ROADS and a few systems refer to places by index.
const POIS = [
  { id: 'haat', name: 'Haat Bazaar', bn: 'হাট বাজার', x: 0, z: 30, r: 58, y: 6 },
  { id: 'ghat', name: 'Launch Ghat', bn: 'লঞ্চ ঘাট', x: -40, z: 548, r: 48, y: 2.4 },
  { id: 'kiln', name: 'Itbhata', bn: 'ইটভাটা', x: -430, z: -110, r: 46, y: 6 },
  { id: 'tea', name: 'Cha Bagan', bn: 'চা বাগান', x: 385, z: -365, r: 34, y: 27 },
  { id: 'yard', name: 'Ship Yard', bn: 'জাহাজ ভাঙা', x: 600, z: 110, r: 46, y: 2.6 },
  { id: 'gram', name: 'Shonagram', bn: 'সোনাগ্রাম', x: -370, z: 290, r: 52, y: 5 },
  { id: 'tower', name: 'Betar Pahar', bn: 'বেতার পাহাড়', x: 60, z: -470, r: 24, y: 64 },
  { id: 'shelter', name: 'Cyclone Shelter', bn: 'আশ্রয় কেন্দ্র', x: -150, z: -365, r: 38, y: 9 },
  { id: 'mill', name: 'Rice Mill', bn: 'চালকল', x: 350, z: 395, r: 36, y: 5 },
  { id: 'shohor', name: 'Notun Shohor', bn: 'নতুন শহর', x: -205, z: 50, r: 88, y: 7, gates: [[88, 0], [-88, 0], [0, 88], [0, -88]] },
  { id: 'ghati', name: 'Biman Ghati', bn: 'বিমান ঘাঁটি', x: 385, z: -60, r: 112, y: 7, gates: [[-108, 0], [108, 0], [-20, 60], [60, -100]] },
  { id: 'kar', name: 'Karkhana', bn: 'কারখানা', x: -40, z: -200, r: 58, y: 8 },
  { id: 'college', name: 'Kalchor College', bn: 'কলেজ', x: -300, z: -310, r: 46, y: 11 },
  { id: 'sena', name: 'Sena Camp', bn: 'সেনা ক্যাম্প', x: -540, z: 110, r: 50, y: 6, gates: [[50, 0], [0, 50], [0, -50]] },
  { id: 'bidyut', name: 'Bidyut Kendra', bn: 'বিদ্যুৎ কেন্দ্র', x: 515, z: -225, r: 48, y: 8 },
  { id: 'ghonta', name: 'Ghontaghor', bn: 'ঘণ্টাঘর', x: 290, z: 205, r: 46, y: 6 },
  { id: 'raj', name: 'Rajbari', bn: 'রাজবাড়ি', x: -190, z: 400, r: 50, y: 6 },
  { id: 'jele', name: 'Jele Para', bn: 'জেলে পাড়া', x: -565, z: -235, r: 34, y: 2.3 },
];
// Sandbar out at sea where everybody waits for the plane. Not a place to land, so it is kept out of POIS.
const START = { id: 'start', name: 'Shuru Char', bn: 'শুরুর চর', x: 636, z: 636, r: 62, y: 2.1 };
const PLACE = Object.fromEntries(POIS.map(p => [p.id, p]));
// [from, to, paved]
const ROADS = [
  [0, 9, 1], [9, 2, 1], [9, 13, 1], [0, 11, 1], [11, 7, 1], [7, 12, 1], [0, 10, 1], [0, 15, 1], [15, 8, 1], [10, 14, 1], [0, 16, 1], [16, 1, 1], [9, 5, 1], [10, 4, 1],
  [7, 6, 0], [6, 3, 0], [3, 14, 0], [12, 17, 0], [17, 2, 0], [5, 13, 0], [5, 16, 0], [8, 1, 0], [8, 4, 0], [12, 2, 0], [11, 6, 0], [3, 10, 0], [15, 10, 0],
];
const HILLS = [[60, -470, 62, 14000], [385, -365, 22, 16000], [-440, -385, 36, 9000], [480, 295, 32, 8000], [-85, 235, 17, 5200], [240, -270, 26, 5600], [-300, 165, 14, 4200], [150, 480, 15, 4000], [-480, 390, 22, 5000]];

function hash2(x, z) { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), u = smooth(0, 1, x - ix), v = smooth(0, 1, z - iz);
  return lerp(lerp(hash2(ix, iz), hash2(ix + 1, iz), u), lerp(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), u), v);
}
const fbm = (x, z) => noise2(x, z) * .55 + noise2(x * 2.1 + 9, z * 2.1) * .28 + noise2(x * 4.3, z * 4.3 + 5) * .17;

// ---------------------------------------------------------------- river
const RIVER_Z = -170, riverX = z => 150 + Math.sin(z * .0085) * 55 + Math.sin(z * .021) * 14, LAKE = { x: riverX(RIVER_Z), z: RIVER_Z - 14, r: 34 };
const riverDist = (x, z) => Math.min(z > RIVER_Z ? Math.abs(x - riverX(z)) : 1e3, Math.max(0, Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r + 8));
const riverK = (x, z) => 1 - smooth(7, 20, riverDist(x, z));

function rawHeight(x, z, dry) {
  const d = Math.hypot(x, z), a = Math.atan2(z, x), R = ISLAND + Math.sin(a * 3 + .6) * 30 + Math.sin(a * 5 + 2) * 20 + Math.sin(a * 9) * 9;
  let h = 6 + (fbm(x * .0055 + 10, z * .0055 + 4) - .5) * 24 + (fbm(x * .03, z * .03) - .5) * 3.2;
  for (const [hx, hz, H, s] of HILLS) { const q = (x - hx) ** 2 + (z - hz) ** 2; if (q < s * 6) h += H * Math.exp(-q / s) * (.86 + noise2(x * .05, z * .05) * .28); }
  if (h < 2.6) h = 2.6 + (h - 2.6) * .22;
  for (const p of POIS) { const pd = Math.hypot(x - p.x, z - p.z), f = p.r + 26 + p.y * .3; if (pd < f) h = lerp(h, p.y, 1 - smooth(p.r + 2, f, pd)); }
  h = lerp(h, -6, smooth(R - 40, R + 16, d)); if (d > R + 16) h -= Math.min(40, (d - R - 16) * .9);
  const g = PLACE.ghat; if (z > g.z + 40) h = lerp(h, -5, smooth(g.z + 43, g.z + 51, z) * (1 - smooth(60, 95, Math.abs(x - g.x)))); // deep water at the quay
  const sd = Math.hypot(x - START.x, z - START.z) + (noise2(x * .06, z * .06) - .5) * 13, sr = START.r; if (sd < sr + 45) h = lerp(lerp(START.y, -5, smooth(sr - 17, sr + 7, sd)), h, smooth(sr + 7, sr + 45, sd));
  return dry ? h : lerp(h, Math.min(h, -1.25), riverK(x, z));
}
function groundH(x, z) {
  const gx = clamp((x / HSIZE + .5) * HN, 0, HN - .001), gz = clamp((z / HSIZE + .5) * HN, 0, HN - .001);
  const ix = gx | 0, iz = gz | 0, u = gx - ix, v = gz - iz, i = iz * (HN + 1) + ix;
  const a = HGT[i], d = HGT[i + 1], b = HGT[i + HN + 1], c = HGT[i + HN + 2];
  return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
}

// ---------------------------------------------------------------- roads
// ROADMAP holds metres to the road edge (negative = on the road): channel 0 paved, channel 1 dirt.
const RN = 1024, ROADMAP = [new Float32Array(RN * RN).fill(12), new Float32Array(RN * RN).fill(12)], BRIDGES = [], ROADPTS = [];
function roadAt(ch, x, z) {
  const gx = clamp((x / HSIZE + .5) * RN - .5, 0, RN - 1.001), gz = clamp((z / HSIZE + .5) * RN - .5, 0, RN - 1.001), i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, M = ROADMAP[ch], k = j * RN + i;
  return (M[k] * (1 - u) + M[k + 1] * u) * (1 - v) + (M[k + RN] * (1 - u) + M[k + RN + 1] * u) * v;
}
const roadDist = (x, z) => Math.min(roadAt(0, x, z), roadAt(1, x, z));
function paintRoad(x, z, hw, ch) {
  const s = HSIZE / RN, R = hw + 12, i0 = Math.max(0, Math.floor((x - R) / s + RN / 2)), i1 = Math.min(RN - 1, Math.ceil((x + R) / s + RN / 2)), j0 = Math.max(0, Math.floor((z - R) / s + RN / 2)), j1 = Math.min(RN - 1, Math.ceil((z + R) / s + RN / 2)), M = ROADMAP[ch];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot((i + .5 - RN / 2) * s - x, (j + .5 - RN / 2) * s - z) - hw, k = j * RN + i; if (d < M[k]) M[k] = d; }
}
// Where a road meets a place: the nearest gate, or the rim on that side
function mouth(p, to) {
  if (p.gates) return p.gates.map(g => ({ x: p.x + g[0], z: p.z + g[1] })).sort((a, b) => Math.hypot(a.x - to.x, a.z - to.z) - Math.hypot(b.x - to.x, b.z - to.z))[0];
  const d = Math.hypot(to.x - p.x, to.z - p.z), k = p.r * .96 / d; return { x: p.x + (to.x - p.x) * k, z: p.z + (to.z - p.z) * k };
}

function buildMap() {
  const N = HN + 1, S = HSIZE / HN, near = new Float32Array(N * N).fill(99), want = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) HGT[j * N + i] = rawHeight((i / HN - .5) * HSIZE, (j / HN - .5) * HSIZE);
  for (const [a, b, paved] of ROADS) {
    const A = mouth(POIS[a], POIS[b]), B = mouth(POIS[b], POIS[a]), dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz), n = Math.ceil(L), hw = paved ? 3.6 : 2.3, amp = Math.min(20, L * .06) * (hash2(a, b) > .5 ? 1 : -1), P = [];
    for (let i = 0; i <= n; i++) { const t = i / n, q = Math.sin(t * Math.PI * 2) * amp * Math.sin(t * Math.PI); P.push({ x: A.x + dx * t - dz / L * q, z: A.z + dz * t + dx / L * q }); }
    // level the road along its length, then hold it flat across the river
    let H = P.map(p => Math.max(2, rawHeight(p.x, p.z, true))); for (let k = 0; k < 2; k++) { const w = 14, sum = [0]; for (const h of H) sum.push(sum[sum.length - 1] + h); H = H.map((_, i) => { const lo = Math.max(0, i - w), hi = Math.min(n, i + w); return (sum[hi + 1] - sum[lo]) / (hi - lo + 1); }); }
    const wet = P.map(p => riverK(p.x, p.z) > .01); for (let i = 0; i <= n; i++) if (wet[i] && !wet[i - 1]) {
      let e = i; while (e < n && wet[e + 1]) e++; const i0 = Math.max(0, i - 2), i1 = Math.min(n, e + 2), y = Math.max(H[i0], H[i1], 3.4), raw = H.slice();
      for (let k = 0; k <= n; k++) { const o = k < i0 ? i0 - k : k > i1 ? k - i1 : 0; if (o < 55) H[k] = lerp(y, raw[k], smooth(0, 55, o)); } BRIDGES.push({ a: P[i0], b: P[i1], y, hw }); i = e;
    }
    P.forEach((p, i) => {
      if (!wet[i]) paintRoad(p.x, p.z, hw, paved ? 0 : 1); if (i % 2) return; const R = hw + 10, i0 = Math.ceil((p.x - R) / S + HN / 2), i1 = Math.floor((p.x + R) / S + HN / 2), j0 = Math.ceil((p.z - R) / S + HN / 2), j1 = Math.floor((p.z + R) / S + HN / 2);
      for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const d = Math.hypot((q - HN / 2) * S - p.x, (j - HN / 2) * S - p.z) - hw, k = j * N + q; if (d < near[k]) { near[k] = d; want[k] = H[i]; } }
    });
    ROADPTS.push({ P, hw, a, b });
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i; if (near[k] > 10) continue; const x = (i - HN / 2) * S, z = (j - HN / 2) * S; let w = (1 - smooth(2.4, 10, near[k])) * (1 - smooth(0, .25, riverK(x, z)));
    for (const p of POIS) w *= smooth(p.r - 4, p.r + 5, Math.hypot(x - p.x, z - p.z)); HGT[k] = lerp(HGT[k], want[k], w);
  }
  // streets inside the town, camp road and the runway
  const line = (x0, z0, x1, z1, hw, ch = 0) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0)); for (let i = 0; i <= n; i++) paintRoad(lerp(x0, x1, i / n), lerp(z0, z1, i / n), hw, ch); };
  const s = PLACE.shohor, g = PLACE.ghati, c = PLACE.sena; line(s.x - 88, s.z, s.x + 88, s.z, 3.6); line(s.x, s.z - 88, s.x, s.z + 88, 3.6); line(g.x - 108, g.z, g.x + 108, g.z, 9); line(g.x - 20, g.z, g.x - 20, g.z + 60, 3.6); line(g.x + 60, g.z, g.x + 60, g.z - 100, 3.6); line(c.x - 30, c.z, c.x + 50, c.z, 3.2, 1); line(c.x, c.z - 50, c.x, c.z + 50, 2.4, 1);
}
