// Hands-on headset rules (emulated Quest 3): touch with a fingertip, grab with grip, no pointing with bare hands, the scanner hand scans, carry and let go.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 30000 }); await p.waitForTimeout(800);
await p.click('#vrBtn'); await p.waitForTimeout(1500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {}, title = () => ev(() => window.TR.panelState().title);
const R = await ev(() => window.TR.ctrls.findIndex(c => c.userData.hand === 'right')), L = 1 - R;
const center = id => ev(id => { const T = window.TR, o = T.OBJ[id]; return new T.THREE.Box3().setFromObject(o).getCenter(new T.THREE.Vector3()).toArray(); }, id);
const hand = (side, at, g = 0, tip) => ev(([side, at, g, tip]) => { const T = window.TR, V = a => new T.THREE.Vector3(...a); T.FAKE_HANDS.list = [{ side, kind: 'controller', at: V(at), q: new T.THREE.Quaternion(), pinch: 0, squeeze: g, tip: V(tip || at) }]; }, [side, at, g, tip]);
const noHands = () => ev(() => { window.TR.FAKE_HANDS.list = [{ side: 'left', kind: 'controller', at: new window.TR.THREE.Vector3(0, -9, 0), q: new window.TR.THREE.Quaternion(), pinch: 0, squeeze: 0, tip: new window.TR.THREE.Vector3(0, -9, 0) }]; });
const goTo = (x, z) => ev(([x, z]) => window.TR.placePlayer(x, z, window.TR.getYaw()), [x, z]);
/* 1. controls check: step 4 by touching the target, not pointing */
await noHands(); await ev(() => { const T = window.TR; T.startModule('calib'); T.placePlayer(15, 10.6, -Math.PI / 2); while (!/Touch the target/.test(T.cur().title)) T.next(); }); await w(400);
out.step4 = await title();
await ev(() => { const T = window.TR, h = T.HANDS, i = T.ctrls.findIndex(c => c.userData.hand === 'right'); /* a bare-hand trigger pull from across the room */ T.selectFrom(i); });
await w(300); out.afterBareHandPull = await title();
const tc = await center('cal_target'); await goTo(tc[0] + .7, tc[2]); await w(200);
await hand('right', [tc[0] + .02, tc[1], tc[2]], 0, [tc[0] + .005, tc[1], tc[2]]); await w(500);
out.afterTouch = await title();
/* 2. the scanner: grab it, then it scans when pointed with the trigger */
await ev(() => { const T = window.TR; while (!/Take the scanner/.test(T.cur().title)) T.next(); }); await noHands(); await w(200);
const gc = await center('cal_gun'); await goTo(gc[0], gc[2] + .6); await w(200);
await hand('right', gc, 0); await w(200);
out.touchOnlyGun = await ev(() => window.TR.S.tool);   /* touching is not enough for a tool */
await hand('right', gc, 1); await w(150); await ev(R => window.TR.selectFrom(R), R); await w(300);
out.afterGrabGun = { title: await title(), tool: await ev(() => window.TR.S.tool) };
await hand('right', gc, 0); await w(200);
/* point the right controller at the CAL-001 barcode and pull */
const bc = await center('bc:CAL-001'); await goTo(bc[0], bc[2] + 1.6); await w(300);
await ev(bc => { const T = window.TR, d = window.__dev, c = d.controllers.right; const r = T.rig; r.updateMatrixWorld(true); const loc = r.worldToLocal(new T.THREE.Vector3(...bc)); const from = new T.THREE.Vector3(c.position.x, c.position.y, c.position.z); const dir = loc.sub(from).normalize(); const q = new T.THREE.Quaternion().setFromUnitVectors(new T.THREE.Vector3(0, 0, -1), dir); c.quaternion.set(q.x, q.y, q.z, q.w); }, bc); await w(500);
out.scanStep = await title();
await ev(L => window.TR.selectFrom(L), L); await w(300); out.leftHandPointScan = await title();   /* the other hand cannot scan */
await ev(R => window.TR.selectFrom(R), R); await w(400); out.rightScan = await title();
/* 3. carry: pack step "Product in the box" */
await noHands(); await ev(() => { const T = window.TR; T.startModule('pack'); while (T.cur().type !== 'carry') T.next(); T.OBJ.pk_items.visible = true; }); await w(300);
out.carryStep = await title();
const ic = await center('pk_items'); await goTo(ic[0], ic[2] + .6); await w(200);
await hand('right', ic, 1); await w(150); await ev(R => window.TR.selectFrom(R), R); await w(300);
out.held = await ev(() => !!window.TR.S.held && window.TR.S.heldHand);
await hand('right', [ic[0], ic[1] + .3, ic[2] + .5], 0); await w(500);
out.letGoInAir = { title: await title(), held: await ev(() => !!window.TR.S.held) };
await hand('right', ic, 1); await w(150); await ev(R => window.TR.selectFrom(R), R); await w(300);
const dc = await center('box3'); await hand('right', dc, 1); await w(300); await hand('right', dc, 0); await w(500);
out.letGoAtBox = await title();
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
