// Lip sync for Breneland's skinned characters: open a jaw bone and/or mouth morph targets while a character talks.
// One file, no libraries (not even three: it only touches .morphTargetInfluences, .morphTargetDictionary and a bone's .quaternion),
// no network, no AI. Two sources:
//   - real sound: an AnalyserNode (WebAudio) on the voice; the mouth follows its loudness
//   - no sound: the text (or just a length in seconds); a made-up syllable rhythm, the same every time for the same text
//
//   import { LipSync } from './lipsync.js';
//   const lip = new LipSync(character.root);            // finds the mouth morphs ('jawOpen', 'mouthOpen', 'open', 'o', 'viseme_aa'...) and a jaw bone
//   lip.speakText('Hi Sam, the bass are biting!');        // or lip.speakSeconds(2), or lip.listen(analyserNode)
//   // every frame, AFTER the character's own update (its mixer / face layer):
//   lip.update(dt);
//
// It is layered: what the character's own animation set this frame stays, the mouth is opened on top (max, never less), and nothing
// piles up on a bone or a morph that nobody else writes (it remembers what it wrote and takes it off next frame).
//
// For the game's characters (see kit/LIPSYNC-FINDINGS.md):
//   adoptSay(body, lip)   makes the game's own body.say(secs) calls (main.js npcs.onSay, the chat, mall-staff.js greetings) drive it.

export const MOUTH_MORPHS = ['jawOpen', 'mouthOpen', 'MouthOpen', 'viseme_aa', 'viseme_O', 'open', 'o', 'A', 'aa'];
export const JAW_BONES = ['jaw', 'Jaw', 'jaw_01', 'jaw.01', 'mixamorig:Jaw', 'mixamorigJaw', 'DEF-jaw', 'lowerJaw', 'chin'];

// ---------------------------------------------------------------- text -> a syllable rhythm
// Each vowel group is a syllable (about 0.17 s: open, then most of the way closed), a space a short close, punctuation a pause.
// Returns [{ t0, t1, peak }] in seconds and the total length. Pure.
export function textEnvelope(text, opts = {}) {
  const syl = opts.syllable ?? 0.17, gap = opts.gap ?? 0.05, pause = opts.pause ?? 0.22;
  const s = String(text || '').toLowerCase();
  const out = []; let t = 0, i = 0, n = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/[aeiouyà-ÿ]/.test(ch)) {
      let j = i; while (j < s.length && /[aeiouyà-ÿ]/.test(s[j])) j++;
      const len = j - i, open = /[ao]/.test(s.slice(i, j)) ? 1 : /[e]/.test(s.slice(i, j)) ? 0.8 : 0.62;   // a and o open wide, i and u less
      const d = syl * (len > 1 ? 1.2 : 1);
      const peak = Math.min(1, open * (0.75 + 0.25 * (((n * 7919 + s.charCodeAt(i)) % 13) / 12)));          // a little variety, no Math.random
      out.push({ t0: t, t1: t + d, peak }); t += d; n++; i = j;
    } else if (ch === ' ') { t += gap; i++; }
    else if (/[.,!?;:\n]/.test(ch)) { t += pause; i++; }
    else i++;
  }
  if (!out.length && s.trim()) { out.push({ t0: 0, t1: syl, peak: 0.6 }); t = syl; }
  return { syllables: out, length: t };
}
// how open the mouth is at time t of an envelope (0..1): a quick open, a softer close, a little left open inside a word
export function envelopeAt(env, t) {
  for (const s of env.syllables) {
    if (t < s.t0) return 0;
    if (t <= s.t1) { const u = (t - s.t0) / (s.t1 - s.t0); return s.peak * (u < 0.35 ? Math.sin((u / 0.35) * Math.PI / 2) : 0.15 + 0.85 * Math.cos(((u - 0.35) / 0.65) * Math.PI / 2)); }
  }
  return 0;
}

// ---------------------------------------------------------------- the driver
export class LipSync {
  /** root: a mesh or a group (searched for meshes with mouth morphs and for a jaw bone). opts: { morphs, jaw (a bone or a name),
   *  jawAxis 'x'|'y'|'z', jawMax (rad, 0.3), gain (1), attack (s, 0.04), release (s, 0.09), floor (audio level that counts as silence) } */
  constructor(root, opts = {}) {
    this.opts = { jawAxis: 'x', jawMax: 0.3, gain: 1, attack: 0.04, release: 0.09, floor: 0.02, ...opts };
    const names = opts.morphs || MOUTH_MORPHS;
    this.slots = [];
    const meshes = []; walk(root, o => { if (o && o.morphTargetDictionary && o.morphTargetInfluences) meshes.push(o); });
    for (const m of meshes) {
      // the first name in the list that the mesh has, plus a second wider one at half weight when there is one ('o' with 'open')
      const have = names.filter(n => m.morphTargetDictionary[n] !== undefined);
      have.slice(0, 2).forEach((n, k) => this.slots.push({ mesh: m, idx: m.morphTargetDictionary[n], name: n, w: k ? 0.5 : 1, wrote: null, base: 0 }));
    }
    let jaw = opts.jaw || null;
    if (typeof jaw === 'string') { const want = jaw; jaw = null; walk(root, o => { if (!jaw && o && o.name === want) jaw = o; }); }
    if (!jaw && opts.jaw !== false) walk(root, o => { if (!jaw && o && (o.isBone || o.type === 'Bone') && JAW_BONES.includes(o.name)) jaw = o; });
    this.jaw = jaw && jaw.quaternion ? { bone: jaw, wrote: null, base: null } : null;
    this.level = 0;          // what the mouth shows now (0..1)
    this.env = null; this.envT = 0; this.envScale = 1;
    this.analyser = null; this.buf = null;
  }
  /** is there anything to move */
  get ok() { return this.slots.length > 0 || !!this.jaw; }
  get talking() { return !!this.env || !!this.analyser; }

