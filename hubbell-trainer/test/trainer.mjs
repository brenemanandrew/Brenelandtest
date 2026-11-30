// Trainer tools through nginx and the shared store: PIN, room layout saved for everyone, AR station shared, everyone's records.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const crypto = require('crypto');
const BASE = process.env.BASE || 'http://127.0.0.1:8090', PW = process.env.PW || 'testpw', PIN = process.env.PIN || '2468';
const tok = crypto.createHash('sha256').update('ardenvt:' + PW).digest('hex');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const out = {}, errs = [];
const page = async () => { const ctx = await b.newContext({ viewport: { width: 1280, height: 760 } }); await ctx.addCookies([{ name: 'avt', value: tok, url: BASE }]); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('arden.trainer.name', 'Pat Trainer')); await p.goto(BASE + '/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.SHARED.loaded, null, { timeout: 30000 }); await p.waitForTimeout(500); return p; };
let p = await page(); const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms);
out.online = await ev(() => window.TR.SHARED.online); out.pieces = await ev(() => Object.keys(window.TR.ROOM_PIECES));
out.menuHasTrainer = await ev(() => window.TR.panelState().btns.some(b => b.label === 'Trainer tools'));
await ev(() => window.TR.trainerMenu()); await w(200); await p.fill('#tpin', '1111'); await p.click('#tOk'); await w(600); out.wrongPin = await ev(() => window.TR.panelState().title);
await ev(() => window.TR.trainerMenu()); await w(200); await p.fill('#tpin', PIN); await p.click('#tOk'); await w(600); out.rightPin = await ev(() => ({ title: window.TR.panelState().title, btns: window.TR.panelState().btns.map(b => b.label) }));
/* move the table with the mouse and keys, then save */
await ev(() => window.TR.roomEditStart()); await w(300);
const t0 = await ev(() => window.TR.ROOM_PIECES.table.g.position.toArray().map(n => +n.toFixed(2)));
await ev(() => { const T = window.TR; T.placePlayer(4.0, 9.8, -Math.PI / 2); const c = T.camera.getWorldPosition(new T.THREE.Vector3()), q = T.ROOM_PIECES.table.g.position; T.setLook(Math.atan2(-(q.x - c.x), -(q.z - c.z)), Math.atan2(.74 - c.y, Math.hypot(q.x - c.x, q.z - c.z))); }); await w(300);
await p.keyboard.press('KeyE'); await w(300);
out.picked = await ev(() => window.TR.ROOMED.sel && window.TR.ROOMED.sel.id);
await ev(() => { const T = window.TR, c = T.camera.getWorldPosition(new T.THREE.Vector3()); T.setLook(T.getYaw() - .5, Math.atan2(-c.y, 2.2)); }); await w(500); await p.keyboard.press('KeyR'); await w(200); await p.keyboard.press('KeyE'); await w(300); out.droppedSel = await ev(() => window.TR.ROOMED.sel);
const t1 = await ev(() => window.TR.ROOM_PIECES.table.g.position.toArray().map(n => +n.toFixed(2))); out.tableMoved = [t0, t1];
await ev(() => window.TR.panelState().btns[0].fn()); await w(800); out.savedLayout = await ev(() => !!window.TR.SHARED.roomLayout);
/* AR station: a trainer's marks (in the preview), saved for everyone */
await ev(() => { const T = window.TR, V = (x, y, z) => new T.THREE.Vector3(x, y, z); T.AR.preview = true; T.AR.spots = { bench: V(0, .9, 0), outfeed: V(0, .8, -.7), screen: V(-.5, 1.3, -.3), box3: V(.8, 1.6, -.4) }; });
await ev(() => window.TR.saveARSetup()); await w(1500); out.savedAR = await ev(() => window.TR.SHARED.arSetup);
/* a record */
await ev(() => window.TR.trainerMenu && null);
await p.context().close();
/* a new visit (another trainee) */
p = await page();
out.newVisitTable = await ev(() => window.TR.ROOM_PIECES.table.g.position.toArray().map(n => +n.toFixed(2)));
out.solidFollows = await ev(([a, b]) => ({ atNew: window.TR.hitsSolid(b[0], b[2], .2, 'walk') }), [t0, t1]);
out.solidOld = await ev(t0 => { const T = window.TR; T.setSetting('room'); return T.hitsSolid(t0[0], t0[2], .2, 'walk'); }, t0);
out.solidNew = await ev(t1 => window.TR.hitsSolid(t1[0], t1[2], .2, 'walk'), t1); out.rotation = await ev(() => +window.TR.ROOM_PIECES.table.g.rotation.y.toFixed(3));
/* the trainee marks only the bench and outfeed, turned and moved: the rest follows */
out.arFill = await ev(() => { const T = window.TR, V = (x, y, z) => new T.THREE.Vector3(x, y, z); T.AR.preview = true; T.AR.spots = { bench: V(2, .9, 1), outfeed: V(2.7, .8, 1) }; const n = T.arApplyShared ? T.arApplyShared() : null; const s = T.AR.spots.screen; return { n, screen: s && s.toArray().map(x => +x.toFixed(2)) }; });
/* records: finish a quick module, then everyone's records */
await ev(() => { const T = window.TR; T.startModule('pack'); for (let i = 0; i < 3; i++) T.next(); T.S.i = T.S.mod.steps.length - 1; T.next(); }); await w(1200);
const r = await ev(async PIN => { const x = await fetch('api/records', { headers: { 'x-trainer-pin': PIN } }); return { status: x.status, n: (await x.json()).length }; }, PIN); out.records = r;
const r2 = await ev(async () => (await fetch('api/records')).status); out.recordsNoPin = r2;
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
