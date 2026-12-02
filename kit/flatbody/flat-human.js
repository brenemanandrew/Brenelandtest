// Breneland flat-style bodies in the game: FlatHuman, a third body kind ('flat') next to the classic Human and PeakHuman.
//
// It is built the way PeakHuman is (peak-human.js): a FlatHuman IS a Human. The code-built person is still there, unseen, as
// the DRIVER, with its joints put where the flat body's are (flatDims), so every pose the game has (sit, fish, cast, reel,
// swing, push, bowl, climb, swim, vault, lie, the dances, the emotes, carrying, held things on HELD_CODES and its anchors)
// plays on it as it always has, and everything the rest of the game reads (handR, rodTip, params, headC, the limbs' groups,
// tagAnchor...) is there. Each frame the visible flat body (flatstyle.js makePerson) takes its pose from the driver's joints:
// the hips and their turn, the chest, the head, each arm's upper arm and forearm direction and the hand's turn, each leg's
// thigh and shin and the foot. The driver's walk, run and idle step by the real ground speed with planted feet already, so
// the flat body's feet stay where the driver puts them.
//
//   makeBody(look, build)  patched in peak-human.js: look.kind 'flat' (and the switch on) gives a FlatHuman.
//   FLAT.on (master), FLAT.players, FLAT.newNpcs, FLAT.townsfolk  the switches (flat-switch.js). Off: the same looks build as classic bodies.
//
// What is drawn: one flatstyle person under this.root (this.flatRoot), its outlines included. The driver's own meshes are put
// on no layer (never drawn); things put in its hands later (a rod, a treat, a fish, the game box, the book) are drawn as they
// are, in the driver's hand, which sits where the flat hand is.
import * as THREE from 'three';
import { Human } from './human.js';
import { makePerson, makePose, setOutlines, decodeClip, setMaterialHook } from './flatstyle.js';
import { CHAR_BLOOM_GLSL } from './toon.js';   // (the game's ink pass: a character's normal-pass alpha)
import { flatSpec } from './flat-look.js';
import { FLAT } from './flat-switch.js';

// the driver: a plain code-built person, nothing on it (it is never seen)
const DRIVER = { shirt: '#888888', pants: '#444444', shoes: '#333333', hair: '#333333', hat: 'none', hairStyle: 'buzz', faceShape: 'round', eyes: 'dot', brows: 'plain', nose: 'small', mouth: 'smile',
  outfit: 'tee', bottoms: 'pants', shoeKind: 'sneakers', build: 0.5, height: 0.5, body: 'nb', shape: 0.5, figure: 'average', acc: 'none', glasses: 'none' };

// the face a pose wears while it plays (the flat expressions)
const EXPR_FOR = { cheer: 'laugh', dance: 'smile', laugh: 'laugh', wave: 'smile', highfive: 'smile', hiphop: 'smile', ballet: 'smile', ballroom: 'smile', hook: 'open', catch: 'laugh', reel: 'neutral' };

// the driver's joints where the flat body's are (metres, the root's space): read off a built person
function flatDims(D, P) {
  const c = P.debug.ctx, k = (P.spec.height || 1) * (c.kidS || 1), hip = 0.86 * c.legK * k;
  const leg = 0.4 * c.legK * k, a = c.arms.left;
  D.legLen = hip; D.Lt = leg; D.Ls = leg; D.Lr = 2 * leg; D.a0 = Math.max(0.02, hip - 2 * leg);
  D.hipX = c.hipX * k; D.waist = 0.06 * k;
  D.torsoTop = (c.shoulderY - 0.92) * k + 0.105 * k;
  D.shX = c.shoulderX * k; D.Lu = a.Lu * k; D.Lf = a.Lf * k;
  const headC = (0.61 + 1 + c.HR.y * (c.head.scale.y - 1) * 0.92) * k - c.lift * k;   // the head's centre (body y, standing)
  const neck = hip + D.waist + D.torsoTop;
  D.neckY = Math.max(0.02, (headC - neck) * 0.4); D.headY = Math.max(0.05, headC - neck - D.neckY);
  D.wT = c.tr(1.25) * 1.3 * k; D.dT = c.tr(1.25) * c.depth * 1.5 * k;   // (the driver's arms rest clear of a body this wide) D.armR = a.ru * k; D.legR = c.legP(-0.1) * k;
  return D;
}

