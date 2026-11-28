// Tests the relay's story side (Little Shepersville) against two stand-in Brenai servers: one with the story routes in the
// Brenai session's spec (brenai/specs/little-shepersville-routes.md), one without them yet (Wizra must still work, the others
// say plainly that they are not connected). The stand-in follows the "As built" additions (28 Nov 2026): name, inspiration,
// inbox, book totals, the ending, notices from go/rest/write, write only at the cabin, go 409 while a choice waits, say 400
// before meeting. Run: node vam/test/story.test.mjs
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), RELAY = path.join(HERE, '..', 'relay', 'brene-relay.mjs');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms)); const procs = [], servers = [];
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'brene-story-'));

function brenai(withStory) {
  const seen = { say: [], tts: [], choose: [], go: [], start: [], rest: [], write: [], writing: [], state: 0, pins: 0, expire: false, busy: false, offline: false, ttsIn: 0, ttsMax: 0 };
  const inbox = Array.from({ length: 14 }, (_, i) => ({ who: i % 2 ? 'zoe' : 'belinda', text: 'text ' + i, date: 'Tue ' + (i + 1) + ' Sep', read: i < 12 }));
  const world = { on: true, name: 'Andrew', inspiration: { mystery: 3, heart: 12, wit: 0, drama: -1, dread: 2 }, inbox, met: { belinda: false }, day: 3, season: 'autumn', time: 'evening', date: 'Wed 16 Sep', place: 'pizza', running: true,
    cast: { zoe: { where: 'pizza', here: true, mood: 'annoyed', level: 1 }, wizra: { where: 'library', here: false, mood: 'giddy', level: 0 }, margo: { where: 'city', here: false } },
    pending: { id: 'tp4', who: 'zoe', place: 'pizza', question: 'Stay for one more slice?', answers: [{ id: 'a', text: 'Stay' }, { id: 'b', text: 'Head home' }] },
    book: { chapter: 1, words: 1800, chapterWords: 8000, total: 9800, finished: 1, missed: 0, deadline: { day: 60, date: 'Sat 31 Oct', chapters: 3 } }, unread: { zoe: 2 }, next: 'Coffee with Wizra at Peak Pizza, tomorrow morning', calling: 'margo' };
  const state = () => { const o = { ...world }; delete o.running; delete o.met; return o; };
  return new Promise(r => { const s = http.createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c; const b = raw ? JSON.parse(raw) : {}; const j = (code, o) => { res.writeHead(code, { 'content-type': 'application/json', ...(o && o.cookie ? { 'set-cookie': o.cookie } : {}) }); res.end(JSON.stringify(o)); };
    if (req.url === '/api/login') return j(200, { ok: true, cookie: 'brenai=t; Path=/' });
    if (req.url === '/api/pin') seen.pins++;
    if (req.url === '/api/pin') return j(200, { ok: true, cookie: 'brenai_u=p.s; Path=/' });
    if (req.url === '/api/chat') { res.writeHead(200, { 'content-type': 'text/event-stream' }); return res.end(`data: {"t":"done","text":"*grins* chat says ${b.text}"}\n\n`); }
    if (req.url === '/api/tts') { seen.tts.push(b); seen.ttsIn++; seen.ttsMax = Math.max(seen.ttsMax, seen.ttsIn); await sleep(40); seen.ttsIn--; res.writeHead(200, { 'content-type': 'audio/wav' }); return res.end(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(40)])); }
    if (req.url === '/api/touch') { seen.touch = (seen.touch || []).concat(b); return j(200, { ok: true }); }
    if (req.url === '/api/robot') return j(200, { sheet: { traits: { warmth: 65, sarcasm: 45 } }, mood: 'cozy', feeling: '' });
    if (req.url === '/api/story/state') seen.state++;
    if (seen.expire && req.url.startsWith('/api/story/')) { seen.expire = false; return j(401, { error: 'login' }); }   // the sign-in ran out, once
    if (!withStory) return j(404, { error: 'not found' });
    if (seen.offline && req.url.startsWith('/api/story/')) return j(503, { error: 'her mind is offline' });
    if (req.url === '/api/story/personality?who=zoe') return j(200, { traits: { dryness: 90 }, mood: 'busy' });
    if (req.url === '/api/story/touch') { seen.stouch = (seen.stouch || []).concat(b); return j(200, { ok: true }); }
    if (req.url === '/api/story/call') { seen.call = (seen.call || []).concat(b); return j(200, { ok: true, events: b.action === 'decline' ? [{ kind: 'call', who: 'zoe', reason: 'insists' }] : [] }); }
    if (req.url === '/api/story/state') return j(200, state());
    if (req.url === '/api/story/start') { seen.start.push(b); if (world.running && !b.again) return j(409, { error: 'a story is running' }); Object.assign(world, { running: true, day: 1, time: 'morning', place: 'cabin', pending: null }); return j(200, state()); }
    if (req.url === '/api/story/say') {
      seen.say.push(b);
      if (b.who === 'belinda' && !world.met.belinda) return j(400, { error: 'You have not met Belinda yet.' });
      if (seen.busy) return j(409, { error: 'busy' });
      if (/slice/.test(b.text)) return j(200, { who: b.who, text: 'Decide, then.', actions: ['taps the table'], mood: 'annoyed', choice: world.pending, events: [{ kind: 'selfie', who: 'margo', file: '/story/margo/selfies/cat.webp', caption: 'Biscuit' }, { kind: 'leaves', who: 'belinda' }, 'junk'] });
      if (/call me/.test(b.text)) return j(200, { who: b.who, text: 'Sure.', actions: [], mood: 'happy', events: [{ kind: 'call', who: 'belinda', reason: 'asked' }], calling: 'belinda' });
      return j(200, { who: b.who, text: `${b.who} heard: ${b.text}`, actions: ['shrugs', 'smiles'], mood: 'happy' });
    }
    if (req.url === '/api/story/choose') {
      seen.choose.push(b);
      if (!world.pending || b.id !== world.pending.id) return j(409, { error: 'not pending' });
      world.pending = null;
      return j(200, { lines: [{ who: 'zoe', text: 'Fine. One more.', actions: ['sighs'], mood: 'flat' }, { who: 'wizra', text: 'Me too!', actions: ['grins'], mood: 'giddy' }, { who: 'zoe', text: 'Only one.', actions: [], mood: 'happy' }], state: state() });
    }
    if (req.url === '/api/story/go') {
      if (world.pending) return j(409, { error: 'A choice is waiting first.' });
      seen.go.push(b); world.place = b.place; world.time = 'night';
      return j(200, { state: state(), arrived: [{ who: 'wizra' }, 'zoe', { who: 'nobody' }], summary: { lines: ['It got dark on the way.'] }, events: [{ kind: 'notice', text: 'Fresh tyre tracks by the cabin.' }] });
    }
    if (req.url === '/api/story/rest') { seen.rest.push(b); world.day += b.until === 'skip' ? 6 : 1; world.time = 'morning'; return j(200, { state: state(), summary: { days: b.until === 'skip' ? 6 : 1, words: 4200, texts: { zoe: 9 }, lines: ['Margo called twice.'] }, events: [{ kind: 'notice', text: 'A crow on the porch rail.' }, { kind: 'selfie', who: 'margo', file: '/story/margo/selfies/cat.webp', caption: 'Biscuit' }] }); }
    if (req.url === '/api/story/write') {
      if (world.pending) return j(409, { error: 'A choice is waiting first.' });
      if (world.place !== 'cabin') return j(409, { error: 'The laptop is at the cabin.' });
      seen.write.push(b); world.book.words += 900; world.book.finished = 2;
      return j(200, { words: 900, chapter: 3, chapterWords: 8000, inspiration: { used: ['mystery', 'heart'] }, finished: [2], state: state(), events: [{ kind: 'notice', text: 'The lamp flickered twice.' }], selfie: { file: '/story/margo/selfies/mug.webp', caption: 'Morning. Coffee. Your chapter.' } });
    }
    if (req.url === '/api/story/selfies') return j(200, [{ file: '/story/margo/selfies/cat.webp', caption: 'Biscuit says hi.', at: 3 }, { file: '/story/margo/selfies/brand-new.webp', caption: 'New one', at: 5 }]);
    if (req.url === '/api/story/writing') { seen.writing.push(b); return j(200, { ok: true }); }
    j(404, { error: 'not found' });
  }); s.listen(0, '127.0.0.1', () => { servers.push(s); r({ url: `http://127.0.0.1:${s.address().port}`, seen, world }); }); });
}
const relay = (port, b, data) => { const p = spawn('node', [RELAY, '--port', String(port), '--bridge', 'ws://127.0.0.1:18799', '--brenai', b.url, '--data', data || path.join(T, port + '.json')], { env: { ...process.env, BRENAI_PIN: '1234' }, stdio: ['ignore', 'pipe', 'pipe'] }); procs.push(p); return p; };
const req = async (port, p, o) => { const r = await fetch(`http://127.0.0.1:${port}${p}`, o ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) } : undefined); const j = await r.json(); j._status = r.status; return j; };
const get = (port, p) => req(port, p), post = (port, p, o) => req(port, p, o);
const voiceReady = async (port, id) => { for (let i = 0; i < 40; i++) { const r = await fetch(`http://127.0.0.1:${port}/voice?id=${id}`); if (r.status === 200 && r.headers.get('content-type') === 'audio/wav') return true; await sleep(50); } return false; };

