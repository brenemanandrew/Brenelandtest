// Breneland flat-style bodies: the look. A player's or a townsperson's look (human.js avatarLook's shape) -> a flat-style
// spec for flatstyle.js makePerson. Every key is optional; each missing pick has one fixed default, so the same look always
// builds the same person on every screen.
//
// The flat keys travel in profile.look.fl (kept small for the network):
//   fl.base  'm' | 'f'            the body (for look.body 'nb': which of the two bases; otherwise from look.body)
//   fl.age   'adult' | 'kid'
//   fl.build 'average' | 'athletic' | 'plus'
//   fl.face  a FACE_SHAPES key (classic, round, oval, heart, long, soft, square, angular)
//   fl.beard none | stubble | mustache | goatee | chinstrap | full
//   fl.hair  a flat hair style (none, buzz, swept, curly, bob, long, longcurly)
//   fl.expr  neutral | smile | open | laugh
//   fl.out   'casual' | 'smart' | 'cozy'  (a starter outfit) and fl.col [top, outer, bottom, shoes] (#rrggbb each)
// Everything else comes from the classic look the game already keeps (skin, hair colour, shirt, pants, shoes, hat, glasses,
// acc, outfit, facialHair, faceShape, build, height, body), so an older page that does not know 'flat' still draws the same
// person as a classic body from the same profile.

export const FLAT_BUILDS = { average: 0.3, athletic: 0.08, plus: 0.85 };
export const FLAT_FACES = ['classic', 'round', 'oval', 'heart', 'long', 'soft', 'square', 'angular'];
export const FLAT_BEARDS = ['none', 'stubble', 'mustache', 'goatee', 'chinstrap', 'full'];
export const FLAT_HAIRS = ['none', 'buzz', 'swept', 'curly', 'bob', 'long', 'longcurly'];
export const FLAT_EXPRS = ['neutral', 'smile', 'open', 'laugh'];
export const FLAT_OUTFITS = ['casual', 'smart', 'cozy'];
const HEX = /^#[0-9a-f]{6}$/i, hex = (v, d) => (typeof v === 'string' && HEX.test(v) ? v : d);
const pick = (list, v, d) => (list.includes(v) ? v : d);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// the game's vocabularies -> the flat ones
const HAIR_OF = { short: 'swept', buzz: 'buzz', spiky: 'swept', side: 'swept', bob: 'bob', long: 'long', pony: 'long', pigtails: 'bob', bun: 'bob', curly: 'curly', afro: 'curly',
  mohawk: 'buzz', balding: 'buzz', wavy: 'swept', sidepart: 'swept', pompadour: 'swept', shag: 'bob', tiedback: 'long', bald: 'none' };
const BEARD_OF = { none: 'none', stubble: 'stubble', mustache: 'mustache', goatee: 'goatee', beard: 'full', scruff: 'goatee', vandyke: 'goatee', boxed: 'full', chinstrap: 'chinstrap', longbeard: 'full', muttonchops: 'chinstrap' };
const GLASSES_OF = { round: 'round', square: 'rect', shades: 'shades' };
const HAT_OF = { cap: 'cap', capback: 'capback', beanie: 'beanie', sunhat: 'sunhat', bow: 'bow', tophat: 'tophat', crown: 'crown', fedora: 'fedora', party: 'partyhat', straw: 'straw', headband: 'headband', chef: 'chef',
  mailcap: 'mailcap', flatcap: 'flatcap', hood: 'hood', sagehood: 'hood' };
const ACC_OF = { scarf: 'scarf', backpack: 'backpack', bowtie: 'bowtie', headphones: 'headphones', satchel: 'satchel' };
const FACE_OF = { round: 'round', oval: 'oval', square: 'square', heart: 'heart', long: 'long', soft: 'soft', angular: 'angular' };

