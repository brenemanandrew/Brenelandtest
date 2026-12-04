---
project: brenebase
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM - relay connection errors name the cause
---
## Done
- When VaM cannot reach the relay, Brene shows the address and Unity's own error text, and points at the PC tab and VaM's Allow Plugins Network Access instead of start-brene.bat (the PC agent runs the relay now).

## Tested
- Compiles as C# 5 against the VaM stand-ins.

## Not tested
- In VaM.

## Broken
- 29 Nov: Brene in VaM could not reach the relay while the PC tab showed it on. Cause not known yet; the new error text should name it.

## Open

## Settings changed
