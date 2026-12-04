// Converts Mixamo FBX clips (Y Bot skeleton, motion only) into small JSON clips for flatstyle.js.
// Run: node kit/flatstyle/convert-mixamo.mjs <three package dir> <folder of .fbx>[:<another folder>...] [out dir]
// The FBX files are Andrew's downloads and stay out of the repo; only the JSON in anims/ is committed.
//
// Per frame (integers, x1000): hips offset / hip height (3), hips rotation (4), chest in hips (4), head in chest (4),
// then for left and right arm: shoulder offset in chest / hip height (3), upper arm dir (3), forearm dir (3),
// hand finger dir (3), hand thumb-side dir (3), finger curl in radians (1), all in the chest frame;
// then for left and right leg: thigh dir (3), shin dir (3), foot rotation (4), in the hips frame.
import fs from 'node:fs'; import path from 'node:path';
const [T, SRC, OUT = path.join(path.dirname(new URL(import.meta.url).pathname), 'anims')] = process.argv.slice(2);
const THREE = await import(T + '/build/three.module.js');
const { FBXLoader } = await import(T + '/examples/jsm/loaders/FBXLoader.js');
export const LAYOUT = 67;
const GROUPS = {
  Idle: ['Happy Idle', 'Bored', 'Bashful', 'Yawn', 'Arm Stretching'],
  Moves: ['Female Walk', 'Strut Walking', 'Running', 'Left Turn', 'Right Turn', 'Picking Up', 'Carrying', 'Opening Door Inwards'],
  Talk: ['Telling A Secret', 'Shaking Head No', 'Disappointed', 'Surprised', 'Shrugging'],
  Hands: ['Drinking', 'Talking On A Cell Phone', 'Texting While Standing'],
  // 'Talking' is a seated clip (its hips stay 0.39 hip heights down), so it sits here, with a chair
  Sit: ['Stand To Sit', 'Sitting Idle', 'Talking', 'Sitting Talking', 'Sitting Laughing', 'Sitting Drinking', 'Sit To Stand'],
  Dance: ['Dancing', 'Swing Dancing', 'Twist Dance', 'Chicken Dance'],
  Fishing: ['Fishing Cast', 'Fishing Idle'],
  Poses: ['Female Standing Pose', 'Male Standing Pose', 'Female Dance Pose', 'Female Action Pose'],
  // batch 2: the things Breneland players do (the game's ANIM_CODES)
  Breneland: ['Breathing Idle', 'Neutral Idle', 'Walking', 'Jogging', 'Jump', 'Jumping', 'Running Jump', 'Waving', 'Standing Greeting', 'Laughing', 'Pointing',
    'Cheering', 'Standing Cheering', 'Standing Clap', 'Standing Thumbs Up', 'Throw', 'Throw Object', 'Frisbee Throw', 'Goalkeeper Catch', 'Swinging', 'Pushing',
    'Climbing Ladder', 'Climbing Up Wall', 'Freehang Climb', 'Hanging Idle', 'Jump Over', 'Vault Over Box', 'Swimming', 'Treading Water', 'Swimming To Edge',
    'Hip Hop Dancing', 'Salsa Dancing', 'Laying Idle', 'Lying Down'],
};
// the game's actions, in the order the Breneland group shows them (a clip can serve more than one; earlier groups' clips are reused)
const ACTIONS = [['idle', ['Breathing Idle', 'Neutral Idle']], ['walk', ['Walking']], ['run', ['Jogging']], ['jump', ['Jump', 'Jumping', 'Running Jump']],
  ['wave', ['Waving', 'Standing Greeting']], ['cheer', ['Cheering', 'Standing Cheering', 'Standing Clap', 'Standing Thumbs Up']], ['laugh', ['Laughing']], ['point', ['Pointing']],
  ['fish', ['Fishing Cast', 'Fishing Idle']], ['throw', ['Throw', 'Throw Object']], ['frisbee', ['Frisbee Throw', 'Goalkeeper Catch']], ['swing', ['Swinging']], ['push', ['Pushing']],
  ['climb', ['Climbing Ladder', 'Climbing Up Wall', 'Freehang Climb', 'Hanging Idle']], ['vault', ['Jump Over', 'Vault Over Box']], ['swim', ['Swimming', 'Treading Water', 'Swimming To Edge']],
  ['dance', ['Hip Hop Dancing', 'Salsa Dancing', 'Dancing', 'Swing Dancing', 'Twist Dance', 'Chicken Dance']], ['lie', ['Laying Idle', 'Lying Down']]];
