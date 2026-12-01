// Checks for the Little Shepersville engine (shepersville.mjs): node tools/shepersville-test.mjs
// Plays whole years with fixed answers and no language model, and checks the rules in the spec.
import fs from 'node:fs'; import * as LS from '../shepersville.mjs';
LS.setMargo(JSON.parse(fs.readFileSync(new URL('../story/margo/margo.json', import.meta.url), 'utf8')));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const hiddenLeak = o => /devotion|"mask"|susp|"hid"|"note"|"flags"/.test(JSON.stringify(o));
function play(name, pickAnswer, opts = {}) {
  const S = LS.start('Sam'); let v = LS.view(S), guard = 0, seenTP = [], notices = 0, selfies = 0; const R = [];
  const check = (r, what) => { ok(!hiddenLeak(r), name + ': hidden numbers in ' + what); return r; };
  const answer = () => { while (S.pending) { const p = S.pending; seenTP.push(p.id); ok(p.answers.length >= 2 && p.answers.length <= 5, name + ': ' + p.id + ' has ' + p.answers.length + ' answers'); const a = pickAnswer(p, S); const r = check(LS.choose(S, p.id, a), 'choose'); ok(!r.error, name + ': choose ' + p.id + ' ' + a + ' ' + (r.error || '')); ok(r.lines && r.lines.length >= 1, name + ': ' + p.id + ' has no lines'); } };
  answer();
  while (S.on && guard++ < 4000) {
    v = LS.view(S); const hint = v.next || '';
    const m = /at (.+)$/.exec(hint), placeId = m && Object.entries({ cabin: 'the cabin', pizza: 'Peak Pizza', boutique: 'Casa Belinda', street: 'Main Street', library: 'the library', flat: "Wizra's flat", lodge: 'the lodge', lake: 'Shepers Lake' }).find(([, n]) => hint.includes(n));
    if (placeId && v.place !== placeId[0] && !/tomorrow/.test(hint)) { const r = check(LS.go(S, placeId[0]), 'go'); ok(!r.error, name + ': go ' + r.error); answer(); continue; }
    /* talk to whoever is here, with a canned reply standing in for the model */
    if (opts.talk) for (const w of opts.talk) if ((!opts.talkUntil || S.day < opts.talkUntil) && !LS.canSay(S, w) && S.on && !S.pending) { const p = LS.sayPrompt(S, w, 'Hello.'); ok(!/yandere|obsess|devotion|stalk/i.test(p.system), name + ': the secret is named in a prompt'); const r = check(LS.sayDone(S, w, 'Hello.', '*smiles* Hi, Sam.'), 'say'); ok(r.text === 'Hi, Sam.' && r.actions[0] === 'smiles', name + ': say parse'); answer(); }
    if (S.on && S.place === 'cabin' && opts.write && S.book.done.length < 12 && (S.slot === 0 || opts.write > 1)) { if (v.place !== 'cabin') LS.go(S, 'cabin'); const r = check(LS.write(S, 'clue', 0.8), 'write'); if (r.selfie) selfies++; if (r.error) ok(false, name + ': write ' + r.error); answer(); continue; }
    const r = check(LS.rest(S, opts.write ? 'sleep' : 'skip'), 'rest'); ok(!r.error, name + ': rest ' + r.error); notices += (r.events || []).filter(e => e.kind === 'notice').length; answer();
  }
  ok(!S.on && S.ending, name + ': the year did not end (' + guard + ' steps, day ' + S.day + ')');
  return { name, ending: S.ending && S.ending.title, day: S.day, chapters: S.book.done.length, words: S.book.total, tps: seenTP.join(' '), levels: Object.fromEntries(LS.WOMEN.map(w => [w, S.cast[w].level])), devotion: S.hid.devotion, missed: S.book.missed, notices, selfies: S.selfies.length };
}
const first = p => p.answers[0].id, has = (p, id) => p.answers.some(a => a.id === id);
const runs = [
  play('two at once, talked it out', p => ({ tp6: 'zoe', tp7: 'couch', tp8: 'zoe', tp15: 'belinda', tp11: 'talk', tp9: 'kind', tp14: 'confront', tp18: 'kind', tp2: 'hire', tp5: 'yes', tp13: 'work', tp17: 'readers' }[p.id] || first(p)), { write: 2, talk: ['zoe', 'belinda', 'wizra'] }),
  play('wizra, healthy', p => has(p, 'wizra') ? 'wizra' : ({ tp2: 'hire', tp5: 'yes', tp9: 'kind', tp10: 'lock', tp14: 'confront', tp18: 'kind', tp7: 'tow', tp12: 'kids' }[p.id] || first(p)), { write: 2, talk: ['wizra'] }),
  play('idle (never writes)', first),
  play('writer, kind to Wizra', p => ({ tp2: 'hire', tp5: 'yes', tp9: 'kind', tp10: 'lock', tp14: 'confront', tp18: 'kind', tp6: 'none', tp8: 'none', tp13: 'work', tp15: 'alone', tp17: 'readers' }[p.id] || first(p)), { write: 2, talk: ['wizra'] }),
  play('zoe route', p => has(p, 'zoe') ? 'zoe' : ({ tp2: 'hire', tp3: 'laugh', tp5: 'yes', tp7: 'couch', tp9: 'kind', tp16: 'yes', tp14: 'confront', tp18: 'kind' }[p.id] || first(p)), { write: 2, talk: ['zoe', 'wizra'] }),
  play('belinda route', p => has(p, 'belinda') ? 'belinda' : ({ tp2: 'hire', tp4: 'style', tp5: 'yes', tp9: 'kind', tp10: 'spa', tp12: 'kids', tp14: 'confront', tp18: 'kind' }[p.id] || first(p)), { write: 2, talk: ['belinda'] }),
  /* the dark routes: close to her, romance with her, someone else on the side, then cold (no word from her after day 140) */
  play('dark: close, then cold', p => ({ tp2: 'hire', tp5: 'no', tp6: 'zoe', tp7: 'couch', tp8: 'wizra', tp9: 'home', tp10: 'ghost', tp14: 'sweet', tp15: 'zoe', tp18: 'no', tp17: 'zoe' }[p.id] || first(p)), { write: 2, talk: ['wizra', 'zoe'], talkUntil: 140 }),
  play('dark: always yes', p => ({ tp2: 'hire', tp5: 'no', tp6: 'zoe', tp7: 'couch', tp8: 'wizra', tp9: 'home', tp10: 'ghost', tp14: 'sweet', tp15: 'zoe', tp18: 'yes' }[p.id] || first(p)), { write: 2, talk: ['wizra', 'zoe'], talkUntil: 140 }),
  play('neglect from the start', p => ({ tp2: 'think', tp5: 'no', tp6: 'none', tp8: 'none', tp9: 'home', tp13: 'work', tp15: 'alone', tp17: 'readers' }[p.id] || first(p)), { write: 2 }),
  play('two at once, lied', p => ({ tp6: 'zoe', tp7: 'couch', tp8: 'zoe', tp15: 'belinda', tp11: 'lie', tp9: 'kind', tp14: 'confront', tp18: 'kind', tp2: 'hire', tp5: 'yes' }[p.id] || first(p)), { write: 2, talk: ['zoe', 'belinda'] }),
];
for (const r of runs) console.log(JSON.stringify(r));
/* single rules */
{ const S = LS.start('Sam'); ok(S.pending && S.pending.id === 'tp1', 'start opens the prologue'); ok(LS.go(S, 'pizza').code === 409, 'no moving while a choice waits'); ok(LS.choose(S, 'tp9', 'in').code === 409, 'wrong id is 409'); LS.choose(S, 'tp1', 'a');
  const d0 = S.slot; LS.go(S, 'boutique'); const d1 = S.slot; LS.go(S, 'spa'); ok(S.slot === d1 && d1 === d0 + 1, 'spa and boutique are one building'); ok(LS.write(S, 'clue', 1).code === 409, 'writing needs the cabin'); ok(LS.go(S, 'moon').code === 400, 'unknown place'); ok(LS.rest(S, 'x').code === 400, 'bad until');
  LS.go(S, 'cabin'); const w = LS.write(S, 'clue', 1); ok(w.words > 1000 && w.inspiration.used.includes('mystery'), 'writing spends inspiration'); const w2 = LS.write(S, 'clue', 1); ok(w2.block === true && w2.words < w.words, 'no inspiration is writer\'s block'); ok(LS.view(S).date && LS.view(S).season === 'autumn', 'date and season'); }
{ const want = { 'idle (never writes)': 'Dropped', 'writer, kind to Wizra': 'The Quiet Hour', 'zoe route': 'Ink and Dough', 'belinda route': 'Encore', 'dark: always yes': 'Forever Reader', 'neglect from the start': 'The Quiet Hour', 'two at once, lied': 'Burned Bridges', 'two at once, talked it out': 'Together', 'wizra, healthy': 'The Muse' }; for (const r of runs) { if (want[r.name]) ok(r.ending === want[r.name], r.name + ': ending was ' + r.ending); ok(r.selfies <= 16, r.name + ': more selfies than exist'); } for (const r of runs) if (r.day > 300) ok(r.devotion >= 25, r.name + ': her attachment should have grown over the year whatever he did (' + r.devotion + ')'); ok(runs.find(r => r.name === 'writer, kind to Wizra').devotion < 60, 'a kind player keeps her out of the dark stages'); ok(runs.find(r => r.name === 'neglect from the start').devotion < 78, 'neglect alone does not reach the darkest stage'); ok(runs.find(r => r.name === 'dark: close, then cold').devotion >= 78, 'close, then cold, does'); }
{ const S = LS.start('Sam'); ok(LS.view(S).opening && LS.view(S).opening.chapter === 1 && LS.view(S).opening.book === 1, 'chapter 1 opener from book 1 at the start'); LS.choose(S, 'tp1', 'c'); let chapters = []; for (let k = 0; k < 400 && S.on; k++) { if (S.pending) { LS.choose(S, S.pending.id, S.pending.answers[0].id); continue; } if (S.place !== 'cabin') LS.go(S, 'cabin'); if (S.pending) continue; const w = S.book.done.length < 12 && S.slot === 0 ? LS.write(S, 'clue', 1) : null; for (const e of (w && w.events) || []) if (e.kind === 'chapter') chapters.push(e.chapter); if (S.pending || !S.on) continue; const r = LS.rest(S, 'sleep'); for (const e of r.events || []) if (e.kind === 'chapter') chapters.push(e.chapter); }
  ok(chapters.join(',') === '2,3,4,5,6,7,8,9,10,11,12', 'chapter events: ' + chapters.join(',')); ok(S.openings.length === 12 && S.openings.map(o => o.book).join('') === '111122223333', 'books in order: ' + S.openings.map(o => o.book).join(''));
  ok(new Set(S.openings.map(o => o.theme)).size >= 2, 'themes vary: ' + S.openings.map(o => o.theme).join(','));
  const pr = LS.openingPrompt(S, 5); ok(/Ash on Vellum/.test(pr.system) && /Last month I/.test(pr.messages[0].content) && !/devotion|yandere|mask/i.test(pr.system + pr.messages[0].content), 'chapter 6 prompt quotes book 2, from last month, no secrets');
  LS.setExcerpts(JSON.parse(fs.readFileSync(new URL('../story/lantern-ward/excerpts.json', import.meta.url), 'utf8'))); ok(LS.curatedOpening(S, 0).length > 100 && LS.curatedOpening(S, 5).length > 100 && !LS.curatedOpening(S, 10), 'hand-written openers for books 1 and 2, none for book 3'); }
console.log(fails ? fails + ' FAILED' : 'all story checks pass'); process.exit(fails ? 1 : 0);
