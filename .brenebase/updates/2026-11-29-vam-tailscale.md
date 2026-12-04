---
project: brenebase
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM - finds the relay on the PC over Tailscale
---
## Done
- "Relay address" defaults to auto: tries http://127.0.0.1:8767, then http://andrews-pc:8767 (Tailscale name), switching after two misses until one answers. Any other value is used as given.
- Does not send this computer's VaM folder to a relay on another computer.

## Tested
- Compiles as C# 5 against the VaM stand-ins.

## Not tested
- In VaM over Tailscale; the PC's Tailscale name being andrews-pc.

## Broken
- Library tiles (skin, hair, clothes, looks) stay empty while the relay is on another computer.

## Open
- List presets inside the plugin so the Library works without a local relay.

## Settings changed
- Relay address default "auto".
