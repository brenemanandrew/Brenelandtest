// Renders public/town.html (Little Shepersville from a helicopter) into public/art/town.webp for the Off Season title screen.
//   node tools/town-render.cjs <site> <cookie jar> [out png]
const { chromium } = require('playwright'); const fs = require('fs');
const [SITE, JAR, OUT = 'public/art/town.png'] = process.argv.slice(2);
const cookies = fs.readFileSync(JAR, 'utf8').split('\n').filter(l => l && (!l.startsWith('#') || l.startsWith('#HttpOnly_'))).map(l => { const f = l.replace(/^#HttpOnly_/, '').split('\t'); return { name: f[5], value: f[6], domain: new URL(SITE).hostname, path: f[2] }; });
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } }); await ctx.addCookies(cookies);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(SITE + 'town.html?still', { timeout: 120000 }); await p.waitForFunction(() => window.TOWN && window.TOWN.ready, null, { timeout: 120000 }); await p.waitForTimeout(6000);
  await p.screenshot({ path: OUT }); console.log(JSON.stringify(await p.evaluate(() => window.TOWN.labels())), JSON.stringify(errs)); await b.close(); })();
