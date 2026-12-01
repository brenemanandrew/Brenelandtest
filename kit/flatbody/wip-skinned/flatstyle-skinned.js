// Breneland flat style - stylised 3D people from simple smooth shapes.
// Plain code, no textures, no outside services. Pass in THREE so this file has no imports:
//   import * as THREE from 'three'; import { makePerson } from './flatstyle.js';
//   const p = makePerson(THREE, { sex: 'f', skin: '#7a5040', hair: { style: 'curly', color: '#9aa0a6' } });
//   scene.add(p.group); ... p.update(timeSeconds) every frame.
// Units are metres, Y is up, the person faces +Z and stands with the soles at y = 0.

export const FLAT_VERSION = 3;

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

// Toon material per colour (shared). opts: { side, vertexColors, opacity }
export function toonMat(THREE, color, opts = {}) {
  const c = cacheFor(THREE);
  const op = opts.opacity ?? 1;
  const key = color + '|' + (opts.side || 0) + '|' + (opts.vertexColors ? 1 : 0) + '|' + op;
  if (!c.toon.has(key)) {
    c.toon.set(key, new THREE.MeshToonMaterial({
      color: opts.vertexColors ? 0xffffff : color, gradientMap: toonRamp(THREE),
      side: opts.side || THREE.FrontSide, vertexColors: !!opts.vertexColors,
      transparent: op < 1, opacity: op, depthWrite: op >= 1,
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
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, side: THREE.DoubleSide,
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
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Ring-shell geometry: rings stacked along Y with an elliptical cross-section and an
// optional front opening. shape(y) -> { r, sx, sz, cz }, gap(y) -> half angle of the
// opening at the front (0 = closed), radial(y, theta) -> extra radius, color(y, theta) -> THREE.Color.
// This one generator makes torsos, tops, open jackets, skirts, trousers, legs and bob hair.
// the detail every surface is built at while a person builds (makePerson sets it from spec.detail; 1 outside a build)
let SHELL_DETAIL = 1;
export function ringShell(THREE, { y0, y1, rings = 48, segs = 48, shape, gap = null, radial = null, color = null }) {
  rings = Math.max(4, Math.round(rings * SHELL_DETAIL)); segs = Math.max(12, Math.round(segs * SHELL_DETAIL));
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
      const rr = r + (radial ? radial(y, th) : 0);
      pos.push(Math.sin(th) * rr * sx + cx, y, Math.cos(th) * rr * sz + cz);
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

// A grid patch mapped onto a surface: f(u, v) -> Vector3, u and v in 0..1.
function surfacePatch(THREE, nu, nv, f) {
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); pos.push(p.x, p.y, p.z); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function hex(THREE, c) { return new THREE.Color(c); }
function darken(THREE, c, k) { return new THREE.Color(c).multiplyScalar(k).getStyle(); }
function mesh(THREE, geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m;
}
function ellipsoid(THREE, rx, ry, rz, mat, parent, x, y, z, ws = 24, hs = 16) {
  const m = mesh(THREE, new THREE.SphereGeometry(1, ws, hs), mat, parent, x, y, z); m.scale.set(rx, ry, rz); return m;
}

// ---------- outlines: the game's dark ink as an inverted hull ----------
// Each mesh gets a child that shares its geometry (so it follows every animated surface), drawn back faces only and pushed
// out along the normals by a fixed number of screen pixels, whatever the distance. Face marks, tiny beads and curls,
// see-through glass and the glasses frames are left out.
const _outline = new WeakMap();
export function outlineMaterial(THREE) {
  if (!_outline.has(THREE)) _outline.set(THREE, new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uPx: { value: 1.6 }, uScale: { value: 0.002 }, uColor: { value: new THREE.Color('#1c1a2e') } },
    vertexShader: 'uniform float uPx; uniform float uScale; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); mv.xyz += n * uPx * uScale * max(0.05, -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.0); }',
  }));
  return _outline.get(THREE);
}
// px: line width in CSS pixels; fov (degrees) and height (CSS pixels) of the view turn pixels into world size per metre of depth
export function setOutlines(THREE, { visible, px, fov, height } = {}) {
  const m = outlineMaterial(THREE);
  if (visible != null) m.visible = visible;
  const sm = _skinMats.get(THREE); if (sm && visible != null) sm.outline.visible = visible;   // (the skinned outline shares the rest)
  if (px != null) m.uniforms.uPx.value = px;
  if (fov && height) m.uniforms.uScale.value = 2 * Math.tan(fov * Math.PI / 360) / height;
}
export function addOutlines(THREE, root) {
  const mat = outlineMaterial(THREE), todo = [];
  const walk = (o, skip) => {
    if (o.userData.noOutline) skip = true;
    if (o.isMesh && !skip && !o.userData.isOutline && !o.userData.outlined && !o.material.isMeshBasicMaterial && !o.material.transparent && !o.material.isShaderMaterial) todo.push(o);
    for (const c of o.children) if (!c.userData.isOutline) walk(c, skip);
  };
  walk(root, false);
  for (const o of todo) {
    const h = new THREE.Mesh(o.geometry, mat); h.userData.isOutline = true; h.raycast = () => {}; h.renderOrder = -1;
    o.add(h); o.userData.outlined = true;
  }
  return todo.length;
}

// ---------- merging: a slot's still pieces into one mesh per parent and kind of material (vertex colours) ----------
// A piece is still when nothing moves it after it is built: tubes and fitted cloth (rebuilt every frame), blinking marks,
// and the few props moved each frame are flagged userData.dynamic (or carry userData.sy) and kept as they are. Everything
// else under one parent (a head's marks, hair curls, a hat, beads, a shoe, a hand's pieces) becomes one mesh, so one draw
// call and one outline instead of tens.
const _mergeMats = new WeakMap();
function mergedMat(THREE, m) {
  if (!_mergeMats.has(THREE)) _mergeMats.set(THREE, new Map());
  const c = _mergeMats.get(THREE), basic = !!m.isMeshBasicMaterial, key = (basic ? 'b' : 't') + m.side;
  if (!c.has(key)) c.set(key, basic ? new THREE.MeshBasicMaterial({ vertexColors: true, side: m.side }) : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: m.gradientMap, side: m.side }));
  return c.get(key);
}
function mergeStatic(THREE, part) {
  const groups = new Map();
  for (const [, root] of part.objs) root.traverse((o) => {
    if (!o.isMesh || o.userData.dynamic || o.userData.sy !== undefined || o.userData.isOutline || !o.parent) return;
    const m = o.material; if (!m || Array.isArray(m) || m.transparent || m.map || !(m.isMeshToonMaterial || m.isMeshBasicMaterial) || m.vertexColors) return;
    if (o.children.some((c) => !c.userData.isOutline)) return;
    let no = false; for (let q = o; q; q = q.parent) if (q.userData.noOutline) { no = true; break; }
    const key = o.parent.uuid + '|' + (m.isMeshBasicMaterial ? 'b' : 't') + m.side + '|' + no + '|' + (o.userData.skin || '') + (o.userData.cloth || '') + (o.name || '');
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o);
  });
  const col = new THREE.Color();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const parent = list[0].parent; let n = 0;
    list[0].updateMatrix(); const inv = list[0].matrix.clone().invert(), rel = new THREE.Matrix4();   // keep the first piece's frame, so body-coordinate pieces keep their own coordinates
    const geos = list.map((o) => { o.updateMatrix(); const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); g.applyMatrix4(rel.multiplyMatrices(inv, o.matrix)); n += g.attributes.position.count; return [g, o]; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cols = new Float32Array(n * 3); let k = 0;
    for (const [g, o] of geos) {
      if (!g.attributes.normal) g.computeVertexNormals();
      pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3);
      col.copy(o.material.color).convertSRGBToLinear ? col.copy(o.material.color) : col.copy(o.material.color);
      for (let i = 0; i < g.attributes.position.count; i++) { cols[(k + i) * 3] = col.r; cols[(k + i) * 3 + 1] = col.g; cols[(k + i) * 3 + 2] = col.b; }
      k += g.attributes.position.count; g.dispose();
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeBoundingSphere();
    const mm = new THREE.Mesh(geo, mergedMat(THREE, list[0].material)); mm.name = list[0].name; mm.userData = Object.assign({}, list[0].userData, { merged: list.length, outlined: false });
    mm.castShadow = list[0].castShadow; mm.position.copy(list[0].position); mm.quaternion.copy(list[0].quaternion); mm.scale.copy(list[0].scale);
    for (const o of list) { parent.remove(o); o.geometry.dispose(); }
    parent.add(mm); part.objs.push([parent, mm]);
  }
}

// ---------- skinning: the whole person as one SkinnedMesh (plus one outline) on a fixed set of bones ----------
// spec.skinned. Built once per look in the rest pose; after that nothing is rebuilt per frame:
// - every rigid piece (head, face marks, hair, hats, hands and fingers, shoes, accessories, props) is weighted to its own node,
//   so whatever moves, turns or scales that node (a blink, the jaw, a hair lag, a finger curl) moves it;
// - the arm and leg tubes (skin, sleeves, trouser legs) are weighted along their length to three frames per limb (upper,
//   lower, hand or foot), blended over the elbow, knee and wrist, which is the frame the tube was built in, so a straight
//   stretch moves exactly as the rebuilt tube did and the joints bend softly;
// - the neck blends from the chest to the head; cloth over the hips and legs (skirts, jacket hems) blends from the chest to
//   the hips and, lower down, to the thigh on its side.
// A node that is hidden (a closed mouth, hair under a hat, a phone put away) collapses its vertices. Geometry, weights and
// bind matrices are shared between people with the same spec; materials are shared by everyone. One draw call for the lit
// surface (plus one for face marks and one for anything see-through) and one for the outline.
const _skinCache = new Map();
let KL = (typeof location !== 'undefined' && /nokl/.test(location.search)) ? 0 : 1;
const _skinMats = new WeakMap();
function skinMaterials(THREE) {
  if (!_skinMats.has(THREE)) {
    const ol = outlineMaterial(THREE);
    const outline = new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: ol.uniforms,
      vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nuniform float uPx; uniform float uScale;\nvoid main() {\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <beginnormal_vertex>\n#include <skinnormal_vertex>\n#include <skinning_vertex>\n vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vec3 n = normalize(normalMatrix * objectNormal); mv.xyz += n * uPx * uScale * max(0.05, -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: ol.fragmentShader,
    });
    _skinMats.set(THREE, {
      lit: new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(THREE), side: THREE.DoubleSide }),
      unlit: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }),
      litT: new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(THREE), side: THREE.DoubleSide, transparent: true, depthWrite: false }),
      unlitT: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }),
      outline,
    });
  }
  return _skinMats.get(THREE);
}
// the frame a limb tube is built in, for one stretch of the limb: origin, the stretch's direction as Y, the palm axis across
function limbFrame(m, O, T, X, wd, th) {
  wd.copy(X).addScaledVector(T, -X.dot(T)); if (wd.lengthSq() < 1e-8) wd.set(1, 0, 0); wd.normalize(); th.crossVectors(wd, T);
  m.makeBasis(wd, T, th).setPosition(O); return m;
}
function skinPerson(THREE, ctx, root, S, parts) {
  const mats = skinMaterials(THREE);
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  // limb bones: three frames per arm and leg, children of the tube's parent, set from the limb's path every frame
  const chains = [];
  for (const [list, parent] of [[Object.values(ctx.arms), ctx.upper], [ctx.legs, ctx.hips]]) for (const c of list) {
    const bones = (list === ctx.legs ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4]).map((i) => { const b = new THREE.Object3D(); b.name = 'limb-bone'; b.matrixAutoUpdate = false; parent.add(b); return b; });
    chains.push({ c, bones });
  }
  const _wd = new THREE.Vector3(), _th = new THREE.Vector3(), _mid = new THREE.Vector3();
  const pose = () => {
    for (const { c, bones } of chains) {
      const P = c.path;
      // upper, elbow (half way between the two directions), lower, wrist (half way), hand: two half turns bend softer than one
      limbFrame(bones[0].matrix, P.S, P.u, P.X, _wd, _th); limbFrame(bones[2].matrix, P.E, P.f, P.X, _wd, _th); limbFrame(bones[4].matrix, P.W, P.F, P.X, _wd, _th);
      limbFrame(bones[1].matrix, P.E, _mid.addVectors(P.u, P.f).normalize(), P.X, _wd, _th); limbFrame(bones[3].matrix, P.W, _mid.addVectors(P.f, P.F).normalize(), P.X, _wd, _th);
      // a leg's two cloth frames: the thigh, but only forward of hanging straight (for the front of a hem) or only back of it
      // (for the back), so a coat lifts over a raised knee without being pulled in by the other leg
      if (bones[5]) for (const [j, sg] of [[5, 1], [6, -1]]) { if (P.u.z * sg < 0) _mid.set(0, -1, 0); else _mid.copy(P.u); limbFrame(bones[j].matrix, P.S, _mid.normalize(), P.X, _wd, _th); }
      for (const b of bones) b.matrixWorldNeedsUpdate = true;
    }
  };
  pose(); root.updateMatrixWorld(true);
  const chainOf = new Map(chains.map((x) => [x.c, x.bones]));
  // the pieces: every mesh under the person (not the outlines of an earlier build, not limb bones)
  const src = []; root.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.userData.isOutline && o.geometry && o.geometry.attributes.position) src.push(o); });
  const key = JSON.stringify(Object.assign({}, S, { seed: 0 })) + '|' + src.length;
  const bones = [], boneIx = new Map();
  const bone = (o) => { if (!boneIx.has(o)) { boneIx.set(o, bones.length); bones.push(o); } return boneIx.get(o); };
  // bone order is fixed by the build order, so a cached geometry's skin indices fit any person with the same spec
  for (const m of src) bone(m);
  for (const { bones: bs } of chains) for (const b of bs) bone(b);
  bone(ctx.hips); bone(ctx.head); bone(ctx.upper);
  let cached = _skinCache.get(key);
  if (!cached) {
    const pushOf = new Map(ctx.pushers.map((p) => [p.mesh, p]));
    let nv = 0; for (const m of src) nv += m.geometry.attributes.position.count;
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 4), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
    const idx = { lit: [], unlit: [], litT: [], unlitT: [] }, oidx = [], ranges = [];
    const v = new THREE.Vector3(), n = new THREE.Vector3(), M = new THREE.Matrix4(), NM = new THREE.Matrix3(), cc = new THREE.Color();
    const sm = (a, b, x) => smoothstep(a, b, x);
    const hipsInv = new THREE.Matrix4().multiplyMatrices(rootInv, ctx.hips.matrixWorld).invert(), hv = new THREE.Vector3();
    let o = 0;
    for (const m of src) {
      const g = m.geometry, P = g.attributes.position, pu = pushOf.get(m), base = pu ? pu.base : null;
      if (!g.attributes.normal) g.computeVertexNormals();
      const N = g.attributes.normal, C = m.material.vertexColors && g.attributes.color ? g.attributes.color : null;
      M.multiplyMatrices(rootInv, m.matrixWorld); NM.getNormalMatrix(M);
      const mat = Array.isArray(m.material) ? m.material[0] : m.material, unlit = !!mat.isMeshBasicMaterial, tr = !!mat.transparent, op = mat.opacity ?? 1;
      let outlined = !unlit && !tr && !mat.isShaderMaterial; for (let q = m; q && q !== root; q = q.parent) if (q.userData.noOutline) outlined = false;
      const tb = ctx.tubeOf.get(m), cb = tb ? chainOf.get(tb.chain) : null, mb = bone(m);
      const neck = ctx.neck && ctx.neck.mesh === m ? ctx.neck : null;
      let waist = !pu && !cb && (m.userData.slot === 'bottom' || m.userData.slot === 'belt'); if (waist) { waist = false; for (let q = m.parent; q; q = q.parent) if (q === ctx.hips) { waist = true; break; } }
      const legB = pu && pu.yMax > -1 ? ctx.legs.map((l) => [l.s, chainOf.get(l)[5], chainOf.get(l)[6]]) : null;
      let zLocal = 0; const v0z = () => zLocal;
      for (let i = 0; i < P.count; i++) {
        const k = o + i;
        if (base) v.set(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]); else v.fromBufferAttribute(P, i);
        const yLocal = v.y, xLocal = v.x; zLocal = v.z;
        v.applyMatrix4(M); pos.set([v.x, v.y, v.z], k * 3);
        n.fromBufferAttribute(N, i).applyMatrix3(NM).normalize(); nor.set([n.x, n.y, n.z], k * 3);
        if (C) cc.fromBufferAttribute(C, i); else cc.copy(mat.color || cc.set(1, 1, 1));
        col.set([cc.r, cc.g, cc.b, op], k * 4);
        // weights: up to four (bone, weight) pairs
        const W = [];
        if (cb) {
          const t = tb.ts[Math.floor(i / (tb.segs + 1))], L1 = tb.Lu, L2 = tb.Lu + tb.Lf, ce = tb.ce * 1.6, cw = tb.cw * 1.5;
          // along the limb: upper, then through the half-way frame at the elbow (knee) to the lower, through the wrist's to the hand
          const ramp = (a, b, c) => (t <= a ? [1, 0, 0] : t >= c ? [0, 0, 1] : t < b ? [1 - sm(a, b, t), sm(a, b, t), 0] : [0, 1 - sm(b, c, t), sm(b, c, t)]);
          const [u0, e0, f0] = ramp(L1 - ce, L1, L1 + ce), [f1, w1, h1] = ramp(L2 - cw, L2, L2 + cw);
          // a leg's top (trousers start above the hip joint) bends from the hips into the thigh, as a pelvis would
          const hp = 0;
          const f = f0 * f1;
          W.push([bone(cb[0]), u0 * (1 - hp)], [bone(cb[1]), e0], [bone(cb[2]), f], [bone(cb[3]), f0 * w1], [bone(cb[4]), f0 * h1]);
          if (hp > 0) W.push([bone(ctx.hips), u0 * hp]);
        } else if (neck) {
          const r = Math.floor(i / (neck.segs + 1)), LOW = 3, u = r < LOW ? 0 : (r - LOW) / (neck.rings - LOW), h = u * u * (3 - 2 * u);
          W.push([mb, 1 - h], [bone(ctx.head), h]);
        } else if (pu) {
          const hb = pu.blend ? 1 - smoothstep(pu.blend[0], pu.blend[1], yLocal) : (pu.space === 'hips' ? 0 : 0);
          // below the hip joints the cloth follows the thigh on its side, more towards the hem
          const front = sm(-0.04, 0.04, v0z(i)), kl = legB && KL && yLocal <= pu.yMax ? (0.6 + 0.4 * front) * sm(0.92, 0.7, yLocal) : 0;
          W.push([mb, (1 - hb) * (1 - kl)], [bone(ctx.hips), hb * (1 - kl)]);
          if (kl > 0) for (const [s, lf, lbk] of legB) { const w = kl * sm(-0.025, 0.025, s * xLocal); W.push([bone(lf), w * front], [bone(lbk), w * (1 - front)]); }   // (the split falls at the centre front, where a coat opens)
        } else if (waist) {
          // trousers and a belt at the waist bend from the hips to the chest exactly as the shirt and jacket over them do, so the
          // layers keep their order when the body bends (a rigid waistband came through the jacket in a deep dance bend)
          const yh = hv.copy(v).applyMatrix4(hipsInv).y, wu = HIP_BLEND ? smoothstep(HIP_BLEND[0], HIP_BLEND[1], yh) : 0;
          W.push([mb, 1 - wu], [bone(ctx.upper), wu]);
        } else W.push([mb, 1]);
        W.sort((a, b) => b[1] - a[1]); let tot = 0; for (let j = 0; j < 4 && j < W.length; j++) tot += W[j][1];
        for (let j = 0; j < 4; j++) { const w = W[j]; si[k * 4 + j] = w ? w[0] : 0; sw[k * 4 + j] = w && tot > 0 ? w[1] / tot : 0; }
      }
      const I = g.index, list = idx[(unlit ? 'unlit' : 'lit') + (tr ? 'T' : '')], i0 = list.length;
      const nT = I ? I.count : P.count;
      for (let j = 0; j < nT; j++) { const q = o + (I ? I.getX(j) : j); list.push(q); if (outlined) oidx.push(q); }
      ranges.push({ start: o, count: P.count, kind: (unlit ? 'unlit' : 'lit') + (tr ? 'T' : ''), i0, n: nT });
      o += P.count;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    const order = ['lit', 'unlit', 'litT', 'unlitT'], all = [], matList = []; let gs = 0;
    for (const kname of order) { const L = idx[kname]; if (!L.length) continue; geo.addGroup(gs, L.length, matList.length); matList.push(kname); for (const q of L) all.push(q); gs += L.length; }
    for (const r of ranges) { let off = 0; for (const kname of order) { if (kname === r.kind) break; off += idx[kname].length; } r.i0 += off; }
    geo.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(all, 1) : new THREE.Uint16BufferAttribute(all, 1));
    const ogeo = new THREE.BufferGeometry();
    for (const a of ['position', 'normal', 'skinIndex', 'skinWeight']) ogeo.setAttribute(a, geo.attributes[a]);
    ogeo.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(oidx, 1) : new THREE.Uint16BufferAttribute(oidx, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), 1.4); ogeo.boundingSphere = geo.boundingSphere;
    const inv = bones.map((b) => new THREE.Matrix4().multiplyMatrices(rootInv, b.matrixWorld).invert());
    cached = { geo, ogeo, inv, matList, ranges, users: 0, nb: bones.length };
    _skinCache.set(key, cached);
  }
  cached.users++;
  const skel = new THREE.Skeleton(bones, cached.inv);
  // hidden nodes collapse their vertices; bone matrices are relative to the person's root, so the cache works anywhere
  const shown = (b) => { for (let q = b; q && q !== root; q = q.parent) if (!q.visible) return false; return true; };
  const rel = new THREE.Matrix4(), rInv = new THREE.Matrix4();
  skel.update = function () {
    const bm = this.boneMatrices; rInv.copy(root.matrixWorld).invert();
    for (let i = 0; i < bones.length; i++) {
      if (!shown(bones[i])) { bm.fill(0, i * 16, i * 16 + 16); continue; }
      rel.multiplyMatrices(rInv, bones[i].matrixWorld).multiply(cached.inv[i]).toArray(bm, i * 16);
    }
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  };
  const mesh = new THREE.SkinnedMesh(cached.geo, cached.matList.map((k) => mats[k]));
  mesh.name = 'flat-skin'; mesh.userData.skinned = true; mesh.userData.noOutline = true;
  const outline = new THREE.SkinnedMesh(cached.ogeo, mats.outline); outline.name = 'flat-skin-outline'; outline.userData.isOutline = true; outline.renderOrder = -1; outline.raycast = () => {};
  for (const sk of [mesh, outline]) { sk.bindMode = THREE.DetachedBindMode; root.add(sk); sk.bind(skel, new THREE.Matrix4()); sk.boundingSphere = cached.geo.boundingSphere; }
  // (detached, identity bind: the bone matrices above are already in the root's frame, and the mesh sits at the root)
  for (const m of src) m.layers.mask = 0;   // the pieces stay as the rig's nodes, unseen
  const api = {
    mesh, outline, skeleton: skel, pose,
    stats: { vertices: cached.geo.attributes.position.count, triangles: cached.geo.index.count / 3, outlineTriangles: cached.ogeo.index.count / 3, bones: bones.length },
    // plain meshes posed as drawn, one per piece with its userData, for the ray probes (the clip checks and the hat test)
    snapshot() {
      root.updateMatrixWorld(true); skel.update();
      const grp = new THREE.Group(), bm = skel.boneMatrices, G = cached.geo, P = G.attributes.position, SI = G.attributes.skinIndex, SW = G.attributes.skinWeight;
      const tmp = new THREE.Vector3(), acc = new THREE.Vector3(), Bm = new THREE.Matrix4(), toSrc = new THREE.Matrix4();
      src.forEach((m, r) => {
        if (!shown(m)) return;
        const R = cached.ranges[r], p = new Float32Array(R.count * 3);
        toSrc.copy(m.matrixWorld).invert().multiply(root.matrixWorld);
        for (let i = 0; i < R.count; i++) {
          const k = R.start + i; acc.set(0, 0, 0); tmp.fromBufferAttribute(P, k);
          for (let j = 0; j < 4; j++) { const w = SW.getComponent(k, j); if (!w) continue; Bm.fromArray(bm, SI.getComponent(k, j) * 16); acc.addScaledVector(tmp.clone().applyMatrix4(Bm), w); }
          acc.applyMatrix4(toSrc); p[i * 3] = acc.x; p[i * 3 + 1] = acc.y; p[i * 3 + 2] = acc.z;
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
        const ix = []; for (let j = 0; j < R.n; j++) ix.push(G.index.getX(R.i0 + j) - R.start); g.setIndex(ix); g.computeVertexNormals();
        const s = new THREE.Mesh(g, m.material); s.name = m.name; s.userData = m.userData; s.matrixAutoUpdate = false; s.matrix.copy(m.matrixWorld); grp.add(s);
      });
      grp.userData.snapshot = true; return grp;
    },
    dispose() {
      for (const sk of [mesh, outline]) sk.removeFromParent();
      for (const { bones: bs } of chains) for (const b of bs) b.removeFromParent();
      skel.dispose && skel.boneTexture && skel.boneTexture.dispose();
      if (--cached.users <= 0) { /* keep the cache: the same look is likely to come back */ }
    },
  };
  return api;
}

