# Breneland kit

Small, self-contained pieces for the Breneland game (Breneland-Next on Andrew's PC), built and tested here first.
Nothing in this folder talks to Brenai, VaM or any outside service: Breneland stays its own world. Ideas and techniques may be
shared with those projects; code and data do not cross over.

## tutorial/ - guided tours (ready)
`tutorial.js`: one file, no libraries. Dims the screen except a spotlight on the thing being explained, with a card beside it
(Back / Next / Skip, step count). A step can wait for the player to do something ("Walk to the mirror") and moves on by itself.
Lessons marked `atStart` open at every start with a "Don't show this at start" tick (saved in localStorage). `openHelp()` lists
every lesson to replay. Targets: a CSS selector, an element, a screen rect, or a point in the 3D world (pass THREE's projection).

To add it to Breneland-Next:
1. Copy `tutorial.js` next to the game's main script.
2. `import { Tutorial } from './tutorial.js';`
3. `const tut = new Tutorial({ project: (x, y, z) => new THREE.Vector3(x, y, z).project(camera), canvas: renderer.domElement });`
4. `tut.add({ id: 'welcome', name: 'Welcome', atStart: true, steps: [ ... ] });` then `tut.startAtStart();` once the scene is up.
5. A Help button calls `tut.openHelp()`.
See `demo.html` for a working example (a mirror in the world, a waiting step, buttons). `node kit/tutorial/test.mjs` checks it in a headless browser.

## tours/ - Breneland's first tours (ready, not in the game)
`breneland-tours.js`: the real lessons for the game, written for `tutorial/tutorial.js`. `addBrenelandTours(tut, game)` adds four:
- **Welcome** (at start): walking and looking (both wait until you do it), jumping, the E button (`#btn-act`), chat (`#chat-form`, waits
  until the chat box is open), emotes (`#tg-emotes`, waits for `#emote-wheel`), the basket (`#tg-tools`, or `#pad-slot-x` on a pad),
  quests, the minimap, fish and bones (`#currency`), who's here (`#online`), Settings (`#btn-help`), then "talk to Kevin at the pier".
  Words follow the device in your hands (`#hud[data-layout]`: pc, phone, pad), as the game's own tutorial.js does.
- **Make your character**: opens creator-v2 and follows its eight screens (Body and build, Skin, Face, Hair, Outfit, Likes, Name and
  birthday, Preview); each card waits until the creator's question (`#cv2-q`) moves on.
- **Around town**: walk to the mailbox, the pier (Kevin's rod), Peak Threads, Summit Slice, home. Only the spots the game passes in.
- **Settings and help**: opens `#help`, shows Sound, Graphics (`#btn-quality`), Controls, You, `#btn-edit`, `#btn-tutorial`, closes it.

Hooks (`game`, all optional): `player` (main.js `player`: `pos`, `cam.yaw`), `spots` ({ mailbox, pier, peakThreads, summitSlice, home },
world points: MAILBOX from layout.js, the dock area, the strip mall units), `layout()`, `near(spot, r)`, `openCreator()` (default: clicks
`#btn-edit`), `openHelp(on)` (default: clicks `#btn-help` / `#help-close`), `onDone(id)` (e.g. `store.set('tutorialDone', true)`).

To add it to Breneland-Next:
1. Copy `tutorial/tutorial.js` and `tours/breneland-tours.js` into `public/js/`.
2. In main.js, after `ctx` and the HUD exist: `const { Tutorial } = await import('./tutorial-kit.js'); const { addBrenelandTours } = await import('./breneland-tours.js');`
   (rename the kit engine to `tutorial-kit.js`: the game already has its own `tutorial.js`).
3. `const tut = new Tutorial({ project: (x, y, z) => new THREE.Vector3(x, y, z).project(camera), canvas });`
   `addBrenelandTours(tut, { player, spots: { mailbox: { x: MAILBOX.x, y: 0, z: MAILBOX.z }, ... }, onDone: () => { store.set('tutorialDone', true); net.send({ t: 'tut', done: 1 }); } });`
4. In `maybeTutorial()` / `startTutorial()` call `tut.startAtStart()` / `tut.start('welcome')` instead of the old click-through, and point
   `#btn-tutorial` and `/tutorial` at `tut.openHelp()`.
5. In `handleKeys()`, skip game keys while `tut.running` only for Enter and Escape (the kit engine reads those itself); walking stays free.
`node kit/tours/test.mjs` runs all four against a fake game with the same ids (52 checks).

## personality/ - scripted townsfolk personalities (ready, not in the game)
`personality.js`: traits, a daily routine by game hour and weekday, and reaction tables, for any townsperson. No AI, no network.
- Data per character: `traits` (friendly, chatty, grumpy, shy, energetic...), `likes` / `dislikes` (for gifts), `routine` (stints
  `{ h, days?, place, activity, anim, hidden? }`, hours may run past 24), `reactions` (event -> weighted lines
  `{ w, line, emote, mood, when: { night, mood, repeat, friend, stranger, rain, activity, place } }`), `cooldowns`, `phone` (small talk and
  tasks for kit/phone). Emotes are the game's pose names (bodies-poses.js POSES, listed in `POSE_NAMES`).
- Engine: `new Personality(def, { seed })`, `.routineAt(hour, day)` (pure, like npcs-day.js), `.react(event, ctx)` -> `{ line, emote,
  mood, moodDelta, affinity }` or null (cooldowns, repeat bumps sting more, mood drifts back, memory per player, `save()` / `load()`),
  `.callScript('task' | 'smalltalk', ctx)`, `Personality.roll(id, beat)` for rolls every screen must agree on.
- Events: greeted, farewell, bumped, ignored, gift (becomes gift-liked / gift-disliked), rain, night, player-wave, player-runs-past,
  player-dance, player-cheer, helped.
- Characters: Kevin (hours from kevin-day.js), Belinda (mall-staff.js / mall-staff-day.js, her real greetings), Pat (PAT_HOURS),
  Lou (LOU_HOURS), Joyce (hours inferred: joyce-day.js was not read), and `townsfolk({ id, name, ... })` for anyone else.

To add it to Breneland-Next:
1. Copy `personality.js` into `public/js/`.
2. Make one `Personality` per townsperson you want to react (e.g. `npcs.npcs.filter(d => d.kind === 'human')`, with
   `KEY_CHARACTERS[d.npc] || townsfolk({ id: d.id, name: d.name })`).
3. In main.js `interact()` (target.kind === 'npc'), call `const r = pers.react('greeted', { now: performance.now() / 1000, hour, who: profile.id, name: profile.name })`
   and, when `r`, show it like Belinda's greeting in mall-staff.js: `ui.say(npc.body.root, r.line, 3.6, 2.3); audio.speak(...); npc.body.say?.(1 + r.line.length * 0.05);`
   and `npcs.local.set(npc.id, { anim: r.emote, until: now + 2.6 })`. The hour is `hourAt(net.serverNow() / 1000)` from npcs-day.js.
4. Bumps: `player.dynamic` (main.js) already lists the bodies you touch; call `react('bumped')` when one is hit. Runs past: player speed
   over the run threshold within 2 m of an NPC. Waves and dances: in `doEmote(e)`, react for the nearest NPC (`npcs.nearest`).
5. Keep the shared plans (where people are) in npcs.js / npcs-day.js; use `routineAt` to write new ones or to check them.
`node kit/personality/test.mjs` (49 checks: routines, determinism, cooldowns, gifts, mood memory, phone scripts, the demo page).

## phone/ - the phone item (ready, not in the game)
`phone.js`: a small phone overlay (a button bottom right, Contacts, Missed with a badge, the ring screen with Answer / Decline, the
call screen with lines and choice buttons; 44 px buttons, fits a phone). Two uses:
- **Far talk between players**: contacts are the players online now (`remotes.map` in main.js), each with how far away they are; a
  player within `hearRange` (25 m, voice.js's "people near you") shows "Close by: just talk" instead of a call button. A call rings the
  other player, who answers or declines; unanswered after 20 s it is a missed call. On the call the two share a text channel. Busy,
  declined, no answer and "went offline" are all handled.
- **Townsfolk call you**: `phone.ringFromNpc(personality, 'task' | 'smalltalk', { hour, day, name })` plays a script from
  kit/personality (`callScript`). Nobody calls while their routine has them asleep or away. Choosing a task's yes calls
  `onTask(task)` (for the game: `ctx.quests.set(task.id, { title, text })`). Missed townsperson calls can be called back.

The server needs four message types, as a feature module like the others (server.js loads `lib/<name>.js` with `register(api)`; add
`'phone'` to the list in `featureApiInit()`):
```js
// lib/phone.js (sketch: not written into the game, FakeHub in phone.js does the same in memory)
exports.register = api => {
  const calls = new Map(); // cid -> { a: sid, b: sid, live }
  const other = (c, sid) => api.players.get(c.a === sid ? c.b : c.a);
  api.on('call', (pl, m) => { const to = api.players.get(m.to); const cid = String(m.cid || '').slice(0, 64);
    if (!to) return api.tell(pl, { t: 'call-ans', cid, ok: false, why: 'gone' });
    if (Date.now() - (pl.lastRing || 0) < 3000) return; pl.lastRing = Date.now();          // rate limit
    calls.set(cid, { a: pl.sid, b: to.sid, live: false }); api.tell(to, { t: 'call', from: pl.sid, name: pl.name, cid }); });
  api.on('call-ans', (pl, m) => { const c = calls.get(m.cid); if (!c || c.b !== pl.sid) return; if (m.ok) c.live = true; else calls.delete(m.cid);
    const a = api.players.get(c.a); if (a) api.tell(a, { t: 'call-ans', cid: m.cid, ok: !!m.ok, why: api.cleanText(m.why, 12) }); });
  api.on('call-line', (pl, m) => { const c = calls.get(m.cid); if (!c || !c.live || (pl.sid !== c.a && pl.sid !== c.b)) return;
    const o = other(c, pl.sid), text = api.cleanText(m.text, 200); if (o && text) api.tell(o, { t: 'call-line', cid: m.cid, from: pl.sid, text }); });
  api.on('call-end', (pl, m) => { const c = calls.get(m.cid); if (!c || (pl.sid !== c.a && pl.sid !== c.b)) return; calls.delete(m.cid);
    const o = other(c, pl.sid); if (o) api.tell(o, { t: 'call-end', cid: m.cid, why: api.cleanText(m.why, 12) || 'hangup' }); });
  api.onLeave(pl => { for (const [cid, c] of calls) if (c.a === pl.sid || c.b === pl.sid) { calls.delete(cid); const o = other(c, pl.sid); if (o) api.tell(o, { t: 'call-end', cid, why: 'gone' }); } });
};
```
Voice on a call (not built): voice.js already sends binary frames that lib/voice.js routes by distance; a call would add "and to my call
peer, whatever the distance" there. That was not read in detail, so it is only a pointer.

To add it to Breneland-Next:
1. Copy `phone.js` into `public/js/` (and `personality.js` for townsfolk calls) and `lib/phone.js` (above) into the server; add `'phone'` to
   server.js's feature list.
2. In main.js after `net` and `remotes` exist:
   `const phone = new Phone({ transport: net, me: () => ({ sid: net.sid, name: profile.name }), contacts: () => [...remotes.map.values()].map(r => ({ sid: r.sid, name: r.name, color: r.color, dist: Math.hypot(r.ch.root.position.x - player.pos.x, r.ch.root.position.z - player.pos.z) })), onTask: t => ctx.quests.set(t.id, { title: t.title, text: t.text }), ring: on => on && audio.ui('chime') });`
   (`net.on(type, fn)` and `net.send(obj)` are the transport: main.js already uses both that way.)
3. Townsfolk calls: now and then (e.g. once per in-game hour, a shared-clock roll so it is not spammy) pick a key character whose
   routine has them available and call `phone.ringFromNpc(pers, 'task' | 'smalltalk', { hour, day, name: profile.name })`.
4. Make it an item if wanted: show `phone.button` only when the inventory has a phone (Kevin's Tool Crib could sell it).
5. While typing in the call box, set `input.typing = true` (as the chat box does) so WASD does not walk.
`node kit/phone/test.mjs` (27 checks: contacts, ring, answer, lines both ways, hang up, decline, missed and call back, a townsperson's
task call, nobody calls at night, the other player leaving mid-call, phone-sized).

## lipsync/ - mouths that move when skinned characters talk (ready, not in the game)
Why: see `LIPSYNC-FINDINGS.md`. In short, the code-built people and the toy bodies still move their mouths; the MPFB characters
(BakedCharacter: Belinda, Mina, Zoe, Asha) mostly do not, because an expression replaces their talk clip and they are given no lines.
`lipsync.js`: `new LipSync(root, opts)` finds mouth morphs (`jawOpen`, `mouthOpen`, `viseme_aa`, `open`, `o`...) and/or a jaw bone and
opens them on top of the character's own animation (max, never less; nothing piles up). Sources: `speakText(text)`, `speakSeconds(secs)`
(a fixed syllable rhythm, no sound needed) or `listen(analyserNode)` (loudness of a real sound). `update(dt)` once a frame AFTER the
character's own update. `adoptSay(body, lip)` makes the game's `body.say(secs)` calls drive it.

To add it to Breneland-Next:
1. Copy `lipsync.js` into `public/js/`.
2. In `mpfb-characters.js` (MpfbStaffBody): one `LipSync(ch.root, { morphs: ['open', 'o'], jaw: false })` per outfit, and `say()` calls
   `speakSeconds(secs)` as well as `this.h.say()` (the exact lines are in LIPSYNC-FINDINGS.md).
3. In `mall-staff.js`, the baked body's `update` wrapper calls `body.lips[body.outfit].update(dt)` after `body.update(...)`, and the
   greeting uses `say(0.8 + line.length * 0.05)` instead of `say(1.4)`.
4. Optional: give the four some `lines` (kit/personality has Belinda's) so the town's chatter reaches them too.
`node kit/lipsync/test.mjs` (23 checks on fake meshes with three's field names, a real WebAudio AnalyserNode in Chromium).
