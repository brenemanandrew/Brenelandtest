# Merging the flat bodies into Breneland-Next (step by step)

For the Breneland master session on Andrew's PC. Andrew's call (2026-12-01): ship the flat look for players and for NPCs added
from now on; the existing townsfolk stay as they are; performance work comes later. Do not deploy until Andrew says so.

Everything here was built and tested against the Drive copy of the game's js folder (Breneland-Next source, files dated up to
2026-11-25), in a scratch copy, not in the real repo. Your working tree may be newer: section 8 lists what to check.

Paths below assume the repo layout the game's own comments describe: the browser code in `public/js/`, the page in
`public/index.html`, models in `public/models/`, CSS in `public/css/`, node tools in `tools/`. If yours differs, change the
destination folders and the `-p`/`--directory` of the patch commands to match.

## 1. Copy these files (from brenemanandrew/Brenelandtest, branch claude/multi-agent-work-router-w9jzlg)
| from (this repo) | to (the game repo) |
|---|---|
| `kit/flatstyle/flatstyle.js` | `public/js/flatstyle.js` |
| `kit/flatbody/flat-human.js` | `public/js/flat-human.js` |
| `kit/flatbody/flat-look.js` | `public/js/flat-look.js` |
| `kit/flatbody/flat-npcs.js` | `public/js/flat-npcs.js` |
| `kit/flatbody/flat-switch.js` | `public/js/flat-switch.js` |
| `kit/flatbody/flat-clipcheck.js` | `public/js/flat-clipcheck.js` |
| `kit/flatstyle/anims/` (the folder: `index.json` and the clip files) | `public/flat-anims/` |
| `kit/flatbody/tools/flat-clip-check.html`, `flat-creator-check.html` | `public/` (next to `index.html`; test pages only, they send nothing) |
| `kit/flatbody/tools/flat-clip-check.mjs`, `flat-creator-check.mjs`, `flat-unit.mjs` | `tools/` |

Nothing in ANIM_CODES or HELD_CODES changes. `flatstyle.js` has no imports (it takes THREE as an argument); the flat-* files import
`three` and the game's `human.js` only. Do NOT copy `kit/flatbody/wip-skinned/` (a paused performance prototype, not wired in).

The anims folder is about 2.3 MB of JSON. Only the six clips mapped in `MIXAMO_FOR` (flat-human.js) are ever fetched (Waving,
Cheering, Laughing, Dancing, Hip Hop Dancing, Salsa Dancing), each the first time a flat body does that emote. To ship less,
copy `index.json` and only those six files. If the folder is missing the emotes fall back to the game's own poses, no error.

