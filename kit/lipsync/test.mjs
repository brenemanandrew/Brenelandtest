// Checks of the lip sync driver on fake skinned meshes (no three.js), in Node and in a headless browser (WebAudio). Run: node kit/lipsync/test.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const { LipSync, adoptSay, textEnvelope, envelopeAt } = await import(pathToFileURL(path.join(HERE, 'lipsync.js')).href);

// ---- fakes with three's field names
const mesh = names => ({ isMesh: true, morphTargetDictionary: Object.fromEntries(names.map((n, i) => [n, i])), morphTargetInfluences: names.map(() => 0), children: [] });
const quat = () => ({ x: 0, y: 0, z: 0, w: 1, set(x, y, z, w) { Object.assign(this, { x, y, z, w }); return this; } });
const run = (lip, secs, each) => { let peak = 0; for (let t = 0; t < secs; t += 1 / 60) { each && each(); peak = Math.max(peak, lip.update(1 / 60)); } return peak; };

// ---- the text rhythm
const e1 = textEnvelope('Hello there, Sam!'), e2 = textEnvelope('Hello there, Sam!');
ok(JSON.stringify(e1) === JSON.stringify(e2), 'textEnvelope is deterministic');
ok(e1.syllables.length === 5, 'syllables by vowel groups (h-E-ll-O th-E-r-E s-A-m: 5) -> ' + e1.syllables.length);
ok(textEnvelope('A much longer line with many more words in it').length > e1.length * 2, 'longer text talks longer');
ok(textEnvelope('').syllables.length === 0 && envelopeAt(textEnvelope(''), 0.1) === 0, 'empty text: no mouth');
ok(envelopeAt(e1, (e1.syllables[0].t0 + e1.syllables[0].t1) * 0.35) > 0.4, 'a syllable opens the mouth');

// ---- a jaw rig (Mixamo / ARKit names)
const jaw = { name: 'jaw', isBone: true, quaternion: quat(), children: [] };
const face = mesh(['eyeBlinkLeft', 'jawOpen']);
const rig = { children: [{ name: 'head', isBone: true, quaternion: quat(), children: [jaw] }, face] };
const L = new LipSync(rig);
ok(L.ok && L.jaw && L.jaw.bone === jaw && L.slots.length === 1 && L.slots[0].name === 'jawOpen', 'finds the jaw bone and the jawOpen morph');
L.speakText('Hey Sam, the bass are biting tonight!');
const peak = run(L, 1.0);
ok(peak > 0.5 && face.morphTargetInfluences[1] >= 0, 'talking opens the mouth (peak level ' + peak.toFixed(2) + ')');
let jawMax = 0; L.speakText('Ohhh, wow, look at that one!'); for (let i = 0; i < 60; i++) { L.update(1 / 60); jawMax = Math.max(jawMax, 2 * Math.asin(Math.abs(jaw.quaternion.x))); }
ok(jawMax > 0.12 && jawMax <= 0.3 + 1e-6, 'the jaw bone turns, within jawMax (' + jawMax.toFixed(3) + ' rad)');
ok(face.morphTargetInfluences[0] === 0, 'other morphs (the blink) are left alone');
run(L, 4);
ok(face.morphTargetInfluences[1] < 1e-3 && Math.abs(jaw.quaternion.x) < 1e-6 && Math.abs(jaw.quaternion.w - 1) < 1e-6, 'after the line: mouth shut, jaw back exactly where it was (nothing piles up)');
// a mixer that sets the jaw every frame to a pose of its own: the opening goes on top of it, never accumulates
const jaw2 = { name: 'Jaw', isBone: true, quaternion: quat(), children: [] }, L2 = new LipSync({ children: [jaw2] });
const pose = () => jaw2.quaternion.set(0, Math.sin(0.1), 0, Math.cos(0.1));   // the clip's own turn, 0.2 rad about y
L2.speakSeconds(1); run(L2, 3, pose); pose(); L2.update(1 / 60);
ok(Math.abs(jaw2.quaternion.y - Math.sin(0.1)) < 1e-6 && Math.abs(jaw2.quaternion.x) < 1e-6, 'over an animated jaw: back to the clip\'s pose after talking');

