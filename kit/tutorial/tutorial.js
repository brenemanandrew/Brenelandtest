// Breneland tutorial engine: guided tours for any page or Three.js game. No libraries, no network, one file.
// The screen dims except for a bright window around the thing being explained (the spotlight), with a card beside it:
// what it is, what to do, step dots, Back / Next / Skip. A step can wait for the player to actually do it ("Walk to the mirror"):
// Next becomes "Waiting for you..." and the tour moves on by itself once it has happened.
// A lesson can open at every start with a "Don't show this at start" tick, saved in localStorage.
//
//   import { Tutorial } from './tutorial.js';
//   const tut = new Tutorial({ project: (x, y, z) => new THREE.Vector3(x, y, z).project(camera), canvas: renderer.domElement });
//   tut.add({ id: 'welcome', name: 'Welcome', about: 'a 1 minute tour', atStart: true, steps: [
//     { title: 'Welcome', text: 'This is your dressing room.' },
//     { title: 'Your mirror', text: 'Walk up to it.', target: () => mirror.position, done: () => player.near(mirror) },
//     { title: 'Outfit', text: 'Pick clothes here.', target: '#outfitTab', enter: () => openTab('outfit') },
//   ]});
//   tut.startAtStart();          // the lessons marked atStart, unless ticked off
//   tut.openHelp();              // a list of every lesson, to replay any of them
//
// A target can be: a CSS selector, an Element, a DOMRect-like {x, y, width, height} (screen pixels), a THREE.Vector3 or {x,y,z}
// in the world (needs `project`), a { position, radius } world sphere, or a function returning any of these. No target: a card in the middle.
// A step's `done` is checked every frame; `enter` runs when the step opens, `leave` when it closes.

const CSS = `
.btut-dim{position:fixed;inset:0;z-index:9998;pointer-events:none}
.btut-hole{position:fixed;border-radius:14px;box-shadow:0 0 0 9999px rgba(6,8,14,.62);outline:3px solid #9b8cff;outline-offset:2px;transition:all .25s ease;pointer-events:none}
.btut-hole.none{box-shadow:0 0 0 9999px rgba(6,8,14,.62);outline:none;width:0!important;height:0!important}
.btut-card{position:fixed;z-index:9999;max-width:min(380px,92vw);background:#151a2a;color:#f3f4fa;border-radius:16px;padding:16px 18px 14px;
  font:15px/1.45 system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.5);transition:left .25s ease,top .25s ease}
.btut-card h3{margin:0 0 6px;font-size:18px;color:#b9adff}
.btut-card p{margin:0 0 12px;white-space:pre-wrap}
.btut-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.btut-row button{font:inherit;border:0;border-radius:10px;padding:9px 14px;background:#2a3150;color:#f3f4fa;cursor:pointer;min-height:40px}
.btut-row button.go{background:#5b4bd6;flex:1}
.btut-row button:disabled{opacity:.6;cursor:default}
.btut-dots{font-size:12px;color:#9aa0b8;margin-left:auto}
.btut-opt{display:flex;gap:8px;align-items:center;margin-top:10px;font-size:13px;color:#b9bdd0;cursor:pointer;user-select:none}
.btut-help{position:fixed;z-index:9999;left:50%;top:50%;transform:translate(-50%,-50%);width:min(460px,92vw);max-height:80vh;overflow:auto;
  background:#151a2a;color:#f3f4fa;border-radius:16px;padding:16px;font:15px system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.5)}
.btut-help button{display:block;width:100%;text-align:left;font:inherit;border:0;border-radius:10px;padding:12px;margin:6px 0;background:#2a3150;color:#f3f4fa;cursor:pointer}
.btut-help small{color:#9aa0b8}
`;

