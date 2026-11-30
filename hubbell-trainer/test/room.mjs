// Settings: the training room hides the warehouse and keeps the pack stations; the room menu; modules run there; back to the warehouse.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript(() => { try { localStorage.setItem('arden.trainer.name', 'Jordan Mitchell'); localStorage.setItem('arden.trainer.calibDone', '1'); } catch (e) { } });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 30000 }); await p.waitForTimeout(600);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {};
out.visibleWarehouse = await ev(() => window.TR.scene.children.filter(c => c.visible).length);
await ev(() => window.TR.pickSetting()); out.picker = await ev(() => window.TR.panelState().btns.map(b => b.label));
await ev(() => window.TR.panelState().btns[1].fn()); await w(300);
out.room = await ev(() => { const T = window.TR; return { setting: T.SETTING.cur, visible: T.scene.children.filter(c => c.visible).length, pk04: T.isVisible(T.OBJ.pk_scale), tkPallet: T.isVisible(T.OBJ.tk_pallet), forklift: T.isVisible(T.truck), menu: T.panelState().btns.map(b => b.label) }; });
await ev(() => { document.querySelector('#hud').style.display = 'none'; window.TR.placePlayer(4.0, 13.2, 0.25); window.TR.setLook(0.25, -.08); }); await w(600); await p.screenshot({ path: 'room-1.png' });
await ev(() => { window.TR.placePlayer(5.3, 6.6, 0); window.TR.setLook(0, -.15); }); await w(500); await p.screenshot({ path: 'room-2.png' });
out.walls = await ev(() => ({ outEast: window.TR.hitsSolid(7.25, 8, .3, 'walk'), inside: window.TR.hitsSolid(3.5, 9.0, .3, 'walk') }));
out.runs = await ev(() => { const T = window.TR, r = []; for (const id of ['pack', 'palletbuild']) { T.startModule(id); for (let i = 0; i < 80 && T.S.phase === 'run'; i++) { const st = T.cur(); if (st.type === 'info') T.next(); else if (st.type === 'choice') T.answer(Array.isArray(st.correct) ? st.correct[0] : st.correct); else if (st.type === 'place') T.solvePlace(); else if (st.type === 'carry') { T.onInteract([].concat(st.item)[0], T.camera); T.onInteract([].concat(st.dest)[0], T.camera); } else if (st.type === 'interact') T.onInteract([].concat(st.target)[0], T.camera); else if (st.type === 'scan') T.onInteract('bc:' + st.code, T.camera); else if (st.type === 'rf') { const d = T.DEV[st.dev]; if (st.seq) st.seq.forEach(k => T.devKey(st.dev, k)); else { for (const f of d.scr.fields || []) { if (f.via === 'type') for (const ch of f.expect) T.devKey(st.dev, ch); else T.devScan(f.expect); } if (st.key) T.devKey(st.dev, st.key); } } else break; } r.push([id, T.panelState().title, T.SETTING.cur]); T.menu(); } return r; });
await ev(() => window.TR.setSetting('warehouse')); out.back = await ev(() => ({ visible: window.TR.scene.children.filter(c => c.visible).length, forklift: window.TR.isVisible(window.TR.truck) }));
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
