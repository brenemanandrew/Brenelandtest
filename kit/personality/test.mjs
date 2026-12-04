// Checks of the personality engine: pure checks in Node, then the demo page in a headless browser. Run: node kit/personality/test.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const { Personality, KEY_CHARACTERS, townsfolk, POSE_NAMES, EVENTS, timeGreeting } = await import(pathToFileURL(path.join(HERE, 'personality.js')).href);

// ---- data
const ids = Object.keys(KEY_CHARACTERS);
ok(ids.length >= 3 && ids.length <= 5, 'key characters: ' + ids.join(', '));
for (const id of ids) {
  const d = KEY_CHARACTERS[id];
  const emotes = Object.values(d.reactions).flat().map(l => l.emote).filter(Boolean);
  ok(emotes.every(e => POSE_NAMES.includes(e)), `${d.name}: every emote is a game pose (${[...new Set(emotes)].join(' ')})`);
  ok(d.routine.every(s => !s.anim || POSE_NAMES.includes(s.anim)), `${d.name}: every routine pose exists`);
  ok(['greeted', 'bumped', 'gift', 'player-wave', 'player-runs-past', 'rain', 'night', 'ignored'].every(e => d.reactions[e] && d.reactions[e].length), `${d.name}: reacts to the core events`);
}
const src = fs.readFileSync(path.join(HERE, 'personality.js'), 'utf8');
ok(!/fetch\(|XMLHttpRequest|WebSocket|import\(/.test(src.replace(/\/\/.*$/gm, '')), 'no network calls in personality.js');

// ---- routines (pure)
const kevin = () => new Personality(KEY_CHARACTERS.kevin, { seed: 7 });
const k = kevin();
ok(k.routineAt(12, 2).place === 'tool crib', 'Kevin, Tuesday noon: the Tool Crib (kevin-day.js: shop 8 to 5)');
ok(k.routineAt(18, 2).activity === 'fishing' && k.routineAt(18, 2).anim === 'fish', 'Kevin, Tuesday 6 pm: fishing at the pier');
ok(k.routineAt(23, 2).hidden && !k.available(23, 2), 'Kevin, 11 pm: asleep, not available');
ok(k.routineAt(8, 6).place === 'tool crib' && k.routineAt(12, 6).place === 'pier', 'Kevin, Saturday: shop 7 to 11, then the pier');
ok(k.routineAt(18, 2).since === 17.6 && k.routineAt(18, 2).next === 19, 'routine says since / next');
const bel = new Personality(KEY_CHARACTERS.belinda);
ok(bel.routineAt(23.75, 5).activity.includes('party') && bel.routineAt(1, 6).activity.includes('party'), 'Belinda dances Friday night past midnight');
ok(!bel.routineAt(1, 5).activity.includes('party'), 'no party early Friday (Thursday is not a party night)');
ok(new Personality(KEY_CHARACTERS.lou).routineAt(6, 3).activity === 'jogging' && new Personality(KEY_CHARACTERS.lou).routineAt(12, 3).hidden, 'Lou jogs at dawn (npcs-day.js LOU_HOURS), away at noon');
ok(JSON.stringify(k.routineAt(18, 2)) === JSON.stringify(kevin().routineAt(18, 2)), 'routineAt is pure');

// ---- reactions
const a = kevin(), b = kevin();
const seq = p => [p.react('greeted', { now: 0, hour: 18, day: 2, name: 'Sam' }), p.react('bumped', { now: 40, hour: 18 }), p.react('player-wave', { now: 80, hour: 18 })].map(r => r && r.line + '|' + r.emote).join(';');
ok(seq(a) === seq(b), 'same seed, same reactions (deterministic)');
const c = kevin(); const r1 = c.react('greeted', { now: 0, hour: 12, day: 2, name: 'Sam Smith' });
ok(r1 && typeof r1.line === 'string' && POSE_NAMES.includes(r1.emote), 'greeted gives a line and a pose: "' + r1.line + '" [' + r1.emote + ']');
ok(!/\{name\}|\{greet\}/.test(r1.line), 'templates filled');
ok(c.react('greeted', { now: 5, hour: 12 }) === null, 'cooldown: a second hello 5 s later gets nothing');
ok(c.react('greeted', { now: 30, hour: 12 }) !== null, 'after the cooldown it answers again');
const d = kevin(); const b1 = d.react('bumped', { now: 100, hour: 12 }), b2 = d.react('bumped', { now: 106, hour: 12 });
ok(b1 && b2 && b2.moodDelta < b1.moodDelta, 'a second bump stings more (' + b1.moodDelta + ' then ' + b2.moodDelta + ')');
ok(/tackle/.test(b2.line), 'and gets the "again" line: ' + b2.line);
const e = kevin(), m0 = e.mood; const g = e.react('gift', { now: 0, hour: 12, item: 'Fresh fish' });
ok(g.event === 'gift-liked' && e.mood > m0 && /fish/i.test(g.line), 'a liked gift: ' + g.line);
const lou = new Personality(KEY_CHARACTERS.lou); const gd = lou.react('gift', { now: 0, hour: 6, item: 'apple pie' });
ok(gd.event === 'gift-disliked' && gd.moodDelta < 0, 'a disliked gift lowers the mood');
const f = kevin(); const fishing = f.react('greeted', { now: 0, hour: 18, day: 2, who: 'x' }); // a fishing line fits better at the pier
ok(fishing, 'reacts while fishing');
let fishy = 0; for (let i = 0; i < 40; i++) { const p = new Personality(KEY_CHARACTERS.kevin, { seed: i }); p.memory('x').met = 3; const r = p.react('greeted', { now: 0, hour: 18, day: 2, who: 'x' }); if (/biting|bucket|rise/.test(r.line)) fishy++; }
ok(fishy > 20, `lines that fit the moment win most rolls (${fishy}/40 fishing lines at the pier)`);
const s = kevin(); s.react('bumped', { now: 0, hour: 12 }); s.react('bumped', { now: 5, hour: 12 }); const low = s.mood; s.settle(3600);
ok(Math.abs(s.mood - s.base) < Math.abs(low - s.base) * 0.01, 'mood drifts back to its base over time');
const saved = s.save(), t2 = kevin().load(saved); ok(t2.memory('player').met === s.memory('player').met, 'save / load keeps the memory');
ok(Personality.roll('kevin', 12) === Personality.roll('kevin', 12) && Personality.roll('kevin', 12) !== Personality.roll('kevin', 13), 'shared roll by (npc, beat)');
ok(timeGreeting(9) === 'Morning' && timeGreeting(14) === 'Afternoon' && timeGreeting(19) === 'Evening', 'time greetings follow npcs-day.js');

// ---- phone scripts
const call = kevin().callScript('task', { hour: 12, day: 2, name: 'Sam' });
ok(call && call.lines[0].includes('Sam') && call.choices.length === 2 && call.task && call.task.id === 'kevin-tackle', 'Kevin can phone with a task');
ok(kevin().callScript('task', { hour: 23.5, day: 2 }) === null, 'nobody calls while asleep');
const tf = townsfolk({ id: 'priya', name: 'Priya' });
ok(new Personality(tf).callScript('smalltalk', { hour: 12, name: 'Sam' }).lines[0].includes('Priya'), 'generic townsperson has small talk with her own name');
ok(EVENTS.includes('player-runs-past') && new Personality(tf).react('player-runs-past', { now: 0 }) !== null, 'generic template reacts to player-runs-past');

// ---- the demo page
const srv = http.createServer((q, r) => { const fp = path.join(HERE, q.url === '/' ? 'demo.html' : q.url.split('?')[0]); if (!fs.existsSync(fp)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': fp.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(fp)); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 420, height: 800 } });
const errs = []; p.on('pageerror', x => errs.push(x.message));
try {
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForSelector('#where');
  await p.selectOption('#who', 'kevin'); await p.$eval('#hour', el => { el.value = '18'; el.dispatchEvent(new Event('input')); });
  ok(/fishing at pier/.test(await p.textContent('#where')), 'demo: Kevin at 6 pm is fishing at the pier');
  await p.click('button[data-ev="greeted"]'); await p.click('button[data-ev="bumped"]');
  ok(await p.$$eval('#log .entry', x => x.length) === 2, 'demo: two reactions in the log');
  ok(/\[[a-z]+\]/.test(await p.textContent('#log')), 'demo: reactions show their emote');
  await p.screenshot({ path: path.join(HERE, 'demo-phone.png') });
  ok(errs.length === 0, 'demo: no page errors' + (errs.length ? ': ' + errs.join('; ') : ''));
} finally { await br.close(); srv.close(); }
console.log(`\npersonality: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
