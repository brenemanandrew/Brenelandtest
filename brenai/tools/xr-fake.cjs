// Headless check of a headset session: a stand-in WebXR runtime (one viewer, two controllers or two tracked hands) drives the
// real session code in avatar-vrm.js, so errors that only happen inside a session (frame loop, input, the games bridge) show up here.
//   node tools/xr-fake.cjs <site> <cookie jar> <out dir> [hands|stick] [game button text]
const { chromium } = require('playwright'); const fs = require('fs');
const [SITE, JAR, OUT, MODE = 'stick', GAME = ''] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const cookies = fs.readFileSync(JAR, 'utf8').split('\n').filter(l => l && (!l.startsWith('#') || l.startsWith('#HttpOnly_'))).map(l => { const f = l.replace(/^#HttpOnly_/, '').split('\t'); return { name: f[5], value: f[6], domain: new URL(SITE).hostname, path: f[2] }; });
function fakeXR(mode) {
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], T = (x, y, z) => { const m = I.slice(); m[12] = x; m[13] = y; m[14] = z; return new Float32Array(m); };
  const proj = (() => { const f = 1 / Math.tan(0.8), n = 0.1, fa = 100; return new Float32Array([f, 0, 0, 0, 0, f, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]); })();
  const pose = (x, y, z) => ({ transform: { matrix: T(x, y, z), position: { x, y, z, w: 1 }, orientation: { x: 0, y: 0, z: 0, w: 1 }, inverse: { matrix: T(-x, -y, -z) } }, emulatedPosition: false });
  class XRRigidTransform { constructor(p = {}, o = {}) { this.position = { x: p.x || 0, y: p.y || 0, z: p.z || 0, w: 1 }; this.orientation = { x: o.x || 0, y: o.y || 0, z: o.z || 0, w: o.w ?? 1 }; this.matrix = T(this.position.x, this.position.y, this.position.z); this.inverse = { matrix: T(-this.position.x, -this.position.y, -this.position.z) }; } }
  class XRWebGLLayer { constructor(s, gl) { this.framebuffer = null; this.framebufferWidth = 1600; this.framebufferHeight = 800; this.antialias = true; this.ignoreDepthValues = false; } getViewport(v) { return { x: v.eye === 'left' ? 0 : 800, y: 0, width: 800, height: 800 }; } static getNativeFramebufferScaleFactor() { return 1; } }
  window.XRWebGLLayer = XRWebGLLayer; window.XRRigidTransform = XRRigidTransform; window.XRSession = function () {}; window.XRWebGLBinding = undefined;
  const space = name => ({ name, getOffsetReferenceSpace(t) { return space(name + '+'); }, addEventListener() {} });
  const FING = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'], PARTS = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
  const handMap = side => { const m = new Map([['wrist', { jointName: 'wrist', side }]]); FING.forEach((f, fi) => PARTS.forEach((p, pi) => m.set(f + '-' + p, { jointName: f + '-' + p, side, fi, pi }))); return m; };
  const pad = () => ({ buttons: Array.from({ length: 7 }, () => ({ pressed: false, touched: false, value: 0 })), axes: [0, 0, 0, 0], hapticActuators: [], mapping: 'xr-standard' });
  const W = window.FAKEXR = { t: 0, push: null, frames: 0 };
  const inputs = ['left', 'right'].map(side => mode === 'hands' ? { handedness: side, targetRayMode: 'tracked-pointer', targetRaySpace: space('ray-' + side), gripSpace: null, hand: handMap(side), profiles: ['generic-hand'], gamepad: null } : { handedness: side, targetRayMode: 'tracked-pointer', targetRaySpace: space('ray-' + side), gripSpace: space('grip-' + side), profiles: ['oculus-touch'], gamepad: pad() });
  W.inputs = inputs;
  let cb = new Map(), id = 0, ended = false; const listeners = {};
  const session = { mode: '', inputSources: inputs, enabledFeatures: mode === 'hands' ? ['local', 'hand-tracking'] : ['local'], renderState: { baseLayer: null, depthNear: 0.1, depthFar: 100 }, environmentBlendMode: 'opaque', visibilityState: 'visible', supportedFrameRates: null, frameRate: 72,
    updateRenderState(s) { Object.assign(this.renderState, s); }, async requestReferenceSpace(t) { return space(t); }, requestAnimationFrame(f) { cb.set(++id, f); return id; }, cancelAnimationFrame(i) { cb.delete(i); },
    addEventListener(n, f) { (listeners[n] = listeners[n] || []).push(f); }, removeEventListener(n, f) { listeners[n] = (listeners[n] || []).filter(x => x !== f); }, async end() { ended = true; for (const f of listeners.end || []) f({ session }); }, async updateTargetFrameRate() {} };
  const handPose = (j, side) => { const s = side === 'left' ? -1 : 1, wx = 0.2 * s, wy = 1.25, wz = -0.35; if (j.jointName === 'wrist') return pose(wx, wy, wz); return pose(wx + (j.fi - 2) * 0.018 * s, wy, wz - 0.03 - j.pi * 0.022); };
  const frame = { session, getViewerPose(ref) { return { transform: pose(0, 1.6, 0).transform, views: ['left', 'right'].map(eye => ({ eye, projectionMatrix: proj, transform: pose(eye === 'left' ? -0.032 : 0.032, 1.6, 0).transform, recommendedViewportScale: null, requestViewportScale() {} })), emulatedPosition: false }; },
    getPose(sp, ref) { if (!sp || !sp.name) return null; const side = /left/.test(sp.name) ? -1 : 1; return pose(0.2 * side, 1.2, -0.35); }, getJointPose(j, ref) { return Object.assign(handPose(j, j.side), { radius: 0.01 }); },
    fillJointRadii(js, out) { out.fill(0.01); return true; }, fillPoses(js, ref, out) { let k = 0; for (const j of js) { out.set(handPose(j, j.side).transform.matrix, k); k += 16; } return true; }, detectedPlanes: new Set() };
  W.tick = (n = 1) => { for (let k = 0; k < n && !ended; k++) { W.t += 14; W.frames++; const run = [...cb.values()]; cb.clear(); for (const f of run) f(W.t, frame); } };
  const fakeNav = { isSessionSupported: async () => true, async requestSession(kind) { session.mode = kind; return session; }, addEventListener() {} }; Object.defineProperty(Navigator.prototype, 'xr', { get: () => fakeNav, configurable: true });
  const gp = WebGL2RenderingContext.prototype; gp.makeXRCompatible = async function () {};
}
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 }, userAgent: 'Mozilla/5.0 (X11; Linux x86_64; Quest 3) AppleWebKit/537.36 (KHTML, like Gecko) OculusBrowser/157.0 Chrome/157.0 VR Safari/537.36' });
  await ctx.addCookies(cookies); await ctx.addInitScript(fakeXR, MODE); await ctx.addInitScript(() => { window.WIZRA_STILL = 1; const w = console.warn; let n = 0; console.warn = (...a) => { for (const x of a) if (x && x.stack && n++ < 2) { const L = x.stack.split('\n'); w.call(console, 'STACK ' + L.length + ' lines:\n' + L.slice(0, 14).join('\n') + '\n ...\n' + L.slice(-14).join('\n')); } w.apply(console, a); }; Error.stackTraceLimit = 400; });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 6).join(' | '))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
  p.on('console', m => console.error('page:', m.type(), m.text().slice(0, 6000))); console.error('goto'); await p.goto(SITE, { timeout: 180000 }); console.error('page up'); await p.waitForFunction(() => typeof avatar !== 'undefined' && avatar.canVisit && avatar.canVisit(), null, { timeout: 240000 }); await p.waitForTimeout(2500);
  console.error('loaded'); await p.mouse.click(500, 350); await p.waitForTimeout(1500); console.error('tapped');
  if (!(await p.evaluate(() => avatar.xrOn()))) { console.error('tap did not start it; asking directly:', await p.evaluate(async () => { const r = avatar.xr('vr'); for (let i = 0; i < 40 && !avatar.xrOn(); i++) { await new Promise(r => setTimeout(r, 100)); } return (await Promise.race([r, new Promise(r => setTimeout(() => r('(still waiting)'), 3000))])) || 'started'; })); }
  if (!(await p.evaluate(() => avatar.xrOn()))) { console.error('no session', JSON.stringify(errs)); await browser.close(); return; }
  console.error('session on'); for (let i = 0; i < 20; i++) { const t0 = Date.now(); const q = await p.evaluate(() => { const X = window.WIZRA_T.xr.XR; window.FAKEXR.tick(1); return { raf: X.raf ? X.raf.q.size : -1, errs: X.st && X.st.errs.length }; }); console.error('frame', i, Date.now() - t0, 'ms', JSON.stringify(q)); }
  const r1 = await p.evaluate(() => { const X = window.WIZRA_T && window.WIZRA_T.xr; return { frames: window.FAKEXR.frames, errs: X && X.XR.st ? X.XR.st.errs : 'no hook' }; });
  console.error('after 100 frames:', JSON.stringify(r1));
  if (GAME) {
    /* the wrist menu's Games list is the page's game row, opened and read; pick one by name and press it, as the menu does */
    const g = await p.evaluate(name => { const r = document.getElementById('gameRow'); if (r) r.hidden = true; document.getElementById('gameBtn').click(); const bs = [...document.querySelectorAll('#gameRow button')], names = bs.map(b => b.textContent.trim()); const b = bs.find(b => b.textContent.toLowerCase().includes(name.toLowerCase())); if (!b) return 'not found in: ' + names.join(' / '); b.click(); return 'pressed ' + b.textContent.trim() + ' (of: ' + names.join(' / ') + ')'; }, GAME);
    console.error(g); for (let i = 0; i < 160; i++) { await p.evaluate(() => window.FAKEXR.tick(1)); await p.waitForTimeout(50); }
    const shown = await p.evaluate(() => { const X = window.WIZRA_T.xr; const els = [...document.querySelectorAll(X.XD.show)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && !e.hidden && getComputedStyle(e).display !== 'none'; }); return { pagePieces: els.length, kinds: [...new Set(els.map(e => e.id || e.className.split(' ')[0]))].slice(0, 10), drawnInRoom: X.XD.spr.filter(m => m.visible).length, errs: X.XR.st.errs }; });
    console.error('game:', JSON.stringify(shown));
  }
  console.error('page errors:', JSON.stringify(errs.slice(0, 8), null, 1)); await browser.close();
})();
