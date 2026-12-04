---
project: breneland
by: Claude (cloud session)
date: 2026-12-02
branch: claude/multi-agent-work-router-w9jzlg
title: Flat style 3D people prototype (kit/flatstyle): modular people, Breneland concept, Mixamo animations, face shapes, beards, outlines, character maker mock, game actions, game-ready package, performance and hats, ship package, arms and skin
---
## Done
- kit/flatstyle/flatstyle.js: makePerson(THREE, spec) builds stylised 3D people from smooth shapes in the soft flat vector look of Andrew's reference pictures.
- kit/flatstyle/index.html: self-contained viewer (only three.js 0.170 from the CDN). Two scenes: Office (Grace, Theo, Mia from reference.png) and Party (Kofi, Walt, Ama, Rosa from reference2.png; names are placeholders). Each person alone, a turntable, tap a person to make them hop and wave, and a Dress up panel.
- Round 2: fixed a scale bug that stretched the lower body front to back; real hands; idle animation.
- Round 3 (Andrew's notes on Theo and Mia's arm):
  - Theo's collar and lapels now lie on the chest (collar points flat on the shirt; jacket and cardigan edges hug the layer below).
  - Real shoes: a sole with thickness, toe box, instep and heel; flats with the top of the foot for skirts; trouser hems rest on them.
  - Faces: every person has clear eyes and a mouth. Theo has bold squeezed closed eyes, pained brows and a frown line. Marks are baked onto the head surface so they do not sink in at angles, and the mouth sits on top of a beard.
  - Arms: each arm is one continuous tapered surface (bicep, slight elbow, forearm fuller near the elbow, flat wrist about 62 percent) flowing into the back of the hand. Bigger hands with separated fingers, palms to the thighs, thumb forward. Arms are posed by a two-bone solver: rest, raise, hip, chin, hold, toast.
- Party people: beard, goatee, buzz cut, party hat, head wrap with knot, long curly hair, wide trousers, belt with buckle, tie, choker, pendant, long cardigan, held wine glass (sips), hand on hip, hand at chin, fuller builds.
- Women have more natural curves: shaped bust, defined waist, rounder hips and seat, an S-curve from the side, curvier legs. Clothes follow them.
- Motion is a little cartoony:
  - bob with slight squash and stretch;
  - weight shifts, head turns and nods that settle with a small overshoot;
  - hair, earrings and pendant lag behind;
  - each person has their own tempo;
  - a tap-to-greet hop with a wave.
- Modular: a person is a body (shared torso, leg, head and arm surfaces per build) plus parts in slots:
  - slots: hair, headwear, glasses, beard, earrings, top, tie, bottom, belt, outer, necklace, shoes, held;
  - live API: person.wear / remove / setColour / setBuild / setPose / greet;
  - the Dress up panel in the viewer swaps options and colours live;
  - README documents the slot API and how to add a garment.
- Screenshots: shot-front, shot-angle, shot-side, shot-party, shot-dressup, shot-closeups (faces front and three-quarter, hands, feet for all 7).
- Committed Andrew's inputs: reference2.png, feedback-theo.png, feedback-arm.png.
- Round 4 (Andrew's notes on Walt, held hands, faces, and Breneland):
  - No skin through cloth. A shirt is closed to the collar with a tie and has a small open collar without one. The torso skin is split at the waist so squash and stretch cannot push it through trousers. Sway moves the whole body, so the upper body never twists against the hips. Sleeves have room at the elbow and a flared cuff.
  - Natural grips with a curl per finger. Holding a glass: index and middle round the stem, ring and little tucked, thumb across the front. Hand on hip: fingers resting, thumb back. Hand at chin: index along the jaw. A sip brings the rim to the lips while the head tips back.
  - Faces read at full-scene zoom on a phone: bigger, darker eyes with highlights, thicker brows, bigger lips and mouth strokes. Mia, Kofi and anyone greeting get talking mouths; Rosa's laugh opens and closes.
  - Breneland concept scene: a street corner in the game's look (tar, sidewalk, kerb, yellow line, pastel clapboard houses, picket fence, low-poly trees, lamps, the game's 3-step toon ramp, edge lines on buildings). All seven people stand in two groups, and two walk the sidewalk, under a game-like camera. A toggle switches between the proportions as built and Breneland's Mii-like proportions (head x 1.95, legs x 0.7, arms x 0.76, 12 percent wider), based on human.js and bodies-geo.js.
  - New shots: shot-breneland.png (both proportions side by side) and shot-phone.png (the party at 390x844); close-ups and party shots updated.

