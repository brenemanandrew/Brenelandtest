---
project: breneland
by: Claude (cloud session)
date: 2026-11-30
branch: claude/multi-agent-work-router-w9jzlg
title: Flat style 3D people prototype (kit/flatstyle)
---
## Done
- kit/flatstyle/flatstyle.js: makePerson(THREE, spec) builds stylised 3D people from smooth shapes in the soft flat vector look of Andrew's reference picture (toon ramp, flat colours, flat face marks, glasses, pearls, curly, swept, bob and long hair, blazer, cardigan, blouse, sleeveless top, shirt, trousers, skirt, raised hand pose, idle breathing and sway).
- kit/flatstyle/index.html: self-contained viewer (only three.js 0.170 from the CDN) with the three people from the picture, cream room with arched windows, table with cup and salad bowl, OrbitControls, buttons for all three, each alone, and a turntable.
- Screenshots shot-front.png and shot-angle.png, plus README with a direction for restyling Breneland's code-built people.

## Tested
- node kit/flatstyle/test.mjs: 24 passed, 0 failed (no page errors, canvas draws all three, each button shows the right person, turntable moves, fits a 390x844 phone viewport, inline copy matches flatstyle.js, no em dashes).
- Screenshots and test ran with three.js served from a local npm copy (THREE_DIR), headless Chromium with SwiftShader.

## Not tested
- Loading three.js from the real CDN in a browser (CDN answered from this sandbox with curl, but the headless runs used the local copy).
- A real phone or touch input.
- Anything inside Breneland-Next (not wired in, game code not seen).

## Broken

## Open
- Looks: bodies simpler and stiffer than the drawing (tube arms, mitten hands), heads a bit small, Mia's ruffled neckline is a plain V.
- To use in the game: skin weights per ring on the game's skeleton, merge meshes per material for crowds.

## Settings changed
- None.
