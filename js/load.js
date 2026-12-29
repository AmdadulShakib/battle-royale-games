'use strict';
// Loading: the poster screen with its bar, and the big files (pictures, bodies). They come through script tags, so the game also runs from a double click.
const Load = {
  v: document.currentScript.src.split('v=')[1] || '1', D: {}, P: {}, sum: 0, have: 0, work: 0, shown: 0, on: true,
  // kilobytes, only to know how far the download is
  KB: { world: 5179, 'world.small': 1846, icons: 515, dusk: 222, pic: 398, 'pic.small': 61, bag: 867, 'bag.small': 460, folk: 4300, 'folk.small': 2700 },
  got(k, v) { this.D[k] = v; },
  // phones and weak computers take the pictures of half the size
  small: (() => { try { const s = JSON.parse(localStorage.getItem('sheshdol') || '{}'); if (s.set && s.set.q === 'low') return true; } catch (e) { } return navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent); })(),
  // one file; tries again by itself when the connection drops
  file(url, kb, quiet) {
    return this.P[url] || (this.P[url] = new Promise((ok, no) => {
      if (!quiet) this.sum += kb; const go = n => { const s = document.createElement('script'); s.async = true; s.src = `${url}?v=${this.v}${n ? '.' + n : ''}`; s.onload = () => { s.remove(); if (!quiet) { this.have += kb; this.bar(); } ok(); }; s.onerror = () => { s.remove(); if (n < 4) return setTimeout(() => go(n + 1), 600 * (n + 1)); if (!quiet) lost(s); delete this.P[url]; no(new Error('Could not load ' + url)); }; document.head.appendChild(s); }; go(0);
    }));
  },
  world() { const s = 'world' + (this.small ? '.small' : ''); return this.file(`lib/${this.small ? s : 'world.data'}.js`, this.KB[s]); },
  dusk() { return this.file('lib/dusk.data.js', this.KB.dusk); },
  icons() { return this.file('lib/icons.data.js', this.KB.icons); },

  // ---- the bar. Downloads fill the first part, building the island the rest. Between two steps it creeps on by itself, also while the phone is too busy to draw.
  step(k, text) { this.work = k; if (text) this.what.textContent = text; this.bar(); return new Promise(r => setTimeout(r, 0)); },
  bar() {
    if (!this.on || !this.i) return; const p = Math.max(this.p || 0, 4 + 46 * (this.sum ? this.have / this.sum : 0) + 50 * this.work); this.p = p; const S = this.i.style; S.transitionDuration = '.5s'; S.transform = `scaleX(${p / 100})`; clearTimeout(this.tc); this.tc = setTimeout(() => { S.transitionDuration = '9s'; S.transform = `scaleX(${(p + (100 - p) * .14) / 100})`; }, 520); if (!this.raf) this.count();
  },
  count() { this.raf = requestAnimationFrame(() => { this.raf = 0; if (!this.on) return; const d = this.p - this.shown; this.shown += d > .4 ? Math.max(.4, d * .12) : (this.p + (100 - this.p) * .14 - this.shown) * .002; this.pc.textContent = Math.min(99, this.shown | 0) + '%'; this.count(); }); },
  start() {
    const E = this.el = document.getElementById('loading'), $1 = s => E.querySelector(s), A = [...E.querySelectorAll('.art b')]; this.i = $1('.load i'); this.what = $1('.what'); this.pc = $1('.pc'); const tip = $1('.tip span'), touch = this.small && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches;
    const T = ['The last squad alive wins. Stay close to your team.', 'Land away from the crowd and pick up a gun first, then fight.', 'A head shot does far more damage. Aim a little higher.', 'The storm closes in all the time. Look at the map and move early.', 'Put up a tin wall when somebody shoots at you in the open.', 'Crouch or lie down and your gun shakes much less.', 'A teammate on the ground can still be saved. Hold the button next to them.', 'Bags, vests and helmets come in three levels. Level 3 is the best.', touch ? 'Every button can be moved: Settings, then Customize buttons.' : 'Every key can be changed: Settings, then Keys.', 'A parachute opens by itself near the ground, but opening early carries you farther.', 'Smoke hides you while you heal or save a friend.'], pick = () => { tip.textContent = T.splice(Math.random() * T.length | 0, 1)[0] || tip.textContent; };
    // the posters: the first one at once, the others as soon as they are here
    let k = 0; const show = n => { A.forEach((a, i) => a.classList.toggle('on', i === n)); k = n; }, turn = () => { if (!this.on) return; for (let i = 1; i < A.length; i++) { const n = (k + i) % A.length; if (A[n].ok) { show(n); break; } } pick(); this.tt = setTimeout(turn, 5200); }; pick(); this.tt = setTimeout(turn, 5200); setTimeout(() => A.forEach((a, i) => { if (!i) return a.ok = true; const im = new Image(); im.onload = () => { a.style.backgroundImage = `url(${im.src})`; a.ok = true; }; im.src = `img/banner${i + 1}.webp?v=${this.v}`; }), 900);
    this.KB3 = 1830; this.KB4 = this.KB['folk' + (this.small ? '.small' : '')]; this.sum = this.KB3 + this.KB4; this.bar(); this.dusk().catch(() => { }); this.world(); this.icons();
  },
  // the plain scripts of the page are all here
  code() { this.have += this.KB3; this.KB3 = 0; this.bar(); },
  // the people of the lobby are on their way: their real size takes the place of the guess
  folk() { this.sum -= this.KB4; this.KB4 = 0; },
  end() { this.on = false; clearTimeout(this.tt); clearTimeout(this.tc); this.i.style.transitionDuration = '.25s'; this.i.style.transform = 'none'; this.pc.textContent = '100%'; const E = this.el; setTimeout(() => { E.classList.add('gone'); setTimeout(() => E.remove(), 650); }, 200); },
};
function lost(e) { const p = document.querySelector('#loading .what'); if (p) { Load.on = false; p.textContent = 'Could not load ' + e.src.split('/').pop().split('?')[0] + '. Check your connection, then reload the page.'; } }
Load.start();
