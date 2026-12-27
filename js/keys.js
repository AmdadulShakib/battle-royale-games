'use strict';
// Which key does what. The game only knows its own names (KeyW = forward, Fire, ...); every player can put any key or mouse button on them.
// [name in the game, what it does, first key, second key]
const ACTIONS = {
  Moving: [['KeyW', 'Forward', 'KeyW'], ['KeyS', 'Back', 'KeyS'], ['KeyA', 'Left', 'KeyA'], ['KeyD', 'Right', 'KeyD'], ['ShiftLeft', 'Sprint, hold breath', 'ShiftLeft', 'ShiftRight'], ['Space', 'Jump, climb, parachute', 'Space'], ['KeyC', 'Crouch, slide', 'KeyC'], ['KeyZ', 'Lie down', 'KeyZ'], ['KeyT', 'Auto run', 'KeyT']],
  Fighting: [['Fire', 'Fire', 'Mouse0', 'KeyJ'], ['Aim', 'Aim', 'Mouse2', 'KeyK'], ['KeyR', 'Reload', 'KeyR'], ['Digit1', 'First gun', 'Digit1'], ['Digit2', 'Second gun', 'Digit2'], ['Digit3', 'Pistol', 'Digit3'], ['KeyX', 'Machete and back', 'KeyX'], ['Next', 'Next gun or item', 'WheelDown', 'BracketRight'], ['Prev', 'Last gun or item', 'WheelUp', 'BracketLeft'], ['KeyB', 'Fire mode', 'KeyB']],
  Items: [['KeyF', 'Pick up, revive, get in', 'KeyF'], ['Tab', 'Backpack', 'Tab', 'KeyI'], ['KeyQ', 'Tin wall', 'KeyQ'], ['KeyG', 'Throw', 'KeyG'], ['Digit7', 'Grenade', 'Digit7'], ['Digit8', 'Smoke', 'Digit8'], ['Digit9', 'Flash', 'Digit9'], ['Digit4', 'Medkit', 'Digit4'], ['Digit5', 'Bandage', 'Digit5'], ['Digit6', 'Energy flask', 'Digit6'], ['KeyE', 'Character skill', 'KeyE']],
  Other: [['KeyH', 'Emotes, horn', 'KeyH'], ['KeyM', 'Map', 'KeyM'], ['KeyV', 'Get in or out of a ride', 'KeyV'], ['AltLeft', 'Look around', 'AltLeft'], ['LookL', 'Turn left', 'ArrowLeft'], ['LookR', 'Turn right', 'ArrowRight'], ['LookU', 'Look up', 'ArrowUp'], ['LookD', 'Look down', 'ArrowDown']],
};
const Keys = {
  all: Object.values(ACTIONS).flat(), map: new Map(),
  get(id) { const s = Save.d.keys[id]; if (s) return s; const a = this.all.find(a => a[0] === id); return a ? [a[2] || '', a[3] || ''] : [id, '']; },
  build() { this.map.clear(); for (const [id] of this.all) for (const c of this.get(id)) if (c) this.map.set(c, id); },
  // physical key -> name in the game; Escape and Enter never change
  of(code) { return this.map.get(code) || (code === 'Escape' || code === 'Enter' ? code : ''); },
  // a key can do one thing only: whoever had it before loses it
  put(id, slot, code) { if (code) for (const [o] of this.all) { const k = this.get(o); if (k.includes(code)) Save.d.keys[o] = k.map(c => c === code ? '' : c); } const k = this.get(id).slice(); k[slot] = code; Save.d.keys[id] = k; this.build(); Save.put(); },
  reset() { Save.d.keys = {}; this.build(); Save.put(); },
  NAMES: { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', Tab: 'Tab', Enter: 'Enter', Escape: 'Esc', CapsLock: 'Caps', Backquote: '`', Backspace: 'Backspace', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Minus: '-', Equal: '=', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5', WheelUp: 'Wheel up', WheelDown: 'Wheel down' },
  name(c) { return !c ? '' : this.NAMES[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '); },
  // what to print for an action, and sentences with {KeyF} in them
  cap(id) { if (id === 'WASD') { const L = ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(k => this.cap(k)); return L.join(L.every(k => k.length < 2) ? '' : ' '); } return this.name(this.get(id).find(c => c)) || '?'; },
  fill(t) { return t.replace(/\{(\w+)\}/g, (_, k) => this.cap(k)); },
  // the next key, wheel turn or click on the box b goes to `done`; Escape or a click somewhere else gives up
  listen(b, done) {
    this.stop && this.stop(); const E = ['keydown', 'mousedown', 'wheel'], f = e => { e.preventDefault(); e.stopImmediatePropagation(); const c = e.type === 'keydown' ? e.code : e.type === 'wheel' ? e.deltaY > 0 ? 'WheelDown' : 'WheelUp' : 'Mouse' + e.button; this.stop(); done(c === 'Escape' || c === 'Enter' || e.type === 'mousedown' && e.target !== b ? null : c); };
    this.stop = () => { for (const n of E) removeEventListener(n, f, true); this.stop = null; }; for (const n of E) addEventListener(n, f, { capture: true, passive: false });
  },
};
