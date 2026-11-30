// Board within reach (doesn't back away, fingertip poke works) and the wrist ring follows the left wrist. Emulated Quest 3.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR); await p.waitForTimeout(800);
await p.click('#vrBtn'); await p.waitForTimeout(1500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {};
await ev(() => { window.TR.startModule('pack'); window.TR.placePanelVR(true); }); await w(1200);
const board = () => ev(() => { const T = window.TR, h = T.camera.getWorldPosition(new T.THREE.Vector3()), q = T.panel.getWorldPosition(new T.THREE.Vector3()); return { dist: +Math.hypot(q.x - h.x, q.z - h.z).toFixed(2), pos: q.toArray().map(n => +n.toFixed(2)) }; });
out.start = await board();
/* reach for it: right fingertip just in front of the board's first button, head leaning in 25 cm */
const panelPt = await ev(() => { const T = window.TR, P = T.panel; P.updateMatrixWorld(true); const front = new T.THREE.Vector3(0, 0, 1).transformDirection(P.matrixWorld); const c = P.getWorldPosition(new T.THREE.Vector3()); return { c: c.toArray(), n: front.toArray() }; });
const fake = (tip, at) => ev(([tip, at]) => { const T = window.TR, V = a => new T.THREE.Vector3(...a); T.FAKE_HANDS.list = [{ side: 'right', kind: 'controller', at: V(at || tip), q: new T.THREE.Quaternion(), pinch: 0, squeeze: 0, tip: V(tip) }]; }, [tip, at]);
const P = panelPt.c, N = panelPt.n, at = d => P.map((v, i) => v + N[i] * d);
await fake(at(.1)); await w(300);
await ev(() => { const d = window.__dev, h = window.TR.camera.getWorldPosition(new window.TR.THREE.Vector3()), q = window.TR.panel.getWorldPosition(new window.TR.THREE.Vector3()), r = window.TR.rig.position; const dx = q.x - h.x, dz = q.z - h.z, L = Math.hypot(dx, dz); d.position.set(d.position.x + dx / L * .25, d.position.y, d.position.z + dz / L * .25); }); await w(900);
out.leanIn = await board();
out.stayedPut = Math.hypot(out.leanIn.pos[0] - out.start.pos[0], out.leanIn.pos[2] - out.start.pos[2]) < .02;
/* poke the board's main button: find a button rect, push the fingertip through the face there */
out.titleBefore = await ev(() => window.TR.panelState().title);
const btnPt = await ev(() => { const T = window.TR, P = T.panel, r = T.panelRects ? T.panelRects[0] : null; return r; });
const pokeAt = await ev(() => { const T = window.TR, P = T.panel, g = P.geometry.parameters, R = T.getPanelRects().find(r => r.i === 0), PW = T.PW, PH = T.PH; const lx = ((R.x + R.w / 2) / PW - .5) * g.width, ly = (.5 - (R.y + R.h / 2) / PH) * g.height; const n = new T.THREE.Vector3(0, 0, 1).transformDirection(P.matrixWorld); return { p: P.localToWorld(new T.THREE.Vector3(lx, ly, 0)).toArray(), n: n.toArray(), label: R.label || '' }; });
for (const d of [.06, .03, .01, -.01]) { await fake(pokeAt.p.map((v, i) => v + pokeAt.n[i] * d)); await w(250); }
out.titleAfterPoke = await ev(() => window.TR.panelState().title);
/* the ring rides on the left wrist */
await ev(() => window.TR.ringOpen()); await w(300);
const ring = () => ev(() => { const T = window.TR, r = T.RING.g.position, wp = T.wrist.getWorldPosition(new T.THREE.Vector3()); return { ring: r.toArray().map(n => +n.toFixed(2)), wrist: wp.toArray().map(n => +n.toFixed(2)) }; });
await ev(() => { window.TR.FAKE_HANDS.list = null; }); await w(300);
out.ring1 = await ring();
await ev(() => { const c = window.__dev.controllers.left; c.position.set(c.position.x - .3, c.position.y + .15, c.position.z - .1); }); await w(900);
out.ring2 = await ring();
const dr = out.ring2.ring.map((v, i) => v - out.ring1.ring[i]), dw = out.ring2.wrist.map((v, i) => v - out.ring1.wrist[i]);
out.ringFollowsWrist = dr.every((v, i) => Math.abs(v - dw[i]) < .03) && Math.hypot(...dw) > .2;
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
