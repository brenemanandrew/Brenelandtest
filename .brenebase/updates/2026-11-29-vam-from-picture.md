---
project: brenebase
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM - From a picture in the Character flow
---
## Done
- BreneLook.cs: "From a picture..." on the Start step lists pictures in Saves/PluginData/Brene/pictures, sends the tapped one to the relay's picture reader, sets body and face sliders from the traits, puts on the best-matching skin, hair and clothes from the in-VaM Library, and shows what it read and did with buttons to fine-tune (search filled in).
- Character is now a partial class (BreneCharacter.cs + BreneLook.cs).

## Tested
- Compiles as C# 5 against the VaM stand-ins.

## Not tested
- In VaM (needs the relay reachable first).

## Broken
- Relay not reachable from the VaM computer over Tailscale yet.

## Open

## Settings changed
