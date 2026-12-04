// Breneland's phone: an item in your pocket for two things.
//  (a) Far talk: call another online player who is too far away to hear you. Contacts are the players online now; a call rings
//      on their screen (accept / decline), then the two of you share a call channel (text lines here; the game's voice chat could
//      carry it too, see README). Built as an adapter over the game's own connection (net.js: net.send(obj), net.on(type, fn) -> off),
//      so it needs 4 small server message types (README: lib/phone.js). An in-memory FakeHub stands in for the server in the demo/test.
//  (b) Townsfolk call YOU: a scripted small talk or a little task, from kit/personality (Personality.callScript). No AI anywhere.
// You need a phone for both (Andrew, 2026-11-29: players BUY one with fish from Dale's stand, kit/phone-shop): pass ownsPhone() and
// carriedPhone(); without one the panel says where to buy one, nobody can ring you and townsfolk do not call. While you are on a call
// your character holds the phone to the ear: onCallStart / onCallEnd tell the game when (it attaches kit/phone-shop's phone model and
// blends the pose), and onRemoteCall(sid, on, colour) tells it when another player is on a call, so they show theirs too.
// One file, no libraries, no network of its own.
//
//   import { Phone } from './phone.js';
//   const phone = new Phone({ transport: net, me: () => ({ sid: net.sid, name: profile.name }),
//     contacts: () => [...remotes.map.values()].map(r => ({ sid: r.sid, name: r.name, color: r.color, dist: dist(r) })),
//     onTask: task => ctx.quests.set(task.id, { title: task.title, text: task.text }), ring: on => on && audio.ui('chime') });
//   phone.ringFromNpc(kevinPersonality, 'task', { hour, name: profile.name });   // a townsperson calls
//
// Messages (client <-> server), every one small JSON on the lobby socket:
//   { t: 'call', to, cid }                 -> the callee gets { t: 'call', from, name, cid }          (ring)
//   { t: 'call-ans', cid, ok }             -> the caller gets { t: 'call-ans', cid, ok, why? }        (accept / decline / busy)
//   { t: 'call-line', cid, text }          -> the other gets  { t: 'call-line', cid, from, text }     (the call channel)
//   { t: 'call-end', cid, why }            -> the other gets  { t: 'call-end', cid, why }             (hang up, timeout, gone)
//   'call' and an accepting 'call-ans' also carry ph (the colour of the phone you carry), so the other end can draw it; a callee with
//   no phone answers { ok: false, why: 'nophone' }. The server tells everyone else { t: 'call-state', sid, on, ph } when a call goes
//   live and when it ends (README: lib/phone.js), so bystanders see the phone at the caller's ear too.

