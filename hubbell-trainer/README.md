# Arden DC Trainer (PIT, Pick, Pack, Ship)

A 3D training app for the Arden DC floor. One file (`index.html`, Three.js r181 from the CDN, WebXR). Runs in the Quest 3 browser in VR, and on any PC browser with mouse and keyboard. Not part of Breneland.

## The devices (the core of the job)
Every EWM step is done on a working device screen, not a quiz button:
- **THOR** (Pallet Land): the vehicle-mount terminal on the rider truck. You step on, it moves with you, and you type on its keys (415, ENT, F7, P100, F4, F1 F1 Save). Its paired handheld scanner reads every barcode into the field the screen is waiting on.
- **Handheld** (Flow Rack): one mobile computer that scans, shows the RF screens and has the keys. Taken from the charging cradle; in VR it sits in your right hand and you press its keys with the left controller.
- **Station screens** (Induction, Pack PK04, Truck pack PK10): EWM screens with fields, buttons (Tote Induct, Move HU, Unpack HU, Create HU, Move to HU, Ship, Full Ship Screen, PALLET_SSCC, Capacity) and a keypad, plus the station's corded scanner.
- Wrong scan, wrong key or wrong value: the device shows the error (for example "Red tote first: it is a hot order") and it counts as a mistake.
- PC: click the device keys (a copy of the screen sits in the instruction panel), or type digits, P, K, Enter, Backspace and F1-F8 on the keyboard.

The screens are modeled on the SW text (transactions, keys, field names). They are not copies of the real EWM layouts; screenshots of the real screens would let them match.

## Modules
| # | Module | Source | Devices |
|---|---|---|---|
| 1 | Forklift (PIT) | Generic OSHA 1910.178 basics. **No Arden PIT SW was found.** | Sit-down counterbalance truck: inspection, drive, put away at 1.6 m, park |
| 2 | Induction | Induction SW, Draft 1.0 | Induction computer (ZEWM_INDUCT, 0103, oldest order, wave colors) + scanner |
| 3 | Pick: Pallet Land | Pallet Land Pick SW + Short Pick deviation, Draft 1.0 | THOR terminal + paired scanner: dead THOR, 415, F7 zone, tote, SRCBIN, product, count, F4, short pick, F1 F1 Save |
| 4 | Pick: Flow Rack | Flow Rack Pick SW, Draft 1.0 | Handheld: 415, D300, 4 totes with the red hot tote first, location, product, poly bag, Order Pick Complete = No, conveyor |
| 5 | Pack: parcel | Kaizen 03 parcel core process rev 0.6 | PK04 screen + scanner: work center, Move HU, missing tote, Unpack HU, Create HU, Move to HU, Ship, Full Ship Screen, invalid-carrier popup |
| 6 | Ship | Kaizen 03 truck core process rev 0.6 + staging + generic dock safety | PK10 screen + scanner: PALLET_SSCC, Capacity, 612 + 40 = 652 typed on Full Ship Screen, lane scan |
| 7 | Gemba waste hunt | Kaizen 03 findings + TIMWOODS | 9 wastes on the floor |

Every step shows the WHY from the SW. Wrong answers count as mistakes; unsafe ones (missed defect, no horn, forks up while traveling, struck rack, PIT in the walkway, unsafe lift) count as safety calls. Score = 100 - 5 per mistake - 10 per safety call. Pass at 80 with no missed defect or strike.

After each module the trainee fills a **Kaizen card** (one TIMWOODS waste + a note on PC). **Records** (top bar) shows runs and ideas and exports both as CSV for the training records and the CI idea board. Records live in the browser on that device (localStorage) until exported.

## Controls
- PC: click the view, WASD walk, mouse look, click or E to use, 1-9 for panel buttons, Esc frees the mouse. Forklift: W/S, A/D, R/F forks, T/G tilt, H horn.
- Quest 3: Enter VR. Trigger uses things and presses panel buttons. Left stick walks, right stick snap-turns, X brings the panel in front of you. Forklift: left stick drive/steer, right stick lift/tilt, A horn. Seat height is set from your head when you get on.

## Running it on the Quest 3
WebXR needs HTTPS. Any static host works (no server code):
- GitHub Pages on this repo, or
- a Fly app with the same nginx Dockerfile the Breneland test site uses.
Nothing has been deployed. Open the URL in the Quest browser and press Enter VR.

## Tested (2026-11-27, headless Chrome; devices added the same day)
- `test/flow.mjs`: runs all seven modules through the real step engine, typing on the device keys and scanning barcodes from the hand (no JS errors). Also checks that wrong inputs (514 instead of 415, a blue tote before the red one) show the device error and count as mistakes. The forklift run uses the real driving physics: the pallet stops at the carriage, lifts at pocket height, goes into P104-B and is set on the 1.6 m beam, the truck parks.
- `test/xr.mjs` also stands the emulated headset 0.7 m off-centre and checks the head lands on the forklift seat and the THOR platform (error 0.000 m).
- `test/xr.mjs`: Meta's WebXR emulator (IWER, Quest 3 profile; download `iwer.min.js` from `cdn.jsdelivr.net/npm/iwer@2/build/` next to the script). Enter VR works, the panel appears, a right-controller trigger on the panel starts a module, and the left controller's ray types 415 + ENT on the handheld held in the right hand.
- **Not tested on a real Quest 3.** Comfort, text size, performance and stick feel need a headset run.
- Run: `python3 -m http.server 8099` in this folder, then `node test/flow.mjs <outdir>` (needs Playwright).

## Cleanup pass (2026-11-27)
Bugs fixed:
- Typing in the Trainee box also drove the game (E used things, digits pressed panel buttons, WASD walked). Game keys are now ignored while a dialog is open.
- Record and idea timestamps were UTC. They are local time now.
- VR: getting on the forklift or a THOR put you wherever the centre of your play space was, not on the seat or platform. You now land on it facing forward from wherever you stand, and snap turn pivots around your head.
- VR: there was no way back to the menu inside a module. The panel header has a MENU button (press twice).
- The waste hunt timer kept running on its results screen; leaving it with nothing found wrote an empty record.
- A toast from the last module could carry into the next one. A held item could carry over through the menu.
- A name with a quote mark broke the Trainee box. CSV cells starting with = + - @ are now exported as text.
- Keys stuck down if the window lost focus mid-walk.

Easier to use:
- The confirm key (F8 / F4) accepts what you typed without pressing ENT first, like the real screen. A spare ENT is no longer a mistake; the device says which key is next.
- PC keyboard: D now types on the device (for D300), Tab frees or grabs the mouse.
- Menu asks before dropping a run. Kaizen note is a proper box, not a browser prompt. Enter saves the name.
- Reticle is green when the thing is in reach, grey when it is too far. VR panel buttons light up under the pointer. Controllers buzz on right, wrong and safety calls.
- Progress bar on the panel. Help box toggles with the ? button and stays off once closed. "Click the view to look around" hint. A message if the 3D library cannot load.
- One Enter VR button in the top bar, shown only when a headset is there (the grey "VR NOT SUPPORTED" box is gone).

Faster: static geometry is merged per material. The menu view went from 570 draw calls to 170 (measured in headless Chrome), and the VR panel redraws once a second instead of four times.

`test/checks.mjs` covers the new behaviour (F8 accepts typed values, spare ENT, dialog swallows game keys) and prints the draw calls.

## Feedback pass from the Brene for VaM session (2026-11-28)
Andrew's feedback to that session on its own tool, taken from its update notes (`.brenebase/updates/2026-11-27-vam-*.md`, `2026-11-28-vam-phone-tour-icons-vr.md` on `claude/multi-agent-work-router-w9jzlg`), applied here. Standing rule kept: nothing removed, only how it is presented.
- **Too busy -> calm screen.** The controls box is off unless asked for (? button). The instruction panel shrinks to a round chip (corner button) that shows the step number, can be dragged anywhere, is remembered, and comes back on screen if it was saved off it. A new step while shrunk shows a short note and pulses the chip.
- **Tour at every start** with a "Don't show this at start" tick. Six cards, PC and VR wording, highlights the thing it is talking about on PC. "Show the tour" is on the menu.
- **Icons drawn in code** on the menu, results, tour and top bar buttons, on the VR board and on the wrist dock.
- **VR, controllers first:**
  - The board comes to arm's length (0.62 m), 29 degrees left of where you look so it does not cover the work, facing you, 0.6 m wide with 4.3 cm buttons. It only moves by itself when it is out of reach or out of view. On a THOR it rides along.
  - Wrist dock on the left controller, shown when you look at it: step and progress, Board here, Hide board, Menu (press twice inside a module). Buttons are 5.4 x 7.8 cm.
  - Fingertip poke: press any button on the board, the wrist or a device by pushing the glowing tip of a controller through it from the front. No trigger. The handheld is 1.5x in VR so its keys can be poked.
  - Hover highlight and haptics were already in.
- Hand tracking is left out, as on that tool (controllers first).

