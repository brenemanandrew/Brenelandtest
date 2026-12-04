---
project: brenebase
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Brene for VaM VR - hands with bendable fingers, BreneFingers plugin for SteamVR finger tracking
---
## Done
- Brene's 3D hands now have a pivot at each finger's knuckle and middle (Finger0 thumb .. Finger4 little, each with Mid).
- New optional plugin folder Custom/Scripts/BreneFingers with three ways to read SteamVR finger curls: A through the SteamVR plugin's SteamVR_Input.actionsSkeleton, B and C straight from OpenVR.Input.GetSkeletalSummaryData (newer and older signatures). Each bends Brene's hand pieces and logs what it found.
- compile.sh checks all three against stand-ins (test/ValveStubs.cs).

## Tested
- Compiles as C# 5 against stand-ins (Brene and all three BreneFingers).

## Not tested
- In VaM: whether VaM lets plugins use Valve.VR, which way loads, whether VaM's SteamVR actions include skeleton actions.

## Broken

## Open
- Grabbing with the fingers is still VaM's own grip grab.

## Settings changed
