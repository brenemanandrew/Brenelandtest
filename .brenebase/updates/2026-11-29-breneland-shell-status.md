---
project: breneland
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Shell clothes - status check
---
## Done
- Found the shell-clothes prototype already built (shell_wear.py, all pieces in pipeline/out/shell, 21 Nov) and updated CLAUDE.md, which still said "waiting on approval".
- Re-ran shell_wear.py for the women's sweater: about 50 s, one flat colour, trims at neck, cuffs and hem.

## Tested
- The script runs here with numpy, scipy and pillow.

## Not tested
- New renders: the headless test page (/home/claude/ptest with its debug hook) is not in the repo, so piece.mjs cannot run in a fresh workspace yet.

## Broken
- Sweater neckline and hem ragged in the 21 Nov comparison sheets.

## Open
- Rebuild the test page from poser/index.html, re-render sweater and tee, fix the ragged edges, then decide on going live.

## Settings changed
