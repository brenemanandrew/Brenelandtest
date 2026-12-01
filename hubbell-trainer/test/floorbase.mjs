// builds hubbell-trainer/floor-base.json for the map editor: what can move (areas, with a top-down picture of each), what is locked,
// the piece types, the default map, and a top-down picture of the fixed building (walls, columns, the training areas).
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript(() => { try { localStorage.setItem('arden.trainer.name', 'Jordan Mitchell'); localStorage.setItem('arden.trainer.calibDone', '1'); } catch (e) { } });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 30000 }); await p.waitForTimeout(800);
const out = await p.evaluate(() => {
  const T = window.TR, TH = T.THREE, r = T.renderer, S = T.scene, PX = 30, SPX = 32;
  T.applyFloor({ v: 1, areas: {}, pieces: [] });   // no pieces; areas where they were built
  if (T.FLOOR.batch) { S.remove(T.FLOOR.batch); for (const o of T.FLOOR.batched) o.visible = true; }
  S.fog = null; const bg0 = S.background; r.setPixelRatio(1);
  const vis = new Map(S.children.map(c => [c, c.visible]));
  const shot = (rect, px, show, alpha, top = 6.2) => { const [x0, x1, z0, z1] = rect, W = Math.round((x1 - x0) * px), H = Math.round((z1 - z0) * px);
    const cam = new TH.OrthographicCamera(x0, x1, -z0, -z1, .1, top + 1); cam.position.set(0, top, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
    cam.left = x0; cam.right = x1; cam.top = -z0; cam.bottom = -z1; cam.updateProjectionMatrix();
    for (const c of S.children) c.visible = show(c) && vis.get(c);
    if (alpha) { S.background = null; r.setClearColor(0x000000, 0); } else { S.background = bg0; r.setClearColor(0xd9dee2, 1); }
    r.setSize(W, H, false); r.render(S, cam); return r.domElement.toDataURL('image/webp', .8); };
  const areaGroups = new Set(T.AREA_LIST.map(A => A.g));
  const info = T.floorInfo();
  const bg = shot([-30, 30, -16, 18], PX, c => !areaGroups.has(c) && c.name !== 'floorBatch', false);
  const sprites = {};
  /* each area on its own, in a scene of its own (with the same lights and environment), so nothing else gets into its picture */
  const tmp = new TH.Scene(); tmp.environment = S.environment; for (const c of S.children) if (c.isLight) tmp.add(c.clone());
  for (const A of T.AREA_LIST) { const rc = A.rect, pad = .35, R = [rc.minX - pad, rc.maxX + pad, rc.minZ - pad, rc.maxZ + pad], par = A.g.parent || S;
    tmp.add(A.g); A.g.visible = true; const [x0, x1, z0, z1] = R, W = Math.round((x1 - x0) * SPX), H = Math.round((z1 - z0) * SPX);
    const cam = new TH.OrthographicCamera(x0, x1, -z0, -z1, .1, 9); cam.position.set(0, 8, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.left = x0; cam.right = x1; cam.top = -z0; cam.bottom = -z1; cam.updateProjectionMatrix();
    tmp.background = null; r.setClearColor(0x000000, 0); r.setSize(W, H, false); r.render(tmp, cam); sprites[A.id] = { rect: R.map(n => +n.toFixed(2)), img: r.domElement.toDataURL('image/webp', .8) }; par.add(A.g); }
  return { ...info, station: T.DEFAULT_STATION, bg: { rect: [-30, 30, -16, 18], img: bg }, sprites };
});
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log('areas', out.areas.length, 'bytes', fs.statSync(process.argv[2]).size, 'ERRORS', JSON.stringify(errs)); await b.close();
