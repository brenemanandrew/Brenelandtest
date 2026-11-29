// Dale's Phones: the pop-up phone stand on the corner of Breneland Rd and Summit Rd. Players buy a phone with fish (the game's one
// currency) in one of ten colours; owning several is fine and you pick which one you carry. Four parts, one file:
//   DALE            his personality (kit/personality def: traits, a routine by the hour, reactions, phone small talk) + SHOP_LINES
//   standStateAt    open / setting-up / packing / closed, from his routine (pure: every screen agrees, like npcs-day.js)
//   makeStand       the stand as a procedural Three.js group in the game's toon look (table, awning, phone display, sign)
//   PhoneShop       the buy overlay (colour tiles, price in fish, Buy, owned and carried marks) over injected adapters:
//                     wallet    { balance() -> number | Promise<number>, spend(amount, reason) -> Promise<bool> }
//                     inventory { has(itemId), give(itemId), carried?() -> itemId | null, carry?(itemId) }
// No AI, no network of its own. The game's real hooks are in FINDINGS.md and README.md (lib/fishing.js api.fish.spend on the server,
// the clothing store's buy round trip on the client).
//
// In Breneland-Next copy personality.js next to this file and change the import below to './personality.js'.
import { townsfolk, Personality } from '../personality/personality.js';
import { COLOURS, colourOf, itemIdOf, colourOfItem, makePhone } from './phone-model.js';

// ---------------------------------------------------------------- price and place
// 25 fish. Peak Threads' clothes cost 3 to 8 fish (clothing-catalog.js), Mama Carol's wreath 10 (lib/wreaths.js), lib/clothing.js
// refuses anything over 50. Fish come one per catch (lib/fishing.js: at most one every 4 s, 3 a catch on Kevin's boat) or one per
// little job (lib/rewards.js, capped per day). A phone opens up a whole feature (far calls, townsfolk calling you), so it costs more
// than any shirt, about three outfits' worth or a good evening of fishing, but it stays in reach of a new player's first day.
// Every colour costs the same: the extra colours are for collectors, not a tax.
export const PRICE = 25;

// The corner (layout.js ROADS, world-town.js): Breneland Rd runs north-south at x -107.5 (9 m wide) from z -84 up to Summit Rd at
// z -126.5 (9 m wide), a T junction where you arrive in town. Its south-east corner is grass between the two sidewalks (Breneland Rd's
// east sidewalk ends at x -100, Summit Rd's south sidewalk at z -119) and the first Maple Row house (x -88, at most 13 m wide, so its
// west wall is no closer than x -94.5; its hedge starts at x -94). The stand stands there on the grass, its front to the junction.
// Why here: everyone walking up from home comes up Breneland Rd past it; the bus stop's bay and plaza are just across Breneland Rd
// (layout.js BUS_STOP); the post office and Kevin's Tool Crib face it across Summit Rd; the junction has zebras on every arm (road-net.js
// puts one across every side road's mouth) and a street sign at its south-west corner (-114.4, -119.8). Busy, central, never hidden.
// Region: inside layout.js REGIONS "Maple Row" (box x -110..60, z -122..-53); add { name: "Dale's Phones", x: -97.4, z: -116.4, r: 3.5 }
// before it to name the spot in the HUD. Not checked in the game: whether a street lamp (world-town.js addLamps, every 34 m) lands in
// this corner, and the exact ground height (terrain.js groundHeight).
export const STAND = {
  x: -97.4, z: -116.4, yaw: -3 * Math.PI / 4, // forward = (sin yaw, cos yaw): toward the junction's middle (-107.5, -126.5)
  area: 'Maple Row', corner: 'Breneland Rd and Summit Rd (south-east corner)',
  local: { vendor: [0, -0.7], customer: [0, 1.3] }, // in the stand's frame: where Dale stands, where you stand to buy (E within REACH)
  reach: 2.4,
};
export function standToWorld(lx, lz, s = STAND) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return { x: s.x + lx * c + lz * n, z: s.z - lx * n + lz * c }; }