export class Tutorial {
  constructor(opts = {}) {
    this.project = opts.project || null;          // (x, y, z) world -> normalised device coords {x, y, z} (THREE: new THREE.Vector3(x, y, z).project(camera))
    this.canvas = opts.canvas || null;            // the element the 3D view is drawn in (for world targets)
    this.key = opts.storageKey || 'breneland.tutorial';
    this.lessons = []; this.lesson = null; this.i = 0; this.raf = 0; this.waitedAt = 0;
    this.onFinish = opts.onFinish || (() => {});
    if (!document.getElementById('btut-css')) { const s = document.createElement('style'); s.id = 'btut-css'; s.textContent = CSS; document.head.appendChild(s); }
  }
  get running() { return !!this.lesson; }
  saved() { try { return JSON.parse(localStorage.getItem(this.key) || '{}'); } catch { return {}; } }
  save(o) { try { localStorage.setItem(this.key, JSON.stringify({ ...this.saved(), ...o })); } catch { } }
  add(lesson) { this.lessons.push(lesson); return lesson; }
  isOff(id) { return !!(this.saved().off || {})[id]; }
  setOff(id, v) { const off = { ...(this.saved().off || {}) }; off[id] = !!v; this.save({ off }); }

  // the lessons marked atStart, one after another, unless ticked off
  startAtStart() { const l = this.lessons.find(x => x.atStart && !this.isOff(x.id)); if (l) this.start(l.id); return !!l; }

  start(id) {
    const l = typeof id === 'string' ? this.lessons.find(x => x.id === id) : id; if (!l || !l.steps.length) return;
    this.stop(true); this.closeHelp(); this.lesson = l; this.i = -1;
    this.dim = el('div', 'btut-dim'); this.hole = el('div', 'btut-hole none'); this.dim.appendChild(this.hole);
    this.card = el('div', 'btut-card'); this.card.setAttribute('role', 'dialog'); this.card.setAttribute('aria-live', 'polite');
    document.body.append(this.dim, this.card);
    this.keys = e => { if (!this.lesson) return; if (e.key === 'Escape') this.stop(); else if (e.key === 'Enter' && !this.waiting()) this.go(1); };
    addEventListener('keydown', this.keys);
    this.show(0); this.loop();
  }
  stop(quiet) {
    if (!this.lesson) return; const l = this.lesson, s = l.steps[this.i];
    try { s && s.leave && s.leave(); } catch (e) { console.warn('tutorial leave', e); }
    cancelAnimationFrame(this.raf); removeEventListener('keydown', this.keys);
    this.dim.remove(); this.card.remove(); this.lesson = null;
    if (!quiet) this.onFinish(l.id, this.i >= l.steps.length - 1);
  }
  waiting() { const s = this.lesson && this.lesson.steps[this.i]; return !!(s && s.done && !this.doneOk); }
  go(d) { const n = this.i + d; if (n >= this.lesson.steps.length) return this.stop(); if (n >= 0) this.show(n); }

  show(n) {
    const l = this.lesson, old = l.steps[this.i];
    try { old && old.leave && old.leave(); } catch (e) { console.warn('tutorial leave', e); }
    this.i = n; const s = l.steps[n]; this.doneOk = false; this.waitedAt = 0;
    try { s.enter && s.enter(); } catch (e) { console.warn('tutorial enter', e); }
    const last = n === l.steps.length - 1;
    this.card.innerHTML = '';
    const h = el('h3'); h.textContent = s.title || ''; const p = el('p'); p.textContent = s.text || '';
    const row = el('div', 'btut-row');
    const back = btn('Back', () => this.go(-1)); back.disabled = n === 0;
    this.next = btn(last ? 'Done' : 'Next', () => this.go(1), 'go');
    const skip = btn(last ? 'Close' : 'Skip', () => this.stop());
    const dots = el('span', 'btut-dots'); dots.textContent = `${n + 1} / ${l.steps.length}`;
    row.append(back, this.next, skip, dots); this.card.append(h, p, row);
    if (l.atStart) {   // the "Don't show this at start" tick lives on every card of an at-start lesson
      const o = el('label', 'btut-opt'); const c = document.createElement('input'); c.type = 'checkbox'; c.checked = this.isOff(l.id);
      c.onchange = () => this.setOff(l.id, c.checked); o.append(c, document.createTextNode("Don't show this at start")); this.card.append(o);
    }
    this.refreshNext(); this.place();
  }
  refreshNext() {
    const s = this.lesson.steps[this.i], wait = this.waiting();
    this.next.disabled = wait; this.next.textContent = wait ? (s.waitText || 'Waiting for you...') : (this.i === this.lesson.steps.length - 1 ? 'Done' : 'Next');
  }

