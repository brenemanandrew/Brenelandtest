// The layout editor: loads, selects and drags an area, adds and places pieces, saves with the PIN, the 3D picks up the saved map
// and a draft preview; the station tab moves an item and saves, and AR uses the saved station layout.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const out = {}, errs = [];
const ctx = await b.newContext({ viewport: { width: 1280, height: 780 } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
await p.addInitScript(() => { try { localStorage.setItem('arden.trainer.name', 'Jordan Mitchell'); localStorage.setItem('arden.trainer.calibDone', '1'); } catch (e) { } });
await fetch('http://localhost:8099/api/shared/floorMap', { method: 'DELETE', headers: { 'x-trainer-pin': '2468' } }); await fetch('http://localhost:8099/api/shared/station', { method: 'DELETE', headers: { 'x-trainer-pin': '2468' } });
await p.goto('http://localhost:8099/layout.html'); await p.waitForFunction(() => window.LAYOUT && window.LAYOUT.ST.map, null, { timeout: 15000 }); await p.waitForTimeout(400);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms);
out.loaded = await ev(() => { const S = window.LAYOUT.ST; return { areas: S.base.areas.length, pieces: S.map.pieces.length, tray: S.map.pieces.filter(p => p.unplaced).map(p => p.prefix), side: document.querySelector('#side h3').textContent }; });
await p.screenshot({ path: SP + '/lay-1.png' });
/* select the maintenance block by clicking it, then drag it 4 m west */
const cvBox = await p.locator('#cv').boundingBox();
const scr = (x, z) => ev(([x, z]) => window.LAYOUT.toScreen(x, z), [x, z]);
let [sx, sy] = await scr(28.2, -3.6);
await p.mouse.click(cvBox.x + sx, cvBox.y + sy); await w(150);
out.selected = await ev(() => [window.LAYOUT.ST.sel, document.querySelector('#side h3').textContent]);
await p.mouse.move(cvBox.x + sx, cvBox.y + sy); await p.mouse.down(); const [tx, ty] = await scr(24.2, -3.6); await p.mouse.move(cvBox.x + tx, cvBox.y + ty, { steps: 8 }); await p.mouse.up(); await w(150);
out.moved = await ev(() => window.LAYOUT.ST.map.areas.maint);
/* place E02 from the tray, add a rack, set it with the fields */
await p.click('text=Place lanes E02-01 to 09 (9)').catch(async () => { await ev(() => { window.LAYOUT.ST.sel = null; window.LAYOUT.side(); }); await p.click('text=Place lanes E02-01 to 09 (9)'); });
await w(100); await ev(() => window.LAYOUT.setField('x', '-22')); await ev(() => window.LAYOUT.setField('z', '10.6')); await ev(() => window.LAYOUT.setField('rot', '0'));
out.e02 = await ev(() => { const p = window.LAYOUT.ST.map.pieces.find(q => q.prefix === 'E02'); return { x: p.x, z: p.z, unplaced: p.unplaced }; });
await ev(() => { window.LAYOUT.ST.sel = null; window.LAYOUT.side(); }); await p.click('button[data-add="rack"]'); await w(100);
await ev(() => { window.LAYOUT.setField('x', '0'); window.LAYOUT.setField('z', '9.6'); window.LAYOUT.setField('w', '6'); window.LAYOUT.setField('d', '1.1'); });
out.rack = await ev(() => { const p = window.LAYOUT.ST.map.pieces.find(q => q.type === 'rack'); return [p.x, p.z, p.w, p.d]; });
/* undo, redo */
await p.click('#bUndo'); out.afterUndo = await ev(() => window.LAYOUT.ST.map.pieces.find(q => q.type === 'rack').d); await p.click('#bRedo'); out.afterRedo = await ev(() => window.LAYOUT.ST.map.pieces.find(q => q.type === 'rack').d);
/* a locked part: dragging it saves a note */
[sx, sy] = await scr(-2.6, 7.2); await p.mouse.move(cvBox.x + sx, cvBox.y + sy); await p.mouse.down(); const [ux, uy] = await scr(-2.6, 9.2); await p.mouse.move(cvBox.x + ux, cvBox.y + uy, { steps: 6 }); await p.mouse.up(); await w(150);
out.wish = await ev(() => window.LAYOUT.ST.map.wish);
await p.screenshot({ path: SP + '/lay-2.png' });
/* save with the PIN */
await p.click('#bSave'); await w(200); await p.fill('#pin', '1111'); await p.click('#pOk'); await w(300); out.badPin = await p.textContent('#perr');
await p.fill('#pin', '2468'); await p.click('#pOk'); await w(800);
out.saved = await (await fetch('http://localhost:8099/api/shared')).json().then(j => ({ by: j.floorMap && j.floorMap.by, pieces: j.floorMap && j.floorMap.value.pieces.length, maint: j.floorMap && j.floorMap.value.areas.maint }));
out.status = await p.textContent('#status');
/* station tab: move the scale 20 cm right, mark the keyboard as not here, save */
await p.click('#tStation'); await w(300); await p.screenshot({ path: SP + '/lay-st.png' });
await ev(() => { window.LAYOUT.ST.sel = { kind: 'item', id: 'scale' }; window.LAYOUT.side(); window.LAYOUT.setField('ix', '50'); window.LAYOUT.ST.sel = { kind: 'item', id: 'keyboard' }; window.LAYOUT.act('del'); });
await p.click('#bSave'); await w(800);
out.station = await (await fetch('http://localhost:8099/api/shared')).json().then(j => j.station && { scale: j.station.value.items.scale, keyboard: j.station.value.items.keyboard });
/* phone size */
const ph = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const pp = await ph.newPage(); pp.on('pageerror', e => errs.push(e.message));
await pp.goto('http://localhost:8099/layout.html'); await pp.waitForFunction(() => window.LAYOUT && window.LAYOUT.ST.map, null, { timeout: 15000 }); await pp.waitForTimeout(500); await pp.screenshot({ path: SP + '/lay-phone.png' });
out.phone = await pp.evaluate(() => ({ pieces: window.LAYOUT.ST.map.pieces.filter(p => !p.unplaced).length, w: document.querySelector('#cv').getBoundingClientRect().width }));
/* the 3D picks up the saved map */
const g = await ctx.newPage(); g.on('pageerror', e => errs.push(e.message));
await g.goto('http://localhost:8099/index.html?test'); await g.waitForFunction(() => window.TR && window.TR.PHYS.ready && window.TR.FLOOR.src === 'shared', null, { timeout: 30000 }); await g.waitForTimeout(300);
out.in3d = await g.evaluate(() => { const T = window.TR; return { src: T.FLOOR.src, e02: !!T.OBJ['bc:LANE-E02-05'], rackSolid: T.hitsSolid(0, 9.6, .2, 'walk'), maintOld: T.hitsSolid(28.2, -4, .2, 'walk'), maintNew: T.hitsSolid(24.6, -4, .2, 'walk'), target: T.FLOOR.target, station: !!T.SHARED.station, scaleX: T.STATION().items.scale.x, keyboard: T.STATION().items.keyboard }; });
/* a draft preview */
await ev(() => { window.LAYOUT.setTab('floor'); window.LAYOUT.ST.sel = null; window.LAYOUT.act('add', 'sign'); });
const [pop] = await Promise.all([ctx.waitForEvent('page'), p.click('#bPreview')]); pop.on('pageerror', e => errs.push(e.message));
await pop.waitForFunction(() => window.TR && window.TR.FLOOR && window.TR.FLOOR.src === 'draft', null, { timeout: 30000 }); out.preview = await pop.evaluate(() => ({ src: window.TR.FLOOR.src, pieces: window.TR.FLOOR.built.length }));
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