const CSS = `
.bph-btn{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:9000;width:52px;height:52px;border-radius:16px;border:0;
  background:#2b2340;color:#fff;font:600 22px system-ui;box-shadow:0 4px 16px rgba(0,0,0,.4);cursor:pointer}
.bph-btn .bph-badge{position:absolute;top:-5px;right:-5px;min-width:20px;height:20px;border-radius:10px;background:#ff5a6e;font-size:12px;line-height:20px}
.bph{position:fixed;right:12px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:9001;width:min(340px,94vw);max-height:min(560px,78vh);display:flex;flex-direction:column;
  background:#151a2a;color:#f3f4fa;border-radius:22px;box-shadow:0 12px 40px rgba(0,0,0,.55);font:15px/1.4 system-ui,sans-serif;overflow:hidden}
.bph header{display:flex;align-items:center;gap:8px;padding:12px 14px;background:#1e2540}.bph header b{flex:1;font-size:16px}
.bph button{font:inherit;border:0;border-radius:12px;min-height:44px;padding:8px 14px;background:#2a3150;color:#f3f4fa;cursor:pointer}
.bph .tabs{display:flex;gap:6px;padding:8px 10px}.bph .tabs button{flex:1}.bph .tabs button[aria-selected=true]{background:#5b4bd6}
.bph .list{overflow:auto;padding:4px 10px 12px;flex:1}.bph .row{display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid #232a44}
.bph .row i{width:12px;height:12px;border-radius:50%;background:var(--c,#ffd34d);flex:none}.bph .row span{flex:1;min-width:0}.bph .row small{display:block;color:#9aa0b8}
.bph .ring{padding:22px 16px;text-align:center}.bph .ring .who{font-size:22px;font-weight:700;margin:6px 0 2px}.bph .ring .sub{color:#9aa0b8;margin-bottom:18px}
.bph .ring .btns{display:flex;gap:12px}.bph .ring .btns button{flex:1;min-height:52px}.bph .ok{background:#2f9b5a!important}.bph .no{background:#c7392f!important}
.bph .lines{overflow:auto;padding:10px 12px;flex:1;display:flex;flex-direction:column;gap:6px;min-height:120px}
.bph .ln{max-width:85%;padding:7px 11px;border-radius:14px;background:#2a3150;align-self:flex-start;white-space:pre-wrap}.bph .ln.me{align-self:flex-end;background:#5b4bd6}
.bph .ln.sys{align-self:center;background:none;color:#9aa0b8;font-size:13px}
.bph .choices{display:flex;flex-direction:column;gap:6px;padding:0 12px 10px}
.bph form{display:flex;gap:6px;padding:8px 10px 12px}.bph input{flex:1;font:inherit;border:0;border-radius:12px;padding:10px;background:#232a44;color:#fff;min-width:0}
.bph .empty{color:#9aa0b8;padding:16px 4px;text-align:center}
.bph .nophone{padding:22px 16px;text-align:center}.bph .nophone b{display:block;font-size:18px;margin-bottom:8px}.bph .nophone p{margin:0;color:#c9cde0}
.bph.ringing .who{animation:bph-shake .5s ease-in-out infinite alternate}@keyframes bph-shake{from{transform:rotate(-1.2deg)}to{transform:rotate(1.2deg)}}
`;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (text, on, cls) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = on; return b; };
let cidN = 0;

export class Phone {
  constructor(o = {}) {
    this.tr = o.transport || null;
    this.me = typeof o.me === 'function' ? o.me : () => o.me || { sid: 'me', name: 'You' };
    this.contacts = o.contacts || (() => []);
    this.hear = o.hearRange ?? 25;          // m: closer than this, just talk (voice.js range); the call button says so
    this.ringFor = o.ringSeconds ?? 20;     // s before an unanswered call is missed
    this.onTask = o.onTask || (() => {});
    this.ringHook = o.ring || (() => {});
    this.onChange = o.onChange || (() => {});
    this.now = o.now || (() => performance.now() / 1000);
    // owning a phone (kit/phone-shop): carriedPhone() -> the colour id in your pocket or null; ownsPhone() -> bool. Neither given: you
    // have one (the old behaviour, for pages without the shop).
    this.carriedPhone = o.carriedPhone || (() => null);
    this.ownsPhone = o.ownsPhone || (o.carriedPhone ? () => !!o.carriedPhone() : () => true);
    this.shopHint = o.shopHint ?? 'Dale sells them at his stand on the corner of Breneland Rd and Summit Rd, 10 am to 7 pm. 25 fish, any colour.';
    this.onCallStart = o.onCallStart || (() => {});   // ({ cid, peer, dir, npc, colour }): put the phone in the hand, pose to the ear
    this.onCallEnd = o.onCallEnd || (() => {});       // ({ cid, peer, why }): back in the pocket
    this.onRemoteCall = o.onRemoteCall || (() => {}); // (sid, on, colour): another player is (or is no longer) on a call
    this.remoteOn = new Map();                        // sid -> colour of players shown on a call
    this.call = null;                       // { cid, peer: { sid, name }, dir: 'out'|'in', state: 'ringing'|'live', npc?, script? }
    this.missed = [];                       // [{ name, sid?, npc?, kind?, ctx?, at }]
    this.log = [];                          // [{ who: 'me'|'them'|'sys', text }] of the current call
    this.open = false; this.tab = 'contacts';
    if (!document.getElementById('bph-css')) { const s = el('style'); s.id = 'bph-css'; s.textContent = CSS; document.head.append(s); }
    this.button = btn('', () => this.toggle(), 'bph-btn'); this.button.setAttribute('aria-label', 'Phone'); this.button.innerHTML = '&#128241;<b class="bph-badge" hidden></b>';
    (o.mount || document.body).append(this.button);
    this.panel = el('div', 'bph'); this.panel.setAttribute('role', 'dialog'); this.panel.setAttribute('aria-label', 'Phone'); this.panel.hidden = true;
    (o.mount || document.body).append(this.panel);
    this.offs = [];
    if (this.tr) {
      const on = (t, f) => { const off = this.tr.on(t, f); if (typeof off === 'function') this.offs.push(off); };
      on('call', m => this._incoming(m)); on('call-ans', m => this._answered(m)); on('call-line', m => this._line(m)); on('call-end', m => this._ended(m));
      on('call-state', m => { if (m && m.sid && m.sid !== this.me().sid) this._remote(m.sid, !!m.on, m.ph); });
    }
    this.render();
  }
  destroy() { for (const f of this.offs) f(); clearTimeout(this.timer); this.button.remove(); this.panel.remove(); }
  toggle(v = !this.open) { this.open = v; this.render(); }

