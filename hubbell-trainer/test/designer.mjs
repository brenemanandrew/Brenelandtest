// Box grip realism and designer mode (emulated Quest 3):
// a filled box held by its sides needs palms pressed in and straddling the middle (one corner does not hold); cupping under it works;
// in the AR set piece the paper machine stands on the floor, the rollers run along the back of the bench, the monitor snaps to the
// shelf arm or the desk stand, and something let go of in mid-air stays there with a stand built under it.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 680 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 60000 }); await p.waitForTimeout(800);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {}, fails = [];
const check = (name, ok, info) => { out[name] = { ok, ...(info !== undefined ? { info } : {}) }; if (!ok) fails.push(name); };
/* grips, tested straight on holdOK with palm readings around a closed #3 box */
const g = await ev(() => { const T = window.TR, TH = T.THREE, o = T.PK.box3; T.cartonState(o, 'closed'); o.userData.lb = 3.8; o.updateMatrixWorld(true);
  const bb = new TH.Box3().setFromObject(o), c = bb.getCenter(new TH.Vector3()), hs = bb.getSize(new TH.Vector3()).multiplyScalar(.5), q = o.getWorldQuaternion(new TH.Quaternion());
  const ax = new TH.Vector3(1, 0, 0).applyQuaternion(q), up = new TH.Vector3(0, 1, 0), lb = T.localBox(o), lhs = lb.getSize(new TH.Vector3()).multiplyScalar(.5);
  const at = (sx, gap, dy = 0, dz = 0) => c.clone().addScaledVector(ax, sx * (lhs.x + gap)).add(new TH.Vector3(0, dy, 0)).add(new TH.Vector3(0, 0, 1).applyQuaternion(q).multiplyScalar(dz));
  const palm = (pt, n) => ({ c: pt, n: n.clone().normalize(), ctl: false });
  const L = (gap, dy, dz) => palm(at(-1, gap, dy, dz), ax), Rr = (gap, dy, dz) => palm(at(1, gap, dy, dz), ax.clone().negate());
  const under = palm(c.clone().add(new TH.Vector3(0, -lhs.y - .02, 0)), up);
  const r = {};
  r.touchSides = T.holdOK(o, L(.03, 0, 0), Rr(.03, 0, 0));          /* palms just touching, not pressing: a filled box slips */
  r.pressSides = T.holdOK(o, L(-.03, 0, 0), Rr(-.03, 0, 0));        /* pressed in from both sides: holds */
  r.corner = T.holdOK(o, L(-.03, lhs.y * .9, lhs.z * .9), Rr(-.03, lhs.y * .9, lhs.z * .9));   /* both hands up at one corner: no */
  r.cup = T.holdOK(o, under, Rr(.03, 0, 0));                      /* one hand cupped under, the other on a side: holds */
  o.userData.lb = .9; r.lightTouch = T.holdOK(o, L(.03, 0, 0), Rr(.03, 0, 0)); o.userData.lb = 3.8;   /* an empty box: a light touch is enough */
  T.cartonState(o, 'flat'); o.userData.lb = .9; return r; });
check('grip: touching sides of a filled box does not hold', g.touchSides === false);
check('grip: pressing the sides holds', g.pressSides === true);
check('grip: one corner does not hold', g.corner === false);
check('grip: cupped under holds', g.cup === true);
check('grip: empty box, light touch holds', g.lightTouch === true);
/* the AR set piece */
await ev(() => window.TR.arStart('arstaged')); await w(1500);
await ev(() => window.TR.panelState().btns[0].fn()); await w(300); await ev(() => window.TR.panelState().btns[0].fn()); await w(800);
const L1 = await ev(() => { const T = window.TR, TH = T.THREE, f = T.AR.frame, loc = o => { const p = o.getWorldPosition(new TH.Vector3()); return T.frameLocal(f, T.rig.worldToLocal(p.clone())); };
  const dn = T.OBJ.pk_dunnage, db = new TH.Box3().setFromObject(dn), floorY = T.rig.localToWorld(new TH.Vector3(0, 0, 0)).y;
  return { d: f.d, h: f.o.y, dunBottom: +(db.min.y - floorY).toFixed(3), dunTop: +(db.max.y - floorY).toFixed(2), out: loc(T.OBJ.pk_outfeed), screen: loc(T.DEV.pack.mesh), ys: T.AR.pieceNow.sy }; });