Checked in the emulated Quest 3: board at 0.62 m and 29 degrees, a poke on the first menu button started the module, the wrist dock shows when the left hand is raised. **Not checked in a headset:** the wrist dock's angle on the real controller, poke feel, and whether 29 degrees left is the right place for the board.

## Hands, touch and a live preview (2026-11-28)
- **VR hands.** Your hands show as see-through yellow outlines where your real hands are, and interaction comes from them.
  - Same hand design as Brenai (its `brenai/public/xrhands.js`, inlined): a smooth see-through hand with a glowing pale-cyan edge, gold while squeezing or pinching. No bones, no joint dots, no laser line. One change here: the edge is alpha-blended instead of additive so it shows over this app's white board.
  - Controllers: an open hand on the grip; the index finger curls with the trigger, the rest with the grip. Poke uses the drawn index fingertip. Far things: point and pull the trigger, the ring shows what you are on.
  - Hand tracking (no controllers): your real joints drive the same hand shape, poke uses your real index fingertip, pinch is the trigger. There is no walking without sticks, so controllers stay the main way.
  - The pointer starts 12 cm behind the hand, so something the hand is in or on is picked first. The grip button grabs as well as the trigger.
- **Touch (phone, tablet).** Drag to look, tap a thing to use it (taps work on device keys in the 3D view), a round pad walks and drives, yellow buttons for forks, tilt and horn. On a narrow screen the panel moves to the top and the top bar shows icons only.
- Own dialogs instead of browser confirm boxes, and storage that cannot throw, so the page works inside a hosted preview frame.
- `test/phone.mjs` (touch), `test/demo.mjs` (records the demo video), `test/xr.mjs` (now also checks the hands in controller and hand-tracking mode).
- Checked in the emulator only: a hand on each controller, the index curls with the trigger, poke with the drawn fingertip starts a module, tracked-hand mode draws both hands. **Not checked in a headset.**

## Floor layout from the Arden floor plan (2026-11-28)
The floor now follows the plan in `Facility_Outlook_Arden.pptx` (Drive, Jan 2026; the DWG `Arden_Facility_Layout_7.9.25.dwg` is the source drawing but could not be opened here) plus Andrew's notes: cantilever on the west wall, staging in the middle strip with induction at its north end and the Lead Hub and Non Conf at its south end, truck pack next to parcel pack. Top view: `floorplan-top-view.png` (north up).

Corrected by Andrew the same day against the blueprint: long product is on the west wall and in row PB (first rack row); the old long product strip is staging with the Lead Hub as a small box at its south end; Unit / Carton Pick is flow racks north and south with static rack in the middle; the pushback racks on the north wall are gone (open floor); induction is against the north wall at the north-east corner of the staging strip.

West to east: cantilever (long product) on the west wall and row PB; Pallet Land with north-south aisles (the working aisle is P101-P106 on its west side, P111-P116 on its east side, a cross aisle with the striped stop, then a south block); the middle strip (induction and the THORs at the north end, staging lanes L01 to L05, Lead Hub and Non Conf at the south end); Unit / Carton Pick (flow racks D100-D300 on the north wall, shelf rows, the conveyor running down the east side to pack); the walkway; VA and Slow Moving; maintenance. South of Unit Pick: Truck Pack (PK10) then Parcel Pack (PK03, PK04). A main aisle runs east-west across the building; south of it are the inbound dock, the outbound dock (Door 4), and the offices. East: East Warehouse Storage and the chargers.

It is about 1:3 scale (60 x 34 m), so there are 3 rack aisles where the building has about 14, and aisle widths are kept at real size so the forklift fits. The forklift module is now a real route: chargers, west along the main aisle to the inbound dock, back and north into Pallet Land, put away, return.

Not from the plan (assumed): where the THORs park, the exact spot of the induction computer, lane numbering (L05 nearest the Lead Hub), which dock door is Door 4, and everything inside VA, Slow Moving and East Warehouse Storage (scenery only).

`test/map.mjs` renders the top view. All module tests, the VR emulator checks and the phone checks pass on the new floor.

## A busy, solid floor (2026-11-28)
- **Solid.** You can no longer pass through things: racks, benches, conveyors, stations, tote stacks, the chargers (fixed), and the THORs, the forklift, loose pallets, people and the other trucks (moving). In a headset the check is made where your head is. You can always step away from something you are touching. The forklift is stopped by people and equipment too, and hitting either is a safety call (a person fails the run).
- **Busy.** Eight people and trucks work fixed routes that stay clear of the module work: a pedestrian on the walkway who crosses the main aisle at the crosswalk, a picker at the south flow racks, a VA worker, a dock worker, a packer at PK03, a picker on a THOR in the next Pallet Land aisle, and two forklifts that drive into a storage aisle and back out. They wait for you instead of walking into you. Totes ride the overhead line to pack and cartons leave on the outfeed.
- **Crosswalk rule (forklift module):** passing a pedestrian in the crosswalk at speed is a safety call. The pedestrian does not step out in front of a truck that is already close and moving.
- **Sound** is generated in the page (no files): building hum, conveyor rattle, scanner beeps, tape, a pallet set down, a distant horn, and an electric truck with its backup beeper, placed in 3D. It starts after the first click, tap or trigger.
- Menu: "Busy floor (people, trucks, sound)" turns all of it off or on.
- `test/phys.mjs` checks: walking is stopped by a THOR, a rack and a person; open floor is not blocked; the people move; the sound graph starts; the crosswalk call and the pedestrian's wait. **Not checked:** how it sounds (no audio here), and frame rate on the Quest with the extra figures (313 draw calls in that test view, up from about 214).

## Headset updates passed on from Brenai (2026-11-28)
From the Brenai session's second note (its `xrhands.js` at main de18455). Andrew: go with the suggestions, best call on the wrist menu.
- **Hands fade up the forearm** like the Quest's own hands (the updated shared code, with this app's alpha-blended edge).
- **Hidden walk gesture** (tracked hands, no controllers): right hand a finger gun with the thumb dropped onto the index finger, left hand a fist, held 0.25 s: you walk at 0.75 m/s where the finger points. A finger gun or a fist is never read as a pinch.
- **Pull to move** (off by default, remembered): squeeze the grip (or pinch) in empty air and pull the floor past you. Sticks keep working.
- **Wrist and ring menu:** the wrist keeps the step, progress and the first line of the instruction, with one big Menu button. It, or Y / B, opens a ring of round buttons 20 cm above the wrist, facing you and staying where it opened: Board here, Hide board, Busy floor, Pull to move, Guide arrows, Leave module (press twice), Close. Poke with a fingertip or point and pull the trigger; 350 ms debounce; a buzz on press. It closes if you walk away.
- **Auto headset view:** in a headset's own browser (Quest, Pico, Wolvic) the first tap on the view starts VR, and so does the browser's sessiongranted event.
- Not taken: touch physics on characters (the people here only block you).
- Checked in the emulator: ring opens 0.20 m above the wrist, press and debounce, a fingertip poke closes it, the gesture walks and stops when the thumb lifts, a 0.30 m pull moves you 0.30 m. Hand readings for the gesture and the pull were fed in by the test. **Not checked in a headset.**

- **Laser only with a scanner** (Andrew, 2026-11-28): with a scan gun or the handheld in your hand, a red beam and dot run from the scanner to what it is aimed at. No other laser anywhere. `test/laser.mjs` checks it is off without a scanner, on with one, and off again at the menu.

