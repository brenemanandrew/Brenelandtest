// Scripted personalities for Breneland's townsfolk: traits, a daily routine by game hour, and reaction tables with weighted lines,
// emotes and mood. One file, no libraries, no network, no AI: every line is written here or in the game's own data.
//
//   import { Personality, KEY_CHARACTERS, townsfolk } from './personality.js';
//   const kevin = new Personality(KEY_CHARACTERS.kevin, { seed: 7 });
//   kevin.routineAt(17.5, 2)       // -> { place: 'sidewalk', activity: 'walk to the pier', anim: 'loco', since: 17.33, next: 17.5, ... }
//   kevin.react('greeted', { now, hour: 17.5, who: profile.id, name: profile.name })
//                                  // -> { event, line: 'Evening, Sam!', emote: 'wave', mood: 0.42, moodDelta: 0.06, affinity: 0.05 } | null
//   kevin.callScript('task', { hour, name })   // what he says if he phones you (kit/phone uses it)
//
// How it fits the game (Breneland-Next, read 2026-11-29): the townsfolk's WHERE is already a pure function of the shared clock
// (npcs.js beats, npcs-day.js stints, kevin-day.js, joyce-day.js, mall-staff-day.js), so every visitor sees the same thing. Keep it that
// way: routineAt(hour, day) here is pure too, and can feed or check those plans. react() is about YOUR player only (a hello, a bump, a
// gift): it runs on your screen, like Belinda's greeting in mall-staff.js, with its own seeded random and memory. For a reaction that
// everyone should see the same, pass { seed: hash(npc id, beat) } and a fresh Personality, or use Personality.roll(id, beat).
//
// Emotes are the game's pose names (bodies-poses.js POSES); POSE_NAMES lists them and react() only returns names from it.

export const POSE_NAMES = ['idle', 'loco', 'jump', 'wave', 'cheer', 'dance', 'sit', 'warm', 'talk', 'laugh', 'point', 'highfive', 'shrug', 'startle',
  'whisper', 'pet', 'look', 'garden', 'read', 'stretch', 'fish', 'cast', 'reel', 'hook', 'catch', 'throw', 'swing', 'swingfly', 'push', 'swim',
  'climb', 'vault', 'sweep', 'drink', 'tiller', 'drive', 'ride', 'ballet', 'ballroom', 'hiphop', 'gaze', 'crouch', 'think', 'hammer', 'paint',
  'reach', 'tinker', 'carry', 'lie'];
const POSE_SET = new Set(POSE_NAMES);

// the events react() knows (others are allowed: a character's own table may add any)
export const EVENTS = ['greeted', 'farewell', 'bumped', 'ignored', 'gift', 'gift-liked', 'gift-disliked', 'rain', 'night', 'player-wave',
  'player-runs-past', 'player-dance', 'player-cheer', 'helped'];

// ---------------------------------------------------------------- small pure helpers
export function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap24 = h => ((h % 24) + 24) % 24;
export const isNight = h => { h = wrap24(h); return h >= 21 || h < 5.5; };
// the game's own "Say hi" greeting by the time of day (npcs-day.js greeting(), without its 50% roll)
export function timeGreeting(h) { h = wrap24(h); return h >= 4.5 && h < 11.5 ? 'Morning' : h < 17 ? 'Afternoon' : h < 21.5 ? 'Evening' : 'Up late'; }
function pickWeighted(list, rnd) {
  let sum = 0; for (const x of list) sum += x.w; if (sum <= 0) return null;
  let r = rnd() * sum; for (const x of list) { r -= x.w; if (r <= 0) return x; } return list[list.length - 1];
}

