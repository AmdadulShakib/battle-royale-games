'use strict';
// Playing on a phone: a stick for the left thumb, an area to look around, and buttons with pictures.
// A button presses the same key a keyboard would, so every rule of the game stays in one place. Every button can be moved and resized (Settings, Phone buttons).
const Thumbs = {
  on: false, small: false, ed: false, f: 0, r: 0, far: false, T: new Map(),
  ICON: {
    fire: '<path d="M9 21v-11c0-4 1.500-6.500 3-8.500 1.500 2 3 4.500 3 8.500v11zM9 17h6"/>', aim: '<circle cx="12" cy="12" r="7"/><path d="M12 2v7M12 15v7M2 12h7M15 12h7"/>', jump: '<path d="M12 17V5M6 11l6-6 6 6M5 21h14"/>',
    crouch: '<circle cx="11" cy="6" r="2.400"/><path d="M11 9v5M11 11l6 1M11 14l5 1v6M11 14l-4 3 1 4"/>', prone: '<circle cx="20" cy="13" r="2.400"/><path d="M17 15l-8 2-8 1M16 15l3 4"/>', reload: '<path d="M19.500 13a7.500 7.500 0 1 1-2-6.500M20 2.500v5h-5"/>',
    bag: '<path d="M6 21V10a6 6 0 0 1 12 0v11zM9.500 5V3h5v2M9 21v-6h6v6M9 11h6"/>', eye: '<path d="M2 12s4-6.500 10-6.500S22 12 22 12s-4 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', pause: '<path d="M8 5v14M16 5v14"/>',
    emote: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 2.200 2.400 3.200 4 3.200s3-1 4-3.200M8.500 8.800v1M15.500 8.800v1"/>',
    out: '<path d="M13 4H5v16h8M10 12h11M17 8l4 4-4 4"/>', seat: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>', brake: '<circle cx="12" cy="12" r="6"/><path d="M12 8.500v4M12 15v.5M3.500 6a11 11 0 0 0 0 12M20.500 6a11 11 0 0 1 0 12"/>', horn: '<path d="M3 10v4h4l6 5V5l-6 5zM17 9a4 4 0 0 1 0 6M19.500 6a8 8 0 0 1 0 12"/>', run: '<circle cx="14.500" cy="4" r="2.200"/><path d="M4 11l5-3 4 1-2 6 4 2v5M11 15l-3 3H4M13 9l3 3h4"/>',
  },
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
  // put every button on its place: the player's own layout first, then the one above
  place() {
    if (!this.el) return; const M = Save.d.pad, G = this.g, H = (G.H || innerHeight) / (G.z || 1); this.el.style.setProperty('--o', this.ed ? 1 : Save.d.set.op);
    for (const n in this.L) { const D = this.L[n], [s, x, y, k] = M[n] || [D[0], D[1], D[2], 1], w = D[3] * k * (n === 'stick' ? 1 : Save.d.set.btn), h = n === 'kind' ? w * 1.36 : w; if (n === 'stick') { this.home = [s === 'L' ? x : G.W / G.z - x, y < 0 ? -y : H - y]; this.R = w / 2; const S = this.st.style; S.width = S.height = w + 'px'; S.margin = -w / 2 + 'px'; S.setProperty('--w', w); if (![...this.T.values()].some(t => t.stick)) this.back(); continue; }
      const e = this.b[n].style; e.width = w + 'px'; e.height = h + 'px'; e.fontSize = w * .19 + 'px'; e.left = s === 'L' ? x - w / 2 + 'px' : 'auto'; e.right = s === 'R' ? x - w / 2 + 'px' : 'auto'; e.top = y < 0 ? -y - h / 2 + 'px' : 'auto'; e.bottom = y < 0 ? 'auto' : y - h / 2 + 'px'; }
  },
  back() { const S = this.st; S.className = ''; S.style.left = this.home[0] + 'px'; S.style.top = this.home[1] + 'px'; S.firstChild.style.transform = ''; },
  // ---- moving the buttons about: drag one, or tap it and change its size
  edit(on) {
    this.ed = on; document.body.classList.toggle('editing', on); let E = $('#edit'); if (!E) { E = document.createElement('div'); E.id = 'edit'; E.innerHTML = '<p></p><label>Size <input type="range" min=".6" max="1.6" step=".05" value="1"></label><button data-x="reset">Default</button><button data-x="done" class="main">Save</button>'; $('#ui').append(E); E.querySelector('[data-x=done]').onclick = () => { Sound.ui(); this.edit(false); }; E.querySelector('[data-x=reset]').onclick = () => { Sound.ui(); Save.d.pad = {}; this.pickB(null); this.place(); }; E.querySelector('input').oninput = e => { const m = this.sel && this.mine(this.sel); if (m) { m[3] = +e.target.value; this.place(); } }; }
    E.hidden = !on; this.pickB(null); this.T.clear(); if (on) { this.el.hidden = false; this.el.className = 'foot'; for (const n in this.B) { const w = this.B[n][2]; this.b[n].hidden = !(w === '*' || w.split(' ').includes('foot')); } this.b.skill.classList.remove('off'); this.b.skill.lastChild.textContent = 'Skill'; this.b.kind.innerHTML = '<i>' + Models.pic('smoke') + '</i><i>' + Models.pic('flash') + '</i>'; } else { this.c = {}; Save.put(); this.el.hidden = !this.on || !this.g.playing; } this.place();
  },
  mine(n) { const D = this.L[n]; return Save.d.pad[n] || (Save.d.pad[n] = [D[0], D[1], D[2], 1]); },
  pickB(n) { this.sel = n; const E = $('#edit'); for (const k in this.b) this.b[k].classList.toggle('sel', k === n); this.st.classList.toggle('sel', n === 'stick'); E.querySelector('p').textContent = n ? (n === 'stick' ? 'Move stick' : this.B[n][1]) : 'Drag the buttons to where your thumbs like them'; E.querySelector('label').style.visibility = n ? '' : 'hidden'; if (n) E.querySelector('input').value = (Save.d.pad[n] || [0, 0, 0, 1])[3]; },
  shift(t, e) { const G = this.g, [x, y] = G.xy(e), W = G.W / G.z, H = G.H / G.z, m = this.mine(t.ed), X = clamp(x - t.dx, 24, W - 24), Y = clamp(y - t.dy, 24, H - 24); m[0] = X < W / 2 ? 'L' : 'R'; m[1] = Math.round(X < W / 2 ? X : W - X); m[2] = Math.round(Y < H * .3 ? -Y : H - Y); this.place(); },
  init(game) {
    this.g = game; const P = this.el = document.createElement('div'); P.id = 'pad'; P.hidden = true; $('#hud').before(P);
    P.innerHTML = `<div id="stick"><i></i><u>${this.svg('run')}</u></div>` + Object.entries(this.B).map(([n, [k, t]]) => `<button data-b="${n}" data-k="${k}" aria-label="${t}">${n === 'wall' || n === 'bomb' ? `${Models.pic(n === 'wall' ? 'wall' : 'nade')}<b></b>` : n === 'kind' ? '' : n === 'skill' ? '<s></s><span></span>' : this.svg(n === 'fire2' ? 'fire' : n)}</button>`).join('');
    this.b = Object.fromEntries([...P.querySelectorAll('button')].map(b => [b.dataset.b, b])); this.st = $('#stick'); this.c = {};
    const turn = document.createElement('div'); turn.id = 'turn'; turn.innerHTML = '<svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="17" rx="1.500"/><path d="M20 13a8 8 0 0 1-8 9M9.500 20l2.500 2-2 2.500"/></svg><span>Turn your phone sideways</span>'; document.body.append(turn);
    addEventListener('touchstart', () => { Sound.init(); if (!this.on && !document.pointerLockElement && Save.d.set.thumbs !== 'off') this.set(true); }, { capture: true, passive: true }); addEventListener('touchend', () => Sound.init(), { capture: true, passive: true });
    const hud = e => e.target.closest('#prompt [data-k],#quick [data-k],#guns [data-k],#near [data-n],#mini,#wheel [data-e]'); addEventListener('pointerdown', e => { if (this.ed) { const b = e.target.closest('#pad button'), n = b ? b.dataset.b : e.target.closest('#stick') ? 'stick' : null; if (!n) return; e.preventDefault(); const [x, y] = game.xy(e), m = this.mine(n), W = game.W / game.z, H = game.H / game.z; this.pickB(n); this.T.set(e.pointerId, { ed: n, dx: x - (m[0] === 'L' ? m[1] : W - m[1]), dy: y - (m[2] < 0 ? -m[2] : H - m[2]) }); return; } if (!this.on || !game.playing || game.paused) return; const h = e.target.closest('#hud') && hud(e); if (h || P.contains(e.target)) { e.preventDefault(); e.pointerType === 'mouse' && !h && Save.d.set.thumbs !== 'on' ? (this.set(false), game.lock()) : this.down(e, h); } });
    addEventListener('pointermove', e => this.move(e)); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => this.up(e)); document.addEventListener('visibilitychange', () => { if (document.hidden && this.on && game.playing && !game.paused) game.pause(); });
    document.querySelectorAll('.shut').forEach(b => b.onclick = () => { Sound.click(); $('#bag').hidden = $('#bigmap').hidden = true; game.lock(); });
    this.small = this.phone(); this.set(Save.d.set.thumbs === 'on' || Save.d.set.thumbs === 'auto' && this.small);
  },
  phone() { return navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent); },
  svg(n) { return `<svg viewBox="0 0 24 24">${this.ICON[n]}</svg>`; },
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
    const G = this.g, b = h || e.target.closest('button'), z = G.z, W = G.W / z, H = G.H / z, p = G.xy(e), t = { x: p[0], y: p[1] }; if (G.wh && !(h && h.dataset.e) && !(b && b.dataset.b === 'emote')) return G.wheel(false); this.T.set(e.pointerId, t); if (h) return this.tap(h, t);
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
    const G = this.g, p = G.player; if (h.dataset.e) return G.emote(+h.dataset.e); if (h.id === 'mini') { this.T.clear(); return G.press('KeyM'); } if (h.dataset.n !== undefined) { const i = G.ui.near[h.dataset.n]; if (i && p.fit) G.pick(i); return; } const k = h.dataset.k; if (h.closest('#guns') && h.classList.contains('on') && k !== 'KeyX') return G.press('KeyB'); if (h.closest('#prompt')) { t.k = k; this.key(k, true); } else { G.press(k); G.release(k); }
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
    set('m', m + (v ? v.D.seats.length : ''), () => { this.el.className = m; if (m === 'dead' || m === 'air') G.mouse.l = G.mouse.r = false; for (const n in this.B) { const w = this.B[n][2]; this.b[n].hidden = !(w === '*' || w.split(' ').includes(m)) || n === 'seat' && v.D.seats.length < 2; } }); if (m === 'dead') return;
    const tog = (n, on) => set('t' + n, on, q => this.b[n].classList.toggle('on', q)); tog('aim', G.mouse.r); tog('crouch', p.crouch); tog('prone', p.prone); this.st.classList.toggle('run', !!G.cruise); set('w', p.inv.wall, n => { this.b.wall.lastChild.textContent = n; this.b.wall.classList.toggle('no', !n); });
    set('b', p.bomb + p.inv[p.bomb], () => { this.b.bomb.innerHTML = Models.pic(p.bomb) + `<b>${p.inv[p.bomb]}</b>`; this.b.bomb.classList.toggle('no', !BOMBS.some(b => p.inv[b])); }); set('k', BOMBS.map(b => p.inv[b]).join() + p.bomb, () => { this.b.kind.innerHTML = BOMBS.filter(b => b !== p.bomb).map(b => `<i class="${p.inv[b] ? '' : 'no'}">${Models.pic(b)}${p.inv[b]}</i>`).join(''); });
    const o = OPERATORS[p.op], act = o.kind === 'active'; set('s', act ? o.skill + Math.ceil(p.skillCd) : '', () => { const b = this.b.skill; b.classList.toggle('off', !act); b.firstChild.style.height = act ? p.skillCd / o.cd * 100 + '%' : 0; b.lastChild.textContent = p.skillCd > 0 ? Math.ceil(p.skillCd) : o.skill; });
  }
};
