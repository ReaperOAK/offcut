// Rules checks, then a real browser run. Usage: node test.mjs [url]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { createSim, TWISTS } = new Function(readFileSync(new URL('./index.html', import.meta.url), 'utf8').match(/<script id="sim">([\s\S]*?)<\/script>/)[1] + ';return {createSim,TWISTS}')();
const DT = 1 / 120, mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];

// circling three frozen blots catches exactly those three and pays 10 * n^2 * chain
{
  const s = createSim({ W: 900, H: 510, x: 510, y: 255 });
  s.step(DT, 0, 0); s.enemies.length = 0;
  for (const [x, y] of [[450, 255], [440, 240], [460, 270], [700, 100]]) s.enemies.push({ k: 'staple', x, y, px: x, py: y, vx: 0, vy: 0, age: 0, born: 0, st: 3, stT: 99, a: 0, graze: 9, id: 1 });
  let cut;
  for (let i = 0; i < 400 && !cut; i++) { const a = Math.atan2(s.p.y - 255, s.p.x - 450) + 0.35; s.step(DT, Math.max(-1, Math.min(1, (450 + 60 * Math.cos(a) - s.p.x) / 20)), Math.max(-1, Math.min(1, (255 + 60 * Math.sin(a) - s.p.y) / 20))); cut = s.events.find((e) => e.type === 'cut' && e.count); }
  assert.equal(cut.count, 3); assert.equal(cut.pts, 10 * 6 * 6 * 2); // staples are worth 2 each
}
// a rock rolling over the line snaps it
{
  const s = createSim({ W: 900, H: 510, x: 100, y: 255 });
  for (let i = 0; i < 150; i++) s.step(DT, 1, 0);
  const q = s.trail[s.trail.length - 20]; s.enemies = [{ k: 'rock', x: q.x, y: q.y, vx: 0, vy: 0, age: 0, born: 0, a: 0, graze: 9, id: 1 }];
  s.step(DT, 1, 0); assert(s.events.some((e) => e.type === 'snap')); assert(s.trail.length < 21);
}
// circles a point until the check passes
const circle = (s, x, y, R, done) => { for (let i = 0; i < 1500 && !done(); i++) { s.invuln = 1; const a = Math.atan2(s.p.y - y, s.p.x - x) + 0.35, c = (v) => Math.max(-1, Math.min(1, v / 20)); s.step(DT, c(x + R * Math.cos(a) - s.p.x), c(y + R * Math.sin(a) - s.p.y)); } return done(); };
// the boss takes three cuts, then the sheet is clear
{
  const s = createSim({ W: 900, H: 510, x: 520, y: 255 }); s.stage = 4; s.quota = 99;
  const b = { k: 'boss', x: 450, y: 255, px: 450, py: 255, vx: 0, vy: 0, age: 0, born: 0, hp: 3, stun: 99, st: 9, a: 0, graze: 9, id: 1 };
  s.step(DT, 0, 0); s.enemies = [b]; const keep = () => { b.stun = 99; b.x = 450; b.y = 255; s.enemies = s.enemies.filter((e) => e === b); };
  assert(circle(s, 450, 255, 58, () => (keep(), b.hp === 2))); assert.equal(s.phase, 'play'); assert(s.enemies.includes(b));
  assert(circle(s, 450, 255, 58, () => (b.hp > 0 && keep(), b.hp === 0))); assert.equal(s.phase, 'pick');
}
// revive works once, clears the space around the player, and play goes on
{
  const s = createSim({ W: 900, H: 510, seed: 4 }); const die = () => { while (s.phase !== 'dead') s.step(DT, 0, 0); };
  assert.equal(s.revive(), false); die(); assert.equal(s.revive(), true); assert.equal(s.phase, 'play');
  assert(s.enemies.every((e) => Math.hypot(e.x - s.p.x, e.y - s.p.y) >= 220)); const t = s.t; die(); assert(s.t > t + 1.9); assert.equal(s.revive(), false);
}
// one free save in the first 8 seconds, never a second one
{
  const s = createSim({ W: 900, H: 510 }), hit = () => { s.invuln = 0; s.enemies = [{ k: 'blot', x: s.p.x, y: s.p.y, px: 0, py: 0, vx: 0, vy: 0, age: 0, born: 0, graze: 9, id: 1 }]; s.step(DT, 0, 0); return s.phase; };
  assert.equal(hit(), 'play'); assert.equal(hit(), 'dead');
  const late = createSim({ W: 900, H: 510 }); late.t = 9; late.enemies = [{ k: 'blot', x: late.p.x, y: late.p.y, px: 0, py: 0, vx: 0, vy: 0, age: 0, born: 0, graze: 9, id: 1 }]; late.step(DT, 0, 0); assert.equal(late.phase, 'dead');
}
// the first lesson: ink waits and cannot hurt; the first catch starts the real game
{
  const s = createSim({ W: 460, H: 1000, lesson: true }); for (let i = 0; i < 3600; i++) s.step(DT, 0, 0);
  assert.equal(s.phase, 'play'); assert.equal(s.enemies.length, 3);
  const e = s.enemies[0]; for (let i = 0; i < 300; i++) s.step(DT, Math.sign(e.x - s.p.x), Math.sign(e.y - s.p.y)); assert.equal(s.phase, 'play', 'touching ink is safe'); assert(s.events.some((q) => q.type === 'bump'));
  const cx = s.enemies.reduce((a, q) => a + q.x / 3, 0), cy = s.enemies.reduce((a, q) => a + q.y / 3, 0); assert(circle(s, cx, cy, 60, () => s.bestCut > 0)); assert.equal(s.lesson, false);
  s.invuln = 0; while (s.phase !== 'dead' && s.t < 90) s.step(DT, 0, 0); assert.equal(s.phase, 'dead', 'then it is a real game');
}
// new ink naps for new players, then chases
{
  const s = createSim({ W: 900, H: 510, twist: { nap: 3 } }), e = { k: 'blot', x: 100, y: 100, px: 100, py: 100, vx: 0, vy: 0, age: 0, born: 0, st: 0, stT: 1, a: 0, graze: 9, id: 1 }; s.enemies = [e]; s.invuln = 99;
  for (let i = 0; i < 340; i++) s.step(DT, 0, 0); assert.equal(e.x, 100, 'still while it naps'); for (let i = 0; i < 100; i++) s.step(DT, 0, 0); assert(e.x > 100, 'then it comes');
}
// same seed deals the same first hand of upgrades however you play; locked ones never appear
{
  const hand = (seed, x, pool) => { const s = createSim({ W: 900, H: 510, seed, x, pool }); for (let i = 0; i < x; i++) s.step(DT, 0, 0); s.got = 99; s.step(DT, 0, 0); assert.equal(s.phase, 'pick'); return s.stickers.map((k) => k.id).join(); };
  assert.equal(hand(7, 100), hand(7, 300)); for (let i = 0; i < 30; i++) assert(!/magnet|freeze/.test(hand(i, 100, ['long', 'quick', 'wide', 'glue'])));
}
// every daily twist runs, and standing still is never instant death
for (const twist of TWISTS) for (let i = 0; i < 30; i++) { const s = createSim({ W: 900, H: 510, seed: i, twist }); while (s.phase !== 'dead' && s.t < 60) { s.step(DT, 0, 0); s.events.length = 0; } assert(s.t > 3 && Number.isFinite(s.score), `${twist.name} ${s.t}`); }
// opening is safe, camping and endless kiting are not
const life = (bot, max) => Array.from({ length: 60 }, (_, i) => { const s = createSim({ W: 900, H: 510, seed: i + 1, x: 500 }); while (s.phase !== 'dead' && s.t < max) { s.step(DT, ...bot(s)); s.events.length = 0; } return s.t; });
const idle = life(() => [0, 0], 60); assert(Math.min(...idle) > 4.5 && mid(idle) < 12, `idle ${Math.min(...idle)} ${mid(idle)}`);
const kite = life((s) => { const dx = s.p.x - 450, dy = s.p.y - 255, d = Math.hypot(dx, dy) || 1, k = (190 - d) / 40; const x = -dy / d + (dx / d) * k, y = dx / d + (dy / d) * k, m = Math.hypot(x, y); return [x / m, y / m]; }, 400);
assert(Math.max(...kite) < 200, `kiting survived ${Math.max(...kite)}`);
console.log(`rules ok: idle dies at ${mid(idle).toFixed(1)}s, circling the arena at ${mid(kite).toFixed(1)}s, longest ${Math.max(...kite).toFixed(1)}s`);

