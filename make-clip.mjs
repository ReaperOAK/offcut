// Records store preview clips: a bot really plays the game, frame by frame. Usage: node make-clip.mjs   (needs ffmpeg)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(new URL('../orbit/package.json', import.meta.url))('playwright-core');
mkdirSync('covers', { recursive: true });
const FPS = 30, SECS = 18, b = await chromium.launch({ channel: 'msedge' });
for (const [name, w, h, scale] of [['landscape', 1280, 720, 1.5], ['portrait', 480, 720, 2.25]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
  await p.goto(new URL('./index.html', import.meta.url).href); await p.waitForTimeout(200);
  console.log(name, await p.evaluate((need) => {
    requestAnimationFrame = () => 0; document.querySelectorAll('.bar,#skins,#daily').forEach((e) => { e.style.opacity = 0; });
    window.bot = (s, m) => {
      const p = s.p; let c, R = 60; const st = s.stickers.find((k) => k.id !== 'star');
      if (st) { c = st; R = 46; } else { let bs = -1; for (const e of s.enemies) { if (e.born > 0.3) continue; const n = s.enemies.filter((q) => q.born <= 0.3 && Math.hypot(q.x - e.x, q.y - e.y) < 60), v = n.length + (e.k === 'boss' ? 6 : 0) - Math.hypot(e.x - p.x, e.y - p.y) / 300; if (v > bs) { bs = v; c = { x: n.reduce((a, q) => a + q.x, 0) / n.length, y: n.reduce((a, q) => a + q.y, 0) / n.length }; R = Math.min(78, Math.max(e.k === 'boss' ? 66 : 50, 36 + Math.max(...n.map((q) => Math.hypot(q.x - c.x, q.y - c.y))))); } } }
      if (!c) return [0, 0];
      const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy) || 1, k = (R - d) / 30; let vx = -dy / d + (dx / d) * k, vy = dx / d + (dy / d) * k;
      for (const e of s.enemies) { const ex = p.x - e.x, ey = p.y - e.y, q = Math.hypot(ex, ey) - KIND[e.k].hit; if (e.born < 0.1 && q < 34) { vx += (ex / (q + 9)) * 2.6 * (34 - q) / 34; vy += (ey / (q + 9)) * 2.6 * (34 - q) / 34; } }
      const l = Math.hypot(vx, vy) || 1; m.x += (vx / l - m.x) * 0.15; m.y += (vy / l - m.y) * 0.15; return [m.x, m.y];
    };
    const setup = (seed) => { const s = createSim({ W, H, seed }); s.stage = 3; s.quota = 16; s.mods.long = 2; s.mods.confetti = 1; s.mods.freeze = 1; return s; };
    let best = [-1, 0];
    for (let seed = 1; seed < 700; seed++) { const s = setup(seed), m = { x: 0, y: 0 }; while (s.t < need + 1 && s.phase !== 'dead') { s.step(DT, ...bot(s, m)); s.events.length = 0; } const v = s.phase === 'dead' ? -1 : s.score + s.bestCut * 400; if (v > best[0]) best = [v, seed]; }
    begin(); save.skin = 1; save.runs = 1; sim = setup(best[1]); pops = []; const m = { x: 0, y: 0 }; steer = () => bot(sim, m); checkGoal = () => {};
    return best;
  }, SECS));
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `covers/clip-${name}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < FPS * SECS; i++) { await p.evaluate((dt) => { tick(dt / 2); tick(dt / 2); draw(); }, 1 / FPS); if (!ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 95 }))) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log(await p.evaluate(() => [state, sim.score, sim.stage, sim.bestCut])); await p.close();
}
await b.close();
