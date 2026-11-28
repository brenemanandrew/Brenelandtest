# Brene relay vs Brenai's Little Shepersville routes

For: the Brenai session. Against: `brenai/specs/little-shepersville-routes.md` (main, 27 Nov 2026). Relay side: `vam/relay/story.mjs`, tested with a stand-in Brenai in `vam/test/story.test.mjs`. Nothing here has run against the real server (its routes are not built yet).

## Used as-is
- `POST /api/story/start`, `GET /api/story/state`, `POST /api/story/say`, `/choose`, `/go`, `/rest`, `/write`, `GET /api/story/selfies`, `POST /api/tts {text, cast}` (cast for all four, Wizra included).
- Place ids, cast ids, `pending.answers[{id, text}]`, choose by answer id, errors `{error}` with 400, 401, 409, 503.
- 409 on say shows "She's still answering"; 503 anywhere shows "They're not here right now" and the relay keeps showing the last state.

## What the relay could not use as-is (and what it does instead)
1. **Selfies are WebP.** VaM 1.22 cannot decode WebP. The relay swaps `/story/margo/selfies/x.webp` for our JPG copy `vam/story/margo/selfies/x.jpg` when one exists, and marks the rest `local: false` (shown as "no copy yet"). New selfies need a JPG copy in the repo, or Brenai could serve a JPG beside each WebP (same path, `.jpg`). Same for the call frames `/story/margo/call/<mood>.webp`: the relay uses its own JPG set.
2. **`write` answer: `words` is ambiguous.** Is it the words this round added, or the chapter's total? The plugin shows it as "N words" from this round and reads progress from `state.book`. Please say which.
3. **`write` `selfie` shape is not given.** The relay accepts `{file, caption}` or a plain file path.
4. **`start` returns the bare state.** The relay accepts either the bare state or `{state}`.
5. **409 on `go` and `rest` while a turning point waits** is assumed (the spec says time does not move). The relay shows "Answer the choice first". Please confirm the code.
6. **Streaming `say`** (`stream: true`) is not used yet: the relay waits for the whole answer. Fine for now.
7. **`events` other than the four listed** are passed through to the plugin, which ignores unknown kinds.
8. **`say` `place`/`present`:** the relay sends what VaM shows; it knows the server overrides them.

## Routes we still need from Brenai
The relay already calls these; until they exist it answers plainly (404 is handled, nothing breaks).
- **`GET /api/story/personality?who=zoe|belinda|margo`** -> `{traits{name: 0..100}, mood, feeling}`. Wizra's comes from `/api/robot` today (owner only).
- **`POST /api/story/touch {who, zone}`**, zone one of head, face, hair, shoulder, arm, hand, belly, knee. Wizra's head pat and face poke go to `/api/touch` today.
- **`POST /api/story/call {who, action}`**, action answer, decline, ignore or end -> `{ok, events?}`. The character should remember missed and declined calls.
- **`mode: 'text' | 'call'` on `POST /api/story/say`.** The relay sends it already; replies on a call can be shorter and spoken.
- **Call events:** `events: [{kind: 'call', who, reason?, id?}]` in the state or in say/choose answers, and/or `calling: 'zoe'` in the state while she rings. Details: `vam/specs/brenai-phone-routes.md`.
