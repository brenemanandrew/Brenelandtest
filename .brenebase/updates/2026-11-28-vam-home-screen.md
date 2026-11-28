---
project: brenebase
by: Claude (cloud session)
date: 2026-11-28
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM - Home screen from Andrew's sketch
---
## Done
- New Home screen (BreneHome.cs): big "Virt-a-Mate" title, three pill buttons (Hub, Scene Select, Creator), Settings link (VaM settings, Look and layout, Glasses and headset), close x, "Show at start" tick saved in the layout file.
- Opens at every start; the Welcome tour now follows when Home is closed with x. Home button added to the dock and the radial menu.
- Hub, Scene Select and VaM settings press VaM's own button found by its label. Scene Select falls back to VaM's open-scene dialog; the others fall back to VaM's main menu with a note, and log the button labels seen.
- Card shrinks to fit short screens.

## Tested
- Compiles as C# 5 against the VaM stand-ins (test/compile.sh).
- Layout checked with a mock picture only.

## Not tested
- Anything in VaM itself: whether VaM's Hub, scene browser and preferences buttons are found by label, the look in VaM, the headset board.

## Broken

## Open
- If a button is not found, read "Brene home: VaM buttons in sight" in output_log.txt and add the real label to HUB, SCENES or PREFS in BreneHome.cs.

## Settings changed
- Layout file gains "homeOff".
