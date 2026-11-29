---
project: breneland
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Breneland kit - first tours, townsfolk personalities, phone item, lip sync findings and fix
---
## Done
- kit/tours/breneland-tours.js: four tours on kit/tutorial (Welcome at start, Make your character, Around town, Settings and help), using the game's real ids from index.html, tutorial.js and creator-v2.js; hooks documented in the file and kit/README.md.
- kit/personality/personality.js: scripted (no AI) personalities: traits, routines by hour and weekday, weighted reaction lines with game pose names, cooldowns, mood memory, seeded random; Kevin, Belinda, Pat, Lou (hours from the game's code) and Joyce (hours inferred), plus a generic townsfolk template.
- kit/phone/phone.js: phone overlay for far talk between online players (ring, answer, decline, missed, call back, text call channel) over net.on / net.send, with an in-memory FakeHub; townsfolk calls with scripted tasks and small talk from kit/personality. README has the lib/phone.js server module (4 message types: call, call-ans, call-line, call-end).
- kit/LIPSYNC-FINDINGS.md: how mouths move for Human, skinned Human, PeakHuman, MallStaffBody and BakedCharacter (MPFB); the MPFB staff mostly do not talk (an expression replaces the talk clip, no lines given).
- kit/lipsync/lipsync.js: drop-in jaw bone / mouth morph driver from text, seconds or a WebAudio AnalyserNode, layered over the character's own animation.
- kit/tutorial/tutorial.js: a selector that matches nothing no longer throws (it stopped the tour loop).

## Tested
- node kit/tutorial/test.mjs: 17 passed.
- node kit/tours/test.mjs: 52 passed (fake game page with the game's ids and a stand-in creator).
- node kit/personality/test.mjs: 49 passed.
- node kit/phone/test.mjs: 27 passed (two players on one page through FakeHub, townsperson calls).
- node kit/lipsync/test.mjs: 23 passed (fake meshes, real AnalyserNode in headless Chromium).

## Not tested
- Nothing was run inside Breneland-Next: the game is only on Andrew's PC; the code was read from the Drive copy.
- The lib/phone.js server module is a sketch in the README, not run.
- Whether the MPFB exports carry the talk face clip and open / o morphs; whether bodies-skinned.js keeps the code-built face (not read).
- Joyce's hours (joyce-day.js not read); voice over a phone call (voice.js / lib/voice.js not read).

## Broken
- In the game (found by reading, not fixed there): Belinda's greeting calls say() then expression() in the same frame, so the MPFB Belinda's mouth does not talk; the MPFB staff have lines: [] so they never talk otherwise.

## Open
- Wire the pieces into Breneland-Next when Andrew says so (steps in kit/README.md). The game already has its own tutorial.js; the kit tours would replace its click-through.
- Andrew to check the inferred character details (Joyce's day, Kevin's Sunday) and the lines.

## Settings changed
- None.
