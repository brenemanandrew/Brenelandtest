// Breneland flat style - stylised 3D people from simple smooth shapes.
// Plain code, no textures, no outside services. Pass in THREE so this file has no imports:
//   import * as THREE from 'three'; import { makePerson } from './flatstyle.js';
//   const p = makePerson(THREE, { sex: 'f', skin: '#7a5040', hair: { style: 'curly', color: '#9aa0a6' } });
//   scene.add(p.group); ... p.update(timeSeconds) every frame.
// Units are metres, Y is up, the person faces +Z and stands with the soles at y = 0.

export const FLAT_VERSION = 1;

// ---------- shared helpers ----------
const TAU = Math.PI * 2;
const caches = new WeakMap();

function cacheFor(THREE) {
  let c = caches.get(THREE);
  if (!c) { c = { ramp: null, toon: new Map(), flat: new Map() }; caches.set(THREE, c); }
  return c;
}

// Two-tone ramp: a soft shade step and a lit step. Nearest filter keeps the step crisp.
export function toonRamp(THREE, steps = [178, 214, 255]) {
  const c = cacheFor(THREE);
  if (c.ramp) return c.ramp;
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => { data.set([v, v, v, 255], i * 4); });
  const t = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  c.ramp = t; return t;
}

// Toon material per colour (shared). opts: { side, vertexColors }
export function toonMat(THREE, color, opts = {}) {
  const c = cacheFor(THREE);
  const key = color + '|' + (opts.side || 0) + '|' + (opts.vertexColors ? 1 : 0);
  if (!c.toon.has(key)) {
    c.toon.set(key, new THREE.MeshToonMaterial({
      color: opts.vertexColors ? 0xffffff : color, gradientMap: toonRamp(THREE),
      side: opts.side || THREE.FrontSide, vertexColors: !!opts.vertexColors,
    }));
  }
  return c.toon.get(key);
}

// Unlit flat colour for face marks (eyes, brows, mouth, blush). Drawn just above the skin.
export function flatMat(THREE, color, opacity = 1) {
  const c = cacheFor(THREE);
  const key = color + '|' + opacity;
  if (!c.flat.has(key)) {
    c.flat.set(key, new THREE.MeshBasicMaterial({
      color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1,
      polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4, side: THREE.DoubleSide,
    }));
  }
  return c.flat.get(key);
}

// Smooth 1D profile through [y, value] points (Catmull-Rom), looked up by y.
function profile(THREE, pts) {
  const curve = new THREE.SplineCurve(pts.map(([y, r]) => new THREE.Vector2(y, r)));
  const s = curve.getPoints(pts.length * 24).sort((a, b) => a.x - b.x);
  return (y) => {
    if (y <= s[0].x) return s[0].y;
    if (y >= s[s.length - 1].x) return s[s.length - 1].y;
    let lo = 0, hi = s.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m].x <= y) lo = m; else hi = m; }
    const a = s[lo], b = s[hi], t = (y - a.x) / Math.max(1e-6, b.x - a.x);
    return a.y + (b.y - a.y) * t;
  };
}