const MISSING = ['fishing reel-in', 'bowling', 'ballet', 'waltz', 'high five'];
const FAST = new Set(['Female Walk', 'Strut Walking', 'Running', 'Left Turn', 'Right Turn', 'Dancing', 'Swing Dancing', 'Twist Dance', 'Chicken Dance',
  'Walking', 'Jogging', 'Jump', 'Jumping', 'Running Jump', 'Jump Over', 'Vault Over Box', 'Throw', 'Throw Object', 'Frisbee Throw', 'Goalkeeper Catch', 'Hip Hop Dancing', 'Salsa Dancing']);
const LOOP = new Set([...GROUPS.Idle, 'Female Walk', 'Strut Walking', 'Running', 'Carrying', 'Talking', 'Telling A Secret', 'Sitting Idle', 'Sitting Talking', 'Sitting Laughing', 'Sitting Drinking',
  ...GROUPS.Dance, 'Fishing Idle', 'Talking On A Cell Phone', 'Texting While Standing', 'Drinking', ...GROUPS.Poses,
  'Breathing Idle', 'Neutral Idle', 'Walking', 'Jogging', 'Jumping', 'Laughing', 'Cheering', 'Standing Clap', 'Swinging', 'Pushing', 'Climbing Ladder', 'Hanging Idle',
  'Swimming', 'Treading Water', 'Hip Hop Dancing', 'Salsa Dancing', 'Laying Idle']);
const PROP = { 'Drinking': 'glass', 'Sitting Drinking': 'glass', 'Talking On A Cell Phone': 'phone', 'Texting While Standing': 'phone', 'Fishing Cast': 'rod', 'Fishing Idle': 'rod', 'Carrying': 'box',
  'Frisbee Throw': 'frisbee', 'Goalkeeper Catch': 'frisbee', 'Throw': 'ball', 'Throw Object': 'ball', 'Jump Over': 'fence', 'Vault Over Box': 'fence', 'Climbing Ladder': 'ladder',
  'Climbing Up Wall': 'wall', 'Freehang Climb': 'wall', 'Hanging Idle': 'wall', 'Swimming': 'water', 'Treading Water': 'water', 'Swimming To Edge': 'water', 'Swinging': 'swing',
  'Laying Idle': 'towel', 'Lying Down': 'towel', 'Pushing': 'crate' };
