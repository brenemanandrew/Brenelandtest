// Checks of the phone shop: the phone model, the hold and the pose, Dale and his stand, the buy flow (Node), then the demo page in a
// headless browser (the stand, the overlay, buying, phone-sized, the phone at the ear). Run: node kit/phone-shop/test.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { threeDir, THREE_VERSION } from './three-cache.mjs';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), KIT = path.dirname(HERE);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const TD = await threeDir();
const THREE = await import(pathToFileURL(path.join(TD, 'three.module.js')).href);
const PM = await import(pathToFileURL(path.join(HERE, 'phone-model.js')).href);
const V = await import(pathToFileURL(path.join(HERE, 'vendor.js')).href);
const { POSE_NAMES } = await import(pathToFileURL(path.join(KIT, 'personality', 'personality.js')).href);

// ---- the files
for (const f of ['phone-model.js', 'vendor.js', 'demo.html', 'FINDINGS.md']) {
  const s = fs.readFileSync(path.join(HERE, f), 'utf8');
  ok(!s.includes('\u2014'), f + ': no em dashes');
  if (f.endsWith('.js')) ok(!/fetch\(|XMLHttpRequest|WebSocket|import\(/.test(s.replace(/\/\/.*$/gm, '')), f + ': no network calls');
}

// ---- colours and the model
const ids = PM.COLOURS.map(c => c.id);
ok(['blue', 'green', 'red', 'indigo', 'violet'].every(c => ids.includes(c)) && ids.length >= 8, 'colours: ' + ids.join(', '));
ok(new Set(ids).size === ids.length && new Set(PM.COLOURS.map(c => c.hex)).size === ids.length && PM.COLOURS.every(c => /^#[0-9a-f]{6}$/i.test(c.hex) && c.name), 'every colour has its own id, name and hex');
const made = [];
const mat = { toon: (c, o) => { made.push(c); return new THREE.MeshToonMaterial({ color: c }); }, glow: c => new THREE.MeshBasicMaterial({ color: c }) };
const ph = PM.makePhone(THREE, 'indigo', { mat });
const bb = new THREE.Box3().setFromObject(ph), sz = bb.getSize(new THREE.Vector3());
ok(Math.abs(sz.y - PM.PHONE_SIZE.h) < 0.01 && Math.abs(sz.x - PM.PHONE_SIZE.w) < 0.01 && sz.z < 0.03, `phone size ${sz.x.toFixed(3)} x ${sz.y.toFixed(3)} x ${sz.z.toFixed(3)} m (game scale: forearm about 0.19 m)`);
ok(made.includes('#4b4fb0'), 'the body uses the injected toon factory in the colour\'s hex');
const P = ph.userData.parts; ok(P.body && P.screen && P.bump && P.lenses.length === 2 && P.button, 'slab, screen, camera bump with lenses, side button');
ok(P.bump.position.z < 0 && P.screen.position.z > 0, 'screen on the front (+z), camera bump on the back');
ph.userData.setLit(true); const litMat = P.screen.material; ph.userData.setLit(false);
ok(litMat.isMeshBasicMaterial && P.screen.material !== litMat, 'the screen lights up (glow) and goes dark again');
ok(PM.makePhone(THREE, 'nope').userData.colour === 'custom' && PM.colourOfItem('phone-teal').id === 'teal' && PM.itemIdOf('red') === 'phone-red', 'item ids phone-<colour>, unknown colour falls back');

// ---- holding it
const human = { root: new THREE.Group(), handR: new THREE.Object3D(), handL: new THREE.Object3D() }; human.root.add(human.handR, human.handL);
let off = PM.attachPhone(THREE, human, ph); ok(ph.parent === human.handR && ph.userData.heldBy === 'anchor', 'attach: into a Human\'s handR anchor (human.js setHeld\'s place)');
off(); ok(ph.parent === null, 'detach: out of the hand');
const rig = new THREE.Group(), hip = new THREE.Bone(), hand = new THREE.Bone(); hip.name = 'mixamorigHips'; hand.name = 'mixamorigRightHand'; rig.add(hip); hip.add(hand);
off = PM.attachPhone(THREE, rig, ph); ok(ph.parent === hand && ph.userData.heldBy === 'bone', 'attach: onto a skinned body\'s RightHand bone (Mixamo names)'); off();
PM.attachPhone(THREE, human, ph, { side: 'left' }); ok(ph.parent === human.handL, 'left hand too'); ph.removeFromParent();

// ---- the pose overlay
const pose = { rsw: 0.06, rab: 0.14, raz: 0, rel: 0.32, rtw: 0, rca: 0.2, rgrip: 0.24, rik: 1, rpoint: 0, rpalm: 0, lsw: 0.3, hrz: 0, hry: 0 };
const p0 = { ...pose }; PM.applyPhonePose(p0, 0); ok(JSON.stringify(p0) === JSON.stringify(pose), 'k = 0 changes nothing');
const p1 = { ...pose }; PM.applyPhonePose(p1, 1);
ok(p1.rsw === PM.PHONE_POSE.sw && p1.rab === PM.PHONE_POSE.ab && p1.rel === PM.PHONE_POSE.el && p1.rtw === PM.PHONE_POSE.tw && p1.rik === 0, 'k = 1: the right arm takes the phone channels (sw ab el tw), IK off');
ok(p1.lsw === 0.3, 'the other arm is left alone');
const ph5 = { ...pose }; PM.applyPhonePose(ph5, 0.5); ok(Math.abs(ph5.rsw - (0.06 + PM.PHONE_POSE.sw) / 2) < 1e-9, 'blends by k');
const pl = { lsw: 0, lab: 0, laz: 0, lel: 0, ltw: 0, lca: 0, lgrip: 0, hrz: 0, hry: 0 }; PM.applyPhonePose(pl, 1, 'l');
ok(pl.lsw === PM.PHONE_POSE.sw && pl.ltw === -PM.PHONE_POSE.tw && pl.hrz === -PM.PHONE_POSE.hrz, 'left-handed: mirrored twist and head roll');
ok(['sw', 'ab', 'el', 'tw'].every(k => Number.isFinite(PM.PHONE_POSE[k])) && PM.PHONE_SKIP_POSES.has('swim'), 'pose channels are bodies-poses.js names; skip list for swim, climb...');

// ---- Dale
const D = V.DALE;
const emotes = Object.values(D.reactions).flat().map(l => l.emote).filter(Boolean);
ok(emotes.every(e => POSE_NAMES.includes(e)) && D.routine.every(s => !s.anim || POSE_NAMES.includes(s.anim)), 'Dale: every emote and routine pose is a game pose');
ok(['greeted', 'bumped', 'gift', 'player-wave', 'player-runs-past', 'rain', 'night', 'ignored'].every(e => D.reactions[e] && D.reactions[e].length), 'Dale reacts to the core events');
ok(['greeting', 'pitch', 'sold', 'cannotAfford', 'alreadyOwns', 'closing', 'closed'].every(k => V.SHOP_LINES[k].length) && ids.every(id => V.SHOP_LINES.colours[id] && V.SHOP_LINES.colours[id].length), 'shop lines: greeting, pitch, colour talk for every colour, sold, cannot afford, already owns, closing');
const st = V.standStateAt;
ok(st(12, 2) === 'open' && st(9.75, 2) === 'setting-up' && st(19.2, 2) === 'packing' && st(23, 2) === 'closed' && st(3, 3) === 'closed', 'Tuesday: setting up 9:30, open 10 to 7, packing up, closed at night');
ok(st(10.5, 0) === 'closed' && st(12, 0) === 'open' && st(17.2, 0) === 'packing', 'Sunday: 11:30 to 5');
ok(V.opensAt(20, 2) === '10 am' && V.opensAt(9, 0) === '11:30 am' && V.opensAt(21, 6) === '11:30 am', 'opensAt: "10 am", Saturday night -> Sunday "11:30 am"');
ok(V.PRICE > 10 && V.PRICE <= 50, 'price ' + V.PRICE + ' fish: above the wreath (10) and clothes (3-8), under lib/clothing.js\'s 50 cap');
const w0 = V.standToWorld(0, 0), wc = V.standToWorld(...V.STAND.local.customer);
ok(w0.x === V.STAND.x && w0.z === V.STAND.z && wc.x < V.STAND.x && wc.z < V.STAND.z, 'the customer spot is toward the junction (north-west of the stand)');
ok(V.STAND.x > -100 + 1.2 && V.STAND.z > -119 + 1.2 && V.STAND.x < -94.5 - 1.2, 'the stand is on the corner\'s grass, clear of both sidewalks and the first Maple Row house');

// ---- the stand model
const stand = V.makeStand(THREE, { mat });
ok(stand.userData.phones.length === ids.length && stand.userData.phones.every((p, i) => p.userData.colour === ids[i]), 'the display shows a phone in every colour');
const sb = new THREE.Box3().setFromObject(stand).getSize(new THREE.Vector3());
ok(sb.x > 1.8 && sb.x < 2.6 && sb.y > 2.2 && sb.y < 3.0, `stand size ${sb.x.toFixed(2)} x ${sb.y.toFixed(2)} x ${sb.z.toFixed(2)} m`);
stand.userData.setOpen(false);
ok(!stand.userData.parts.display.visible && stand.userData.parts.tarp.visible && stand.userData.parts.canopy.scale.z < 0.5, 'closed: phones packed away, tarp on, awning folded');
stand.userData.setOpen(true); ok(stand.userData.parts.display.visible && !stand.userData.parts.tarp.visible, 'open again');

// ---- buying (Node, no DOM): the adapters as the game's would behave
let hour = 12, day = 2;
const wallet = V.memoryWallet(10), inv = V.memoryInventory();
const shop = new V.PhoneShop({ wallet, inventory: inv, hour: () => hour, day: () => day, name: () => 'Sam Smith' });
hour = 23; let r = await shop.buy('blue'); ok(!r.ok && r.why === 'closed' && /Back at 10 am/.test(r.line), 'closed at night: ' + r.line);
hour = 19.2; r = await shop.buy('blue'); ok(r.why === 'closed' && /Packing|Closing/.test(r.line), 'packing up: ' + r.line);
hour = 12; r = await shop.buy('blue'); ok(!r.ok && r.why === 'fish' && wallet.fish === 10 && /10|15/.test(r.line), 'too few fish: nothing taken; ' + r.line);
wallet.fish = 30; r = await shop.buy('blue');
ok(r.ok && wallet.fish === 30 - V.PRICE && inv.has('phone-blue') && wallet.log[0].reason === 'phone:blue', 'bought: ' + V.PRICE + ' fish spent (reason phone:blue), phone-blue given; ' + r.line);
ok(inv.carried() === 'phone-blue', 'the first phone goes straight in your pocket (carried)');
r = await shop.buy('blue'); ok(!r.ok && r.why === 'owned' && /Ridge Blue/.test(r.line), 'already owns that colour: ' + r.line);
wallet.fish = 60; r = await shop.buy('red'); ok(r.ok && inv.has('phone-red') && inv.carried() === 'phone-blue', 'a second colour: owned too, still carrying the first');
ok(shop.carry('red') && inv.carried() === 'phone-red', 'pick which phone to carry');
const deny = { balance: () => 99, spend: async () => false }; const s2 = new V.PhoneShop({ wallet: deny, inventory: V.memoryInventory(), hour: () => 12, day: () => 2 });
r = await s2.buy('green'); ok(!r.ok && r.why === 'fish', 'the wallet (the server) says no: no phone given');
const lines = new Set(); for (let i = 0; i < 6; i++) lines.add(shop.say('greeting')); ok(lines.size >= 2 && [...lines].every(l => !/\{/.test(l)), 'greetings vary and every template is filled');

// ---- the demo page
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.md': 'text/plain' };
const srv = http.createServer((q, res) => { const f = path.join(KIT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(KIT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 900, height: 760 } });
await pg.route(`**/three@${THREE_VERSION}/build/*`, route => { const f = path.join(TD, path.basename(new URL(route.request().url()).pathname)); route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) }); });
const errs = []; pg.on('pageerror', e => errs.push(e.message));
const until = (fn, arg, ms = 4000) => pg.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
try {
  await pg.goto(`http://127.0.0.1:${srv.address().port}/phone-shop/demo.html`);
  ok(await until(() => window.__ready, null, 15000), 'demo: the 3D page loads (three r181)');
  ok(await pg.evaluate(() => window.__demo.stand.userData.phones.length === window.__demo.COLOURS.length && window.__demo.stand.userData.open), 'demo: the stand is up with every colour on show');
  await pg.click('#shop');
  ok(await until(() => document.querySelector('.dps:not([hidden])')), 'demo: talking to Dale opens the shop overlay');
  ok(await pg.$$eval('.dps .tile', t => t.length) === ids.length, 'demo: a tile per colour');
  ok(/25 fish/.test(await pg.textContent('.dps .tile')) && /8 fish/.test(await pg.textContent('.dps header .fish')), 'demo: the price in fish on every tile and your fish in the header');
  await pg.click('.dps .tile[data-id="violet"]');
  ok(/Violet/.test(await pg.textContent('.dps .say')), 'demo: picking a colour, Dale talks about it');
  await pg.click('.dps .dps-buy');
  ok(await until(() => /fish short|have 8|Kevin/.test(document.querySelector('.dps .say').textContent)), 'demo: too few fish: Dale says so');
  await pg.click('#fish'); await pg.click('#fish'); await pg.click('.dps .dps-buy');
  ok(await until(() => document.querySelector('.dps .tile[data-id="violet"] .mark.carry')), 'demo: bought: the violet tile says Carrying');
  ok(/Owned/.test(await pg.textContent('.dps .tile[data-id="violet"]')) && /3 fish/.test(await pg.textContent('.dps header .fish')), 'demo: Owned on the tile, 25 fish gone from the header');
  ok(/Carrying this one/.test(await pg.textContent('.dps .bar button')), 'demo: an owned colour offers Carry instead of Buy');
  await pg.evaluate(() => window.__demo.setHour(22));
  ok(await pg.evaluate(() => !window.__demo.stand.userData.open && document.querySelector('.dps .tile[data-id="red"]').click() === undefined), 'demo: at 10 pm the stand is packed away');
  ok(await pg.$eval('.dps .bar button', x => x.disabled && /Closed/.test(x.textContent)), 'demo: closed: Buy is off and says Closed');
  await pg.evaluate(() => window.__demo.setHour(12));
  // phone to the ear
  await pg.click('.dps-close');
  ok(await pg.$eval('.dps', e => getComputedStyle(e).display === 'none'), 'demo: Close really hides the overlay');
  await pg.evaluate(() => { window.__demo.snap = true; window.__demo.callStart(); window.__demo.closeUp(); window.__demo.renderNow(); });
  const geo = await pg.evaluate(() => {
    const { THREE, player, phone } = window.__demo; player.root.updateMatrixWorld(true);
    const local = v => player.root.worldToLocal(v.clone());
    const hand = local(player.handR.getWorldPosition(new THREE.Vector3())), ph = local(phone.getWorldPosition(new THREE.Vector3()));
    return { hand: hand.toArray(), phone: ph.toArray(), inHand: phone.parent === player.handR, lit: phone.userData.lit, colour: phone.userData.colour };
  });
  const ear = [-0.27, 1.58, 0.02], dEar = Math.hypot(...geo.hand.map((h, i) => h - ear[i]));
  ok(geo.inHand && geo.colour === 'violet' && geo.lit, 'call: the carried (violet) phone is in the right hand, its screen lit');
  ok(dEar < 0.12, `call: the hand is at the ear (${dEar.toFixed(3)} m from it on the stand-in arm)`);
  ok(Math.hypot(geo.phone[0] - ear[0], geo.phone[1] - ear[1], geo.phone[2] - ear[2]) < 0.16, 'call: the phone is beside the head');
  await pg.screenshot({ path: path.join(HERE, 'demo-call.png') });
  await pg.evaluate(() => { window.__demo.callEnd(); window.__demo.renderNow(); });
  ok(await until(() => !window.__demo.phone), 'hang up: the phone goes back in the pocket');
  // phone-sized
  await pg.click('#shop');
  await pg.setViewportSize({ width: 390, height: 760 }); await pg.waitForTimeout(150);
  const box = await pg.$eval('.dps', e => e.getBoundingClientRect().toJSON());
  ok(box.x >= -1 && box.x + box.width <= 391 && box.width >= 300, 'overlay fits a phone screen (' + Math.round(box.width) + ' px)');
  const small = await pg.$$eval('.dps button', bs => bs.filter(x => { const r = x.getBoundingClientRect(); return r.height && (r.height < 43 || r.width < 43); }).length);
  ok(small === 0, 'every button and tile is at least 44 px (thumbs)');
  await pg.screenshot({ path: path.join(HERE, 'demo-phone.png') });
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join('; ') : ''));
} finally { await b.close(); srv.close(); }
console.log(`\nphone-shop: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