// ---------- the person: a body plus parts in slots ----------
// A person is a body (torso, head, arms, hands, legs, built from shared profiles for the build)
// and a set of slots. Each slot holds one part built FROM the body's profiles, so any part fits any build,
// and parts can be swapped at runtime: person.wear(slot, spec), person.remove(slot), person.setColour(slot, c).
export const SLOTS = ['hair', 'headwear', 'glasses', 'beard', 'earrings', 'top', 'tie', 'bottom', 'belt', 'outer', 'necklace', 'acc', 'shoes', 'held'];
// the garment layers depend on each other (necklines, tucks, hems), so they are rebuilt together
const CLOTHING = ['top', 'tie', 'bottom', 'belt', 'outer', 'necklace', 'acc', 'shoes'];
// options the builders understand, per slot (the viewer's dress-up panel reads these)
export const SLOT_OPTIONS = {
  hair: ['none', 'buzz', 'swept', 'curly', 'bob', 'long', 'longcurly'],
  headwear: ['none', 'partyhat', 'wrap', 'cap', 'capback', 'beanie', 'sunhat', 'straw', 'bow', 'tophat', 'crown', 'fedora', 'headband', 'chef', 'flatcap', 'mailcap', 'hood'],
  glasses: ['none', 'round', 'rect', 'shades'],
  beard: ['none', 'stubble', 'mustache', 'goatee', 'chinstrap', 'full'],
  top: ['tee', 'blouse', 'shirt', 'sleeveless', 'vneck'],
  outer: ['none', 'blazer', 'cardigan', 'longcardigan'],
  bottom: ['trousers', 'wide', 'skirt'],
  belt: ['none', 'belt'],
  necklace: ['none', 'pearls', 'chain', 'pendant', 'choker'],
  acc: ['none', 'scarf', 'backpack', 'satchel', 'bowtie', 'headphones'],
  shoes: ['shoes'],
  held: ['none', 'glass'],
};
// which field of a slot's spec the option sets
export const SLOT_KEY = { hair: 'style', headwear: 'type', glasses: 'shape', beard: 'style', top: 'type', outer: 'type', bottom: 'type', belt: 'type', necklace: 'type', acc: 'type', shoes: 'type', held: 'type' };

// face shapes: head proportions, how the jaw tapers at the front (taper at the chin, p how late it starts: high = square,
// low = V) and at the back (tb, the jaw corners), how short the chin is (chin < 1), and the profile (d):
//   fwd  chin pushed forward (or back, below 0), in head depths
//   len  chin longer at the front (below 0 shorter), in head heights
//   full jaw and lower cheeks fuller at the sides (below 0 leaner)
//   floor [back, front, soft]: a flat underside for the jaw from the jaw corner to the chin, as head heights below the
//        centre; level for a square jaw line, slanting down to the chin for a chiseled one; soft rounds its edge;
//        two optional numbers set where round the side the jaw corner turns (closer together = a sharper corner)
// 'classic' is the original look and has no profile terms.
export const FACE_SHAPES = {
  classic: { sx: 1, sy: 1, sz: 1, taper: 0.13, p: 1.4, chin: 1, zt: 0.08 },
  round: { sx: 1.07, sy: 0.95, sz: 1.03, taper: 0.05, p: 1.7, chin: 1, zt: 0.05, d: { fwd: -0.06, full: 0.13, floor: [-0.66, -0.86, 0.25] } },
  oval: { sx: 0.95, sy: 1.06, sz: 1, taper: 0.18, p: 1.3, chin: 1, zt: 0.08, d: { fwd: 0.05, len: 0.1 } },
  heart: { sx: 1.06, sy: 1.0, sz: 1, taper: 0.34, p: 1.1, tb: 0.2, chin: 1, zt: 0.1, d: { fwd: 0.1, len: 0.06, full: -0.07 } },
  long: { sx: 0.92, sy: 1.12, sz: 0.98, taper: 0.12, p: 1.5, chin: 1, zt: 0.07, d: { fwd: 0.05, len: 0.22 } },
  soft: { sx: 1.04, sy: 0.98, sz: 1.04, taper: 0.08, p: 2.0, chin: 1, zt: 0.04, d: { fwd: -0.1, full: 0.1, floor: [-0.6, -0.82, 0.35] } },
  square: { sx: 1.06, sy: 0.98, sz: 1.0, taper: 0.1, p: 4.5, tb: 0.0, chin: 0.94, zt: 0.0, d: { fwd: 0.17, full: 0.07, floor: [-0.53, -0.71, 0.05, -0.42, -0.28] } },
  angular: { sx: 1.0, sy: 1.04, sz: 0.98, taper: 0.3, p: 0.9, tb: 0.06, chin: 1, zt: 0.06, d: { fwd: 0.15, len: 0.1, floor: [-0.15, -1.05, 0.03] } },
};
export const BEARD_STYLES = SLOT_OPTIONS.beard;

const DEFAULTS = {
  proportions: 'game', faceShape: 'classic',
  sex: 'f', build: 0.3, height: 1, skin: '#e9b892',
  hair: { style: 'bob', color: '#3a2a22' },
  beard: null, headwear: null, glasses: null, earrings: null,
  top: { type: 'blouse', color: '#f2f0ea' }, tie: null, outer: null,
  bottom: { type: 'trousers', color: '#3a3d44' }, belt: null, necklace: null,
  shoes: '#3b302c', held: null,
  face: { expression: 'neutral', blush: false, lips: null, brows: null, look: 0 },
  pose: { left: 'rest', right: 'rest', turn: 0 },
};

const V = (THREE, x, y, z) => new THREE.Vector3(x, y, z);
const colorOf = (v) => (v && typeof v === 'object' ? v.color : v);

export function makePerson(THREE, spec = {}) {
  const S = JSON.parse(JSON.stringify(Object.assign({}, DEFAULTS, spec)));
  S.face = Object.assign({}, DEFAULTS.face, spec.face || {});
  S.pose = Object.assign({}, DEFAULTS.pose, spec.pose || {});
  if (spec.pose && spec.pose.raiseHand) S.pose[spec.pose.raiseHand] = 'raise';
  if (!spec.held && ['left', 'right'].some((k) => S.pose[k] === 'hold' || S.pose[k] === 'toast')) S.held = { type: 'glass', color: spec.glassColor };

  const root = new THREE.Group(); root.name = 'flatPerson';
  const phase = spec.seed ?? Math.random() * 10;
  const tempo = 0.88 + ((phase * 0.137) % 0.3);                  // each person their own rhythm
  let ctx = null; const parts = {};
  let greetAt = -100, lastT = 0, extPose = null;
  let skin = null, skinDirty = false, binding = false;   // spec.skinned: one skinned mesh and one outline, posed by bones (skinPerson)   // extPose: a pose set from outside each frame (a game's driver rig)

  // --- part bookkeeping: everything a builder adds is recorded so a slot can be removed cleanly ---
  function begin(slot) { const p = { slot, objs: [], tubes: [], update: null }; ctx.cur = p; return p; }
  function drop(slot) {
    const p = parts[slot]; if (!p) return;
    skinDirty = true;
    for (const [par, o] of p.objs) { par.remove(o); o.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); }
    for (const [L, tb] of p.tubes) { const i = L.indexOf(tb); if (i >= 0) L.splice(i, 1); }
    if (p.pushers) ctx.pushers = ctx.pushers.filter((q) => !p.pushers.includes(q));
    if (p.onDrop) p.onDrop();
    if (slot === 'beard') ctx.cover = () => 0;
    delete parts[slot];
  }
  function build(slot, fn, val) {
    drop(slot);
    if (val == null || val === false) return;
    const p = begin(slot); SHELL_DETAIL = S.detail || 1; try { fn(ctx, val); } finally { SHELL_DETAIL = 1; } parts[slot] = p; ctx.cur = null;
    if (S.merge !== false && !S.skinned) mergeStatic(THREE, p);   // fewer draw calls: the slot's still pieces, one mesh per parent and kind of material
    for (const [, o] of p.objs) o.traverse((x) => { if (x.isMesh) x.userData.slot = slot; });   // for the layer checks
    if (S.skinned) skinDirty = true; else addOutlines(THREE, root);
  }
  const buildSlot = (slot) => build(slot, BUILDERS[slot], S[slot]);
  function buildClothing() {
    for (const k of CLOTHING) drop(k);
    ctx.L = { topOff: 0, tucked: false, neckGap: () => 0, topTop: ctx.male ? 1.47 : 1.452, edgeX: () => 0 };
    for (const k of CLOTHING) buildSlot(k);
    refreshPoses();
  }
  function buildHands() { for (const side of ['left', 'right']) build('hand-' + side, buildHandPart(side), true); }
  function buildFaceSlot() { build('face', buildFacePart, S.face); }
  function buildAll() {
    for (const k of Object.keys(parts)) drop(k);
    if (skin) { skin.dispose(); skin = null; }
    root.clear();
    ctx = makeBody(THREE, S, root);
    ctx.add = (parent, obj) => { parent.add(obj); ctx.cur.objs.push([parent, obj]); return obj; };
    build('body', buildBodyPart, true);
    buildHands();
    for (const k of ['hair', 'beard', 'headwear']) buildSlot(k);
    buildFaceSlot();
    for (const k of ['glasses', 'earrings']) buildSlot(k);
    buildClothing();
    if (layCur) { build('clipProp', buildClipProp, layCur.clip.prop ? { type: layCur.clip.prop, hand: layCur.clip.hand, mode: /Texting/.test(layCur.clip.name) ? 'text' : null, clip: layCur.clip } : null); build('chair', buildChair, layCur.clip.group === 'Sit' ? layCur.clip : null); }
    buildSlot('held');
    refreshPoses();
    update(lastT);
  }
  function refreshPoses() {
    if (!ctx.arms) return;
    for (const side of ['left', 'right']) {
      const a = ctx.arms[side]; a.poseName = S.pose[side] || 'rest';
      a.pose = armPose(THREE, a.poseName, a.s, ctx.poseInfo());
    }
  }

  // --- public API ---
  const person = {
    group: root, spec: S, slots: SLOTS,
    get info() { return { eyes: ctx.faceInfo.eyes, mouths: ctx.faceInfo.mouths, shoes: ctx.shoeObjs.slice() }; },
    get fingers() { return ctx.arms.left.fingers + ctx.arms.right.fingers; },
    get head() { return ctx.head; },
    get arms() { return ctx.arms; },
    get parts() { return Object.keys(parts); },
    wear(slot, val) {
      if (!SLOTS.includes(slot)) throw new Error('unknown slot ' + slot);
      S[slot] = val == null ? null : (typeof val === 'object' ? JSON.parse(JSON.stringify(val)) : val);
      if (CLOTHING.includes(slot)) buildClothing();
      else if (slot === 'beard') { buildSlot('beard'); buildFaceSlot(); }
      else if (slot === 'held') {
        const holding = ['left', 'right'].find((k) => S.pose[k] === 'hold' || S.pose[k] === 'toast');
        if (S.held && !holding) { const k = S.pose.right === 'rest' ? 'right' : 'left'; S.pose[k] = 'hold'; }
        if (!S.held && holding) S.pose[holding] = 'rest';
        buildHands(); buildSlot('held'); refreshPoses();
      } else buildSlot(slot);
      update(lastT); return person;
    },
    remove(slot) { return person.wear(slot, null); },
    setColour(slot, c) {
      if (slot === 'skin') { S.skin = c; buildAll(); return person; }
      const v = S[slot]; if (v == null) return person;
      return person.wear(slot, typeof v === 'object' ? Object.assign({}, v, { color: c, lapel: undefined }) : c);
    },
    setBuild(b) { S.build = b; buildAll(); return person; },
    setFace(f) { S.face = Object.assign({}, S.face, f); buildFaceSlot(); update(lastT); return person; },   // expression, lips, brows, blush
    setFaceShape(f) { S.faceShape = FACE_SHAPES[f] ? f : 'classic'; const w = ctx.walk; buildAll(); ctx.walk = w; return person; },
    setWalk(k) { ctx.walk = clamp(k || 0, 0, 1); return person; },
    // play a decoded clip (decodeClip), fading from whatever is showing; play(null) goes back to the procedural idle
    play(clip, opts = {}) {
      const t = opts.t ?? lastT, fade = opts.fade ?? 0.4;
      if (layCur && clip && layCur.clip === clip) return person;
      layPrev = layCur; layCur = clip ? { clip, t0: t - (opts.offset || 0), rate: opts.rate || 1 } : null;
      fadeT0 = t; fadeDur = fade; layActive = true;
      build('clipProp', buildClipProp, clip && clip.prop ? { type: clip.prop, hand: clip.hand, mode: /Texting/.test(clip.name) ? 'text' : null, clip } : null);
      build('chair', buildChair, clip && clip.group === 'Sit' ? clip : null);
      update(t); return person;
    },
    stop(opts = {}) { return person.play(null, opts); },
    // a pose from outside (makePose's shape: hips offset and turn, chest, head, arm and leg directions, finger curl), applied on the
    // next update in place of the idle and any clip; null hands the body back. talk: 0..1 for the mouth (a game's voice level)
    drive(P, talk = 0) { extPose = P; ctx.extTalk = talk; return person; },
    get skin() { return skin; },   // spec.skinned: { mesh, outline, pose(), snapshot(), stats }
    get clip() { return layCur ? layCur.clip.name : null; },
    get debug() { return { sole: ctx.lastSole, bodyY: ctx.body.position.y, ctx }; },
    get hipHeight() { return 0.86 * ctx.legK * (S.height || 1) * (ctx.kidS || 1); },
    setProportions(p) { S.proportions = p; const w = ctx.walk; buildAll(); ctx.walk = w; return person; },
    setPose(side, name) { S.pose[side] = name; buildHands(); refreshPoses(); update(lastT); return person; },
    greet(t) { greetAt = t; },
    update,
  };

  // --- idle animation: springy and a little cartoony, all a pure function of time (plus a greet) ---
  const rnd = (i) => { const h = Math.sin((i + phase * 7.1) * 12.9898) * 43758.5453; return h - Math.floor(h); };
  // a value that steps to a new random target every `period` and settles with a little overshoot
  const stepper = (t, period, settle, amp, salt) => {
    const i = Math.floor(t / period), k = easeOutBack(clamp((t - i * period) / settle, 0, 1));
    const a = (rnd(i - 1 + salt) * 2 - 1) * amp, b = (rnd(i + salt) * 2 - 1) * amp; return a + (b - a) * k;
  };
  function gestures(t) {
    const A = S.anim || {}, g = { shrug: 0, talk: 0, sip: 0, tap: 0, laugh: 0 };
    if (A.shrug) g.shrug = bpulse(t, A.shrug.period || 9, phase, 1.6);
    if (A.talk) g.talk = 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.45 + phase));
    if (A.sip) g.sip = bpulse(t, A.sip.period || 8, phase + 2, 2.6);
    if (A.tap) g.tap = Math.max(0, Math.sin(t * 5.5)) * bpulse(t, 4.5, phase, 1.6);
    if (A.laugh) g.laugh = bpulse(t, A.laugh.period || 6, phase + 1, 1.8);
    return g;
  }
  function headAngles(t, g) {
    const A = S.anim || {};
    let hy = (S.face.look || 0), hx = -0.02, hz = Math.sin(t * 0.45 * tempo + phase) * 0.02;
    if (A.listen !== false) { hy += stepper(t, 2.9 / tempo, 0.6, 0.12, 11); hx += stepper(t, 3.7 / tempo, 0.5, 0.035, 23); hz += stepper(t, 4.3 / tempo, 0.6, 0.03, 37); }
    hx += bpulse(t, (A.nodPeriod || 5.5) / tempo, phase * 1.7, 0.9) * 0.12;
    if (A.glance) { const gl = bpulse(t, A.glance.period || 11, phase + 3, 2.4); hy += gl * A.glance.yaw; hx += gl * A.glance.pitch; }
    if (g.shrug) { hz += g.shrug * 0.08; hx -= g.shrug * 0.05; }
    if (g.sip) { hx -= g.sip * 0.16; hy *= 1 - clamp(g.sip, 0, 1); }
    if (g.laugh) hx -= g.laugh * (0.1 + Math.abs(Math.sin(t * 9)) * 0.05);
    if (A.tap) hz += 0.05;
    return [hx, hy, hz];
  }
  const tT = V(THREE, 0, 0, 0), tF = V(THREE, 0, 0, 0), tN = V(THREE, 0, 0, 0), tP = V(THREE, 0, 0, 0);
  const waveT = V(THREE, 0, 0, 0), waveF = V(THREE, 0, 0, 0), waveN = V(THREE, 0, 0, 0.0);
  const mouthP = V(THREE, 0, 0, 0), rimV = V(THREE, 0, 0, 0), hx_ = V(THREE, 0, 0, 0), hy_ = V(THREE, 0, 0, 0), hz_ = V(THREE, 0, 0, 0);
  let walkPh = 0;
  const lgA = V(THREE, 0, 0, 0), lgB = V(THREE, 0, 0, 0);
  // clip layers: the clip playing now, the one (or the procedural idle, null) it fades from
  let layCur = null, layPrev = null, fadeT0 = 0, fadeDur = 0.4, layActive = false;
  const Pproc = makePose(THREE), Pa = makePose(THREE), Pb = makePose(THREE), Pout = makePose(THREE);
  function update(t) {
    lastT = t;
    if (!ctx) return;
    const { body, hips, upper, head } = ctx;
    hips.position.set(0, 0, 0); hips.quaternion.identity(); upper.position.set(0, 1, 0); upper.quaternion.identity();
    const g = gestures(t), A = S.anim || {};
    // greet: a hop with a wave (one-shot)
    const gt = t - greetAt, greeting = gt >= 0 && gt < 1.7;
    let hop = 0, squash = 0, wave = 0;
    if (greeting) {
      if (gt < 0.16) squash = -0.07 * Math.sin(Math.PI * gt / 0.32);
      else if (gt < 0.56) { const k = (gt - 0.16) / 0.4; hop = 0.075 * Math.sin(Math.PI * k); squash = 0.06 * Math.sin(Math.PI * k); }
      else if (gt < 0.9) squash = -0.06 * Math.exp(-(gt - 0.56) * 8) * Math.cos((gt - 0.56) * 18);
      wave = clamp(gt / 0.25, 0, 1) * (gt > 1.35 ? 1 - easeOutBack((gt - 1.35) / 0.35) : 1);
    }
    // rhythmic bob with a touch of squash and stretch, plus breathing
    const bp = t * tempo * TAU * 0.55 + phase;
    const bob = (1 - Math.cos(bp)) * 0.5;
    const br = Math.sin(t * 1.6 + phase);
    const st = 0.009 * Math.sin(bp) + squash;
    upper.scale.set(1 + br * 0.006 - st * 0.3, 1 + br * 0.004 + st, 1 + br * 0.008 - st * 0.3);
    // weight shift: steps from side to side and settles with a small overshoot
    const ws = stepper(t, 4.2 / tempo, 0.7, 1, 51) * (1 - ctx.walk);
    walkPh = t * 7.2 * tempo;
    const wb = ctx.walk ? Math.abs(Math.sin(walkPh)) * 0.022 * ctx.walk : 0;
    for (const leg of ctx.legs) {
      const a = ctx.walk ? leg.s * Math.sin(walkPh) * 0.42 * ctx.walk : 0, bend = ctx.walk ? 0.5 * ctx.walk * Math.max(0, leg.s * Math.cos(walkPh)) : 0;
      setLeg(leg, lgA.set(0, -Math.cos(a), -Math.sin(a)), lgB.set(0, -Math.cos(a + bend), -Math.sin(a + bend))); leg.footQ.identity();
    }
    body.position.set(ws * 0.009, -ctx.lift + bob * 0.004 + hop + wb, 0);
    // sway and lean move the whole body, so the upper body never turns against the hips (cloth over skin stays over it)
    body.rotation.set(-(g.laugh || 0) * 0.025, (S.pose.turn || 0) + Math.sin(t * 0.21 + phase) * 0.03, -ws * 0.01 + Math.sin(t * 0.5 + phase) * 0.005);
    const [hx, hy, hz] = headAngles(t, g);
    head.rotation.set(hx - hop * 0.6, hy, hz);
    // follow-through: hair lags the head a little
    const [px, , pz] = headAngles(t - 0.14, g);
    ctx.motion.lagX = (px - hx) * 0.9 - (bob - (1 - Math.cos(bp - 0.8)) * 0.5) * 0.03 + hop * 0.3;
    ctx.motion.lagZ = (pz - hz) * 0.9 + (ws - stepper(t - 0.14, 4.2 / tempo, 0.7, 1, 51)) * 0.03;
    ctx.hairPivot.rotation.set(ctx.motion.lagX * 0.6, 0, ctx.motion.lagZ * 0.6);
    // blinks: a quick squash every few seconds (a double blink now and then)
    const eyes = ctx.faceInfo.blink;
    if (A.blink !== false && eyes.length) {
      const per = 3.7 + (phase % 1.3), u = (t + phase * 2.3) % (per * 2);
      const bl = Math.max(blinkAt(u, 0.0), blinkAt(u, per), blinkAt(u, per + 0.32));
      for (const e of eyes) e.scale.y = e.userData.sy * (1 - 0.9 * bl);
    }
    // talking: the mouth opens and closes in bursts (talkers, laughers, and anyone while greeting)
    const clipTalk = layCur && /Talking|Secret|Laughing|Phone|Shaking|Surprised|Disappointed/.test(layCur.clip.name) ? 0.9 : 0;
    const FI = ctx.faceInfo, chat = Math.max(clipTalk, ctx.extTalk || 0, A.talk ? g.talk : A.chat ? bpulse(t, 6.5, phase, 3.2) : 0);
    const flap = Math.abs(Math.sin(t * 11.5 + phase)) * (0.55 + 0.45 * Math.abs(Math.sin(t * 3.3)));
    const mo = clamp(chat * flap + (greeting ? 0.8 * Math.abs(Math.sin(gt * 9)) : 0), 0, 1);
    if (FI.talkMouth) { FI.talkMouth.visible = mo > 0.05; FI.talkMouth.scale.y = Math.max(0.001, mo); }
    ctx.jaw.position.set(0, -mo * 0.006, 0); ctx.jaw.rotation.x = mo * 0.04;
    if (FI.openMouth) FI.openMouth.scale.y = FI.openMouth.userData.sy * (A.laugh ? 0.75 + 0.45 * clamp(g.laugh, 0, 1.1) * (0.6 + 0.4 * Math.abs(Math.sin(t * 14))) : 0.85 + 0.25 * chat * flap);
    // arms
    const waveSide = wave > 0 ? (S.pose.right === 'rest' ? 'right' : S.pose.left === 'rest' ? 'left' : null) : null;
    for (const k of ['left', 'right']) {
      const a = ctx.arms[k], P = a.pose, s = a.s;
      tT.copy(P.T); tF.copy(P.F); tN.copy(P.N); tP.copy(P.P);
      const w = Math.sin(t * 1.1 + phase + (k === 'left' ? 0 : 1.3));
      let useF = true;
      if (a.poseName === 'rest') {
        useF = false;
        tT.x += s * w * 0.006; tT.z += w * 0.008 + bob * 0.004;
        if (g.shrug) {
          useF = true; const sg = clamp(g.shrug, 0, 1.2);
          tT.x += s * 0.06 * sg; tT.y += 0.08 * sg; tT.z += 0.08 * sg;
          tN.lerp(V(THREE, s * 0.1, 0.8, 0.6), clamp(sg, 0, 1)).normalize(); tF.set(s * 0.04, -1, 0.07).lerp(V(THREE, -s * 0.3, -0.3, 1), clamp(sg, 0, 1) * 0.7).normalize();
        }
      } else if (a.poseName === 'raise' && g.talk) {
        tT.x += g.talk * Math.sin(t * 2.6) * 0.018; tT.y += g.talk * Math.sin(t * 3.3 + 1) * 0.02; tT.z += g.talk * Math.sin(t * 1.9) * 0.012;
        tF.x += g.talk * Math.sin(t * 3.0 + 2) * 0.25; tF.normalize();
      } else if (a.poseName === 'chin') {
        tT.y += Math.sin(t * 0.9 + phase) * 0.006 + g.tap * 0.012; tF.x += g.tap * -s * 0.12; tF.normalize();
      } else if (a.poseName === 'hold' || a.poseName === 'toast') {
        const sp = clamp(g.sip, 0, 1.1);
        if (sp > 0.001) {
          // the rim goes to the lips: from the mouth back to where the hand must be, through the tilted glass and the grip
          tF.lerp(V(THREE, -s * 0.55, 0.15, 0.55), clamp(sp, 0, 1)).normalize();
          mouthP.set(0, -ctx.HR.y * 0.43, ctx.HR.z * 0.98).multiply(head.scale).applyEuler(head.rotation).add(head.position);
          const tilt = GLASS.tilt * sp;
          mouthP.add(rimV.set(0, -GLASS.rim * Math.cos(tilt), GLASS.rim * Math.sin(tilt) + 0.006));
          hy_.copy(tF).negate(); hz_.copy(tN).addScaledVector(hy_, -tN.dot(hy_)).normalize(); hx_.crossVectors(hy_, hz_);
          const k = ctx.handK; mouthP.addScaledVector(hx_, -s * GLASS.grip[0] * k).addScaledVector(hy_, -GLASS.grip[1] * k).addScaledVector(hz_, -GLASS.grip[2] * k);
          tT.lerp(mouthP, clamp(sp, 0, 1));
        }
      }
      if (ctx.walk) { tT.z += -s * Math.sin(walkPh) * 0.11 * ctx.walk; tT.y += Math.abs(Math.sin(walkPh)) * 0.01; }
      if (k === waveSide) {
        useF = true;
        waveT.set(s * (ctx.shoulderX + 0.13), 0.56, 0.06); waveF.set(s * 0.12 + Math.sin(gt * 15) * 0.45 * s, 1, 0.05).normalize(); waveN.set(-s * 0.1, 0, 1).normalize();
        tT.lerp(waveT, wave); tF.lerp(waveF, wave).normalize(); tN.lerp(waveN, wave).normalize(); tP.lerp(V(THREE, s, -0.6, -0.2).normalize(), wave).normalize();
      }
      a.sh.position.copy(a.shRest); a.sh.position.y += clamp(g.shrug || 0, 0, 1.2) * 0.03;
      solveArm(THREE, a, tT, tP, useF ? tF : null, tN);
    }
    // the clip layer: blend the procedural pose with one or two clips and apply the result
    ctx.clipW = 0;
    if (extPose) {
      body.position.set(0, -ctx.lift, 0); body.rotation.set(0, 0, 0);
      applyPose(ctx, extPose, 'free'); ctx.clipW = extPose.curlW ?? 1;
    } else if (layCur || layPrev) {
      const k = fadeDur > 0 ? smooth(clamp((t - fadeT0) / fadeDur, 0, 1)) : 1;
      readPose(ctx, Pproc);
      const from = layPrev ? samplePose(layPrev, t, Pa) : Pproc, to = layCur ? samplePose(layCur, t, Pb) : Pproc;
      blendPose(from, to, k, Pout);
      ctx.clipW = Pout.curlW;
      const cp = layCur && layCur.clip.prop;
      ctx.clipT = layCur ? (t - layCur.t0) * layCur.rate : 0;
      // seated, swimming and swinging clips keep their own height (no floor clamp)
      applyPose(ctx, Pout, cp === 'towel' ? 'ground' : cp === 'water' ? 'lift' : !!(layCur && (layCur.clip.group === 'Sit' || cp === 'swing')));
      ctx.phonePose = null;
      if (layCur) phoneHold(ctx, layCur.clip, layPrev ? k : 1);
      if (layCur) propGrip(ctx, layCur.clip, layPrev ? k : 1);
      if (k >= 1) { layPrev = null; if (!layCur) { layActive = false; resetFingers(ctx); } }
    }
    // skinned: the tubes, the neck and the fitted cloth are posed by bones, so no surface is rebuilt here
    const geo = !S.skinned || binding;
    if (geo) for (const a of Object.values(ctx.arms)) for (const tb of a.tubes) tb.update(a.path);
    for (const leg of ctx.legs) { if (geo) for (const tb of leg.tubes) tb.update(leg.path); placeShoe(ctx, leg); }
    if (geo) runPushers(ctx);
    if (ctx.neck && geo) ctx.neck.update();   // after every head turn, so the neck meets the head where it is now
    for (const k in parts) if (parts[k].update) parts[k].update(t, g);
    if (S.skinned && !binding) { if (skinDirty || !skin) rebind(); else skin.pose(); }
  }
  // bind the skinned mesh in the rest pose (procedural idle at time 0, no clip, no outside pose), then go back to the pose
  function rebind() {
    const keep = { extPose, layCur, layPrev, walk: ctx.walk, greetAt, t: lastT };
    extPose = null; layCur = layPrev = null; ctx.walk = 0; greetAt = -100; binding = true;
    try {
      update(0);
      if (skin) skin.dispose();
      skin = skinPerson(THREE, ctx, root, S, parts);
    } finally {
      binding = false; skinDirty = false;
      extPose = keep.extPose; layCur = keep.layCur; layPrev = keep.layPrev; ctx.walk = keep.walk; greetAt = keep.greetAt;
    }
    update(keep.t);
  }
  // clip layers are { clip, t0, rate }; samplePose reads the clip at the layer's own time
  function samplePose(L, t, out) { sampleClip(L.clip, (t - L.t0) * L.rate, out); return out; }

  buildAll();
  return person;
}

