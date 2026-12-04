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
Phones are bought, not given (Andrew, 2026-11-29): from Dale's stand (`phone-shop/`, below) for fish. Without one the panel only says
where to buy one, nobody can ring you and townsfolk do not call. On a call your character holds the phone to the ear (no balloons).
`phone.js`: a small phone overlay (a button bottom right, Contacts, Missed with a badge, the ring screen with Answer / Decline, the
call screen with lines and choice buttons; 44 px buttons, fits a phone). Two uses:
- **Far talk between players**: contacts are the players online now (`remotes.map` in main.js), each with how far away they are; a
  player within `hearRange` (25 m, voice.js's "people near you") shows "Close by: just talk" instead of a call button. A call rings the
  other player, who answers or declines; unanswered after 20 s it is a missed call. On the call the two share a text channel. Busy,
  declined, no answer and "went offline" are all handled.
- **Townsfolk call you**: `phone.ringFromNpc(personality, 'task' | 'smalltalk', { hour, day, name })` plays a script from
  kit/personality (`callScript`). Nobody calls while their routine has them asleep or away. Choosing a task's yes calls
  `onTask(task)` (for the game: `ctx.quests.set(task.id, { title, text })`). Missed townsperson calls can be called back.

Owning and holding (all optional; none given = you have one, as before):
- `carriedPhone()` -> the colour id you carry or null; `ownsPhone()` -> bool (defaults to `!!carriedPhone()` when that is given).
  Without a phone: the panel shows "You do not have a phone yet." and `shopHint` (Dale's stand, his hours, 25 fish), dial and call
  back refuse, an incoming player call is answered `{ ok: false, why: 'nophone' }` (the caller reads "X has no phone yet") and
  `ringFromNpc` returns false. A contact with `phone: false` shows "No phone yet" and cannot be called.
- `onCallStart({ cid, peer, dir, npc, colour })` when your character should hold the phone up: as soon as you dial (it rings at your
  ear), when you answer, when a townsperson's call is answered. `onCallEnd({ cid, peer, why })` when it goes back in the pocket.
- `onRemoteCall(sid, on, colour)`: another player is (or stops being) on a call: draw their phone at their ear. The two on the call
  learn it from `call` / `call-ans` (both now carry `ph`, the carried colour); everyone else from the server's `call-state` broadcast.

The server needs four message types (plus a `call-state` broadcast), as a feature module like the others (server.js loads
`lib/<name>.js` with `register(api)`; add `'phone'` to the list in `featureApiInit()`):
```js
// lib/phone.js (sketch: not written into the game, FakeHub in phone.js does the same in memory)
exports.register = api => {
  const calls = new Map(); // cid -> { a: sid, b: sid, live }
  const other = (c, sid) => api.players.get(c.a === sid ? c.b : c.a);
  const ph = pl => (api.phones ? api.phones.carried(pl) : null);                         // lib/phone-shop.js (below): the colour carried, or null
  const state = (c, on) => { for (const o of api.players.values()) if (o.sid !== c.a && o.sid !== c.b) for (const s of [c.a, c.b]) { const p = api.players.get(s); api.tell(o, { t: 'call-state', sid: s, on, ph: on && p ? ph(p) : null }); } };
  api.on('call', (pl, m) => { const to = api.players.get(m.to); const cid = String(m.cid || '').slice(0, 64);
    if (!to) return api.tell(pl, { t: 'call-ans', cid, ok: false, why: 'gone' });
    if (api.phones && !ph(pl)) return api.tell(pl, { t: 'call-ans', cid, ok: false, why: 'nophone' });  // no calling without a phone
    if (api.phones && !ph(to)) return api.tell(pl, { t: 'call-ans', cid, ok: false, why: 'nophone' });  // nor to someone without one
    if (Date.now() - (pl.lastRing || 0) < 3000) return; pl.lastRing = Date.now();          // rate limit
    calls.set(cid, { a: pl.sid, b: to.sid, live: false }); api.tell(to, { t: 'call', from: pl.sid, name: pl.name, cid, ph: ph(pl) }); });
  api.on('call-ans', (pl, m) => { const c = calls.get(m.cid); if (!c || c.b !== pl.sid) return; if (m.ok) c.live = true; else calls.delete(m.cid);
    const a = api.players.get(c.a); if (a) api.tell(a, { t: 'call-ans', cid: m.cid, ok: !!m.ok, why: api.cleanText(m.why, 12), ph: m.ok ? ph(pl) : null });
    if (m.ok) state(c, true); });
  api.on('call-line', (pl, m) => { const c = calls.get(m.cid); if (!c || !c.live || (pl.sid !== c.a && pl.sid !== c.b)) return;
    const o = other(c, pl.sid), text = api.cleanText(m.text, 200); if (o && text) api.tell(o, { t: 'call-line', cid: m.cid, from: pl.sid, text }); });
  api.on('call-end', (pl, m) => { const c = calls.get(m.cid); if (!c || (pl.sid !== c.a && pl.sid !== c.b)) return; calls.delete(m.cid);
    const o = other(c, pl.sid); if (o) api.tell(o, { t: 'call-end', cid: m.cid, why: api.cleanText(m.why, 12) || 'hangup' }); if (c.live) state(c, false); });
  api.onLeave(pl => { for (const [cid, c] of calls) if (c.a === pl.sid || c.b === pl.sid) { calls.delete(cid); const o = other(c, pl.sid); if (o) api.tell(o, { t: 'call-end', cid, why: 'gone' }); if (c.live) state(c, false); } });
};
```
Voice on a call (not built): voice.js already sends binary frames that lib/voice.js routes by distance; a call would add "and to my call
peer, whatever the distance" there. That was not read in detail, so it is only a pointer.

To add it to Breneland-Next:
1. Copy `phone.js` into `public/js/` (and `personality.js` for townsfolk calls) and `lib/phone.js` (above) into the server; add `'phone'` to
   server.js's feature list.
2. In main.js after `net` and `remotes` exist:
   `const phone = new Phone({ transport: net, me: () => ({ sid: net.sid, name: profile.name }), contacts: () => [...remotes.map.values()].map(r => ({ sid: r.sid, name: r.name, color: r.color, phone: !!r.ext?.phone, dist: Math.hypot(r.ch.root.position.x - player.pos.x, r.ch.root.position.z - player.pos.z) })), onTask: t => ctx.quests.set(t.id, { title: t.title, text: t.text }), ring: on => on && audio.ui('chime'), carriedPhone: () => phoneShop.state.carry, onCallStart: () => holdPhone(player.ch, phoneShop.state.carry, true), onCallEnd: () => holdPhone(player.ch, null, false), onRemoteCall: (sid, on, ph) => { const r = remotes.map.get(sid); if (r) holdPhone(r.ch, ph, on); } });`
   (`net.on(type, fn)` and `net.send(obj)` are the transport: main.js already uses both that way. `phoneShop` and `holdPhone` are in
   the phone-shop steps below; `r.ext.phone` is the carried colour the server publishes.)
3. Townsfolk calls: now and then (e.g. once per in-game hour, a shared-clock roll so it is not spammy) pick a key character whose
   routine has them available and call `phone.ringFromNpc(pers, 'task' | 'smalltalk', { hour, day, name: profile.name })`.
4. Phones are sold by Dale (`phone-shop/` below). Keep `phone.button` on screen even without one: its panel says where to buy one.
5. While typing in the call box, set `input.typing = true` (as the chat box does) so WASD does not walk.
`node kit/phone/test.mjs` (38 checks: contacts, ring, answer, lines both ways, hang up, decline, missed and call back, a townsperson's
task call, nobody calls at night, the other player leaving mid-call, phone-sized; and the phone at the ear for caller, callee and a
bystander, back in the pocket on hang up, no phone: where to buy one, no calls either way, no townsfolk calls).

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

## phone-shop/ - Dale's Phones, the pop-up phone stand (ready, not in the game)
Why and how it fits the game: `phone-shop/FINDINGS.md` (fish, the buy pattern, prices, the corners, the look, the pose system).
- **Dale** ("Dialtone Dale"), a kit/personality townsperson (`vendor.js` `DALE`): cheerful, chatty, loves a colour chat. Routine: sets
  up 9:30, sells 10 am to 7 pm (Sunday 11:30 to 5), packs up, supper at Summit Slice, home. `SHOP_LINES`: greeting, pitch, colour talk
  for every colour, sold, cannot afford, already owns that colour, carry, closing time, closed, bye. `standStateAt(hour, day)` ->
  `open | setting-up | packing | closed` (pure, from his routine), `opensAt()` for "Back at 10 am".
- **The corner**: Breneland Rd and Summit Rd, the south-east grass (`STAND = { x: -97.4, z: -116.4, yaw: -3 PI / 4 }`), its front to
  the junction where you arrive in town: everyone walking up from home passes it, the bus stop is across Breneland Rd, the post office
  and the Tool Crib across Summit Rd. Not rare: open every day.
- **Price: 25 fish** for any colour (clothes are 3 to 8, Carol's wreath 10, lib/clothing.js caps at 50; a phone unlocks a feature,
  so about three outfits or a good evening of fishing). Owning several colours is fine; you pick which one you carry.
- **The stand** (`makeStand(THREE, { mat: { toon, glow } })`): a folding table with a striped cloth, a two-step riser with a phone in
  every colour, a striped awning on four poles with a scalloped valance, a "PHONES by Dale - 25 fish" sign, a cash box, a stool.
  `userData.setOpen(false, 'Closed. Back at 10 am')` folds the awning, packs the phones under a tarp and changes the sign.
- **The phone** (`phone-model.js`): `makePhone(THREE, colour, { mat })` a rounded slab with a bevel, an inset screen (`setLit(true)`
  on a call), a camera bump with two lenses, a side button; 160 x 80 x 13 mm, chunkier than real for the game's big heads. `COLOURS`:
  red, orange, yellow, green, teal, blue, indigo, violet, pink, charcoal. `attachPhone(THREE, human, phone)` puts it in `human.handR`
  (or a Mixamo `RightHand` bone). `applyPhonePose(p, k)` blends the "phone to the ear" arm onto a bodies-poses.js Pose:
  `rsw 2.1, rab 0.55, rel 1.65, rtw -0.5`, grip 0.62, the head tipped toward it (next to the game's own whisper pose).
- **The buy overlay** (`new PhoneShop({ wallet, inventory, hour, day, name })`, `.open()`): Dale's line on top, a tile per colour with
  the price in fish (or Owned, Carrying), Buy / Carry this one, your fish in the header, 44 px buttons, fits a 390 px phone. Order of
  checks: closed, already owned, too few fish, then the wallet's own answer (the server's).
  - `wallet = { balance(), spend(amount, reason) -> Promise<bool> }`, `inventory = { has(itemId), give(itemId), carried?(), carry?(itemId) }`,
    item ids `phone-<colour>`.

The server side, `lib/phone-shop.js` (sketch, not written into the game; it is the clothing store's buy, smaller):
```js
// lib/phone-shop.js: phone-buy { colour } / phone-carry { colour }; record.phones = { v: 1, owned: { colour: at }, carry }
const PRICE = 25, COLOURS = new Set(['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'indigo', 'violet', 'pink', 'charcoal']);
const STAND = { x: -97.4, z: -116.4, reach: 6 };   // keep in step with kit vendor.js STAND (a little slack: positions lag)
exports.register = api => {
  const st = pl => { const r = api.record(pl); if (!r) return null; if (!r.phones || r.phones.v !== 1) r.phones = { v: 1, owned: {}, carry: null }; return r.phones; };
  const tellMine = (pl, s) => api.tell(pl, { t: 'phones', owned: Object.keys(s ? s.owned : {}), carry: s ? s.carry : null });
  const publish = (pl, s) => api.setExt(pl, { phone: s && s.carry || null });   // everyone sees which phone you carry (r.ext.phone)
  api.phones = { carried: pl => { const s = st(pl); return s && s.carry; } };
  api.onJoin(pl => { const s = st(pl); tellMine(pl, s); publish(pl, s); });
  api.on('phone-buy', (pl, m) => {
    const reply = (ok, why, x = {}) => api.tell(pl, { t: 'phone-buy', ok, why, colour: m && m.colour, ...x });
    const s = st(pl); if (!s) return reply(false, 'guest');
    if (Date.now() - (pl._phAt || 0) < 700) return reply(false, 'soon'); pl._phAt = Date.now();
    if (!m || !COLOURS.has(m.colour)) return reply(false, 'bad');
    if (s.owned[m.colour]) return reply(false, 'owned');
    if (Math.hypot(pl.x - STAND.x, pl.z - STAND.z) > STAND.reach) return reply(false, 'far');
    if (!standOpenNow()) return reply(false, 'closed');                  // Eastern hours like lib/clothing.js shopOpen(): 10 to 19, Sun 11.5 to 17
    const have = api.fish.count(pl), left = api.fish.spend(pl, PRICE, 'phone:' + m.colour);
    if (left === false) return reply(false, 'fish', { fish: have, need: PRICE });
    s.owned[m.colour] = Date.now(); if (!s.carry) s.carry = m.colour;
    api.save(); publish(pl, s); reply(true, null, { fish: left, owned: Object.keys(s.owned), carry: s.carry });
  });
  api.on('phone-carry', (pl, m) => { const s = st(pl); if (!s || !m || !s.owned[m.colour]) return; s.carry = m.colour; api.save(); publish(pl, s); tellMine(pl, s); });
};
```

To add it to Breneland-Next:
1. Copy `phone-shop/phone-model.js` and `phone-shop/vendor.js` (and `personality/personality.js`) into `public/js/`; in vendor.js change
   the import to `'./personality.js'`. Put `lib/phone-shop.js` (above) on the server and add `'phone-shop'` to server.js's feature list
   before `'phone'` (lib/phone.js reads `api.phones`). Write `standOpenNow()` from vendor.js's hours (or load vendor.js the way
   lib/clothing.js loads clothing-catalog.js, as a data: URL; vendor.js imports personality.js, so that needs both).
2. `codes.js`: append `'phone'` to `HELD_CODES` (it becomes 8; append only). `human.js` `setHeld`: `else if (kind === 'phone') g = makePhone(THREE, opts.color || 'blue', { mat: { toon, glow } });`
   and remotes read the colour from `ext.phone` (as the lure from `ext.bait`).
3. `bodies-poses.js` `computePose`, last line: `if (h.onPhone && !PHONE_SKIP_POSES.has(name)) applyPhonePose(p, h.onPhone);`
   (h.onPhone: 0..1, eased in and out by the game). This is the one hook the pose system lacks (see "What is missing").
4. A feature module `phone-shop.js` in public/js (the clothing store's shape): `state = { owned: [], carry: null }` from the
   `phones` / `phone-buy` messages; the stand: `const stand = makeStand(THREE, { mat: { toon, glow } }); stand.position.set(STAND.x, groundHeight(STAND.x, STAND.z), STAND.z); stand.rotation.y = STAND.yaw;`
   plus a box collider round the table (1.9 x 1.0 m in the stand's frame); `update()` calls `stand.userData.setOpen(...)` from
   `standStateAt(hourEastern, dayEastern)`; Dale himself is an NPC placed at `standToWorld(...STAND.local.vendor)` while his routine says
   `phone stand` (npcs.addCustom, as mall-staff.js adds Belinda), with `new Personality(DALE)` for his reactions.
5. Its `target(px, pz)`: within `STAND.reach` of `standToWorld(...STAND.local.customer)` and open: `{ hint: "E Dale's Phones", prio: 7, run: () => shop.open() }`.
   The overlay: `const shop = new PhoneShop({ wallet, inventory, hour: () => hourEastern(), day: () => dayEastern(), name: () => profile.name, onLine: l => ui.say(dale.body.root, l, 3.6, 2.3) })`
   (Dale's line over Dale's head, like Belinda's greeting; never from the phone) with
   `wallet = { balance: () => ctx.currency.fish, spend: (n, why) => new Promise(res => { const off = net.on('phone-buy', m => { off(); if (m.ok) { state.owned = m.owned; state.carry = m.carry; } else if (m.why === 'far' || m.why === 'closed') ui.toast(...); res(!!m.ok); }); net.send({ t: 'phone-buy', colour: why.slice(6) }); }) }`
   and `inventory = { has: id => state.owned.includes(id.slice(6)), give: () => {}, carried: () => state.carry && 'phone-' + state.carry, carry: id => net.send({ t: 'phone-carry', colour: id.slice(6) }) }`
   (`give` has nothing to do: the server's reply already filled `state.owned`).
6. Wire the phone (kit/phone step 2 above): `carriedPhone: () => state.carry`, and `holdPhone(ch, colour, on)`: `ch.setHeld(on ? 'phone' : null, { color: colour }); ch.onPhone = on ? 1 : 0;`
   (or keep a separate model: `attachPhone(THREE, ch, makePhone(THREE, colour, { mat: { toon, glow } }))` and remove it on end).
   For the network: while on a call send the held code `'phone'` (main.js already sends the held item with every position update).
7. layout.js: `{ name: "Dale's Phones", x: -97.4, z: -116.4, r: 3.5 }` in REGIONS before "Maple Row", and `{ x: -97.4, z: -116.4, r: 3 }` in CLEARINGS.
8. Look at the corner in the game before shipping: whether a street lamp stands there, and how the phone sits in the real hand.

What is missing in the game for this (exactly):
- **A pose overlay hook.** `computePose` has only the rod's `carryRod` and the lantern's arm swap after the pose; nothing generic. The
  one line in step 3 adds it. Without it the pose can still be forced by a new pose name `'phone'` in POSES (idle legs + the phone arm),
  but then walking would drop it.
- **Near-camera IK.** human.js moves hands by IK near the camera (whisper puts the palm by the mouth in the head's frame).
  `applyPhonePose` turns the arm's IK weight off, so the angles rule; `PHONE_IK` is a head-frame target guessed from whisper's (the units
  in bodies-ik.js were not read), off unless the game opts in.
- **The held code**: `'phone'` is not in `HELD_CODES` and `setHeld` does not know it (step 2). The colour needs `ext.phone`.
- **The toy bodies** (PeakHuman, peak-body.js) and the skinned bodies (bodies-skinned.js) were not read: whether they copy the driver
  Human's arm angles every frame is not checked (lipsync's findings say PeakHuman hides the driver Human and draws its own body).
- The hold offsets (`HOLD`) are a first guess for the anchor's axes; the arm numbers were checked on a stand-in that turns its joints
  as human.js `applyArm` does (the hand lands about 5 cm from the ear), not on the real body.

`node kit/phone-shop/test.mjs` (67 checks: colours, the model's size and parts, the injected toon factory, the lit screen, the hold on a
Human anchor and a Mixamo bone, the pose overlay (blend, mirror, other arm untouched), Dale's poses and lines, his hours, the stand's
place and its open / closed states, buying (closed, packing, too few fish, bought, owned, a second colour, carry, the server says no),
then the demo page: the overlay, buying in the browser, Closed at night, the phone at the ear, phone-sized, no page errors). It needs
three.js r181: it uses `node_modules/three` if there, else downloads the two build files once into the OS temp folder
(`three-cache.mjs`; `THREE_DIR` overrides).

## flatstyle/ - flat style 3D people (prototype, not in the game)
`flatstyle.js`: `makePerson(THREE, spec)` builds stylised people from smooth shapes in the soft flat vector look of Andrew's
reference picture (toon ramp, flat face marks, no textures). `index.html` is a self-contained viewer with the three people from
the picture (only three.js from the CDN). `node kit/flatstyle/test.mjs` checks it headlessly. See `flatstyle/README.md`.
