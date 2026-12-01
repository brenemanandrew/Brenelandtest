// Off Season (the story set in Little Shepersville): the story mode screen (WizraStory.open()). It plays the story the server runs (shepersville.mjs and the
// /api/story/... routes in server.mjs): the day and time, who is here, talking to them, the scenes where you choose, the town map,
// waiting and sleeping, texts, Margo's selfies, writing chapters at the cabin, and, as each month (a chapter of the year) begins, an excerpt from his books.
// A separate save: free-play Wizra is untouched. Zoe, Belinda and Margo are shown as portraits until they have 3D models.
// In the headset the screen is not drawn yet (it is a page overlay); everything shown is handed to the headset board (xrSync, below), so the
// headset bridge shows them as floating pictures.
(function () {
  const NAME = { wizra: 'Wizra', zoe: 'Zoe', belinda: 'Belinda', margo: 'Margo' };
  const COLOR = { wizra: '#b48cff', zoe: '#ff8fb8', belinda: '#7ed6a5', margo: '#ffd166', you: '#9fd0ff' };
  const PLACE = { cabin: ['The cabin', '#3b2a22', '#7a5636', '🏡'], pizza: ['Peak Pizza', '#4a1c18', '#c8412f', '🍕'], boutique: ['Casa Belinda', '#3a1f33', '#b5578a', '👗'], spa: ['The spa', '#1f3a37', '#5aa598', '💆'],
    street: ['Main Street', '#1d2b3a', '#5f7f9e', '🏘️'], library: ['The library', '#2a2238', '#6b5a9a', '📚'], flat: ["Wizra's flat", '#241c2e', '#5b3f78', '🕯️'], lodge: ['The lodge', '#2e2016', '#9a6a3a', '🔥'],
    trail: ['The mountain trail', '#1b2c22', '#4f7a5a', '🌲'], lake: ['Shepers Lake', '#16283a', '#4a86b5', '🌊'], city: ['The city', '#222', '#666', '🏙️'] };
  const TIME = { morning: '🌅 Morning', afternoon: '☀️ Afternoon', evening: '🌆 Evening', night: '🌙 Night' };
  const BEATS = [['clue', '🔍', 'A clue'], ['chase', '🏃', 'A chase'], ['confession', '💌', 'A confession'], ['twist', '🌀', 'A twist'], ['quiet', '☕', 'A quiet scene']];
  const $ = (t, p = {}, ...kids) => { const e = document.createElement(t); for (const k in p) { if (k === 'style') e.style.cssText = p[k]; else if (k.startsWith('on')) e[k] = p[k]; else e[k] = p[k]; } for (const c of kids) if (c != null) e.append(c); return e; };
  const api = async (path, body) => { const r = await fetch('/api/story/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); let d = {}; try { d = await r.json(); } catch {} if (!r.ok) throw Object.assign(new Error(d.error || ('error ' + r.status)), { status: r.status }); return d; };
  const css = `
  #lsWrap { position:fixed; inset:0; z-index:90; display:none; flex-direction:column; color:#f4eefc; font:16px/1.45 "Fredoka",system-ui,sans-serif; background:#140f1d; }
  #lsWrap.on { display:flex; } #lsWrap * { box-sizing:border-box; min-width:0; }
  #lsTop { display:flex; align-items:center; gap:10px; padding:10px 14px; background:rgba(0,0,0,.35); flex-wrap:wrap; }
  #lsTop b { font:400 22px "Bangers","Fredoka",sans-serif; letter-spacing:.04em; color:#ffd166; } #lsTop .sp { flex:1; }
  #lsTop .chip { padding:4px 10px; border-radius:999px; background:rgba(255,255,255,.1); font-size:14px; white-space:nowrap; }
  #lsWrap button, .lsCard button { font:600 15px "Fredoka",sans-serif; color:#fff; background:rgba(255,255,255,.12); border:0; border-radius:14px; padding:10px 14px; min-height:44px; cursor:pointer; }
  #lsWrap button:hover, #lsWrap button:focus-visible, .lsCard button:hover, .lsCard button:focus-visible { background:rgba(255,255,255,.22); outline:none; } #lsWrap button.hot, .lsCard button.hot { background:#ff7ab8; color:#21102a; } #lsWrap button:disabled, .lsCard button:disabled { opacity:.45; cursor:default; }
  .lsCard { color:#f4eefc; font:16px/1.45 "Fredoka",system-ui,sans-serif; } .lsCard * { box-sizing:border-box; min-width:0; } .lsCard .light { color:#222 !important; background:#e6e0d4 !important; } .lsCard .light:hover { background:#d8d0c0 !important; }
  #lsStage { flex:1; display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.3fr); gap:12px; padding:12px; overflow:hidden; }
  @media (max-width:760px) { #lsStage { grid-template-columns:1fr; grid-template-rows:auto minmax(0,1fr); overflow:auto; } }
  #lsScene { position:relative; border-radius:20px; overflow:hidden; display:flex; align-items:flex-end; justify-content:center; gap:10px; min-height:260px; padding:14px; }
  #lsScene .where { position:absolute; left:14px; top:12px; font:400 26px "Bangers","Fredoka",sans-serif; letter-spacing:.04em; text-shadow:0 2px 8px rgba(0,0,0,.6); }
  #lsScene .nobody { position:absolute; inset:0; display:grid; place-items:center; opacity:.7; font-size:15px; text-align:center; padding:20px; }
  .lsWho { display:flex; flex-direction:column; align-items:center; gap:4px; background:none !important; padding:0 !important; min-height:0 !important; }
  .lsWho img { height:min(34vh,260px); max-width:30vw; object-fit:contain; border-radius:16px; filter:drop-shadow(0 8px 16px rgba(0,0,0,.5)); transition:transform .15s; } .lsWho.sel img { transform:translateY(-6px); outline:3px solid currentColor; outline-offset:2px; }
  .lsWho span { font-size:14px; padding:2px 10px; border-radius:999px; background:rgba(0,0,0,.45); }
  #lsSide { display:flex; flex-direction:column; gap:10px; min-height:0; }
  #lsThread { flex:1; min-height:160px; overflow:auto; border-radius:18px; background:rgba(255,255,255,.06); padding:12px; display:flex; flex-direction:column; gap:8px; }
  .lsLine { max-width:92%; padding:8px 12px; border-radius:14px; background:rgba(255,255,255,.08); } .lsLine.you { align-self:flex-end; background:rgba(159,208,255,.16); } .lsLine .nm { font-weight:600; margin-right:6px; } .lsLine i { opacity:.8; }
  .lsLine.sys { align-self:center; background:none; opacity:.7; font-size:14px; text-align:center; }
  #lsSay { display:flex; gap:8px; } #lsMic { width:44px; padding:0; font-size:19px; } #lsMic.on { background:linear-gradient(135deg,#ff6fa5,#ff9c6f); color:#fff; } #lsMic.on.hearing { animation:lsPulse 1s infinite; } @keyframes lsPulse { 50% { opacity:.6; } } #lsSay input { flex:1; font:16px "Fredoka",sans-serif; padding:10px 12px; border-radius:14px; border:0; background:rgba(255,255,255,.1); color:#fff; min-height:44px; }
  #lsBar { display:flex; gap:8px; flex-wrap:wrap; padding:10px 14px; background:rgba(0,0,0,.35); }
  #lsBar .sp { flex:1; }
  .lsCard { position:fixed; left:50%; top:50%; transform:translate(-50%,-50%); z-index:95; width:min(560px,94vw); max-height:88vh; overflow:auto; background:#21172e; border-radius:22px; padding:20px; box-shadow:0 20px 60px rgba(0,0,0,.6); display:flex; flex-direction:column; gap:10px; }
  .lsCard h3 { margin:0; font:400 26px "Bangers","Fredoka",sans-serif; letter-spacing:.04em; color:#ffd166; } .lsCard p { margin:0; white-space:pre-wrap; }
  .lsCard .who { display:flex; align-items:center; gap:10px; } .lsCard .who img { width:56px; height:56px; object-fit:cover; object-position:top; border-radius:50%; }
  .lsCard .opts { display:flex; flex-direction:column; gap:8px; } .lsCard .opts button { text-align:left; }
  .lsCard .page { font:17px/1.6 Georgia,serif; background:#f4ecd8; color:#2a1d12; border-radius:12px; padding:16px; }
  .lsCard .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:8px; } .lsCard .grid img { width:100%; border-radius:12px; }
  #lsMeter { position:relative; height:44px; border-radius:999px; background:rgba(255,255,255,.12); overflow:hidden; } #lsMeter .zone { position:absolute; top:0; bottom:0; left:42%; width:16%; background:rgba(255,209,102,.5); } #lsMeter .mark { position:absolute; top:4px; bottom:4px; width:8px; border-radius:4px; background:#fff; }
  body.story3d #stageWrap { position:fixed !important; z-index:91 !important; transform:none !important; }
  body.story3d #stage { border-radius:20px; }
  #lsCast { position:fixed; z-index:92; display:none; align-items:flex-end; justify-content:flex-end; gap:8px; padding:0 10px; pointer-events:none; } body.story3d #lsCast { display:flex; } #lsCast > * { pointer-events:auto; }
  #lsCast .lsWho img { height:min(20vh,150px); max-width:22vw; }   /* (to the side, so Wizra, in the middle of the room, is not covered) */
  #lsCast .chip3d { font:600 14px "Fredoka",sans-serif; padding:8px 14px; border-radius:999px; background:rgba(0,0,0,.55); min-height:40px; }
  #lsPlace { position:fixed; z-index:92; display:none; font:400 24px "Bangers","Fredoka",sans-serif; letter-spacing:.04em; text-shadow:0 2px 8px rgba(0,0,0,.7); pointer-events:none; } body.story3d #lsPlace { display:block; }
  .lsMenu { width:min(460px,94vw); text-align:center; } .lsMenu h2 { margin:0; font:400 44px/1 "Bangers","Fredoka",sans-serif; letter-spacing:.05em; color:#ffd166; } .lsMenu .sub { opacity:.75; }
  #lsTitle { position:fixed; inset:0; z-index:94; display:none; background:#1b2a24 url('/art/title.webp') center / cover no-repeat; color:#fff; font-family:"Fredoka",system-ui,sans-serif; overflow:hidden; }
  #lsTitle.on { display:block; }
  #lsTitle::before { content:""; position:absolute; inset:0; pointer-events:none; background:radial-gradient(ellipse 55% 45% at 0% 0%, rgba(8,12,10,.62), transparent 70%), radial-gradient(ellipse 45% 55% at 100% 100%, rgba(8,14,24,.58), transparent 72%); }
  #tWx { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }   /* the weather: mist and falling leaves over the town, kept clear of the logo and the menu */
  #lsTitle .tLogo { position:absolute; left:clamp(18px,4vw,56px); top:clamp(14px,5vh,48px); z-index:2; text-shadow:0 4px 18px rgba(0,0,0,.6); }
  @font-face { font-family:"Bevan"; src:url(fonts/bevan-latin-400-normal.woff2) format("woff2"); font-display:swap; }
  #lsTitle h1 { position:relative; margin:0; padding:.06em .18em .1em; font:400 clamp(46px,7vw,108px)/1 "Bevan",Georgia,serif; letter-spacing:.015em; text-transform:uppercase; color:#f6e2bd; -webkit-text-fill-color:#f6e2bd;
    -webkit-text-stroke:4px #3a2414; text-shadow:0 -2px 0 #fff6e2, 0 3px 0 #c99a5e; paint-order:stroke fill; filter:url(#tRough) drop-shadow(0 3px 0 #2a180c) drop-shadow(0 8px 14px rgba(0,0,0,.55)); }   /* carved, sun-bleached wood letters, their edges a little uneven (#tRough) */
  #lsTitle .tLogo svg { position:absolute; width:clamp(40px,5vw,70px); height:auto; pointer-events:none; } #lsTitle .tLogo .twL { left:-.2em; top:58%; transform:rotate(-24deg); } #lsTitle .tLogo .twR { right:-.1em; top:-12%; transform:rotate(18deg) scaleX(-1); }
  #lsTitle .tMenu { position:absolute; right:clamp(14px,4vw,56px); bottom:clamp(14px,6vh,56px); z-index:2; width:min(340px,88vw); display:flex; flex-direction:column; gap:8px; }
  #lsTitle .tBtn { display:flex; flex-direction:column; align-items:flex-start; gap:1px; text-align:left; border:2px solid #24170e; border-radius:6px; padding:10px 16px; min-height:50px; cursor:pointer; font:600 19px "Fredoka",sans-serif; color:#f4e6cc; text-shadow:0 1px 2px rgba(0,0,0,.7);
    background:repeating-linear-gradient(178deg, rgba(255,255,255,.035) 0 2px, transparent 2px 7px), linear-gradient(180deg, rgba(92,70,52,.92), rgba(58,42,30,.94)); box-shadow:inset 0 1px 0 rgba(255,235,200,.18), inset 0 -2px 0 rgba(0,0,0,.35), 0 6px 16px rgba(0,0,0,.35); }   /* weathered wooden planks */
  #lsTitle .tBtn small { font-size:12.5px; font-weight:500; opacity:.8; } #lsTitle .tBtn:hover, #lsTitle .tBtn:focus-visible, #lsTitle .tBtn.hot { outline:none; border-color:#ffb24a; box-shadow:0 0 0 2px #ffb24a, 0 0 18px rgba(255,150,40,.75), inset 0 1px 0 rgba(255,235,200,.22), 0 6px 16px rgba(0,0,0,.35); } #lsTitle .tBtn.hot { color:#fff3dc; }   /* the chosen plank glows like lamplight */
  #lsTitle .tBrain { font-size:13.5px; display:flex; flex-wrap:wrap; align-items:center; gap:8px; padding:4px 6px; text-shadow:0 1px 4px rgba(0,0,0,.8); } #lsTitle .dot { width:10px; height:10px; border-radius:50%; background:#e45a5a; display:inline-block; } #lsTitle .dot.on { background:#5ae47a; }
  #lsTitle .tStart { color:#ffd166; font-weight:600; }
  .lsBadge { display:inline-block; min-width:20px; padding:0 6px; margin-left:6px; border-radius:999px; background:#ff7ab8; color:#21102a; font-size:13px; text-align:center; }`;
  /* the game's name: left off for now (Andrew, 1 Dec); set it here to bring the title logo and the top bar name back */
  const GAME_NAME = '';
  let S = null, asked = '', in3d = false, cur3d = null, herShown = null, keep = null, castEl = null, placeEl = null, wrap, top, scene, thread, input, bar, sel = '', busy = false, card = null, audio = null, voiceOn = true;
  const portrait = who => '/story/portraits/' + who + '.webp';
  function build() { if (wrap) return; document.head.append($('style', { textContent: css }));
    top = $('div', { id: 'lsTop' }); scene = $('div', { id: 'lsScene' }); thread = $('div', { id: 'lsThread', 'aria-live': 'polite' }); input = $('input', { placeholder: 'Say something, or *do something*', maxLength: 600 });
    const send = $('button', { textContent: 'Say', className: 'hot', onclick: () => say() }); input.onkeydown = e => { if (e.key === 'Enter') say(); };
    /* talk out loud: the app's own mic (it writes what it hears and sends it here); this button turns it on or off and shows when it is listening */
    const mic = $('button', { id: 'lsMic', textContent: '🎤', title: 'Talk out loud (your microphone)', onclick: () => { const m = document.getElementById('mic'); if (!m || m.hidden) return sysLine('This browser cannot hear you. Use Chrome or Edge for talking out loud.'); m.click(); setTimeout(micLook, 50); } });
    const micLook = () => { const m = document.getElementById('mic'); mic.classList.toggle('on', !!(m && m.classList.contains('on'))); mic.classList.toggle('hearing', !!(m && m.classList.contains('hearing'))); }; setInterval(micLook, 1000);
    bar = $('div', { id: 'lsBar' });
    wrap = $('div', { id: 'lsWrap', role: 'dialog', 'aria-label': 'Off Season' }, top, $('div', { id: 'lsStage' }, scene, $('div', { id: 'lsSide' }, thread, $('div', { id: 'lsSay' }, input, mic, send))), bar);
    castEl = $('div', { id: 'lsCast' }); placeEl = $('div', { id: 'lsPlace' }); document.body.append(wrap, castEl, placeEl); addEventListener('resize', fit3d); }
  const sysLine = t => { thread.append($('div', { className: 'lsLine sys', textContent: t })); thread.scrollTop = 1e9; };
  function line(who, text, actions) { const d = $('div', { className: 'lsLine' + (who === 'you' ? ' you' : '') }); d.append($('span', { className: 'nm', textContent: who === 'you' ? (S && S.name || 'You') : NAME[who] || who, style: 'color:' + (COLOR[who] || '#fff') }));
    for (const a of actions || []) d.append($('i', { textContent: '*' + a + '* ' })); if (text) d.append(document.createTextNode(text)); thread.append(d); thread.scrollTop = 1e9; }
  /* her voice: the server's /api/tts with the character's own voice; quietly nothing if the PC is offline */
  async function speak(who, text) { if (!voiceOn || !text || text === '...') return; try { const r = await fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, cast: who }) }); if (!r.ok) return; const b = await r.blob(); if (audio) audio.pause(); audio = new Audio(URL.createObjectURL(b)); await new Promise(res => { audio.onended = res; audio.onerror = res; audio.play().catch(res); }); } catch {} }
  function render() { if (!S) return; const P = PLACE[S.place] || PLACE.cabin; top.textContent = '';
    const unread = Object.values(S.unread || {}).reduce((a, b) => a + b, 0);
    top.append(GAME_NAME ? $('b', { textContent: GAME_NAME }) : '', $('span', { className: 'chip', textContent: S.date }), $('span', { className: 'chip', textContent: TIME[S.time] || S.time }), $('span', { className: 'chip', textContent: `Chapter ${S.chapter || 1} of 12 · ${S.season}` }),
      $('span', { className: 'chip', textContent: `✍️ Book 3, ch. ${S.book.chapter}: ${S.book.words.toLocaleString()} / ${S.book.chapterWords.toLocaleString()} words` }), $('span', { className: 'sp' }),
      $('button', { textContent: voiceOn ? '🔊' : '🔇', title: 'Voices on or off', onclick: () => { voiceOn = !voiceOn; if (!voiceOn && audio) audio.pause(); render(); } }), $('button', { textContent: '☰', title: 'Menu', onclick: () => menu() }), $('button', { textContent: '✕', title: 'Back to free play', onclick: close }));
    scene.style.background = `linear-gradient(180deg, ${P[2]} 0%, ${P[1]} 75%)`; scene.textContent = ''; scene.append($('div', { className: 'where', textContent: P[3] + ' ' + P[0] }));
    const here = Object.entries(S.cast).filter(([w, c]) => c.here && w !== 'margo').map(([w]) => w); if (sel && !here.includes(sel) && sel !== 'margo' && !textable(sel)) sel = '';
    if (!sel && here.length) sel = here[0];
    castEl.textContent = ''; placeEl.textContent = P[3] + ' ' + P[0];
    for (const w of here) { const pick = () => { sel = w; render(); input.focus(); };
      if (in3d && w === 'wizra') { castEl.append($('button', { className: 'chip3d', style: 'color:' + COLOR[w] + (w === sel ? ';outline:2px solid currentColor' : ''), textContent: 'Talk to Wizra · ' + S.cast[w].mood, onclick: pick })); continue; }   /* she is in the room in 3D: a name to tap instead of her picture */
      (in3d ? castEl : scene).append($('button', { className: 'lsWho' + (w === sel ? ' sel' : ''), style: 'color:' + COLOR[w], title: 'Talk to ' + NAME[w], onclick: pick }, $('img', { src: portrait(w), alt: NAME[w] }), $('span', { textContent: NAME[w] + ' · ' + S.cast[w].mood }))); }
    sync3d();
    if (!here.length) scene.append($('div', { className: 'nobody', textContent: S.next ? 'Nobody here right now.\n' + S.next : 'Nobody here right now.' }));
    bar.textContent = ''; const B = (t, fn, o = {}) => bar.append($('button', { textContent: t, onclick: fn, ...o }));
    B('🗺️ Go somewhere', mapCard, { disabled: !!S.pending || !S.on }); B('⏳ Wait', () => act('rest', { until: 'next' }), { disabled: !!S.pending || !S.on }); B('🛏️ Sleep', () => act('rest', { until: 'sleep' }), { disabled: !!S.pending || !S.on }); B('⏩ Skip quiet days', () => act('rest', { until: 'skip' }), { disabled: !!S.pending || !S.on });
    if (S.place === 'cabin' && S.on) B('✍️ Write', writeCard, { disabled: !!S.pending });
    bar.append($('span', { className: 'sp' })); B('💬 Texts', textsCard, unread ? { title: unread + ' unread' } : {}); if (unread) bar.lastChild.append($('span', { className: 'lsBadge', textContent: unread }));
    B('🤳 Margo', selfiesCard); B('📞 Call Margo', () => { sel = 'margo'; sysLine('You call Margo.'); input.focus(); });
    input.placeholder = sel ? (S.cast[sel] && S.cast[sel].here ? `Say something to ${NAME[sel]}, or *do something*` : `Text ${NAME[sel]}`) : 'Nobody to talk to here. Text someone from 💬 Texts.';
    if (card || titleOn) return; if (S.opening && !S.opening.ready && asked !== 'ch' + S.opening.chapter) return openingCard(S.opening);   /* a new chapter of the year opens with an excerpt from his books first */
    if (S.pending) sceneCard(S.pending); else if (S.ending) endCard(S.ending); }
  const textable = w => w === 'wizra' || w === 'margo' || (S && (S.inbox || []).some(t => t.who === w));
  function closeCard() { if (card) card.remove(); card = null; }
  function mkCard(...kids) { closeCard(); card = $('div', { className: 'lsCard xr-show', role: 'dialog' }, ...kids); document.body.append(card); return card; }   /* (on the page itself, above the 3D view, which sits above the story screen) */
  async function load() { try { S = await api('state'); } catch (e) { S = null; sysLine(e.status === 401 ? 'Sign in first.' : 'The story could not load: ' + e.message); return; } if (titleOn) return menu(); if (!S.on && !S.ending) return menu(); render(); }
  function startCard() { const nm = $('input', { value: (S && S.name) || '', placeholder: 'Your name', maxLength: 24, style: 'font:18px Fredoka,sans-serif;padding:10px 12px;border-radius:12px;border:0;min-height:44px' });
    hideTitle(); mkCard($('h3', { textContent: GAME_NAME || 'A new year' }), $('p', { textContent: 'You are a novelist. Book 3 of The Lantern Ward Mysteries is late, and your agent has sent you to Little Shepersville, a small mountain town in its quiet months, for one year to finish it.\n\nA year of seasons, a town full of people, and whoever you let close.' }),
      $('p', { textContent: 'What should people call you?' }), nm, $('button', { className: 'hot', textContent: 'Arrive in town ▶', onclick: async () => { try { S = await api('start', { name: nm.value.trim() || 'Sam', again: true }); closeCard(); thread.textContent = ''; sysLine('You arrive at the cabin at dusk. The car is still packed. One bar of signal. A voicemail is waiting.'); render(); } catch (e) { sysLine(e.message); } } })); nm.focus(); }
  function sceneCard(p) { if (p.id === 'tp1') return townHire(p); const ans = $('div', { className: 'opts' }); for (const a of p.answers) ans.append($('button', { textContent: a.text, onclick: () => choose(p.id, a.id) }));
    if (/^call\d+$/.test(p.id)) return mkCard($('h3', { textContent: '📞 Margo · video call' }), $('img', { src: '/story/margo/call/listening.webp', alt: 'Margo on a video call', style: 'width:100%;max-height:42vh;object-fit:cover;object-position:top;border-radius:14px' }), $('p', { textContent: p.question }), ans);   /* her weekly call: her face, listening */
    mkCard($('div', { className: 'who' }, $('img', { src: portrait(p.who), alt: '' }), $('h3', { textContent: (PLACE[p.place] || PLACE.cabin)[0] })), $('p', { textContent: p.question }), ans); }
  /* TownHire: the laptop at the cabin. Margo's voicemail, the four picture questions, then a search where every other assistant turns out to be unavailable */
  function townHire(p) { const vm = (p.question.split('The laptop')[0] || '').trim(), PICS = { a: '📜', b: '🗂️', c: '💬', d: '☕' }, grid = $('div', { className: 'grid', style: 'grid-template-columns:repeat(2,minmax(0,1fr))' });
    for (const a of p.answers) grid.append($('button', { className: 'light', style: 'display:flex;flex-direction:column;align-items:center;gap:6px;padding:16px 10px;min-height:110px', onclick: () => search(a.id) }, $('span', { textContent: PICS[a.id] || '❓', style: 'font-size:36px' }), $('span', { textContent: a.text, style: 'text-align:center' })));
    mkCard($('p', { textContent: '📞 ' + vm, style: 'opacity:.85;font-style:italic' }), $('div', { style: 'border-radius:14px;overflow:hidden;background:#f4f1ea;color:#222' }, $('div', { textContent: 'TownHire · Little Shepersville', style: 'background:#2f6f5e;color:#fff;font-weight:600;padding:10px 14px' }), $('div', { style: 'padding:12px 14px' }, $('p', { textContent: 'What kind of research help do you need?', style: 'margin:0 0 10px;font-weight:600' }), grid)));
    async function search(answer) { const pool = [['Dana R.', 'Booked until spring'], ['Theo M.', 'Moved away'], ['Priya K.', 'Booked until spring'], ['Owen L.', 'Not taking new clients'], ['Hannah S.', 'Moved away'], ['Marcus T.', 'Profile removed by owner'], ['Jess W.', 'Booked'], ['Ruth A.', 'Profile removed by owner']], seed = [...(S.name || 'x')].reduce((h, c) => h * 31 + c.charCodeAt(0) >>> 0, 7), list = $('div', { className: 'opts' });
      const pick = pool.map((x, i) => [x, (seed >> (i % 16)) & 7]).sort((x, y) => x[1] - y[1]).slice(0, 5).map(x => x[0]);   /* the names change with each player */
      mkCard($('div', { textContent: 'TownHire · searching near Little Shepersville…', style: 'background:#2f6f5e;color:#fff;font-weight:600;padding:10px 14px;border-radius:12px' }), list);
      for (const [n, st] of pick) { await new Promise(r => setTimeout(r, 420)); list.append($('div', { className: 'lsLine', style: 'max-width:100%;display:flex;justify-content:space-between;gap:10px' }, $('span', { textContent: n }), $('span', { textContent: st, style: 'opacity:.7' }))); }
      await new Promise(r => setTimeout(r, 600));
      list.append($('div', { style: 'display:flex;gap:12px;align-items:center;background:#f4f1ea;color:#222;border-radius:14px;padding:10px' }, $('img', { src: portrait('wizra'), alt: 'Wizra', style: 'width:72px;height:72px;border-radius:50%;object-fit:cover' }), $('div', {}, $('b', { textContent: 'Wizra' }), $('div', { textContent: 'Library assistant · research, archives, local history · Available', style: 'font-size:14px' }))));
      list.append($('button', { className: 'hot', textContent: 'Message her ✔', onclick: () => choose(p.id, answer) })); }
  }
  async function choose(id, answer) { if (busy) return; busy = true; closeCard(); try { const r = await api('choose', { id, answer }); S = r.state; render(); for (const l of r.lines || []) { line(l.who, l.text, l.actions); await speak(l.who, l.text); } } catch (e) { sysLine(e.message); } busy = false; render(); }
  function show(r) { if (r.state) S = r.state; if (r.summary && (r.summary.days || (r.summary.lines || []).length)) { const t = r.summary, bits = []; if (t.days) bits.push(t.days === 1 ? 'A day passes.' : t.days + ' days pass.'); if (t.words) bits.push(t.words.toLocaleString() + ' words written.'); for (const w in t.texts || {}) bits.push(`${NAME[w]} texted ${t.texts[w]} time${t.texts[w] > 1 ? 's' : ''}.`); sysLine(bits.concat(t.lines || []).join(' ')); }
    for (const e of r.events || []) { if (e.kind === 'text') sysLine(`💬 ${NAME[e.who]}: ${e.text}`); else if (e.kind === 'selfie') sysLine(`🤳 Margo sent a selfie: "${e.caption}"`); else if (e.kind === 'notice') sysLine('… ' + e.text); else if (e.kind === 'arrives') sysLine(NAME[e.who] + ' arrives.'); else if (e.kind === 'leaves') sysLine(NAME[e.who] + ' leaves.'); }
    if (r.arrived && r.arrived.length) sysLine('Here: ' + r.arrived.map(a => NAME[a.who]).join(', ') + '.'); render(); }
  async function act(path, body) { if (busy) return; busy = true; try { show(await api(path, body)); } catch (e) { sysLine(e.message); } busy = false; }
  async function say() { const text = input.value.trim(); if (!text || busy) return; if (!sel) return sysLine('Pick someone to talk to first.'); input.value = ''; line('you', text); busy = true;
    try { const r = await api('say', { who: sel, text }); line(r.who, r.text, r.actions); if (r.choice) S.pending = r.choice; show({ events: r.events }); S = await api('state'); render(); busy = false; await speak(r.who, r.text); }
    catch (e) { busy = false; sysLine(e.status === 503 ? `${NAME[sel]} is not here right now (her mind on your PC is offline).` : e.message); } }
  function mapCard() { const g = $('div', { className: 'opts' }); for (const k of ['cabin', 'pizza', 'street', 'boutique', 'spa', 'library', 'flat', 'lodge', 'trail', 'lake']) { const P = PLACE[k], who = Object.entries(S.cast).filter(([w, c]) => c.where === k && w !== 'margo').map(([w]) => NAME[w]);
      g.append($('button', { textContent: `${P[3]} ${P[0]}${k === S.place ? ' (here)' : ''}${who.length ? '  ·  ' + who.join(', ') : ''}`, disabled: k === S.place, onclick: () => { closeCard(); act('go', { place: k }); } })); }
    mkCard($('h3', { textContent: 'Where to?' }), $('p', { textContent: 'Going somewhere takes you to the next time of day, except between the boutique and the spa, which share a building.' }), g, $('button', { textContent: 'Stay here', onclick: closeCard })); }
  function textsCard() { const list = $('div', { className: 'opts' }); for (const t of (S.inbox || []).slice().reverse()) list.append($('div', { className: 'lsLine', style: 'max-width:100%' }, $('span', { className: 'nm', textContent: NAME[t.who] + ' · ' + t.date, style: 'color:' + COLOR[t.who] }), document.createTextNode(t.text)));
    if (!(S.inbox || []).length) list.append($('p', { textContent: 'No texts yet.' }));
    const reply = $('div', { className: 'opts' }); for (const w of ['wizra', 'zoe', 'belinda', 'margo']) if (w === 'wizra' || (S.inbox || []).some(t => t.who === w)) reply.append($('button', { textContent: `Text ${NAME[w]}${S.unread && S.unread[w] ? ' (' + S.unread[w] + ' new)' : ''}`, onclick: () => { sel = w; closeCard(); render(); input.focus(); } }));
    mkCard($('h3', { textContent: 'Texts' }), list, reply, $('button', { textContent: 'Close', onclick: closeCard })); }
  async function selfiesCard() { let list = []; try { list = await api('selfies'); } catch {} const g = $('div', { className: 'grid' }); for (const s of list) g.append($('figure', { style: 'margin:0' }, $('img', { src: s.file, alt: s.caption }), $('figcaption', { textContent: s.caption, style: 'font-size:13px;opacity:.85' })));
    mkCard($('div', { className: 'who' }, $('img', { src: portrait('margo'), alt: '' }), $('h3', { textContent: 'From Margo' })), list.length ? g : $('p', { textContent: 'Nothing yet. Margo sends a selfie when you finish a chapter.' }), $('button', { textContent: 'Close', onclick: closeCard })); }
  /* writing: pick the chapter's beat, then stop the moving mark inside the gold zone three times; how close you get sets the words */
  function writeCard() { const g = $('div', { className: 'opts' }); for (const [k, ico, label] of BEATS) g.append($('button', { textContent: `${ico} ${label}`, onclick: () => rhythm(k) }));
    const insp = Object.entries(S.inspiration || {}).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${n}`).join(' · ') || 'none (writer\'s block)';
    mkCard($('h3', { textContent: 'Write' }), $('p', { textContent: `Chapter ${S.book.chapter}: ${S.book.words.toLocaleString()} of ${S.book.chapterWords.toLocaleString()} words.\nInspiration you have: ${insp}.\nWhat does this scene need?` }), g, $('button', { textContent: 'Not now', onclick: closeCard })); }
  function rhythm(beat) { const mark = $('div', { className: 'mark' }), meter = $('div', { id: 'lsMeter' }, $('div', { className: 'zone' }), mark), info = $('p', { textContent: 'Tap when the mark is in the gold. 3 times.' }), hits = [];
    let t0 = performance.now(), raf = 0, x = 0; const tick = now => { const k = ((now - t0) / 1100) % 2; x = k < 1 ? k : 2 - k; mark.style.left = `calc(${(x * 100).toFixed(2)}% - 4px)`; raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick);
    const hit = async () => { hits.push(Math.max(0, 1 - Math.abs(x - 0.5) / 0.5)); info.textContent = `${hits.length} of 3`; if (hits.length < 3) return; cancelAnimationFrame(raf); const score = hits.reduce((a, b) => a + b, 0) / 3; closeCard(); busy = true;
      try { const r = await api('write', { beat, score: +score.toFixed(2) }); sysLine(`You write ${r.words.toLocaleString()} words${r.block ? ' (writer\'s block: no inspiration left)' : ''}${r.inspiration.used.length ? ', drawing on ' + r.inspiration.used.join(' and ') : ''}.`); if (r.finished) sysLine('Chapter ' + r.finished.join(', ') + ' finished!'); if (r.selfie) sysLine(`🤳 Margo sent a selfie: "${r.selfie.caption}"`); busy = false; show(r); } catch (e) { busy = false; sysLine(e.message); } };
    mkCard($('h3', { textContent: 'Writing' }), info, meter, $('button', { className: 'hot', textContent: 'Now!', onclick: hit })); }
  async function openingCard(op) { const mark = 'ch' + op.chapter; const body = $('div', { className: 'page', textContent: 'Turning to the page…' });
    mkCard($('h3', { textContent: 'Chapter ' + op.chapter }), $('p', { textContent: `From ${op.bookTitle}${op.book === 3 ? ', the book you are writing' : ', book ' + op.book}`, style: 'opacity:.75;font-style:italic' }), body, $('div', { className: 'opts' }, $('button', { textContent: '🔊 Read it to me', onclick: () => speak('wizra', body.textContent) }), $('button', { className: 'hot', textContent: 'Continue', onclick: async () => { asked = mark; closeCard(); try { S = await api('state'); } catch {} render(); } })));
    try { const r = await api('opening', { chapter: op.chapter }); body.textContent = r.text; } catch (e) { body.textContent = e.status === 503 ? 'This page will be written when her mind on your PC is online.' : 'The page could not be written: ' + e.message; } }
  function endCard(e) { mkCard($('h3', { textContent: e.title }), $('p', { textContent: e.text }), $('p', { textContent: `The book: ${e.book.chapters} of 12 chapters, ${e.book.words.toLocaleString()} words.` }), $('button', { className: 'hot', textContent: 'Start a new year', onclick: () => { S.on = false; startCard(); } }), $('button', { textContent: 'Close', onclick: closeCard })); }
  /* ---- the 3D view: the game's own stage sits over the left panel, and the story moves you (first person) between its rooms, with Wizra there only when the story says she is ---- */
  const av = () => (typeof avatar !== 'undefined' ? avatar : null);   /* (index.html's avatar is a page-wide const, not a window property) */
  const MAP3D = { cabin: 'house', flat: 'dorm', pizza: 'ls_pizza', street: 'ls_street', boutique: 'ls_boutique', spa: 'ls_boutique', library: 'ls_library', lodge: 'ls_lodge', trail: 'ls_trail', lake: 'ls_lake' };
  function fit3d() { if (!in3d) return; const sw = document.getElementById('stageWrap'), r = scene.getBoundingClientRect(); if (!sw || !r.width) return; Object.assign(sw.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    Object.assign(castEl.style, { left: r.left + 'px', width: r.width + 'px', top: (r.top + 8) + 'px', height: (r.height - 16) + 'px' }); Object.assign(placeEl.style, { left: (r.left + 14) + 'px', top: (r.top + 10) + 'px' }); window.dispatchEvent(new Event('resize-story')); }
  function enter3d() { const A = av(); if (in3d || !A || !A.canVisit || !A.canVisit()) return; in3d = true; keep = { visit: A.visit, presence: A.presence }; A.visit = () => true; A.presence = () => {};   /* free play's own moves wait while the story runs */
    document.body.classList.add('story3d'); cur3d = null; herShown = null; requestAnimationFrame(() => { fit3d(); window.dispatchEvent(new Event('resize')); }); }
  function leave3d() { if (!in3d) return; const A = av(); A.visit = keep.visit; A.presence = keep.presence; keep = null; in3d = false; document.body.classList.remove('story3d'); const sw = document.getElementById('stageWrap'); if (sw) for (const k of ['left', 'top', 'width', 'height']) sw.style[k] = '';
    window.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('wizra-story-closed')); }
  function sync3d() { if (!in3d && S && wrap.classList.contains('on')) enter3d(); if (!in3d || !S) return;   /* (her model may finish loading after the story opened) */ fit3d(); const want = MAP3D[S.place] || 'house', her = !!(S.cast.wizra && S.cast.wizra.here);
    if (want !== cur3d) { cur3d = want; try { keep.visit(want); } catch {} herShown = null; }   /* a new room: whether she is in it is set again just below (if she was away, changing rooms does not bring her back by itself) */
    if (her !== herShown) { const fresh = herShown === null; herShown = her; try { keep.presence(her ? (fresh ? 'seated' : 'return') : 'gone'); } catch {} } }   /* arriving in a room she is in: she is already sitting there; she walks in only when she joins you later */
  /* ---- the main menu ---- */
  /* ---- the title screen: the town from above, the logo, and the menu on the right. The game starts here; free mode is one of its choices ---- */
  let title = null, titleOn = false;
  function menu() { closeCard(); if (!title) { title = $('div', { id: 'lsTitle', role: 'dialog', 'aria-label': 'Off Season' }); document.body.append(title); }
    const has = S && S.on, b = (t, fn, hot, sub) => $('button', { className: 'tBtn' + (hot ? ' hot' : ''), onclick: fn }, $('span', { textContent: t }), sub ? $('small', { textContent: sub }) : null);
    const brain = $('div', { className: 'tBrain', textContent: 'Checking your PC…' });
    title.textContent = ''; title.append($('canvas', { id: 'tWx' }), ...(GAME_NAME ? [$('div', { className: 'tLogo' }, $('h1', { textContent: GAME_NAME }))] : []),
      $('div', { className: 'tMenu' }, has ? b('Continue', () => { hideTitle(); render(); }, true, `${S.name} · ${S.date} · ${(PLACE[S.place] || PLACE.cabin)[0]}`) : null,
        b(has ? 'New year' : 'Start your year', () => { if (has && !confirmNew()) return; S = { on: false, name: S && S.name }; startCard(); }, !has, has ? 'the old year is kept as a backup' : 'a novelist, a deadline, a small mountain town'),
        S && (S.pages || []).length ? b('Chapter openings', bookCard, false, 'the pages that opened each chapter of your year') : null,
        b('Free mode', close, false, 'Wizra at home, the games, the Studio, mixed reality'),
        b('Voices', voicesCard, false, voiceOn ? 'pick how each of them sounds' : 'voices are off'), brain));
    const twig = cls => { const d = document.createElement('div'); d.innerHTML = `<svg class="${cls}" viewBox="0 0 80 40" aria-hidden="true"><path d="M2 30 C24 26 46 18 78 6" stroke="#5a3a22" stroke-width="3" fill="none" stroke-linecap="round"/>${[10, 22, 34, 46, 58, 68].map((x, i) => { const y = 30 - x * 0.31; return `<path d="M${x} ${y} l${6 + i % 2 * 3} -10 M${x} ${y} l10 ${4 - i % 3}" stroke="#2f5a3e" stroke-width="2.4" stroke-linecap="round"/>`; }).join('')}</svg>`; return d.firstChild; };
    if (GAME_NAME) title.querySelector('.tLogo').append(twig('twL'), twig('twR'));
    { const d = document.createElement('div'); d.innerHTML = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="tRough"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="3.5"/></filter></svg>'; title.append(d.firstChild); }   /* the hand-carved wobble */   /* little pine sprigs on the sign */
    title.classList.add('on'); titleOn = true; checkBrain(brain); weather(); }
  /* the title's weather: soft mist drifting across the valley and autumn leaves blowing down, never over the logo or the menu (those areas are cut out, with soft edges) */
  let wxRaf = 0;
  function weather() { cancelAnimationFrame(wxRaf); const cv = title.querySelector('#tWx'); if (!cv) return; const g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const LEAF = ['#e0903a', '#d9622b', '#e8b440', '#c04a2a', '#f0c060'], leaves = [], mist = []; let W = 0, H = 0, holes = [];
    const size = () => { const r = title.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      holes = [...title.querySelectorAll('.tLogo, .tMenu')].map(e => { const b = e.getBoundingClientRect(); return [b.left - r.left - 30, b.top - r.top - 30, b.width + 60, b.height + 60]; }); };
    size(); const inHole = (x, y) => holes.some(([hx, hy, hw, hh]) => x > hx && x < hx + hw && y > hy && y < hy + hh);
    for (let i = 0; i < 9; i++) mist.push({ x: Math.random() * W, y: H * (0.25 + Math.random() * 0.6), r: 160 + Math.random() * 220, v: 6 + Math.random() * 10, a: 0.08 + Math.random() * 0.09 });
    for (let i = 0; i < 46; i++) leaves.push({ x: Math.random() * W, y: Math.random() * H, s: 4 + Math.random() * 5, vx: 18 + Math.random() * 30, vy: 22 + Math.random() * 30, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 3, ph: Math.random() * 6, c: LEAF[i % LEAF.length] });
    let last = performance.now();
    const frame = now => { if (!titleOn) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; if (cv.width !== Math.round(title.clientWidth * Math.min(2, devicePixelRatio || 1))) size();
      g.clearRect(0, 0, W, H);
      for (const m of mist) { m.x += m.v * dt; if (m.x - m.r > W) m.x = -m.r; const gr = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r); gr.addColorStop(0, `rgba(235,240,245,${m.a})`); gr.addColorStop(1, 'rgba(235,240,245,0)'); g.fillStyle = gr; g.fillRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * 2); }
      for (const l of leaves) { l.x += (l.vx + Math.sin(now / 900 + l.ph) * 14) * dt; l.y += l.vy * dt; l.rot += l.vr * dt; if (l.y > H + 10 || l.x > W + 10) { l.x = Math.random() * W * 0.8 - 40; l.y = -10; } if (inHole(l.x, l.y)) continue;
        g.save(); g.translate(l.x, l.y); g.rotate(l.rot); g.scale(1, 0.55 + 0.45 * Math.sin(now / 300 + l.ph)); g.fillStyle = l.c; g.beginPath(); g.ellipse(0, 0, l.s, l.s * 0.55, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
      /* keep the logo and menu clear: cut their areas out of the mist too, with soft edges */
      g.save(); g.globalCompositeOperation = 'destination-out'; g.filter = 'blur(24px)'; g.fillStyle = '#000'; for (const [hx, hy, hw, hh] of holes) g.fillRect(hx, hy, hw, hh); g.restore();
      if (!still) wxRaf = requestAnimationFrame(frame); };
    wxRaf = requestAnimationFrame(frame); }
  function hideTitle() { if (title) title.classList.remove('on'); titleOn = false; }
  /* what has to run on your PC: Bionic with the model, and the bridge (start-wizra.ps1 does both); on Windows the link starts it (set up once: bridge/README.md) */
  async function checkBrain(box) { let on = false; try { on = !!(await (await fetch('/api/brain')).json()).online; } catch {} box.textContent = ''; box.append($('span', { className: 'dot' + (on ? ' on' : '') }), $('span', { style: 'flex:1', textContent: on ? 'Your PC is online: they can talk.' : 'Your PC is offline: the story plays, but nobody can talk.' }));
    if (!on && /Windows/.test(navigator.userAgent)) box.append($('a', { href: 'brenai-brain://start', textContent: 'Start it on this PC', className: 'tStart' })); }
  /* ---- Voices: pick each person's voice from the ones on your PC, and how fast she talks; Preview plays a line in it before you keep it ---- */
  const SAMPLE = { wizra: "Okay. So. I found three sources on fog signals, and one of them is wrong. I can tell you why.", zoe: "I burnt your coffee on purpose. Character study.", belinda: "Mi amor, you dress like a sad librarian. Come. Now.", margo: "Pages, darling. Not feelings. Feelings are for chapter nine." };
  async function voicesCard() { let d = null; try { d = await api('voices'); } catch {} const box = $('div', { className: 'opts' }), note = $('p', { style: 'opacity:.8' });
    mkCard($('h3', { textContent: 'Voices' }), note, box, $('button', { textContent: voiceOn ? '🔊 Voices on (tap to turn off)' : '🔇 Voices off (tap to turn on)', onclick: () => { voiceOn = !voiceOn; voicesCard(); } }), $('button', { className: 'hot', textContent: 'Done', onclick: menu }));
    if (!d || !d.online || !d.voices.length) { note.textContent = 'The voices live on your PC. Start it (the link on the title screen) and come back here to hear them and choose.'; return; }
    note.textContent = 'Pick a voice for each of them. Preview plays a line; whatever you pick is kept.';
    const label = v => `${v.name || v.id}${v.lang ? ' · ' + v.lang : ''}${v.gender ? ' · ' + v.gender : ''}`;
    for (const who of ['wizra', 'zoe', 'belinda', 'margo']) { const now = d.now[who] || {}, sel0 = $('select', { style: 'font:16px Fredoka,sans-serif;min-height:44px;border-radius:10px;padding:6px;flex:1;min-width:0' }), speed = $('input', { type: 'range', min: '0.7', max: '1.4', step: '0.05', value: String(now.speed || 1), style: 'flex:1' });
      { const dv = !now.picked && d.voices.find(v => v.id === now.voice); sel0.append($('option', { value: '', textContent: dv ? `Default (${dv.name || dv.id})` : 'Default' })); } for (const v of d.voices) sel0.append($('option', { value: v.id, textContent: label(v), selected: v.id === now.voice && now.picked }));
      const keep = async () => { try { await api('voices', { who, voice: sel0.value, speed: +speed.value }); } catch (e) { sysLine(e.message); } };
      const preview = async () => { const voice = sel0.value || now.voice; try { const r = await fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: SAMPLE[who], voice, speed: +speed.value }) }); if (!r.ok) throw new Error('The voice did not answer.'); if (audio) audio.pause(); audio = new Audio(URL.createObjectURL(await r.blob())); audio.play().catch(() => {}); } catch (e) { sysLine(e.message); } };
      sel0.onchange = () => { keep(); preview(); }; speed.onchange = keep;
      box.append($('div', { style: 'display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:14px;background:rgba(255,255,255,.06)' },
        $('div', { className: 'who' }, $('img', { src: portrait(who), alt: '' }), $('b', { textContent: NAME[who], style: 'color:' + COLOR[who] })),
        $('div', { style: 'display:flex;gap:8px;align-items:center' }, sel0, $('button', { textContent: '▶ Preview', onclick: preview })),
        $('label', { style: 'display:flex;gap:8px;align-items:center;font-size:14px' }, document.createTextNode('Slower'), speed, document.createTextNode('Faster')))); } }
  let armed = 0; const confirmNew = () => { if (Date.now() - armed < 4000) return true; armed = Date.now(); sysLine('Starting a new year keeps the old one as a backup. Press it again to start over.'); return false; };
  async function bookCard() { const box = $('div', { className: 'opts' }); mkCard($('h3', { textContent: 'Chapter openings' }), box, $('button', { textContent: 'Back', onclick: menu }));
    for (const pg of S.pages || []) { try { const r = await api('opening', { chapter: pg.chapter }); box.append($('h3', { textContent: `Chapter ${pg.chapter} · ${pg.bookTitle}`, style: 'font-size:20px' }), $('div', { className: 'page', textContent: r.text }), $('button', { textContent: '🔊 Read it to me', onclick: () => speak('wizra', r.text) })); } catch {} } }
  /* ---- the headset: the page is not drawn there, so what the screen shows is handed to the headset board (avatar.xrPanel) as text and buttons; poking a button there presses it here ---- */
  function xrSync() { const A = av(); if (!A || !A.xrPanel) return; const inXR = !!(A.xrOn && A.xrOn() && wrap && wrap.classList.contains('on')); if (!inXR) { if (xrSync.was) A.xrPanel(null); xrSync.was = false; return; } xrSync.was = true;
    const vis = e => e && e.offsetParent !== null && !e.disabled, txt = e => (e.innerText || e.textContent || '').replace(/\s+\n/g, '\n').trim();
    let spec;
    if (card) { const head = card.querySelector('h2, h3'), btns = [...card.querySelectorAll('button')].filter(vis), lines = [...card.querySelectorAll('p, .page, .lsLine, figcaption')].filter(e => !e.closest('button')).map(e => [txt(e)]).filter(l => l[0]);
      spec = { key: 'card:' + (head ? head.textContent : '') + ':' + btns.length, title: head ? head.textContent : 'Off Season', lines, buttons: btns.map(b => ({ label: txt(b).replace(/\n/g, ' '), hot: b.classList.contains('hot') })), press: btns }; }
    else if (titleOn) { const btns = [...title.querySelectorAll('button')].filter(vis); spec = { key: 'title', title: 'Off Season', lines: [['A year in Little Shepersville'], [txt(title.querySelector('.tBrain'))]], buttons: btns.map(b => ({ label: b.querySelector('span').textContent, hot: b.classList.contains('hot') })), press: btns }; }
    else if (S) { const P = PLACE[S.place] || PLACE.cabin, talk = [...(castEl.children.length ? castEl : scene).querySelectorAll('button')].filter(vis), bar0 = [...bar.querySelectorAll('button')].filter(vis), lines = [...thread.querySelectorAll('.lsLine')].slice(-6).map(l => { const nm = l.querySelector('.nm'); return [txt(l), nm ? nm.style.color : 'rgba(255,255,255,.6)']; });
      if (sel) lines.push([`🎤 Just speak to ${NAME[sel]}.`, '#9fd0ff']);
      const btns = [...talk, ...bar0, ...[...top.querySelectorAll('button')].filter(b => b.title === 'Menu')]; spec = { key: 'main:' + S.place + ':' + S.day + S.time, title: `${S.date} · ${S.time} · ${P[0]}`, lines, buttons: btns.map(b => ({ label: (b.title && /^Talk to/.test(b.title) ? b.title : txt(b)).replace(/\n/g, ' · '), hot: b.classList.contains('sel') })), press: btns }; }
    if (!spec) return; const press = spec.press; delete spec.press; spec.onPress = i => { const b = press[i]; if (b) b.click(); }; A.xrPanel(spec); }
  setInterval(xrSync, 300);
  function open() { build(); wrap.classList.add('on'); enter3d(); menu(); load(); }
  function close() { closeCard(); hideTitle(); if (audio) audio.pause(); if (wrap) wrap.classList.remove('on'); leave3d(); const A = av(); if (A && A.xrPanel) A.xrPanel(null); }
  window.WizraStory = { open, close, say: t => { if (!input) return; input.value = t; say(); }, get on() { return !!(wrap && wrap.classList.contains('on')); }, get state() { return S; } };
  /* the game starts on the title screen, once you are signed in (#free in the address skips it, for free mode straight away) */
  { const t0 = Date.now(); let busy0 = false; const iv = setInterval(async () => { if (busy0) return; if (Date.now() - t0 > 3600000) return clearInterval(iv); const lg = document.getElementById('login'); if (lg && lg.offsetParent !== null) return;   /* the password or PIN screen is up */
      busy0 = true; let ok = false; try { ok = (await fetch('/api/story/state')).ok; } catch {} busy0 = false; if (!ok || (lg && lg.offsetParent !== null)) return; clearInterval(iv); if (!/free/.test(location.hash) && !(wrap && wrap.classList.contains('on'))) open(); }, 800); }   /* (signed in, PIN included, when the story's state answers) */
})();