// Mixamo clips that read better on this body than the driver's pose, by the game's anim key (ANIM_CODES), played in place on
// the flat body while the driver keeps doing the game's pose underneath (so seats, props and anchors still follow the driver).
// Only in-place clips with nothing in the hands: vault, climb, swim, lie, throw and the fishing poses stay the driver's.
export const MIXAMO_FOR = { wave: 'Waving', cheer: 'Cheering', laugh: 'Laughing', dance: 'Dancing', hiphop: 'Hip Hop Dancing', ballroom: 'Salsa Dancing' };   // (point: Mixamo's Pointing crouches; the driver's reads better)
export const FLAT_ANIMS = { base: './flat-anims/', index: null, clips: new Map() };   // base: where kit/flatstyle/anims is served from
/** load the mapped clips ahead (optional: without it each loads the first time it is asked for, the driver's pose meanwhile) */
export async function preloadFlatClips() {
  for (const n of Object.values(MIXAMO_FOR)) clipFor(n);
  for (let i = 0; i < 100 && Object.values(MIXAMO_FOR).some((n) => !FLAT_ANIMS.clips.get(n)); i++) await new Promise((r) => setTimeout(r, 50));
  return Object.values(MIXAMO_FOR).filter((n) => FLAT_ANIMS.clips.get(n)).length;
}
function clipFor(name) {
  const C = FLAT_ANIMS.clips; if (C.has(name)) return C.get(name);
  C.set(name, null);
  (FLAT_ANIMS.index ||= fetch(FLAT_ANIMS.base + 'index.json').then((r) => r.json()).catch(() => ({ clips: [] })))
    .then((ix) => { const e = ix.clips.find((c) => c.name === name); return e ? fetch(FLAT_ANIMS.base + e.file).then((r) => r.json()) : null; })
    .then((j) => { if (j) C.set(name, Object.assign(decodeClip(j), { prop: null })); }).catch(() => {});
  return null;
}

const _inv = new THREE.Matrix4(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _a = new THREE.Vector3();
const _qr = new THREE.Quaternion(), _qh = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _qt = new THREE.Quaternion();
const DOWN = new THREE.Vector3(0, -1, 0), FWD = new THREE.Vector3(0, 0, 1);
const _o = new THREE.Vector3(), _qh2 = new THREE.Quaternion();
const SWING_OUT = 1.0;   // (a swinging arm's extra lean out per unit of swing: clears the hips, checked on every build, adult and kid)

// The game's ink pass (toon.js InkPass) draws the scene's normals a second time with an override material, and inks creases and
// normal changes inside anything whose normal alpha says "world". Under that override the flat body's thin layers (face marks
// a millimetre over the skin, hair and beard patches, the rings of the arm and leg tubes) read as creases: dark blotches on the
// face and specks on the forearms. So, like the game's merged people (rigid-merge.js), every flat material draws its own normal
// there (allowOverride off) with the person mask in the alpha (inked round the silhouette only), and the outline hull draws nothing.
const INK_NP = { value: 0 };   // 1 while the ink pass renders its normals
const inkFlag = (r, scene) => { INK_NP.value = scene.overrideMaterial ? 1 : 0; };
function flatInk(mat, kind) {
  if (!FLAT.ink || mat.userData.flatInk) return;
  mat.userData.flatInk = true; mat.allowOverride = false; mat.onBeforeRender = inkFlag;
  if (kind === 'outline') {
    mat.uniforms.uFlatNP = INK_NP;
    mat.fragmentShader = 'uniform float uFlatNP;\n' + mat.fragmentShader.replace('void main() {', 'void main() { if (uFlatNP > 0.5) discard;');
    return;
  }
  const lit = kind !== 'flat';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFlatNP = INK_NP;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFlatZ;').replace('#include <project_vertex>', '#include <project_vertex>\n  vFlatZ = -mvPosition.z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlatNP;\nvarying float vFlatZ;' + CHAR_BLOOM_GLSL)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  if (uFlatNP > 0.5) gl_FragColor = vec4(' + (lit ? 'normalize(normal) * 0.5 + 0.5' : 'vec3(0.5, 0.5, 1.0)') + ', charBloomA(vFlatZ, 1.0));');
  };
  mat.customProgramCacheKey = () => 'flat-ink-' + (lit ? 1 : 0);
}
setMaterialHook(flatInk);
const smooth01 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const HAND_PROPS = new Set(['lantern', 'book', 'notepad', 'candle', 'balloon', 'trowel', 'rod']);