// Ring-shell geometry: rings stacked along Y with an elliptical cross-section and an
// optional front opening. shape(y) -> { r, sx, sz, cz }, gap(y) -> half angle of the
// opening at the front (0 = closed). color(y, theta) -> THREE.Color for vertex colours.
// This one generator makes torsos, tops, open jackets, skirts, legs and bob hair.
export function ringShell(THREE, { y0, y1, rings = 48, segs = 48, shape, gap = null, color = null, capBottom = false }) {
  const pos = [], col = [], idx = [];
  const closedRow = [];
  for (let i = 0; i <= rings; i++) {
    const y = y0 + (y1 - y0) * i / rings;
    const g = gap ? Math.max(0, gap(y)) : 0;
    const { r, sx = 1, sz = 1, cz = 0, cx = 0 } = shape(y);
    closedRow.push(g < 1e-4);
    for (let j = 0; j <= segs; j++) {
      // closed rings start at the back so the seam hides behind
      const th = g < 1e-4 && !gap ? Math.PI + TAU * j / segs : g + (TAU - 2 * g) * j / segs;
      pos.push(Math.sin(th) * r * sx + cx, y, Math.cos(th) * r * sz + cz);
      if (color) { const c = color(y, th); col.push(c.r, c.g, c.b); }
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * (segs + 1) + j, b = a + segs + 1;
    if (y1 > y0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (color) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // weld the seam normals of closed rings
  const n = geo.attributes.normal;
  for (let i = 0; i <= rings; i++) if (closedRow[i]) {
    const a = i * (segs + 1), b = a + segs;
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
  }
  return geo;
}

function hex(THREE, c) { return new THREE.Color(c); }
function mesh(THREE, geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m;
}
function ellipsoid(THREE, rx, ry, rz, mat, parent, x, y, z, ws = 24, hs = 16) {
  const m = mesh(THREE, new THREE.SphereGeometry(1, ws, hs), mat, parent, x, y, z); m.scale.set(rx, ry, rz); return m;
}

// ---------- the person ----------
const DEFAULTS = {
  sex: 'f', build: 0.3, height: 1, skin: '#e9b892',
  hair: { style: 'bob', color: '#3a2a22' },
  top: { type: 'blouse', color: '#f2f0ea' },     // blouse | sleeveless | shirt | tee
  outer: null,                                   // { type: 'blazer' | 'cardigan', color, lapel }
  bottom: { type: 'trousers', color: '#3a3d44' },  // trousers | skirt
  shoes: '#3b302c',
  glasses: null,                                 // { shape: 'round' | 'rect', color }
  necklace: null,                                // { type: 'pearls' | 'chain', color }
  earrings: null,                                // colour string
  face: { expression: 'neutral', blush: false, lips: null, brows: null, look: 0 },
  pose: { raiseHand: null, turn: 0 },            // raiseHand: 'left' | 'right'
};

export function makePerson(THREE, spec = {}) {
  const S = Object.assign({}, DEFAULTS, spec);
  S.face = Object.assign({}, DEFAULTS.face, spec.face || {});
  S.pose = Object.assign({}, DEFAULTS.pose, spec.pose || {});
  S.hair = Object.assign({}, DEFAULTS.hair, spec.hair || {});
  const male = S.sex === 'm', b = Math.max(0, Math.min(1, S.build));

  const root = new THREE.Group(); root.name = 'flatPerson';
  const body = new THREE.Group(); root.add(body);                    // turns with pose.turn
  const hips = new THREE.Group(); body.add(hips);
  const upper = new THREE.Group(); upper.position.y = 1.0; body.add(upper); // pivot at the waist
  const U = (g) => { g.position.y -= 1.0; upper.add(g); return g; };      // place in body coords inside upper

  const skin = toonMat(THREE, S.skin);
  const skinShade = hex(THREE, S.skin).multiplyScalar(0.92).getStyle();

  // --- torso profile (half width by height) ---
  const T = male
    ? [[0.78, 0.0], [0.80, 0.115], [0.86, 0.150 + 0.02 * b], [0.95, 0.158 + 0.03 * b], [1.05, 0.150 + 0.05 * b], [1.18, 0.170 + 0.04 * b],
       [1.30, 0.192 + 0.02 * b], [1.37, 0.196 + 0.015 * b], [1.415, 0.165], [1.445, 0.105], [1.47, 0.05], [1.49, 0.0]]
    : [[0.78, 0.0], [0.80, 0.12], [0.86, 0.165 + 0.035 * b], [0.94, 0.172 + 0.045 * b], [1.04, 0.132 + 0.055 * b], [1.17, 0.152 + 0.04 * b],
       [1.28, 0.170 + 0.025 * b], [1.35, 0.176 + 0.015 * b], [1.395, 0.15], [1.43, 0.095], [1.455, 0.045], [1.475, 0.0]];
  const tr = profile(THREE, T);
  const depth = 0.64 + 0.06 * b;
  const chest = male ? 0.012 : 0.026 + 0.012 * b;
  const torsoShape = (off) => (y) => ({ r: tr(y) + off, sx: 1, sz: depth + off * 0.6, cz: chest * Math.exp(-((y - 1.22) ** 2) / 0.008) });
  U(mesh(THREE, ringShell(THREE, { y0: 0.78, y1: 1.49, rings: 56, segs: 48, shape: torsoShape(0) }), skin));

  const shoulderX = (male ? 0.178 : 0.158) + 0.012 * b, shoulderY = male ? 1.36 : 1.34;

  // --- neck and head ---
  const neckR = male ? 0.053 : 0.047;
  U(mesh(THREE, new THREE.CylinderGeometry(neckR, neckR * 1.1, 0.16, 20), skin, null, 0, 1.47, -0.008));
  const head = new THREE.Group(); head.position.set(0, male ? 1.61 : 1.575, 0.01); U(head);
  const HR = male ? { x: 0.096, y: 0.124, z: 0.107 } : { x: 0.092, y: 0.12, z: 0.103 };
  const jaw = (x, y) => x * (y < 0 ? 1 - 0.13 * Math.min(1, -y / HR.y) ** 1.4 : 1);
  {
    const g = new THREE.SphereGeometry(1, 40, 30), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) * HR.y; p.setXYZ(i, jaw(p.getX(i) * HR.x, y), y, p.getZ(i) * HR.z * (y < 0 ? 1 - 0.08 * (-y / HR.y) : 1));
    }
    g.computeVertexNormals(); mesh(THREE, g, skin, head);
    for (const s of [-1, 1]) ellipsoid(THREE, 0.014, 0.025, 0.012, skin, head, s * HR.x * 0.98, -0.005, -0.006);
  }
  // point on the head surface: yaw from the front (+ is the person's left), pitch up
  const surf = (yaw, pitch, lift = 0.0012) => {
    const cy = Math.cos(pitch);
    let x = Math.sin(yaw) * cy * HR.x, y = Math.sin(pitch) * HR.y, z = Math.cos(yaw) * cy * HR.z;
    x = jaw(x, y); z *= (y < 0 ? 1 - 0.08 * (-y / HR.y) : 1);
    const n = new THREE.Vector3(x / HR.x ** 2, y / HR.y ** 2, z / HR.z ** 2).normalize();
    return { p: new THREE.Vector3(x, y, z).addScaledVector(n, lift), n };
  };
  const place = (m, yaw, pitch, lift, roll = 0) => {
    const { p, n } = surf(yaw, pitch, lift);
    m.position.copy(p); m.lookAt(p.clone().add(n)); m.rotateZ(roll); head.add(m); return m;
  };
  const FACE = buildFace(THREE, S, head, place, surf, skinShade, male);
  buildHair(THREE, S, head, HR, male);
  if (S.glasses) buildGlasses(THREE, S.glasses, head, surf, HR);
  if (S.earrings) for (const s of [-1, 1]) ellipsoid(THREE, 0.007, 0.007, 0.007, toonMat(THREE, S.earrings), head, s * HR.x * 1.0, -0.035, 0.0);

  // --- clothes on the torso ---
  const top = S.top || { type: 'tee', color: '#ffffff' };
  const topMat = toonMat(THREE, top.color, { side: THREE.DoubleSide });
  const neckGap = top.type === 'shirt'
    ? (y) => (y > 1.37 ? 0.14 + (y - 1.37) * 5 : 0)
    : top.type === 'sleeveless'
      ? (y) => (y > 1.29 ? (y - 1.29) * 4.6 : 0)
      : (y) => (y > 1.415 ? (y - 1.415) * 7 : 0);
  const tucked = top.type === 'shirt' || (S.bottom && S.bottom.type === 'skirt');
  const topY0 = tucked ? 1.008 : 0.9;
  const topTop = male ? 1.47 : 1.452;
  U(mesh(THREE, ringShell(THREE, { y0: topY0, y1: topTop, rings: 56, segs: 56, shape: torsoShape(tucked ? 0.005 : 0.011), gap: neckGap }), topMat));
  if (top.type === 'shirt') { // open collar points
    const cm = toonMat(THREE, top.color, { side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, s * 0.06, 0.012, -0.02, s * 0.03, -0.075, 0.01], 3));
      g.computeVertexNormals();
      const m = mesh(THREE, g, cm, null, s * 0.035, 1.46, tr(1.42) * depth + 0.02); m.rotation.x = -0.35; U(m);
    }
  }

  // bottom garment
  const bot = S.bottom || { type: 'trousers', color: '#333' };
  const botMat = toonMat(THREE, bot.color, { side: THREE.DoubleSide });
  if (bot.type === 'skirt') {
    const wr = tr(1.04);
    const hw = tr(0.94);
    const sk = profile(THREE, [[0.50, hw + 0.05], [0.70, hw + 0.034], [0.86, hw + 0.02], [0.96, hw + 0.014], [1.06, wr + 0.006]]);
    hips.add(mesh(THREE, ringShell(THREE, { y0: 0.5, y1: 1.06, rings: 30, segs: 48, shape: (y) => ({ r: Math.max(sk(y), tr(Math.max(y, 0.86)) + 0.014), sz: depth + 0.03 * (1.06 - y) }) }), botMat));
  } else {
    hips.add(mesh(THREE, ringShell(THREE, { y0: 0.79, y1: tucked ? 1.03 : 0.99, rings: 24, segs: 48, shape: torsoShape(tucked ? 0.008 : 0.004) }), botMat));
    if (tucked) hips.add(mesh(THREE, ringShell(THREE, { y0: 1.0, y1: 1.03, rings: 2, segs: 48, shape: torsoShape(0.011) }), toonMat(THREE, darken(THREE, bot.color, 0.7))));
  }

  // outer layer: open blazer or cardigan with lapels as a vertex-colour band
  if (S.outer) {
    const o = S.outer, blazer = o.type === 'blazer';
    const base = hex(THREE, o.color), lap = hex(THREE, o.lapel || base.clone().multiplyScalar(0.82).getStyle());
    const gap = blazer
      ? (y) => y > 1.22 ? 0.34 + (y - 1.22) * 1.9 : (y > 1.04 ? 0.26 + (1.22 - y) * 0.2 : 0.30 + (1.04 - y) * 1.6)
      : (y) => 0.42 + Math.max(0, y - 1.25) * 2.2 + Math.max(0, 1.0 - y) * 1.4;
    const y0 = blazer ? 0.84 : 0.80;
    const colorFn = (y, th) => {
      const g = gap(y), d = Math.min(th - g, TAU - g - th);                   // angle from the front edge
      const band = blazer ? (y > 1.13 ? 0.12 + (y - 1.13) * 0.55 : 0) : 0.10;
      return d < band ? lap : base;
    };
    const shell = mesh(THREE, ringShell(THREE, { y0, y1: topTop + 0.012, rings: 60, segs: 64, shape: torsoShape(blazer ? 0.02 : 0.016), gap, color: colorFn }),
      toonMat(THREE, '#ffffff', { side: THREE.DoubleSide, vertexColors: true }));
    U(shell);
  }

  // jewellery
  if (S.necklace) {
    const nm = toonMat(THREE, S.necklace.color || '#f6f2ea');
    const pearls = S.necklace.type !== 'chain', count = pearls ? 30 : 60, pr = pearls ? 0.0105 : 0.0035;
    const g = new THREE.SphereGeometry(pr, 12, 8);
    for (let i = 0; i < count; i++) {
      const th = TAU * i / count, f = (Math.cos(th) + 1) / 2;           // 1 at the front
      const y = 1.445 - f * (pearls ? 0.12 : 0.09);
      const r = Math.max(tr(y) * 1.0, 0.06) + 0.008 + pr;
      const rr = Math.min(r, 0.06 + f * 0.05 + 0.02);
      mesh(THREE, g, nm, upper, Math.sin(th) * rr, y - 1.0, Math.cos(th) * Math.max(rr * depth, tr(y) * depth + 0.006 + pr) + (y > 1.38 ? 0 : 0.006));
    }
  }

  // --- arms ---
  const arms = {};
  const outerMat = S.outer ? toonMat(THREE, S.outer.color, { side: THREE.DoubleSide }) : null;
  const sleeveMat = outerMat || (top.type === 'sleeveless' ? null : topMat);
  const sleeveLen = outerMat ? 'long' : (top.sleeves || (top.type === 'tee' ? 'short' : top.type === 'sleeveless' ? 'none' : 'long'));
  for (const side of ['left', 'right']) {
    const s = side === 'left' ? 1 : -1;
    const sh = new THREE.Group(); sh.position.set(s * shoulderX, shoulderY - 1.0, -0.005); upper.add(sh);
    const ru = (male ? 0.046 : 0.041) + 0.006 * b, rf = ru * 0.82, Lu = male ? 0.30 : 0.285, Lf = male ? 0.27 : 0.255;
    mesh(THREE, new THREE.CapsuleGeometry(ru, Lu, 8, 18), skin, sh, 0, -Lu / 2, 0);
    const el = new THREE.Group(); el.rotation.order = 'YXZ'; el.position.y = -Lu; sh.add(el);
    mesh(THREE, new THREE.CapsuleGeometry(rf, Lf, 8, 18), skin, el, 0, -Lf / 2, 0);
    const hand = new THREE.Group(); hand.position.y = -Lf - 0.004; el.add(hand);
    const raised = S.pose.raiseHand === side;
    const H = buildHand(THREE, skin, s, male ? 1.1 : 1, raised ? 0.08 : 0.42); hand.add(H.group);
    if (sleeveMat && sleeveLen !== 'none') {
      const o = outerMat ? 0.016 : 0.008;
      ellipsoid(THREE, ru + o, ru + o, ru + o, sleeveMat, sh, 0, -0.004, 0);
      const upLen = sleeveLen === 'short' ? Lu * 0.45 : Lu;
      mesh(THREE, new THREE.CylinderGeometry(ru + o, ru + o + (sleeveLen === 'short' ? 0.012 : 0.002), upLen, 20, 1, true), sleeveMat, sh, 0, -upLen / 2, 0);
      if (sleeveLen === 'long') {
        ellipsoid(THREE, ru + o * 0.9, ru + o * 0.9, ru + o * 0.9, sleeveMat, el, 0, 0, 0);
        mesh(THREE, new THREE.CylinderGeometry(rf + o + 0.004, rf + o + 0.008, Lf * 0.96, 20, 1, true), sleeveMat, el, 0, -Lf * 0.48, 0);
        if (outerMat && top.type !== 'sleeveless' && top.sleeves !== 'short') // shirt cuff peeking out
          mesh(THREE, new THREE.CylinderGeometry(rf + 0.007, rf + 0.007, 0.03, 18, 1, true), topMat, el, 0, -Lf * 0.96 - 0.004, 0);
      }
    } else if (top.type === 'sleeveless') {
      // a soft cap of the top fabric over the shoulder joint
      const cap = ellipsoid(THREE, ru + 0.004, ru * 0.5, ru + 0.008, topMat, sh, -s * 0.012, ru * 0.5, 0);
      cap.rotation.z = s * 0.3;
    }
    // relaxed rest: arms down, a little out, elbows slightly bent
    const rest = { sx: bot.type === 'skirt' ? 0.1 : 0.06, sz: s * (bot.type === 'skirt' ? 0.2 : 0.07), ex: -0.22, ey: 0, hx: 0.08, hy: -s * (Math.PI / 2 + 0.15), hz: 0 };
    arms[side] = { sh, el, hand, rest, s, fingers: H.fingers, raised, shY: sh.position.y };
  }
  const raise = S.pose.raiseHand;
  if (raise && arms[raise]) {
    const a = arms[raise];
    // upper arm down and a little forward, forearm up across the chest, palm out
    Object.assign(a.rest, { sx: -0.42, sz: -a.s * 0.04, ex: -1.9, ey: -a.s * 0.35, hx: 0.25, hy: -a.s * 0.6, hz: 0 });
  }

  // --- legs ---
  const hipX = male ? 0.088 : 0.092;
  const legP = profile(THREE, male
    ? [[-0.80, 0.036], [-0.70, 0.044], [-0.55, 0.054], [-0.42, 0.052], [-0.30, 0.064], [-0.12, 0.08], [0.02, 0.086]]
    : [[-0.80, 0.032], [-0.70, 0.04], [-0.55, 0.052], [-0.42, 0.047], [-0.30, 0.06], [-0.12, 0.078 + 0.01 * b], [0.02, 0.086 + 0.012 * b]]);
  const pantP = (y) => Math.max(legP(y) + 0.012, male ? 0.064 : 0.058);
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * hipX, 0.86, 0); hips.add(leg);
    leg.add(mesh(THREE, ringShell(THREE, { y0: -0.80, y1: 0.03, rings: 30, segs: 24, shape: (y) => ({ r: legP(y), sz: 0.95 }) }), skin));
    if (bot.type !== 'skirt') leg.add(mesh(THREE, ringShell(THREE, { y0: -0.76, y1: 0.06, rings: 30, segs: 28, shape: (y) => ({ r: pantP(y), sz: 0.95 }) }), botMat));
    const shoe = ellipsoid(THREE, male ? 0.05 : 0.044, 0.038, male ? 0.125 : 0.11, toonMat(THREE, S.shoes), hips, s * (hipX + 0.004), 0.036, 0.035);
    shoe.rotation.y = s * 0.08;
    const sole = mesh(THREE, new THREE.CylinderGeometry(1, 1, 0.012, 20), toonMat(THREE, darken(THREE, S.shoes, 0.8)), hips, s * (hipX + 0.004), 0.006, 0.035);
    sole.scale.set(male ? 0.048 : 0.042, 1, male ? 0.118 : 0.104); sole.rotation.y = s * 0.08;
  }

  // --- pose and idle animation ---
  body.rotation.y = S.pose.turn || 0;
  root.scale.setScalar(S.height || 1);
  const phase = (spec.seed ?? Math.random() * 10);
  const A = Object.assign({ blink: true, listen: true }, spec.anim || {});
  const qP = new THREE.Quaternion(), qD = new THREE.Quaternion(), eD = new THREE.Euler(0, 0, 0, 'YXZ');
  function applyArms(t, g) {
    for (const k in arms) {
      const a = arms[k], r = a.rest, w = Math.sin(t * 1.1 + phase + (k === 'left' ? 0 : 1.3)) * 0.02;
      const shrug = g.shrug || 0;
      a.sh.position.y = a.shY + shrug * 0.03;
      a.sh.rotation.set(r.sx + w - shrug * 0.1, 0, r.sz + w * 0.5 * a.s + shrug * a.s * 0.12);
      a.el.rotation.set(r.ex - Math.abs(w) * 0.5 - shrug * 0.55 + (a.raised ? g.talkE : 0), r.ey + (a.raised ? g.talkY : 0), 0);
      if (a.raised) {
        // keep the raised hand open, fingers up, palm out, whatever the arm does
        qP.copy(upper.quaternion).multiply(a.sh.quaternion).multiply(a.el.quaternion).invert();
        eD.set(-0.12 + g.talkW * 0.6, -a.s * 0.25 + g.talkW * 0.4, Math.PI - a.s * 0.12 + g.talkW);
        a.hand.quaternion.copy(qP.multiply(qD.setFromEuler(eD)));
      } else {
        a.hand.rotation.set(r.hx + shrug * 0.4, r.hy + shrug * a.s * 0.9, r.hz);
      }
    }
  }
  const eyes = FACE.eyes;
  function update(t) {
    const br = Math.sin(t * 1.6 + phase);
    upper.scale.set(1 + br * 0.006, 1 + br * 0.004, 1 + br * 0.01);
    // weight shift: hips drift a little side to side, the upper body leans back over them
    const ws = Math.sin(t * 0.42 + phase) * 0.7 + Math.sin(t * 0.17 + phase * 2) * 0.3;
    body.position.x = ws * 0.008; hips.rotation.z = ws * 0.008;
    upper.rotation.z = -ws * 0.014 + Math.sin(t * 0.5 + phase) * 0.006;
    upper.rotation.y = Math.sin(t * 0.21 + phase) * 0.03;
    // gestures
    const g = { shrug: 0, talkE: 0, talkY: 0, talkW: 0 };
    if (A.shrug) g.shrug = pulse(t, A.shrug.period || 9, phase, 1.5);
    if (A.talk) {
      const env = 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.45 + phase));
      g.talkE = env * (Math.sin(t * 2.6) * 0.1 + Math.sin(t * 4.1 + 1) * 0.04);
      g.talkY = env * Math.sin(t * 1.7 + 0.5) * 0.08;
      g.talkW = env * Math.sin(t * 3.2 + 2) * 0.12;
    }
    // head: slow listening turns, small nods, an occasional glance
    let hy = (S.face.look || 0), hx = -0.02, hz = Math.sin(t * 0.45 + phase) * 0.02;
    if (A.listen) { hy += Math.sin(t * 0.23 + phase) * 0.09 + Math.sin(t * 0.61 + phase * 3) * 0.03; hx += Math.sin(t * 0.7 + phase) * 0.02; }
    hx += pulse(t, A.nodPeriod || 5.5, phase * 1.7, 0.9) * 0.13;
    if (A.glance) { const gl = pulse(t, A.glance.period || 11, phase + 3, 2.4, 0.25); hy += gl * A.glance.yaw; hx += gl * A.glance.pitch; }
    if (g.shrug) { hz += g.shrug * 0.08; hx -= g.shrug * 0.05; }
    head.rotation.set(hx, hy, hz);
    // blinks: a quick squash every few seconds (a double blink now and then)
    if (A.blink && eyes.length) {
      const per = 3.7 + (phase % 1.3), u = (t + phase * 2.3) % (per * 2);
      const bl = Math.max(blinkAt(u, 0.0), blinkAt(u, per), blinkAt(u, per + 0.32));
      for (const e of eyes) e.scale.y = e.userData.sy * (1 - 0.9 * bl);
    }
    applyArms(t, g);
  }
  update(0);
  const fingers = Object.values(arms).reduce((n, a) => n + a.fingers, 0);
  return { group: root, update, spec: S, head, arms, fingers, height: (male ? 1.78 : 1.73) * (S.height || 1) };
}

