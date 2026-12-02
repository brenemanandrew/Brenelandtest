---
project: breneland
by: Claude (cloud session, from the Breneland master's report)
date: 2026-12-02
branch: main (Breneland-Next, on Andrew's PC)
title: v328 Peak Threads clothes on flat bodies, flat Spa page
---
## Done
- v328 live: all 48 Peak Threads catalogue pieces (38 for sale, 10 deco) draw on flat bodies in the flat style (flatWear in flat-look.js, builders in flatstyle.js). They travel in the existing wHat..wAcc keys, so other players see them. Try-on and the mirror work.
- The Spa has its own page for flat bodies (SPA_FLAT_KEYS): face, mood, cheeks, skin, hair and beard.
- Walking arm swing narrowed (SWING_OUT 0.5).
- Changed files copied to Drive.
## Fixed
- v327 gap: Peak Threads clothes not drawn on flat bodies.
- v327 gap: the Spa's toy-face options did nothing on a flat body.
- v327 open item: walking arm swung a little wide.
## Tested
- On main before deploy: flat-wear-test 14/14 (new), flat-bodies-test 36/36, smoke 7/7.
- On the branch: kit-phone 48/48, peak-offer 48/48, stores-v2 31/31, clothing-store 61/64 (the same three old failures).
- Live data compared the same after the deploy.
- Draw calls: bare flat body 99 meshes; single pieces add 0 to 14; a five-piece outfit adds 16.
## Not tested
- A real phone, a game pad, walking up to the stands by touch, night lighting, the Spa by touch.
## Broken
## Open
- Shoes barely read at normal distance.
- The hoodie's hood only shows from behind.
- The sundress is a plain blouse and skirt.
## Settings changed
