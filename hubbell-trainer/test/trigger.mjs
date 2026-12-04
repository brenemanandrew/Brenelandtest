// The scanner trigger (emulated Quest 3): aimed at the tote's barcode, a pull scans it into the RF field (good-read beep); aimed at
// nothing, a pull is a click and no read; with tracked hands, index out then curled while holding it pulls the trigger.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 60000 }); await p.waitForTimeout(800);
await p.click('#vrBtn'); await p.waitForTimeout(1500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {};
await ev(() => { const T = window.TR; T.FAKE_HANDS.list = null; T.startModule('pack'); while (T.cur().title !== '2. Scan the tote') { const st = T.cur(); if (st.type === 'info') T.next(); else if (st.type === 'choice') T.answer(Array.isArray(st.correct) ? st.correct[0] : st.correct); else if (st.type === 'interact') T.onInteract([].concat(st.target)[0], T.camera);
  else if (st.type === 'rf') { const d = T.DEV[st.dev]; for (const f of d.scr.fields || []) { if (f.ok) continue; const val = Array.isArray(f.expect) ? f.expect[0] : f.expect; if (f.via === 'scan') T.devScan(val); else { for (const ch of val) T.devKey(st.dev, ch); T.devKey(st.dev, 'ENT'); } if (T.cur() !== st) break; } if (T.cur() === st) { if (st.seq) st.seq.forEach(k => T.devKey(st.dev, k)); else if (st.key) T.devKey(st.dev, st.key); } } else T.next(); }
  T.placePlayer(3.6, 6.4, 0); });
out.bcAt = await ev(() => window.TR.OBJ['bc:HU8000451'].getWorldPosition(new window.TR.THREE.Vector3()).toArray().map(n => +n.toFixed(2)));
out.step = await ev(() => [window.TR.panelState().title, window.TR.S.tool]);
const R = await ev(() => window.TR.ctrls.findIndex(c => c.userData.hand === 'right'));
/* aim the right controller at a point */
const aim = (to, from = [3.65, 1.2, 6.0]) => ev(([to, from]) => { const T = window.TR, TH = T.THREE, f = T.rig.worldToLocal(new TH.Vector3(...from)), t = T.rig.worldToLocal(new TH.Vector3(...to)), m = new TH.Matrix4().lookAt(f, t, new TH.Vector3(0, 1, 0)), q = new TH.Quaternion().setFromRotationMatrix(m); const c = window.__dev.controllers.right; c.position.set(f.x, f.y, f.z); c.quaternion.set(q.x, q.y, q.z, q.w); }, [to, from]);
const bc = await ev(() => window.TR.OBJ['bc:HU8000451'].getWorldPosition(new window.TR.THREE.Vector3()).toArray());
/* 1. a pull at nothing (up at the roof) */
await aim([3.6, 6, -10]); await w(400); await ev(R => window.TR.scannerPull(R), R); await w(150);
out.nothing = await ev(() => ({ title: window.TR.panelState().title, laser: window.TR.laserLine.visible, trig: +window.TR.TOOL.trig.rotation.x.toFixed(2) }));
/* 2. a pull on the tote's barcode */
await aim(bc); await w(500); out.cast = await ev(R => { const T = window.TR, h = T.castFrom(R), c = T.ctrls[R], o = c.getWorldPosition(new T.THREE.Vector3()), d = new T.THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld); return { h: h && (h.panel ? 'panel' : h.iid), dist: h && h.dist, o: o.toArray().map(n => +n.toFixed(2)), d: d.toArray().map(n => +n.toFixed(2)), near: T.nearObj ? null : null }; }, R); await ev(R => window.TR.scannerPull(R), R); await w(300);
out.onBarcode = await ev(() => ({ title: window.TR.panelState().title, field: window.TR.DEV.pack.scr.fields[0] && window.TR.DEV.pack.scr.fields[0].val }));
/* 3. tracked hands: hold the scanner, index out, then curl it */
await ev(() => { const T = window.TR, st = T.cur(); T.answer(Array.isArray(st.correct) ? st.correct[0] : st.correct); }); await w(300);
out.step2 = await ev(() => window.TR.panelState().title);
const bc2 = await ev(() => window.TR.OBJ['bc:HU8000452'].getWorldPosition(new window.TR.THREE.Vector3()).toArray());
await aim(bc2); await w(400);
const hand = (gun, fist) => ev(([gun, fist]) => { const T = window.TR, V = (a, b, c) => new T.THREE.Vector3(a, b, c), c = T.ctrls.find(c => c.userData.hand === 'right'), at = c.getWorldPosition(new T.THREE.Vector3());
  T.FAKE_HANDS.list = [{ side: 'right', kind: 'hand', at, wrist: at, q: c.getWorldQuaternion(new T.THREE.Quaternion()), pinch: 0, squeeze: 0, tip: at, gun, fist }]; }, [gun, fist]);
out.c2 = await ev(R => { const T = window.TR, h = T.castFrom(R); return { h: h && (h.panel ? 'panel' : h.iid), vis: T.isVisible(T.OBJ['bc:HU8000452']), held: T.HANDS[R].info && T.HANDS[R].info.kind, tool: T.S.tool }; }, R);
await hand(true, false); await w(300);
/* point the hand so the held scanner's barrel lines up on the barcode (the beam now leaves the barrel) */
for (let k = 0; k < 3; k++) { await ev(R => { const T = window.TR, TH = T.THREE, e = T.FAKE_HANDS.list[0], g = T.TOOL.gun; T.attachTool(); g.updateWorldMatrix(true, false); const nose = g.localToWorld(new TH.Vector3(0, .01, -.13)), bc = T.OBJ['bc:HU8000452'].getWorldPosition(new TH.Vector3());
  const want = bc.sub(nose).normalize(), have = new TH.Vector3(0, 0, -1).transformDirection(g.matrixWorld); e.q.premultiply(new TH.Quaternion().setFromUnitVectors(have, want)); }, R); await w(100); } out.dbgH = await ev(R => { const H = window.TR.HANDS[R]; return { live: H.live, kind: H.info && H.info.kind, gun: H.info && H.info.gun, wasGun: H.wasGun }; }, R); out.beforeCurl = await ev(() => window.TR.DEV.pack.scr.fields[0].val);
await hand(false, true); await w(400);
out.afterCurl = await ev(() => ({ title: window.TR.panelState().title, field: window.TR.DEV.pack.scr.fields[0].val, ok: window.TR.DEV.pack.scr.fields[0].ok }));
console.log(JSON.stringify(out)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