// smooth 0..1..0 bump of length dur at the start of every period (ease sets the in/out share for holds)
function pulse(t, period, off, dur, hold = 0) {
  const u = ((t + off) % period + period) % period;
  if (u > dur) return 0;
  const x = u / dur;
  if (hold > 0) { const e = hold; if (x < e) return smooth(x / e); if (x > 1 - e) return smooth((1 - x) / e); return 1; }
  return Math.sin(Math.PI * x) ** 2;
}
function smooth(x) { return x * x * (3 - 2 * x); }
function blinkAt(u, at) { const d = u - at; return d >= 0 && d < 0.16 ? Math.sin(Math.PI * d / 0.16) : 0; }

// ---------- hands ----------
// A stylised hand: a soft palm, four two-part fingers and a two-part thumb, all capsules.
// Built with the fingers down (-Y), the palm facing +Z and the thumb on the +X side for s = 1 (mirrored for s = -1).
export function buildHand(THREE, mat, s = 1, k = 1, curl = 0.4) {
  const group = new THREE.Group(); let fingers = 0;
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat);
  palm.scale.set(0.031 * k, 0.04 * k, 0.0135 * k); palm.position.set(0, -0.038 * k, 0); group.add(palm);
  const wrist = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat);
  wrist.scale.set(0.024 * k, 0.02 * k, 0.014 * k); wrist.position.y = -0.006 * k; group.add(wrist);
  const seg = (r, L) => { const g = new THREE.CapsuleGeometry(r, L, 4, 10); g.translate(0, -L / 2, 0); return g; };
  const F = [[0.021, 0.041, -0.068], [0.007, 0.046, -0.072], [-0.007, 0.043, -0.07], [-0.02, 0.034, -0.064]];
  F.forEach(([x, len, y], i) => {
    const base = new THREE.Group(); base.position.set(s * x * k, y * k, 0.002); group.add(base);
    base.rotation.set(-curl * (0.8 + i * 0.12), 0, s * (i - 1.5) * -0.035);
    const r = (i === 3 ? 0.0066 : 0.0074) * k, L1 = len * 0.52 * k, L2 = len * 0.4 * k;
    base.add(new THREE.Mesh(seg(r, L1), mat));
    const tip = new THREE.Group(); tip.position.y = -L1; tip.rotation.x = -curl * 1.1; base.add(tip);
    tip.add(new THREE.Mesh(seg(r * 0.95, L2), mat)); fingers++;
  });
  const th = new THREE.Group(); th.position.set(s * 0.026 * k, -0.02 * k, 0.006 * k); group.add(th);
  th.rotation.set(-0.3 - curl * 0.6, s * -0.25, s * (0.14 + 0.45 * curl));
  const r = 0.0082 * k; th.add(new THREE.Mesh(seg(r, 0.022 * k), mat));
  const tt = new THREE.Group(); tt.position.y = -0.022 * k; tt.rotation.set(-curl * 0.5, 0, -s * 0.25); th.add(tt);
  tt.add(new THREE.Mesh(seg(r * 0.95, 0.02 * k), mat)); fingers++;
  return { group, fingers };
}

