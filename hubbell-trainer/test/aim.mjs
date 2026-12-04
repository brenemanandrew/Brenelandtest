// The held scanner aims down its own barrel: on tracked hands the scan ray starts at the nose and runs along the barrel;
// on controllers the barrel lies along the controller's pointing ray.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 60000 }); await p.waitForTimeout(800);
await p.click('#vrBtn'); await p.waitForTimeout(1500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {};
/* tracked right hand, tilted down and to the side, holding the scanner */
await ev(() => { const T = window.TR; T.S.phase = 'run'; T.S.toolHand = 1; T.equip('gun'); });
const res = await ev(() => { const T = window.TR, TH = T.THREE, V = a => new TH.Vector3(...a), out = {};
  const q = new TH.Quaternion().setFromEuler(new TH.Euler(-.4, .5, .2, 'YXZ')), wr = V([0, 1.2, -.3]);
  T.FAKE_HANDS.list = [{ side: 'right', kind: 'hand', at: wr.clone(), wrist: wr.clone(), q, pinch: 0, squeeze: 0, tip: wr.clone(), fist: true, gun: false, open: false }];
  return true; });
await w(600);
out.hand = await ev(() => { const T = window.TR, TH = T.THREE, i = T.S.toolHand, g = T.TOOL.gun; g.updateWorldMatrix(true, false);
  const bar = new TH.Vector3(0, 0, -1).transformDirection(g.matrixWorld), nose = g.localToWorld(new TH.Vector3(0, .01, -.13));
  T.castFrom(i); const R = T.rayRef(); return { parent: g.parent && g.parent.type, angDeg: +(R.direction.angleTo(bar) * 180 / Math.PI).toFixed(2), offAxis: +R.origin.clone().sub(nose).cross(bar).length().toFixed(4) }; });
/* controller: no hand list, the scanner sits on the grip */
await ev(() => { const T = window.TR; T.FAKE_HANDS.list = null; T.HANDS.forEach(H => H.live = false); T.attachTool(); });
await w(300);
out.ctrl = await ev(() => { const T = window.TR, TH = T.THREE, i = T.S.toolHand, g = T.TOOL.gun; T.attachTool(); g.updateWorldMatrix(true, false); T.ctrls[i].updateMatrixWorld();
  const bar = new TH.Vector3(0, 0, -1).transformDirection(g.matrixWorld), ptr = new TH.Vector3(0, 0, -1).transformDirection(T.ctrls[i].matrixWorld);
  T.castFrom(i); const R = T.rayRef(); return { parent: g.parent && g.parent.type, barVsPointerDeg: +(bar.angleTo(ptr) * 180 / Math.PI).toFixed(2), rayVsBarDeg: +(R.direction.angleTo(bar) * 180 / Math.PI).toFixed(2) }; });
out.errs = errs; console.log(JSON.stringify(out, null, 1));
const ok = out.hand.angDeg < .5 && out.hand.offAxis < .005 && out.ctrl.barVsPointerDeg < .5 && out.ctrl.rayVsBarDeg < .5 && !errs.length;
console.log(ok ? 'PASS' : 'FAIL'); await b.close(); process.exit(ok ? 0 : 1);
