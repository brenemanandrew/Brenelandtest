---
project: brenebase
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM - Library inside VaM (no relay needed for tiles)
---
## Done
- BreneLibrary.cs: scans scenes, looks, poses, skins, hair and clothing from the VaM folder and every .var in AddonPackages with FileManagerSecure (GetFiles, GetDirectories, DirectoryExists, ReadAllBytes), a few folders per frame. Pictures from the .jpg beside each preset.
- Character Start/Skin/Hair/Clothes/Pose and the scene flow tiles use it instead of the relay. Rescan command re-reads it.
- Writes "Brene library: N items from M packages" to output_log.txt.

## Tested
- Compiles as C# 5 against the VaM stand-ins.

## Not tested
- In VaM: FileManagerSecure accepting package paths (Author.Name.1:/Custom/...), scan time with 309 packages.

## Fixed
- Empty tiles when the relay runs on another computer.

## Open

## Settings changed