// the neck: one surface from inside the collar up into the underside of the head. The lower rings stay with the chest;
// the top ring lies on the head's own surface (under the jaw at the front, on the skull base at the back) and moves with
// every head turn, so the jaw flows into the neck and the outline runs on from chin to neck to collar without a break.
function buildNeck(ctx, skin) {
  const { THREE, head, upper, neckR } = ctx, R = 14, S = 28, pos = new Float32Array((R + 1) * (S + 1) * 3), idx = [];
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, c = a + S + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
  const mesh = ctx.add(upper, new THREE.Mesh(geo, skin)); mesh.userData.dynamic = true; mesh.name = 'skin-neck'; mesh.userData.neck = true;
  // where the neck meets the head, in head coordinates: a ring round the underside, further back under the chin than at the
  // nape, flared wider than the neck itself
  const top = [], tdir = [], v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let j = 0; j <= S; j++) {
    const phi = (j / S) * Math.PI * 2, cf = Math.cos(phi), front = Math.max(0, cf);
    const pitch = -1.12 - 0.1 * front + 0.12 * Math.max(0, -cf), yaw = phi;
    const c = Math.cos(pitch), ux = Math.sin(yaw) * c * 0.82, uz = Math.cos(yaw) * c * (cf > 0 ? 0.7 : 1) - 0.12, uy = Math.sin(pitch);
    const l = Math.hypot(ux, uy, uz); top.push(ctx.shapePt(ux / l, uy / l, uz / l, new THREE.Vector3()).multiplyScalar(0.96));   // a little inside the head, so the seam and the neck's own outline edge stay hidden
    tdir.push(new THREE.Vector3(Math.sin(phi) * 0.25, -1, Math.cos(phi) * 0.25).normalize());
  }
  // below the collar line (1.47) the neck stays the plain column it always was, so nothing changes where clothes meet it
  const base = (j, out, y = 1.385, k = 1.1) => { const phi = (j / S) * Math.PI * 2; return out.set(Math.sin(phi) * neckR * k, y - 1.0, -0.008 + Math.cos(phi) * neckR * k * 0.93); };
  const LOW = 3, Q0 = new THREE.Vector3();
  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), P3 = new THREE.Vector3(), q = new THREE.Vector3();
  ctx.neck = {
    mesh, top, rings: R, segs: S,
    update() {
      head.updateMatrix();
      for (let j = 0; j <= S; j++) {
        base(j, Q0); base(j, P0, 1.47, 1.0); P1.copy(P0); P1.y += 0.03;
        P3.copy(top[j]).applyMatrix4(head.matrix);
        // arrive from below along the head's own down direction, so the neck flares into the jaw and the skull base
        P2.copy(tdir[j]).transformDirection(head.matrix).multiplyScalar(0.028 * head.scale.y).add(P3);
        for (let i = 0; i <= R; i++) {
          const k = (i * (S + 1) + j) * 3;
          if (i < LOW) q.lerpVectors(Q0, P0, i / LOW);
          else { const t = (i - LOW) / (R - LOW), u = 1 - t; q.set(0, 0, 0).addScaledVector(P0, u * u * u).addScaledVector(P1, 3 * u * u * t).addScaledVector(P2, 3 * u * t * t).addScaledVector(P3, t * t * t); }
          pos[k] = q.x; pos[k + 1] = q.y; pos[k + 2] = q.z;
        }
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere(); geo.computeBoundingBox();
    },
  };
  ctx.neck.update();
}

// ---------- the body: shared profiles and anchors every part is built from ----------
function makeBody(THREE, S, root) {
  // a kid (S.age 'kid'): not a shrunk adult: a bigger head for the body, shorter legs and arms, a straight body with no adult
  // curves or chest, smaller hands, a round soft face; about 1.1 to 1.35 m tall in game proportions
  const kid = S.age === 'kid', kidS = kid ? 0.74 : 1;
  const male = S.sex === 'm' || kid, b = clamp(S.build, 0, 1.2) * (kid ? 0.6 : 1);
  // 'game': Breneland's Mii-like proportions (human.js: a big head, about a third of the height, short legs and arms)
  const game = S.proportions === 'game', legK = (game ? 0.7 : 1) * (kid ? 0.88 : 1), armK = (game ? 0.76 : 1) * (kid ? 0.9 : 1), headK = (game ? 1.95 : 1) * (kid ? 1.12 : 1);
  const body = new THREE.Group(); root.add(body);
  const hips = new THREE.Group(); body.add(hips);
  const upper = new THREE.Group(); upper.position.y = 1.0; body.add(upper);   // pivot at the waist
  body.rotation.y = S.pose.turn || 0;
  root.scale.setScalar((S.height || 1) * kidS); if (game) { root.scale.x *= 1.12; root.scale.z *= 1.12; }
  const skin = toonMat(THREE, S.skin);
  // torso: half width by height. Women: a defined waist, rounder hips, a shaped bust; men: straighter.
  const T = male
    ? [[0.78, 0.0], [0.80, 0.115 + 0.02 * b], [0.86, 0.150 + 0.03 * b], [0.95, 0.158 + 0.04 * b], [1.05, 0.150 + 0.06 * b], [1.18, 0.170 + 0.05 * b],
       [1.30, 0.192 + 0.025 * b], [1.37, 0.196 + 0.015 * b], [1.415, 0.165], [1.445, 0.105], [1.47, 0.05], [1.49, 0.0]]
    : [[0.78, 0.0], [0.80, 0.122 + 0.02 * b], [0.86, 0.174 + 0.05 * b], [0.93, 0.182 + 0.062 * b], [1.0, 0.158 + 0.062 * b], [1.05, 0.128 + 0.066 * b],
       [1.13, 0.14 + 0.056 * b], [1.2, 0.158 + 0.05 * b], [1.28, 0.167 + 0.03 * b], [1.35, 0.172 + 0.015 * b], [1.395, 0.147], [1.43, 0.094], [1.455, 0.045], [1.475, 0.0]];
  const tr = profile(THREE, T);
  const depth = (male ? 0.64 : 0.62) + 0.07 * b;
  const chest = male ? 0.012 : 0.006;
  const czf = (y) => chest * Math.exp(-((y - 1.22) ** 2) / 0.008);
  const ang = (th, c) => Math.atan2(Math.sin(th - c), Math.cos(th - c));
  // extra radius by height and angle (0 = front): bust, seat and the small of the back give the side view its S-curve
  const radial = male ? () => 0 : (y, th) => {
    const bust = (0.016 + 0.024 * b) * Math.exp(-((y - 1.215) ** 2) / 0.0042) * Math.max(Math.exp(-(ang(th, 0.42) ** 2) / 0.11), Math.exp(-(ang(th, -0.42) ** 2) / 0.11));
    const back = Math.max(0, -Math.cos(th));
    const seat = (0.016 + 0.022 * b) * Math.exp(-((y - 0.9) ** 2) / 0.006) * back ** 1.5;
    const small = -0.008 * Math.exp(-((y - 1.07) ** 2) / 0.005) * back ** 2;
    return bust + seat + small;
  };
  const torsoShape = (off) => (y) => ({ r: tr(y) + off, sx: 1, sz: depth + off * 0.6, cz: czf(y) });
  const torsoRadial = (extra) => (y, th) => radial(y, th) + (extra ? extra(y, th) : 0);
  // a point on the front of the torso (or a layer `off` above it) at body x, y
  const torsoPoint = (x, y, off) => {
    const r0 = tr(y) + off, th = Math.asin(clamp(x / r0, -0.999, 0.999)), r = r0 + radial(y, th);
    const sz = depth + off * 0.6, xx = clamp(x, -r * 0.999, r * 0.999);
    return V(THREE, xx, y, czf(y) + sz * Math.sqrt(r * r - xx * xx));
  };
  const shoulderX = (male ? 0.178 : 0.156) + 0.014 * b, shoulderY = male ? 1.36 : 1.335;
  const neckR = (male ? 0.053 : 0.047) + 0.004 * b;
  const FS = FACE_SHAPES[S.faceShape] || FACE_SHAPES.classic, H0 = male ? { x: 0.096, y: 0.124, z: 0.107 } : { x: 0.092, y: 0.12, z: 0.103 };
  const HR = { x: H0.x * FS.sx, y: H0.y * FS.sy, z: H0.z * FS.sz };
  const head = new THREE.Group(); head.position.set(0, (male ? 1.61 : 1.575) - 1.0 + HR.y * (headK - 1) * 0.92, 0.01 + (headK - 1) * 0.01); head.scale.setScalar(headK); upper.add(head);
  const jf = (y) => (y < 0 ? 1 - FS.taper * Math.min(1, -y / (HR.y * FS.chin)) ** FS.p : 1);
  const zf = (y) => (y < 0 ? 1 - FS.zt * Math.min(1, -y / (HR.y * FS.chin)) : 1);
  const yk = (s) => (s < 0 ? FS.chin : 1);   // the lower half is a little shorter for a flat chin
  // the head surface for a direction (ux, uy, uz) on the unit sphere: an ellipsoid whose lower half is shaped by the face
  // shape, at the front (chin) and at the back of the jaw (its corners) separately, plus the profile terms
  const D = FS.d || {}, tb = FS.tb ?? FS.taper;
  const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
  const shapePt = (ux, uy, uz, out) => {
    let y = uy * HR.y * yk(uy), x, z;
    if (y >= 0) return out.set(ux * HR.x, y, uz * HR.z);
    const w = smoothstep(-0.3, 0.5, uz), k = Math.min(1, -y / (HR.y * FS.chin)) ** FS.p;
    x = ux * HR.x * (1 - (FS.taper * w + tb * (1 - w)) * k); z = uz * HR.z * zf(y);
    const t = -uy, f = Math.max(0, uz);
    if (D.full) x *= 1 + D.full * Math.sin(Math.PI * Math.min(1, t / 0.9)) * (1 - 0.6 * f);
    if (D.fwd) z += D.fwd * HR.z * smoothstep(0.35, 0.95, t) * f * f * f;
    if (D.len) y -= D.len * HR.y * t * t * f * f;
    if (D.floor) {
      const [yb, yf, sk, c0 = -0.55, c1 = -0.1] = D.floor, fl = HR.y * (yb + (yf - yb) * (uz + 1) / 2), wf = smoothstep(c0, c1, uz);   // c0..c1: where the jaw corner turns
      y += (smax(y, fl, sk * HR.y) - y) * wf;
    }
    return out.set(x, y, z);
  };
  const _sp = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const ptYP = (yaw, pitch, out) => { const cy = Math.cos(pitch); return shapePt(Math.sin(yaw) * cy, Math.sin(pitch), Math.cos(yaw) * cy, out); };
  // point on the head surface: yaw from the front (+ is the person's left), pitch up; the normal from the surface itself
  const surf = (yaw, pitch, lift = 0.0012) => {
    const p = ptYP(yaw, pitch, V(THREE, 0, 0, 0)), e = 0.002;
    const a = ptYP(yaw + e, pitch, _sp[0]).sub(ptYP(yaw - e, pitch, _sp[1])), c = ptYP(yaw, Math.min(1.5707, pitch + e), _sp[2]).sub(ptYP(yaw, Math.max(-1.5707, pitch - e), _sp[3]));
    const n = a.cross(c).normalize();
    if (!(n.lengthSq() > 0.5)) n.set(p.x / HR.x ** 2, p.y / HR.y ** 2, p.z / HR.z ** 2).normalize();
    if (n.dot(p) < 0) n.negate();
    return { p: p.clone().addScaledVector(n, lift), n: n.clone() };
  };
  // the other way: yaw and pitch of the surface point nearest to q (a few Gauss-Newton steps from the ellipsoid guess)
  const unsurf = (q) => {
    let pitch = Math.asin(clamp(q.y / (HR.y * yk(q.y)), -0.999, 0.999)), yaw = Math.atan2(q.x / (HR.x * jf(q.y)), q.z / (HR.z * zf(q.y)));
    const P = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), r = new THREE.Vector3(), e = 1e-3;
    for (let it = 0; it < 6; it++) {
      ptYP(yaw, pitch, P); r.copy(q).sub(P);
      ptYP(yaw + e, pitch, A).sub(P).divideScalar(e); ptYP(yaw, pitch + e, B).sub(P).divideScalar(e);
      const aa = A.dot(A), ab = A.dot(B), bb = B.dot(B), ar = A.dot(r), br = B.dot(r), det = aa * bb - ab * ab;
      if (Math.abs(det) < 1e-14) break;
      yaw += (bb * ar - ab * br) / det; pitch = clamp(pitch + (aa * br - ab * ar) / det, -1.56, 1.56);
    }
    return [yaw, pitch];
  };
  const hairPivot = new THREE.Group(); hairPivot.position.y = HR.y * 0.8; head.add(hairPivot);
  const jaw = new THREE.Group(); head.add(jaw);
  const hairRoot = new THREE.Group(); hairRoot.position.y = -HR.y * 0.8; hairPivot.add(hairRoot);
  const hipX = (male ? 0.088 : 0.094) + 0.013 * b, lk = 1 + 0.28 * b;
  const legP = profile(THREE, male
    ? [[-0.80, 0.036], [-0.70, 0.044], [-0.55, 0.054], [-0.42, 0.052], [-0.30, 0.064 * lk], [-0.12, 0.08 * lk], [0.02, 0.086 * lk]]
    : [[-0.80, 0.03], [-0.72, 0.036], [-0.58, 0.054 * lk], [-0.47, 0.05 * lk], [-0.40, 0.046 * lk], [-0.30, 0.059 * lk], [-0.15, 0.081 * lk], [-0.02, 0.093 * lk], [0.03, 0.095 * lk]]);
  const ctx = {
    THREE, S, male, b, body, hips, upper, head, jaw, hairPivot, hairRoot, skin, tr, depth, czf, radial, torsoShape, torsoRadial, torsoPoint,
    shoulderX, shoulderY, neckR, HR, jf, zf, yk, surf, shapePt, unsurf, hipX, legP, legs: [], arms: null,
    handK: (male ? 1.36 : 1.28) * (1 + 0.06 * b) * (game ? 0.9 : 1) * (kid ? 0.85 : 1), game, legK, armK, kid, kidS, lift: 0.86 * (1 - legK),
    cover: () => 0, motion: { lagX: 0, lagZ: 0 }, faceInfo: { eyes: 0, mouths: 0, blink: [] }, shoeObjs: [], walk: 0, pushers: [],
    L: { topOff: 0, tucked: false, neckGap: () => 0, topTop: male ? 1.47 : 1.452, edgeX: () => 0 },
    cur: null,
  };
  // tags for the poke-through check: which skin a garment is meant to cover ('body' or 'arm')
  ctx.skinMesh = (m, part = 'body') => { m.userData.skin = part; return m; };
  ctx.tubeOf = new Map();
  ctx.cloth = (m, part = 'body') => { m.traverse((o) => { if (o.isMesh) o.userData.cloth = part; }); return m; };
  ctx.U = (o) => { o.position.y -= 1.0; return ctx.add(upper, o); };          // add in body coordinates to the upper body
  ctx.mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return ctx.add(parent, m); };
  ctx.ell = (rx, ry, rz, mat, parent, x, y, z, ws = 24, hs = 16) => { const m = ctx.mesh(new THREE.SphereGeometry(1, ctx.lod(ws, 8), ctx.lod(hs, 6)), mat, parent, x, y, z); m.scale.set(rx, ry, rz); return m; };
  // detail: 1 in the viewer; a game body asks for less (S.detail), every surface's rings and segments scaled by it
  ctx.lod = (n, min = 4) => Math.max(min, Math.round(n * (S.detail || 1)));
  ctx.place = (m, yaw, pitch, lift, roll = 0) => {
    const { p, n } = surf(yaw, pitch, lift);
    m.position.copy(p); m.lookAt(p.clone().add(n)); m.rotateZ(roll); ctx.add(head, m); return m;
  };
  // bake a placed mark onto the head so every vertex sits the same small distance off the surface (or off a beard)
  const _bq = new THREE.Vector3();
  ctx.bake = (m, lift = 0.0014) => {
    m.updateMatrix(); const g = m.geometry.clone(); m.geometry.dispose(); g.applyMatrix4(m.matrix);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [yaw, pitch] = unsurf(_bq.set(p.getX(i), p.getY(i), p.getZ(i)));
      const q = surf(yaw, pitch, lift + ctx.cover(yaw, pitch)).p; p.setXYZ(i, q.x, q.y, q.z);
    }
    g.computeVertexNormals(); m.geometry = g; m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); return m;
  };
  // a patch on the head between two pitch lines: lo(yaw) .. hi(yaw); thick(yaw, pitch, v) with v 0..1 across it
  ctx.headPatch = (yaw0, yaw1, lo, hi, thick, mat, parent = head, nu = 72, nv = 24) => {
    nu = ctx.lod(nu, 6); nv = ctx.lod(nv, 3);
    const g = surfacePatch(THREE, nu, nv, (u, v) => {
      const yaw = yaw0 + (yaw1 - yaw0) * u, a = lo(yaw), c = hi(yaw), pitch = a + (c - a) * v;
      return surf(yaw, pitch, thick(yaw, pitch, v, u)).p;
    });
    return ctx.mesh(g, mat, parent);
  };
  // a torso-following shell (any garment layer) at `off` above the skin
  ctx.torsoShell = ({ y0, y1, off, gap = null, extra = null, color = null, rings = 56, segs = 56 }) =>
    ringShell(THREE, { y0, y1, rings, segs, shape: torsoShape(off), gap, radial: torsoRadial(extra), color });
  ctx.poseInfo = () => {
    const bt = S.bottom ? S.bottom.type : 'trousers';
    return { shoulderX, shoulderY, Lu: (male ? 0.30 : 0.285) * armK, Lf: (male ? 0.27 : 0.255) * armK, hipW: tr(0.94) + (bt === 'wide' ? 0.03 : 0.015) + (male ? 0 : 0.01) + (S.outer ? 0.05 : 0), skirt: bt === 'skirt', outer: !!S.outer, male, b };
  };
  return ctx;
}

// the skin: torso, neck, head, arms (continuous tapered surfaces), legs
function buildBodyPart(ctx) {
  const { THREE, S, male, b, upper, hips, head, skin, HR } = ctx;
  // the torso skin in two parts: above the waist it squashes and sways with the upper body (like the tops over it),
  // below the waist it stays with the hips (like the trousers over it), so no squash ever pushes skin through cloth
  ctx.skinMesh(ctx.U(new THREE.Mesh(ctx.torsoShell({ y0: 0.97, y1: 1.49, off: 0, rings: 66, segs: 56 }), skin)));
  ctx.skinMesh(ctx.add(hips, new THREE.Mesh(ctx.torsoShell({ y0: 0.80, y1: 0.98, off: 0, rings: 16, segs: 56 }), skin))).name = 'skin-hips';
  buildNeck(ctx, skin);
  const g = new THREE.SphereGeometry(1, ctx.lod(40, 16), ctx.lod(30, 12)), p = g.attributes.position;
  const q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { ctx.shapePt(p.getX(i), p.getY(i), p.getZ(i), q); p.setXYZ(i, q.x, q.y, q.z); }
  g.computeVertexNormals(); ctx.mesh(g, skin, head);
  for (const s of [-1, 1]) ctx.ell(0.014, 0.025, 0.012, skin, head, s * HR.x * 0.98, -0.005, -0.006);
  // arms
  ctx.arms = {};
  for (const side of ['left', 'right']) {
    const s = side === 'left' ? 1 : -1;
    const sh = new THREE.Group(); sh.position.set(s * ctx.shoulderX, ctx.shoulderY - 1.0, -0.005); ctx.add(upper, sh);
    const ru = ((male ? 0.046 : 0.04) + 0.01 * b) * (ctx.game ? 1.12 : 1), Lu = (male ? 0.30 : 0.285) * ctx.armK, Lf = (male ? 0.27 : 0.255) * ctx.armK;
    const el = new THREE.Group(); el.position.y = -Lu; sh.add(el);
    const hand = new THREE.Group(); hand.position.y = -Lf; el.add(hand);
    ctx.ell(ru * 1.02, ru * 1.02, ru * 1.02, skin, sh, 0, -0.004, 0);
    // one continuous surface: fuller at the bicep, a slight elbow, a forearm fuller near the elbow
    // narrowing to a slim flat wrist (about 62 percent), then flowing into the back of the hand
    const ext = 0.03 * ctx.handK, rfMax = ru * 0.9, wr = rfMax * 0.56, k = ctx.handK;
    const rP = profile(THREE, [[0, ru * 1.0], [Lu * 0.3, ru * 1.07], [Lu * 0.85, ru * 0.84], [Lu, ru * 0.8], [Lu + Lf * 0.22, rfMax], [Lu + Lf * 0.7, wr * 1.18], [Lu + Lf, wr]]);
    const ellip = (t) => 1 - 0.32 * smoothstep(Lu + Lf * 0.2, Lu + Lf, t);
    const rad = (t) => {
      if (t <= Lu + Lf) { const r = rP(t), e = ellip(t); return [r * (1 + (1 - e) * 0.45), r * e]; }
      const q = smoothstep(0, 1, (t - Lu - Lf) / ext), r = rP(Lu + Lf), e = ellip(Lu + Lf);
      return [r * (1 + (1 - e) * 0.45) * (1 - q) + 0.029 * k * q, r * e * (1 - q) + 0.0125 * k * q];
    };
    const a = { side, s, sh, el, hand, Lu, Lf, ru, rad, ext, tubes: [], fingers: 0, shY: sh.position.y, shRest: sh.position.clone(), joints: [], poseName: 'rest', pose: null,
      path: { S: V(THREE, 0, 0, 0), E: V(THREE, 0, 0, 0), W: V(THREE, 0, 0, 0), u: V(THREE, 0, 0, 0), f: V(THREE, 0, 0, 0), F: V(THREE, 0, 0, 0), X: V(THREE, 0, 0, 0) } };
    ctx.arms[side] = a;
    ctx.skinMesh(addArmTube(ctx, a, { from: 0, to: Lu + Lf + ext, rings: 40, rad }, skin).mesh, 'arm');
  }
  // legs: thigh and shin with a knee, one continuous surface along hip, knee and ankle (the same tube as the arms)
  const Lt = 0.4 * ctx.legK, Ls = 0.4 * ctx.legK;
  for (const s of [-1, 1]) {
    const leg = { s, side: s > 0 ? 'left' : 'right', Lu: Lt, Lf: Ls, ext: 0, tubes: [], footQ: new THREE.Quaternion(), shoe: null,
      rad: (t) => { const r = ctx.legP(-t / ctx.legK); return [r, r * 0.95]; },
      path: { S: V(THREE, s * ctx.hipX, 0.86, 0), E: V(THREE, 0, 0, 0), W: V(THREE, 0, 0, 0), u: V(THREE, 0, -1, 0), f: V(THREE, 0, -1, 0), F: V(THREE, 0, -1, 0), X: V(THREE, 1, 0, 0) } };
    setLeg(leg, leg.path.u, leg.path.f);
    ctx.skinMesh(addLegTube(ctx, leg, { from: -0.03, to: Lt + Ls, rings: 36, segs: 20, rad: leg.rad }, skin).mesh).name = 'skin-leg';
    ctx.legs.push(leg);
  }
}

