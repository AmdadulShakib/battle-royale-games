'use strict';
// RONOJOY — game rules and content tables. Tune the game from this file.
const CFG = {
  PLAYERS: 48, SQUAD: 4,
  MAX_HP: 200, MAX_EN: 200,
  WARMUP: 24, PLANE_ALT: 270, PLANE_SPEED: 33, PLANE_HALF: 790,
  SKY_FALL: 26, SKY_DIVE: 52, SKY_STEER: 34, CHUTE_OPEN: 78, CHUTE_FALL: 8.5, CHUTE_DIVE: 14, CHUTE_STEER: 16, ZIP: 24, // falling: slow glide, head-first dive, sideways speed
  GRAVITY: -22, JUMP: 7.6, WALK: 4.4, SPRINT: 6.9, CROUCH: 2.4, PRONE: 1.2, ADS: 2.9, KNOCKED: 1.0,
  SLIDE: 9.6, SLIDE_T: .85, SLIDE_CD: 1.1, CLIMB: 2.4, GRAB: 1.55, // slide speed and seconds; highest ledge reached from the ground and in mid jump
  RADIUS: 0.38, REVIVE: 5, BLEED: 40,
  WALL_HP: 460, FOV: 62,
  ZONE: [ // seconds to wait, seconds to close, final radius, damage per second
    { wait: 100, shrink: 65, r: 420, dps: 2 }, { wait: 70, shrink: 55, r: 240, dps: 4 },
    { wait: 50, shrink: 45, r: 125, dps: 8 }, { wait: 36, shrink: 35, r: 55, dps: 13 },
    { wait: 25, shrink: 28, r: 16, dps: 20 }, { wait: 12, shrink: 25, r: 0.5, dps: 30 },
  ],
  ZONE_START: 860, ZONE_EDGE: 705, // the storm waits out at sea, then closes in from the coast
  DROPS: [95, 190, 290, 380],
  RIDES: { road: 34, stable: 9 }, // how many of the parking spots are filled each match
};

// Operators: each brings one skill. Passive skills can also be equipped as perks by others.
const OPERATORS = {
  rudro:   { name: 'RUDRO', role: 'River pilot', kind: 'active', skill: 'Tide Rush', cd: 45, dur: 5, price: 0,
    desc: 'You and squadmates within 8 m move 30% faster for 5 seconds.', tint: '#3f6f78', dark: '#16282c', scarf: '#c8321f' },
  shefali: { name: 'SHEFALI', role: 'Field medic', kind: 'active', skill: 'Healing Lantern', cd: 55, dur: 9, price: 0,
    desc: 'Set down a lantern that heals squadmates within 6 m, 10 HP a second for 9 seconds.', tint: '#b9a98a', dark: '#4a3f30', scarf: '#2f7d5b' },
  mizan:   { name: 'MIZAN', role: 'Tin smith', kind: 'passive', skill: 'Double Rivet', price: 0,
    desc: 'Tin walls have 50% more HP, and you land with two extra.', tint: '#8a6a3c', dark: '#33261a', scarf: '#e0a02a' },
  tara:    { name: 'TARA', role: 'Runner', kind: 'passive', skill: 'Light Feet', price: 0,
    desc: 'Sprint 8% faster.', tint: '#6d3b4a', dark: '#26161d', scarf: '#f0e6cf' },
  nishi:   { name: 'NISHI', role: 'Night scout', kind: 'active', skill: 'Fireflies', cd: 50, dur: 6, price: 1200,
    desc: 'Release fireflies that mark every enemy within 55 m for 6 seconds.', tint: '#39405e', dark: '#13162a', scarf: '#a9d43c' },
  borhan:  { name: 'BORHAN', role: 'Ship breaker', kind: 'active', skill: 'Hull Plate', cd: 50, dur: 6, price: 1500,
    desc: 'Take 50% less damage from the front for 6 seconds.', tint: '#7d4a2e', dark: '#2a1a12', scarf: '#5b6b73' },
  joya:    { name: 'JOYA', role: 'Marksman', kind: 'passive', skill: 'Steady Hand', price: 900,
    desc: 'Weapon recoil is 20% lower.', tint: '#4c6b3a', dark: '#1a2614', scarf: '#d8602a' },
  kabir:   { name: 'KABIR', role: 'Paramedic', kind: 'passive', skill: 'Quick Hands', price: 900,
    desc: 'Use healing items 30% faster and revive 35% faster.', tint: '#5d6670', dark: '#1e2328', scarf: '#ffffff' },
};
const OP_IDS = Object.keys(OPERATORS);

