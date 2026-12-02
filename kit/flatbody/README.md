# Flat-style bodies for Breneland-Next (kit/flatbody)

The flat-style people from `kit/flatstyle` as a third body kind in the game, `kind: 'flat'`, built the way PeakHuman is.
Built and tested here against the game's real driver and the game's real creator (from the read-only Drive copy, in a scratch
copy). Not merged, not deployed. **`INTEGRATE.md` is the exact merge, step by step, for the Breneland master.**

**Ship plan (Andrew, 2026-12-01):** players get the flat look (new characters in the creator, existing ones through a one-time
reset card); NPCs added from now on are flat; the existing townsfolk stay as they are; one master switch turns it all off.
Performance work for crowds is paused (`wip-skinned/`).

## Files
| file | what it is |
|---|---|
| `flat-human.js` | `FlatHuman extends Human`: the driver pattern (the code-built person, unseen, posed by the game as always; the flat body takes its pose from the driver's joints every frame), the tag anchor over the flat head, `repose()`, `dispose()`, `setLod()`, `pRemote`, NPC hand props, the Mixamo emotes (`MIXAMO_FOR`). |
| `flat-look.js` | `flatSpec(look)`: a look (avatarLook's, or an NPC's) to a flatstyle spec. The starter outfits. The saved player keys (`FL_KEYS`, `flOf`) and the classic fallback maps. |
| `flat-npcs.js` | `isFlatNpc(id, entry)`: the NPC rule (new ids flat, `LEGACY_NPCS` classic, a table entry's `flat: true/false` wins). `FLAT_NPCS`: the flat keys for every existing townsperson, used when `FLAT.townsfolk` is on. |
| `flat-switch.js` | `FLAT.on` (master), `FLAT.players`, `FLAT.newNpcs`, `FLAT.townsfolk`. |
| `flat-clipcheck.js` | the clipping probes as functions (skin through cloth, cloth through the jacket, an accessory sunk into the body). |
| `patches/*.diff` | unified diffs against the Drive copy: makeBody, avatarLook, npcs.js, kids-roam.js, avatar-tiles.js, creator-v2.js, peak-offer.js, main.js. |
| `tools/flat-clip-check.*` | the clipping monitor: every outfit, hat and accessory, both bases, adult and kid, the three builds, through the ANIM_CODES on the real driver. Exit code 1 over the limit. |
| `tools/flat-creator-check.*` | the creator check: the game's creator start to finish on the flat look, edit, the reset card, switch mode, the Toy look (15 checks). |
| `tools/flat-unit.mjs` | the switches, the NPC rule and the saved look, no browser (10 checks). |
| `wip-skinned/` | the paused one-skinned-mesh-per-person prototype (not wired in; its README says where it stood). |
| `../flatstyle/flatstyle.js` | the bodies themselves (copied into the game's js folder as `flatstyle.js`). |

## The creator (`shot-creator.png`)
creator-v2.js keeps its eight screens and its look; with the flat switch on the first screen adds a "New look / Toy" row (new
characters start on New look). On the new look: build (Average, Tough, Plus), skin as before, face shape and mood, hair cut and
colour and facial hair, one of three starter outfits (Casual, Smart, Cozy) with top, jacket, bottoms and shoe colours, hat and
glasses, then likes and name and birthday as before. Sign-in is untouched. Tested on the real creator files in scratch with
`tools/flat-creator-check.mjs`: 15 of 15 (world.js and terrain.js were stand-ins there: the sun's direction and flat ground).

## Player look keys (profile.look)
A flat player saves plain string keys (`kind: 'flat'` and `flBase`, `flBuild`, `flFace`, `flBeard`, `flHair`, `flExpr`, `flOut`,
`flTop`, `flOuter`, `flBottom`, `flShoes`) plus the colours and the nearest classic `hairStyle`, `facial`, `face`, `outfit`, so
an older page draws a classic body. avatarLook (patched) turns the fl* keys into `look.fl`; an NPC can carry `look.fl` directly.

## The flat keys (look.fl)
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
The two 404s on the perf page were the harness, not the game: PeakHuman asks for the game's modelled shoes
(`/models/bodies/outfits/*_shoes.gltf`), which are not in the scratch copy. The harness now answers with an empty model, so
Peak is measured without its modelled shoes (as it was before), with no errors.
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

## Clipping (the monitor's full run, round 13, on the real driver): passes
64 looks (every outfit on both bases, adult and kid, the three builds, every hat and accessory) through all 28 anim codes:
worst frame 3 rays (the limit), exit 0. Skin through cloth at most 3, cloth through a jacket at most 3, backpack 2, satchel 2,
scarf 2, bow tie 1, headphones 3. Round 12 had 55 pairs over the limit (the Mixamo cheer's shirt sleeve through the jacket
sleeve, the scarf on kids); fixed by more elbow room in outer sleeves, a scarf loop that rises and opens with the arms, more
room over a kid's thighs in a long jacket, and slimmer headphone cups (kit/flatstyle README, round 13).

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

## Round 14: arms and skin (`shot-arms.png`)
- **Arms.** The driver's idle and walk hold the arms out in an A (made for the classic body's wider hips): hands about 34 to 40
  cm from the centre line. A hanging arm with nothing in the hand now takes the flat body's own lean out to the side (its rest
  pose, per build and age) and keeps the driver's swing: hands 24 to 30 cm out, by the outer thigh, elbows soft. A swinging arm
  leans out a little more the further it swings, so it passes the hips. Holding, reaching and raised arms are the driver's.
  Hands into hips or thighs (a ray probe from the hand surface, every build, man and woman, adult and kid, four outfits, idle
  and walk): at most 3 rays a frame.
- **Skin.** The game's ink pass draws the scene's normals again with an override material and inks creases inside anything
  that is not marked as a person. The flat body was not marked, so its thin layers (face marks over the skin, hair and beard
  patches, the arm tube's rings) were inked: dark blotches on the face and specks along the forearms. Every flat material now
  draws its own normal there with the person mask (as the game's merged people do, rigid-merge.js); the outline hull draws
  nothing there. Checked through the game's own toon.js InkPass on three r179 (scratch), before and after in `shot-arms.png`.

## Known gaps (at the ship, round 13)
- Performance for crowds: about 120 draw calls a near flat body, 55 with LOD (Peak 9). Fine for players and new NPCs; that is
  why the existing townsfolk stay classic. The paused skinned prototype (`wip-skinned/`) measured 3 a body.
- Pose fixes like PeakHuman's `_fix` (seated hands, lap in a skirt, reading a book on a seat, lie, think) and a swim of its own:
  not done (the driver's poses are used; they pass the clip check).
- point, climb, vault, throw, swim and lie use the driver's poses (no Mixamo clip that keeps set pieces and props right).
- Peak Threads pieces (`wHat`..`wAcc`) are kept in the look but not drawn on the flat body.
- The reset card is remembered per browser (no server flag); the server's look check was not seen (INTEGRATE.md section 4).
- The creator's face step: the flat head sits a little high for its camera on a phone (shot-creator.png, step 4).
- The NPC Editor's preview still builds classic Humans.
- The real main.js changes were syntax-checked and the creator, card and switch mode were run on the game's own files, but the
  whole game was not run here (world.js and terrain.js were stand-ins in the creator check).
