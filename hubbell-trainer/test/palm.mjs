// Palm gestures (emulated Quest 3, tracked left hand): palm up = board to the palm; close = it stays; palm up again = back;
// back of the hand up = wristband. The ring menu's buttons, and the headset tutorial steps in the controls check.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR); await p.waitForTimeout(800);
await p.click('#vrBtn'); await p.waitForTimeout(1500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {};
/* a tracked left hand at a point in front of you; up = palm up (wrist joint turned over), fist = closed */
const hand = (pos, up, fist) => ev(([pos, up, fist]) => { const T = window.TR, V = (a) => T.rig.localToWorld(new T.THREE.Vector3(...a)), q = new T.THREE.Quaternion(); if (up) q.setFromAxisAngle(new T.THREE.Vector3(1, 0, 0), Math.PI);
  T.rig.updateMatrixWorld(true); const wq = T.rig.getWorldQuaternion(new T.THREE.Quaternion()).multiply(q); const c = window.__dev.controllers.left; c.position.set(...pos);
  T.FAKE_HANDS.list = [{ side: 'left', kind: 'hand', at: V([pos[0] + .02, pos[1], pos[2] - .06]), wrist: V(pos), q: wq, pinch: 0, squeeze: 0, fist, gun: false, tip: V([pos[0], pos[1], pos[2] - .1]) }]; }, [pos, up, fist]);
const board = () => ev(() => { const T = window.TR, b = T.panel.getWorldPosition(new T.THREE.Vector3()); return { follow: T.BOARD.follow, pinned: T.BOARD.pinned, pos: b.toArray().map(n => +n.toFixed(2)) }; });
await ev(() => window.TR.menu());
await hand([-.15, 1.0, -.35], true, false); await w(500); out.palmUp = await board();
await hand([.1, 1.2, -.45], true, false); await w(500); out.palmMoved = await board();
await hand([.1, 1.2, -.45], true, true); await w(400); out.closed = await board();
await hand([-.3, .8, -.2], false, false); await w(400); out.dropped = await board(); out.stayed = JSON.stringify(out.dropped.pos) === JSON.stringify(out.closed.pos);
await hand([-.15, 1.0, -.35], true, false); await w(500); out.backToPalm = await board();
await hand([-.05, 1.3, -.3], false, false); await w(500); out.wristband = await ev(() => window.TR.wrist.visible);
await hand([-.05, 1.3, -.3], true, false); await w(400); out.wristbandPalmUp = await ev(() => window.TR.wrist.visible);
out.ring = await ev(() => window.TR.RING.btn.map(b => b.lab()));
out.vignette = await ev(() => window.TR.COMFORT.vig);
/* the controls check's headset tutorial */
await ev(() => { const T = window.TR; T.startModule('calib'); while (!/Touch a button/.test(T.cur().title)) T.next(); T.next(); }); await w(300);
out.tut1 = await ev(() => window.TR.cur().title);
await hand([-.15, 1.0, -.35], true, false); await w(900); out.tut2 = await ev(() => window.TR.cur().title);
await hand([-.15, 1.0, -.35], true, true); await w(600); out.tut3 = await ev(() => window.TR.cur().title);
await hand([-.05, 1.3, -.3], false, false); await w(900); out.tut4 = await ev(() => window.TR.cur().title);
/* controllers: a quarter roll either way brings the board (as in Brenai); held normally it does not */
const ctl = (roll) => ev(roll => { const T = window.TR, V = a => T.rig.localToWorld(new T.THREE.Vector3(...a)), q = new T.THREE.Quaternion().setFromAxisAngle(new T.THREE.Vector3(0, 0, 1), roll); T.rig.updateMatrixWorld(true); const wq = T.rig.getWorldQuaternion(new T.THREE.Quaternion()).multiply(q);
  T.FAKE_HANDS.list = [{ side: 'left', kind: 'controller', at: V([-.15, 1.0, -.35]), q: wq, pinch: 0, squeeze: 0, tip: V([-.15, 1.0, -.45]) }]; }, roll);
await ev(() => { window.TR.menu(); });
await ctl(0); await w(1500); out.ctlHeldNormally = await ev(() => window.TR.BOARD.follow);
await ctl(Math.PI / 2); await w(1500); out.ctlRollOneWay = await ev(() => window.TR.BOARD.follow);
await ctl(0); await w(1500); out.ctlBackToNormal = await ev(() => window.TR.BOARD.follow);
await ctl(-Math.PI / 2); await w(1500); out.ctlRollOtherWay = await ev(() => window.TR.BOARD.follow);
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
