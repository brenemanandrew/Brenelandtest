// Headless check of the flat style viewer. Run: node kit/flatstyle/test.mjs
// Needs Playwright with Chromium. If the CDN is not reachable, set THREE_DIR to a local three@0.170.0 package (see shot.mjs).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { openPage } from './shot.mjs';
import { inlined } from './build.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };

ok(inlined() === fs.readFileSync(path.join(HERE, 'index.html'), 'utf8'), 'index.html carries the current flatstyle.js (run build.mjs after edits)');
for (const f of ['flatstyle.js', 'index.html', 'README.md', 'test.mjs', 'shot.mjs', 'build.mjs'])
  if (fs.existsSync(path.join(HERE, f))) ok(!fs.readFileSync(path.join(HERE, f), 'utf8').includes(String.fromCharCode(0x2014)), `no em dash in ${f}`);

// count pixels by kind in the WebGL canvas
const stats = (page) => page.evaluate(() => {
  const src = document.querySelector('canvas'), c = document.createElement('canvas');
  c.width = 240; c.height = Math.round(240 * src.height / src.width);
  const x = c.getContext('2d'); x.drawImage(src, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data; const s = { n: 0, ink: 0, green: 0, purple: 0, red: 0, colours: new Set() };
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2]; s.n++; s.colours.add((r >> 4) + ',' + (g >> 4) + ',' + (b >> 4));
    if (r + g + b < 200) s.ink++;
    if (g > r + 25 && g > b + 15) s.green++;
    if (b > g + 40 && r > g + 20) s.purple++;
    if (r > 180 && g < 120 && b < 110) s.red++;
  }
  s.colours = s.colours.size; return s;
});

const settle = (page) => page.waitForFunction(() => !window.__flat.flying, null, { timeout: 15000 }).then(() => page.waitForTimeout(150));
const { page, errors, close } = await openPage({ width: 1000, height: 700 }, 1);
try {
  ok(await page.evaluate(() => window.__flat.frames > 2), 'render loop runs');
  const s = await stats(page);
  ok(s.colours > 40, `canvas is not blank (${s.colours} colour bins)`);
  ok(s.ink > 20 && s.green > 100 && s.purple > 100 && s.red > 100, `all three people drawn (dark ${s.ink}, green ${s.green}, purple ${s.purple}, red ${s.red})`);
  ok((await page.evaluate(() => window.__flat.visible())).length === 3, 'starts on all three');
  const fingers = await page.evaluate(() => window.__flat.fingers());
  ok(fingers.every(n => n === 10), `every hand has four fingers and a thumb (${fingers.join(', ')} per person)`);
  await page.evaluate(() => { window.__flat.freeze(1.0); window.__flat.setAngle(0, 0.06, 0.55, 1.35); }); await page.waitForTimeout(300);
  const f1 = await page.screenshot();
  await page.evaluate(() => window.__flat.freeze(7.0)); await page.waitForTimeout(300);
  const f2 = await page.screenshot();
  ok(!f1.equals(f2), 'idle animation moves the people');
  await page.evaluate(() => { window.__flat.freeze(null); window.__flat.setView('all', true); });

  await page.click('button[data-view="theo"]'); await settle(page);
  ok(await page.evaluate(() => window.__flat.view === 'theo' && window.__flat.visible().join() === 'theo'), 'Theo button shows Theo alone');
  const t = await stats(page);
  ok(t.green > 400 && t.purple < 20 && t.red < 20, `only Theo in view (green ${t.green}, purple ${t.purple}, red ${t.red})`);
  ok(await page.$eval('button[data-view="theo"]', b => b.classList.contains('on')), 'Theo button is lit');

  await page.click('button[data-view="grace"]'); await settle(page);
  ok(await page.evaluate(() => window.__flat.visible().join() === 'grace'), 'Grace button shows Grace alone');
  await page.click('button[data-view="mia"]'); await settle(page);
  ok(await page.evaluate(() => window.__flat.visible().join() === 'mia'), 'Mia button shows Mia alone');
  const m = await stats(page); ok(m.red > 200 && m.purple < 20, `only Mia in view (red ${m.red}, purple ${m.purple})`);

  const camBefore = await page.evaluate(() => window.__flat.frames);
  await page.click('#spin');
  ok(await page.evaluate(() => window.__flat.autoRotate), 'Turntable switches auto-rotate on');
  const a = await page.screenshot(); await page.waitForTimeout(900); const b = await page.screenshot();
  ok(!a.equals(b) && (await page.evaluate(() => window.__flat.frames)) > camBefore, 'turntable moves the view');
  await page.click('#spin'); ok(!(await page.evaluate(() => window.__flat.autoRotate)), 'Turntable switches off again');

  await page.click('button[data-view="all"]'); await settle(page);
  ok((await page.evaluate(() => window.__flat.visible())).length === 3, 'All three button brings everyone back');

  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200); await settle(page);
  const p = await stats(page); ok(p.green > 5 && p.purple > 5 && p.red > 5, `phone portrait: all three still in view (green ${p.green}, purple ${p.purple}, red ${p.red})`);
  const bar = await page.$eval('#bar', e => e.getBoundingClientRect().toJSON());
  ok(bar.right <= 390 && bar.bottom <= 844, 'phone portrait: buttons fit the screen');
} catch (e) { ok(false, 'exception: ' + e.message); }
ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
await close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