// set a leg's path from thigh and shin directions (hips frame)
const _shoeQ = {};
function placeShoe(ctx, leg) {
  const sh = leg.shoe; if (!sh) return;
  const THREE = ctx.THREE, q = _shoeQ.q || (_shoeQ.q = new THREE.Quaternion()), up = _shoeQ.up || (_shoeQ.up = new THREE.Vector3());
  q.setFromAxisAngle(_shoeQ.y || (_shoeQ.y = new THREE.Vector3(0, 1, 0)), leg.s * 0.08);
  sh.quaternion.copy(leg.footQ).multiply(q);
  up.set(0, 1, 0).applyQuaternion(leg.footQ);
  sh.position.copy(leg.path.W).addScaledVector(up, -0.06 * ctx.legK); sh.position.x += leg.s * 0.004;
}

function setLeg(leg, th, sh) {
  const P = leg.path; P.u.copy(th); P.f.copy(sh); P.F.copy(sh);
  P.E.copy(P.S).addScaledVector(th, leg.Lu); P.W.copy(P.E).addScaledVector(sh, leg.Lf);
}

// a tube along an arm's path (skin or a sleeve); registered so it is rebuilt every frame and removed with its part
function addArmTube(ctx, a, opts, mat, parent = ctx.upper) {
  const tb = armTube(ctx.THREE, Object.assign({ Lu: a.Lu, Lf: a.Lf, ext: a.ext }, opts, { rings: ctx.lod(opts.rings || 36, 8), segs: ctx.lod(opts.segs || 18, 8) }));
  tb.mesh = ctx.mesh(tb.geo, mat, parent); tb.mesh.userData.dynamic = true;   // (rebuilt every frame: never merged)
  tb.chain = a; ctx.tubeOf.set(tb.mesh, tb);   // (for skinning: which arm or leg, and the ring params)
  a.tubes.push(tb); ctx.cur.tubes.push([a.tubes, tb]);
  if (a.path.S.lengthSq() > 0) tb.update(a.path);
  return tb;
}
const addLegTube = (ctx, leg, opts, mat) => addArmTube(ctx, leg, opts, mat, ctx.hips);

function buildHandPart(side) {
  return (ctx) => {
    const a = ctx.arms[side], pose = ctx.S.pose[side] || 'rest';
    const H = buildHand(ctx.THREE, ctx.skin, a.s, ctx.handK, GRIPS[pose] ? pose : 'rest');
    ctx.add(a.hand, H.group); a.fingers = H.fingers; a.joints = H.joints;
  };
}

// ---------- slot builders: (ctx, spec) -> adds meshes through ctx.add / ctx.mesh / ctx.U ----------
const BUILDERS = {
  hair: (ctx, H) => buildHair(ctx, H),
  beard: (ctx, B) => buildBeard(ctx, B),
  headwear: (ctx, W) => buildHeadwear(ctx, W),
  acc: (ctx, A) => buildAcc(ctx, A),
  glasses: (ctx, G) => buildGlasses(ctx, G),
  earrings: (ctx, c) => {
    const { THREE, HR } = ctx, m = toonMat(THREE, colorOf(c));
    const piv = [];
    for (const s of [-1, 1]) {
      const pv = new THREE.Group(); pv.userData.noOutline = true; pv.position.set(s * HR.x * 1.0, -0.028, 0.0); ctx.add(ctx.head, pv);
      ctx.ell(0.0075, 0.0075, 0.0075, m, pv, 0, -0.008, 0); piv.push(pv);
    }
    ctx.cur.update = () => { for (const pv of piv) pv.rotation.set(ctx.motion.lagX * 2.5, 0, ctx.motion.lagZ * 2.5); };
  },
  top: (ctx, top) => buildTop(ctx, top),
  tie: (ctx, c) => {
    const { THREE, L } = ctx; if (!ctx.S.top || ctx.S.top.type !== 'shirt') return;
    const tm = toonMat(THREE, colorOf(c), { side: THREE.DoubleSide });
    const w = profile(THREE, [[1.06, 0.0], [1.085, 0.026], [1.2, 0.024], [1.39, 0.012], [1.405, 0.016], [1.43, 0.017], [1.452, 0.014]]);
    const g = surfacePatch(THREE, 4, 40, (u, v) => { const y = 1.06 + v * (L.topTop - 0.012 - 1.06); return ctx.torsoPoint((u * 2 - 1) * w(y), y, L.topOff + 0.004); });
    ctx.U(new THREE.Mesh(g, tm));
  },
  bottom: (ctx, bot) => buildBottom(ctx, bot),
  belt: (ctx, B) => {
    const { THREE, L } = ctx, bw = B.width || 0.05, off = Math.max(L.topOff, 0.008) + (L.tucked ? 0.017 : 0.005);
    L.waistOff = Math.max(L.waistOff || 0, off + 0.002);
    ctx.add(ctx.hips, new THREE.Mesh(ctx.torsoShell({ y0: 1.0, y1: 1.0 + bw, off, rings: 4 }), toonMat(THREE, B.color || '#6b4a2e', { side: THREE.DoubleSide })));
    const p = ctx.torsoPoint(0, 1.0 + bw / 2, off + 0.001);
    const buckle = ctx.mesh(new THREE.TorusGeometry(bw * 0.36, 0.0045, 6, 4), toonMat(THREE, B.buckle || darken(THREE, B.color || '#6b4a2e', 0.75)), ctx.hips, p.x, p.y, p.z + 0.002);
    buckle.rotation.z = Math.PI / 4; buckle.scale.set(1.0, 1.25, 0.6);
  },
  outer: (ctx, o) => buildOuter(ctx, o),
  necklace: (ctx, N) => buildNecklace(ctx, N),
  shoes: (ctx, c) => {
    const { THREE, S, male } = ctx, skirt = S.bottom && S.bottom.type === 'skirt';
    const spec = typeof c === 'object' ? c : { color: c };
    for (const leg of ctx.legs) {
      const shoe = buildShoe(THREE, { L: male ? 0.27 : 0.24, W: male ? 0.05 : 0.043, H: male ? 0.058 : (skirt ? 0.034 : 0.05),
        sole: male ? 0.016 : 0.012, color: spec.color || '#3b302c', soleColor: spec.sole || S.soleColor, flat: !male && skirt, skin: ctx.skin });
      ctx.add(ctx.hips, shoe); leg.shoe = shoe; placeShoe(ctx, leg);
    }
    ctx.shoeObjs = ctx.cur.objs.map(([, o]) => o);
  },
  held: (ctx, H) => {
    const { THREE } = ctx, glass = buildGlass(THREE, H.color || '#8e1f35'); ctx.add(ctx.body, glass);
    const grip = V(THREE, 0, 0, 0), up = V(THREE, 0, 1, 0);
    ctx.cur.update = (t, g) => {
      const a = Object.values(ctx.arms).find((x) => x.poseName === 'hold' || x.poseName === 'toast');
      glass.visible = !!a && (ctx.clipW || 0) < 0.5; if (!glass.visible) return;
      ctx.body.parent.updateMatrixWorld(true);
      const k = ctx.handK; grip.set(a.s * GLASS.grip[0] * k, GLASS.grip[1] * k, GLASS.grip[2] * k); a.hand.localToWorld(grip); ctx.body.worldToLocal(grip);
      const tilt = GLASS.tilt * clamp(g.sip, 0, 1.1);
      glass.rotation.set(-tilt, 0, a.s * 0.04);
      glass.position.copy(grip).add(up.set(0, -GLASS.stem * Math.cos(tilt), GLASS.stem * Math.sin(tilt)));
    };
  },
};

function buildTop(ctx, top) {
  const { THREE, S, male, L } = ctx;
  const topMat = toonMat(THREE, top.color || '#ffffff', { side: THREE.DoubleSide });
  const type = top.type || 'tee';
  const neck = top.neck || (type === 'shirt' ? 'shirt' : (type === 'sleeveless' || type === 'vneck') ? 'v' : 'crew');
  const topTop = male ? 1.47 : 1.452;
  const shirtOpen = !ctx.S.tie && top.open !== false, shirtY = shirtOpen ? 1.415 : topTop - 0.014;
  const neckGap = neck === 'shirt' ? (y) => (y > shirtY ? 0.06 + (y - shirtY) * (shirtOpen ? 7 : 4) : 0)
    : neck === 'v' ? (y) => (y > 1.29 ? (y - 1.29) * 4.6 : 0)
      : neck === 'scoop' ? (y) => (y > 1.36 ? Math.sqrt((y - 1.36) / 0.1) * 0.75 : 0)
        : (y) => (y > 1.415 ? (y - 1.415) * 7 : 0);
  const bt = S.bottom ? S.bottom.type : 'trousers';
  const tucked = top.tucked ?? (type === 'shirt' || bt === 'skirt');
  const topOff = tucked ? 0.0065 : 0.011 + (top.loose ? 0.004 : 0);
  Object.assign(L, { topOff, tucked, neckGap, topTop, edgeX: (y, off) => Math.sin(neckGap(y)) * (ctx.tr(y) + off) });
  ctx.cloth(ctx.U(new THREE.Mesh(ctx.torsoShell({ y0: tucked ? 0.985 : 0.9, y1: topTop, off: topOff, gap: neckGap, rings: 64 }), topMat)));
  addPusher(ctx, ctx.cur.objs.at(-1)[1], 'upper', 0, -9, null, HIP_BLEND);   // no leg push, only the hip blend the jacket has
  if (neck === 'shirt') { // collar points lying flat on the chest along the opening, and a band round the neck
    const cm = toonMat(THREE, top.collar || top.color, { side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const yA = topTop - 0.004, xA = s * (L.edgeX(yA, topOff) - 0.004);
      const yT = shirtY - 0.03; onTorso(ctx, [[xA, yA], [s * (L.edgeX(yT, topOff) + 0.012), yT], [s * (Math.abs(xA) + 0.05), yA - 0.022], [s * (Math.abs(xA) + 0.03), yA + 0.004]], topOff + 0.0035, cm);
    }
    ctx.U(new THREE.Mesh(ringShell(THREE, { y0: topTop - 0.01, y1: topTop + 0.022, rings: 3, segs: 40, gap: () => 0.9, shape: () => ({ r: ctx.neckR + 0.008, sz: 1, cz: -0.008 }) }), cm));
  }
  // sleeves follow the arm surface
  const len = top.sleeves || (type === 'tee' ? 'short' : type === 'sleeveless' ? 'none' : 'long');
  for (const a of Object.values(ctx.arms)) {
    if (len === 'none') { ctx.ell(a.ru * 1.04 + 0.003, a.ru * 1.04 + 0.003, a.ru * 1.04 + 0.003, topMat, a.sh, 0, -0.004, 0); continue; }   // a soft cap over the shoulder
    // under a jacket a short sleeve lies flat (no flared cuff), so it stays inside the jacket sleeve
    const under = !!ctx.S.outer;
    sleeve(ctx, a, topMat, 0.008 + (top.loose && !under ? 0.006 : 0), len === 'short' ? a.Lu * 0.5 : a.Lu + a.Lf * 0.96, len === 'short' && !under ? 0.016 + (top.loose ? 0.012 : 0) : 0.004);
  }
}

function sleeve(ctx, a, mat, o, end, flare) {
  const mx = (t) => { const [w, h] = a.rad(t); return Math.max(w, h); };
  ctx.ell(a.ru + o, a.ru + o, a.ru + o, mat, a.sh, 0, -0.004, 0);
  // a little extra room round the elbow (the inside of a bend) and a cuff that flares enough to keep a bent wrist inside
  const elbow = (t) => 0.007 * Math.exp(-(((t - a.Lu) / 0.07) ** 2));
  ctx.cloth(addArmTube(ctx, a, { from: 0, to: end, rings: end < a.Lu ? 10 : 36, rad: (t) => { const r = mx(t) + o + elbow(t) + (flare + (end > a.Lu ? 0.004 : 0)) * smoothstep(end - 0.08, end, t); return [r, r]; } }, mat).mesh, 'arm');
}

function onTorso(ctx, pts, off, mat) {
  const { THREE } = ctx;
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const q = ctx.torsoPoint(p.getX(i), p.getY(i), off); p.setXYZ(i, q.x, q.y, q.z); }
  g.computeVertexNormals(); return ctx.U(new THREE.Mesh(g, mat));
}

function buildBottom(ctx, bot) {
  const { THREE, L, tr, depth, male, b } = ctx;
  const botMat = toonMat(THREE, bot.color || '#333', { side: THREE.DoubleSide });
  L.waistOff = bot.type === 'skirt' ? 0.046 : L.tucked ? 0.024 : 0.006; L.legR = null;
  if (bot.type === 'skirt') {
    const wr = tr(1.04), hipW = tr(0.94);
    const sk = profile(THREE, [[0.50, hipW + 0.05], [0.70, hipW + 0.034], [0.86, hipW + 0.02], [0.96, hipW + 0.014], [1.06, wr + 0.006]]);
    ctx.cloth(ctx.add(ctx.hips, new THREE.Mesh(ringShell(THREE, { y0: 0.5, y1: 1.06, rings: 44, segs: 72,
      shape: (y) => ({ r: Math.max(sk(y), tr(Math.max(y, 0.86)) + 0.014) + 0.03 * smoothstep(0.9, 1.0, y), sz: depth + 0.03 * (1.06 - y) }),
      radial: (y, th) => ctx.radial(Math.max(y, 0.86), th) * (y > 0.8 ? 1 : 0.6 + (y - 0.5) * 1.3) }), botMat)));
    ctx.cur.objs.at(-1)[1].name = 'skirt'; addPusher(ctx, ctx.cur.objs.at(-1)[1], 'hips', 0.026, 1.0); ctx.pushers.at(-1).radialOnly = true;
    return;
  }
  const yTop = L.tucked ? 1.03 : 0.99;
  ctx.cloth(ctx.add(ctx.hips, new THREE.Mesh(ctx.torsoShell({ y0: 0.755, y1: yTop, off: L.tucked ? 0.018 : 0.004, rings: 24, segs: 56 }), botMat)));
  ctx.cur.objs.at(-1)[1].name = 'pants-seat';
  if (L.tucked && !ctx.S.belt) ctx.add(ctx.hips, new THREE.Mesh(ctx.torsoShell({ y0: 1.0, y1: 1.03, off: 0.022, rings: 2 }), toonMat(THREE, darken(THREE, bot.color || '#333', 0.7))));
  const wide = bot.type === 'wide';
  const pantP = wide ? (y) => { const r = ctx.legP(y) + 0.014; return r + Math.max(0, 0.1 + 0.025 * b - r) * smoothstep(-0.12, -0.42, y) + Math.max(0, -0.3 - y) * 0.04; }
    : (y) => Math.max(ctx.legP(y) + 0.012, male ? 0.062 : 0.056);
  L.legR = pantP;
  for (const leg of ctx.legs) ctx.cloth(addLegTube(ctx, leg, { from: -0.07, to: (wide ? 0.815 : 0.795) * ctx.legK, rings: 36, segs: 24,
    rad: (t) => { const r = pantP(-t / ctx.legK); return [r, r * 0.95]; } }, botMat).mesh).name = 'pants-leg';
}

// open blazer or cardigan: lapels are a vertex-colour band, and the shell hugs the layer below near the
// opening so the lapels lie on the chest
function buildOuter(ctx, o) {
  const { THREE, L, tr, depth } = ctx;
  const blazer = o.type === 'blazer', long = o.type === 'longcardigan';
  const base = hex(THREE, o.color), lap = hex(THREE, o.lapel || base.clone().multiplyScalar(0.84).getStyle());
  const gap = blazer
    ? (y) => y > 1.22 ? 0.34 + (y - 1.22) * 1.9 : (y > 1.04 ? 0.26 + (1.22 - y) * 0.2 : 0.30 + (1.04 - y) * 1.6)
    : long ? (y) => 0.5 + Math.max(0, y - 1.25) * 2.0 + Math.max(0, 1.0 - y) * 0.6
      : (y) => 0.42 + Math.max(0, y - 1.25) * 2.2 + Math.max(0, 1.0 - y) * 1.4;
  const y0 = blazer ? 0.84 : long ? 0.56 : 0.80;
  const off = blazer ? 0.02 : 0.017, edgeOff = Math.max(L.topOff, 0.008) + 0.004;
  const colorFn = (y, th) => {
    const g = gap(y), d = Math.min(th - g, TAU - g - th);
    const band = blazer ? (y > 1.13 ? 0.12 + (y - 1.13) * 0.55 : 0) : 0.10;
    return d < band ? lap : base;
  };
  const hug = (y, th) => { const g = gap(y), d = Math.min(th - g, TAU - g - th); return -(off - edgeOff) * (1 - smoothstep(0.0, 0.45, d)) * smoothstep(1.02, 1.14, y); };
  // below the hips the hem must clear the legs (or wide trouser legs) as well as the torso
  const legOut = (y) => (L.legR ? ctx.hipX + L.legR(Math.min(y - 0.86, 0.06)) : 0) + 0.022;
  const shape = (y) => {
    const base = y >= 0.86 ? ctx.torsoShape(off)(y) : { r: tr(0.86) + off + (0.86 - y) * 0.16, sz: depth + off * 0.6 + (0.86 - y) * 0.3, cz: 0 };
    if (y < 0.97) { const need = legOut(y); if (need > base.r) base.sz *= base.r / need + (1 - base.r / need) * 0.85, base.r = need; }
    return base;
  };
  // below the waist the jacket stands clear of whatever is under it there (waistband, belt, skirt)
  const waistRoom = Math.max(0, (L.waistOff || 0) + 0.012 - off), room = (y) => waistRoom * (1 - smoothstep(1.04, 1.13, y));
  const geo = ringShell(THREE, { y0, y1: L.topTop + 0.012, rings: 64, segs: 64, shape, gap, color: colorFn,
    radial: (y, th) => ctx.radial(Math.max(y, 0.86), th) + hug(y, th) + room(y) });
  ctx.cloth(ctx.U(new THREE.Mesh(geo, toonMat(THREE, '#ffffff', { side: THREE.DoubleSide, vertexColors: true }))));
  addPusher(ctx, ctx.cur.objs.at(-1)[1], 'upper', ctx.S.bottom && ctx.S.bottom.type === 'skirt' ? 0.05 : 0.03, 1.2, { off: Math.max(L.waistOff || 0.006, 0.006) + 0.012, y0: 0.76, y1: 1.12 }, HIP_BLEND);
  // over a skirt the jacket drapes the way the skirt does (straight out), so it stays outside it
  if (ctx.S.bottom && ctx.S.bottom.type === 'skirt') ctx.pushers.at(-1).radialOnly = true;
  const sm = toonMat(THREE, o.color, { side: THREE.DoubleSide });
  for (const a of Object.values(ctx.arms)) sleeve(ctx, a, sm, 0.017, a.Lu + a.Lf * 0.88, 0.006);
}

function buildNecklace(ctx, N) {
  const { THREE, L, S } = ctx, nm = toonMat(THREE, N.color || '#f6f2ea');
  if (N.type === 'choker') {
    const c = ctx.U(new THREE.Mesh(new THREE.TorusGeometry(ctx.neckR + 0.003, 0.0055, 8, 32), nm)); c.position.set(0, 1.475 - 1.0, -0.008); c.rotation.x = Math.PI / 2;
    return;
  }
  const pearls = N.type === 'pearls', drop = pearls ? 0.12 : N.type === 'pendant' ? 0.16 : 0.09;
  const count = pearls ? 30 : 64, pr = pearls ? 0.0105 : 0.0032;
  const g = new THREE.SphereGeometry(pr, 10, 7), off = (S.outer ? Math.max(L.topOff, 0.008) : L.topOff) + 0.003 + pr;
  const grp = new THREE.Group(); grp.userData.noOutline = true; ctx.U(grp);
  for (let i = 0; i < count; i++) {
    const th = TAU * i / count, f = (Math.cos(th) + 1) / 2;
    const y = 1.445 - Math.pow(f, 1.6) * drop, rr = ctx.neckR + 0.012 + f * 0.05, x = Math.sin(th) * rr;
    let p;
    if (Math.cos(th) > 0) { p = ctx.torsoPoint(x, y, off); if (Math.abs(x) > (ctx.tr(y) + off) * 0.98) p.z = Math.cos(th) * rr; }
    else p = V(THREE, x, y, Math.cos(th) * rr * 0.9 - 0.008);
    const m = new THREE.Mesh(g, nm); m.position.copy(p); grp.add(m);
  }
  if (N.type === 'pendant') {
    const p = ctx.torsoPoint(0, 1.445 - drop - 0.004, off + 0.004);
    const pv = new THREE.Group(); pv.position.copy(p); grp.add(pv);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), toonMat(THREE, N.gem || '#2e9a5a')); gem.scale.set(0.011, 0.017, 0.007); gem.position.y = -0.016; pv.add(gem);
    const rim = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), nm); rim.scale.set(0.013, 0.019, 0.005); rim.position.set(0, -0.016, -0.002); pv.add(rim);
    ctx.cur.update = () => { pv.rotation.set(ctx.motion.lagX * 1.2, 0, ctx.motion.lagZ * 2); };
  }
}

// springy envelopes: rise with a little overshoot, hold, settle back past zero and home
// the held wine glass: the grip point in the hand (canonical, times the hand size), how high up the stem it holds,
// the rim above that, and how far it tips at the lips
const GLASS = { grip: [0.002, -0.084, 0.024], stem: 0.045, rim: 0.105, tilt: 0.8 };

function smooth(x) { return x * x * (3 - 2 * x); }
function easeOutBack(x, s = 1.70158) { const c = s + 1, u = x - 1; return 1 + c * u * u * u + s * u * u; }
function bpulse(t, period, off, dur) {
  const u = ((t + off) % period + period) % period, rise = Math.min(0.38, dur * 0.3), fall = Math.min(0.5, dur * 0.35);
  if (u < rise) return easeOutBack(u / rise);
  if (u < dur - fall) return 1;
  if (u < dur) return 1 - easeOutBack((u - (dur - fall)) / fall);
  return 0;
}

// ---------- clips: Mixamo motion retargeted onto the flat-style body ----------
// A clip (see convert-mixamo.mjs) holds, per frame, the hips offset (in hip heights) and rotation, the chest in the hips,
// the head in the chest, and per arm the shoulder offset and the directions of upper arm, forearm, fingers and thumb side
// (chest frame) with a finger curl, and per leg the thigh and shin directions and the foot's rotation (hips frame).
// Rotations and directions, not positions, so the same clip fits every build and both proportions.
export const CLIP_LAYOUT = 67;
export function decodeClip(json) {
  const d = new Float32Array(json.data.length);
  for (let i = 0; i < d.length; i++) d[i] = json.data[i] / 1000;
  return Object.assign({}, json, { data: d, dur: json.frames / json.fps });
}

export function makePose(THREE) {
  const v = () => new THREE.Vector3(), q = () => new THREE.Quaternion();
  const arm = () => ({ sh: v(), up: v(), fo: v(), F: v(), th: v(), curl: 0 });
  const leg = () => ({ th: v(), sh: v(), foot: q() });
  return { hp: v(), hipsQ: q(), chestQ: q(), headQ: q(), arms: { left: arm(), right: arm() }, legs: { left: leg(), right: leg() }, curlW: 0 };
}

