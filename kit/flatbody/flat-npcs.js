// Every townsperson as a flat-style body, keyed by the NPC's id (npc-looks.js NPCS, kids-roam.js's Tess and Rudy). The dogs
// and unicorns are left as they are. Each entry only says what the classic look cannot (which base, kid or grown-up, a face
// shape and facial hair that keep the character); the clothes, colours, hair colour, hats, glasses and accessories come from
// the NPC's own look (and what Andrew saves over it in the NPC Editor), through flatSpec.
//   flatNpcLook(id, look) -> the look to build (kind 'flat'), or the look unchanged when the NPC switch is off or the id is not here
import { FLAT } from './flat-switch.js';

export const FLAT_NPCS = {
  // the main folk
  kevin: { base: 'm', face: 'oval', beard: 'stubble', hair: 'swept' },            // sixty-odd, grey stubble, feathered grey hair
  mabel: { base: 'f', face: 'round', hair: 'bob' },                               // the Fish Shack, straw hat over a bun
  pat: { base: 'm', face: 'square' },                                             // the mail carrier, cap and satchel
  pete: { base: 'm', face: 'round', beard: 'mustache' },                          // Pepperoni Pete
  joyce: { base: 'f', face: 'soft', hair: 'bob' },                                // gardening, sun hat and glasses
  lou: { base: 'f', face: 'oval', build: 'athletic' },                            // out for a jog
  buddy: { base: 'm', face: 'round', beard: 'goatee', build: 'plus' },
  carol: { base: 'f', face: 'round' },
  marge: { base: 'f', face: 'round' },
  dev: { base: 'm', face: 'oval' },
  rosa: { base: 'f', face: 'heart' },
  bert: { base: 'm', face: 'square', beard: 'mustache' },
  kim: { base: 'f', face: 'heart' },
  tomas: { base: 'm', face: 'round' },
  ada: { base: 'f', face: 'heart' },
  walt: { base: 'm', face: 'angular', beard: 'full' },
  nia: { base: 'f', face: 'oval' },
  gusjr: { base: 'm', face: 'round' },
  lena: { base: 'f', face: 'long' },
  otis: { base: 'm', face: 'square', build: 'athletic' },
  jonah: { base: 'm', face: 'oval' },
  pip: { base: 'f', face: 'heart' },
  clem: { base: 'm', face: 'long' },
  bernie: { base: 'm', face: 'round', beard: 'mustache' },
  ivy: { base: 'f', face: 'oval' },
  hank: { base: 'm', face: 'square', beard: 'full' },
  zoe: { base: 'f', face: 'round' },
  raj: { base: 'm', face: 'oval' },
  mae: { base: 'f', face: 'soft' },
  // the mystery night cast
  detective: { base: 'm', face: 'square', beard: 'stubble' },
  professor: { base: 'm', face: 'long', beard: 'full' },
  reporter: { base: 'm', face: 'angular', beard: 'goatee' },
  cultist: { base: 'm', face: 'long' },
  dm: { base: 'm', face: 'long', beard: 'full' },
  // kids
  partykid: { base: 'f', age: 'kid', face: 'round' },
  tess: { base: 'f', age: 'kid', face: 'round' },
  rudy: { base: 'm', age: 'kid', face: 'round' },
  // the shops and stands
  priya: { base: 'f', face: 'oval' },
  dale: { base: 'm', face: 'square', beard: 'stubble' },                          // the phone stand
  sam: { base: 'm', face: 'round' },
  riley: { base: 'f', face: 'heart' },
  jo: { base: 'f', face: 'soft' },
  remy: { base: 'm', face: 'round' },
};

export function flatNpcLook(id, look = {}) {
  if (!FLAT.npcs || !FLAT_NPCS[id]) return look;
  return { ...look, kind: 'flat', fl: { ...FLAT_NPCS[id], ...(look.fl || {}) } };
}
export const isFlatNpc = (id) => FLAT.npcs && !!FLAT_NPCS[id];
