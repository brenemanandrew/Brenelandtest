// The Raymond 8510 rider pallet truck module, end to end (PC): every step, the inspection, then an autopilot drives the real controls:
// brake test, Lift and Go, out of rider parking, west along the main aisle (horn and a crawl at the crosswalk), into the receiving lane,
// forks first into the pallet, lift, back east to Stage 4, set it down, drive out, park, shut down. Reports mistakes and safety calls.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript(() => { try { localStorage.setItem('arden.trainer.name', 'Jordan Mitchell'); localStorage.setItem('arden.trainer.calibDone', '1'); } catch (e) { } });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 60000 }); await p.waitForTimeout(500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = { steps: [] };
await ev(() => { window.__fast = 3; const T = window.TR; T.startModule('r8510');
  /* the autopilot: it only moves the throttle, the steering, the lift buttons and the horn */
  const AP = window.AP = { plan: [], i: 0, hornNext: false, t0: 0 };
  const V = T.THREE.Vector3, R = T.R8;
  const inp = { s: 0, l: 0, q: 0, t: 0 };
  Object.defineProperty(inp, 'horn', { get() { step(); const h = AP.hornNext; AP.hornNext = false; return h; } });
  function step() {
    inp.t = 0; inp.s = 0; inp.l = 0; const it = AP.plan[AP.i]; if (!it) return; const nx = () => { AP.i++; AP.t0 = performance.now(); };
    if (it.act === 'brake') { inp.t = .8; if (R.v > .45) nx(); return; }
    if (it.act === 'stop') { if (R.v === 0) nx(); return; }
    if (it.act === 'horn') { AP.hornNext = true; nx(); return; }
    if (it.act === 'lift') { inp.l = 1; if (R.h >= it.h) nx(); return; }
    if (it.act === 'out') { inp.t = .6; if (T.r8Clear()) nx(); return; }
    if (it.act === 'lower') { inp.l = -1; if (R.h <= it.h) nx(); return; }
    const forks = it.mode === 'forks', ref = R.g.localToWorld(new V(0, 0, forks ? 1.45 : -1.1)), tx = it.x - ref.x, tz = it.z - ref.z, dist = Math.hypot(tx, tz);
    if (it.until === 'inserted' ? T.r8Heel() < .53 : dist < (it.tol || .5)) { nx(); return; }
    const h = R.heading, d = forks ? [Math.sin(h), Math.cos(h)] : [-Math.sin(h), -Math.cos(h)], err = Math.atan2(d[0] * tz - d[1] * tx, d[0] * tx + d[1] * tz);
    inp.s = Math.max(-1, Math.min(1, (forks ? 1 : -1) * err * 2.2)); inp.t = (forks ? -1 : 1) * (it.sp || 1) * (Math.abs(err) > .8 ? .5 : 1);
  }
  T.setInput(inp); });
const plans = {
  'Brake test': [{ act: 'brake' }, { act: 'stop' }],
  'Lift and Go': [{ act: 'lift', h: .06 }],
  'To receiving': [{ x: 20, z: 10.4 }, { x: 11, z: 10.4 }, { act: 'stop' }, { act: 'horn' }, { x: 6, z: 10.4, sp: .35 }, { x: 4, z: 10.85 }, { x: -4, z: 10.85 }, { x: -13, z: 11.3 }, { x: -16.2, z: 11.6, sp: .5 }, { x: -17.7, z: 9.9, sp: .4 }],
  'Pick up the pallet': [{ x: -17.7, z: 9.9, sp: .4 }, { x: -17.7, z: 5.0, sp: .5, tol: .3 }, { act: 'stop' }, { act: 'lower', h: .01 }, { mode: 'forks', x: -17.7, z: 11.6, tol: .25 }, { mode: 'forks', x: -17.7, z: 16.2, until: 'inserted' }, { act: 'stop' }, { act: 'lift', h: .07 }],
  'To Stage 4': [{ x: -17.7, z: 10.0, sp: .6, tol: .6 }, { x: -13, z: 10.6 }, { x: -4, z: 10.85 }, { x: 4, z: 10.85 }, { x: 6.4, z: 10.45 }, { act: 'stop' }, { act: 'horn' }, { x: 11.5, z: 10.35, sp: .35 }, { x: 13.5, z: 10.3 }, { x: 15.5, z: 10.3 }, { x: 17.5, z: 10.3 }, { x: 19.2, z: 10.3 }, { x: 21.6, z: 11.95, sp: .4, tol: .3 }, { act: 'stop' }, { act: 'lower', h: .01 }, { act: 'out' }, { act: 'stop' }],
  'Park it': [{ x: 28.7, z: 11.0, sp: .5, tol: .3 }, { act: 'stop' }, { act: 'lower', h: .01 }]
};
const t0 = Date.now(); let last = '';
while (Date.now() - t0 < 900000) {
  const st = await ev(() => { const T = window.TR, s = T.cur(); return s ? { title: s.title, type: s.type, phase: T.S.phase } : { phase: T.S.phase }; });
  if (!st.title || st.phase !== 'run') { out.end = st; break; }
  if (st.title !== last) { last = st.title; out.steps.push(st.title); if (plans[st.title]) await ev(pl => { window.AP.plan = pl; window.AP.i = 0; }, plans[st.title]); }
  if (st.type === 'info') await ev(() => window.TR.next());
  else if (st.type === 'choice') await ev(() => { const T = window.TR, s = T.cur(); T.answer(Array.isArray(s.correct) ? s.correct[0] : s.correct); });
  else if (st.type === 'interact') await ev(() => { const T = window.TR, s = T.cur(); T.onInteract([].concat(s.target)[0], T.camera); });
  else if (st.type === 'inspect') await ev(() => { const T = window.TR; for (const q of T.R8INSP) { if (T.S.inspected[q.id]) continue; T.onInteract(q.id, T.camera); const bad = T.F.defect === q.id; T.S.sub.btns[bad ? 1 : 0].fn(); if (T.cur().type !== 'inspect') break; } });
  else if (st.type === 'drive') { await w(1500); const s2 = await ev(() => { const R = window.TR.R8; return [R.pos.x, R.pos.z, R.heading, R.v, R.h, !!R.load, window.AP.i].map(n => typeof n === 'number' ? +n.toFixed(2) : n); }); if (JSON.stringify(s2) !== out.lastPos) { out.lastPos = JSON.stringify(s2); } else { out.stuck = { step: st.title, s2, hit: await ev(() => window.TR.R8.lastHit), lh: await ev(() => { const T = window.TR, R = T.R8; return [T.r8LoadHit(), [-.27, .27].map(x => [1.5, 1.0, .5].map(z => T.r8Pallet.worldToLocal(R.g.localToWorld(new T.THREE.Vector3(x, 0, z))).toArray().map(n => +n.toFixed(2))))]; }) }; break; } }
  await w(200);
}
out.mistakes = await ev(() => window.TR.S.mistakes); out.viol = await ev(() => window.TR.S.viol);
out.final = await ev(() => { const T = window.TR, R = T.R8; return { pallet: T.r8Pallet.position.toArray().map(n => +n.toFixed(2)), truck: [R.pos.x, R.pos.z].map(n => +n.toFixed(2)), power: R.power, onboard: T.F.onboard }; });
out.secs = Math.round((Date.now() - t0) / 1000);
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
