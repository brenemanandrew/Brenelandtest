// Little Shepersville: the story engine (specs/little-shepersville-routes.md; design: the Little Shepersville design document).
// Pure game logic: no files, no network, no clock. server.mjs keeps one story object per player (db.story) and calls in here.
//   start(name, old)             a new year
//   view(S)                      what the player may see (never the hidden numbers)
//   go(S, place)  rest(S, until)  write(S, beat, score)  choose(S, id, answer)
//   sayPrompt(S, who, text)      { system, messages } for the language model
//   sayDone(S, who, text, raw)   takes her raw reply, returns { who, text, actions, mood, choice?, events? }
//   selfies(S)                   Margo's selfies unlocked so far
// Hidden numbers live in S.hid (Wizra's devotion and mask, each woman's suspicion) and never leave through view().
// The language model is never told what Wizra is. Each day the engine picks one or two small things she may do (S.note).

export const CAST = ['wizra', 'zoe', 'belinda', 'margo'], WOMEN = ['wizra', 'zoe', 'belinda'];
export const PLACES = ['cabin', 'pizza', 'boutique', 'spa', 'street', 'library', 'flat', 'lodge', 'trail', 'lake'];
export const SLOTS = ['morning', 'afternoon', 'evening', 'night'];
export const BEATS = { clue: 'mystery', chase: 'drama', confession: 'heart', twist: 'dread', quiet: 'wit' };
const KINDS = ['mystery', 'heart', 'wit', 'drama', 'dread'], MOODS = ['giddy', 'happy', 'shy', 'flat', 'annoyed', 'sad', 'upset', 'tender'];
const PLACE_NAME = { cabin: 'the cabin', pizza: 'Peak Pizza', boutique: 'Casa Belinda', spa: 'the spa at Casa Belinda', street: 'Main Street', library: 'the library', flat: "Wizra's flat", lodge: 'the lodge', trail: 'the mountain trail', lake: 'Shepers Lake', city: 'the city' };
const NAME = { wizra: 'Wizra', zoe: 'Zoe', belinda: 'Belinda', margo: 'Margo' };
const LAST_DAY = 352, CHAPTER_WORDS = 8000, CHAPTERS = 12;
const DEADLINES = [{ day: 78, chapters: 3 }, { day: 168, chapters: 6 }, { day: 260, chapters: 9 }, { day: LAST_DAY, chapters: 12 }];
const LEVEL_AT = [10, 25, 45, 70];

