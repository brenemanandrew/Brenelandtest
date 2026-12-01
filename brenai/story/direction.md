# Off Season: where the game is going (Andrew, 1 Dec 2026)

Sorted from Andrew's notes. Not a build order on its own; the order is at the end.

## What it is
- Started as a test: can an AI be a co-creator in a story, so Wizra is someone to talk to rather than Andrew talking to himself.
- Now the goal is a real game: a structured, visual-novel-style story where the characters are driven by AI, can act on their own, and move the story along.
- Name: "Off Season" stays for now (open to change). The title screen art (the town illustration) stays either way.

## Two halves
| | The game (brenai.fly.dev) | VaM (Brene plugin) |
|---|---|---|
| Role | The main story: structured, visual novel | The close-up scenes: physically explore interactions with the characters |
| Camera | Mostly locked on important scenes, characters up front | Free, VR |
| Focus | Characters' animation, feelings, emotions | Presence and touch |

Both share one story save (Brenai's story routes), so what happens in one counts in the other.

## The opening (new game)
1. **Cutscene: the drive.** First person in his car. Only his hands on the wheel (turning a little) and the road going by. Simple low-detail mountain roads. Lo-fi music, melancholic in places, following the mood of the text.
2. **Floating text: his thoughts.** His rise to fame, how tired of it he is, how hard it is to go back to that world for book three.
3. **Margo in his thoughts.** How they met. One night together when book two was a bestseller: a one-off, not a relationship, and the story must not be built around it. Since then her disillusionment and frustration: enough is enough, get this book going or you are dropped.
4. **The town sign** goes by. Cut to black.
5. **The house.** Getting settled, sitting down at the computer, turning it on, researching, looking for a research assistant. This joins the existing start (TownHire, Wizra).

## How play works
- **Structured, not idle.** Always a clear next thing: no sitting around until a button is clicked by accident.
- **Talk freely** to the characters (typed or spoken); talk shapes how they develop.
- **Multiple-choice answers** at story moments, alongside free talk.
- **Characters move the story.** They can decide things, text, call, turn up.
- **Calls: they speak first.** When a call connects, the character opens the conversation (as Wizra already does in free mode); they do not wait for you.
- **Visual novel presentation.** Background, characters right in front of you, clearly visible when they talk, and you can respond to what they show. The camera changes with what is happening, but important scenes (the whole opening counts) are mostly locked and framed on the characters.

## Characters (changes to the cast notes)
- **Margo:** the one night after book two is backstory, told in the opening. She is not a romance route and the story is not about that night. What drives her now: frustration, the deadline, the threat to drop him.
- Wizra, Zoe, Belinda: as in `cast.md`.

## Content line (unchanged)
Adult themes, violence with weight; romance up to kisses and the morning after, no explicit scenes. The Margo night is implied, not shown.

## Suggested build order
1. **Story spine for the first days:** turn the opening days into a fixed sequence of scenes with a clear next step each time (what is on screen, who speaks, the choices, what unlocks next).
2. **Visual-novel scene view:** a locked camera mode for story scenes with the character large and centred, expressions and gestures driven by her lines.
3. **Calls where they speak first,** and characters starting texts and calls on their own in story mode (reusing Wizra's own-initiative code).
4. **The drive cutscene:** a simple mountain road in three.js, his hands on the wheel, the town sign, fade to black; the thought text over it; music.
5. **Music:** a few lo-fi tracks by mood (needs sourcing or generating; licence must allow use in the game).
6. **VaM side:** each place swaps the VaM scene and poses her for the scene, using the same story save.

## Decided (1 Dec, later)
- **Name:** left off for now (title screen and story bar show no name; `GAME_NAME` in `public/story.js` brings it back).
- **Drive:** watch only. You can look around; no steering, no leaving the car.
- **Narration:** Andrew records his own lines for the drive (`story/narration.md`); text only until then.
- **Music:** openly licensed lo-fi, one consistent sound (one artist or one set), melancholy where the story is.
- **Sound effects:** to be redone: softer, faded in and out, nothing abrupt.
