---
project: brenai
by: Claude (Brenebase session, subagent build)
date: 2026-11-28
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM - forearm fade, wrist band ring menu, touch makes her answer
---
## Done
- Hands: the hand outline gains a forearm that fades out 7.5 cm behind the wrist (Brenai's smoothstep), fingertip still on the poke point.
- Wrist band (BreneBand.cs) replaces the look-at-your-wrist pop-up: a band on the left forearm (setting "Wrist band distance"), its Menu button faces the head; poking it opens a world-anchored ring 20 cm above the wrist, 8 petals per page, More, centre goes back or closes; items Board, Phone, See my room, Bring board here, then the radial menu. Enter-only poke, 350 ms debounce, petals light up.
- Touch: reacts on first contact only (re-arms at 12 cm); with "Touch makes her answer" on, at most every 45 s per character an action line (e.g. *gently pats your head*) goes to her as a message so she answers out loud.
- Not built (Andrew agreed): the finger-gun walk gesture (needs finger joints, which VaM over Steam Link does not give a plugin) and joystick/grab movement (VaM has its own).
## Tested
- compile.sh ok; relay 26, story 39, library 38 passed. Hand picture rendered and checked.
## Not tested
- In VaM or the headset.
## Broken
- None known.
## Open
- Both-hands gesture might brush the band button.
## Settings changed
- Plugin settings "Wrist band distance (m)", "Touch makes her answer (every 45 s at most)".
