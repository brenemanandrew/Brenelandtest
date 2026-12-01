# Integrating the flat bodies into Breneland-Next

For the Breneland master session. Read README.md first (what it is, what was tested, the performance table). Do not deploy
until Andrew says so. All line references are to the Drive copy of the game (folder Breneland-Next source, 2026-11-30).

## 1. Copy these files into the game's `js/` folder
- `kit/flatstyle/flatstyle.js` as `js/flatstyle.js` (no imports; takes THREE as an argument)
- `kit/flatbody/flat-human.js`, `flat-look.js`, `flat-npcs.js`, `flat-switch.js`, `flat-clipcheck.js` as `js/<same name>`
- `kit/flatbody/tools/flat-clip-check.html` next to the game's `index.html` (only needed to run the monitor), and
  `tools/flat-clip-check.mjs` into the game's `tools/`.

Nothing in ANIM_CODES or HELD_CODES changes (nothing appended, nothing reordered).

## 2. Small patches to existing files

### peak-human.js: makeBody routes 'flat'
```diff
+import { FlatHuman, isFlat } from './flat-human.js';
 ...
-export function makeBody(look, build = null) { return isPeak(look) ? new PeakHuman(look, build) : new Human(look, build); }
+export function makeBody(look, build = null) { return isFlat(look) ? new FlatHuman(look, build) : isPeak(look) ? new PeakHuman(look, build) : new Human(look, build); }
```
player.js, net.js and creator-body.js already build through makeBody, so the local player, the remote players and the creator's
preview all follow. `isFlat` is false whenever `FLAT.players` is off: the same look then builds a classic Human.

### human.js avatarLook: let the flat keys through
```diff
     kind: look.kind === 'peak' ? 'peak' : undefined, pk: look.kind === 'peak' ? { ... } : undefined,
+    ...(look.kind === 'flat' ? { kind: 'flat', fl: look.fl && typeof look.fl === 'object' ? look.fl : {} } : {}),
```
(after the existing `pk:` line, inside the returned object). An older page without this line drops `kind: 'flat'` and draws the
classic body from the classic keys: the fallback for a mixed deploy.

### npcs.js: the townsfolk (only when FLAT.npcs is on)
```diff
+import { FlatHuman } from './flat-human.js';
+import { flatNpcLook, isFlatNpc } from './flat-npcs.js';
 ...
   makeBody(def) {
-    const ch = def.kind === 'human' ? new Human({ ...def.look })
+    const ch = def.kind === 'human' ? (isFlatNpc(def.id) ? new FlatHuman(flatNpcLook(def.id, def.look)) : new Human({ ...def.look }))
 ...
-      build() { this.h = new Human({ ...def.look }); ...
+      build() { this.h = isFlatNpc(def.id) ? new FlatHuman(flatNpcLook(def.id, def.look)) : new Human({ ...def.look }); ...
```
(def.look already carries what the NPC Editor saved, so the editor keeps working: flatNpcLook only adds kind 'flat' and fl.)

### kids-roam.js: Tess and Rudy
```diff
+import { FlatHuman } from './flat-human.js';
+import { flatNpcLook, isFlatNpc } from './flat-npcs.js';
 ...
-    const h = new Human({ ...LOOK[id] });
+    const h = isFlatNpc(id) ? new FlatHuman(flatNpcLook(id, LOOK[id])) : new Human({ ...LOOK[id] });
```
mall-staff.js and kevin-crew.js build through `npcs.makeBody(def)`, so they follow npcs.js.

### The outline thickness
flatstyle's outlines are a fixed number of screen pixels: call once at start and on every resize, where the game sizes its
renderer:
```js
import * as THREE from 'three'; import { setOutlines } from './flatstyle.js';
setOutlines(THREE, { visible: true, px: 1.6, fov: camera.fov, height: window.innerHeight });
```

### Level of detail (recommended)
Where the game already decides who is near (npcs.js update, the town cast), call `body.setLod?.(0 | 1 | 2)` on flat bodies:
0 near, 1 middle (no outlines, no finger meshes), 2 far (as 1, and the flat body posed every third frame; the driver keeps
every frame). A simple rule that met the triangle target in the measure: the nearest 6 at 0, the next 6 at 1, the rest at 2.