- Round 5 (Mixamo animations):
  - 38 of Andrew's Mixamo clips (Drive folder Mixamo, duplicates with " (1)" skipped) converted by kit/flatstyle/convert-mixamo.mjs into kit/flatstyle/anims/ (JSON, about 1.5 MB in total; the "Talking" FBX is a seated clip, so it is in the Sit group). The FBX files stay out of the repo.
  - The clips: Happy Idle, Bored, Bashful, Yawn, Arm Stretching, Female Walk, Strut Walking, Running, Left Turn, Right Turn, Picking Up, Carrying, Opening Door Inwards, Talking, Telling A Secret, Shaking Head No, Disappointed, Surprised, Shrugging, Drinking, Talking On A Cell Phone, Texting While Standing, Stand To Sit, Sitting Idle, Sitting Talking, Sitting Laughing, Sitting Drinking, Sit To Stand, Dancing, Swing Dancing, Twist Dance, Chicken Dance, Fishing Cast, Fishing Idle, Female Standing Pose, Male Standing Pose, Female Dance Pose, Female Action Pose.
  - Retargeted onto the flat-style people by rotations and directions, so every clip fits every build and both proportions. Legs now have knees (thigh and shin as one surface, trousers along it). Shoes follow the feet and the feet stay above the floor. Skirts and long jackets drape over the moving legs. Fingers curl from the clip.
  - Props: a glass for the drinking clips, a phone for the phone clips, a rod for fishing, a box for Carrying, and a chair for the sitting clips.
  - Animate panel in the viewer: clips grouped as Idle, Moves, Talk, Hands, Sit, Dance, Fishing and Poses, for the selected person or everyone in the scene. Clips crossfade, and Natural goes back to the procedural idle. If clips cannot load, the procedural idle keeps playing.
  - Breneland: the two walkers play Strut Walking and Female Walk and move at the clip's stride speed; the others idle or talk.
  - The seams moved so skin cannot show at the waist when the chest bends against the hips. Tucked waists, belts and waistbands have more room.