  // ---------------------------------------------------------------- player calls
  hasPhone() { try { return !!this.ownsPhone(); } catch { return false; } }
  colour() { try { return this.carriedPhone() || null; } catch { return null; } }
  canCall(c) { return this.hasPhone() && !this.call && !!this.tr && c && c.sid !== this.me().sid && c.phone !== false && !(c.dist != null && c.dist < this.hear); }
  dial(sid) {
    const c = this.contacts().find(x => x.sid === sid); if (!this.canCall(c)) return false;
    const cid = this.me().sid + '-' + (++cidN) + '-' + Math.floor(this.now() * 1000);
    this.call = { cid, peer: { sid: c.sid, name: c.name }, dir: 'out', state: 'ringing' }; this.log = [];
    this.tr.send({ t: 'call', to: c.sid, cid, ph: this.colour() });
    this._hold(); // (the phone goes to your ear while it rings)
    this._timeout(() => { if (this.call && this.call.cid === cid && this.call.state === 'ringing') { this.tr.send({ t: 'call-end', cid, why: 'timeout' }); this._close('No answer'); } });
    this.open = true; this.render(); return true;
  }
  _incoming(m) {
    if (!this.hasPhone()) { this.tr.send({ t: 'call-ans', cid: m.cid, ok: false, why: 'nophone' }); return; } // (no phone: nothing rings)
    if (this.call) { this.tr.send({ t: 'call-ans', cid: m.cid, ok: false, why: 'busy' }); this.missed.unshift({ name: m.name, sid: m.from, at: this.now() }); this.render(); return; }
    this.call = { cid: m.cid, peer: { sid: m.from, name: m.name, ph: m.ph || null }, dir: 'in', state: 'ringing' }; this.log = [];
    this.ringHook(true);
    this._timeout(() => { if (this.call && this.call.cid === m.cid && this.call.state === 'ringing') { this.missed.unshift({ name: m.name, sid: m.from, at: this.now() }); this._close(null); } });
    this.open = true; this.render();
  }
  accept() {
    const c = this.call; if (!c || c.dir !== 'in' || c.state !== 'ringing') return;
    clearTimeout(this.timer); this.ringHook(false);
    if (c.npc) return this._npcAnswer();
    c.state = 'live'; this.tr.send({ t: 'call-ans', cid: c.cid, ok: true, ph: this.colour() }); this._sys('Connected with ' + c.peer.name);
    this._hold(); this._remote(c.peer.sid, true, c.peer.ph); this.render();
  }
  decline() {
    const c = this.call; if (!c) return; clearTimeout(this.timer); this.ringHook(false);
    if (c.npc) { this.missed.unshift({ name: c.peer.name, npc: c.npc, kind: c.kind, ctx: c.ctx, at: this.now() }); return this._close(null); }
    if (c.dir === 'in' && c.state === 'ringing') this.tr.send({ t: 'call-ans', cid: c.cid, ok: false, why: 'declined' });
    else this.tr.send({ t: 'call-end', cid: c.cid, why: 'hangup' });
    this._close(null);
  }
  hangup() { this.decline(); }
  _answered(m) {
    const c = this.call; if (!c || c.cid !== m.cid || c.dir !== 'out') return; clearTimeout(this.timer);
    if (m.ok) { c.state = 'live'; c.peer.ph = m.ph || null; this._sys('Connected with ' + c.peer.name); this._remote(c.peer.sid, true, c.peer.ph); this.render(); }
    else this._close(m.why === 'busy' ? c.peer.name + ' is on another call' : m.why === 'gone' ? c.peer.name + ' is not online' : m.why === 'nophone' ? c.peer.name + ' has no phone yet' : c.peer.name + ' declined');
  }
  say(text) {
    text = String(text || '').trim().slice(0, 200); const c = this.call; if (!text || !c || c.state !== 'live' || c.npc) return false;
    this.tr.send({ t: 'call-line', cid: c.cid, text }); this.log.push({ who: 'me', text }); this.render(); return true;
  }
  _line(m) { const c = this.call; if (!c || c.cid !== m.cid || c.state !== 'live') return; this.log.push({ who: 'them', text: String(m.text || '').slice(0, 200) }); this.render(); }
  _ended(m) {
    const c = this.call; if (!c || c.cid !== m.cid) return; clearTimeout(this.timer); this.ringHook(false);
    if (c.dir === 'in' && c.state === 'ringing') this.missed.unshift({ name: c.peer.name, sid: c.peer.sid, at: this.now() });
    this._close(m.why === 'gone' ? c.peer.name + ' went offline' : c.peer.name + ' hung up');
  }