/** the starter outfits (Andrew's three): each piece and its default colour; fl.col overrides in order [top, outer, bottom, shoes] */
export const STARTER = {
  casual: { top: { type: 'tee', color: '#f5f4f0' }, outer: null, bottom: { type: 'trousers', color: '#29406a' }, shoes: '#f1eee6' },
  smart: { top: { type: 'shirt', color: '#f5f4f0' }, outer: { type: 'blazer', color: '#2b2d33' }, bottom: { type: 'trousers', color: '#3a3d44' }, shoes: '#3b302c', belt: { color: '#6b4a2e' } },
  cozy: { top: { type: 'vneck', color: '#eab34a' }, outer: { type: 'cardigan', color: '#7d4ba0' }, bottom: { type: 'wide', color: '#6d4a39' }, shoes: '#3b302c' },
};

// a classic outfit -> flat pieces (shirt is the main colour, inner the layer under it, pants the bottoms)
function classicOutfit(look, female) {
  const shirt = hex(look.shirt, '#e0574f'), inner = hex(look.inner, '#f2f0ea'), pants = hex(look.pants, '#34405e');
  const skirt = look.bottoms === 'skirt' || look.outfit === 'skirt' || look.outfit === 'dress' || look.outfit === 'gown';
  const bottom = { type: skirt ? 'skirt' : look.bottoms === 'wide' ? 'wide' : 'trousers', color: look.outfit === 'dress' || look.outfit === 'gown' ? shirt : pants };
  switch (look.outfit) {
    case 'hoodie': return { top: { type: 'tee', color: inner }, outer: { type: 'cardigan', color: shirt }, bottom };
    case 'overalls': return { top: { type: 'tee', color: shirt }, outer: null, bottom: Object.assign(bottom, { type: 'trousers' }), belt: { color: pants } };
    case 'dress': case 'gown': return { top: { type: 'blouse', color: shirt }, outer: null, bottom };
    case 'coat': return { top: { type: female ? 'blouse' : 'shirt', color: inner }, outer: { type: 'longcardigan', color: shirt }, bottom };
    case 'tank': return { top: { type: 'sleeveless', color: shirt }, outer: null, bottom };
    case 'suit': case 'tux': return { top: { type: 'shirt', color: look.outfit === 'tux' ? '#f8f8f4' : inner }, outer: { type: 'blazer', color: look.outfit === 'tux' ? '#1d1d22' : shirt }, bottom, tie: look.tie && look.tie !== 'none' ? hex(look.tieColor, '#7a1f2a') : null };
    case 'blazer': case 'jacket': return { top: { type: 'shirt', color: inner }, outer: { type: 'blazer', color: shirt }, bottom };
    case 'vest': return { top: { type: 'shirt', color: inner }, outer: { type: 'cardigan', color: shirt }, bottom };
    default: return { top: { type: female ? 'blouse' : 'tee', color: shirt }, outer: null, bottom };
  }
}

