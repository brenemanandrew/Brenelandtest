# Lip sync in Breneland: what moves the mouths today, and what is missing

Read from the Drive copy of Breneland-Next (folder `js`, synced 2026-11-19 to 11-25) on 2026-11-29. Nothing was run in the game:
this is from reading the code. Files read in full: `baked-character.js`, `mpfb-characters.js`, `mall-staff-model.js`, `mall-staff.js`,
`peak-human.js`, `tutorial.js`, `npcs-day.js`. Searched (grep, not read end to end): `human.js`, `bodies-poses.js`, `npcs.js`, `main.js`,
`peak-body.js`. Not read: `bodies-skinned.js` (170 KB), `voice.js`, `npc-voices.js`, `dnd.js` / `dnd-dm-voice.js`, `audio.js`.

## Who calls "talk"
Every mouth in the game is started the same way: something calls `body.say(secs)`.
- Townsfolk lines: `npcs.js` beat plans call `this.onSay(d, text, mood)`; `main.js` (about line 300, `npcs.onSay`) plays the babble with
  `audio.speak(...)` and calls `d.body.say?.(0.8 + text.length * 0.05)`.
- Player chat: `main.js` `chat:` handler calls `.say?.(0.8 + m.text.length * 0.05)` on your character or the remote's.
- Voice chat: `voice.js` sets `body.voiceLevel` (0..1) from the live microphone level (comment in `human.js` line ~314).
- Belinda's greeting: `mall-staff.js` `update()` calls `bd.body.say?.(1.4)`.
- The speech itself is `audio.speak(x, y, z, text, voice)`: a babble synth with no AnalyserNode the bodies can read (audio.js not read in
  detail), so the mouths are driven by time, not by the sound.

## The four kinds of body and their mouths

| Body | Who | How the mouth moves | Works? |
|---|---|---|---|
| `Human` (human.js), code-built | most townsfolk, the old player body | `say()` sets `talkT`; `stepFace()` opens `face.inner` and scales `face.arc` with `talkAt()` (bodies-poses.js: syllables in bursts, `mopen`), and with `voiceLevel` for voice chat | Yes |
| `Human` with the skinned body (bodies-skinned.js, "new-bodies") | players / everyone when `SKIN.who === 'all'` | the skinned mesh replaces the body "under the head"; the code-built face stays and `stepFace()` still runs every frame (human.js line ~1122) | Yes, as far as the code shows (bodies-skinned.js not read) |
| `PeakHuman` (peak-human.js), the toy bodies | players made in creator-v2 | the driver Human is hidden; `_face()` swaps the painted face between mouth `'o'` and `'smile'` while `talkT > 0` or `voiceLevel > 0.08`, on a fixed `sin(t*19)` flap | Yes, but only two frames, not the syllable rhythm |
| `MallStaffBody` (mall-staff-model.js) | Belinda, Mina, Zoe, Asha, only with `?mallstaff=model` | the driver's face meshes (eyes, brows, mouth) are kept visible on the model | Yes (opt-in, not the default) |
| `BakedCharacter` / `MpfbStaffBody` (baked-character.js, mpfb-characters.js) | Belinda, Mina, Zoe, Asha (and the DM) as MPFB models, the DEFAULT when the models load | `say()` plays the face clip `'talk'` (morph targets `open`, `o`, `smile`... from `J.mouthKeys`) | Often NO, see below |

## What is missing for the MPFB / skinned characters (BakedCharacter)
1. **An expression cancels the talking.** The face layer plays ONE face clip at a time (`this.face.clip`). `say()` starts `'talk'`, and
   `expression(name)` starts `'expr_<name>'`, replacing it. Belinda's greeting does exactly this in `mall-staff.js`:
   `bd.body.say?.(1.4)` and, in the same frame, `b2.h.expression(Math.random() < 0.5 ? 'wink' : 'laugh', 2.2)`. So her mouth does not
   talk while she says "Hey {name}! Come in, come in." (the balloon stays 3.6 s).
