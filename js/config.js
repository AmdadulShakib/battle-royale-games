'use strict';
// SHESH DOL — game rules and content tables. Tune the game from this file.
const CFG = {
  PLAYERS: 40, SQUAD: 4,
  MAX_HP: 200, MAX_EN: 200,
  WARMUP: 18, PLANE_ALT: 190, PLANE_SPEED: 34,
  SKY_FALL: 27, SKY_DIVE: 42, SKY_STEER: 20, CHUTE_OPEN: 42, CHUTE_FALL: 8.5, CHUTE_STEER: 14,
  GRAVITY: -22, JUMP: 7.6, WALK: 4.4, SPRINT: 6.9, CROUCH: 2.4, ADS: 2.9, KNOCKED: 1.0,
  RADIUS: 0.38, REVIVE: 5, BLEED: 40,
  WALL_HP: 460, FOV: 62,
  ZONE: [ // seconds to wait, seconds to close, final radius, damage per second
    { wait: 75, shrink: 45, r: 190, dps: 2 }, { wait: 50, shrink: 40, r: 115, dps: 4 },
    { wait: 40, shrink: 35, r: 62, dps: 8 }, { wait: 30, shrink: 30, r: 28, dps: 13 },
    { wait: 22, shrink: 25, r: 9, dps: 20 }, { wait: 12, shrink: 25, r: 0.5, dps: 30 },
  ],
  DROPS: [95, 200, 300],
};

// Operators: each brings one skill. Passive skills can also be equipped as perks by others.
const OPERATORS = {
  rudro:   { name: 'RUDRO', bn: 'রুদ্র', role: 'River pilot', kind: 'active', skill: 'Jowar', cd: 45, dur: 5, price: 0,
    desc: 'You and squadmates within 8 m move 30% faster for 5 seconds.', tint: '#3f6f78', dark: '#16282c', scarf: '#c8321f' },
  shefali: { name: 'SHEFALI', bn: 'শেফালি', role: 'Field medic', kind: 'active', skill: 'Ashroy', cd: 55, dur: 9, price: 0,
    desc: 'Set down a lantern that heals squadmates within 6 m, 10 HP a second for 9 seconds.', tint: '#b9a98a', dark: '#4a3f30', scarf: '#2f7d5b' },
  mizan:   { name: 'MIZAN', bn: 'মিজান', role: 'Tin smith', kind: 'passive', skill: 'Double Rivet', price: 0,
    desc: 'Tin walls have 50% more HP, and you land with two extra.', tint: '#8a6a3c', dark: '#33261a', scarf: '#e0a02a' },
  tara:    { name: 'TARA', bn: 'তারা', role: 'Runner', kind: 'passive', skill: 'Light Feet', price: 0,
    desc: 'Sprint 8% faster.', tint: '#6d3b4a', dark: '#26161d', scarf: '#f0e6cf' },
  nishi:   { name: 'NISHI', bn: 'নিশি', role: 'Night scout', kind: 'active', skill: 'Jonaki', cd: 50, dur: 6, price: 1200,
    desc: 'Release fireflies that mark every enemy within 55 m for 6 seconds.', tint: '#39405e', dark: '#13162a', scarf: '#a9d43c' },
  borhan:  { name: 'BORHAN', bn: 'বোরহান', role: 'Ship breaker', kind: 'active', skill: 'Hull Plate', cd: 50, dur: 6, price: 1500,
    desc: 'Take 50% less damage from the front for 6 seconds.', tint: '#7d4a2e', dark: '#2a1a12', scarf: '#5b6b73' },
  joya:    { name: 'JOYA', bn: 'জয়া', role: 'Marksman', kind: 'passive', skill: 'Steady Hand', price: 900,
    desc: 'Weapon recoil is 20% lower.', tint: '#4c6b3a', dark: '#1a2614', scarf: '#d8602a' },
  kabir:   { name: 'KABIR', bn: 'কবির', role: 'Paramedic', kind: 'passive', skill: 'Quick Hands', price: 900,
    desc: 'Use healing items 30% faster and revive 35% faster.', tint: '#5d6670', dark: '#1e2328', scarf: '#ffffff' },
};
const OP_IDS = Object.keys(OPERATORS);