const AMMO = { light: 'Light', rifle: 'Rifle', shell: 'Shells', heavy: 'Heavy' };
// dmg per hit, rpm, near/far = damage falloff range in metres, rv/rh = recoil in radians, dr = which way the spray drifts, hip/ads = spread, ap = share of armour ignored,
// modes = fire modes (B switches), gap = pause between bursts, rel = seconds to reload (each shell for load 'shell'), act = worked by hand after every shot,
// eq = seconds to draw, at = seconds to aim, mob = running speed with it in hand, w = how often it is found (0: supply trunks only), no = attachment slots it lacks,
// zoom + lens = sight built into the gun, quiet = share of the noise, car/wall = extra damage to rides and tin walls, pierce = goes through wood and tin
const GUNS = {
  chorui:    { name: 'Glock 17', cls: 'Pistol', ammo: 'light', dmg: 27, rpm: 360, mag: 15, rel: 1.3, near: 14, far: 45, rv: .013, rh: .005, dr: .2, hip: .022, ads: .006, modes: ['semi'], zoom: 1.25, rar: 0, eq: .28, at: .13, mob: 1.06, w: 9, info: 'A 9 mm service pistol. Light, quick to draw and easy to control.' },
  tuntuni:   { name: 'Glock 18C', cls: 'Pistol', ammo: 'light', dmg: 18, rpm: 950, mag: 20, rel: 1.5, near: 9, far: 30, rv: .014, rh: .009, dr: -.4, hip: .034, ads: .014, modes: ['auto', 'semi'], zoom: 1.2, rar: 1, eq: .32, at: .14, mob: 1.05, w: 6, info: 'A machine pistol. Empties its magazine in just over a second, so stay close.' },
  shalik:    { name: 'Desert Eagle', cls: 'Pistol', ammo: 'rifle', dmg: 62, rpm: 170, mag: 7, rel: 1.7, near: 22, far: 70, rv: .046, rh: .012, dr: .3, hip: .036, ads: .006, ap: .25, modes: ['semi'], zoom: 1.3, rar: 2, eq: .4, at: .18, mob: 1.03, w: 4, info: 'A gas-operated .50 hand cannon. Huge punch, huge kick, seven rounds.' },
  bolta:     { name: 'MAC-10', cls: 'SMG', ammo: 'light', dmg: 22, rpm: 850, mag: 30, rel: 1.8, near: 16, far: 55, rv: .0082, rh: .006, dr: .3, hip: .024, ads: .010, modes: ['auto', 'semi'], zoom: 1.3, rar: 1, eq: .4, at: .17, mob: 1.04, w: 11, info: 'A stamped steel machine gun the size of a lunch box. Fast and hard to hold steady.' },
  jhinuk:    { name: 'MP5', cls: 'SMG', ammo: 'light', dmg: 27, rpm: 720, mag: 30, rel: 2.0, near: 22, far: 70, rv: .0068, rh: .0036, dr: -.1, hip: .021, ads: .006, modes: ['auto', 'burst', 'semi'], zoom: 1.35, rar: 1, eq: .42, at: .18, mob: 1.03, w: 10, info: 'Fires from a closed bolt with a roller delay, which makes it the most accurate SMG.' },
  doyel:     { name: 'UMP45', cls: 'SMG', ammo: 'light', dmg: 34, rpm: 520, mag: 25, rel: 2.1, near: 26, far: 80, rv: .0086, rh: .003, dr: 0, hip: .022, ads: .007, modes: ['auto', 'semi'], zoom: 1.35, rar: 1, eq: .44, at: .19, mob: 1.02, w: 9, info: 'Slow, heavy .45 rounds. Hits hard for an SMG and climbs straight up.' },
  tota:      { name: 'P90', cls: 'SMG', ammo: 'light', dmg: 22, rpm: 900, mag: 50, rel: 2.7, near: 18, far: 60, rv: .0062, rh: .0044, dr: .2, hip: .02, ads: .009, ap: .15, modes: ['auto', 'semi'], zoom: 1.5, lens: 'dot', rar: 2, eq: .42, at: .17, mob: 1.03, no: ['mag', 'stock', 'grip'], w: 6, info: 'Fifty rounds lie flat along the top. Small armour piercing bullets and a sight built in.' },
  moumachi:  { name: 'Vector', cls: 'SMG', ammo: 'light', dmg: 20, rpm: 1150, mag: 25, rel: 1.7, near: 14, far: 45, rv: .0052, rh: .0048, dr: .1, hip: .022, ads: .009, modes: ['auto', 'burst', 'semi'], zoom: 1.35, rar: 2, eq: .4, at: .16, mob: 1.04, w: 6, info: 'The bolt slides downward and cancels the kick. The fastest gun on the island.' },
  baaj:      { name: 'M4A1', cls: 'Assault', ammo: 'rifle', dmg: 32, rpm: 700, mag: 30, rel: 2.1, near: 45, far: 150, rv: .0098, rh: .0042, dr: .1, hip: .022, ads: .0034, modes: ['auto', 'burst', 'semi'], zoom: 1.5, rar: 2, eq: .5, at: .22, mob: 1, w: 12, info: 'A light 5.56 rifle. Accurate, steady and takes every attachment.' },
  shimul:    { name: 'AK47', cls: 'Assault', ammo: 'rifle', dmg: 41, rpm: 600, mag: 30, rel: 2.4, near: 45, far: 150, rv: .0152, rh: .0068, dr: .45, hip: .027, ads: .0046, ap: .12, modes: ['auto', 'semi'], zoom: 1.5, rar: 2, eq: .52, at: .24, mob: .99, w: 11, info: 'Heavy 7.62 rounds and a long stroke piston. Hits hard, kicks up and to the right.' },
  kakatua:   { name: 'SCAR-L', cls: 'Assault', ammo: 'rifle', dmg: 37, rpm: 590, mag: 25, rel: 2.2, near: 50, far: 165, rv: .0108, rh: .0034, dr: -.1, hip: .024, ads: .0034, ap: .06, modes: ['auto', 'semi'], zoom: 1.5, rar: 2, eq: .52, at: .24, mob: .99, w: 9, info: 'A special forces rifle with a slow, even rate of fire. Easy to keep on target.' },
  bokul:     { name: 'FAMAS', cls: 'Assault', ammo: 'rifle', dmg: 34, rpm: 1000, mag: 25, rel: 2.5, near: 48, far: 155, rv: .0085, rh: .0036, dr: .15, hip: .023, ads: .0032, gap: .24, modes: ['burst', 'semi'], zoom: 1.5, rar: 2, eq: .46, at: .21, mob: 1.01, no: ['stock', 'grip'], w: 7, info: 'A bullpup that fires three rounds before you feel the kick. Every burst counts.' },
  palash:    { name: 'AUG', cls: 'Assault', ammo: 'rifle', dmg: 31, rpm: 720, mag: 30, rel: 2.5, near: 52, far: 170, rv: .0088, rh: .0036, dr: -.15, hip: .025, ads: .0028, modes: ['auto', 'semi'], zoom: 2, lens: 'x2', rar: 3, eq: .46, at: .22, mob: 1, no: ['stock', 'grip'], w: 5, info: 'A full length barrel in a short bullpup body, with a 2x sight in the carry handle.' },
  krishna:   { name: 'Groza', cls: 'Assault', ammo: 'rifle', dmg: 45, rpm: 700, mag: 30, rel: 2.6, near: 45, far: 150, rv: .0128, rh: .0056, dr: .2, hip: .023, ads: .004, ap: .18, modes: ['auto', 'semi'], zoom: 1.5, rar: 4, eq: .46, at: .21, mob: 1.01, no: ['stock'], w: .5, info: 'A close quarters bullpup with rifle power. Mostly found in supply trunks.' },
  garo:      { name: 'M249', cls: 'LMG', ammo: 'rifle', dmg: 33, rpm: 750, mag: 100, rel: 4.6, near: 45, far: 160, rv: .012, rh: .007, dr: -.2, hip: .036, ads: .006, modes: ['auto'], zoom: 1.45, rar: 2, eq: .75, at: .34, mob: .92, no: ['stock'], w: 5, info: 'Belt fed from a box of one hundred. Lie down and it hardly moves.' },
  dhak:      { name: 'PKM', cls: 'LMG', ammo: 'rifle', dmg: 47, rpm: 550, mag: 75, rel: 5.4, near: 55, far: 190, rv: .0165, rh: .009, dr: .25, hip: .042, ads: .0062, ap: .22, modes: ['auto'], zoom: 1.45, rar: 3, eq: .85, at: .38, mob: .88, no: ['stock', 'mag'], car: 1.6, wall: 1.8, w: 1.4, info: 'A general purpose machine gun with full power rounds. Tears up rides and tin walls.' },
  dhol:      { name: 'M870', cls: 'Shotgun', ammo: 'shell', dmg: 19, pellets: 9, rpm: 72, mag: 6, rel: .56, load: 'shell', act: 'pump', near: 9, far: 28, rv: .04, rh: .01, dr: .1, hip: .058, ads: .045, modes: ['semi'], zoom: 1.2, rar: 1, eq: .5, at: .2, mob: 1, w: 9, info: 'A pump action loaded one shell at a time. You can fire before it is full.' },
  dotara:    { name: 'Double Barrel', cls: 'Shotgun', ammo: 'shell', dmg: 21, pellets: 11, rpm: 260, mag: 2, rel: 2.1, near: 7, far: 22, rv: .05, rh: .016, dr: -.2, hip: .068, ads: .056, modes: ['semi'], zoom: 1.2, rar: 1, eq: .42, at: .17, mob: 1.02, w: 6, info: 'A double barrel. Two blasts almost at once, then break it open and reload.' },
  madol:     { name: 'AA-12', cls: 'Shotgun', ammo: 'shell', dmg: 14, pellets: 8, rpm: 240, mag: 12, rel: 3, near: 8, far: 24, rv: .03, rh: .012, dr: .3, hip: .062, ads: .05, modes: ['auto', 'semi'], zoom: 1.2, rar: 3, eq: .6, at: .24, mob: .95, w: 3, info: 'An automatic shotgun with a drum. Weaker pellets, but they never stop.' },
  bok:       { name: 'SKS', cls: 'Marksman', ammo: 'rifle', dmg: 52, rpm: 320, mag: 10, rel: 2.3, near: 80, far: 220, rv: .02, rh: .006, dr: .25, hip: .036, ads: .002, ap: .12, modes: ['semi'], zoom: 1.6, rar: 2, eq: .58, at: .27, mob: .98, w: 6, info: 'A wooden semi-automatic carbine loaded from a ten round clip. Put any scope on it.' },
  machranga: { name: 'SVD', cls: 'Marksman', ammo: 'rifle', dmg: 64, rpm: 230, mag: 10, rel: 2.5, near: 95, far: 260, rv: .024, rh: .006, dr: .3, hip: .04, ads: .0014, ap: .18, modes: ['semi'], zoom: 4, lens: 'x4', rar: 3, eq: .62, at: .3, mob: .96, w: 3.4, info: 'A long squad sniper rifle with its own 4x scope. Fast follow-up shots.' },
  gangchil:  { name: 'VSS', cls: 'Marksman', ammo: 'light', dmg: 40, rpm: 620, mag: 15, rel: 2.2, near: 50, far: 150, rv: .013, rh: .005, dr: -.2, hip: .032, ads: .0026, ap: .2, modes: ['semi', 'auto'], zoom: 3, lens: 'x4', quiet: .18, rar: 3, eq: .5, at: .25, mob: 1, no: ['muzzle', 'stock'], w: 3, info: 'The whole barrel is a silencer and the heavy 9 mm rounds fly below the speed of sound.' },
  chil:      { name: 'Kar98k', cls: 'Sniper', ammo: 'heavy', dmg: 122, rpm: 46, mag: 5, rel: 2.9, act: 'bolt', near: 130, far: 360, rv: .044, rh: .009, dr: .1, hip: .065, ads: .0008, ap: .22, modes: ['semi'], zoom: 4, lens: 'x4', rar: 2, eq: .62, at: .3, mob: .98, w: 3.2, info: 'An old bolt action in a full walnut stock. Lighter than the big snipers.' },
  shokun:    { name: 'AWM', cls: 'Sniper', ammo: 'heavy', dmg: 158, rpm: 40, mag: 5, rel: 3.3, act: 'bolt', near: 170, far: 450, rv: .05, rh: .01, dr: .1, hip: .07, ads: .0004, ap: .35, modes: ['semi'], zoom: 6, lens: 'x8', rar: 4, eq: .78, at: .36, mob: .93, w: .8, info: 'A magnum bolt action made for very long shots. One to the head ends it.' },
  kaman:     { name: 'M82A1', cls: 'Sniper', ammo: 'heavy', dmg: 170, rpm: 75, mag: 5, rel: 4, near: 200, far: 500, rv: .07, rh: .02, dr: .3, hip: .09, ads: .0008, ap: .5, modes: ['semi'], zoom: 6, lens: 'x8', rar: 4, eq: 1, at: .44, mob: .84, car: 4, wall: 6, pierce: true, w: 0, info: 'A .50 anti-material rifle. Goes through wood and tin and wrecks rides. Supply trunks only.' },
};
for (const id in GUNS) GUNS[id].auto = GUNS[id].modes[0] !== 'semi';
const MODES = { auto: 'Auto', burst: 'Burst', semi: 'Single' };
const KNIFE = 3; // weapon slots: 0 and 1 long guns, 2 pistol, 3 dao
const HEAD_MULT = { Pistol: 2, SMG: 1.9, Assault: 2, LMG: 1.9, Shotgun: 1.4, Marksman: 2.2, Sniper: 2.6 };
const MELEE = { name: 'Machete', dmg: 60, rate: .62, range: 2.3 };
// paint for the guns: name, price, rarity. The patterns are in worn.js; the first one is the plain gun
const SKINS = [['Factory', 0, 0], ['River Camo', 150, 1], ['Nokshi', 250, 2], ['Tiger', 400, 3], ['Rickshaw Art', 500, 3], ['Night Sky', 650, 4], ['Royal Gold', 800, 4]];
const RARITY = ['#b9c0bb', '#7fc08a', '#5aa9d6', '#b588e0', '#f2b134'];

