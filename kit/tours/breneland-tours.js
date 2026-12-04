// Breneland's first tours, written for kit/tutorial/tutorial.js. One file, no libraries, no network, no AI: every word is scripted.
//
//   import { Tutorial } from './tutorial.js';
//   import { addBrenelandTours } from './breneland-tours.js';
//   const tut = new Tutorial({ project: (x, y, z) => new THREE.Vector3(x, y, z).project(camera), canvas: renderer.domElement });
//   addBrenelandTours(tut, game);   // game: the hooks below
//   tut.startAtStart();             // "Welcome" opens at every start until its "Don't show this at start" tick is set
//
// The selectors are the game's own (Breneland-Next public/index.html, public/js/tutorial.js, public/js/creator-v2.js, read from
// the Drive copy on 2026-11-29): #hud[data-layout], #btn-act .act-name, #tg-emotes, #emote-wheel, #tg-tools, #pad-slot-x, #pad-slot-y,
// #chat-form, #chat-input, #mic-toggle, #quests .qt-head, #minimap, #map, #place, #hud-time, #currency .cur[data-id="fish"|"treat"],
// #online, #who, #btn-help, #help [data-open="sound"|"controls"|"you"], #btn-quality, #btn-tutorial, #btn-edit, and the creator's
// #cv2, #cv2-q, .cv2-dots, .cv2-stage, .cv2-moves, .cv2-check, .cv2-back, .cv2-x.
//
// HOOKS (`game`, every one optional; a step whose hook or element is missing is skipped or does not wait):
//   game.player        { pos: {x,y,z}, cam: { yaw } }      main.js: `const player = new Player(...)` (player.pos, player.cam.yaw,
//                                                          the same fields the game's own tutorial.js reads)
//   game.layout()      'pc' | 'phone' | 'pad'              default: #hud's data-layout ('tablet' counts as phone), as tutorial.js does
//   game.spots         { mailbox, pier, peakThreads, summitSlice, home } each {x, y, z} in the world
//                                                          main.js imports MAILBOX, PORCH, SHOPS from layout.js; the pier is the dock
//                                                          area (areas.find(a => a.place) in main.js), the shops are STRIP_MALL units
//   game.near(spot, r) true when the player is within r m  default: distance from game.player.pos
//   game.openCreator() opens the character creator         default: clicks #btn-edit (main.js line ~853: editPeak('edit') for a
//                                                          toy body, else the old start screen editor)
//   game.openHelp(on)  opens / closes Settings             default: clicks #btn-help / #help-close (main.js toggleHelp)
//   game.onDone(id)    called when a tour is finished      e.g. store.set('tutorialDone', true); net.send({ t: 'tut', done: 1 })
//
// Note for main.js: while a kit tour runs, keep the game's own tutorial.js off (startTutorial), and let Enter through to the card
// only when the chat box is not focused (the kit engine listens to Enter and Escape on window).

