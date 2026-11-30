// AR round 3 (emulated Quest 3): the quick virtual station (two marks / facing me), the tote outline that follows your hands,
// reading QR station labels, shared trainer notes on the board, and points.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const out = {}, errs = [];
const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready && window.TR.SHARED.loaded, null, { timeout: 30000 }); await p.waitForTimeout(800);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), title = () => ev(() => window.TR.panelState().title);
/* shared note (as a trainer would save it), shown on the board */
out.notePut = await ev(async () => (await fetch('api/shared/notes', { method: 'PUT', headers: { 'x-trainer-pin': '2468', 'Content-Type': 'application/json' }, body: JSON.stringify({ value: { 'pack:1. Open your station': 'Our station number is on the yellow sign above the screen.' } }) })).status);
await ev(() => window.TR.loadShared()); await w(300);
out.note = await ev(() => { const T = window.TR; T.startModule('pack'); while (!/Open your station/.test(T.cur().title)) T.next(); return T.panelState().text.slice(-70); });
out.points = await ev(() => { const T = window.TR; return [T.S.points, T.panelState().foot || '']; });
await ev(() => window.TR.menu());
/* QR: a label drawn in the page, read the way the camera frames are read */
out.qr = await ev(async () => { const T = window.TR;
  await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
  await new Promise((ok, no) => { if (window.jsQR) return ok(); const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
  const q = qrcode(0, 'M'); q.addData('ARDEN:screen'); q.make(); const n = q.getModuleCount(), cell = 6, W = 640, H = 480, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const x0 = 400, y0 = 150; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) { g.fillStyle = '#000'; g.fillRect(x0 + c * cell, y0 + r * cell, cell, cell); }
  T.QR.cv = cv; T.QR.det = null; const found = await T.qrFind(null, W, H); if (found[0]) { T.AR.spots = {}; T.qrPlace(found[0], W, H); }
  return { found: found.map(f => ({ text: f.text, cx: Math.round(f.cx), size: Math.round(f.size) })), placed: T.AR.spots.screen && T.AR.spots.screen.toArray().map(v => +v.toFixed(2)) }; });
let R = 1;
const markAt = async (x, y, z) => { await ev(([x, y, z]) => { const c = window.__dev.controllers.right; c.position.set(x, y, z); }, [x, y, z]); await w(350); await ev(R => window.TR.arMarkSpot(R), R); await w(300); };
/* the quick virtual station */
await ev(() => window.TR.arStart('arstaged')); await w(1500); R = await ev(() => window.TR.ctrls.findIndex(c => c.userData.hand === 'right'));
await ev(() => window.TR.panelState().btns[0].fn()); await w(300); await ev(() => window.TR.panelState().btns[0].fn()); await w(300);
out.staged1 = { title: await title(), btns: await ev(() => window.TR.panelState().btns.map(b => b.label)) };
await ev(() => window.TR.arUseTable()); await w(300); out.noTable = await title();
await markAt(0, .9, -.6);
out.staged2 = { title: await title(), btns: await ev(() => window.TR.panelState().btns.map(b => b.label)) };
await ev(() => window.TR.arFaceMe()); await w(800);
out.spotsNow = await ev(() => Object.keys(window.TR.AR.spots)); out.dbgMark = await ev(R => { const T = window.TR, st = T.cur(); let r, err; try { r = T.arMarkSpot(R); } catch (e) { err = e.message; } return { on: T.AR.on, preview: T.AR.preview, pres: T.renderer.xr.isPresenting, r, err, type: st && st.type, key: st && st.key, phase: T.S.phase, live: T.HANDS.map(h => h.live), spots: Object.keys(T.AR.spots) }; }, R); console.log('PARTIAL', JSON.stringify(out)); out.staged3 = await ev(() => { const T = window.TR, V = T.THREE.Vector3; if (!T.AR.spots.bench) return 'no bench'; const bench = T.rig.localToWorld(T.AR.spots.bench.clone()), scale = T.OBJ.pk_scale.getWorldPosition(new V()); return { title: T.panelState().title, benchToScale: +bench.distanceTo(scale).toFixed(2), kit: T.AR.kit ? T.AR.kit.size : 0 }; });
await ev(() => window.TR.renderer.xr.getSession().end()); await w(1000);
/* the real station with the tote outline */
await ev(() => window.TR.arStart('arpack')); await w(1500);
await ev(() => window.TR.panelState().btns[0].fn()); await w(300); await ev(() => window.TR.panelState().btns[0].fn()); await w(300);
await markAt(0, .9, -.6); await markAt(-.7, .85, -.5); await markAt(0, .8, -1.2); await markAt(-.4, 1.3, -.9);
for (let k = 0; k < 12 && /Mark/.test(await title()); k++) { const t = await title(); if (/scanner/.test(t)) await markAt(.4, .95, -.6); else await ev(() => window.TR.panelState().btns[0].fn()); await w(200); }
out.realAfterMarks = await title();
await ev(() => { const T = window.TR; while (T.cur() && !(T.cur().ar && T.cur().spots && T.cur().spots.includes('infeed'))) T.next(); }); await w(500);
out.toteStep = await title();
out.ghost = await ev(() => { const T = window.TR, g = T.AR.ghost; return { visible: g.visible, at: g.getWorldPosition(new T.THREE.Vector3()).toArray().map(v => +v.toFixed(2)) }; });
const hand = (pos, grip) => ev(([pos, grip]) => { const T = window.TR, V = a => T.rig.localToWorld(new T.THREE.Vector3(...a)); T.FAKE_HANDS.list = [{ side: 'right', kind: 'controller', at: V(pos), q: T.rig.getWorldQuaternion(new T.THREE.Quaternion()), pinch: 0, squeeze: grip, tip: V(pos) }]; }, [pos, grip]);
await hand([-.7, 1.0, -.5], 0); await w(300); await hand([-.7, 1.0, -.5], 1); await w(500);
out.grabbed = await ev(() => !!window.TR.AR.ghostGrab);
for (let k = 1; k <= 6; k++) { await hand([-.7 + .7 * k / 6, 1.0 + .05 * k / 6, -.5 - .1 * k / 6], 1); await w(250); }
out.ghostMoved = await ev(() => window.TR.AR.ghost.position.toArray().map(v => +v.toFixed(2)));
await hand([0, 1.05, -.6], 0); await w(600);
out.afterDrop = { title: await title(), points: await ev(() => window.TR.S.points) };
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
