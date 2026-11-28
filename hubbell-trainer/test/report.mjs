import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 860 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR); await p.waitForTimeout(800);
const out = await p.evaluate(async () => {
  const T = window.TR, o = {};
  o.fullName = ['Smith', 'Dee 3 e', 'John Smith', 'María De La Cruz', 'J Smith'].map(n => n + ':' + T.fullName(n)).join(', ');
  localStorage.setItem('arden.trainer.name', 'Jordan Mitchell');
  /* a pack run with mistakes: wrong warehouse, wrong scale answer, wrong box, wrong key */
  T.startModule('pack'); T.next(); T.onInteract('pk_gun', T.camera);
  for (const ch of '0301') T.devKey('pack', ch); T.devKey('pack', 'ENT');
  let guard = 0;
  while (T.S.phase === 'run' && guard++ < 200) {
    const st = T.cur(), i = T.S.i;
    if (st.title === '1. Scale reads 2.3 kg') T.answer(1);
    if (st.title === '4. Pick the box') T.onInteract('box6', T.camera);
    if (st.title === '3. Empty the tote') T.devKey('pack', 'Ship');
    if (st.type === 'info') T.next(); else if (st.type === 'choice') T.answer(Array.isArray(st.correct) ? st.correct[0] : st.correct);
    else if (st.type === 'interact') T.onInteract(Array.isArray(st.target) ? st.target[0] : st.target, T.camera);
    else if (st.type === 'carry') { T.onInteract(Array.isArray(st.item) ? st.item[0] : st.item, T.camera); T.onInteract(st.dest, T.camera); }
    else if (st.type === 'rf') { const d = T.DEV[st.dev]; for (const f of d.scr.fields) { if (f.ok) continue; const v = Array.isArray(f.expect) ? f.expect[0] : f.expect; if (f.via === 'scan') T.onInteract('bc:' + v, T.camera, { point: T.OBJ['bc:' + v].getWorldPosition(new T.THREE.Vector3()) }); else { for (const ch of v) T.devKey(st.dev, ch); T.devKey(st.dev, 'ENT'); } if (T.cur() !== st) break; } if (T.cur() === st) { if (st.seq) st.seq.forEach(k => T.devKey(st.dev, k)); else if (st.key) T.devKey(st.dev, st.key); } }
    if (T.S.i === i && T.S.phase === 'run') return { stuck: st.title };
  }
  const r = T.S.lastRec.report;
  o.result = { pass: r.pass, score: r.score, mistakes: r.mistakes, clean: r.clean + '/' + r.steps };
  o.improve = r.improve.map(e => `[${e.severity}] #${e.step} ${e.title} x${e.count} | ${e.msgs[0]} | ${e.fix}`);
  o.strengths = r.strengths; o.next = r.nextSteps; o.areas = r.areas.map(a => `${a.area} ${a.steps}/${a.mistakes}`);
  o.panel = T.panelState().title + ' | ' + T.panelState().text.split('\n').slice(-1)[0] + ' | ' + T.panelState().btns.map(b => b.label).join(', ');
  return o;
});
console.log(JSON.stringify(out, null, 1));
await p.evaluate(() => window.TR.panelState().btns[0].fn()); await p.waitForTimeout(400);
await p.screenshot({ path: 'report1.png', fullPage: false });
await p.emulateMedia({ media: 'print' }); await p.pdf ? await p.pdf({ path: 'report.pdf', format: 'Letter', printBackground: true }) : 0; await p.emulateMedia({ media: 'screen' });
/* the report is in Records too */
await p.click('#rpClose'); await p.click('#recBtn'); await p.waitForTimeout(300);
console.log('records report buttons:', await p.$$eval('.rpBtn', x => x.length)); await p.click('.rpBtn'); await p.waitForTimeout(300);
console.log('records -> report title:', await p.textContent('#mbox .rh div div'));
/* a clean forklift-free run: induction */
console.log('clean run:', await p.evaluate(() => { const T = window.TR; document.querySelector('#rpClose').click(); T.startModule('induct'); let g = 0;
  while (T.S.phase === 'run' && g++ < 100) { const st = T.cur(); if (st.type === 'info') T.next(); else if (st.type === 'choice') T.answer(st.correct); else if (st.type === 'interact') T.onInteract(Array.isArray(st.target) ? st.target[0] : st.target, T.camera);
    else if (st.type === 'rf') { const d = T.DEV[st.dev]; for (const f of d.scr.fields) { const v = f.expect; if (f.via === 'scan') T.onInteract('bc:' + v, T.camera, { point: T.OBJ['bc:' + v].getWorldPosition(new T.THREE.Vector3()) }); else { for (const ch of v) T.devKey(st.dev, ch); T.devKey(st.dev, 'ENT'); } } if (T.cur() === st && st.key) T.devKey(st.dev, st.key); } }
  const r = T.S.lastRec.report; return JSON.stringify({ pass: r.pass, score: r.score, improve: r.improve.length, strengths: r.strengths, next: r.nextSteps[0] }); }));
/* the name box refuses a single name */
await p.evaluate(() => { localStorage.removeItem('arden.trainer.name'); window.TR.askName(); }); await p.fill('#nm', 'Mitchell'); await p.click('#nmOk');
console.log('single name:', await p.textContent('#nmErr'), '| saved:', await p.evaluate(() => localStorage.getItem('arden.trainer.name')));
await p.fill('#nm', '  Jordan   Mitchell '); await p.click('#nmOk'); console.log('full name saved as:', await p.evaluate(() => JSON.stringify(localStorage.getItem('arden.trainer.name'))));
console.log('ERRORS', JSON.stringify(errs)); await b.close();