const { chromium } = createRequire(new URL('../orbit/package.json', import.meta.url))('playwright-core');
const url = process.argv[2] || new URL('./index.html', import.meta.url).href;
const browser = await chromium.launch({ channel: 'msedge', args: ['--autoplay-policy=user-gesture-required'] });
const errors = [];
const open = async (opt) => { const c = await browser.newContext(opt), p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); await p.goto(url); return p; };
const get = (p, f) => p.evaluate(`(()=>{const o=window.__offcut,s=o.sim;return ${f}})()`);
const until = (p, f, t = 25000) => p.waitForFunction(`(()=>{const o=window.__offcut,s=o.sim;${f.includes("'dead'") ? 's.lesson=false;' : ''}return ${f}})()`, null, { timeout: t, polling: 15 });

// a circle too wide to close still gets the player into the first lesson
{
  const p = await open({ viewport: { width: 1280, height: 720 } }); await p.waitForTimeout(8500); assert.equal(await get(p, 'o.state'), 'title', 'nothing starts before the first press');
  await p.mouse.click(640, 300); for (let i = 0; i < 400 && (await get(p, 'o.state')) === 'title'; i++) { await p.mouse.move(640 + Math.cos(i * 0.1) * 300, 360 + Math.sin(i * 0.1) * 300); await p.waitForTimeout(25); }
  assert.equal(await get(p, 'o.state'), 'play'); assert.equal(await get(p, 's.lesson'), true); await p.close();
}
// mouse: wake, circle the play sticker with real moves, die, retry
{
  const p = await open({ viewport: { width: 1280, height: 720 } });
  await p.mouse.click(640, 300); assert.equal(await get(p, 'o.awake'), true); assert.equal(await get(p, 'o.state'), 'title');
  const [kx, ky, sc] = await get(p, '[s.stickers[0].x*o.scale,s.stickers[0].y*o.scale,o.scale]');
  for (let i = 0; i < 110 && (await get(p, 'o.state')) === 'title'; i++) { const a = -Math.PI / 2 + i * 0.11; await p.mouse.move(kx + Math.cos(a) * 75 * sc, ky + Math.sin(a) * 75 * sc); await p.waitForTimeout(25); }
  assert.equal(await get(p, 'o.state'), 'play', 'looping the sticker starts the game');
  // the lesson waits as long as it takes, then ends with the first catch
  await until(p, 's.lesson&&s.enemies.length===3&&s.enemies.every(e=>e.born<=0)'); await p.waitForTimeout(9000); assert.equal(await get(p, 'o.state'), 'play', 'nobody dies before their first cut');
  const [lx, ly] = await get(p, '[s.enemies.reduce((a,e)=>a+e.x/3,0)*o.scale,s.enemies.reduce((a,e)=>a+e.y/3,0)*o.scale]'), from = await get(p, `Math.atan2(s.p.y*o.scale-${ly},s.p.x*o.scale-${lx})`);
  for (let i = 0; i < 200 && (await get(p, 's.lesson')); i++) { const a = from + i * 0.11; await p.mouse.move(lx + Math.cos(a) * 75 * sc, ly + Math.sin(a) * 75 * sc); await p.waitForTimeout(25); }
  assert.equal(await get(p, 's.bestCut'), 3); assert.equal(await p.evaluate(() => save.learned), true);
  assert.equal(await get(p, 'o.audio.ctx.state'), 'running');
  await p.evaluate(() => { const o = window.__offcut.audio, a = (window.__an = o.ctx.createAnalyser()); a.fftSize = 2048; o.master.connect(a); });
  const rms = () => p.evaluate(async () => { let m = 0; const d = new Float32Array(2048); for (let i = 0; i < 40; i++) { window.__an.getFloatTimeDomainData(d); m = Math.max(m, Math.sqrt(d.reduce((s, x) => s + x * x, 0) / 2048)); await new Promise((r) => setTimeout(r, 25)); } return m; });
  const loud = await rms(); await p.keyboard.press('m'); await p.waitForTimeout(200); const quiet = await rms(); await p.keyboard.press('m');
  assert(loud > 0.02 && quiet < 0.001, `sound ${loud} muted ${quiet}`);
  // a run without a cut brings the waiting ink and the hint back; a good player starts straight away
  assert.deepEqual(await p.evaluate(() => { const was = { ...save }, out = [], go = (d) => { Object.assign(save, d); begin(); out.push(sim.lesson, sim.nap); }; go({ best: 20 }); go({ best: 2999 }); go({ best: 3000 }); Object.assign(save, was); begin(); return out; }), [true, 3, true, 1.5, false, 0]);
  await p.keyboard.press('p'); const t0 = await get(p, 's.t'); await p.waitForTimeout(250); assert.equal(await get(p, 's.t'), t0, 'pause freezes'); await p.keyboard.press('p');
  await p.evaluate(() => window.dispatchEvent(new Event('blur'))); assert.equal(await get(p, 'o.paused'), true); await p.waitForTimeout(400); await p.evaluate(() => window.dispatchEvent(new Event('focus'))); assert.equal(await get(p, 'o.paused'), true, 'coming back waits for a click'); await p.mouse.click(640, 360); assert.equal(await get(p, 'o.paused'), false);
  await p.evaluate(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')); }); assert.equal(await get(p, 'o.paused'), false, 'a focus blink does not pause');
  await p.setViewportSize({ width: 600, height: 900 }); await p.waitForTimeout(100); assert(await get(p, 's.p.x>0&&s.p.x<s.W&&s.p.y>0&&s.p.y<s.H')); await p.setViewportSize({ width: 1280, height: 720 });
  const waits = [];
  for (let i = 0; i < 3; i++) {
    await until(p, "o.state==='dead'&&o.deadT>.2", 90000);
    waits.push(await p.evaluate(() => { const t = performance.now(); dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); const ms = performance.now() - t, o = window.__offcut, s = o.sim; return o.state === 'play' && !s.score && !s.trail.length && !s.enemies.length && !o.counts.bits && !o.counts.pops ? ms : 1e9; })); // 1e9 = dirty reset
  }
  assert(Math.max(...waits) < 50, `retry ${waits}`);
  await until(p, "o.state==='dead'", 90000); await p.reload(); await p.waitForTimeout(200);
  assert(await p.evaluate(() => JSON.parse(localStorage['offcut.v1']).best > 0 || JSON.parse(localStorage['offcut.v1']).runs === 4), 'save persists');
  console.log(`mouse ok: sound ${loud.toFixed(3)} RMS, muted ${quiet.toFixed(5)}, retry ${Math.max(...waits).toFixed(1)}ms`);
}
// touch: tap wakes, drag steers
{
  const p = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  await p.touchscreen.tap(195, 500); assert.equal(await get(p, 'o.awake'), true); await p.keyboard.press('Space');
  const cdp = await p.context().newCDPSession(p), x0 = await get(p, 's.p.x');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 700 }] });
  for (let i = 1; i < 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200 + i * 6, y: 700 }] }); await p.waitForTimeout(20); }
  await p.waitForTimeout(200); assert((await get(p, 's.p.x')) > x0 + 40, 'drag right moves right');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(400); assert(await get(p, 'Math.hypot(s.p.vx,s.p.vy)<15'), 'lifting stops');
  // a loop drawn in a quarter of a second, far faster than the scissors move, is still followed to the end and closes
  await p.evaluate(() => { const s = __offcut.sim; s.lesson = false; s.enemies = []; s.invuln = 1e9; s.p.x = s.W / 2; s.p.y = s.H / 2; s.trail.length = 0; window.cuts = 0; const real = SFX.empty; SFX.empty = () => { cuts++; real(); }; });
  const at = (a) => ({ x: 200 + 60 * Math.cos(a), y: 600 + 60 * Math.sin(a) * (1 + a / 40) }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(0)] });
  for (let a = 0.4; a < 7.4; a += 0.4) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(a)] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForFunction(() => cuts > 0, null, { timeout: 4000 });
  // worst case: 64 enemies, long line, 4x slower CPU
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const ms = await p.evaluate(async () => {
    const o = window.__offcut, s = o.sim; s.lesson = false; s.invuln = 1e9; s.mods.long = 5; s.mods.glue = 2; s.quota = 200; s.stage = 9;
    for (let i = 0; i < 64; i++) s.enemies.push({ k: ['blot', 'staple', 'big'][i % 3], x: 30 + (i % 8) * 50, y: 150 + (i >> 3) * 90, px: 0, py: 0, vx: 0, vy: 0, age: 1, born: 0, st: 0, stT: 1, a: 0, graze: 9, id: i });
    const f = []; let l = performance.now(); for (let i = 0; i < 90; i++) { await new Promise(requestAnimationFrame); const n = performance.now(); f.push(n - l); l = n; } return f.sort((a, b) => a - b);
  });
  console.log(`touch ok: 64 enemies at 4x CPU slowdown, frame ${ms[45].toFixed(1)}ms median, ${ms[85].toFixed(1)}ms p95`);
}
// goals, the daily sheet, streaks and sharing
{
  const c = await browser.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage();
  p.on('pageerror', (e) => errors.push(e.message)); await p.goto(url);
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const saved = () => p.evaluate(() => JSON.parse(localStorage['offcut.v1'])), die = async () => { await p.evaluate(() => { const s = __offcut.sim; s.mods.tape = 0; }); await until(p, "o.state==='dead'&&o.deadT>.25", 90000); };
  const load = async (d) => { await p.evaluate((v) => { localStorage['offcut.v1'] = v; }, JSON.stringify({ best: 900, runs: 5, ...d })); await p.reload(); await p.waitForTimeout(200); };
  await load({ day: day(1), dayBest: 5000, streak: 4 });
  await p.click('#daily'); assert.equal(await get(p, 'o.state'), 'play');
  let v = await saved(); assert.deepEqual([v.day, v.streak, v.dayBest], [day(0), 5, 0]);
  await p.evaluate(() => { __offcut.sim.score = 777; }); await die(); v = await saved(); assert(v.dayBest >= 777 && v.best === 900, 'daily score stays out of the normal best');
  await p.click('#share'); const clip = await p.evaluate(() => navigator.clipboard.readText()); assert(/^Offcut daily .*\r?\nBiggest cut/.test(clip), clip);
  await p.keyboard.press('Space'); assert.equal((await saved()).streak, 5, 'a second go is the same day'); await die();
  await p.click('#daily'); await die(); await load({ day: day(3), streak: 9 }); await p.click('#daily'); assert.equal((await saved()).streak, 1, 'a missed day restarts the streak');
  await load({ goal: 2 }); await p.keyboard.press('Space'); await until(p, "s.t>.1");
  await p.evaluate(() => { __offcut.sim.events.push({ type: 'star', x: 100, y: 100, pts: 1 }); }); await until(p, 's.t>.3'); assert.equal((await saved()).goal, 3, 'star goal done');
  console.log('goals, daily, streak, share ok');
}
// portal host: saves go to it, ads sit between runs, one revive per run
{
  const c = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => { window.log = []; window.offcutHost = { start: async (h) => { window.hooks = h; return { best: 50, runs: 9, learned: true }; }, save: (d) => { window.kept = d; }, ready: () => log.push('ready'), playing: (on) => log.push(on), between: async () => { log.push('ad'); await new Promise((r) => setTimeout(r, 100)); }, canReward: () => true, reward: async () => window.earned }; });
  await p.goto(url); await p.waitForTimeout(300); await p.keyboard.press('Space');
  const die = () => until(p, "o.state==='dead'&&o.deadT>.25", 90000);
  await p.evaluate(() => { __offcut.sim.stage = 3; window.earned = false; }); await die(); assert(await p.isVisible('#revive'));
  await p.click('#revive'); await p.waitForTimeout(80); assert.equal(await get(p, 'o.state'), 'dead', 'no reward, no revive');
  await p.evaluate(() => { window.earned = true; __offcut.sim.score = 4242; }); await p.click('#revive'); await p.waitForTimeout(80); assert.equal(await get(p, 'o.state'), 'play'); assert(await get(p, 's.score>=4242'));
  await die(); await p.click('#mute'); assert(!(await p.isVisible('#revive'))); // Space must retry, not press mute again
  await p.keyboard.press('Space'); await p.keyboard.press('Space'); assert.equal(await get(p, 'o.state'), 'dead', 'waits for the ad'); await p.waitForTimeout(200); assert.equal(await get(p, 'o.state'), 'play');
  const [log, kept, own] = await p.evaluate(() => [window.log, window.kept, localStorage['offcut.v1']]);
  assert.deepEqual(log, ['ready', true, false, true, false, 'ad', true]); assert(kept.best >= 4242); assert.equal(own, undefined);
  await die(); await p.evaluate(() => { offcutHost.between = offcutHost.reward = () => Promise.reject(Error('ad broke')); }); await p.keyboard.press('Space'); await p.waitForTimeout(80); assert.equal(await get(p, 'o.state'), 'play', 'a broken ad never blocks a retry');
  // an ad that closes: the portal pauses, focus blinks, both come back at once and play goes on; a real portal pause stays
  await p.evaluate(() => { hooks.pause(true); dispatchEvent(new Event('blur')); hooks.pause(false); dispatchEvent(new Event('focus')); }); assert.equal(await get(p, 'o.paused'), false);
  await p.evaluate(() => { hooks.pause(true); dispatchEvent(new Event('focus')); }); assert.equal(await get(p, 'o.paused'), true); await p.keyboard.press('KeyP');
  console.log('portal hooks ok');
}
// ink that walks into an open hole falls out of the page and counts
{
  const s = createSim({ W: 900, H: 510, x: 800, y: 255 }); s.step(DT, 0, 0);
  s.holes = [{ poly: [{ x: 300, y: 200 }, { x: 400, y: 200 }, { x: 400, y: 300 }, { x: 300, y: 300 }], t: 0, life: 0.5 }];
  const blot = (x) => ({ k: 'blot', x, y: 250, px: x, py: 250, vx: 0, vy: 0, age: 1, born: 0, st: 0, stT: 1, a: 0, graze: 9, id: 1 }); s.enemies = [blot(350), blot(500)];
  s.step(DT, 0, 0); assert.equal(s.enemies.length, 1); assert.equal(s.got, 1); assert.equal(s.events.filter((e) => e.type === 'fall').length, 1);
  for (let i = 0; i < 70; i++) s.step(DT, 0, 0); assert.equal(s.holes.length, 0, 'holes close again');
}
// leaderboard: hidden without a server; with one, a new best is sent, ranked, and can be signed later
{
  const { serve } = await import('./leaderboard/dev.mjs'), srv = await serve();
  const plain = await open({ viewport: { width: 1280, height: 720 } }); if (!(await plain.evaluate(() => BOARD_URL))) assert(!(await plain.isVisible('#rank')));
  const c = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript((u) => { window.offcutBoard = u; localStorage['offcut.v1'] ??= JSON.stringify({ best: 10, runs: 5, learned: true }); }, srv.url); await p.goto(url); await p.waitForTimeout(200);
  await p.keyboard.press('Space'); await p.evaluate(() => { __offcut.sim.score = 640; }); await until(p, "o.state==='dead'&&o.deadT>.3", 90000);
  await p.waitForFunction(() => /Rank 1/.test(document.getElementById('say').textContent)); await p.click('#rank'); await p.waitForSelector('#rows li'); assert(/Cutter [0-9A-F]{4}/.test(await p.innerText('#rows'))); assert(await p.evaluate(() => document.getElementById('rank').classList.contains('nudge')));
  await p.click('#sign', { clickCount: 3 }); await p.keyboard.type('Oak_1 wasd<>'); await p.keyboard.press('Enter'); await p.waitForFunction(() => /Oak_1 wasd\s/.test(document.getElementById('rows').innerText));
  await p.keyboard.press('Space'); assert.equal(await get(p, 'o.state'), 'dead', 'keys do not leak out of the board'); await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.getElementById('board').open); await p.keyboard.press('Space'); assert.equal(await get(p, 'o.state'), 'play');
  await until(p, "o.state==='dead'&&o.deadT>.3", 90000); await p.click('#tell'); await p.click('#send'); assert(/Pick/.test(await p.innerText('#thanks')));
  await p.click('.moods label:nth-child(3)'); await p.click('#words'); await p.keyboard.type('more rocks please m p'); assert.equal(await get(p, 'o.paused'), false); await p.click('#send'); await p.waitForFunction(() => !document.getElementById('talk').open);
  assert.deepEqual({ ...(await srv.env.DB.prepare('SELECT mood, text, input FROM feedback').first()) }, { mood: 3, text: 'more rocks please m p', input: 'mouse' }); assert.deepEqual((await srv.env.DB.prepare('SELECT run FROM runs').all()).results.map((r) => r.run), [6, 7], 'every run is counted once'); await p.keyboard.press('Space');
  // the name box on the main screen: optional, never starts a run by itself, and renames scores that are already up
  await p.reload(); await p.waitForTimeout(300); assert.equal(await p.inputValue('#name'), 'Oak_1 wasd'); await p.click('#name', { clickCount: 3 }); await p.keyboard.type('Sam was here'); assert.equal(await get(p, 'o.awake'), false, 'typing does not start the game');
  await p.keyboard.press('Enter'); await p.waitForTimeout(300); assert.equal(await get(p, 'o.awake'), false); assert.equal((await srv.env.DB.prepare('SELECT name FROM scores').first()).name, 'Sam was here');
  await p.keyboard.press('Space'); assert.equal(await get(p, 'o.state'), 'play'); assert(!(await p.isVisible('#name')));
  { const t = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true }), q = await t.newPage(); q.on('pageerror', (e) => errors.push(e.message)); await q.addInitScript((u) => { window.offcutBoard = u; }, srv.url); await q.goto(url); await q.waitForTimeout(300);
    await q.tap('#name'); await q.keyboard.type('Mia'); await q.touchscreen.tap(195, 330); assert.equal(await get(q, 'o.awake'), false, 'the first tap outside only closes the keyboard'); assert.equal(await q.evaluate(() => JSON.parse(localStorage['offcut.v1']).name), 'Mia');
    await q.touchscreen.tap(195, 330); assert.equal(await get(q, 'o.awake'), true); assert(!(await q.isVisible('#name'))); await t.close(); }
  srv.close(); await p.evaluate(() => { __offcut.sim.score = 9000; }); await until(p, "o.state==='dead'&&o.deadT>.3", 90000); await p.keyboard.press('Space'); assert.equal(await get(p, 'o.state'), 'play', 'a dead server never blocks play');
  console.log('trap holes, leaderboard, feedback ok');
}
assert.deepEqual(errors, []);
await browser.close();
console.log('all ok');
