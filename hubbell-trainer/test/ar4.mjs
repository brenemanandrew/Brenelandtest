// AR table setup (emulated Quest 3): two corners or the Quest's table give the frame; the staged kit sits on the table from the
// station layout (with stands for things off the table); grab and let go anywhere and it rests there; carry to the right spot completes.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const out = {}, errs = [];
const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 30000 }); await p.waitForTimeout(800);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), title = () => ev(() => window.TR.panelState().title), r2 = v => v.map(n => +n.toFixed(2));
out.plane = await ev(() => { const T = window.TR, V = T.THREE.Vector3; const f = T.tableFromPlane({ pose: { transform: { position: { x: 0, y: .8, z: -1 }, orientation: { x: 0, y: 0, z: 0, w: 1 } } }, poly: [{ x: -.6, z: -.4 }, { x: .6, z: -.4 }, { x: .6, z: .4 }, { x: -.6, z: .4 }] }, new V(0, 1.6, 0));
  return { o: f.o.toArray().map(n => +n.toFixed(2)), x: f.x.toArray().map(n => +n.toFixed(2)), b: f.b.toArray().map(n => +n.toFixed(2)), w: +f.w.toFixed(2), d: +f.d.toFixed(2) }; });
await ev(() => window.TR.arStart('arstaged')); await w(1500);
await ev(() => window.TR.panelState().btns[0].fn()); await w(300); await ev(() => window.TR.panelState().btns[0].fn()); await w(300);
await ev(() => { const b = window.TR.panelState().btns.find(b => /real table/.test(b.label)); if (b) b.fn(); }); await w(300);
out.step1 = [await title(), await ev(() => window.TR.panelState().btns.map(b => b.label))];
const R = await ev(() => window.TR.ctrls.findIndex(c => c.userData.hand === 'right'));
const touch = async (x, y, z) => { await ev(([x, y, z]) => { window.__dev.controllers.right.position.set(x, y, z); }, [x, y, z]); await w(300); await ev(R => window.TR.arMarkSpot(R), R); await w(200); };
await touch(.6, .75, -.7);     // the RIGHT corner first: the frame must still face away from you
out.afterOne = [await title(), await ev(() => window.TR.AR.cornerMark.visible), await ev(() => window.TR.panelState().btns.map(b => b.label))];
await touch(-.6, .75, -.7);
await w(400);
out.frame = await ev(() => { const f = window.TR.AR.frame; return { o: f.o.toArray().map(n => +n.toFixed(2)), x: f.x.toArray().map(n => +n.toFixed(2)), b: f.b.toArray().map(n => +n.toFixed(2)), w: +f.w.toFixed(2) }; });
out.step2 = await title();
out.kit = await ev(() => { const T = window.TR, V = T.THREE.Vector3, P = o => o.getWorldPosition(new V()).toArray().map(n => +n.toFixed(2));
  return { scale: P(T.PK.scale), tote: P(T.PK.tote), screen: P(T.DEV.pack.mesh), box3: P(T.PK.box3), kit: T.AR.kit.size, extras: T.AR.extras.children.length, surfaces: T.AR.surfaces.length, scaleVis: T.isVisible(T.PK.scale), truck: T.isVisible(T.truck) }; });
await p.screenshot({ path: process.argv[2] || 'ar4.png' });
/* checking the layout: grab the tape with the right hand, move it, let go: it rests on the table */
const hand = (pos, pinch) => ev(([pos, pinch]) => { const T = window.TR, V = a => new T.THREE.Vector3(...a); window.__dev.controllers.right.position.set(...pos); T.FAKE_HANDS.list = [{ side: 'right', kind: 'hand', at: V(pos), q: new T.THREE.Quaternion(), pinch, squeeze: 0, tip: V(pos) }]; }, [pos, pinch]);
const tape = await ev(() => window.TR.OBJ.pk_tape.getWorldPosition(new window.TR.THREE.Vector3()).toArray());
await hand([tape[0], tape[1] + .05, tape[2]], 1); await w(300);
out.grabbed = await ev(() => !!window.TR.AR.grab);
await hand([-.3, 1.05, -.95], 1); await w(300); await hand([-.3, 1.05, -.95], 0); await w(600);
out.tapeAfter = await ev(() => window.TR.OBJ.pk_tape.getWorldPosition(new window.TR.THREE.Vector3()).toArray().map(n => +n.toFixed(2)));
out.layout = await ev(() => { const v = window.TR.stationFromAR(); return { tape: v.items.tape, scale: v.items.scale, bench: v.bench }; });
await ev(() => window.TR.FAKE_HANDS.list = []);
/* on to the pack steps: carry the box to the scale with the hand */
for (let i = 0; i < 60; i++) { const t = await title(); if (t === '4. Box on the scale') break; await ev(() => { const T = window.TR, st = T.cur(); if (st.type === 'info') T.next(); else if (st.type === 'choice') T.answer(Array.isArray(st.correct) ? st.correct[0] : st.correct); else if (st.type === 'interact') T.onInteract([].concat(st.target)[0], T.camera);
  else if (st.type === 'rf') { const d = T.DEV[st.dev]; for (const f of d.scr.fields || []) { if (f.ok) continue; const val = Array.isArray(f.expect) ? f.expect[0] : f.expect; if (f.via === 'scan') T.devScan(val); else { for (const ch of val) T.devKey(st.dev, ch); T.devKey(st.dev, 'ENT'); } if (T.cur() !== st) break; } if (T.cur() === st) { if (st.seq) st.seq.forEach(k => T.devKey(st.dev, k)); else if (st.key) T.devKey(st.dev, st.key); } } }); await w(80); }