// Attachments. rv, rh, hip, at, rel, mag, sway, noise multiply the gun's own numbers. cls = only for these classes, not = never for these.
const ATTACH = {
  dot:    { name: 'Red dot', slot: 'scope', zoom: 1.5, lens: 'dot', rar: 1, info: 'Clear aim up close' },
  scope2: { name: '2x scope', slot: 'scope', zoom: 2.2, lens: 'x2', rar: 2, info: '2x zoom' },
  scope4: { name: '4x scope', slot: 'scope', zoom: 4, lens: 'x4', rar: 3, not: ['Pistol', 'Shotgun'], info: '4x zoom' },
  scope8: { name: '8x scope', slot: 'scope', zoom: 8, lens: 'x8', rar: 4, not: ['Pistol', 'Shotgun', 'SMG'], info: '4x to 8x zoom, turn the wheel' },
  muzzle: { name: 'Compensator', slot: 'muzzle', rv: .84, rh: .86, rar: 2, not: ['Shotgun'], info: '16% less kick' },
  silent: { name: 'Silencer', slot: 'muzzle', noise: .3, rv: .95, rar: 3, not: ['Shotgun'], info: 'Quiet shots, no flash or tracer' },
  choke:  { name: 'Choke', slot: 'muzzle', hip: .74, ads: .74, rar: 1, cls: ['Shotgun'], info: '26% tighter pellets' },
  grip:   { name: 'Foregrip', slot: 'grip', rv: .84, rh: .92, rar: 1, info: '16% less climb' },
  gripa:  { name: 'Angled grip', slot: 'grip', at: .7, rh: .76, rar: 2, info: 'Aims 30% faster, less side kick' },
  mag:    { name: 'Extended mag', slot: 'mag', mag: 1.4, rar: 2, info: '40% more rounds' },
  magq:   { name: 'Quick mag', slot: 'mag', rel: .72, rar: 1, info: 'Reloads 28% faster' },
  stock:  { name: 'Tactical stock', slot: 'stock', rv: .92, hip: .84, sway: .55, rar: 2, info: 'Steadier hip fire and scope' },
};
const SLOTS = { scope: 'Scope', muzzle: 'Muzzle', grip: 'Grip', mag: 'Mag', stock: 'Stock' };
const NOATT = { Pistol: ['grip', 'stock'], Shotgun: ['mag', 'grip'], Sniper: ['grip'], Assault: [], SMG: [], LMG: [], Marksman: [] };
const hasSlot = (id, s) => !NOATT[GUNS[id].cls].includes(s) && !(GUNS[id].no || []).includes(s);
// Does attachment `at` go on gun `id`? A built-in sight only makes room for a stronger scope.
const fits = (id, at) => { const D = GUNS[id], A = ATTACH[at]; return hasSlot(id, A.slot) && !(A.cls && !A.cls.includes(D.cls)) && !(A.not && A.not.includes(D.cls)) && !(A.slot === 'scope' && D.lens && A.zoom <= D.zoom); };
// w = backpack space for each unit
const STACK = {
  light: { name: 'Light ammo', w: .5, n: 45 }, rifle: { name: 'Rifle ammo', w: .7, n: 45 },
  shell: { name: 'Shells', w: 2, n: 10 }, heavy: { name: 'Heavy ammo', w: 3, n: 8 },
  med: { name: 'Medkit', w: 14, n: 1, time: 4.2, hp: 100 }, band: { name: 'Bandage', w: 5, n: 2, time: 1.8, hp: 35 },
  cha: { name: 'Energy flask', w: 6, n: 1, time: 2.2, en: 100 },
  wall: { name: 'Tin wall', w: 12, n: 1 }, nade: { name: 'Grenade', w: 12, n: 1 }, smoke: { name: 'Smoke', w: 9, n: 1 }, flash: { name: 'Flash', w: 9, n: 1 },
};
const PACK_CAP = [130, 210, 270, 340];
const VEST = { red: [0, .28, .40, .52], dur: [0, 130, 180, 240] };
const HELM = { red: [0, .25, .38, .50], dur: [0, 80, 120, 170] };

