// The start routine: briefing + practice / check-off, the controls check with real PC input, the guides and step animation.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript(() => { try { localStorage.setItem('arden.trainer.name', 'Jordan Mitchell'); localStorage.removeItem('arden.trainer.calibDone'); } catch (e) { } });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR); await p.waitForTimeout(600);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), title = () => ev(() => window.TR.panelState().title), out = {};
out.menuFirstButton = await ev(() => window.TR.panelState().btns.find(b => /Controls check/.test(b.label)).label);
/* controls check, done with the mouse and keyboard where it can be */
await ev(() => window.TR.startModule('calib')); await w(300); out.firstStep = await title();
const aim = async (x, y, z) => ev(([x, y, z]) => { const T = window.TR, c = T.camera.getWorldPosition(new T.THREE.Vector3()), dx = x - c.x, dy = y - c.y, dz = z - c.z; T.setLook(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))); }, [x, y, z]);
await aim(13.6, 2.1, 8.6); await w(700); out.afterLook = await title();
await aim(16.2, 1.6, 10.6); await p.keyboard.down('KeyW'); for (let i = 0; i < 40 && /Move/.test(await title()); i++) await w(150); await p.keyboard.up('KeyW'); out.afterMove = await title();
await aim(12.6, 1.5, 10.6); await w(600); out.afterTurn = await title();
await p.mouse.click(640, 380); await w(300); out.locked = await ev(() => document.pointerLockElement ? 'locked' : 'not locked'); for (let k = 0; k < 4 && /Touch the target/.test(await title()); k++) { await aim(12.6, 1.5, 10.6); await w(400); await p.mouse.click(640, 380); await w(500); } out.afterPoint = await title();   // retries: headless frames can lag the aim   // first click grabs the mouse, second selects
await ev(() => { const T = window.TR, b = T.CAL.button.getWorldPosition(new T.THREE.Vector3()), c = T.camera.getWorldPosition(new T.THREE.Vector3()); T.setLook(Math.atan2(-(b.x - c.x), -(b.z - c.z)), Math.atan2(b.y - c.y, Math.hypot(b.x - c.x, b.z - c.z))); }); await w(300);
await p.keyboard.press('KeyE'); await w(400);
for (let k = 0; k < 4 && /Touch a button/.test(await title()); k++) { await ev(() => { const T = window.TR, b = T.CAL.button.getWorldPosition(new T.THREE.Vector3()), c = T.camera.getWorldPosition(new T.THREE.Vector3()); T.setLook(Math.atan2(-(b.x - c.x), -(b.z - c.z)), Math.atan2(b.y - c.y, Math.hypot(b.x - c.x, b.z - c.z))); }); await w(500); await p.keyboard.press('KeyE'); await w(500); }
out.afterButton = await title();
const use = async (id) => { await ev(id => { const T = window.TR, o = T.OBJ[id], b = new T.THREE.Box3().setFromObject(o), q = b.getCenter(new T.THREE.Vector3()), c = q.clone(); T.placePlayer(q.x - 1.6, q.z + .4, 0); const cc = T.camera.getWorldPosition(new T.THREE.Vector3()); }, id); await w(150);
  await ev(id => { const T = window.TR, o = T.OBJ[id], q = new T.THREE.Box3().setFromObject(o).getCenter(new T.THREE.Vector3()), c = T.camera.getWorldPosition(new T.THREE.Vector3()); T.setLook(Math.atan2(-(q.x - c.x), -(q.z - c.z)), Math.atan2(q.y - c.y, Math.hypot(q.x - c.x, q.z - c.z))); }, id); await w(600); await p.keyboard.press('KeyE'); await w(500); };
await w(500); await use('cal_box'); out.holding = await ev(() => !!window.TR.PHYS.pc); await p.keyboard.press('KeyC'); await w(400); await use('cal_pallet'); await p.keyboard.press('KeyC'); await w(1200); out.afterCarry = await title(); out.boxOnPallet = await ev(() => { const T = window.TR, o = T.OBJ.cal_box.position, P = T.OBJ.cal_pallet.position; return Math.hypot(o.x - P.x, o.z - P.z) < .5 && o.y > .1; });
await use('cal_gun'); out.afterGun = await title(); await use('bc:CAL-001'); out.afterScan = await title();
for (const k of ['Digit1', 'Digit2', 'Digit3', 'F8']) { await p.keyboard.press(k); await w(150); } await w(300); out.afterKeys = await title();
out.wristSkippedOnPC = !/wrist/i.test(out.afterKeys);
await p.keyboard.press('Digit1'); await w(300); out.end = await title(); out.calibSaved = await ev(() => localStorage.getItem('arden.trainer.calibDone'));
await ev(() => window.TR.classicMenu()); out.menuAfter = await ev(() => window.TR.panelState().btns.find(b => /Controls check/.test(b.label)).label);
/* briefing card, practice vs check-off */
await ev(() => window.TR.panelState().btns.find(b => /Pack/.test(b.label)).fn()); await w(300);
out.brief = await ev(() => { const P = window.TR.panelState(); return { title: P.title, sub: P.sub, btns: P.btns.map(b => b.label), text: P.text.slice(0, 90) }; });
await p.screenshot({ path: 'brief.png' });
await ev(() => window.TR.panelState().btns[0].fn()); await w(400);
out.practiceGuides = await ev(() => { const T = window.TR; T.next(); return { mode: T.S.mode, halo: T.halo.visible, arrowTarget: !!T.FX.tgt, chev: T.chevs.some(c => c.visible) }; });
await w(300); out.practiceGuides2 = await ev(() => ({ halo: window.TR.halo.visible, beam: window.TR.beam.visible }));
await p.screenshot({ path: 'guides.png' });
out.banner = await ev(() => ({ text: document.querySelector('#banner').textContent, anim: document.querySelector('#banner').classList.contains('show'), hud: document.querySelector('#hud').classList.contains('flip') }));
await ev(() => { const T = window.TR; T.startModule('pack', 'checkoff'); T.next(); }); await w(400);
out.checkoffGuides = await ev(() => ({ mode: window.TR.S.mode, halo: window.TR.halo.visible, arrow: window.TR.FX.tgt }));
/* off-screen arrow: look away from the target */
await ev(() => { const T = window.TR; T.startModule('pack'); T.next(); T.setLook(Math.PI, 0); }); await w(400); out.edgeArrowWhenLookingAway = await ev(() => window.TR.edgeArrow.visible);
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