const $ = s => document.querySelector(s);
const shown = s => { const e = typeof s === 'string' ? $(s) : s; if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const TOUR_IDS = ['welcome', 'character', 'town', 'settings'];

// what the creator asks on each of its eight screens (creator-v2.js QUESTION), in order
export const CREATOR_QUESTIONS = ['Who are you?', 'And your build?', 'Choose your skin tone', 'Choose your face', 'Choose your hair',
  'Choose your outfit', 'What do you like?', 'Your name and birthday', 'Ready to go?'];

export function addBrenelandTours(tut, game = {}) {
  const layout = () => {
    if (game.layout) return game.layout();
    const hud = $('#hud'); if (!hud) return 'pc';
    return hud.dataset.hud === 'tablet' ? 'phone' : hud.dataset.layout || 'pc';
  };
  // words per device: { pc, phone, pad } or one string
  const say = t => (typeof t === 'string' ? t : t[layout()] ?? t.pc);
  const P = game.player;
  const near = (spot, r) => {
    if (!spot) return false;
    if (game.near) return game.near(spot, r);
    return !!(P && P.pos) && dist2(P.pos, spot) < r;
  };
  const spots = game.spots || {};
  // a step whose words follow the device: `text` is read when the card opens (tutorial.js show())
  const step = (o, words) => Object.defineProperty(o, 'text', { get: () => say(words), enumerable: true });

  // try-it checks (walk 1.5 m, turn the camera 0.5 rad), from where the player was when the card opened (tutorial.js' own numbers)
  let from = null;
  const mark = () => { from = P ? { x: P.pos.x, z: P.pos.z, yaw: P.cam ? P.cam.yaw : 0 } : null; };
  const walked = () => !!(from && P && dist2(P.pos, from) > 1.5);
  const looked = () => !!(from && P && P.cam && Math.abs(Math.atan2(Math.sin(P.cam.yaw - from.yaw), Math.cos(P.cam.yaw - from.yaw))) > 0.5);
  const opened = sel => () => shown(sel);
  // a finished tour (Done on its last card, not Skip) tells the game, after whatever onFinish the Tutorial already had
  const prevFinish = tut.onFinish;
  tut.onFinish = (id, all) => { if (id === 'settings') closeSettings(); prevFinish(id, all); if (all && TOUR_IDS.includes(id) && game.onDone) { try { game.onDone(id); } catch (e) { console.warn('tours onDone', e); } } };

  // ---------------------------------------------------------------- 1. Welcome (at start)
  const welcome = [
    step({ title: 'Welcome to Breneland!' }, "A cosy backyard town with Dax and Nala. Catch fish, play games, shop and make friends. Here's a quick tour."),
    step({ title: 'Walking', enter: mark, done: walked, waitText: 'Try it: walk a few steps',
      target: () => (layout() === 'phone' ? { x: 14, y: innerHeight * 0.35, width: innerWidth * 0.4, height: innerHeight * 0.4 } : (P ? { position: { x: P.pos.x, y: P.pos.y + 1, z: P.pos.z }, radius: 1 } : null)) },
      { pc: 'Walk with WASD or the arrow keys. Hold Shift to run.', phone: 'Put your thumb on the left side of the screen and drag to walk. Drag further to run.', pad: 'Push the left stick to walk.' }),
    step({ title: 'Looking around', enter: mark, done: looked, waitText: 'Try it: look around',
      target: () => (layout() === 'phone' ? { x: innerWidth * 0.52, y: innerHeight * 0.35, width: innerWidth * 0.44, height: innerHeight * 0.4 } : null) },
      { pc: 'Hold the right mouse button and move the mouse to look. Scroll to zoom.', phone: 'Drag on the right side of the screen to look around.', pad: 'Push the right stick to look around.' }),
    step({ title: 'Jumping' }, { pc: 'Space jumps. Boing!', phone: 'A quick tap on the right side of the screen jumps.', pad: 'Press A to jump.' }),
    step({ title: 'Say hi and use things', target: '#btn-act' },
      { pc: 'Near someone or something, the E button lights up and says what it does, like "Say hi to Nala". Press E or click it.',
        phone: 'Near someone or something, this button pops up and says what it does, like "Say hi to Nala". Tap it.',
        pad: 'Near someone or something, the button lights up and says what it does. Press it to do it.' }),
    step({ title: 'Chat', target: '#chat-form', done: () => shown('#chat-form') && (document.activeElement && document.activeElement.id === 'chat-input'), waitText: 'Open the chat to go on' },
      { pc: 'Press Enter (or click the bar) to chat with everyone in Breneland. Esc closes it.', phone: 'Tap the chat bar to talk to everyone in Breneland.', pad: 'Click in the right stick to chat.' }),
    step({ title: 'Emotes', target: '#tg-emotes', done: () => !shown('#tg-emotes') || shown('#emote-wheel'), waitText: 'Open the emotes to go on' },
      { pc: 'Click the smiley or press G to wave, cheer, dance and more. Keys 1 to 8 play one straight away.', phone: 'Tap the smiley to wave, cheer, dance and more. Everyone nearby sees it.', pad: 'Hold L2 and point the right stick to wave, cheer and dance.' }),
    step({ title: 'Your basket', target: () => (layout() === 'pad' ? '#pad-slot-x' : '#tg-tools') },
      { pc: 'Your basket holds your tools, like a fishing rod and dog treats. Click it or press Tab, or Z, X, C, V to grab one.', phone: 'Your basket holds your tools. Tap it and they fan out; tap one to hold it.', pad: 'X and Y are your tool slots. Hold one to pick what goes on it.' }),
    step({ title: 'Quests', target: '#quests .qt-head' }, { pc: 'Quests say what to do next. Click to fold them, or press J.', phone: 'Quests say what to do next. Tap to fold them.', pad: 'Quests say what to do next. A flare pops up when one changes.' }),
    step({ title: 'The map', target: '#minimap' }, { pc: "You're the yellow arrow, the label names the place. Click the map or press N for the big one.", phone: "You're the yellow arrow. Tap the map for the big one.", pad: "You're the yellow arrow. The big map is on the pad's map button." }),
    step({ title: 'Fish and bones', target: '#currency' }, 'Fish are the money here: catch them at the pier or earn them around town, then spend them at the shops. Every 10 fish also gets you a bone for Dax and Nala.'),
    step({ title: "Who's here", target: '#online' }, { pc: "The heart counts everyone in Breneland now. Click it to see who's here.", phone: "The heart counts everyone in Breneland now. Tap it to see who's here.", pad: 'The heart counts everyone in Breneland now.' }),
    step({ title: 'Settings and help', target: '#btn-help' }, { pc: 'Click ? or press H for controls, sound, graphics and your character. Every tour is in there to replay.', phone: 'Tap ? for controls, sound, graphics and your character. Every tour is in there to replay.', pad: 'Start opens the log off card; Y there opens Settings.' }),
    step({ title: 'Have fun!' }, 'Try talking to Kevin at the end of the pier: he has a fishing rod for you.'),
  ];
  tut.add({ id: 'welcome', name: 'Welcome', about: 'walking, looking, talking, the HUD (2 minutes)', atStart: true, steps: welcome });

  // ---------------------------------------------------------------- 2. Make your character (creator-v2's eight screens)
  const q = () => ($('#cv2-q') ? $('#cv2-q').textContent.trim() : '');
  const past = (...qs) => () => !!$('#cv2') && !qs.includes(q());       // moved on from these questions
  const character = [
    step({ title: 'Make your character', enter: () => { if (!$('#cv2')) (game.openCreator ? game.openCreator() : $('#btn-edit') && $('#btn-edit').click()); } },
      'Eight small screens, one question each. Every card is a picture of YOU wearing that choice.'),
    step({ title: 'Your preview', target: '#cv2 .cv2-stage' }, { pc: 'This is you. Drag to turn yourself round.', phone: 'This is you. Drag to turn yourself round.', pad: 'This is you, live.' }),
    step({ title: 'Try it out', target: '#cv2 .cv2-moves' }, 'Walk on the spot and wave, to see how it moves.'),
    step({ title: 'Step dots', target: '#cv2 .cv2-dots' }, 'Where you are. Tap a dot you have reached to go back to it.'),
    step({ title: 'Body', target: '#cv2 .cv2-panel', done: past('Who are you?', 'And your build?'), waitText: 'Pick a body and a build, then the check' },
      'Man, woman or non-binary, then your build: Average, Tough or Plus. The check bottom right lights up once you pick: press it.'),
    step({ title: 'Skin tone', target: '#cv2 .cv2-panel', done: past('Choose your skin tone'), waitText: 'Pick a tone, then the check' }, 'Three cards to start from, and a slider through the whole range.'),
    step({ title: 'Face', target: '#cv2 .cv2-panel', done: past('Choose your face'), waitText: 'Pick a face, then the check' }, 'A row per feature: head, jaw, eyes and mood.'),
    step({ title: 'Hair', target: '#cv2 .cv2-panel', done: past('Choose your hair'), waitText: 'Pick hair, then the check' }, 'Every cut (or bald), then its colour.'),
    step({ title: 'Outfit', target: '#cv2 .cv2-panel', done: past('Choose your outfit'), waitText: 'Pick an outfit, then the check' }, 'Sweater, hoodie or blouse and skirt, with the top and bottoms recoloured. More clothes later at Peak Threads.'),
    step({ title: 'Likes', target: '#cv2 .cv2-panel', done: past('What do you like?'), waitText: 'Pick a like and a dislike' }, 'One thing you like and one you do not. People in town notice.'),
    step({ title: 'Name and birthday', target: '#cv2 .cv2-panel', done: past('Your name and birthday'), waitText: 'Type a name, then the check' }, 'What folks call you, and your birthday.'),
    step({ title: 'Ready?', target: '#cv2 .cv2-check', done: () => !$('#cv2'), waitText: 'Press the check to step outside' },
      'The check finishes it. The X jumps back to any step if you want to change something.'),
    step({ title: 'All set' }, 'You can change any of it later: Settings, You, Change name and outfit.'),
  ];
  tut.add({ id: 'character', name: 'Make your character', about: 'the creator, screen by screen', steps: character });

  // ---------------------------------------------------------------- 3. Around town (only the spots the game passes in)
  const town = [step({ title: 'Around town' }, 'A few places worth knowing. Walk to each one, or press Next.')];
  const place = (key, title, words, r = 3) => {
    const s = spots[key]; if (!s) return;
    town.push(step({ title, target: () => ({ position: { x: s.x, y: (s.y || 0) + 1.2, z: s.z }, radius: 1.2 }), done: () => near(s, r), waitText: 'Walk there (or press Skip)', autoNext: true }, words));
  };
  place('mailbox', 'The mailbox', 'Letters come here. Press E by it to check the mail.', 2.4);
  place('pier', 'The pier', "Kevin fishes at the end of the pier. Say hi: he'll give you a rod. Fish are Breneland's money.", 4);
  place('peakThreads', 'Peak Threads', "Belinda and Mina's clothes shop, 11 am to 7:30 pm. This week's pieces cost fish.", 5);
  place('summitSlice', 'Summit Slice', 'Pizza with Zoe and Asha, 11 am to 1 am. Party nights Wednesday, Friday and Saturday.', 5);
  place('home', 'Home', 'Your house: the wardrobe keeps what you bought, the bed logs you off.', 4);
  town.push(step({ title: 'That is the town' }, 'People keep their own hours: shops open and close, Kevin goes fishing after work. Come back at night too.'));
  if (town.length > 2) tut.add({ id: 'town', name: 'Around town', about: 'the mailbox, the pier, the shops', steps: town });

  // ---------------------------------------------------------------- 4. Settings
  const help = on => { if (game.openHelp) return game.openHelp(on); const b = on ? $('#btn-help') : $('#help-close'); if (b && ($('#help') && $('#help').hidden === on)) b.click(); };
  const page = id => () => { const b = $(`#help [data-open="${id}"]`); if (b && shown(b)) b.click(); };
  const back = () => { const b = [...document.querySelectorAll('#help .set-back')].find(shown); if (b) b.click(); };
  const closeSettings = () => { back(); help(false); };
  const settings = [
    step({ title: 'Settings', target: '#btn-help', enter: () => help(true) }, { pc: 'Everything is in here. H opens and closes it.', phone: 'Everything is in here.', pad: 'Everything is in here.' }),
    step({ title: 'Sound', target: '#help [data-section="sound"]' }, 'Open it for the sliders (master, effects, voices, music). The switch mutes it all (M).'),
    step({ title: 'Graphics', target: '#btn-quality' }, 'Fast is kind to older computers and phones. "Pick for me" goes back to automatic.'),
    step({ title: 'Controls', target: '#help [data-section="controls"]' }, 'A picture of your keyboard, controller or phone with what each button does.'),
    step({ title: 'You', target: '#help [data-section="you"]', enter: back }, 'Your name, your outfit, and the tours.'),
    step({ title: 'Change your character', target: '#btn-edit', enter: page('you') }, 'Back into the creator, everything filled in.'),
    step({ title: 'Replay', target: '#btn-tutorial' }, 'The tours, any time. You can also type /tutorial in the chat.'),
  ];
  tut.add({ id: 'settings', name: 'Settings and help', about: 'sound, graphics, controls, your character', steps: settings });

  return { ids: tut.lessons.filter(l => TOUR_IDS.includes(l.id)).map(l => l.id), layout, near };
}