// ---------------------------------------------------------------- Dale
// "Dialtone Dale". A cheerful gadget man who loves a colour chat. Lives in Maple Row (inferred, not in the game), walks to his corner.
const ALL = [1, 2, 3, 4, 5, 6], SUN = [0];
export const DALE = townsfolk({
  id: 'dale', name: 'Dale', role: "sells phones from a pop-up stand on the corner of Breneland Rd and Summit Rd ('Dialtone Dale')",
  traits: { friendly: 0.85, chatty: 0.8, grumpy: 0.1, shy: 0.05, energetic: 0.7, salesman: 0.9 },
  likes: ['coffee', 'battery', 'pizza', 'fish'], dislikes: ['rain', 'litter', 'puddle'],
  routine: [
    { days: ALL, h: 7.5, place: 'away', activity: 'at home', hidden: true },
    { days: ALL, h: 9.5, place: 'phone stand', activity: 'setting up the stand', anim: 'carry' },
    { days: ALL, h: 10, place: 'phone stand', activity: 'selling phones', anim: 'look' },
    { days: ALL, h: 13, place: 'phone stand', activity: 'selling phones over a sandwich', anim: 'drink' },
    { days: ALL, h: 13.5, place: 'phone stand', activity: 'selling phones, polishing screens', anim: 'tinker' },
    { days: ALL, h: 16, place: 'phone stand', activity: 'selling phones', anim: 'talk' },
    { days: ALL, h: 19, place: 'phone stand', activity: 'packing up the stand', anim: 'carry' },
    { days: ALL, h: 19.5, place: 'summit slice', activity: 'supper', anim: 'sit' },
    { days: ALL, h: 21, place: 'away', activity: 'home', hidden: true },
    { days: ALL, h: 22.5, place: 'away', activity: 'asleep', hidden: true },
    { days: SUN, h: 8.5, place: 'away', activity: 'at home', hidden: true },
    { days: SUN, h: 11, place: 'phone stand', activity: 'setting up the stand', anim: 'carry' },
    { days: SUN, h: 11.5, place: 'phone stand', activity: 'selling phones', anim: 'look' },
    { days: SUN, h: 17, place: 'phone stand', activity: 'packing up the stand', anim: 'carry' },
    { days: SUN, h: 17.5, place: 'summit square', activity: 'reading the paper', anim: 'read' },
    { days: SUN, h: 20, place: 'away', activity: 'home', hidden: true },
    { days: SUN, h: 22, place: 'away', activity: 'asleep', hidden: true },
  ],
  reactions: {
    greeted: [{ w: 3, line: '{greet}, {name}! Phones, phones, phones!', emote: 'wave', mood: 0.06, when: { activity: 'selling' } },
      { line: 'Hey {name}! Come have a look, every colour of the rainbow.', emote: 'point', mood: 0.06, when: { activity: 'selling' } },
      { line: 'New in town? You will want a phone. Trust Dale.', emote: 'point', mood: 0.08, when: { stranger: true } },
      { line: 'Give me two minutes, still unfolding the table.', emote: 'carry', when: { activity: 'setting' } },
      { line: 'Packing up, {name}. Back tomorrow!', emote: 'wave', when: { activity: 'packing' } },
      { line: 'Off the clock! Catch me at the corner tomorrow.', emote: 'shrug', when: { place: 'summit' } }],
    bumped: [{ line: 'Whoa, mind the display!', emote: 'startle', mood: -0.05 }, { w: 3, line: 'Easy! Those screens do not grow on trees.', emote: 'point', mood: -0.1, when: { repeat: true } }],
    'gift-liked': [{ line: '{item}? For me? That is a five-bar signal of a gift.', emote: 'cheer', mood: 0.25 }],
    rain: [{ line: 'Rain! Under the awning, folks, the phones are dry.', emote: 'point' }],
    night: [{ line: 'Night night, phones.', emote: 'stretch' }],
    'player-runs-past': [{ line: 'Slow down, you will miss the sale!', emote: 'laugh', when: { activity: 'selling' } }],
    'player-dance': [{ line: 'Ha! Ring ring, dance party!', emote: 'dance', mood: 0.08 }],
  },
  phone: {
    smallTalk: [{ lines: ['{name}! Dale here, from the phone stand. Just checking it works.', 'Loud and clear? Lovely.'],
      choices: [{ label: 'Loud and clear!', reply: 'That is what I like to hear. Bye now!', mood: 0.08 }, { label: 'Bit crackly', reply: 'Must be the hills. Bye!', mood: 0 }] }],
  },
});

