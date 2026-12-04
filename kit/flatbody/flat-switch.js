// The flat-style bodies' switches (the ship settings, INTEGRATE.md section 3):
//   on         the master switch. Off (URL ?flat=0, or FLAT.on = false before the bodies are built): every body builds as it
//              did before this package, flat players and NPCs included (their looks keep the classic keys for that).
//   players    the creator offers the flat body and starts new characters on it; existing players get a one-time card to
//              reset to it (main.js). Players already on the flat body stay flat whatever this says (only the master turns them off).
//   newNpcs    an NPC added from now on (an id that is not in LEGACY_NPCS, flat-npcs.js) builds flat, unless its entry in the NPC
//              table (npc-looks.js NPCS) says flat: false.
//   townsfolk  the NPCs that existed before (LEGACY_NPCS) build flat too. Off for the ship (URL ?flatnpc=1 to try it).
// A single entry in the NPC table can always choose for itself: flat: true or flat: false.
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams('');
// ink: the flat bodies draw their own normals in the game's ink pass, marked as a person (inked round the silhouette only);
// ?flatink=0 leaves them to the ink pass's default material (the round 13 look, with crease ink inside the body)
export const FLAT = { on: q.get('flat') !== '0', players: true, newNpcs: true, townsfolk: q.get('flatnpc') === '1', ink: q.get('flatink') !== '0' };
if (typeof window !== 'undefined') window.__flatSwitch = FLAT;
