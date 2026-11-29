// Headless check of the phone with two players on the demo page (FakeHub as the server). Run: node kit/phone/test.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), KIT = path.dirname(HERE);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const srv = http.createServer((q, r) => { const f = path.join(KIT, q.url.split('?')[0]); if (!f.startsWith(KIT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/phone/demo.html`;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 900, height: 760 } });
const errs = []; p.on('pageerror', e => errs.push(e.message));
const S = '#sam', A = '#ava';
const text = sel => p.textContent(sel).catch(() => '');
const until = (fn, arg, ms = 3000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
try {
  await p.goto(base + '?ring=1.5');
  await p.click(`${S} .bph-btn`);
  ok(await p.$eval(`${S} .bph`, e => !e.hidden), 'the phone opens');
  const rows = await p.$$eval(`${S} .bph .row`, rs => rs.map(r => r.querySelector('b').textContent + ':' + r.querySelector('button').textContent + ':' + r.querySelector('button').disabled));
  ok(rows.includes('Ava:Call:false'), 'contacts: Ava, far away, can be called');
  ok(rows.includes('Nia:Near:true'), 'contacts: Nia is close by, no call needed');
  // a call: ring, answer, talk, hang up
  await p.click(`${S} .row[data-sid="s2"] .bph-call`);
  ok(/Calling/.test(await text(`${S} .bph header b`)), 'Sam sees Calling...');
  ok(await until(() => document.querySelector('#ava .bph:not([hidden]) .bph-answer')), 'Ava\'s phone rings with Answer / Decline');
  ok(await p.$eval(`${A} .bph`, e => e.classList.contains('ringing')) && /Sam/.test(await text(`${A} .bph .who`)), 'the ring says who is calling');
  await p.click(`${A} .bph-answer`);
  ok(await until(() => /On a call/.test(document.querySelector('#sam .bph header b').textContent)), 'answered: both are on the call');
  await p.fill(`${S} .bph input`, 'Hi from the porch!'); await p.press(`${S} .bph input`, 'Enter');
  ok(await until(() => [...document.querySelectorAll('#ava .bph .ln')].some(l => l.textContent === 'Hi from the porch!')), 'a line reaches the other phone');
  await p.fill(`${A} .bph input`, 'Hi Sam!'); await p.press(`${A} .bph input`, 'Enter');
  ok(await until(() => [...document.querySelectorAll('#sam .bph .ln:not(.me)')].some(l => l.textContent === 'Hi Sam!')), 'and back');
  const ev = () => p.evaluate(() => window.__demo.events.map(e => [e.who, e.ev, e.peer || e.sid, e.colour || e.ph || ''].join(':')));
  let E = await ev();
  ok(E.includes('s1:start:Ava:blue'), 'calling: the caller\'s blue phone goes to the ear as it rings (onCallStart)');
  ok(E.includes('s2:start:Sam:pink') && E.includes('s2:remote-on:s1:blue') && E.includes('s1:remote-on:s2:pink'), 'answered: Ava\'s pink phone up, and each sees the other\'s phone (call / call-ans carry ph)');
  ok(await until(() => window.__demo.events.some(e => e.who === 's3' && e.ev === 'remote-on' && e.sid === 's1' && e.ph === 'blue') && window.__demo.events.some(e => e.who === 's3' && e.ev === 'remote-on' && e.sid === 's2')), 'a bystander (Nia) sees both on a call (call-state)');
  ok(!E.some(x => x.startsWith('s3:start')), 'the bystander\'s own phone stays in her pocket');
  await p.click(`${A} .bph-hangup`);
  ok(await until(() => /hung up/.test(document.querySelector('#sam .bph')?.textContent || '')), 'hanging up tells the other side');
  ok(await until(() => { const e = window.__demo.events.map(x => x.who + ':' + x.ev + ':' + (x.peer || x.sid)); return e.includes('s1:end:Ava') && e.includes('s2:end:Sam') && e.includes('s1:remote-off:s2') && e.includes('s3:remote-off:s1'); }), 'hung up: both phones back in the pocket (onCallEnd), the remote phones gone for everyone');
  // decline
  await p.click(`${S} .row[data-sid="s2"] .bph-call`); await until(() => document.querySelector('#ava .bph-decline'));
  await p.click(`${A} .bph-decline`);
  ok(await until(() => /declined/.test(document.querySelector('#sam .bph').textContent)), 'declining: the caller is told');
  // missed (the ring lasts 1.5 s on this page)
  await p.click(`${S} .row[data-sid="s2"] .bph-call`); await until(() => document.querySelector('#ava .bph-answer'));
  ok(await until(() => document.querySelector('#ava .bph-badge') && !document.querySelector('#ava .bph-badge').hidden, null, 4000), 'unanswered: a missed-call badge');
  ok(/No answer/.test(await text(`${S} .bph`)), 'the caller hears No answer');
  await p.click(`${A} .bph-tab-missed`); ok(/Sam/.test(await text(`${A} .bph .list`)), 'the missed list has Sam');
  await p.click(`${A} .bph-callback`);
  ok(await until(() => document.querySelector('#sam .bph-answer')), 'Call back rings Sam');
  await p.click(`${S} .bph-decline`);
  // a townsperson calls with a task
  await until(() => !document.querySelector('#sam .bph-answer'));
  await p.waitForTimeout(100);
  await p.click('#kevin');
  ok(/Kevin/.test(await text(`${S} .bph .who`)) && /is calling you/.test(await text(`${S} .bph .sub`)), 'Kevin calls Sam');
  await p.click(`${S} .bph-answer`);
  ok((await ev()).some(x => x === 's1:start:Kevin:blue'), 'a townsperson\'s call: the phone goes to the ear too');
  const lines = await p.$$eval(`${S} .bph .ln`, ls => ls.map(l => l.textContent));
  ok(lines.some(l => /Sam\? Kevin here/.test(l)) && lines.some(l => /tackle box/.test(l)), 'his scripted lines, with the player\'s name');
  ok(await p.$$eval(`${S} .bph-choice`, c => c.length) === 2, 'two choices');
  await p.click(`${S} .bph-choice >> nth=0`);
  ok(await p.evaluate(() => window.__demo.tasks.length === 1 && window.__demo.tasks[0].id === 'kevin-tackle'), 'accepting gives the game the task (onTask)');
  ok(/lifesaver/.test(await text(`${S} .bph .lines`)), 'and he answers');
  await p.click(`${S} .bph-hangup`);
  await p.click('#late'); ok(await p.evaluate(() => window.__late === false), 'Kevin does not call at 11 pm (asleep in his routine)');
  // a missed townsperson call can be called back
  await p.click('#belinda'); await p.click(`${S} .bph-decline`);
  await p.click(`${S} .bph-tab-missed`); ok(/Belinda/.test(await text(`${S} .bph .list`)), 'a declined townsperson call is in Missed');
  await p.click(`${S} .bph-callback`); ok(/Belinda/.test(await text(`${S} .bph .lines`)), 'Call back plays her call');
  await p.click(`${S} .bph-hangup`);
  // no phone: where to buy one, no calls either way, no townsfolk calls
  await p.click(`${S} .bph-close`); await p.click('#nophone'); await p.click(`${S} .bph-btn`);
  ok(/do not have a phone/.test(await text(`${S} .bph`)) && /Dale/.test(await text(`${S} .bph-nophone`)) && /Breneland Rd and Summit Rd/.test(await text(`${S} .bph-nophone`)), 'no phone: the phone panel says where to buy one (Dale\'s stand)');
  ok(await p.$$eval(`${S} .bph-call`, b => b.length) === 0 && await p.evaluate(() => window.__demo.sam.dial('s2') === false), 'no phone: no contacts to call, dial refuses');
  await p.click('#kevin'); ok(await p.evaluate(() => !window.__demo.sam.call), 'no phone: Kevin does not call');
  await p.evaluate(() => window.__demo.ava.render()); await p.click(`${A} .bph-tab-contacts`).catch(() => {});
  ok(/No phone yet/.test(await text(`${A} .row[data-sid="s1"]`)) && await p.$eval(`${A} .row[data-sid="s1"] .bph-call`, b => b.disabled), 'others see "No phone yet" by his name');
  await p.evaluate(() => window.__demo.ava.call && window.__demo.ava.hangup());
  await p.evaluate(() => { window.__demo.carry.s1 = 'blue'; window.__demo.ava.render(); window.__demo.ava.dial('s1'); window.__demo.carry.s1 = null; });
  ok(await until(() => /has no phone yet/.test(document.querySelector('#ava .bph').textContent)), 'calling someone who has no phone: "has no phone yet", nothing rings');
  await p.click('#nophone');
  // the other player goes offline mid-call
  await p.click(`${S} .bph-tab-contacts`); await p.click(`${S} .row[data-sid="s2"] .bph-call`); await until(() => document.querySelector('#ava .bph-answer')); await p.click(`${A} .bph-answer`);
  await until(() => /On a call/.test(document.querySelector('#sam .bph header b').textContent));
  await p.click('#bye'); ok(await until(() => /went offline/.test(document.querySelector('#sam .bph').textContent)), 'the other player leaving ends the call');
  // phone-sized
  await p.setViewportSize({ width: 390, height: 760 }); await p.waitForTimeout(100);
  const box = await p.$eval(`${S} .bph`, e => e.getBoundingClientRect().toJSON());
  const scr = await p.$eval(S, e => e.getBoundingClientRect().toJSON());
  ok(box.width <= 390 * 0.94 + 1 && box.width >= 150 && box.x >= scr.x - 1 && box.x + box.width <= scr.x + scr.width + 1, 'panel fits a phone screen (' + Math.round(box.width) + ' px)');
  const small = await p.$$eval(`${S} .bph button`, bs => bs.filter(x => x.getBoundingClientRect().height && x.getBoundingClientRect().height < 43).length);
  ok(small === 0, 'every button is at least 44 px tall (thumbs)');
  await p.screenshot({ path: path.join(HERE, 'demo-phone.png') });
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join('; ') : ''));
} finally { await b.close(); srv.close(); }
console.log(`\nphone: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
