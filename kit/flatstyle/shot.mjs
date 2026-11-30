// Renders screenshots of index.html headlessly. Run: node kit/flatstyle/shot.mjs [outDir]
// If the CDN is not reachable, set THREE_DIR to a local three@0.170.0 package folder (e.g. from
// `npm install three@0.170.0` somewhere outside the repo); the CDN requests are then served from it.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }
const HERE = path.dirname(fileURLToPath(import.meta.url));

export async function openPage(viewport = { width: 1400, height: 820 }, scale = 2) {
  const srv = http.createServer((q, r) => {
    const f = path.join(HERE, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
    if (!f.startsWith(HERE) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport, deviceScaleFactor: scale });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  if (process.env.THREE_DIR) {
    await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => {
      const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.170.0/', '');
      const f = path.join(process.env.THREE_DIR, rel);
      if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
      route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) });
    });
  }
  await page.goto(`http://127.0.0.1:${srv.address().port}/`);
  await page.waitForFunction(() => window.__flat && window.__flat.frames > 2, null, { timeout: 30000 });
  return { page, browser, errors, close: async () => { await browser.close(); srv.close(); } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] || HERE;
  const { page, errors, close } = await openPage();
  const snap = async (name, view, yaw, pitch = 0.06, zoom = 1, ty = null) => {
    await page.evaluate(([v, y, p, z, t]) => { window.__flat.freeze(1.2); window.__flat.setView(v, true); window.__flat.setAngle(y, p, z, t); }, [view, yaw, pitch, zoom, ty]);
    await page.waitForTimeout(400); await page.screenshot({ path: path.join(out, name) }); console.log('saved', name);
  };
  await snap('shot-front.png', 'all', 0);
  await snap('shot-angle.png', 'all', 0.62, 0.16, 1.18);
  if (process.env.ALL_SHOTS) for (const k of ['grace', 'theo', 'mia']) { await snap(`shot-${k}.png`, k, 0); await snap(`shot-${k}-side.png`, k, 1.2); await snap(`shot-${k}-face.png`, k, 0, 0.05, 0.22, 1.5); await snap(`shot-${k}-face34.png`, k, 0.7, 0.1, 0.22, 1.5); }
  if (process.env.PHONE) { await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300); await snap('shot-phone.png', 'all', 0); await snap('shot-phone-mia.png', 'mia', 0.3); }
  if (errors.length) console.log('page errors:', errors);
  await close();
}