// ---------------------------------------------------------------- the engine
export class Personality {
  /** def: a character (see KEY_CHARACTERS); opts: { seed, now } */
  constructor(def, opts = {}) {
    if (!def || !def.id) throw new Error('Personality needs a def with an id');
    this.def = def;
    this.t = { friendly: 0.5, chatty: 0.5, grumpy: 0.2, shy: 0.2, energetic: 0.5, ...(def.traits || {}) };
    this.base = def.baseMood ?? clamp(0.15 + 0.5 * (this.t.friendly - this.t.grumpy), -1, 1);
    this.mood = this.base;
    this.rnd = mulberry32(opts.seed ?? hashStr(def.id));
    this.cool = {};         // event -> time (s) it may fire again
    this.mem = {};          // who -> { affinity -1..1, met, bumps: [times], last }
    this.recent = [];       // the last few lines, not said twice in a row
    this.at = opts.now ?? 0;
  }
  /** everyone sees the same roll for (npc, beat): the game's rule for shared behaviour (npcs.js hashes (npc, beat) the same way) */
  static roll(id, beat) { return mulberry32(hashStr(id + '|' + beat))(); }

  // ---- the routine: pure, a function of the hour (0..24, may run past 24 for after midnight) and the weekday (0 Sunday .. 6)
  routineAt(hour, day = null) {
    const R = this.def.routine || [];
    const of = d => R.filter(s => !s.days || d === null || s.days.includes(d));
    const prev = day === null ? null : (day + 6) % 7;
    const h = wrap24(hour);
    const cand = [...of(day).map(s => ({ s, t: s.h })), ...of(prev).map(s => ({ s, t: s.h - 24 }))];
    let cur = null, next = Infinity;
    for (const c of cand) { if (c.t <= h + 1e-9 && (!cur || c.t > cur.t)) cur = c; if (c.t > h + 1e-9 && c.t < next) next = c.t; }
    if (!cur) return { place: 'home', activity: 'at home', anim: 'idle', since: 0, next: next === Infinity ? null : next, hidden: false };
    const s = cur.s;
    return { place: s.place, activity: s.activity || s.place, anim: POSE_SET.has(s.anim) ? s.anim : 'idle', hidden: !!s.hidden, since: cur.t, next: next === Infinity ? null : next, say: s.say || null };
  }
  /** is the character around and awake at this hour (not hidden, not asleep, not away) */
  available(hour, day = null) { const r = this.routineAt(hour, day); return !r.hidden && r.activity !== 'asleep' && r.place !== 'away'; }

  // ---- mood memory
  settle(now) {   // the mood drifts back to its base, about two thirds of the way in 10 minutes of real time
    if (now == null) return; const dt = Math.max(0, now - this.at); this.at = now;
    this.mood = this.base + (this.mood - this.base) * Math.exp(-dt / 600);
  }
  memory(who = 'player') { return this.mem[who] || (this.mem[who] = { affinity: 0, met: 0, bumps: [], last: null }); }
  moodWord() { return this.mood > 0.35 ? 'happy' : this.mood < -0.25 ? 'grumpy' : 'ok'; }

