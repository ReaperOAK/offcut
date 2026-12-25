// Draws the store covers with the game's own art. Usage: node make-covers.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(new URL('../orbit/package.json', import.meta.url))('playwright-core');
mkdirSync('covers', { recursive: true });
const b = await chromium.launch({ channel: 'msedge' });
for (const [name, w, h] of [['landscape', 1920, 1080], ['portrait', 800, 1200], ['playgama-portrait', 1080, 1920], ['square', 800, 800]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(new URL('./index.html', import.meta.url).href); await p.waitForTimeout(200);
  await p.evaluate(() => {
    draw = () => {}; document.querySelectorAll('.bar,#skins,#daily').forEach((e) => e.remove());
    const tall = H > W * 1.2, wide = W > H * 1.2, z = Math.min(W / (wide ? 900 : 560), H / (wide ? 510 : tall ? 760 : 560));
    const cx = W / 2, cy = H * (tall ? 0.6 : 0.63), k = sc * dpr, V = (W / z), U = (H / z);
    vt = 1.3; sim.cold = 0; sim.p.x = 0; sim.p.y = -40;
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = PAPER[0]; g.fillRect(0, 0, W, H); g.fillStyle = grain[0].fill; g.fillRect(0, 0, W, H);
    g.translate(cx, cy); g.scale(z, z);
    const R = wide ? 150 : 185, rx = wide ? 1.75 : 1.12, ry = wide ? 0.86 : 0.98, P = [];
    for (let i = 0; i < 80; i++) { const a = (i / 80) * TAU, q = R * (1 + 0.05 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 5)); P.push({ x: Math.cos(a) * q * rx, y: Math.sin(a) * q * ry }); }
    polyPath(P); g.save(); g.clip(); g.fillStyle = '#2747e8'; g.fillRect(-900, -900, 1800, 1800);
    const foe = (kind, x, y, s, o = {}) => { g.save(); g.translate(x, y); g.scale(s, s); enemy({ k: kind, x: 0, y: 0, vx: 0, vy: 0, age: 9, born: 0, id: x, st: 0, stT: 1, a: Math.PI / 2, hp: 0, stun: 0, ...o }, 0, 0, o.dizzy); g.restore(); };
    g.save(); g.translate(0, 26); g.rotate(-0.1); g.scale(0.74, 0.74); polyPath(P); g.save(); g.translate(8, 26); g.fillStyle = 'rgba(23,20,32,.4)'; g.fill(); g.restore(); g.fillStyle = PAPER[0]; g.fill(); g.fillStyle = grain[0].fill; g.fill(); g.lineWidth = 7; g.strokeStyle = WHITE; g.stroke();
    const m = wide ? 1 : 0.72;
    foe('blot', -120 * m, 30, 3.1, { dizzy: 1 }); foe('big', 10, -20, 2.7, { angry: 1, dizzy: 1 }); foe('blot', 135 * m, 40, 3.3, { dizzy: 1 }); foe('mini', 78 * m, -72, 3, { dizzy: 1 }); foe('mini', -72 * m, -70, 3.1, { dizzy: 1 }); g.restore();
    g.lineJoin = 'round'; g.save(); g.translate(3, 12); polyPath(P); g.strokeStyle = 'rgba(23,20,32,.45)'; g.lineWidth = 26; g.stroke(); g.restore(); g.restore();
    polyPath(P); g.strokeStyle = WHITE; g.lineWidth = 9; g.stroke();
    // the cut line, just about to meet itself
    g.setLineDash([22, 15]); polyPath(P); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.setLineDash([]);
    save.skin = 1; const q = P[wide ? 74 : 73]; scissors(q.x + 8, q.y - 4, -2.0, 0.42, 0, wide ? 3.7 : 3.4);
    if (wide) { foe('blot', -V * 0.41, 90, 2.4); foe('staple', V * 0.41, 118, 2.3); }
    else if (tall) { foe('blot', -V * 0.36, U * 0.32, 2.3); foe('staple', V * 0.35, U * 0.33, 2.2); }
    burst(0, 0, 0, []); for (let i = 0; i < 46; i++) { const a = i * 2.4, d = R * (1.12 + (i % 5) * 0.09); g.save(); g.translate(Math.cos(a) * d * rx, Math.sin(a) * d * ry); g.rotate(a * 3); g.fillStyle = [WHITE, RED, COBALT, INK][i % 4]; g.fillRect(-6, -3.5, 12, 7); g.restore(); }
    const size = Math.min(wide ? 118 : 104, (V - 50) / (textW('OFFCUT', 1) + 0.25)); text('OFFCUT', 0, tall ? -U * 0.6 + 105 + 20 : -U * 0.63 + size * 0.5 + 30, size, { out: 0.85, bold: 1.6, tilt: 0.06, shade: 0.8 });
  });
  await p.screenshot({ path: `covers/${name}.png` }); await p.close();
}
await b.close();
