// Renders screenshots of index.html headlessly. Run: node kit/flatstyle/shot.mjs [outDir]
// If the CDN is not reachable, set THREE_DIR to a local three@0.170.0 package folder (e.g. from
// `npm install three@0.170.0` somewhere outside the repo); the CDN requests are then served from it.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }
const HERE = path.dirname(fileURLToPath(import.meta.url));

export async function openPage(viewport = { width: 1400, height: 820 }, scale = 2) {
  const srv = http.createServer((q, r) => {
    const f = path.join(HERE, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
    if (!f.startsWith(HERE) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport, deviceScaleFactor: scale });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  if (process.env.THREE_DIR) {
    await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => {
      const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.170.0/', '');
      const f = path.join(process.env.THREE_DIR, rel);
      if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
      route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) });
    });
  }
  await page.goto(`http://127.0.0.1:${srv.address().port}/`);
  await page.waitForFunction(() => window.__flat && window.__flat.frames > 2, null, { timeout: 30000 });
  return { page, browser, errors, close: async () => { await browser.close(); srv.close(); } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] || HERE;
  const { page, browser, errors, close } = await openPage();
  const snap = async (name, view, yaw, pitch = 0.06, zoom = 1, ty = null) => {
    await page.evaluate(([v, y, p, z, t]) => { window.__flat.freeze(5.5); window.__flat.setView(v, true); window.__flat.setAngle(y, p, z, t); }, [view, yaw, pitch, zoom, ty]);
    await page.waitForTimeout(400); await page.screenshot({ path: path.join(out, name) }); console.log('saved', name);
  };
  await snap('shot-front.png', 'all', 0);
  await snap('shot-angle.png', 'all', 0.62, 0.16, 1.18);
  await snap('shot-party.png', 'party', 0, 0.06);
  // Mixamo clips: a contact sheet of people mid-clip
  if (!process.env.NO_ANIM) {
    const items = [['grace', 'Happy Idle', 1, 0.5], ['theo', 'Female Walk', 0.3, 0.9], ['mia', 'Sitting Talking', 3, 0.6], ['kofi', 'Dancing', 4, 0.3],
      ['walt', 'Talking On A Cell Phone', 12, 0.6], ['ama', 'Swing Dancing', 6, 0.4], ['rosa', 'Carrying', 4, 0.6], ['theo', 'Fishing Cast', 3, 0.9],
      ['grace', 'Stand To Sit', 2.2, 0.7], ['mia', 'Twist Dance', 3, 0.3], ['kofi', 'Picking Up', 3.2, 0.9], ['ama', 'Texting While Standing', 6, 0.5]];
    const ap = await browser.newPage({ viewport: { width: 420, height: 560 }, deviceScaleFactor: 1 });
    if (process.env.THREE_DIR) await ap.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(process.env.THREE_DIR, new URL(route.request().url()).pathname.replace('/npm/three@0.170.0/', ''))) }));
    await ap.goto(page.url()); await ap.waitForFunction(() => window.__flat && window.__flat.frames > 2);
    await ap.addStyleTag({ content: '#bar,#title,#hint{display:none!important}' });
    const tiles = [];
    for (const [k, clip, t, yaw] of items) {
      await ap.evaluate(async ([k, clip, t, yaw]) => { const F = window.__flat; F.setView(k, true); F.freeze(0); await F.playClip(k, clip, { fade: 0, t: 0 }); F.noBlink(k); F.freeze(t); F.setAngle(yaw, 0.12, 1.05); }, [k, clip, t, yaw]);
      await ap.waitForTimeout(400); tiles.push((await ap.screenshot({ type: 'png' })).toString('base64'));
    }
    await ap.close();
    const c = await browser.newPage({ viewport: { width: 4 * 300, height: 3 * 400 }, deviceScaleFactor: 1 });
    await c.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(4,300px)">${tiles.map((b, i) => `<div style="position:relative"><img src="data:image/png;base64,${b}" style="width:300px;height:400px;display:block"><div style="position:absolute;bottom:6px;left:6px;font:600 13px system-ui;background:#fffd;padding:2px 6px;border-radius:6px">${items[i][1]}</div></div>`).join('')}</body>`);
    await c.waitForTimeout(300); await c.screenshot({ path: path.join(out, 'shot-anim.png') }); await c.close(); console.log('saved shot-anim.png');
  }
  // a labelled contact sheet of close-ups, one person per tile (face shapes, beards)
  const sheet = async (file, items, cols, w = 300, h = 360) => {
    const sp = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    if (process.env.THREE_DIR) await sp.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(process.env.THREE_DIR, new URL(route.request().url()).pathname.replace('/npm/three@0.170.0/', ''))) }));
    await sp.goto(page.url()); await sp.waitForFunction(() => window.__flat && window.__flat.frames > 2);
    await sp.addStyleTag({ content: '#bar,#title,#hint{display:none!important}' });
    const tiles = [];
    for (const it of items) {
      await sp.evaluate(async (it) => {
        const F = window.__flat; F.setView(it.k, true); for (const p of it.pre || []) F[p[0]](...p.slice(1)); F.noBlink(it.k);
        if (it.clip) { F.freeze(0); await F.playClip(it.k, it.clip, { fade: 0, t: 0 }); F.freeze(it.t); F.tick(); F.tick(); } else F.freeze(5.5);
        const L = it.look.slice(); if (it.side != null) L[1] = F.facing(it.k) + it.side; F.look(it.k, ...L);
      }, it);
      await sp.waitForTimeout(250); tiles.push((await sp.screenshot({ type: 'png' })).toString('base64'));
    }
    await sp.close();
    const rows = Math.ceil(items.length / cols), c = await browser.newPage({ viewport: { width: cols * w, height: rows * h }, deviceScaleFactor: 1 });
    await c.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px)">${tiles.map((b, i) => `<div style="position:relative"><img src="data:image/png;base64,${b}" style="width:${w}px;height:${h}px;display:block"><div style="position:absolute;bottom:6px;left:6px;font:600 13px system-ui;background:#fffd;padding:2px 6px;border-radius:6px">${items[i].label}</div></div>`).join('')}</body>`);
    await c.waitForTimeout(300); await c.screenshot({ path: path.join(out, file) }); await c.close(); console.log('saved', file);
  };
  if (!process.env.NO_FACES) {
    const shapes = await page.evaluate(() => window.__flat.faceShapes());
    const faces = [];
    for (const [k, yaw] of [['theo', 0.2], ['mia', -0.9], ['kofi', 0.1]]) for (const f of shapes) faces.push({ k, pre: [['setFaceShape', k, f]], look: ['head', yaw, 0.04, 2.0], label: `${k} - ${f}` });
    // the same shapes in profile (two men, two women; Mia's bob would hide her jaw, so her hair is swept back here)
    for (const k of ['theo', 'walt', 'ama', 'mia']) for (const f of shapes) faces.push({ k, pre: [['setFaceShape', k, f]].concat(k === 'mia' ? [['wearOpt', k, 'hair', 'swept']] : []), side: Math.PI / 2 - 0.2, look: ['chin', 0, 0.02, 1.9], label: `${k}${k === 'mia' ? ' (hair back)' : ''} - ${f}, side` });
    await sheet('shot-faces.png', faces, shapes.length);
    // neck to jaw, and the chin strap and goatee round the mouth: front, three-quarter and side close-ups
    const neck = [];
    for (const [k, f] of [['theo', 'square'], ['walt', 'angular'], ['mia', 'round'], ['ama', 'heart']]) for (const [side, l] of [[0, 'front'], [0.75, 'three-quarter'], [Math.PI / 2 - 0.1, 'side']]) neck.push({ k, pre: [['setFaceShape', k, f]].concat(k === 'mia' ? [['wearOpt', k, 'hair', 'swept']] : []), side, look: ['chin', 0, 0.05, 1.9], label: `${k} (${f}) neck - ${l}` });
    for (const [k, f, b] of [['walt', 'angular', 'chinstrap'], ['theo', 'square', 'chinstrap'], ['kofi', 'round', 'goatee']]) for (const [side, l] of [[0, 'front'], [0.75, 'three-quarter'], [Math.PI / 2 - 0.1, 'side']]) neck.push({ k, pre: [['setFaceShape', k, f], ['wearOpt', k, 'beard', b]], side, look: ['head', 0, 0.04, 1.7], label: `${k} (${f}) ${b} - ${l}` });
    await sheet('shot-neck.png', neck, 6);
    const styles = await page.evaluate(() => window.__flat.beardStyles()), beards = [];
    for (const [k, f, yaw] of [['walt', 'angular', 0.4], ['kofi', 'square', 0.1], ['theo', 'round', 0.3], ['theo', 'long', -0.5]]) for (const b of styles) beards.push({ k, pre: [['setFaceShape', k, f], ['wearOpt', k, 'beard', b]], look: ['head', yaw, 0.04, 2.0], label: `${k} (${f}) - ${b}` });
    await sheet('shot-beards.png', beards, styles.length);
  }
  // Create: the character maker flow at phone size, one panel per step
  if (!process.env.NO_CREATE) {
    const cp = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    if (process.env.THREE_DIR) await cp.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(process.env.THREE_DIR, new URL(route.request().url()).pathname.replace('/npm/three@0.170.0/', ''))) }));
    await cp.goto(page.url()); await cp.waitForFunction(() => window.__flat && window.__flat.frames > 2);
    const tiles = [], labels = [];
    const grab = async (label, wait = 450) => { await cp.waitForTimeout(wait); tiles.push((await cp.screenshot({ type: 'png' })).toString('base64')); labels.push(label); };
    const tap = (sel) => cp.click(sel);
    await tap('#createBtn'); await grab('0 Start');
    await tap('#crbody button[data-act="new"]'); await grab('1 Identify');
    await tap('#crbody button[data-id="nb"]'); await tap('#crbody button[data-base="f"]'); await grab('2 Build (NB: both bases)');
    await tap('#crnext'); await grab('3 Skin: grey figure');
    await tap('#tones button[data-tone="#a96e4e"]'); await grab('3 Skin: tone picked (fills from the feet up)', 1000);
    await tap('#crnext'); await tap('#crbody button[data-shape="square"]'); await tap('#crbody button[data-beard="stubble"]'); await grab('4 Face');
    await tap('#crbody button[data-tab="hair"]'); await tap('#crbody button[data-hair="long"]'); await tap('#crbody button[data-hcol="#3a2a22"]'); await grab('4 Hair');
    await tap('#crnext'); await tap('#crbody button[data-outfit="cozy"]'); await tap('#crbody [data-piece="outer"] button[data-col="#3f6a3b"]'); await grab('5 Outfit');
    await tap('#crnext'); await cp.fill('#crname', 'Robin'); await cp.selectOption('#crmonth', '6'); await cp.selectOption('#crday', '21'); await cp.fill('#crpin', '1234'); await cp.fill('#crpin2', '1234'); await grab('6 Name, birthday, PIN');
    await tap('#crnext'); await cp.waitForFunction(() => window.__flat.walkerInfo().some(w => w.key === 't-me' && w.clip), null, { timeout: 15000 }).catch(() => {});
    await cp.waitForTimeout(1500); await cp.evaluate(() => window.__flat.freeze(3.0)); await cp.waitForTimeout(200); await cp.evaluate(() => { const F = window.__flat; F.look('t-me', 'head', F.facing('t-me') + 0.7, 0.15, 6); }); await grab('Start: walking in Breneland', 600);
    await cp.close();
    const n = tiles.length, cols = 6, tw = 260, th = 563, c = await browser.newPage({ viewport: { width: cols * tw, height: Math.ceil(n / cols) * (th + 22) }, deviceScaleFactor: 1 });
    await c.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${tw}px);background:#fff;font:600 13px system-ui">${tiles.map((b, i) => `<div><div style="height:22px;padding-left:6px">${labels[i]}</div><img src="data:image/png;base64,${b}" style="width:${tw}px;height:${th}px;display:block"></div>`).join('')}</body>`);
    await c.waitForTimeout(300); await c.screenshot({ path: path.join(out, 'shot-create.png') }); await c.close(); console.log('saved shot-create.png');
  }
  // the game's actions, one panel each, at phone-friendly zoom, in game proportions with outlines
  if (!process.env.NO_ACTIONS) {
    const ix = JSON.parse(fs.readFileSync(path.join(HERE, 'anims', 'index.json'), 'utf8')), dur = (n) => { const c = ix.clips.find(c => c.name === n); return c.frames / c.fps; };
    const A = [['idle', 'grace', 'Breathing Idle', 0.4, 0.4, 3], ['walk', 'theo', 'Walking', 0.3, 1.1, 3.2], ['run', 'ama', 'Jogging', 0.3, 1.2, 3.4], ['jump', 'kofi', 'Running Jump', 0.45, 1.3, 3.6],
      ['wave', 'mia', 'Waving', 0.5, 0.3, 3], ['cheer', 'rosa', 'Standing Cheering', 0.4, 0.4, 3.2], ['laugh', 'walt', 'Laughing', 0.3, 0.5, 3], ['point', 'grace', 'Pointing', 0.5, 0.7, 3.2],
      ['fish', 'theo', 'Fishing Cast', 0.55, 1.1, 4.2], ['throw', 'ama', 'Throw', 0.5, 1.2, 4], ['frisbee', 'kofi', 'Frisbee Throw', 0.5, 1.3, 4.2], ['swing', 'mia', 'Swinging', 0.7, 1.45, 5.5],
      ['push', 'walt', 'Pushing', 0.5, 1.0, 3.6], ['climb', 'theo', 'Climbing Ladder', 0.5, 2.4, 3.6], ['climb (hang)', 'rosa', 'Freehang Climb', 0.3, 2.6, 4], ['vault', 'kofi', 'Vault Over Box', 0.45, 1.45, 4.2],
      ['swim', 'ama', 'Swimming', 0.4, 0.9, 3.6], ['swim (tread)', 'walt', 'Treading Water', 0.4, 0.4, 3.4], ['dance', 'grace', 'Hip Hop Dancing', 0.4, 0.5, 3.2], ['lie', 'walt', 'Laying Idle', 0.5, 0.9, 3.6]];
    await sheet('shot-actions.png', A.map(([act, k, clip, f, side, d]) => ({ k, clip, t: dur(clip) * f, side, look: ['waist', 0, 0.28, d * 1.45], label: `${act}: ${clip} (${k})` })), 5, 300, 400);
  }
  // Breneland: the street corner in both proportions, side by side
  const towns = [];
  for (const pr of ['game', 'built']) {
    await page.evaluate((pr) => { const F = window.__flat; F.freeze(5.5); F.setView('town', true); F.setTownProportions(pr); }, pr);
    await page.waitForTimeout(500); towns.push((await page.screenshot({ type: 'png' })).toString('base64'));
  }
  await page.evaluate(() => window.__flat.setTownProportions('game'));
  {
    const vp = page.viewportSize(), c = await browser.newPage({ viewport: { width: vp.width * 2, height: vp.height }, deviceScaleFactor: 1 });
    await c.setContent(`<body style="margin:0;display:flex">${towns.map((b, i) => `<div style="position:relative"><img src="data:image/png;base64,${b}" style="width:${vp.width}px;height:${vp.height}px;display:block"><div style="position:absolute;top:40px;left:16px;font:700 26px system-ui;color:#2c2440;background:#fffaf3dd;padding:4px 12px;border-radius:10px">${i ? 'as built' : 'game proportions'}</div></div>`).join('')}</body>`);
    await c.waitForTimeout(300); await c.screenshot({ path: path.join(out, 'shot-breneland.png') }); await c.close(); console.log('saved shot-breneland.png');
  }
  // the party at phone size: the faces must read at the full-scene zoom
  {
    const ph = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
    if (process.env.THREE_DIR) await ph.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(process.env.THREE_DIR, new URL(route.request().url()).pathname.replace('/npm/three@0.170.0/', ''))) }));
    await ph.goto(page.url()); await ph.waitForFunction(() => window.__flat && window.__flat.frames > 2);
    await ph.evaluate(() => { const F = window.__flat; F.freeze(5.5); for (const k of F.people()) F.noBlink(k); F.setView('party', true); });
    await ph.waitForTimeout(500); await ph.screenshot({ path: path.join(out, 'shot-phone.png') }); await ph.close(); console.log('saved shot-phone.png');
  }
  // dress up: Mia in a few swapped pieces, with the panel open
  await page.evaluate(() => { const F = window.__flat; F.freeze(5.5); F.setView('mia', true); F.wearOpt('mia', 'hair', 'long'); F.wearOpt('mia', 'outer', 'cardigan'); F.setColour('mia', 'outer', '#4f9ad6'); F.wearOpt('mia', 'bottom', 'wide'); F.setColour('mia', 'bottom', '#f5f4f0'); F.wearOpt('mia', 'held', 'glass'); F.setAngle(0.35, 0.08, 1, null, -0.25); });
  await page.click('#dressBtn'); await page.waitForTimeout(400); await page.screenshot({ path: path.join(out, 'shot-dressup.png') }); console.log('saved shot-dressup.png');
  await page.click('#dclose');
  await page.reload(); await page.waitForFunction(() => window.__flat && window.__flat.frames > 2);
  if (process.env.ALL_SHOTS) for (const k of ['grace', 'theo', 'mia']) { await snap(`shot-${k}.png`, k, 0); await snap(`shot-${k}-side.png`, k, 1.2); await snap(`shot-${k}-face.png`, k, 0, 0.05, 0.22, 1.5); await snap(`shot-${k}-face34.png`, k, 0.7, 0.1, 0.22, 1.5); }
  // side view: each person alone at 90 degrees, laid side by side in one picture
  const sides = [];
  for (const k of ['grace', 'theo', 'mia']) {
    await page.evaluate((v) => { window.__flat.freeze(5.5); window.__flat.setView(v, true); window.__flat.setAngle(Math.PI / 2, 0.06); }, k);
    await page.waitForTimeout(400); sides.push((await page.screenshot({ type: 'png' })).toString('base64'));
  }
  const vp = page.viewportSize(), comp = await browser.newPage({ viewport: vp, deviceScaleFactor: 2 });
  await comp.setContent(`<body style="margin:0;display:flex;background:#f3eee6">${sides.map(b => `<div style="flex:1;overflow:hidden;height:${vp.height}px;display:flex;justify-content:center"><img src="data:image/png;base64,${b}" style="height:100%;width:auto;max-width:none"></div>`).join('')}</body>`);
  await comp.waitForTimeout(300); await comp.screenshot({ path: path.join(out, 'shot-side.png') }); await comp.close(); console.log('saved shot-side.png');
  // close-ups: every person's face (front and three-quarter), a hand and the feet, in one sheet
  if (!process.env.NO_CLOSEUPS) {
    const keys = await page.evaluate(() => window.__flat.people());
    const cp = await browser.newPage({ viewport: { width: 520, height: 520 }, deviceScaleFactor: 1 });
    if (process.env.THREE_DIR) await cp.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => {
      const f = path.join(process.env.THREE_DIR, new URL(route.request().url()).pathname.replace('/npm/three@0.170.0/', ''));
      route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) });
    });
    await cp.goto(page.url()); await cp.waitForFunction(() => window.__flat && window.__flat.frames > 2);
    await cp.addStyleTag({ content: '#bar,#title,#hint{display:none!important}' });
    await cp.evaluate(() => { for (const k of window.__flat.people()) window.__flat.noBlink(k); });   // no half-closed eyes in the sheet
    const tiles = [];
    for (const k of keys) {
      for (const [what, yaw, zoom, pitch] of [['head', 0, 0.15, 0.03], ['head', 0.75, 0.15, 0.05], ['hand', 1.1, 0.13, 0.1], ['raised', 0.35, 0.16, 0.1], ['foot', 0.75, 0.15, 0.35]]) {
        await cp.evaluate(([k, what, yaw, zoom, pitch]) => { window.__flat.freeze(5.5); window.__flat.look(k, what, yaw, pitch, zoom * 5.4); }, [k, what, yaw, zoom, pitch]);
        await cp.waitForTimeout(150); tiles.push((await cp.screenshot({ type: 'png' })).toString('base64'));
      }
    }
    await cp.close();
    const comp2 = await browser.newPage({ viewport: { width: 5 * 260, height: keys.length * 260 }, deviceScaleFactor: 1 });
    await comp2.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(5,260px);background:#f3eee6">${tiles.map(b => `<img src="data:image/png;base64,${b}" style="width:260px;height:260px;display:block">`).join('')}</body>`);
    await comp2.waitForTimeout(300); await comp2.screenshot({ path: path.join(out, 'shot-closeups.png') }); await comp2.close(); console.log('saved shot-closeups.png');
  }
  if (process.env.ANGLES) for (const k of (process.env.ANGLES === '1' ? await page.evaluate(() => window.__flat.people()) : process.env.ANGLES.split(','))) for (const d of [0, 45, 90, 135, 180]) await snap(`ang-${k}-${d}.png`, k, d * Math.PI / 180, 0.08);
  if (process.env.HANDS) { await snap('hand-theo.png', 'theo', 0.5, 0.1, 0.2, 0.75); await snap('hand-mia.png', 'mia', -0.2, 0.05, 0.25, 1.3); await snap('hand-grace.png', 'grace', 0.9, 0.1, 0.22, 0.72); }
  if (process.env.PHONE) { await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300); await snap('shot-phone.png', 'all', 0); await snap('shot-phone-mia.png', 'mia', 0.3); }
  if (errors.length) console.log('page errors:', errors);
  await close();
}
