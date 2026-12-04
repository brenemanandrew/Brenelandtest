// Arranging the AR practice station: the save button is always there; drag an item with one hand; let go and it rests on the
// table; the stands are rebuilt around the new spots; the layout read back has the item where you put it.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 60000 }); await p.waitForTimeout(800);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {};
await ev(() => window.TR.arStart('arstaged')); await w(1500);
await ev(() => window.TR.panelState().btns[0].fn()); await w(300); await ev(() => window.TR.panelState().btns[0].fn()); await w(300);
await ev(() => { const b = window.TR.panelState().btns.find(b => /real table/.test(b.label)); if (b) b.fn(); }); await w(300);
const R = await ev(() => window.TR.ctrls.findIndex(c => c.userData.hand === 'right'));
for (const x of [-.6, .6]) { await ev(x => window.__dev.controllers.right.position.set(x, .75, -.7), x); await w(300); await ev(R => window.TR.arMarkSpot(R), R); await w(300); }
out.step = await ev(() => [window.TR.panelState().title, window.TR.panelState().btns.map(b => b.label)]);
const hand = (pos, pinch) => ev(([pos, pinch]) => { const T = window.TR, V = a => new T.THREE.Vector3(...a); window.__dev.controllers.right.position.set(...pos); T.FAKE_HANDS.list = [{ side: 'right', kind: 'hand', at: V(pos), q: new T.THREE.Quaternion(), pinch, squeeze: 0, tip: V(pos) }]; }, [pos, pinch]);
const pr = await ev(() => window.TR.OBJ.pk_printer.getWorldPosition(new window.TR.THREE.Vector3()).toArray());
out.extrasBefore = await ev(() => window.TR.AR.extras.children.length);
await hand([pr[0], pr[1] + .12, pr[2]], 1); await w(400); out.grabbed = await ev(() => !!window.TR.AR.grab);
await hand([.45, 1.0, -1.25], 1); await w(400); await hand([.45, 1.0, -1.25], 0); await w(1200);
out.printer = await ev(() => window.TR.OBJ.pk_printer.getWorldPosition(new window.TR.THREE.Vector3()).toArray().map(n => +n.toFixed(2)));
out.layout = await ev(() => window.TR.stationFromAR().items.printer);
out.extrasAfter = await ev(() => window.TR.AR.extras.children.length);
console.log(JSON.stringify(out)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
