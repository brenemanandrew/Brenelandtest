// Breneland's phone as a real 3D thing: a procedural Three.js phone (a rounded slab, a screen, a camera bump, a side button) in
// Dale's colours, sized for the game's people, drawn with the game's toon materials, plus the helpers that put it in a hand and the
// "phone to the ear" arm pose. No model files, no network, no imports: THREE and the material factory are passed in.
//
//   import { makePhone, COLOURS, attachPhone, applyPhonePose, PHONE_POSE } from './phone-model.js';
//   import { toon, glow } from './toon.js';                       // the game's shared materials (toon.js)
//   const phone = makePhone(THREE, 'indigo', { mat: { toon, glow } });
//   const off = attachPhone(THREE, human, phone);                // human.handR (Human's right-hand anchor) or a skinned RightHand bone
//   // in bodies-poses.js computePose, last line:  if (h.onPhone) applyPhonePose(p, h.onPhone);   (see README, "What is missing")
//   off();                                                       // back in the pocket
//
// Scale (read from human.js bodyDims, 2026-11-29): forearm Lf = 0.18 x 0.94..1.08 x 1.07 (about 0.18 to 0.21 m), upper arm about the
// same, legs 0.5 to 0.67 m, a big Mii-like head. A real phone is about 150 x 72 x 8 mm; next to these big heads and small hands a
// true-size phone reads as a sliver, so the default is a touch chunkier (160 x 80 x 13 mm), still smaller than the head's side.
// Pass { scale } to change it.

export const PHONE_SIZE = { h: 0.16, w: 0.08, d: 0.013, r: 0.012, screenInset: 0.005, bump: 0.026 };

// Dale's colours. id is what travels (inventory item `phone-<id>`, the server's whitelist), name what the shop shows, hex the body.
export const COLOURS = [
  { id: 'red', name: 'Cherry Red', hex: '#d9473b' },
  { id: 'orange', name: 'Pumpkin Orange', hex: '#f08a2e' },
  { id: 'yellow', name: 'Sunny Yellow', hex: '#f2c84b' },
  { id: 'green', name: 'Pine Green', hex: '#3f9b5a' },
  { id: 'teal', name: 'Lake Teal', hex: '#3fa09a' },
  { id: 'blue', name: 'Ridge Blue', hex: '#3f7fd9' },
  { id: 'indigo', name: 'Night Indigo', hex: '#4b4fb0' },
  { id: 'violet', name: 'Violet', hex: '#8e5bd0' },
  { id: 'pink', name: 'Bubblegum Pink', hex: '#ef8fb5' },
  { id: 'charcoal', name: 'Charcoal', hex: '#2f3138' },
];
export const COLOUR_IDS = COLOURS.map(c => c.id);
export const colourOf = id => COLOURS.find(c => c.id === id) || null;
export const itemIdOf = id => 'phone-' + id;                      // the inventory / server id of a colour
export const colourOfItem = item => (typeof item === 'string' && item.startsWith('phone-') ? colourOf(item.slice(6)) : null);

const SCREEN_OFF = '#1c2233', SCREEN_ON = '#9fd8ff', TRIM = '#e9e4d8', LENS = '#14161c';

// ---------------------------------------------------------------- materials
// The game's toon.js: toon(color, opts) -> a shared MeshToonMaterial with its 3-step gradient, glow(color) -> a bright basic material.
// Pass them in as { toon, glow }; without them a local stand-in makes the same kind of material (same gradient steps as toon.js
// GRADIENT_3), cached per colour so many phones share materials like the game's do.
const localCache = new Map();
function fallbackMats(THREE) {
  let grad = localCache.get('__grad');
  if (!grad) {
    grad = new THREE.DataTexture(new Uint8Array([97, 184, 255]), 3, 1, THREE.RedFormat);
    grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.generateMipmaps = false; grad.needsUpdate = true;
    localCache.set('__grad', grad);
  }
  return {
    toon(color) { const k = 't|' + color; let m = localCache.get(k); if (!m) { m = new THREE.MeshToonMaterial({ color: new THREE.Color(color), gradientMap: grad }); localCache.set(k, m); } return m; },
    glow(color) { const k = 'g|' + color; let m = localCache.get(k); if (!m) { m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color) }); localCache.set(k, m); } return m; },
  };
}

