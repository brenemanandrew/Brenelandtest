# Phone shop: how Breneland does fish, buying, stalls and street corners

Read from the read-only Drive copy of Breneland-Next on 2026-11-29 (client folder `public/js`, server folder `lib`). Nothing was run
in the game. Files read in full: `hud-currency.js`, `inventory.js`, `wardrobe.js`, `peak-offer.js`, `clothing-store.js`,
`clothing-catalog.js`, `lib/clothing.js`, `lib/fishing.js`, `fish-gear.js`, `codes.js`, `toon.js`, `layout.js`, `world-town.js`.
Searched (grep, not read end to end): `human.js` (bodyDims, setHeld, the hand anchors), `bodies-poses.js` (POSE_KEYS, whisper, drink,
computePose, carryRod). From file headers or search snippets only: `lib/wreaths.js`, `lib/rewards.js`, `lib/store.js`.
Not read: `game-store.js`, `buddy-carol.js` (the wreath booth's client), `areas.js`, `road-net.js`, `peak-body.js` (the toy bodies),
`bodies-skinned.js`, `bodies-ik.js`, `net.js`, `main.js`, `server.js`.

## Fish: earned, stored, shown, spent
- **Stored on the server**, per account, in `record.fishing.fish` (`lib/fishing.js`). Guests keep theirs in memory for the session.
- **Earned**: a catch is one fish (`catch` message, at most one every 4 s and 25 a minute; three a catch on Kevin's boat, half as
  often). Every 10th fish also gives a dog treat. Little jobs pay one fish each through `api.fish.grant` (`lib/rewards.js`: scouts 2 a
  day, Joyce's garden 6, oysters 40, the water tower 1, the maze...).
- **Spent**: `api.fish.spend(pl, n, why)` in `lib/fishing.js` returns `false` and takes nothing when you have too few, else what is
  left; it saves, publishes `ext.fish` and sends the client a fresh `{ t: 'inv', fish, ... }`. Used by Peak Threads (`lib/clothing.js`
  `cl-buy`) and Mama Carol's wreaths (`lib/wreaths.js` `wreath-buy`). `api.fish.count(pl)` reads the balance.
- **Shown**: `hud-currency.js` `createCurrency(ctx)` makes the `#currency` pills `.cur[data-id="fish"]` and `.cur[data-id="treat"]`;
  `fishing.js` feeds it (`ctx.currency.set(fish, treats, toTreat)`), and `ctx.currency.fish` reads the shown count. Coins were removed
  (2026-11-09): fish are the one currency.

## How a purchase really works (the pattern to copy)
Peak Threads (`clothing-store.js` + `lib/clothing.js`) and Carol's wreaths (`lib/wreaths.js`) do it the same way:
1. The client checks the cheap things for a friendly message (already owned, a guest) and sends one message: `{ t: 'cl-buy', id }`.
2. The server checks everything again and decides: an account (`guest`), the id is real and priced (`bad`, price 1..50), on sale
   (`stock`), not owned (`owned`), standing at the shop (`far`, a box round it; `CLOTHING_ANYWHERE=1` off Fly skips it), open hours
   in US Eastern time (`closed`; Peak Threads 11 am to 7:30 pm, Carol 3:45 to 8 pm), not too fast (`soon`, 700 ms), then
   `api.fish.spend` (`fish`, with `fish` and `need` in the reply).
3. It records the item (`record.clothing.owned[id] = time`), saves, and replies `{ t: 'cl-buy', ok, id, fish, owned, worn, look }`;
   the client toasts "Yours! ... N fish left." or the reason ("You need N fish for that. You have M.").
4. On join the server sends the owned list (`{ t: 'cl', owned, worn, ... }`); the client keeps it in the feature's `state.owned`.

So the kit's `wallet.spend()` and `inventory.give()` are one server round trip in the game: `spend` sends `phone-buy` and resolves
true on `ok`; `give` records the reply's owned list locally. The server is the only judge (README has the `lib/phone-shop.js` sketch).

## Owned items and the inventory
- `inventory.js` (`ctx.inventory`): one `ITEMS` table (today `rod` and `treat`), counts fed from the server's `inv` message through
  `setAll(map, arms)`, the cross pad's four arms, the pockets panel, `equip(id)` which calls `ctx.player.setHeld(id)`.
  `setAll` sets every ITEMS id to `map[id] || 0`, so an item the `inv` message does not carry would be zeroed. Phones should therefore
  live in their own feature state (as Peak Threads keeps `state.owned`), not in ITEMS, unless `lib/fishing.js` `invMsg` sends them.
- `wardrobe.js`: owned clothes are listed from the clothing store feature's `state.owned`; wearing sends `cl-wear` and the server
  refuses pieces you do not own. The same shape fits "which phone you carry": `phone-carry { colour }`, server-checked.
- What is in the hand travels to everyone as a small code: `codes.js` `HELD_CODES = [null, 'rod', 'treat', 'fish', 'rod-bamboo',
  'rod-spinner', 'rod-lucky', 'gamebox']` (sent as `h`, the server keeps 0..15, append only). A rod's lure rides in `ext.bait`
  (`api.setExt`). A phone fits the same way: append `'phone'` (code 8) and put the colour in `ext.phone`.

## Shopkeepers and stalls in the game
- **Peak Threads** (`clothing-store.js`): displays with canvas price tags (a fish icon and the number), walk up and press E
  (`target()` returns `{ hint: 'E Red Flannel (6 fish)', prio: 7, run }`), a card with Try on / Buy, only while open
  (`peakOpenAt(serverNow)` from `mall-staff-day.js`). Belinda greets you at the door (`mall-staff.js`).
- **Mama Carol's wreath booth** (`lib/wreaths.js`, `buddy-carol.js`, `layout.js BOOTH`): two pop-up canopies in Strickler Park, open
  3:45 to 8 pm Eastern, a wreath on a tripod for 10 fish, bought while standing within `BOOTH.reach` (2.6 m). This is the closest thing
  to Dale's stand: a temporary stall with hours, a reach and a server check.
- **The Fish Shack** (`fish-gear.js`): Mabel lends poles and baits; all gear is free there.
- **Kevin** hands out the first rod (`rod` message, within 30 m of the pier's end).

## Prices to match
| Thing | Price | Where |
|---|---|---|
| Hats, glasses, scarves | 3 to 6 fish | clothing-catalog.js |
| Tops, bottoms, shoes | 4 to 8 fish | clothing-catalog.js |
| A wreath on Breneland's door | 10 fish | lib/wreaths.js |
| Clothing price cap | 50 fish | lib/clothing.js PRICE_MAX |
| **A phone (chosen)** | **25 fish** | kit/phone-shop/vendor.js PRICE |

Why 25: a phone unlocks a feature (far calls, townsfolk calling you), so more than any single piece of clothing and more than the
wreath, about three outfits' worth; one fish a catch means a solid evening at the pier, so a new player can get one on day one.
All colours cost the same, so collecting more is a choice, not a penalty.

## Street corners and pop-up spots
From `layout.js` (ROADS, CROSSINGS, STREET, BUS_STOP, MAIL_OFFICE, TOOL_CRIB, SUMMIT_SQUARE, STRIP_MALL, REGIONS, CLEARINGS) and
`world-town.js` (house rows, street signs, lamps):
- Roads: Breneland Rd (9 m) along z -48.5 then curving up to x -107.5 and north to Summit Rd; Summit Rd (9 m) along z -126.5; Maple Ave
  (8 m) along x -20 between them. Every road has a 3 m sidewalk (kerb included) both sides; side roads meet in T junctions with zebras.
- T junctions: Maple Ave / Breneland Rd (-20, -48.5), Maple Ave / Summit Rd (-20, -126.5), **Breneland Rd / Summit Rd (-107.5, -126.5)**.
  Street signs at (-25.2, -55.2), (-25.2, -119.8) and (-114.4, -119.8).
- The Breneland Rd / Summit Rd T is where you arrive in town: the bus stop's bay and plaza on Breneland Rd's west side (x -128..-110,
  z -117..-79), the post office (-109.5, -142) at the head of the T and Kevin's Tool Crib (-93, -146.5) beside it, Summit Square and the
  shops a little west. Its south-east corner is open grass: Breneland Rd's east sidewalk ends at x -100, Summit Rd's south sidewalk at
  z -119, and the first Maple Row house (world-town.js row at x -88, z about -107, 10 to 13 m wide) is no closer than x -94.5.
- **Chosen**: `STAND = { x: -97.4, z: -116.4, yaw: -3 PI / 4 }` (its front to the junction), customer spot 1.3 m in front of it,
  region "Maple Row" (add "Dale's Phones" before it in REGIONS, and a CLEARINGS circle of r 3 so no grass or tree grows through it).
- Not checked: whether `addLamps` (a lamp every 34 m on alternating sides) put a lamp in this corner, and the ground height there.

## The game's look and scale (for the models)
- `toon.js`: `toon(color, opts)` returns a shared, cached `MeshToonMaterial` with a 3-step gradient (`GRADIENT_3` 0.38 / 0.72 / 1.0);
  `glow(color)` a basic bright material. Outlines are a screen-space ink pass (depth and normals), so models need no outline meshes.
  The kit's models take `{ toon, glow }` injected and fall back to the same kind of material.
- `human.js` `bodyDims`: legs 0.455 to 0.61 m (x1.1 with natural proportions), torso top 0.43 to 0.51, upper arm and forearm about
  0.19 m (x1.07), neck 0.115 to 0.13, a big Mii-like head (radius from `HEAD_SHAPES`, not read). People are about 1.5 to 1.7 m.
  Held things hang from `handR` / `handL`, an anchor "in the hollow the closed hand makes on its palm side"; `setHeld(kind)` builds
  the rod, treat, fish or game box there and sets `userData.grip`.

## The pose system
- `bodies-poses.js` `POSE_KEYS`: per arm `sw` (swing forward), `ab` (out to the side), `az` (swing plane), `el` (elbow), `tw` (twist),
  `ca` (carrying angle), `grip`, `point`, `palm`, `ik` (IK weight); head `hrx hry hrz`; and the rest of the body.
- Closest existing poses: `whisper` (rsw 2.0, rab 0.42, rel 1.5, rtw -0.6: the hand cupped beside the mouth, plus an IK target in the
  head's frame near the camera) and `drink` (a can to the mouth). The phone pose is next to whisper, a little further back and out.
- `computePose(h, name, c, p)` runs the pose, then one held-thing rule (`carryRod` when `h.held === 'rod'`, or swapping arms for a
  lantern). There is no general "overlay" hook: the phone needs one line at the end of computePose (README, "What is missing").
