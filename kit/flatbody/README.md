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

## Performance (headless Chrome, SwiftShader software GL, so absolute times are much slower than a real GPU; the ratios and the draw calls are the useful part)
| bodies | people walking | draw calls | triangles | frame ms | update ms | meshes a person |
|---|---|---|---|---|---|---|
| classic Human | 1 / 10 / 30 | 15 / 153 / 460 | 13k / 104k / 305k | 0.4 / 6.6 / 120 | 0.1 / 2.4 / 4.4 | 28 |
| PeakHuman | 1 / 10 / 30 | 9 / 90 / 270 | 36k / 364k / 1.09M | 0.4 / 3.1 / 5.2 | 0.2 / 1.4 / 2.2 | 10 |
| FlatHuman | 1 / 10 / 30 | 149 / 1595 / 4820 | 163k / 1.37M / 4.0M | 6.7 / 61 / 1234 | 5.9 / 45 / 116 | about 160 |
| FlatHuman, LOD on (outlines off past the first row, far ones posed every third frame) | 10 / 30 | 1346 / 3396 | 1.10M / 2.49M | 48 / 98 | 39 / 67 | about 114 to 136 |

**Not ready for many people.** A flat body today is about 10 times the draw calls of a classic one and 16 times a peak one,
and its per-frame update (the arm, leg, sleeve and trouser tubes and the cloth fitting are rebuilt each frame) costs several
times more. One player and a few remote players are fine; the whole town is not. That is why `FLAT.npcs` is off by default.
What it needs before the townsfolk switch (not done this round): merge each person's rigid pieces per material into one mesh
and one outline (the face marks, hair, hats, shoes, hands' fingers), share geometry across people of the same build, lower
the tube and head resolutions for anyone past a few metres, and skip the cloth fitting when the pose has not changed.
JS heap stayed at 73 MB in every run (the measure includes the page and the game's modules).

## Clipping (the monitor's quick run here, on the real driver)
32 looks (every outfit on both bases, adults and kids, the three builds, every hat and accessory) through 12 anim codes:
skin through cloth at most 2 rays a frame, cloth through a jacket at most 7 (a kid in a coat climbing), hats 0, headphones 0.
**Fails:** backpack up to 37 rays, satchel 34, scarf 19, bow tie 6: they sit partly inside the jacket or top even standing
still, so they need to stand further off before they go in. The monitor exits 1 on this today, as it should.

## Known gaps (this round)
- The game's own creator (creator-v2.js) is not patched; INTEGRATE.md maps its steps and says what a flat option needs.
- Locomotion is the driver's (the classic walk, run and idle, planted feet). The Mixamo walk, run and emotes are not mapped onto
  ANIM_CODES yet. Swimming is the driver's crawl (PeakHuman has its own breaststroke; FlatHuman does not).
- No per-pose fixes yet (PeakHuman's `_fix`): the reading book on a seat, the lap in a skirt, the think pose.
- Shop pieces from Peak Threads (wHat, wTop, wBot, wShoe, wAcc) and the Spa's tweaks are not mapped (only the classic hat,
  acc and glasses keys are).
- Accessories not covered: the NPC-only props on `look.accessory` (trowel, lantern, book, notepad, candle, balloon) are not drawn.
- Performance, above.