// ---------- face ----------
function buildFace(THREE, S, head, place, surf, skinShade, male) {
  const F = S.face, ink = F.ink || '#2a201d';
  const inkM = flatMat(THREE, ink), browM = flatMat(THREE, F.brows || darken(THREE, S.hair.color, 0.75));
  const ex = F.expression;
  const eyeYaw = male ? 0.34 : 0.33, eyeP = 0.02, eyes = [];
  for (const s of [-1, 1]) {
    if (ex === 'wince' || ex === 'closed') {
      // closed eyes: little arcs, squeezed for a wince
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 6, 16, Math.PI * 0.85), inkM);
      place(arc, s * eyeYaw, eyeP - 0.03, 0.0015, ex === 'wince' ? Math.PI * 1.075 + s * 0.15 : Math.PI * 1.075);
      arc.scale.z = 0.3;
    } else {
      const e = new THREE.Mesh(new THREE.CircleGeometry(1, 20), inkM);
      place(e, s * eyeYaw, eyeP, 0.0012); e.scale.set(0.0078, 0.0105, 1); e.userData.sy = 0.0105; eyes.push(e);
      if (F.lashes) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.0022), inkM); place(l, s * (eyeYaw + 0.09), eyeP + 0.05, 0.0014, s * 0.5); }
    }
    // brows
    const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.0026, 0.026, 3, 8), browM);
    const tilt = { wince: s * -0.55, worried: s * -0.35, concerned: s * -0.2, smile: s * 0.12, neutral: s * 0.05, closed: 0 }[ex] ?? 0;
    place(br, s * (eyeYaw + 0.02), eyeP + (ex === 'wince' ? 0.33 : 0.3), 0.0016, Math.PI / 2 + tilt);
    br.scale.z = 0.35;
    if (F.blush) { const bl = new THREE.Mesh(new THREE.CircleGeometry(0.016, 20), flatMat(THREE, F.blushColor || '#e98a7a', 0.38)); place(bl, s * 0.52, -0.22, 0.0016); bl.scale.y = 0.65; }
  }
  // nose: a soft skin-shade bump
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), toonMat(THREE, skinShade));
  const np = surf(0, -0.24, 0); nose.position.copy(np.p).add(new THREE.Vector3(0, 0.002, -0.004)); nose.scale.set(0.0085, 0.017, 0.011); nose.rotation.x = 0.35; head.add(nose);
  // mouth
  if (F.lips) {
    const lm = flatMat(THREE, F.lips);
    const up = new THREE.Mesh(new THREE.CircleGeometry(1, 20, 0, Math.PI), lm); place(up, 0, -0.43, 0.0014); up.scale.set(0.017, 0.006, 1);
    const lo = new THREE.Mesh(new THREE.CircleGeometry(1, 20, Math.PI, Math.PI), lm); place(lo, 0, -0.43, 0.0014); lo.scale.set(0.016, 0.009, 1);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.0018), flatMat(THREE, darken(THREE, F.lips, 0.6))); place(line, 0, -0.43, 0.0018);
  } else {
    // a short curved stroke: up for a smile, a small flat frown for a wince
    const smile = ex === 'smile', arcA = smile ? Math.PI * 0.7 : Math.PI * 0.4;
    const m = new THREE.Mesh(new THREE.TorusGeometry(smile ? 0.016 : 0.03, 0.0022, 6, 20, arcA), inkM);
    place(m, 0, -0.45, 0.0015, smile ? Math.PI * 1.5 - arcA / 2 : Math.PI * 0.5 - arcA / 2);
    m.scale.set(1, smile ? 0.7 : 0.3, 0.3); if (!smile) m.position.y -= 0.0;
  }
  return { eyes };
}

