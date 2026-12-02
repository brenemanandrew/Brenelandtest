// Two fingers pointed (index and middle out): you walk the way they point; curl them and you stop; not while carrying something.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 30000 }); await p.waitForTimeout(800);
await p.click('#vrBtn'); await p.waitForTimeout(1500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {};
const pos = () => ev(() => { const c = window.TR.camera.getWorldPosition(new window.TR.THREE.Vector3()); return [+c.x.toFixed(2), +c.z.toFixed(2)]; });
const fingers = (two, dir) => ev(([two, dir]) => { const T = window.TR, V = a => new T.THREE.Vector3(...a); T.FAKE_HANDS.list = [{ side: 'right', kind: 'hand', at: V([0, 1.2, -.3]), wrist: V([0, 1.2, -.2]), q: new T.THREE.Quaternion(), pinch: 0, squeeze: 0, tip: V([0, 1.2, -.4]), two, point2: two ? V(dir).normalize() : null }]; }, [two, dir]);
await ev(() => window.TR.placePlayer(0, 10.2, 0)); await w(300);
out.start = await pos();
await fingers(true, [1, -.2, 0]); await w(1500); out.afterEast = await pos();   // point east (+x), a little down
await fingers(false); await w(300); const a = await pos(); await w(800); out.stopped = JSON.stringify(a) === JSON.stringify(await pos());
await fingers(true, [0, 0, 1]); await w(1200); out.afterSouth = await pos();
console.log(JSON.stringify(out)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
