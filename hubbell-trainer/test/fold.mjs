// Boxes come folded flat (Andrew, 2026-12-04): lift the flat #3 with two hands onto the scale, pull it open with both hands, tape the bottom.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const SP = process.argv[2] || '.';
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
const state = () => ev(() => { const T = window.TR, b = new T.THREE.Box3().setFromObject(T.PK.box3), s = b.getSize(new T.THREE.Vector3()); return { st: T.PK.box3.userData.state, size: s.toArray().map(n => +n.toFixed(3)), title: T.panelState().title, held: !!window.TR.S.held }; });
out.start = await state();
const scaleTop = await ev(() => { const T = window.TR, b = new T.THREE.Box3().setFromObject(T.PK.scale); return [b.getCenter(new T.THREE.Vector3()).x, b.max.y, b.getCenter(new T.THREE.Vector3()).z]; });
let [cx, cy, cz, wx, by] = await boxC(); const half = wx / 2 + .01;
await hands([cx - half, cy, cz], [cx + half, cy, cz]); await w(400); out.lifted = await state();
/* carry: up, over, down onto the scale */
const H = out.start.size[1], path = []; for (let k = 1; k <= 12; k++) path.push([cx, cy + .1 * Math.sin(k / 12 * Math.PI) + (scaleTop[1] + H / 2 + .005 - cy) * k / 12, cz + (scaleTop[2] - cz) * k / 12, cx + (scaleTop[0] - cx) * k / 12]);
for (const [x0, y, z, x] of path) { await hands([x - half, y, z], [x + half, y, z]); await w(120); }
await w(800); { const [x0, y, z, x] = path[path.length - 1]; await hands([x - .6, y, z], [x + .6, y, z]); } await w(700); out.onScale = await state();
[cx, cy, cz, wx, by] = await boxC();
await p.screenshot({ path: SP + '/fold-1.png' });
await hands([cx - wx / 2 - .01, cy, cz], [cx + wx / 2 + .01, cy, cz]); await w(500); await hands([cx - .7, cy, cz], [cx + .7, cy, cz]); await w(700); out.opened = await state(); await p.screenshot({ path: SP + '/fold-2.png' });
await ev(() => window.TR.onInteract('pk_tape', window.TR.camera)); await w(300); out.taped = await state(); await p.screenshot({ path: SP + '/fold-3.png' });
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
