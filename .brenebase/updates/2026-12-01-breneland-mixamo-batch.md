---
project: breneland
by: Claude (cloud session)
date: 2026-12-01
branch: claude/multi-agent-work-router-w9jzlg
title: Mixamo batch download script for Breneland clips
---
## Done
- kit/mixamo/mixamo-breneland.js: paste into the browser console on mixamo.com while signed in; looks up about 57 clips by name (idles, walks and runs in place, talking and reactions, drinking, phone, sitting, dances, fishing, poses) and saves each as FBX without skin, 30 fps, to Downloads. Talks only to mixamo.com (the Brenai version sent clips to Brenai; this one does not, per Andrew's rule that Breneland stays separate).

## Tested
- Syntax check only.

## Not tested
- Against Mixamo (needs Andrew's sign-in). Mixamo's search may match a different clip for some names; the console lists those.

## Broken

## Open
- After the files are on Drive (folder "Mixamo"): rig the flat-style people to the Mixamo skeleton and add an animation picker.

## Settings changed
