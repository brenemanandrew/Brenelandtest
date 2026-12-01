// Supervisor dashboard: PIN gate, the numbers, the matrix, the charts, the drill-down, the filters, CSV.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch(); const out = {}, errs = [];
for (const [scheme, file] of [['light', 'dash-light.png'], ['dark', 'dash-dark.png']]) {
  const ctx = await b.newContext({ viewport: { width: 1360, height: 1500 }, colorScheme: scheme, acceptDownloads: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8099/dashboard.html'); await p.fill('#pin', '1111'); await p.click('#go'); await p.waitForTimeout(500); out.wrong = await p.textContent('#err');
  await p.fill('#pin', '2468'); await p.click('#go'); await p.waitForSelector('#dash:not([hidden])'); await p.waitForTimeout(400);
  if (scheme === 'light') {
    out.kpis = await p.$$eval('.tile', t => t.map(x => x.innerText.replace(/\n/g, ' ')));
    out.matrixRows = await p.$$eval('#matrix tr', r => r.length - 1); out.stepBars = await p.$$eval('#steps .bar', r => r.length); out.areaBars = await p.$$eval('#areas .bar', r => r.length);
    await p.selectOption('#fDays', '7'); await p.waitForTimeout(200); out.last7 = await p.textContent('#count'); await p.selectOption('#fDays', '30');
    await p.hover('#steps .hit'); await p.waitForTimeout(200); out.tip = await p.textContent('#tip');
    await p.click('#matrix a.link'); await p.waitForTimeout(300); out.drill = (await p.textContent('#drill')).slice(0, 160);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#csv')]); out.csv = dl.suggestedFilename();
    await p.click('#drill #dClose');
  }
  await p.screenshot({ path: file, fullPage: true }); await ctx.close();
}
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