export class FlatHuman extends Human {
  constructor(look = {}, build = null) {
    const spec = flatSpec(look), person = makePerson(THREE, spec);
    super({ ...DRIVER, skin: spec.skin, gait: look.gait }, { skinned: false, dims: (D) => flatDims(D, person) });
    this.flat = true; this.flatSpec = spec; this.flatLook = look; this.pRemote = build?.skinned === 'later';
    // the driver goes unseen; what is put in its hands later shows
    this.root.traverse((m) => { if (m.isMesh) { m.layers.mask = 0; m.castShadow = false; m.userData.noMerge = true; m.userData.flatDriver = true; } });
    // an NPC's hand prop (look.accessory: lantern, book, notepad, candle, balloon, trowel, rod): the driver's own, built after the
    // driver is hidden so it shows, in the driver's hand (which the flat hand follows)
    if (HAND_PROPS.has(look.accessory)) this.addAccessory(look.accessory);
    this.person = person; this.flatRoot = person.group; person.group.name = 'flat-body'; this.root.add(person.group);
    person.group.traverse((m) => { if (m.isMesh) { m.userData.noMerge = true; m.castShadow = !m.userData.isOutline; } });
    // the name tag over the flat head (and any hat)
    const c = person.debug.ctx, tag = new THREE.Object3D(); tag.position.y = c.HR.y * 1.25 + (spec.headwear ? c.HR.y * 0.45 : 0); c.head.add(tag);
    this.tagAnchor = tag; this.root.userData.tagAnchor = tag;
    // the flat body's own hanging arm (its rest pose, made for its build and age): how far out the upper arm and forearm lean
    const pc = person.debug.ctx;
    this.hang = Object.fromEntries(['left', 'right'].map((k) => { const a = pc.arms[k], P = a.path; return [k, { up: P.u.x, fo: P.f.x }]; }));
    this.P = makePose(THREE); this.rest = { sh: [this.armR.shoulder, this.armL.shoulder].map((n) => n.position.clone()) };
    this.fExpr = null; this.lod = 0; this.lodSkip = 0; this.clock = 0;
    this.drive(0, 0, true);
  }

  update(dt, t, speed = 0, anim = null) {
    super.update(dt, t, speed, anim);
    this.clock = t;
    // a far one updates its flat body less often (the driver keeps every frame, so the game's logic is unchanged)
    if (this.lod >= 2 && (this.lodSkip = (this.lodSkip + 1) % 3) !== 0) return;
    this.drive(dt, t, false);
  }