// What he says at the stand ({name} the player, {colour} a colour's name, {price}, {need}, {have}, {opens}). Picked with his own
// seeded random (Personality), never twice in a row.
export const SHOP_LINES = {
  greeting: ['{greet}, {name}! Welcome to Dale\'s Phones.', 'Step right up, {name}! Every colour you can think of.', 'Hey {name}! Looking for a phone?'],
  pitch: ['Call your friends from anywhere in town. Even from the top of the water tower.', 'Townsfolk call you too. Kevin rings when the fish are biting.', `${PRICE} fish and it is yours for good.`],
  colours: {
    red: ['Cherry Red. Bold. Kevin says it scares the fish, I say it is a conversation starter.'],
    orange: ['Pumpkin Orange. You will never lose it in the grass.'],
    yellow: ['Sunny Yellow. Like a lemon you can call people on.'],
    green: ['Pine Green, the colour of the Blue Ridge in June.'],
    teal: ['Lake Teal. Same colour as Lake Tamakiya at noon. I checked.'],
    blue: ['Ridge Blue. A classic. My best seller.'],
    indigo: ['Night Indigo. Very mysterious. Very sharp.'],
    violet: ['Violet! Belinda says it goes with everything.'],
    pink: ['Bubblegum Pink. Cheerful, and it shows up in a photo.'],
    charcoal: ['Charcoal. Smart and simple, goes with any outfit.'],
  },
  sold: ['There you go, {name}! One {colour} phone. Give somebody a ring.', 'Sold! The {colour} suits you. Happy calling!', 'A fine choice. The {colour} one is all yours.'],
  cannotAfford: ['That one is {price} fish, and you have {have}. Kevin at the pier will get you fishing.', 'Ah, {need} fish short. The lake is right there, {name}!'],
  alreadyOwns: ['You already have the {colour} one! How about another colour?', 'That {colour} is already in your pocket, {name}.'],
  carry: ['Switched! You are carrying the {colour} one now.'],
  closing: ['Packing up for the night, {name}. Back tomorrow at {opens}!', 'Closing time! Come back tomorrow, the phones will be here.'],
  closed: ['Closed. Back at {opens}.'],
  bye: ['Come back any time!', 'Keep in touch, {name}!'],
};

// ---------------------------------------------------------------- the stand's state (pure)
const wrap24 = h => ((h % 24) + 24) % 24;
let _dale = null;
const dale = () => _dale || (_dale = new Personality(DALE, { seed: 1 }));
/** 'open' | 'setting-up' | 'packing' | 'closed' at this hour (0..24, Eastern, like Peak Threads) and weekday (0 Sunday). */
export function standStateAt(hour, day = null) {
  const r = dale().routineAt(wrap24(hour), day);
  if (r.place !== 'phone stand') return 'closed';
  return /^setting/.test(r.activity) ? 'setting-up' : /^packing/.test(r.activity) ? 'packing' : 'open';
}
export const standOpenAt = (hour, day = null) => standStateAt(hour, day) === 'open';
/** when it opens next, as words ("10 am", "11:30 am") */
export function opensAt(hour, day = null) {
  const r = DALE.routine; let d = day ?? 1, h = wrap24(hour);
  for (let i = 0; i < 8; i++, d = (d + 1) % 7, h = 0) {
    const s = r.filter(x => (!x.days || x.days.includes(d)) && x.place === 'phone stand' && /^selling/.test(x.activity) && x.h > h).sort((a, b) => a.h - b.h)[0];
    if (s && !(i === 0 && standOpenAt(hour, day))) { const hh = Math.floor(s.h), mm = Math.round((s.h - hh) * 60); return `${((hh + 11) % 12) + 1}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${hh < 12 ? 'am' : 'pm'}`; }
  }
  return '10 am';
}