  // where the target is on screen, in pixels, or null
  rect(t) {
    if (typeof t === 'function') { try { t = t(); } catch { t = null; } }
    if (!t) return null;
    if (typeof t === 'string') { t = document.querySelector(t); if (!t) return null; }   // (a selector that matches nothing: no spotlight)
    if (t instanceof Element) { const r = t.getBoundingClientRect(); return r.width || r.height ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; }
    if ('width' in t && 'height' in t && !('z' in t)) return { x: t.x, y: t.y, w: t.width, h: t.height };
    const pos = t.position || t, rad = t.radius || 0.35;   // a world point, or { position, radius }
    if (!this.project || pos.z == null) return null;
    const box = (this.canvas || document.documentElement).getBoundingClientRect();
    const c = this.project(pos.x, pos.y, pos.z);
    if (!c || c.z > 1 || c.z < -1) return null;   // behind the camera
    const sx = box.left + (c.x + 1) / 2 * box.width, sy = box.top + (1 - c.y) / 2 * box.height;
    const e = this.project(pos.x, pos.y + rad, pos.z), r = e ? Math.max(28, Math.abs(((1 - e.y) / 2 * box.height + box.top) - sy)) : 60;
    return { x: sx - r, y: sy - r, w: 2 * r, h: 2 * r };
  }
  place() {
    const s = this.lesson.steps[this.i], r = this.rect(s.target), pad = 8, vw = innerWidth, vh = innerHeight;
    if (!r) { this.hole.className = 'btut-hole none'; Object.assign(this.hole.style, { left: vw / 2 + 'px', top: vh / 2 + 'px' }); }
    else { this.hole.className = 'btut-hole'; Object.assign(this.hole.style, { left: r.x - pad + 'px', top: r.y - pad + 'px', width: r.w + 2 * pad + 'px', height: r.h + 2 * pad + 'px' }); }
    const cw = this.card.offsetWidth, ch = this.card.offsetHeight; let x, y;
    if (!r) { x = (vw - cw) / 2; y = (vh - ch) / 2; }
    else {   // beside the spotlight: below, else above, else right, else left; always on screen
      const below = r.y + r.h + pad + 12, above = r.y - pad - 12 - ch;
      if (below + ch < vh) { y = below; x = r.x + r.w / 2 - cw / 2; }
      else if (above > 0) { y = above; x = r.x + r.w / 2 - cw / 2; }
      else if (r.x + r.w + pad + 12 + cw < vw) { x = r.x + r.w + pad + 12; y = r.y + r.h / 2 - ch / 2; }
      else { x = r.x - pad - 12 - cw; y = r.y + r.h / 2 - ch / 2; }
    }
    this.card.style.left = Math.max(8, Math.min(vw - cw - 8, x)) + 'px'; this.card.style.top = Math.max(8, Math.min(vh - ch - 8, y)) + 'px';
  }
  loop() {
    this.raf = requestAnimationFrame(() => {
      if (!this.lesson) return;
      const s = this.lesson.steps[this.i];
      if (s.done && !this.doneOk) { let ok = false; try { ok = !!s.done(); } catch { } if (ok) { this.doneOk = true; this.waitedAt = performance.now(); this.refreshNext(); } }
      if (this.doneOk && s.done && s.autoNext !== false && performance.now() - this.waitedAt > 700) { this.go(1); }
      else this.place();
      this.loop();
    });
  }

  // the Help list: every lesson, to replay any of them
  openHelp() {
    this.closeHelp(); const d = el('div', 'btut-help'); d.setAttribute('role', 'dialog');
    const h = el('h3'); h.textContent = 'Help and tutorials'; h.style.margin = '0 0 6px'; d.appendChild(h);
    for (const l of this.lessons) { const b = btn('', () => this.start(l.id)); b.innerHTML = `<b></b><br><small></small>`; b.querySelector('b').textContent = l.name; b.querySelector('small').textContent = l.about || ''; d.appendChild(b); }
    const c = btn('Close', () => this.closeHelp()); c.style.textAlign = 'center'; d.appendChild(c);
    document.body.appendChild(d); this.help = d;
  }
  closeHelp() { if (this.help) { this.help.remove(); this.help = null; } }
}

function el(tag, cls) { const e = document.createElement(tag); if (cls) e.className = cls; return e; }
function btn(text, on, cls) { const b = el('button', cls); b.type = 'button'; b.textContent = text; b.onclick = on; return b; }
