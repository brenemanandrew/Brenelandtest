// overlap and cramp check: every pair of solids (walk footprints) that overlap, and pairs closer than a walkable gap
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 30000 });
const r = await p.evaluate((GAP) => { const T = window.TR, S = T.SOLIDS.filter(s => !s.off && (s.maxX - s.minX) < 25 && (s.maxZ - s.minZ) < 25 && (!s.when || s.when()));
  const tag = s => s.area || (s.piece ? 'piece:' + s.piece : `fixed@${((s.minX + s.maxX) / 2).toFixed(1)},${((s.minZ + s.maxZ) / 2).toFixed(1)}`);
  const ov = [], tight = [];
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const a = S[i], c = S[j]; if (tag(a) === tag(c)) continue;
    const dx = Math.max(a.minX, c.minX) - Math.min(a.maxX, c.maxX), dz = Math.max(a.minZ, c.minZ) - Math.min(a.maxZ, c.maxZ);
    if (dx < -.02 && dz < -.02) ov.push([tag(a), tag(c), +(-dx).toFixed(2), +(-dz).toFixed(2)]);
    else { const gap = Math.max(dx, dz); if (gap >= -.02 && gap < GAP && Math.min(dx, dz) < 0) tight.push([tag(a), tag(c), +gap.toFixed(2)]); } }
  return { n: S.length, ov, tight }; }, +(process.argv[2] || .8));
console.log(JSON.stringify(r)); await b.close();
