// AR round 2 (emulated Quest 3): AR first in the menu, nothing of the building shows in AR, the staged kit lines up with the marked
// bench and spots, the board follows a closed left fist above the wrist and stays when it opens, and the training room keeps hidden things hidden.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const out = {}, errs = [];
const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 30000 }); await p.waitForTimeout(800);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), title = () => ev(() => window.TR.panelState().title);
out.menuFirst = await ev(() => window.TR.panelState().btns.slice(0, 3).map(b => b.label));
out.calibFirstScreen = await ev(() => { const T = window.TR; T.startModule('calib'); return T.panelState().btns.map(b => b.label); });
await ev(() => window.TR.menu());
/* the training room keeps warehouse things hidden after a module start */
out.room = await ev(() => { const T = window.TR; T.setSetting('room'); T.startModule('pack'); return { tkCase: T.isVisible(T.OBJ.tk_c48), calBox: T.isVisible(T.OBJ.cal_box), truck: T.isVisible(T.truck), pk04Scale: T.isVisible(T.OBJ.pk_scale) }; });
await w(400); out.roomAfterFrames = await ev(() => { const T = window.TR; return { tkCase: T.isVisible(T.OBJ.tk_c48), calBox: T.isVisible(T.OBJ.cal_box), truck: T.isVisible(T.truck), pk04Scale: T.isVisible(T.OBJ.pk_scale) }; });
await ev(() => { window.TR.menu(); });
/* staged AR */
await ev(() => window.TR.arStart('arstaged')); await w(1500);
out.briefTitle = await title();
await ev(() => window.TR.panelState().btns[0].fn()); await w(300);   // practice
await ev(() => window.TR.panelState().btns[0].fn()); await w(300);   // safety card
out.firstMark = await title();
out.hiddenInAR = await ev(() => { const T = window.TR; return { tkCase: T.isVisible(T.OBJ.tk_c48), truck: T.isVisible(T.truck), calBox: T.isVisible(T.OBJ.cal_box), pkScale: T.isVisible(T.OBJ.pk_scale), room: T.isVisible(T.SETTING.room) }; });
const R = await ev(() => window.TR.ctrls.findIndex(c => c.userData.hand === 'right'));
const markAt = async (x, y, z) => { await ev(([x, y, z]) => { const c = window.__dev.controllers.right; c.position.set(x, y, z); }, [x, y, z]); await w(350); await ev(R => window.TR.arMarkSpot(R), R); await w(250); };
await markAt(0, .9, -.6);         // bench
await markAt(0, .8, -1.1);        // totes in
await markAt(.3, .8, -1.2);       // outfeed (behind the bench)
await markAt(-.5, 1.3, -.9);      // screen
out.optional = await ev(() => window.TR.panelState().btns.map(b => b.label));
await ev(() => window.TR.panelState().btns[0].fn()); await w(200);   // skip keyboard
await markAt(.5, .95, -.7);       // scanner
for (let k = 0; k < 7; k++) { const t = await title(); if (!/Mark/.test(t)) break; await ev(() => window.TR.panelState().btns[0].fn()); await w(150); }   // skip printers and boxes
out.afterMarks = await title();
await w(500);
out.aligned = await ev(() => { const T = window.TR, V = T.THREE.Vector3; const bench = T.rig.localToWorld(T.AR.spots.bench.clone()), scale = T.OBJ.pk_scale.getWorldPosition(new V()), gun = T.OBJ.pk_gun.getWorldPosition(new V()), sGun = T.rig.localToWorld(T.AR.spots.scanner.clone()), scr = T.DEV.pack.mesh.getWorldPosition(new V()), sScr = T.rig.localToWorld(T.AR.spots.screen.clone());
  return { benchToScale: +bench.distanceTo(scale).toFixed(2), gunOnMark: +gun.distanceTo(sGun).toFixed(2), screenOnMark: +scr.distanceTo(sScr).toFixed(2), kit: T.AR.kit ? T.AR.kit.size : 0, tote: T.isVisible(T.PK.tote), tkCase: T.isVisible(T.OBJ.tk_c48), truck: T.isVisible(T.truck) }; });
await p.screenshot({ path: 'ar-staged.png' });
/* the board on the fist */
const L = 1 - R;
await ev(() => { window.TR.BOARD.follow = true; });
const fist = (g, pos) => ev(([g, pos]) => { const T = window.TR, V = a => new T.THREE.Vector3(...a); const c = window.__dev.controllers.left; c.position.set(...pos); T.FAKE_HANDS.list = [{ side: 'left', kind: 'controller', at: V(pos), q: new T.THREE.Quaternion(), pinch: 0, squeeze: g, tip: V(pos) }]; }, [g, pos]);
await fist(1, [-.2, 1.0, -.4]); await w(500);
const bp = () => ev(() => { const T = window.TR, V = T.THREE.Vector3, w = T.wrist.getWorldPosition(new V()), b = T.panel.getWorldPosition(new V()); return { above: +(b.y - w.y).toFixed(2), dxz: +Math.hypot(b.x - w.x, b.z - w.z).toFixed(2), pos: b.toArray().map(n => +n.toFixed(2)) }; });
out.fist1 = await bp();
await fist(1, [.1, 1.2, -.5]); await w(500); out.fist2 = await bp();
await fist(0, [.1, 1.2, -.5]); await w(200); await fist(0, [-.4, .9, -.3]); await w(500); out.open = await bp();
out.stayedWhenOpen = JSON.stringify(out.open.pos) === JSON.stringify(out.fist2.pos);
await ev(() => window.TR.renderer.xr.getSession().end()); await w(800);
out.afterEnd = await ev(() => { const T = window.TR; return { gunBack: T.OBJ.pk_gun.parent === T.scene || !!T.OBJ.pk_gun.parent, rigY: +T.rig.position.y.toFixed(2), arOn: T.AR.on, staged: T.AR.staged }; });
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
