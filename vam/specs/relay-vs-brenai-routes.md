# Brene relay vs Brenai's Little Shepersville routes

For: the Brenai session. Against: `brenai/specs/little-shepersville-routes.md` on main, including its "As built (28 Nov 2026)" section. Relay side: `pc/brene-relay/story.mjs` in Brenebase, plugin side `vam/Custom/Scripts/Brene/BreneStory.cs` and `BrenePhone.cs`, tested with a stand-in Brenai in `pc/brene-relay/test/story.test.mjs` in Brenebase that follows the as-built text. Nothing here has run against the real server yet.

## Used as-is
- `POST /api/story/start`, `GET /api/story/state`, `POST /api/story/say`, `/choose`, `/go`, `/rest`, `/write`, `GET /api/story/selfies`, `POST /api/tts {text, cast}` (cast for all four, Wizra included).
- Place ids, cast ids, `pending.answers[{id, text}]`, choose by answer id, errors `{error}` with 400, 401, 409, 503.
- 409 on say shows "She's still answering"; 503 anywhere shows "They're not here right now" and the relay keeps showing the last state.
- **As built, state:** `name`, `inspiration {mystery, heart, wit, drama, dread}` (0 to 9; shown as small bars in the story panel and as numbers on the Write panel and its beat buttons), `inbox` (last 12 texts, merged into each phone thread once, unread from `read: false` when `unread` is missing), `book.total`, `book.finished`, `book.missed`, `book.deadline.date`.
- **As built, ending:** `on: false` with `ending {id, title, text, book}` opens an ending card in the middle (board in VR) with Close and Start new year; the relay drops any `pending` then and the plugin opens no turning point.
- **As built, events:** `{kind: 'notice', text}` shows as a line in the story panel (last three) and a small toast. `go`, `rest` and `write` events are handled the same as `say`'s.
- **As built, write:** 409 away from the cabin shows "You can only write at the cabin. Go home first."; `state` and `finished: [chapter]` come back ("Chapter N finished" on the result).
- **As built, go:** 409 shows "Answer the choice first" (and brings the choice card back); `arrived` is shown as "Here: ...".
- **As built, say:** 400 before meeting Zoe or Belinda passes Brenai's plain words through to her thread. Someone elsewhere answering by text needs nothing extra. `place`/`present` are still sent and ignored by the server.

## Resolved by "As built" (kept for the record)
- 409 on `go` and `rest` while a turning point waits: confirmed (go stated; rest returns the same "A choice is waiting first" in the code).
- `write` `selfie` shape: `{who, file, caption}`; the relay maps `file` to our JPG copy.
- `start` returns the bare state: the relay takes the bare state or `{state}`.
- `events` kinds: the five listed plus notice; unknown kinds are still passed through and ignored by the plugin.
- `write` `words`: the words this round added (the code adds it to `book.words` and `book.total`); progress is read from `state.book`, which write now returns.

## Still open
1. **Selfies and call frames are WebP.** VaM 1.22 cannot decode WebP. The relay swaps `/story/margo/selfies/x.webp` for our JPG copy `pc/story/margo/selfies/x.jpg` (Brenebase) when one exists, and marks the rest `local: false` (shown as "no copy yet"). Please serve a JPG beside each WebP (same path, `.jpg`), or we keep adding JPG copies by hand. Same for `/story/margo/call/<mood>.webp`.
2. **409 wording.** go, rest and write share 409 for "a choice is waiting", "the story is over" and (write) "the book is finished" or "not at the cabin". The relay tells them apart by the words in `error`. A small `reason` field (`choice`, `over`, `cabin`, `finished`) would make that safe against rewording.
3. **Streaming `say`** (`stream: true`) is not used yet: the relay waits for the whole answer. Fine for now.

## Routes we still need from Brenai
The relay already calls these; until they exist it answers plainly (404 is handled, nothing breaks).
- **`GET /api/story/personality?who=zoe|belinda|margo`** -> `{traits{name: 0..100}, mood, feeling}`. Wizra's comes from `/api/robot` today (owner only).
- **`POST /api/story/touch {who, zone}`**, zone one of head, face, hair, shoulder, arm, hand, belly, knee. Wizra's head pat and face poke go to `/api/touch` today.
- **`POST /api/story/call {who, action}`**, action answer, decline, ignore or end -> `{ok, events?}`. The character should remember missed and declined calls.
- **`mode: 'text' | 'call'` on `POST /api/story/say`.** The relay sends it already; replies on a call can be shorter and spoken. (As built: not read yet.)
- **Call events:** `events: [{kind: 'call', who, reason?, id?}]` in the state or in say/choose answers, and/or `calling: 'zoe'` in the state while she rings. Details: `vam/specs/brenai-phone-routes.md`. Margo's weekly call scene (not built yet) would use these.
- **JPG copies of the WebP pictures** (selfies and Margo's call frames), see Still open 1.
