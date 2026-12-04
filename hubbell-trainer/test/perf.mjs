// Draw-call probe: in VR (emulated Quest 3) and on the page, at a few spots, how many draw calls and triangles a frame costs,
// and which groups of objects cost the most draws. Usage: node test/perf.mjs [label]
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 60000 }); await p.waitForTimeout(3500);   /* the second merge pass runs 2.5 s after load */
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = { label: process.argv[2] || '' };
const SPOTS = [['pack station', 3.6, 6.4, 0], ['warehouse middle', 0, 2, Math.PI / 2], ['main aisle east', 20, 10.6, Math.PI / 2], ['receiving', -16, 11, -Math.PI / 2]];
const probe = () => ev(() => { const T = window.TR, r = T.renderer, i = r.info; T.renderer.info.autoReset = true; const s = { calls: i.render.calls, tris: i.render.triangles, programs: i.programs.length, geos: i.memory.geometries, tex: i.memory.textures };
  /* which top-level groups cost the most draws (visible meshes under each) */
  let vis = 0; const by = {}; T.scene.traverseVisible(o => { if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite)) return; vis++; let a = o; while (a.parent && a.parent !== T.scene) a = a.parent; const k = (a.name || a.type) + (a.userData && a.userData.areaId ? ':' + a.userData.areaId : ''); by[k] = (by[k] || 0) + 1; });
  s.visibleMeshes = vis; s.top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8); return s; });
for (const mode of ['page', 'vr']) {
  if (mode === 'vr') { await p.click('#vrBtn'); await w(1500); }
  out[mode] = {};
  for (const [n, x, z, ry] of SPOTS) { await ev(([x, z, ry]) => window.TR.placePlayer(x, z, ry), [x, z, ry]); await w(500); out[mode][n] = await probe(); }
}
out.errs = errs; console.log(JSON.stringify(out, null, 1)); await b.close();
