// Little Shepersville: the relay's story side. Brenai's server is every character's mind and the only keeper of the story;
// VaM is the body and the town. The Brenai routes are the Brenai session's spec (brenai/specs/little-shepersville-routes.md
// on main, with its "As built" section of 28 Nov 2026). What the relay could not use as-is, and what it still needs from them: vam/specs/relay-vs-brenai-routes.md.
//
// Relay routes for the VaM plugin (all local):
//   GET  /story/state            {live, on, name, day, season, time, date, place, placeName, cast{who:{where,here,mood,level}},
//                                 pending{id, who, place, question, answers[{id, text}]}, book{chapter, words, chapterWords, total, finished, missed,
//                                 deadline{day, date, chapters}}, inspiration{mystery, heart, wit, drama, dread: 0..9}, inbox[{who, text, date, read}],
//                                 unread{}, next, places{id: scene}, note, ending?{id, title, text, book}}  (ending: the year is over, on false, no pending)
//   POST /story/start            {name, again?} -> {ok, state} | 409 {error, running: true}
//   POST /story/say              {who, text, place, present[], voice, mode: 'text'|'call'}
//                                 -> {who, text: '*action* words', spoken, actions[], mood, choice?, events?, voice, mode} | {error}
//   POST /story/choose           {id, answer: answer id} -> {ok, lines[{who, text, spoken, actions, mood, voice}], state} | 409 {error}
//                                 (the voices are made one after another, each in her own voice, so the plugin plays them in order)
//   POST /story/go               {place} -> {ok, state, arrived[{who}], summary?, events?, id?, note?}: Brenai moves you, then VaM loads the scene
//                                 (arrived: everyone at the place after the move; 409 = "Answer the choice first")
//   POST /story/rest             {until: 'next'|'sleep'|'skip'} -> {ok, state, summary, events?}
//   POST /story/write            {beat, score 0..1} -> {ok, words, chapter, chapterWords, inspiration, block?, finished?[chapter], state, summary?,
//                                 events?, selfie?{file, caption}}  (409 away from the cabin = "You can only write at the cabin. Go home first.")
// events kinds: text, selfie, leaves, arrives, call, notice {text} (a small thing the player notices).
//   GET  /story/selfies          {selfies: [{file, webp, local, caption, at}]}: Margo's unlocked selfies; file is our JPG copy when we have one
//   POST /story/call             {who, action: 'answer'|'decline'|'ignore'|'end'} -> {ok, events?} | {ok:false, note}  (provisional: the phone's calls)
// The answers pass Brenai's phone fields through: events [{kind, who, ...}], calling: who, unread {who: n}.
// 409 from Brenai = "She's still answering" (say), 503 = "They're not here right now" (her mind on the PC is offline).
//   GET  /story/places           {places: {id: scene path}, all: [ids], names{}};  POST {place, scene} sets one (relay-local: VaM setup, not story)
//   POST /story/goto             {place} -> only loads that place's scene in VaM (the story does not move)
//   GET  /story/margo            margo.json (her selfies and call faces, JPG)
//   GET  /story/media?p=         a picture from the story folder (JPG or PNG only, inside the folder)
//   GET  /story/personality?who=  {traits{}, mood, feeling}: Wizra from Brenai's robot panel (owner only), others provisional
//   POST /story/touch            {who, zone} -> tells her (Wizra's pat and poke today, the rest provisional)
//   GET  /story/writing          {title, text, words, at};  POST {title, text} saves the free-typing notebook on this PC
import fs from 'node:fs';
import path from 'node:path';

