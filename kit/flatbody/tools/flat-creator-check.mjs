// The flat creator check: the game's creator, start to finish on the flat look, then edit, the reset card and the toy look.
//   node tools/flat-creator-check.mjs <the folder index.html is in> [folder for screenshots]
// Needs Playwright with Chromium. Exit code 1 on any failed check.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const root = path.resolve(process.argv[2] || '.'), outDir = process.argv[3] || null;
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.gltf': 'model/gltf+json', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 780 } }), errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); });
// a missing file is an error, except the game's model files when this runs outside the game (the creator goes on without them)
const missing = []; page.on('response', (r) => { if (r.status() >= 400) (/\/models\//.test(r.url()) ? missing : errors).push(r.status() + ' ' + r.url()); });
await page.goto(`http://127.0.0.1:${srv.address().port}/flat-creator-check.html`);
const close = async () => { await browser.close(); srv.close(); };
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
await page.waitForFunction(() => window.__out && window.__out.ready, null, { timeout: 90000 });
const err = await page.evaluate(() => window.__out.err); if (err) { console.log(err); await close(); process.exit(1); }
ok(await page.evaluate(() => window.__open({ name: '' }, { fresh: true })) === 'new', 'a new character opens the creator');
await page.waitForTimeout(1500);
const step = () => page.evaluate(() => window.__api().step);
const shot = async (n) => { await page.waitForTimeout(outDir ? 2500 : 400); if (outDir) await page.screenshot({ path: `${outDir}/cr-${n}.png` }); };
const click = (sel) => page.click(sel);
await shot('1-gender');
await click('.cv2-genders [data-id="m"]'); await click('.cv2-check'); await page.waitForTimeout(800);
await click('.cv2-builds [data-id="average"]'); await shot('2-build');
ok((await page.$$eval('.cv2-styles .cv2-card', (b) => b.map((x) => x.dataset.id + ':' + x.getAttribute('aria-checked')).join(' '))) === 'flat:true peak:false', 'the first screen offers New look and Toy, New look picked');
await click('.cv2-check'); await step();
await click('.cv2-skins [data-id="asian"]'); await shot('3-skin'); await click('.cv2-check'); await step();
const faces = await page.$$eval('.cv2-cards', (g) => g.map((x) => x.getAttribute('aria-label')));
ok(faces.join() === 'Face,Mood', 'face step: face shape and mood');
await page.click('.cv2-cards[aria-label="Face"] [data-id="square"]'); await page.click('.cv2-cards[aria-label="Mood"] [data-id="smile"]'); await shot('4-face'); await click('.cv2-check'); await step();
await page.click('.cv2-cuts [data-id="curly"]'); await page.waitForTimeout(300); await page.click('.cv2-beards [data-id="chinstrap"]'); await shot('5-hair'); await click('.cv2-check'); await step();
await page.click('.cv2-outfits [data-id="smart"]'); await page.waitForTimeout(400); await shot('6-outfit');
const rows = await page.$$eval('.cv2-cards', (g) => g.map((x) => x.getAttribute('aria-label')));
ok(rows.join() === 'Outfit,Top,Jacket,Bottoms,Shoes,Hat,Glasses', 'outfit step: three starter outfits, their colours, hat and glasses (' + rows.join() + ')');
await click('.cv2-check'); await step();
await page.click('.cv2-likes [data-id="fishing"]'); await page.click('.cv2-dislikes [data-id="tech"]'); await click('.cv2-check'); await step();
await page.fill('#cv2-name', 'Testy'); await page.selectOption('#cv2-month', '7'); await page.selectOption('#cv2-day', '14'); await shot('7-name'); await click('.cv2-check'); await page.waitForTimeout(500); await step();
await shot('8-preview'); await click('.cv2-check'); await page.waitForTimeout(800);
const saved = await page.evaluate(() => window.__saved());
const L = saved && saved.out.look;
ok(!!L && L.kind === 'flat' && L.flFace === 'square' && L.flBeard === 'chinstrap' && L.flHair === 'curly' && L.flOut === 'smart' && saved.about.birthday === '07-14', 'saves a flat look with every pick and the birthday');
ok(!!L && L.hairStyle === 'curly' && L.facial === 'chinstrap' && L.outfit === 'blazer' && Object.keys(L).length < 40, 'and the classic keys an older page draws from, under 40 keys (' + (L ? Object.keys(L).length : 0) + ')');
ok((await page.evaluate((s) => window.__build({ ...s.out, name: 'Testy' }), saved)).kind === 'FlatHuman', 'the saved look builds a FlatHuman through makeBody');
// an older page: the same look without kind 'flat' (avatarLook drops it there) builds a classic body
ok((await page.evaluate((s) => window.__build({ ...s.out, look: { ...s.out.look, kind: undefined } }), saved)).kind === 'Human', 'without kind flat (an older page) the same look builds a classic Human');
// edit an existing flat player: every step open, picks filled in
ok(await page.evaluate((s) => window.__open({ name: 'Testy', ...s.out }), saved) === 'edit', 'a flat player opens the creator in edit mode');
await page.waitForTimeout(800);
{ const e = await page.evaluate(() => ({ pick: window.__api().pick, reached: window.__api().reached })); ok(e.reached === 7 && e.pick.flFace === 'square' && e.pick.flOut === 'smart', 'edit: every step open, the picks filled in'); }
await page.evaluate(() => window.__api().go(4)); await shot('9-edit-outfit');
await page.evaluate(() => window.__api().leave());
// reset path: a classic player gets the card, then the creator in switch mode on the flat look
const classic = { name: 'Old', color: '#3f8fd9', skin: 2, hat: 'cap', look: { hairStyle: 'long', hair: '#7a4a2a', body: 'f', outfit: 'hoodie', pants: '#34405e' } };
await page.evaluate((p) => window.__offer(p), classic); await shot('10-offer');
ok((await page.textContent('#peak-offer h2')) === 'A new look is here!', 'the reset card offers the new look');
await page.evaluate(() => window.__offerObj.close());
ok(await page.evaluate((p) => window.__open(p, { mode: 'switch', style: 'flat' }), classic) === 'switch', 'Make a new one: the creator from who they were');
await page.waitForTimeout(800);
{ const p = await page.evaluate(() => window.__api().pick); ok(p.flHair === 'long' && p.skin, 'switch: hair and skin carried over from the old look (' + p.flHair + ', ' + p.skin + ')'); }
await shot('11-switch');
await page.evaluate(() => window.__api().leave());
// the toy look is still there: a fresh character on Toy saves kind 'peak'
await page.evaluate(() => window.__open({ name: '' }, { fresh: true })); await page.waitForTimeout(600);
await click('.cv2-genders [data-id="f"]'); await click('.cv2-check'); await page.waitForTimeout(600); await click('.cv2-builds [data-id="plus"]'); await click('.cv2-styles [data-id="peak"]'); await page.waitForTimeout(600);
ok((await page.evaluate(() => { window.__api().go(2); return [...document.querySelectorAll('.cv2-cards')].map((g) => g.getAttribute('aria-label')).join(); })) === 'Head,Jaw,Eyes,Mood', 'Toy picked: the toy body\'s own face step');
ok(errors.length === 0, 'no page errors ' + JSON.stringify(errors.slice(0, 4)));
if (missing.length) console.log('info: model files not found (expected outside the game): ' + missing.length);
await close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
