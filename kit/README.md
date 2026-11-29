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