  /** react to an event about the player. ctx: { now (s), hour, day, who (id), name, item, weather, place }. null when cooling down
   *  or when the character has nothing for it. */
  react(event, ctx = {}) {
    const now = ctx.now ?? this.at, hour = ctx.hour ?? 12, who = ctx.who || 'player';
    this.settle(now);
    const m = this.memory(who);
    // a gift is liked, disliked or just a gift
    if (event === 'gift' && ctx.item) {
      const it = String(ctx.item).toLowerCase();
      if ((this.def.likes || []).some(x => it.includes(x))) event = 'gift-liked';
      else if ((this.def.dislikes || []).some(x => it.includes(x))) event = 'gift-disliked';
    }
    const table = this.def.reactions || {};
    let lines = table[event] || (event.startsWith('gift-') ? table.gift : null);
    if (!lines || !lines.length) return null;
    // repeats: bumps within 2 minutes stack up (a second bump is noticed differently)
    let repeat = false;
    if (event === 'bumped') { m.bumps = m.bumps.filter(t => now - t < 120); m.bumps.push(now); repeat = m.bumps.length > 1; }
    else repeat = m.last && m.last.event === event && now - m.last.at < 120;
    const cd = (this.def.cooldowns || {})[event] ?? (this.def.cooldowns || {}).default ?? 20;
    if ((this.cool[event] ?? -Infinity) > now) return null;
    // which lines fit now: a line's `when` must all hold; a line that fits a `when` counts three times
    const state = { night: isNight(hour), mood: this.moodWord(), repeat, friend: m.affinity > 0.3, stranger: m.met === 0, rain: ctx.weather === 'rain',
      activity: this.routineAt(hour, ctx.day ?? null).activity, place: ctx.place || this.routineAt(hour, ctx.day ?? null).place };
    const fits = w => Object.entries(w).every(([k, v]) => k === 'activity' || k === 'place' ? String(state[k]).includes(v) : state[k] === v);
    const pool = [];
    for (const L of lines) { if (L.when && !fits(L.when)) continue; let w = (L.w ?? 1) * (L.when ? 3 : 1); if (this.recent.includes(L.line)) w *= 0.15; pool.push({ L, w }); }
    const got = pickWeighted(pool, this.rnd); if (!got) return null;
    const L = got.L;
    // mood: the line's own change, made bigger by the traits (friendly folk warm up more, grumpy folk sour more)
    let d = L.mood ?? 0;
    d *= d >= 0 ? 0.6 + 0.8 * this.t.friendly : 0.6 + 0.8 * this.t.grumpy;
    if (repeat && d < 0) d *= 1.5;
    this.mood = clamp(this.mood + d, -1, 1);
    m.affinity = clamp(m.affinity + d * 0.5, -1, 1); m.met++; m.last = { event, at: now };
    this.cool[event] = now + cd;
    this.recent.push(L.line); if (this.recent.length > 4) this.recent.shift();
    const emote = POSE_SET.has(L.emote) ? L.emote : (L.emote ? 'talk' : null);
    return { event, line: fill(L.line, { ...ctx, hour }), emote, mood: +this.mood.toFixed(3), moodDelta: +d.toFixed(3), affinity: +m.affinity.toFixed(3), face: L.face || null };
  }

  /** what the character says if it phones the player: kind 'task' | 'smalltalk'. null when it would not call now (asleep, away,
   *  or nothing written). { from, kind, lines: [..], choices: [{ label, reply, mood, accept }], task: { id, title, text } | null } */
  callScript(kind = 'smalltalk', ctx = {}) {
    const hour = ctx.hour ?? 12; if (!this.available(hour, ctx.day ?? null)) return null;
    const P = this.def.phone || {}, list = kind === 'task' ? P.tasks : P.smallTalk;
    if (!list || !list.length) return null;
    const S = list[Math.floor(this.rnd() * list.length)];
    const c = { ...ctx, hour };
    return { from: this.def.id, name: this.def.name, kind, lines: S.lines.map(l => fill(l, c)), choices: (S.choices || []).map(x => ({ ...x, label: fill(x.label, c), reply: fill(x.reply || '', c) })),
      task: S.task ? { ...S.task } : null };
  }
  /** the answer to a phone choice: applies its mood and returns the reply */
  answer(choice, ctx = {}) { const d = choice.mood || 0; this.mood = clamp(this.mood + d, -1, 1); const m = this.memory(ctx.who); m.affinity = clamp(m.affinity + d * 0.5, -1, 1); return choice.reply || ''; }

  save() { return { mood: this.mood, mem: this.mem, at: this.at }; }
  load(s) { if (!s) return this; this.mood = s.mood ?? this.mood; this.mem = s.mem || {}; this.at = s.at ?? this.at; return this; }
}

function fill(s, c) {
  const name = (c.name || 'friend').split(' ')[0];
  return String(s).replace(/\{name\}/g, name).replace(/\{greet\}/g, timeGreeting(c.hour ?? 12)).replace(/\{item\}/g, c.item || 'that');
}

