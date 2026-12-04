---
project: breneland
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Tutorial engine for Breneland (kit/tutorial)
---
## Done
- kit/tutorial/tutorial.js: guided tours for the game. Spotlight and card, Back / Next / Skip, steps that wait for the player to do something and move on by themselves, targets on screen or in the 3D world, "Don't show this at start" kept in localStorage, Help list to replay any lesson, Enter / Escape keys.
- kit/tutorial/demo.html and test.mjs; kit/README.md with the steps to add it to Breneland-Next.
- CLAUDE.md: kit/ folder, and Andrew's rule that Breneland never talks to Brenai or VaM.

## Tested
- test.mjs in headless Chromium: 17/17 (start card, world-point spotlight, waiting step, auto-advance, card placement, setting kept after reload, Help, Escape, phone-sized screen, no page errors).

## Not tested
- Inside Breneland-Next (not in any repo this session can reach).

## Broken

## Open
- Write Breneland's own lessons once the game's code is reachable (dressing room, walk-in, outfit, voice).
- Andrew asked to check that NPC mouths still move when they talk after the model changes; needs Breneland-Next.
- Ideas waiting on Andrew: a phone item (far talk between players, townsfolk calling with a task or small talk), scripted personalities and reactions for key characters (not AI).

## Settings changed