  /** talk this text (no sound needed); secs: stretch it to last this long (the game says 0.8 + 0.05 s a character) */
  speakText(text, secs = null) { this.env = textEnvelope(text); this.envT = 0; this.envScale = secs && this.env.length > 0 ? this.env.length / secs : 1; return this.env.length / this.envScale; }
  /** talk for secs with no text: a steady babble of medium words */
  speakSeconds(secs) { const words = Math.max(1, Math.round(secs / 0.55)); return this.speakText(Array.from({ length: words }, (_, i) => ['hello', 'there', 'okay', 'right', 'well now', 'sure'][i % 6]).join(' '), secs); }
  /** follow a real sound: an AnalyserNode the voice goes through (or null to stop) */
  listen(analyser) { this.analyser = analyser || null; this.buf = analyser ? new Float32Array(analyser.fftSize) : null; }
  stop() { this.env = null; this.analyser = null; this.buf = null; }

  /** the loudness of the sound now, 0..1 (RMS of the waveform, scaled so normal speech fills most of it) */
  audioLevel() {
    const a = this.analyser; if (!a) return 0;
    if (a.getFloatTimeDomainData) a.getFloatTimeDomainData(this.buf); else { const b = new Uint8Array(this.buf.length); a.getByteTimeDomainData(b); for (let i = 0; i < b.length; i++) this.buf[i] = (b[i] - 128) / 128; }
    let s = 0; for (let i = 0; i < this.buf.length; i++) s += this.buf[i] * this.buf[i];
    const rms = Math.sqrt(s / this.buf.length);
    return rms < this.opts.floor ? 0 : Math.min(1, (rms - this.opts.floor) * 4);
  }

  /** once a frame, after the character's own animation has run */
  update(dt) {
    dt = Math.max(0, Math.min(0.1, dt || 0));
    let want = 0;
    if (this.analyser) want = this.audioLevel();
    else if (this.env) { this.envT += dt * this.envScale; want = envelopeAt(this.env, this.envT); if (this.envT > this.env.length + 0.1) this.env = null; }
    want = Math.min(1, want * this.opts.gain);
    const k = want > this.level ? this.opts.attack : this.opts.release;
    this.level += (want - this.level) * (k > 0 ? Math.min(1, dt / k) : 1);
    if (this.level < 1e-3 && want === 0) this.level = 0;
    this.apply();
    return this.level;
  }
  apply() {
    const v = this.level;
    for (const s of this.slots) {
      const inf = s.mesh.morphTargetInfluences, cur = inf[s.idx];
      const base = s.wrote !== null && Math.abs(cur - s.wrote) < 1e-6 ? s.base : cur;   // nobody else wrote it since: our own base still holds
      const out = Math.max(base, Math.min(1, v * s.w));
      inf[s.idx] = out; s.base = base; s.wrote = out;
    }
    if (this.jaw) {
      const J = this.jaw, q = J.bone.quaternion;
      const same = J.wrote && Math.abs(q.x - J.wrote[0]) < 1e-7 && Math.abs(q.y - J.wrote[1]) < 1e-7 && Math.abs(q.z - J.wrote[2]) < 1e-7 && Math.abs(q.w - J.wrote[3]) < 1e-7;
      const b = same ? J.base : [q.x, q.y, q.z, q.w];
      const a = v * this.opts.jawMax / 2, s = Math.sin(a), c = Math.cos(a), ax = this.opts.jawAxis;
      const r = [ax === 'x' ? s : 0, ax === 'y' ? s : 0, ax === 'z' ? s : 0, c];
      const o = qmul(b, r);
      if (q.set) q.set(o[0], o[1], o[2], o[3]); else { q.x = o[0]; q.y = o[1]; q.z = o[2]; q.w = o[3]; }
      J.base = b; J.wrote = o;
    }
  }
}

/** Make a game body's own say(secs) open this mouth too (main.js npcs.onSay, the chat, mall-staff.js greetings all call say). */
export function adoptSay(body, lip) {
  const orig = body.say ? body.say.bind(body) : null;
  body.say = (secs = 1.5, to) => { const r = orig ? orig(secs, to) : undefined; lip.speakSeconds(secs); return r; };
  body.lipSync = lip;
  return body;
}

function walk(o, f) { if (!o) return; f(o); const ch = o.children; if (ch) for (const c of ch) walk(c, f); }
function qmul(a, b) {
  return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
}
