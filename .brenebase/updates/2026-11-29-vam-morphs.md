---
project: brenebase
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM - body and face shapes read from VaM's morphs
---
## Done
- New Morphs helper (BreneLink.cs): reads and sets a person's shapes through DAZCharacterSelector.morphsControlUI.GetMorphs() (DAZMorph displayName, morphValue, min, max). Falls back to geometry float params.
- Character Body and Face steps, Reset shapes, Wizra's lip sync and expressions all use it.
- Empty shape list now shows Try again (a just-added person may still be loading).

## Tested
- Compiles as C# 5 against the VaM stand-ins.
- + New person confirmed working in VaM by Andrew (29 Nov).

## Not tested
- The morph calls in VaM. If a name differs, the plugin will not load and VaM's error names it.

## Fixed
- "No shapes found on Person" in the Body step.

## Open

## Settings changed