// Rides. hp, top speed in m/s, acc and brk in m/s², off = speed kept off the road, grip = how fast sideways sliding stops, hold = cornering limit in m/s²,
// steer = wheel angle, wb = wheelbase, tw = half track (0 for two in a line), hx hz hy = half width, half length, height, by = height that stops bullets,
// r and c = collision circles along the length, ram = damage to people it hits, cam = camera distance and height, aim = camera height when a passenger aims
// seats: p = hips, f = feet (left, right), g = hands on the wheel or bar, lean = how far the body bends forward. The first seat drives.
const VEHICLES = {
  jeep: { name: 'Jeep', hp: 950, top: 20.5, acc: 9.5, brk: 17, off: .93, grip: 6.5, hold: 13, steer: .6, wb: 2.27, tw: .8, hx: .95, hz: 1.9, hy: 1.12, by: 1, r: .9, c: [-.9, .05, 1.05], mass: 1.5, ram: 1, open: true, loud: 1, pitch: 62, cam: [6.8, 2.1], aim: 2.2, paint: ['#5d6b3a', '#a8552e', '#45606c', '#b59a5e'],
    seats: [{ p: [.45, .98, .4], f: [[.34, .68, -.2], [.55, .68, -.2]], g: [[.28, 1.22, .15], [.62, 1.22, .15]] }, { p: [-.45, .98, .4], f: [[-.56, .68, -.2], [-.35, .68, -.2]] }, { p: [.25, 1, 1.38], f: [[.15, .68, .86], [.35, .68, .86]] }, { p: [-.25, 1, 1.38], f: [[-.35, .68, .86], [-.15, .68, .86]] }] },
  car: { name: 'Off-roader', hp: 750, top: 25.5, acc: 9, brk: 18, off: .72, grip: 5.4, hold: 14, steer: .55, wb: 2.38, tw: .75, hx: .92, hz: 2.05, hy: 1.9, by: 1.25, r: .9, c: [-1.05, 0, 1.15], mass: 1.3, ram: 1, loud: .8, pitch: 74, cam: [6.7, 2.2], aim: 2.35, paint: ['#59643c', '#96382a', '#c9c1aa', '#3f647e', '#b98a34'],
    seats: [{ p: [.38, .9, .16], f: [[.28, .64, -.42], [.48, .64, -.42]], g: [[.21, 1.2, -.09], [.55, 1.2, -.09]] }, { p: [-.38, .9, .16], f: [[-.48, .64, -.42], [-.28, .64, -.42]] }, { p: [.34, .92, 1], f: [[.24, .64, .5], [.44, .64, .5]] }, { p: [-.34, .92, 1], f: [[-.44, .64, .5], [-.24, .64, .5]] }] },
  cng: { name: 'Auto Rickshaw', hp: 550, top: 15.5, acc: 7, brk: 14, off: .8, grip: 7, hold: 10, steer: .7, wb: 1.95, tw: .5, hx: .7, hz: 1.42, hy: 1.8, by: 1, r: .7, c: [-.7, .1, .75], mass: .8, ram: .8, open: true, loud: .9, pitch: 88, cam: [5.4, 1.95], aim: 2.25, paint: ['#2f6b45', '#2f6b45', '#3c6582'],
    seats: [{ p: [0, .8, -.28], f: [[-.22, .56, -.78], [.22, .56, -.78]], g: [[-.3, 1.06, -.71], [.3, 1.06, -.71]] }, { p: [.3, .82, .64], f: [[.22, .56, .2], [.4, .56, .2]] }, { p: [-.3, .82, .64], f: [[-.4, .56, .2], [-.22, .56, .2]] }] },
  bike: { name: 'Motorbike', hp: 420, top: 24.5, acc: 11, brk: 17, off: .85, grip: 9, hold: 15, steer: .5, wb: 1.53, tw: 0, hx: .4, hz: 1.15, hy: 1.05, by: .85, r: .4, c: [-.7, .05, .75], mass: .5, ram: .65, open: true, loud: .85, pitch: 104, cam: [4.7, 1.65], aim: 2.05, paint: ['#93382b', '#34373a', '#3f647e', '#b98a34'],
    seats: [{ p: [0, .88, .2], f: [[-.27, .36, -.16], [.27, .36, -.16]], g: [[-.47, 1.02, -.17], [.47, 1.02, -.17]], lean: .06, wide: .8 }, { p: [0, .92, .56], f: [[-.3, .42, .3], [.3, .42, .3]], lean: .04, wide: 1 }] },
  horse: { name: 'Horse', hp: 420, top: 13, acc: 8, brk: 13, off: .96, grip: 16, hold: 20, steer: .5, wb: 1.1, tw: 0, hx: .34, hz: 1.15, hy: 1.35, by: 1.3, r: .42, c: [-.8, 0, .62], mass: .6, ram: .55, open: true, horse: true, loud: 0, pitch: 0, cam: [5.2, 2.2], aim: 2.6, paint: [[.4, .17, .085, .07, .045, .035, 1], [.62, .33, .15, .5, .3, .15, 1], [.075, .066, .064, .035, .032, .032, 1], [.95, .95, .95, .55, .55, .55, 1], [1.02, .92, .8, .95, .92, .85]],
    seats: [{ p: [0, 1.66, .06], f: [[-.37, .965, -.03], [.37, .965, -.03]], g: [[-.07, 1.66, -.4], [.07, 1.66, -.4]], lean: .12, wide: 1.3 }] },
};

