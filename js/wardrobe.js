'use strict';
// The fashion page: every place on the body, what can be worn there, in which colour. What is chosen is kept in Save.d.style[operator].
const BODY_KEYS = ['body', 'face', 'hair', 'beard', 'brow', 'tone', 'hc'];
const Wardrobe = {
  // place, name, where the camera looks, dyes [colour, name]
  SLOTS: [['face', 'Face', 'head', [['tone', 'Skin']]], ['body', 'Body', 'full', [['tone', 'Skin']]], ['hair', 'Hair', 'head', [['hc', 'Hair']]], ['beard', 'Beard', 'head', [['hc', 'Hair']]], ['brow', 'Eyebrows', 'head', [['hc', 'Hair']]], ['hat', 'Hat', 'head', [['hat', 'Hat']]], ['glasses', 'Glasses', 'head', [['glass', 'Frame']]], ['mask', 'Mask', 'head', [['mask', 'Mask']]], ['top', 'Shirt', 'chest', [['top', 'Main'], ['two', 'Second'], ['trim', 'Detail']]], ['pants', 'Pants', 'legs', [['leg', 'Main'], ['leg2', 'Second']]], ['gloves', 'Gloves', 'chest', [['glove', 'Gloves']]], ['shoes', 'Shoes', 'feet', [['shoe', 'Shoe'], ['sole', 'Sole']]]],
  TONES: ['#d3a27c', '#c08c68', '#b27a55', '#a8714d', '#935f40', '#805138', '#6d4330', '#573526'],
  HAIRS: ['#15121a', '#1f1512', '#2e1d14', '#46291a', '#6a4126', '#8d6237', '#6e2f22', '#3d3a38', '#77726b', '#a8a196'],
  CLOTH: ['#cfc8b6', '#a59f8c', '#6b6f68', '#3b4044', '#262628', '#5a4230', '#8c5535', '#b0592c', '#bd9a45', '#8a2a3d', '#70302a', '#83344a', '#2f6b52', '#5f6e48', '#3f7590', '#2f4468', '#4d466e', '#c97a45'],
  PATS: [['', 'Plain'], ['camo', 'Camo'], ['check', 'Check'], ['nokshi', 'Nokshi']],
  // these may be left off
  BARE: { hair: 'Shaved', beard: 'No beard', hat: 'No hat', glasses: 'None', mask: 'No mask', gloves: 'No gloves', shoes: 'Barefoot' },
  slot: 'top', dyeN: 0, mine: false, trial: null, dirty: false,
  get op() { return Save.d.op; },
  sex() { return CAST[this.op].sex; },
  get row() { return this.SLOTS.find(s => s[0] === this.slot); },
  get view() { return this.row[2]; },
  // the name of a file for a piece on place s
  id(s, v) { return s === 'face' ? 'f-' + v : s === 'body' ? 'b-' + v : v; },
  list(s) { const x = this.sex(); if (s === 'brow') return Array.from({ length: 12 }, (_, i) => 'brow' + (i + 1)).filter(b => Load.D['i.' + b]); if (s === 'face' || s === 'body') { const p = s[0] + '-', q = x.toLowerCase(); return Object.keys(WEAR).filter(k => k.startsWith(p + q)).map(k => k.slice(2)); } const L = Object.keys(WEAR).filter(k => WEAR[k].s === s && (WEAR[k].x === x || WEAR[k].x === 'U')).sort((a, b) => WEAR[a].c - WEAR[b].c); return this.BARE[s] ? ['', ...L] : L; },
  name(s, v) { return !v ? this.BARE[s] : s === 'face' ? 'Face ' + v.slice(1) : s === 'body' ? { ma: 'Lean', mb: 'Broad', mc: 'Strong', fa: 'Slim', fb: 'Strong' }[v] || v : s === 'brow' ? 'Brows ' + v.slice(4) : WEAR[v].n; },
  cost(s, v) { const w = WEAR[v]; return !v || !w || !w.c || s === 'face' || s === 'body' || (Save.d.closet || []).includes(v) || LOOKS[this.op].some((k, n) => k[s] === v && (!k.price || Save.d.looks.includes(this.op + n))) ? 0 : w.c; },
  style() { const S = Save.d.style || (Save.d.style = {}); return S[this.op] || {}; },
  put(m) { Save.d.style[this.op] = m; Save.put(); this.dirty = true; },
  // a change of one place; a full suit leaves no room for trousers, and the other way round
  with(m, s, v) { const o = Folk.mine(this.op), n = { ...m, [s]: v }, M = this.sex() === 'M'; if (s === 'face' && !m.tone && /4$/.test(v)) n.tone = this.TONES[6]; if (s === 'pants' && (WEAR[o.top] || {}).full) n.top = M ? 'tee' : 'teef'; if (s === 'top' && !WEAR[v].full && !WEAR[o.pants]) n.pants = M ? 'jeans' : 'jeansf'; return n; },
  // what stands on the stage now, a piece being tried on included
  spec(op) { const o = Folk.mine(op), t = this.trial; return t && op === this.op ? { ...o, ...this.with({}, t.s, t.v) } : o; },
  async open(ui) { this.ui = ui; this.trial = null; this.draw(); if (!Load.D.wpics) try { await Load.file('lib/wear/pics.js', 500, true); this.draw(); } catch (e) { } },
  // leaving the page: a new portrait for the lobby
  leave(ui) { this.trial = null; if (this.dirty) { this.dirty = false; try { ui.faces([this.op]); } catch (e) { } } },
  pic(s, v) { const P = Load.D.wpics || {}, u = P[this.id(s, v)]; return v && u ? `<img alt="" src="data:image/webp;base64,${u}">` : '<i class="none"></i>'; },
  show() { const sp = this.spec(this.op); this.draw(); this.ui.g.stage(); if (!Folk.has(sp)) { const n = this.busy = (this.busy || 0) + 1; $('#wd-grid').classList.add('wait'); Folk.need(sp).then(() => { if (n === this.busy) $('#wd-grid').classList.remove('wait'); }).catch(() => { $('#wd-grid').classList.remove('wait'); this.ui.toast('This piece did not load. Check the internet and tap again.'); }); } else { this.busy = (this.busy || 0) + 1; $('#wd-grid').classList.remove('wait'); } },
  take(v) { const s = this.slot; if (this.cost(s, v)) this.trial = { s, v }; else { this.put(this.with(this.style(), s, v)); this.trial = null; } this.show(); },
  buy() { const t = this.trial, c = t && this.cost(t.s, t.v), d = Save.d; if (!t || d.coins < c) return; d.coins -= c; (d.closet || (d.closet = [])).push(t.v); this.put(this.with(this.style(), t.s, t.v)); this.trial = null; $('#l-coins').textContent = d.coins; Sound.beep(); this.show(); },
  dye(c) { const k = this.row[3][this.dyeN][0], m = this.style(); this.put(k === 'tone' || k === 'hc' ? { ...m, [k]: c } : { ...m, c: { ...m.c, [k]: c } }); this.show(); },
  draw() {
    const st = this.style(), o = this.spec(this.op), s = this.slot, M = this.sex() === 'M', R = this.row, t = this.trial, L = this.list(s), full = (WEAR[o.top] || {}).full, G = $('#wd-grid'), y = G.dataset.s === s ? G.scrollTop : 0;
    const sl = $('#wd-slots'), sy = sl.scrollTop; sl.innerHTML = this.SLOTS.filter(q => M || q[0] !== 'beard').map(([k, n]) => { const v = k === 'pants' && full ? o.top : o[k], A = this.list(k).filter(q => q); return `<button data-s="${k}" title="${n}" class="${k === s ? 'on' : ''} ${v ? '' : 'off'}">${this.pic(k, v || A[0])}<small>${A.length}</small></button>`; }).join(''); sl.scrollTop = sy; const so = sl.querySelector('.on'); if (so) { if (so.offsetTop + so.offsetHeight > sl.scrollTop + sl.clientHeight - 20) sl.scrollTop = so.offsetTop - sl.clientHeight + so.offsetHeight + 40; else if (so.offsetTop < sl.scrollTop) sl.scrollTop = so.offsetTop; }
    $('#wd-name').innerHTML = `<h2>${R[1]}</h2><span><button data-w="0" class="${this.mine ? '' : 'on'}">All</button><button data-w="1" class="${this.mine ? 'on' : ''}">Owned</button></span>`; G.dataset.s = s;
    const RR = v => { const c = v && WEAR[v] ? WEAR[v].c || 0 : 0; return RARITY[c >= 300 ? 4 : c >= 200 ? 3 : c >= 120 ? 2 : c ? 1 : 0]; }, sel = t && t.s === s ? t.v : o[s] || ''; G.innerHTML = L.filter(v => !this.mine || !this.cost(s, v)).map(v => { const on = (o[s] || '') === v && !(s === 'pants' && full), c = this.cost(s, v); return `<button data-v="${v}" class="tile ${on ? 'on' : ''} ${on && !t ? 'use' : ''}" style="--r:${RR(v)}">${this.pic(s, v)}<b>${this.name(s, v)}</b>${c ? `<em><u class="coin">${c}</u></em>` : ''}</button>`; }).join(''); G.scrollTop = y;
    this.dyeN = Math.min(this.dyeN, R[3].length - 1); const k = R[3][this.dyeN][0], now = k === 'tone' || k === 'hc' ? o[k] : (o.c || {})[k] || PLAIN[k], P = k === 'tone' ? this.TONES : k === 'hc' ? this.HAIRS : this.CLOTH, bare = !o[s];
    $('#wd-dye').style.setProperty('--r', RR(sel)); $('#wd-dye').innerHTML = `<h3>${this.name(s, sel)}</h3>` + (bare && k !== 'tone' ? '' : (R[3].length > 1 ? `<div class="set">${R[3].map((q, i) => `<button data-n="${i}" class="${i === this.dyeN ? 'on' : ''}">${q[1]}</button>`).join('')}</div>` : '') + `<div class="cols">${(P.includes(now) ? P : [now, ...P]).map(c => `<button data-c="${c}" class="${c === now ? 'on' : ''}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('')}</div>` + (s === 'top' ? `<div class="set">${this.PATS.map(([p, n]) => `<button data-p="${p}" class="${(({ tiger: 'camo', river: 'camo', rickshaw: 'nokshi' })[o.pat] || o.pat || '') === p ? 'on' : ''}">${n}</button>`).join('')}</div>` : ''));
    const c = t && this.cost(t.s, t.v), miss = c - Save.d.coins; $('#wd-end').innerHTML = (Object.keys(st).length ? '<button id="wd-undo">Reset look</button>' : '') + (t ? `<button class="main" id="wd-buy" ${miss > 0 ? 'disabled' : ''}>Buy <u class="coin">${c}</u></button>` : '<button class="main" disabled>Equipped</button>');
    const on = (q, f) => document.querySelectorAll(q).forEach(b => b.onclick = () => { Sound.init(); Sound.ui(); f(b.dataset); });
    on('#wd-slots button', d => { this.slot = d.s; this.dyeN = 0; this.trial = null; this.show(); }); on('#wd-grid button', d => this.take(d.v)); on('#wd-name [data-w]', d => { this.mine = !!+d.w; this.draw(); }); on('#wd-dye [data-n]', d => { this.dyeN = +d.n; this.draw(); }); on('#wd-dye [data-c]', d => this.dye(d.c)); on('#wd-dye [data-p]', d => { this.put({ ...this.style(), pat: d.p }); this.show(); }); on('#wd-buy', () => this.buy()); on('#wd-undo', () => { this.trial = null; delete Save.d.style[this.op]; Save.put(); this.dirty = true; this.show(); });
  },
};