export function sampleClip(clip, time, P) {
  const n = clip.frames, L = clip.layout || CLIP_LAYOUT, d = clip.data;
  let f = time * clip.fps;
  if (clip.pingpong) { const m = 2 * (n - 1); f = ((f % m) + m) % m; if (f > n - 1) f = m - f; }   // back and forth (a swing)
  else if (clip.loop) f = ((f % n) + n) % n; else f = clamp(f, 0, n - 1);
  const i0 = Math.floor(f), i1 = clip.loop ? (i0 + 1) % n : Math.min(n - 1, i0 + 1), a = f - i0;
  const o0 = i0 * L, o1 = i1 * L;
  const lv = (out, k) => out.set(d[o0 + k] + (d[o1 + k] - d[o0 + k]) * a, d[o0 + k + 1] + (d[o1 + k + 1] - d[o0 + k + 1]) * a, d[o0 + k + 2] + (d[o1 + k + 2] - d[o0 + k + 2]) * a);
  const ld = (out, k) => { lv(out, k); if (out.lengthSq() > 1e-8) out.normalize(); else out.set(0, -1, 0); return out; };
  const lq = (out, k) => {
    let x1 = d[o1 + k], y1 = d[o1 + k + 1], z1 = d[o1 + k + 2], w1 = d[o1 + k + 3];
    const x0 = d[o0 + k], y0 = d[o0 + k + 1], z0 = d[o0 + k + 2], w0 = d[o0 + k + 3];
    if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
    return out.set(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, z0 + (z1 - z0) * a, w0 + (w1 - w0) * a).normalize();
  };
  lv(P.hp, 0); lq(P.hipsQ, 3); lq(P.chestQ, 7); lq(P.headQ, 11);
  let k = 15;
  for (const side of ['left', 'right']) {
    const A = P.arms[side]; lv(A.sh, k); ld(A.up, k + 3); ld(A.fo, k + 6); ld(A.F, k + 9); ld(A.th, k + 12);
    A.curl = d[o0 + k + 15] + (d[o1 + k + 15] - d[o0 + k + 15]) * a; k += 16;
  }
  for (const side of ['left', 'right']) { const G = P.legs[side]; ld(G.th, k); ld(G.sh, k + 3); lq(G.foot, k + 6); k += 10; }
  P.curlW = 1;
  return P;
}

// the procedural pose, read back from the rig (so a clip can fade in from it and out to it)
function readPose(ctx, P) {
  P.hp.set(0, 0, 0); P.hipsQ.identity(); P.chestQ.identity(); P.headQ.copy(ctx.head.quaternion); P.curlW = 0;
  const H = 0.86 * ctx.legK;
  for (const side of ['left', 'right']) {
    const a = ctx.arms[side], A = P.arms[side];
    A.sh.copy(a.sh.position).sub(a.shRest).divideScalar(H); A.up.copy(a.path.u); A.fo.copy(a.path.f); A.F.copy(a.path.F); A.th.copy(a.path.X).multiplyScalar(a.s); A.curl = 0.4;
  }
  for (const leg of ctx.legs) { const G = P.legs[leg.side]; G.th.copy(leg.path.u); G.sh.copy(leg.path.f); G.foot.copy(leg.footQ); }
  return P;
}

function blendPose(A, B, k, out) {
  const lv = (o, a, b) => o.copy(a).lerp(b, k), ld = (o, a, b) => { o.copy(a).lerp(b, k); if (o.lengthSq() > 1e-8) o.normalize(); else o.copy(b); };
  const lq = (o, a, b) => o.slerpQuaternions(a, b, k);
  lv(out.hp, A.hp, B.hp); lq(out.hipsQ, A.hipsQ, B.hipsQ); lq(out.chestQ, A.chestQ, B.chestQ); lq(out.headQ, A.headQ, B.headQ);
  for (const side of ['left', 'right']) {
    const a = A.arms[side], b = B.arms[side], o = out.arms[side];
    lv(o.sh, a.sh, b.sh); ld(o.up, a.up, b.up); ld(o.fo, a.fo, b.fo); ld(o.F, a.F, b.F); ld(o.th, a.th, b.th); o.curl = a.curl + (b.curl - a.curl) * k;
    const la = A.legs[side], lb = B.legs[side], lo = out.legs[side];
    ld(lo.th, la.th, lb.th); ld(lo.sh, la.sh, lb.sh); lq(lo.foot, la.foot, lb.foot);
  }
  out.curlW = A.curlW + (B.curlW - A.curlW) * k;
  return out;
}

// put a pose on the rig: hips and chest turn about their pivots, the head turns in the chest, the arms go through the
// arm solver (so arm surfaces, sleeves and hands keep working), the legs set their knee paths, the fingers curl
const _ap = {};
function applyPose(ctx, P, seated) {
  const THREE = ctx.THREE;
  if (!_ap.ph) Object.assign(_ap, { ph: new THREE.Vector3(), off: new THREE.Vector3(), w: new THREE.Vector3(), T: new THREE.Vector3(), N: new THREE.Vector3(),
    nF: new THREE.Vector3(), x: new THREE.Vector3(), an: new THREE.Vector3(), up: new THREE.Vector3() });
  const H = 0.86 * ctx.legK, { hips, upper, head, body } = ctx;
  _ap.off.copy(P.hp).multiplyScalar(H);
  _ap.ph.set(0, 0.92, 0);
  hips.quaternion.copy(P.hipsQ);
  hips.position.copy(_ap.ph).sub(_ap.w.copy(_ap.ph).applyQuaternion(P.hipsQ)).add(_ap.off);
  upper.quaternion.copy(P.hipsQ).multiply(P.chestQ);
  upper.position.copy(_ap.ph).add(_ap.w.set(0, 1.0 - 0.92, 0).applyQuaternion(P.hipsQ)).add(_ap.off);
  head.quaternion.copy(P.headQ);
  for (const side of ['left', 'right']) {
    const a = ctx.arms[side], A = P.arms[side], s = a.s;
    a.sh.position.copy(a.shRest).addScaledVector(A.sh, H);
    _ap.T.copy(a.sh.position).addScaledVector(A.up, a.Lu).addScaledVector(A.fo, a.Lf);
    _ap.nF.copy(A.F).negate(); _ap.x.copy(A.th).multiplyScalar(s);
    _ap.N.crossVectors(_ap.x, _ap.nF); if (_ap.N.lengthSq() < 1e-8) _ap.N.set(0, 0, 1); _ap.N.normalize();
    solveArm(THREE, a, _ap.T, A.up, A.F, _ap.N);
    const w = P.curlW;
    for (const j of a.joints) { j.base.rotation.x = -(j.c1 + (A.curl - j.c1) * w); j.tip.rotation.x = -(j.c2 + (A.curl * 1.1 - j.c2) * w); }
  }
  let minSole = Infinity;
  for (const leg of ctx.legs) {
    const G = P.legs[leg.side]; setLeg(leg, G.th, G.sh); leg.footQ.copy(G.foot); placeShoe(ctx, leg);
    // the lowest of heel, ball and toe of the shoe, in the body's frame
    const L = ctx.male ? 0.27 : 0.24;
    const Wd = ctx.male ? 0.05 : 0.043;
    for (const [x, z] of [[0, -0.27 * L], [-Wd, -0.1 * L], [Wd, -0.1 * L], [-Wd, 0.3 * L], [Wd, 0.3 * L], [0, 0.73 * L]]) {
      _ap.an.set(x, 0, z); if (leg.shoe) _ap.an.applyQuaternion(leg.shoe.quaternion).add(leg.shoe.position); else _ap.an.add(leg.path.W);
      _ap.an.applyQuaternion(hips.quaternion).add(hips.position); minSole = Math.min(minSole, _ap.an.y);
    }
  }
  // feet never go through the floor (the body sits lower than its rest for shorter legs: body y is -lift)
  // and they stand on it: a clip whose knees bend more than its hips drop would leave them floating (Y Bot's legs are a
  // little longer for its hip height); jumps keep up to 12 cm of air
  const sole = body.position.y + minSole;
  if (seated === 'ground') body.position.y -= sole;   // lying: always on the floor
  else if (seated === 'lift') { if (sole < 0.03) body.position.y -= sole - 0.03; }   // swimming: never through the pool floor, otherwise float
  else if (!seated && (sole < 0 || sole < 0.12)) body.position.y -= sole;
  ctx.lastSole = sole;
}

function resetFingers(ctx) { for (const a of Object.values(ctx.arms)) { for (const j of a.joints) { j.base.rotation.x = -j.c1; j.tip.rotation.x = -j.c2; } const T = a.joints.thumb; if (T) { T.th.quaternion.copy(T.q0); T.tt.rotation.x = T.tb0; } } }

// cloth that hangs over the legs (skirts, long jackets) is pushed out of the way of the thighs and shins
const _pu = {};
function runPushers(ctx) {
  if (!ctx.pushers.length) return;
  const THREE = ctx.THREE;
  if (!_pu.M) Object.assign(_pu, { M: new THREE.Matrix4(), I: new THREE.Matrix4(), v: new THREE.Vector3(), ab: new THREE.Vector3(), cp: new THREE.Vector3(), dv: new THREE.Vector3(),
    pts: Array.from({ length: 12 }, () => new THREE.Vector3()) });
  const still = ctx.legs.every((l) => l.path.u.y < -0.995 && l.path.f.y < -0.995) && Math.abs(ctx.hips.quaternion.w) > 0.9999 && Math.abs(ctx.upper.quaternion.w) > 0.9999;
  ctx.hips.updateMatrix(); ctx.upper.updateMatrix();
  for (const pu of ctx.pushers) {
    const pos = pu.mesh.geometry.attributes.position, base = pu.base;
    if (still) { if (pu.dirty) { pos.array.set(base); pos.needsUpdate = true; pu.mesh.geometry.computeVertexNormals(); pu.mesh.geometry.computeBoundingSphere(); pu.dirty = false; } continue; }
    // the leg segments in the cloth's own frame: inverse(parent * mesh) * hips
    pu.mesh.updateMatrix();
    _pu.M.copy(pu.mesh.parent.matrix).multiply(pu.mesh.matrix).invert().multiply(ctx.hips.matrix);
    const segs = []; let n = 0;
    for (const leg of ctx.legs) {
      const lr = (t) => Math.max(leg.rad(t)[0], ctx.L.legR ? ctx.L.legR(-t / ctx.legK) : 0);
      const P = leg.path, r0 = lr(0) + pu.margin, r1 = lr(leg.Lu) + pu.margin, r2 = lr(leg.Lu + leg.Lf * 0.6) + pu.margin;
      const S = _pu.pts[n++].copy(P.S).applyMatrix4(_pu.M), E = _pu.pts[n++].copy(P.E).applyMatrix4(_pu.M), W = _pu.pts[n++].copy(P.E).addScaledVector(P.f, leg.Lf * 0.6).applyMatrix4(_pu.M);
      // the trouser tube starts 7 cm above the hip joint, so the capsule does too (it swings back to the seat when sitting)
      const S0 = _pu.pts[n++].copy(P.S).addScaledVector(P.u, -0.08 * ctx.legK).applyMatrix4(_pu.M);
      segs.push([S0, S, Math.max(r0, lr(-0.07) + pu.margin), r0], [S, E, r0, r1], [E, W, r1, r2]);
    }
    // drape: move each vertex straight out from the body's centre line until it clears every leg (a skirt goes over
    // both thighs, never between them)
    const a = pos.array, v = _pu.v, ab = _pu.ab, cp = _pu.cp, dv = _pu.dv;
    if (!_pu.Mi) Object.assign(_pu, { Mi: new THREE.Matrix4(), rd: new THREE.Vector3(), rh: new THREE.Vector3() });
    if (pu.pelvis || pu.blend) _pu.Mi.copy(_pu.M).invert();
    const pel = pu.pelvis, hp = _pu.hp || (_pu.hp = new THREE.Vector3());
    const gap = (A, B, ra, rb) => {
      ab.copy(B).sub(A); const L2 = ab.lengthSq();
      const tt = L2 > 0 ? clamp(((v.x - A.x) * ab.x + (v.y - A.y) * ab.y + (v.z - A.z) * ab.z) / L2, 0, 1) : 0;
      cp.copy(A).addScaledVector(ab, tt); return dv.copy(v).sub(cp).length() - (ra + (rb - ra) * tt);
    };
    const wn = _pu.wn || (_pu.wn = new THREE.Vector3());
    _pu.up = (_pu.up || new THREE.Vector3()).set(0, 0.8, 0).transformDirection(_pu.M).multiplyScalar(0.8);
    const bl = pu.blend, hb = _pu.hb || (_pu.hb = new THREE.Vector3());
    for (let i = 0; i < a.length; i += 3) {
      v.set(base[i], base[i + 1], base[i + 2]);
      // below the waist the cloth follows the hips, as the trousers do, so a bend at the waist folds the jacket and the
      // top at the same place instead of swinging their hems through the thighs (at rest both frames agree)
      const w = bl ? 1 - smoothstep(bl[0], bl[1], v.y) : 0;
      if (w > 0) v.lerp(hb.copy(v).applyMatrix4(_pu.M), w);
      if (v.y <= pu.yMax) {
        // "straight out" is measured from the hips' centre line for the part that follows the hips
        const h = Math.hypot(v.x, v.z) || 1, rd = _pu.rd.set(v.x / h, 0, v.z / h);
        if (w > 0) { const rh = _pu.rh.copy(v).applyMatrix4(_pu.Mi); rh.y = 0; rh.normalize().transformDirection(_pu.M); rd.lerp(rh, w).normalize(); }
        const dx = rd.x, dz = rd.z;
        for (let it = 0; it < 16; it++) {
          let worst = 0, flat = 0;
          for (const [A, B, ra, rb] of segs) { const g = gap(A, B, ra, rb); if (g < worst) { worst = g; flat = 1 - Math.abs(ab.y) / (Math.sqrt(ab.lengthSq()) || 1); wn.copy(dv).normalize(); } }
          if (worst >= 0) break;
          // a standing leg pushes the cloth straight out from the centre line; a thigh lying flat (sitting) pushes it
          // up off the lap, away from the thigh's own axis
          const hz = pu.radialOnly ? 0 : smoothstep(0.35, 0.8, flat), d = -worst + 0.002;
          // between two flat thighs the push from each thigh points at the other, so it also lifts (up out of the lap)
          if (hz > 0) wn.add(_pu.up).normalize();
          v.x += (dx * (1 - hz) + wn.x * hz) * d; v.y += (rd.y * (1 - hz) + wn.y * hz) * d; v.z += (dz * (1 - hz) + wn.z * hz) * d;
        }
      }
      if (pel) {
        // the trousers' hips in the hips' frame: keep the jacket outside them
        hp.copy(v).applyMatrix4(_pu.Mi);
        if (hp.y > pel.y0 && hp.y < pel.y1) {
          const yy = Math.max(hp.y, 0.8), sz = ctx.depth + pel.off * 0.6, cz = ctx.czf(yy), ex = hp.x, ez = (hp.z - cz) / sz, rc = Math.hypot(ex, ez);
          const need = ctx.tr(yy) + pel.off + ctx.radial(Math.max(yy, 0.86), Math.atan2(ex, ez));
          if (rc > 1e-6 && rc < need) { const f = need / rc; hp.x = ex * f; hp.z = cz + ez * f * sz; v.copy(hp.applyMatrix4(_pu.M)); }
        }
      }
      a[i] = v.x; a[i + 1] = v.y; a[i + 2] = v.z;
    }
    pos.needsUpdate = true; pu.mesh.geometry.computeVertexNormals(); pu.mesh.geometry.computeBoundingSphere(); pu.dirty = true;
  }
}
const HIP_BLEND = [0.92, 0.99];   // the skin switches from hips to chest at about 0.97
function addPusher(ctx, mesh, space, margin, yMax, pelvis = null, blend = null) {
  mesh.userData.dynamic = true;
  const pu = { mesh, base: mesh.geometry.attributes.position.array.slice(), space, margin, yMax, pelvis, blend, dirty: false };
  ctx.pushers.push(pu); (ctx.cur.pushers || (ctx.cur.pushers = [])).push(pu);
}

// a prop for a clip: a glass or a phone in the clip's hand, a rod, or a box carried in both hands
function buildClipProp(ctx, spec) {
  const { THREE } = ctx, a = ctx.arms[spec.hand], k = ctx.handK, s = a.s;
  if (spec.type === 'glass') {
    const g = buildGlass(THREE, '#8e1f35'); g.quaternion.setFromUnitVectors(V(THREE, 0, 1, 0), V(THREE, s, 0, 0)); g.position.set(-s * 0.045, -0.078 * k, 0.03 * k); ctx.add(a.hand, g);
  } else if (spec.type === 'phone' && spec.mode === 'text') {
    const g = new THREE.Group(); ctx.add(ctx.upper, g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.145, 0.009), toonMat(THREE, '#2b2d33')); g.add(body);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.128), new THREE.MeshBasicMaterial({ color: '#8fc9e8' })); scr.position.z = 0.0052; g.add(scr);
    const M = new THREE.Matrix4();
    ctx.cur.update = () => { const P = ctx.phonePose; g.visible = !!P; if (!P) return; M.makeBasis(P.r, P.u, P.n); g.quaternion.setFromRotationMatrix(M); g.position.copy(P.C); };
  } else if (spec.type === 'phone') {
    const g = new THREE.Group(); g.position.set(0, -0.07 * k, 0.018 * k); ctx.add(a.hand, g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.14, 0.009), toonMat(THREE, '#2b2d33')); g.add(body);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.124), new THREE.MeshBasicMaterial({ color: '#8fc9e8' })); scr.position.z = 0.0052; g.add(scr);
  } else if (spec.type === 'rod') {
    const g = new THREE.Group(); g.position.set(0, -0.075 * k, 0.02 * k); g.quaternion.setFromUnitVectors(V(THREE, 0, 1, 0), V(THREE, s, 0.2, 0.35).normalize()); ctx.add(a.hand, g);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, 1.7, 8), toonMat(THREE, '#6b4a2e')); rod.position.y = 0.75; g.add(rod);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 10), toonMat(THREE, '#2b2d33')); grip.position.y = -0.02; g.add(grip);
  } else if (SET_PROPS[spec.type]) {
    const n0 = ctx.cur.objs.length; SET_PROPS[spec.type](ctx, spec);
    for (const [, o] of ctx.cur.objs.slice(n0)) o.name = o.name || 'prop-' + spec.type;   // for tests and debugging
  } else if (spec.type === 'box') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.3), toonMat(THREE, '#c8a06a')); ctx.add(ctx.upper, box); box.userData.dynamic = true;
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.03, 0.31), toonMat(THREE, '#e8d4a8')); box.add(tape);
    const L = ctx.arms.left, Rr = ctx.arms.right, p1 = V(THREE, 0, 0, 0), p2 = V(THREE, 0, 0, 0);
    ctx.cur.update = () => {
      ctx.upper.updateMatrixWorld(true);
      L.hand.getWorldPosition(p1); Rr.hand.getWorldPosition(p2); ctx.upper.worldToLocal(p1); ctx.upper.worldToLocal(p2);
      box.position.copy(p1).add(p2).multiplyScalar(0.5); box.position.y -= 0.06 * k; box.position.z += 0.02;
      const w = Math.max(0.2, p1.distanceTo(p2) - 0.05); box.scale.set(w / 0.36, 1, 1);
    };
  }
}

