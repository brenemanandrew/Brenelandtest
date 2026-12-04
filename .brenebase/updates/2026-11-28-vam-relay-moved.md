---
project: brenebase
by: Claude (cloud session)
date: 2026-11-28
branch: claude/multi-agent-work-router-w9jzlg
title: Brene relay moved out of Brenelandtest into Brenebase
---
## Done
- Removed vam/relay, vam/story and the relay/story/library tests from this repo. One copy now lives in Brenebase (pc/brene-relay, pc/story, pc/brene-relay/test).
- vam/README.md, CLAUDE.md, BreneLink.cs comment and the two specs point to the Brenebase location.

## Tested
- Plugin compile check (vam/test/compile.sh) still passes.
- Relay 26, story 84, library 38 tests pass from their new Brenebase home.

## Not tested
- The relay started by the Brenebase PC agent on Andrew's PC.

## Broken

## Open
- Brene-for-VaM.zip no longer needs relay files; the PC agent fetches them.

## Settings changed
