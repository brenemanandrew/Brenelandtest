# Breneland flat style (prototype)

Real 3D people in the soft flat vector look of `reference.png` and `reference2.png`: flat colours, a gentle two-tone shade,
no textures, simple face marks, and the game's dark ink outlines (switchable). Built only from code (smooth shapes), no models, no AI services.

Open `index.html` (it only needs three.js 0.170 from the CDN). Drag to turn, pinch or scroll to zoom.
- **Office** / **Party**: the two groups (the three people from `reference.png`, the four from `reference2.png`).
- **Breneland**: a concept of all seven on a street corner in the game's look, with a game-like camera, two of them walking.
- **Proportions** (every scene): Breneland's Mii-like game proportions are the default everywhere; the button switches
  everyone to the proportions as built and back.
- **Outlines**: the dark inverted-hull outlines, on by default.
- A button per person shows them alone; **All three** / **All four** go back to the group.
- **Create**: a mock of the game's character maker, phone first (one question per screen, big buttons, Back on every step,
  a live preview you can drag to turn): start (Create character, or a mock Log in), how do you identify (M, NB, F; NB picks one of
  the two bodies on the next step), how do you see yourself (Average, Athletic, Plus as build presets in game proportions), skin
  (the figure is grey with its outlines until a tone is picked from 12 on the right or the colour wheel behind "more"; it then
  fills with colour from the feet up), face and hair (two tabs: face shape, expression, facial hair; hair style and colour),
  outfit (3 starter outfits, then swatches per piece), and name, birthday (month and day) and a 4-digit PIN entered twice.
  Start drops the new person into the Breneland street, walking. Nothing is stored or sent; the PIN and birthday are only
  checked and then dropped.
- **Breneland day**: a showcase on three people in the street, no tapping needed: walk in, wave, a frisbee thrown and caught,
  a vault over a box, a ladder climb and a hang, swimming and treading water, fishing, dancing, lying down; then again.
- **Animate > Breneland**: the game's actions (Breneland-Next's ANIM_CODES: idle, walk, run, jump, wave, cheer, laugh, point,
  fish, throw, frisbee, swing, push, climb, vault, swim, dance, lie), each with its clips; a chip plays it in game proportions
  with outlines on. Actions with no clip yet are listed (fishing reel-in, bowling, ballet, waltz, high five).
- **Turntable** spins the view.
- **Tap a person**: they hop and wave, and become the one the dress-up panel edits.
- **Dress up**: per slot a row of options and colour swatches; changes are live.
- **Animate**: Mixamo clips in groups (Idle, Moves, Talk, Hands, Sit, Dance, Fishing, Poses) for the selected person or everyone
  in the scene, with crossfades; **Natural** goes back to the procedural idle.

![front](shot-front.png)
![angle](shot-angle.png)
![side](shot-side.png)
![party](shot-party.png)
![breneland](shot-breneland.png)
![dress up](shot-dressup.png)
![face shapes](shot-faces.png)
![facial hair](shot-beards.png)
![neck and chin strap](shot-neck.png)
![clips](shot-anim.png)
![create](shot-create.png)
![actions](shot-actions.png)
![phone](shot-phone.png)
![close-ups](shot-closeups.png)

## Files
- `flatstyle.js` - the module. `index.html` carries a copy of it inline so it works on its own; after editing
  `flatstyle.js` run `node kit/flatstyle/build.mjs` (the test fails if the copy is stale).
