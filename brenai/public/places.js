// The two places you can be together, cel-shaded: Wizra's dorm room (built around the furniture she already uses) and your
// house. Both share the same layout of anchors (her seat at the origin, the low table in front of it, a bookshelf back left,
// a counter back right, the door on the right wall), so her routine works in either without knowing which it is.
//
//   const places = buildPlaces(THREE, anchors)   anchors: floorY, hip, feet, seatTop, tableTop, tableZ, backZ, SHELF, COUNTER, DOOR, tagged
//   places.dorm / places.house   groups to show or hide        places.toon(colour)   the cel material, for anything else
//   places.bounds[name]          the walls, for first person   places.blocks[name]   boxes you cannot walk into
//   places.spawn[name]           where you stand when you arrive, and places.seat[name] where you can sit
//   places.tick(night, t)        outside light and the TV
import { buildItem, footprint, footprints, perchOf } from './mapkit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// cel shading: light falls in three flat bands instead of a smooth ramp, and big shapes get a dark outline
export function cel(THREE) {
  const ramp = new THREE.DataTexture(new Uint8Array([118, 118, 118, 255, 188, 188, 188, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
  const toon = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp, ...o });
  const ink = new THREE.LineBasicMaterial({ color: '#1a1026' });
  const outline = m => { m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), ink)); return m; };
  return { toon, outline };
}
export function buildPlaces(THREE, A) {
  const { floorY, hip, feet, seatTop, tableTop, tableZ, backZ, SHELF, COUNTER, DOOR } = A;
  const { toon, outline } = A.cel || cel(THREE);
  let into = null, place = '', TAG = '';
  const reg = m => { m.traverse(o => { if (o.isMesh && TAG) { o.userData.tag = TAG; o.userData.place = place; A.tagged.push(o); } }); return m; };
  const box = (w, h, d, x, y, z, c, rx = 0, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c)); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); if (Math.max(w, h, d) > 0.24) outline(m); into.add(m); return reg(m); };
  const cyl = (r1, r2, h, x, y, z, c, seg = 18) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), toon(c)); m.position.set(x, y, z); if (Math.max(r1, r2, h) > 0.2) outline(m); into.add(m); return reg(m); };
  const ball = (r, x, y, z, c) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), toon(c)); m.position.set(x, y, z); into.add(m); return reg(m); };
  const glow = (geo, c, x, y, z) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); into.add(m); return m; };
  const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

  // ---- the world outside the windows: a painted panorama a few metres beyond each one ----
  const worldMats = [], beams = [];
  const beamTex = paint(8, 128, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,.12)'); c.fillStyle = g; c.fillRect(0, 0, W, H); });
  const paneTex = paint(64, 64, (c, W) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, W); c.fillStyle = '#000'; c.fillRect(W / 2 - 2, 0, 4, W); c.fillRect(0, W / 2 - 2, W, 4); c.strokeStyle = '#000'; c.lineWidth = 6; c.strokeRect(0, 0, W, W); });
  const dotTex = paint(16, 16, (c, W) => { const g = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); });
  const grassTex = paint(4, 4, (c, W) => { c.fillStyle = '#7dbd76'; c.fillRect(0, 0, W, W); });
  function world(kind) {
    const tex = paint(2048, 1024, c => { c.scale(2, 2); const W = 1024, H = 512;   /* painted at twice the size, so it stays crisp close to a window */
      const sky = c.createLinearGradient(0, 0, 0, H * 0.7); sky.addColorStop(0, '#6fb7ff'); sky.addColorStop(1, '#d8f0ff'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff'; for (const [x, y, s] of [[140, 90, 1], [420, 60, 1.3], [760, 110, 0.9], [930, 50, 0.7]]) for (const [dx, dy, r] of [[0, 0, 34], [36, 8, 26], [-34, 10, 24], [10, -16, 24]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(120,150,200,0.16)'; for (const [x, y, s] of [[140, 90, 1], [420, 60, 1.3], [760, 110, 0.9], [930, 50, 0.7]]) { c.beginPath(); c.ellipse(x + 4 * s, y + 22 * s, 58 * s, 10 * s, 0, 0, 7); c.fill(); }   /* the clouds' shaded undersides */
      const glow = c.createRadialGradient(860, 150, 20, 860, 150, 130); glow.addColorStop(0, 'rgba(255,240,170,0.55)'); glow.addColorStop(1, 'rgba(255,240,170,0)'); c.fillStyle = glow; c.fillRect(700, 0, 324, 300);
      c.fillStyle = '#ffe680'; c.beginPath(); c.arc(860, 150, 38, 0, 7); c.fill();
      for (const [col, base, amp, f1, f2] of [['#b7cdea', 262, 30, 210, 71], ['#a3cdb4', 286, 24, 150, 53]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 20) c.lineTo(x, base + amp * Math.sin(x / f1 + 1) + amp * 0.5 * Math.sin(x / f2)); c.lineTo(W, H); c.fill(); }   /* far hills, paler with distance */
      c.fillStyle = '#8fc98a'; c.beginPath(); c.moveTo(0, 330); for (let x = 0; x <= W; x += 40) c.lineTo(x, 300 + 34 * Math.sin(x / 130) + 18 * Math.sin(x / 47)); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      if (kind === 'campus') { // brick halls across a quad
        for (const [x, w, h, col] of [[40, 210, 190, '#b5654a'], [300, 150, 150, '#c47a55'], [520, 260, 210, '#a85a44'], [840, 170, 160, '#bd6e50']]) {
          c.fillStyle = col; c.fillRect(x, 340 - h, w, h); c.fillStyle = 'rgba(0,0,0,0.07)'; for (let by = 340 - h + 8; by < 340; by += 9) c.fillRect(x, by, w, 1.2);   /* brick courses */ c.fillStyle = 'rgba(40,20,40,0.16)'; c.fillRect(x + w * 0.74, 340 - h, w * 0.26, h);   /* the side away from the sun */
          c.fillStyle = '#5a3a30'; c.fillRect(x - 6, 340 - h - 12, w + 12, 14); c.fillStyle = '#7a5245'; c.fillRect(x - 6, 340 - h - 12, w + 12, 4);
          for (let wy = 340 - h + 22; wy < 320; wy += 40) for (let wx = x + 16; wx < x + w - 22; wx += 36) { c.fillStyle = '#f4ead0'; c.fillRect(wx - 2, wy - 2, 22, 28); c.fillStyle = (wx + wy) % 5 < 2 ? '#fff6c9' : '#9cc4e0'; c.fillRect(wx, wy, 18, 24); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(wx, wy, 6, 24); c.fillStyle = '#f4ead0'; c.fillRect(wx + 8, wy, 2, 24); c.fillRect(wx, wy + 11, 18, 2); c.fillRect(wx - 3, wy + 25, 24, 3); }
          c.fillStyle = '#4a2f28'; c.fillRect(x + w / 2 - 11, 340 - 34, 22, 34); c.fillStyle = '#f4ead0'; c.fillRect(x + w / 2 - 14, 340 - 37, 28, 4);
        }
        c.fillStyle = '#e9e2cf'; c.beginPath(); c.moveTo(430, H); c.lineTo(500, 345); c.lineTo(540, 345); c.lineTo(640, H); c.fill();
      } else { // a quiet street: houses, a fence
        for (const [x, w, h, col, roof] of [[60, 200, 110, '#f1d9a8', '#b5523f'], [380, 180, 100, '#cfe3f2', '#5d6f8a'], [700, 220, 120, '#f4c9c0', '#7a4a3a']]) {
          c.fillStyle = col; c.fillRect(x, 345 - h, w, h); c.fillStyle = roof; c.beginPath(); c.moveTo(x - 14, 345 - h); c.lineTo(x + w / 2, 345 - h - 62); c.lineTo(x + w + 14, 345 - h); c.fill();
          c.fillStyle = 'rgba(40,20,40,0.12)'; c.fillRect(x + w * 0.74, 345 - h, w * 0.26, h); c.fillStyle = 'rgba(0,0,0,0.06)'; for (let by = 345 - h + 10; by < 345; by += 11) c.fillRect(x, by, w, 1.2);   /* siding boards, and the shaded end */
          c.fillStyle = roof; c.fillRect(x + w * 0.68, 345 - h - 58, 16, 40);   /* chimney */
          for (const wx of [x + 22, x + w - 58]) { c.fillStyle = '#fff'; c.fillRect(wx - 3, 345 - h + 23, 40, 40); c.fillStyle = '#7fb6dd'; c.fillRect(wx, 345 - h + 26, 34, 34); c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(wx, 345 - h + 26, 11, 34); c.fillStyle = '#fff'; c.fillRect(wx + 15.5, 345 - h + 26, 3, 34); c.fillRect(wx, 345 - h + 41.5, 34, 3); c.fillRect(wx - 5, 345 - h + 62, 44, 4); }
          c.fillStyle = '#6b4a35'; c.fillRect(x + w / 2 - 15, 345 - 56, 30, 56); c.fillStyle = '#84604a'; c.fillRect(x + w / 2 - 11, 345 - 51, 22, 20); c.fillRect(x + w / 2 - 11, 345 - 27, 22, 22); c.fillStyle = '#f2c94c'; c.beginPath(); c.arc(x + w / 2 + 9, 345 - 26, 2.4, 0, 7); c.fill();
        }
        c.fillStyle = '#fff'; for (let x = 0; x < W; x += 22) c.fillRect(x, 372, 12, 46); c.fillRect(0, 384, W, 8);
      }
      { const lawn = c.createLinearGradient(0, 400, 0, H); lawn.addColorStop(0, '#86c57e'); lawn.addColorStop(1, '#6fb26c'); c.fillStyle = lawn; c.fillRect(0, 430, W, H); }
      for (const [x, y, s] of [[250, 350, 1], [660, 356, 1.1], [985, 348, 0.9], [20, 360, 0.8]]) { c.fillStyle = 'rgba(30,70,40,0.22)'; c.beginPath(); c.ellipse(x + 16 * s, y + 70 * s, 50 * s, 9 * s, 0, 0, 7); c.fill();   /* its shadow on the grass */
        c.fillStyle = '#6b4a35'; c.fillRect(x - 6 * s, y, 12 * s, 70 * s); c.fillStyle = '#54392a'; c.fillRect(x + 1 * s, y, 5 * s, 70 * s);
        for (const [dx, dy, r, col] of [[0, -6, 44, '#3a8550'], [-20, 8, 28, '#3a8550'], [22, 6, 30, '#347a49'], [-12, -20, 28, '#56ab66'], [10, -30, 20, '#56ab66'], [-18, -26, 13, '#7cc682'], [4, -38, 9, '#7cc682']]) { c.fillStyle = col; c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, 7); c.fill(); } }
      { let sd = 5; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 220; i++) { const gx = rnd() * W, gy = 436 + rnd() * 72; c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(30,90,40,0.16)'; c.fillRect(gx, gy, 1.6, 5 + rnd() * 4); }
        for (let i = 0; i < 46; i++) { const fx = rnd() * W, fy = 442 + rnd() * 64; c.fillStyle = ['#fff', '#ffe27a', '#ff9ec4', '#c8b6ff'][i % 4]; c.beginPath(); c.arc(fx, fy, 2.3, 0, 7); c.fill(); }   /* grass blades and a scatter of flowers */
        for (const bx of [130, 470, 800]) for (const [dx, r] of [[0, 20], [22, 15], [-20, 14]]) { c.fillStyle = dx ? '#4c9c5c' : '#3f8f52'; c.beginPath(); c.arc(bx + dx, 432, r, Math.PI, 0); c.fill(); } }
    });
    const m = new THREE.MeshBasicMaterial({ map: tex }); worldMats.push(m); return m;
  }
  // ---- walls: flat panels that face into the room, so the room is open to a camera outside it and closed from within ----
  const FACE = { N: [0, 1, 0, 0], S: [Math.PI, -1, 0, 0], W: [Math.PI / 2, 0, 0, 1], E: [-Math.PI / 2, 0, 0, -1] }; // facing: rotation, and which way "in" is
  // A wall's paint: its colour, a little lighter toward the ceiling and darker toward the floor (where less light reaches), a soft
  // shadow line under the ceiling, faint vertical stripes like wallpaper, and a fine grain so it is not one flat field.
  const wallTex = {};
  function wallPaint(colour) { if (wallTex[colour]) return wallTex[colour]; const t = paint(256, 512, (c, W, H) => { c.fillStyle = colour; c.fillRect(0, 0, W, H);
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,0,0.16)'); g.addColorStop(0.07, 'rgba(255,255,255,0.10)'); g.addColorStop(0.5, 'rgba(255,255,255,0.02)'); g.addColorStop(0.86, 'rgba(0,0,0,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0.30)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 32) { c.fillStyle = 'rgba(255,255,255,0.045)'; c.fillRect(x, 0, 14, H); c.fillStyle = 'rgba(0,0,0,0.03)'; c.fillRect(x + 14, 0, 1.5, H); }
      let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.045)'; c.fillRect(rnd() * W, rnd() * H, 1.5, 1.5 + rnd() * 3); } });
    t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return wallTex[colour] = t; }
  // Where a floor meets the walls it is a little darker, and darker again in the corners: a see-through painting laid just over the floor.
  /* Studio-made places: a floor in the place's own colour with some life in it (indoors: faint boards and wear; outdoors: mottled ground with tufts), one texture per colour and kind */
  const groundTex = {};
  function groundPaint(colour, kind) { const key = kind + colour; if (groundTex[key]) return groundTex[key]; const t = paint(512, 512, (c, W, H) => { c.fillStyle = colour; c.fillRect(0, 0, W, H); let sd = 7 + colour.length * 131 + colour.charCodeAt(1) * 17; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
      if (kind === 'out') { for (let i = 0; i < 46; i++) { const x = rnd() * W, y = rnd() * H, r = 30 + rnd() * 70, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rnd() < 0.5 ? 'rgba(255,255,220,0.10)' : 'rgba(0,20,10,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) { c.setTransform(1, 0, 0, 1, dx, dy); c.fillRect(x - r, y - r, r * 2, r * 2); } } c.setTransform(1, 0, 0, 1, 0, 0);
        for (let i = 0; i < 1500; i++) { const x = rnd() * W, y = rnd() * H; c.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,230,0.16)' : 'rgba(0,30,10,0.18)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd() * 4 - 2, y - 3 - rnd() * 5); c.stroke(); } }
      else { for (let y = 0; y < H; y += 64) { c.fillStyle = (y / 64) % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)'; c.fillRect(0, y, W, 62); c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, y + 62, W, 2); c.fillRect((y * 3 + 90) % W, y, 2, 62); c.fillRect((y * 5 + 310) % W, y, 2, 62); }
        for (let i = 0; i < 2600; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.07)'; c.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 10, 1.5); } } });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return (groundTex[key] = t); }
  const tiled = (colour, kind, w, d) => { const t = groundPaint(colour, kind).clone(); t.needsUpdate = true; t.repeat.set(w, d); return toon('#ffffff', { map: t }); };
  function floorShade(x0, x1, z0, z1) { const t = paint(256, 256, (c, W, H) => { c.clearRect(0, 0, W, H); for (const [a, b, d, e] of [[0, 0, 0, 44], [0, H, 0, H - 44], [0, 0, 44, 0], [W, 0, W - 44, 0]]) { const g = c.createLinearGradient(a, b, d, e); g.addColorStop(0, 'rgba(0,0,0,0.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, floorY + 0.004, (z0 + z1) / 2); m.renderOrder = 1; into.add(m); return m; }
  function wall(face, fixed, from, to, height, colour, holes = [], worldMat = null, trim = '#f3ead8') {
    const [ry] = FACE[face], alongX = face === 'N' || face === 'S', mat = toon('#ffffff', { map: wallPaint(colour) });
    /* each piece of wall takes its part of one painting of the whole wall (1.2 m wide, repeating; as tall as the wall), so the shading and
       the faint stripes line up across the pieces above, below and beside a window */
    const piece = (a, b, y0, y1) => { if (b - a < 0.01 || y1 - y0 < 0.01) return; const geo = new THREE.PlaneGeometry(b - a, y1 - y0), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (a + (b - a) * uv.getX(i)) / 1.2, (y0 + (y1 - y0) * uv.getY(i)) / height); const m = new THREE.Mesh(geo, mat); const c = (a + b) / 2, y = floorY + (y0 + y1) / 2; m.position.set(alongX ? c : fixed, y, alongX ? fixed : c); m.rotation.y = ry; into.add(m); };
    const hs = [...holes].sort((p, q) => p.at - q.at); let u = from;
    for (const h of hs) { const a = h.at - h.w / 2, b = h.at + h.w / 2; piece(u, a, 0, height); piece(a, b, 0, h.y0); piece(a, b, h.y1, height); u = b;
      // the window: frame, sill, cross bars, a hint of glass, and the world beyond it
      const inward = face === 'N' ? [0, 0.03] : face === 'S' ? [0, -0.03] : face === 'W' ? [0.03, 0] : [-0.03, 0], out = [-inward[0] / 0.03 * 2.6, -inward[1] / 0.03 * 2.6];
      const at = (c, y, dx = 0, dz = 0) => [alongX ? c + dx : fixed + inward[0] + dx, floorY + y, alongX ? fixed + inward[1] + dz : c + dz];
      const bar = (len, thick, c, y, vertical) => { const g = vertical ? [thick, len, 0.07] : [len, thick, 0.07]; const m = new THREE.Mesh(new THREE.BoxGeometry(alongX ? g[0] : g[2], g[1], alongX ? g[2] : g[0]), toon(trim)); m.position.set(...at(c, y)); into.add(m); };
      bar(h.w + 0.14, 0.08, h.at, h.y1 + 0.02); bar(h.w + 0.2, 0.1, h.at, h.y0 - 0.03); bar(h.y1 - h.y0, 0.08, a - 0.02, (h.y0 + h.y1) / 2, true); bar(h.y1 - h.y0, 0.08, b + 0.02, (h.y0 + h.y1) / 2, true);
      bar(h.w, 0.04, h.at, (h.y0 + h.y1) / 2); bar(h.y1 - h.y0, 0.04, h.at, (h.y0 + h.y1) / 2, true);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(h.w, h.y1 - h.y0), new THREE.MeshBasicMaterial({ color: '#cfeaff', transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })); glass.position.set(alongX ? h.at : fixed, floorY + (h.y0 + h.y1) / 2, alongX ? fixed : h.at); glass.rotation.y = ry; into.add(glass);
      if (worldMat && (face === 'N' || face === 'W')) { // light through the window: a shaft slanting down into the room, a bright patch where it lands, dust in the beam
        const d = [0.7, -0.8, 0.55],   // the one way sunlight travels (the key light in avatar-vrm.js uses the same slant)
        P = [[a, h.y0], [b, h.y0], [b, h.y1], [a, h.y1]].map(([c, y]) => new THREE.Vector3(alongX ? c : fixed, floorY + y, alongX ? fixed : c)), Q = P.map(v => { const k = (v.y - floorY - 0.012) / 0.8; return new THREE.Vector3(v.x + d[0] * k, floorY + 0.012, v.z + d[2] * k); });
        const pos = [], uv = [], quad = (A, B, C, D, ua, ub) => { for (const [v, u, w] of [[A, ua, 0], [B, ub, 0], [C, ub, 1], [A, ua, 0], [C, ub, 1], [D, ua, 1]]) { pos.push(v.x, v.y, v.z); uv.push(u, w); } };
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(P[i], P[j], Q[j], Q[i], i / 4, (i + 1) / 4); }
        const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        const shaft = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ map: beamTex, color: '#fff0c8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); shaft.renderOrder = 3; into.add(shaft);
        const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([Q[0], Q[1], Q[2], Q[0], Q[2], Q[3]].flatMap(v => [v.x, v.y, v.z]), 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
        const patch = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: paneTex, color: '#fff0c8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); patch.renderOrder = 2; into.add(patch);
        const mp = []; for (let i = 0; i < 46; i++) { const u = Math.random(), v = Math.random(), w = 0.08 + 0.85 * Math.random(), top = P[3].clone().lerp(P[2], u), bot = P[0].clone().lerp(P[1], u), p0 = bot.lerp(top, v), q0 = Q[0].clone().lerp(Q[1], u).lerp(Q[3].clone().lerp(Q[2], u), v), pt = p0.lerp(q0, w); mp.push(pt.x, pt.y, pt.z); }
        const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: '#fff6dc', size: 0.022, map: dotTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); motes.renderOrder = 4; into.add(motes);
        beams.push({ shaft: shaft.material, patch: patch.material, motes: motes.material, pts: motes, group: into });
      }
    }
    /* the world beyond: ONE panel for the whole wall (a panel per window put them on top of each other and they flickered), set 2.6 m back and
       running 2.6 m past both corners, so the panels of two neighbouring walls meet edge to edge at the corner instead of cutting through each
       other. A strip of grass fills the gap between the wall and the panel, so looking down through a window never shows the void. */
    if (worldMat && hs.length) { const back = face === 'N' ? [0, -2.6] : face === 'S' ? [0, 2.6] : face === 'W' ? [-2.6, 0] : [2.6, 0], span = to - from + 5.2, mid = (from + to) / 2;
      const w = new THREE.Mesh(new THREE.PlaneGeometry(span, 7), worldMat); w.position.set(alongX ? mid : fixed + back[0], floorY + 2.9, alongX ? fixed + back[1] : mid); w.rotation.y = ry; w.renderOrder = -2; into.add(w);
      const g = new THREE.Mesh(new THREE.PlaneGeometry(alongX ? span : 2.6, alongX ? 2.6 : span), new THREE.MeshBasicMaterial({ map: grassTex })); g.rotation.x = -Math.PI / 2; g.position.set(alongX ? mid : fixed + back[0] / 2, floorY - 0.35, alongX ? fixed + back[1] / 2 : mid); into.add(g); worldMats.push(g.material); }
    piece(u, to, 0, height);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(alongX ? to - from : 0.03, 0.1, alongX ? 0.03 : to - from), toon(trim)); skirt.position.set(alongX ? (from + to) / 2 : fixed + (face === 'W' ? 0.015 : -0.015), floorY + 0.05, alongX ? fixed + (face === 'N' ? 0.015 : -0.015) : (from + to) / 2); into.add(skirt);
  }
  const flat = (w, d, x, y, z, mat, up) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; m.position.set(x, y, z); into.add(m); return m; };
  const picture = (face, fixed, c, y, w, h, draw) => { const [ry] = FACE[face], alongX = face === 'N' || face === 'S', off = face === 'N' ? 0.02 : face === 'S' ? -0.02 : face === 'W' ? 0.02 : -0.02;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: paint(256, Math.round(256 * h / w), draw) })); m.position.set(alongX ? c : fixed + off, floorY + y, alongX ? fixed + off : c); m.rotation.y = ry; into.add(m); return m; };
  const shelfOfBooks = (x, z, wood, spines) => { TAG = 'shelf';
    box(0.9, 1.7, 0.04, x, floorY + 0.85, z - 0.13, wood); box(0.04, 1.7, 0.3, x - 0.45, floorY + 0.85, z, wood); box(0.04, 1.7, 0.3, x + 0.45, floorY + 0.85, z, wood);
    for (let i = 0; i < 5; i++) box(0.9, 0.035, 0.3, x, floorY + 0.05 + i * 0.41, z, wood);
    for (let row = 0; row < 4; row++) { let bx = x - 0.4, n = 0; while (bx < x + 0.36) { const wd = 0.03 + ((row * 7 + n * 5) % 4) * 0.009, ht = 0.25 + ((row * 3 + n * 11) % 5) * 0.022; if (!(row === 2 && n === 4)) box(wd, ht, 0.2, bx + wd / 2, floorY + 0.07 + row * 0.41 + ht / 2, z, spines[(row * 3 + n) % spines.length]); bx += wd + 0.006; n++; } } };
  const plant = (x, z, s = 1) => { TAG = ''; cyl(0.16 * s, 0.12 * s, 0.26 * s, x, floorY + 0.13 * s, z, '#c9744f'); for (const [dx, dy, dz, r] of [[0, 0.5, 0, 0.2], [0.12, 0.36, 0.05, 0.15], [-0.11, 0.4, -0.06, 0.16], [0.02, 0.68, 0.03, 0.13]]) ball(r * s, x + dx * s, floorY + dy * s + 0.1, z + dz * s, '#3f9a5a'); };

  // =================================== her dorm room ===================================
  const dorm = new THREE.Group(); into = dorm; place = 'dorm';
  const D = { x0: -2.05, x1: 3.1, z0: backZ - 0.32, z1: hip.z + 3.05, h: 2.5 }, campus = world('campus');
  const carpet = paint(256, 256, (c, W, H) => { c.fillStyle = '#3a2f52'; c.fillRect(0, 0, W, H); let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5200; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)'; c.fillRect(rnd() * W, rnd() * H, 2, 2); }
    c.strokeStyle = 'rgba(190,160,255,0.10)'; c.lineWidth = 3; for (let k = -W; k < W * 2; k += 64) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + H, H); c.stroke(); c.beginPath(); c.moveTo(k + H, 0); c.lineTo(k, H); c.stroke(); } }); carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping; carpet.repeat.set(5, 5); carpet.anisotropy = 4;
  TAG = 'floor'; reg(flat(D.x1 - D.x0, D.z1 - D.z0, (D.x0 + D.x1) / 2, floorY - 0.006, (D.z0 + D.z1) / 2, toon('#ffffff', { map: carpet }), true)); TAG = ''; floorShade(D.x0, D.x1, D.z0, D.z1);
  TAG = ''; flat(D.x1 - D.x0, D.z1 - D.z0, (D.x0 + D.x1) / 2, floorY + D.h, (D.z0 + D.z1) / 2, toon('#efe9f5'), false);
  wall('N', D.z0, D.x0, D.x1, D.h, '#6d5a8f', [{ at: 0.1, w: 1.15, y0: 1.05, y1: 2.05 }], campus);
  wall('W', D.x0, D.z0, D.z1, D.h, '#7a669c', [{ at: hip.z + 0.55, w: 1.2, y0: 0.95, y1: 2.0 }], campus);
  wall('E', D.x1, D.z0, D.z1, D.h, '#7a669c'); wall('S', D.z1, D.x0, D.x1, D.h, '#6d5a8f');
  // her bed, along the left wall
  const bedX = D.x0 + 0.55, bedZ = hip.z + 2.0; TAG = 'bed';
  box(1.0, 0.28, 2.0, bedX, floorY + 0.2, bedZ, '#2a2038'); box(0.96, 0.2, 1.96, bedX, floorY + 0.42, bedZ, '#e8e0f0'); box(0.98, 0.08, 1.3, bedX, floorY + 0.53, bedZ + 0.32, '#4b2a6b');   // frame, mattress, blanket
  box(1.0, 0.75, 0.08, bedX, floorY + 0.55, bedZ - 1.0, '#2a2038'); box(0.6, 0.12, 0.36, bedX, floorY + 0.59, bedZ - 0.72, '#f6f1fa');                                       // headboard, pillow
  TAG = ''; ball(0.1, bedX - 0.36, floorY + 0.64, bedZ - 0.86, '#f2b6cf'); ball(0.065, bedX - 0.36, floorY + 0.77, bedZ - 0.86, '#f2b6cf'); ball(0.03, bedX - 0.41, floorY + 0.84, bedZ - 0.86, '#f2b6cf'); ball(0.03, bedX - 0.31, floorY + 0.84, bedZ - 0.86, '#f2b6cf'); // the plushie she would deny owning
  // desk and laptop under the front wall, mini fridge by the counter, a rug of her own
  const deskX = 0.6, deskZ = D.z1 - 0.38;
  box(1.3, 0.05, 0.6, deskX, floorY + 0.74, deskZ, '#3b2a1c'); for (const [dx, dz] of [[-0.6, -0.25], [0.6, -0.25], [-0.6, 0.25], [0.6, 0.25]]) box(0.05, 0.72, 0.05, deskX + dx, floorY + 0.36, deskZ + dz, '#2a1d14');
  box(0.36, 0.02, 0.25, deskX - 0.1, floorY + 0.78, deskZ - 0.02, '#2b2b33'); box(0.36, 0.24, 0.02, deskX - 0.1, floorY + 0.9, deskZ + 0.12, '#2b2b33', -0.2); glow(new THREE.PlaneGeometry(0.32, 0.2), '#b7a3ff', deskX - 0.1, floorY + 0.905, deskZ + 0.105).rotation.set(0.2, Math.PI, 0);
  for (const [dx, c] of [[0.3, '#e03131'], [0.36, '#7fd0ff'], [0.33, '#ffd166']]) box(0.03, 0.03, 0.03, deskX + dx, floorY + 0.782, deskZ - 0.12 + (dx * 7) % 0.1, c);                 // her dice
  box(0.45, 0.06, 0.45, deskX - 0.1, floorY + 0.46, deskZ - 0.62, '#4b2a6b'); box(0.45, 0.5, 0.06, deskX - 0.1, floorY + 0.74, deskZ - 0.84, '#4b2a6b'); cyl(0.04, 0.04, 0.44, deskX - 0.1, floorY + 0.22, deskZ - 0.62, '#1c1626');
  box(0.5, 0.82, 0.5, COUNTER.x + 0.75, floorY + 0.41, COUNTER.z + 0.02, '#d9d4e6'); box(0.03, 0.3, 0.03, COUNTER.x + 0.56, floorY + 0.55, COUNTER.z + 0.28, '#9a94a8');
  // posters, and fairy lights along the back wall
  picture('S', D.z1, 0.6, 1.62, 0.7, 0.95, (c, W, H) => { c.fillStyle = '#1b1030'; c.fillRect(0, 0, W, H); c.fillStyle = '#e03131'; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 - Math.PI / 2; c.lineTo(W / 2 + 90 * Math.cos(a), H * 0.42 + 90 * Math.sin(a)); } c.fill(); c.fillStyle = '#fff'; c.font = 'bold 76px sans-serif'; c.textAlign = 'center'; c.fillText('20', W / 2, H * 0.42 + 26); c.font = 'bold 30px sans-serif'; c.fillText('ROLL FOR IT', W / 2, H - 40); });
  picture('E', D.x1, hip.z + 2.1, 1.6, 0.8, 0.6, (c, W, H) => { c.fillStyle = '#0d0b1a'; c.fillRect(0, 0, W, H); c.fillStyle = '#f5f0d0'; c.beginPath(); c.arc(W / 2, H / 2, 58, 0, 7); c.fill(); c.fillStyle = '#0d0b1a'; c.beginPath(); c.arc(W / 2 + 24, H / 2 - 8, 52, 0, 7); c.fill(); c.fillStyle = '#fff'; for (let i = 0; i < 26; i++) c.fillRect((i * 83) % W, (i * 47) % H, 3, 3); });
  picture('W', D.x0, hip.z - 0.75, 1.6, 0.6, 0.8, (c, W, H) => { c.fillStyle = '#2a0f1f'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ff8fc0'; c.lineWidth = 10; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(W / 2, H / 2, 24 + i * 22, 0.4 * i, 0.4 * i + 4.2); c.stroke(); } });
  for (let i = 0; i < 16; i++) glow(new THREE.SphereGeometry(0.028, 8, 6), ['#ffd98a', '#ff9cc4', '#a8c8ff'][i % 3], D.x0 + 0.25 + i * (D.x1 - D.x0 - 0.5) / 15, floorY + 2.28 - 0.1 * Math.sin(i * Math.PI / 15 * 3) ** 2, D.z0 + 0.03);

  // =================================== your house: the living room ===================================
  const house = new THREE.Group(); into = house; place = 'house'; house.visible = false;
  const Hh = { x0: -4.5, x1: 3.1, z0: backZ - 0.36, z1: hip.z + 4.7, h: 2.75 }, yard = world('yard');
  const boards = paint(512, 512, (c, W, H) => { c.fillStyle = '#c99a63'; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 64) { c.fillStyle = y % 128 ? '#c39258' : '#d1a46d'; c.fillRect(0, y, W, 62); c.fillStyle = '#9a6f3f'; c.fillRect(0, y + 62, W, 2); c.fillRect((y * 3) % W, y, 2, 62); c.fillRect((y * 5 + 200) % W, y, 2, 62); } }); boards.wrapS = boards.wrapT = THREE.RepeatWrapping; boards.repeat.set(4, 5);
  TAG = 'floor'; reg(flat(Hh.x1 - Hh.x0, Hh.z1 - Hh.z0, (Hh.x0 + Hh.x1) / 2, floorY - 0.006, (Hh.z0 + Hh.z1) / 2, toon('#ffffff', { map: boards }), true)); TAG = ''; floorShade(Hh.x0, Hh.x1, Hh.z0, Hh.z1);
  TAG = ''; flat(Hh.x1 - Hh.x0, Hh.z1 - Hh.z0, (Hh.x0 + Hh.x1) / 2, floorY + Hh.h, (Hh.z0 + Hh.z1) / 2, toon('#fbf7ef'), false);
  /* (since 1 Dec this is also the rented cabin in Off Season: warm log walls and a writing desk) */
  wall('N', Hh.z0, Hh.x0, Hh.x1, Hh.h, '#b9895a', [{ at: -2.9, w: 1.5, y0: 0.95, y1: 2.15 }, { at: 0.1, w: 1.2, y0: 1.05, y1: 2.1 }], yard, '#f3e2c4');
  wall('W', Hh.x0, Hh.z0, Hh.z1, Hh.h, '#a97a4d', [{ at: hip.z + 1.7, w: 2.4, y0: 0.6, y1: 2.25 }], yard, '#f3e2c4');
  wall('E', Hh.x1, Hh.z0, Hh.z1, Hh.h, '#a97a4d', [], null, '#f3e2c4'); wall('S', Hh.z1, Hh.x0, Hh.x1, Hh.h, '#b9895a', [], null, '#f3e2c4');
  // the couch: she sits at its right-hand end (the same seat her armchair has in the dorm), with room beside her
  TAG = 'chair'; const cw = 2.5, cx = -0.88, baseH = seatTop - floorY - 0.12;
  box(cw, baseH, 0.66, cx, floorY + baseH / 2, hip.z - 0.02, '#3f6f8f'); box(cw, 0.95, 0.18, cx, seatTop + 0.3, hip.z - 0.37, '#4a82a6', -0.28);
  for (let i = 0; i < 3; i++) box(0.74, 0.15, 0.56, 0.02 - i * 0.78, seatTop - 0.07, hip.z + 0.03, '#5a9cc4');
  box(0.14, 0.32, 0.66, 0.42, seatTop + 0.08, hip.z - 0.02, '#4a82a6'); box(0.14, 0.32, 0.66, cx - cw / 2 + 0.02, seatTop + 0.08, hip.z - 0.02, '#4a82a6');
  TAG = ''; box(0.4, 0.4, 0.14, -1.6, seatTop + 0.22, hip.z - 0.2, '#ffd166', -0.3); box(0.36, 0.36, 0.14, -0.9, seatTop + 0.2, hip.z - 0.2, '#ff8fc0', -0.3);                              // cushions
  TAG = 'table'; box(1.5, 0.06, 0.5, -0.45, tableTop - 0.03, tableZ + 0.07, '#8a5a34'); for (const [dx, dz] of [[-0.68, -0.19], [0.68, -0.19], [-0.68, 0.19], [0.68, 0.19]]) box(0.06, tableTop - floorY - 0.06, 0.06, -0.45 + dx, (tableTop - 0.06 + floorY) / 2, tableZ + 0.07 + dz, '#6b4326');
  TAG = 'floor'; reg(flat(3.4, 2.5, -0.6, floorY + 0.004, hip.z + 1.0, toon('#d9534f'), true)); reg(flat(3.0, 2.1, -0.6, floorY + 0.008, hip.z + 1.0, toon('#f6e7c8'), true));                    // rug
  // TV on its stand, against the front wall, facing the couch
  const tvZ = Hh.z1 - 0.32, tvX = -0.7; TAG = 'tv';
  box(1.7, 0.5, 0.42, tvX, floorY + 0.25, tvZ, '#6b4326'); box(1.45, 0.84, 0.07, tvX, floorY + 1.02, tvZ + 0.06, '#1b1b22');
  const tvScreen = glow(new THREE.PlaneGeometry(1.36, 0.75), '#101018', tvX, floorY + 1.02, tvZ + 0.02); tvScreen.rotation.y = Math.PI; TAG = 'tv'; reg(tvScreen);
  // bookshelf and kitchen corner on her usual anchors, so fetching a book or a drink works here too
  shelfOfBooks(SHELF.x, SHELF.z, '#8a5a34', ['#d9534f', '#3f6f8f', '#56ab66', '#f0ad4e', '#8f6fc4', '#e8855a', '#3aa6b9', '#c94f7c']);
  TAG = 'counter'; const kx0 = COUNTER.x - 0.5, kLen = Hh.x1 - 0.05 - kx0, kMid = kx0 + kLen / 2;
  box(kLen, 0.9, 0.5, kMid, floorY + 0.45, COUNTER.z, '#f7f3ea'); box(kLen + 0.04, 0.05, 0.56, kMid, floorY + 0.925, COUNTER.z + 0.02, '#5a4636'); box(kLen, 0.6, 0.32, kMid, floorY + 1.95, COUNTER.z - 0.08, '#f7f3ea');
  for (let i = 0; i < 3; i++) box(0.02, 0.5, 0.02, kx0 + 0.3 + i * (kLen - 0.6) / 2, floorY + 1.95, COUNTER.z + 0.09, '#b9a78a');
  cyl(0.07, 0.085, 0.19, COUNTER.x + 0.15, floorY + 1.045, COUNTER.z, '#d9534f'); cyl(0.05, 0.05, 0.14, COUNTER.x - 0.2, floorY + 1.02, COUNTER.z - 0.05, '#8a5a34'); box(0.36, 0.03, 0.3, kx0 + kLen - 0.45, floorY + 0.955, COUNTER.z, '#9aa3ad');
  TAG = ''; box(0.7, 1.75, 0.66, Hh.x1 - 0.42, floorY + 0.875, hip.z - 0.42, '#dfe6ea'); box(0.03, 0.5, 0.03, Hh.x1 - 0.8, floorY + 1.2, hip.z - 0.14, '#9aa3ad');                              // fridge
  // the front door, dining table, plants, pictures, a standing lamp
  TAG = 'door'; box(0.08, 2.05, 1.0, 3.05, floorY + 1.02, DOOR[1], '#c9744f'); box(0.1, 2.15, 0.08, 3.04, floorY + 1.07, DOOR[1] - 0.54, '#ffffff'); box(0.1, 2.15, 0.08, 3.04, floorY + 1.07, DOOR[1] + 0.54, '#ffffff'); ball(0.035, 2.99, floorY + 1.0, DOOR[1] + 0.36, '#ffd166');
  TAG = ''; const dx = -3.25, dz = hip.z + 3.5; cyl(0.62, 0.62, 0.05, dx, floorY + 0.75, dz, '#8a5a34', 28); cyl(0.07, 0.2, 0.73, dx, floorY + 0.37, dz, '#6b4326');
  for (const [ax, az, ry] of [[-0.85, 0, Math.PI / 2], [0.85, 0, -Math.PI / 2]]) { box(0.42, 0.05, 0.42, dx + ax, floorY + 0.46, dz + az, '#f6e7c8'); box(0.42, 0.5, 0.05, dx + ax * 1.24, floorY + 0.73, dz + az, '#8a5a34', 0, ry); cyl(0.03, 0.03, 0.44, dx + ax, floorY + 0.22, dz + az, '#6b4326'); }
  plant(Hh.x0 + 0.4, Hh.z0 + 0.45, 1.5); plant(2.55, hip.z + 3.9, 1.2); plant(-2.3, tvZ - 0.05, 1);
  box(0.035, 1.55, 0.035, -2.15, floorY + 0.78, backZ + 0.05, '#5a4636'); box(0.3, 0.03, 0.3, -2.15, floorY + 0.015, backZ + 0.05, '#5a4636'); glow(new THREE.CylinderGeometry(0.12, 0.2, 0.26, 18, 1, true), '#ffe2ad', -2.15, floorY + 1.62, backZ + 0.05).material.side = THREE.DoubleSide;
  picture('E', Hh.x1, hip.z + 2.6, 1.6, 1.1, 0.75, (c, W, H) => { c.fillStyle = '#fbf7ef'; c.fillRect(0, 0, W, H); c.fillStyle = '#7fd0ff'; c.fillRect(14, 14, W - 28, H * 0.55); c.fillStyle = '#56ab66'; c.beginPath(); c.moveTo(14, H * 0.62); c.lineTo(90, 60); c.lineTo(160, H * 0.62); c.fill(); c.fillStyle = '#3f8f52'; c.beginPath(); c.moveTo(110, H * 0.62); c.lineTo(190, 40); c.lineTo(W - 14, H * 0.62); c.fill(); c.fillStyle = '#f0ad4e'; c.fillRect(14, H * 0.62, W - 28, H * 0.38 - 14); });
  picture('S', Hh.z1, 1.6, 1.65, 0.6, 0.6, (c, W, H) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); for (let i = 0; i < 4; i++) { c.fillStyle = ['#d9534f', '#f0ad4e', '#5bc0de', '#56ab66'][i]; c.fillRect(20 + (i % 2) * 112, 20 + (i > 1) * 112, 104, 104); } });

  // ---- for first person: the room's edges, what is in the way, where you arrive and where you can sit ----
  const eyeH = floorY + 1.6;
  const blocks = {
    dorm: [[-0.62, 0.62, hip.z - 0.62, hip.z + 0.58], [-0.58, 0.58, tableZ - 0.42, tableZ + 0.42], [SHELF.x - 0.6, SHELF.x + 0.6, D.z0, SHELF.z + 0.35], [COUNTER.x - 0.5, D.x1, D.z0, COUNTER.z + 0.42], [D.x0, bedX + 0.6, bedZ - 1.1, bedZ + 1.1], [deskX - 0.75, deskX + 0.75, deskZ - 0.95, D.z1]],
    house: [[cx - cw / 2 - 0.1, 0.55, hip.z - 0.62, hip.z + 0.58], [-1.3, 0.4, tableZ - 0.4, tableZ + 0.48], [SHELF.x - 0.6, SHELF.x + 0.6, Hh.z0, SHELF.z + 0.35], [kx0 - 0.1, Hh.x1, Hh.z0, COUNTER.z + 0.45], [tvX - 0.95, tvX + 0.95, tvZ - 0.4, Hh.z1], [dx - 1.25, dx + 1.25, dz - 0.75, dz + 0.75], [Hh.x1 - 0.85, Hh.x1, hip.z - 0.85, hip.z - 0.05]],
  };
  // what she cannot walk through: the real footprints of the furniture [x0, x1, z0, z1] (her path finder pads them)
  const pot = (x, z, r) => [x - r, x + r, z - r, z + r];
  const solid = {
    dorm: [[-0.44, 0.44, hip.z - 0.5, hip.z + 0.3], [-0.4, 0.4, tableZ - 0.18, tableZ + 0.22], [SHELF.x - 0.47, SHELF.x + 0.47, D.z0, SHELF.z + 0.15], [COUNTER.x - 0.38, COUNTER.x + 0.38, D.z0, COUNTER.z + 0.25], [COUNTER.x + 0.5, COUNTER.x + 1.0, D.z0, COUNTER.z + 0.27],
      pot(0.75, backZ + 0.1, 0.04), [D.x0, bedX + 0.5, bedZ - 1.04, bedZ + 1.0], [deskX - 0.65, deskX + 0.65, deskZ - 0.3, D.z1], [deskX - 0.33, deskX + 0.13, deskZ - 0.87, deskZ - 0.4]],
    house: [[cx - cw / 2 - 0.05, 0.49, hip.z - 0.5, hip.z + 0.31], [-1.2, 0.3, tableZ - 0.18, tableZ + 0.32], [SHELF.x - 0.47, SHELF.x + 0.47, Hh.z0, SHELF.z + 0.15], [kx0, Hh.x1, Hh.z0, COUNTER.z + 0.28], [Hh.x1 - 0.77, Hh.x1, hip.z - 0.75, hip.z - 0.09],
      [tvX - 0.85, tvX + 0.85, tvZ - 0.21, Hh.z1], [dx - 1.1, dx + 1.1, dz - 0.62, dz + 0.62], pot(Hh.x0 + 0.4, Hh.z0 + 0.45, 0.3), pot(2.55, hip.z + 3.9, 0.24), pot(-2.3, tvZ - 0.05, 0.2), pot(-2.15, backZ + 0.05, 0.04)],
  };
  // ---- from the Studio's map editor: extra things placed in her dorm and your house, and whole new rooms.
  // A new room is her usual furniture (chair, table, shelf, counter, door: so her routine works) in a shell of its own size
  // and colours, plus whatever was placed in it.
  const maps = A.maps || {}, groups = { dorm, house }, names = { dorm: 'her dorm', house: 'your house' }, bounds = { dorm: D, house: Hh }, spawn = { dorm: [2.2, hip.z + 1.1], house: [-1.9, hip.z + 2.5] };
  const baseSolid = { dorm: solid.dorm.map(r => [...r]), house: solid.house.map(r => [...r]) };
  const ELECTRIC = new Set(['stringlights', 'lanterns', 'desklamp', 'lavalamp', 'projector', 'recordplayer', 'arcade', 'tv', 'lamp', 'coffeecart']), electric = {}, outdoor = {}; let powerOn = true;   // what goes dark when the power is out (candles, fires and anything on batteries stay lit)
  const FLAME = { campfire: 5, fireplace: 4, candles: 3, dinner: 2, lantern: 1 }, flameOf = {};
  const alive = {}, bare = {}, dark = {}, perches = {};   // perches: the placed things she can go and sit or lie on   // alive: what moves in each room (flames, lights); bare: rooms without her dorm furniture
  function addItems(group, name, items) {
    const g = new THREE.Group(); g.position.y = floorY; const flames = [];
    for (const it of items || []) { try { const b = buildItem(THREE, toon, outline, it); g.add(b); if (FLAME[it.kind]) b.traverse(o => { if (o.isPointLight) flames.push([FLAME[it.kind], o]); }); if (b.userData.tick) (alive[name] = alive[name] || []).push(b.userData.tick); if (ELECTRIC.has(it.kind)) { (electric[name] = electric[name] || []).push(b); if (b.userData.tick) { const run = alive[name].pop(); alive[name].push((t, n) => { if (powerOn) run(t, n); }); } } const pc = perchOf(it); if (pc && Math.hypot(it.x, it.z - hip.z) > 0.5) (perches[name] = perches[name] || []).push(pc); if (it.solid) for (const f of footprints(it)) { solid[name].push(f); blocks[name].push(f); } } catch (e) { console.warn('map item', e); } }
    // the strongest flame in the room throws real shadows of its own (one per room: each costs six small shadow pictures)
    const top = flames.sort((p, q) => q[0] - p[0])[0]; if (top && !flameOf[name]) { const l = top[1]; l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.006; l.shadow.normalBias = 0.03; l.shadow.radius = 3; l.shadow.camera.near = 0.08; l.shadow.camera.far = Math.max(4, l.distance || 8); flameOf[name] = l; const at = l.position.clone(); (alive[name] = alive[name] || []).push(t => { l.position.set(at.x + 0.035 * Math.sin(t / 130) * Math.sin(t / 410), at.y + 0.02 * Math.sin(t / 170), at.z + 0.03 * Math.cos(t / 150) * Math.sin(t / 370)); }); }   // the flame shifts, so the shadows breathe
    group.add(g);
  }
  addItems(dorm, 'dorm', (maps.dorm || {}).items); addItems(house, 'house', (maps.house || {}).items);
  const storySeats = {};
  for (const m0 of maps.custom || []) {
    if (!m0 || !m0.id || groups[m0.id]) continue;
    /* furniture that was placed sticking through a wall is slid back inside the room (things hung on a wall are left alone). The saved map is not changed. */
    const m = m0.open ? m0 : { ...m0, items: (m0.items || []).map(it => { try { if ((it.y || 0) > 0.3) return it; const f = footprint(it), x0 = -2.05 - (+m0.left || 0) + 0.03, x1 = 3.1 + (+m0.right || 0) - 0.03, z0 = D.z0 + 0.03, z1 = hip.z + 3.05 + (+m0.front || 0) - 0.03, dx = Math.max(0, x0 - f[0]) - Math.max(0, f[1] - x1), dz = Math.max(0, z0 - f[2]) - Math.max(0, f[3] - z1); return dx || dz ? { ...it, x: it.x + dx, z: it.z + dz } : it; } catch { return it; } }) };
    const g = new THREE.Group(); g.visible = false; into = g; place = m.id; TAG = '';
    const B = { x0: -2.05 - (+m.left || 0), x1: 3.1 + (+m.right || 0), z0: D.z0, z1: hip.z + 3.05 + (+m.front || 0), h: Math.max(2.3, +m.height || 2.6) }, out = world(m.outside === 'yard' ? 'yard' : 'campus');
    outdoor[m.id] = !!m.open; bare[m.id] = !!m.bare; dark[m.id] = m.open ? (m.sky === 'night' ? 1 : m.sky === 'dusk' ? 0.5 : 0) : Math.max(0, Math.min(1, +m.dim || 0));
    if (m.open) { // outdoors: ground to the horizon, a sky, no walls
      const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2;
      const gc = m.floor || '#4f8a55';
      TAG = 'floor'; reg(flat(B.x1 - B.x0, B.z1 - B.z0, cx, floorY - 0.006, cz, tiled(gc, 'out', (B.x1 - B.x0) / 3, (B.z1 - B.z0) / 3), true)); TAG = '';
      const far = new THREE.Mesh(new THREE.CircleGeometry(30, 48), tiled(gc, 'out', 20, 20)); far.rotation.x = -Math.PI / 2; far.position.set(cx, floorY - 0.012, cz); g.add(far);
      const SKY = { night: ['#070b24', '#1b2452', '#3a3f7a'], dusk: ['#2a2f6e', '#c76a8a', '#ffb27a'], day: ['#3f8fe0', '#8cc8ff', '#e6f6ff'] }[m.sky] || ['#3f8fe0', '#8cc8ff', '#e6f6ff'];
      const sky = new THREE.Mesh(new THREE.SphereGeometry(32, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, map: paint(2048, 512, (c, W, H) => {
        const gr = c.createLinearGradient(0, 0, 0, H * 0.52); gr.addColorStop(0, SKY[0]); gr.addColorStop(0.6, SKY[1]); gr.addColorStop(1, SKY[2]); c.fillStyle = gr; c.fillRect(0, 0, W, H); c.fillStyle = SKY[2]; c.fillRect(0, H * 0.52, W, H);
        let sd = 5 + String(m.id).length * 977; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, night = m.sky === 'night';
        /* clouds: soft flat-bottomed heaps, fewer and darker at night; drawn three times across so the seam does not show */
        for (let i = 0; i < (night ? 5 : 11); i++) { const x = rnd() * W, y = H * (0.2 + rnd() * 0.2), k = 0.6 + rnd() * 0.9; c.fillStyle = night ? 'rgba(60,66,120,0.5)' : m.sky === 'dusk' ? 'rgba(255,214,190,0.75)' : 'rgba(255,255,255,0.9)';
          for (const dx of [-W, 0, W]) { for (const [ox, oy, r] of [[0, 0, 26], [34, -10, 32], [72, -2, 26], [104, 6, 18], [-28, 6, 18]]) { c.beginPath(); c.ellipse(x + dx + ox * k, y + oy * k * 0.6, r * k, r * k * 0.55, 0, 0, Math.PI * 2); c.fill(); } } }
        /* far hills and a line of trees on the horizon, in the ground's colour faded toward the sky */
        const hill = (base, amp, f1, f2, ph, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H * 0.53); for (let x = 0; x <= W; x += 8) { const a = x / W * Math.PI * 2; c.lineTo(x, H * base - H * amp * (0.55 + 0.3 * Math.sin(a * f1 + ph) + 0.15 * Math.sin(a * f2 + ph * 2.3))); } c.lineTo(W, H * 0.53); c.closePath(); c.fill(); };
        c.globalAlpha = night ? 0.9 : 0.55; hill(0.5, 0.075, 3, 7, 1.1, night ? '#141a3c' : gc); c.globalAlpha = night ? 1 : 0.8; hill(0.505, 0.04, 5, 11, 4.2, night ? '#0d1230' : gc); c.globalAlpha = 1;
        c.fillStyle = night ? '#0a0e26' : 'rgba(20,50,30,0.55)'; for (let x = 0; x < W; x += 9 + rnd() * 14) { const h2 = 6 + rnd() * 12, y = H * 0.502; c.beginPath(); c.moveTo(x - 5, y + 4); c.lineTo(x, y - h2); c.lineTo(x + 5, y + 4); c.closePath(); c.fill(); }
        c.fillStyle = night ? '#0a0e26' : gc; c.fillRect(0, H * 0.505, W, H * 0.5); }) })); sky.position.set(cx, floorY, cz); g.add(sky);
      if (m.sky === 'night' || m.sky === 'dusk') {
        const n = m.sky === 'night' ? 420 : 90, pos = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const a = (k * 2.399963) % (Math.PI * 2), e = 0.12 + 1.35 * ((k * 0.6180339) % 1), r = 30; pos[k * 3] = cx + r * Math.cos(e) * Math.cos(a); pos[k * 3 + 1] = floorY + r * Math.sin(e); pos[k * 3 + 2] = cz + r * Math.cos(e) * Math.sin(a); }
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true })); g.add(stars);
        const moon = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32), new THREE.MeshBasicMaterial({ color: '#fff6d8' })); moon.position.set(cx - 9, floorY + 13, B.z0 - 22); moon.lookAt(cx, floorY + 1.5, cz); g.add(moon);
        const halo = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32), new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0.16 })); halo.position.copy(moon.position); halo.position.z -= 0.1; halo.quaternion.copy(moon.quaternion); g.add(halo);
        (alive[m.id] = alive[m.id] || []).push(t => { stars.material.opacity = 0.8 + 0.2 * Math.sin(t / 900); });
      }
    } else {
    TAG = 'floor'; reg(flat(B.x1 - B.x0, B.z1 - B.z0, (B.x0 + B.x1) / 2, floorY - 0.006, (B.z0 + B.z1) / 2, tiled(m.floor || '#3a2f52', 'in', (B.x1 - B.x0) / 2.4, (B.z1 - B.z0) / 2.4), true));
    TAG = ''; floorShade(B.x0, B.x1, B.z0, B.z1); flat(B.x1 - B.x0, B.z1 - B.z0, (B.x0 + B.x1) / 2, floorY + B.h, (B.z0 + B.z1) / 2, toon('#f2eef6'), false);
    const wc = m.wall || '#6d5a8f';
    wall('N', B.z0, B.x0, B.x1, B.h, wc, m.windows === false ? [] : [{ at: 0.1, w: 1.15, y0: 1.05, y1: 2.05 }], out);
    wall('W', B.x0, B.z0, B.z1, B.h, wc, m.windows === false ? [] : [{ at: (B.z0 + B.z1) / 2, w: 1.4, y0: 0.95, y1: 2.05 }], out); wall('E', B.x1, B.z0, B.z1, B.h, wc); wall('S', B.z1, B.x0, B.x1, B.h, wc);
    }
    groups[m.id] = g; names[m.id] = m.name || 'a new place'; bounds[m.id] = B; spawn[m.id] = [2.2, hip.z + 1.1];
    solid[m.id] = [solid.dorm[0], solid.dorm[1], solid.dorm[2], solid.dorm[3], solid.dorm[5]].map(r => [...r]); blocks[m.id] = blocks.dorm.slice(0, 4).map(r => [...r]);
    addItems(g, m.id, m.items);
    /* story rooms: the chair nearest her own seat is yours, and you sit in it when you arrive (across the table from her) */
    if (m.story) { let best = null, bd = 2.5; for (const it of m.items || []) if (it.kind === 'chair') { const d = Math.hypot(it.x || 0, it.z || 0); if (d < bd) { bd = d; best = it; } }
      if (best) storySeats[m.id] = { tag: 'chair', at: [best.x || 0, best.z || 0], out: [(best.x || 0) + 0.7, best.z || 0], h: floorY + 1.15 }; }
  }
  // ---- weather you can see: rain and snow falling outside the windows (or all around, in a place under the open sky), and
  // lightning in a storm. Each place has its own drops, in boxes: just beyond its window walls, or over the whole of an outdoor place.
  const fx = {}, flake = paint(32, 32, (c, W) => { const g = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); });   // a soft round flake
  for (const name in groups) { const B = bounds[name], open = !!(maps.custom || []).find(m => m.id === name && m.open);
    const zones = open ? [[B.x0 - 5, B.x1 + 5, B.z0 - 5, B.z1 + 5]] : [[B.x0 - 2.5, B.x1 + 0.5, B.z0 - 2.5, B.z0 - 0.12], [B.x0 - 2.5, B.x0 - 0.12, B.z0, B.z1]], top = open ? 6 : 3.4;
    const nR = open ? 900 : 520, nS = open ? 700 : 380, seed = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    const rp = new Float32Array(nR * 6), sp = new Float32Array(nS * 3), rg = new THREE.BufferGeometry(), sg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#c4dcff', transparent: true, opacity: 0.6, depthWrite: false })), snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: open ? 0.07 : 0.06, map: flake, transparent: true, opacity: 0.95, depthWrite: false }));
    rain.frustumCulled = snow.frustumCulled = false; rain.visible = snow.visible = false; groups[name].add(rain, snow);
    const at = (i, salt) => { const z = zones[i % zones.length]; return [z[0] + seed(i * 3 + salt) * (z[1] - z[0]), z[2] + seed(i * 7 + salt + 1) * (z[3] - z[2])]; };
    fx[name] = { rain, snow, step(kind, t) { const T = t / 1000;
        if (kind === 'rainy' || kind === 'stormy') { const sp1 = kind === 'stormy' ? 11 : 8, lean = kind === 'stormy' ? 0.35 : 0.1; for (let i = 0; i < nR; i++) { const [x, z] = at(i, 0), y = floorY + top - ((seed(i) * top + T * sp1 * (0.8 + 0.4 * seed(i + 9))) % top), o = i * 6; rp[o] = x + lean * (top - (y - floorY)) * 0.3; rp[o + 1] = y; rp[o + 2] = z; rp[o + 3] = rp[o] + lean * 0.09; rp[o + 4] = y - 0.26; rp[o + 5] = z; } rg.attributes.position.needsUpdate = true; }
        if (kind === 'snowy') { for (let i = 0; i < nS; i++) { const [x, z] = at(i, 5), y = floorY + top - ((seed(i) * top + T * (0.55 + 0.5 * seed(i + 4))) % top), o = i * 3; sp[o] = x + 0.25 * Math.sin(T * 0.9 + i); sp[o + 1] = y; sp[o + 2] = z + 0.15 * Math.cos(T * 0.7 + i * 1.3); } sg.attributes.position.needsUpdate = true; }
        rain.visible = kind === 'rainy' || kind === 'stormy'; snow.visible = kind === 'snowy'; } }; }
  let flashAt = -1e9, nextFlash = 0;
  /* Fewer draws, same picture. In each place, the pieces that never change once built (plain toon colours: no animation, nothing electric,
     nothing see-through) are drawn as one merged mesh per material, and their ink outlines as one line set per place. The pieces themselves
     stay where they are with an invisible material, so taps, seats and the movie-night outlines still find them. In the headset every draw
     happens once per eye, so this matters most there. WIZRA_NOBATCH (a test switch) leaves the rooms as they were. */
  const HIDE = [0, 1, 2].map(side => new THREE.MeshBasicMaterial({ visible: false, side })),   /* (one per side, so a tap tests the same faces as before) */ batched = { meshes: 0, merged: 0, lines: 0 };
  function batchStatic(root, name, optIn = false) {   /* optIn: only pieces marked userData.batchOK (for rooms built elsewhere, where any piece might be moved later) */
    const live = new Set(electric[name] || []), inv = new THREE.Matrix4(), m4 = new THREE.Matrix4(); root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
    const still = o => { if (optIn && !o.userData.batchOK) return false; for (let q = o; q && q !== root; q = q.parent) if (live.has(q) || q.userData.tick || q.userData.nobatch || !q.visible) return false; return true; };
    const bins = new Map(), inks = new Map(), keep = ['position', 'normal', 'uv'];
    root.traverse(o => {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.batch === false) return; const mt = o.material, g = o.geometry;
      if (!mt.isMeshToonMaterial || mt.transparent || !mt.visible || mt.alphaTest || !g.attributes.position || !g.attributes.normal || !still(o)) return;
      m4.multiplyMatrices(inv, o.matrixWorld); if (m4.determinant() <= 0) return;   /* (a mirrored piece would turn inside out) */
      const key = [mt.color.getHexString(), mt.emissive.getHexString(), mt.map ? mt.map.uuid : '', mt.gradientMap ? mt.gradientMap.uuid : '', mt.side, mt.flatShading, keep.filter(k => g.attributes[k]).join(), o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0].join('|');
      let b = bins.get(key); if (!b) bins.set(key, b = { mt, cast: o.castShadow, receive: o.receiveShadow, list: [] }); const ng = (g.index ? g.toNonIndexed() : g.clone()); for (const k of Object.keys(ng.attributes)) if (!keep.includes(k)) ng.deleteAttribute(k); ng.morphAttributes = {}; ng.clearGroups(); ng.applyMatrix4(m4); b.list.push([o, ng]);
      for (const c of o.children) if (c.isLineSegments && c.material && c.material.isLineBasicMaterial && c.visible) { c.updateMatrixWorld(true); const lg = c.geometry.clone(); for (const k of Object.keys(lg.attributes)) if (k !== 'position') lg.deleteAttribute(k); lg.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, c.matrixWorld)); let L = inks.get(c.material); if (!L) inks.set(c.material, L = []); L.push([c, lg, o]); }
    });
    const done = new Set();
    for (const b of bins.values()) { if (b.list.length < 2) continue; let merged = null; try { merged = mergeGeometries(b.list.map(x => x[1]), false); } catch { merged = null; } if (!merged) continue;
      merged.computeBoundingSphere(); const m = new THREE.Mesh(merged, b.mt); m.castShadow = b.cast; m.receiveShadow = b.receive; m.userData.batched = true; m.matrixAutoUpdate = false; root.add(m);
      for (const [o] of b.list) { o.material = HIDE[o.material.side] || HIDE[0]; o.castShadow = false; done.add(o); } batched.meshes += b.list.length; batched.merged++; }
    for (const [mat, L] of inks) { const use = L.filter(x => done.has(x[2])); if (use.length < 2) continue; let merged = null; try { merged = mergeGeometries(use.map(x => x[1]), false); } catch { merged = null; } if (!merged) continue;
      const ls = new THREE.LineSegments(merged, mat); ls.matrixAutoUpdate = false; ls.userData.batched = true; root.add(ls); for (const [c] of use) c.visible = false; batched.lines += use.length; }
  }
  /* the cabin's writing desk (Off Season: the laptop where chapters are written), against the east wall */
  try { addItems(house, 'house', [{ kind: 'desk', x: 2.72, z: hip.z + 2.35, rot: -Math.PI / 2, color: '#7a5636' }, { kind: 'chair', x: 2.1, z: hip.z + 2.35, rot: Math.PI / 2, color: '#5a3f2a' }, { kind: 'laptop', x: 2.72, z: hip.z + 2.35, y: 0.75, rot: -Math.PI / 2 }, { kind: 'desklamp', x: 2.8, z: hip.z + 1.85, y: 0.75 }, { kind: 'bookpile', x: 2.8, z: hip.z + 2.85, y: 0.75 }]); } catch (e) { console.warn('cabin desk', e); }
  if (!(typeof window !== 'undefined' && window.WIZRA_NOBATCH)) for (const name in groups) { try { batchStatic(groups[name], name); } catch (e) { console.warn('room batching', name, e); } }

  return {
    batched, batch: (root, optIn) => { if (!(typeof window !== 'undefined' && window.WIZRA_NOBATCH)) try { batchStatic(root, '', optIn); } catch (e) { console.warn('room batching', e); } },
    sky: '', flash: 0, outdoor, get power() { return powerOn; },
    setPower(on) { powerOn = !!on; if (!on) this.tv.on = false;
      for (const n in electric) for (const g of electric[n]) g.traverse(o => { if (o.isPointLight) o.visible = powerOn; else if (o.isMesh && o.material && o.material.isMeshBasicMaterial && !o.material.map && o.material.side !== THREE.BackSide) { if (!powerOn) { if (!o.userData.lit) o.userData.lit = o.material.color.clone(); o.material.color.set('#17131f'); } else if (o.userData.lit) o.material.color.copy(o.userData.lit); } }); },
    groups, names, baseSolid, floorY,
    dorm, house, toon, outline, eyeH, solid,
    bounds, blocks, spawn, bare, dark, perches,
    live(name, t, night) { for (const f of alive[name] || []) f(t, night); },   // what moves in the room on screen
    seat: { dorm: { tag: 'bed', at: [bedX + 0.62, bedZ + 0.2], out: [bedX + 0.95, bedZ + 0.2], h: floorY + 1.12 }, house: { tag: 'chair', at: [-0.78, hip.z + 0.22], out: [-2.6, hip.z + 0.5], h: seatTop + 0.66 }, ...storySeats },
    sitOnArrive: storySeats,
    bed: { side: [bedX + 0.8, bedZ - 0.1], at: [bedX, bedZ - 0.1], top: floorY + 0.58 },
    mugAt: new THREE.Vector3(-0.55, tableTop + 0.045, tableZ + 0.16), lampAt: new THREE.Vector3(-2.15, floorY + 1.62, backZ + 0.05),
    tv: { screen: tvScreen, on: false, at: new THREE.Vector3(tvX, floorY + 1.02, tvZ) },
    tick(night, t) { // dusk and dark outside; the TV flickers when it is on
      const W = { cloudy: [0.78, 0.8, 0.84], rainy: [0.58, 0.62, 0.7], stormy: [0.42, 0.44, 0.55], foggy: [0.86, 0.86, 0.88], snowy: [0.92, 0.94, 1] }[this.sky] || [1, 1, 1];   // the player's real weather greys or brightens what is outside
      if (this.sky === 'stormy') { if (t > nextFlash) { flashAt = t; nextFlash = t + 3500 + Math.random() * 9000; } const d = t - flashAt; this.flash = d < 90 ? 1 : d < 160 ? 0.25 : d < 260 ? 0.8 : d < 700 ? 0.8 * (1 - (d - 260) / 440) : 0; } else this.flash = 0;   // lightning: a double flicker
      for (const n in fx) if (groups[n].visible) fx[n].step(this.sky, t);
      // the light through the windows: warm shafts by day (less under cloud, none in rain), a pale moonbeam on a clear night, and all of it blazing for an instant in lightning
      { const clear = { '': 1, cloudy: 0.4, foggy: 0.55, snowy: 0.5, rainy: 0.12, stormy: 0 }[this.sky] ?? 1, day = (1 - night) * clear, moon = night * 0.3 * Math.max(clear, 0.2) * (this.sky === 'stormy' ? 0 : 1), a = 0.26 * day + 0.1 * moon + 0.55 * this.flash, cold = this.flash > 0 || night > 0.6;
        for (const b of beams) { b.shaft.opacity = a; b.patch.opacity = Math.min(0.9, a * 2.4); b.motes.opacity = Math.min(1, (day + moon * 0.6) * (0.55 + 0.35 * Math.sin(t / 900))); const col = cold ? '#bcd0ff' : '#fff0c8'; b.shaft.color.set(col); b.patch.color.set(col); b.pts.position.y = 0.02 * Math.sin(t / 2300); } }
      const F = 1 + 1.4 * this.flash, k = (1 - 0.72 * night) * F; for (const m of worldMats) m.color.setRGB(k * W[0], (k * (1 - 0.05 * night) + 0.03 * night) * W[1], Math.min(1.6, (k + 0.12 * night) * W[2]));
      if (this.tv.on && this.tv.film) { const f = 0.5 + 0.5 * Math.sin(t / 140) * Math.sin(t / 370); this.tv.screen.material.color.set(this.tv.film).multiplyScalar(0.55 + 0.4 * f); }   // a film is on: its own colour, flickering
      else if (this.tv.on) this.tv.screen.material.color.setHSL((t / 9000) % 1, 0.55, 0.5 + 0.12 * Math.sin(t / 170)); else this.tv.screen.material.color.set('#101018');
    },
  };
}