try {
  // relay C starts with scenes saved under the old provisional place names
  const CD = path.join(T, 'c'); fs.mkdirSync(CD); fs.writeFileSync(path.join(CD, 'story.json'), JSON.stringify({ places: { 'Casa Belinda': 'Saves/scene/casa.json', 'Peak Pizza': 'Saves/scene/pizza.json' }, place: 'Peak Pizza' }));
  const A = await brenai(true), B = await brenai(false);
  relay(18791, A); relay(18792, B); relay(18793, A, path.join(CD, 'relay.json')); await sleep(900);

  // ---- state ----
  let s = await get(18791, '/story/state');
  ok(s.live && s.day === 3 && s.date === 'Wed 16 Sep' && s.season === 'autumn' && s.place === 'pizza' && s.placeName === 'Peak Pizza', 'state: day, date, season and place from Brenai');
  ok(s.pending.id === 'tp4' && s.pending.who === 'zoe' && s.pending.answers.length === 2 && s.pending.answers[1].id === 'b' && s.pending.answers[1].text === 'Head home', 'state: the pending turning point with answers as {id, text}');
  ok(s.book.chapter === 1 && s.book.chapterWords === 8000 && s.book.deadline.day === 60 && /Coffee with Wizra/.test(s.next), 'state: book progress, deadline and next');
  ok(s.cast.zoe.mood === 'annoyed' && s.cast.zoe.here === true && s.cast.wizra.where === 'library' && s.unread.zoe === 2 && s.calling === 'margo', 'state: cast where, here, mood; unread and calling passed through');
  ok(!JSON.stringify(s).match(/devotion|suspicion|mask/), 'state: no hidden numbers');
  ok(s.name === 'Andrew' && s.book.total === 9800 && s.book.finished === 1 && s.book.missed === 0 && s.book.deadline.date === 'Sat 31 Oct', 'state: name, book total, finished, missed and deadline date');
  ok(s.inspiration.mystery === 3 && s.inspiration.heart === 9 && s.inspiration.wit === 0 && s.inspiration.drama === 0 && s.inspiration.dread === 2, 'state: inspiration, five kinds kept to 0..9');
  ok(s.inbox.length === 12 && s.inbox[0].text === 'text 2' && s.inbox[11].text === 'text 13' && s.inbox[11].who === 'zoe' && s.inbox[11].date === 'Tue 14 Sep' && s.inbox[11].read === false && s.inbox[0].read === true, 'state: inbox, the last 12 texts {who, text, date, read}');
  ok(!s.ending && s.on === true, 'state: no ending while the year runs');

  // ---- say ----
  let r = await post(18791, '/story/say', { who: 'zoe', text: 'Hi', place: 'pizza', present: ['zoe', 'nobody'], voice: true });
  ok(r.text === '*shrugs* *smiles* zoe heard: Hi' && r.spoken === 'zoe heard: Hi' && r.actions.join() === 'shrugs,smiles' && r.mood === 'happy' && r.who === 'zoe' && r.voice, 'say: display text rebuilt as *actions* + words, mood, voice started');
  const sent = A.seen.say[0]; ok(sent.who === 'zoe' && sent.place === 'pizza' && sent.present.join() === 'zoe' && sent.mode === 'text', 'say: who, place, present (unknown dropped) and mode reach Brenai');
  await sleep(200); ok(A.seen.tts[0] && A.seen.tts[0].cast === 'zoe' && A.seen.tts[0].text === 'zoe heard: Hi', 'say: voice is only the spoken words, in her cast voice: ' + JSON.stringify(A.seen.tts[0]));
  r = await post(18791, '/story/say', { who: 'wizra', text: 'Hey', voice: true }); await sleep(200);
  ok(r.text.includes('wizra heard') && A.seen.tts[1].cast === 'wizra', 'say: Wizra on the story route speaks in her story cast voice (cast wizra)');
  r = await post(18791, '/story/say', { who: 'zoe', text: 'Just one more slice?' });
  ok(r.choice && r.choice.id === 'tp4' && r.choice.answers[0].id === 'a' && r.text === '*taps the table* Decide, then.', 'say: a turning point opened by the line comes as choice');
  ok(r.events.length === 2 && r.events[0].kind === 'selfie' && r.events[0].file === 'margo/selfies/cat.jpg' && r.events[0].webp.endsWith('cat.webp') && r.events[1].kind === 'leaves', 'say: events passed through (junk dropped), a selfie event mapped to our JPG');
  r = await post(18791, '/story/say', { who: 'margo', text: 'Can you hear me?', mode: 'call' });
  ok(r.mode === 'call' && A.seen.say.at(-1).mode === 'call', 'phone: a message on a call goes with mode call');
  r = await post(18791, '/story/say', { who: 'zoe', text: 'Hi again', mode: 'weird' });
  ok(r.mode === 'text' && A.seen.say.at(-1).mode === 'text', 'phone: any other mode is sent as text');
  r = await post(18791, '/story/say', { who: 'zoe', text: 'Ask Belinda to call me' });
  ok(r.events && r.events[0].kind === 'call' && r.events[0].who === 'belinda' && r.calling === 'belinda', 'phone: a call event in a say answer reaches the plugin');
  A.seen.busy = true; r = await post(18791, '/story/say', { who: 'zoe', text: 'Hello?' }); A.seen.busy = false;
  ok(r._status === 409 && r.error === "She's still answering", 'say: 409 from Brenai = "She\'s still answering"');
  A.seen.offline = true; r = await post(18791, '/story/say', { who: 'zoe', text: 'Hello?' });
  ok(r._status === 503 && r.error === "They're not here right now", 'say: 503 from Brenai = "They\'re not here right now"');
  r = await post(18791, '/story/rest', { until: 'next' }); ok(r._status === 503 && r.error === "They're not here right now", 'rest: 503 says the same');
  A.seen.offline = false;
  r = await post(18791, '/story/say', { who: 'zoe', text: '' }); ok(r.error, 'say: empty refused');
  r = await post(18791, '/story/say', { who: 'belinda', text: 'Hola' }); ok(r.error === 'You have not met Belinda yet.' && !r.voice, "say: 400 before meeting her passes Brenai's plain words through");
  A.seen.expire = true; const pinsBefore = A.seen.pins;
  r = await post(18791, '/story/say', { who: 'zoe', text: 'Still there?' });
  ok(r.spoken === 'zoe heard: Still there?' && A.seen.pins === pinsBefore + 1, 'say: when the sign-in has run out the relay signs in again and still gets her answer');

  // ---- choose ----
  const ttsBefore = A.seen.tts.length; A.seen.ttsMax = 0;
  r = await post(18791, '/story/choose', { id: 'tp4', answer: 'b', voice: true });
  ok(r.ok && A.seen.choose[0].id === 'tp4' && A.seen.choose[0].answer === 'b', 'choose: the answer id reaches Brenai');
  ok(r.lines.length === 3 && r.lines[0].who === 'zoe' && r.lines[0].text === '*sighs* Fine. One more.' && r.lines[0].spoken === 'Fine. One more.' && r.lines[1].mood === 'giddy' && r.lines.every(l => l.voice), 'choose: lines in order, display text, mood, a voice each');
  ok(r.state && r.state.live && !r.state.pending, 'choose: the new state comes back, nothing pending');
  ok(await voiceReady(18791, r.lines[2].voice), 'choose: the last line\'s voice is ready');
  const made = A.seen.tts.slice(ttsBefore);
  ok(made.map(t => t.cast).join() === 'zoe,wizra,zoe' && made[1].text === 'Me too!' && A.seen.ttsMax === 1, 'choose: voices made one after another, each in her own voice (' + made.map(t => t.cast).join() + ', at most ' + A.seen.ttsMax + ' at once)');
  r = await post(18791, '/story/choose', { id: 'tp4', answer: 'a' }); ok(r._status === 409 && /not waiting/.test(r.error), 'choose: 409 when that choice is not pending');

  // ---- places and go ----
  r = await post(18791, '/story/places', { place: 'pizza', scene: 'Saves/scene/pizza.json' }); ok(r.places.pizza === 'Saves/scene/pizza.json' && r.all.length === 10 && r.all.includes('spa') && r.all.includes('boutique'), 'places: a scene set for a place (10 places, spa and boutique apart)');
  r = await post(18791, '/story/places', { place: 'Mars', scene: 'x' }); ok(r.error, 'places: unknown place refused');
  r = await post(18791, '/story/go', { place: 'pizza' }); let st = await get(18791, '/state');
  ok(r.ok && A.seen.go.at(-1).place === 'pizza' && st.cmd && st.cmd.kind === 'scene' && st.cmd.path === 'Saves/scene/pizza.json', 'go: Brenai moves you first, then VaM is told to load the scene');
  ok(r.state.time === 'night' && r.arrived.length === 2 && r.arrived[0].who === 'wizra' && r.arrived[1].who === 'zoe' && r.summary.lines[0] === 'It got dark on the way.', 'go: Brenai\'s state, arrived (everyone there, unknown dropped) and summary come back');
  ok(r.events && r.events.length === 1 && r.events[0].kind === 'notice' && r.events[0].text === 'Fresh tyre tracks by the cabin.', 'go: a notice event passed on');
  r = await post(18791, '/story/go', { place: 'lake' }); ok(r.ok && /No scene set for Lake/.test(r.note) && A.seen.go.at(-1).place === 'lake', 'go: a place with no scene still moves you, and says so');
  s = await get(18791, '/story/state'); ok(s.place === 'lake', 'go: the state follows Brenai');
  r = await post(18791, '/story/go', { place: 'mars' }); ok(r._status === 400 && A.seen.go.length === 2, 'go: unknown place refused before Brenai');
  A.world.pending = { id: 'tp5', who: 'wizra', place: 'library', question: 'Read it?', answers: [{ id: 'yes', text: 'Yes' }, { id: 'no', text: 'Not yet' }] };
  r = await post(18791, '/story/go', { place: 'pizza' }); ok(r._status === 409 && r.error === 'Answer the choice first' && A.seen.go.length === 2, 'go: 409 while a choice waits = "Answer the choice first"');
  r = await post(18791, '/story/write', { beat: 'clue', score: 0.5 }); ok(r._status === 409 && r.error === 'Answer the choice first', 'write: 409 while a choice waits says so');
  A.world.pending = null;
  r = await post(18791, '/story/goto', { place: 'pizza' }); st = await get(18791, '/state'); ok(r.ok && st.cmd && st.cmd.path === 'Saves/scene/pizza.json' && A.seen.go.length === 2, 'goto: loads the scene only (the story does not move)');
  r = await get(18793, '/story/places'); ok(r.places.spa === 'Saves/scene/casa.json' && r.places.boutique === 'Saves/scene/casa.json' && r.places.pizza && !r.places['Peak Pizza'], 'places: scenes saved under the old names move to the new ids');

  // ---- start and rest ----
  r = await post(18791, '/story/start', { name: '' }); ok(r._status === 400, 'start: a name is needed');
  r = await post(18791, '/story/start', { name: 'Andrew' }); ok(r._status === 409 && r.running && /already running/.test(r.error), 'start: 409 while a story runs, said plainly');
  r = await post(18791, '/story/start', { name: 'Andrew', again: true }); ok(r.ok && r.state.day === 1 && r.state.place === 'cabin' && A.seen.start.at(-1).again === true && A.seen.start.at(-1).name === 'Andrew', 'start: again starts a new year (day 1, cabin)');
  r = await post(18791, '/story/rest', { until: 'skip' }); ok(r.ok && r.summary.days === 6 && r.summary.texts.zoe === 9 && r.summary.lines[0] === 'Margo called twice.' && r.state.day === 7 && A.seen.rest.at(-1).until === 'skip', 'rest: skip gives the summary card and the new state');
  ok(r.events && r.events[0].kind === 'notice' && r.events[0].text === 'A crow on the porch rail.' && r.events[1].kind === 'selfie' && r.events[1].file === 'margo/selfies/cat.jpg', 'rest: notice and selfie events passed on (selfie mapped to our JPG)');
  r = await post(18791, '/story/rest', { until: 'forever' }); ok(r._status === 400, 'rest: unknown until refused');

  // ---- write and selfies ----
  A.world.place = 'lake';
  r = await post(18791, '/story/write', { beat: 'twist', score: 0.5 }); ok(r._status === 409 && r.error === 'You can only write at the cabin. Go home first.' && A.seen.write.length === 0, 'write: 409 away from the cabin = "You can only write at the cabin. Go home first."');
  A.world.place = 'cabin';
  r = await post(18791, '/story/write', { beat: 'twist', score: 1.7 });
  ok(r.ok && r.words === 900 && r.chapterWords === 8000 && A.seen.write[0].beat === 'twist' && A.seen.write[0].score === 1, 'write: beat and score (clamped to 0..1) reach Brenai, words back');
  ok(r.finished.length === 1 && r.finished[0] === 2 && r.state && r.state.live && r.state.book.finished === 2 && r.state.inspiration.heart === 9, 'write: finished [chapter] and the new state come back');
  ok(r.events && r.events.length === 1 && r.events[0].kind === 'notice' && r.events[0].text === 'The lamp flickered twice.', 'write: a notice event passed on');
  ok(r.selfie && r.selfie.file === 'margo/selfies/mug.jpg' && r.selfie.local && r.selfie.caption.startsWith('Morning'), 'write: a chapter selfie mapped to our JPG');
  r = await post(18791, '/story/write', { beat: 'dance', score: 0.5 }); ok(r._status === 400 && A.seen.write.length === 1, 'write: unknown beat refused');
  r = await get(18791, '/story/selfies');
  ok(r.selfies.length === 2 && r.selfies[0].file === 'margo/selfies/cat.jpg' && r.selfies[0].local && r.selfies[0].caption === 'Biscuit says hi.', 'selfies: .webp mapped to our local JPG copy');
  ok(r.selfies[1].file.endsWith('brand-new.webp') && r.selfies[1].local === false, 'selfies: no JPG copy yet = left as is, marked not local');
  const img = await fetch('http://127.0.0.1:18791/story/media?p=' + r.selfies[0].file); const ib = Buffer.from(await img.arrayBuffer());
  ok(img.status === 200 && ib[0] === 0xff && ib[1] === 0xd8, 'selfies: the mapped JPG is served');

  // ---- the ending ----
  Object.assign(A.world, { on: false, pending: { id: 'tp18', who: 'margo', place: 'cabin', question: 'x', answers: [{ id: 'a', text: 'a' }] }, ending: { id: 'bestseller', title: 'Bestseller', text: 'The book sells. The town reads it.', book: { finished: true, chapters: 12, words: 96000, mood: ['mystery', 'heart'] } } });
  await sleep(1600); s = await get(18791, '/story/state');
  ok(s.live && s.on === false && s.ending.id === 'bestseller' && s.ending.title === 'Bestseller' && /town reads/.test(s.ending.text) && s.ending.book.chapters === 12 && s.ending.book.mood[1] === 'heart', 'ending: on false with {id, title, text, book} passed through');
  ok(!s.pending, 'ending: no turning point once the year is over');
  r = await post(18791, '/story/start', { name: 'Andrew', again: true }); delete A.world.ending; A.world.on = true; A.world.pending = null;
  await sleep(1600); s = await get(18791, '/story/state'); ok(s.on === true && !s.ending, 'ending: gone again once a new year runs');

  // ---- Margo and the notebook ----
  const m = await get(18791, '/story/margo'); ok(m.selfies.length > 5 && m.call.every(c => c.file.endsWith('.jpg')), 'Margo: her pictures listed, all JPG (VaM cannot read WebP)');
  ok((await fetch('http://127.0.0.1:18791/story/media?p=../relay/brene-relay.mjs')).status === 404 && (await fetch('http://127.0.0.1:18791/story/media?p=margo/margo.json')).status === 404, 'media: only pictures inside the story folder');
  r = await post(18791, '/story/writing', { title: 'Chapter 1', text: 'It was a cold night in the cabin.' }); ok(r.ok && r.words === 8 && !r.sentToBrenai && A.seen.writing.length === 0, 'notebook: saved on the PC, words counted (the story\'s writing is /story/write)');
  s = await get(18791, '/story/writing'); ok(s.title === 'Chapter 1' && s.words === 8, 'notebook: the last save comes back');
  ok(fs.readdirSync(path.join(T, 'writing')).length === 1, 'notebook: a dated copy kept on the PC');

  // ---- the phone's calls, personality and touch (provisional routes) ----
  r = await post(18791, '/story/call', { who: 'margo', action: 'answer' }); ok(r.ok && A.seen.call[0].who === 'margo' && A.seen.call[0].action === 'answer', 'phone: answering a call is reported to Brenai');
  r = await post(18791, '/story/call', { who: 'zoe', action: 'decline' }); ok(r.ok && r.events[0].who === 'zoe' && A.seen.call[1].action === 'decline', 'phone: decline reported, events in the answer passed on');
  r = await post(18791, '/story/call', { who: 'zoe', action: 'explode' }); ok(r.error && A.seen.call.length === 2, 'phone: an unknown call action is refused');
  let pz = await get(18791, '/story/personality?who=wizra'); ok(pz.traits.warmth === 65 && pz.traitList.find(x => x.name === 'warmth').value === 65 && pz.mood === 'cozy', "personality: Wizra's traits from Brenai's robot panel");
  pz = await get(18791, '/story/personality?who=zoe'); ok(pz.traits.dryness === 90, "personality: Zoe's from the provisional route");
  r = await post(18791, '/story/touch', { who: 'wizra', zone: 'head' }); ok(r.ok && A.seen.touch[0].kind === 'pat', 'touch: a pat on Wizra\'s head goes to Brenai as her own "pat"');
  r = await post(18791, '/story/touch', { who: 'zoe', zone: 'hand' }); ok(r.ok && A.seen.stouch[0].who === 'zoe' && A.seen.stouch[0].zone === 'hand', 'touch: others go through the provisional route');
  r = await post(18791, '/story/touch', { who: 'wizra', zone: 'chest' }); ok(r.error && !A.seen.stouch.some(x => x.zone === 'chest'), 'touch: parts Brenai keeps off limits are refused');

  // ---- without the story routes yet ----
  s = await get(18792, '/story/state'); ok(!s.live && /no story routes/i.test(s.note), 'no story routes: state says so plainly');
  r = await post(18792, '/story/say', { who: 'wizra', text: 'yo', voice: true }); ok(r.text === '*grins* chat says yo' && r.voice, 'no story routes: Wizra still answers through her chat, with voice');
  await sleep(200); ok(B.seen.tts[0] && !('cast' in B.seen.tts[0]) && B.seen.tts[0].text === 'chat says yo', 'no story routes: her chat reply in her usual voice, actions left out');
  r = await post(18792, '/story/go', { place: 'cabin' }); ok(r.ok && /no story routes/i.test(r.note), 'no story routes: go still moves the scene, and says the story did not');
  r = await get(18792, '/story/selfies'); ok(r.selfies.length === 0 && /no story routes/i.test(r.error), 'no story routes: selfies say so');
  pz = await get(18792, '/story/personality?who=zoe'); ok(/isn't in Brenai yet/.test(pz.error), 'no story routes: a missing personality route is said plainly');
  r = await post(18792, '/story/touch', { who: 'wizra', zone: 'face' }); ok(r.ok && B.seen.touch[0].kind === 'poke', 'no story routes: Wizra\'s face poke still reaches her');
  r = await post(18792, '/story/touch', { who: 'wizra', zone: 'hand' }); ok(!r.ok && /no route for it/.test(r.note), 'no story routes: other parts say plainly they cannot be told yet');
  await sleep(1700); const asked = B.seen.state; await get(18792, '/story/state'); await get(18792, '/story/state');
  ok(asked === 1 && B.seen.state === 1, 'no story routes: Brenai is not asked again every poll (' + B.seen.state + ' ask(s) after 3 polls)');
  r = await post(18792, '/story/call', { who: 'margo', action: 'ignore' }); ok(r.ok === false && /no call route yet/.test(r.note), 'no story routes: a call report answers ok:false with a note');
  r = await post(18792, '/story/say', { who: 'belinda', text: 'hola' }); ok(r.error && /Belinda isn't connected yet/.test(r.error), 'no story routes: Belinda says she is not connected yet');
} catch (e) { fail++; console.log('FAIL ' + (e.stack || e)); }
finally { for (const p of procs) p.kill(); for (const s of servers) s.close(); fs.rmSync(T, { recursive: true, force: true }); }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
