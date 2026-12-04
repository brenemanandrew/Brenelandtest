---
project: brenebase
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM - + New person now calls VaM's AddAtomByType directly
---
## Done
- + New person (Character) and + Add a person (scene flow) call SuperController.AddAtomByType(type, uid) directly with a free name (Person, Person#2, ...). Asking by name did nothing on VaM 1.22 (Andrew's test, 29 Nov).

## Tested
- Compiles as C# 5 against the VaM stand-ins.

## Not tested
- In VaM. If VaM's AddAtomByType takes different arguments the plugin will not load; the error names it.

## Fixed
- "VaM did not add a person" from + New person.

## Open

## Settings changed
