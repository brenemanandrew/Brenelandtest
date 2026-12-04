// The flat bodies' clipping monitor. Run from the game's repo after copying flat-clip-check.html next to index.html:
//   node tools/flat-clip-check.mjs <the folder index.html is in> [--full] [--max N]
// It loads every outfit (the three starters and every classic outfit the townsfolk wear), every hat and accessory, both bases,
// adult and kid, the three builds, and runs every ANIM_CODE on the real driver (human.js), then reports the probes' worst
// frames: skin through cloth, trousers or top through a jacket, an accessory sunk into the body. Exit code 1 when any count is
// over --max (default 3 rays a frame, the flat-style kit's own limit), so it can sit in CI and keep clipping from creeping in.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const root = path.resolve(process.argv[2] || '.'), full = process.argv.includes('--full'), mi = process.argv.indexOf('--max'), MAX = mi > 0 ? +process.argv[mi + 1] : 3;
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': /\.m?js$/.test(f) ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://127.0.0.1:${srv.address().port}/flat-clip-check.html${process.env.QUERY || ''}`);   // (QUERY: URL switches, e.g. ?flatskin=0)
await page.waitForFunction(() => window.__clip && window.__clip.ready, null, { timeout: 60000 });
const err = await page.evaluate(() => window.__clip.err); if (err) { console.log(err); process.exit(2); }
const OUTFITS = ['starter:casual', 'starter:smart', 'starter:cozy', 'tee', 'hoodie', 'overalls', 'dress', 'skirt', 'coat', 'tank', 'suit', 'blazer', 'vest', 'tux', 'gown', 'jacket'];
const HATS = ['cap', 'capback', 'beanie', 'sunhat', 'bow', 'tophat', 'crown', 'fedora', 'party', 'straw', 'headband', 'chef'], ACCS = ['scarf', 'backpack', 'bowtie', 'headphones', 'satchel'];
const BUILDS = ['average', 'athletic', 'plus'], looks = [];
let i = 0;
for (const o of OUTFITS) for (const base of ['m', 'f']) for (const age of full ? ['adult', 'kid'] : [i % 2 ? 'kid' : 'adult']) {
  const st = o.startsWith('starter:'), look = { kind: 'flat', shirt: '#3f6a3b', inner: '#f5f4f0', pants: '#363a40', hairStyle: base === 'f' ? 'long' : 'short', outfit: st ? undefined : o,
    hat: HATS[i % HATS.length], acc: ACCS[i % ACCS.length], fl: { base, age, build: BUILDS[i % 3], out: st ? o.slice(8) : undefined } };
  looks.push(look); i++;
}
const anims = full ? undefined : ['idle', 'walk', 'run', 'sit', 'dance', 'swim', 'climb', 'lie', 'vault', 'swing', 'push', 'cast'];
let worst = 0; const rows = [];
const t0 = Date.now();
for (const l of looks) {
  // one anim code at a time (a page that runs everything in one call grows too big for a headless browser)
  const r = {};
  for (const a of anims || await page.evaluate(() => window.__clip.codes)) Object.assign(r, await page.evaluate(([l, a]) => window.__clip.run(l, [a]), [l, a]));
  if (process.env.VERBOSE) console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', l.outfit || l.fl.out, l.fl.base, l.fl.age);
  for (const [a, w] of Object.entries(r)) { const m = Math.max(w.skin, w.layer, w.acc); worst = Math.max(worst, m); if (m > 0) rows.push(`${l.outfit || l.fl.out} ${l.fl.base} ${l.fl.age} ${l.fl.build} hat ${l.hat} acc ${l.acc} | ${a}: skin ${w.skin} layer ${w.layer} acc ${w.acc} ${w.ex ? JSON.stringify(w.ex) : ''}`); }
}
console.log(`${looks.length} looks x ${anims ? anims.length : 'every'} anim codes; worst frame ${worst} rays (limit ${MAX})`);
for (const r of rows.sort()) console.log('  ' + r);
if (errors.length) console.log('page errors:', errors.slice(0, 5));
await browser.close(); srv.close(); process.exit(worst > MAX || errors.length ? 1 : 0);