  /** the driver's joints as a flatstyle pose (makePose's shape), in the flat body's own frame */
  _pose() {
    const P = this.P, root = this.root, D = this.dims;
    root.updateMatrixWorld(true); _inv.copy(root.matrixWorld).invert(); root.getWorldQuaternion(_qr).invert();
    const loc = (n, out) => out.setFromMatrixPosition(n.matrixWorld).applyMatrix4(_inv);
    const rq = (n, out) => n.getWorldQuaternion(out).premultiply(_qr);
    const H = D.legLen;
    loc(this.hips, _v); P.hp.set(_v.x / H, (_v.y - H) / H, _v.z / H);
    rq(this.hips, _qh); P.hipsQ.copy(_qh);
    rq(this.chest, _qc); P.chestQ.copy(_qh).invert().multiply(_qc);
    rq(this.headC, _qt); P.headQ.copy(_qc).invert().multiply(_qt);
    _qi.copy(_qc).invert();
    for (const [side, A] of [['left', this.armL], ['right', this.armR]]) {
      const pa = P.arms[side];
      loc(A.shoulder, _v); loc(A.elbow, _w); loc(A.wrist, _a);
      pa.up.copy(_w).sub(_v).normalize().applyQuaternion(_qi);
      pa.fo.copy(_a).sub(_w).normalize().applyQuaternion(_qi);
      rq(A.wrist, _qt); pa.F.copy(DOWN).applyQuaternion(_qt).applyQuaternion(_qi); pa.th.copy(FWD).applyQuaternion(_qt).applyQuaternion(_qi);
      pa.sh.set(0, 0, 0);
      const holds = A.anchor.children.length > 0, shape = A.hand && A.hand.shape;
      // a hanging arm (idle, walk, standing about) with nothing in the hand: the driver's arm stands out in an A (its idle is made
      // for the classic body's wider hips), so it takes the flat body's own lean out to the side, keeping the driver's swing
      // forward and back; the hand turns with the forearm. Arms that hold, reach or rise stay the driver's.
      const k = holds ? 0 : smooth01(-0.55, -0.85, pa.up.y) * smooth01(-0.25, -0.6, pa.fo.y);
      if (k > 0) {
        const H = this.hang[side];
        _o.copy(pa.fo);
        // a swinging arm (walking, running) passes the hips a little wider, the further it swings
        const sw = SWING_OUT * Math.abs(pa.up.z), sg = Math.sign(H.up) || 1;
        pa.up.x += (H.up + sg * sw - pa.up.x) * k; pa.up.normalize();
        pa.fo.x += (H.fo + sg * sw - pa.fo.x) * k; pa.fo.normalize();
        _qh2.setFromUnitVectors(_o, pa.fo); pa.F.applyQuaternion(_qh2); pa.th.applyQuaternion(_qh2);
      }
      pa.curl = holds || shape === 'grip' ? 1.15 : shape === 'fist' ? 1.35 : 0.42;
    }
    _qi.copy(_qh).invert();
    for (const [side, L] of [['left', this.legL], ['right', this.legR]]) {
      const pl = P.legs[side];
      loc(L.hip, _v); loc(L.knee, _w); loc(L.ankle, _a);
      pl.th.copy(_w).sub(_v).normalize().applyQuaternion(_qi); pl.sh.copy(_a).sub(_w).normalize().applyQuaternion(_qi);
      rq(L.ankle, _qt); pl.foot.copy(_qi).multiply(_qt);
    }
    P.curlW = 1;
    return P;
  }

  drive(dt, t, first) {
    const P = this._pose(), person = this.person;
    // the face: the expression the pose calls for (rebuilt only when it changes), the mouth from talkAt / voiceLevel
    const want = EXPR_FOR[this.key] || this.flatSpec.face.expression;
    if (want !== this.fExpr) { this.fExpr = want; if (!first) person.setFace({ expression: want }); }
    const talk = this.voiceLevel > 0.08 ? Math.min(1, this.voiceLevel * 2) : this.talkT > 0 ? 0.8 : 0;
    // an emote with a Mixamo clip of its own (and nothing in the hands): the clip, in place; otherwise the driver's pose
    const name = !this.armR.anchor.children.length && !this.armL.anchor.children.length && MIXAMO_FOR[this.key], clip = name && clipFor(name);
    if (clip) { person.drive(null, talk); if (person.clip !== clip.name) person.play(clip, { t, fade: 0.2 }); this.mixamo = clip.name; }
    else { if (this.mixamo) { person.stop({ t, fade: 0 }); this.mixamo = null; } person.drive(P, talk); }
    person.update(t);
  }

  // a feature that turns the driver's arms after update (bocce's bowling arm): take the pose again and draw it
  repose() { this.person.drive(this._pose(), 0); this.person.update(this.clock); this.root.updateMatrixWorld(true); }

  // level of detail: 0 near (everything), 1 middle (no outlines), 2 far (no outlines, the flat body posed every third frame)
  setLod(n) {
    if (n === this.lod) return; this.lod = n;
    this.person.group.traverse((m) => { if (m.userData.isOutline) m.visible = n === 0; });
    // past the near ring the fingers go (40 draw calls with their outlines): the palm and thumb stay, a mitten at that size
    const c = this.person.debug.ctx;
    for (const a of Object.values(c.arms)) for (const j of a.joints) j.base.traverse((m) => { if (m.isMesh) m.visible = n === 0; });
  }

  dispose() {
    this.disposed = true;
    this.person.group.traverse((m) => { if (m.geometry && !m.userData.isOutline) m.geometry.dispose(); });
    super.dispose?.();
  }
}

/** the game's makeBody with 'flat' added (see INTEGRATE.md: peak-human.js makeBody calls this first) */
export const isFlat = (look) => FLAT.on && !!look && look.kind === 'flat';   // (a flat player stays flat unless the master switch is off)
export { setOutlines };