// ---------------------------------------------------------------- the stand (Three.js)
// The stand's frame: its front (where you stand) toward +z, the table's middle over the origin, the ground at y 0. Units metres.
// opts: { mat: { toon, glow } (toon.js), open: true, colours: COLOURS, sign: 'PHONES' }. Returns a Group with
// userData: { setOpen(bool), phones: [Group], parts, local: STAND.local }. Place it with group.position.set(STAND.x, groundY, STAND.z),
// group.rotation.y = STAND.yaw. Colliders for the game: a box of 1.9 x 1.0 m round the table in the stand's frame (README).
export function makeStand(THREE, opts = {}) {
  const M = opts.mat && opts.mat.toon ? opts.mat : null;
  const mats = new Map();
  const T = color => M ? M.toon(color) : (mats.get(color) || mats.set(color, new THREE.MeshToonMaterial({ color: new THREE.Color(color) })).get(color));
  const box = (parent, w, h, d, color, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), T(color)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const cyl = (parent, r, h, color, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), T(color)); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const g = new THREE.Group(); g.name = 'dale-phone-stand';
  const WOOD = '#c9a06a', LEG = '#6b7078', CLOTH = '#3f7fd9', CREAM = '#fbf6e8', INK = '#2b2340', TOP_Y = 0.78;
  // the folding table: a top on two X-frame leg pairs, a cloth with a skirt down the front
  const table = new THREE.Group(); table.name = 'table'; g.add(table);
  box(table, 1.7, 0.04, 0.72, WOOD, 0, TOP_Y, 0);
  for (const sx of [-0.72, 0.72]) for (const a of [-0.42, 0.42]) box(table, 0.035, 0.86, 0.035, LEG, sx, TOP_Y / 2, 0, a, 0, 0);
  box(table, 1.74, 0.012, 0.76, CLOTH, 0, TOP_Y + 0.026, 0);
  box(table, 1.74, 0.42, 0.012, CLOTH, 0, TOP_Y - 0.19, 0.38);
  for (let i = 0; i < 6; i++) box(table, 0.12, 0.42, 0.014, CREAM, -0.725 + i * 0.29, TOP_Y - 0.19, 0.383); // cream stripes on the skirt
  // the display riser: two steps across the table, the phones standing on them tilted back toward you
  const display = new THREE.Group(); display.name = 'display'; g.add(display);
  box(display, 1.5, 0.06, 0.2, '#e9e4d8', 0, TOP_Y + 0.06, -0.12);
  box(display, 1.5, 0.14, 0.2, '#e9e4d8', 0, TOP_Y + 0.1, -0.28);
  const phones = [], list = opts.colours || COLOURS, perRow = Math.ceil(list.length / 2);
  list.forEach((c, i) => {
    const row = i < perRow ? 0 : 1, col = row ? i - perRow : i, n = row ? list.length - perRow : perRow;
    const p = makePhone(THREE, c.id, { mat: M || undefined });
    p.position.set((col - (n - 1) / 2) * 0.27, TOP_Y + (row ? 0.26 : 0.17), row ? -0.28 : -0.1);
    p.rotation.x = -0.32; p.name = 'display-' + c.id; display.add(p); phones.push(p);
  });
  // a price card standing on the front of the table, a cash box at the end, Dale's stool behind
  const card = box(display, 0.24, 0.13, 0.01, CREAM, 0.6, TOP_Y + 0.1, 0.22, -0.35, 0, 0); card.name = 'price-card';
  box(g, 0.26, 0.11, 0.18, '#3a3f47', -0.68, TOP_Y + 0.08, 0.14).name = 'cash-box';
  cyl(g, 0.17, 0.04, WOOD, 0, 0.62, -0.75); for (const a of [0, 2.1, 4.2]) box(g, 0.03, 0.62, 0.03, LEG, Math.sin(a) * 0.11, 0.31, -0.75 + Math.cos(a) * 0.11);
  // the awning: four poles, a striped canopy sloping down to the front, a scalloped valance
  const awning = new THREE.Group(); awning.name = 'awning'; g.add(awning);
  const FW = 2.1, FD = 1.6, FRONT_H = 2.15, BACK_H = 2.35;
  for (const [x, z, h] of [[-FW / 2, FD / 2, FRONT_H], [FW / 2, FD / 2, FRONT_H], [-FW / 2, -FD / 2, BACK_H], [FW / 2, -FD / 2, BACK_H]]) cyl(awning, 0.025, h, LEG, x, h / 2, z * 0.92);
  const slope = Math.atan2(BACK_H - FRONT_H, FD), len = Math.hypot(FD, BACK_H - FRONT_H) + 0.1;
  const canopy = new THREE.Group(); canopy.position.set(0, (FRONT_H + BACK_H) / 2 + 0.03, 0); canopy.rotation.x = slope; awning.add(canopy); canopy.name = 'canopy';
  const STRIPES = 7; for (let i = 0; i < STRIPES; i++) box(canopy, FW / STRIPES + 0.002, 0.02, len, i % 2 ? CREAM : CLOTH, -FW / 2 + (i + 0.5) * FW / STRIPES, 0, 0);
  for (let i = 0; i < 9; i++) { const v = box(awning, FW / 9 - 0.01, 0.14, 0.012, i % 2 ? CLOTH : CREAM, -FW / 2 + (i + 0.5) * FW / 9, FRONT_H - 0.04, FD / 2 + 0.06); v.name = 'valance'; }
  // the sign over the front: a board with a canvas face (in a browser), a plain board otherwise
  const signBoard = box(awning, 1.3, 0.34, 0.04, CREAM, 0, FRONT_H + 0.32, FD / 2 + 0.04); signBoard.name = 'sign';
  for (const sx of [-0.5, 0.5]) box(awning, 0.03, 0.3, 0.03, LEG, sx, FRONT_H + 0.12, FD / 2 + 0.03);
  let signFace = null; const signText = (a, b) => {
    if (typeof document === 'undefined') return;
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 136; const x = cv.getContext('2d');
    x.fillStyle = CREAM; x.fillRect(0, 0, 512, 136); x.strokeStyle = INK; x.lineWidth = 8; x.strokeRect(6, 6, 500, 124);
    x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 62px Fredoka, Nunito, sans-serif'; x.fillText(a, 256, 54);
    x.font = '600 32px Fredoka, Nunito, sans-serif'; x.fillText(b, 256, 106);
    const tex = new THREE.CanvasTexture(cv); if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    if (!signFace) { signFace = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.32), new THREE.MeshBasicMaterial({ map: tex })); signFace.name = 'sign-face'; signFace.position.set(0, FRONT_H + 0.32, FD / 2 + 0.061); awning.add(signFace); }
    else { signFace.material.map?.dispose(); signFace.material.map = tex; signFace.material.needsUpdate = true; }
  };
  // closed: the canopy folded down to the poles' height, a tarp tied over the table and its display, the sign says when he is back
  const tarp = box(g, 1.8, 0.5, 0.8, '#5f7a5a', 0, TOP_Y + 0.23, -0.02); tarp.name = 'tarp';
  let open = null;
  function setOpen(on, words) {
    on = !!on; if (on === open && !words) return; open = on;
    display.visible = on; tarp.visible = !on; canopy.scale.set(1, 1, on ? 1 : 0.18); canopy.position.z = on ? 0 : -FD / 2 + 0.1;
    signText(opts.sign || 'PHONES', on ? `by Dale  -  ${PRICE} fish` : (words || 'Closed. Back at 10 am'));
    g.userData.open = on;
  }
  g.userData = { phones, parts: { table, display, awning, canopy, tarp, signBoard }, local: STAND.local, setOpen, get signFace() { return signFace; } };
  setOpen(opts.open !== false);
  return g;
}

