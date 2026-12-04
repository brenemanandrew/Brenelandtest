---
project: brenebase
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM - tells the relay where VaM is, clearer library errors
---
## Done
- Brene tells the relay its VaM folder (from Application.dataPath) once the relay answers and has none set (GET /lib/state, POST /lib/folder). Skin, Hair, Clothes and Looks no longer need the Library page first.
- Character and scene flow say "can't reach the relay" vs "relay could not list these" instead of one catch-all line.

## Tested
- Compiles as C# 5 against the VaM stand-ins.

## Not tested
- In VaM, including Application.dataPath being allowed for plugins.

## Fixed
- "Start the Brene relay and set your VaM folder in the Library page" on the Skin and Hair steps while the relay was on.

## Open

## Settings changed