## Board distance and inspection how-to (Andrew, 2026-11-28)
- **The VR board is always about 3.75 ft (1.14 m) from you and half its old size (0.3 m wide).** It glides back to that distance when you walk away from it or toward it, and comes round if it ends up behind you. Its buttons are used by pointing and pulling the trigger (it is out of arm's reach by design). Because it is smaller and further, its text is larger on the board (48 px, about 1.4 cm) and shrinks only when a step has a lot of text. On the forklift it rides with the truck at 1.1 m, also half size.
- **Inspection now says how.** The step lists the 8 points, says to walk around the truck, that each yellow dot is one check, how to use a dot on this device (trigger or fingertip in VR, click on PC, tap on a phone), what the card asks, and which points are still unchecked. The yellow arrow sits over the next unchecked point. In VR you can touch a dot with a fingertip. Every other hands-on step got the same per-device "how" line.
- Checked in the emulator: board at 1.14 m and 0.30 m wide; after moving 3 m away it glides back to 1.17 m; walking at it, it backs off to 1.09 m; a fingertip on the tire dot opens its card. **Not checked in a headset**, in particular whether text this size is comfortable to read at that distance.

## Hosting: https://ardenvt.fly.dev (2026-11-28)
- Deployed by `.github/workflows/ardenvt-deploy.yml` on every push that touches `hubbell-trainer/` on main or the work branch `ccr-0a19c460-70gagy`, or by hand from the Actions tab. One nginx machine (`Dockerfile`, `nginx.conf`, `fly.toml`), stops when idle.
- **Password gate.** Every page sends you to `/login.html` until you sign in; the device then stays signed in for a year. The page sends a SHA-256 of the password as a cookie and nginx compares it with its own copy, made at start-up from the Fly secret `APP_PASSWORD` (`deploy/20-trainer-auth.sh`).
- **The password is not in this repo** (it is public). The workflow copies the repo secret `ARDENVT_PASSWORD` to Fly. With neither set the trainer is locked. To change it: change the repo secret and re-run the workflow.
- Limits: one shared password, no per-person accounts, no lockout after wrong tries (a per-address limit would lock out a whole site sharing one Wi-Fi address). It keeps out people who only have the link. The source, including the standard work text, is readable by anyone in this public GitHub repo.

## Completion report and full names (2026-11-28)
- **Full name required:** the Trainee box only accepts a first and a last name. It asks on first visit and before a module starts if the name is missing or one word.
- **Completion report** at the end of every module (and the waste hunt), saved with the run:
  - Header: trainee, module, date, time, score, PASS or RETRY, clean steps, mistakes, safety calls.
  - How each part went: right-first-time per area (standard work questions, hands-on handling, device and EWM entry, scanning, inspection, driving, safety).
  - Strengths: areas with no mistakes.
  - Areas to improve, safety first: the step, what happened, the right way (the correct answer, the keys and values for device screens, the right item or order), and why it matters from the SW.
  - Slowest steps, next steps (check-off ready, run again with a focus, review safety with a trainer, practise device keys), the floor target, earlier runs of the same module by the same person, and signature lines for trainee, trainer and date.
- Where it shows: "Full report" on the results panel (on PC and phone as a page with Print / save as PDF; in the headset as pages on the board). Every run in Records has a Report button. The records CSV has "improve" and "strengths" columns.
- `test/report.mjs` runs a pack module with four deliberate mistakes and a clean induction run, checks the report, the Records copy and the full-name check, and prints the report to PDF.

## Start routine, controls check and guides (2026-11-29)
- **First run:** sign-in, full name, the tour, then the **controls check** (also on the menu any time, marked "start here" until done). It is a short hands-on calibration, not scored or recorded; each step waits for the real action, with wording for the headset, PC or touch: standing or seated (headset only; seated raises the view 45 cm), look at a light, walk into a ring, turn around, point and select a target, touch a button, pick up a box and set it on a pallet, take a scanner, scan a barcode, type 1 2 3 and F8 on a keypad, look at your wrist (headset only). It is in the open end of the main aisle, by the East Warehouse Storage.
- **Before every module, a briefing card:** the goal, what you will do, the step count, how it is scored and the floor target, then **Practice** (with guides) or **Check-off** (no guides). Reports and Records show which it was; the CSV has a "mode" column.
- **Guides in practice:** the yellow arrow, a pulsing halo at the foot of the target, a light beam over far targets, chevrons on the floor flowing toward it, an arrow at the edge of the view when it is off-screen, a soft two-note ping from where it is (every 4.5 s when it is more than 3 m away), and a green burst when a step is done. None of it shows in a check-off.
- **Each new step is noticeable:** the panel slides in with a yellow pulse, a two-note chime plays, a banner ("Step 5 of 28 · Scan the tote") drops in at the top, and in the headset the board pops and its edge glows, with a light buzz.
- **Comfort (headset):** the edges of the view darken while you move with the stick or turn (on by default; the ring menu turns it off), and the seated option.
- Fix found while testing: the scanners were about 5 cm wide and hard to point at; each now has a larger invisible area to select.
- `test/calib.mjs` walks the controls check with real mouse and keyboard input, then checks the briefing, practice and check-off guides, the banner and the off-screen arrow. `test/xr.mjs` checks the seated choice and the vignette.

## AR at a real pack station (2026-11-29)
Menu: **AR: pack at a real station (Quest)**. On the Quest 3 it opens passthrough: you see the real room, and the trainer draws the step board, arrows, halo, markers and a Done button over it.
- **Safety card first:** only at a training station, never in live aisles; clear the space; lift the headset if a vehicle or person comes near.
- **Mark three real spots once:** the bench, where totes arrive, and the outfeed. Touch each with the controller tip or index fingertip and pull the trigger (or pinch). Green markers stay on them. The Quest saves them as anchors where the browser allows, so the next visit can skip marking (untested on a real headset).
- **The parcel pack steps (Kaizen 03, rev 0.6):** knowledge checks stay as questions. Hands-on steps (EWM entries, cartons, scans, moving totes) say what to do, the right way and where, with the arrow on the real spot. You do it for real, then press Done (poke it or point and pull the trigger). The halo turns green when you are at the spot.
- **No stick movement in AR:** you walk for real. The warehouse, the NPCs and the floor sound are hidden and muted, and all come back when AR ends.
- **The report** is the same completion report, marked "AR, real station". Hands-on steps are confirmed by the trainee, because web pages cannot see the cameras, so a trainer should watch and sign off.
- **Off the Quest** (PC, phone) the same module runs as an "AR preview" in the 3D warehouse: click surfaces to mark the spots.
- Tested: `test/ar.mjs` runs the PC preview end to end (28 steps, PASS, report mode "AR preview") and starts an emulated Quest 3 AR session (passthrough blend mode, 213 warehouse objects hidden, rig fixed to the room, marking with the controller tip, everything restored on exit). **Not yet tried on a real Quest 3.**

## Real physics and box placement (2026-11-30)
Cases are real physical objects now (the Rapier physics engine, loaded from the jsdelivr CDN like three.js). They have weight, slide, stack and tip over.
- **In the headset:** walk up and grab a case with your hand: squeeze the grip, or pinch with tracked hands. It moves and turns with your hand. Two hands work too. Lower it onto the pallet and let go. A yellow outline shows what your hand can grab; green is held.
- **Over 35 lb:** the board asks how you lift it (team lift is right; "by myself" is a safety call). Then it only lifts with both hands on it.
- **Set it down, do not drop or throw:** letting go more than 8 in above the surface counts as a drop, and a fast flick as a throw. Both count as mistakes.
- **On PC:** click a case to lift it, aim where it goes (the case lowers onto whatever is under the crosshair), R turns it 90 degrees, click to set it down. On a phone: tap the case, tap where it goes.
- **Grading ("Check the pallet"):** every case on the pallet, heavy on the bottom, labels out (nothing right in front of a label), this side up, nothing hanging off the edge, 50 in max. Cases that need moving get a red outline and the board lists why. Each fault counts once, under "Box placement" in the completion report. "Put the boxes back" resets them.
- **Where:**
  - New module **Build a pallet: box placement**: seven cases from 6 to 52 lb at PK10.
  - Ship step 5 is now this hands-on build. Before, you clicked the cases in order.
  - The controls check "Pick up and put down" is now a real grab-and-set-down.
- **Not physical yet:** the THOR pallet build in Pallet Land (the pallet rides on a moving THOR), the product into the parcel carton, totes and paperwork. These still use point-and-click. AR has no virtual boxes: you handle the real ones.
- If the physics engine cannot load (no internet to the CDN), place steps lay the cases out for you and say so.
- Tested: `test/place.mjs` covers two runs.
  - **PC, real mouse and keys:** builds the seven-case pallet, with both team-lift calls, the R turns, and a pass with no mistakes.
  - **Emulated Quest 3 hands:** a one-hand grab, carry and gentle set-down (no mistake). The 52 lb case won't lift one-handed but lifts with two. Letting it go 10 in up is a drop, and a flick is a throw.
  - `test/flow.mjs` solves the place steps with known-good layouts and checks they pass. **Not yet tried on a real Quest 3.**

## Board within reach, ring on the wrist (Andrew, 2026-11-30)
- The step board now sits within arm's reach (0.55 m, a little left of and below where you look, 0.3 m wide), so its buttons can be tapped with a fingertip. It no longer backs away when you lean in or reach for it. It holds still while a hand is near it, and only glides over when you walk away from it or turn your back on it. X still brings it to you.
- The radial menu rides on the left wristband: it opens 20 cm above the wrist and moves with it, turned to face you. If the hand drops out of tracking it waits where it was.
- Tested in the Quest 3 emulator (`test/reach.mjs`). The board started at 0.55 m. Leaning in to 0.3 m with a fingertip at it did not move it, and a fingertip poke pressed its button. The ring stayed 20 cm above the wrist as the wrist moved. Not yet tried on a real Quest 3.

## Hands only, and the floor's real look (Andrew, 2026-11-30)
**In the headset nothing works by pointing any more.**
- Touch things with a fingertip: buttons, keys, lights, printers, the forklift, the target in the controls check. Or grab them: squeeze the grip, or pinch with tracked hands.
- Carried things stay in your hand at full size until you let go. Let go at the place they go and the step completes. Let go anywhere else and the thing goes back where you took it from.
- Scanners and the handheld are grabbed, not touched. Once one is in your hand, that hand (and only that hand) points it: the trigger scans, and the red beam shows where.
- Bare hands show no ring and no hover. Pulling the trigger at something across the room just tells you to walk up to it.
- The board, wrist and ring are pressed by touch only.

**The look, from the walkthrough photos** (the "Walkthru" folder on Drive: 67 photos, described in walking order). The floor plan stays as you approved it; this changes what things look like and adds what the photos show:
- **Building:** green block walls to about 8 ft under a dark green band, white above. Round white columns with dark green bases and grid labels (like D-10). Big ceiling fans that turn. Hanging SAFE banners. Hanging STOP signs with dome mirrors at the cross aisles. A red LED clock and EXIT signs.
- **Racks:**
  - Pallet rack: green uprights, orange beams.
  - Static rack: taller, green, wire decks, aisle plates NH and NI.
  - Flow rack: blue uprights, rack-end cards like D100 / FB, the upper belt over the pick conveyor, a ball-transfer table at its head, and a Zone Pick Complete board.
- **Raw box storage:** blue uprights and orange beams with bundles of flat boxes and size placards (#2, #4, #6, #8 BOX), by the walkway next to pack.
- **Pack:** stations 3 and 4 now look like the floor's stations 13 and 18:
  - black number signs overhead
  - stainless tops with a sloped back
  - a box shelf with #8 BOX / #2 BOX labels
  - black mats with yellow edges
  - a dunnage machine (blue head on a white stand)
  - a Pack Supply Station cart
- **Induction:**
  - the INDUCTION sign
  - colour-coded tote stacks on pallets with their wall cards (RED / ROJO, GREEN / VERDE, ORANGE / NARANJA, BLUE / AZUL, TAN) and CANTILEVER ORDERS
  - a green dock door with PALLET PICKUP
  - a SMALL PARCEL / LTL roller cart
- **Lead Hub and Pick Hospital:** the Lead Hub has two desks with monitors behind a yellow rail, a tier board and a TV. Pick Hospital has its hanging sign and a blue PICK HOSPITAL CART.
- **Staging lanes:** hanging lane signs (white, green band, barcode) and TVs at the lane heads.
- **Equipment:**
  - a scanner and radio charging shelf around the handheld cradle
  - the handheld is now a pistol-grip mobile computer
  - order picker parking on the north wall
  - moving trucks shine the blue warning spot on the floor ahead of them
- **AR:** the three spots you mark use the floor's words: the ball-top scale plate on your bench, the chute or lift table where totes arrive, and the powered conveyor behind the bench.
- **Not in the photos, so not changed:** the front entrance, parking, the shipping office and the dock doors up close. The walkthrough video (about 340 MB) was too large to read through the Drive connector. A few stills of those areas would let me add them.
- Tested: `test/hands.mjs` in the Quest 3 emulator.
  - A bare-hand trigger pull does nothing.
  - A fingertip touch works.
  - Touching the scanner does not take it; gripping it does.
  - Only the scanner hand scans.
  - A carried item goes back when dropped mid-air and completes the step when let go at the carton.
  - **Not yet tried on a real Quest 3.**

## Login, two settings, and more realistic surfaces (Andrew, 2026-11-30)
- **Login starts with the controls check.**
  - First visit: the full-name prompt, then straight into the controls check.
  - Returning trainee: straight into the controls check.
  - Entering the headset while it is still at the start restarts it there, with the standing / seated question.
  - When it ends: "Pick where to train".
- **Two settings,** picked after the controls check and switchable from the top of the menu:
  - **Warehouse:** the full Arden floor, every module.
  - **Training room** (rebuilt from all of the Walkthru2 photos). Facing the pack station:
    - **The pack station** is on the painted block back wall. It is PK04's bench and kit, here with the room's olive steel frame, an upright with a top bar, a brown panel, the monitor and keyboard on an arm at the left, and the laser and label printers on a shelf at the right. An electrical panel and an orange step ladder are to its left, a white wall cabinet to its right.
    - **Left wall, toward the exit:**
      - grey double furnace doors (shut)
      - brooms and a wet floor sign
      - the conference room's open doorway, then its black door with a small window, standing open
      - the conference room inside: wood-look floor, a black wall, a TV, a credenza, a black and wood table, black chairs
      - the closet, an open doorway into a storage room with shelving and a file cabinet
    - **The exit** is a single glass door in a grey frame with a full glass sidelight (blue tape at its edge) and an EXIT sign. It opens onto the landing over the warehouse, with a yellow rail and a block half wall.
    - **Right wall:** wire shelving and two rolling whiteboards near the pack station, then a bank of cubicle kiosks (grey partitions, white counters, tan chairs), then the desk with two monitors and the beige lateral files by the far wall.
    - **The middle:** a boat-shaped table with eight tan stack chairs.
    - **The room:** speckled vinyl floor, 2x2 drop ceiling with LED panels and sprinkler heads.
    - Everything in the warehouse is hidden, the floor sound is off, and walls and furniture are solid. The menu offers parcel pack and AR. Picking any other module switches to the warehouse.
- **More realistic surfaces and light:**
  - Generated detail textures mapped in real-world size, so they never stretch: sealed concrete with saw-cut joints, block walls with mortar lines, kraft board, pallet wood grain, painted steel and ceiling tile.
  - Packing tape on carton tops.
  - Brushed stainless bench tops that reflect the room.
  - Pack benches are now a tan steel frame with a stainless top and a lower shelf (like the floor's), instead of a solid block.
  - Soft image-based lighting with filmic tone mapping.
- Tested: `test/room.mjs` checks the setting picker and the room menu. It confirms the room hides the warehouse and the forklift, keeps the pack stations, and blocks you at its walls. `test/flow.mjs` now also runs parcel pack and the pallet build in the training room (both PASS). Login was checked without test mode: name prompt, then "1. Look around", and a returning trainee goes straight to "1. Look around". **Not yet tried on a real Quest 3.**

## Lifting technique and better box physics (Andrew, 2026-11-30)
- **Lifting is checked** on every case in the physics steps (the pallet build, ship step 5, the controls check carry). Faults go in the report under "Lifting technique", once per case and kind.
  - **Low lifts and set-downs** (the case bottom under about 22 in) must be a squat. In the headset, your standing head height is learned as you work, and your feet are estimated from where your head is while you stand. A squat drops your head at least 0.38 m without it moving more than 0.45 m forward of your feet. Bending at the waist moves your head forward and is flagged: "bend your knees, back straight, hold it close, lift with your legs". On PC, press C to crouch; a low lift or set-down without crouching is flagged.
  - **Above the shoulders:** a case over 20 lb lifted or placed above shoulder height is flagged.
  - **Hold it close:** a case over 20 lb carried out at arm's length (more than about 0.65 m from you for over a second) is flagged.
  - **Still checked:** team lift over 35 lb (two hands), set it down without dropping (8 in) or throwing.
  - The first good lift gets a "Good lift: knees bent, back straight". The pallet-build intro and the step text teach the rules.
  - Not checked when seated, on a phone, or in AR. Twisting is not checked: the headset alone cannot tell turning your feet from twisting your back.
- **Better physics:**
  - A held case is still a real body. It is driven toward your hands rather than teleported, so it collides with and pushes other cases instead of passing through them.
  - Heavier cases follow more slowly (about 4 m/s for 10 lb down to about 1.6 m/s for over 40 lb), so weight is felt.
  - If a case catches on something, it is let go with a note to lift it clear.
  - On PC a case is carried at chest height until it is over its spot, then lowered, so it goes over the stack rather than through it.
- Tested (`test/place.mjs`):
  - **PC, real keys and mouse:** the seven-case pallet, crouching, lands every case where it was aimed and passes with no mistakes.
  - **Emulated Quest 3:**
    - The standing height was learned (1.65 m).
    - A squatted lift and set-down gave no mistakes.
    - A stooped lift (head up, hands at the floor) was flagged.
    - The two-hand 52 lb lift, the drop and the throw still behave.
  - **Not yet tried on a real Quest 3.**

## The pack line, from Andrew's whiteboard (2026-11-30)
The pack area is now one east-west line, as on the whiteboard. The floor plan otherwise stays as approved.
- **Conveyors:**
  - A low takeaway conveyor runs from truck pack at the west end, past PK03 and PK04. It stops at the walkway and carries on east of it.
  - An overhead tote conveyor runs the whole line, with chutes down to every station. At the east end it turns north toward the flow racks.
- **Parcel stations face both sides of the line:**
  - South side: PK03 and PK04 (the modules' stations, unchanged), then 5 to 9 past the walkway.
  - North side: 17 and 16 west of the walkway, 11 to 15 past it.
  - Each station has a tan steel frame and stainless top, a box shelf, a monitor, printers, a scale plate, a chute, a dunnage machine, a blue lift table with totes, a mat and its number. Packers work a few of them.
- **Truck pack:** three stations at the west end. PK10 (the ship module's station) is south of the line, two more are north of it, and the Pack Supply cart is between truck pack and parcel.
- **Raised conveyor:** from the west end of the line, overhead across the main aisle to the outbound dock.
- **Boxes:** raw box storage south of the east end of the line, replacing the east storage racks that stood there.
- **Unchanged:** the Lead Hub stays north-west of the line with staging behind it. On the whiteboard it sits more directly north of truck pack; it can be moved if that matters.
- Tested: every module still passes (`test/flow.mjs`), every module's start spot is still clear, and the forklift's charging area still has a way out to the main aisle.

## 3D guides and believable light (Andrew, 2026-11-30)
- **The guides are 3D now:**
  - The floating target arrow is a solid, lit arrow (head and shaft) that spins.
  - The floor chevrons are thick extruded chevrons hovering just above the floor.
  - The halo rings and the green "done" burst are 3D rings.
  - The arrow at the edge of the view is a 3D arrow.
  - The scanner's laser is a thin 3D beam instead of a one-pixel line.
- **Light and shading,** within what a Quest can run:
  - Soft contact shadows under everything that stands on the floor, in the warehouse and the training room.
  - Soft pools of light on the floor under the ceiling lights and LED panels.
  - A little haze for depth in the warehouse (none in the training room).
  - A warmer overhead light with more contrast.
  - On PC, real shadows from the overhead light around you. In the headset they are off to keep the frame rate; the contact shadows and light pools still show.
  - Automated tests run without real shadows (software GPU) unless the page is opened with `?test&shadows`.

## AR round 2 and the board on the fist (Andrew, 2026-11-30)
- **AR is one tap from the start:**
  - "AR at my real station (Quest)" is on the first screen of the controls check, on the setting picker, and is button 1 of the menu.
  - "AR staged: virtual items on my bench" is next to it.
- **The board rides on your left wrist when you want it:** raise your left wrist (the wrist dock shows) and close your fist (a tracked fist, or the grip held on a controller). The board snaps about 0.5 m above the wrist, above the wrist menu, and follows your fist around. Open your fist and it stays where it is. X brings it back to the usual spot in front of you. It does not trigger while that hand holds a case.
- **Mark your whole station in AR:** the bench, where totes arrive and the outfeed, then:
  - the screen, keyboard and scanner
  - the label printer and the packing list printer
  - the numbered boxes on the shelf (#2, #3, #4, #6, #8)

  The keyboard, printers and boxes can be skipped ("Skip: not at this station"). Each step's green arrow and Done button go to the right marked spot (the label printer for labels, the #3 boxes for the box, the scanner for scans, the screen for EWM). If a spot was skipped, they fall back to the bench.
- **Nothing virtual shows in AR unless it is yours:** the warehouse, the training room, trucks, cartons and scanners stay hidden, every frame, even when a step would turn them back on. Before, starting a module re-showed some of them. The virtual scanner in your hand is hidden too (you hold the real one).
- **The training room** had the same leak (starting a module could re-show warehouse props such as a scanner or cartons). It now keeps them hidden.
- **AR staged:** mark the station the same way. The virtual PK04 kit is then lined up with your real bench (bench to outfeed is the back of the bench) and placed on your marked spots: the scanner, the screen, the packing list at the list printer, and the boxes on their shelf marks. The tote, product, boxes and scanner are grabbed with your hands, the screen keys are touched, and the virtual scanner scans. It runs the full Kaizen 03 parcel steps.
- Tested in the Quest 3 emulator (`test/ar2.mjs`):
  - **Buttons:** AR is on the first screen, the picker and the top of the menu.
  - **Hiding:** in AR nothing of the building or room shows. In the training room, warehouse props stay hidden after a module start.
  - **Staged:** the virtual scale plate lands on the marked bench (0 cm off), the scanner on its mark (2 cm) and the screen on its mark (5 cm).
  - **Board:** it followed the fist 0.52 m above the wrist and stayed put when the fist opened.
  - **Not yet tried on a real Quest 3.**

## Screenshots, recording and voice (Andrew, 2026-11-30)
- **Voice:** say "take a screenshot", "record" (or "start recording"), "stop recording", or "bring the board". Turn voice on from the wrist ring (Voice) or the menu.
  - **PC:** Chrome and Edge use the browser's own speech recognition.
  - **Quest:** the Quest browser has none (as far as Meta's developer forums show), so a small on-device English recogniser (Vosk) listening only for these commands loads once when voice is turned on, about 40 MB from this site. Nothing you say leaves the headset there.
  - The model is downloaded during the server build (`Dockerfile`), not stored in the repo.
- **Also by hand:** the wrist ring has Screenshot and Record / Stop recording, and on PC F9 takes a screenshot and F10 starts or stops recording.
- **What is captured:** your view, rendered again: 1920x1080 screenshots and a 960x540 video at 24 frames a second, in the headset as well. A white flash and a click mark a screenshot, and a red REC shows while recording.
- **Where it goes:** each capture is kept on that device (the **Captures** button on the page lists them, to download or delete) and a download starts as well.
- Tested (`test/cap.mjs`):
  - **PC:** voice "take a screenshot" saved a full-contrast PNG, and "record" / "stop recording" saved a video.
  - **Emulated Quest 3:** both again, from the headset view.
  - **Quest-style voice:** with the browser's recogniser removed, the on-device one loaded and listened to a fake microphone.
  - **Not yet tried on a real Quest 3:** the microphone prompt and real speech there are untested.

## Trainer tools and shared setups (Andrew, 2026-11-30)
- **Trainer tools** (last button of the menu) need the trainer PIN: a form on the page, a keypad on the board in the headset. The PIN is the repo secret `ARDENVT_TRAINER_PIN`, copied to the Fly secret `TRAINER_PIN` at deploy. It is never in the code. Ten wrong PINs lock that address out of trainer tools for 5 minutes. Without the secret set, trainer tools say so and cannot save.
- **Lay out the training room:** the room's furniture is in movable pieces: table and chairs, two whiteboards, wire shelving, the supply shelf, the PC kiosks, the desk, the file drawers, the boxes and panel, the appliance carton, the step ladder, the brooms and sign. Walls, doors and the pack station stay put.
  - **Headset:** grab a piece (grip or pinch) and carry it; it turns with your hand in 15-degree steps.
  - **PC:** E or click picks it up, aim, R turns it, E or click sets it down.
  - Each piece's solid follows it. Then **Save the layout for everyone**, **Undo my changes**, or **Back to the original layout**. Every visit loads the saved layout.
- **Save an AR station for everyone:** start AR at the station, mark it fully, then save it from trainer tools. It is saved in the bench's own frame (from the bench toward the outfeed). Anyone else then marks only the bench and the outfeed, and every other spot (screen, keyboard, scanner, printers, boxes) is filled in from the shared setup. **Clear the shared AR station** removes it.
- **Everyone's records:** every completion report (from every device) is also sent to the server. Trainer tools list them all, with CSV export on the page and a per-person summary on the board.
- **Controls check at start on this device:** a trainer can turn the login controls check off on a demo device.
- **Captures on this device:** opens the capture list.
- **Server:** a small Node service (`deploy/api.js`) runs next to nginx in the same container. nginx only lets signed-in users reach `/api/`. Data lives on a 1 GB Fly volume (`ardenvt_data` at `/data`); the deploy creates it the first time and replaces the old machine so it can mount it. Reading setups and sending records needs only the site sign-in. Saving setups and reading everyone's records needs the PIN.
- Tested: `test/trainer.mjs`, through a local nginx with the real config in front of the store, covers:
  - **PIN:** wrong refused, right accepted.
  - **Room layout:** the table moved and turned with E and R, saved, and loaded on a new visit, with its solid moved too.
  - **AR station:** a trainer's marks were saved, and another visit marking only a turned and moved bench and outfeed got the screen exactly where it belongs.
  - **Records:** a finished run appeared in everyone's records, and they are refused without the PIN.
  - **Not tested:** the container build itself (no Docker here) and a real Quest.

## Palm gestures and a cleaner wrist menu (Andrew, 2026-11-30)
- **The board lives in your left palm:**
  - Hold the hand out palm up and open, and the board pops up over your palm and follows it.
  - Close your hand and it locks where it is; drop your hand and it stays.
  - Palm up again and it snaps back to your hand.
  - X still brings it in front of you.
  - This replaces the closed-fist version.
- **The wristband shows when the back of your left hand is up** (and you look at it). It has your step and the Menu button for the round menu.
- **On controllers** (matching Brenai): roll the left controller a quarter turn either way for the board. A firm grip with the trigger loose is a closed hand. Hold it normally and look at your wrist for the wristband.
- **The round wrist menu is trimmed:**
  - **Removed:** Board here (the palm does that), Pull to move (retired: walk with the stick or for real), and Comfort vignette (now always off, so the view looks like real life).
  - **Left:** Hide board, Busy floor, Guide arrows, Screenshot, Record, Voice, Leave module (Main menu outside a module), Close.
- **The controls check teaches it,** with three headset steps after "Touch a button": "The board in your hand" (palm up), "Leave the board there" (close it), and "Your wristband" (back of the hand up).
- Tested in the Quest 3 emulator with a tracked left hand (`test/palm.mjs`):
  - The board followed the open palm, locked when the hand closed, stayed when the hand dropped, and came back on palm up.
  - The wristband showed with the back of the hand up and not with the palm up.
  - The three tutorial steps advanced on the real gestures.
  - **Not yet tried on a real Quest 3.** The palm direction for tracked hands follows the WebXR joint convention (the wrist joint's -Y leaves the palm). If it feels reversed on the headset, it is one setting to flip.

## AR practice station, the tote outline, QR labels, team notes, points (Andrew, 2026-11-30)
- **AR practice: a virtual pack station on your table** (menu button 2, and on the setting picker):
  - Two steps instead of thirteen. "Where your station goes": tap **Use the table I am looking at** (it uses the Quest's own room setup to find the table where you look), or touch the spot. Then "Which way it faces": tap **Facing me**, or touch the back of the station.
  - The virtual PK04 kit then appears on that table and you run the full parcel steps with your hands: scale, scanner, screen, tote, product, boxes, packing list, tape.
  - If a trainer saved a shared AR station, its spots are used for the kit.
- **The tote outline (AR at a real station):** a see-through blue tote (labelled with its HU) sits where totes arrive. Grab the real tote. With your hand on it (grip, pinch or a closed hand) the outline moves and turns with your hands, so it follows the real tote. Set the tote on the bench and the tote step completes by itself. The headset cannot see the tote, so the outline follows your hands, not the tote.
- **QR labels (experimental):**
  - Trainer tools has **Print QR labels for a station**: one 4 cm code per spot (bench, totes in, outfeed, screen, keyboard, scanner, both printers, #2/#3/#4/#6/#8 boxes), encoded "ARDEN:spot".
  - In AR, any "Mark" step has **Read QR labels instead**. The page asks for the camera, reads the labels you look at, and marks those spots.
  - Per Quest developers, the Quest browser gives web pages the passthrough cameras as an ordinary camera feed. It gives no camera calibration, so the spot is an estimate (a few inches) from the head pose and the code's printed size; touch the spot to correct it.
  - Codes are read by the browser's own QR reader where it has one, else a small reader (jsQR).
- **Team notes on steps:** trainer tools has **Notes on steps (shared with the team)**: pick a module and a step, write a tip, save. The note shows under that step on the board for everyone. Pack notes also show in the AR versions. Written on a PC, tablet or phone.
- **Points:** each step done right first time is worth 10 points (3 with a mistake), and a check-off adds 50. Points show at the bottom of the board, and the end of a run shows the total and a level (every 500 points) per trainee, saved with the record.
- Tested (`test/ar3.mjs`, Quest 3 emulator):
  - **Notes:** a shared note showed under its step.
  - **Points:** they counted.
  - **QR:** a drawn label was read as "ARDEN:screen" and placed.
  - **Quick station:** one mark and "Facing me" put the virtual scale exactly on the mark, with all 15 kit pieces.
  - **Tote outline:** it appeared at the tote spot, followed a gripping hand to the bench, and completed the tote step on release.
  - **Not tested:** "Use the table I am looking at" (the emulator has no room setup) and real camera reading; both need the headset.

## Supervisor dashboard (Andrew, 2026-12-01)
`dashboard.html` (Trainer tools, "Supervisor dashboard", or ardenvt.fly.dev/dashboard.html) shows every trainee's completion reports from every headset and computer. It sits behind the site password and the trainer PIN.
- **Filters:** period (7 / 30 / 90 days / all), module, mode (practice, check-off, AR), and a name search.
- **Headline numbers:** trainees active, runs, pass rate, check-offs passed, safety calls, average run time.
- **Training matrix:** each trainee against each module. Each status has an icon and a word, never color alone:
  - **Signed off:** a check-off passed.
  - **Practising:** passed in practice.
  - **Needs help:** the last two runs did not pass.
  - **Safety call:** a safety call in the last run.
  - **Blank:** not started.
- **Where the team struggles:** ranked bars of the steps with the most mistakes (hover for how many trainees and the fix), and of the skill areas (lifting technique, box placement, device entry, safety...).
- **Runs per day,** and **points leaders**.
- **Recent runs:** a table, newest first. Click any name for that trainee's history: status per module, best scores, and what to work on from their latest run.
- **Export CSV** of the filtered runs. Light and dark follow the device setting.
- Tested (`test/dash.mjs`) with 70 made-up runs through the local store:
  - a wrong PIN is refused
  - the numbers, the matrix and both bar charts render, with hover tooltips
  - the 7-day filter works
  - the drill-down and the CSV work
  - light and dark modes were checked

## Layout editor: warehouse map and station layout (Andrew, 2026-12-01)
`layout.html` (Trainer tools > Warehouse map editor, or open it directly; works on a phone or PC).
- **Warehouse map.** The 3D warehouse is split into 48 movable areas (racks, cantilever, flow racks D600-D800, VA, Slow Moving, maintenance, offices, dock doors, each pack station on the line, the conveyors, raw boxes, Lead Hub...). Drag one to move it, turn it with the blue handle, or remove it. Add pieces: pallet rack, cantilever, carton shelving, flow rack, raw box rack, pack station, floor or overhead conveyor, staging lanes, wall, glass wall, dock door, floor zone, hanging sign, desk, work table, pallets, office, map-only note. Their walls for walking move with them.
- **Locked parts** (red hatching) are the ones the lessons use: Pallet Land training aisle, induction, flow rack zone D, handhelds, PK03/PK04, PK10, Door 4, Pick hospital, receiving drop, chargers, THOR parking. Dragging one saves a note of where it really is; the lessons move with it in a later update.
- **Staging lanes** are named like the floor signs: E00-01 to E00-09 sit in the old staging strip. E02, E03, E04 (9 each) and E05 (4) wait in the editor's "Not placed yet" list until you drag them in. Each lane has a head post with a scannable `LANE-E00-01` label, a hanging sign and a floor number. The Ship lesson stages in whichever lane is closest to the Lead Hub.
- **Preview in 3D** opens `index.html?floor=draft` with this device's draft. **Save for everyone** (trainer PIN) stores the shared setting `floorMap`; everyone gets it the next time they open the trainer. **More > Copy** gives the map as text to send to the developer.
- **Station layout ("what good looks like").** Where everything sits on a pack station, seen from above, measured from the middle of the bench's front edge, with heights. Saved as the shared setting `station`. Default: PK04.
- `floor-base.json` (the editor's top-down pictures, area list and defaults) is built by `test/floorbase.mjs` from the running app; rebuild it when the warehouse code changes.

## AR table setup and a natural practice station (Andrew, 2026-12-01)
- **Find your table**: tap "Use the table I am looking at" (the Quest's own room setup gives the table's real edges; the edge nearest you is the front), or touch the front-left and front-right corners with a fingertip and pinch (either order). That replaces marking 13 spots.
- Everything else comes from the station layout. **Check the station**: at a real station, pinch a green mark and drag it onto the real thing; in the practice station, grab any virtual item and move it. A trainer can save what is on the table as the layout for everyone.
- **Practice station**: the virtual kit sits on your real table turned to face you, at the table's real height. Things that are off the table in the layout get a virtual stand, a box shelf or a short outfeed conveyor under them, plus a monitor stand.
- **Natural handling**: "Box on the scale" and "Send it" are now carried with your hand (not a tap). Let go at the right place and the item glides onto it; let go anywhere else and it stays there, upright, resting on whatever is under it (table, shelf, another item, the floor), so you can pick it up again. Before, it jumped back to where it started.

## From the floor walk videos (Andrew, 2026-12-01, Drive Walkthru2)
- **Parcel stations** rebuilt like station 5 in the video: Ranpak on a pole at the left, laser and label printers, the monitor on an arm, keyboard and trackball on an arm, the ball-top scale plate in front of rollers, the scale display and PC tower on the number post, a shelf above with #8 boxes, flat boxes, sleeves and mailers, totes down a chute at the right, and the blue lift table in front on the aisle side with the packer between.
- **Default station layout** (AR) is now station 5 from the video, not PK04.
- **Lane groups** can carry a carrier sign (FedEx, Canada, Fastenal...) like the hanging signs over the staging by the dock doors.
- **Lead Hub** desks are yellow work tables like the video.
- **Nothing overlaps, nothing cramped**: `test/overlap.mjs` checks every walk footprint. Stations are 3.15 m apart; the Slow Moving racks, VA, raw boxes (now east of the controls-check area), the pack supply cart, order picker parking (now on the south wall by the outbound dock) and the east storage racks moved in the default map; the induction pallet moved off the ball table; building columns leave themselves out wherever something stands within about 0.55 m (rechecked after every map change). The only gaps under 0.55 m left are stations 16 and 17 backing onto the PK04 conveyor they feed.

## The station like a packing sim (Andrew, 2026-12-02)
Modelled on the VR packing sim Andrew pointed to (Hard Hat Immersive's "Efficiency Unboxed", seen from his screen recording), with our station and our Kaizen 03 steps, in the pack module and both AR pack modules:
- **Packing sequence board** beside the station (in AR, beside your table): every hands-on step in order, ticking off green as you finish it, the current one in yellow. Shown when guide arrows are on.
- **The next thing glows yellow** (the box to take, the scale, the tape gun, the printer's label), under the arrow.
- **Where it goes**: while you carry something, a see-through outline shows where it goes; it turns green when you are there.
- **Real cartons**: the boxes are open cartons with flaps; "Tape it shut" folds the flaps in and tapes them; a new step **9. Shipping label on** has you carry the label from the printer to the top, upper-right corner; "Send it" and the carton rides the outfeed conveyor away.

## Lifting by hand, with weight (Andrew, 2026-12-02)
- Boxes and totes are not pinched any more. With tracked hands: open hands, palms flat on two opposite sides, or one hand under it and the other on a side or the top. No button. With controllers: both grips, controllers against the box. Product, packing lists and labels still go in one hand.
- While you hold it, keep your hands about as far apart as when you took it; spread them to let go. At the right place it glides in; anywhere else it rests on whatever is under it (bench, product, floor).
- Each thing has a weight (empty #3 carton 0.9 lb, packed 3.8 lb, totes 6 to 7 lb...). Heavier things trail your hands more and move slower, and controllers rumble harder.
- Picking up or setting down low (below about knee height) runs the knee check from the pallet build: bend your knees, back straight. Held out at arm's length when it is heavy is flagged too.
- Fixed on the way: things let go of could float, because the "what is under it" check counted outline lines as surfaces.

## Walk by pointing two fingers (Andrew, 2026-12-02)
With tracked hands, point your index and middle fingers (ring and pinky curled) with either hand: after a quarter second you walk the way they point, at an easy walking pace. Curl them to stop. It does not walk while you are carrying something. The older gesture (right finger gun with the thumb down, left fist) still works.

## HATS: Hubbell Arden Training Systems, the start flow (Andrew's storyboard, 2026-12-02)
1. Black, the HATS logo fades in, "Welcome to Hubbell Arden Training Systems (HATS)" wipes in left to right, then sign in with your name and PIN (4 to 6 digits). New people set up their PIN there; next time the device remembers the name and asks for the PIN only. PINs are kept salted and hashed on the server (`/data/users.json`); 10 wrong PINs lock that address out for 5 minutes; a trainer can reset a PIN in Trainer tools.
2. "Start in the headset" opens one passthrough session: black fading to your real room, "Welcome, <name>" for about 8 seconds (or Continue).
3. "Would you like to configure before proceeding?" Yes runs the controls check and setup; No goes on.
4. What would you like to do? Train / Settings / Report. Settings has the place (warehouse or training room), guide arrows, voice, busy floor, the controls check, the Gemba waste hunt, the full module list, trainer tools and sign out. Report shows your runs, points, level and best scores.
5. Hubbell Training: Inbound (forklift), Safety (greyed out: no stand-alone lesson yet), Pick (THOR, flow rack, induction), Lift (build a pallet), Pack (parcel, truck pack), Go back. In the training room only what is there can be picked.
6. The training, then Virtual (3D room) or Live (AR view). Live exists for Pack (a real station, or virtual items on any table); for the rest it is greyed out. In the headset it is one session: Live is your room, Virtual covers it with the 3D one, and the menus come back in your room.
7. Assist (the next thing glows; you work freely, no reading, no quiz, no score) or Train (step by step, scored), plus the graded Check-off.
- Every training starts with a safety card for that job.
- The HATS logo floats in the bottom right corner, on the page and in the headset. The menus are see-through with pill buttons.
- On a Quest the old "first tap starts VR" shortcut no longer fires on the intro (it used to open a plain VR session before the passthrough one).

## The scanner trigger (Andrew, 2026-12-02)
- Every pull of the trigger fires the red beam and the trigger on the scanner moves. A barcode in the beam gets the scanner's good-read beep and a buzz, then the system answers (the field fills, or you are told it is the wrong code). Nothing in the beam: a quiet click, no read.
- Controllers: the trigger. Tracked hands: hold the scanner with your index finger out, then curl it.
- Fixed: on tracked hands the trigger could not be pulled at all (a hand around the scanner is a fist, and fists were ignored). The second tote at PK04 sat right behind the first, hiding its label; the lead now sets it on top of the first one (also in the AR practice station).

## Real hands and better touch (Andrew, 2026-12-02)
- Hands: the W3C Immersive Web generic hand model (`hands/left.glb`, `hands/right.glb`, from the open-source webxr-input-profiles project, MIT licence, hosted with the app) in a skin material. Tracked hands move its 25 bones straight from your joints; on controllers it follows the trigger and grip curls. Settings > Hands picks the skin tone (light, medium light, medium, tan, dark). In the passthrough (Live) view you see your own hands, so only the faint outline hands show there.
- Touching the board: the button under your fingertip lights up (with a small tick) when your finger is within about 5 cm in front of it, before you press. A press counts when your fingertip comes through the face, even a quick jab that goes right through, with a little give at the edges.
- Touching things: the fingertip zone is 3 cm (was 1.5 cm), with a light tick as you get near the right thing, and a click when it counts.

## Full screen, menus in your line of sight, a nudge to look the right way (Andrew, 2026-12-02)
- The intro goes full screen on your first tap or key (browsers do not allow it without one).
- In the headset, every HATS menu comes up straight ahead at eye height (a few cm below), at arm's reach, re-centred on each new screen.
- All through: when what you should look at (the next target in a lesson, or the board) is out of view, an arrow at the edge of your view points to it, and every few seconds a soft ping comes from that direction. The board still glides back in front if you turn your back on it.

## Live feedback round (Andrew, 2026-12-02, in the headset)
- The scanner: close your hand around its handle to pick it up (a fist with tracked hands, the grip on controllers); no pinch needed. It sits in your palm, handle down, barrel pointing where your hand points (it used to float beside the hand, turned sideways). Open your hand to put it down (controllers: squeeze the grip again and let go); it rests on whatever is under it, and a fist on it picks it up again. So "use the keys" steps can be done with the scanner put down.
- Pulling the trigger lights the scanner's window and puts a small square of red light where the beam lands.
- Boxes: a dropped box does not count. Let go more than about 5 in above where it would land and it goes back to where it started (a mistake on the report); set it down on its spot to finish the step. The controls-check box and the pallet-build cases: dropped or thrown, they go back to the start too, and the step waits.
- No one-handed side grabs: a case lifts with two hands (palms on the sides) or one hand under it. Pinching does not lift boxes.
- The wrist card sits on the back of the wrist (4.5 cm up, like a watch) on tracked hands, and higher on controllers; the floating buttons above it moved up to clear it.

## Floating glass, solid things (Andrew, 2026-12-02)
- The lesson board and the wrist card are floating dark glass now (see-through, white text, a yellow title, pill buttons), not a white card with a black top: easier to read from a distance.
- The wrist menu closes by itself when you look away from it and lower that hand.
- Solid things: your drawn hand stops at the surface of solid things (a printer, a bench, a box) instead of going through, while your real fingertip still touches what it reaches. Walking your body into a rack, a bench or a wall in room-scale holds you at its edge (your body is taken as about 20 cm behind your head, so leaning over a bench is fine). The board does not settle inside a rack or a wall. In the passthrough (Live) view none of this applies (you see the real room). The controllers are hidden when the real hands show.
- The HATS logo sits further into the lower right corner (page and headset).

## Arranging the AR practice station in the headset (Andrew, 2026-12-02)
- On "Your virtual station" (and any time after, from Trainer tools > Arrange the practice station), pinch or grab anything on the station with one hand and drag it; let go and it rests on what is under it, and the stands, box shelf and conveyor are built again around the new spots.
- "Save this layout for everyone (trainer PIN)" is always on that screen; in the headset it asks for the PIN on the keypad. The saved layout is the shared station layout (also in layout.html, Station tab, where More > Copy gives it as text).

## The AR practice station is one set piece (Andrew, 2026-12-04)
- No more placing it on your table with little stands under things: a whole virtual pack station is built in front of you at bench height, facing you. One long stainless bench on a tan frame with a lower shelf and a mat; the overhead shelf for boxes and mailers; rollers where totes come in; the Ranpak on its post; the screen on its stand; the outfeed conveyor behind.
- "Your practice station": drag anything on it with one hand; "Move it to where I am looking"; "Use my real table instead" (the old way); "Save this layout for everyone (trainer PIN)". The bench grows to fit wherever you put things.
- The shelf above the bench is about 1.75 m off the floor (0.85 m above the bench top, above the screen), in the AR set piece and the 3D parcel stations. Layouts saved with the old, too-low shelf are lifted to it.
- Pinch handles (yellow balls) on the set piece, shown in "Your practice station" and while arranging: SHELF HEIGHT (0.3 to 1.3 m above the bench; boxes on the shelf ride with it), SHELF END left and right (width), BENCH END left and right (width), BENCH HEIGHT (0.7 to 1.1 m; everything rides with it). Once you touch a handle the sizes are fixed (no longer worked out from where things sit). They are saved with the layout as `piece` {sy, sx0, sx1, bx0, bx1} plus bench.h; the layout editor keeps them. Test: test/handles.mjs.

## Props that read as what they are (Andrew, 2026-12-04)
- The pack station props are built to look like the real things: the handheld scanner (dark head, yellow stripe, rubber boot round the red window, pistol grip, yellow trigger, green ready light; it stands on its grip), the pistol tape gun (tan roll on a red frame, handle, blade), the printer (grey body, output tray, paper in the back feeder, panel and ready light, front facing you), the paper (dunnage) machine (kraft roll in a cradle, blue converter head, crumpled paper out of the front chute), the scale (dark base, stainless platter, tilted display pod), an open blue tote with a lip and hand holes, full of product until you unpack it, and the product as small white boxes with a blue band and a WIRING DEVICE label.
- While you set up or arrange the AR station, each thing has a name tag over it (SCALE, TOTE, SCREEN, SCANNER, PRINTER, TAPE GUN, PAPER, #2-#6 BOX, OUTFEED).

## Placeholders to confirm
- Box sizes #2-#6 and the product dimensions in Pack step 4.
- Forklift capacity plate (5000 lb @ 24 in), truck type (sit-down counterbalance). Arden's reach trucks are not modeled.
- Dock lock / loading content is generic.
- English only. The pack station app is EN/ES; Spanish text is the next obvious add.

## The default station, from the station photos (Andrew, 2026-12-04)
- One station model (`stationSet`) is used for the AR set piece, PK04 in the warehouse and the line stations, so they all look the same and match the real stations:
  - The bench is 2.05 m long and 0.9 m high. The left part is flat with the black scale, then a diagonal crease, and the right part slopes up (about 13 degrees) to the back, where the tote chute from the tote line lands. The tote sits on that slope.
  - A side shelf on the left holds the big laser printer and the label printer. The packing list comes out on the laser printer, the shipping label on the label printer. Flat #4 and #6 boxes stand under it, and a packing-list label roll hangs on a rod.
  - The monitor is on a post, with the keyboard and trackball on an arm.
  - The shelf above (1.75 m) has flat boxes standing up, mailers, the PC tower, shelf-edge labels and the scale read-out hanging under its front edge.
  - Rollers behind the bench take finished cartons. On the line, the long takeaway conveyor does that job.
  - The paper machine is on its post at the back right.
- Layouts saved for the old bench (v1) are ignored. The new default is v2.
- Boxes come folded flat:
  1. Pick the box.
  2. Take the flat box down with both hands and stand it on the scale.
  3. Open it: put both hands on its sides (or tap it) and it pops open, with the bottom flaps out.
  4. Tape the bottom with the tape gun.
  The rest of the steps are as before. Carton states are `cartonState(c, 'flat' | 'open' | 'bottom' | 'closed')`. Test: test/fold.mjs.
- Holding is steadier: a two-hand hold lets your hands drift a bit more (9 cm wider, 15 cm closer) and allows 0.3 s of looser grip before the thing drops. Big things (totes, boxes) still need two hands. Small things (product, packing list, label) take one.


## The sign-in in 3D, and no early glimpse of the warehouse (Andrew, 2026-12-04)
- A black cover (with the HATS bulb, softly pulsing) is in the page from the first frame. It stays until the intro is up, so the 3D warehouse never shows while it loads. The intro itself covers the warehouse until you are signed in and it fades out.
- The intro has its own small WebGL scene behind the sign-in card:
  - The HATS bulb is a thick 3D badge that flies in from the dark and turns toward your pointer.
  - Cartons drift past over a dark warehouse floor with yellow lane lines.
  - The card is frosted glass that tilts with the pointer.
- The scene stops and is freed when the intro goes. If WebGL is not available, the flat logo is used.
- Test: test/intro3d.mjs samples the page while it loads (the warehouse should never be exposed) and takes a picture.

## Forearms on the hands, a better scanner (Andrew, 2026-12-04)
- The skinned hands have a bit of forearm. It starts tucked into the wrist, runs about 24 cm toward the elbow, gets wider, and fades out over its last half. It follows the skin-tone setting.
- The scanner is built from a smooth side profile (extruded with rounded edges) instead of boxes:
  - a rounded head
  - a black rubber nose around the red window, with a yellow band
  - a pistol grip leaning back, with a rubber pad
  - a yellow trigger, which moves when you pull it
  - a green ready light
- The same model is used in your hand, on the bench and at the line stations. The grip sits where the palm pose expects it.

## Real box handling, the paper machine, monitor mounts, designer stands, back rollers (Andrew, 2026-12-04)
- Palm detection uses the true middle of the palm (half way from the wrist to the middle knuckle, on the skin), not the pinch point between thumb and index.
- Squeezing from the sides counts even with the palms pressed into the box (up to 9 cm in). Cupping one hand under it works, with the fingers reaching past the bottom edge.
- Weight: a filled carton (3 lb and up) held only by its sides needs both palms pressed in and straddling its middle. Both hands up at one corner never holds. Ease off the squeeze (hands more than 4 cm further apart) and it slips. It sags in your grip with its weight (less when cupped), lags your hands and has a speed limit, and the controllers rumble harder.
- The paper (dunnage) machine is one movable unit: a five-wheel caster base on the floor, a pole, the blue head with its roll on top facing you. It stands to the right of the bench.
- The monitor snaps to one of two mounts when you let go of it in designer mode: an arm hanging from the shelf (when nearer the shelf) or its own stand on the bench (when nearer the bench). The keyboard and trackball arm has its own post at the back.
- Designer mode only (arranging the AR station): let go of something in mid-air and it stays at that height. A riser appears under it on the bench or a shelf, or a small table with legs to the floor anywhere else. Saved with the layout. Let go just above a surface and it settles onto it. Outside designer mode, things drop as before.
- The output rollers run along the back of the bench (left part, behind the flat section) and the drop spot is their middle.
- Test: test/designer.mjs.

## Station: the tote chute comes in from the right (Andrew, 2026-12-04)
- The infeed chute comes down from the tote line behind, turns, and runs in from the right side of the bench onto the high part of the slope. Nothing comes over the back any more.
- The paper machine (on its wheeled pole) now stands at the front right corner of the bench, out of the chute's way.

## Rider pallet truck: Raymond 8510 center rider (Andrew, 2026-12-04)
- No public Raymond training program for the 8510 was found: Raymond gives operator manuals and training through its dealers. So this module is built from Raymond's published 8510 facts (product page and product guide) and OSHA 29 CFR 1910.178 for Class III rider trucks. Your site's PIT program and the truck's operator manual win.
- Raymond facts used: 24 V, 6,000 or 8,000 lb, 9 mph empty and 6.2 to 6.5 mph loaded, 23 in walk-through platform with padded backrest, control handle with throttle controls, PowerSteer, Lift and Go (slow until the forks are raised), automatic slowdown in turns, programmable speeds, jog button, optional rear controls on the backrest for forks-first travel, OCSS floor sensors, battery discharge indicator with lift interrupt and hour meter, electric brakes.
- Not in Raymond's public literature, so taken from common rider pallet truck practice (check your truck's manual): where the horn and lift buttons sit on the handle, the red power disconnect and key switch positions, the exact braking feel.
- The authentic operating part: you step onto a drivable 8510 in RIDER PARKING (east end of the main aisle) and run it with real behaviour: throttle both ways, let go to brake, reverse the throttle to plug, steering from the drive wheel so the fork end swings out in turns, Lift and Go, slowdown in turns, slower loaded and forks first, forks that lift about 6 in, battery drain with lift interrupt, a live display (battery, hour meter, speed, messages), collisions with racks and people.
- The route: power up (disconnect, step on, key), brake test, Lift and Go, tractor first west along the main aisle (horn and a walking pace at the crosswalk), reverse forks first into the inbound pallet at receiving, lift (the pallet squares up on the forks), back east to STAGE 4, set it down, pull straight out, park, shut down.
- Also: a 9-point pre-shift inspection with a random defect, and questions on who may drive, riding position, tail swing, capacity, trailers at the dock, jog and no riders, shut-down and charging.
- Speeds for training: 5 mph empty, 4 mph loaded, 2 mph forks first, 1.5 mph with the forks fully down.
- PC: W / S throttle, A / D steer, R / F forks, H horn. Quest: left stick throttle and steer, right stick forks, A horn.
- Test: test/r8510.mjs runs the whole module and drives the route with the real controls (a simple autopilot).

## Frame rate pass (2026-12-04)
Measured with `node test/perf.mjs` (draw calls per frame, emulated Quest 3, both eyes):

| Spot | Before | After |
|---|---|---|
| PK04 | 1276 | 830 |
| Warehouse middle | 856 | 664 |
| Main aisle east | 2468 | 1378 |
| Receiving | 2490 | 1286 |

Triangles in the far views dropped about 65 to 70%.
- The areas' remaining static props (people at the stations, rollers, scanners, round parts) are merged one mesh per material, 2.5 s after load, leaving out anything that moved meanwhile or can be touched (`floorBatchMore`).
- The PK04 station frame is merged inside its own group (`bakeLocalLater`), so it still moves to the training room as one piece.
- The scanner model is about 1.5k triangles instead of 10.9k (it was drawn at every station).
- Small signs, labels and barcodes too far to read are not drawn (`labelCull`, a hidden layer; bigger signs stay longer).
Not changed: the trucks and the PK04 kit (they move or animate). Three.js r181 WebGL has no multiview, so VR still draws each eye separately.
