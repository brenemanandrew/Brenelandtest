# Skinned flat bodies (work in progress, NOT wired in)

Round 13 started rebuilding each flat person as one SkinnedMesh plus one outline. Andrew paused the performance work
("keep working on performance some other time"), so it is parked here. Nothing in the shipped package imports these files;
the game package (`kit/flatbody/*.js`, `kit/flatstyle/flatstyle.js`) stays on the round 12 renderer with LOD.

## Files
| file | what it is |
|---|---|
| `flatstyle-skinned.js` | `kit/flatstyle/flatstyle.js` with `spec.skinned`: `skinPerson()` builds one SkinnedMesh and one skinned outline per person and skips the per-frame tube, neck and cloth rebuilds |
| `flat-human-skinned.js` | FlatHuman with `probeRoot()` (the skinned body as plain meshes for the ray probes), LOD on the one outline, a dispose that keeps the shared geometry |
| `flat-look-skinned.js`, `flat-switch-skinned.js` | `skinned: FLAT.skinned` in flatSpec; switch `?flatskin=0` |
| `flat-clip-check-skinned.html` | the clip monitor page probing `probeRoot()` |

To try it: copy each over its shipped name (dropping `-skinned`) in a scratch copy of the game.

## How it works
- Built once per look in the rest pose. Rigid pieces (head, face marks, hair, hats, hands, fingers, shoes, accessories) are
  weighted to their own node, so blinks, the jaw, hair lag and finger curls still move them through bones.
- Arm and leg tubes (skin, sleeves, trouser legs): five frames per limb (upper, half-way at the elbow or knee, lower,
  half-way at the wrist or ankle, hand or foot), taken from the same limb path the rebuilt tubes used.
- Neck: chest to head blend. Shirt, jacket and waistbands: the same hip-to-chest blend at the waist. Skirts and coat hems:
  hips plus two "one-sided" thigh frames per leg (front of the hem follows a forward thigh only, back follows a backward one).
- Hidden nodes collapse their vertices. Geometry, weights and bind matrices are cached per spec and shared; materials are
  shared by everyone (lit toon, unlit face marks, see-through, outline).

## Where it stood (measured in the scratch harness on the real driver, software GL)
| 30 people walking | draw calls | triangles | frame ms |
|---|---|---|---|
| Peak | 270 | 1.09M | 4.8 |
| Flat, round 12 with LOD | 1600 | 863k | 34.5 |
| Flat skinned, no LOD | 90 | 1.62M | 5.5 |
| Flat skinned, LOD (no outline past the first 6) | 66 | 1.01M | 5.7 |

1 person: 3 draw calls; 10 people: 30 (26 with LOD).
- Game poses sheet: every ANIM_CODE and HELD_CODE played with no errors and matched the round 12 sheet by eye.
- Quick clip check (32 looks, 12 anim codes): worst 5 rays against the limit of 3 (sit: a top sleeve through a jacket
  sleeve at the elbow, also 2 in the rebuilt body; dance: crotch skin through trousers on kids, 4). The full check, the hat
  test, shot-hats and shot-npcs were NOT run on it. The screen-space outline comparison was not started.

## Open before it could ship
- Full clip check to pass; a viewer mode so the flatstyle tests (hat fit and the rest) run on the skinned body.
- Rebinding after a look change runs a rest-pose update and rebuilds the skin (cached per look): measure the hitch.
- The face is marks on bones, not a texture swap.