// ---- an MPFB-like baked character (baked-character.js: mouth keys smile, smirk, open, o, set, tongue; the face layer writes them every frame)
const bm = mesh(['smile', 'smirk', 'open', 'o', 'set', 'tongue']), lod = mesh(['smile', 'smirk', 'open', 'o', 'set', 'tongue']);
const baked = { children: [bm, lod], talkT: 0, say(s) { this.talkT = s; } };
const LB = new LipSync(baked);
ok(LB.slots.map(s => s.name).join(',') === 'open,o,open,o' && !LB.jaw, 'MPFB-like: drives open (and o at half) on the full and the LOD mesh, no jaw bone');
const layer = v => () => { bm.morphTargetInfluences[2] = v; lod.morphTargetInfluences[2] = v; };   // an expression's own open key
run(LB, 0.5, layer(0.2)); ok(Math.abs(bm.morphTargetInfluences[2] - 0.2) < 1e-6, 'silent: the expression\'s own mouth stays as it is (0.2)');
adoptSay(baked, LB); baked.say(1.4);
ok(baked.talkT === 1.4 && LB.talking, 'adoptSay: the game\'s body.say(secs) still runs and starts the mouth');
let pk = 0; for (let i = 0; i < 60; i++) { layer(0.2)(); LB.update(1 / 60); pk = Math.max(pk, bm.morphTargetInfluences[2]); }
ok(pk > 0.5 && lod.morphTargetInfluences[2] > 0.15, 'talking over an expression: the mouth opens on top (' + pk.toFixed(2) + ')');
run(LB, 3, layer(0.2)); ok(Math.abs(bm.morphTargetInfluences[2] - 0.2) < 1e-6, 'and goes back to the expression, not to 0 and not stuck open');
const lone = mesh(['mouthOpen']), LL = new LipSync(lone); LL.speakSeconds(1); run(LL, 3);
ok(lone.morphTargetInfluences[0] < 1e-3, 'a morph nobody else writes does not latch open');
ok(new LipSync({ children: [mesh(['blink'])] }, { jaw: false }).ok === false, 'nothing to move: ok is false (the caller can skip it)');

// ---- the browser: the demo and a real AnalyserNode
const srv = http.createServer((q, r) => { const f = path.join(HERE, q.url === '/' ? 'demo.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: 420, height: 700 } });
const errs = []; p.on('pageerror', x => errs.push(x.message));
try {
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => window.__demo);
  await p.click('#say'); await p.waitForTimeout(500);
  const v = await p.evaluate(() => ({ a: window.__demo.lipA.level, open: window.__demo.baked.children[0].morphTargetInfluences[2] }));
  ok(v.open >= 0.15 && (v.a > 0.05 || v.open > 0.2), 'demo: the text button moves the mouth (level ' + v.a.toFixed(2) + ')');
  await p.click('#quiet');
  const loud = await p.evaluate(async () => { const A = window.__demo.startTone(0.5); await A.ac.resume(); await new Promise(r => setTimeout(r, 600)); return window.__demo.lipB.audioLevel(); });
  ok(loud > 0.2, 'WebAudio: a sound through the AnalyserNode opens the mouth (level ' + loud.toFixed(2) + ')');
  const hush = await p.evaluate(async () => { const A = window.__demo.getAudio(); A.g.gain.value = 0; A.osc.disconnect(); await new Promise(r => setTimeout(r, 400)); return window.__demo.lipB.audioLevel(); });
  ok(hush < 0.02, 'WebAudio: silence closes it (level ' + hush.toFixed(3) + ')');
  await p.click('#quiet'); await p.click('#say2'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => window.__demo.baked.talkT === 2 && window.__demo.lipA.talking), 'demo: body.say(2) drives the MPFB-like face');
  await p.screenshot({ path: path.join(HERE, 'demo-phone.png') });
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join('; ') : ''));
} finally { await b.close(); srv.close(); }
console.log(`\nlipsync: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
