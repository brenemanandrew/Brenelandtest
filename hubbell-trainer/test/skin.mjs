// Real hands: the skinned hand model on controllers and on tracked hands (in VR), the outline hands in passthrough, the tone setting.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const SP = process.argv[2] || '.';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 60000 }); await p.waitForTimeout(800);
await p.click('#vrBtn'); await p.waitForTimeout(2000);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {};
await ev(() => { const T = window.TR; T.placePlayer(5.3, 7.2, 0); window.__dev.controllers.left.position.set(-.12, 1.3, -.32); window.__dev.controllers.right.position.set(.12, 1.3, -.32); window.__dev.controllers.right.updateButtonValue && window.__dev.controllers.right.updateButtonValue('trigger', .8); }); await w(1200);
out.ctrl = await ev(() => { const S = window.TR.xrhandsSkin; return { left: !!(S.L.left && S.L.left.root.visible), right: !!(S.L.right && S.L.right.root.visible) }; });
await p.screenshot({ path: SP + '/skin-ctrl.png' });
await ev(() => { window.__dev.primaryInputMode = 'hand'; }); await w(1500);
out.hand = await ev(() => { const S = window.TR.xrhandsSkin; return { left: !!(S.L.left && S.L.left.root.visible), right: !!(S.L.right && S.L.right.root.visible), kinds: window.TR.HANDS.map(h => h.kind) }; });
await p.screenshot({ path: SP + '/skin-hand.png' });
console.log(JSON.stringify(out)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
