'use strict';
// Playing on a phone: a stick for the left thumb, an area to look around, and buttons with pictures.
// A button presses the same key a keyboard would, so every rule of the game stays in one place. Every button and most parts of the display can be moved, resized and hidden (Settings, Phone controls, Customize buttons).
const Thumbs = {
  on: false, small: false, ed: false, f: 0, r: 0, far: false, T: new Map(),
  // name: [key, what it is for, when it shows, does dragging from it also turn the view]
  B: {
    fire: ['fire', 'Fire', 'foot seat', 1], fire2: ['fire', 'Fire', 'foot seat', 1], aim: ['aim', 'Aim', 'foot seat', 1], jump: ['Space', 'Jump, climb', 'foot horse'], crouch: ['KeyC', 'Crouch, slide', 'foot'], prone: ['KeyZ', 'Lie down', 'foot'], reload: ['KeyR', 'Reload', 'foot seat'],
    emote: ['KeyH', 'Emotes', 'foot'], wall: ['KeyQ', 'Tin wall', 'foot', 1], bomb: ['KeyG', 'Throw', 'foot', 1], kind: ['kind', 'Change grenade', 'foot'], skill: ['KeyE', 'Operator skill', 'foot'], eye: ['AltLeft', 'Look around', 'foot drive horse', 1],
    out: ['KeyF', 'Get out', 'drive horse seat'], seat: ['KeyC', 'Change seat', 'drive horse seat'], brake: ['Space', 'Handbrake', 'drive'], horn: ['KeyH', 'Horn', 'drive horse'], bag: ['Tab', 'Backpack', 'foot'], pause: ['Escape', 'Pause', '*'],
  },
  // where everything sits: side, distance of the middle from that side, distance from the bottom (minus: from the top), size
  L: {
    stick: ['L', 162, 150, 156], fire: ['R', 216, 186, 128], fire2: ['L', 80, 356, 86], aim: ['R', 78, 308, 84], jump: ['R', 74, 196, 86], crouch: ['R', 76, 96, 76], prone: ['R', 164, 56, 70], reload: ['R', 262, 62, 70], wall: ['R', 346, 138, 84], bomb: ['R', 340, 238, 80], kind: ['R', 412, 238, 56], skill: ['R', 252, 320, 78], eye: ['R', 167, 318, 58],
    emote: ['L', 178, 372, 58], out: ['R', 252, 320, 80], seat: ['R', 74, 196, 72], brake: ['R', 216, 186, 116], horn: ['R', 346, 138, 72], bag: ['R', 116, -46, 66], pause: ['R', 44, -46, 58],
  },
  // parts of the display that can be moved as well, and what they are called
  H: { mini: 'Map', squad: 'Team', feed: 'Kill list', guns: 'Guns', quick: 'Medicine', vitals: 'Health' },
  // ready-made layouts: only what differs from the one above. [side, x, y, size]
  PRE: {
    2: {}, 3: { fire2: ['L', 98, 366, 1.4], emote: ['L', 214, 424, 1], aim: ['R', 84, 322, 1.15], wall: ['R', 350, 140, 1.12], eye: ['R', 178, 330, 1] },
    4: { fire2: ['L', 98, 366, 1.5], emote: ['L', 214, 424, 1], wall: ['L', 330, 262, 1.05], aim: ['R', 82, 412, 1.25], jump: ['R', 80, 300, 1.1], crouch: ['R', 80, 190, 1.1], prone: ['R', 78, 84, 1], fire: ['R', 220, 176, 1.05], reload: ['R', 190, 52, 1], eye: ['R', 188, 372, 1], skill: ['R', 210, 288, .95], bomb: ['R', 346, 150, 1.05], kind: ['R', 424, 150, 1] },
  },
  OFF: ['fire2', 'eye', 'emote', 'kind'], // may be hidden
  get M() { const S = Save.d; return S.huds[S.hud] || (S.huds[S.hud] = {}); },
  // put every button on its place: the player's own layout first, then the one above
  place() {
    if (!this.el) return; const M = this.M, G = this.g, H = (G.H || innerHeight) / (G.z || 1); this.el.style.setProperty('--o', Save.d.set.op);
    for (const n in this.L) { const D = this.L[n], [s, x, y, k, o] = M[n] || [D[0], D[1], D[2], 1], w = D[3] * k * (n === 'stick' ? 1 : Save.d.set.btn), h = n === 'kind' ? w * 1.36 : w; if (n === 'stick') { this.home = [s === 'L' ? x : G.W / G.z - x, y < 0 ? -y : H - y]; this.R = w / 2; const S = this.st.style; S.width = S.height = w + 'px'; S.margin = -w / 2 + 'px'; S.opacity = o || ''; S.setProperty('--w', w); if (![...this.T.values()].some(t => t.stick)) this.back(); continue; }
      const e = this.b[n].style; e.width = w + 'px'; e.height = h + 'px'; e.fontSize = w * .19 + 'px'; e.left = s === 'L' ? x - w / 2 + 'px' : 'auto'; e.right = s === 'R' ? x - w / 2 + 'px' : 'auto'; e.top = y < 0 ? -y - h / 2 + 'px' : 'auto'; e.bottom = y < 0 ? 'auto' : y - h / 2 + 'px'; if (o) e.setProperty('--o', o); else e.removeProperty('--o'); this.b[n].classList.toggle('hid', !!(M[n] && M[n][5])); }
    for (const n in this.H) { const e = $('#' + n).style, m = this.on && M['h_' + n]; e.translate = m ? `${m[0]}px ${m[1]}px` : ''; e.scale = m && m[2] !== 1 ? m[2] : ''; e.opacity = m && m[3] || ''; }
  },
  back() { const S = this.st; S.className = this.ed && this.sel === 'stick' ? 'sel' : ''; S.style.left = this.home[0] + 'px'; S.style.top = this.home[1] + 'px'; S.firstChild.style.transform = ''; },
  // small picture of the layout in use, for the settings
  sketch() { const W = 1385, H = 640, M = this.M, q = (x, y, w, h, t, c = '') => `<i class="${c}" style="left:${(x - w / 2) / W * 100}%;top:${(y - h / 2) / H * 100}%;width:${w / W * 100}%;height:${h / H * 100}%">${t}</i>`; return '<div class="sketch">' + Object.keys(this.L).filter(n => n === 'stick' || (this.B[n][2] + ' *').includes('foot') || this.B[n][2] === '*').filter(n => !(M[n] && M[n][5])).map(n => { const D = this.L[n], [s, x, y, k] = M[n] || [D[0], D[1], D[2], 1], w = D[3] * k * (n === 'stick' ? 1 : Save.d.set.btn); return q(s === 'L' ? x : W - x, y < 0 ? -y : H - y, w, w, n === 'stick' ? '' : this.pic(n), n === 'stick' ? 'st' : ''); }).join('') + '</div>'; },

  // ---- the editor: drag anything, or tap it and change size, strength and place by small steps. Three layouts, for walking and for driving.
  edit(on, drop) {
    const G = this.g, E = $('#edit') || this.panel(), hud = $('#hud'), S = Save.d; if (on) { this.was = this.on; this.old = JSON.stringify([S.huds, S.hud]); this.hudWas = hud.hidden; this.ed = true; this.view = 'foot'; if (!this.on) this.set(true); this.demo(); hud.hidden = false; } else { if (drop) [S.huds, S.hud] = JSON.parse(this.old); this.ed = false; }
    document.body.classList.toggle('editing', on); this.T.clear(); E.hidden = !on; this.pickB(null); if (on) { E.className = ''; this.el.hidden = false; this.look(); } else { for (const n in this.H) $('#' + n).classList.remove('mv', 'sel'); for (const n of this.fill) $('#' + n).innerHTML = ''; hud.hidden = this.hudWas; this.c = {}; G.ui.c = {}; Save.put(); if (!this.was) this.set(false); this.el.hidden = !this.on || !G.playing; G.ui.settings(); } this.place();
  },
  // something to see in every part of the display, also when no match is running
  demo() {
    const has = n => $('#' + n).children.length || !this.fill.push(n); this.fill = []; for (const n in this.H) { const e = $('#' + n); e.classList.add('mv'); e.dataset.name = this.H[n]; }
    if (!has('guns')) $('#guns').innerHTML = [['baaj', 30], ['dhol', 5]].map(([g, n], i) => `<div class="${i ? '' : 'on'}" style="--c:#4f9fd6">${Models.pic(g)}<span>${GUNS[g].name}</span><b>${n}</b></div>`).join(''); if (!has('quick')) $('#quick').innerHTML = ['med', 'band', 'cha'].map(i => `<div>${Models.pic(i)}<b>2</b></div>`).join('');
    if (!has('squad')) $('#squad').innerHTML = BOT_NAMES.slice(0, 3).map(n => `<div>${n}<div class="bar"><i style="width:80%"></i></div></div>`).join(''); if (!has('feed')) $('#feed').innerHTML = [0, 1].map(i => `<div>${BOT_NAMES[i + 4]}<i>${Models.pic('baaj')}</i>${BOT_NAMES[i + 7]}</div>`).join('');
    const c = $('#mini canvas').getContext('2d'); if (!this.g.playing) c.drawImage(this.g.ui.map, 300, 300, 200, 200, 0, 0, 200, 200); $('#h-hp').style.width = '100%'; $('#h-en').style.width = '70%';
  },
  panel() {
    const E = document.createElement('div'); E.id = 'edit'; E.innerHTML = `<div><span class="set" data-r="slot">${[0, 1, 2].map(i => `<button data-slot="${i}">Layout ${i + 1}</button>`).join('')}</span><span class="set"><button data-v="foot">On foot</button><button data-v="drive">Driving</button></span><button data-x="side" title="Move this bar" aria-label="Move this bar"><i></i></button></div><div class="none"><p>Touch a button and drag it to its new place.</p><span class="set">${[2, 3, 4].map(n => `<button data-pre="${n}">${n} fingers</button>`).join('')}</span></div><div class="one"><p></p><label>Size <input data-i="k" type="range" min=".5" max="1.9" step=".05"></label><label>Strength <input data-i="o" type="range" min=".15" max="1" step=".05"></label></div><div class="one"><span class="set nudge">${[['L', -1, 0], ['U', 0, -1], ['D', 0, 1], ['R', 1, 0]].map(([d, x, y]) => `<button data-d="${x},${y}" class="${d}" aria-label="Move a little"><i></i></button>`).join('')}</span><button data-x="hide">Hide</button><button data-x="one">Default place</button></div><div><button data-x="reset">Default layout</button><button data-x="cancel">Cancel</button><button data-x="done" class="main">Save</button></div>`; $('#ui').append(E);
    // a tap right after a drag gives no click on some phones, so the finger leaving the button counts; the short wait keeps that tap away from what lies behind the bar
    const on = (q, f) => E.querySelectorAll(q).forEach(b => { const go = () => { Sound.ui(); f(b); }; b.onpointerup = e => { if (b.contains(document.elementFromPoint(e.clientX, e.clientY))) setTimeout(go, 50); }; b.onclick = e => { if (!e.detail) go(); }; }); on('[data-slot]', b => { Save.d.hud = +b.dataset.slot; this.pickB(null); this.look(); }); on('[data-v]', b => { this.view = b.dataset.v; this.pickB(null); this.look(); }); on('[data-pre]', b => { const M = {}; for (const k in this.PRE[b.dataset.pre]) M[k] = this.PRE[b.dataset.pre][k].slice(); Save.d.huds[Save.d.hud] = M; this.look(); });
    on('[data-d]', b => { const [x, y] = b.dataset.d.split(',').map(Number); this.nudge(x * 4, y * 4); }); on('[data-x]', b => { const x = b.dataset.x, n = this.sel; if (x === 'done') return this.edit(false); if (x === 'cancel') return this.edit(false, true); if (x === 'side') return E.classList.toggle('low'); if (x === 'reset') { Save.d.huds[Save.d.hud] = {}; this.pickB(null); } if (x === 'one' && n) delete this.M[this.H[n] ? 'h_' + n : n]; if (x === 'hide' && n) { const m = this.mine(n); m[5] = m[5] ? 0 : 1; } this.look(); this.pickB(this.sel); });
    for (const i of E.querySelectorAll('input')) i.oninput = () => { if (!this.sel) return; const m = this.mine(this.sel), h = this.H[this.sel]; m[i.dataset.i === 'k' ? h ? 2 : 3 : h ? 3 : 4] = +i.value; this.place(); }; return E;
  },
  // which buttons the editor shows
  look() { const v = this.view, S = Save.d; this.el.className = v; for (const n in this.B) { const w = this.B[n][2]; this.b[n].hidden = !(w === '*' || w.split(' ').includes(v)); } this.b.skill.classList.remove('off'); this.b.skill.lastChild.textContent = 'Skill'; this.b.kind.innerHTML = '<i>' + Models.pic('smoke') + '2</i><i>' + Models.pic('flash') + '2</i>'; for (const b of $('#edit').querySelectorAll('[data-slot],[data-v]')) b.classList.toggle('on', b.dataset.v ? b.dataset.v === v : +b.dataset.slot === S.hud); this.place(); },
  mine(n) { const D = this.L[n], M = this.M; return this.H[n] ? M['h_' + n] || (M['h_' + n] = [0, 0, 1, 0]) : M[n] || (M[n] = [D[0], D[1], D[2], 1]); },
  pickB(n) {
    this.sel = n; const E = $('#edit'), h = this.H[n], m = n && (h ? this.M['h_' + n] || [0, 0, 1, 0] : this.M[n] || [0, 0, 0, 1]); for (const k in this.b) this.b[k].classList.toggle('sel', k === n); for (const k in this.H) $('#' + k).classList.toggle('sel', k === n); this.st.classList.toggle('sel', n === 'stick'); E.classList.toggle('pick', !!n); if (!n) return;
    E.querySelector('.one p').textContent = h || (n === 'stick' ? 'Move stick' : this.B[n][1]); E.querySelector('[data-i=k]').value = h ? m[2] : m[3]; E.querySelector('[data-i=o]').value = (h ? m[3] : m[4]) || (n === 'stick' ? .8 : h ? 1 : Save.d.set.op); const b = E.querySelector('[data-x=hide]'); b.hidden = !this.OFF.includes(n); b.textContent = m[5] ? 'Show' : 'Hide';
  },
  // middle and half size of something on the screen, in the units of the interface
  mid(e) { const r = e.getBoundingClientRect(), G = this.g, a = G.xy({ clientX: r.left, clientY: r.top }), b = G.xy({ clientX: r.right, clientY: r.bottom }); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(a[0] - b[0]) / 2, Math.abs(a[1] - b[1]) / 2]; },
  spot(n) { return n === 'stick' ? this.st : this.H[n] ? $('#' + n) : this.b[n]; },
  // bring the middle of n to X, Y and keep all of it on the screen
  put(n, X, Y) { const G = this.g, W = G.W / G.z, H = G.H / G.z, [cx, cy, w, h] = this.mid(this.spot(n)), m = this.mine(n); X = clamp(X, Math.min(w, W / 2), Math.max(W - w, W / 2)); Y = clamp(Y, Math.min(h, H / 2), Math.max(H - h, H / 2)); if (this.H[n]) { m[0] = Math.round(m[0] + X - cx); m[1] = Math.round(m[1] + Y - cy); } else { m[0] = X < W / 2 ? 'L' : 'R'; m[1] = Math.round(X < W / 2 ? X : W - X); m[2] = Math.round(Y < H * .3 ? -Y : H - Y); } this.place(); },
  nudge(x, y) { const n = this.sel; if (!n) return; const c = this.mid(this.spot(n)); this.put(n, c[0] + x, c[1] + y); },
  shift(t, e) { const [x, y] = this.g.xy(e); this.put(t.ed, x - t.dx, y - t.dy); },
  init(game) {
    this.g = game; const P = this.el = document.createElement('div'); P.id = 'pad'; P.hidden = true; $('#hud').before(P);
    P.innerHTML = `<div id="stick"><i></i><u>${this.pic('run')}</u></div>` + Object.entries(this.B).map(([n, [k, t]]) => `<button data-b="${n}" data-k="${k}" aria-label="${t}">${n === 'wall' || n === 'bomb' ? `${Models.pic(n === 'wall' ? 'wall' : 'nade')}<b></b>` : n === 'kind' ? '' : n === 'skill' ? '<s></s><span></span>' : this.pic(n)}</button>`).join('');
    this.b = Object.fromEntries([...P.querySelectorAll('button')].map(b => [b.dataset.b, b])); this.st = $('#stick'); this.c = {};
    const turn = document.createElement('div'); turn.id = 'turn'; turn.innerHTML = '<svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="17" rx="1.500"/><path d="M20 13a8 8 0 0 1-8 9M9.500 20l2.500 2-2 2.500"/></svg><span>Turn your phone sideways</span>'; document.body.append(turn);
    addEventListener('touchstart', () => { Sound.init(); if (!this.on && !document.pointerLockElement && Save.d.set.thumbs !== 'off') this.set(true); }, { capture: true, passive: true }); addEventListener('touchend', () => Sound.init(), { capture: true, passive: true });
    const hud = e => e.target.closest('#prompt [data-k],#quick [data-k],#guns [data-k],#near [data-n],#mini,#wheel [data-e]'); addEventListener('pointerdown', e => { if (this.ed) { if (e.target.closest('#edit')) return; const b = e.target.closest('#pad button'), q = e.target.closest('.mv'), n = q ? q.id : b ? b.dataset.b : e.target.closest('#stick') ? 'stick' : null; this.pickB(n); if (!n) return; e.preventDefault(); const [x, y] = game.xy(e), c = this.mid(this.spot(n)); this.T.set(e.pointerId, { ed: n, dx: x - c[0], dy: y - c[1] }); return; } if (!this.on || !game.playing || game.paused) return; const h = e.target.closest('#hud') && hud(e); if (h || P.contains(e.target)) { e.preventDefault(); e.pointerType === 'mouse' && !h && Save.d.set.thumbs !== 'on' ? (this.set(false), game.lock()) : this.down(e, h); } });
    addEventListener('pointermove', e => this.move(e)); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => this.up(e)); document.addEventListener('visibilitychange', () => { if (document.hidden && this.on && game.playing && !game.paused) game.pause(); });
    document.querySelectorAll('.shut').forEach(b => b.onclick = () => { Sound.click(); $('#bag').hidden = $('#bigmap').hidden = true; game.lock(); });
    this.small = this.phone(); this.set(Save.d.set.thumbs === 'on' || Save.d.set.thumbs === 'auto' && this.small);
  },
  phone() { return navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent); },
  pic(n) { return n === 'wall' ? Models.pic('wall') : n === 'bomb' ? Models.pic('nade') : `<img class="ic" src="${Load.D.icons.hud[n === 'fire2' ? 'fire' : n] || ''}" alt="" draggable="false">`; },
  set(on) {
    this.on = on; document.body.classList.toggle('touch', on); const G = this.g; G.resize(); this.clear(); if (G.ui) { G.ui.c = { ...G.ui.c, hg: null, '#prompt': null, '#quick': null, '#near': null }; G.ui.words(); }
  },
  // whole screen and lying down, as far as the browser allows it; must come from a tap
  full(any) {
    if (!any && !this.on || document.fullscreenElement) return; const e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen; if (!f) return;
    try { const p = f.call(e, { navigationUI: 'hide' }); if (p && p.then) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { })).catch(() => { }); } catch (e) { } if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => { });
  },
  clear() { if (!this.el) return; this.T.clear(); this.f = this.r = 0; this.far = this.af = false; for (const n in this.b) this.b[n].classList.remove('hot'); this.place(); },

  down(e, h) {
    const G = this.g, b = h || e.target.closest('button'), z = G.z, W = G.W / z, H = G.H / z, p = G.xy(e), t = { x: p[0], y: p[1] }; if (G.wh && !(h && (h.dataset.e || h.dataset.more)) && !(b && b.dataset.b === 'emote')) return G.wheel(false); this.T.set(e.pointerId, t); if (h) return this.tap(h, t);
    if (b) { t.b = b; t.k = b.dataset.k; t.look = this.B[b.dataset.b][3]; b.classList.add('hot'); this.key(t.k, true); return; } if (!G.player.alive) return G.next();
    const lt = this.home[0] < W / 2; if ((lt ? t.x < W * .38 : t.x > W * .62) && t.y > H * .34 && ![...this.T.values()].some(q => q.stick)) { const S = this.st, r = this.R, x = lt ? clamp(t.x, r + 14, W * .38) : clamp(t.x, W * .62, W - r - 14), y = Math.min(t.y, H - r - 12); t.stick = true; t.x = x; t.y = y; S.style.left = x + 'px'; S.style.top = y + 'px'; S.className = 'on'; G.cruise = false; this.push(t, e); } else t.look = 1;
  },
  move(e) { const t = this.T.get(e.pointerId); if (!t) return; if (t.ed) return this.shift(t, e); if (t.stick) return this.push(t, e); if (t.look) { const G = this.g, [x, y] = G.xy(e), k = this.slow(); G.look((x - t.x) * k, (y - t.y) * k * .85); t.x = x; t.y = y; } },
  up(e) {
    const t = this.T.get(e.pointerId); if (!t) return; this.T.delete(e.pointerId); if (t.b) t.b.classList.remove('hot'); if (t.stick) { const G = this.g; if (t.lock && G.player.fit) { G.cruise = true; G.ui.toast('Auto run on'); } this.f = this.r = 0; this.far = false; this.back(); } else if (t.k && ![...this.T.values()].some(q => q.k === t.k)) this.key(t.k, false);
  },
  // Stick: past the rim is running, all the way up to the little runner locks it
  push(t, e) { const R = this.R * .8, p = this.g.xy(e), dx = p[0] - t.x, dy = p[1] - t.y, d = Math.hypot(dx, dy), k = Math.min(1, R / (d || 1)), dead = d < 13; this.r = dead ? 0 : dx * k / R; this.f = dead ? 0 : -dy * k / R; this.far = d > R * 1.12; t.lock = dy < -R * 2.1 && Math.abs(dx) < R; this.st.className = t.lock ? 'on far lock' : this.far ? 'on far' : 'on'; this.st.firstChild.style.transform = `translate(${(dx * k).toFixed(1)}px,${(dy * k).toFixed(1)}px)`; },
  slow() { const G = this.g; return .0043 * Save.d.set.tsens * (this.tgt && Save.d.set.assist ? .62 : 1) / Math.pow(G.zoom || 1, .85); },
  // taps on the ordinary HUD: items on the ground, guns, medicine, map, hints
  tap(h, t) {
    const G = this.g, p = G.player; if (h.dataset.more) return G.wh && G.more(1); if (h.dataset.e) return G.emote(+h.dataset.e); if (h.id === 'mini') { this.T.clear(); return G.press('KeyM'); } if (h.dataset.n !== undefined) { const i = G.ui.near[h.dataset.n]; if (i && p.fit) G.pick(i); return; } const k = h.dataset.k; if (h.closest('#guns') && h.classList.contains('on') && k !== 'KeyX') return G.press('KeyB'); if (h.closest('#prompt')) { t.k = k; this.key(k, true); } else { G.press(k); G.release(k); }
  },
  key(k, on) {
    const G = this.g, M = G.mouse, p = G.player; if (k === 'fire') { M.l = on; if (on) { G.click = true; if (!p.alive) G.next(); } } else if (k === 'aim') { if (on) M.r = !M.r; } else if (k === 'kind') { if (on && p.pickBomb()) Sound.click(); } else on ? G.press(k) : G.release(k);
  },
  // A gentle pull towards a soldier close to the crosshair while shooting or aiming, and firing by itself if that is switched on
  assist(dt) {
    const G = this.g, p = G.player, S = Save.d.set, C = G.camera.position; this.tgt = null; if (!p.gun || p.aimToss || G.wallT) return; let best = (p.ads ? .085 : .125) / Math.sqrt(G.zoom || 1), H = null; const D = G.aimDir(this.v || (this.v = V3()));
    for (const a of G.actors) { if (a === p || !a.active || a.squad === p.squad || a.state === 'knocked') continue; const x = a.pos.x - C.x, y = a.pos.y + a.headY() * .72 - C.y, z = a.pos.z - C.z, L = Math.hypot(x, y, z); if (L > 130 || L < 1.5) continue; const an = Math.acos(clamp((x * D.x + y * D.y + z * D.z) / L, -1, 1)) - .3 / L; if (an < best) { best = an; H = [a, x, y, z, L]; } }
    if (H) { const [a, x, y, z, L] = H, e = p.pos; if (!Col.sees(e.x, e.y + p.headY(), e.z, a.pos.x, a.pos.y + a.headY() * .8, a.pos.z) || G.fx.hazy(C.x, C.y, C.z, a.pos.x, a.pos.y + 1, a.pos.z)) H = null; else { this.tgt = a; if (S.assist && (G.mouse.l || p.ads)) { const q = Math.min(1, dt * (G.mouse.l ? 5.5 : 2.6)); p.yaw += angDiff(Math.atan2(-x, -z), p.yaw + (G.lx || 0)) * q; p.pitch = clamp(p.pitch + (Math.asin(y / L) - p.pitch) * q * .8, -1.35, 1.3); } } }
    if (S.afire) { const h = G.aimAt(.34, 95), hot = !!h && h.squad !== p.squad && h.state !== 'knocked'; if (hot && !G.mouse.l) { G.mouse.l = this.af = true; G.click = true; } else if (hot && this.af && p.mode(p.gun) === 'semi') G.click = true; else if (!hot && this.af) { this.af = false; if (![...this.T.values()].some(q => q.k === 'fire')) G.mouse.l = false; } }
  },
  // which buttons are there, and what they say; a few times a second
  slowly() {
    if (this.ed) return; const G = this.g, p = G.player, me = G.view === p, v = p.veh, m = !p.alive || !me ? 'dead' : v ? p.seat ? 'seat' : v.D.horse ? 'horse' : 'drive' : p.fit || p.state === 'climb' ? 'foot' : p.state === 'knocked' ? 'down' : 'air', set = (k, v, f) => { if (this.c[k] !== v) { this.c[k] = v; f(v); } }; this.el.hidden = !this.on || !G.playing;
    set('m', m + (v ? v.D.seats.length : ''), () => { this.el.className = m; if (m === 'dead' || m === 'air') G.mouse.l = G.mouse.r = false; for (const n in this.B) { const w = this.B[n][2]; this.b[n].hidden = !(w === '*' || w.split(' ').includes(m)) || n === 'seat' && v.D.seats.length < 2 || !!(this.M[n] && this.M[n][5]); } }); if (m === 'dead') return;
    const tog = (n, on) => set('t' + n, on, q => this.b[n].classList.toggle('on', q)); tog('aim', G.mouse.r); tog('crouch', p.crouch); tog('prone', p.prone); this.st.classList.toggle('run', !!G.cruise); set('w', p.inv.wall, n => { this.b.wall.lastChild.textContent = n; this.b.wall.classList.toggle('no', !n); });
    set('b', p.bomb + p.inv[p.bomb], () => { this.b.bomb.innerHTML = Models.pic(p.bomb) + `<b>${p.inv[p.bomb]}</b>`; this.b.bomb.classList.toggle('no', !BOMBS.some(b => p.inv[b])); }); set('k', BOMBS.map(b => p.inv[b]).join() + p.bomb, () => { this.b.kind.innerHTML = BOMBS.filter(b => b !== p.bomb).map(b => `<i class="${p.inv[b] ? '' : 'no'}">${Models.pic(b)}${p.inv[b]}</i>`).join(''); });
    const o = OPERATORS[p.op], act = o.kind === 'active'; set('s', act ? o.skill + Math.ceil(p.skillCd) : '', () => { const b = this.b.skill; b.classList.toggle('off', !act); b.style.backgroundImage = act ? `linear-gradient(rgba(10,16,14,.05) 45%,rgba(10,16,14,.8)),url(${G.ui.face[p.op]})` : ''; b.firstChild.style.height = act ? p.skillCd / o.cd * 100 + '%' : 0; b.lastChild.textContent = p.skillCd > 0 ? Math.ceil(p.skillCd) : o.skill; });
  }
};