function darken(THREE, c, k) { return new THREE.Color(c).multiplyScalar(k).getStyle(); }

// ---------- hair ----------
function buildHair(THREE, S, head, HR, male) {
  const H = S.hair, col = H.color, m = toonMat(THREE, col, { side: THREE.DoubleSide });
  const style = H.style;
  if (style === 'none' || style === 'bald') return;
  if (style === 'curly') {
    // a short curly cap: a base shell plus a bumpy layer of small curls
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20, 0, TAU, 0, Math.PI * 0.56), toonMat(THREE, darken(THREE, col, 0.82)));
    cap.scale.set(HR.x * 1.06, HR.y * 1.02, HR.z * 1.06); cap.rotation.x = -0.6; cap.position.set(0, 0.006, -0.004); head.add(cap);
    const light = toonMat(THREE, H.color2 || new THREE.Color(col).lerp(new THREE.Color('#ffffff'), 0.3).getStyle());
    const dark = toonMat(THREE, col);
    const g = new THREE.SphereGeometry(1, 12, 9);
    const N = 150, ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 1.25, rr = Math.sqrt(Math.max(0, 1 - y * y)), th = ga * i;
      const v = new THREE.Vector3(Math.sin(th) * rr, y, Math.cos(th) * rr);
      v.applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.32);
      if (v.z > 0.45 && v.y < 0.62) continue;                 // keep the forehead clear
      if (v.y < -0.18 || (v.z > 0.2 && v.y < 0.25)) continue;  // and the ears and face
      const k = 0.022 + 0.008 * ((i * 7) % 5) / 4;
      const c = new THREE.Mesh(g, i % 3 ? dark : light);
      c.position.set(v.x * HR.x * 1.08, v.y * HR.y * 1.04 + 0.006, v.z * HR.z * 1.08 - 0.004);
      c.scale.setScalar(k); head.add(c);
    }
    return;
  }
  if (style === 'swept' || style === 'short') {
    // short hair: a close shell open at the face and ears, a soft lift on top swept to one side
    const sp = profile(THREE, [[-0.42, 0.98], [-0.1, 1.06], [0.3, 1.06], [0.6, 0.95], [0.85, 0.72], [1.05, 0.4], [1.17, 0.0]]);
    const gapS = (yN) => yN > 0.72 ? 0 : yN > 0.55 ? (0.72 - yN) / 0.17 * 1.25 : yN > 0.12 ? 1.25 : 1.25 + Math.min(1, (0.12 - yN) / 0.2) * 0.6;
    const cap = new THREE.Mesh(ringShell(THREE, { y0: -0.42 * HR.y, y1: 1.17 * HR.y, rings: 40, segs: 64,
      shape: (y) => ({ r: sp(y / HR.y) * HR.x, sz: HR.z / HR.x * 1.02, cz: -0.004 }), gap: (y) => gapS(y / HR.y) }), m);
    head.add(cap);
    const sweep = H.sweep ?? 1;
    const q = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), m);
    q.scale.set(HR.x * 0.86, 0.04, 0.075); q.position.set(sweep * 0.012, HR.y * 0.9, HR.z * 0.35); q.rotation.set(0.35, 0, sweep * 0.14); head.add(q);
    const q2 = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), m);
    q2.scale.set(0.05, 0.024, 0.04); q2.position.set(-sweep * 0.03, HR.y * 0.74, HR.z * 0.7); q2.rotation.set(0.9, 0, -sweep * 0.45); head.add(q2);
    for (const s of [-1, 1]) {
      const sb = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.03, 4, 8), m);
      sb.position.set(s * HR.x * 0.96, 0.005, 0.02); sb.scale.z = 0.6; head.add(sb);
    }
    return;
  }
  // bob and long: a shell around the head, open at the face
  const long = style === 'long';
  const bottomY = long ? -2.6 : (H.length ?? -0.62);
  const prof = profile(THREE, long
    ? [[bottomY, 1.45], [-1.6, 1.32], [-0.8, 1.22], [-0.3, 1.18], [0.1, 1.17], [0.5, 1.1], [0.85, 0.86], [1.05, 0.45], [1.13, 0.0]]
    : [[bottomY, 1.30], [bottomY + 0.12, 1.25], [-0.3, 1.19], [0.1, 1.17], [0.5, 1.1], [0.85, 0.86], [1.05, 0.45], [1.13, 0.0]]);
  const face = (yN) => {
    if (yN > 0.42) return 0;
    const g = Math.min(1, (0.42 - yN) / 0.2) * 1.0;
    return long && yN < -0.55 ? g + Math.min(1, (-0.55 - yN) / 0.3) * 0.75 : g;
  };
  const geo = ringShell(THREE, {
    y0: bottomY * HR.y, y1: 1.13 * HR.y, rings: 56, segs: 64,
    shape: (y) => ({ r: prof(y / HR.y) * HR.x, sz: HR.z / HR.x * 1.02, cz: -0.006 - (long ? Math.max(0, -y / HR.y - 0.8) * 0.02 : 0) }),
    gap: (y) => face(y / HR.y),
  });
  const shell = new THREE.Mesh(geo, m); shell.position.y = 0.004; head.add(shell);
  // side fringe: a soft sweep across the forehead
  const fr = H.fringe ?? 1;
  const f1 = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), m);
  f1.scale.set(HR.x * 0.82, 0.03, 0.05); f1.position.set(fr * 0.024, HR.y * 0.58, HR.z * 0.66); f1.rotation.set(0.55, fr * 0.12, fr * 0.42); head.add(f1);
  const f2 = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), m);
  f2.scale.set(0.05, 0.034, 0.04); f2.position.set(fr * 0.058, HR.y * 0.35, HR.z * 0.62); f2.rotation.set(0.3, 0, fr * 0.9); head.add(f2);
}

