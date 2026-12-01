// AR mode: the PC preview (mark spots by clicking, Done buttons, report) and an emulated Quest 3 passthrough session.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const out = {}, errs = [];
/* 1. PC preview */
{
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } }); p.on('pageerror', e => errs.push('pc ' + e.message));
  await p.addInitScript(() => { try { localStorage.setItem('arden.trainer.name', 'Jordan Mitchell'); localStorage.setItem('arden.trainer.calibDone', '1'); } catch (e) { } });
  await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR); await p.waitForTimeout(600);
  const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), title = () => ev(() => window.TR.panelState().title);
  out.menuHasAR = await ev(() => window.TR.panelState().btns.some(b => /AR at my real station/.test(b.label)));
  await ev(() => window.TR.panelState().btns.find(b => /AR at my real station/.test(b.label)).fn()); await w(400);
  out.preview = await ev(() => ({ preview: window.TR.AR.preview, title: window.TR.panelState().title, btns: window.TR.panelState().btns.map(b => b.label) }));
  await ev(() => window.TR.panelState().btns[0].fn()); await w(300); out.step0 = await title();
  await ev(() => window.TR.panelState().btns[0].fn()); await w(300); out.step1 = await title();
  /* mark three spots by clicking surfaces at PK04 */
  const aimAt = async (x, y, z) => ev(([x, y, z]) => { const T = window.TR, c = T.camera.getWorldPosition(new T.THREE.Vector3()); T.setLook(Math.atan2(-(x - c.x), -(z - c.z)), Math.atan2(y - c.y, Math.hypot(x - c.x, z - c.z))); }, [x, y, z]);
  const st = await ev(() => { const T = window.TR, o = T.OBJ.pk_bench || T.OBJ.bench; return null; });
  for (const x of [4.2, 6.4]) { await aimAt(x, .9, 5.72); await w(200); await p.keyboard.press('KeyE'); await w(300); }   /* the bench's front-left, then front-right corner */
  out.frame = await ev(() => { const f = window.TR.AR.frame; return f && { o: f.o.toArray().map(n => +n.toFixed(2)), x: f.x.toArray().map(n => +n.toFixed(2)), w: +f.w.toFixed(2) }; });
  out.spots = await ev(() => Object.fromEntries(Object.entries(window.TR.AR.spots).map(([k, v]) => [k, [v.x, v.y, v.z].map(n => +n.toFixed(2))])));
  out.afterMarks = await title();
  /* run the rest: answer choices right, press Done on hands-on steps */
  let doneSeen = 0, haloGreenSeen = false, steps = 0;
  for (let i = 0; i < 60; i++) {
    const s = await ev(() => { const T = window.TR, st = T.S.mod && T.S.mod.steps[T.S.i]; return { phase: T.S.phase, type: st && st.type, ar: st && st.ar, done: T.AR.done.visible }; });
    if (s.phase !== 'run') break; steps++;
    if (s.type === 'armark') { await ev(() => { const T = window.TR, st = T.cur(); if (st.opt) T.panelState().btns[0].fn(); else { T.setLook(T.getYaw(), -.4); T.arMarkSpot('desk'); } }); await w(250); continue; }
    if (s.ar) { if (s.done) doneSeen++;
      await ev(() => { const T = window.TR, q = T.AR.done.position; T.placePlayer(q.x, q.z + .6, 0); }); await w(150);
      haloGreenSeen = haloGreenSeen || await ev(() => window.TR.halo.visible && window.TR.halo.material.color.getHex() === 0x38d430);
      await ev(() => { const T = window.TR, q = T.AR.done.getWorldPosition(new T.THREE.Vector3()), c = T.camera.getWorldPosition(new T.THREE.Vector3()); T.setLook(Math.atan2(-(q.x - c.x), -(q.z - c.z)), Math.atan2(q.y - c.y, Math.hypot(q.x - c.x, q.z - c.z))); }); await w(200);
      await p.keyboard.press('KeyE'); await w(250);
    } else if (s.type === 'choice') { await ev(() => { const T = window.TR, st = T.S.mod.steps[T.S.i]; const c = Array.isArray(st.correct) ? st.correct[0] : st.correct; T.panelState().btns[c].fn(); }); await w(250); }
    else { await ev(() => window.TR.panelState().btns[0].fn()); await w(250); }
  }
  out.steps = steps; out.doneButtonsSeen = doneSeen; out.haloGreenAtSpot = haloGreenSeen;
  out.end = await ev(() => { const T = window.TR, recs = JSON.parse(localStorage.getItem('arden.trainer.records') || '[]'), r = recs[recs.length - 1]; return { phase: T.S.phase, title: T.panelState().title, mode: r && r.report && r.report.mode, module: r && r.module, areas: r && r.report && Object.keys(r.report.areas || {}) }; });
  await p.screenshot({ path: 'ar-preview.png' });
  await ev(() => window.TR.menu()); out.previewClearedOnMenu = await ev(() => !window.TR.AR.preview && !window.TR.AR.done.visible);
  await p.close();
}
/* 2. emulated Quest 3, immersive-ar */
{
  const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => errs.push('xr ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('xrc ' + m.text()); });
  await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
  await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR); await p.waitForTimeout(1200);
  const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms);
  out.arSupported = await ev(() => navigator.xr.isSessionSupported('immersive-ar'));
  await ev(() => window.TR.arStart()); await w(1500);
  out.xr = await ev(() => { const T = window.TR, s = T.renderer.xr.getSession(); return { session: !!s, mode: s && s.environmentBlendMode, arOn: T.AR.on, bgNull: T.scene.background === null, worldHidden: T.scene.children.filter(c => c.visible).length, hiddenCount: T.AR.hidden.length, title: T.panelState().title, rigAtOrigin: T.rig.position.length() < 1e-6 }; });
  /* walk through the safety card, then mark a spot with the right controller tip */
  await ev(() => window.TR.panelState().btns[0].fn()); await w(200); await ev(() => window.TR.panelState().btns[0].fn()); await w(300);
  out.xrStep = await ev(() => ({ title: window.TR.panelState().title, rig: window.TR.rig.position.toArray() }));
  await ev(() => { const d = window.__dev; d.controllers.right.position.set(.2, .95, -.5); }); await w(400);
  out.mark = await ev(() => { const T = window.TR, before = T.S.i; T.arMarkSpot(T.HANDS[1].live ? 1 : 0); return { live: T.HANDS.map(h => h.live), before, after: T.S.i, spot: T.AR.spots.bench && [T.AR.spots.bench.x, T.AR.spots.bench.y, T.AR.spots.bench.z].map(n => +n.toFixed(2)), markerVisible: T.AR.marks.bench.visible }; });
  await p.screenshot({ path: 'ar-xr.png' });
  await ev(() => window.TR.renderer.xr.getSession().end()); await w(800);
  out.afterEnd = await ev(() => { const T = window.TR; return { arOn: T.AR.on, bgBack: !!T.scene.background, visible: T.scene.children.filter(c => c.visible).length, phase: T.S.phase }; });
  await p.close();
}
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