## 2. Patch the game's files
The diffs are in `kit/flatbody/patches/`, made against the Drive copy, paths `a/public/js/<file>`. `creator-v2.js` and `main.js`
have Windows line endings in the Drive copy, and so do their diffs (the folder's `.gitattributes` keeps them as they are).

From the game repo root:
```
for f in /path/to/Brenelandtest/kit/flatbody/patches/*.diff; do git apply --check -p1 "$f" || echo "CHECK $f"; done
for f in /path/to/Brenelandtest/kit/flatbody/patches/*.diff; do git apply -p1 "$f"; done
```
If a file has moved on since the Drive copy, `git apply --3way -p1 <file>` or `patch -p1 --fuzz=3 < <file>`, then read the
rejected hunk and make the same change by hand (each hunk is small and commented `(flat bodies)`).

| diff | what it changes |
|---|---|
| `peak-human.diff` | `makeBody`: a look with `kind: 'flat'` builds a `FlatHuman` (player.js, net.js and creator-body.js all build through it) |
| `human.diff` | `avatarLook`: lets `kind: 'flat'` through and turns the saved `fl*` keys into `look.fl` (`flOf`, flat-look.js) |
| `avatar-tiles.diff` | the creator's picture cards draw a flat character as a `FlatHuman`; the flat head picks are in the picture cache key |
| `creator-v2.diff` | the creator: a "New look / Toy" row on the first screen; on the new look, its own face, hair, facial hair and outfit steps; saves the flat keys plus the nearest classic ones |
| `peak-offer.diff` | the one-time card can offer the flat look (`createPeakOffer({ renderer, profile, flat: true })`, `flatSuggestion`) |
| `main.diff` | "reset to the new look": the card once for every signed-in account not on the flat look; the edit button opens the creator for flat players; `runCreator(mode, here, style)` |
| `npcs.diff` | NPC bodies through `humanFor(def)`: flat for new NPCs (section 3), classic for the rest |
| `kids-roam.diff` | Tess and Rudy through the same rule (they are existing NPCs: classic unless switched) |

The outline thickness (once at start and on every resize, where the game sizes its renderer) is not in a diff because the
Drive copy has no single obvious place for it; add it next to `renderer.setSize`:
```js
import { setOutlines } from './flatstyle.js';
setOutlines(THREE, { visible: true, px: 1.6, fov: camera.fov, height: window.innerHeight });
```
Optional, for crowds: call `body.setLod?.(0 | 1 | 2)` on flat bodies where the game already knows who is near (0 near, 1 no
outlines or fingers, 2 also posed every third frame). Not needed for the ship (few flat bodies).

## 3. The switches (public/js/flat-switch.js)
| switch | ship value | what it does |
|---|---|---|
| `FLAT.on` | `true` | the master switch. `false` (or URL `?flat=0`): every body builds as before this merge, flat players and new NPCs included (they fall back to their classic keys) |
| `FLAT.players` | `true` | the creator offers the new look and starts new characters on it; existing accounts get the reset card once. Players already flat stay flat whatever this says (only the master turns them off) |
| `FLAT.newNpcs` | `true` | an NPC whose id is not in `LEGACY_NPCS` (flat-npcs.js) builds flat |
| `FLAT.townsfolk` | `false` | the NPCs that existed at the merge (`LEGACY_NPCS`: the 49 ids of npc-looks.js NPCS in the Drive copy, plus Tess and Rudy) build flat. URL `?flatnpc=1` to try it |
| `FLAT.ink` | `true` | the flat bodies draw their own normals in the ink pass (toon.js InkPass), marked as a person: inked round the silhouette only, as the game's merged people are (rigid-merge.js). URL `?flatink=0` turns it off (round 13 look: crease ink inside the body, the blotches and specks) |

Per NPC, in the NPC table (`npc-looks.js NPCS`): `flat: true` builds that one flat even if it is an existing one; `flat: false`
keeps a new one classic. A new entry with neither is flat. Its look is the usual classic look (clothes, colours, hair, hat,
glasses, accessory, `scale` under 0.9 for a kid); add `fl: { base: 'f', age: 'kid', face: 'round', beard: 'goatee', hair: 'bob' }`
for what the classic keys cannot say (all optional). Hand props (`accessory: 'lantern'`, book, notepad, candle, balloon, trowel,
rod) work. An NPC with no table id (a generic area extra) counts as existing.

If your NPC table has gained people since 2026-11-25 that should stay classic, add their ids to `LEGACY_NPCS` (or give them
`flat: false`).

## 4. What a player's look saves
A flat character's `profile.look`: `kind: 'flat'`, `body`, `shape` (non-binary), `flBase`, `flBuild`, `flFace`, `flBeard`,
`flHair`, `flExpr`, `flOut`, `flTop`, `flOuter`, `flBottom`, `flShoes`, `skinCol`, `hair`, `pants`, `shoes`, the classic
fallback keys `hairStyle`, `facial`, `face`, `outfit`, and `hatColor`, `glasses`, `acc`, `accCol`, `wHat`..`wAcc` when set. All
strings, 16 to 26 keys (the creator check measured 16). The server must accept these keys and `kind: 'flat'`: if lib's look check
allows only known keys, add them there (the same way the pk* keys were added). Not checked here: the server code is not in the
Drive copy.

An older page (or `FLAT.on = false`) drops `kind: 'flat'` and draws a classic body from `hairStyle`, `facial`, `face`, `outfit`,
the colours and `profile.color` (the creator sets it to the outfit's main colour).

## 5. The reset path for existing players
- Signed-in account, not on the flat look, not asked before in this browser: the card "A new look is here!" (your character and
  a flat one made from it). "Make a new one" opens the creator in switch mode on the new look, filled in from who they were;
  leaving it comes back to the card. "Keep mine" is remembered.
- Remembered per browser (localStorage `flatOffer:<name>`), not on the server: a player on two devices is asked once on each. A
  server flag like `peakOfferDone` would be better; that needs the server's accounts code (not in the Drive copy).
- After this card the toy body's card is marked done (`accounts.keepMine()`), so nobody gets two cards.
- Any time later: the edit button opens the creator in edit mode for flat players; the old editor's "Make a new character"
  button opens it in switch mode, which starts on the new look.

## 6. Tests to run there
1. `node tools/flat-unit.mjs public/js`: the switches, the NPC rule and the saved look (10 checks).
2. `node tools/flat-creator-check.mjs public [screenshot folder]`: the real creator, start to finish on the new look, edit mode,
   the reset card, switch mode, and the Toy look still working (15 checks; the page uses the import map `three` ->
   `/vendor/three/three.module.js`: change it in `flat-creator-check.html` if the game's differs).
3. `node tools/flat-clip-check.mjs public` (quick, about 5 minutes) and `--full` (every ANIM_CODE, adult and kid, about 45
   minutes): exit 0 means no frame over 3 stray rays. Here (scratch, 2026-12-02): the full run passed, worst frame 3.
4. The game's own tests, whatever its package.json or tools folder runs (not known here: the Drive copy is the js folder only).
All of 1 to 3 need Playwright with Chromium (`npm i -D playwright` and `npx playwright install chromium` if the repo lacks them).

## 7. Manual checklist in the game before deploy
- [ ] New account (or guest): the creator starts on "New look"; make a man, a woman and a non-binary character; each step's
      pictures show the flat body; Start drops you in the yard as that body; reload: still the same.
- [ ] Pick "Toy" on the first screen: the toy body's steps and save work as before.
- [ ] Existing account on a classic body: the "A new look is here!" card shows once; Make a new one -> creator filled in from
      the old character -> save -> flat in the game. Repeat with "Keep mine": no card after a reload.
- [ ] Existing account on the toy body: the same card, the same two ways.
- [ ] A flat player edits their character (edit button): every step open, picks filled in, save keeps them.
- [ ] Two browsers: one on the new page, one on a page without this merge (or `?flat=0`): the flat player shows as a classic
      body there, the right colours and hair.
- [ ] Walk, run, jump, sit on a bench, every emote (wave, cheer, laugh, dance, hip hop, ballroom, point, high five), fishing
      (cast, reel, hook, catch), throw a treat, the tire swing, push, bocce, the water tower climb, Oyster Cove swim, a fence
      vault, ballet, lie on a bed; holding each rod, a treat, a fish and the game box. Watch the name tag and speech bubbles.
- [ ] Hats (every one of the 12) and glasses, backpack, satchel, scarf, bow tie, headphones on a flat player.
- [ ] Add a test NPC to npc-looks.js (a new id, kind 'human', any look, `scale: 0.8` for a kid): it builds flat, kid-sized;
      give it `accessory: 'balloon'`: the balloon is in its hand. Then `flat: false`: classic again. Remove it after.
- [ ] Kevin, Mabel, Tess, Rudy and the rest look exactly as before.
- [ ] `?flat=0`: everyone, the flat player and the test NPC included, as before the merge.
- [ ] Frame rate on a phone with a few flat players around.

## 8. Check these, because the Drive copy may be older than the working tree
- `makeBody` in peak-human.js, `avatarLook` in human.js, `NpcSystem.makeBody` and `lazyBody().build` in npcs.js, `kids-roam.js`
  building Tess and Rudy, `avatar-tiles.js` choosing the body class, and the creator's STEPS, PEAK_KEYS and `finish()`: if any
  changed, the diffs' context will not match; make the same small changes by hand.
- `main.js`: `maybeCreator`, `runCreator`, `editPeak`, the `#pk-switch` button and the edit button handler.
- Any new place that builds a person with `new Human(look)` instead of `makeBody(look)` (a player there would show classic).
- NPCs added to the table after 2026-11-25 (section 3).
- The server's look check (section 4).
- mall-staff.js and kevin-crew.js build through `npcs.makeBody(def)`, so they follow the rule; check they still do.

## 8b. Follow-up (round 14): arms and skin
If the round 13 files are already merged, copy these three again over the merged ones; no game file needs a new patch:
| from | to |
|---|---|
| `kit/flatstyle/flatstyle.js` | `public/js/flatstyle.js` (a material hook, `setMaterialHook`, plus the round 13 clip fixes if not yet copied) |
| `kit/flatbody/flat-human.js` | `public/js/flat-human.js` (hanging arms; the ink pass) |
| `kit/flatbody/flat-switch.js` | `public/js/flat-switch.js` (`FLAT.ink`) |
- Arms: a hanging arm with nothing in the hand takes the flat body's own lean out to the side (its rest pose, made for its build
  and age) instead of the driver's A shape, keeping the driver's swing forward and back; a swinging arm passes the hips a little
  wider. Arms that hold, reach or rise are the driver's as before.
- Skin: flat-human.js now imports `CHAR_BLOOM_GLSL` from the game's `toon.js` and sets `material.allowOverride = false` on the
  flat materials, exactly as rigid-merge.js does. Check: toon.js still exports `CHAR_BLOOM_GLSL` (charBloomA), and the game's
  three still has `Material.allowOverride` (rigid-merge.js relies on it too).
- In the game: look at a flat player close up in daylight (no dark blotches on the face, no specks on the forearms) and from a
  distance (inked round the silhouette); the creator's preview and an idle and a walking flat player: hands by the thighs.

## 9. Roll back
- Fastest, no code change: set `FLAT.on = false` in `public/js/flat-switch.js` (or ship with `?flat=0` in a test link). Every body
  is as before; flat players show their classic fallback; nothing saved needs changing, and turning it back on restores them.
- Only the creator: `FLAT.players = false` (no new flat characters, no card; existing flat players stay flat).
- Only new NPCs: `FLAT.newNpcs = false`.
- Only the ink-pass change: `FLAT.ink = false`.
- Full: `git revert` the merge commit (the copied files and the patches are one commit if you keep them together).

## 10. Known gaps at the ship
- Performance: a flat body costs about 120 draw calls near and 55 with LOD (Peak: 9). Fine for players and a few new NPCs; not
  for the whole town (that is why `FLAT.townsfolk` is off). The paused skinned prototype in `wip-skinned/` measured 3 a body.
- Pose fixes like PeakHuman's `_fix` (seated hands, lap in a skirt, reading on a seat, lie, think) and a swim of its own: not
  done; the driver's poses are used.
- Peak Threads shop pieces (`wHat`..`wAcc`) are kept in the look but not drawn on the flat body.
- The NPC Editor's own preview builds people as classic Humans; a new (flat) NPC shows classic there until it goes through
  makeBody.
- The flat face step zooms on a head that sits a little high for the creator's camera: the head is partly behind the panel on a
  phone (shot-creator.png, step 4). The cards themselves show the head.