const TIERS = [['Rookie', 0, '#a9a18c'], ['Bronze', 300, '#cd8250'], ['Silver', 700, '#c3ced3'], ['Gold', 1200, '#f2b134'], ['Platinum', 1900, '#86d3b8'], ['Diamond', 2800, '#8fd8ea']];
const SQUAD_COL = ['#f2b134', '#5ccf8a', '#62b6ec', '#ef7f56']; // smoke, map arrow and list number of each squad member
// Level from experience points: { n, xp in this level, need for the next }
const levelOf = xp => { let n = 1, need = 200; while (xp >= need) { xp -= need; n++; need = 200 + (n - 1) * 80; } return { n, xp, need }; };
// the same for thumbs
const TIPS_THUMB = ['Push the stick past its rim to run. Slide up to the runner to keep running.', 'Drag from the fire button to follow a target while you shoot.', 'Hold the wall button to choose the spot, let go to build it.', 'Hold the grenade button to see where it will land, let go to throw.', 'Tap the gun you are holding to change between automatic, burst and single shots.', 'Tap the small map to open the big one, then tap a place to mark it.', 'Crouch while running to slide.', 'Drop where nobody else is heading to get a gun first.', 'Smoke hides you from everyone, bots too. Use it to pick up a friend.', 'Supply trunks with orange smoke hold the best gear.', 'The storm hurts more in every round. Leave early.', 'Shotguns win inside houses. Rifles win across fields.'];
const TIPS = ['Look down and hold {KeyW} to dive faster. Look ahead to glide further.', 'Drop where nobody else is heading to get a gun first.', 'Tap {KeyQ} for a tin wall right in front of you. Hold it to choose the spot.', 'Hold {KeyG} to see where a grenade will land. The wheel changes the kind.', 'Smoke hides you from everyone, bots too. Use it to pick up a friend.', 'Look away from a flash and it hardly blinds you.', 'Hold {KeyF} at a trunk to take everything useful.', 'A knocked squadmate can be picked up. Hold {KeyF} next to them.', 'Marksman rifles and high rooftops go well together.', 'Supply trunks with orange smoke hold the best gear.', 'Horses are slower than cars but make no engine noise.', 'Press {KeyM} and click the map to set a marker for your squad.', 'The storm hurts more in every round. Leave early.', 'Shotguns win inside houses. Rifles win across fields.', 'Press {KeyB} to switch between automatic, burst and single shots.', 'Drag attachments onto a gun in the backpack to fit them yourself.', 'Hold Shift while scoped to hold your breath.', 'A silencer keeps bots far away from hearing you.'];
const BOT_NAMES = ('Padma Jhinuk Shaon Tuhin Labib Mim Rafsan Orpa Nayeem Ruma Sajid Bristi Emon Kakon Dipto Sumi Fahim Lota Parvez Moyna Rakib Keya Shuvo Jui Milon Papri Zahid Nodi Anik ' +
  'Champa Topu Shimu Bappi Urmi Sohag Tisha Raju Koli Biplob Mou Shohel Rupa Jamil Tithi Hasib Nila Arif Bonna Rony Sathi').split(' ').map((n, i) => n + ['', '_22', '.bd', 'x', '07'][i % 5]);

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
