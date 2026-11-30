# Breneland flat style (prototype)

Real 3D people in the soft flat vector look of `reference.png`: flat colours, a gentle two-tone shade, no textures,
no outlines, simple face marks. Built only from code (smooth shapes), no models, no AI services.

Open `index.html` (it only needs three.js from the CDN). Drag to turn, pinch or scroll to zoom. Buttons: All three, Grace,
Theo, Mia (each alone), Turntable (auto-rotate).

![front](shot-front.png)
![angle](shot-angle.png)
![side](shot-side.png)

## Files
- `flatstyle.js` - the module. `makePerson(THREE, spec)` returns `{ group, update(t), head, arms, spec }`.
  Add `group` to the scene and call `update(seconds)` each frame for the idle breathing and sway.
- `index.html` - the viewer. It carries a copy of `flatstyle.js` inline, so it works on its own.
  After editing `flatstyle.js` run `node kit/flatstyle/build.mjs` to refresh that copy (the test fails if they differ).
- `shot.mjs` - renders `shot-front.png`, `shot-angle.png` and `shot-side.png` (each person at 90 degrees) headlessly (Playwright).
  `ANGLES=1` also renders every person at 0, 45, 90, 135 and 180 degrees, `HANDS=1` hand close-ups (pass an output folder).
- `test.mjs` - headless check: no page errors, the canvas draws all three, each button shows the right person, the turntable
  moves, the page fits a phone. Run `node kit/flatstyle/test.mjs`.
  If the sandbox cannot reach the CDN, `npm install three@0.170.0` in a folder outside the repo and set
  `THREE_DIR=<that folder>/node_modules/three`; the CDN requests are then served from it (screenshots and test only).

## The spec
```js
makePerson(THREE, {
  sex: 'f' | 'm', build: 0..1, height: 1, skin: '#f2c8a8', seed: 3,
  hair: { style: 'curly' | 'swept' | 'bob' | 'long' | 'none', color, color2, fringe: 1 | -1, sweep: 1 | -1 },
  top: { type: 'blouse' | 'sleeveless' | 'shirt' | 'tee', color, sleeves: 'long' | 'short' | 'none' },
  outer: { type: 'blazer' | 'cardigan', color, lapel } | null,
  bottom: { type: 'trousers' | 'skirt', color }, shoes: '#4a3328',
  glasses: { shape: 'round' | 'rect', color } | null,
  necklace: { type: 'pearls' | 'chain', color } | null, earrings: '#5aa7d6' | null,
  face: { expression: 'neutral' | 'smile' | 'wince' | 'closed' | 'concerned' | 'worried', lips, brows, blush, look },
  pose: { raiseHand: 'left' | 'right' | null, turn: radians },
  anim: { blink: true, listen: true, nodPeriod: 5.5, glance: { yaw, pitch, period }, shrug: { period }, talk: true },
});
```
`REFERENCE_PEOPLE` holds the three from the picture (Grace, Theo, Mia; the names are placeholders).

## How it is built
- One shape generator, `ringShell`: rings stacked up the body with an oval cross-section and an optional opening at the front.
  It makes the torso, every top (necklines are the opening), open blazers and cardigans (lapels are a vertex-colour band at
  the opening edge), trousers, skirts, legs and the bob and short hair. Clothes are thin shells a few millimetres off the
  body, so there are no gaps and nothing to fit.
- Arms are capsules on a shoulder, elbow and hand pivot, so poses are a few rotations.
- Hands (`buildHand`): a soft palm, four two-part fingers and a two-part thumb, relaxed and slightly curled at the sides,
  open with fingers up for a raised hand (that hand is kept palm-out in body space whatever the arm does).
- Idle animation (`update(t)`): breathing, a slow weight shift, listening head turns and small nods, blinks (eyes squash, now and
  then a double blink), plus per-person gestures from `anim`: Grace glances down at the cup, Theo shrugs now and then, Mia's
  raised hand makes small talking gestures. All are smooth loops on the clock, no state.
- Faces are flat unlit marks (`MeshBasicMaterial`) placed on the head ellipsoid: oval eyes or closed-eye arcs, brows tilted per
  expression, a stroke or lip shape for the mouth, a soft nose bump, blush. Glasses are thin rings or rounded frames.
- Shading: `MeshToonMaterial` with a 3-step ramp, a strong ambient fill and one soft key light. No shadows except a soft
  blob under each person.
- About 150 to 250 meshes per person, shared materials per colour. Fine for a handful of characters; for a town full of
  people, merge each person's static parts per material (`BufferGeometryUtils.mergeGeometries`) to cut draw calls.

## How close it is to the reference
Clearly the same family: palette, flat faces, glasses, hair shapes, the cream room with arched windows, the cup and bowl.
Differences: the bodies are simpler and stiffer than the drawing (tube arms, no fabric folds), the heads are a bit small, faces are more minimal (no eyelids, nose is a bump), Mia's ruffled neckline is a plain V, and Theo's wince reads
more as "eyes shut, worried" than a grimace.

## Direction for Breneland (not wired in)
Breneland-Next already has code-built people (`human.js`) and toon materials (`toon.js`). I could not see that code, so this is
a direction, not a drop-in:
1. Keep the game's skeleton and animation, and swap the look: use `toonRamp`/`toonMat` (3-step ramp, ambient-heavy light) in
   place of the current toon setup to get this softer flat shading.
2. Use `ringShell` for bodies and clothes: the same profile function drives skin, tops, jackets and skirts, so a new outfit is
   a colour and an opening shape, not a new model. For skinning, give each ring the weight of the bone it sits on (spine,
   hips, thighs) instead of the plain groups used here.
3. Reuse the face kit (eyes, brows, mouth, blush as flat marks on the head) for expressions: swapping marks is cheap, so
   emotes can change the face too.
4. The character creator could expose the spec above directly: build, skin, hair style and colour, top, outer, bottom,
   glasses, jewellery, expression.

Reusable as is: `toonRamp`, `toonMat`, `flatMat`, `ringShell`, the face builder, hair builders, glasses, and the spec format.
