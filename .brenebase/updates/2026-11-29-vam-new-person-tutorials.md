---
project: brenebase
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM - + New person in Character, Tutorials on Home
---
## Done
- Character flow step 1 (Who) has "+ New person": asks VaM to add a Person, waits for it, selects it and moves on. Before, an empty scene showed no way to add one.
- Home screen: "Tutorials" link beside "Settings" (opens the Help list). Creator starts the Build Wizra tutorial when tours are on, else the Character flow.
- Build Wizra tutorial's first step mentions + New person.

## Tested
- Compiles as C# 5 against the VaM stand-ins.

## Not tested
- In VaM: whether AddAtomByType adds the person (same call the scene flow already uses, never confirmed).

## Broken

## Open
- Andrew saw no tutorial at start on 29 Nov; Welcome now runs after Home is closed with x.

## Settings changed
