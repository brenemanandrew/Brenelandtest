// Plays the start of Little Shepersville through the story screen (public/story.js) in a browser, with a stand-in for the PC model.
//   node tools/story-ui-test.cjs <site> <cookie jar> <out dir> [brain token]
const { chromium } = require('playwright'); const fs = require('fs'); const WebSocket = require('ws');
const [SITE, JAR, OUT, TOKEN] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const cookies = fs.readFileSync(JAR, 'utf8').split('\n').filter(l => l && (!l.startsWith('#') || l.startsWith('#HttpOnly_'))).map(l => { const f = l.replace(/^#HttpOnly_/, '').split('\t'); return { name: f[5], value: f[6], domain: new URL(SITE).hostname, path: f[2] }; });
(async () => {
  const jobs = []; if (TOKEN) { const ws = new WebSocket(SITE.replace(/^http/, 'ws') + 'brain'); ws.on('open', () => ws.send(JSON.stringify({ t: 'auth', token: TOKEN, model: 'stand-in' }))); ws.on('message', raw => { const m = JSON.parse(String(raw)); if (m.t !== 'job') return; jobs.push(m.system.slice(0, 60)); const who = (/You are (\w+)/.exec(m.system) || [])[1] || 'Page'; const text = /opening page/.test(m.system) ? 'The fog came down off the Sallow early that year, and Corwin Vale wrote it down, because that was what he did with things he did not want to lose.' : `*looks up* Hi! I'm ${who}. Nice to finally meet you.`; setTimeout(() => ws.send(JSON.stringify({ t: 'done', id: m.id, text })), 150); }); await new Promise(r => setTimeout(r, 800)); }
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const ctx = await b.newContext({ viewport: { width: 1200, height: 800 } }); await ctx.addCookies(cookies);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); const log = [];
  await p.goto(SITE, { timeout: 180000 }); await p.waitForSelector('#storyBtn', { timeout: 120000 }); await p.waitForFunction(() => typeof avatar !== 'undefined' && avatar.canVisit && avatar.canVisit(), null, { timeout: 240000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => fetch('/api/story/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'x', again: true }) }).then(() => fetch('/api/story/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'x', again: true }) })));   /* (a fresh year; then the start screen is skipped because a story is running, so the test stops it first) */
  await p.click('#storyBtn'); await p.waitForSelector('.lsCard', { timeout: 15000 });
  const shot = async n => { await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/${n}.png` }); };
  const cardText = () => p.evaluate(() => { const c = document.querySelector('.lsCard'); return c ? c.innerText.slice(0, 200) : ''; });
  const clickCard = async re => { const ok = await p.evaluate(src => { const re = new RegExp(src, 'i'); const b = [...document.querySelectorAll('.lsCard button')].find(x => re.test(x.textContent)); if (b) b.click(); return b ? b.textContent : null; }, re.source); log.push('card: ' + ok); await p.waitForTimeout(700); return ok; };
  const clickBar = async re => { const ok = await p.evaluate(src => { const re = new RegExp(src, 'i'); const b = [...document.querySelectorAll('#lsBar button')].find(x => re.test(x.textContent)); if (b) b.click(); return b ? b.textContent : null; }, re.source); log.push('bar: ' + ok); await p.waitForTimeout(900); return ok; };
  log.push('menu: ' + (await cardText()).replace(/\n/g, ' | ')); await shot('0-menu'); await clickCard(/Continue/);
  await shot('1-start');
  await p.waitForTimeout(1500); log.push('after arrive: ' + (await cardText()).replace(/\n/g, ' | ')); await shot('2-opening');
  if (/Quiet Hour/.test(await cardText())) { await p.waitForFunction(() => !/Writing the first page/.test(document.querySelector('.lsCard').innerText), null, { timeout: 20000 }).catch(() => {}); await shot('2b-opening-written'); await clickCard(/Continue/); }
  log.push('scene: ' + (await cardText()).replace(/\n/g, ' | ')); await shot('3-townhire'); await clickCard(/talk the plot/); await p.waitForTimeout(3800); await shot('3b-search'); log.push('search: ' + (await cardText()).replace(/\n/g, ' | ')); await clickCard(/Message her/);
  await p.waitForTimeout(1500); await clickBar(/Sleep/); await shot('4-morning');
  await clickBar(/Go somewhere/); await clickCard(/Peak Pizza/); await p.waitForTimeout(1500); log.push('scene: ' + (await cardText()).replace(/\n/g, ' | ')); await shot('5-coffee');
  await clickCard(/hired/); await p.waitForTimeout(2000); log.push('scene: ' + (await cardText()).replace(/\n/g, ' | ')); await clickCard(/Laugh/); await p.waitForTimeout(1500);
  await p.fill('#lsSay input', 'So what do you know about fog signals?'); await p.click('#lsSay button'); await p.waitForTimeout(2500); await shot('6-talk');
  const thread = await p.evaluate(() => document.getElementById('lsThread').innerText.split('\n').slice(-10)); log.push('thread: ' + JSON.stringify(thread));
  log.push('here: ' + JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.lsWho span')].map(s => s.textContent))));
  for (let i = 0; i < 12 && !/video call/.test(await cardText()); i++) { if (await cardText()) { await clickCard(/./); continue; } await clickBar(/Sleep/); }   /* (sleep until Margo's weekly call, answering any scene on the way with its first answer) */
  log.push('call: ' + (await cardText()).replace(/\n/g, ' | ')); await shot('8-call'); await clickCard(/truth/); await p.waitForTimeout(1200);
  log.push('3d: ' + JSON.stringify(await p.evaluate(() => ({ on: document.body.classList.contains('story3d'), herVisible: (() => { let v = false; try { const sc = avatar && avatar; } catch {} const c = document.querySelector('#stage canvas'); return !!c; })(), stage: (r => [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)])(document.getElementById('stageWrap').getBoundingClientRect()) }))));
  await clickBar(/Go somewhere/); await clickCard(/cabin/); await p.waitForTimeout(2500); await shot('7-cabin');
  await p.click('#lsTop button[title="Back to free play"]'); await p.waitForTimeout(1500); log.push('after close: ' + JSON.stringify(await p.evaluate(() => ({ story3d: document.body.classList.contains('story3d'), stageLeft: document.getElementById('stageWrap').style.left }))));
  console.log(log.join('\n')); console.log('model jobs:', jobs.length, JSON.stringify(jobs)); console.log('page errors:', JSON.stringify(errs)); await b.close(); process.exit(0);
})();