check('paper machine stands on the floor', Math.abs(L1.dunBottom) < .02, L1.dunBottom);
check('paper machine head is up at work height', L1.dunTop > L1.h + .4 && L1.dunTop < 2.1, L1.dunTop);
check('rollers behind the bench, along its back', L1.out.z > L1.d && L1.out.z < L1.d + .35 && Math.abs(L1.out.y) < .06, L1.out);
check('monitor starts on the shelf arm', Math.abs(L1.screen.y - (L1.ys - .3)) < .03, L1.screen);
await ev(() => { const T = window.TR; T.AR.arranging = true; });
/* the monitor let go a bit below the shelf: arm; let go low over the bench: desk stand */
const monAt = y => ev(y => { const T = window.TR, f = T.AR.frame, o = T.DEV.pack.mesh, ys = T.AR.pieceNow.sy; o.position.copy(T.rig.localToWorld(T.framePt(f, { x: -.2, z: .5, y: y < 0 ? ys + y : y }))); o.updateMatrixWorld(true); return T.designerPlace(o); }, y);
const monY = () => ev(() => { const T = window.TR, f = T.AR.frame; return +T.frameLocal(f, T.rig.worldToLocal(T.DEV.pack.mesh.getWorldPosition(new T.THREE.Vector3()))).y.toFixed(3); });
const mon = { ys: L1.ys }; mon.a = await monAt(-.2); await w(500); mon.ay = await monY(); mon.d = await monAt(.15); await w(500); mon.dy = await monY(); await ev(() => window.TR.arRebuildStands());
check('monitor near the shelf snaps to the arm', mon.a === 'arm' && Math.abs(mon.ay - (mon.ys - .3)) < .01, mon);
check('monitor near the bench snaps to its stand', mon.d === 'desk' && Math.abs(mon.dy - .27) < .01, mon);
/* the printer let go in mid-air off the bench to the right: it stays, a table is built under it; the label printer let go just above the bench settles */
await w(400);
const pr = await ev(() => { const T = window.TR, TH = T.THREE, f = T.AR.frame, o = T.OBJ.pk_printer, w2 = l => T.rig.localToWorld(T.framePt(f, l));
  o.position.copy(w2({ x: 1.9, z: .3, y: .1 })); o.updateMatrixWorld(true); const r = T.designerPlace(o); T.arRebuildStands();
  const v = T.stationFromAR(); return { r, saved: v.items.printer, rest: +T.restHeight(o, o.getWorldPosition(new TH.Vector3())).toFixed(3) }; });
await w(500);
const pr2 = await ev(() => { const T = window.TR, TH = T.THREE, o = T.OBJ.pk_printer; return +T.restHeight(o, o.getWorldPosition(new TH.Vector3())).toFixed(3); });
check('printer let go in the air keeps its height', pr.r === 'stand' && Math.abs(pr.saved.y - .1) < .02, pr);
check('a stand is built under it (nothing floats)', Math.abs(pr2) < .01, pr2);
const st = await ev(() => { const T = window.TR, TH = T.THREE, f = T.AR.frame, o = T.OBJ.pk_tape, w2 = l => T.rig.localToWorld(T.framePt(f, l));
  o.position.copy(w2({ x: -.6, z: .3, y: .03 })); o.updateMatrixWorld(true); const r = T.designerPlace(o); return { r, rest: +T.restHeight(o, o.getWorldPosition(new TH.Vector3())).toFixed(3) }; });
check('something let go just above the bench settles onto it', st.r === 'settle', st);
await ev(() => { window.__dev.position.set(.6, 1.7, .9); const q = new window.TR.THREE.Quaternion().setFromAxisAngle(new window.TR.THREE.Vector3(0, 1, 0), .5); window.__dev.quaternion.set(q.x, q.y, q.z, q.w); }); await w(500);
if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/designer.png' });
console.log(JSON.stringify(out, null, 1)); console.log('FAILS', JSON.stringify(fails)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
