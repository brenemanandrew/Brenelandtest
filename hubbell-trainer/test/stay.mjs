// The cards stay where they are: pressing a button on a menu does not snap the next card to your face; only the first one comes to you.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 60000 }); await p.waitForTimeout(800);
await p.click('#vrBtn'); await p.waitForTimeout(1500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {};
const pos = () => ev(() => window.TR.panel.getWorldPosition(new window.TR.THREE.Vector3()).toArray().map(n => +n.toFixed(3)));
await ev(() => window.TR.hatsHome()); await w(800); out.first = await pos();
await ev(() => { const q = new window.TR.THREE.Quaternion().setFromAxisAngle(new window.TR.THREE.Vector3(0, 1, 0), .5); window.__dev.quaternion.set(q.x, q.y, q.z, q.w); window.__dev.position.set(.15, 1.6, .1); }); await w(600);
await ev(() => window.TR.panelState().btns[0].fn()); await w(800); out.afterTrain = await pos();
await ev(() => window.TR.panelState().btns[2].fn()); await w(800); out.afterPick = await pos();
out.stayed = JSON.stringify(out.first) === JSON.stringify(out.afterTrain) && JSON.stringify(out.first) === JSON.stringify(out.afterPick);
console.log(JSON.stringify(out)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