// ---------- glasses ----------
function buildGlasses(THREE, G, head, surf, HR) {
  const m = flatMat(THREE, G.color || '#2a2526');
  const tm = toonMat(THREE, G.color || '#2a2526');
  const yaw = 0.34, p = 0.02;
  const zFront = HR.z * 1.02 + 0.006;
  const ey = Math.sin(p) * HR.y;
  let halfW = 0.024;
  for (const s of [-1, 1]) {
    const cx = s * Math.sin(yaw) * HR.x * 1.02;
    let frame;
    if (G.shape === 'rect') {
      const w = 0.054, h = 0.034, r = 0.008, t = 0.0042; halfW = w / 2;
      const shape = roundRect(THREE, w, h, r), hole = roundRect(THREE, w - 2 * t, h - 2 * t, r * 0.6);
      shape.holes.push(hole);
      frame = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.003, bevelEnabled: false, curveSegments: 6 }), tm);
      frame.position.set(cx, ey + 0.002, zFront - 0.007);
      // a hint of tint on the upper rim
    } else {
      const R = 0.022; halfW = R;
      frame = new THREE.Mesh(new THREE.TorusGeometry(R, 0.0018, 8, 36), tm);
      frame.position.set(cx, ey, zFront - 0.004);
    }
    frame.rotation.y = s * 0.12;
    head.add(frame);
    // temple arm back to the ear
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.0025, HR.z * 0.8), tm);
    arm.position.set(s * (HR.x * 1.0), ey + 0.004, HR.z * 0.12); arm.rotation.y = s * 0.12; head.add(arm);
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(s * (HR.x * 1.0) - (cx + s * halfW)) + 0.004, 0.0025, 0.0025), tm);
    hinge.position.set((s * (HR.x * 1.0) + cx + s * halfW) / 2, ey + 0.004, zFront - 0.012); hinge.rotation.y = s * 0.35; head.add(hinge);
  }
  // bridge
  const cx = Math.sin(yaw) * HR.x * 1.02;
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(Math.max(0.006, cx - halfW), 0.0017, 6, 12, Math.PI), tm);
  bridge.position.set(0, ey + 0.003, zFront - 0.003); head.add(bridge);
}