### The Mixamo clips (round 12)
Copy `kit/flatstyle/anims/` (index.json and the clip files) to the game's public folder as `flat-anims/`. FlatHuman fetches
a clip the first time its anim key is asked for (the driver's pose meanwhile); to load them up front, once at start:
```js
import { preloadFlatClips, FLAT_ANIMS } from './flat-human.js';
FLAT_ANIMS.base = './flat-anims/';   // (the default; change it if the folder sits elsewhere)
preloadFlatClips();
```
The mapping is `MIXAMO_FOR` in flat-human.js, by ANIM_CODES key:
| anim key | plays | why |
|---|---|---|
| wave | Waving | in place, hands empty |
| cheer | Cheering | in place, hands empty |
| laugh | Laughing | in place, hands empty |
| dance | Dancing | in place, hands empty |
| hiphop | Hip Hop Dancing | in place, hands empty |
| ballroom | Salsa Dancing | in place, hands empty |
| point | the driver's pose | Mixamo's Pointing crouches; the driver's reads better |
| climb, vault, throw, swim, lie | the driver's pose | they move the body (ladder, fence, water, bed) or let go of a prop on the driver's timing; the clips would drift off the set piece |
| everything else | the driver's pose | as before |
A clip only plays while nothing is in either hand; with a held thing the driver's pose is used, so props and anchors keep
working. The driver keeps posing underneath in every case, so seats, anchors and the game's logic do not change.

### NPC hand props (round 12)
Nothing to patch: a look with `accessory` lantern, book, notepad, candle, balloon, trowel or rod gets the driver's own prop
(Human.addAccessory), shown in the hand the flat hand follows. A worn `accessory` (backpack, satchel, headphones, scarf) maps to
the flat accessory when `acc` is empty. `shot-props.png`.

### Detail and merging (round 12, no patch needed)
flatSpec sets `detail: 0.5` (half the rings and segments of the viewer's bodies) and every person merges its still pieces per
parent and material into vertex-coloured meshes (`spec.merge !== false`). Both are inside flatstyle.js and flat-look.js.

## 3. Switches
- `flat-switch.js`: `FLAT.players` (default on) and `FLAT.npcs` (default OFF until the performance work in README is done).
- URL: `?flat=0` turns both off, `?flatnpc=1` turns the townsfolk on to try.
- Off means: new bodies build as classic Humans from the same looks. Nothing saved has to change.

## 4. The creator (creator-v2.js): mapping, not patched
creator-v2's eight screens already are Andrew's flow: gender (then build), skin, face, hair, outfit, likes, name and birthday,
preview. To offer the flat body there:
| Andrew's step | creator-v2 screen | what flat needs |
|---|---|---|
| How do you identify (M, NB, F) | gender (m, f, nb; nb picks a frame) | nb's frame -> `fl.base` (broader 'm', curvier 'f') |
| How do you see yourself | build (average, tough, plus) | tough -> `fl.build 'athletic'` |
| Skin (grey figure, 12 tones, wheel) | skin (3 colour cards and a slider) | reuse as is (look.skin); the grey fill is not in the game |
| Face and hair | face (head, jaw, eyes, expression), hair | face shape -> `fl.face`, beard -> `fl.beard`, expression -> `fl.expr`, hair -> `fl.hair` and look.hair |
| 1 of 3 starter outfits with colours | outfit (sweater, hoodie, blouse, recoloured) | `fl.out` casual, smart, cozy and `fl.col` |
| Name, birthday, PIN | name and birthday | the PIN is not part of the creator in the game (accounts handle sign-in); nothing to add |
| (likes) | likes | keep |
The smallest change: a body-kind toggle on the first screen ('flat' or 'peak'); when 'flat', the save writes `kind: 'flat'`
and `fl` instead of the pk* keys, and the picture cards render through makeBody (they already do). "Reset to the new look"
for existing players: main.js's peak offer path (`peak-offer.js`, `editPeak`) can be pointed at the flat kind the same way.

## 5. Before deploy, test
1. `node tools/flat-clip-check.mjs <public folder>` passes (exit 0).
2. Load the game with `?flat=1` and a test profile whose look has `kind: 'flat'`: walk, run, sit on a bench, fish (cast,
   reel, catch), the tire swing, push, bocce, the water tower climb, Oyster Cove swim, a fence vault, the dances, lie on a bed,
   every emote, holding each rod, a treat, a fish and the game box. Watch the name tag and the speech bubbles.
3. Two browsers, one on the old page and one on the new: the old one should see the flat player as a classic body.
4. `?flat=0`: everyone is back to how they were.
5. Frame time on a phone with the player flat and `FLAT.npcs` off; then with `?flatnpc=1` (expect it to be too heavy until the
   draw-call work in README is done).

## 6. Known gaps
See README.md (performance, creator, per-pose fixes, own swim, Peak Threads pieces).
