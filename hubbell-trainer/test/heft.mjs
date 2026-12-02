// Lifting by hand (emulated Quest 3, tracked hands): a pinch does not pick up a box; two open palms on opposite sides do; it lags with
// weight; let go away from the spot and it rests there; let go over the scale and the step is done; a low lift without bending is flagged.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 30000 }); await p.waitForTimeout(800);
await p.click('#vrBtn'); await p.waitForTimeout(1500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {}, title = () => ev(() => window.TR.panelState().title);
/* two tracked hands, palms facing each other along x (left palm faces +x, right palm faces -x) */
const hands = (l, r, open = true) => ev(([l, r, open]) => { const T = window.TR, V = a => new T.THREE.Vector3(...a), Q = a => new T.THREE.Quaternion().setFromAxisAngle(new T.THREE.Vector3(0, 0, 1), a);
  T.FAKE_HANDS.list = [{ side: 'left', kind: 'hand', at: V(l), wrist: V(l), q: Q(Math.PI / 2), pinch: 0, squeeze: 0, tip: V(l) }, { side: 'right', kind: 'hand', at: V(r), wrist: V(r), q: Q(-Math.PI / 2), pinch: 0, squeeze: 0, tip: V(r) }].map(h => open ? h : { ...h, at: V([0, -9, 0]), wrist: V([0, -9, 0]) }); }, [l, r, open]);
const boxC = () => ev(() => { const T = window.TR, b = new T.THREE.Box3().setFromObject(T.PK.box3); return [...b.getCenter(new T.THREE.Vector3()).toArray(), b.max.x - b.min.x, b.min.y]; });
await ev(() => { const T = window.TR; T.FAKE_HANDS.list = []; T.startModule('pack'); while (T.cur().title !== '4. Box on the scale') { const st = T.cur(); if (st.type === 'info') T.next(); else if (st.type === 'choice') T.answer(Array.isArray(st.correct) ? st.correct[0] : st.correct); else if (st.type === 'interact') T.onInteract([].concat(st.target)[0], T.camera);
  else if (st.type === 'rf') { const d = T.DEV[st.dev]; for (const f of d.scr.fields || []) { if (f.ok) continue; const val = Array.isArray(f.expect) ? f.expect[0] : f.expect; if (f.via === 'scan') T.devScan(val); else { for (const ch of val) T.devKey(st.dev, ch); T.devKey(st.dev, 'ENT'); } if (T.cur() !== st) break; } if (T.cur() === st) { if (st.seq) st.seq.forEach(k => T.devKey(st.dev, k)); else if (st.key) T.devKey(st.dev, st.key); } } else T.next(); }
  T.placePlayer(6.4, 6.4, 0); });
out.step = await title();
let [x, y, z, wd] = await boxC();
/* a pinch on the box: not a lift */
const R = await ev(() => window.TR.ctrls.findIndex(c => c.userData.hand === 'right'));
await ev(([R, x, y, z]) => { const T = window.TR, V = (a, b, c) => new T.THREE.Vector3(a, b, c); T.FAKE_HANDS.list = [{ side: 'right', kind: 'hand', at: V(x, y, z), q: new T.THREE.Quaternion(), pinch: 1, squeeze: 0, tip: V(x, y, z) }]; }, [R, x, y, z]); await w(300); await ev(R => window.TR.selectFrom(R), R);
await w(300); out.pinch = { held: await ev(() => !!window.TR.S.held), toast: await ev(() => document.querySelector('#toast').textContent) };
/* palms flat on both sides: lifted */
await hands([x - wd / 2 - .01, y, z], [x + wd / 2 + .01, y, z]); await w(400);
out.dbg = await ev(() => { const T = window.TR, A = T.palmOf(0), B = T.palmOf(1), o = T.PK.box3; return { A: !!A, B: !!B, fa: A && T.palmFace(A, o), fb: B && T.palmFace(B, o), ok: T.holdOK(o, A, B), st: T.cur().title }; });
out.lifted = await ev(() => ({ held: !!window.TR.S.held, heft: !!window.TR.HEFT.hold, lb: window.TR.HEFT.hold && window.TR.HEFT.hold.lb }));
/* carry it toward the table at a normal pace; it trails your hands by its weight */
const tx = 4.75, tz = 5.2, ty = 1.15;
for (let k = 1; k <= 6; k++) { const px = x + (tx - x) * k / 6, pz = z + (tz - z) * k / 6, py = y + (ty - y) * k / 6; await hands([px - wd / 2 - .01, py, pz], [px + wd / 2 + .01, py, pz]); await w(120); }
out.lagRightAway = await ev(([tx, tz]) => { const b = window.TR.PK.box3.getWorldPosition(new window.TR.THREE.Vector3()); return +Math.hypot(b.x - tx, b.z - tz).toFixed(2); }, [tx, tz]);
await w(1500); out.lagAfterWait = await ev(([tx, tz]) => { const b = window.TR.PK.box3.getWorldPosition(new window.TR.THREE.Vector3()); return +Math.hypot(b.x - tx, b.z - tz).toFixed(2); }, [tx, tz]);
out.stillHeld = await ev(() => !!window.TR.HEFT.hold);
/* spread the hands away from the scale: it rests on the bench, still this step */
await hands([tx - .6, ty, tz], [tx + .6, ty, tz]); await w(800);
out.below = await ev(() => { const T = window.TR, TH = T.THREE, p = T.PK.box3.getWorldPosition(new TH.Vector3()); const rc = new TH.Raycaster(new TH.Vector3(p.x, p.y + .02, p.z), new TH.Vector3(0, -1, 0), 0, 4); return rc.intersectObjects(T.scene.children, true).filter(h => T.isVisible(h.object)).slice(0, 4).map(h => { let a = h.object, n = []; while (a && n.length < 3) { n.push(a.userData.iid || a.userData.iidOwner || a.name || a.type); a = a.parent; } return [+h.point.y.toFixed(2), n.join('<')]; }); });
out.letGo = { title: await title(), held: await ev(() => !!window.TR.S.held), bottom: (await boxC())[4] };
/* lift it again and let go over the scale */
[x, y, z, wd] = await boxC();
await hands([x - wd / 2 - .01, y, z], [x + wd / 2 + .01, y, z]); await w(400);
const sc = await ev(() => window.TR.PK.scale.getWorldPosition(new window.TR.THREE.Vector3()).toArray());
for (let k = 1; k <= 8; k++) { const px = x + (sc[0] - x) * k / 8, pz = z + (sc[2] - z) * k / 8, py = y + .1 + (1.06 - y - .1) * k / 8; await hands([px - wd / 2 - .01, py, pz], [px + wd / 2 + .01, py, pz]); await w(250); }
await w(600); out.beforeRel = await ev(() => ({ heft: !!window.TR.HEFT.hold, held: !!window.TR.S.held, d: window.TR.PK.box3.getWorldPosition(new window.TR.THREE.Vector3()).toArray().map(n => +n.toFixed(2)) })); await hands([sc[0] - .6, 1.06, sc[2]], [sc[0] + .6, 1.06, sc[2]]); await w(100); out.mid = await ev(() => ({ heft: !!window.TR.HEFT.hold, lost: window.TR.HEFT.lost })); await w(700);
out.onScale = { title: await title(), box: (await boxC()).map(n => +n.toFixed(2)), scale: sc.map(n => +n.toFixed(2)) };
/* a low lift without bending the knees: box #2 from the bottom shelf, as a test of the knee check */
out.lowLift = await ev(() => { const T = window.TR, o = T.PK.box2, before = T.S.mistakes.length; T.LIFT.stand = 1.7; const bottom = new T.THREE.Box3().setFromObject(o).min.y; window.__b = bottom; return { bottom: +bottom.toFixed(2) }; });
await ev(() => { const T = window.TR, st = T.cur(); window.__st = st; });
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