  // ---------------------------------------------------------------- townsfolk calls (kit/personality)
  /** a townsperson rings you: kind 'task' | 'smalltalk'. false when they would not call now (asleep, away) or you are on a call */
  ringFromNpc(pers, kind = 'smalltalk', ctx = {}) {
    if (this.call || !pers || !pers.callScript || !this.hasPhone()) return false; // (townsfolk only call players who own a phone)
    const script = pers.callScript(kind, ctx); if (!script) return false;
    this.call = { cid: 'npc-' + (++cidN), peer: { name: pers.def.name }, dir: 'in', state: 'ringing', npc: pers, kind, ctx, script }; this.log = [];
    this.ringHook(true);
    this._timeout(() => { if (this.call && this.call.npc === pers && this.call.state === 'ringing') { this.missed.unshift({ name: pers.def.name, npc: pers, kind, ctx, at: this.now() }); this._close(null); } });
    this.open = true; this.render(); return true;
  }
  _npcAnswer() {
    const c = this.call; c.state = 'live'; this._hold();
    for (const l of c.script.lines) this.log.push({ who: 'them', text: l });
    c.choices = c.script.choices.length ? c.script.choices : [{ label: 'Bye!', reply: 'Bye now!' }];
    this.render();
  }
  choose(i) {
    const c = this.call; if (!c || !c.npc || !c.choices || !c.choices[i]) return;
    const ch = c.choices[i]; this.log.push({ who: 'me', text: ch.label });
    const reply = c.npc.answer(ch, c.ctx); if (reply) this.log.push({ who: 'them', text: reply });
    if (ch.accept && c.script.task) { this.onTask(c.script.task, c.npc); this._sys('New task: ' + c.script.task.title); }
    c.choices = null; c.done = true; this.render();
  }
  callBack(i) {
    const m = this.missed[i]; if (!m || this.call || !this.hasPhone()) return false;
    this.missed.splice(i, 1);
    if (m.npc) { const ok = this.ringFromNpc(m.npc, m.kind, m.ctx); if (ok) this.accept(); return ok; }
    return this.dial(m.sid);
  }

  // ---------------------------------------------------------------- bits
  _timeout(f) { clearTimeout(this.timer); this.timer = setTimeout(f, this.ringFor * 1000); }
  _sys(text) { this.log.push({ who: 'sys', text }); }
  _close(note) {
    const c = this.call; this.ringHook(false); clearTimeout(this.timer); this.call = null; this.note = note;
    if (c && c.peer.sid) this._remote(c.peer.sid, false);
    if (this.held) { const h = this.held; this.held = null; this.onCallEnd({ cid: h.cid, peer: h.peer, why: note || 'hangup' }); }
    this.render();
  }
  // your character holds the phone (once per call); another player shown on a call or not
  _hold() { const c = this.call; if (!c || (this.held && this.held.cid === c.cid)) return; this.held = { cid: c.cid, peer: c.peer }; this.onCallStart({ cid: c.cid, peer: c.peer, dir: c.dir, npc: !!c.npc, colour: this.colour() }); }
  _remote(sid, on, ph) {
    if (on) { const was = this.remoteOn.get(sid); if (this.remoteOn.has(sid) && was === (ph || null)) return; this.remoteOn.set(sid, ph || null); this.onRemoteCall(sid, true, ph || null); }
    else if (this.remoteOn.has(sid)) { this.remoteOn.delete(sid); this.onRemoteCall(sid, false, null); }
  }

