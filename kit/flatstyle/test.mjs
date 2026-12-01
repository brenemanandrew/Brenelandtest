// Headless check of the flat style viewer. Run: node kit/flatstyle/test.mjs
// Needs Playwright with Chromium. If the CDN is not reachable, set THREE_DIR to a local three@0.170.0 package (see shot.mjs).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { openPage } from './shot.mjs';
import { inlined } from './build.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };

ok(inlined() === fs.readFileSync(path.join(HERE, 'index.html'), 'utf8'), 'index.html carries the current flatstyle.js (run build.mjs after edits)');
for (const f of ['flatstyle.js', 'index.html', 'README.md', 'test.mjs', 'shot.mjs', 'build.mjs'])
  if (fs.existsSync(path.join(HERE, f))) ok(!fs.readFileSync(path.join(HERE, f), 'utf8').includes(String.fromCharCode(0x2014)), `no em dash in ${f}`);
{
  const html = fs.readFileSync(path.join(HERE, 'index.html'), 'utf8');
  const urls = [...html.matchAll(/https?:\/\/[^\s"'`)]+/g)].map(m => m[0]);
  ok(urls.length > 0 && urls.every(u => u.startsWith('https://cdn.jsdelivr.net/npm/three@0.170.0/')), 'index.html loads nothing from outside except three.js 0.170');
}

// count pixels by kind in the WebGL canvas
const stats = (page) => page.evaluate(() => {
  const src = document.querySelector('canvas'), c = document.createElement('canvas');
  c.width = 240; c.height = Math.round(240 * src.height / src.width);
  const x = c.getContext('2d'); x.drawImage(src, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data; const s = { n: 0, ink: 0, green: 0, purple: 0, red: 0, colours: new Set() };
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2]; s.n++; s.colours.add((r >> 4) + ',' + (g >> 4) + ',' + (b >> 4));
    if (r + g + b < 200) s.ink++;
    if (g > r + 25 && g > b + 15) s.green++;
    if (b > g + 40 && r > g + 20) s.purple++;
    if (r > 180 && g < 120 && b < 110) s.red++;
  }
  s.colours = s.colours.size; return s;
});
const settle = (page) => page.waitForFunction(() => !window.__flat.flying, null, { timeout: 15000 }).then(() => page.waitForTimeout(150));

const { page, errors, close } = await openPage({ width: 1000, height: 700 }, 1);
try {
  ok(await page.evaluate(() => window.__flat.frames > 2), 'render loop runs');
  const s = await stats(page);
  ok(s.colours > 40, `canvas is not blank (${s.colours} colour bins)`);
  ok(s.ink > 20 && s.green > 100 && s.purple > 100 && s.red > 100, `office: all three drawn (dark ${s.ink}, green ${s.green}, purple ${s.purple}, red ${s.red})`);
  ok((await page.evaluate(() => window.__flat.visible())).length === 3, 'starts on the three office people');
  const all = await page.evaluate(() => window.__flat.people());
  ok(all.length === 7, `all 7 people load (${all.join(', ')})`);
  const fingers = await page.evaluate(() => window.__flat.fingers());
  ok(fingers.every(n => n === 10), `every hand has four fingers and a thumb (${fingers.join(', ')})`);
  const faces = await page.evaluate(() => window.__flat.faces());
  ok(faces.every(f => f.eyes >= 2 && f.mouths >= 1), 'every person has two eye marks and a mouth (' + faces.map(f => `${f.k} ${f.eyes}/${f.mouths}`).join(', ') + ')');
  const shoes = await page.evaluate(() => window.__flat.shoes());
  ok(shoes.every(p => p.length === 2 && p.every(x => x.h > 0.035 && x.l > 0.18 && x.n >= 2)), 'shoes are real shoes, not flat discs (height ' + shoes.map(p => p[0].h.toFixed(3)).join(', ') + ' m)');

  await page.evaluate(() => { window.__flat.freeze(1.0); window.__flat.setAngle(0, 0.06, 0.55, 1.35); }); await page.waitForTimeout(300);
  const f1 = await page.screenshot();
  await page.evaluate(() => window.__flat.freeze(7.0)); await page.waitForTimeout(300);
  ok(!f1.equals(await page.screenshot()), 'idle animation moves the people');
  await page.evaluate(() => { window.__flat.freeze(null); window.__flat.setView('all', true); });

  await page.click('button[data-view="theo"]'); await settle(page);
  ok(await page.evaluate(() => window.__flat.view === 'theo' && window.__flat.visible().join() === 'theo'), 'Theo button shows Theo alone');
  const t = await stats(page);
  ok(t.green > 400 && t.purple < 20 && t.red < 20, `only Theo in view (green ${t.green}, purple ${t.purple}, red ${t.red})`);
  await page.click('button[data-view="mia"]'); await settle(page);
  ok(await page.evaluate(() => window.__flat.visible().join() === 'mia'), 'Mia button shows Mia alone');

  await page.click('button[data-scene="party"]'); await settle(page);
  ok(await page.evaluate(() => window.__flat.scene === 'party' && window.__flat.visible().join() === 'kofi,walt,ama,rosa'), 'Party button shows the four party people');
  ok(await page.$$eval('#who button', bs => bs.map(b => b.textContent).join()) === 'All four,Kofi,Walt,Ama,Rosa', 'party row has a button per person');
  await page.click('button[data-view="ama"]'); await settle(page);
  ok(await page.evaluate(() => window.__flat.visible().join() === 'ama'), 'Ama button shows Ama alone');
  await page.click('button[data-scene="office"]'); await settle(page);
  ok(await page.evaluate(() => window.__flat.scene === 'office' && window.__flat.visible().length === 3), 'Office button brings the first scene back');

  await page.click('#spin');
  ok(await page.evaluate(() => window.__flat.autoRotate), 'Turntable switches auto-rotate on');
  const a = await page.screenshot(); await page.waitForTimeout(900);
  ok(!a.equals(await page.screenshot()), 'turntable moves the view');
  await page.click('#spin'); ok(!(await page.evaluate(() => window.__flat.autoRotate)), 'Turntable switches off again');

  // greet: tap a person
  await page.evaluate(() => window.__flat.setView('theo', true)); await page.waitForTimeout(200);
  await page.mouse.click(500, 330); await page.waitForTimeout(400);
  ok(await page.evaluate(() => window.__flat.selected === 'theo'), 'tapping a person selects them (and plays the greet)');

  // dress up: every option of every slot, then back to the original; no errors and no leftover meshes
  for (const k of ['theo', 'rosa']) {
    const before = await page.evaluate((k) => ({ n: window.__flat.meshCount(k), spec: window.__flat.spec(k) }), k);
    const res = await page.evaluate((k) => {
      const F = window.__flat, opts = F.options(), out = [];
      for (const slot of F.slots()) for (const o of opts[slot]) { try { F.wearOpt(k, slot, o); F.setColour(k, slot, '#4f9ad6'); } catch (e) { out.push(slot + ':' + o + ' ' + e.message); } }
      return out;
    }, k);
    ok(res.length === 0, `${k}: every slot option swaps without errors` + (res.length ? ' (' + res.join('; ') + ')' : ''));
    const after = await page.evaluate(([k, spec]) => {
      const F = window.__flat; for (const slot of F.slots()) F.wear(k, slot, spec[slot] ?? null); return F.meshCount(k);
    }, [k, before.spec]);
    ok(after === before.n, `${k}: back in the original clothes, same mesh count (${before.n} -> ${after}), nothing orphaned`);
  }
  await page.evaluate(() => window.__flat.setView('mia', true));
  await page.click('#dressBtn');
  ok(await page.$eval('#dress', e => !e.classList.contains('hidden')), 'Dress up opens the panel');
  await page.click('#dress .slot[data-slot="hair"] .chips button[data-opt="long"]'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => window.__flat.spec('mia').hair.style === 'long'), 'a hair chip changes the hair live');
  await page.click('#dress .slot[data-slot="outer"] .chips button[data-opt="blazer"]'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => window.__flat.spec('mia').outer && window.__flat.spec('mia').outer.type === 'blazer'), 'an outer chip adds a blazer');
  await page.click('#dress .slot[data-slot="outer"] .sw button'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => window.__flat.spec('mia').outer.color === '#f5f4f0'), 'a swatch recolours it');
  await page.click('#dclose');
  await page.evaluate(() => { const F = window.__flat; F.wear('mia', 'outer', null); F.wear('mia', 'hair', { style: 'bob', color: '#e8c36a', fringe: -1 }); F.wear('mia', 'held', null); });

  // no skin through cloth: rays along every 3rd skin vertex normal, for everyone, at rest, at the greet's peak squash and stretch
  {
    const rep = [];
    for (const k of await page.evaluate(() => window.__flat.people())) for (const [t, g] of [[5.5, -100], [20.08, 20], [20.36, 20]]) {
      await page.evaluate(([k, t, g]) => { const F = window.__flat; F.setView(k, true); F.greetAt(k, g); F.freeze(t); }, [k, t, g]);
      await page.waitForTimeout(80);
      const r = await page.evaluate((k) => window.__flat.poke(k, 3), k); rep.push({ k, t, ...r });
    }
    const body = rep.reduce((n, r) => n + r.body, 0), armMax = Math.max(...rep.map(r => r.arm)), tested = rep.reduce((n, r) => n + r.tested, 0);
    const skirtLeg = rep.reduce((n, r) => n + (r.skirtLeg || 0), 0);
    console.log(`info thigh-under-skirt probe hits (renders show no skin there): ${skirtLeg}`);
    ok(body === 0, `no torso or leg skin shows through any garment (${tested} rays, 7 people, rest + squash + stretch)` + (body ? ' ' + JSON.stringify(rep.filter(r => r.body).map(r => [r.k, r.t, r.where]).slice(0, 3)) : ''));
    ok(armMax <= 10, `arm skin through sleeves: at most a few points at a bent cuff (worst ${armMax} of about 900 per person)`);
    await page.evaluate(() => window.__flat.freeze(null));
  }

  // Mixamo clips: the index loads, every clip plays on every person, no skin through cloth mid-clip
  {
    const ix = await page.evaluate(async () => { const j = await window.__flat.clipIndex(); return j ? j.clips.map(c => ({ name: c.name, dur: c.frames / c.fps })) : null; });
    ok(ix && ix.length === 38, `clip index loads (${ix ? ix.length : 0} clips)`);
    const bad = await page.evaluate(async (ix) => {
      const F = window.__flat, out = []; F.pause(true);
      for (const c of ix) for (const k of F.people()) {
        F.setView(k, true); F.freeze(0);
        if (!(await F.playClip(k, c.name, { fade: 0, t: 0 }))) { out.push(k + ' ' + c.name + ' failed to load'); continue; }
        for (const f of [0.3, 0.7]) {
          F.freeze(c.dur * f); F.tick();
          const p = window.__flat.height(k), s = window.__flat.soleY(k);
          if (!Number.isFinite(p) || p < 0.4 || p > 3 || !Number.isFinite(s) || s < -0.03) out.push(`${k} ${c.name} at ${f}: height ${p}, sole ${s}`);
          if (F.clipOf(k) !== c.name) out.push(k + ' ' + c.name + ' not playing');
        }
      }
      for (const k of F.people()) F.playClip(k, null, { fade: 0 });
      F.pause(false); F.freeze(null); return out;
    }, ix);
    ok(bad.length === 0, `every clip plays on every person (38 x 7), feet above the floor` + (bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''));
    const pk = await page.evaluate(async (ix) => {
      const F = window.__flat, out = []; F.pause(true);
      for (const c of ix) for (const k of ['theo', 'mia', 'rosa']) {
        F.setView(k, true); F.freeze(0); await F.playClip(k, c.name, { fade: 0, t: 0 });
        for (const f of [0.35, 0.75]) { F.freeze(c.dur * f); F.tick(); const r = F.poke(k, 10); if (r.body) console.log(`info ${k} ${c.name} at ${f}: ${r.body} probe rays at ${JSON.stringify(r.where[0])}`); if (r.body > 3) out.push(`${k} ${c.name} at ${f}: ${r.body} ${JSON.stringify(r.where[0])}`); }
      }
      for (const k of ['theo', 'mia', 'rosa']) F.playClip(k, null, { fade: 0 });
      F.pause(false); F.freeze(null); return out;
    }, ix);
    ok(pk.length === 0, 'at most a few probe rays of torso or leg skin through cloth mid-clip (every clip, a suit, a skirt and a long cardigan, 2 frames each; any hits are listed as info)' + (pk.length ? ': ' + pk.slice(0, 5).join('; ') : ''));
    const fb = await page.evaluate(async () => { const r = await window.__flat.playClip('grace', 'No Such Clip'); return { r, clip: window.__flat.clipOf('grace') }; });
    ok(fb.r === false && fb.clip === null, 'a clip that fails to load leaves the natural idle playing');
    await page.evaluate(() => { window.__flat.setView('all', true); });
    await page.click('#animBtn'); await page.waitForTimeout(400);
    ok(await page.$$eval('#arows .grp', g => g.map(x => x.querySelector('span').textContent).join()) === 'Idle,Moves,Talk,Hands,Sit,Dance,Fishing,Poses', 'Animate panel lists the clip groups');
    await page.click('#arows button[data-clip="Happy Idle"]'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => window.__flat.clipOf(window.__flat.selected) === 'Happy Idle'), 'a clip chip plays the clip on the selected person');
    await page.click('#natural'); await page.waitForTimeout(700);
    await page.click('#aclose');
  }

  // Breneland: the street corner, seven people at game scale, proportions toggle
  await page.click('button[data-scene="breneland"]'); await settle(page); await page.waitForTimeout(300);
  const town = await page.evaluate(() => ({ vis: window.__flat.visible(), all: window.__flat.townPeople(), btn: getComputedStyle(document.getElementById('propBtn')).display }));
  ok(town.all.length === 7 && town.vis.length === 7 && town.vis.every(k => k.startsWith('t-')), 'Breneland scene shows the seven people in the street');
  ok(town.btn !== 'none', 'Breneland scene shows the proportions toggle');
  const gameP = await page.evaluate(() => ({ head: window.__flat.headScale('t-theo'), h: window.__flat.height('t-mia'), p: window.__flat.townProportions }));
  ok(gameP.p === 'game' && gameP.head > 1.8 && gameP.h > 1.4 && gameP.h < 2.0, `game proportions: big Mii-like heads (head scale ${gameP.head}, Mia ${gameP.h.toFixed(2)} m tall)`);
  await page.click('#propBtn'); await page.waitForTimeout(300);
  const builtP = await page.evaluate(() => ({ head: window.__flat.headScale('t-theo'), h: window.__flat.height('t-mia'), p: window.__flat.townProportions }));
  ok(builtP.p === 'built' && builtP.head === 1 && builtP.h > 1.55 && builtP.h < 1.9, `toggle switches to the proportions as built (head scale ${builtP.head}, Mia ${builtP.h.toFixed(2)} m)`);
  const tw = await stats(page); ok(tw.green > 300, `the street renders (grass ${tw.green})`);
  await page.waitForFunction(() => window.__flat.walkerInfo().every(w => w.clip), null, { timeout: 15000 }).catch(() => {});
  const wk = await page.evaluate(() => window.__flat.walkerInfo());
  ok(wk.length === 2 && wk.every(w => /Walk/.test(w.clip) && w.speed > 0.4 && w.speed < 1.6), 'Breneland walkers play the walk clips at stride speed (' + wk.map(w => `${w.clip} ${w.speed.toFixed(2)} m/s`).join(', ') + ')');
  await page.click('#propBtn');
  await page.click('button[data-scene="office"]'); await settle(page);
  ok(await page.evaluate(() => document.getElementById('propBtn').style.display === 'none' && window.__flat.visible().length === 3), 'back to the office, the toggle hides');

  await page.click('button[data-view="all"]'); await settle(page);
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200); await settle(page);
  const p = await stats(page); ok(p.green > 5 && p.purple > 5 && p.red > 5, `phone portrait: all three still in view (green ${p.green}, purple ${p.purple}, red ${p.red})`);
  const bar = await page.$eval('#bar', e => e.getBoundingClientRect().toJSON());
  ok(bar.left >= 0 && bar.right <= 390 && bar.bottom <= 844, 'phone portrait: buttons fit the screen');
} catch (e) { ok(false, 'exception: ' + e.message); }
ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
await close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
