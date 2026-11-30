// Screenshots, recording and voice: PC (voice commands by text), emulated Quest 3 (captures of the headset view), and the
// Quest's on-device recogniser loading with a fake microphone (no browser speech recognition there).
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const out = {}, errs = [];
const stats = (p) => p.evaluate(async () => { const all = await window.TR.capDB.all(); const r = []; for (const c of all) { let v = null; if (c.type.startsWith('image')) { const bm = await createImageBitmap(c.blob), cv = new OffscreenCanvas(64, 36), g = cv.getContext('2d'); g.drawImage(bm, 0, 0, 64, 36); const d = g.getImageData(0, 0, 64, 36).data; let mn = 255, mx = 0; for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; mn = Math.min(mn, l); mx = Math.max(mx, l); } v = Math.round(mx - mn); } r.push({ name: c.name.replace(/\d{8}-\d{6}/, 'T'), type: c.type, kb: Math.round(c.size / 1024), contrast: v }); } return r; });
/* PC */
{ const p = await b.newPage({ viewport: { width: 1280, height: 760 }, acceptDownloads: true }); p.on('pageerror', e => errs.push('pc ' + e.message));
  await p.addInitScript(() => localStorage.setItem('arden.trainer.name', 'Jordan Mitchell'));
  await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR); await p.waitForTimeout(800);
  out.pcShot = await p.evaluate(() => window.TR.voiceHandle('Take a screenshot.')); await p.waitForTimeout(800);
  out.pcRec = await p.evaluate(() => window.TR.voiceHandle('record')); await p.waitForTimeout(2500); out.pcStop = await p.evaluate(() => window.TR.voiceHandle('stop recording')); await p.waitForTimeout(1500);
  out.pc = await stats(p); await p.close(); }
/* emulated Quest 3 */
{ const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => errs.push('xr ' + e.message));
  await p.addInitScript({ content: fs.readFileSync('iwer.min.js', 'utf8') + ';window.__dev=new IWER.XRDevice(IWER.metaQuest3);window.__dev.installRuntime({forceInstall:true});try{localStorage.setItem("arden.trainer.name","Jordan Mitchell");delete window.webkitSpeechRecognition;delete window.SpeechRecognition}catch(e){}' });
  await p.goto('http://localhost:8099/index.html?test'); await p.waitForFunction(() => window.TR); await p.waitForTimeout(800);
  await p.evaluate(() => indexedDB.deleteDatabase('arden-captures')); await p.reload(); await p.waitForFunction(() => window.TR); await p.waitForTimeout(800);
  await p.click('#vrBtn'); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.TR.startModule('pack'); }); await p.waitForTimeout(500);
  await p.evaluate(() => window.TR.takeScreenshot()); await p.waitForTimeout(800);
  await p.evaluate(() => window.TR.startRecording()); await p.waitForTimeout(3000); await p.evaluate(() => window.TR.stopRecording()); await p.waitForTimeout(1500);
  out.xr = await stats(p);
  /* voice on the Quest path: no browser recogniser, so the on-device one loads */
  out.srPresent = await p.evaluate(() => !!(window.SpeechRecognition || window.webkitSpeechRecognition));
  await p.evaluate(() => window.TR.VOICE.on || (window.__vs = window.TR.VOICE, null)); await p.evaluate(() => { const T = window.TR; return import('data:text/javascript,') && null; });
  await p.evaluate(() => window.TR.ringOpen && null);
  const t0 = Date.now(); await p.evaluate(async () => { await (window.TR.voiceStart || (() => { }))(); }).catch(e => errs.push('voice ' + e.message));
  out.voice = await p.evaluate(() => ({ on: window.TR.VOICE.on, vosk: !!window.TR.VOICE.vosk })); out.voiceLoadSec = Math.round((Date.now() - t0) / 1000);
  out.wristRing = await p.evaluate(() => window.TR.RING.btn.map(b => b.lab()));
  await p.close(); }
console.log(JSON.stringify(out, null, 1)); console.log('ERRORS', JSON.stringify(errs)); await b.close();