  render() {
    const P = this.panel, c = this.call;
    const badge = this.button.querySelector('.bph-badge'); badge.hidden = !this.missed.length; badge.textContent = String(this.missed.length);
    P.hidden = !this.open; P.classList.toggle('ringing', !!(c && c.state === 'ringing' && c.dir === 'in'));
    P.replaceChildren();
    const head = el('header'); head.append(el('b', '', c ? (c.state === 'live' ? 'On a call' : c.dir === 'in' ? 'Incoming call' : 'Calling...') : 'Phone'), btn('Close', () => this.toggle(false), 'bph-close'));
    P.append(head);
    if (c && c.state === 'ringing') {
      const r = el('div', 'ring'); r.append(el('div', 'sub', c.dir === 'in' ? (c.npc ? 'is calling you' : 'is calling from far away') : 'Ringing...'), el('div', 'who', c.peer.name));
      const b = el('div', 'btns');
      if (c.dir === 'in') b.append(btn('Decline', () => this.decline(), 'no bph-decline'), btn('Answer', () => this.accept(), 'ok bph-answer'));
      else b.append(btn('Cancel', () => this.hangup(), 'no bph-hangup'));
      r.append(b); P.append(r);
    } else if (c) {
      const sub = el('div', 'tabs'); sub.append(el('b', '', c.peer.name)); P.append(sub);
      const L = el('div', 'lines');
      for (const l of this.log) L.append(el('div', 'ln ' + (l.who === 'me' ? 'me' : l.who === 'sys' ? 'sys' : 'them'), l.text));
      P.append(L);
      if (c.npc && c.choices) { const ch = el('div', 'choices'); c.choices.forEach((x, i) => ch.append(btn(x.label, () => this.choose(i), 'bph-choice'))); P.append(ch); }
      if (!c.npc) {
        const f = el('form'); const inp = el('input'); inp.placeholder = 'Say something'; inp.maxLength = 200; inp.setAttribute('aria-label', 'Say on the call');
        f.onsubmit = e => { e.preventDefault(); if (this.say(inp.value)) inp.value = ''; setTimeout(() => P.querySelector('input')?.focus(), 0); };
        f.append(inp, btn('Send', () => f.requestSubmit())); P.append(f);
      }
      const end = el('div', 'choices'); end.append(btn(c.npc && c.done ? 'Hang up' : 'End call', () => (c.npc ? this._close(null) : this.hangup()), 'no bph-hangup')); P.append(end);
      requestAnimationFrame(() => { L.scrollTop = L.scrollHeight; });
    } else {
      const tabs = el('div', 'tabs');
      for (const [id, label] of [['contacts', 'Contacts'], ['missed', `Missed${this.missed.length ? ' (' + this.missed.length + ')' : ''}`]]) {
        const b = btn(label, () => { this.tab = id; this.render(); }, 'bph-tab-' + id); b.setAttribute('aria-selected', String(this.tab === id)); tabs.append(b);
      }
      if (!this.hasPhone()) { // no phone: where to get one, and nothing else
        const n = el('div', 'nophone bph-nophone'); n.append(el('b', '', 'You do not have a phone yet.'), el('p', '', this.shopHint)); P.append(n);
        if (this.note) { P.append(el('div', 'empty bph-note', this.note)); this.note = null; }
        this.onChange(this); return;
      }
      P.append(tabs);
      if (this.note) { const n = el('div', 'empty bph-note', this.note); P.append(n); this.note = null; }
      const list = el('div', 'list');
      if (this.tab === 'contacts') {
        const cs = this.contacts().filter(x => x.sid !== this.me().sid);
        if (!cs.length) list.append(el('div', 'empty', 'Nobody else is online right now.'));
        for (const x of cs) {
          const row = el('div', 'row'); row.dataset.sid = x.sid; const dot = el('i'); dot.style.setProperty('--c', x.color || '#ffd34d');
          const near = x.dist != null && x.dist < this.hear, none = x.phone === false;
          const s = el('span'); s.append(el('b', '', x.name), el('small', '', none ? 'No phone yet' : near ? 'Close by: just talk' : x.dist != null ? Math.round(x.dist) + ' m away' : 'Online'));
          const b = btn(none ? 'No phone' : near ? 'Near' : 'Call', () => this.dial(x.sid), 'bph-call'); b.disabled = !this.canCall(x);
          row.append(dot, s, b); list.append(row);
        }
      } else {
        if (!this.missed.length) list.append(el('div', 'empty', 'No missed calls.'));
        this.missed.forEach((m, i) => { const row = el('div', 'row'); const s = el('span'); s.append(el('b', '', m.name), el('small', '', m.npc ? 'Missed call (townsperson)' : 'Missed call')); row.append(el('i'), s, btn('Call back', () => this.callBack(i), 'bph-callback')); list.append(row); });
      }
      P.append(list);
    }
    this.onChange(this);
  }
}

