# VaM call fix (1 Dec)

Changed files for the Brene VaM plugin, against branch `claude/multi-agent-work-router-w9jzlg` as of 1 Dec.
Copy `Custom` over `D:\VaM\Custom` (replace when asked), then reload the Brene session plugin.

- Calls with someone who has a body in the scene are a live video chat: she holds her phone up, the call screen shows her face from the phone, a soft screen light on her face. Everything is put back when you hang up.
- Plugin settings: "Video-chat pose on calls", "Lower arms of a T-posed body", "Save her pose as the call pose" (pose her yourself holding a phone, press it, save the scene), "Back to the built-in call pose".
- *Actions* no longer show as text on the phone; they still drive her face.
- A cast body left in the T-pose gets its arms lowered once.

Not compiled against VaM here (only a syntax parse). If VaM shows a compile error, send the line.

## Outfits per story place (1 Dec)
- New file BreneOutfits.cs (listed in Brene.cslist). Plugin settings: "Dress the cast for each place", "Save her clothes for this place", "... at night", "Save as her everyday clothes".
- Dress her in VaM, have the story at that place, pick her in the Phone, press save, save the scene. When the story moves or night falls, she is dressed from the list (night here, else here, else everyday).
