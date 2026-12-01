import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript(() => { try { localStorage.setItem('arden.trainer.name', 'Jordan Mitchell'); localStorage.setItem('arden.trainer.calibDone', '1'); } catch (e) { } });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 30000 }); await p.waitForTimeout(500);
await p.evaluate(() => { const T = window.TR; document.querySelector('#hud').style.display = 'none'; T.placePlayer(16.3, 7.6, 0); T.setLook(.05, -.3); }); await p.waitForTimeout(600); await p.screenshot({ path: process.argv[2] });
console.log('ERRORS', JSON.stringify(errs)); await b.close();
