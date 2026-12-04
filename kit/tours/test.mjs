// Headless check of the Breneland tours with the fake-game demo page. Run: node kit/tours/test.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), KIT = path.dirname(HERE);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
// serves kit/ (the demo imports ../tutorial/tutorial.js)
const srv = http.createServer((q, r) => { const f = path.join(KIT, q.url === '/' ? 'tours/demo.html' : q.url.split('?')[0]); if (!f.startsWith(KIT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/tours/demo.html`;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1100, height: 720 } });
const errs = []; p.on('pageerror', e => errs.push(e.message));
const title = () => p.textContent('.btut-card h3');
const waitTitle = (t, ms = 4000) => p.waitForFunction(t => document.querySelector('.btut-card h3')?.textContent === t, t, { timeout: ms }).then(() => true, () => false);
const next = () => p.click('.btut-card button.go');
const holeOn = async sel => { const h = await p.$eval('.btut-hole', e => e.getBoundingClientRect().toJSON()), t = await p.$eval(sel, e => e.getBoundingClientRect().toJSON());
  return h.x <= t.x + 1 && h.y <= t.y + 1 && h.x + h.width >= t.x + t.width - 1 && h.y + h.height >= t.y + t.height - 1; };
try {
  await p.goto(url); await p.waitForSelector('.btut-card');
  ok(await title() === 'Welcome to Breneland!', 'Welcome opens at start');
  const names = await p.evaluate(() => window.__demo.tut.lessons.map(l => l.id).join(','));
  ok(names === 'welcome,character,town,settings', 'four tours registered: ' + names);
  await next(); ok(await title() === 'Walking', 'step 2 is Walking');
  ok(await p.$eval('.btut-card button.go', e => e.disabled && /walk a few steps/.test(e.textContent)), 'Walking waits for the player');
  ok(/WASD/.test(await p.textContent('.btut-card p')), 'pc words on a pc layout');
  for (let i = 0; i < 8; i++) await p.keyboard.press('ArrowRight');
  ok(await waitTitle('Looking around'), 'walking 2 m moves on by itself');
  for (let i = 0; i < 3; i++) await p.keyboard.press('q');
  ok(await waitTitle('Jumping'), 'turning the camera moves on by itself');
  await next(); ok(await title() === 'Say hi and use things', 'interact step');
  await p.waitForTimeout(350); ok(await holeOn('#btn-act'), 'spotlight on #btn-act');
  await next(); ok(await title() === 'Chat', 'chat step');
  ok(await p.$eval('.btut-card button.go', e => e.disabled), 'chat waits until the chat is open');
  await p.focus('#chat-input'); ok(await waitTitle('Emotes'), 'opening the chat moves on');
  await p.evaluate(() => document.activeElement.blur());
  await p.click('#tg-emotes'); ok(await waitTitle('Your basket'), 'opening the emote wheel moves on');
  await p.waitForTimeout(350); ok(await holeOn('#tg-tools'), 'spotlight on the basket #tg-tools');
  for (const t of ['Quests', 'The map', 'Fish and bones', "Who's here", 'Settings and help', 'Have fun!']) { await next(); ok(await title() === t, 'then ' + t); }
  await p.waitForTimeout(350); ok(await p.$eval('.btut-hole', e => e.classList.contains('none')), 'last card has no spotlight');
  await next(); ok(await p.$('.btut-card') === null, 'Done closes it');
  ok(await p.evaluate(() => window.__demo.done.includes('welcome')), 'game.onDone("welcome") called');

  // Make your character: opens the creator and follows its eight screens
  await p.evaluate(() => window.__demo.tut.start('character'));
  ok(await p.$('#cv2') !== null, 'the first card opens the creator (game.openCreator)');
  for (const t of ['Your preview', 'Try it out', 'Step dots', 'Body']) { await next(); ok(await title() === t, 'creator tour: ' + t); }
  ok(await p.$eval('.btut-card button.go', e => e.disabled), 'Body waits for the pick');
  await p.click('.cv2-check'); ok(await title() === 'Body', 'one press (build screen) is not enough');
  await p.click('.cv2-check'); ok(await waitTitle('Skin tone'), 'past body and build: Skin tone');
  for (const t of ['Face', 'Hair', 'Outfit', 'Likes', 'Name and birthday', 'Ready?']) { await p.click('.cv2-check'); ok(await waitTitle(t), 'creator screen -> ' + t); }
  await p.click('.cv2-check'); ok(await waitTitle('All set'), 'the creator closing ends the waiting');
  await next(); ok(await p.evaluate(() => window.__demo.done.includes('character')), 'character tour finished');

  // Around town: world targets and walking to them
  await p.evaluate(() => { window.__demo.player.pos.x = 0; window.__demo.tut.start('town'); });
  await next(); ok(await title() === 'The mailbox', 'town: the mailbox (from game.spots)');
  await p.waitForTimeout(350); const h = await p.$eval('.btut-hole', e => e.getBoundingClientRect().toJSON());
  const mx = (1 + (-3 / 8)) / 2 * 1100; ok(Math.abs(h.x + h.width / 2 - mx) < 30, 'spotlight on the mailbox in the world (' + Math.round(h.x + h.width / 2) + ' vs ' + Math.round(mx) + ')');
  for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowLeft');
  ok(await waitTitle('The pier'), 'walking to the mailbox moves on');
  ok(await p.evaluate(() => !window.__demo.tut.lessons.find(l => l.id === 'town').steps.some(s => s.title === 'Peak Threads')), 'a spot the game did not pass is left out');
  await p.keyboard.press('Escape'); ok(await p.$('.btut-card') === null, 'Escape closes the town tour');

  // Settings: opens the real panel and its You page
  await p.evaluate(() => window.__demo.tut.start('settings'));
  ok(await p.$eval('#help', e => !e.hidden), 'Settings tour opens Settings');
  for (let i = 0; i < 4; i++) await next();
  ok(await title() === 'You', 'settings: You'); await next();
  ok(await p.$eval('[data-page="you"]', e => !e.hidden), 'the You page opens for Change your character');
  await p.waitForTimeout(350); ok(await holeOn('#btn-edit'), 'spotlight on #btn-edit');
  await next(); await next(); ok(await p.$eval('#help', e => e.hidden), 'finishing closes Settings again');

  // phone layout words and a phone-sized screen
  await p.setViewportSize({ width: 390, height: 760 });
  await p.evaluate(() => { document.getElementById('hud').dataset.layout = 'phone'; window.__demo.tut.start('welcome'); });
  await next(); ok(/thumb/.test(await p.textContent('.btut-card p')), 'phone words on a phone layout');
  const c = await p.$eval('.btut-card', e => e.getBoundingClientRect().toJSON()); ok(c.x >= 0 && c.x + c.width <= 390, 'card fits a phone');
  await p.screenshot({ path: path.join(HERE, 'demo-phone.png') });
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join('; ') : ''));
} finally { await b.close(); srv.close(); }
console.log(`\ntours: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