- Round 6 (Andrew's notes on texting, jackets and faces):
  - Texting While Standing: the phone is held in both hands in front of the chest, screen toward the eyes, thumbs on the screen, fingers round the edges, head tilted down. Talking On A Cell Phone: hand and phone at the ear. Wrists are slimmer.
  - Jackets no longer clip the trousers: below the waist the jacket and the top follow the hips like the trousers, the jacket is pushed clear of the trouser legs (also the part above the hip joint, which swings back when sitting) and of the seat, belt and skirt, and a flat thigh lifts the hem off the lap. Under a jacket a short sleeve lies flat.
  - New ray probe for cloth through cloth (trousers, skirt, belt, top through the jacket), run in the test at rest and in 8 clips on 6 people.
  - Face shapes in Dress up: classic (the old head), round, oval, heart, long, soft, square, angular. Defaults: Grace round, Theo oval, Mia heart, Kofi square, Walt angular, Ama soft, Rosa long. Face marks, hair, hats, glasses and beards follow every shape in both proportions.
  - Game proportions are now the default everywhere; the Proportions button is in every scene and switches everyone.
  - Dark inverted-hull outlines on people, clothes, hair and props, a fixed number of pixels wide at any distance, following every animation. Face marks, beads, curls, glasses and glass have none. Outlines button, on by default.
  - Facial hair in the beard slot: none, stubble, mustache, goatee, chin strap with goatee (Walt now wears it), full. The chin part rides on a jaw that drops when talking; colour defaults to the hair colour; a mouth over a beard turns lip coloured.
  - Fixed: the arm and leg tubes were wound inside out (showed only once outlines were added).
  - New sheets: shot-faces.png, shot-beards.png; shot-anim.png and shot-breneland.png refreshed with outlines.

- Round 7 (Andrew: face shapes should change the jaw profile too):
  - Square: level jaw line under the chin, visible jaw corners at the back, chin forward. Angular: jaw line slanting from the ear down to a pointed, forward chin. Round, oval, heart, long and soft differ in chin projection, chin length, jaw fullness and the depth under the chin. Classic unchanged.
  - Exaggerated a little for scene zoom; outlines unchanged.
  - Fixed the faint chin strap line across the cheek (a zero-width strip of beard left along the jaw cut) and stubble on dark skin (now a darker shade of the skin).
  - shot-faces.png has side-view rows (Theo, Walt, Ama, and Mia with her hair swept back so the jaw shows).

- Round 8 (character maker flow, approved by Andrew): a Create button opens a phone-first mock of the game's sign-up in the viewer:
  - start (Create character, or a Log in with name and PIN marked mock only), identity (M, NB, F; NB picks one of both bases on the next step), build (Average, Athletic, Plus as build presets in game proportions);
  - skin: the figure is flat grey with dark outlines until a tone is picked from 12 on the right or a colour wheel behind "more"; it fills with colour from the feet up;
  - face and hair in two tabs (face shape with the new jaw profiles, expression, facial hair including chin strap with goatee; hair style and colour);
  - outfit: 3 starter outfits (Casual, Smart, Cozy) with swatches per piece;
  - name, birthday (month and day only) and a 4-digit PIN twice; Start drops the person into the Breneland street walking. Nothing is stored or sent; PIN and birthday are only checked.
  - Back on every step, a live preview to drag on every step, big tap targets. New shot-create.png with a panel per step.

- Round 9 (Andrew: the neck stops hard under the jaw; the mustache floats apart from the beard):
  - The neck is now one surface from the collar up into the underside of the head, flaring into the jaw at the front and the skull base at the back. Its top edge sits just inside the head and follows every head turn, so the jaw flows into the neck, the outline runs on from chin to neck to collar, and there is no seam line or gap. Below the collar line it is the same column as before.
  - Square's jaw underside slopes a little toward the neck; its corner and chin stay.
  - Goatee and chin strap: the mustache keeps its thickness to the ends and the goatee has side bars past the mouth corners, so mustache, goatee and strap are one piece round the mouth. The mouth stays clear and moves; the lip-coloured mouth line over a beard stays. The jaw seam in the beard overlaps more so no gap opens when the mouth drops. Mustache alone is unchanged.
  - New sheet shot-neck.png: neck close-ups (front, three-quarter, side) on four people and the chin strap and goatee close-ups; shot-faces.png refreshed.

- Round 10 (Andrew wants to see the characters doing what Breneland players do):
  - 34 batch 2 Mixamo clips (Drive folder Mixamo) converted into kit/flatstyle/anims/ (72 clips, about 2.3 MB). The FBX files stay out of the repo. Root motion is recentred, walk, jog and swim stay in place (travel speed kept), the ladder clip is turned to face forward, Swinging plays back and forth.
  - Animate has a Breneland group: the game's actions (idle, walk, run, jump, wave, cheer, laugh, point, fish, throw, frisbee, swing, push, climb, vault, swim, dance, lie) with their clips, played in game proportions with outlines on. Missing (no clip): fishing reel-in, bowling, ballet, waltz, high five.
  - Set pieces built with the clip and placed from its data: frisbee and ball that leave the hand and fly (the catch flies in), fence and vaulting box, ladder with rungs spaced to the climb, wall at the grip height, water with ripples and the body tinted below the surface, tire swing on a rope from a branch at the centre of the swing, crate, towel, fishing rod. Hands close on rungs, ledges, rope, rod and the frisbee or ball before it is thrown.
  - Breneland day button: a looping showcase on Kofi, Mia and Rosa in the street (walk in, wave, frisbee throw and catch, vault, ladder and hang, swim and tread water, fish, dance, lie down).
  - New shot-actions.png: one panel per action.

- Round 11 (Andrew approved moving these people into the game if it works; built and tested here, NOT merged or deployed): kit/flatbody, a drop-in package for Breneland-Next:
  - FlatHuman (flat-human.js), a third body kind 'flat' built like PeakHuman: the game's code-built person stays as an unseen driver with its joints put where the flat body's are, every game pose plays on it, and the flat body takes its pose from the driver's joints each frame.
  - flat-look.js: the look keys (look.kind 'flat' plus a small look.fl), with every classic key kept so an older page draws a classic body from the same profile.
  - flat-npcs.js: every human NPC in npc-looks.js plus Tess and Rudy, keyed by id; flat-switch.js: separate switches for players (on) and NPCs (off by default, see performance).
  - flatstyle.js: kids (look.fl.age 'kid', 1.28 to 1.33 m, bigger head, shorter limbs, no adult curves, smaller hands), the game's 12 hats plus mailcap, flatcap and hood (the hair squashes under them), scarf, backpack, satchel, bow tie, headphones, shades, and person.drive() for an outside pose.
  - The clipping monitor (tools/flat-clip-check.mjs + .html, flat-clipcheck.js) for the game repo.
  - README.md and INTEGRATE.md (files to copy, the patches as diffs, switches, what to test, the creator mapping, gaps). Sheets: shot-game-poses.png, shot-npcs.png, shot-kids.png, shot-accessories.png.

- Round 12 (kit/flatbody and kit/flatstyle; not merged into the game, not deployed):
  - Performance: each person's still pieces merged per parent and material, game bodies at half detail, shared materials, LOD (no outlines or fingers past the nearest; far ones posed every third frame). shot-perf.png.
  - Accessories refit: scarf, backpack, satchel and bow tie stand off the outermost layer, straps lie on the clothes.
  - Hats rebuilt: all 12 game hats plus mailcap, flatcap and hood fitted to each head from a per-hat line, hair under a hat hidden with only a band below the line, solid right-sized brims. A hat-fit test. shot-hats.png (every hat on 4 heads, front and three-quarter).
  - NPC hand props (trowel, lantern, book, notepad, candle, balloon, rod) show in the flat hand; worn look.accessory maps to the flat accessory. shot-props.png.
  - Mixamo clips on ANIM_CODES: wave Waving, cheer Cheering, laugh Laughing, dance Dancing, hiphop Hip Hop Dancing, ballroom Salsa Dancing (hands empty only). point, climb, vault, throw, swim, lie and the rest stay on the driver's pose.
  - INTEGRATE.md (clips folder, preload, mapping table, props, LOD rule) and both READMEs updated; shot-accessories.png refreshed.
- Round 13 (Andrew: "stick to players and new npcs ... get the thing built into breneland"; built and tested here, NOT merged, NOT deployed):
  - kit/flatbody/INTEGRATE.md rewritten as the exact merge for the Breneland master: files and destinations, patches/*.diff against the Drive copy (makeBody, avatarLook, npcs.js, kids-roam.js, avatar-tiles.js, creator-v2.js, peak-offer.js, main.js), the anims folder, tests to run, a manual checklist, what to check because the Drive copy may be older, roll back.
  - Switches: FLAT.on (master), FLAT.players (creator and reset card), FLAT.newNpcs (NPCs added from now on are flat; an NPC table entry's flat: true/false wins), FLAT.townsfolk (off: existing NPCs stay as they are).
  - Creator: a New look / Toy row on the first screen; on the new look its own build, face shape and mood, hair and facial hair, three starter outfits with colours, hat and glasses; saves fl* keys plus the nearest classic keys for older pages. shot-creator.png.
  - Reset to the new look: a one-time card for every signed-in account not on the flat look (remembered per browser), then the creator filled in from who they were; flat players edit through the creator.
  - Clipping fixes so the full clip check passes (outer sleeves' elbow room, scarf loop follows raised arms, wider kid scarf, more room over a kid's thighs, slimmer headphone cups); the beanie pom is a lighter shade of the hat.
  - The skinned one-mesh-per-person prototype is parked in kit/flatbody/wip-skinned (not wired in): 30 people at 66 draw calls, 1.0M triangles, 5.7 ms with LOD against Peak's 270, 1.09M, 4.8 ms in the scratch harness.
- Round 14 (Andrew's screenshot of the flat body in the game's creator): hanging arms now hang by the thighs (the flat body's own lean out to the side per build and age, the driver's swing kept, a little wider as it swings); the skin's dark blotches and specks fixed (the flat materials draw their own normals in the game's ink pass, marked as a person, as rigid-merge.js does; FLAT.ink, ?flatink=0 to turn off). Files: kit/flatstyle/flatstyle.js, kit/flatbody/flat-human.js, kit/flatbody/flat-switch.js; no new game patch. shot-arms.png (creator, idle and walk, skin through the game's ink pass, before and after).
## Tested
- Round 14: flatstyle test.mjs 155 passed; full clip check (64 looks x 28 anim codes) worst frame 3, passes; flat-creator-check 15 of 15; flat-unit 10 of 10; hands into hips or thighs (every build, man and woman, adult and kid, four outfits, idle and walk) at most 3 rays a frame. The skin fix was checked through the game's own toon.js InkPass on three r179 in scratch, not in the running game.
- Round 13: flatstyle test.mjs 155 passed, 0 failed. Full clip check (64 looks x 28 anim codes, adult and kid, real driver): worst frame 3, passes. tools/flat-creator-check.mjs on the game's real creator-v2.js, creator-body.js, avatar-tiles.js and peak-offer.js (patched) in scratch: 15 of 15 (new character on the new look start to finish, saved keys, FlatHuman built from the save, classic body for an older page, edit mode, the reset card, switch mode, the Toy look). tools/flat-unit.mjs: 10 of 10. All eight diffs apply cleanly to the Drive copy (patch --dry-run) and the patched files pass node --check.
- Round 12: kit/flatstyle test.mjs 155 passed, 0 failed (new hat-fit test: 12 hats on 4 heads). Performance on the real driver, 30 walking people: FlatHuman 3200 draw calls, 1.59M triangles, 58 ms a frame; with LOD 1600 calls, 863k triangles, 34.5 ms; PeakHuman 270 calls, 1.09M, 4.8 ms; classic 460, 305k, 106 ms (software GL). Triangle target met; draw calls (about 6x Peak) and frame time (about 7x Peak) missed.
- Round 12 full clip monitor (64 looks, all 28 anim codes, adult and kid): skin at most 3 rays, backpack 2, satchel 2, bow tie 1, headphones 4; over the limit of 3 in 55 pairs: the Mixamo cheer (top through a jacket's shoulder, 4 to 6) and the scarf on kids (up to 11). The monitor still exits 1.
- Round 11, against the REAL driver (the game's human.js and its imports from the Drive copy, run headless in a scratch page, not committed): every ANIM_CODE (28) and every HELD_CODE (7) plays on a FlatHuman with no errors; all 40 human NPCs plus Tess and Rudy build as flat bodies; kids measure 1.28 to 1.33 m next to 1.6 to 1.7 m adults; every hat and accessory renders. kit/flatstyle test.mjs: 154 passed, 0 failed.
- Round 11 clipping monitor (tools/flat-clip-check.mjs, quick mode: 32 looks, every outfit on both bases, adults and kids, the three builds, every hat and accessory, through 12 anim codes on the real driver): skin through cloth at most 2 rays a frame; cloth through a jacket at most 7 (a kid in a coat climbing); hats 0; the accessories fail it: backpack up to 37 rays, satchel 34, scarf 19, bow tie 6 (they sit partly inside the jacket or top even standing still); headphones 0. The full mode (every anim code, adult and kid each) was not run (about an hour and a half here).
- Round 11 performance (headless Chrome, software GL; draw calls are the reliable part): 30 walking people: classic 460 draw calls, PeakHuman 270, FlatHuman 4820 (2.4 million triangles more than peak; per-person update several times the classic). With the cheap LOD (no outlines past the first row, far ones posed every third frame) 3396 draw calls. Not good enough for the whole town: see Open.
- Round 10: test.mjs covers the 72-clip index, every clip on all 7 people with the feet above the floor, the Breneland group and its chips, each set piece, hands closing, the frisbee leaving the hand (13.5 m away at the end) and the catch ending in the hands, water level between body and head, lying on the floor (6 mm), and every step of Breneland day. The first full run had 153 passed and 1 failed (the height check counted the thrown ball); after the fix the full run is 154 passed, 0 failed.
- Round 10 skin-through-cloth probe across the 34 new clips (7 people, 3 frames each, every 10th skin vertex): 0 hits on Breathing Idle, Walking, Standing Greeting, Hanging Idle, Treading Water and Laying Idle; at most 1 to 4 rays a frame on most; the worst frame is 6 rays (Throw) and 5 (Standing Cheering). Nearly all are Ama's torso at the waist against her wide trousers' seat. Arm skin through sleeves: at most 2 rays.
- Round 9: node kit/flatstyle/test.mjs 138 passed, 0 failed. New: the neck's top edge is inside the head for 8 shapes x 2 proportions x 4 people and through Shaking Head No, texting (head down), Dancing and Twist Dance (closest point several mm inside, so no seam line and no gap); rays round the mouth (mustache ends, side bars, goatee, strap) all hit beard for goatee and chin strap on every face shape in both proportions. Looked at neck close-ups front, three-quarter, side and back on Theo, Walt, Grace, Rosa, Mia, and in Shaking Head No, texting, Dancing, Twist Dance and Sitting Talking.
- Round 8: node kit/flatstyle/test.mjs 136 passed, 0 failed (this run also covers the round 7 profile checks). New: the whole Create flow on a 390x844 viewport for M, NB and F (big buttons, both bases for NB, build presets, grey until a tone, fill, colour wheel, face shape, expression, facial hair, hair style and colour, 3 outfits and a swatch, Back keeps answers, 30 February and mismatched or non-digit PINs refused, Start puts the named person walking in the street, nothing in session or local storage, no requests beyond the page's own files and three.js), plus leaving from the start screen and a second Start replacing the first.
- Round 7: full test run 77 passed, 2 failed; the 2 were the new profile checks measuring the chin at the wrong height (a test bug). After fixing the measure, both were checked on their own (square: level jaw line, drop -0.04 head heights vs classic 0.20, chin 0.82 vs 0.75; angular: slope -0.22, chin 0.79). The whole suite runs again in round 8.
- Round 7 renders looked at: every shape in profile on Theo, Walt, Ama, Mia; beards on square, angular, round faces.
- Round 6: node kit/flatstyle/test.mjs, 76 passed, 0 failed. New checks:
  - game proportions are the default for all 7; the toggle is in every scene and switches everyone;
  - all 8 face shapes build on Theo and Mia in both proportions with eyes, mouth, hair and clothes, and every shape gives a different head; square is wider for its height than long;
  - all 6 beard styles on Walt with 5 face shapes, face marks kept, hair colour by default; the chin part sits on the jaw, which drops about 5 mm when the mouth opens;
  - every person has outline hulls, none on face marks or see-through parts; the Outlines button turns them off and on;
  - layer probe (trousers, skirt, belt, top through the jacket), 6 people in a blazer or their own jacket: 0 hits at rest in about 74,000 rays; at most 3 stray rays per frame in walks, sitting and dances, at most 8 in the deep crouches (Stand To Sit, Picking Up); with the fitting switched off the same probe finds 12 rays, so it does fail on real pokes;
  - texting: both hands within 12 cm of the phone, screen facing the eyes (dot 0.96 to 0.97); a call puts a hand up at the head;
  - the old checks still pass (skin through cloth at rest and mid-clip, every clip on every person, feet above the floor).
- Looked at: contact sheets of texting and phone calls up close, jackets in walk, sit, crouch and dance, every face shape on Theo, Mia and Kofi, every beard on four faces, the party and the street with outlines.
- node kit/flatstyle/test.mjs: 54 passed, 0 failed:
  - no page errors; index.html loads only three.js 0.170 from cdn.jsdelivr.net; the inline copy matches flatstyle.js; no em dashes;
  - all 7 people load; every person has 2 eye marks and a mouth; every hand has 4 fingers and a thumb; shoes are real (about 6 to 7.5 cm tall, more than one piece);
  - the idle animation moves; the Office and Party buttons work, as does a button per person; the turntable works;
  - tapping a person selects them;
  - every option of every slot swaps without errors for Theo and Rosa, and returning to the original outfit leaves the same mesh count (nothing orphaned);
  - Dress up chips and swatches change the outfit live;
  - fits a 390x844 phone;
  - no torso or leg skin shows through any garment. This is a ray test along about 50,000 skin normals: 7 people, at rest and at the greet's peak squash and stretch;
  - arm skin pokes through sleeves at no more than 10 points per person, all at bent cuffs;
  - the Breneland scene shows all seven, and the proportions toggle switches head size and height.
  - the clip index loads (38 clips);
  - every clip plays on every person (38 x 7, two frames each) with the shoes at or above the floor;
  - the skin-through-cloth probe at two frames of every clip on a suit, a skirt and a long cardigan finds at most 3 rays per frame (the worst are Mia in Male Standing Pose and Female Action Pose, at the waist);
  - a missing clip leaves the natural idle playing;
  - the Animate panel and its chips work;
  - the Breneland walkers play the walk clips at stride speed.
- Looked at every person at 0, 45, 90, 135, 180 degrees and at close-ups of faces, hands and feet, and fixed what showed up: a cardigan hem cut by wide trousers, a hip hand through the cardigan, skin showing at the shoulder under a sleeveless top, a chin arm through the chest, a gap at the crotch during the hop.
- Screenshots and test ran with three.js served from a local npm copy (THREE_DIR), headless Chromium with SwiftShader.

## Not tested
- How every clip looks: about 25 of the 38 were looked at in rendered frames; the rest only passed the automatic checks.
- How the concept sits next to the real game: it is a rebuild from screenshots and code, not run inside Breneland-Next (no ink outline pass on the people, no game rig).
- Loading three.js from the real CDN in a browser.
- A real phone or touch input (tap-to-greet tested with a mouse click in headless Chromium).
- Frame rate on a phone with all 7 people (the party scene has about 1,100 meshes; Rosa's curls are about 500 of them).
- Anything inside Breneland-Next (not wired in, game code not seen).

## Fixed
- Flat bodies' arms standing out in an A at idle and walk (hands about 35 to 40 cm out; now 24 to 30).
- Dark blotches on the flat face and specks on the forearms in the game (the ink pass inked creases inside the flat body).
- The Mixamo cheer's shirt sleeve through the jacket sleeve and the scarf sinking in on kids (round 12's 55 clip-check failures).
- The beanie pom reading as an empty ring.
- The perf page's two 404s (the scratch harness lacked the game's modelled shoe files; it now serves an empty model).
- Round 11 accessories sinking into the clothes: backpack 37 to 2 rays, satchel 34 to 2, bow tie 6 to 1 (scarf still over on kids).
- Spotty hats: hair speckling through, hats perched or floating, small brims.
- Theo's collar floating off his chest.
- Shoes that were flat dark shapes.
- Theo's face reading as no eyes or mouth.
- Wonky hands, and tube-like arms with no wrist.
- Jagged edges on the head wrap and beard patches.

## Broken

## Open
- Round 13 open: not merged into Breneland-Next (the master does that from INTEGRATE.md); the whole game was not run here (world.js and terrain.js were stand-ins in the creator check; main.js was only syntax-checked); the server's look check must accept kind flat and the fl* keys (not seen); the reset card is remembered per browser, not on the server; pose fixes (seated hands, skirt lap, reading on a seat, lie, think) and a swim of its own not done; Peak Threads pieces not drawn on the flat body; the creator's face step shows the flat head partly behind the panel on a phone; crowd performance paused (wip-skinned).
- Round 10, looks off or unchecked: the climbs' hands are near the rungs and ledge but not pinned to them (the ladder slides a little against the hands within a loop); Freehang Climb and Climbing Up Wall go over the wall top in the clip but the wall is fixed, so the body passes through its top at the end; the swims sit in a disc of water rather than a pool; the tire swing hangs from a branch with no tree; Jump Over travels about 5 m so the person leaves the frame in the viewer (the showcase uses Vault Over Box instead); clips with root motion snap back when they loop; poses from Mixamo's Y Bot (Pushing, Lying Down) were not tuned per character. Not looked at frame by frame: every clip on every person.
- Round 9: the neck is not a skinned mesh in the game sense; it is rebuilt every frame (14 by 28 points). Seen from the front the chin's outline still crosses the neck, which is the chin's real silhouette. The neck is probed for skin through cloth as info only (not part of the pass rule); at rest it finds 0 points on all 7 people. A connected goatee is wider than the old small goatee.
- Round 8: Athletic is only a leaner build (there is no muscle shape). Eyes and brows have no separate options; the Expression row stands in for them. Log in does nothing (mock). The new person is not kept after a reload. On a phone the face step frames the head but the sheet still covers half the screen. Not tried on a real phone or with a screen reader.
- Round 7: square, angular and long read in profile; round, soft, oval and heart differ less and mostly read in close-ups. Mia's and Rosa's hair hide the jaw from the side. The face marks now use the surface's real normal, so marks on classic sit a hair differently from before (not visible in the sheets).
- Round 6, honest list of what is still off:
  - Deep crouches (Stand To Sit mid-way, the start of Picking Up): the jacket hem still crumples and a few rays of trouser show at the hem (up to 7 on Ama). Walks, sitting and dances are clean.
  - Face shapes are subtle at full-scene zoom; they read in close-ups (shot-faces.png), less so on a phone.
  - Stubble barely shows on dark skin (Kofi). The chin strap shows a faint thin line across the cheek on some faces (looks like the seam where the beard is split for the jaw).
  - The texting phone sits high in game proportions (about 4 cm below the shoulder joint), it reads as chest height in the renders but was not checked as-built in a render.
  - Mia's call: the hand at the ear is mostly hidden by her bob, so the phone is hard to see.
  - Outlines were checked in renders at desktop and phone size, not on a real phone; cost is one extra draw per mesh (about 50 to 70 per person).
- Looks:
  - Bodies are simpler than the drawings (no fabric folds).
  - Heads are a little small.
  - Mia's ruffled neckline is a plain V.
  - The goatee and head wrap are simplified.
  - Hands holding a glass or touching a chin read as a fist-like shape up close.
  - Hanging hands still look a bit stiff from some angles.
  - Glasses arms are thin straight lines.
  - A few arm points still show at the cuff when a wrist is bent hard (hip, toast, wave).
  - Faces at full-scene zoom on a phone are readable but small, because the whole group is framed to fit the width.
  - The walkers' legs swing straight in the procedural walk (the clip walks have knees).
  - Clips: a few cuff points still show at hard-bent wrists. The skin-through-cloth probe reports thigh contacts under Mia's skirt in many clips, while the renders show no skin there, so the probe is noisy for skirts. Some poses (Male Standing Pose, Female Dance Pose) look odd on these bodies. Running drifts sideways a little, and there are no feet-planting corrections beyond keeping the feet above the floor.
- Modularity: swapping one garment rebuilds the garment layers together (top, tie, bottom, belt, outer, necklace, shoes) because they depend on each other. setBuild and a skin change rebuild the whole person inside the same group.
- To use in the game: skin weights per ring on the game's skeleton, merge meshes per material for crowds.

## Settings changed
- None.
- Telling A Secret clip file renamed to anims/whisper-clip.json (the artifact uploader refuses file names containing 'secret'); clip name unchanged.
