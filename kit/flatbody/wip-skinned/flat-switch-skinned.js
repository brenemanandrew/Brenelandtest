// The flat-style bodies' switches. players: a look with kind 'flat' builds a FlatHuman (off: the same look builds a classic
// Human from its classic keys). npcs: the townsfolk in flat-npcs.js build as flat bodies (off: as they always have).
// Both can be flipped at load time from a URL (?flat=0, ?flatnpc=0) or from the console (window.__flat.players = false; a new
// body built after that follows it).
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams('');
// npcs is off by default until the per-person draw calls come down (README: performance); ?flatnpc=1 turns it on to try
// skinned: each flat body is one skinned mesh and one outline posed by bones (round 13); ?flatskin=0 goes back to the rebuilt pieces
export const FLAT = { players: q.get('flat') !== '0', npcs: q.get('flatnpc') === '1' && q.get('flat') !== '0', skinned: q.get('flatskin') !== '0' };
if (typeof window !== 'undefined') window.__flatSwitch = FLAT;