// ---------------------------------------------------------------- the buy overlay
const CSS = `
.dps[hidden]{display:none!important}
.dps{position:fixed;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9100;width:min(460px,96vw);max-height:min(640px,86vh);
  display:flex;flex-direction:column;background:#fbf6e8;color:#2b2340;border-radius:22px;box-shadow:0 12px 40px rgba(0,0,0,.45);font:15px/1.4 Nunito,system-ui,sans-serif;overflow:hidden;border:3px solid #2b2340}
.dps header{display:flex;align-items:center;gap:8px;padding:10px 12px;background:#3f7fd9;color:#fff}.dps header b{flex:1;font-size:18px}
.dps header .fish{background:#fff;color:#2b2340;border-radius:12px;padding:4px 10px;font-weight:800}
.dps button{font:inherit;border:0;border-radius:12px;min-height:44px;min-width:44px;padding:8px 14px;background:#e9e4d8;color:#2b2340;cursor:pointer}
.dps .say{margin:10px 12px 4px;padding:10px 12px;background:#fff;border-radius:14px;border:2px solid #2b2340;min-height:44px}
.dps .say small{display:block;color:#6b6478;font-weight:700}
.dps .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:8px;padding:8px 12px;overflow:auto;flex:1}
.dps .tile{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px;min-height:96px;background:#fff;border:2px solid #d8d0bd}
.dps .tile[aria-pressed=true]{border-color:#2b2340;box-shadow:0 0 0 2px #f2c84b}
.dps .tile i{display:block;width:26px;height:46px;border-radius:7px;background:var(--c);border:2px solid #2b2340;box-shadow:inset 0 0 0 3px var(--c),inset 0 0 0 9px #1c2233}
.dps .tile span{font-size:12px;line-height:1.15;text-align:center}.dps .tile em{font-style:normal;font-weight:800;font-size:13px}
.dps .tile .mark{position:absolute;top:4px;right:4px;font-size:11px;font-weight:800;background:#3f9b5a;color:#fff;border-radius:8px;padding:1px 6px}
.dps .tile .mark.carry{background:#2b2340}
.dps .bar{display:flex;gap:8px;padding:10px 12px 12px}.dps .bar .buy{flex:1;background:#3f9b5a;color:#fff;font-weight:800}
.dps .bar .buy:disabled{background:#b9b2a3}.dps.closed .tiles{opacity:.55}
`;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export class PhoneShop {
  /** o: { wallet, inventory, hour: () => number, day: () => number, name: () => string, mount, onLine(line, kind), onBuy(colourId),
   *  onClose(), seed, price } */
  constructor(o = {}) {
    this.wallet = o.wallet; this.inv = o.inventory;
    this.hour = o.hour || (() => 12); this.day = o.day || (() => 1); this.name = o.name || (() => 'friend');
    this.price = o.price ?? PRICE; this.onLine = o.onLine || (() => {}); this.onBuy = o.onBuy || (() => {}); this.onClose = o.onClose || (() => {});
    this.pers = new Personality(DALE, { seed: o.seed ?? 11 }); this.recent = [];
    this.sel = null; this.busy = false; this.isOpen = false; this.line = ''; this.fish = 0;
    if (typeof document !== 'undefined') {
      if (!document.getElementById('dps-css')) { const s = el('style'); s.id = 'dps-css'; s.textContent = CSS; document.head.append(s); }
      this.panel = el('div', 'dps'); this.panel.setAttribute('role', 'dialog'); this.panel.setAttribute('aria-label', "Dale's Phones"); this.panel.hidden = true;
      (o.mount || document.body).append(this.panel);
    }
  }
  get state() { return standStateAt(this.hour(), this.day()); }
  // ---- lines
  say(kind, ctx = {}) {
    const pool = kind.startsWith('colour:') ? SHOP_LINES.colours[kind.slice(7)] || [] : SHOP_LINES[kind] || [];
    if (!pool.length) return '';
    const fresh = pool.filter(l => !this.recent.includes(l)), from = fresh.length ? fresh : pool;
    const raw = from[Math.floor(this.pers.rnd() * from.length)];
    this.recent.push(raw); if (this.recent.length > 4) this.recent.shift();
    const h = this.hour(), greet = h >= 4.5 && h < 11.5 ? 'Morning' : h < 17 ? 'Afternoon' : h < 21.5 ? 'Evening' : 'Up late';
    const c = ctx.colour ? colourOf(ctx.colour) : null;
    const line = raw.replace(/\{name\}/g, String(this.name() || 'friend').split(' ')[0]).replace(/\{greet\}/g, greet).replace(/\{colour\}/g, c ? c.name : 'phone')
      .replace(/\{price\}/g, this.price).replace(/\{need\}/g, ctx.need ?? '').replace(/\{have\}/g, ctx.have ?? '').replace(/\{opens\}/g, opensAt(h, this.day()));
    this.line = line; this.onLine(line, kind); return line;
  }
  owned(id) { try { return !!this.inv.has(itemIdOf(id)); } catch { return false; } }
  carried() { const it = this.inv.carried ? this.inv.carried() : null; const c = colourOfItem(it); return c ? c.id : null; }
  // ---- buying: the order matters (closed, owned, too few fish, then the wallet's own answer: the server has the last word)
  async buy(id) {
    const c = colourOf(id); if (!c) return { ok: false, why: 'bad' };
    if (this.busy) return { ok: false, why: 'busy' };
    if (this.state !== 'open') return { ok: false, why: 'closed', line: this.say(this.state === 'packing' ? 'closing' : 'closed') };
    if (this.owned(id)) return { ok: false, why: 'owned', line: this.say('alreadyOwns', { colour: id }) };
    this.busy = true; this.render();
    try {
      const have = Math.floor(Number(await this.wallet.balance()) || 0); this.fish = have;
      if (have < this.price) return { ok: false, why: 'fish', line: this.say('cannotAfford', { have, need: this.price - have }) };
      const ok = await this.wallet.spend(this.price, 'phone:' + id);
      if (!ok) { const now = Math.floor(Number(await this.wallet.balance()) || 0); this.fish = now; return { ok: false, why: 'fish', line: this.say('cannotAfford', { have: now, need: Math.max(1, this.price - now) }) }; }
      this.inv.give(itemIdOf(id));
      if (this.inv.carry && !this.carried()) this.inv.carry(itemIdOf(id)); // the first phone goes in your pocket at once
      this.fish = Math.floor(Number(await this.wallet.balance()) || 0);
      this.onBuy(id);
      return { ok: true, why: null, line: this.say('sold', { colour: id }) };
    } finally { this.busy = false; this.render(); }
  }
  carry(id) {
    if (!this.owned(id) || !this.inv.carry) return false;
    this.inv.carry(itemIdOf(id)); this.say('carry', { colour: id }); this.render(); return true;
  }
  select(id) { if (!colourOf(id)) return; this.sel = id; if (this.state === 'open') this.say('colour:' + id); this.render(); }
  // ---- the overlay
  async open() {
    this.isOpen = true; this.sel = this.sel || this.carried() || COLOURS[0].id;
    try { this.fish = Math.floor(Number(await this.wallet.balance()) || 0); } catch { this.fish = 0; }
    const st = this.state;
    if (st === 'open') { const g = this.say('greeting'), p = this.owned(this.sel) ? '' : this.say('pitch'); this.line = p ? g + ' ' + p : g; }
    else this.say(st === 'packing' ? 'closing' : 'closed');
    this.render(); return this;
  }
  close() { if (!this.isOpen) return; this.isOpen = false; this.render(); this.say('bye'); this.onClose(); }
  destroy() { this.panel?.remove(); }
  render() {
    const P = this.panel; if (!P) return;
    P.hidden = !this.isOpen; if (!this.isOpen) return;
    const st = this.state, openNow = st === 'open'; P.classList.toggle('closed', !openNow);
    P.replaceChildren();
    const head = el('header'); head.append(el('b', '', "Dale's Phones"), el('span', 'fish', this.fish + ' fish'));
    const x = el('button', 'dps-close', 'Close'); x.type = 'button'; x.onclick = () => this.close(); head.append(x); P.append(head);
    const say = el('div', 'say'); say.append(el('small', '', 'Dale'), document.createTextNode(this.line)); P.append(say);
    const tiles = el('div', 'tiles'); tiles.setAttribute('role', 'group'); tiles.setAttribute('aria-label', 'Colours');
    const carried = this.carried();
    for (const c of COLOURS) {
      const t = el('button', 'tile'); t.type = 'button'; t.dataset.id = c.id; t.setAttribute('aria-pressed', String(this.sel === c.id));
      const own = this.owned(c.id), i = el('i'); i.style.setProperty('--c', c.hex);
      t.append(i, el('span', '', c.name), el('em', '', own ? 'Owned' : this.price + ' fish'));
      if (own) t.append(el('b', 'mark' + (carried === c.id ? ' carry' : ''), carried === c.id ? 'Carrying' : 'Yours'));
      t.setAttribute('aria-label', `${c.name}, ${own ? (carried === c.id ? 'yours, carrying it' : 'yours') : this.price + ' fish'}`);
      t.onclick = () => this.select(c.id); tiles.append(t);
    }
    P.append(tiles);
    const bar = el('div', 'bar'), sel = colourOf(this.sel), own = sel && this.owned(sel.id);
    const b = el('button', 'buy'); b.type = 'button';
    if (own) { b.textContent = carried === sel.id ? 'Carrying this one' : 'Carry this one'; b.disabled = carried === sel.id || !this.inv.carry; b.onclick = () => this.carry(sel.id); b.classList.add('dps-carry'); }
    else { b.textContent = !openNow ? (st === 'packing' ? 'Packing up' : 'Closed') : this.busy ? 'One moment...' : `Buy ${sel ? sel.name : ''} - ${this.price} fish`; b.disabled = !openNow || this.busy || !sel; b.onclick = () => this.buy(sel.id); b.classList.add('dps-buy'); }
    bar.append(b); P.append(bar);
  }
}

// ---------------------------------------------------------------- stand-ins for the demo and test
// A wallet and pockets kept in memory, shaped like the game's (lib/fishing.js api.fish.spend: false and nothing taken when short).
export function memoryWallet(fish = 0) {
  const w = { fish, log: [], balance: () => w.fish, async spend(n, reason) { await new Promise(r => setTimeout(r, 10)); if (w.fish < n) return false; w.fish -= n; w.log.push({ n, reason }); return true; } };
  return w;
}
export function memoryInventory(items = []) {
  const s = { items: new Set(items), carriedId: null, has: id => s.items.has(id), give: id => { s.items.add(id); }, carried: () => s.carriedId, carry: id => { if (s.items.has(id)) s.carriedId = id; } };
  return s;
}
