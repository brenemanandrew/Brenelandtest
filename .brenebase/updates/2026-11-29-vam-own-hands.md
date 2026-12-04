---
project: brenebase
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM VR - VaM's own hands back; Brene's 3D hands off by default
---
## Done
- New toggle "Brene 3D hands (VR)", off by default: VaM's own hands are used; fingertip pressing on Brene's panels still works.

## Tested
- Compiles as C# 5 against the VaM stand-ins.
- Andrew found VaM's hands had been switched off in VaM's Navigation / VR 2 tab; turning them back on gave working hands (29 Nov).

## Not tested
- The toggle in the headset.

## Fixed
- No moving 3D hands in VaM (a VaM setting, not Brene).

## Open
- BreneFingers plugin is optional now; only needed if Brene's own hands are turned on.

## Settings changed
- "Brene 3D hands (VR)" default off.