2. **They are given nothing else to say.** The four are added with `lines: []` (`npcs.addCustom` in mall-staff.js), so the beat chatter
   that calls `onSay` for the old townsfolk never runs for them. Their only `say()` is that greeting. So with the MPFB models loaded their
   mouths in practice never move. This matches "the mouths stopped when the characters changed to MPFB".
3. **No fallback when the export has no talk clip.** `playFace('talk')` returns false if `J.faceClips.talk` is missing and nothing else
   moves the mouth keys. Whether each exported json has `faceClips.talk` and `mouthKeys` could not be checked (the json/bin files are not
   on Drive). The DM is built by dnd.js (not read).
4. **Voice level is ignored.** `BakedCharacter` has `voiceLevel` (for gaze.js) but `stepFace()` never reads it. Only matters if a baked
   body is ever a player.
5. **The talk is short.** `say(1.4)` for a line shown 3.6 s: even without (1) the mouth stops early. main.js's formula (0.8 + 0.05 s a
   character) is the better one.
6. The toy bodies (PeakHuman) do talk, but only as a two-picture flap; a jaw or morph is not there to drive (the face is a painted patch),
   so kit/lipsync does not apply to them; `_face()` could use `talkAt()` (like Human) to pick 'o' or 'smile' instead of the sine.

## The fix (kit/lipsync/lipsync.js)
`LipSync` finds a body's mouth morphs (`jawOpen`, `mouthOpen`, `viseme_aa`, `open`, `o`...) and/or a jaw bone, and opens them ON TOP of
whatever the character's own clip or face layer set that frame (max, never less, and it takes back exactly what it added, so nothing piles
up on a bone or a morph). It talks from text (a fixed syllable rhythm from the vowels), from a length in seconds, or from a real sound
through a WebAudio AnalyserNode. `adoptSay(body, lip)` makes the game's existing `body.say(secs)` calls drive it.

Drop-in for the MPFB staff (a few lines in mpfb-characters.js and mall-staff.js):
```js
// mpfb-characters.js
import { LipSync } from './lipsync.js';
// in MpfbStaffBody's constructor, after this.chars is built: one per outfit (each outfit is its own BakedCharacter)
this.lips = Object.fromEntries(Object.entries(this.chars).map(([k, ch]) => [k, new LipSync(ch.root, { morphs: ['open', 'o'], jaw: false })]));
// say(): keep the face clip AND open the mouth on top of whatever expression plays
say(secs, to) { this.lips[this.outfit].speakSeconds(secs); return this.h.say(secs, to); }

// mall-staff.js, where the baked body is wrapped (def.body = { ..., update: ... }): run it after the character's own update
update: (dt, now, speed, anim) => { body.update(dt, now, speed, anim); body.lips[body.outfit].update(dt); },
```
(MpfbStaffBody.update returns early in its one-shot branch, so the call goes in the wrapper, not inside update.)
and in mall-staff.js give the greeting its real length: `bd.body.say?.(0.8 + line.length * 0.05)` (the same formula as main.js).
With that, Belinda's wink or laugh still plays and her mouth talks through it. Better still, give the four a few `lines` (kit/personality
has Belinda's own greetings) so `onSay` reaches them like the other townsfolk.

For a future character with a real jaw bone or ARKit-style morphs (`jawOpen`), `new LipSync(root)` finds them by name with no options.
For speech with real audio (recorded lines, voice chat), pass the AnalyserNode the sound goes through: `lip.listen(analyser)`.

## Not verified
- That the exported MPFB json files carry `faceClips.talk` and the `open` / `o` morphs (the names are in baked-character.js's header).
- That bodies-skinned.js keeps the code-built face visible (the human.js comment says the skinned body is "under the head").
- Anything at runtime in the real game: kit/lipsync/test.mjs runs it on fake meshes with three's field names, not on the game's models.
