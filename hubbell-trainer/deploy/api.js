// Arden DC Trainer: the small shared store behind nginx (which checks the site password first).
// Saves what trainers set up for everyone (the training room layout, the AR station setup) and every trainee's completion
// records, in /data (a Fly volume). Saving setups and reading everyone's records needs the trainer PIN (Fly secret
// TRAINER_PIN; never in the code). No dependencies: plain Node.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = 8081, PIN = process.env.TRAINER_PIN || '';
let DIR = '/data'; try { fs.mkdirSync(DIR, { recursive: true }); fs.accessSync(DIR, fs.constants.W_OK); } catch (e) { DIR = '/tmp/ardenvt-data'; fs.mkdirSync(DIR, { recursive: true }); console.error('api: /data is not writable; using', DIR, '(lost on restart)'); }
const SHARED = path.join(DIR, 'shared.json'), RECORDS = path.join(DIR, 'records.jsonl'), KEYS = ['roomLayout', 'arSetup', 'notes', 'floorMap', 'station'];
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const writeAtomic = (f, s) => { const t = f + '.tmp'; fs.writeFileSync(t, s); fs.renameSync(t, f); };
const fails = new Map();   // ip -> { n, until }: 10 wrong PINs locks that address out of trainer tools for 5 minutes
const ipOf = req => (req.headers['fly-client-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
function pinOK(req, pin) {
  const ip = ipOf(req), f = fails.get(ip); if (f && f.until > Date.now()) return 'locked';
  if (!PIN) return 'unset';
  const a = crypto.createHash('sha256').update(String(pin || '')).digest(), b = crypto.createHash('sha256').update(PIN).digest();
  if (crypto.timingSafeEqual(a, b)) { fails.delete(ip); return 'ok'; }
  const g = f && f.until > Date.now() - 300000 ? f : { n: 0, until: 0 }; g.n++; if (g.n >= 10) { g.until = Date.now() + 300000; g.n = 0; } fails.set(ip, g); return 'bad';
}
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
const body = req => new Promise((ok, no) => { let n = 0; const ch = []; req.on('data', c => { n += c.length; if (n > 1e6) { no(new Error('too big')); req.destroy(); } else ch.push(c); }); req.on('end', () => { try { ok(ch.length ? JSON.parse(Buffer.concat(ch).toString('utf8')) : {}); } catch (e) { no(e); } }); });
const trainerGate = (req, res) => { const r = pinOK(req, req.headers['x-trainer-pin']); if (r === 'ok') return true; send(res, r === 'unset' ? 503 : r === 'locked' ? 429 : 403, { error: r === 'unset' ? 'The trainer PIN is not set on the server (Fly secret TRAINER_PIN).' : r === 'locked' ? 'Too many wrong PINs. Try again in 5 minutes.' : 'Wrong PIN.' }); return false; };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  try {
    if (p === '/api/shared' && req.method === 'GET') return send(res, 200, readJSON(SHARED, {}));
    if (p === '/api/trainer/check' && req.method === 'POST') { const b = await body(req); const r = pinOK(req, b.pin); return send(res, r === 'ok' ? 200 : r === 'unset' ? 503 : r === 'locked' ? 429 : 403, { ok: r === 'ok', reason: r }); }
    const m = p.match(/^\/api\/shared\/(\w+)$/);
    if (m && (req.method === 'PUT' || req.method === 'DELETE')) {
      if (!KEYS.includes(m[1])) return send(res, 404, { error: 'unknown setting' });
      if (!trainerGate(req, res)) return;
      const all = readJSON(SHARED, {});
      if (req.method === 'DELETE') delete all[m[1]]; else all[m[1]] = { value: (await body(req)).value, by: String(req.headers['x-trainer-name'] || '').slice(0, 80), at: new Date().toISOString() };
      writeAtomic(SHARED, JSON.stringify(all)); return send(res, 200, { ok: true });
    }
    if (p === '/api/records' && req.method === 'POST') {
      const b = await body(req); const line = JSON.stringify({ ...b, savedAt: new Date().toISOString() }) + '\n';
      try { if (fs.existsSync(RECORDS) && fs.statSync(RECORDS).size > 50e6) return send(res, 507, { error: 'records store is full' }); } catch (e) { }
      fs.appendFileSync(RECORDS, line); return send(res, 201, { ok: true });
    }
    if (p === '/api/records' && req.method === 'GET') {
      if (!trainerGate(req, res)) return;
      let lines = []; try { lines = fs.readFileSync(RECORDS, 'utf8').trim().split('\n').filter(Boolean); } catch (e) { }
      return send(res, 200, lines.slice(-3000).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean));
    }
    send(res, 404, { error: 'not found' });
  } catch (e) { send(res, 400, { error: String(e.message || e) }); }
}).listen(PORT, '127.0.0.1', () => console.log('api: listening on', PORT, 'data in', DIR, PIN ? '' : '(no TRAINER_PIN: trainer saving is off)'));
