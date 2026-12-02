// Solid things: the drawn hand stops at a printer's surface; walking into the bench holds you at its edge (leaning over it is fine);
// the wrist menu closes when you look away and lower your hand; the glass board.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const SP = process.argv[2] || '.';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 60000 }); await p.waitForTimeout(800);
await p.click('#vrBtn'); await p.waitForTimeout(2500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {};
await ev(() => { const T = window.TR; T.startModule('pack'); while (T.cur().type === 'info') T.next(); T.placePlayer(5.3, 6.6, 0); }); await w(1500);
await p.screenshot({ path: SP + '/glass-board.png' });
/* a hand pushed 5 cm into the printer's top */
const pr = await ev(() => { const b = new window.TR.THREE.Box3().setFromObject(window.TR.OBJ.pk_printer); return [(b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2]; });
await ev(pr => { const T = window.TR, V = a => new T.THREE.Vector3(...a), at = V([pr[0], pr[1] - .05, pr[2]]); T.FAKE_HANDS.list = null; window.__dev.primaryInputMode = 'hand'; }, pr); await w(1500);
await ev(pr => { const T = window.TR, V = a => new T.THREE.Vector3(...a), at = V([pr[0], pr[1] - .05, pr[2]]); T.FAKE_HANDS.list = [{ side: 'right', kind: 'hand', at, wrist: at.clone().add(V([0, 0, .08])), q: new T.THREE.Quaternion(), pinch: 0, squeeze: 0, tip: at.clone().add(V([0, 0, -.06])) }]; }, pr); await w(600);
out.handStop = await ev(() => { const T = window.TR, sk = T.xrhandsSkin.L.right, rig = T.rig.matrixWorld, d = new T.THREE.Vector3().setFromMatrixPosition(sk.root.matrix).sub(new T.THREE.Vector3().setFromMatrixPosition(rig)); return { visible: sk.root.visible, pushedUp: +d.y.toFixed(3), pushed: +d.length().toFixed(3) }; });
await ev(() => { window.TR.FAKE_HANDS.list = null; });
/* walk your body into the bench: held at its edge */
const before = await ev(() => window.TR.rig.position.toArray().map(n => +n.toFixed(2)));
await ev(() => { const T = window.TR, l = T.rig.worldToLocal(new T.THREE.Vector3(5.3, 1.6, 4.95)); window.__dev.position.set(l.x, 1.6, l.z); }); await w(1200);
out.headStop = await ev(() => { const T = window.TR, c = T.camera.getWorldPosition(new T.THREE.Vector3()), fw = T.camera.getWorldDirection(new T.THREE.Vector3()).setY(0).normalize(), body = c.clone().addScaledVector(fw, -.2); return { body: body.toArray().map(n => +n.toFixed(2)), inBench: T.hitsSolid(body.x, body.z, .05, 'walk'), rigMoved: T.rig.position.toArray().map(n => +n.toFixed(2)) }; });
out.rigBefore = before; out.dbgF = await ev(() => ({ onboard: window.TR.F.onboard, hits: window.TR.SOLIDS.filter(s => { const c = window.TR.camera.getWorldPosition(new window.TR.THREE.Vector3()); return c.x > s.minX - .3 && c.x < s.maxX + .3 && c.z > s.minZ - .3 && c.z < s.maxZ + .3; }).map(s => [s.minX, s.maxX, s.minZ, s.maxZ, s.who, !!s.off, !!s.when].join(',')) })); out.dbg2 = await ev(() => { const T = window.TR, c = T.camera.getWorldPosition(new T.THREE.Vector3()), fw = T.camera.getWorldDirection(new T.THREE.Vector3()); return { c: c.toArray().map(n => +n.toFixed(2)), fw: fw.toArray().map(n => +n.toFixed(2)) }; }); out.manual = await ev(() => { const T = window.TR, r0 = T.rig.position.clone(); T.headStop(); return { presenting: T.renderer.xr.isPresenting, ar: T.AR.on, moved: T.rig.position.clone().sub(r0).toArray().map(n => +n.toFixed(3)) }; });
/* the wrist menu: open it, look away with the hand low: it closes */
await ev(() => { window.__dev.primaryInputMode = 'controller'; window.__dev.position.set(0, 1.6, 0); window.TR.FAKE_HANDS.list = null; }); await w(1200); await ev(() => window.TR.ringOpen()); await w(300); out.ringOpen = await ev(() => window.TR.RINGref().open);
await ev(() => { window.__dev.controllers && 0; const T = window.TR; window.__dev.controllers.left.position.set(-.2, .7, -.1); }); await w(1800);
out.ringAfterAway = await ev(() => { const T = window.TR, R = T.RINGref(), V = T.THREE.Vector3, wp = T.wrist.getWorldPosition(new V()), h = T.camera.getWorldPosition(new V()); return { open: R.open, awayT: R.awayT, wristVis: T.wrist.visible, wy: +wp.y.toFixed(2), hy: +h.y.toFixed(2) }; });
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
