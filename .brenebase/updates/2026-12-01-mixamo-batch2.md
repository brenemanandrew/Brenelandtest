---
project: breneland
by: Claude (cloud session)
date: 2026-12-01
branch: claude/multi-agent-work-router-w9jzlg
title: Mixamo batch 2 script for Breneland actions
---
## Done
- kit/mixamo/mixamo-breneland-2.js: a second Mixamo console script for the game's actions (codes.js ANIM_CODES): fishing pull, throw and frisbee, catching, bowling, swinging, pushing, ladder and wall climbing, hanging, vaulting a fence, swimming and treading water, ballet, waltz, hip hop, lying down, plus the batch 1 clips that did not come through (walk, jog, jump, wave, laugh, point, cheer, clap).
- Swims and climbs are exported in place.
## Tested
- Syntax check only (node --check).
## Not tested
- Not run on mixamo.com yet. Some names may not exist on Mixamo; the script then takes the closest match and logs it as "(as ...)".
## Broken
## Open
- Andrew runs it, drops the FBX in the Drive Mixamo folder, then the clips get converted into kit/flatstyle/anims.
## Settings changed
