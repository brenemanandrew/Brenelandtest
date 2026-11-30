// Inlines flatstyle.js into index.html between the FLATSTYLE markers, so index.html works on its own
// (only three.js comes from the CDN). Run after editing flatstyle.js: node kit/flatstyle/build.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export function inlined() {
  const src = fs.readFileSync(path.join(HERE, 'flatstyle.js'), 'utf8').replace(/^export /gm, '').trimEnd();
  const html = fs.readFileSync(path.join(HERE, 'index.html'), 'utf8');
  const a = html.indexOf('// FLATSTYLE:BEGIN'), b = html.indexOf('// FLATSTYLE:END');
  if (a < 0 || b < a) throw new Error('FLATSTYLE markers not found in index.html');
  const begin = html.slice(a, html.indexOf('\n', a) + 1);
  return html.slice(0, a) + begin + src + '\n' + html.slice(b);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(path.join(HERE, 'index.html'), inlined());
  console.log('index.html updated');
}