// ---------------------------------------------------------------- the generic townsperson
// townsfolk({ id, name, ...overrides }): a whole character from a few words. The routine is the game's default for area people
// (npcs-day.js: at their area by day, away at night); override `routine`, `traits`, `reactions` (merged by event) as needed.
export function townsfolk(o = {}) {
  const base = {
    id: o.id || 'townsperson', name: o.name || 'Neighbour', role: o.role || 'lives in town',
    traits: { friendly: 0.6, chatty: 0.5, grumpy: 0.15, shy: 0.25, energetic: 0.5 },
    likes: ['flowers', 'pie'], dislikes: ['litter'],
    routine: [
      { h: 7, place: 'home', activity: 'breakfast', anim: 'idle' },
      { h: 9, place: o.area || 'their spot', activity: 'out and about', anim: 'look' },
      { h: 12.5, place: o.area || 'their spot', activity: 'lunch', anim: 'sit' },
      { h: 14, place: o.area || 'their spot', activity: 'out and about', anim: 'talk' },
      { h: 19, place: 'home', activity: 'dinner', anim: 'idle' },
      { h: 22.5, place: 'away', activity: 'asleep', hidden: true },
    ],
    cooldowns: { default: 20, bumped: 4, 'player-runs-past': 45, ignored: 90 },
    reactions: {
      greeted: [{ w: 3, line: '{greet}!', emote: 'wave', mood: 0.05 }, { line: 'Hi {name}!', emote: 'wave', mood: 0.06 }, { line: 'Oh, hello there.', emote: 'talk', mood: 0.03, when: { stranger: true } },
        { line: 'Up late too?', emote: 'talk', when: { night: true } }, { line: 'Hm. Hi.', emote: 'shrug', when: { mood: 'grumpy' } }],
      farewell: [{ line: 'See you around!', emote: 'wave' }, { line: 'Take care, {name}.', emote: 'wave' }],
      bumped: [{ w: 2, line: 'Oof! Excuse you.', emote: 'startle', mood: -0.06 }, { line: 'Whoa, careful!', emote: 'startle', mood: -0.05 },
        { w: 4, line: 'Again? Watch where you are going!', emote: 'point', mood: -0.12, when: { repeat: true } }],
      ignored: [{ line: 'Well, hello to you too.', emote: 'shrug', mood: -0.03 }],
      gift: [{ line: 'For me? Thank you!', emote: 'cheer', mood: 0.12 }],
      'gift-liked': [{ line: 'Oh, I love {item}! Thank you, {name}!', emote: 'cheer', mood: 0.25 }],
      'gift-disliked': [{ line: 'Oh. Um. Thanks, I guess.', emote: 'shrug', mood: -0.05 }],
      rain: [{ line: 'Here comes the rain.', emote: 'look' }, { line: 'Should have brought a brolly.', emote: 'shrug' }],
      night: [{ line: 'Getting late. Off home soon.', emote: 'stretch' }],
      'player-wave': [{ w: 3, line: '', emote: 'wave', mood: 0.03 }, { line: 'Hey!', emote: 'wave', mood: 0.04 }],
      'player-runs-past': [{ line: 'Where is the fire?', emote: 'look' }, { line: 'Slow down, speedy!', emote: 'laugh' }],
      'player-dance': [{ line: 'Nice moves!', emote: 'laugh', mood: 0.05 }, { line: '', emote: 'dance', mood: 0.08, when: { mood: 'happy' } }],
      'player-cheer': [{ line: 'Woo!', emote: 'cheer', mood: 0.05 }],
      helped: [{ line: 'You are a star, {name}.', emote: 'cheer', mood: 0.2 }],
    },
    phone: {
      smallTalk: [{ lines: ['Hi {name}, it is {nm}. Just calling to say hi.', 'Lovely day, isn\'t it?'], choices: [{ label: 'It really is!', reply: 'Talk soon!', mood: 0.05 }, { label: 'Busy, sorry!', reply: 'No worries, bye!', mood: -0.02 }] }],
    },
  };
  const out = { ...base, ...o, traits: { ...base.traits, ...(o.traits || {}) }, reactions: { ...base.reactions, ...(o.reactions || {}) }, cooldowns: { ...base.cooldowns, ...(o.cooldowns || {}) } };
  out.phone = o.phone || { smallTalk: base.phone.smallTalk.map(s => ({ ...s, lines: s.lines.map(l => l.replace('{nm}', out.name)) })) };
  return out;
}