function roundRect(THREE, w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// ---------- the three people from the reference picture ----------
export const REFERENCE_PEOPLE = {
  grace: {
    name: 'Grace', sex: 'f', build: 0.55, height: 0.97, seed: 1, skin: '#80523f',
    hair: { style: 'curly', color: '#868c92', color2: '#b9bec2' },
    top: { type: 'blouse', color: '#dcb8ea' },
    outer: { type: 'cardigan', color: '#7d4ba0', lapel: '#6c3d8e' },
    bottom: { type: 'trousers', color: '#4b3d5e' }, shoes: '#3a2f3a',
    necklace: { type: 'pearls', color: '#f7f3ec' }, earrings: '#f7f3ec',
    face: { expression: 'neutral', lips: '#8a3540', brows: '#3a2c2a', look: 0.25 },
    pose: { turn: 0.28 },
    anim: { glance: { yaw: 0.5, pitch: 0.22, period: 10 }, nodPeriod: 6.5 }, // nods, glances at the cup
  },
  theo: {
    name: 'Theo', sex: 'm', build: 0.35, height: 1.0, seed: 2, skin: '#f1cdb5',
    hair: { style: 'swept', color: '#2c2624', sweep: 1 },
    top: { type: 'shirt', color: '#f5f4f0' },
    outer: { type: 'blazer', color: '#3f6a3b', lapel: '#2f532f' },
    bottom: { type: 'trousers', color: '#363a40' }, shoes: '#2e2724',
    glasses: { shape: 'round', color: '#4a3e38' },
    face: { expression: 'wince', blush: true, blushColor: '#e7a08e' },
    pose: { turn: 0 },
    anim: { shrug: { period: 8 } },
  },
  mia: {
    name: 'Mia', sex: 'f', build: 0.25, height: 1.0, seed: 3, skin: '#f2c8a8',
    hair: { style: 'bob', color: '#e8c36a', fringe: -1 },
    top: { type: 'sleeveless', color: '#e25b4c' },
    bottom: { type: 'skirt', color: '#6d4a39' }, shoes: '#4a3328',
    glasses: { shape: 'rect', color: '#2b2526' },
    necklace: { type: 'chain', color: '#e2b23e' }, earrings: '#5aa7d6',
    face: { expression: 'concerned', lips: '#c84f58', brows: '#b98a3c', look: -0.2 },
    pose: { raiseHand: 'right', turn: -0.32 },
    anim: { talk: true },
  },
};