- `shot.mjs` - renders the screenshots headlessly (Playwright): front, angle, side (each person at 90 degrees), party,
  dress-up, a clip sheet (`shot-anim.png`), the face shapes (`shot-faces.png`), the facial hair styles on four face shapes
  (`shot-beards.png`) and a close-up sheet (each person's face front and three-quarter, a hand, the raised or posed hand, the feet).
  `ANGLES=1` also renders every person at 0, 45, 90, 135, 180 degrees, `HANDS=1` extra hand close-ups (pass an output folder).
- `test.mjs` - headless check (see Tested below). Run `node kit/flatstyle/test.mjs`.
  If the sandbox cannot reach the CDN, `npm install three@0.170.0` in a folder outside the repo and set
  `THREE_DIR=<that folder>/node_modules/three`; CDN requests are then served from it (screenshots and test only).
- `reference.png`, `reference2.png`, `feedback-*.png` - Andrew's pictures and review screenshots.

## Using it
```js
import * as THREE from 'three';
import { makePerson, PARTY_PEOPLE } from './flatstyle.js';
const kofi = makePerson(THREE, PARTY_PEOPLE.kofi);
scene.add(kofi.group);
renderer.setAnimationLoop(() => kofi.update(clock.getElapsedTime()));

kofi.wear('outer', { type: 'cardigan', color: '#7d4ba0' });   // swap a part, live
kofi.remove('headwear');                                       // take one off
kofi.setColour('bottom', '#29406a');                           // recolour a part
kofi.setBuild(0.9);                                            // change the build (rebuilds this person)
kofi.setPose('left', 'hip');                                   // rest | raise | hip | chin | hold | toast
kofi.setWalk(1);                                               // legs and arms swing (move the group yourself)
kofi.setProportions('game');                                   // 'game' (Breneland's Mii-like, the default) or 'built'
kofi.setFaceShape('square');                                   // classic round oval heart long soft square angular
kofi.wear('beard', { style: 'chinstrap' });                    // none stubble mustache goatee chinstrap full (hair colour by default)
kofi.greet(clock.getElapsedTime());                            // hop and wave once
```

## Mixamo clips (`anims/`)
Andrew's 38 Mixamo clips (Y Bot, motion only) are converted by `convert-mixamo.mjs` (three.js FBXLoader in Node) into small JSON clips
in `anims/` plus `anims/index.json`. The FBX files stay out of the repo.

Each frame keeps only what the flat-style rig uses, quantised to thousandths: 67 numbers.
- Hips offset (in hip heights) and rotation.
- Chest rotation in the hips frame, and head rotation in the chest frame.
- Per arm, in the chest frame: shoulder offset, upper arm and forearm directions, finger and thumb-side directions, a finger curl.
- Per leg, in the hips frame: thigh and shin directions and the foot's rotation.

Walks, runs, turns and dances are kept at 30 fps, the rest at 15. All 38 clips total about 1.5 MB. Andrew's "Talking" FBX turned
out to be seated (its hips stay low throughout), so it is in the Sit group and gets a chair. To reconvert:
`node kit/flatstyle/convert-mixamo.mjs <three package dir> <folder of .fbx>`.

**Retargeting** uses rotations and directions, not positions, so a clip fits every build and both proportions. The hips offset
scales by the person's hip height.
- The hips and chest turn about their own pivots, and the head turns in the chest.
- Arms go through the same two-bone solver as the poses, so arm surfaces, sleeves, hands and props keep working.
- Legs now have knees: thigh and shin are one continuous surface, and trousers follow the same path.
- Shoes take the foot's rotation, and the feet are kept above the floor.
- Skirts and long jackets are pushed out of the way of the thighs and shins every frame.
- Fingers curl from the clip.
- The springy layer stays on top: breathing, bob, blinks, hair lag and talking mouths. Talking clips open the mouth.

**In use:** `person.play(clip, { fade })` crossfades from whatever is showing (another clip or the procedural idle), and
`person.stop()` fades back.
- Sitting clips bring a simple chair, set under the clip's lowest hip height.
- Drinking clips put a glass in the hand that lifts, the phone clips a phone, the fishing clips a rod, and Carrying a box
  between the hands.
- In the Breneland scene the two walkers play the walk clips and move along the street at the clip's stride speed. The
  others idle or talk.

## Round 6: face shapes, facial hair, outlines, phones, jackets
- **Face shapes** (`FACE_SHAPES`, `spec.faceShape`, `person.setFaceShape`, a Face row in Dress up): classic (the old head),
  round, oval, heart, long, soft, square and angular. Each is a set of numbers for the head: width, height and depth, how much
  the jaw tapers, how square the jaw's corner is and how short the chin is. Eyes, brows, nose, mouth, ears, hair, hats, glasses
  and beards are all placed on that head's surface, so they follow every shape, in both proportions and in every clip.
  Defaults: Grace round, Theo oval, Mia heart, Kofi square, Walt angular, Ama soft, Rosa long.
- **Jaw profiles (round 7)**: the shapes also change the side view. The head is one surface function (`shapePt`) whose lower
  half is shaped separately at the front (chin) and at the back (jaw corners), plus profile terms per shape: chin forward or
  back, chin length, jaw fullness, and a flat jaw underside that is level for square (with visible jaw corners) and slants from
  the ear down to a pointed chin for angular. Round and soft have full jaws and a soft receding chin, heart and oval a small
  forward chin, long a long chin. Classic is unchanged. Face marks are baked onto the surface with an exact inverse
  (`unsurf`), so eyes, mouth, beards, hats, glasses and hair still sit on every shape. `shot-faces.png` has a side-view row.
- **Neck to jaw (round 9)**: the neck is one surface from inside the collar up into the underside of the head. Its top edge
  lies just inside the head's own surface (under the jaw at the front, on the skull base at the back) and is recomputed every
  frame after the head turns, so the jaw flows into the neck, the outline runs on from chin to neck to collar, and there is no
  seam or gap in any clip. Square's jaw underside now slopes a little toward the neck.
- **Goatee and chin strap (round 9)**: the mustache runs to full thickness at its ends and the goatee has side bars past the
  mouth corners, so mustache, goatee and strap are one piece round the mouth. The mouth stays clear and keeps moving.
- **Facial hair** (beard slot): none, stubble (a thin wash between hair and skin colour), mustache, goatee (with mustache),
  chin strap with goatee (Walt's default) and the full beard. Patches are cut at the mouth line: the part below rides on a jaw
  that drops a little when the person talks or greets, so the beard moves with the mouth. Colour defaults to the hair colour.
  A mouth stroke that lands on a beard turns lip coloured so it stays visible.
- **Outlines**: `addOutlines(THREE, root)` gives every lit mesh a child that shares its geometry, drawn back faces only and pushed
  out along the normals by a fixed number of screen pixels (`setOutlines(THREE, { px, fov, height, visible })`), so the line is
  the same thickness at any distance and follows every animated surface. Face marks, beads, curls, glasses and glass are left
  out (`userData.noOutline`, flat and see-through materials), so nothing z-fights or draws over the face.
- **Phones**: Texting While Standing now holds the phone in both hands in front of the chest, screen to the eyes, thumbs on it,
  head tilted down. Talking On A Cell Phone holds it to the ear. Both are fitted on top of the clip (`phoneHold`).
- **Jackets over trousers**: below the waist the jacket and the top now follow the hips (as the trousers do) instead of the
  chest, so a bend at the waist folds them together. The jacket is kept outside the trouser legs (including the part above the
  hip joint, which swings back when sitting) and outside the trouser seat, belt and skirt. `__flat.layerPoke(k)` in the viewer
  is a ray probe for anything under the jacket showing through it; the test runs it at rest and in walks, sitting, crouching
  and dances, and checks that it does find pokes when the fitting is switched off.

## Batch 2 clips and set pieces (round 10)
34 more Mixamo clips (Drive folder Mixamo, batch 2) are converted into `anims/` (72 clips, about 2.3 MB in all). Batch 2 clips
come with root motion; the converter starts each at the origin facing forward (the ladder clip starts turned round and a hip
height to the side), makes the walk, jog and swim loops stay in place (their travel speed is kept as `travel`), and plays
Swinging back and forth (`pingpong`).

Set pieces are built with the clip in the person's own frame and placed from the clip's data, so they fit any build and both
proportions: a frisbee or ball that leaves the hand at the fastest point of the throw and flies off (or flies in and lands in
the hands for the catch), a fence or vaulting box where the hips are highest, a ladder in front of the hands with rungs spaced
to the clip's climb, a wall whose top is where the hands grip, water at chest height (neck height when treading) with
ripples and the body showing through it tinted, a tire swing whose branch is at the centre of the hips' arc, a crate in front
of the hands, a towel under a lying body, and the rod for fishing. Hands close on rungs, ledges, the rope, the rod and anything
held before it is thrown. Lying clips keep the body on the floor; swims float (never through the pool floor).

## Round 12: hats, merging, detail
- **Hats.** Each hat covers the skull from its own hat line up (`HAT_LINE`), 5 mm off the head surface, so it fits every face
  shape and both ages. A covering hat hides the hair and draws a band of hair below the hat line only (no speckles). Brims are
  solid and sized from the head at the hat line. The test probes every hat on four heads for hair or head poking through and
  for a hat floating off the skull (chef left out of the poke check, hood out of the float check). Sheet:
  `../flatbody/shot-hats.png`.
- **Merging.** `build()` merges each slot's still pieces per parent and material into one vertex-coloured mesh
  (`spec.merge !== false`); moving pieces (tubes, neck, blinking eyes, flyers) are flagged `userData.dynamic` and stay apart.
  A merged mesh keeps the frame of its first piece.
- **Detail.** `spec.detail` (1 in the viewer, 0.5 in the game) scales rings, segments and spheres.
- **Accessories** stand clear of every layer: the scarf loop, backpack, satchel and bow tie are placed from the outermost
  layer, with straps lying on the clothes.

## Round 13: clipping fixes for the ship
- An outer layer's sleeve has twice the elbow room and more rings, and a shirt sleeve under a jacket sits 3 mm closer: a hard
  bend (the Mixamo cheer) no longer brings the shirt sleeve through the jacket sleeve.
- The scarf's loop rises and opens as the arms go up (and with a clip's shrug), and a kid's loop is wider.
- A kid's long jacket or coat keeps more room over the thighs (sitting on the tire swing).
- Slimmer headphone cups (an arm raised past the ear clears them).
- The beanie's pom is a lighter shade of the hat (it was cream and read as an empty ring on light backgrounds).

## Body and slots (the modular part)
A person is a **body** plus **parts in slots**.

The body (`makeBody`) holds the shared surface description for the person's sex and build, and every part is built from it:
- `tr(y)`: torso half-width by height. `radial(y, theta)` adds the bust, seat and small-of-back curves for women, so the side
  view has an S-curve. `torsoShape(off)` and `torsoShell({ y0, y1, off, gap, extra })` give a shell `off` metres above the skin.
  `torsoPoint(x, y, off)` gives a point on the front of any layer.
- `legP(y)`: the leg profile. `ctx.legs` are the leg groups.
- `surf(yaw, pitch, lift)`, `headPatch(...)`, `place(...)` and `bake(...)`: points, patches and flat marks on the head surface.
- `ctx.arms[side]`: shoulder, elbow and hand frames from the arm solver. `addArmTube(ctx, arm, { from, to, rad }, material)`
  makes a surface that follows the arm (the skin and every sleeve use it).
- Anchors: `body`, `hips`, `upper` (sways and breathes), `head`, and `hairRoot` (lags the head a little).

Because garments are offset shells of these profiles, any garment fits any build and moves with it. There is no fitting step.

**Slots:**

| Slot | Spec | Options |
| --- | --- | --- |
| hair | `{ style, color, color2, fringe, sweep }` | none, buzz, swept, curly, bob, long, longcurly |
| headwear | `{ type, color, color2 }` | partyhat, wrap |
| glasses | `{ shape, color, thick }` | round, rect |
| beard | `{ style, color }` | full, goatee (the mouth is drawn on top of it) |
| earrings | colour | small studs with a little swing |
| top | `{ type, color, neck, sleeves, tucked, loose }` | tee, blouse, shirt, sleeveless, vneck; neck crew, v, scoop, shirt |
| tie | colour | only with a shirt |
| bottom | `{ type, color }` | trousers, wide, skirt |
| belt | `{ color, buckle, width }` | |
| outer | `{ type, color, lapel }` | blazer, cardigan, longcardigan |
| necklace | `{ type, color, gem }` | pearls, chain, pendant, choker |
| shoes | colour (or `{ color, sole }`) | loafers; flats with a skirt |
| held | `{ type: 'glass', color }` | a wine glass, held in a hold or toast pose |

`SLOTS`, `SLOT_OPTIONS` and `SLOT_KEY` are exported for UIs.

**What a swap rebuilds:**
- Most slots rebuild only themselves.
- The garment layers (top, tie, bottom, belt, outer, necklace, shoes) depend on each other: a neckline sets where the jacket
  lapels lie, a skirt changes the shoes and the arm rest pose, a tucked top changes the waistband. So swapping any of them
  rebuilds that layer set, not the body.
- A beard also rebuilds the face marks, so the mouth sits on it.
- `setBuild` and a skin colour change rebuild the whole person, inside the same `group`.

Every mesh a part adds is recorded and disposed on removal; the test checks there is nothing left over.

**Adding a garment** is a small entry in `BUILDERS` (or a new branch in an existing builder): a function `(ctx, spec)` that
adds meshes through `ctx.mesh` / `ctx.U` / `ctx.add` / `addArmTube`, using the body's shells. For example, a waistcoat would be:
```js
waistcoat: (ctx, w) => {
  const m = toonMat(ctx.THREE, w.color, { side: ctx.THREE.DoubleSide });
  ctx.U(new ctx.THREE.Mesh(ctx.torsoShell({ y0: 0.95, y1: ctx.L.topTop, off: ctx.L.topOff + 0.008,
    gap: (y) => 0.3 + Math.max(0, y - 1.2) * 2 }), m));
},
```
Add the slot name to `SLOTS` (and to `CLOTHING` if it layers with the others) and its options to `SLOT_OPTIONS`.

## How it is built
- **Shells.** One generator, `ringShell`: rings stacked up the body with an oval cross-section, an optional front opening
  and an extra radius by angle. It makes the torso, tops, jackets, trousers, skirts, legs and most hair.
  - Jackets lie on the chest near their opening (the shell hugs the layer below there), and lapels are a colour band.
  - Shirt collars and ties are flat pieces mapped onto the shirt surface.
- **Arms.**
  - A small two-bone solver puts the wrist on a target, with the elbow toward a pole and the hand oriented by finger and
    palm directions. Poses: rest, raise (palm out), hip, chin, hold and toast (wine glass).
  - Each arm is one continuous tapered surface rebuilt every frame along shoulder, elbow and wrist. The upper arm is fuller
    at the bicep, there is a slight elbow, and the forearm is fuller near the elbow and narrows to a flat wrist (about 62
    percent). The wrist runs straight into the back of the hand. Sleeves follow the same path.
- **Hands.** A soft palm, four two-part fingers side by side and a two-part thumb on the forward side. Each pose has its own
  grip (`GRIPS`), with a curl per finger and a thumb direction:
  - rest: relaxed, palms to the thighs;
  - hold: index and middle round the stem, ring and little tucked more, thumb across the front;
  - hip: fingers resting flat, thumb back;
  - chin: index along the jaw, the rest curled under.

  When someone sips, the arm solver works back from the lips through the tilted glass and the grip, so the rim meets the
  mouth while the head tips back.
- **No skin through cloth.** The torso skin is split at the waist: the upper part squashes with the tops, the lower part
  stays with the trousers. Sway moves the whole body, so the upper body never twists against the hips. Sleeves have extra
  room at the elbow and a flared cuff. The test sends rays along the skin normals at rest and at the greet's peak squash
  and stretch.
- **Shoes.** A footprint sole with thickness, plus an upper that is low at the toe, rises over the instep and holds the
  heel. With a skirt they are flats showing the top of the foot.
- **Faces.** Flat unlit marks baked onto the head surface (or onto the beard), so they never sink in at an angle. Each face
  has open eyes with a highlight (or bold closed arcs for a wince or a laugh), brows tilted per expression, lips or a mouth
  stroke or an open smile, a soft nose and optional blush.
- **Hair and headwear.**
  - Shells, curls (spheres scattered over the shell), and patches on the head that run between two pitch lines so their
    edges are clean curves (buzz cut, beards, head wrap).
  - Party hat and wrap knot.
- **Shading.** `MeshToonMaterial` with a 3-step ramp, a strong ambient fill and one soft key light. No shadows except a
  soft blob under each person.
- **Motion.** All of it is a function of time, so it loops and can be frozen for screenshots, with a small one-shot greet
  on top.
  - Breathing, a rhythmic bob with slight squash and stretch, and a weight shift that steps side to side and settles with
    a small overshoot.
  - Listening head turns and nods with springy settles, and blinks.
  - Hair, earrings and the pendant lag a little behind.
  - Per-person gestures, each with its own tempo: Grace nods and glances at the cup, Theo shrugs, Mia's raised hand
    talks, Kofi and Walt sip, Ama taps her chin, Rosa laughs.
- **Draw calls.** About 80 to 530 meshes per person (curly hair is the most), with materials shared per colour. That is
  fine for a handful of people. For a crowd, merge each person's static parts per material.

## Breneland concept (the third scene)
What the game looks like, from `breneland-next-showcase.png`, `breneland-door.png` and the game's code on Drive
(`toon.js`, `human.js`, `bodies-geo.js`, `world-town.js`):
- **Shading:** cel shading with a strong 3-step ramp (0.38, 0.72, 1.0) and a screen-space ink outline (`#1c1a2e`).
- **People:** Mii-style. The default round head is 0.67 m tall (x 0.86 scale), about 0.58 m on a body about 1.8 m tall,
  so roughly a third of the height. Legs to the hip are 0.46 to 0.61 m (x 1.1), the torso 0.43 to 0.51 m, the neck short,
  and the upper arm and forearm about 0.2 m each.
- **Town:** tar `#5d6168`, sidewalk `#d4cfc5`, kerb `#bdb7ab`, a yellow centre line, pastel clapboard houses with darker
  roofs, street lamps about 4.6 m tall, bright grass, chunky low-poly trees, white picket fences, warm daylight.

The scene rebuilds that in plain code: a street, sidewalks and kerbs, four houses, a fence, trees, lamps and a mailbox, using
the game's ramp and colours, with simple edge lines on the buildings standing in for the ink pass. The **game**
proportions:
- head x 1.95;
- legs x 0.7;
- arms x 0.76;
- body 12 percent wider.

That gives about 3.5 heads tall at about 1.7 m, against the game's about 3. The people themselves keep their soft
flat shading and have no outlines.

## How close it is to the references
It is clearly the same family: the palettes, flat faces, glasses, hair shapes, the cream room with arched windows, party
hat, head wrap, wine glasses.

What still differs:
- Bodies are simpler than the drawings (no fabric folds or creases).
- Heads are a bit small next to the drawings.
- Mia's ruffled neckline is a plain V.
- The goatee and the head wrap are simplified.

See the update note for anything found in the last review.

## Direction for Breneland (not wired in)
Breneland-Next already has code-built people (`human.js`) and toon materials (`toon.js`). I could not see that code, so this is
a direction, not a drop-in:
1. Keep the game's skeleton and animation, and swap the look: `toonRamp` / `toonMat` (3-step ramp, ambient-heavy light) give
   this softer flat shading.
2. Use the body-plus-slots model for the character creator and shops: a shop item is a slot spec, `wear()` puts it on, and
   garments fit every build because they are shells of the body's profiles. For skinning on the game's rig, give each ring the
   weight of the bone it sits on (spine, hips, thighs) and drive the arm solver from the rig's arm bones.
3. Reuse the face kit (flat marks baked on the head) for expressions and emotes, and `greet()`-style one-shots for emotes.

Reusable as is: `toonRamp`, `toonMat`, `flatMat`, `ringShell`, the body context, the slot builders, `buildHand`, `buildShoe`,
`buildGlass`, the arm solver and arm surface, and the spec format.