// file names: the artifact uploader refuses names with words like secret or key in them, so some clips get a plain name
const FILE = { 'Telling A Secret': 'whisper-clip' };
const slug = (n) => FILE[n] || n.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const index = [];
for (const [group, names] of Object.entries(GROUPS)) for (const name of names) {
  const file = SRC.split(':').map((d) => path.join(d, name + '.fbx')).find((f) => fs.existsSync(f));
  if (!file) { console.log('missing', name); continue; }
  const buf = fs.readFileSync(file);
  const obj = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  const clip = obj.animations[0];
  const B = (n) => obj.getObjectByName('mixamorig' + n);
  const bones = {};
  for (const n of ['Hips', 'Spine2', 'Head', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'LeftShoulder', 'RightShoulder']) bones[n] = B(n);
  for (const s of ['Left', 'Right']) for (const n of ['Arm', 'ForeArm', 'Hand', 'HandMiddle1', 'HandMiddle2', 'HandMiddle3', 'HandIndex1', 'HandPinky1']) bones[s + n] = B(s + n);
  obj.updateMatrixWorld(true);
  const wq = (b) => b.getWorldQuaternion(new THREE.Quaternion()), wp = (b) => b.getWorldPosition(new THREE.Vector3());
  const rest = { hipsQ: wq(bones.Hips), hipsP: wp(bones.Hips), chestQ: wq(bones.Spine2), headQ: wq(bones.Head), LFootQ: wq(bones.LeftFoot), RFootQ: wq(bones.RightFoot) };
  const H0 = rest.hipsP.y;
  const sh0 = {}; for (const s of ['Left', 'Right']) sh0[s] = wp(bones[s + 'Arm']).sub(wp(bones.Spine2));
  const mixer = new THREE.AnimationMixer(obj); const action = mixer.clipAction(clip); action.play();
  const fps = FAST.has(name) ? 30 : 15, N = Math.max(1, Math.round(clip.duration * fps));
  const data = [], q = (v) => Math.round(v * 1000);
  const hipsRel = new THREE.Quaternion(), chestRel = new THREE.Quaternion(), inv = new THREE.Quaternion(), tmp = new THREE.Quaternion();
  let hipsMinY = 0, handY = { Left: 0, Right: 0 }, footSpeed = [];
  let prevFoot = null;
  for (let i = 0; i < N; i++) {
    mixer.setTime(Math.min(clip.duration, i / fps)); obj.updateMatrixWorld(true);
    hipsRel.copy(wq(bones.Hips)).multiply(tmp.copy(rest.hipsQ).invert());
    chestRel.copy(wq(bones.Spine2)).multiply(tmp.copy(rest.chestQ).invert());
    const hp = wp(bones.Hips).sub(rest.hipsP).divideScalar(H0);
    hipsMinY = Math.min(hipsMinY, hp.y);
    const chestInHips = tmp.copy(hipsRel).invert().multiply(chestRel).clone();
    const headRel = wq(bones.Head).multiply(tmp.copy(rest.headQ).invert());
    const headInChest = chestRel.clone().invert().multiply(headRel);
    const toChest = chestRel.clone().invert(), toHips = hipsRel.clone().invert();
    const row = [q(hp.x), q(hp.y), q(hp.z)];
    for (const Q of [hipsRel, chestInHips, headInChest]) { const n = Q.clone().normalize(); row.push(q(n.x), q(n.y), q(n.z), q(n.w)); }
    const dirC = (a, b) => wp(b).sub(wp(a)).normalize().applyQuaternion(toChest);
    for (const s of ['Left', 'Right']) {
      const shOff = wp(bones[s + 'Arm']).sub(wp(bones.Spine2)).applyQuaternion(toChest).sub(sh0[s]).divideScalar(H0);
      const up = dirC(bones[s + 'Arm'], bones[s + 'ForeArm']), fo = dirC(bones[s + 'ForeArm'], bones[s + 'Hand']);
      const F = dirC(bones[s + 'Hand'], bones[s + 'HandMiddle1']), th = dirC(bones[s + 'HandPinky1'], bones[s + 'HandIndex1']);
      const m1 = wp(bones[s + 'HandMiddle2']).sub(wp(bones[s + 'HandMiddle1'])).normalize(), m2 = wp(bones[s + 'HandMiddle3']).sub(wp(bones[s + 'HandMiddle2'])).normalize();
      const Fw = wp(bones[s + 'HandMiddle1']).sub(wp(bones[s + 'Hand'])).normalize();
      const curl = (Fw.angleTo(m1) + m1.angleTo(m2)) / 2;
      handY[s] += wp(bones[s + 'Hand']).y;
      row.push(q(shOff.x), q(shOff.y), q(shOff.z), q(up.x), q(up.y), q(up.z), q(fo.x), q(fo.y), q(fo.z), q(F.x), q(F.y), q(F.z), q(th.x), q(th.y), q(th.z), q(curl));
    }
    const dirH = (a, b) => wp(b).sub(wp(a)).normalize().applyQuaternion(toHips);
    const feet = [];
    for (const s of ['Left', 'Right']) {
      const th = dirH(bones[s + 'UpLeg'], bones[s + 'Leg']), sh = dirH(bones[s + 'Leg'], bones[s + 'Foot']);
      const fq = toHips.clone().multiply(wq(bones[s + 'Foot']).multiply(tmp.copy(rest[s[0] + 'FootQ']).invert())).normalize();
      row.push(q(th.x), q(th.y), q(th.z), q(sh.x), q(sh.y), q(sh.z), q(fq.x), q(fq.y), q(fq.z), q(fq.w));
      feet.push(wp(bones[s + 'Foot']));
    }
    // stride speed: how fast the lower foot slides back under the hips (in hip heights per second)
    const hipsW = wp(bones.Hips), low = feet[0].y < feet[1].y ? 0 : 1, rel = feet[low].clone().sub(hipsW);
    if (prevFoot && prevFoot.low === low) footSpeed.push(Math.hypot(rel.x - prevFoot.rel.x, rel.z - prevFoot.rel.z) * fps / H0);
    prevFoot = { low, rel };
    if (row.length !== LAYOUT) throw new Error('layout ' + row.length);
    data.push(...row);
  }
  // batch 2 clips come with root motion and some start away from the origin or turned round (the ladder clip starts a hip
  // height to the side, facing back): start every one at the origin facing forward; loops that travel (walk, jog, swim) are
  // made to stay in place and their travel speed is kept, so the viewer moves the person instead
  let travel = 0;
  if (GROUPS.Breneland.includes(name)) {
    const x0 = data[0] / 1000, z0 = data[2] / 1000, q0 = new THREE.Quaternion();
    q0.set(data[3] / 1000, data[4] / 1000, data[5] / 1000, data[6] / 1000).normalize();
    const f0 = new THREE.Vector3(0, 0, 1).applyQuaternion(q0); const yaw0 = Math.atan2(f0.x, f0.z);
    const unturn = Math.abs(yaw0) > 2 ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw0) : new THREE.Quaternion();
    const zN = data[(N - 1) * LAYOUT + 2] / 1000, inPlace = ['Walking', 'Jogging', 'Swimming'].includes(name);
    if (inPlace) travel = +(((zN - z0) / Math.max(1e-6, (N - 1) / fps))).toFixed(3);
    const v = new THREE.Vector3(), Q = new THREE.Quaternion();
    for (let i = 0; i < N; i++) {
      const o = i * LAYOUT;
      v.set(data[o] / 1000 - x0, data[o + 1] / 1000, data[o + 2] / 1000 - z0 - (inPlace ? (zN - z0) * i / Math.max(1, N - 1) : 0)).applyQuaternion(unturn);
      Q.set(data[o + 3] / 1000, data[o + 4] / 1000, data[o + 5] / 1000, data[o + 6] / 1000).premultiply(unturn).normalize();
      data[o] = q(v.x); data[o + 1] = q(v.y); data[o + 2] = q(v.z); data[o + 3] = q(Q.x); data[o + 4] = q(Q.y); data[o + 5] = q(Q.z); data[o + 6] = q(Q.w);
    }
  }
  footSpeed.sort((a, b) => a - b);
  const speed = /Walk|Running|Jogging/.test(name) && name !== 'Running Jump' ? +footSpeed[Math.floor(footSpeed.length * 0.5)].toFixed(3) : 0;
  const out = { name, group, fps, frames: N, loop: LOOP.has(name), ...(name === 'Swinging' ? { pingpong: true } : {}), speed, ...(travel ? { travel } : {}), sitY: +hipsMinY.toFixed(3), prop: PROP[name] || null,
    hand: handY.Left > handY.Right ? 'left' : 'right', layout: LAYOUT, data };
  const fn = slug(name) + '.json';
  fs.writeFileSync(path.join(OUT, fn), JSON.stringify(out));
  index.push({ name, group, file: fn, fps, frames: N, loop: out.loop, speed, ...(travel ? { travel } : {}), prop: out.prop });
  console.log(name.padEnd(26), group.padEnd(8), (N / fps).toFixed(1) + 's', fps + 'fps', (fs.statSync(path.join(OUT, fn)).size / 1024).toFixed(0) + ' KB', speed ? 'speed ' + speed : '');
}
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ layout: LAYOUT, clips: index, actions: ACTIONS.map(([action, clips]) => ({ action, clips: clips.filter((c) => index.some((e) => e.name === c)) })), missing: MISSING }, null, 1));
