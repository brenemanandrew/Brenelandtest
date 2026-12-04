// Breneland motion batch: downloads a starter set of Mixamo clips (motion only, no skin) to your Downloads folder.
// Nothing is sent anywhere else: this talks only to mixamo.com.
// How to use:
//   1. In Chrome, sign in at https://www.mixamo.com
//   2. Press F12, open the Console tab, paste ALL of this file, press Enter.
//   3. If Chrome asks "Download multiple files?", click Allow.
//   4. Leave the tab open until the console says ALL DONE (about 10 to 20 minutes).
//   5. Put the downloaded .fbx files in a Google Drive folder named "Mixamo" (or tell Claude where they are).
// Each clip is looked up by name, so the list below can be edited freely. Walks and runs are exported "in place".
(async () => {
  const CLIPS = [
    // standing around
    'Happy Idle', 'Breathing Idle', 'Neutral Idle', 'Weight Shift', 'Bored', 'Thinking', 'Bashful', 'Leaning On A Wall', 'Yawn', 'Arm Stretching',
    // getting about
    'Walking', 'Female Walk', 'Happy Walk', 'Strut Walking', 'Old Man Walk', 'Jogging', 'Running', 'Left Turn', 'Right Turn', 'Jump',
    // talking and reacting
    'Talking', 'Waving', 'Standing Greeting', 'Asking Question', 'Laughing', 'Thankful', 'Telling A Secret', 'Shaking Head No', 'Hard Head Nod',
    'Standing Clap', 'Standing Thumbs Up', 'Standing Cheering', 'Disappointed', 'Pointing', 'Shrugging', 'Surprised',
    // things in hand
    'Drinking', 'Talking On A Cell Phone', 'Texting While Standing', 'Picking Up', 'Carrying', 'Opening A Door',
    // sitting
    'Stand To Sit', 'Sitting Idle', 'Sitting Talking', 'Sitting Laughing', 'Sitting Drinking', 'Sit To Stand',
    // fun
    'Dancing', 'Swing Dancing', 'Twist Dance', 'Chicken Dance', 'Fishing Cast', 'Fishing Idle',
    // poses (single frames)
    'Female Standing Pose', 'Male Standing Pose', 'Female Dance Pose', 'Female Action Pose',
  ];
  const IN_PLACE = /walk|jog|run|strut/i;
  const CHARACTER = '4f5d21e1-4ccc-41f1-b35b-fb2547bd8493'; // Y Bot: any Mixamo body works, the motion is refitted later
  const token = localStorage.access_token;
  if (!token) { console.log('%cNot signed in. Sign in to Mixamo first, then paste this again.', 'color:red;font-size:16px'); return; }
  const H = { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, 'X-Api-Key': 'mixamo2', 'X-Requested-With': 'XMLHttpRequest' };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // Mixamo's page does not let a script fetch the finished file (its security policy), so Chrome downloads it straight from
  // the link, like Mixamo's own Download button. The file keeps Mixamo's own name (the clip name).
  const save = (url) => { const a = document.createElement('a'); a.href = url; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); };
  const found = async (name) => {
    const r = await (await fetch('https://www.mixamo.com/api/v1/products?page=1&limit=24&order=&type=Motion%2CMotionPack&query=' + encodeURIComponent(name), { headers: H })).json();
    const list = (r.results || []).filter(x => x.type === 'Motion');
    return list.find(x => x.name.toLowerCase() === name.toLowerCase()) || list[0] || null;
  };
  let saved = 0; const failed = [], got = [];
  for (let i = 0; i < CLIPS.length; i++) {
    const want = CLIPS[i];
    try {
      const hit = await found(want); if (!hit) throw new Error('not found on Mixamo');
      const p = await (await fetch(`https://www.mixamo.com/api/v1/products/${hit.id}?similar=0&character_id=${CHARACTER}`, { headers: H })).json();
      const g = p.details.gms_hash;
      const params = g.params.map(([k, v]) => (IN_PLACE.test(want) && /in ?place/i.test(k) ? 1 : v)).join(',');
      const gms = { ...g, params, overdrive: 0, trim: [g.trim[0], g.trim[1]] };
      const ex = await fetch('https://www.mixamo.com/api/v1/animations/export', { method: 'POST', headers: H, body: JSON.stringify({ character_id: CHARACTER, gms_hash: [gms], preferences: { format: 'fbx7', skin: 'false', fps: '30', reducekf: '0' }, product_name: hit.name, type: 'Motion' }) });
      if (!ex.ok) throw new Error('export ' + ex.status);
      let url = ''; for (let t = 0; t < 90 && !url; t++) { await sleep(2000); const m = await (await fetch(`https://www.mixamo.com/api/v1/characters/${CHARACTER}/monitor`, { headers: H })).json(); if (m.status === 'completed') url = m.job_result; else if (m.status === 'failed') throw new Error('Mixamo could not export it'); }
      if (!url) throw new Error('timed out');
      save(url); saved++; await sleep(1500); got.push(hit.name === want ? want : want + ' -> ' + hit.name);
      console.log(`${i + 1}/${CLIPS.length}  ${want}${hit.name !== want ? ' (as "' + hit.name + '")' : ''}  ok`);
    } catch (e) { failed.push(want); console.log(`${i + 1}/${CLIPS.length}  ${want}  FAILED: ${e.message}`); }
    await sleep(900);
  }
  console.log(`%cALL DONE. Saved: ${saved}. Failed: ${failed.length}${failed.length ? ' (' + failed.join(', ') + ')' : ''}`, 'color:green;font-size:16px');
  console.log('Clips: ' + got.join(' | '));
})();
