// Quick checks of the flat package's plain logic (no browser): node tools/flat-unit.mjs [js folder]
// The switches and the NPC rule (flat-switch.js, flat-npcs.js), a creator-saved look turning into a flat spec (flat-look.js).
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const dir = path.resolve(process.argv[2] || path.join(path.dirname(new URL(import.meta.url).pathname), '..'));
const imp = (f) => import(pathToFileURL(path.join(dir, f)).href);
const { FLAT } = await imp('flat-switch.js'); const { isFlatNpc, LEGACY_NPCS } = await imp('flat-npcs.js'); const { flOf, flatSpec, FL_KEYS } = await imp('flat-look.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
ok(FLAT.on && FLAT.players && FLAT.newNpcs && !FLAT.townsfolk, 'ship defaults: master on, players on, new NPCs on, existing townsfolk off');
ok(!isFlatNpc('kevin', { kind: 'human' }) && !isFlatNpc('tess') && !isFlatNpc(null), 'existing NPCs (and NPCs with no table id) stay classic');
ok(isFlatNpc('newbie', { kind: 'human' }) && isFlatNpc('newbie'), 'a new NPC id builds flat by default');
ok(!isFlatNpc('newbie', { kind: 'human', flat: false }), 'a new NPC with flat: false stays classic');
ok(isFlatNpc('kevin', { kind: 'human', flat: true }), 'an existing NPC with flat: true builds flat');
FLAT.townsfolk = true; ok(isFlatNpc('kevin', {}) && !isFlatNpc('sprinkles', {}), 'townsfolk switch: the existing people go flat (not the unicorns and dogs)'); FLAT.townsfolk = false;
FLAT.on = false; ok(!isFlatNpc('newbie') && !isFlatNpc('kevin', { flat: true }), 'master off: no NPC is flat'); FLAT.on = true;
ok(LEGACY_NPCS.size === 51, `the legacy list has the Drive copy's 49 table ids plus Tess and Rudy (${LEGACY_NPCS.size})`);
const saved = { kind: 'flat', body: 'm', flBuild: 'average', flFace: 'square', flBeard: 'chinstrap', flHair: 'curly', flExpr: 'smile', flOut: 'smart', flTop: '#f5f4f0', flOuter: '#7d4ba0' };
const fl = flOf(saved), sp = flatSpec({ ...saved, fl, skin: '#e7bc96', hair: '#4a3020' });
ok(fl.face === 'square' && fl.col[1] === '#7d4ba0' && FL_KEYS.length === 11, 'flOf turns the saved fl* keys into look.fl');
ok(sp.faceShape === 'square' && sp.beard.style === 'chinstrap' && sp.hair.style === 'curly' && sp.outer.type === 'blazer' && sp.outer.color === '#7d4ba0', 'a creator-saved look gives the flat spec it asked for');
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