// traits as a list too ({name, value}), which the VaM plugin can walk
const withList = o => ({ ...o, traitList: Object.entries(o.traits || {}).map(([name, value]) => ({ name, value: +value || 0 })) });
export const CAST = ['wizra', 'zoe', 'belinda', 'margo'];
// the parts she can be touched on: Brenai's own touch areas plus the head; chest, hips and thighs stay off limits there
export const ZONES = ['head', 'face', 'hair', 'shoulder', 'arm', 'hand', 'belly', 'knee'];
export const CALL_ACTIONS = ['answer', 'decline', 'ignore', 'end'];
// Brenai's place ids (spa and boutique are one building, two places) and a friendly name for the relay's own notes
export const PLACES = ['cabin', 'pizza', 'boutique', 'spa', 'street', 'library', 'flat', 'lodge', 'trail', 'lake'];
export const PLACE_NAMES = { cabin: 'Rental cabin', pizza: 'Peak Pizza', boutique: 'Casa Belinda boutique', spa: 'Casa Belinda spa', street: 'Main Street', library: 'Library', flat: "Wizra's flat", lodge: 'Lodge', trail: 'Trail', lake: 'Lake' };
// the provisional names used before Brenai's spec, for scenes saved with them
const OLD_NAMES = { 'Rental cabin': ['cabin'], 'Peak Pizza': ['pizza'], 'Casa Belinda': ['boutique', 'spa'], 'Main Street': ['street'], Library: ['library'], "Wizra's flat": ['flat'], Lodge: ['lodge'], Trail: ['trail'], Lake: ['lake'] };
export const BEATS = ['clue', 'chase', 'confession', 'twist', 'quiet'];
export const RESTS = ['next', 'sleep', 'skip'];
const name = who => who ? who[0].toUpperCase() + who.slice(1) : '';
const placeOf = p => PLACES.includes(p) ? p : OLD_NAMES[p] ? OLD_NAMES[p][0] : null;

// the phone's fields in a Brenai answer, passed on to the plugin as they are (only the ones it reads)
const phone = (j, jpg) => {
  const o = {};
  if (j && Array.isArray(j.events)) o.events = j.events.filter(e => e && typeof e === 'object').map(e => e.kind === 'selfie' && e.file ? { ...e, ...jpg(e.file) } : e);
  if (j && typeof j.calling === 'string' && j.calling) o.calling = j.calling;
  if (j && j.unread && typeof j.unread === 'object') o.unread = j.unread;
  return o;
};
// *action* words: the display text the plugin's expression code reads, rebuilt from Brenai's separate actions
const acts = a => (Array.isArray(a) ? a : []).map(x => String(x || '').replace(/\*/g, '').trim()).filter(Boolean);
const display = (actions, text) => (actions.length ? actions.map(a => '*' + a + '*').join(' ') + ' ' : '') + String(text || '');
// a turning point with its answers as {id, text} (Brenai sends objects; plain strings get their place as the id)
export function normPending(p) {
  if (!p || typeof p !== 'object' || !p.id) return null;
  const answers = (Array.isArray(p.answers) ? p.answers : []).slice(0, 4).map((a, i) => a && typeof a === 'object' ? { id: String(a.id != null ? a.id : i), text: String(a.text || '') } : { id: String(i), text: String(a) });
  return { ...p, id: String(p.id), who: String(p.who || ''), place: String(p.place || ''), question: String(p.question || ''), answers };
}
export const MUSES = ['mystery', 'heart', 'wit', 'drama', 'dread'];
const num = (x, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+x || 0)));
// the last 12 texts, oldest first: {who, text, date, read}
export function normInbox(a) {
  return (Array.isArray(a) ? a : []).filter(t => t && typeof t === 'object' && t.text).slice(-12)
    .map(t => ({ who: String(t.who || ''), text: String(t.text), date: String(t.date || ''), read: t.read === true }));
}
export function normEnding(e) {
  if (!e || typeof e !== 'object' || (!e.id && !e.title)) return null;
  return { ...e, id: String(e.id || ''), title: String(e.title || ''), text: String(e.text || ''), book: e.book && typeof e.book === 'object' ? e.book : {} };
}
export function normState(j) {
  if (!j || typeof j !== 'object') return null;
  const o = { ...j, live: true, on: j.on !== false, place: String(j.place || ''), next: typeof j.next === 'string' ? j.next : '' };
  o.placeName = PLACE_NAMES[o.place] || o.place;
  if (j.name != null) o.name = String(j.name);
  const pend = normPending(j.pending); if (pend) o.pending = pend; else delete o.pending;
  if (!j.cast || typeof j.cast !== 'object') o.cast = {};
  if (!j.book || typeof j.book !== 'object') delete o.book;
  if (j.inspiration && typeof j.inspiration === 'object') { o.inspiration = {}; for (const k of MUSES) o.inspiration[k] = num(j.inspiration[k], 0, 9); } else delete o.inspiration;
  if (Array.isArray(j.inbox)) o.inbox = normInbox(j.inbox); else delete o.inbox;
  // the year is over: the ending card, and no turning point any more
  const end = normEnding(j.ending);
  if (end) { o.ending = end; o.on = false; delete o.pending; } else delete o.ending;
  return o;
}

