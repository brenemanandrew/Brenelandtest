// Node helper for the tests: a local copy of three.js r181 (the version the kit's pages load from the CDN), so the headless pages
// and the Node checks can use it without the network after the first run. Looks in THREE_DIR, then node_modules, then a cache in
// the OS temp folder, and downloads the two build files (three.module.js imports three.core.js) only if none has them.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
export const THREE_VERSION = '0.181.0';
export const THREE_CDN = `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/`;
const FILES = ['three.module.js', 'three.core.js'];
const has = d => d && FILES.every(f => fs.existsSync(path.join(d, f)));
export async function threeDir() {
  if (has(process.env.THREE_DIR)) return process.env.THREE_DIR;
  try { const d = path.dirname(createRequire(import.meta.url).resolve('three/build/three.module.js')); if (has(d)) return d; } catch { /* not installed */ }
  const d = path.join(os.tmpdir(), 'breneland-kit-three-' + THREE_VERSION);
  if (has(d)) return d;
  fs.mkdirSync(d, { recursive: true });
  for (const f of FILES) {
    const r = await fetch(THREE_CDN + f); if (!r.ok) throw new Error('three.js download failed: ' + f + ' ' + r.status);
    fs.writeFileSync(path.join(d, f), Buffer.from(await r.arrayBuffer()));
  }
  return d;
}