const AMMO = { light: 'Light', rifle: 'Rifle', shell: 'Shells', heavy: 'Heavy' };
// dmg per hit, rpm, near/far = damage falloff range in metres, rv/rh = recoil in radians
const GUNS = {
  chorui:    { name: 'Chorui P9', cls: 'Pistol', ammo: 'light', dmg: 27, rpm: 360, mag: 15, rel: 1.4, near: 14, far: 45, rv: .013, rh: .005, hip: .022, ads: .006, auto: false, zoom: 1.25, rar: 0, len: .24 },
  bolta:     { name: 'Bolta', cls: 'SMG', ammo: 'light', dmg: 22, rpm: 850, mag: 30, rel: 1.8, near: 16, far: 55, rv: .0075, rh: .0055, hip: .024, ads: .010, auto: true, zoom: 1.3, rar: 1, len: .5 },
  jhinuk:    { name: 'Jhinuk', cls: 'SMG', ammo: 'light', dmg: 27, rpm: 640, mag: 32, rel: 2.0, near: 22, far: 70, rv: .007, rh: .004, hip: .021, ads: .007, auto: true, zoom: 1.35, rar: 1, len: .56 },
  baaj:      { name: 'Baaj', cls: 'Assault', ammo: 'rifle', dmg: 32, rpm: 640, mag: 30, rel: 2.2, near: 45, far: 150, rv: .010, rh: .0045, hip: .022, ads: .0036, auto: true, zoom: 1.5, rar: 2, len: .78 },
  shimul:    { name: 'Shimul', cls: 'Assault', ammo: 'rifle', dmg: 40, rpm: 540, mag: 30, rel: 2.5, near: 45, far: 150, rv: .015, rh: .0065, hip: .027, ads: .0044, auto: true, zoom: 1.5, rar: 2, len: .82 },
  garo:      { name: 'Garo', cls: 'LMG', ammo: 'rifle', dmg: 33, rpm: 660, mag: 75, rel: 4.2, near: 45, far: 160, rv: .012, rh: .007, hip: .034, ads: .006, auto: true, zoom: 1.45, rar: 2, len: .95 },
  dhol:      { name: 'Dhol 12', cls: 'Shotgun', ammo: 'shell', dmg: 19, pellets: 9, rpm: 72, mag: 6, rel: 3.0, near: 9, far: 28, rv: .04, rh: .01, hip: .058, ads: .045, auto: false, zoom: 1.2, rar: 1, len: .8 },
  machranga: { name: 'Machranga', cls: 'Marksman', ammo: 'rifle', dmg: 62, rpm: 230, mag: 12, rel: 2.5, near: 90, far: 240, rv: .024, rh: .006, hip: .04, ads: .0016, auto: false, zoom: 3, rar: 3, len: .98 },
  shokun:    { name: 'Shokun', cls: 'Sniper', ammo: 'heavy', dmg: 150, rpm: 42, mag: 5, rel: 3.2, near: 150, far: 400, rv: .05, rh: .01, hip: .07, ads: .0006, auto: false, zoom: 5, rar: 4, len: 1.15 },
};
const HEAD_MULT = { Pistol: 2, SMG: 1.9, Assault: 2, LMG: 1.9, Shotgun: 1.4, Marksman: 2.2, Sniper: 2.6 };
const MELEE = { name: 'Dao', dmg: 60, rate: .62, range: 2.3 };
const RARITY = ['#b9c0bb', '#7fc08a', '#5aa9d6', '#b588e0', '#f2b134'];

const ATTACH = {
  mag:    { name: 'Extended mag', slot: 'mag', w: 5 }, grip: { name: 'Foregrip', slot: 'grip', w: 5 },
  muzzle: { name: 'Compensator', slot: 'muzzle', w: 5 },
  scope2: { name: '2x scope', slot: 'scope', zoom: 2.2, w: 5 }, scope4: { name: '4x scope', slot: 'scope', zoom: 4, w: 5 },
};
const NOATT = { Pistol: ['grip', 'scope'], Shotgun: ['mag'], Sniper: ['grip'] };
// w = backpack space for each unit
const STACK = {
  light: { name: 'Light ammo', w: .5, n: 45 }, rifle: { name: 'Rifle ammo', w: .7, n: 45 },
  shell: { name: 'Shells', w: 2, n: 10 }, heavy: { name: 'Heavy ammo', w: 3, n: 8 },
  med: { name: 'Medkit', w: 14, n: 1, time: 4.2, hp: 100 }, band: { name: 'Bandage', w: 5, n: 2, time: 1.8, hp: 35 },
  cha: { name: 'Cha flask', w: 6, n: 1, time: 2.2, en: 100 },
  wall: { name: 'Tin wall', w: 12, n: 1 }, nade: { name: 'Grenade', w: 12, n: 1 },
};
const PACK_CAP = [130, 210, 270, 340];
const VEST = { red: [0, .28, .40, .52], dur: [0, 130, 180, 240] };
const HELM = { red: [0, .25, .38, .50], dur: [0, 80, 120, 170] };

const TIERS = [['Mati', 0, '#a98458'], ['Loha', 300, '#9aa6ab'], ['Tama', 700, '#cd8250'], ['Rupa', 1200, '#d5dfe3'], ['Shona', 1900, '#f2b134'], ['Heera', 2800, '#8fd8ea']];
const BOT_NAMES = ('Padma Jhinuk Shaon Tuhin Labib Mim Rafsan Orpa Nayeem Ruma Sajid Bristi Emon Kakon Dipto Sumi Fahim Lota Parvez Moyna Rakib Keya Shuvo Jui Milon Papri Zahid Nodi Anik ' +
  'Champa Topu Shimu Bappi Urmi Sohag Tisha Raju Koli Biplob Mou').split(' ').map((n, i) => n + ['', '_22', '.bd', 'x', '07'][i % 5]);

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