export function story({ dataDir, storyDir, lib, brenai, askWizra, makeVoice, spokenOf }) {
  const file = path.join(dataDir, 'story.json');
  let s = { places: {}, place: '', writing: null };
  try { Object.assign(s, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch {}
  // scenes saved under the old place names move to Brenai's ids (Casa Belinda's scene serves both the boutique and the spa)
  for (const k of Object.keys(s.places)) if (!PLACES.includes(k)) { for (const id of OLD_NAMES[k] || []) if (!s.places[id]) s.places[id] = s.places[k]; delete s.places[k]; }
  if (s.place && !PLACES.includes(s.place)) s.place = placeOf(s.place) || '';
  const save = () => { try { fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(s, null, 1)); } catch {} };

  // ---- Brenai ----
  async function call(method, p, body, again = true) {
    if (!brenai.signedIn()) await brenai.signIn();
    const r = await fetch(brenai.url + p, { method, headers: { 'content-type': 'application/json', cookie: brenai.cookie() }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 404) { const e = new Error('Brenai has no story routes yet'); e.notYet = true; e.status = 404; throw e; }
    if (r.status === 401 && again) { await brenai.signIn(); return call(method, p, body, false); }   // the sign-in ran out: sign in and ask once more
    const j = await r.json().catch(() => ({}));
    if (r.status === 503) { const e = new Error("They're not here right now"); e.status = 503; throw e; }
    if (!r.ok || (j && j.error)) { const e = new Error((j && j.error) || 'Brenai answered ' + r.status); e.status = r.ok ? 400 : r.status; throw e; }
    return j;
  }
  // an error for the plugin: 409 and 503 keep their code, the rest answer 200 with the reason (as before)
  // a 409 from write: away from the cabin, a choice waiting, the year or the book over
  const writeBusy = e => /cabin|laptop/i.test(e.message) ? 'You can only write at the cabin. Go home first.' : /choice/i.test(e.message) ? 'Answer the choice first' : /over/i.test(e.message) ? 'The story is over.' : /finished/i.test(e.message) ? 'The book is finished.' : 'You can only write at the cabin. Go home first.';
  // who is at the place after a move ({who} or a plain id)
  const arrivedOf = j => (j && Array.isArray(j.arrived) ? j.arrived : []).map(a => typeof a === 'string' ? { who: a } : a).filter(a => a && CAST.includes(a.who));
  const fail = (res, send, e, busy) => send(res, e.status === 409 || e.status === 503 ? e.status : 200, { error: e.status === 409 && busy ? busy : e.message });
  // Brenai's .webp paths to our JPG copies in the story folder (VaM cannot read WebP): {file: jpg or the original, webp, local}
  const jpg = f => {
    const orig = String(f || ''), rel = orig.replace(/^\/+/, '').replace(/^story\//, '');
    const tries = [rel.replace(/\.webp$/i, '.jpg'), 'margo/selfies/' + path.basename(rel).replace(/\.webp$/i, '.jpg')];
    for (const t of tries) { const full = path.resolve(storyDir, t); if (/\.jpe?g$/i.test(t) && full.startsWith(path.resolve(storyDir) + path.sep) && fs.existsSync(full)) return { file: t, webp: orig, local: true }; }
    return { file: orig, webp: orig, local: false };
  };
  const pic = x => !x ? null : typeof x === 'string' ? { caption: '', ...jpg(x) } : x.file ? { ...x, ...jpg(x.file) } : null;

  // the plugin asks for the state every 2 seconds. Brenai is asked at most every 1.5 s while it answers; after a failure the
  // relay waits before asking again (a wrong PIN must not be tried every 2 s, and missing story routes will not appear in a minute)
  let last = { at: 0, j: null, wait: 1500 }, good = null;
  const fresh = j => { const n = normState(j); if (n) { last = { at: Date.now(), j: n, wait: 1500 }; good = n; if (n.place) s.place = n.place; } return n; };
  const stateNow = async () => { try { return fresh(await call('GET', '/api/story/state')); } catch { last.at = 0; return null; } };
  const needPin = (res, send) => send(res, 200, { error: 'Set BRENAI_PIN on this PC for the story' });

  return async function route(req, res, url, { send, readBody }) {
    const p = url.pathname;
    if (p === '/story/state') {
      let j = null, note = '';
      if (brenai.enabled && Date.now() - last.at > last.wait) {
        try { j = fresh(await call('GET', '/api/story/state')); }
        catch (e) { note = e.message; last = { at: Date.now(), j: null, note, wait: e.notYet ? 60000 : 15000 }; }
      } else { j = last.j; note = last.note || (brenai.enabled ? '' : 'Set BRENAI_PIN on this PC for the story'); }
      // not answered now: the last good state stays on show (the world is kept as is), marked not live
      const base = j || (good ? { ...good } : {});
      return send(res, 200, { ...base, live: !!j, place: (j && j.place) || s.place || base.place || '', placeName: PLACE_NAMES[(j && j.place) || s.place] || '', places: s.places, note: j ? '' : note });
    }
    if (p === '/story/start' && req.method === 'POST') {
      const b = await readBody(req), nm = String(b.name || '').trim().slice(0, 40);
      if (!nm) return send(res, 400, { error: 'Type your name first' });
      if (!brenai.enabled) return needPin(res, send);
      try { const j = await call('POST', '/api/story/start', b.again ? { name: nm, again: true } : { name: nm }); last.at = 0; const st = fresh(j && j.state ? j.state : j) || await stateNow(); return send(res, 200, { ok: true, state: st }); }
      catch (e) { if (e.status === 409) return send(res, 409, { error: 'A story is already running. Start again keeps it as a backup.', running: true }); return fail(res, send, e); }
    }
    if (p === '/story/say' && req.method === 'POST') {
      const b = await readBody(req), who = CAST.includes(b.who) ? b.who : 'wizra', text = String(b.text || '').trim().slice(0, 4000);
      if (!text) return send(res, 400, { error: 'Say something first' });
      const present = (Array.isArray(b.present) ? b.present : []).filter(x => CAST.includes(x)), place = placeOf(String(b.place || '')) || s.place || '';
      const mode = b.mode === 'call' ? 'call' : 'text';
      let out = null;
      try {
        const j = brenai.enabled ? await call('POST', '/api/story/say', { who, text, place, present, mode }) : null;
        if (j) {
          const actions = acts(j.actions), spoken = String(j.text || '').trim(), from = CAST.includes(j.who) ? j.who : who;
          out = { who: from, text: display(actions, spoken), spoken, actions, mood: String(j.mood || ''), cast: from, ...phone(j, jpg) };
          const ch = normPending(j.choice); if (ch) out.choice = ch;
          if (ch || (out.events && out.events.length)) last.at = 0;   // the state changed: ask Brenai again on the next poll
        }
      } catch (e) { if (!e.notYet) return fail(res, send, e, "She's still answering"); }
      if (!out) {   // the story routes are not there yet: Wizra still answers through her normal chat (her usual voice); the others wait
        if (who !== 'wizra') return send(res, 200, { error: `${name(who)} isn't connected yet: Brenai's story routes aren't built. Wizra works now.` });
        let reply; try { reply = await askWizra(text); } catch (e) { return send(res, 200, { error: e.message }); }
        out = { who, text: reply, spoken: spokenOf(reply), actions: [], mood: '', cast: '' };
      }
      const voice = b.voice && brenai.enabled && out.spoken ? makeVoice(spokenOf(out.spoken), out.cast) : null;
      delete out.cast;
      return send(res, 200, { ...out, voice, mode });
    }
    if (p === '/story/choose' && req.method === 'POST') {
      const b = await readBody(req), id = String(b.id || ''), answer = String(b.answer == null ? '' : b.answer);
      if (!id || !answer) return send(res, 400, { error: 'Pick an answer' });
      if (!brenai.enabled) return needPin(res, send);
      try {
        const j = await call('POST', '/api/story/choose', { id, answer }); last.at = 0;
        // each line in its own voice, made one after another so they come ready in the order she speaks them
        const lines = (Array.isArray(j.lines) ? j.lines : []).filter(l => l && typeof l === 'object').map(l => {
          const who = CAST.includes(l.who) ? l.who : '', actions = acts(l.actions), spoken = String(l.text || '').trim();
          return { who, text: display(actions, spoken), spoken, actions, mood: String(l.mood || ''), voice: b.voice && who && spokenOf(spoken) ? makeVoice(spokenOf(spoken), who, true) : null };
        });
        return send(res, 200, { ok: true, lines, state: fresh(j.state) || await stateNow(), ...phone(j, jpg) });
      } catch (e) { if (e.status === 409) return send(res, 409, { error: 'That choice is not waiting any more' }); return fail(res, send, e); }
    }
    if (p === '/story/go' && req.method === 'POST') {
      const b = await readBody(req), place = placeOf(b.place);
      if (!place) return send(res, 400, { error: 'unknown place' });
      let j = null, note = '';
      if (brenai.enabled) {
        try { j = await call('POST', '/api/story/go', { place }); last.at = 0; }
        catch (e) { if (!e.notYet) return fail(res, send, e, /over/i.test(e.message) ? 'The story is over.' : 'Answer the choice first'); note = 'Brenai has no story routes yet: only the scene changes.'; }
      } else note = 'Not in the story: set BRENAI_PIN on this PC. Only the scene changes.';
      const st = j ? fresh(j.state) || await stateNow() : null;
      s.place = (st && st.place) || place; save();
      const out = { ok: true, place: s.place, state: st, arrived: arrivedOf(j), ...(j && j.summary ? { summary: j.summary } : {}), ...(j ? phone(j, jpg) : {}) };
      const scene = s.places[s.place];
      if (!scene) return send(res, 200, { ...out, note: (note ? note + ' ' : '') + 'No scene set for ' + PLACE_NAMES[s.place] + ' yet: pick one in the Places list.' });
      const c = lib.queue({ kind: 'scene', path: scene }); return send(res, 200, { ...out, id: c.id, ...(note ? { note } : {}) });
    }
    if (p === '/story/rest' && req.method === 'POST') {
      const b = await readBody(req), until = RESTS.includes(b.until) ? b.until : null;
      if (!until) return send(res, 400, { error: 'until is next, sleep or skip' });
      if (!brenai.enabled) return needPin(res, send);
      try { const j = await call('POST', '/api/story/rest', { until }); last.at = 0; return send(res, 200, { ok: true, state: fresh(j.state) || await stateNow(), summary: j.summary && typeof j.summary === 'object' ? j.summary : {}, ...phone(j, jpg) }); }
      catch (e) { return fail(res, send, e, /over/i.test(e.message) ? 'The story is over.' : 'Answer the choice first'); }
    }
    if (p === '/story/write' && req.method === 'POST') {
      const b = await readBody(req), beat = BEATS.includes(b.beat) ? b.beat : null, score = Math.max(0, Math.min(1, +b.score || 0));
      if (!beat) return send(res, 400, { error: 'Pick a beat: clue, chase, confession, twist or quiet' });
      if (!brenai.enabled) return needPin(res, send);
      try {
        const j = await call('POST', '/api/story/write', { beat, score }); last.at = 0;
        const sf = pic(j.selfie), out = { ok: true, ...j, ...phone(j, jpg) }; delete out.selfie; if (sf) out.selfie = sf;
        out.finished = (Array.isArray(j.finished) ? j.finished : []).map(n => +n).filter(n => n > 0);
        out.state = fresh(j.state) || await stateNow();
        return send(res, 200, out);
      } catch (e) { return fail(res, send, e, writeBusy(e)); }
    }
    if (p === '/story/selfies') {
      if (!brenai.enabled) return send(res, 200, { selfies: [], error: 'Set BRENAI_PIN on this PC for the story' });
      try { const j = await call('GET', '/api/story/selfies'); const list = Array.isArray(j) ? j : Array.isArray(j.selfies) ? j.selfies : []; return send(res, 200, { selfies: list.map(pic).filter(Boolean) }); }
      catch (e) { return send(res, e.status === 503 ? 503 : 200, { selfies: [], error: e.notYet ? 'Brenai has no story routes yet' : e.message }); }
    }
    if (p === '/story/call' && req.method === 'POST') {
      const b = await readBody(req), who = CAST.includes(b.who) ? b.who : null, action = CALL_ACTIONS.includes(b.action) ? b.action : null;
      if (!who || !action) return send(res, 400, { error: 'who and action (answer, decline, ignore or end) are needed' });
      if (!brenai.enabled) return send(res, 200, { ok: false, note: 'Not told: set BRENAI_PIN on this PC.' });
      try { const j = await call('POST', '/api/story/call', { who, action }); last.at = 0; return send(res, 200, { ok: true, ...phone(j, jpg) }); }
      catch (e) { return send(res, 200, { ok: false, note: e.notYet ? 'Brenai has no call route yet, so ' + name(who) + " won't remember this call." : e.message }); }
    }
    if (p === '/story/places') {
      if (req.method === 'POST') { const b = await readBody(req), pl = placeOf(b.place); if (!pl) return send(res, 400, { error: 'unknown place' }); if (b.scene) s.places[pl] = String(b.scene); else delete s.places[pl]; save(); }
      return send(res, 200, { places: s.places, all: PLACES, names: PLACE_NAMES });
    }
    if (p === '/story/goto' && req.method === 'POST') {   // the scene only (the story does not move): kept for setting up places
      const b = await readBody(req), pl = placeOf(b.place);
      if (!pl) return send(res, 400, { error: 'unknown place' });
      const scene = s.places[pl];
      if (!scene) return send(res, 200, { ok: true, note: 'No scene set for ' + PLACE_NAMES[pl] + ' yet: pick one in the Places list.' });
      const c = lib.queue({ kind: 'scene', path: scene }); return send(res, 200, { ok: true, id: c.id });
    }
    if (p === '/story/personality') {
      const who = CAST.includes(url.searchParams.get('who')) ? url.searchParams.get('who') : 'wizra';
      if (!brenai.enabled) return send(res, 200, { error: 'Set BRENAI_PIN on this PC to read her personality from Brenai' });
      try {
        if (who === 'wizra') { const j = await call('GET', '/api/robot'); return send(res, 200, withList({ traits: (j.sheet && j.sheet.traits) || j.traitsDefault || {}, mood: j.mood || '', feeling: j.feeling || '' })); }
        const j = await call('GET', '/api/story/personality?who=' + who); return send(res, 200, withList({ traits: j.traits || {}, mood: j.mood || '', feeling: j.feeling || '' }));
      } catch (e) { return send(res, 200, { error: e.notYet ? `${name(who)}'s personality isn't in Brenai yet (no route for it).` : /owner/i.test(e.message) ? 'Brenai only shows her personality to the game\'s owner: sign the relay in with the owner\'s PIN.' : e.message }); }
    }
    if (p === '/story/touch' && req.method === 'POST') {
      const b = await readBody(req), who = CAST.includes(b.who) ? b.who : 'wizra', zone = ZONES.includes(b.zone) ? b.zone : null;
      if (!zone) return send(res, 400, { error: 'unknown part' });
      if (!brenai.enabled) return send(res, 200, { ok: false, note: 'Not told: set BRENAI_PIN on this PC.' });
      // Wizra's own touch notes in Brenai today: a pat on the head, a poke on the cheek
      const kind = who === 'wizra' ? { head: 'pat', face: 'poke' }[zone] : null;
      try {
        if (kind) { await call('POST', '/api/touch', { kind }); return send(res, 200, { ok: true }); }
        await call('POST', '/api/story/touch', { who, zone }); return send(res, 200, { ok: true });
      } catch (e) { return send(res, 200, { ok: false, note: e.notYet ? `She reacted, but Brenai can't be told about a touch on the ${zone} yet (no route for it). Head and face work for Wizra now.` : e.message }); }
    }
    if (p === '/story/margo') { try { return send(res, 200, JSON.parse(fs.readFileSync(path.join(storyDir, 'margo', 'margo.json'), 'utf8'))); } catch { return send(res, 404, { error: 'no margo.json in ' + storyDir }); } }
    if (p === '/story/media') {
      const rel = String(url.searchParams.get('p') || ''), full = path.resolve(storyDir, rel);
      if (!/\.(jpe?g|png)$/i.test(rel) || !full.startsWith(path.resolve(storyDir) + path.sep) || !fs.existsSync(full)) return send(res, 404, { error: 'not found' });
      res.writeHead(200, { 'content-type': /png$/i.test(rel) ? 'image/png' : 'image/jpeg', 'cache-control': 'max-age=3600' }); return res.end(fs.readFileSync(full));
    }
    if (p === '/story/writing') {   // the free-typing notebook: kept on this PC only (the story's writing is /story/write)
      if (req.method === 'POST') {
        const b = await readBody(req), text = String(b.text || '').slice(0, 400000), title = String(b.title || 'Untitled').slice(0, 120);
        const words = (text.match(/\S+/g) || []).length; s.writing = { title, text, words, at: Date.now() }; save();
        // a dated copy too, so nothing he writes is ever lost to a later save
        try { const d = path.join(dataDir, 'writing'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, new Date().toISOString().replace(/[:.]/g, '-') + '.md'), `# ${title}\n\n${text}\n`); } catch {}
        return send(res, 200, { ok: true, words, sentToBrenai: false });
      }
      return send(res, 200, s.writing || { title: '', text: '', words: 0, at: 0 });
    }
    return send(res, 404, { error: 'not found' });
  };
}
