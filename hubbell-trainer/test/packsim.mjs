// The packing-sim look in the pack module: the sequence board ticks off, the next thing glows, the outline shows where a carried
// thing goes, the carton folds shut and gets its label, and rides the conveyor away.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1200, height: 750 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript(() => { try { localStorage.setItem('arden.trainer.name', 'Jordan Mitchell'); localStorage.setItem('arden.trainer.calibDone', '1'); } catch (e) { } });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 30000 }); await p.waitForTimeout(500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {};
await ev(() => { document.querySelector('#hud').style.display = 'none'; window.TR.startModule('pack'); });
const view = () => ev(() => { const T = window.TR; T.placePlayer(4.6, 7.25, 0); T.setLook(.18, -.28); });
const step = () => ev(() => { const T = window.TR, st = T.cur(); if (st.type === 'info') T.next(); else if (st.type === 'choice') T.answer(Array.isArray(st.correct) ? st.correct[0] : st.correct); else if (st.type === 'interact') T.onInteract([].concat(st.target)[0], T.camera);
  else if (st.type === 'carry') { T.onInteract([].concat(st.item)[0], T.camera); T.onInteract([].concat(st.dest)[0], T.camera); }
  else if (st.type === 'rf') { const d = T.DEV[st.dev]; for (const f of d.scr.fields || []) { if (f.ok) continue; const val = Array.isArray(f.expect) ? f.expect[0] : f.expect; if (f.via === 'scan') T.devScan(val); else { for (const ch of val) T.devKey(st.dev, ch); T.devKey(st.dev, 'ENT'); } if (T.cur() !== st) break; } if (T.cur() === st) { if (st.seq) st.seq.forEach(k => T.devKey(st.dev, k)); else if (st.key) T.devKey(st.dev, st.key); } } });
const until = async t => { for (let i = 0; i < 60; i++) { if ((await ev(() => window.TR.panelState().title)) === t) return true; await step(); await w(40); } return false; };
await view(); await w(600); await p.screenshot({ path: SP + '/ps-1.png' });
out.board = await ev(() => ({ visible: window.TR.CHECK.mesh.visible, items: window.TR.CHECK.list.length }));
await until('4. Pick the box'); await view(); await w(500); await p.screenshot({ path: SP + '/ps-2.png' });
out.glowAtBox = await ev(() => { const T = window.TR; return { glow: T.GLOW.shell.visible, at: T.GLOW.shell.position.toArray().map(n => +n.toFixed(2)) }; });
await until('4. Box on the scale'); await ev(() => window.TR.onInteract('box3', window.TR.camera)); await view(); await w(400); await p.screenshot({ path: SP + '/ps-3.png' });
out.ghost = await ev(() => ({ ghost: window.TR.GLOW.ghost.visible, glowOnScale: window.TR.GLOW.shell.visible }));
await ev(() => window.TR.onInteract('pk_scale', window.TR.camera));
await until('9. Shipping label on'); await w(1200); await ev(() => { const T = window.TR; T.placePlayer(5.6, 6.6, 0); T.setLook(.1, -.75); }); await w(400); await p.screenshot({ path: SP + '/ps-4.png' });
out.closed = await ev(() => window.TR.PK.box3.userData.flaps.map(f => +f.rotation[f.userData.axis].toFixed(2)));
await step(); await w(300); await p.screenshot({ path: SP + '/ps-5.png' });
await until('10. Send it'); await step(); await w(2000); await ev(() => { const T = window.TR; T.placePlayer(5.3, 6.4, 0); T.setLook(.6, -.5); }); await p.screenshot({ path: SP + '/ps-6.png' });
out.conveyed = await ev(() => ({ x: +window.TR.PK.box3.position.x.toFixed(2), vis: window.TR.PK.box3.visible }));
for (let i = 0; i < 40 && await ev(() => window.TR.S.phase === 'run'); i++) { await step(); await w(30); }
out.end = await ev(() => window.TR.panelState().title);
console.log(JSON.stringify(out)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
