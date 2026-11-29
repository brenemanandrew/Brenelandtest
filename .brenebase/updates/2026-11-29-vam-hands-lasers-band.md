---
project: brenebase
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM VR - hands material fallback, no VaM lasers on Brene panels, band further back
---
## Done
- 3D hands: material from Sprites/Default, UI/Default, Unlit/Color, Legacy transparent or Standard, else a copy of the UI's default material; which one is logged ("Brene hands: material ..."). Building a hand is guarded and logged.
- New toggle "VaM lasers on Brene panels" (off): Brene's board, wrist band and ring menu are no longer handed to VaM's pointers, so fingertips press them and no laser locks onto them.
- Wrist band default distance 0.07 m -> 0.14 m (it sat on top of the thumb).

## Tested
- Compiles as C# 5 against the VaM stand-ins.

## Not tested
- In the headset.

## Broken
- 29 Nov: no Brene hands visible in the headset; cause unknown, the new log lines should say.

## Open
- Natural finger grabbing: VaM's own grip grab; a plugin cannot read controller buttons or finger tracking in VaM 1.22.

## Settings changed
- "VaM lasers on Brene panels" (default off), "Wrist band distance (m)" default 0.14.
