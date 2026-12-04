import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1100, height: 760 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
const seen = []; let t0 = Date.now();
await p.goto('http://localhost:8099/index.html?test&intro', { waitUntil: 'commit' });
/* while loading: is the warehouse ever visible? sample the cover */
for (let i = 0; i < 40; i++) { await p.waitForTimeout(150); const s = await p.evaluate(() => { const b = document.getElementById('boot'), i = document.getElementById('intro'), c = document.querySelector('body > canvas'); return { boot: !!b && getComputedStyle(b).opacity, intro: !!i, canvas: !!c }; }).catch(() => null); if (s) seen.push(s); }
const exposed = seen.filter(s => s.canvas && !(s.boot && +s.boot > .9) && !s.intro).length;
await p.waitForTimeout(2500); await p.mouse.move(800, 200); await p.waitForTimeout(800); await p.screenshot({ path: 'intro3d.png' });
console.log(JSON.stringify({ samples: seen.length, exposed, last: seen[seen.length - 1], errs }));
await b.close();