// a rounded rectangle (w x h, corner r) centred on the origin, in the XY plane
function roundedRect(THREE, w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** A phone. colour: an id from COLOURS (or a hex). opts: { mat: { toon, glow }, scale, lit }.
 *  Frame: the screen faces +z, the top is +y, centred on the origin (so a hand anchor can hold it by its middle).
 *  userData: { colour, size, setLit(on), parts: { body, screen, bump, lenses, button } } */
export function makePhone(THREE, colour = 'blue', opts = {}) {
  const c = colourOf(colour) || { id: 'custom', name: 'Custom', hex: /^#[0-9a-f]{6}$/i.test(colour) ? colour : COLOURS[5].hex };
  const M = opts.mat && opts.mat.toon ? opts.mat : fallbackMats(THREE);
  const glow = M.glow || fallbackMats(THREE).glow;
  const k = opts.scale ?? 1, S = PHONE_SIZE, h = S.h * k, w = S.w * k, d = S.d * k, r = S.r * k;
  const g = new THREE.Group(); g.name = 'phone-' + c.id;
  // the body: a rounded slab with a small bevel, so the cel shading gives it a lit rim
  const bev = d * 0.22;
  const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(THREE, w - bev * 2, h - bev * 2, Math.max(0.001, r - bev)), { depth: d - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 6 });
  bodyGeo.translate(0, 0, -(d - bev * 2) / 2);
  const body = new THREE.Mesh(bodyGeo, M.toon(c.hex)); body.name = 'phone-body'; g.add(body);
  // the screen: an inset rounded panel just proud of the front face (dark when idle, lit on a call)
  const sw = w - S.screenInset * 2 * k, sh = h - S.screenInset * 3.2 * k;
  const screenGeo = new THREE.ShapeGeometry(roundedRect(THREE, sw, sh, Math.max(0.001, r * 0.7)), 4);
  const screen = new THREE.Mesh(screenGeo, M.toon(SCREEN_OFF)); screen.name = 'phone-screen';
  screen.position.set(0, -S.screenInset * 0.3 * k, d / 2 + 0.0006 * k); g.add(screen);
  // the camera bump on the back, top left as you look at the back (top right seen from the front: -x from the front is the back's left)
  const bs = S.bump * k, bumpGeo = new THREE.ExtrudeGeometry(roundedRect(THREE, bs, bs, bs * 0.3), { depth: d * 0.18, bevelEnabled: false, curveSegments: 4 });
  const bump = new THREE.Mesh(bumpGeo, M.toon(TRIM)); bump.name = 'phone-bump';
  bump.rotation.y = Math.PI; bump.position.set(w / 2 - bs / 2 - 0.006 * k, h / 2 - bs / 2 - 0.006 * k, -d / 2 + 0.0002 * k); g.add(bump);
  const lenses = [];
  const lensGeo = new THREE.CylinderGeometry(bs * 0.2, bs * 0.2, d * 0.12, 12); lensGeo.rotateX(Math.PI / 2);
  for (const [dx, dy] of [[-0.25, 0.22], [0.22, -0.2]]) {
    const L = new THREE.Mesh(lensGeo, M.toon(LENS)); L.name = 'phone-lens';
    L.position.set(bump.position.x - dx * bs, bump.position.y + dy * bs, -d / 2 - d * 0.18 - d * 0.04); g.add(L); lenses.push(L);
  }
  // a side button (the right edge seen from the front)
  const button = new THREE.Mesh(new THREE.BoxGeometry(0.003 * k, 0.022 * k, d * 0.45), M.toon(TRIM)); button.name = 'phone-button';
  button.position.set(w / 2 + 0.0008 * k, h * 0.16, 0); g.add(button);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  const offMat = M.toon(SCREEN_OFF), onMat = glow(SCREEN_ON);
  g.userData = { colour: c.id, hex: c.hex, size: { h, w, d }, parts: { body, screen, bump, lenses, button },
    setLit(on) { screen.material = on ? onMat : offMat; g.userData.lit = !!on; } };
  g.userData.setLit(!!opts.lit);
  return g;
}

/** Free a phone's own geometry (materials are shared, like the game's toon cache). */
export function disposePhone(phone) { phone.traverse(m => { if (m.isMesh && m.geometry) m.geometry.dispose(); }); }

// ---------------------------------------------------------------- holding it
// The hand to hold it in:
//  - a game Human (human.js): `handR` / `handL`, the anchor in the closed hand's grip hollow ("held things sit in the grip"),
//    the same place setHeld() hangs a rod or a treat;
//  - a skinned body (the kit's builder and bodies-skinned.js use the Mixamo rig): the bone named ...RightHand / ...LeftHand;
//  - or any Object3D you pass.
// The offsets put the phone upright in the fist, its screen toward the palm (toward the cheek when the arm is up). They are a first
// guess for human.js's anchor frame (not measured in the game: its anchor axes were not read) and can be changed with opts.
export const HOLD = {
  anchor: { pos: [0, 0.02, 0.012], rot: [0, -Math.PI / 2, 0] },      // human.js handR / handL
  bone: { pos: [0, 0.085, 0.03], rot: [Math.PI / 2, Math.PI, 0] },   // Mixamo RightHand (y along the fingers)
};
export function findHand(target, side = 'right') {
  if (!target) return null;
  const R = side === 'right';
  if (target.isObject3D && !target.handR && !target.root) {
    let bone = null; const re = R ? /righthand$/i : /lefthand$/i;
    target.traverse(o => { if (!bone && o.isBone && re.test(o.name)) bone = o; });
    return bone ? { obj: bone, kind: 'bone' } : { obj: target, kind: 'anchor' };
  }
  const a = R ? target.handR : target.handL;
  if (a) return { obj: a, kind: 'anchor' };
  if (target.root) return findHand(target.root, side);
  return null;
}
/** Put `phone` in the hand. Returns a detach function. opts: { side: 'right' | 'left', pos, rot } */
export function attachPhone(THREE, target, phone, opts = {}) {
  const side = opts.side || 'right', hand = findHand(target, side);
  if (!hand) return () => {};
  const H = HOLD[hand.kind], pos = opts.pos || H.pos, rot = opts.rot || H.rot, m = side === 'left' ? -1 : 1;
  phone.position.set(pos[0] * m, pos[1], pos[2]);
  phone.rotation.set(rot[0], rot[1] * m, rot[2] * m);
  phone.userData.grip = 0.62;                       // how far the fist closes round it (human.js reads userData.grip of held things)
  hand.obj.add(phone);
  phone.userData.heldBy = hand.kind;
  return () => { phone.removeFromParent(); delete phone.userData.heldBy; };
}

// ---------------------------------------------------------------- the "phone to the ear" pose
// bodies-poses.js channels (radians, forward-positive): arm sw (swing forward from hanging), ab (out to the side), az (the swing
// plane's facing), el (elbow bend), tw (twist), ca (forearm carrying angle), grip (0 open .. 1 fist); head hrx (nod) hry (turn)
// hrz (roll, + tips left). The right arm goes up with the elbow out and the hand at the ear; the head tips a little toward it.
// The numbers are next to the game's own `whisper` (rsw 2.0, rab 0.42, rel 1.5, rtw -0.6: the hand cupped beside the mouth): the
// ear is further back and out, so a touch more swing, abduction and elbow. test.mjs checks it on a stand-in arm that turns its joints
// exactly as human.js applyArm does (shoulder.rotation.set(-sw, side * az, side * ab), elbow.rotation.set(-el, side * tw, side * ca),
// side -1 for the right arm): the hand lands about 5 cm from the ear. The arm lengths and the shoulder's place there are guesses
// from bodyDims, and the real body was not run, so look at it in the game once before shipping.
export const PHONE_POSE = { sw: 2.1, ab: 0.55, az: 0, el: 1.65, tw: -0.5, ca: 0, grip: 0.62, hrz: -0.12, hry: -0.08, smile: 0.5 };
const ARM = ['sw', 'ab', 'az', 'el', 'tw', 'ca'];
const lerp = (a, b, t) => a + (b - a) * t;
/** Blend the phone arm onto a Pose (any object with bodies-poses.js keys) by k (0..1). side 'r' | 'l'. Run it LAST in computePose,
 *  after the pose and carryRod, so walking, idling and emotes keep their legs and body while the phone arm stays up. */
export function applyPhonePose(p, k = 1, side = 'r') {
  k = Math.max(0, Math.min(1, +k || 0)); if (!k) return p;
  const s = side === 'l' ? 'l' : 'r', mirror = s === 'l' ? -1 : 1;
  for (const c of ARM) p[s + c] = lerp(p[s + c] ?? 0, PHONE_POSE[c] * (c === 'tw' || c === 'az' ? mirror : 1), k);
  p[s + 'grip'] = lerp(p[s + 'grip'] ?? 0.24, PHONE_POSE.grip, k);
  if (s + 'point' in p) p[s + 'point'] = lerp(p[s + 'point'], 0, k);
  if (s + 'palm' in p) p[s + 'palm'] = lerp(p[s + 'palm'], 0, k);
  if (s + 'ik' in p) p[s + 'ik'] = lerp(p[s + 'ik'], 0, k);        // the angles rule while on the phone (see README for the IK target)
  p.hrz = lerp(p.hrz ?? 0, PHONE_POSE.hrz * mirror, k);
  p.hry = lerp(p.hry ?? 0, PHONE_POSE.hry * mirror, k);
  return p;
}
// Near the camera human.js may move hands by IK (bodies-ik.js ArmTarget, e.g. whisper's
// h.ik.arm[1].set('head', 'palm', -0.36, -0.13, 0.2).face('palm', 0.92, 0.1, 0.38).elbow(-0.3, -1, 0.5)). A suggestion for the ear, in
// the same head frame, mirrored out to the side of the head; the units were not checked (bodies-ik.js was not read), so it is OFF
// unless the game opts in: h.ik.arm[1].set(...PHONE_IK.set).face(...PHONE_IK.face).elbow(...PHONE_IK.elbow); p.rik = k.
export const PHONE_IK = { set: ['head', 'palm', -0.62, -0.05, 0.02], face: ['palm', 0.95, 0.05, 0.1], elbow: [-0.6, -1, 0.3] };

/** Pose names where the phone arm should NOT be forced (the body needs both arms or is not upright). */
export const PHONE_SKIP_POSES = new Set(['swim', 'climb', 'vault', 'swing', 'swingfly', 'push', 'lie', 'fish', 'cast', 'reel', 'hook', 'catch', 'throw', 'drive', 'ride', 'tiller']);

/** The held code for the network: append 'phone' to codes.js HELD_CODES (index 8 today). The colour rides in the player's ext
 *  (like ext.bait for the lure): ext.phone = colour id. */
export const HELD_CODE = 'phone';
