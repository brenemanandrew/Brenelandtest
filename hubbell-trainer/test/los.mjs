// HATS menus come up centred on your line of sight; look away and an arrow at the edge of your view points back (menus and steps).
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");localStorage.setItem("arden.trainer.calibDone","1")}catch(e){}' });
await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR && window.TR.PHYS.ready, null, { timeout: 60000 }); await p.waitForTimeout(800);
await p.click('#vrBtn'); await p.waitForTimeout(1500);
const ev = (f, a) => p.evaluate(f, a), w = ms => p.waitForTimeout(ms), out = {};
const turn = deg => ev(d => { const q = new window.TR.THREE.Quaternion().setFromAxisAngle(new window.TR.THREE.Vector3(0, 1, 0), d * Math.PI / 180); window.__dev.quaternion.set(q.x, q.y, q.z, q.w); }, deg);
const rel = () => ev(() => { const T = window.TR, V = T.THREE.Vector3, h = T.camera.getWorldPosition(new V()), pp = T.panel.getWorldPosition(new V()), d = T.camera.getWorldDirection(new V()); d.y = 0; d.normalize(); const to = pp.clone().sub(h); const dy = to.y; to.y = 0;
  return { angleDeg: Math.round(Math.acos(Math.max(-1, Math.min(1, to.clone().normalize().dot(d)))) * 180 / Math.PI), dist: +to.length().toFixed(2), below: +(-dy).toFixed(2), arrow: T.edgeArrow.visible }; });
await turn(40); await w(300); await ev(() => window.TR.hatsHome()); await w(600); out.menuCentred = await rel();
await turn(160); await w(800); out.lookedAway = await rel();
await ev(() => { window.TR.startModule('pack', 'practice'); while (window.TR.cur().type === 'info') window.TR.next(); }); await turn(-150); await w(800); out.stepTargetAway = await ev(() => ({ arrow: window.TR.edgeArrow.visible, title: window.TR.panelState().title }));
console.log(JSON.stringify(out)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
