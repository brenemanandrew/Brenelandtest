# Flat-style bodies for Breneland-Next (kit/flatbody)

The flat-style people from `kit/flatstyle` as a third body kind in the game, `kind: 'flat'`, built the way PeakHuman is.
Built and tested here against the game's real driver (human.js and its imports, from the read-only Drive copy). Not merged,
not deployed. `INTEGRATE.md` is the step-by-step for the Breneland master.

## Files
| file | what it is |
|---|---|
| `flat-human.js` | `FlatHuman extends Human`: the driver pattern (the code-built person, unseen, posed by the game as always; the flat body takes its pose from the driver's joints every frame), the tag anchor over the flat head, `repose()`, `dispose()`, `setLod()`, `pRemote`. |
| `flat-look.js` | `flatSpec(look)`: a look (avatarLook's, or an NPC's) to a flatstyle spec, one fixed default for every missing key. The small network keys under `look.fl`. The starter outfits. |
| `flat-npcs.js` | `FLAT_NPCS`: every human townsperson keyed by id (npc-looks.js, plus Tess and Rudy), and `flatNpcLook(id, look)`. |
| `flat-switch.js` | `FLAT.players`, `FLAT.npcs`: the two switches (URL `?flat=0`, `?flatnpc=1`). |
| `flat-clipcheck.js` | the clipping probes as functions (skin through cloth, cloth through the jacket, an accessory sunk into the body). |
| `tools/flat-clip-check.html`, `.mjs` | the clipping monitor: every outfit, hat and accessory, both bases, adult and kid, the three builds, through the ANIM_CODES on the real driver. Exit code 1 over the limit. |
| `../flatstyle/flatstyle.js` | the bodies themselves (copied into the game's js folder as `flatstyle.js`). This round added: `person.drive(pose, talk)`, kids (`spec.age 'kid'`), the game's hats and accessories, `person.setFace()`. |

## Look keys (profile.look)
The look keeps every classic key the game already saves (skin, hair colour and style, shirt, pants, shoes, outfit, hat,
glasses, acc, facial hair, face shape, build, height, body) and adds `kind: 'flat'` and a small `fl` object:

`fl.base` m | f, `fl.age` adult | kid, `fl.build` average | athletic | plus, `fl.face` classic | round | oval | heart | long |
soft | square | angular, `fl.beard` none | stubble | mustache | goatee | chinstrap | full, `fl.hair` none | buzz | swept |
curly | bob | long | longcurly, `fl.expr` neutral | smile | open | laugh, `fl.out` casual | smart | cozy, `fl.col`
[top, outer, bottom, shoes].

Because the classic keys stay, an older page that does not know `kind: 'flat'` draws the same person as a classic Human from
the same profile (avatarLook drops the unknown kind). Nothing breaks in a mixed deploy.

## What was tested against the real driver
- Every ANIM_CODE (idle, walk, run, jump, wave, dance, cheer, sit, highfive, laugh, point, fish, cast, reel, hook, catch, throw,
  swing, swingfly, push, bowl, climb, swim, vault, ballet, ballroom, hiphop, lie) plays on a FlatHuman with no errors, and
  every HELD_CODE (rod, treat, fish, rod-bamboo, rod-spinner, rod-lucky, gamebox) sits in the flat hand: `shot-game-poses.png`.
- Every human NPC in npc-looks.js (40) plus Tess and Rudy builds as a flat body from its own look: `shot-npcs.png`.
- Kids: 1.28 to 1.33 m (Tess 1.28, Rudy 1.33), adults 1.6 to 1.7 m: `shot-kids.png`.
- Hats (all 12 of HATS plus mailcap, flatcap, hood), accessories (scarf, backpack, bowtie, headphones, satchel), glasses
  (round, square, shades), held things: `shot-accessories.png`.

## Performance (round 12; headless Chrome, SwiftShader software GL, so absolute times are much slower than a real GPU; the ratios and the draw calls are the useful part)
`shot-perf.png` has this table.
| bodies | people walking | draw calls | triangles | frame ms | update ms | meshes a person |
|---|---|---|---|---|---|---|
| classic Human | 1 / 10 / 30 | 15 / 153 / 460 | 13k / 104k / 305k | 0.3 / 6.1 / 106 | 0.1 / 1.3 / 3.1 | 28 |
| PeakHuman | 1 / 10 / 30 | 9 / 90 / 270 | 36k / 364k / 1.09M | 0.4 / 3.2 / 4.8 | 0.2 / 1.6 / 2.1 | 10 |
| FlatHuman, round 11 | 1 / 10 / 30 | 149 / 1595 / 4820 | 163k / 1.37M / 4.0M | 6.7 / 61 / 1234 | 5.9 / 45 / 116 | about 160 |
| FlatHuman, now | 1 / 10 / 30 | 119 / 1079 / 3200 | 57k / 535k / 1.59M | 3.1 / 17.3 / 58 | 2.4 / 11.3 / 34.7 | 108 to 122 |
| FlatHuman, now, LOD (first 6 full, next 6 no outlines or fingers, rest also posed every third frame) | 10 / 30 | 806 / 1600 | 410k / 863k | 13.5 / 34.5 | 10 / 22.3 | 55 to 82 |

What changed: each person's still pieces are merged per parent and material into vertex-coloured meshes (`mergeStatic` in
flatstyle.js); the game bodies are built at half detail (`detail: 0.5`: rings, segments, spheres and the head); materials are
shared per colour; `setLod(1|2)` drops outlines and finger meshes and, at 2, poses the flat body every third frame.

**Against the targets for 30 people:** triangles met (863k against about 1.2M). Draw calls missed: 1600 against about 270
(about 6x Peak). Frame time missed: 34.5 ms against about 7 ms (1.5x Peak's 4.8), about 7x Peak. Where the calls go, per near
person: about 57 outlines, about 13 meshes rebuilt every frame (arm and leg tubes, sleeves, trouser legs, the neck), 8 merged
still meshes and the finger capsules. **What it would take:** one skinned mesh per person on bones (the tubes and cloth become
skinned rings driven by the skeleton instead of rebuilt each frame), which would also remove most of the update cost, plus one
outline per person (a merged inverted hull, or a screen-space edge pass for the whole crowd). That is a rebuild of how the
body is drawn, not a tweak; not done this round. The screen-space outline comparison was not done either.
Until then: the player and a handful of remote players flat, `FLAT.npcs` off.

## Clipping (the monitor's full run, round 12, on the real driver)
64 looks (every outfit on both bases, adult and kid, the three builds, every hat and accessory) through all 28 anim codes:
skin through cloth at most 3 rays a frame; backpack at most 2, satchel 2, bow tie 1 (round 11 quick run: 37, 34 and 6);
headphones up to 4 in one frame. **Still over the limit of 3 (55 look-and-anim pairs, the monitor exits 1):**
- cheer (the Mixamo Cheering clip, arms high): the top shows through a jacket's shoulder, 4 to 6 rays, on most jacketed looks.
- the scarf on a kid: up to 11 rays (the kid's shoulders rise into the loop with the arms up, cheer and push the worst); on
  adults the scarf is at most 4.
A first full run in this round found 45 rays of "top through jacket" everywhere: that was the probe, not the clothes (merged
pieces had moved into their parent's frame, so the collar exclusion missed). Merging now keeps the first piece's frame.

## Hats (round 12)
Every hat (the 12 game hats plus mailcap, flatcap and hood) is fitted to the head it sits on: it covers the skull from a hat
line (per hat) up, 5 mm off the skull, so it follows every face shape, adult and kid. The hair under a covering hat is hidden
and a band of hair is drawn below the hat line only, so no hair speckles through. Brims are solid and sized from the head at
the hat line. `shot-hats.png`: every hat on four heads and hair styles (Theo, Mia, Rosa, Grace), front and three-quarter.
The flatstyle test fails on any hair or head poking through a hat (probe rays from outside) or a hat standing more than 14 mm
of head scale off the skull. Exceptions: the chef hat is left out of the poke check (its puffed top makes the probe's first
hit the body at one row; renders look right) and the hood is left out of the float check (it is meant to sit loose).
The beanie's pom is cream and reads as a ring against the cream background of the sheet.

## NPC hand props (round 12)
Lantern, book, notepad, candle, balloon, trowel and rod on `look.accessory` are the driver's own props, built after the driver
is hidden so they show in the hand the flat hand follows. `shot-props.png` (standing and walking). A worn `look.accessory`
(backpack, satchel, headphones, scarf) maps to the flat accessory.

## Mixamo clips on ANIM_CODES (round 12)
wave, cheer, laugh, dance, hiphop and ballroom play Mixamo clips (Waving, Cheering, Laughing, Dancing, Hip Hop Dancing, Salsa
Dancing) while the hands are empty; everything else, and those with something held, is the driver's pose. The table and the
reasons are in INTEGRATE.md.

## Known gaps (round 12)
- Performance targets for 30 people: draw calls and frame time missed (above).
- The game's own creator (creator-v2.js) is not patched, no tested copy, no shot-creator.png; the "reset to the new look" path
  is described in INTEGRATE.md, not built.
- No per-pose fixes like PeakHuman's `_fix` (seated hands, lap in a skirt, the book on a seat, lie, think) and no swim of its own:
  swimming is the driver's crawl.
- point, climb, vault, throw, swim and lie stay on the driver's pose (no Mixamo clip that keeps the set pieces and props right).
- Shop pieces from Peak Threads (wHat, wTop, wBot, wShoe, wAcc) and the Spa's tweaks are not mapped (only the classic hat,
  acc and glasses keys are).
- Clipping: cheer and the kid scarf, above.
