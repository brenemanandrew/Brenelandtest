// The scanner (tracked hands, emulated Quest 3): a fist around it picks it up; it sits in the palm, handle down, barrel forward;
// an open hand puts it down where it is; a fist picks it up again. A box dropped from high goes back to the start (no step).
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 60000 }); await p.waitForTimeout(800);
await p.click('#vrBtn'); await p.waitForTimeout(1500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {}, title = () => ev(() => window.TR.panelState().title);
/* right hand: palm facing left, fingers forward (wrist +Y = +x, +Z = +z) */
const rhand = (at, pose) => ev(([at, pose]) => { const T = window.TR, TH = T.THREE, V = a => new TH.Vector3(...a), m = new TH.Matrix4().makeBasis(V([0, -1, 0]), V([1, 0, 0]), V([0, 0, 1])), q = new TH.Quaternion().setFromRotationMatrix(m), wr = V(at).add(V([0, 0, .07]));
  T.FAKE_HANDS.list = [{ side: 'right', kind: 'hand', at: V(at), wrist: wr, q, pinch: 0, squeeze: 0, tip: V(at), fist: pose === 'fist', gun: pose === 'gun', open: pose === 'open' }]; }, [at, pose]);
await ev(() => { const T = window.TR; T.startModule('pack'); while (T.cur().type === 'info') T.next(); T.placePlayer(5.3, 6.6, 0); });
out.step = await title();
const g = await ev(() => window.TR.OBJ.pk_gun.getWorldPosition(new window.TR.THREE.Vector3()).toArray());
await rhand([g[0], g[1] + .02, g[2] + .03], 'open'); await w(300); await rhand([g[0], g[1] + .02, g[2] + .03], 'fist'); await w(500);
out.picked = { title: await title(), tool: await ev(() => window.TR.S.tool) };
await rhand([5.3, 1.2, 6.2], 'fist'); await w(1500); out.dbg = await ev(() => { const T = window.TR, i = T.S.toolHand, H = T.HANDS[i]; return { i, side: T.ctrls[i] && T.ctrls[i].userData.hand, kind: H && H.info && H.info.kind, wrist: H && H.info && H.info.wrist && H.info.wrist.toArray(), gunParent: T.TOOL.gun.parent && T.TOOL.gun.parent.type, gun: T.TOOL.gun.getWorldPosition(new T.THREE.Vector3()).toArray().map(n => +n.toFixed(2)) }; });
out.pose = await ev(() => { const T = window.TR, TH = T.THREE, gq = T.TOOL.gun.getWorldQuaternion(new TH.Quaternion()), d = v => new TH.Vector3(...v).applyQuaternion(gq).toArray().map(n => +n.toFixed(2)), gp = T.TOOL.gun.getWorldPosition(new TH.Vector3());
  return { handleDir: d([0, -1, 0]), barrelDir: d([0, 0, -1]), fromPalm: +gp.distanceTo(new TH.Vector3(5.3, 1.2, 6.2).add(new TH.Vector3(0, 0, -.005))).toFixed(2) }; });
await rhand([5.6, 1.05, 5.6], 'open'); await w(2500);
out.dropped = await ev(() => ({ tool: window.TR.S.tool, propVisible: window.TR.isVisible(window.TR.OBJ.pk_gun), at: window.TR.OBJ.pk_gun.getWorldPosition(new window.TR.THREE.Vector3()).toArray().map(n => +n.toFixed(2)) }));
const g2 = out.dropped.at; await rhand([g2[0], g2[1] + .03, g2[2]], 'open'); await w(300); await rhand([g2[0], g2[1] + .03, g2[2]], 'fist'); await w(500);
out.again = await ev(() => window.TR.S.tool);
/* a dropped box goes back to the start */
await ev(() => { const T = window.TR; T.FAKE_HANDS.list = null; while (T.cur().title !== '4. Box on the scale') { const st = T.cur(); if (st.type === 'info') T.next(); else if (st.type === 'choice') T.answer(Array.isArray(st.correct) ? st.correct[0] : st.correct); else if (st.type === 'interact') T.onInteract([].concat(st.target)[0], T.camera);
  else if (st.type === 'rf') { const d = T.DEV[st.dev]; for (const f of d.scr.fields || []) { if (f.ok) continue; const val = Array.isArray(f.expect) ? f.expect[0] : f.expect; if (f.via === 'scan') T.devScan(val); else { for (const ch of val) T.devKey(st.dev, ch); T.devKey(st.dev, 'ENT'); } if (T.cur() !== st) break; } if (T.cur() === st) { if (st.seq) st.seq.forEach(k => T.devKey(st.dev, k)); else if (st.key) T.devKey(st.dev, st.key); } } else T.next(); } T.placePlayer(6.4, 6.4, 0); });
const hands = (l, r) => ev(([l, r]) => { const T = window.TR, V = a => new T.THREE.Vector3(...a), Q = a => new T.THREE.Quaternion().setFromAxisAngle(new T.THREE.Vector3(0, 0, 1), a);
  T.FAKE_HANDS.list = [{ side: 'left', kind: 'hand', at: V(l), wrist: V(l), q: Q(Math.PI / 2), pinch: 0, squeeze: 0, tip: V(l) }, { side: 'right', kind: 'hand', at: V(r), wrist: V(r), q: Q(-Math.PI / 2), pinch: 0, squeeze: 0, tip: V(r) }]; }, [l, r]);
const bb = () => ev(() => { const T = window.TR, b = new T.THREE.Box3().setFromObject(T.PK.box3); return [...b.getCenter(new T.THREE.Vector3()).toArray(), b.max.x - b.min.x]; });
let [x, y, z, wd] = await bb(); const start = [x, y, z].map(n => +n.toFixed(2));
await hands([x - wd / 2 - .01, y, z], [x + wd / 2 + .01, y, z]); await w(400); out.lifted = await ev(() => !!window.TR.HEFT.hold);
const sc = await ev(() => window.TR.PK.scale.getWorldPosition(new window.TR.THREE.Vector3()).toArray());
for (let k = 1; k <= 6; k++) { const px = x + (sc[0] - x) * k / 6, pz = z + (sc[2] - z) * k / 6; await hands([px - wd / 2 - .01, 1.45, pz], [px + wd / 2 + .01, 1.45, pz]); await w(200); }
await w(500); await hands([sc[0] - .7, 1.45, sc[2]], [sc[0] + .7, 1.45, sc[2]]); await w(900);   // let go 50 cm above the scale
out.droppedBox = { title: await title(), back: (await bb()).slice(0, 3).map(n => +n.toFixed(2)), start, mistakes: await ev(() => window.TR.S.mistakes.map(m => m.msg)) };
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
