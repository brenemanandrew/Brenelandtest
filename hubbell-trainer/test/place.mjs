// Real physics and box placement: PC (mouse + keys) builds the 7-case pallet; emulated Quest 3 hands grip, carry, stack, two-hand team lift, throw.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const out = {}, errs = [];
const init = () => { try { localStorage.setItem('arden.trainer.name', 'Jordan Mitchell'); localStorage.setItem('arden.trainer.calibDone', '1'); } catch (e) { } };
if (process.env.SKIPPC) {} else
/* ---------- 1. PC: build the pallet with the mouse and keyboard ---------- */
{
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } }); p.on('pageerror', e => errs.push('pc ' + e.message));
  await p.addInitScript(init); await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 30000 });
  const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms);
  await ev(() => { window.TR.startModule('palletbuild'); while (window.TR.cur().type === 'info') window.TR.next(); }); await w(500);
  out.pcWorld = await ev(() => !!window.TR.PHYS.world && window.TR.PHYS.items.length);
  const look = (x, y, z) => ev(([x, y, z]) => { const T = window.TR, c = T.camera.getWorldPosition(new T.THREE.Vector3()); T.setLook(Math.atan2(-(x - c.x), -(z - c.z)), Math.atan2(y - c.y, Math.hypot(x - c.x, z - c.z))); }, [x, y, z]);
  await p.mouse.click(640, 380); await w(200);   // grab the pointer
  await p.keyboard.press('KeyC'); await w(300);   // crouch: every case here starts and ends low
  const plan = [['pb_c52', -.3, 0, -.24, 2], ['pb_c40', .3, 0, -.24, 2], ['pb_c30', -.3, 0, .24, 0], ['pb_c22', .3, 0, .24, 0], ['pb_c15', -.3, .4, -.27, 2], ['pb_c10', .3, .35, -.27, 2], ['pb_c6', -.3, .35, .27, 0]];
  out.pc = [];
  for (const [id, x, y, z, turns] of plan) {
    const c = await ev(id => { const T = window.TR, o = T.OBJ[id], q = new T.THREE.Box3().setFromObject(o).getCenter(new T.THREE.Vector3()); const spots = [[0, 1.1], [1.1, 0], [-1.1, 0], [0, -1.1], [.8, .8], [-.8, .8]]; const [dx, dz] = spots.find(([dx, dz]) => !T.hitsSolid(q.x + dx, q.z + dz, .35, 'walk') && !new T.THREE.Box3().setFromObject(T.OBJ.tk_printer).expandByScalar(.3).containsPoint(new T.THREE.Vector3(q.x + dx, .95, q.z + dz))) || spots[0]; T.placePlayer(q.x + dx, q.z + dz, 0); return [q.x, q.y, q.z]; }, id); await w(120);
    await look(c[0], c[1], c[2]); await w(150); await p.keyboard.press('KeyE'); await w(250);
    const asked = await ev(() => window.TR.panelState().title);
    if (/lb case/.test(asked)) { await ev(() => window.TR.panelState().btns[0].fn()); await w(200); }
    const lifted = await ev(() => !!window.TR.PHYS.pc); if (!lifted) out.why = (out.why || []).concat([await ev(id => { const T = window.TR, h = T.castFrom('desk'); return [id, h && h.iid, h && +h.dist.toFixed(2), T.panelState().title, T.camera.getWorldPosition(new T.THREE.Vector3()).toArray().map(n => +n.toFixed(2))]; }, id)]);
    const pal = await ev(() => { const P = window.TR.OBJ.tk_pallet.position; window.TR.placePlayer(P.x, P.z + 1.5, 0); return [P.x, P.z]; }); await w(120);
    await look(pal[0] + x, .13 + y, pal[1] + z); await w(200);
    for (let k = 0; k < 4; k++) { const ok = await ev(want => { const T = window.TR, a = ((T.getYaw() + T.PHYS.pc.turn - want) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); return a < .3 || a > 2 * Math.PI - .3; }, turns * Math.PI / 2); if (ok) break; await p.keyboard.press('KeyR'); await w(80); }   /* turn until the label faces out */
    await w(1800); await p.keyboard.press('KeyE'); await w(900);
    out.pc.push({ id, asked: /lb case/.test(asked) ? asked : '', lifted, at: await ev(id => { const o = window.TR.OBJ[id], P = window.TR.OBJ.tk_pallet.position; return [o.position.x - P.x, o.position.y, o.position.z - P.z].map(n => +n.toFixed(2)); }, id) });
  }
  out.pcResult = await ev(() => { const T = window.TR, r = T.placeResult(T.cur()); return { ok: r.ok, settled: r.settled, list: r.list.map(x => x.msg) }; });
  await p.screenshot({ path: 'place-pc.png' });
  await ev(() => window.TR.placeCheck()); await w(300);
  out.pcAfterCheck = await ev(() => ({ title: window.TR.panelState().title, mistakes: window.TR.S.mistakes.map(m => m.msg), viol: window.TR.S.viol.length }));
  await p.close();
}
/* ---------- 2. emulated Quest 3: real hands ---------- */
{
  const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => errs.push('xr ' + e.message));
  await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});' });
  await p.addInitScript(init);
  await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 30000 }); await p.waitForTimeout(800);
  await p.click('#vrBtn'); await p.waitForTimeout(1500);
  const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms);
  await ev(() => { const T = window.TR; T.startModule('palletbuild'); T.next(); }); await w(600);
  const head = y => ev(y => { const d = window.__dev; d.position.set(d.position.x, y, d.position.z); }, y);
  await head(1.65); await w(900); out.learnedStand = await ev(() => +window.TR.LIFT.stand.toFixed(2)); await head(1.05); await w(300);   /* stand, then squat */
  /* fake hands: world positions; grip = squeeze */
  const hands = (L, Rr) => ev(([L, Rr]) => { const T = window.TR, V = (a) => new T.THREE.Vector3(...a), q = new T.THREE.Quaternion();
    T.FAKE_HANDS.list = [L && { side: 'left', kind: 'controller', at: V(L.at), q, pinch: 0, squeeze: L.g ? 1 : 0, tip: V(L.at) }, Rr && { side: 'right', kind: 'controller', at: V(Rr.at), q, pinch: 0, squeeze: Rr.g ? 1 : 0, tip: V(Rr.at) }].filter(Boolean); }, [L, Rr]);
  const topOf = id => ev(id => { const T = window.TR, o = T.OBJ[id], bb = new T.THREE.Box3().setFromObject(o); return [(bb.min.x + bb.max.x) / 2, bb.max.y, (bb.min.z + bb.max.z) / 2, bb.max.x - bb.min.x]; }, id);
  const pal = await ev(() => window.TR.OBJ.tk_pallet.position.toArray());
  const move = async (side, from, to, g, n = 20, ms = 60, other = null) => { for (let k = 1; k <= n; k++) { const t = k / n, at = from.map((v, i) => v + (to[i] - v) * t); const H = { at, g }; await (side === 'right' ? hands(other, H) : hands(H, other)); await w(ms); } };
  const state = id => ev(id => { const T = window.TR, it = T.PHYS.items.find(i => i.id === id), o = T.OBJ[id], P = T.OBJ.tk_pallet.position; return { held: !!(it && it.held), hands: it && it.held ? it.held.hands.length : 0, rel: [o.position.x - P.x, o.position.y, o.position.z - P.z].map(n => +n.toFixed(2)) }; }, id);
  /* a: 6 lb case, right hand, gently onto the pallet */
  let t6 = await topOf('pb_c6'); const g6 = [t6[0], t6[1] - .02, t6[2]];
  await hands(null, { at: g6, g: false }); await w(200); await hands(null, { at: g6, g: true }); await w(300);
  out.vrGrab6 = await state('pb_c6');
  await move('right', g6, [g6[0], 1.0, g6[2]], true, 10); await move('right', [g6[0], 1.0, g6[2]], [pal[0] + .3, 1.0, pal[2] + .24], true, 25);
  await move('right', [pal[0] + .3, 1.0, pal[2] + .24], [pal[0] + .3, .13 + .2 + .01, pal[2] + .24], true, 20, 80);
  out.vrCarried6 = await state('pb_c6');
  await hands(null, { at: [pal[0] + .3, .34, pal[2] + .24], g: false }); await w(1200);
  out.vrPlaced6 = await state('pb_c6'); out.vrMistakesAfterGentle = await ev(() => window.TR.S.mistakes.map(m => m.msg));
  /* b: 52 lb with one hand: the team-lift call, then one hand is not enough, two hands lift it */
  const t52 = await topOf('pb_c52'), gL = [t52[0] - t52[3] / 2 - .02, t52[1] - .15, t52[2]], gR = [t52[0] + t52[3] / 2 + .02, t52[1] - .15, t52[2]];
  await hands(null, { at: gR, g: false }); await w(150); await hands(null, { at: gR, g: true }); await w(400);
  out.vrTeamAsk = await ev(() => window.TR.panelState().title);
  await ev(() => window.TR.panelState().btns[0].fn()); await w(200);
  await hands(null, { at: gR, g: false }); await w(150); await hands(null, { at: gR, g: true }); await w(300);
  out.vrOneHand52 = await state('pb_c52');
  await hands({ at: gL, g: false }, { at: gR, g: true }); await w(150); await hands({ at: gL, g: true }, { at: gR, g: true }); await w(300);
  out.vrTwoHands52 = await state('pb_c52');
  for (let k = 1; k <= 12; k++) { const dy = .25 * k / 12; await hands({ at: [gL[0], gL[1] + dy, gL[2]], g: true }, { at: [gR[0], gR[1] + dy, gR[2]], g: true }); await w(70); }
  out.vrLifted52 = await state('pb_c52');
  await hands({ at: [gL[0], gL[1] + .25, gL[2]], g: false }, { at: [gR[0], gR[1] + .25, gR[2]], g: false }); await w(1200);
  out.vrDropped52 = { log: await ev(() => window.TR.PHYS.lastRel), state: await state('pb_c52'), mistakes: await ev(() => window.TR.S.mistakes.map(m => m.msg)) };
  /* c: throw the 10 lb case */
  const t10 = await topOf('pb_c10'), g10 = [t10[0], t10[1] - .02, t10[2]];
  await hands(null, { at: g10, g: false }); await w(150); await hands(null, { at: g10, g: true }); await w(300);
  await move('right', g10, [g10[0], 1.1, g10[2]], true, 8);
  for (let k = 1; k <= 2; k++) { await hands(null, { at: [g10[0], 1.1, g10[2] - .45 * k], g: true }); await w(200); }
  await hands(null, { at: [g10[0], 1.1, g10[2] - 1.35], g: false }); await w(1500);
  out.vrThrow = { rel: await ev(() => [window.TR.PHYS.lastRel, window.TR.PHYS.log]), state: await state('pb_c10'), mistakes: await ev(() => window.TR.S.mistakes.map(m => m.msg)) };
  /* d: a stooped lift: head stays up, hands reach the floor */
  await head(1.6); await w(500);
  const t15 = await topOf('pb_c15'), g15 = [t15[0], t15[1] - .02, t15[2]];
  await hands(null, { at: g15, g: false }); await w(150); await hands(null, { at: g15, g: true }); await w(400);
  out.vrStoop = await ev(() => window.TR.S.mistakes.filter(m => m.area === 'Lifting technique').map(m => m.msg));
  await p.screenshot({ path: 'place-xr.png' });
  await p.close();
}
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