// ---------------------------------------------------------------- key characters
// From the game's code and notes (Drive copy, 2026-11-29). Where the code says it, it is copied (hours, places, a few lines);
// where it does not, it is marked "inferred" and is a suggestion for Andrew to change.
const WEEKDAYS = [1, 2, 3, 4, 5];
export const KEY_CHARACTERS = {
  // kevin-day.js: lives in the loft over Kevin's Tool Crib on Summit Rd; Mon-Fri up 7:30, down 7:50, shop 8 to 5, changes at 5:05,
  // down in his fishing things 5:20, to the pier, fishes till 7. Saturday up 6:15, shop 7 to 11. Gives new players a fishing rod.
  // Dock lines from npcs-day.js AREA_LINES.dock. Sunday and Saturday afternoon: inferred (the pier).
  kevin: townsfolk({
    id: 'kevin', name: 'Kevin', role: "owns Kevin's Tool Crib, fishes off the pier after work",
    traits: { friendly: 0.7, chatty: 0.45, grumpy: 0.25, shy: 0.2, energetic: 0.35, patient: 0.9 },
    likes: ['fish', 'bait', 'coffee', 'tool'], dislikes: ['litter', 'loud'],
    routine: [
      { days: WEEKDAYS, h: 7.5, place: 'loft', activity: 'kettle', anim: 'drink' },
      { days: WEEKDAYS, h: 7.83, place: 'tool crib', activity: 'opening up', anim: 'idle' },
      { days: WEEKDAYS, h: 8, place: 'tool crib', activity: 'behind the counter', anim: 'tinker' },
      { days: WEEKDAYS, h: 17, place: 'tool crib', activity: 'cashing up', anim: 'idle' },
      { days: WEEKDAYS, h: 17.08, place: 'loft', activity: 'changing', hidden: true },
      { days: WEEKDAYS, h: 17.33, place: 'sidewalk', activity: 'walk to the pier', anim: 'loco' },
      { days: WEEKDAYS, h: 17.6, place: 'pier', activity: 'fishing', anim: 'fish' },
      { days: WEEKDAYS, h: 19, place: 'loft', activity: 'supper', hidden: true },
      { days: WEEKDAYS, h: 22.5, place: 'loft', activity: 'asleep', hidden: true },
      { days: [6], h: 6.25, place: 'loft', activity: 'kettle', anim: 'drink' },
      { days: [6], h: 7, place: 'tool crib', activity: 'behind the counter', anim: 'tinker' },
      { days: [6], h: 11, place: 'pier', activity: 'fishing', anim: 'fish' },
      { days: [6], h: 19.5, place: 'loft', activity: 'supper', hidden: true },
      { days: [6], h: 23, place: 'loft', activity: 'asleep', hidden: true },
      { days: [0], h: 6, place: 'pier', activity: 'fishing', anim: 'fish', say: 'Best bite is at dawn.' },
      { days: [0], h: 12, place: 'summit square', activity: 'lunch', anim: 'sit' },
      { days: [0], h: 14, place: 'pier', activity: 'fishing', anim: 'fish' },
      { days: [0], h: 20, place: 'loft', activity: 'asleep', hidden: true },
    ],
    reactions: {
      greeted: [{ w: 3, line: '{greet}, {name}.', emote: 'wave', mood: 0.05 }, { line: 'Hey there. Need a hand with anything?', emote: 'talk', mood: 0.05, when: { activity: 'counter' } },
        { line: 'Shh. They are biting.', emote: 'whisper', when: { activity: 'fishing' } }, { line: 'Pull up a bucket, {name}. Plenty of lake for two.', emote: 'talk', mood: 0.04, when: { activity: 'fishing' } },
        { line: 'New around here? Come see me at the pier, I have a rod with your name on it.', emote: 'point', mood: 0.08, when: { stranger: true } },
        { line: 'Evening rise. Now we are talking.', emote: 'reel', when: { night: true } }],
      bumped: [{ line: 'Easy now.', emote: 'startle', mood: -0.03 }, { w: 3, line: 'Watch it, you will knock my tackle in the lake.', emote: 'point', mood: -0.1, when: { repeat: true } }],
      'gift-liked': [{ line: 'Now that is a fine {item}. Thank you kindly.', emote: 'cheer', mood: 0.25 }],
      'player-runs-past': [{ line: 'Running scares the fish!', emote: 'point', mood: -0.03, when: { activity: 'fishing' } }, { line: 'No running in the shop, please.', emote: 'point', when: { activity: 'counter' } }],
      rain: [{ line: 'Rain on the water. The fish love it.', emote: 'fish', mood: 0.05 }],
      night: [{ line: 'Zzz... big one... zzz', emote: 'idle' }],
    },
    phone: {
      tasks: [{ lines: ['{name}? Kevin here, from the Tool Crib.', 'I left my tackle box on the pier. Could you take a look on your way past?'],
        choices: [{ label: 'On my way', reply: 'You are a lifesaver. There is a fish in it for you.', mood: 0.1, accept: true }, { label: 'Not right now', reply: 'No trouble. I will get it after close.', mood: -0.02 }],
        task: { id: 'kevin-tackle', title: "Kevin's tackle box", text: 'Find the tackle box on the pier and bring it to Kevin.' } }],
      smallTalk: [{ lines: ['Hey {name}, Kevin. The bass are jumping by the dock tonight.', 'Thought you would want to know.'], choices: [{ label: 'Thanks, Kevin!', reply: 'See you out there.', mood: 0.05 }, { label: 'Maybe later', reply: 'They will keep.', mood: 0 }] }],
    },
  }),

  // joyce-house.js / joyce-cart.js / molly-day.js: Joyce, her pink golf cart, her house (the garage, the sun room, the back yard and
  // her evenings) and her dog Molly ("wise"). Her hours here are inferred: joyce-day.js was not read.
  joyce: townsfolk({
    id: 'joyce', name: 'Joyce', role: 'drives the pink golf cart, Molly the dog is hers (hours inferred)',
    traits: { friendly: 0.9, chatty: 0.85, grumpy: 0.05, shy: 0.05, energetic: 0.55, nosy: 0.7 },
    likes: ['flowers', 'pie', 'treat', 'tea'], dislikes: ['mud', 'litter'],
    routine: [
      { h: 7, place: 'joyce house', activity: 'back yard with Molly', anim: 'garden' },
      { h: 9.5, place: 'golf cart', activity: 'driving round town', anim: 'drive' },
      { h: 12, place: 'joyce house', activity: 'lunch in the sun room', anim: 'sit' },
      { h: 14, place: 'golf cart', activity: 'errands', anim: 'drive' },
      { h: 17, place: 'joyce house', activity: 'garage tinkering', anim: 'tinker' },
      { h: 19, place: 'joyce house', activity: 'evening in the sun room', anim: 'read' },
      { h: 22, place: 'joyce house', activity: 'asleep', hidden: true },
    ],
    reactions: {
      greeted: [{ w: 3, line: 'Well hello, {name}! Have you met Molly?', emote: 'wave', mood: 0.08 }, { line: '{greet}, sweetheart!', emote: 'wave', mood: 0.06 },
        { line: 'Hop in, I will give you a ride! Just kidding, it is a one-seater. Mostly.', emote: 'laugh', when: { place: 'cart' } }],
      bumped: [{ line: 'Oh my!', emote: 'startle', mood: -0.02 }, { w: 3, line: 'Goodness, twice? Are you all right, dear?', emote: 'think', when: { repeat: true } }],
      'gift-liked': [{ line: 'Oh, {item}! You did not have to. Come by the sun room any time.', emote: 'cheer', mood: 0.3 }],
      'player-runs-past': [{ line: 'Slow down, you will trip on Molly!', emote: 'point' }],
      'player-dance': [{ line: 'Oh, I used to cut a rug!', emote: 'ballroom', mood: 0.1 }],
    },
    phone: {
      tasks: [{ lines: ['Hello, {name}? It is Joyce. Molly has wandered off again.', 'She likes the picnic lawn. Would you keep an eye out?'],
        choices: [{ label: 'I will look', reply: 'Bless you. She comes to "Molly, treat!"', mood: 0.12, accept: true }, { label: 'Sorry, busy', reply: 'Oh, she always turns up.', mood: -0.03 }],
        task: { id: 'joyce-molly', title: 'Find Molly', text: 'Look for Molly round the picnic lawn and tell Joyce.' } }],
      smallTalk: [{ lines: ['{name}! Joyce here. Did you hear Summit Slice has a party Friday?', 'At my age! Ha!'], choices: [{ label: 'You should go!', reply: 'Maybe I will. Bye now!', mood: 0.08 }, { label: 'Ha, bye Joyce', reply: 'Toodles!', mood: 0.02 }] }],
    },
  }),

  // mall-staff.js / mall-staff-day.js: Belinda runs Peak Threads (11 am to 7:30 pm), sashays round the racks, greets you by name at
  // the door ("{name}, honey, we have your colour this week." is hers), the Spa upstairs; after close a slice in a booth, the mall's
  // bench, and on party nights (Wed, Fri, Sat 11:30 pm to 5 am) she dances until three; home on Maple Row.
  belinda: townsfolk({
    id: 'belinda', name: 'Belinda', role: 'runs Peak Threads and the Spa upstairs',
    traits: { friendly: 0.75, chatty: 0.9, grumpy: 0.15, shy: 0, energetic: 0.8, sassy: 0.9 },
    likes: ['flowers', 'perfume', 'fabric', 'pizza'], dislikes: ['mud', 'socks with sandals'],
    routine: [
      { h: 9, place: 'maple row', activity: 'getting ready', hidden: true },
      { h: 10.75, place: 'peak threads', activity: 'opening up', anim: 'look' },
      { h: 11, place: 'peak threads', activity: 'sashaying the racks', anim: 'loco' },
      { h: 19.5, place: 'summit slice', activity: 'a slice in a booth', anim: 'sit' },
      { h: 20.5, place: 'mall bench', activity: 'people watching', anim: 'sit' },
      { h: 22.5, place: 'maple row', activity: 'home', hidden: true },
      { days: [3, 5, 6], h: 23.5, place: 'summit slice', activity: 'dancing at the party', anim: 'dance' },
      { days: [3, 5, 6], h: 27, place: 'maple row', activity: 'asleep', hidden: true },
    ],
    reactions: {
      greeted: [{ w: 3, line: 'Hey {name}! Come in, come in.', emote: 'wave', mood: 0.06, when: { place: 'peak threads' } }, { line: '{name}, honey, we have your colour this week.', emote: 'point', mood: 0.06, when: { place: 'peak threads' } },
        { line: 'Well look who it is. Hi {name}!', emote: 'wave', mood: 0.05 }, { line: 'Off the clock, sugar. Ask me tomorrow.', emote: 'shrug', when: { place: 'bench' } },
        { line: 'Dance with me!', emote: 'dance', mood: 0.1, when: { activity: 'dancing' } }],
      bumped: [{ line: 'Watch the outfit!', emote: 'startle', mood: -0.06 }, { w: 3, line: 'Honey. Personal space.', emote: 'point', mood: -0.12, when: { repeat: true } }],
      'gift-liked': [{ line: 'Oh, {item}? You have taste. I knew it.', emote: 'cheer', mood: 0.25 }],
      'gift-disliked': [{ line: 'Sweetie, no.', emote: 'shrug', mood: -0.06 }],
      'player-dance': [{ line: 'Yes! Work it!', emote: 'dance', mood: 0.12 }],
      'player-runs-past': [{ line: 'No running past the racks, darling.', emote: 'point', when: { place: 'peak threads' } }],
    },
    phone: {
      smallTalk: [{ lines: ['{name}, it is Belinda. New pieces just came in.', 'There is one that is SO you.'], choices: [{ label: 'I will come look', reply: 'I will hold it at the counter.', mood: 0.1 }, { label: 'Out of fish, sorry', reply: 'Catch some and come back, sugar.', mood: 0 }] }],
      tasks: [{ lines: ['Hi {name}, Belinda. Mina left her sketchbook at Summit Slice.', 'Be a doll and bring it to the shop?'],
        choices: [{ label: 'Sure thing', reply: 'You are the best. Ten percent off, just for you.', mood: 0.12, accept: true }, { label: 'Can\'t now', reply: 'Fine, fine, I will send Zoe.', mood: -0.03 }],
        task: { id: 'belinda-sketchbook', title: "Mina's sketchbook", text: 'Fetch the sketchbook from Summit Slice and bring it to Peak Threads.' } }],
    },
  }),

  // npcs-day.js PAT_HOURS [9, 17]: Pat the Mail Carrier works the street (mailman.js, on a scooter); off duty: inferred.
  pat: townsfolk({
    id: 'pat', name: 'Pat', role: 'the mail carrier, 9 to 5 on the street',
    traits: { friendly: 0.8, chatty: 0.4, grumpy: 0.1, shy: 0.2, energetic: 0.7, punctual: 1 },
    likes: ['coffee', 'stamp', 'dog treat'], dislikes: ['rain', 'barking'],
    routine: [
      { h: 9, place: 'street', activity: 'delivering the mail', anim: 'carry' },
      { h: 12, place: 'summit square', activity: 'lunch break', anim: 'sit' },
      { h: 12.5, place: 'street', activity: 'delivering the mail', anim: 'carry' },
      { h: 17, place: 'away', activity: 'off duty', hidden: true },
    ],
    reactions: {
      greeted: [{ w: 3, line: 'Morning! Nothing for you yet.', emote: 'wave', mood: 0.04 }, { line: 'Check your box, {name}, something came.', emote: 'point', mood: 0.05 }, { line: 'Can\'t stop, rounds to do!', emote: 'wave' }],
      bumped: [{ line: 'Whoa, mind the bag!', emote: 'startle', mood: -0.05 }, { w: 3, line: 'Letters everywhere now. Thanks.', emote: 'shrug', mood: -0.1, when: { repeat: true } }],
      rain: [{ line: 'Neither rain nor snow, they say. They never carried this bag.', emote: 'shrug', mood: -0.05 }],
      'gift-liked': [{ line: 'Coffee! You read my mind.', emote: 'cheer', mood: 0.25 }],
    },
    phone: { smallTalk: [{ lines: ['Hi {name}, Pat from the post. There is a parcel for you.', 'It is in your mailbox.'], choices: [{ label: 'Thanks, Pat!', reply: 'Have a good one.', mood: 0.05 }] }] },
  }),

  // npcs-day.js LOU_HOURS [[5.8, 8.6], [17.3, 20.4]]: Lou jogs at dawn and in the evening ("Lou (out for a jog)" in npcs.js).
  lou: townsfolk({
    id: 'lou', name: 'Lou', role: 'jogs at dawn and in the evening',
    traits: { friendly: 0.6, chatty: 0.25, grumpy: 0.2, shy: 0.4, energetic: 1 },
    likes: ['water', 'banana', 'shoe'], dislikes: ['pie', 'cake'],
    routine: [
      { h: 5.8, place: 'trail', activity: 'jogging', anim: 'loco' },
      { h: 8.6, place: 'away', activity: 'at work', hidden: true },
      { h: 17.3, place: 'trail', activity: 'jogging', anim: 'loco' },
      { h: 20.4, place: 'away', activity: 'home', hidden: true },
    ],
    reactions: {
      greeted: [{ w: 3, line: 'Hey! Can\'t stop!', emote: 'wave', mood: 0.03 }, { line: 'Five more laps!', emote: 'cheer' }],
      bumped: [{ line: 'Hey! On your left!', emote: 'startle', mood: -0.08 }],
      'player-runs-past': [{ w: 3, line: 'Race you!', emote: 'cheer', mood: 0.08 }, { line: 'Nice pace!', emote: 'point', mood: 0.05 }],
      'gift-disliked': [{ line: 'Pie? I am in training. But thank you.', emote: 'shrug', mood: -0.02 }],
    },
    phone: { smallTalk: [{ lines: ['{name}! Lou. Run with me tonight? Half past five, by the trail.'], choices: [{ label: 'I am in!', reply: 'Bring water!', mood: 0.1 }, { label: 'Not a runner', reply: 'Walkers welcome too.', mood: 0 }] }] },
  }),
};
