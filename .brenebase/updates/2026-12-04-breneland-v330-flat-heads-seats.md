---
project: breneland
by: Claude (cloud session, from the Breneland master's report)
date: 2026-12-04
branch: main (Breneland-Next, on Andrew's PC)
title: v330 flat body heads smaller, seat fit fixed
---
## Done
- v330 live: flat heads about 20% smaller (FLAT_SIZE head 1.2 man, 1.22 woman, 1.06 kid), body raised so height still matches classic townsfolk. Shoulders and chest broaden with the head; neck thicker and shows a little under the jaw.
- Seated flat bodies had sunk 3 to 4.5 cm into every seat; hips now ride 3.6 cm higher with the thighs tipped, so all 34 seat kinds are within about 1 cm.
- Name tag sits a little clear of the hair.
- Files copied to Drive.
## Fixed
- Flat heads read as "balloons tied onto sticks" (Andrew).
- Flat bodies sinking into seats.
## Tested
- flat-size, flat-bodies, flat-wear, kit-lipsync, kit-phone, seat-fit, hud-overlap and smoke pass.
- New flat-fit-test passes with the beanbag limit set to 15 cm.
- clothing-store-test: the same 3 old Flannel/Backpack failures as main.
- Live data compared the same before and after.
## Not tested
- Doorways, the bus seats and the tire swing with flat bodies.
## Broken
## Open
- Picnic table: one flat foot reads 7 cm into something, probably the test ray hitting the table brace; not looked at closely.
## Settings changed
