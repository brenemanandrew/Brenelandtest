import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
const errs = [];
page.on('pageerror', e => errs.push('pageerror ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
const fs = require('fs');
await page.addInitScript({ content: fs.readFileSync('iwer.min.js','utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});' });
await page.goto('http://localhost:8099/index.html?test', { waitUntil: 'load' });
await page.waitForFunction(() => window.TR, null, { timeout: 30000 });
await page.waitForTimeout(1500);
await page.waitForSelector('#vrBtn:not([hidden])', { timeout: 5000 }); const btn = await page.$('#vrBtn'); console.log('vr button text:', await btn.textContent());
await btn.click(); await page.waitForTimeout(2000);
const r = await page.evaluate(async () => {
  const T = window.TR, d = window.__dev, out = {};
  out.presenting = T.camera.parent && document.querySelector('#hud').style.display === 'none';
  const sess = d.activeSession; out.session = !!sess;
  // aim right controller at the panel's first button, press trigger
  const ps = T.panelState(); out.title = ps.title;
  // let frames run
  await new Promise(r => setTimeout(r, 800));
  out.presenting2 = document.querySelector('#hud').style.display === 'none';
  // walk the right controller ray to the panel and press the first button (Forklift)
  const panelPos = new (T.camera.position.constructor)();
  out.panelVisible = T.truck.parent && true;
  return out;
});
console.log(JSON.stringify(r));

// aim: put controller where the head is, pointing at the panel's first button and pull trigger
const r2 = await page.evaluate(async () => {
  const T = window.TR, d = window.__dev;
  const sc = T.camera.parent.parent; // scene
  let panel = null; sc.traverse(o => { if (o.isMesh && o.geometry && o.geometry.parameters && o.geometry.parameters.width === .8 && o.material.map && o.geometry.parameters.height === .8) panel = o; });
  const res = { panelVisible: panel && panel.visible };
  if (!panel) return res;
  panel.updateMatrixWorld();
  const rows = Math.ceil(T.panelState().btns.length / 2); const btnLocal = new (T.camera.position.constructor)(-.4 + (24 + 220) / 1024 * .8, .4 - (1024 - 70 - rows * 104 + 46) / 1024 * .8, 0);
  const target = panel.localToWorld(btnLocal.clone());
  const rig = T.camera.parent;
  const tl = rig.worldToLocal(target.clone());
  const c = d.controllers.right;
  c.position.set(tl.x + .0, tl.y, tl.z + .5);
  c.quaternion.set(0, 0, 0, 1);
  await new Promise(r => setTimeout(r, 400));
  c.updateButtonValue('trigger', 1); await new Promise(r => setTimeout(r, 200)); c.updateButtonValue('trigger', 0);
  await new Promise(r => setTimeout(r, 500));
  res.after = T.panelState().title; res.phase = T.S.phase; res.mod = T.S.mod && T.S.mod.id;
  return res;
});
console.log('panel press', JSON.stringify(r2));
const r3 = await page.evaluate(async () => {
  const T = window.TR, d = window.__dev, THREE = T.THREE;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  T.startModule('flow'); T.next(); T.onInteract('mc_cradle', T.camera); T.answer(0);
  await wait(400);
  const mc = T.DEV.mc; mc.mesh.updateMatrixWorld(true);
  const out = { tool: T.S.tool, heldBy: mc.group.parent === T.ctrls[0] ? 'ctrl0' : mc.group.parent === T.ctrls[1] ? 'ctrl1' : mc.group.parent && mc.group.parent.type };
  const press = async (k) => {
    const r = mc.rects.find(q => q.k === k); const u = (r.x + r.w / 2) / mc.W, v = 1 - (r.y + r.h / 2) / mc.H;
    const pos = mc.mesh.geometry.attributes.position; const w = .09, h = .135;
    const tgtW = mc.mesh.localToWorld(new THREE.Vector3((u - .5) * w, (v - .5) * h, 0));
    const nrm = new THREE.Vector3(0, 0, 1).transformDirection(mc.mesh.matrixWorld);
    const eyeW = tgtW.clone().add(nrm.multiplyScalar(.25));
    const tgt = T.rig.worldToLocal(tgtW.clone()), eye = T.rig.worldToLocal(eyeW.clone());
    const m = new THREE.Matrix4().lookAt(eye, tgt, new THREE.Vector3(0, 1, 0)); const q = new THREE.Quaternion().setFromRotationMatrix(m);
    const left = d.controllers.left; left.position.set(eye.x, eye.y, eye.z); left.quaternion.set(q.x, q.y, q.z, q.w);
    await wait(250); left.updateButtonValue('trigger', 1); await wait(120); left.updateButtonValue('trigger', 0); await wait(250);
    mc.mesh.updateMatrixWorld(true);
  };
  for (const k of ['4', '1', '5', 'ENT']) await press(k);
  out.after = T.cur().title; out.screen = T.DEV.mc.scr.head; out.mistakes = T.S.mistakes.length;
  return out;
});
console.log('handheld keys in VR', JSON.stringify(r3));
const r4 = await page.evaluate(async () => {
  const T = window.TR, d = window.__dev, THREE = T.THREE, wait = ms => new Promise(r => setTimeout(r, ms));
  const head = () => T.camera.getWorldPosition(new THREE.Vector3());
  d.position.set(.6, 1.6, -.4); await wait(300);                       /* stand off-centre in the play space */
  T.startModule('pit'); await wait(200); T.mountTruck(); await wait(400);
  const seat = T.truck.localToWorld(new THREE.Vector3(0, .95, -.35)), h = head();
  const out = { seatErr: +Math.hypot(h.x - seat.x, h.z - seat.z).toFixed(3), eyeY: +h.y.toFixed(2) };
  T.F.onboard = false; T.startModule('pick'); await wait(200);
  const t2 = T.OBJ.thor2.parent, tp = t2.getWorldPosition(new THREE.Vector3()); T.ride(t2); await wait(300);
  const h2 = head(), tp2 = t2.getWorldPosition(new THREE.Vector3());
  out.thorHeadErr = +Math.hypot(h2.x - tp.x, h2.z - tp.z).toFixed(3); out.thorMoved = +tp.distanceTo(tp2).toFixed(3);
  out.calls = T.renderer.info.render.calls;
  return out;
});
console.log('VR offsets', JSON.stringify(r4));
const r5 = await page.evaluate(async () => {
  const T = window.TR, d = window.__dev, THREE = T.THREE, wait = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  d.position.set(0, 1.6, 0); d.quaternion.set(0, 0, 0, 1); T.S.riding = null; T.menu(); await wait(200); T.placePanelVR(true); await wait(200);
  const head = T.camera.getWorldPosition(new THREE.Vector3()), pp = T.panel.getWorldPosition(new THREE.Vector3());
  out.boardDist = +Math.hypot(pp.x - head.x, pp.z - head.z).toFixed(2);
  const gaze = T.camera.getWorldDirection(new THREE.Vector3()), to = pp.clone().sub(head); to.y = 0; to.normalize();
  out.boardAngleDeg = Math.round(Math.acos(to.dot(gaze)) * 57.3); out.boardWidth = +(0.8 * T.panel.getWorldScale(new THREE.Vector3()).x).toFixed(2);
  /* poke: push the right controller tip through the first menu button from the front, no trigger */
  T.panel.updateMatrixWorld(true);
  const rows = Math.ceil(T.panelState().btns.length / 2);
  const local = new THREE.Vector3(-.4 + (24 + 220) / 1024 * .8, .4 - (1024 - 70 - rows * 104 + 46) / 1024 * .8, 0);
  const nrm = new THREE.Vector3(0, 0, 1).transformDirection(T.panel.matrixWorld), at = T.panel.localToWorld(local.clone());
  const c = d.controllers.right, q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(at.clone().add(nrm), at, new THREE.Vector3(0, 1, 0)));
  c.quaternion.set(q.x, q.y, q.z, q.w);
  { const p0 = T.rig.worldToLocal(at.clone().add(nrm.clone().multiplyScalar(.3))); c.position.set(p0.x, p0.y, p0.z); await wait(250); }
  const RH = T.HANDS.find(H => H.info && H.info.side === 'right'), off = RH.tipW.clone().sub(RH.c.getWorldPosition(new THREE.Vector3()));   /* fingertip relative to the controller */
  out.tipOffset = +off.length().toFixed(3);
  for (const back of [.1, .07, .05, .03, .015, 0, -.015]) { const p = T.rig.worldToLocal(at.clone().add(nrm.clone().multiplyScalar(back)).sub(off)); c.position.set(p.x, p.y, p.z); await wait(140); }
  out.pokeStarted = T.S.mod && T.S.mod.id; out.phase = T.S.phase;
  /* wrist: raise the left hand in view, press Menu twice with the pointer */
  T.wrist.updateMatrixWorld(true); const l = d.controllers.left;
  l.position.set(-.12, 1.38, -.38); l.quaternion.setFromEuler ? l.quaternion.setFromEuler(new THREE.Euler(.9, 0, 0)) : (() => { const e = new THREE.Quaternion().setFromEuler(new THREE.Euler(.9, 0, 0)); l.quaternion.set(e.x, e.y, e.z, e.w); })();
  await wait(400); out.wristVisible = T.wrist.visible;
  return out;
});
console.log('board, poke, wrist', JSON.stringify(r5));
await page.exposeFunction('page_shot', () => page.screenshot({ path: 'xr5.png' }));
const r6 = await page.evaluate(async () => {
  const T = window.TR, d = window.__dev, THREE = T.THREE, wait = ms => new Promise(r => setTimeout(r, ms)), V = () => new THREE.Vector3();
  const out = {}; T.menu(); await wait(200);
  d.controllers.right.position.set(.2, 1.3, -.35); d.controllers.right.quaternion.set(0, 0, 0, 1); d.controllers.left.position.set(-.2, 1.3, -.35); d.controllers.left.quaternion.set(0, 0, 0, 1); await wait(400);
  const gripW = side => { const src = [...T.renderer.xr.getSession().inputSources].find(q => q.handedness === side); return src; };
  out.controllers = T.HANDS.map(H => ({ live: H.live, kind: H.kind, side: H.info && H.info.side, tipFromPointer: +H.tipW.distanceTo(H.c.getWorldPosition(V())).toFixed(3), wristToTip: H.info ? +H.info.wrist.distanceTo(H.info.tip).toFixed(3) : null }));
  d.controllers.right.updateButtonValue('trigger', 1); await wait(300);
  out.triggerCurlsIndex = +T.HANDS.find(H => H.info && H.info.side === 'right').info.wrist.distanceTo(T.HANDS.find(H => H.info && H.info.side === 'right').info.tip).toFixed(3);
  d.controllers.right.updateButtonValue('trigger', 0); await wait(200);
  let parts = 0; T.camera.parent.parent.traverse(o => { if (o.isMesh && o.material && o.material.type === 'ShaderMaterial' && o.visible && o.parent.visible) parts++; }); out.rimPieces = parts;
  await page_shot();
  try {
    d.primaryInputMode = 'hand'; await wait(900);
    out.handMode = T.HANDS.map(H => ({ live: H.live, kind: H.kind, wristToTip: H.info ? +H.info.wrist.distanceTo(H.info.tip).toFixed(3) : null }));
  } catch (e) { out.handMode = 'emulator: ' + e.message; }
  return out;
});
console.log('hands', JSON.stringify(r6));
await page.evaluate(async () => { window.__dev.primaryInputMode = 'controller'; await new Promise(r => setTimeout(r, 500)); });
const r7 = await page.evaluate(async () => {
  const T = window.TR, d = window.__dev, THREE = T.THREE, wait = ms => new Promise(r => setTimeout(r, ms)), V = (x, y, z) => new THREE.Vector3(x, y, z), out = {};
  T.setBusy(false); T.menu(); T.placePlayer(0, 10.4, 0); d.position.set(0, 1.6, 0); await wait(300);
  /* ring menu: open, it sits about 20 cm above the wrist; press Busy floor, then Close */
  d.controllers.left.position.set(-.15, 1.2, -.35); await wait(300); T.ringOpen(); await wait(200);
  out.ring = { open: T.RING.open, buttons: T.RING.btn.length, aboveWrist: +(T.RING.g.position.y - T.wrist.getWorldPosition(V(0, 0, 0)).y).toFixed(2) };
  T.ringPress('busy'); out.busyAfterPress = T.AMB.on; await wait(400); T.ringPress('busy'); T.ringPress('busy'); out.debounced = T.AMB.on === false; await wait(400);
  /* poke the Close button with the right fingertip */
  const cb = T.RING.btn.find(b => b.k === 'close').m; cb.updateMatrixWorld(true);
  const at = cb.getWorldPosition(V(0, 0, 0)), nrm = V(0, 0, 1).transformDirection(cb.matrixWorld), c = d.controllers.right;
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(at.clone().add(nrm), at, V(0, 1, 0))); c.quaternion.set(q.x, q.y, q.z, q.w);
  { const p0 = T.rig.worldToLocal(at.clone().add(nrm.clone().multiplyScalar(.3))); c.position.set(p0.x, p0.y, p0.z); await wait(250); }
  const RH = T.HANDS.find(H => H.info && H.info.side === 'right'), off = RH.tipW.clone().sub(RH.c.getWorldPosition(V(0, 0, 0)));
  for (const back of [.1, .07, .05, .03, .015, 0, -.015]) { const p = T.rig.worldToLocal(at.clone().add(nrm.clone().multiplyScalar(back)).sub(off)); c.position.set(p.x, p.y, p.z); await wait(140); }
  out.pokeClosedRing = !T.RING.open;
  /* hidden walk gesture: right finger gun with the thumb down, left fist, held: walk where the finger points (here: -z) */
  const hand = (side, o) => ({ side, kind: 'hand', tip: V(0, 1.2, -.4), wrist: V(0, 1.2, -.2), pinch: 0, squeeze: 0, ...o });
  const z0 = T.rig.position.z; T.FAKE_HANDS.list = [hand('right', { gun: true, thumbOn: true, point: V(0, 0, -1) }), hand('left', { fist: true })];
  await wait(150); out.gestureBeforeHold = !!T.GEST.go; await wait(2000); const dz = T.rig.position.z - z0;
  T.FAKE_HANDS.list = [hand('right', { gun: true, thumbOn: false, point: V(0, 0, -1) }), hand('left', { fist: true })]; await wait(300); const z1 = T.rig.position.z; await wait(600);
  out.gesture = { walkedM: +(-dz).toFixed(2), stopsWithoutThumb: Math.abs(T.rig.position.z - z1) < .01 };
  /* pull to move: squeeze in empty air and pull the hand 30 cm toward you: you move 30 cm the other way */
  T.PULL.on = true; d.controllers.right.quaternion.set(0, 0, 0, 1); d.controllers.right.position.set(.2, 1.2, -.5); await wait(300);
  const zr = T.rig.position.z; T.FAKE_HANDS.list = [{ side: 'right', kind: 'controller', squeeze: 1, pinch: 0, tip: V(0, 0, 0), wrist: V(0, 0, 0) }]; await wait(250);
  for (let i = 1; i <= 10; i++) { d.controllers.right.position.set(.2, 1.2, -.5 + i * .03); await wait(90); }
  await wait(200); out.pullMovedM = +(T.rig.position.z - zr).toFixed(2); T.FAKE_HANDS.list = null; T.PULL.on = false;
  return out;
});
console.log('ring, gesture, pull', JSON.stringify(r7));
const r8 = await page.evaluate(async () => {
  const T = window.TR, d = window.__dev, THREE = T.THREE, wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
  const dist = () => { const h = T.camera.getWorldPosition(new THREE.Vector3()), p = T.panel.getWorldPosition(new THREE.Vector3()); return +Math.hypot(p.x - h.x, p.z - h.z).toFixed(2); };
  T.FAKE_HANDS.list = null; T.ringClose(); T.menu(); T.placePlayer(0, 10.4, 0); d.position.set(0, 1.6, 0); d.quaternion.set(0, 0, 0, 1); await wait(300); T.placePanelVR(true); await wait(300);
  out.boardDistM = dist(); out.boardWidthM = +(0.8 * T.panel.getWorldScale(new THREE.Vector3()).x).toFixed(2);
  T.rig.position.x += 3; await wait(200); out.rightAfterMoving3m = dist(); await wait(2500); out.afterGlide = dist();          /* you move away: it follows */
  T.rig.position.z -= .8; T.rig.position.x -= .6; await wait(2500); out.afterWalkingTowardIt = dist();                              /* you walk at it: it backs off */
  T.startModule('pit'); T.next(); T.answer(1); T.onInteract('insp_forks', T.camera); await wait(300);
  out.inspectText = T.panelState().text.slice(0, 400);
  /* touch a yellow dot with the right fingertip: its card opens */
  const dot = T.TR_.insp_tires.getWorldPosition(new THREE.Vector3()); T.placePlayer(dot.x + .6, dot.z, Math.PI / 2); await wait(300);
  const c = d.controllers.right, RH = T.HANDS.find(H => H.info && H.info.side === 'right');
  c.position.set(.25, 1.0, -.2); await wait(300); const off = RH.tipW.clone().sub(RH.c.getWorldPosition(new THREE.Vector3()));
  const p = T.rig.worldToLocal(dot.clone().sub(off)); c.position.set(p.x, p.y, p.z); await wait(500);
  out.touchedDotCard = T.panelState().title;
  return out;
});
console.log('board distance, inspection', JSON.stringify(r8, null, 1));
const r9 = await page.evaluate(async () => {
  const T = window.TR, d = window.__dev, wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
  T.startModule('calib'); await wait(300); out.firstInVR = T.panelState().title;
  const y0 = T.rig.position.y; T.panelState().btns[1].fn(); await wait(200); out.seatedRaisesView = +(T.rig.position.y - y0).toFixed(2);
  out.next = T.panelState().title;
  T.rig.position.x += .05; await wait(60); T.rig.position.x += .05; await wait(60); T.rig.position.x += .05; await wait(120); out.vignetteWhileMoving = +T.vignette.material.opacity.toFixed(2);
  await wait(1500); out.vignetteAtRest = +T.vignette.material.opacity.toFixed(2);
  T.setBusy && T.COMFORT && (T.COMFORT.seatY = 0); localStorage.removeItem('arden.trainer.seatY'); T.menu();
  return out;
});
console.log('VR start routine', JSON.stringify(r9));
await page.evaluate(async () => { const T = window.TR, d = window.__dev, w = ms => new Promise(r => setTimeout(r, ms)); T.inspAnswer(T.INSP.find(q => q.id === 'insp_tires'), T.F.defect === 'insp_tires'); const dot = T.TR_.insp_forks.getWorldPosition(new T.THREE.Vector3()); T.placePlayer(dot.x - 1.2, dot.z + 2.2, -.5); d.position.set(0, 1.6, 0); d.quaternion.set(0, .2, 0, .98); d.controllers.right.position.set(.25, 1.1, -.3); d.controllers.left.position.set(-.25, .9, -.2); await w(300); T.placePanelVR(true); await w(600); });
await page.screenshot({ path: 'xr7.png' });
await page.evaluate(async () => { const T = window.TR, d = window.__dev; T.startModule('pick'); d.position.set(0, 1.6, 0); d.quaternion.set(0, 0, 0, 1); d.controllers.left.position.set(-.12, 1.25, -.38); d.controllers.right.position.set(.22, 1.2, -.3); await new Promise(r => setTimeout(r, 400)); T.ringOpen(); await new Promise(r => setTimeout(r, 400)); });
await page.screenshot({ path: 'xr6.png' }); await page.screenshot({ path: 'xr3.png' });
await page.evaluate(async () => { const d = window.__dev; d.primaryInputMode = 'controller'; await new Promise(r => setTimeout(r, 500)); }); await page.screenshot({ path: 'xr4.png' }); await page.screenshot({ path: 'xr2.png' });
await page.screenshot({ path: 'xr.png' });
console.log('ERRORS', JSON.stringify(errs.slice(0, 8)));
await browser.close();