// ---------------------------------------------------------------- the stand-in server (demo and test)
// FakeHub routes the four messages the way lib/phone.js would on the real server (see README): one hub, many transports.
export class FakeHub {
  constructor() { this.peers = new Map(); this.calls = new Map(); }
  connect(sid, name) {
    const subs = new Map(), hub = this;
    const tr = {
      sid, name,
      on(t, f) { if (!subs.has(t)) subs.set(t, new Set()); subs.get(t).add(f); return () => subs.get(t).delete(f); },
      send(m) { hub._recv(sid, JSON.parse(JSON.stringify(m))); },
      _deliver(m) { for (const f of subs.get(m.t) || []) f(m); },
      close() { hub.leave(sid); },
    };
    this.peers.set(sid, tr); return tr;
  }
  _tell(sid, m) { const p = this.peers.get(sid); if (p) setTimeout(() => p._deliver(m), 0); }
  _recv(from, m) {
    const me = this.peers.get(from); if (!me) return;
    if (m.t === 'call') {
      if (!this.peers.has(m.to)) return this._tell(from, { t: 'call-ans', cid: m.cid, ok: false, why: 'gone' });
      this.calls.set(m.cid, { a: from, b: m.to, live: false, pa: m.ph || null });
      this._tell(m.to, { t: 'call', from, name: me.name, cid: m.cid, ph: m.ph || null });
    } else if (m.t === 'call-ans') {
      const c = this.calls.get(m.cid); if (!c || c.b !== from) return;
      if (m.ok) { c.live = true; c.pb = m.ph || null; } else this.calls.delete(m.cid);
      this._tell(c.a, { t: 'call-ans', cid: m.cid, ok: !!m.ok, why: m.why, ph: m.ph || null });
      if (m.ok) this._state(c, true);
    } else if (m.t === 'call-line') {
      const c = this.calls.get(m.cid); if (!c || !c.live || (from !== c.a && from !== c.b)) return;
      this._tell(from === c.a ? c.b : c.a, { t: 'call-line', cid: m.cid, from, text: String(m.text).slice(0, 200) });
    } else if (m.t === 'call-end') {
      const c = this.calls.get(m.cid); if (!c || (from !== c.a && from !== c.b)) return;
      this.calls.delete(m.cid); this._tell(from === c.a ? c.b : c.a, { t: 'call-end', cid: m.cid, why: m.why || 'hangup' });
      if (c.live) this._state(c, false);
    }
  }
  // everyone but the two on the call hears who is on one (so their characters show the phone at the ear)
  _state(c, on) { for (const sid of this.peers.keys()) if (sid !== c.a && sid !== c.b) for (const [who, ph] of [[c.a, c.pa], [c.b, c.pb]]) this._tell(sid, { t: 'call-state', sid: who, on, ph: on ? ph : null }); }
  leave(sid) {
    this.peers.delete(sid);
    for (const [cid, c] of this.calls) if (c.a === sid || c.b === sid) { this.calls.delete(cid); this._tell(c.a === sid ? c.b : c.a, { t: 'call-end', cid, why: 'gone' }); if (c.live) this._state(c, false); }
  }
}