// ---------- Breneland set pieces: props and scenery that make each game action read ----------
// Built with the clip (so they get outlines and go when the clip stops) in the person's own frame (floor at y = 0,
// facing +z); placed from the clip's own data: where the hips go, where the hands are.
const clipHip = (ctx, clip, i) => { const L = clip.layout || CLIP_LAYOUT, d = clip.data, H = 0.86 * ctx.legK; return [d[i * L] * H, d[i * L + 1] * H, d[i * L + 2] * H]; };
// the frame where one hand moves fastest (a release), from the arm directions in the chest frame
function handPeak(ctx, clip, side, mode = 'speed') {
  const L = clip.layout || CLIP_LAYOUT, d = clip.data, o = side === 'left' ? 15 : 31, a = ctx.arms[side];
  const pos = (i) => { const b = i * L + o; return [d[b] + d[b + 3] * a.Lu + d[b + 6] * a.Lf, d[b + 1] + d[b + 4] * a.Lu + d[b + 7] * a.Lf, d[b + 2] + d[b + 5] * a.Lu + d[b + 8] * a.Lf]; };
  let best = 0, bi = 0;
  for (let i = 1; i < clip.frames; i++) {
    const p = pos(i), q = pos(i - 1), v = mode === 'reach' ? Math.hypot(p[0], p[1] - 0.3, p[2] + 0.2) : Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    if (v > best) { best = v; bi = i; }
  }
  return bi / clip.fps;
}
const _sp = {};
function worldIn(ctx, obj, out) { obj.getWorldPosition(out); return ctx.body.parent.worldToLocal(out); }
const SET_PROPS = {
  // a frisbee in the hand that leaves it at the throw and flies off; for the catch it flies in and lands in the hands
  frisbee(ctx, spec) { flyer(ctx, spec, 'disc'); },
  ball(ctx, spec) { flyer(ctx, spec, 'ball'); },
  // a low fence (Jump Over) or a vaulting box, across the path where the hips are highest
  fence(ctx, spec) {
    const { THREE } = ctx, clip = spec.clip, root = ctx.body.parent, H = 0.86 * ctx.legK;
    let top = -9, zi = 0; for (let i = 0; i < clip.frames; i++) { const y = clipHip(ctx, clip, i)[1]; if (y > top) { top = y; zi = i; } }
    const z = clipHip(ctx, clip, zi)[2] + 0.1, vault = /Vault/.test(clip.name), h = clamp(H * (vault ? 1.05 : 1.0) + top * 0.25, 0.45, 1.05);
    const g = new THREE.Group(); g.position.set(0, 0, z); ctx.add(root, g);
    if (vault) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, h, 0.6), toonMat(THREE, '#c98d4a')); b.position.y = h / 2; g.add(b);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.05, 0.64), toonMat(THREE, '#e0a960')); lid.position.y = h; g.add(lid);
    } else {
      const wood = toonMat(THREE, '#f4f1e8');
      for (const x of [-0.9, -0.3, 0.3, 0.9]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.07), wood); p.position.set(x, h / 2, 0); g.add(p); }
      for (const y of [h * 0.35, h * 0.85]) { const r = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.07, 0.04), wood); r.position.set(0, y, 0.04); g.add(r); }
    }
  },
  // a ladder in front of the hands; its rungs are spaced to the clip's own climb so the hands land on them
  ladder(ctx, spec) {
    const { THREE } = ctx, clip = spec.clip, root = ctx.body.parent, H = 0.86 * ctx.legK;
    let lo = 9, hi = -9; for (let i = 0; i < clip.frames; i++) { const y = clipHip(ctx, clip, i)[1]; lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const step = Math.max(0.12, (hi - lo) / 2), g = new THREE.Group(); ctx.add(root, g);
    const wood = toonMat(THREE, '#a8743f');
    for (const x of [-0.23, 0.23]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.6, 0.06), wood); r.position.set(x, 1.8, 0); g.add(r); }
    const rungs = []; for (let y = step; y < 3.5; y += step) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.46, 8), wood); r.rotation.z = Math.PI / 2; r.position.set(0, y, 0); g.add(r); rungs.push(r); }
    g.userData.placed = false; const hp = V(THREE, 0, 0, 0);
    ctx.cur.update = () => {
      if (g.userData.placed) return; g.userData.placed = true;
      // the rails stand just in front of the hands; the rungs line up with the hands' height
      const a = worldIn(ctx, ctx.arms.left.hand, V(THREE, 0, 0, 0)), b = worldIn(ctx, ctx.arms.right.hand, hp);
      g.position.z = Math.max(a.z, b.z) + 0.02; const hy = Math.max(a.y, b.y) - 0.02; g.position.y = ((hy % step) + step) % step - step;
    };
  },
  // a wall whose top edge is where the hands grip at the start (hang, freehang and climb up)
  wall(ctx, spec) {
    const { THREE } = ctx, root = ctx.body.parent, g = new THREE.Group(); ctx.add(root, g);
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1, 0.6), toonMat(THREE, '#c9c1b2')); m.position.set(0, 0.5, 0.3); g.add(m);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.06, 0.66), toonMat(THREE, '#b2a998')); cap.position.set(0, 1.0, 0.3); g.add(cap);
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.01), toonMat(THREE, '#b2a998')); b.position.set(-0.9 + (i % 3) * 0.8 + (i > 2 ? 0.4 : 0), 0.3 + Math.floor(i / 3) * 0.35, 0.002 - 0.0); g.add(b); }
    g.userData.placed = false; const hp = V(THREE, 0, 0, 0);
    ctx.cur.update = () => {
      if (g.userData.placed) return; g.userData.placed = true;
      const a = worldIn(ctx, ctx.arms.left.hand, V(THREE, 0, 0, 0)), b = worldIn(ctx, ctx.arms.right.hand, hp), top = Math.max(0.6, Math.max(a.y, b.y) - 0.03);
      g.scale.y = top; g.position.z = Math.max(a.z, b.z) - 0.06;
    };
  },
  // water: a flat blue surface at chest height (neck height when treading) with a few ripples; the body below shows through it tinted
  water(ctx, spec) {
    const { THREE } = ctx, root = ctx.body.parent, g = new THREE.Group(); ctx.add(root, g);
    const surf = new THREE.Mesh(new THREE.CircleGeometry(1.7, 48), new THREE.MeshBasicMaterial({ color: '#5fb7e6', transparent: true, opacity: 0.72, depthWrite: false }));
    surf.rotation.x = -Math.PI / 2; surf.renderOrder = 2; g.add(surf);
    const deep = new THREE.Mesh(new THREE.CircleGeometry(1.7, 48), new THREE.MeshBasicMaterial({ color: '#2f7fb8' })); deep.rotation.x = -Math.PI / 2; deep.position.y = 0.004; ctx.add(root, deep);
    const rings = []; for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: '#e8f6ff', transparent: true, opacity: 0.6, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.006; r.renderOrder = 3; g.add(r); rings.push(r); }
    const tread = /Treading/.test(spec.clip.name), hp = V(THREE, 0, 0, 0);
    let level = null;
    ctx.cur.update = (t) => {
      const h = worldIn(ctx, ctx.head, hp), u = worldIn(ctx, ctx.upper, V(THREE, 0, 0, 0));
      if (level == null) level = tread ? h.y - 0.1 * ctx.head.scale.y : Math.max(u.y, h.y - 0.22 * ctx.head.scale.y);
      g.position.y = level; deep.position.y = 0.004;
      rings.forEach((r, i) => { const k = ((t * 0.6 + i / 3) % 1); r.scale.setScalar(0.25 + k * 0.6); r.material.opacity = 0.6 * (1 - k); r.position.x = h.x; r.position.z = h.z; });
    };
  },
  // a tire on a rope from a branch: the branch sits at the centre of the arc the hips swing through, the rope runs from it
  // through the hands (they hold it) to the tire under the hips
  swing(ctx, spec) {
    const { THREE } = ctx, root = ctx.body.parent, clip = spec.clip, g = new THREE.Group(); ctx.add(root, g);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.09, 12, 28), toonMat(THREE, '#2d2b2c')); g.add(tire); tire.userData.dynamic = true;
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 6), toonMat(THREE, '#c9a76b')); ctx.add(root, rope); rope.userData.dynamic = true;
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3, 8), toonMat(THREE, '#7a5a3a')); branch.rotation.z = Math.PI / 2; ctx.add(root, branch); branch.userData.dynamic = true;
    // centre of the circle through the first, middle and last hip positions (in y and z)
    const H = 0.86 * ctx.legK, P = [0, (clip.frames - 1) >> 1, clip.frames - 1].map((i) => { const h = clipHip(ctx, clip, i); return [h[2], h[1] + H]; });
    const [[ax, ay], [bx, by], [cx, cy]] = P, dd = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    let pz = 0, py = 4;
    if (Math.abs(dd) > 1e-6) { pz = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / dd; py = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / dd; }
    const pivot = V(THREE, 0, Math.max(py, 2.4), pz); branch.position.copy(pivot); branch.position.y += 0.1;
    const hp = V(THREE, 0, 0, 0), up = V(THREE, 0, 1, 0), d = V(THREE, 0, 0, 0);
    ctx.cur.update = () => {
      const h = worldIn(ctx, ctx.hips, hp); h.y += H * 0.92 - 0.1;
      tire.position.copy(h); d.copy(pivot).sub(h).normalize(); tire.quaternion.setFromUnitVectors(V(THREE, 0, 0, 1), d); tire.rotateX(Math.PI / 2);
      const len = pivot.distanceTo(h); rope.position.copy(pivot).add(h).multiplyScalar(0.5); rope.scale.set(1, len, 1); rope.quaternion.setFromUnitVectors(up, d);
    };
  },
  // a towel on the floor where the body lies
  towel(ctx, spec) {
    const { THREE } = ctx, root = ctx.body.parent, clip = spec.clip, last = clipHip(ctx, clip, clip.frames - 1);
    const g = new THREE.Group(); g.position.set(last[0], 0.008, last[2]); ctx.add(root, g);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.012, 1.9), toonMat(THREE, '#e86f6a')); g.add(t);
    for (const z of [-0.7, 0.7]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.81, 0.014, 0.12), toonMat(THREE, '#fbf4e6')); s.position.z = z; g.add(s); }
    g.userData.placed = false; const hp = V(THREE, 0, 0, 0), hd = V(THREE, 0, 0, 0);
    ctx.cur.update = () => {
      if (!/Laying/.test(clip.name) || g.userData.placed) return; g.userData.placed = true;
      // lying already: line the towel up from the hips to the head
      worldIn(ctx, ctx.hips, hp); worldIn(ctx, ctx.head, hd); g.position.set((hp.x + hd.x) / 2, 0.008, (hp.z + hd.z) / 2); g.rotation.y = Math.atan2(hd.x - hp.x, hd.z - hp.z);
    };
  },
  // a crate in front of the hands
  crate(ctx, spec) {
    const { THREE } = ctx, root = ctx.body.parent, g = new THREE.Group(); ctx.add(root, g);
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.6), toonMat(THREE, '#c8a06a')); c.position.y = 0.225; g.add(c);
    for (const y of [0.07, 0.38]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.62), toonMat(THREE, '#a9824f')); sl.position.y = y; g.add(sl); }
    const a = V(THREE, 0, 0, 0), b = V(THREE, 0, 0, 0);
    ctx.cur.update = () => { worldIn(ctx, ctx.arms.left.hand, a); worldIn(ctx, ctx.arms.right.hand, b); g.position.set((a.x + b.x) / 2, 0, Math.max(a.z, b.z) + 0.3); };
  },
};
// something thrown (a frisbee or a ball): in the hand until the release, then it flies off forward; for a catch it flies in
function flyer(ctx, spec, kind) {
  const { THREE } = ctx, clip = spec.clip, root = ctx.body.parent, catching = /Catch/.test(clip.name);
  const side = catching ? 'right' : (clip.hand === 'left' ? 'left' : 'right');
  const g = new THREE.Group(); ctx.add(root, g);
  const obj = kind === 'disc' ? new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.025, 28), toonMat(THREE, '#ff7a3d')) : new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), toonMat(THREE, '#f2d34a'));
  g.add(obj); obj.userData.dynamic = true;
  if (kind === 'disc') { const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 6, 28), toonMat(THREE, '#e05a22')); rim.rotation.x = Math.PI / 2; g.add(rim); }
  const tr = catching ? handPeak(ctx, clip, side, 'reach') : handPeak(ctx, clip, side), hand = V(THREE, 0, 0, 0), from = V(THREE, 0, 0, 0), fwd = V(THREE, 0, 0, 0);
  ctx.flyer = { tr, side, held: true };
  ctx.cur.update = () => {
    const ct = ((ctx.clipT % clip.dur) + clip.dur) % clip.dur, a = ctx.arms[side];
    worldIn(ctx, a.hand, hand); hand.y -= 0.05 * ctx.handK;
    if (catching) {
      if (ct < tr) { const k = tr - ct; g.position.copy(hand).add(fwd.set(0.4 * k, 0.6 * k - 1.2 * k * k, 7 * k)); ctx.flyer.held = false; }
      else { g.position.copy(hand); ctx.flyer.held = true; }
      g.visible = ct > tr - 0.9;
    } else if (ct < tr) { g.position.copy(hand); from.copy(hand); ctx.flyer.held = true; g.visible = true; }
    else {
      const k = ct - tr; ctx.flyer.held = false;
      g.position.copy(from).add(fwd.set(0.6 * k, (kind === 'disc' ? 1.2 : 3) * k - (kind === 'disc' ? 0.6 : 4.9) * k * k, 7.5 * k));
      g.visible = k < 1.6;
    }
    obj.rotation.y = ct * 25; if (kind === 'disc') g.rotation.x = 0.15;
  };
}
// hands close on what they hold: rungs, ledges, the rope, the rod, a frisbee or ball until it leaves the hand
function propGrip(ctx, clip, w) {
  const p = clip.prop, THREE = ctx.THREE;
  if (p === 'ladder' || p === 'wall' || p === 'swing') { for (const a of Object.values(ctx.arms)) setGrip(THREE, a, GRIPS.hold, w); }
  else if (p === 'rod') setGrip(THREE, ctx.arms[clip.hand] || ctx.arms.right, GRIPS.hold, w);
  else if ((p === 'frisbee' || p === 'ball') && ctx.flyer && ctx.flyer.held) setGrip(THREE, ctx.arms[ctx.flyer.side], GRIPS.hold, w);
}

// phones: the texting clip holds the phone in front of the chest in both hands, screen toward the face, head tipped
// down to it; the call clip holds it to the ear, palm to the cheek. Applied over the clip's arms.
const _ph = {};
function phoneHold(ctx, clip, w) {
  const text = /Texting/.test(clip.name), call = /Cell Phone/.test(clip.name);
  if (!text && !call) return;
  const THREE = ctx.THREE;
  if (!_ph.C) Object.assign(_ph, { C: new THREE.Vector3(), n: new THREE.Vector3(), u: new THREE.Vector3(), r: new THREE.Vector3(), e: new THREE.Vector3(), T: new THREE.Vector3(), F: new THREE.Vector3(), N: new THREE.Vector3(), P: new THREE.Vector3(), q: new THREE.Quaternion() });
  const { head, HR } = ctx, hs = head.scale.x;
  if (text) {
    head.rotateX(0.34 * w);
    const C = _ph.C.set(0, ctx.shoulderY - 0.9 - 0.2 * ctx.armK, 0.23 + 0.03 * ctx.b);   // chest height, in front
    _ph.e.set(0, 0.02 * hs, HR.z * hs).applyQuaternion(head.quaternion).add(head.position);
    const n = _ph.n.copy(_ph.e).sub(C).normalize(), u = _ph.u.set(0, 1, 0).addScaledVector(n, -n.y).normalize(), r = _ph.r.crossVectors(u, n);
    ctx.phonePose = { C: C.clone(), n: n.clone(), u: u.clone(), r: r.clone() };
    for (const a of Object.values(ctx.arms)) {
      const s = a.s;
      _ph.T.copy(C).addScaledVector(r, -s * 0.05).addScaledVector(u, -0.085).addScaledVector(n, -0.022);
      _ph.F.copy(u).add(_ph.P.set(-s * 0.4, 0, 0)).normalize();
      _ph.e.copy(_ph.T); _ph.T.copy(a.path.W).lerp(_ph.e, w);
      solveArm(THREE, a, _ph.T, _ph.P.set(s * 0.7, -1, -0.4).normalize(), _ph.F, n);
      setGrip(THREE, a, GRIPS.text, w);
    }
  } else {
    const a = ctx.arms[clip.hand] || ctx.arms.right, s = a.s;
    _ph.e.set(s * HR.x * 1.02 * hs, -0.02 * hs, -0.005 * hs).applyQuaternion(head.quaternion).add(head.position);
    _ph.C.copy(_ph.e).add(_ph.P.set(s * 0.035, -0.1, 0.035));
    _ph.T.copy(a.path.W).lerp(_ph.C, w);
    _ph.F.set(-s * 0.15, 0.95, -0.25).normalize(); _ph.N.set(-s, 0, 0.1).normalize();
    _ph.F.applyQuaternion(head.quaternion); _ph.N.applyQuaternion(head.quaternion);
    solveArm(THREE, a, _ph.T, _ph.P.set(s, -0.6, -0.4).normalize(), _ph.F, _ph.N);
    setGrip(THREE, a, GRIPS.call, w);
  }
}
function setGrip(THREE, a, G, w) {
  a.joints.forEach((j, i) => { j.base.rotation.x += (-G.f[i][0] - j.base.rotation.x) * w; j.tip.rotation.x += (-G.f[i][1] - j.tip.rotation.x) * w; });
  const T = a.joints.thumb; if (!T) return;
  if (!_ph.qt) Object.assign(_ph, { qt: new THREE.Quaternion(), dn: new THREE.Vector3(0, -1, 0), td: new THREE.Vector3() });
  _ph.qt.setFromUnitVectors(_ph.dn, _ph.td.set(T.s * G.th[0], G.th[1], G.th[2]).normalize());
  T.th.quaternion.slerp(_ph.qt, w); T.tt.rotation.x += (-G.tb - T.tt.rotation.x) * w;
}

// a simple chair for the sitting clips: the seat at the clip's lowest hip height, set back under the hips
function buildChair(ctx, clip) {
  const { THREE } = ctx, H = 0.86 * ctx.legK, d = clip.data, L = clip.layout || CLIP_LAYOUT;
  let lo = 0, hy = 0, hz = 0;
  for (let i = 0; i < clip.frames; i++) if (d[i * L + 1] < lo) { lo = d[i * L + 1]; hy = lo; hz = d[i * L + 2]; }
  const floor = ctx.lift, seat = H * (1 + hy) - 0.1 * ctx.legK + floor, z = H * hz - 0.06;
  const g = new THREE.Group(); g.position.set(0, 0, z); ctx.add(ctx.body, g);
  const m = toonMat(THREE, '#b98a5a'), m2 = toonMat(THREE, '#8a6440');
  const seatM = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.46), m); seatM.position.y = seat - 0.025; g.add(seatM);
  for (const [x, zz] of [[-0.21, -0.19], [0.21, -0.19], [-0.21, 0.19], [0.21, 0.19]]) {
    const h = seat - 0.05 - floor, leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, 0.04), m2); leg.position.set(x, floor + h / 2, zz); g.add(leg);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.04), m); back.position.set(0, seat + 0.25, -0.22); g.add(back);
}

// ---------- arms: poses and a two-bone solver ----------
// A pose is a wrist target T, an elbow pole P (the way the elbow points), the finger direction F and
// the palm normal N, all in the upper-body frame (body coordinates, y measured from the waist pivot at 1.0).
function armPose(THREE, name, s, d) {
  const n = (x, y, z) => V(THREE, x, y, z).normalize();
  const reach = d.Lu + d.Lf;
  switch (name) {
    case 'raise': return { T: V(THREE, s * 0.12, 0.28, 0.17), P: n(s * 0.8, -1, -0.3), F: n(-s * 0.08, 1, 0.08), N: n(-s * 0.25, 0, 1) };
    case 'hip': return { T: V(THREE, s * (d.hipW + 0.05), 0.0, -0.015), P: n(s, 0.15, -0.55), F: n(-s * 0.25, -0.55, 0.8), N: n(-s, 0.05, 0) };
    case 'chin': return { T: V(THREE, s * 0.06, 0.39, 0.2), P: n(s * 0.55, -0.7, 0.5), F: n(-s * 0.15, 1, -0.3), N: n(-s * 0.35, 0.1, -1) };
    case 'hold': return { T: V(THREE, s * 0.15, 0.15, 0.2), P: n(s * 0.5, -1, -0.6), F: n(-s * 0.35, 0.05, 1), N: n(-s, 0, 0.2) };
    case 'toast': return { T: V(THREE, s * 0.18, 0.37, 0.17), P: n(s * 0.75, -1, -0.4), F: n(-s * 0.35, 0.1, 1), N: n(-s, 0, 0.2) };
    default: {
      const out = 0.05 + 0.03 * d.b + (d.skirt ? 0.065 : 0) + (d.outer ? 0.022 : 0);
      return { T: V(THREE, s * (d.shoulderX + out), d.shoulderY - 1.0 - reach * 0.965, d.skirt ? 0.06 : 0.035), P: n(s * 0.35, 0, -1), F: n(s * 0.04, -1, 0.07), N: n(-s, 0, 0.12) };
    }
  }
}

const _q = {};
function solveArm(THREE, a, T, P, F, N) {
  const q = _q.v || (_q.v = { d: V(THREE, 0, 0, 0), e: V(THREE, 0, 0, 0), u: V(THREE, 0, 0, 0), f: V(THREE, 0, 0, 0), pp: V(THREE, 0, 0, 0),
    down: V(THREE, 0, -1, 0), qU: new THREE.Quaternion(), qF: new THREE.Quaternion(), qH: new THREE.Quaternion(), m: new THREE.Matrix4(),
    x: V(THREE, 0, 0, 0), y: V(THREE, 0, 0, 0), z: V(THREE, 0, 0, 0) });
  const S0 = a.sh.position, Lu = a.Lu, Lf = a.Lf;
  q.d.subVectors(T, S0); const dist = clamp(q.d.length(), Math.abs(Lu - Lf) + 0.01, Lu + Lf - 0.002); q.d.normalize();
  const A = Math.acos(clamp((Lu * Lu + dist * dist - Lf * Lf) / (2 * Lu * dist), -1, 1));
  q.pp.copy(P).addScaledVector(q.d, -P.dot(q.d)).normalize();
  q.e.copy(S0).addScaledVector(q.d, Math.cos(A) * Lu).addScaledVector(q.pp, Math.sin(A) * Lu);   // elbow
  q.u.subVectors(q.e, S0).normalize();
  q.f.copy(S0).addScaledVector(q.d, dist).sub(q.e).normalize();
  q.qU.setFromUnitVectors(q.down, q.u); a.sh.quaternion.copy(q.qU);
  q.qF.setFromUnitVectors(q.down, q.f); a.el.quaternion.copy(q.qU).invert().multiply(q.qF);
  // hand: fingers along F (canonical -Y), palm along N (canonical +Z); no F: in line with the forearm
  if (!F) F = q.f;
  q.y.copy(F).negate(); q.z.copy(N).addScaledVector(q.y, -N.dot(q.y)).normalize(); q.x.crossVectors(q.y, q.z);
  q.m.makeBasis(q.x, q.y, q.z); q.qH.setFromRotationMatrix(q.m);
  a.hand.quaternion.copy(q.qF).invert().multiply(q.qH);
  const P2 = a.path; P2.S.copy(S0); P2.E.copy(q.e); P2.W.copy(S0).addScaledVector(q.d, dist); P2.u.copy(q.u); P2.f.copy(q.f); P2.F.copy(F); P2.X.copy(q.x);
}

// A tube along the arm path (shoulder - elbow - wrist - a little into the hand), rebuilt each frame.
// The elbow and the wrist are rounded with a short curve; the cross-section is an ellipse whose width
// lies along the hand's palm axis, so the wrist is flat and runs straight into the back of the hand.
function armTube(THREE, { Lu, Lf, ext, from, to, rings, rad, segs = 18 }) {
  const n = rings + 1, pos = new Float32Array(n * (segs + 1) * 3), idx = [];
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * (segs + 1) + j, c = a + segs + 1; idx.push(a, a + 1, c, a + 1, c + 1, c);   // wound so the normals face out
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
  const ts = Array.from({ length: n }, (_, i) => from + (to - from) * i / rings);
  const C = ts.map(() => new THREE.Vector3()), A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), wd = new THREE.Vector3(), th = new THREE.Vector3();
  const ce = Math.min(0.05, Lu * 0.2), cw = 0.018;
  const raw = (P, t, out) => {
    if (t <= Lu) return out.copy(P.S).addScaledVector(P.u, t);
    if (t <= Lu + Lf) return out.copy(P.E).addScaledVector(P.f, t - Lu);
    return out.copy(P.W).addScaledVector(P.F, t - Lu - Lf);
  };
  const bez = (a, b, c, k, out) => out.copy(a).multiplyScalar((1 - k) * (1 - k)).addScaledVector(b, 2 * k * (1 - k)).addScaledVector(c, k * k);
  const point = (P, t, out) => {
    if (Math.abs(t - Lu) < ce) { raw(P, Lu - ce, A); raw(P, Lu + ce, B); return bez(A, P.E, B, (t - Lu + ce) / (2 * ce), out); }
    const tw = Lu + Lf;
    if (Math.abs(t - tw) < cw) { raw(P, tw - cw, A); raw(P, tw + cw, B); return bez(A, P.W, B, (t - tw + cw) / (2 * cw), out); }
    return raw(P, t, out);
  };
  return {
    geo, ts, segs, Lu, Lf, ce, cw,
    update(P) {
      for (let i = 0; i < n; i++) point(P, ts[i], C[i]);
      let o = 0;
      for (let i = 0; i < n; i++) {
        T.subVectors(C[Math.min(n - 1, i + 1)], C[Math.max(0, i - 1)]).normalize();
        wd.copy(P.X).addScaledVector(T, -P.X.dot(T)); if (wd.lengthSq() < 1e-8) wd.set(1, 0, 0); wd.normalize();
        th.crossVectors(T, wd);
        const [rw, rt] = rad(ts[i]);
        for (let j = 0; j <= segs; j++) {
          const ph = TAU * j / segs, cx = Math.cos(ph) * rw, cy = Math.sin(ph) * rt;
          pos[o++] = C[i].x + wd.x * cx + th.x * cy; pos[o++] = C[i].y + wd.y * cx + th.y * cy; pos[o++] = C[i].z + wd.z * cx + th.z * cy;
        }
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere(); geo.boundingBox = null;
    },
  };
}

function blinkAt(u, at) { const d = u - at; return d >= 0 && d < 0.16 ? Math.sin(Math.PI * d / 0.16) : 0; }

// ---------- hands ----------
// A stylised hand: a soft palm, four two-part fingers side by side and a two-part thumb, all capsules.
// Built with the fingers down (-Y), the palm facing +Z and the thumb on the +X side for s = 1 (mirrored for s = -1).
// curl 0 is an open flat hand, about 0.4 relaxed, 0.9 holding something.
// Grips: per finger [base curl, tip curl] for index, middle, ring, little; the thumb's direction (x toward the thumb side,
// y along the fingers, z out of the palm) and its tip bend. Hold: index and middle round a stem, ring and little tucked
// more, thumb across the front. Hip: fingers resting flat, thumb back. Chin: index along the jaw, the rest curled under.
export const GRIPS = {
  rest: { f: [[0.36, 0.42], [0.4, 0.46], [0.46, 0.5], [0.5, 0.55]], th: [0.28, -0.85, 0.5], tb: 0.4 },
  raise: { f: [[0.06, 0.08], [0.06, 0.08], [0.08, 0.1], [0.1, 0.12]], th: [0.55, -0.7, 0.3], tb: 0.15 },
  hold: { f: [[1.05, 1.25], [1.15, 1.35], [1.3, 1.45], [1.4, 1.5]], th: [-0.05, -0.62, 0.8], tb: 0.75 },
  hip: { f: [[0.18, 0.2], [0.2, 0.22], [0.24, 0.26], [0.28, 0.3]], th: [0.45, -0.55, -0.55], tb: 0.2 },
  chin: { f: [[0.25, 0.2], [1.15, 1.3], [1.25, 1.4], [1.35, 1.45]], th: [0.35, -0.7, 0.55], tb: 0.5 },
};
GRIPS.toast = GRIPS.hold;
// a phone cradled in both hands, thumbs over the screen; a phone held to the ear
GRIPS.text = { f: [[0.55, 0.5], [0.6, 0.55], [0.66, 0.58], [0.72, 0.6]], th: [-0.35, -0.65, 0.68], tb: 0.25 };
GRIPS.call = { f: [[0.5, 0.45], [0.55, 0.5], [0.6, 0.55], [0.66, 0.55]], th: [0.1, -0.8, 0.6], tb: 0.3 };

// A stylised hand: a soft palm, four two-part fingers side by side and a two-part thumb, all capsules.
// Built with the fingers down (-Y), the palm facing +Z and the thumb on the +X side for s = 1 (mirrored for s = -1).
export function buildHand(THREE, mat, s = 1, k = 1, grip = 'rest') {
  const G = typeof grip === 'string' ? (GRIPS[grip] || GRIPS.rest) : grip;
  const group = new THREE.Group(), joints = []; let fingers = 0;
  ellipsoid(THREE, 0.031 * k, 0.04 * k, 0.0125 * k, mat, group, s * 0.001 * k, -0.04 * k, 0.001 * k, 20, 14);   // palm
  const seg = (r, L) => { const g = new THREE.CapsuleGeometry(r, L, 4, 10); g.translate(0, -L / 2, 0); return g; };
  const F = [[0.0228, 0.041, -0.072, 0.0068], [0.0076, 0.046, -0.075, 0.007], [-0.0076, 0.043, -0.074, 0.0067], [-0.0222, 0.035, -0.069, 0.006]];
  F.forEach(([x, len, y, r], i) => {
    const [c1, c2] = G.f[i];
    const base = new THREE.Group(); base.position.set(s * x * k, y * k, 0.002 * k); group.add(base);
    base.rotation.set(-c1, 0, i === 3 ? s * 0.04 : 0);
    const L1 = len * 0.55 * k, L2 = len * 0.42 * k;
    base.add(new THREE.Mesh(seg(r * k, L1), mat));
    const tip = new THREE.Group(); tip.position.y = -L1; tip.rotation.x = -c2; base.add(tip);
    tip.add(new THREE.Mesh(seg(r * 0.95 * k, L2), mat)); fingers++;
    joints.push({ base, tip, c1, c2 });
  });
  const th = new THREE.Group(); th.position.set(s * 0.027 * k, -0.026 * k, 0.008 * k); group.add(th);
  th.quaternion.setFromUnitVectors(V(THREE, 0, -1, 0), V(THREE, s * G.th[0], G.th[1], G.th[2]).normalize());
  const r = 0.0085 * k; th.add(new THREE.Mesh(seg(r, 0.024 * k), mat));
  const tt = new THREE.Group(); tt.position.y = -0.024 * k; tt.rotation.set(-G.tb, 0, -s * 0.18); th.add(tt);
  tt.add(new THREE.Mesh(seg(r * 0.95, 0.02 * k), mat)); fingers++;
  joints.thumb = { th, tt, s, q0: th.quaternion.clone(), tb0: tt.rotation.x };
  return { group, fingers, joints };
}

