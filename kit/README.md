# Breneland kit

Small, self-contained pieces for the Breneland game (Breneland-Next on Andrew's PC), built and tested here first.
Nothing in this folder talks to Brenai, VaM or any outside service: Breneland stays its own world. Ideas and techniques may be
shared with those projects; code and data do not cross over.

## tutorial/ - guided tours (ready)
`tutorial.js`: one file, no libraries. Dims the screen except a spotlight on the thing being explained, with a card beside it
(Back / Next / Skip, step count). A step can wait for the player to do something ("Walk to the mirror") and moves on by itself.
Lessons marked `atStart` open at every start with a "Don't show this at start" tick (saved in localStorage). `openHelp()` lists
every lesson to replay. Targets: a CSS selector, an element, a screen rect, or a point in the 3D world (pass THREE's projection).

To add it to Breneland-Next:
1. Copy `tutorial.js` next to the game's main script.
2. `import { Tutorial } from './tutorial.js';`
3. `const tut = new Tutorial({ project: (x, y, z) => new THREE.Vector3(x, y, z).project(camera), canvas: renderer.domElement });`
4. `tut.add({ id: 'welcome', name: 'Welcome', atStart: true, steps: [ ... ] });` then `tut.startAtStart();` once the scene is up.
5. A Help button calls `tut.openHelp()`.
See `demo.html` for a working example (a mirror in the world, a waiting step, buttons). `node kit/tutorial/test.mjs` checks it in a headless browser.
