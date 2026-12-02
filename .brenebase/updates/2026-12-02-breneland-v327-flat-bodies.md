---
project: breneland
by: Claude (cloud session, from the Breneland master's report)
date: 2026-12-02
branch: main (Breneland-Next, on Andrew's PC)
title: v327 flat bodies live for players and new NPCs; toy body retired
---
## Done
- v327 live on breneland.fly.dev: flat bodies (kit/flatbody rounds 13 and 14, arms and skin fix) for players and new NPCs.
- Toy (peak) body retired on Andrew's word: a toy look moves to flat on the client and in the server's cleanProfile via peakToFlat(); old keys kept. Classic players left alone. The creator makes flat only.
- Townsfolk stay classic: all 49 table ids are on the legacy list.
- Flat hood is a cowl over the head, face in shadow.
- Phone sits at the flat head's ear (was 0.4 m off at the hidden driver's head).
- Flat outline shells off by default (the game's ink pass draws the lines); ?flatshell=1 turns them on.
## Tested
- On main before deploy: flat-bodies-test 36/36 (new), smoke 7/7, kit-phone-test 48/48.
- On the branch: bodies-net 7/7, iphone-old-world 28/28, creator-v2 109/109, peak-body 45/45, peak-offer 48/48, mall-staff 42/42, hud-test 142/142 (run alone).
- clothing-store-test 61/64: the same three failures already open on main.
- Live data compared the same after the deploy.
- iPhone old world, two laps: flat 621 MB, classic 641 MB (one run each).
## Not tested
- A real phone, a game pad, Peak Threads try-on, the bus, table games and D&D night by hand.
## Broken
- Peak Threads clothes (wHat..wAcc) are not drawn on flat bodies, so bought clothes don't show (kept in the look; fix being built).
- The Spa's toy-face options do nothing on a flat body.
## Open
- Toy-to-flat move is approximate (a hoodie becomes an open cardigan).
- Flat heads and builds are smaller and slimmer than classic townsfolk.
- A walking arm swings a little wide.
- About 115 draw calls per near flat body (toy 9, classic 15). The parked skinned rebuild (kit/flatbody/wip-skinned) measured 66 draw calls for 30 people and is the path for townsfolk later.
## Settings changed
- Way back: ?flat=0 in the browser, BRENELAND_FLAT=0 on the server.