out.atBoxStep = await title();
const palms = (l, r) => ev(([l, r]) => { const T = window.TR, V = a => new T.THREE.Vector3(...a), Q = a => new T.THREE.Quaternion().setFromAxisAngle(new T.THREE.Vector3(0, 0, 1), a);
  T.FAKE_HANDS.list = [{ side: 'left', kind: 'hand', at: V(l), wrist: V(l), q: Q(Math.PI / 2), pinch: 0, squeeze: 0, tip: V(l) }, { side: 'right', kind: 'hand', at: V(r), wrist: V(r), q: Q(-Math.PI / 2), pinch: 0, squeeze: 0, tip: V(r) }]; }, [l, r]);
const bb = () => ev(() => { const T = window.TR, b = new T.THREE.Box3().setFromObject(T.PK.box3); return [...b.getCenter(new T.THREE.Vector3()).toArray(), b.max.x - b.min.x]; });
let [bx0, by0, bz0, bw] = await bb();
await palms([bx0 - bw / 2 - .01, by0, bz0], [bx0 + bw / 2 + .01, by0, bz0]); await w(400);
out.held = await ev(() => !!window.TR.HEFT.hold);
for (let k = 1; k <= 5; k++) { const px = bx0 + (.75 - bx0) * k / 5, pz = bz0 + (-.95 - bz0) * k / 5, py = by0 + (.95 - by0) * k / 5; await palms([px - bw / 2 - .01, py, pz], [px + bw / 2 + .01, py, pz]); await w(200); }
await w(400); await palms([.75 - .7, .95, -.95], [.75 + .7, .95, -.95]); await w(800);   // let go at the table's right edge, away from the scale
out.missed = { title: await title(), held: await ev(() => !!window.TR.S.held), box: await ev(() => window.TR.PK.box3.getWorldPosition(new window.TR.THREE.Vector3()).toArray().map(n => +n.toFixed(2))) };
[bx0, by0, bz0, bw] = await bb();
await palms([bx0 - bw / 2 - .01, by0, bz0], [bx0 + bw / 2 + .01, by0, bz0]); await w(400);
const sc = await ev(() => window.TR.PK.scale.getWorldPosition(new window.TR.THREE.Vector3()).toArray());
for (let k = 1; k <= 5; k++) { const px = bx0 + (sc[0] - bx0) * k / 5, pz = bz0 + (sc[2] - bz0) * k / 5, py = by0 + (sc[1] + .13 - by0) * k / 5; await palms([px - bw / 2 - .01, py, pz], [px + bw / 2 + .01, py, pz]); await w(200); }
await w(500); await palms([sc[0] - .7, sc[1] + .13, sc[2]], [sc[0] + .7, sc[1] + .13, sc[2]]); await w(900);
out.onScale = { title: await title(), box: await ev(() => window.TR.PK.box3.getWorldPosition(new window.TR.THREE.Vector3()).toArray().map(n => +n.toFixed(2))), scale: sc.map(n => +n.toFixed(2)) };
await ev(() => window.TR.FAKE_HANDS.list = []);
await ev(() => window.TR.renderer.xr.getSession().end()); await w(800);
out.afterEnd = await ev(() => { const T = window.TR, V = T.THREE.Vector3; return { scale: T.PK.scale.getWorldPosition(new V()).toArray().map(n => +n.toFixed(2)), frame: !!T.AR.frame, extras: !!T.AR.extras, staged: T.AR.staged }; });
/* AR at a real station: corners, then marks from the layout */
await ev(() => window.TR.arStart('arpack')); await w(1500);
await ev(() => window.TR.panelState().btns[0].fn()); await w(300); await ev(() => window.TR.panelState().btns[0].fn()); await w(300);
await touch(-.6, .9, -.7); await touch(.6, .9, -.7); await w(300);
out.real = await ev(() => { const T = window.TR; return { title: T.panelState().title, btns: T.panelState().btns.map(b => b.label), spots: Object.keys(T.AR.spots).length, marks: Object.values(T.AR.marks).filter(m => m.visible).length, bench: T.AR.spots.bench.toArray().map(n => +n.toFixed(2)) }; });
await ev(() => window.TR.next()); out.realNext = await title();
await ev(() => window.TR.renderer.xr.getSession().end()); await w(500);
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
