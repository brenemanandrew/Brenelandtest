---
project: breneland
by: Claude (cloud session)
date: 2026-11-29
branch: claude/multi-agent-work-router-w9jzlg
title: Phones are bought from Dale's pop-up stand (kit/phone-shop), and calls show the phone at the ear
---
## Done
- kit/phone-shop/FINDINGS.md: how fish are earned, stored, shown and spent (lib/fishing.js api.fish.spend, hud-currency.js), the buy pattern of Peak Threads and Carol's wreaths, prices, the corners (layout.js, world-town.js), toon.js, human.js scale, the pose channels.
- kit/phone-shop/phone-model.js: a procedural 3D phone in ten colours (red, orange, yellow, green, teal, blue, indigo, violet, pink, charcoal) with the game's toon materials injected, attachPhone (Human handR or a Mixamo RightHand bone), applyPhonePose (phone-to-ear arm overlay in bodies-poses.js channels).
- kit/phone-shop/vendor.js: Dale ("Dialtone Dale"), a kit/personality townsperson with shop lines and hours (10 am to 7 pm, Sunday 11:30 to 5, sets up and packs up); the pop-up stand model (table, awning, phone display, sign, closed state); the buy overlay over injected wallet and inventory adapters.
- Price 25 fish (clothes 3 to 8, wreath 10, clothing cap 50). Stand on the south-east corner of Breneland Rd and Summit Rd (-97.4, -116.4), where you arrive in town.
- kit/phone/phone.js: calling needs a phone (ownsPhone / carriedPhone hooks); without one the panel says where to buy one, no calls in or out, no townsfolk calls. onCallStart / onCallEnd for your character's phone and pose, onRemoteCall for other players' phones (call / call-ans carry the colour, a call-state broadcast for bystanders).
- kit/README.md: phone-shop section (server sketch lib/phone-shop.js, 8 steps for Breneland-Next, what is missing in the game), phone section updated.

## Tested
- node kit/phone-shop/test.mjs: 67 passed (Node checks plus the demo page in headless Chromium with three.js r181).
- node kit/phone/test.mjs: 38 passed (the 27 old checks plus phone ownership and the hold hooks).
- tutorial 17, tours 52, personality 49, lipsync 23: all still pass.

## Not tested
- Nothing was run in Breneland-Next. The pose was checked on a stand-in arm that turns its joints like human.js applyArm, not on the real bodies; the toy bodies (peak-body.js) and skinned bodies were not read.
- Whether a street lamp stands on the chosen corner, the ground height there, the hand anchor's axes (phone hold offsets are a guess).
- The server sketches (lib/phone-shop.js, the updated lib/phone.js) were not run.

## Broken

## Open
- Game hooks still to add: one line in bodies-poses.js computePose for the phone overlay, 'phone' in codes.js HELD_CODES and human.js setHeld, ext.phone for the colour.
- Andrew to confirm: Dale's name, 25 fish, the corner, the ten colours.

## Settings changed
- None.