/** look (avatarLook's, or an NPC's look) -> flatstyle spec */
export function flatSpec(look = {}) {
  const fl = look.fl || {};
  const base = fl.base === 'f' || fl.base === 'm' ? fl.base : look.body === 'f' ? 'f' : look.body === 'm' ? 'm' : (look.shape ?? 0.5) > 0.6 ? 'f' : 'm';
  const h = typeof look.height === 'number' ? look.height : 0.5;
  const kid = fl.age === 'kid' || (fl.age !== 'adult' && (h < 0.22 || (typeof look.scale === 'number' && look.scale < 0.9)));
  const female = base === 'f';
  const build = fl.build in FLAT_BUILDS ? FLAT_BUILDS[fl.build] : clamp((typeof look.build === 'number' ? look.build : 0.4) * 1.05 - 0.12, 0, 1.1);
  const hairCol = hex(look.hair, '#4a3020');
  const hairStyle = pick(FLAT_HAIRS, fl.hair, HAIR_OF[look.hairStyle] || (female ? 'bob' : 'swept'));
  const beard = kid ? 'none' : pick(FLAT_BEARDS, fl.beard, BEARD_OF[look.facialHair] || 'none');
  const pieces = fl.out in STARTER ? JSON.parse(JSON.stringify(STARTER[fl.out])) : classicOutfit(look, female);
  if (Array.isArray(fl.col)) {
    const [a, b, c, d] = fl.col;
    if (pieces.top && HEX.test(a || '')) pieces.top.color = a; if (pieces.outer && HEX.test(b || '')) pieces.outer.color = b;
    if (pieces.bottom && HEX.test(c || '')) pieces.bottom.color = c; if (HEX.test(d || '')) pieces.shoes = d;
  }
  const hat = HAT_OF[look.hat] || null, acc = ACC_OF[look.acc] || ACC_OF[look.accessory] || null,   // (an NPC's worn look.accessory: backpack, satchel, headphones, scarf)
    glasses = GLASSES_OF[look.glasses] || null;
  return {
    name: look.name, sex: base, age: kid ? 'kid' : 'adult', build, proportions: 'game', detail: 0.5,   // (game bodies: every surface at half the viewer's rings and segments)
    height: kid ? 1 : clamp(0.94 + (h - 0.5) * 0.22, 0.85, 1.06),
    faceShape: pick(FLAT_FACES, fl.face, FACE_OF[look.faceShape] || (kid ? 'round' : 'classic')),
    skin: hex(look.skin, '#e9b892'),
    hair: hairStyle === 'none' ? null : { style: hairStyle, color: hairCol },
    beard: beard === 'none' ? null : { style: beard, color: hex(look.facialHairColor, hairCol) },
    headwear: hat ? { type: hat, color: hex(look.hatColor, undefined) } : null,
    glasses: glasses ? { shape: glasses, color: '#2b2526' } : null,
    acc: acc ? { type: acc, color: hex(look.accColor, '#c0463c') } : null,
    top: pieces.top, outer: pieces.outer || null, bottom: pieces.bottom, belt: pieces.belt || null,
    tie: pieces.tie || null, shoes: hex(look.shoes, pieces.shoes || '#3a2f2a'),
    face: { expression: pick(FLAT_EXPRS, fl.expr, 'smile'), lips: null, blush: !!look.blush, look: 0 },
    pose: { left: 'rest', right: 'rest', turn: 0 }, anim: {},
  };
}
export const isFlatLook = (look) => !!look && look.kind === 'flat';

// A player's flat picks are saved as plain keys in profile.look (strings only, so the server's look check and its key limit
// treat them like the pk* keys): flBase, flBuild, flFace, flBeard, flHair, flExpr, flOut and the starter outfit's colours flTop,
// flOuter, flBottom, flShoes. avatarLook (human.js, patched) turns them into look.fl with flOf. A look that already carries an
// fl object (an NPC) keeps it.
export const FL_KEYS = ['flBase', 'flBuild', 'flFace', 'flBeard', 'flHair', 'flExpr', 'flOut', 'flTop', 'flOuter', 'flBottom', 'flShoes'];
export function flOf(look = {}) {
  if (look.fl && typeof look.fl === 'object') return look.fl;
  const s = (v) => (typeof v === 'string' ? v : undefined), c = (v) => (typeof v === 'string' && HEX.test(v) ? v : undefined);
  return { base: s(look.flBase), build: s(look.flBuild), face: s(look.flFace), beard: s(look.flBeard), hair: s(look.flHair), expr: s(look.flExpr), out: s(look.flOut),
    col: [c(look.flTop), c(look.flOuter), c(look.flBottom), c(look.flShoes)] };
}
// what an older page (no flat bodies) draws from the same look: the nearest classic hair, facial hair, face and outfit
export const CLASSIC_HAIR = { none: 'bald', buzz: 'buzz', swept: 'short', curly: 'curly', bob: 'bob', long: 'long', longcurly: 'long' };
export const CLASSIC_BEARD = { none: undefined, stubble: 'stubble', mustache: 'mustache', goatee: 'goatee', chinstrap: 'chinstrap', full: 'beard' };
export const CLASSIC_OUTFIT = { casual: undefined, smart: 'blazer', cozy: 'hoodie' };
