---
project: brenai
by: Claude (Brenebase session, subagent build)
date: 2026-11-28
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM - relay and story panels match Brenai's Little Shepersville routes
---
## Done
- Relay (vam/relay/story.mjs): Brenai's 10 place ids; go (story move, then VaM scene); say with actions rebuilt for faces, only spoken text voiced, cast voice for all four; normalised state; choose by answer id with lines voiced one after another; new start, rest, write (beat plus rhythm score), selfies (WebP mapped to our JPG copies); 409/503 as plain words; kept provisional personality, touch, call.
- Plugin: story panel (day, date, time, season, place, book progress, where everyone is, next), Start new year, Rest with summary card, Selfies viewer, choose lines played in order, phone events (texts, selfies, arrives, leaves), laptop Write (beat then a 5-press rhythm round, no typing), notebook kept.
- Note for the Brenai session: vam/specs/relay-vs-brenai-routes.md (what the relay could not use as-is, routes still needed).
## Tested
- compile.sh ok; relay 26, story 69, library 38 passed (stand-in Brenai).
## Not tested
- Against the real Brenai routes (being built now); anything in VaM.
## Broken
- None known.
## Open
- Brenai: JPG beside each WebP, write.words meaning, write selfie shape, 409 codes on go/rest, personality, touch, call, say mode, call events.
## Settings changed
- /story/writing now saves only on the PC (Brenai's /story/write replaces sending it).
