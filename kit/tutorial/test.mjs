// Headless check of the tutorial engine with the demo page. Run: node kit/tutorial/test.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const srv = http.createServer((q, r) => { const f = path.join(HERE, q.url === '/' ? 'demo.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/`;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
const errs = []; p.on('pageerror', e => errs.push(e.message));
try {
  await p.goto(url); await p.waitForSelector('.btut-card');
  ok(await p.textContent('.btut-card h3') === 'Welcome to Breneland', 'opens at start on the first card');
  ok(await p.$eval('.btut-hole', e => e.classList.contains('none')), 'step without a target: no spotlight, card in the middle');
  await p.click('.btut-card button.go');
  ok(await p.textContent('.btut-card h3') === 'Your mirror', 'Next goes to step 2');
  await p.waitForTimeout(500); const hole = await p.$eval('.btut-hole', e => e.getBoundingClientRect().toJSON());
  ok(Math.abs(hole.x + hole.width / 2 - 750) < 30 && Math.abs(hole.y + hole.height / 2 - 350) < 30, 'world target: spotlight on the mirror (' + Math.round(hole.x + hole.width / 2) + ',' + Math.round(hole.y + hole.height / 2) + ')');
  ok(await p.$eval('.btut-card button.go', e => e.disabled && /Walk to the mirror/.test(e.textContent)), 'waiting step: Next is off and says what to do');
  await p.keyboard.press('Enter'); ok(await p.textContent('.btut-card h3') === 'Your mirror', 'Enter does not skip a waiting step');
  for (let i = 0; i < 16; i++) await p.keyboard.press('ArrowRight');
  await p.waitForFunction(() => document.querySelector('.btut-card h3').textContent === 'Outfit', null, { timeout: 4000 });
  ok(true, 'doing it moves on by itself');
  const card = await p.$eval('.btut-card', e => e.getBoundingClientRect().toJSON()), tab = await p.$eval('#outfitTab', e => e.getBoundingClientRect().toJSON());
  ok(card.y >= tab.y + tab.height, 'card sits below the spotlighted button');
  ok(card.x >= 0 && card.x + card.width <= 1000 && card.y + card.height <= 700, 'card stays on screen');
  await p.check('.btut-opt input'); await p.click('.btut-card button.go'); await p.click('.btut-card button.go');
  ok(await p.$('.btut-card') === null, 'Done closes the tour');
  ok(await p.evaluate(() => window.__finished && window.__finished.id === 'welcome' && window.__finished.all), 'onFinish says it was finished');
  await p.reload(); await p.waitForTimeout(400);
  ok(await p.$('.btut-card') === null, '"Don\'t show this at start" is kept after a reload');
  await p.click('#helpBtn'); const names = await p.$$eval('.btut-help button b', e => e.map(x => x.textContent));
  ok(names.join(',') === 'Welcome,Hair', 'Help lists every lesson');
  await p.click('.btut-help button:nth-of-type(2)');
  ok(await p.textContent('.btut-card h3') === 'Hair', 'a lesson starts from Help');
  await p.keyboard.press('Escape'); ok(await p.$('.btut-card') === null && await p.$('.btut-dim') === null, 'Escape closes it and leaves nothing behind');
  await p.setViewportSize({ width: 390, height: 760 }); await p.evaluate(() => window.__tut.start('welcome'));
  const c2 = await p.$eval('.btut-card', e => e.getBoundingClientRect().toJSON());
  ok(c2.x >= 0 && c2.x + c2.width <= 390, 'fits a phone-sized screen');
  await p.screenshot({ path: path.join(HERE, 'demo-phone.png') });
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join('; ') : ''));
} finally { await b.close(); srv.close(); }
console.log(`\ntutorial: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