// ---------- shoes ----------
// A shoe from a footprint: a sole with thickness, and an upper that is low at the toe, rises over the instep
// and stays up round the heel. Origin is under the ankle; the toe points +Z. flat: a low ballet flat with the foot showing.
export function buildShoe(THREE, { L = 0.26, W = 0.048, H = 0.055, sole = 0.014, color = '#3b302c', soleColor, flat = false, skin }) {
  const g = new THREE.Group();
  const zHeel = -0.27 * L, zToe = 0.73 * L;
  const zAt = (u) => zHeel + (u + 1) / 2 * (zToe - zHeel);            // u -1 heel .. +1 toe
  const se = (u, p) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), p)), 1 / p);
  const width = (u) => W * (0.8 + 0.2 * smoothstep(-0.9, 0.3, u)) * se(u, u > 0 ? 2.4 : 3.2);
  const height = (u) => H * (flat ? (0.55 + 0.25 * smoothstep(0.2, -0.6, u)) : (0.5 + 0.5 * smoothstep(0.85, -0.1, u))) * se(u, u > 0 ? 2.2 : 6);
  // upper: arches over the sole
  const up = surfacePatch(THREE, 40, 16, (uu, vv) => {
    const u = uu * 2 - 1, th = vv * Math.PI;
    return V(THREE, Math.cos(th) * width(u), sole + Math.sin(th) * height(u), zAt(u));
  });
  mesh(THREE, up, toonMat(THREE, color, { side: THREE.DoubleSide }), g);
  // sole: the footprint, extruded
  const fp = new THREE.Shape(); const n = 40;
  for (let i = 0; i <= n; i++) { const u = -1 + 2 * i / n; const x = width(u) * 1.06 + 0.002, z = zAt(u); i ? fp.lineTo(x, z) : fp.moveTo(x, z); }
  for (let i = n; i >= 0; i--) { const u = -1 + 2 * i / n; fp.lineTo(-(width(u) * 1.06 + 0.002), zAt(u)); }
  const sg = new THREE.ExtrudeGeometry(fp, { depth: sole, bevelEnabled: false, curveSegments: 4 });
  sg.rotateX(Math.PI / 2); sg.translate(0, sole, 0);
  mesh(THREE, sg, toonMat(THREE, soleColor || darken(THREE, color, 0.62)), g);
  if (flat && skin) ellipsoid(THREE, W * 0.72, 0.028, L * 0.33, skin, g, 0, sole + 0.012, L * 0.12);
  return g;
}

// ---------- props ----------
export function buildGlass(THREE, wine = '#8e1f35') {
  const g = new THREE.Group();
  const pts = [[0, 0], [0.03, 0], [0.03, 0.004], [0.005, 0.008], [0.004, 0.06], [0.012, 0.068], [0.03, 0.09], [0.036, 0.115], [0.032, 0.15]];
  const glassM = toonMat(THREE, '#eaf3f6', { side: THREE.DoubleSide, opacity: 0.5 });
  mesh(THREE, new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 28), glassM, g).renderOrder = 2;
  const wp = [[0, 0.07], [0.012, 0.07], [0.027, 0.09], [0.032, 0.112], [0, 0.112]];
  mesh(THREE, new THREE.LatheGeometry(wp.map(([x, y]) => new THREE.Vector2(x, y)), 28), toonMat(THREE, wine), g);
  return g;
}

// ---------- face ----------
function buildFacePart(ctx, F) {
  const { THREE, S, male, head } = ctx;
  const ink = F.ink || '#1d1513', hairCol = S.hair ? S.hair.color : '#3a2a22';
  const inkM = flatMat(THREE, ink), browM = flatMat(THREE, F.brows || darken(THREE, hairCol, 0.75));
  const ex = F.expression, place = ctx.place, bake = ctx.bake;
  const info = { eyes: 0, mouths: 0, blink: [] };
  const eyeYaw = male ? 0.34 : 0.33, eyeP = 0.02;
  const closed = ex === 'wince' || ex === 'closed' || ex === 'laugh';
  for (const s of [-1, 1]) {
    if (closed) {
      // closed eyes as bold arcs: a squeezed lid for a wince, a happy curve for a laugh
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.0145, 0.0036, 6, 20, Math.PI * 0.9), inkM);
      place(arc, s * eyeYaw, eyeP - (ex === 'wince' ? 0.04 : 0.03), 0.0015, Math.PI * 0.05 + (ex === 'wince' ? -s * 0.12 : 0));
      if (ex === 'wince') arc.scale.y = 0.75;
      bake(arc); info.eyes++;
      if (ex === 'wince') { const sq = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.0035), inkM); place(sq, s * (eyeYaw + 0.17), eyeP - 0.02, 0.0015, s * 0.5); bake(sq); }
    } else {
      const e = new THREE.Mesh(new THREE.CircleGeometry(1, 24), inkM);
      place(e, s * eyeYaw, eyeP, 0.0018); e.scale.set(0.0128, 0.0165, 1); e.userData.sy = 0.0165; info.blink.push(e); info.eyes++;
      const hl = new THREE.Mesh(new THREE.CircleGeometry(0.0042, 12), flatMat(THREE, '#ffffff'));
      place(hl, s * eyeYaw + 0.045, eyeP + 0.055, 0.0022); hl.userData.sy = 1; info.blink.push(hl);
    }
    const br = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.0082), browM);
    const tilt = { wince: s * -0.45, worried: s * -0.35, concerned: s * -0.2, smile: s * 0.12, laugh: s * 0.15, open: s * 0.1, neutral: s * 0.05, closed: 0 }[ex] ?? 0;
    place(br, s * (eyeYaw + 0.02), eyeP + (ex === 'wince' ? 0.33 : 0.32), 0.0015, tilt); bake(br);
    if (F.blush) { const bl = new THREE.Mesh(new THREE.CircleGeometry(0.017, 20), flatMat(THREE, F.blushColor || '#e98a7a', 0.4)); place(bl, s * 0.52, -0.22, 0.0013); bl.scale.y = 0.65; bake(bl, 0.0013); }
  }
  // nose: a soft bump a shade darker than the skin
  const np = ctx.surf(0, -0.24, 0);
  const nose = ctx.ell(0.0095, 0.018, 0.012, toonMat(THREE, darken(THREE, S.skin, 0.9)), head, np.p.x, np.p.y + 0.002, np.p.z - 0.004); nose.rotation.x = 0.35;
  // mouth
  const mp = -0.45;
  if (ex === 'laugh' || ex === 'open') {
    // an open smile: a dark D-shape with a band of teeth and a lip line round it (a little off the skin so it can move)
    const grp = new THREE.Group(); place(grp, 0, mp + 0.022, 0.0032);
    const o = new THREE.Mesh(new THREE.CircleGeometry(1, 24, Math.PI, Math.PI), flatMat(THREE, '#4a1720')); o.scale.set(0.024, 0.02, 1); grp.add(o);
    const tt = new THREE.Mesh(new THREE.PlaneGeometry(0.038, 0.0055), flatMat(THREE, '#fbf7f2')); tt.position.set(0, -0.0035, 0.0003); grp.add(tt);
    const lp = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0028, 6, 24, Math.PI), flatMat(THREE, F.lips || darken(THREE, S.skin, 0.62))); lp.rotation.z = Math.PI; lp.scale.y = 0.85; lp.position.z = 0.0004; grp.add(lp);
    grp.userData.sy = ex === 'laugh' ? 1 : 0.75; grp.scale.y = grp.userData.sy; info.openMouth = grp;
  } else if (F.lips) {
    const lm = flatMat(THREE, F.lips);
    const up = new THREE.Mesh(new THREE.CircleGeometry(1, 20, 0, Math.PI), lm); place(up, 0, mp, 0.0014); up.scale.set(0.023, 0.0085, 1); bake(up);
    const lo = new THREE.Mesh(new THREE.CircleGeometry(1, 20, Math.PI, Math.PI), lm); place(lo, 0, mp, 0.0014); lo.scale.set(0.022, 0.0115, 1); bake(lo);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.0028), flatMat(THREE, darken(THREE, F.lips, 0.55))); place(line, 0, mp, 0.0017); bake(line, 0.0017);
  } else {
    // a bold stroke: up for a smile, a small frown for a wince, nearly flat otherwise
    const smile = ex === 'smile', wince = ex === 'wince', arcA = smile ? Math.PI * 0.7 : Math.PI * 0.35, R = smile ? 0.021 : 0.04;
    // over a beard the ink stroke would vanish, so it takes a lip tone instead
    const onBeard = Math.max(ctx.cover(0, mp), ctx.cover(0, mp - 0.05)) > 0.0015;
    const m = new THREE.Mesh(new THREE.TorusGeometry(R, onBeard ? 0.0042 : 0.0036, 6, 24, arcA), flatMat(THREE, F.mouthColor || (onBeard ? '#c8737a' : ink)));
    place(m, 0, mp, 0.0015, smile ? Math.PI * 1.5 - arcA / 2 : Math.PI * 0.5 - arcA / 2);
    m.scale.y = smile ? 0.8 : wince ? 0.9 : 0.45;
    m.position.y += smile ? 0.004 : -R * Math.cos(arcA / 2) * m.scale.y - (wince ? 0.004 : 0);
    bake(m);
  }
  if (!info.openMouth) {
    const tm = new THREE.Group(); place(tm, 0, mp - 0.004, 0.0034 + ctx.cover(0, mp));
    const o = new THREE.Mesh(new THREE.CircleGeometry(1, 20), flatMat(THREE, '#4a1720')); o.scale.set(0.016, 0.011, 1); tm.add(o);
    tm.scale.y = 0.001; tm.visible = false; info.talkMouth = tm;
  }
  info.mouths = 1;
  ctx.faceInfo = info;
}

// ---------- hair ----------
function buildHair(ctx, H) {
  const { THREE, HR, head, hairRoot } = ctx;
  const col = H.color || '#3a2a22', m = toonMat(THREE, col, { side: THREE.DoubleSide });
  const style = H.style;
  if (style === 'none' || style === 'bald') return;
  if (style === 'buzz') {
    // close-cropped sides and back, bare on top: a band from temple round the back to temple
    ctx.headPatch(0.85, TAU - 0.85, () => -0.5, () => 0.42, (yaw, p, v, u) => 0.0012 + 0.0016 * smoothstep(0, 0.08, Math.min(u, 1 - u)) * smoothstep(0, 0.2, 1 - v),
      toonMat(THREE, col), head, 72, 16);
    return;
  }
  if (style === 'curly') {
    const cap = ctx.mesh(new THREE.SphereGeometry(1, 32, 20, 0, TAU, 0, Math.PI * 0.56), toonMat(THREE, darken(THREE, col, 0.82)), hairRoot, 0, 0.006, -0.004);
    cap.scale.set(HR.x * 1.06, HR.y * 1.02, HR.z * 1.06); cap.rotation.x = -0.6;
    const light = toonMat(THREE, H.color2 || new THREE.Color(col).lerp(new THREE.Color('#ffffff'), 0.3).getStyle()), dark = toonMat(THREE, col);
    const N = 150, ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 1.25, rr = Math.sqrt(Math.max(0, 1 - y * y)), th = ga * i;
      const v = V(THREE, Math.sin(th) * rr, y, Math.cos(th) * rr); v.applyAxisAngle(V(THREE, 1, 0, 0), -0.32);
      if (v.z > 0.45 && v.y < 0.62) continue;
      if (v.y < -0.18 || (v.z > 0.2 && v.y < 0.25)) continue;
      const k = 0.022 + 0.008 * ((i * 7) % 5) / 4;
      ctx.ell(k, k, k, i % 3 ? dark : light, hairRoot, v.x * HR.x * 1.08, v.y * HR.y * 1.04 + 0.006, v.z * HR.z * 1.08 - 0.004, 12, 9).userData.noOutline = true;
    }
    return;
  }
  if (style === 'swept' || style === 'short') {
    const sp = profile(THREE, [[-0.42, 0.98], [-0.1, 1.06], [0.3, 1.06], [0.6, 0.95], [0.85, 0.72], [1.05, 0.4], [1.17, 0.0]]);
    const gapS = (yN) => yN > 0.72 ? 0 : yN > 0.55 ? (0.72 - yN) / 0.17 * 1.25 : yN > 0.12 ? 1.25 : 1.25 + Math.min(1, (0.12 - yN) / 0.2) * 0.6;
    ctx.mesh(ringShell(THREE, { y0: -0.42 * HR.y, y1: 1.17 * HR.y, rings: 40, segs: 64,
      shape: (y) => ({ r: sp(y / HR.y) * HR.x, sz: HR.z / HR.x * 1.02, cz: -0.004 }), gap: (y) => gapS(y / HR.y) }), m, hairRoot);
    const sweep = H.sweep ?? 1;
    const q = ctx.ell(HR.x * 0.86, 0.04, 0.075, m, hairRoot, sweep * 0.012, HR.y * 0.9, HR.z * 0.35, 28, 18); q.rotation.set(0.35, 0, sweep * 0.14);
    const q2 = ctx.ell(0.05, 0.024, 0.04, m, hairRoot, -sweep * 0.03, HR.y * 0.74, HR.z * 0.7, 20, 14); q2.rotation.set(0.9, 0, -sweep * 0.45);
    for (const s of [-1, 1]) { const sb = ctx.mesh(new THREE.CapsuleGeometry(0.008, 0.03, 4, 8), m, hairRoot, s * HR.x * 0.96, 0.005, 0.02); sb.scale.z = 0.6; }
    return;
  }
  // bob, long and long curly: a shell around the head, open at the face
  const long = style === 'long' || style === 'longcurly', curly = style === 'longcurly';
  const bottomY = curly ? -2.05 : long ? -2.6 : (H.length ?? -0.62);
  const prof = profile(THREE, curly
    ? [[bottomY, 1.62], [-1.5, 1.5], [-0.8, 1.36], [-0.3, 1.27], [0.1, 1.24], [0.5, 1.16], [0.85, 0.9], [1.08, 0.48], [1.17, 0.0]]
    : long ? [[bottomY, 1.45], [-1.6, 1.32], [-0.8, 1.22], [-0.3, 1.18], [0.1, 1.17], [0.5, 1.1], [0.85, 0.86], [1.05, 0.45], [1.13, 0.0]]
      : [[bottomY, 1.30], [bottomY + 0.12, 1.25], [-0.3, 1.19], [0.1, 1.17], [0.5, 1.1], [0.85, 0.86], [1.05, 0.45], [1.13, 0.0]]);
  const face = (yN) => {
    if (yN > 0.42) return 0;
    const g = Math.min(1, (0.42 - yN) / 0.2) * (curly ? 0.92 : 1.0);
    if (curly) return yN < -0.7 ? g + Math.min(1, (-0.7 - yN) / 0.5) * 0.35 : g;
    return long && yN < -0.55 ? g + Math.min(1, (-0.55 - yN) / 0.3) * 0.75 : g;
  };
  const geo = ringShell(THREE, { y0: bottomY * HR.y, y1: (curly ? 1.17 : 1.13) * HR.y, rings: 56, segs: 64,
    shape: (y) => ({ r: prof(y / HR.y) * HR.x, sz: HR.z / HR.x * (curly ? 1.08 : 1.02), cz: -0.006 - (long ? Math.max(0, -y / HR.y - 0.8) * 0.02 : 0) }),
    gap: (y) => face(y / HR.y) });
  ctx.mesh(geo, m, hairRoot, 0, 0.004, 0);
  if (curly) {
    const p = geo.attributes.position, nrm = geo.attributes.normal;
    const light = toonMat(THREE, H.color2 || new THREE.Color(col).lerp(new THREE.Color('#ffffff'), 0.25).getStyle()), dark = toonMat(THREE, col);
    const sg = new THREE.SphereGeometry(1, 10, 8), grp = new THREE.Group(); grp.userData.noOutline = true; ctx.add(hairRoot, grp);
    for (let i = 0; i < p.count; i += 7) {
      const h = Math.sin(i * 12.9898) * 43758.5453, r = h - Math.floor(h);
      if (r < 0.25) continue;
      const c = new THREE.Mesh(sg, r > 0.78 ? light : dark);
      c.position.set(p.getX(i) + nrm.getX(i) * 0.006, p.getY(i) + 0.004 + nrm.getY(i) * 0.006, p.getZ(i) + nrm.getZ(i) * 0.006);
      c.scale.setScalar(0.016 + 0.012 * r); grp.add(c);
    }
  }
  if (H.fringe === 0) return;
  const fr = H.fringe ?? 1;
  const f1 = ctx.ell(HR.x * 0.82, 0.03, 0.05, m, hairRoot, fr * 0.024, HR.y * 0.58, HR.z * 0.66, 28, 18); f1.rotation.set(0.55, fr * 0.12, fr * 0.42);
  const f2 = ctx.ell(0.05, 0.034, 0.04, m, hairRoot, fr * 0.058, HR.y * 0.35, HR.z * 0.62, 20, 14); f2.rotation.set(0.3, 0, fr * 0.9);
}

// ---------- beards: patches between two pitch lines, so their edges are clean curves ----------
function buildBeard(ctx, B) {
  const { THREE } = ctx, style = B.style || 'full';
  if (style === 'none') return;
  const col = B.color || (ctx.S.hair && ctx.S.hair.color) || '#2a2220';
  const stub = style === 'stubble';
  // stubble: a shadow between hair and skin; on dark skin it is a darker shade of the skin so it still shows
  const sk = new THREE.Color(ctx.S.skin), lum = 0.3 * sk.r + 0.59 * sk.g + 0.11 * sk.b;
  const stubCol = lum < 0.3 ? sk.clone().multiplyScalar(0.5).lerp(new THREE.Color(col), 0.3) : new THREE.Color(col).lerp(sk, 0.6);
  const m = toonMat(THREE, stub ? stubCol.getStyle() : col, { side: THREE.DoubleSide });
  const edge = (u, v, a = 0.2, b = 0.25) => smoothstep(0, a, Math.min(u, 1 - u)) * smoothstep(0, b, Math.min(v, 1 - v));
  const patches = [];   // [yaw0, yaw1, lo, hi, thick]
  // the mustache stays thin and clear of the mouth line, so it never hides the mouth from above
  const mustache = (joined = false) => patches.push([-0.5, 0.5, () => -0.395, (yaw) => -0.3 - 0.03 * (Math.abs(yaw) / 0.48) ** 2, (yaw, p, v, u) => 0.0012 + 0.003 * edge(u, v, joined ? 0.02 : 0.2, 0.3)]);   // joined: full thickness to its ends, where the goatee's side bars meet it
  // the goatee runs up both sides of the mouth to the mustache's ends, so the two read as one piece round the mouth
  // (the mouth is about 0.25 either side of the middle; the side bars start beyond that)
  const goatee = () => patches.push([-0.5, 0.5, () => -1.3, (yaw) => -0.53 + 0.17 * smoothstep(0.27, 0.36, Math.abs(yaw)),
    (yaw, p, v, u) => 0.0013 + (0.0025 + 0.008 * smoothstep(-0.75, -1.15, p) * (1 - smoothstep(0.3, 0.45, Math.abs(yaw)))) * smoothstep(0, 0.12, Math.min(u, 1 - u)) * smoothstep(0, 0.2, 1 - v)]);
  const fullHi = (yaw) => { const a = Math.abs(yaw); return a < 0.55 ? -0.31 : a < 1.25 ? -0.31 + (a - 0.55) / 0.7 * 0.38 : 0.07; };
  if (style === 'mustache') mustache();
  else if (style === 'goatee') { mustache(true); goatee(); }
  else if (style === 'chinstrap') {
    // a narrow band along the jaw from ear to ear, plus a goatee and mustache
    const c = (yaw) => -1.12 + Math.pow(Math.min(1, Math.abs(yaw) / 1.62), 1.6) * 1.05;
    patches.push([-1.66, 1.66, (yaw) => c(yaw) - 0.12, (yaw) => c(yaw) + 0.1, (yaw, p, v, u) => 0.0014 + 0.0042 * edge(u, v, 0.05, 0.3)]);
    mustache(true); goatee();
  } else {
    // full beard, or the same area as a thin stubble shadow
    patches.push([-1.72, 1.72, () => -1.45, fullHi, stub ? (yaw, p, v, u) => 0.0011 + 0.0007 * edge(u, v, 0.06, 0.2)
      : (yaw, p, v, u) => {
        const a = Math.abs(yaw), e = smoothstep(0, 0.2, 1 - v) * smoothstep(0, 0.06, Math.min(u, 1 - u));
        return 0.0015 + e * (0.004 + 0.02 * smoothstep(-0.5, -1.15, p) * (1 - smoothstep(0.4, 1.4, a)) + 0.004 * smoothstep(0.6, 1.3, a));
      }]);
    if (stub) mustache();
  }
  // each patch is split at the mouth line: the part below rides on the jaw, which drops a little when the mouth opens
  const cut = -0.47;
  // only over the yaws where a part has some height, so no zero-width strip is left along the cut (it drew a thin line)
  const spans = (y0, y1, ok) => {
    const out = []; let a0 = null; const N = 160;
    for (let i = 0; i <= N; i++) { const yaw = y0 + (y1 - y0) * i / N, on = ok(yaw); if (on && a0 === null) a0 = yaw; if ((!on || i === N) && a0 !== null) { const e = on ? yaw : y0 + (y1 - y0) * (i - 1) / N; if (e - a0 > 0.03) out.push([a0, e]); a0 = null; } }
    return out;
  };
  for (const [y0, y1, lo, hi, th] of patches) {
    const loB = (yaw) => lo(yaw), hiB = (yaw) => Math.min(hi(yaw), cut + 0.05), loT = (yaw) => Math.max(lo(yaw), cut - 0.05);   // wide overlap: no gap when the jaw drops
    const thick = (yaw, p, v, u) => (p > hi(yaw) || p < lo(yaw) ? 0.0006 : th(yaw, p, (p - lo(yaw)) / Math.max(1e-6, hi(yaw) - lo(yaw)), (yaw - y0) / (y1 - y0)));
    for (const [a0, a1] of spans(y0, y1, (yaw) => hiB(yaw) - loB(yaw) > 0.004)) ctx.headPatch(a0, a1, loB, hiB, thick, m, ctx.jaw, Math.max(8, Math.round(64 * (a1 - a0) / (y1 - y0))), 22);
    for (const [a0, a1] of spans(y0, y1, (yaw) => hi(yaw) - loT(yaw) > 0.004)) ctx.headPatch(a0, a1, loT, hi, thick, m, ctx.head, Math.max(8, Math.round(64 * (a1 - a0) / (y1 - y0))), 16);
  }
  // how thick the beard is at a point, so the mouth can sit on top of it
  ctx.cover = (yaw, pitch) => {
    let best = 0;
    for (const [y0, y1, lo, hi, th] of patches) {
      if (yaw < y0 || yaw > y1) continue;
      const a = lo(yaw), c = hi(yaw); if (pitch < a || pitch > c) continue;
      best = Math.max(best, th(yaw, pitch, (pitch - a) / (c - a), (yaw - y0) / (y1 - y0)));
    }
    return best;
  };
}

// ---------- headwear ----------
function buildHeadwear(ctx, W) {
  const { THREE, HR, head, hairRoot } = ctx;
  if (HAT_LINE[W.type] !== undefined) { const L = HAT_LINE[W.type]; hairUnder(ctx, W.type === 'flatcap' ? (yaw) => L + 0.1 * Math.max(0, -Math.cos(yaw)) : W.type === 'hood' ? (yaw) => { const a = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))); return a < 0.9 ? 0.5 : 0.5 - (a - 0.9) / 2.24 * 1.4; } : () => L, W.type === 'crown'); }
  if (HATS2[W.type]) return HATS2[W.type](ctx, W);
  if (W.type === 'partyhat' || W.type === 'party') {
    const at = HATS2._at(ctx, HAT_LINE.partyhat), hat = new THREE.Group(); hat.position.set(0, at.y + BAND * 0.5, 0); ctx.add(head, hat);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(at.rx * 1.1, 0.15, 28, 1, true), toonMat(THREE, W.color || '#59a85a', { side: THREE.DoubleSide })); cone.position.y = 0.075; cone.scale.z = at.rz / at.rx; hat.add(cone);
    const dots = toonMat(THREE, W.color2 || '#f2cf4a');
    for (let i = 0; i < 9; i++) {
      const h = 0.02 + (i % 3) * 0.035 + 0.01 * Math.floor(i / 3), a = i * 2.2, r = 0.055 * (1 - h / 0.15) + 0.001;
      const d = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), dots); d.userData.noOutline = true; d.scale.set(0.006, 0.006, 0.003); d.position.set(Math.sin(a) * r, h, Math.cos(a) * r * 0.9);
      d.lookAt(Math.sin(a) * 2, h + 0.5, Math.cos(a) * 2); hat.add(d);
    }
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 10), dots); pom.position.y = 0.152; hat.add(pom);
    return;
  }
  if (W.type === 'wrap') {
    // a head wrap: full over the crown and back from a soft hairline, a darker fold band, a knot on top
    const m = toonMat(THREE, W.color || '#e25683', { side: THREE.DoubleSide }), m2 = toonMat(THREE, W.color2 || darken(THREE, W.color || '#e25683', 0.86), { side: THREE.DoubleSide });
    const line = (yaw) => { const a = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))); return a < 0.7 ? 0.42 : a < 1.4 ? 0.42 - (a - 0.7) / 0.7 * 0.55 : -0.13 - (a - 1.4) / 1.74 * 0.45; };
    const vol = (yaw, p) => 0.008 + 0.034 * smoothstep(0.2, 1.2, p) + 0.012 * smoothstep(1.2, 2.6, Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))));
    ctx.headPatch(-Math.PI, Math.PI, line, () => Math.PI / 2 - 0.001, (yaw, p, v) => vol(yaw, p) * (0.35 + 0.65 * smoothstep(0, 0.12, v)), m, head, 96, 26);
    ctx.headPatch(-Math.PI, Math.PI, (yaw) => line(yaw) + 0.07, (yaw) => line(yaw) + 0.18, (yaw, p, v) => vol(yaw, p) + 0.003 + 0.003 * Math.sin(Math.PI * v), m2, head, 96, 6);
    const top = HR.y * 1.0 + 0.04, kg = new THREE.Group(); ctx.add(head, kg);
    const k1 = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), m2); k1.scale.set(0.045, 0.03, 0.036); k1.position.set(-0.012, top, 0.025); k1.rotation.z = 0.5; kg.add(k1);
    const k2 = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), m); k2.scale.set(0.04, 0.028, 0.034); k2.position.set(0.022, top + 0.006, 0.018); k2.rotation.z = -0.6; kg.add(k2);
    const k3 = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), m2); k3.position.set(0.004, top + 0.004, 0.03); kg.add(k3);
  }
}

