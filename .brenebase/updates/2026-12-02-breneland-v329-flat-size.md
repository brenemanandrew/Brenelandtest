---
project: breneland
by: Claude (cloud session, from the Breneland master's report)
date: 2026-12-02
branch: main (Breneland-Next, on Andrew's PC)
title: v329 flat bodies resized to townsfolk height, walk and run arms fixed
---
## Done
- v329 live: flat bodies resized (FLAT_SIZE in flat-look.js via S.headScale in flatstyle.js; heads scale more than bodies). Adults 1.85 to 1.88 m (classic 1.83), heads 0.61 to 0.62 m wide (classic 0.63), kid 1.32 m (classic 1.29). Phone ear distance scales with the head.
- Walk and run arms: the body keeps the driver's whole arm motion and only corrects the difference between the driver's resting lean and the flat body's own. A bent running forearm keeps its line, so hands no longer fold onto the hips.
## Fixed
- v327 open item: flat heads and builds smaller and slimmer than classic townsfolk.
- Arms locked at angles in the walk and run (from v328's fixed angle plus SWING_OUT).
## Tested
- On main: flat-size-test 12/12 (new), flat-bodies-test 36/36, smoke 7/7.
- On the branch: store-test 42/42, kit-phone 48/48, flat-wear 14/14, iphone-old-world 28/28, creator-v2 109/109, bodies-net 7/7.
- Live data compared the same after the deploy.
## Not tested
- At the new size: walking through doorways, the bus, the swing, table games, the Spa, held things in pictures.
## Broken
## Open
## Settings changed
- ?flatsize=old shows the earlier size; ?flatgait=old shows the earlier arms.