// ---------- the calendar: day 1 is Monday 14 September ----------
const MONTHS = [['Sep', 30], ['Oct', 31], ['Nov', 30], ['Dec', 31], ['Jan', 31], ['Feb', 28], ['Mar', 31], ['Apr', 30], ['May', 31], ['Jun', 30], ['Jul', 31], ['Aug', 31]];
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function dateOf(day) { let d = day + 13, m = 0; while (m < 11 && d > MONTHS[m][1]) { d -= MONTHS[m][1]; m++; } return { dow: (day - 1) % 7, d, m, text: `${WEEK[(day - 1) % 7]} ${d} ${MONTHS[m][0]}` }; }
const seasonOf = day => ['autumn', 'winter', 'spring', 'summer'][Math.min(3, Math.floor(dateOf(day).m / 3))];
const hash = (...a) => { let h = 2166136261; for (const ch of a.join('|')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
const pick = (list, ...key) => list[hash(...key) % list.length];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- who is where ----------
const stageOf = S => { const d = S.hid.devotion; return d < 15 ? 0 : d < 30 ? 1 : d < 45 ? 2 : d < 60 ? 3 : d < 78 ? 4 : 5; };
function whereIs(S, who, day = S.day, slot = S.slot) {
  const dow = (day - 1) % 7, f = S.flags;
  /* while a scene waits, the one who asks is there (everyone, at the town's big nights); on the phone, nobody is */
  { const p = S.pending && TP[S.pending.id]; if (p && !p.phone && (who === S.pending.who || (p.all && who !== 'margo'))) return S.pending.place; }
  if (who === 'margo') return day >= 235 && day <= 237 ? 'lodge' : 'city';
  if (S.guest && S.guest.who === who && S.guest.day === day) return S.place;
  /* the people in a scene that just played stay where it happened until the time of day changes */
  if (S.linger && S.linger.day === day && S.linger.slot === slot && S.linger.who.includes(who)) return S.linger.place;
  if (day === 2 && !S.done.includes('tp3') && (who === 'wizra' || who === 'zoe') && S.done.includes('tp1')) return 'pizza';
  if (who === 'wizra') {
    /* from the "present" stage on she is sometimes "just passing" wherever he is */
    if (stageOf(S) >= 2 && slot < 3 && S.place !== 'flat' && hash('pass', S.seed, day, slot) % 10 < stageOf(S)) return S.place;
    if (slot === 3) return 'flat'; if (slot === 2) return dow === 3 ? 'library' : 'flat';
    if (slot === 1 && (f.hired || f.casual) && (dow === 1 || dow === 3)) return 'cabin';
    return dow === 6 ? 'trail' : 'library';
  }
  if (who === 'zoe') { if (slot === 0) return dow === 0 ? 'street' : 'pizza'; if (slot === 1) return seasonOf(day) === 'summer' ? 'lake' : 'street'; return dow === 0 && slot === 2 ? 'lodge' : 'pizza'; }
  if (who === 'belinda') { if (slot === 0) return 'boutique'; if (slot === 1) return dow === 6 ? 'street' : 'spa'; if (slot === 2) return dow >= 4 ? 'lodge' : 'boutique'; return 'boutique'; }
  return 'city';
}
const sameBuilding = (a, b) => a === b || (/^(spa|boutique)$/.test(a) && /^(spa|boutique)$/.test(b));
const here = S => WOMEN.concat('margo').filter(w => whereIs(S, w) === S.place);

// ---------- a new year ----------
export function start(name, old) {
  const S = { v: 1, on: true, seed: (old && old.seed || 0) + 1, name: String(name || 'Sam').trim().slice(0, 24) || 'Sam', day: 1, slot: 0, place: 'cabin',
    cast: { wizra: { rapport: 0, level: 0, mood: 'giddy' }, zoe: { rapport: 0, level: 0, mood: 'flat' }, belinda: { rapport: 0, level: 0, mood: 'happy' }, margo: { rapport: 0, level: 0, mood: 'flat' } },
    hid: { devotion: 0, mask: 95, susp: { wizra: 0, zoe: 0, belinda: 0 } },
    book: { chapter: 1, words: 0, total: 0, missed: 0, mix: {}, done: [] }, insp: { mystery: 1, heart: 0, wit: 0, drama: 0, dread: 0 },
    flags: {}, done: [], pending: null, talk: {}, lastTalk: {}, texts: [], selfies: [], note: '', gained: {}, ending: null, log: [], openings: [{ chapter: 1, book: 1, day: 1, theme: 'arrival', recap: '', text: '' }], chap: freshChap() };
  S.pending = pendingOf(S, TP.tp1); return S;
}

// ---------- changing things ----------
function levelUp(S, who) { const c = S.cast[who]; let lv = LEVEL_AT.filter(v => c.rapport >= v).length; if (lv >= 2 && !S.flags['kiss_' + who]) lv = 1; if (who === 'margo') lv = 0; c.level = Math.max(c.level, lv); }
function fx(S, e) {
  for (const w of WOMEN) if (e[w]) { S.cast[w].rapport = clamp(S.cast[w].rapport + e[w], 0, 100); levelUp(S, w); }
  if (e.dev) S.hid.devotion = clamp(S.hid.devotion + e.dev, 0, 100);
  if (e.mask) S.hid.mask = clamp(S.hid.mask + e.mask, 0, 100);
  if (e.susp) for (const w in e.susp) S.hid.susp[w] = clamp(S.hid.susp[w] + e.susp[w], 0, 100);
  for (const k of [].concat(e.insp || [])) S.insp[k] = Math.min(9, (S.insp[k] || 0) + 1);
  for (const k of [].concat(e.flag || [])) S.flags[k] = 1;
  if (e.mood) for (const w in e.mood) S.cast[w].mood = e.mood[w];
  if (e.guest) S.guest = { who: e.guest, day: S.day };
  if (e.selfie) unlock(S, e.selfie);
}
function text(S, who, line) { S.texts.push({ who, text: line.replace(/\{name\}/g, S.name), day: S.day, slot: S.slot, read: false }); if (S.texts.length > 60) S.texts.splice(0, S.texts.length - 60); return { kind: 'text', who, text: line.replace(/\{name\}/g, S.name) }; }
function unlock(S, use, list) { const all = (list || MARGO.selfies || []), s = all.find(x => x.use === use && !S.selfies.some(y => y.file === '/story/margo/' + x.file)); if (!s) return null; const got = { file: '/story/margo/' + s.file, caption: s.caption, at: { day: S.day, date: dateOf(S.day).text } }; S.selfies.push(got); return got; }
let MARGO = { selfies: [] };
export function setMargo(data) { MARGO = data || { selfies: [] }; }

// ---------- turning points ----------
// when: day (earliest), place (where it opens; none = wherever he is), if(S). who asks. answers: [id, text, effects, lines].
// lines: [who, text, action, mood]. {name} is the player's name.
const partners = S => WOMEN.filter(w => S.cast[w].level >= 2), best = S => WOMEN.slice().sort((a, b) => S.cast[b].rapport - S.cast[a].rapport)[0];
const three = (verb, fn) => WOMEN.map(w => [w, `${verb} ${NAME[w]}`, ...fn(w)]);
const TP = {
  tp1: { day: 1, place: 'cabin', who: 'margo', phone: true, question: 'Margo\'s voicemail: "One year. One book. I\'ve booked you a research assistant service, so use it." The laptop opens on TownHire: what kind of research help do you need?', answers: [
    ['a', 'Someone who knows the old stories', { insp: 'mystery', wizra: 2, flag: 'want_lore' }], ['b', 'Someone organised, because I am not', { wizra: 2, flag: 'want_order' }], ['c', 'Someone to talk the plot through with', { wizra: 3, flag: 'want_talk' }], ['d', 'Honestly, just some company', { wizra: 3, dev: 3, flag: 'want_company' }]],
    after: S => [['wizra', 'Hi! Yes, I can do research for you. I\'m free most afternoons. And mornings. Coffee tomorrow, Peak Pizza, 9? I\'ll bring a notebook. Sorry, that was a lot of yes.', 'replies a few minutes later', 'shy']],
    note: 'TownHire searches. Every other assistant is booked, moved away or removed. One profile is left: Wizra.' },
  tp2: { day: 2, place: 'pizza', who: 'wizra', question: 'Wizra has a notebook already half full of questions about your book. She looks up. "So. Am I hired?"', answers: [
    ['hire', 'You\'re hired. Research assistant, officially', { wizra: 6, flag: 'hired', mood: { wizra: 'giddy' } }, [['wizra', 'Officially. Okay. Good. I\'ll need a list of what you\'re stuck on, {name}. Is it {name}?', 'knocks over a chair standing up', 'happy']]],
    ['casual', 'Let\'s keep it casual: help out when you can', { wizra: 2, flag: 'casual', mood: { wizra: 'flat' } }, [['wizra', 'Casual. Sure. I can do casual.', 'shrugs, and writes it down anyway', 'flat']]],
    ['think', 'Let me think about it', { dev: 2, flag: ['hired', 'cv_visit'], mood: { wizra: 'flat' } }, [['wizra', 'Fine. Take your time. I printed my CV, in case.', 'slides it across the table', 'flat']]]] },
  tp3: { day: 2, place: 'pizza', if: S => S.done.includes('tp2'), who: 'zoe', all: false, question: 'The girl behind the counter slides over a coffee that is mostly charcoal. "Order up. I burnt it. Character study."', answers: [
    ['laugh', 'Laugh', { zoe: 5, insp: 'wit', mood: { zoe: 'happy' } }, [['zoe', 'Huh. He laughs. Zoe. I make the pizza and the bad decisions.', 'almost smiles', 'happy']]],
    ['complain', 'Ask for a new one', { zoe: -1, insp: 'wit', mood: { zoe: 'flat' } }, [['zoe', 'A critic. Great. One coffee, unburnt, for the author.', 'deadpan', 'flat']]],
    ['tip', 'Leave a big tip', { zoe: 2, mood: { zoe: 'annoyed' } }, [['zoe', 'Wow. Twenty bucks for a burnt coffee. You\'re either rich or lonely.', 'pockets it anyway', 'annoyed']]]] },
  tp4: { day: 2, place: 'street', if: S => S.done.includes('tp3'), who: 'belinda', question: 'A woman in a red coat takes your arm on Main Street. "Mi amor, you dress like a sad librarian. Come. Now."', answers: [
    ['style', 'Let her restyle you', { belinda: 6, insp: 'drama', flag: ['boutique', 'styled'], mood: { belinda: 'giddy' } }, [['belinda', 'Better! Now you look like a man with a secret. I am Belinda. Everyone here will tell you about me. Believe the good parts.', 'spins you toward the mirror', 'giddy']]],
    ['decline', 'Politely decline', { belinda: 1, flag: 'boutique', mood: { belinda: 'flat' } }, [['belinda', 'You will come back. They always come back. Casa Belinda, the red door.', 'lets go of your arm', 'flat']]],
    ['flirt', 'Flirt back', { belinda: 5, insp: 'heart', flag: 'boutique', susp: { wizra: 5 }, mood: { belinda: 'happy' } }, [['belinda', 'Oh, he has a tongue! Careful, writer. I collect interesting men.', 'laughs loudly enough for the street to hear', 'happy']]]] },
  tp5: { day: 20, place: 'cabin', if: S => S.flags.hired || S.flags.casual, who: 'wizra', question: 'Wizra is holding a dusty folder from the bottom drawer: your abandoned first draft. "Can I read it? Please?"', answers: [
    ['yes', 'Yes', { wizra: 8, dev: -3, insp: 'mystery', flag: 'draft_shared', mood: { wizra: 'tender' } }, [['wizra', 'I\'ll be careful with it. I\'m careful with everything of yours.', 'holds it against her chest', 'tender']]],
    ['no', 'Not yet', { wizra: -1, dev: 4, flag: 'draft_taken', mood: { wizra: 'shy' } }, [['wizra', 'Not yet. Okay. That\'s fair. Not yet.', 'puts it back exactly where it was', 'shy']]]] },
  tp6: { day: 48, place: 'boutique', who: 'belinda', all: true, question: 'Halloween at Casa Belinda. Everyone is here, the music is loud, and three people are looking at you. Who do you dance with?', answers: S => [
    ...three('Dance with', w => [{ [w]: 8, insp: 'heart', flag: 'danced_' + w, dev: w === 'wizra' ? -2 : 6, susp: Object.fromEntries(WOMEN.filter(x => x !== w).map(x => [x, 8])), mood: { [w]: 'happy' } },
      [[w, { wizra: 'I practised. In case. I mean, I didn\'t know you\'d ask. I just practised.', zoe: 'Fine. One dance. If you dip me, I\'m billing you.', belinda: 'Finally! I dressed the whole town tonight, and you are the only one worth looking at.' }[w], 'takes your hand', 'happy']]]),
    ['none', 'Stay by the punch bowl', { insp: 'wit', dev: 1 }, [['zoe', 'Wallflower. Respect.', 'raises a paper cup at you from across the room', 'flat']]]] },
  tp7: { day: 95, place: 'street', who: 'zoe', question: 'Snow is coming down hard. Zoe is kicking the tyre of a delivery car that will not start. "It\'s dead. It\'s been dead for years. Tonight it noticed."', answers: [
    ['ride', 'Give her a ride home', { zoe: 6, insp: 'wit', mood: { zoe: 'happy' } }, [['zoe', 'You have heated seats. I take back some of the things I said about you.', 'holds her hands to the vent', 'happy']]],
    ['couch', 'Offer her the cabin couch for the night', { zoe: 9, insp: 'heart', flag: 'zoe_stayed', dev: 5, susp: { wizra: 15, belinda: 6 }, guest: 'zoe', mood: { zoe: 'shy' } }, [['zoe', 'Your couch. Sure. I\'m drawing on your pizza boxes while you sleep, just so you know.', 'looks away, ears red', 'shy']]],
    ['tow', 'Call her a tow truck', { zoe: 1, mood: { zoe: 'flat' } }, [['zoe', 'Practical. Very author-with-a-deadline of you.', 'shrugs', 'flat']]]] },
  tp8: { day: 100, place: 'lodge', who: 'belinda', all: true, question: 'The winter festival. The lights come on over the lodge all at once and everybody looks up. Who do you kiss, if anyone?', answers: S => [
    ...WOMEN.map(w => [w, `Kiss ${NAME[w]}`, S.cast[w].level >= 1 ? { [w]: 10, insp: 'heart', flag: ['kiss_' + w, 'kissed'], dev: w === 'wizra' ? 4 : 8, susp: Object.fromEntries(WOMEN.filter(x => x !== w).map(x => [x, 12])), mood: { [w]: 'tender' } } : { [w]: -2, mood: { [w]: 'shy' } },
      [[w, S.cast[w].level >= 1 ? { wizra: 'I wrote this scene so many times. It was never this good.', zoe: 'Okay. That was not ironic. Don\'t tell anyone.', belinda: 'There. Now the whole town knows, and I did not even have to tell them.' }[w] : 'Oh! I... not yet. Ask me again when you know me.', S.cast[w].level >= 1 ? 'kisses you back under the lights' : 'turns her cheek', S.cast[w].level >= 1 ? 'tender' : 'shy']]]),
    ['none', 'Just watch the lights', { insp: 'mystery' }, [['belinda', 'A man who only watches. Mysterious. Or slow.', 'squeezes your arm and goes to find the mulled wine', 'happy']]]] },
  tp9: { day: 130, place: 'cabin', who: 'wizra', question: 'The storm took the power out an hour ago. A knock. Wizra is on the porch with candles, snow in her hair. "I was worried." The road has been closed for hours. Let her in, or send her home?', answers: [
    ['in', 'Let her in', { wizra: 8, dev: 6, insp: 'dread', flag: 'storm_in', guest: 'wizra', mood: { wizra: 'tender' } }, [['wizra', 'I brought candles. And soup. And the spare blanket you like. I mean, a blanket.', 'steps inside and locks the door behind her', 'tender']]],
    ['kind', 'Let her warm up, then walk her home when it eases', { wizra: 5, dev: -4, insp: 'mystery', flag: 'storm_kind', mood: { wizra: 'happy' } }, [['wizra', 'You\'d walk me? In this? ...Okay. Yes. Thank you for saying it nicely.', 'breathes out', 'happy']]],
    ['home', 'Send her home', { wizra: -4, dev: 9, insp: 'dread', flag: 'storm_out', mood: { wizra: 'sad' } }, [['wizra', 'Of course. Sorry. I\'ll leave the candles here. You shouldn\'t be in the dark.', 'stands on the porch a little too long before she goes', 'sad']]]] },
  tp10: { day: 150, place: 'cabin', who: 'margo', phone: true, question: 'Margo, on the phone: "You are behind, darling. I don\'t care how you fix it." How do you catch up?', answers: [
    ['lock', 'Lock yourself in and write', { flag: 'locked_in', words: 6000, dev: 4, susp: { zoe: 5, belinda: 5 } }, [['margo', 'Good. Phone off. I\'ll tell the world you\'re dead until Friday.', 'hangs up first', 'happy']]],
    ['ghost', 'Let Wizra draft a chapter', { wizra: 6, dev: 15, words: 8000, insp: 'dread', flag: 'ghost', mood: { wizra: 'giddy' } }, [['wizra', 'You\'d let me? Your voice, your world... I know how he talks. I know how you talk. You won\'t be able to tell.', 'is already typing', 'giddy']]],
    ['zoe', 'Ask Zoe to storyboard it with you', { zoe: 8, words: 3500, insp: ['wit', 'wit'], flag: 'zoe_boards', dev: 6, mood: { zoe: 'happy' } }, [['zoe', 'You want comics of your murder book. On pizza boxes. This is the best job I\'ve ever had and I have two.', 'uncaps a marker with her teeth', 'happy']]],
    ['spa', 'Take a spa day with Belinda and come back fresh', { belinda: 8, words: 1500, insp: ['drama', 'heart'], dev: 6, mood: { belinda: 'tender' } }, [['belinda', 'Sit. Breathe. The book is in your shoulders, I can feel it. We will get it out.', 'rolls up her sleeves', 'tender']]]] },
  tp11: { day: 120, if: S => !S.flags.known && partners(S).length >= 2 && (S.day >= 200 || partners(S).some(w => S.hid.susp[w] >= 100)), who: S => partners(S).slice().sort((a, b) => S.hid.susp[b] - S.hid.susp[a])[0],
    question: S => { const w = TP.tp11.who(S), o = partners(S).find(x => x !== w); return `${NAME[w]} has found out about ${NAME[o]}. She is standing very still. "Tell me I'm wrong."`; }, answers: S => { const w = TP.tp11.who(S), o = partners(S).find(x => x !== w); return [
      ['truth', 'Tell her the truth', { [w]: w === 'zoe' ? -4 : -10, dev: w === 'wizra' ? 12 : 4, flag: ['known', 'honest'], mood: { [w]: w === 'belinda' ? 'upset' : 'sad' } }, [[w, { wizra: 'Thank you for telling me. I\'m not angry. I just need to think about what to do. About it.', zoe: 'Okay. That sucks. At least you didn\'t make me drag it out of you.', belinda: 'You tell me this here? In my shop? Out. No. Stay. No! Out.' }[w], w === 'wizra' ? 'smiles' : 'looks away', w === 'belinda' ? 'upset' : 'sad']]],
      ['lie', 'Lie', { [w]: -6, [o]: -6, dev: 10, flag: ['known', 'burned'], insp: 'drama', mood: { [w]: 'upset' } }, [[w, 'Belinda does my hair. Everyone in this town does everyone\'s something. I already knew. I wanted to see if you\'d say it.', 'picks up her coat', 'upset']]],
      ['talk', 'Suggest all three of you talk', { [w]: w === 'belinda' ? -6 : -2, flag: ['known', 'honest', 'talked'], dev: w === 'wizra' ? 8 : 3, mood: { [w]: 'flat' } }, [[w, { wizra: 'All three of us. Sure. I\'d like to hear what she has to say.', zoe: 'A group chat about my love life. Cool. Cool cool cool. ...Fine.', belinda: 'A meeting. Like a business. Madre mía. Bring wine, and I will listen.' }[w], 'folds her arms', 'flat']]]]; } },
  tp12: { day: 215, place: 'boutique', who: 'belinda', question: 'Casa Belinda\'s window is smashed and red paint runs down the door. Belinda is sweeping glass in heels. "Who would do this to me?"', answers: [
    ['kids', 'Help her clean up: "Probably kids"', { belinda: 7, insp: 'drama', flag: 'cleaned', dev: 2, mood: { belinda: 'tender' } }, [['belinda', 'Kids. Yes. Kids. Hold the dustpan, and do not look at me, I am not crying.', 'hands you a broom', 'tender']]],
    ['know', 'Help her clean up: "I think I know who"', { belinda: 8, insp: 'dread', flag: ['cleaned', 'suspects'], dev: 6, mood: { belinda: 'upset' } }, [['belinda', 'You know? Then say it. No. Do not say it. Not until you are sure. People here remember an accusation for forty years.', 'grips your sleeve', 'upset']]],
    ['leave', 'Say you\'re sorry and leave her to it', { belinda: -8, flag: 'left_belinda', mood: { belinda: 'sad' } }, [['belinda', 'Go, then. Write your book. It is fine. It is only my life on the pavement.', 'keeps sweeping', 'sad']]]] },
  tp13: { day: 235, place: 'lodge', who: 'margo', all: true, question: 'Margo is in town for one night, in heels that have never met gravel. She looks over her glasses at the room. "So. Who here is with you?"', answers: S => [
    ...three('Introduce', w => [{ [w]: 7, flag: 'intro_' + w, dev: w === 'wizra' ? -3 : 9, susp: Object.fromEntries(WOMEN.filter(x => x !== w).map(x => [x, 10])), mood: { [w]: 'happy' }, selfie: 'visit' },
      [['margo', { wizra: 'The assistant. Your emails got very punctual in October. Now I see why.', zoe: 'The chef. You\'re the reason chapter 5 is funny. Keep him fed.', belinda: 'The boutique. Darling, that coat. We need to talk about a memoir.' }[w], 'shakes her hand for exactly one second', 'happy']]]),
    ['work', 'No one. It\'s just work', { dev: 2, selfie: 'visit' }, [['margo', 'Just work. Good. Lie to your girlfriends, darling, never to your agent.', 'orders for both of you', 'flat']]]] },
  tp14: { day: 250, place: 'flat', if: S => S.hid.devotion >= 45, who: 'wizra', question: 'Her bedroom door is open. One wall is a corkboard: photos of you, a book signing ticket, your coffee orders, red string. Wizra is in the doorway behind you with two mugs.', answers: [
    ['confront', 'Confront her, kindly: this isn\'t okay, and she needs help', { wizra: -4, dev: -18, mask: -20, insp: 'dread', flag: ['wall', 'help'], mood: { wizra: 'upset' } }, [['wizra', 'I know how it looks. I know. I didn\'t want you to see it like this. ...Would you still talk to me, if I talked to someone?', 'sets the mugs down very carefully', 'upset']]],
    ['pretend', 'Pretend you didn\'t see it', { dev: 8, insp: 'dread', flag: ['wall', 'pretended'], mood: { wizra: 'happy' } }, [['wizra', 'Tea! Sorry about the mess. I\'m working on a... project.', 'closes the door with her foot, smiling', 'happy']]],
    ['sweet', 'Tell her it\'s sweet', { wizra: 8, dev: 16, insp: 'dread', flag: ['wall', 'sweet'], mood: { wizra: 'tender' } }, [['wizra', 'You think so? I knew you\'d understand. Nobody understands. I have more. Do you want to see the rest?', 'takes your hand', 'tender']]]] },
  tp15: { day: 290, place: 'lake', who: 'zoe', all: true, question: 'The hottest day of the year. Shepers Lake is full of towels and radios. Who do you spend the beach day with?', answers: S => [
    ...three('Go with', w => [{ [w]: 9, insp: 'heart', flag: ['beach_' + w, 'kiss_' + w], dev: w === 'wizra' ? -2 : 8, susp: Object.fromEntries(WOMEN.filter(x => x !== w).map(x => [x, 10])), guest: w, mood: { [w]: 'giddy' } },
      [[w, { wizra: 'I made a list of beach activities ranked by how much you\'d like them. Number one is a surprise.', zoe: 'I brought a water gun and zero sunscreen. Decisions were made.', belinda: 'Carry the umbrella. And the bag. And the other bag. Perfect. Now we may relax.' }[w], 'waves you over', 'giddy']]]),
    ['alone', 'Go alone, with a notebook', { insp: ['mystery', 'mystery'], dev: 1 }, [['zoe', 'He brought homework to the beach.', 'shakes her head from the snack bar', 'flat']]]] },
  tp16: { day: 305, place: 'pizza', if: S => S.cast.zoe.level >= 2, who: 'zoe', question: 'Zoe pushes a pizza box across the counter. Inside the lid: Inspector Vale, in ink, exactly as you imagined him. "I want to illustrate book 3. For real."', answers: [
    ['yes', 'Yes', { zoe: 12, flag: 'zoe_art', insp: 'wit', dev: 8, mood: { zoe: 'giddy' } }, [['zoe', 'Wait, actually? Okay. Okay! I need better pens. And a contract. And to lie down.', 'grins, for once without irony', 'giddy']]],
    ['no', 'No', { zoe: -10, mood: { zoe: 'sad' } }, [['zoe', 'Yeah. No. Dumb idea. Forget it. Your pizza\'s on the house, it\'s burnt anyway.', 'closes the lid', 'sad']]],
    ['show', 'Show me more first', { zoe: 4, flag: 'zoe_art_maybe', mood: { zoe: 'happy' } }, [['zoe', 'A portfolio review. Brutal. I have nine years of pizza boxes in my car. You asked for this.', 'cracks her knuckles', 'happy']]]] },
  tp17: { day: 335, place: 'cabin', who: 'margo', phone: true, question: 'Margo, by email, 6 a.m.: "The printer needs the dedication page today. Who is this book for?"', answers: S => [
    ...WOMEN.map(w => [w, `For ${NAME[w]}`, { [w]: 10, flag: 'ded_' + w, dev: w === 'wizra' ? (S.flags.help ? -5 : 6) : 12, mood: { [w]: 'tender' } }, [[w, { wizra: 'For me. In print. Every copy. Forever.', zoe: 'You put my name in a book. In front of the book. I\'m going to be weird about this for a week.', belinda: 'For Belinda. Yes. In italics, I hope. I will buy fifty.' }[w], 'reads it twice', 'tender']]]),
    ['margo', 'For Margo', { flag: 'ded_margo', dev: 6 }, [['margo', 'Flattery. I\'ll allow it. Now finish the last chapter.', 'forwards it to the printer in under a minute', 'happy']]],
    ['readers', 'For the readers', { flag: 'ded_readers', dev: 3 }, [['margo', 'Safe. Sweet. Sells. Done.', 'ticks a box', 'happy']]]] },
  tp18: { day: 345, place: 'cabin', if: S => S.hid.devotion >= 70, who: 'wizra', question: 'Wizra is sitting on the end of your bed when you wake up. She has been there a while. "Would you stay? Here. With me. Always."', answers: [
    ['yes', 'Yes', { wizra: 10, dev: 20, flag: 'always_yes', mood: { wizra: 'tender' } }, [['wizra', 'I knew it. I always knew it. You don\'t have to worry about anything ever again.', 'rests her head on your shoulder', 'tender']]],
    ['no', 'No', { dev: 12, flag: 'always_no', insp: 'dread', mood: { wizra: 'flat' } }, [['wizra', 'You\'re tired. You don\'t mean that. You\'ll feel differently once the book is done. I\'ll make sure you can focus.', 'smooths the blanket', 'flat']]],
    ['kind', 'Not like this. You need help, and I\'ll help you find it', { dev: -25, flag: ['always_kind', 'help'], mood: { wizra: 'sad' } }, [['wizra', 'Not like this. ...Okay. I heard you. I\'m going to go home now. Will you call me tomorrow? Just call.', 'stands up slowly', 'sad']]]] },
};
const TP_ORDER = Object.keys(TP);
const val = (v, S) => typeof v === 'function' ? v(S) : v;
function pendingOf(S, tp, callId) { const id = callId || TP_ORDER.find(k => TP[k] === tp); return { id, who: val(tp.who, S), place: tp.place || S.place, question: val(tp.question, S).replace(/\{name\}/g, S.name), answers: val(tp.answers, S).map(a => ({ id: a[0], text: a[1] })) }; }
const ready = (S, k) => !S.done.includes(k) && S.day >= TP[k].day && (!TP[k].if || TP[k].if(S));
/* the next scene that can open right where he stands; sets S.pending */
/* Margo's weekly video call (every week from the second, on a morning): she asks for the word count, and he tells her the truth, rounds up, or lies.
   She remembers: lies make her warmer now and harder later (and colder in the Dropped ending); the truth when he is behind makes her stern. */
const pace = S => Math.round(S.day / LAST_DAY * CHAPTERS * 10) / 10;
function callTP(S) { const done = chaptersDone(S), behind = done + S.book.words / CHAPTER_WORDS < pace(S) - 0.5, words = S.book.total, dl = DEADLINES.find(x => x.day >= S.day) || DEADLINES[3];
  return { who: 'margo', phone: true, call: true, question: `Margo's weekly video call. She looks at you over her glasses. "Word count, darling."\n\nThe truth: ${words.toLocaleString('en-US')} words, ${done} of ${CHAPTERS} chapters done. Her next deadline is ${dl.chapters} chapters by ${dateOf(dl.day).text}.`,
    answers: [
      ['truth', `Tell her the truth: ${words.toLocaleString('en-US')} words`, { flag: 'margo_truth', mood: { margo: behind ? 'stern' : 'delighted' }, calls: { truth: 1 } }, [['margo', behind ? 'Thank you for not lying to me. Now go and fix it. I want a chapter by next week, and I want it to hurt.' : 'Well. Look at you. Keep going exactly like this and I will start being nice to people.', behind ? 'sets her coffee down very gently' : 'almost smiles', behind ? 'stern' : 'delighted']]],
      ['round', 'Round it up a little', { mood: { margo: 'skeptical' }, calls: { round: 1 } }, [['margo', 'Mm. "A little." I can hear rounding, darling. I raised two teenagers and a novelist.', 'raises an eyebrow', 'skeptical']]],
      ['lie', 'Tell her the next chapter is nearly done', { mood: { margo: 'smiling' }, calls: { lie: 1 } }, [['margo', 'Nearly done! Wonderful. Send it Friday, then. I will be watching my inbox like a hawk with a grudge.', 'beams, and writes Friday on a sticky note', 'smiling']]]] }; }
function openScene(S) { if (S.pending || !S.on) return null;
  if (S.slot === 0 && S.day >= 8 && S.day % 7 === 3 && !S.done.includes('call' + S.day) && S.done.includes('tp2')) { S.pending = pendingOf(S, callTP(S), 'call' + S.day); return S.pending; } const k = TP_ORDER.find(k => ready(S, k) && (!TP[k].place || TP[k].place === S.place || (k === 'tp4' && S.place === 'boutique'))); if (k) S.pending = pendingOf(S, TP[k]); return S.pending; }
const waiting = S => TP_ORDER.find(k => ready(S, k));
function nextHint(S) {
  if (!S.on) return ''; if (S.pending) return 'A choice is waiting.';
  const k = waiting(S); if (k) { const who = val(TP[k].who, S); return TP[k].place ? `${k === 'tp2' ? 'Coffee with Wizra' : 'Something is happening'} at ${PLACE_NAME[TP[k].place]}` : `${NAME[who]} wants to talk`; }
  const later = TP_ORDER.filter(k => !S.done.includes(k) && TP[k].day > S.day).sort((a, b) => TP[a].day - TP[b].day)[0], dl = DEADLINES.find(d => d.day >= S.day);
  const parts = []; if (later === 'tp2') parts.push('Coffee with Wizra at Peak Pizza, tomorrow morning'); if (dl) parts.push(`Margo's deadline: ${dl.chapters} chapters by ${dateOf(dl.day).text}`); return parts.join('. ');
}

export function choose(S, id, answer) {
  if (!S.pending || S.pending.id !== id) return { error: 'That choice is not waiting.', code: 409 };
  const tp = /^call\d+$/.test(id) ? callTP(S) : TP[id], a = val(tp.answers, S).find(x => x[0] === answer); if (!a) return { error: 'No such answer.', code: 400 };
  if (a[2] && a[2].calls) { const c = S.calls || (S.calls = { truth: 0, round: 0, lie: 0 }); for (const k in a[2].calls) c[k] = (c[k] || 0) + a[2].calls[k]; }
  const e = a[2] || {}, lines = (a[3] || []).concat(tp.after ? tp.after(S) : []).map(([who, text, action, mood]) => ({ who, text: text.replace(/\{name\}/g, S.name), actions: action ? [action] : [], mood: mood || S.cast[who].mood }));
  fx(S, e); if (e.words) addWords(S, e.words);
  S.done.push(id); S.flags[id + '_' + answer] = 1; S.pending = null; if (S.chap) { S.chap.choices.push(a[1]); if (/^(kiss_|danced_|beach_|ded_)/.test([].concat((a[2] || {}).flag || []).join(' ')) || /^(kiss|beach)/.test([].concat((a[2] || {}).flag || []).join(' '))) S.chap.romance++; if (a[0] === 'lie' || (a[2] && a[2].calls && a[2].calls.lie)) S.chap.lies++; }
  (S.log || (S.log = [])).push({ day: S.day, season: seasonOf(S.day), who: val(tp.who, S), q: val(tp.question, S).replace(/\{name\}/g, S.name).slice(0, 240), a: a[1] });
  for (const l of lines) if (S.cast[l.who]) { S.cast[l.who].mood = l.mood; S.lastTalk[l.who] = S.day; }
  if (!tp.phone) { const stay = [...new Set([val(tp.who, S), ...lines.map(l => l.who)])].filter(w => w !== 'margo'); const prev = S.linger && S.linger.day === S.day && S.linger.slot === S.slot ? S.linger.who : []; S.linger = { day: S.day, slot: S.slot, place: tp.place || S.place, who: [...new Set([...prev, ...stay])] }; }
  if (id === 'tp2' && S.flags.cv_visit) text(S, 'wizra', 'Left my CV in your mailbox. References on the back.');
  openScene(S); return { lines, state: view(S) };
}

// ---------- time ----------
const NOTES = [
  ['You are a little awkward and very keen on the work. You have started reading his books for the job and keep finding things in them to ask about.', 'You found something useful for his research today, and you are quietly proud of it.'],
  ['You already know his coffee order and what he lost last week. If he lost something, an identical new one has turned up.', 'You answer him at once, whatever the hour, and never mention being tired.'],
  ['You happen to be wherever he is today, and you have a reason ready. You know one thing about his day he has not told you; you do not explain how.', 'You have read a page he threw away. You may quote it, kindly.'],
  ['If another woman comes up, you are warm about her and change the subject within one sentence. You mention, lightly, a small thing that went wrong for her this week.', 'You offer to handle his email and his calendar, so he can focus.'],
  ['You speak about his book as "ours" once, then correct yourself. You straighten his things as if you live here.', 'You are very calm today. You watch how he reacts to small things.'],
  ['You are calm and certain. You talk about next year as settled. You do not raise your voice.', 'You ask him, once, whether he is happy here. His answer matters a great deal to you.']];
const SIGNS = [[],
  ['The pen you lost last week is on the desk. Identical, but new.', 'Your phone buzzes before you put it down: Wizra, replying already.', 'A coffee is waiting at your usual table. Nobody saw who ordered it.'],
  ['The crumpled page from the bin is flat on the desk, with a paperclip.', 'Fresh footprints lead to the cabin window and back.', 'Wizra mentions, in passing, the thing you only told Zoe.'],
  ['Peak Pizza got your order wrong again. Zoe swears the ticket was changed.', 'Casa Belinda has three new one-star reviews, all from accounts made today.', 'An email from Margo arrives two days late, already marked as read.'],
  ['There are notes in the margin of chapter 7, in handwriting that is not yours.', 'The spare key is not under the pot. The door was locked from the inside when you got home.', 'Corwin\'s new assistant, in your own draft, has Wizra\'s haircut. You don\'t remember writing that.'],
  ['The cabin\'s landline has no dial tone.', 'Your car keys are on a hook you don\'t own.', 'A place is set for two at your table, every night.']];
const TEXTS = { wizra: ['Morning!! I found three sources on fog signals. Want them now or with coffee?', 'Are you writing? Don\'t answer. Write. (But are you?)', 'Thursday is D&D at the library. You could watch. Or play. Or just be there.', 'Saw your light on late. Drink water.'],
  zoe: ['you up', 'made a pizza that looks like your face. it\'s the special now', 'slow night. tell me a murder', 'drew your inspector as a raccoon. it\'s canon'],
  belinda: ['Mi amor, new jackets arrived. One is yours. I have decided.', 'The whole town is talking about your book. I started it. You are welcome.', 'Spa is quiet today. Your shoulders are a crime. Come.', 'Dinner at the lodge on Friday? Wear the blue.'],
  margo: ['Word count, darling. A number. Not a feeling.', 'Weekly check-in. Tell me something true about chapter {ch}.', 'I had lunch with your editor. I lied beautifully. Make it true.'] };
function addWords(S, n) { const b = S.book, out = { words: n, finished: [] }; b.total += n; if (S.chap) S.chap.words += n; b.words += n; while (b.words >= CHAPTER_WORDS && b.chapter <= CHAPTERS) { b.words -= CHAPTER_WORDS; b.done.push({ chapter: b.chapter, day: S.day }); out.finished.push(b.chapter); b.chapter++; } if (b.chapter > CHAPTERS) b.words = 0; return out; }
const chaptersDone = S => S.book.done.length;
/* one day turns over: quiet words, texts, Wizra's note, suspicion, deadlines. Returns what happened, for a summary. */
function newDay(S, sum) {
  S.day++; S.slot = 0; S.gained = {}; if (S.day <= LAST_DAY && dateOf(S.day).m !== dateOf(S.day - 1).m) sum.chapter = newChapter(S);   /* a new month is a new chapter of the year, opened by an excerpt from his books */ if (S.guest && S.guest.day < S.day) S.guest = null; const st = stageOf(S), f = S.flags;
  if (S.day > LAST_DAY) return end(S);
  /* neglect: an assistant he has not spoken to in three days minds it */
  /* her attachment grows over the year whatever he does (about 15 points a season, so every player sees it by spring), and how he treats her sets how fast and how far:
     closeness (rapport) a little, romance with her more, romance with her while he is seeing someone else more again, getting close then disappearing (three days without
     a word) most of all; honesty and kind boundaries pull it back, and getting her help (turning points 14 and 18) most of all. It only drifts up: the big moments
     (turning points) move it both ways. The darkest stages still need the dark choices. */
  { const w = S.cast.wizra, gap = S.day - (S.lastTalk.wizra || 1), others = partners(S).filter(x => x !== 'wizra').length;
    if (f.hired || f.casual || S.done.includes('tp2')) { if (w.rapport >= 20 && gap === 3) S.flags.wz_dropped = (S.flags.wz_dropped || 0) + 1;
      const target = S.day * 0.16 + Math.min(22, w.rapport * 0.25) + (w.level >= 2 ? 10 : 0) + (w.level >= 2 && others ? 15 : 0) + Math.min(20, (S.flags.wz_dropped || 0) * 4) - (f.draft_shared ? 4 : 0) - (f.storm_kind ? 4 : 0) - (f.honest ? 6 : 0) - (f.help ? 20 : 0);
      if (S.hid.devotion < target) S.hid.devotion = clamp(S.hid.devotion + (target - S.hid.devotion) * 0.05, 0, 100); } }
  if (f.help && S.day % 5 === 0) S.hid.devotion = clamp(S.hid.devotion - 2, 0, 100);
  if (f.ghost && chaptersDone(S) < CHAPTERS) { sum.words += addWords(S, 300).words; if (S.day % 6 === 0) S.hid.devotion = clamp(S.hid.devotion + 1, 0, 100); }
  /* two at once, in secret: suspicion grows on its own */
  const p = partners(S); if (p.length >= 2 && !f.known) for (const w of p) S.hid.susp[w] = clamp(S.hid.susp[w] + 2, 0, 100);
  S.hid.mask = clamp(100 - S.hid.devotion * 0.8 - (f.wall ? 15 : 0), 0, 100);
  S.note = pick(NOTES[st], 'note', S.seed, S.day);
  for (const w of WOMEN) { const lv = S.cast[w].level, every = w === 'wizra' ? Math.max(1, 4 - st) : lv >= 2 ? 2 : lv >= 1 ? 4 : 9; if ((w !== 'wizra' || f.hired || f.casual) && (S.done.includes('tp4') || w === 'wizra') && hash('txt', S.seed, w, S.day) % every === 0) { text(S, w, pick(TEXTS[w], 't', S.seed, w, S.day)); sum.texts[w] = (sum.texts[w] || 0) + 1; } }
  if (S.day % 7 === 0) { text(S, 'margo', pick(TEXTS.margo, 'm', S.seed, S.day).replace('{ch}', S.book.chapter)); sum.lines.push(S.day % 28 === 0 ? 'Margo called twice.' : 'Margo checked in.'); if (S.day % 28 === 0) { const s = unlock(S, 'checkin'); if (s) sum.selfies.push(s); } }
  S.sign = '';
  /* a sign: most days it is only something she did, which she keeps to herself unless he asks (she has an innocent answer ready); one in three he notices for himself */
  if (st >= 1 && hash('sign', S.seed, S.day) % Math.max(2, 9 - st * 2) === 0) { const s = pick(SIGNS[st], 's', S.seed, S.day); S.sign = s; if (hash('seen', S.seed, S.day) % 3 === 0) { S.insp.dread = Math.min(9, S.insp.dread + 1); sum.notices.push(s); if (S.chap) S.chap.notices++; } }
  const dl = DEADLINES.find(d => d.day === S.day - 1);
  if (dl) { if (chaptersDone(S) >= dl.chapters) { const s = unlock(S, 'milestone'); sum.lines.push(`Margo's deadline met: ${dl.chapters} chapters.`); if (s) sum.selfies.push(s); } else { S.book.missed++; const s = unlock(S, 'warning'); if (s) sum.selfies.push(s); sum.lines.push(`Margo's deadline missed: ${chaptersDone(S)} of ${dl.chapters} chapters.`); text(S, 'margo', S.book.missed >= 2 ? 'That is two. I\'m sorry, darling. I can\'t sell a book that doesn\'t exist.' : 'You missed it. One more and I can\'t protect you. Pages.'); if (S.book.missed >= 2) return end(S); } }
  sum.days++;
}
const newSum = () => ({ days: 0, words: 0, texts: {}, lines: [], notices: [], selfies: [] });
function tick(S, sum) { if (S.slot < 3) { S.slot++; S.gained = {}; } else newDay(S, sum); }
const eventsOf = sum => [...(sum.chapter ? [{ kind: 'chapter', chapter: sum.chapter }] : []), ...sum.notices.map(t => ({ kind: 'notice', text: t })), ...sum.selfies.map(s => ({ kind: 'selfie', who: 'margo', file: s.file, caption: s.caption }))];
const cardOf = sum => ({ days: sum.days, words: sum.words, texts: sum.texts, lines: sum.lines.concat(sum.notices) });

export function go(S, place) {
  if (!S.on) return { error: 'The story is over.', code: 409 }; if (!PLACES.includes(place)) return { error: 'No such place.', code: 400 };
  if (S.pending) return { error: 'A choice is waiting first.', code: 409 };
  const before = here(S), sum = newSum(), from = S.place; S.place = place; if (!sameBuilding(from, place)) tick(S, sum);
  if (!S.on) return { state: view(S), arrived: [], summary: cardOf(sum) };
  if (place === 'flat' && whereIs(S, 'wizra') !== 'flat' && !S.done.includes('tp14') && ready(S, 'tp14')) S.guest = { who: 'wizra', day: S.day };
  /* being seen with one while seeing another, in secret */
  const now = here(S), p = partners(S); if (p.length >= 2 && !S.flags.known) for (const w of now) if (p.includes(w)) for (const o of p) if (o !== w && S.texts.some(t => t.who === o && !t.read)) S.hid.susp[o] = clamp(S.hid.susp[o] + 3, 0, 100);
  openScene(S);
  const out = { state: view(S), arrived: here(S).map(who => ({ who })) }; if (sum.days || sum.notices.length || sum.selfies.length) { out.summary = cardOf(sum); out.events = eventsOf(sum); } return out;
}

export function rest(S, until) {
  if (!S.on) return { error: 'The story is over.', code: 409 }; if (S.pending) return { error: 'A choice is waiting first.', code: 409 };
  const sum = newSum();
  if (until === 'next') tick(S, sum);
  else if (until === 'sleep') { while (S.on && S.slot < 3) tick(S, sum); if (S.on) tick(S, sum); }
  else if (until === 'skip') { let n = 0; do { while (S.on && S.slot < 3) tick(S, sum); if (S.on) tick(S, sum); if (S.on && chaptersDone(S) < CHAPTERS) sum.words += addWords(S, 150).words; n++; } while (S.on && !waiting(S) && n < 45 && !DEADLINES.some(d => d.day === S.day + 1)); }
  else return { error: 'until is next, sleep or skip.', code: 400 };
  if (S.on && until !== 'next') S.place = 'cabin';
  openScene(S); return { state: view(S), summary: cardOf(sum), events: eventsOf(sum) };
}

export function write(S, beat, score) {
  if (!S.on) return { error: 'The story is over.', code: 409 }; if (S.pending) return { error: 'A choice is waiting first.', code: 409 };
  if (!BEATS[beat]) return { error: 'beat is clue, chase, confession, twist or quiet.', code: 400 }; if (S.place !== 'cabin') return { error: 'The laptop is at the cabin.', code: 409 };
  if (chaptersDone(S) >= CHAPTERS) return { error: 'The book is finished.', code: 409 };
  score = clamp(+score || 0, 0, 1); const want = BEATS[beat], used = [];
  for (const k of [want, ...KINDS.filter(k => k !== want).sort((a, b) => S.insp[b] - S.insp[a])]) { while (used.length < 2 && S.insp[k] > 0) { S.insp[k]--; used.push(k); } if (used.length >= 2) break; }
  const block = !used.length; let words = 1700 * (0.5 + score) * (S.slot === 0 ? 1.25 : 1) * (S.tired === S.day && S.slot === 0 ? 0.8 : 1) * (used.includes(want) ? 1.15 : 1); if (block) words /= 2; words = Math.round(words / 10) * 10;
  for (const k of used) S.book.mix[k] = (S.book.mix[k] || 0) + 1;
  const got = addWords(S, words), out = { words, chapter: S.book.chapter, chapterWords: CHAPTER_WORDS, inspiration: { used } }; if (block) out.block = true;
  if (got.finished.length) { const s = unlock(S, 'chapter') || unlock(S, 'milestone'); if (s) out.selfie = { who: 'margo', file: s.file, caption: s.caption }; out.finished = got.finished; }
  if (S.slot === 3) S.tired = S.day + 1;
  const sum = newSum(); tick(S, sum); openScene(S); out.state = view(S); if (sum.notices.length || sum.selfies.length || sum.lines.length) { out.summary = cardOf(sum); out.events = eventsOf(sum); } return out;
}

// ---------- the ending ----------
function end(S) {
  const f = S.flags, c = S.cast, st = stageOf(S), fin = chaptersDone(S) >= CHAPTERS, p = partners(S), top = best(S), mix = Object.entries(S.book.mix).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const E = (id, title, text) => ({ id, title, text });
  let e;
  if (S.book.missed >= 2 || !fin) e = E('dropped', 'Dropped', ((S.calls && S.calls.lie) || 0) >= 3 ? 'Margo drops you by email, two lines long. She does not call. You lied to her too many Fridays.' : 'Margo drops you on a video call, gently, and tells you to call her when you are ready to write again. The book stays in the drawer, and the cabin goes back on the rental site.');
  else if (f.always_yes) e = E('forever', 'Forever Reader', 'You said yes to "always". The book is a hit. You never do find out where your car keys went.');
  else if (st >= 5 && f.always_no) e = E('season', 'Closed for the Season', 'Nobody locks a door. She just quietly takes over: your phone, Margo\'s emails, the lease on the cabin, a town that thinks the two of you are engaged. By the time you notice, there is nowhere left that expects you back.');
  else if (st >= 5) e = E('final', 'The Final Chapter', 'A fire at Casa Belinda. An accident on Zoe\'s delivery route. A storm, the cabin, and Wizra in the doorway with the last page.');
  else if (f.ghost && (f.sweet || f.pretended || st >= 3)) e = E('ghost', 'Ghostwriter', 'Book 3 is a hit, and she wrote most of it. In the last line you realise she has been writing you, too.');
  else if (f.burned) e = E('burned', 'Burned Bridges', 'Everyone knows. The book is finished, and you eat Peak Pizza alone. Zoe still burns it.');
  else if (f.talked && p.length >= 2 && (!p.includes('wizra') || st <= 1)) e = E('together', 'Together', `${p.map(w => NAME[w]).join(' and ')}, knowingly, in one cabin. It should not work. It does.`);
  else if (c.wizra.level >= 3 && top === 'wizra' && (st <= 2 || (f.help && st <= 3))) e = E('muse', 'The Muse', 'She got help and kept her boundaries. The two of you co-write the official Lantern Ward companion.');
  else if (f.intro_belinda && f.ded_margo && c.belinda.level >= 1) e = E('sold', 'Sold Out', 'Margo signs Belinda\'s memoir. You write the foreword, in the best-selling year of your life.');
  else if (c.zoe.level >= 1 && c.wizra.level >= 1 && st === 0 && f.ded_readers && p.length === 0) e = E('club', 'Fan Club', 'Zoe and Wizra start a fan art zine and keep each other in check. You get issue one, signed.');
  else if (f.zoe_art && c.zoe.level >= 2 && top === 'zoe') e = E('zoe', 'Ink and Dough', 'Zoe illustrates book 3. You stay in town, and the cover has a pizza box hidden in it.');
  else if (c.belinda.level >= 2 && top === 'belinda') e = E('belinda', 'Encore', 'The shop survives, the book has a glamorous villain, and the two of you go to Seville for the launch.');
  else if (p.length && p[0] === 'wizra') e = st <= 2 ? E('muse', 'The Muse', 'You and Wizra stay in Little Shepersville after the launch. She is still a little much. You find you do not mind.') : E('kept', 'Kept', 'You and Wizra stay in Little Shepersville after the launch. She handles everything now: the calls, the mail, the shopping. You find you hardly need to leave the cabin. You find you hardly want to.');   /* (with Wizra, how far her attachment went decides which) */
  else if (p.length) e = E(p[0] === 'zoe' ? 'zoe' : 'belinda', p[0] === 'zoe' ? 'Ink and Dough' : 'Encore', `You and ${NAME[p[0]]} stay in Little Shepersville after the launch.`);
  else e = E('quiet', 'The Quiet Hour', 'No romance. The best-plotted book of the series. You drive out of town in August with the windows down.');
  e.book = { finished: fin, chapters: chaptersDone(S), words: S.book.total, mood: mix.slice(0, 2) };
  S.ending = e; S.on = false; S.pending = null; S.day = Math.min(S.day, LAST_DAY + 1);
}

// ---------- what the player may see ----------
export function view(S) {
  if (!S) return { on: false };
  const d = dateOf(Math.min(S.day, LAST_DAY)), cast = {}, dl = DEADLINES.find(x => x.day >= S.day) || DEADLINES[3], unread = {};
  for (const w of CAST) { const where = whereIs(S, w); cast[w] = w === 'margo' ? { where, here: where === S.place, mood: S.cast[w].mood } : { where, here: where === S.place, mood: S.cast[w].mood, level: S.cast[w].level }; }
  for (const t of S.texts) if (!t.read) unread[t.who] = (unread[t.who] || 0) + 1;
  const out = { on: S.on, name: S.name, day: S.day, season: seasonOf(Math.min(S.day, LAST_DAY)), time: SLOTS[S.slot], date: d.text, place: S.place, cast, pending: S.pending,
    book: { chapter: Math.min(S.book.chapter, CHAPTERS), words: S.book.words, chapterWords: CHAPTER_WORDS, total: S.book.total, finished: chaptersDone(S), deadline: { day: dl.day, date: dateOf(dl.day).text, chapters: dl.chapters }, missed: S.book.missed },
    inspiration: { ...S.insp }, unread, inbox: S.texts.slice(-12).map(t => ({ who: t.who, text: t.text, date: dateOf(t.day).text, read: t.read })), next: nextHint(S) };
  { const o = (S.openings || []).slice(-1)[0]; if (o && o.chapter) out.opening = { chapter: o.chapter, book: o.book, bookTitle: BOOKS[o.book].title, ready: !!o.text }; out.chapter = o ? o.chapter || 1 : 1; }
  out.pages = (S.openings || []).filter(o => o.text && o.chapter).map(o => ({ chapter: o.chapter, book: o.book, bookTitle: BOOKS[o.book].title }));   /* the chapter openers so far (read them with /api/story/opening) */
  if (S.ending) out.ending = S.ending; return out;
}
export const selfies = S => (S ? S.selfies : []).map(s => ({ file: s.file, caption: s.caption, at: s.at.date }));

// ---------- talking ----------
/* how each one talks, what she wants and fears (story/cast.md has the longer version); added under her description in every prompt */
const VOICE = {
  wizra: 'How you talk: in bursts; you overshare, catch yourself, go quiet; you laugh at the wrong moment; precise about facts and sources; dry once you are comfortable; you restart sentences with "okay". You want to be useful to someone who matters, and to be noticed. You fear being "just staff", being forgotten, cancelled plans. Private: your parents moved away two years ago; you say staying was your choice.',
  zoe: 'How you talk: deadpan and short; lowercase in texts; you joke instead of answering; when you mean something you say it fast and change the subject. You want to draw for a living and would never say so. You fear trying for real and failing, and pity. Private: art-school dropout, nine years of comics on pizza boxes in your car.',
  belinda: 'How you talk: big, warm, theatrical; "mi amor", "madre mía", "cariño"; you give orders as compliments and tell gossip with love in it. You want to be seen, to be in his book (as the glamorous villain), and for the shop to survive. You fear the shop closing, being boring, a lonely winter. Private: the shop is three months from closing.',
  margo: 'How you talk: brisk, dry, fond under the steel; "darling"; numbers, not feelings. You want the book, then the next one. You fear him burning out like your last author. Your cat is called Biscuit.' };
const WHO = {
  wizra: n => `You are Wizra, 22. You work at the Little Shepersville library, run the Thursday D&D club and are doing an online degree. You are a goth nerd: awkward (you overshare, then go quiet; you laugh at the wrong moment), but capable, dry and brilliant at research, and a little lonely in this town. ${n} is a novelist who hired you through TownHire to help research his book. You had not read his books before you met him; now you are reading all of them, for the job, and his work interests you more than you expected. You care about getting things right for him.`,
  zoe: n => `You are Zoe, 23, chef and delivery driver at Peak Pizza in Little Shepersville. Very dry, ironic about everything, including how much you like someone. Pink and blonde split hair, ear cuffs. You dropped out of art school and still draw comics on pizza boxes, which you do not tell people. You work late and text at 1 a.m. Earnestness makes you squirm; you answer it with a joke. ${n} is the novelist renting the cabin.`,
  belinda: n => `You are Belinda, 29, from Seville, owner of Casa Belinda: a boutique with the town's only massage spa in the back (a real, proper spa). Vivacious, a diva, generous, loud, and you know every secret in town. You drop a Spanish word now and then ("mi amor", "madre mía"). You want to be in a book, ideally as the glamorous villain. The shop is struggling and you are lonelier than you let anyone see. ${n} is the novelist renting the cabin, and you have decided to fix how he dresses.`,
  margo: n => `You are Margo Vance, 41, literary agent, in the city. Terrifyingly organised, dry, fond of ${n} under the steel. You call him "darling". You want pages, not feelings. You are his agent only: not a romance, and you turn any flirting into a deadline. You are on a video call or texting with him.` };
const LEVEL_TEXT = ['You have only just met him.', 'You like him and you are getting to know him.', 'There is something between you: you have kissed, and you are seeing each other.', 'You are a couple, and close.', 'You are deeply in love with him.'];
const ACT = /\*([^*]{1,160})\*/g;
export function canSay(S, who) { if (!S || !S.on) return 'The story is over.'; if (!CAST.includes(who)) return 'No such person.'; if (who !== 'margo' && who !== 'wizra' && !S.done.includes(who === 'zoe' ? 'tp3' : 'tp4') && whereIs(S, who) !== S.place) return `You have not met ${NAME[who]} yet.`; if (who === 'wizra' && !S.done.includes('tp1') && whereIs(S, 'wizra') !== S.place) return 'You have not met Wizra yet.';   /* (sitting across from her at the first meeting counts) */ return ''; }
export function sayPrompt(S, who, said) {
  const present = here(S), near = whereIs(S, who) === S.place, c = S.cast[who], others = present.filter(w => w !== who).map(w => NAME[w]);
  const lines = [WHO[who](S.name), VOICE[who] || '', '',
    `It is ${dateOf(S.day).text}, ${SLOTS[S.slot]}, ${seasonOf(S.day)} in Little Shepersville, a small mountain town.`,
    who === 'margo' ? `He is at ${PLACE_NAME[S.place]}. You are talking by phone.` : near ? `You are both at ${PLACE_NAME[S.place]}.${others.length ? ' Also here, and able to hear: ' + others.join(' and ') + '.' : ' Nobody else is listening.'}` : `You are at ${PLACE_NAME[whereIs(S, who)]}; he is somewhere else. You are texting: keep it short, like a text.`,
    who === 'margo' ? `Book 3, "The Quiet Hour": he is on chapter ${Math.min(S.book.chapter, CHAPTERS)} of ${CHAPTERS}, with ${chaptersDone(S)} finished. Your next deadline for him is ${(DEADLINES.find(x => x.day >= S.day) || DEADLINES[3]).chapters} chapters by ${dateOf((DEADLINES.find(x => x.day >= S.day) || DEADLINES[3]).day).text}.` : LEVEL_TEXT[c.level],
    ...facts(S, who),
    who === 'wizra' && S.note ? `Today: ${S.note}` : '',
    who === 'wizra' && S.sign ? `Something that happened today because of you, from his side: "${S.sign}" You do not bring it up. If he asks about it, you have a plain, innocent explanation, and you give it lightly.` : '',
    S.pending && S.pending.who === who ? `Right now: ${S.pending.question} You are waiting for his answer; do not answer for him.` : '',
    '', `Answer as ${NAME[who]} only, in one to three sentences. Put anything you do in asterisks, like *leans on the counter*. Never write ${S.name}'s lines or actions. Never describe yourself from outside or mention being an AI, a game or a story.`,
    'Romance in this story goes as far as kissing and waking up together; nothing explicit. If he pushes past that, turn it aside in character.'];
  const hist = (S.talk[who] || []).slice(-16).map(t => ({ role: t.me ? 'user' : 'assistant', content: t.text }));
  return { system: lines.filter(l => l !== '').join('\n'), messages: [...hist, { role: 'user', content: String(said).slice(0, 600) }] };
}
function facts(S, who) { const f = S.flags, n = S.name, out = [];
  const add = (k, t) => { if (f[k]) out.push(t); };
  if (who === 'wizra') { add('hired', 'He hired you as his research assistant.'); add('casual', 'He wants you to help "casually". You would have liked something more definite, and you have not said so.'); add('draft_shared', 'He let you read his abandoned first draft. It meant a great deal.'); add('danced_wizra', 'He danced with you at Halloween.'); add('kiss_wizra', 'You have kissed.'); add('help', 'You have started talking to a counsellor, because he asked you to, kindly. You are trying.'); }
  if (who === 'zoe') { add('tp3_laugh', 'He laughed when you burnt his coffee. Good sign.'); add('zoe_stayed', 'He let you sleep on his couch the night your car died.'); add('danced_zoe', 'He danced with you at Halloween.'); add('kiss_zoe', 'You have kissed. You are being normal about it. Mostly.'); add('zoe_art', 'You are illustrating his book. For real.'); add('zoe_boards', 'You storyboarded a chapter with him on pizza boxes.'); }
  if (who === 'belinda') { add('styled', 'You restyled him the day you met. He looks much better.'); add('danced_belinda', 'He danced with you at your Halloween party.'); add('kiss_belinda', 'You have kissed, and you made sure people saw.'); add('cleaned', 'He helped you clean up when the shop was vandalised.'); add('left_belinda', 'He walked away the morning your shop was vandalised. You have not forgotten.'); }
  if (who === 'margo') { add('ghost', 'His pages got suspiciously tidy this winter.'); if (S.book.missed) out.push('He has already missed a deadline. One more and you have to drop him.'); }
  if (f.known && who !== 'margo' && partners(S).includes(who)) out.push(`You know he is also seeing ${partners(S).filter(w => w !== who).map(w => NAME[w]).join(' and ') || 'someone else'}.`);
  return out; }
function moodOf(S, who, actions, textOut) { const s = (actions.join(' ') + ' ' + textOut).toLowerCase(), c = S.cast[who];
  if (/\b(cries|crying|tears|sobs|sniff)/.test(s)) return 'sad'; if (/\b(glare|snaps|scowl|furious|angry|storms)/.test(s)) return 'upset'; if (/\b(rolls her eyes|sighs|huffs|annoyed|ugh)\b/.test(s)) return 'annoyed';
  if (/\b(blush|looks away|fidget|stammer|shy|hides)/.test(s)) return 'shy'; if (/\b(kiss|holds|hug|softly|gently|leans (in|against)|rests)/.test(s)) return 'tender'; if (/\b(bounce|squeal|beams|grins|giggl|excited|claps)|!!/.test(s)) return 'giddy';
  if (/\b(smile|laugh|chuckle|smirk|wink)/.test(s)) return 'happy'; if (/\b(deadpan|shrug|flat|blank)/.test(s)) return 'flat'; return MOODS.includes(c.mood) ? c.mood : 'happy'; }
export function sayDone(S, who, said, raw) {
  const actions = []; let out = String(raw || '').replace(ACT, (_, a) => { actions.push(a.trim()); return ' '; }).replace(/\s+/g, ' ').replace(/["”]\s+["“]/g, ' ').trim().replace(/^["“]|["”]$/g, '').trim();   /* (each sentence in its own quotes: one speech) */
  if (actions.length > 3) actions.splice(3);   /* a line of seven stage directions reads as noise: the first three */
  if (!out && actions.length) out = '...';
  const near = whereIs(S, who) === S.place, events = [], T = S.talk[who] || (S.talk[who] = []);
  T.push({ me: 1, text: String(said).slice(0, 600) }, { text: String(raw || '').slice(0, 900) }); if (T.length > 40) T.splice(0, T.length - 40);
  S.lastTalk[who] = S.day; for (const t of S.texts) if (t.who === who) t.read = true; if (S.chap) S.chap.talk[who] = (S.chap.talk[who] || 0) + 1;
  const mood = moodOf(S, who, actions, out); S.cast[who].mood = mood;
  /* a little closer each time, at most three times per time of day per woman; living gives inspiration once per time of day each */
  const g = S.gained, key = 'r_' + who; if (who !== 'margo' && (g[key] | 0) < 3) { g[key] = (g[key] | 0) + 1; fx(S, { [who]: near ? 1 : 0.5 }); }
  const kind = who === 'wizra' ? (near && (S.place === 'library' || S.slot === 1) ? 'mystery' : '') : who === 'zoe' ? 'wit' : who === 'belinda' ? 'drama' : '';
  if (near && S.cast[who].level >= 1 && S.slot === 2 && !g.heart) { g.heart = 1; fx(S, { insp: 'heart' }); }
  if (kind && near && !g['i_' + who] && (g[key] | 0) >= 2) { g['i_' + who] = 1; fx(S, { insp: kind }); }
  /* someone he is seeing in secret texts while he is with another */
  const p = partners(S); if (near && p.length >= 2 && !S.flags.known && p.includes(who) && !g.ping) { const o = p.find(x => x !== who && whereIs(S, x) !== S.place); if (o) { g.ping = 1; events.push(text(S, o, pick(TEXTS[o], 'ping', S.seed, S.day, S.slot))); S.hid.susp[o] = clamp(S.hid.susp[o] + 4, 0, 100); } }
  const res = { who, text: out, actions, mood }; const ch = openScene(S); if (ch) res.choice = ch; if (events.length) res.events = events; return res;
}

// ---------- chapter openers ----------
// The year has 12 chapters, one a month. Each opens with an excerpt from his own books, in order: chapters 1 to 4 from book 1, 5 to 8 from
// book 2, 9 to 12 from book 3 (the one he is writing). Which moment is chosen depends on what he did the chapter before (its theme). The
// language model writes it from the book's plot; when the PC is offline, a hand-written one for that book and theme is used
// (story/lantern-ward/excerpts.json; book 3 has none, it is his own). The books themselves: story/lantern-ward/bible.md.
const WORLD = `The Lantern Ward Mysteries. Sallowmouth: a river city under fog (the Murk) that remembers feelings. Inspector Corwin Vale of the Lantern Ward, 38, lives above a bakery; his wardlight's blue flame shows old feelings in the fog and burns the bearer's own memory unless it is written down, so he writes everything in black notebooks. Sergeant Dorrit Pell, his partner: big, kind, bad knee, five daughters, refused a wardlight. Mirela Sand, archivist at the Vellum House. Old Nan Gallow, fog-witch of Gallowsend. Magistrate Ansel Crane.`;
const BOOKS = {
  1: { title: 'The Lantern Ward', plot: 'Book 1 (published). Corwin\'s first case on the Ward: lamplighters die at the foot of their ladders and Gallowsend goes dark; smugglers bring murk-glass and girls on night boats; Sabine, a lantern-house worker, informs for Corwin and is killed for it; the first "victim", Gil Ashby, faked his death; Corwin lights the dark streets himself on the night of the boat; he meets Mirela, who refuses him the records three times.' },
  2: { title: 'Ash on Vellum', plot: 'Book 2 (published). A fire in the Vellum House; someone has been rewriting the city\'s records; Mirela is accused and hides a week in Corwin\'s rooms above the bakery, where they fall in love; Corwin beats a boy in an alley; Pell confesses an old bribe in four lines; a forged page appears in Corwin\'s own notebook; the forger is Edmund Hale, and the fire was his wife Ilse\'s; at the hearing Corwin tears out and burns the week in his wardlight to save Mirela, and loses it; she leaves for Calder; a letter from "a friend" arrives.' },
  3: { title: 'The Quiet Hour', plot: 'Book 3, the one he is writing now. Winter; Pell\'s last winter before he retires; his daughter Wren has just joined the Ward and taken a wardlight, which he refused; Mirela writes from Calder about things Corwin does not remember; Saint Orra\'s bells ring in the hour they always skip, and each time someone vanishes from the records and from everyone\'s memory, except Corwin\'s notebook; the friend\'s letters keep coming.' } };
const THEME = { arrival: 'arriving somewhere new, and the place starting to tell you something', work: 'work done alone and late, and what it costs', love: 'closeness, someone letting someone in', lies: 'a lie, and who believes it', trust: 'trust, and someone giving another person somewhere to put what they carry', drift: 'drifting, a quiet that is really something waiting', unease: 'something small that is wrong, and the feeling of being known too well' };
function freshChap() { return { talk: {}, words: 0, lies: 0, choices: [], notices: 0, romance: 0 }; }
const bookOf = ch => ch <= 4 ? 1 : ch <= 8 ? 2 : 3;
function themeOf(S) { const c = S.chap; if (!c) return 'arrival'; const talks = Object.values(c.talk).reduce((a, b) => a + b, 0);
  if (c.lies >= 2) return 'lies';   /* (one fib is not a month of lies: it takes two) */ if (c.romance) return 'love'; if (c.notices >= 2) return 'unease'; if (talks < 3 && c.words < 3000) return 'drift'; return c.words >= talks * 900 ? 'work' : 'trust'; }
function recapOf(S) { const c = S.chap; if (!c) return ''; const top = Object.entries(c.talk).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([w, n]) => `${NAME[w]} (${n} times)`);
  return [`talked most with ${top.join(' and ') || 'nobody'}`, `wrote ${c.words.toLocaleString('en-US')} words`, c.lies ? `lied ${c.lies} time${c.lies > 1 ? 's' : ''}` : '', c.romance ? 'a romantic moment' : '', c.notices ? `noticed ${c.notices} odd thing${c.notices > 1 ? 's' : ''}` : '', ...c.choices.slice(-4).map(x => `chose: ${x}`)].filter(Boolean).join('; '); }
function newChapter(S) { const ch = dateOf(S.day).m + 1; (S.openings || (S.openings = [])).push({ chapter: ch, book: bookOf(ch), day: S.day, theme: themeOf(S), recap: recapOf(S), text: '' }); S.chap = freshChap(); return ch; }
let EXCERPTS = {};
export function setExcerpts(data) { EXCERPTS = data || {}; }
export function curatedOpening(S, i) { const o = S.openings[i]; const b = EXCERPTS[o.book]; return b ? (b[o.theme] || b.arrival || '') : ''; }
export function openingPrompt(S, i) {
  const o = S.openings[i], B = BOOKS[o.book], theme = THEME[o.theme] || THEME.arrival, own = o.book === 3;
  const system = [WORLD, '', B.plot, '',
    own ? `You are writing as ${S.name}, the author, the opening of chapter ${o.chapter} of his year: a passage of book 3, the one he is writing, about 180 words.` : `Quote a passage of about 160 words from "${B.title}", book ${o.book} of the series, by ${S.name}: a moment from that book's story (as told above), written as the novel itself.`,
    `Its theme, chosen by what the author did last month: ${theme}. Close third person on Corwin, plainly, with small exact details; people talk like people. Prose only: no title, no notes, no quotation marks around the whole thing. Adult novel: dark or tender where it fits, nothing explicit.`,
    'The books are their own story with their own people: nothing and nobody from the author\'s life appears in them, renamed or not; his month colours the choice of moment only. Never reveal who the friend is or who rings the bells.'].join('\n');
  const user = o.recap ? `Last month I ${o.recap}. Give me the opening for chapter ${o.chapter}.` : `I have just arrived in a small mountain town to finish book 3. Give me the opening for chapter ${o.chapter}.`;
  return { system, messages: [{ role: 'user', content: user }] };
}
export const openingIndex = (S, chapter) => { const list = S.openings || []; if (!chapter) return list.length - 1; for (let i = list.length - 1; i >= 0; i--) if (list[i].chapter === +chapter) return i; return -1; };