// ---------- the game's hats (Breneland's HATS and the townsfolk's): a crown that sits over the hair (the hair squashes under it)
// and the hat's own brim, visor, band or top. Every hat is built on the head's own surface, so it fits every face shape.
// How a hat sits: the hair goes under it. A covering hat hides the whole hairdo and draws the hair that shows below its edge
// instead (a band round the sides and back, longer behind for long styles, a little fringe at the front), in the hair's
// colour, flush on the skull; the hat's crown sits just over that band. So no strand or curl can poke through any hat, and
// every hat seats on the head itself, whatever the hairdo.
const HAT_LINE = { cap: 0.3, capback: 0.3, mailcap: 0.3, flatcap: 0.34, beanie: 0.2, sunhat: 0.42, straw: 0.42, fedora: 0.42, tophat: 0.45, chef: 0.4, crown: 0.62, partyhat: 0.78, party: 0.78, hood: 0.45, wrap: 0.42 };
const BAND = 0.005;   // the hair band's thickness over the skull
function hatShell(ctx, W, lo, thick, color) {
  const { THREE, head } = ctx, m = toonMat(THREE, color, { side: THREE.DoubleSide });
  return ctx.headPatch(-Math.PI, Math.PI, lo, () => Math.PI / 2 - 0.001, (yaw, p, v) => BAND + 0.002 + thick * 0.25 * (0.5 + 0.5 * smoothstep(0, 0.15, v)), m, head, 72, 18);
}
function hairUnder(ctx, line, top = false) {
  const { THREE, S, hairRoot } = ctx, H = S.hair;
  hairRoot.visible = false; ctx.cur.onDrop = () => { hairRoot.visible = true; };
  if (!H || !H.style || ['none', 'bald'].includes(H.style)) return;
  const m = toonMat(THREE, H.color || '#3a2a22', { side: THREE.DoubleSide }), st = H.style;
  const long = /long/.test(st), bob = st === 'bob', curly = /curly/.test(st), buzz = st === 'buzz';
  // the lowest the hair comes, round the head (0 the front): temples at the front, the nape (or the shoulders) at the back
  const low = (yaw) => { const b = Math.max(0, -Math.cos(yaw)), sd = Math.abs(Math.sin(yaw)); return 0.22 - (buzz ? 0.35 : 0.55) * b - 0.25 * sd * (long || bob ? 1.6 : 1) - (long ? 0.6 : bob ? 0.25 : 0) * b; };
  const hi = top ? () => Math.PI / 2 - 0.001 : (yaw) => line(yaw) + 0.02;   // top: an open hat (a crown): the hair covers the whole skull, flat
  const front = (yaw) => Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))) < 0.55;
  const band = ctx.headPatch(-Math.PI, Math.PI, (yaw) => Math.min(hi(yaw) - 0.04, front(yaw) ? hi(yaw) - 0.1 : low(yaw)), hi, (yaw, p, v) => BAND * (curly ? 1.6 : 1) * (0.4 + 0.6 * smoothstep(0, 0.2, v)), m, ctx.head, 72, 10);
  band.userData.hairBand = true; band.userData.dynamic = true;   // (kept apart from the hat when merging, for the fit test)
}
const hatLift = () => 0;   // (hats sit on the skull now; the hair goes under them)   // curls stand tall: things worn on top sit on them
const HATS2 = {
  // y of the hat's line on the head (its band sits there) and the head's half width there, in head units
  _at(ctx, line) { const p = ctx.surf(0, line, 0).p, q = ctx.surf(Math.PI / 2, line, 0).p; return { y: p.y, rx: Math.abs(q.x), rz: p.z }; },
  cap(ctx, W, back = false) {
    const { THREE, HR, head } = ctx, c = W.color || '#d9473a';
    hatShell(ctx, W, () => HAT_LINE.cap, 0.012, c);
    const at = HATS2._at(ctx, HAT_LINE.cap), lift = BAND + 0.006;
    const v = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.006, 32, 1, false, -Math.PI / 2, Math.PI), toonMat(THREE, darken(THREE, c, 0.85)));
    v.scale.set(at.rx * 0.9, 1, HR.z * 0.62); v.rotation.y = back ? Math.PI : 0; v.rotation.x = (back ? -1 : 1) * 0.12; v.position.set(0, at.y + lift * 0.5, (back ? -1 : 1) * at.rz * 0.92); ctx.add(head, v);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), toonMat(THREE, darken(THREE, c, 0.8))); b.position.set(0, ctx.surf(0, Math.PI / 2 - 0.001, BAND + 0.005).p.y + 0.004, 0); ctx.add(head, b);
  },
  capback(ctx, W) { HATS2.cap(ctx, W, true); },
  mailcap(ctx, W) { HATS2.cap(ctx, Object.assign({ color: '#2f4f7a' }, W)); },
  flatcap(ctx, W) {
    const { THREE, HR, head } = ctx, c = W.color || '#6b5a48';
    hatShell(ctx, W, (yaw) => HAT_LINE.flatcap + 0.1 * Math.max(0, -Math.cos(yaw)), 0.012, c);
    const at = HATS2._at(ctx, HAT_LINE.flatcap);
    const v = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.006, 32, 1, false, -Math.PI / 2, Math.PI), toonMat(THREE, darken(THREE, c, 0.88)));
    v.scale.set(at.rx * 0.85, 1, HR.z * 0.4); v.rotation.x = 0.3; v.position.set(0, at.y + 0.008, at.rz * 0.92); ctx.add(head, v);
  },
  beanie(ctx, W) {
    const { THREE, HR, head } = ctx, c = W.color || '#3f6fb0';
    hatShell(ctx, W, () => HAT_LINE.beanie, 0.016, c);
    ctx.headPatch(-Math.PI, Math.PI, () => HAT_LINE.beanie, () => HAT_LINE.beanie + 0.15, (yaw, p, v) => BAND + 0.024 + 0.004 * Math.sin(Math.PI * v), toonMat(THREE, darken(THREE, c, 0.85), { side: THREE.DoubleSide }), head, 72, 4);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), toonMat(THREE, W.color2 || '#f4f1e8')); pom.position.set(0, ctx.surf(0, Math.PI / 2 - 0.001, BAND + 0.006).p.y + 0.016, 0); ctx.add(head, pom);
  },
  sunhat(ctx, W, straw = false) {
    const { THREE, head } = ctx, c = W.color || (straw ? '#e3c27a' : '#f2e2c4'), L = HAT_LINE.sunhat;
    hatShell(ctx, W, () => L, 0.016, c);
    const at = HATS2._at(ctx, L), brim = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.012, 56), toonMat(THREE, c));
    brim.scale.set(at.rx * (straw ? 2.0 : 2.3), 1, at.rx * (straw ? 2.0 : 2.3) * 0.95); brim.position.set(0, at.y + BAND, 0); brim.rotation.x = -0.06; ctx.add(head, brim);
    ctx.headPatch(-Math.PI, Math.PI, () => L, () => L + 0.14, () => BAND + 0.024, toonMat(THREE, W.color2 || (straw ? '#a5562e' : '#d17a5a'), { side: THREE.DoubleSide }), head, 72, 3);
  },
  straw(ctx, W) { HATS2.sunhat(ctx, W, true); },
  fedora(ctx, W) {
    const { THREE, HR, head } = ctx, c = W.color || '#4a4038', at = HATS2._at(ctx, HAT_LINE.fedora), h = HR.y * 0.62;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(at.rx * 0.86, at.rx * 1.02, h, 32), toonMat(THREE, c)); crown.scale.z = at.rz / at.rx; crown.position.y = at.y + h / 2; ctx.add(head, crown);
    const dent = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), toonMat(THREE, darken(THREE, c, 0.9))); dent.scale.set(at.rx * 0.7, HR.y * 0.1, at.rz * 0.6); dent.position.y = at.y + h; ctx.add(head, dent);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(at.rx * 1.0, at.rx * 1.03, h * 0.22, 32, 1, true), toonMat(THREE, W.color2 || '#2a2422', { side: THREE.DoubleSide })); band.scale.z = at.rz / at.rx; band.position.y = at.y + h * 0.14; ctx.add(head, band);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.01, 48), toonMat(THREE, c)); brim.scale.set(at.rx * 1.6, 1, at.rx * 1.6 * 0.95); brim.position.y = at.y + 0.004; ctx.add(head, brim);
  },
  tophat(ctx, W) {
    const { THREE, HR, head } = ctx, c = W.color || '#2a2628', at = HATS2._at(ctx, HAT_LINE.tophat), h = HR.y * 1.05;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(at.rx * 0.98, at.rx * 0.98, h, 32), toonMat(THREE, c)); crown.scale.z = at.rz / at.rx; crown.position.y = at.y + h / 2; ctx.add(head, crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(at.rx * 1.0, at.rx * 1.0, h * 0.16, 32, 1, true), toonMat(THREE, W.color2 || '#a3302c', { side: THREE.DoubleSide })); band.scale.z = at.rz / at.rx; band.position.y = at.y + h * 0.12; ctx.add(head, band);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.01, 48), toonMat(THREE, c)); brim.scale.set(at.rx * 1.35, 1, at.rx * 1.35 * 0.95); brim.position.y = at.y + 0.004; ctx.add(head, brim);
  },
  crown(ctx, W) {
    const { THREE, HR, head } = ctx, c = W.color || '#e8b730', at = HATS2._at(ctx, HAT_LINE.crown), g = new THREE.Group(); g.position.y = at.y; ctx.add(head, g);
    const h = HR.y * 0.26, ring = new THREE.Mesh(new THREE.CylinderGeometry(at.rx * 1.02, at.rx * 1.06, h, 32, 1, true), toonMat(THREE, c, { side: THREE.DoubleSide })); ring.scale.z = at.rz / at.rx; ring.position.y = h / 2; g.add(ring);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(HR.x * 0.13, HR.y * 0.3, 4), toonMat(THREE, c)); sp.position.set(Math.sin(a) * at.rx * 1.02, h + HR.y * 0.13, Math.cos(a) * at.rz * 1.02); g.add(sp); }
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), toonMat(THREE, '#d9354a')); gem.position.set(0, h / 2, at.rz * 1.08); g.add(gem);
  },
  chef(ctx, W) {
    // a snug cap over the skull, its band at the brow, and the tall puffed top on it
    const { THREE, HR, head } = ctx, c = W.color || '#fbfaf5', at = HATS2._at(ctx, HAT_LINE.chef);
    hatShell(ctx, W, () => HAT_LINE.chef, 0.01, c);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(at.rx * 0.95, at.rx * 0.8, HR.y * 0.45, 32), toonMat(THREE, c)); top.scale.z = at.rz / at.rx; top.position.y = HR.y * 0.95 + HR.y * 0.1; ctx.add(head, top);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, p = new THREE.Mesh(new THREE.SphereGeometry(at.rx * 0.46, 14, 10), toonMat(THREE, c)); p.position.set(Math.sin(a) * at.rx * 0.42, HR.y * 1.3 + HR.y * 0.1, Math.cos(a) * at.rz * 0.38); ctx.add(head, p); }
  },
  bow(ctx, W) {
    const { THREE, HR, hairRoot } = ctx, c = W.color || '#e0567a', g = new THREE.Group(); g.position.set(HR.x * 0.45, HR.y * 0.98, HR.z * 0.2); g.rotation.z = -0.4; ctx.add(ctx.head, g);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 4), toonMat(THREE, c)); l.rotation.z = s * Math.PI / 2; l.position.x = s * 0.03; g.add(l); }
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), toonMat(THREE, darken(THREE, c, 0.8))));
  },
  headband(ctx, W) { ctx.headPatch(-Math.PI, Math.PI, () => 0.55, () => 0.68, () => 0.022, toonMat(ctx.THREE, W.color || '#e05a6a', { side: ctx.THREE.DoubleSide }), ctx.head, 72, 3); },
  chef(ctx, W) {
    const { THREE, HR, hairRoot } = ctx, c = W.color || '#fbfaf5'; 
    const band = new THREE.Mesh(new THREE.CylinderGeometry(HR.x * 0.86, HR.x * 0.9, HR.y * 0.3, 32), toonMat(THREE, c)); band.scale.z = HR.z / HR.x; band.position.y = HR.y * 0.78 + hatLift(ctx); ctx.add(ctx.head, band);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, p = new THREE.Mesh(new THREE.SphereGeometry(HR.x * 0.45, 14, 10), toonMat(THREE, c)); p.position.set(Math.sin(a) * HR.x * 0.35, band.position.y + HR.y * 0.5, Math.cos(a) * HR.x * 0.3); ctx.add(ctx.head, p); }
  },
  hood(ctx, W) { HATS2.wrapHood(ctx, Object.assign({ color: '#6c7a5a' }, W)); },
  wrapHood(ctx, W) {
    const { THREE } = ctx, m = toonMat(THREE, W.color, { side: THREE.DoubleSide }); 
    const line = (yaw) => { const a = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))); return a < 0.9 ? 0.5 : 0.5 - (a - 0.9) / 2.24 * 1.4; };
    ctx.headPatch(-Math.PI, Math.PI, line, () => Math.PI / 2 - 0.001, (yaw, p, v) => 0.03 + 0.02 * smoothstep(0, 0.3, v), m, ctx.head, 96, 22);
  },
};
// a flat strap from a to b (body coordinates, both points already off the surface), facing out
function strip(THREE, a, b, w, mat) {
  const len = a.distanceTo(b), m = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.008), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return m;
}
// accessories: a scarf at the collar, a backpack on the back over any outer layer, a satchel on a strap across, a bow tie, headphones
function buildAcc(ctx, A) {
  const { THREE, L, S } = ctx, c = A.color || '#c0463c', m = toonMat(THREE, c, { side: THREE.DoubleSide }), out = (S.outer ? 0.03 : 0) + Math.max(L.topOff || 0, 0.006) + 0.004;
  if (A.type === 'scarf') {
    // a loop standing off the collar (and any jacket), and its tail lying on the front
    const ring = ctx.U(new THREE.Mesh(new THREE.TorusGeometry(ctx.neckR + 0.056 + out * 0.6 + (ctx.kid ? 0.026 : 0), 0.019, 10, 32), m)); ring.position.set(0, 1.462 - 1.0, -0.004); ring.rotation.x = Math.PI / 2 - 0.12; ring.scale.set(1, 0.92, 1.15);
    const tail = ctx.U(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.014), m)); const p = ctx.torsoPoint(0.045, 1.34, out + 0.02); tail.position.set(p.x, p.y - 1.0, p.z); tail.rotation.z = 0.12;
  } else if (A.type === 'backpack') {
    // on the back, clear of whatever is worn (an outer layer included); straps lie on the front of the shoulders over the clothes
    const depth = ctx.depth * ctx.tr(1.2) + out + 0.02;
    const g = ctx.U(new THREE.Group()); g.position.set(0, 1.2 - 1.0, -depth - 0.075);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.14), m); g.add(bag);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.1, 0.145), toonMat(THREE, darken(THREE, c, 0.82))); flap.position.y = 0.11; g.add(flap);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.03), toonMat(THREE, darken(THREE, c, 0.88))); pocket.position.set(0, -0.06, -0.085); g.add(pocket);
    const sm = toonMat(THREE, darken(THREE, c, 0.7));
    for (const s of [-1, 1]) {
      const a = ctx.torsoPoint(s * 0.09, 1.4, out + 0.012), b = ctx.torsoPoint(s * 0.1, 1.26, out + 0.016), st = ctx.U(strip(THREE, a, b, 0.032, sm)); void st;
    }
  } else if (A.type === 'satchel') {
    // the bag hangs at the hip outside everything, its strap across the front to the other shoulder
    const g = ctx.U(new THREE.Group()); g.position.set(ctx.tr(0.98) + out + 0.05, 0.98 - 1.0, 0.03);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.22), m));
    const a = ctx.torsoPoint(0.14, 1.05, out + 0.012), b = ctx.torsoPoint(-0.11, 1.4, out + 0.012);
    ctx.U(strip(THREE, a, b, 0.026, toonMat(THREE, darken(THREE, c, 0.7))));
  } else if (A.type === 'bowtie') {
    const p = ctx.torsoPoint(0, 1.43, out + 0.03), g = ctx.U(new THREE.Group()); g.position.set(p.x, p.y - 1.0, p.z);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.04, 4), m); w.rotation.z = s * Math.PI / 2; w.position.x = s * 0.02; g.add(w); }
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), toonMat(THREE, darken(THREE, c, 0.8))));
  } else if (A.type === 'headphones') {
    const { HR, hairRoot } = ctx, band = new THREE.Mesh(new THREE.TorusGeometry(HR.x * 1.08, 0.009, 6, 32, Math.PI), toonMat(THREE, '#2b2d33'));
    band.position.y = 0 + 0.01; band.scale.y = HR.y * 1.1 / (HR.x * 1.08); ctx.add(ctx.head, band);
    for (const s of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 18), toonMat(THREE, c)); cup.rotation.z = Math.PI / 2; cup.position.set(s * HR.x * 1.04, -0.005, 0); ctx.add(ctx.head, cup); }
  }
}

// ---------- glasses ----------
function buildGlasses(ctx, G) {
  const { THREE, HR, head } = ctx, tm = toonMat(THREE, G.color || '#2a2526');
  const grp = new THREE.Group(); grp.userData.noOutline = true; ctx.add(head, grp);
  const yaw = 0.34, p = 0.02, zFront = HR.z * 1.02 + 0.006, ey = Math.sin(p) * HR.y;
  let halfW = 0.024;
  for (const s of [-1, 1]) {
    const cx = s * Math.sin(yaw) * HR.x * 1.02;
    let frame;
    if (G.shape === 'rect') {
      const w = 0.054, h = 0.034, r = 0.008, t = 0.0042; halfW = w / 2;
      const shape = roundRect(THREE, w, h, r); shape.holes.push(roundRect(THREE, w - 2 * t, h - 2 * t, r * 0.6));
      frame = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.003, bevelEnabled: false, curveSegments: 6 }), tm);
      frame.position.set(cx, ey + 0.002, zFront - 0.007);
    } else {
      const R = 0.022; halfW = R;
      frame = new THREE.Mesh(new THREE.TorusGeometry(R, G.thick ? 0.003 : 0.0018, 8, 36), tm);
      frame.position.set(cx, ey, zFront - 0.004);
    }
    frame.rotation.y = s * 0.12; grp.add(frame);
    // hinge to the temple, then the arm along the side of the head to the ear, both lying on the surface
    const edge = V(THREE, cx + s * halfW * Math.cos(0.12), ey + 0.003, zFront - 0.006 - s * s * halfW * Math.sin(0.12));
    const temple = ctx.surf(s * 1.1, 0.06, 0.004).p, ear = ctx.surf(s * 1.66, 0.04, 0.003).p;
    grp.add(stick(THREE, edge, temple, 0.0016, tm)); grp.add(stick(THREE, temple, ear, 0.0014, tm));
  }
  const cx = Math.sin(yaw) * HR.x * 1.02;
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(Math.max(0.006, cx - halfW), 0.0017, 6, 12, Math.PI), tm);
  bridge.position.set(0, ey + 0.003, zFront - 0.003); grp.add(bridge);
}

function stick(THREE, a, b, r, mat) {
  const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(THREE, 0, 1, 0), d.normalize()); return m;
}

function roundRect(THREE, w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// ---------- the people from the reference pictures (names are placeholders) ----------
export const REFERENCE_PEOPLE = {
  grace: {
    name: 'Grace', faceShape: 'round', sex: 'f', build: 0.55, height: 0.97, seed: 1, skin: '#80523f',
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
    name: 'Theo', faceShape: 'oval', sex: 'm', build: 0.35, height: 1.0, seed: 2, skin: '#f1cdb5',
    hair: { style: 'swept', color: '#2c2624', sweep: 1 },
    top: { type: 'shirt', color: '#f5f4f0' },
    outer: { type: 'blazer', color: '#3f6a3b', lapel: '#2f532f' },
    bottom: { type: 'trousers', color: '#363a40' }, shoes: '#3a2b24', soleColor: '#1f1a17',
    glasses: { shape: 'round', color: '#4a3e38' },
    face: { expression: 'wince', blush: true, blushColor: '#e7a08e', brows: '#2c2624' },
    pose: { turn: 0 },
    anim: { shrug: { period: 8 } },
  },
  mia: {
    name: 'Mia', faceShape: 'heart', sex: 'f', build: 0.25, height: 1.0, seed: 3, skin: '#f2c8a8',
    hair: { style: 'bob', color: '#e8c36a', fringe: -1 },
    top: { type: 'sleeveless', color: '#e25b4c' },
    bottom: { type: 'skirt', color: '#6d4a39' }, shoes: '#4a3328',
    glasses: { shape: 'rect', color: '#2b2526' },
    necklace: { type: 'chain', color: '#e2b23e' }, earrings: '#5aa7d6',
    face: { expression: 'concerned', lips: '#c84f58', brows: '#b98a3c', look: -0.2 },
    pose: { right: 'raise', turn: -0.32 },
    anim: { talk: true },
  },
};

export const PARTY_PEOPLE = {
  kofi: {
    name: 'Kofi', faceShape: 'square', sex: 'm', build: 0.5, height: 1.0, seed: 4, skin: '#5e3b2a',
    hair: { style: 'buzz', color: '#211a17' }, beard: { style: 'full', color: '#1d1715' },
    headwear: { type: 'partyhat', color: '#59a85a', color2: '#f2cf4a' },
    glasses: { shape: 'round', color: '#d9822b', thick: true },
    top: { type: 'shirt', color: '#f2b3b0' },
    outer: { type: 'blazer', color: '#eab34a', lapel: '#d99d33' },
    bottom: { type: 'trousers', color: '#5b4033' }, shoes: '#d0812e', soleColor: '#8a4f1d',
    face: { expression: 'smile', mouthColor: '#e8a3a0', brows: '#1d1715' },
    pose: { right: 'toast', turn: 0.42 },
    anim: { sip: { period: 7 }, chat: true },
  },
  walt: {
    name: 'Walt', faceShape: 'angular', sex: 'm', build: 0.3, height: 0.98, seed: 5, skin: '#efc7ad',
    hair: { style: 'swept', color: '#a4a19c', sweep: -1 }, beard: { style: 'chinstrap', color: '#8f8b86' },
    top: { type: 'shirt', color: '#f6f5f1' }, tie: '#7c2635',
    outer: { type: 'blazer', color: '#29406a', lapel: '#20345a' },
    bottom: { type: 'trousers', color: '#b89a74' }, shoes: '#b77a44', soleColor: '#6b4424',
    face: { expression: 'neutral', brows: '#7d7a76' },
    pose: { right: 'hold', turn: -0.38 },
    anim: { sip: { period: 9.5 }, nodPeriod: 4.5 },
  },
  ama: {
    name: 'Ama', faceShape: 'soft', sex: 'f', build: 0.95, height: 1.02, seed: 6, skin: '#5a3426',
    hair: { style: 'none', color: '#1b1412' }, headwear: { type: 'wrap', color: '#e25683', color2: '#c94270' },
    top: { type: 'tee', color: '#f3e08d', neck: 'scoop', tucked: true, loose: true },
    belt: { color: '#e7b340', buckle: '#c98d2a', width: 0.07 },
    bottom: { type: 'wide', color: '#c9662a' }, shoes: '#3a2620',
    necklace: { type: 'choker', color: '#4f9ad6' }, earrings: '#e7b340',
    face: { expression: 'open', lips: '#b5485e', brows: '#1b1412', look: 0.3 },
    pose: { right: 'hip', left: 'chin', turn: 0.38 },
    anim: { tap: true },
  },
  rosa: {
    name: 'Rosa', faceShape: 'long', sex: 'f', build: 0.85, height: 1.0, seed: 7, skin: '#f0cdb4',
    hair: { style: 'longcurly', color: '#5d544d', color2: '#958d86', fringe: 0 },
    top: { type: 'vneck', color: '#e9592f' },
    outer: { type: 'longcardigan', color: '#d3b2e6', lapel: '#c7a2dd' },
    bottom: { type: 'wide', color: '#f3e7d2' }, shoes: '#b0563b',
    necklace: { type: 'pendant', color: '#e2b23e', gem: '#2f9a5f' },
    face: { expression: 'laugh', lips: '#c25a52', brows: '#4a423c', look: -0.3 },
    pose: { left: 'hip', turn: -0.42 },
    anim: { laugh: { period: 5.5 } },
  },
};
