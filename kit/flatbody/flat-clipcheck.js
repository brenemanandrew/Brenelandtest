// The clipping monitor's probes, for any flat-style body (a FlatHuman's this.flatRoot, or a flatstyle person's group).
// The same ray tests the flat-style kit's test uses (kit/flatstyle/index.html poke and layerPoke), as plain functions:
//   skinThroughCloth(group, step)   skin that shows through the garment meant to cover it (torso and legs, arms)
//   clothThroughOuter(group, step)  trousers, skirt, belt or top showing through a jacket or cardigan
//   accThroughBody(group, step)     an accessory or hat sunk into the body or head (its surface inside the skin)
// Each returns { tested, bad, where: [[what, x, y, z], ...] (up to 6) }. tools/flat-clip-check.mjs runs them over every outfit,
// accessory, build and age through every ANIM_CODE on the real driver.
import * as THREE from 'three';

const rc = new THREE.Raycaster(), fn = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3(), d = new THREE.Vector3(), nm = new THREE.Matrix3();
const meshes = (g, f) => { const out = []; g.traverse((m) => { if (m.isMesh && m.visible && !m.userData.isOutline && f(m)) out.push(m); }); return out; };
function each(m, step, fn) {
  const pos = m.geometry.attributes.position, nor = m.geometry.attributes.normal; if (!nor) return;
  nm.getNormalMatrix(m.matrixWorld);
  for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); fn(v, n, i); }
}

export function skinThroughCloth(group, step = 4) {
  group.updateMatrixWorld(true);
  const skin = meshes(group, (m) => !!m.userData.skin), cloth = meshes(group, (m) => !!(m.userData.skin || m.userData.cloth));
  let tested = 0, bad = 0; const where = [];
  for (const m of skin) each(m, step, (p, nn) => {
    rc.set(o.copy(p).addScaledVector(nn, 0.3), d.copy(nn).negate()); rc.far = 0.36;
    const hits = rc.intersectObjects(cloth, false); if (!hits.length) return; tested++;
    const h0 = hits[0]; if (!h0.object.userData.skin || Math.abs(h0.distance - 0.3) > 0.006) return;
    const part = h0.object.userData.skin;
    const hc = hits.find((h) => h.object.userData.cloth === part && h.distance > h0.distance + 0.0005 && h.distance < h0.distance + 0.035);
    if (!hc || (h0.object.name === 'skin-leg' && hc.object.name === 'skirt')) return;   // (a thigh under a skirt reads as a contact, not skin showing)
    bad++; if (where.length < 6) where.push([part, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]);
  });
  return { tested, bad, where };
}

export function clothThroughOuter(group, step = 4) {
  group.updateMatrixWorld(true);
  const outer = meshes(group, (m) => m.userData.slot === 'outer'), inner = meshes(group, (m) => ['bottom', 'belt', 'top'].includes(m.userData.slot));
  if (!outer.length) return { tested: 0, bad: 0, where: [] };
  const all = inner.concat(outer); let tested = 0, bad = 0; const where = [];
  for (const m of inner) {
    const collar = m.userData.slot === 'top' && m.userData.cloth !== 'arm', pos = m.geometry.attributes.position;
    each(m, step, (p, nn, i) => {
      if (collar && pos.getY(i) > 1.42) return;   // (a shirt collar is meant to stand above the jacket's neckline)
      rc.set(o.copy(p).addScaledVector(nn, 0.3), d.copy(nn).negate()); rc.far = 0.36;
      const hits = rc.intersectObjects(all, false); if (!hits.length) return;
      const h0 = hits[0]; if (h0.object !== m || Math.abs(h0.distance - 0.3) > 0.006) return; tested++;
      if (hits.some((h) => h.object.userData.slot === 'outer' && h.distance > h0.distance + 0.0005 && h.distance < h0.distance + 0.035)) { bad++; if (where.length < 6) where.push([m.userData.slot, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]); }
    });
  }
  return { tested, bad, where };
}

export function accThroughBody(group, step = 3) {
  group.updateMatrixWorld(true);
  const acc = meshes(group, (m) => m.userData.slot === 'acc' || m.userData.slot === 'headwear'), body = meshes(group, (m) => !!m.userData.skin || m.userData.slot === 'outer' || m.userData.slot === 'top');
  let tested = 0, bad = 0; const where = [];
  for (const m of acc) each(m, step, (p, nn) => {
    // from just outside the accessory's surface, straight in: if body or clothes come before the accessory's own surface, the
    // accessory is sunk into them there
    rc.set(o.copy(p).addScaledVector(nn, 0.05), d.copy(nn).negate()); rc.far = 0.0495; tested++;
    // (only a surface facing the ray counts: the back of a double-sided garment behind a bag is not the bag sinking in)
    const hit = rc.intersectObjects(body, false).find((h) => h.face && fn.copy(h.face.normal).transformDirection(h.object.matrixWorld).dot(d) < 0);
    if (hit) { bad++; if (where.length < 6) where.push([m.userData.slot, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]); }
  });
  return { tested, bad, where };
}
