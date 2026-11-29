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
