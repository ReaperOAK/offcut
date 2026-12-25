// Runs dist-playgama/ from a local server with the real Bridge. Usage: node build-portal.mjs && node test-portal.mjs
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('../orbit/package.json', import.meta.url))('playwright-core');
const TYPE = { html: 'text/html', js: 'text/javascript', json: 'application/json', mp3: 'audio/mpeg' };
const server = http.createServer((q, r) => { try { const f = q.url.split('?')[0].slice(1) || 'index.html', d = readFileSync(new URL('./dist-playgama/' + f, import.meta.url)); r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); } });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ channel: 'msedge' }), page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), bad = [], outside = [];
page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => /no sound for/.test(m.text()) && bad.push(m.text())); page.on('request', (r) => !r.url().startsWith(url) && !/^(data|blob):/.test(r.url()) && outside.push(r.url()));
await page.goto(url); await page.waitForFunction(() => window.__offcut && soundFile.sfx && soundFile.music, null, { timeout: 15000 });
const shift = await page.evaluate(() => [soundFile.sfx.shift, soundFile.music.shift]); assert(shift.every((v) => Math.abs(v) < 0.08), `shift ${shift}`);
await page.waitForTimeout(500); await page.keyboard.press('Space'); await page.waitForTimeout(100); await page.keyboard.press('Space');
await page.waitForFunction(() => __offcut.state === 'play');
// every sound the game can ask for has a file, and it is heard
const rms = await page.evaluate(async () => {
  const an = au.ctx.createAnalyser(), d = new Float32Array(2048); an.fftSize = 2048; au.master.connect(an);
  for (let v = 0; v < 6; v++) for (const [name, f] of Object.entries(SFX)) f(1 + v * 4, Math.min(10, 1 + v * 2));
  for (let i = 0; i < 4032; i++) playStep(i, au.ctx.currentTime + 1e6, 10, 9);
  let m = 0; for (let i = 0; i < 40; i++) { an.getFloatTimeDomainData(d); m = Math.max(m, Math.sqrt(d.reduce((s, x) => s + x * x, 0) / 2048)); await new Promise((r) => setTimeout(r, 25)); } return m;
});
assert(rms > 0.02, `heard ${rms}`); assert.deepEqual(bad, []);
await page.keyboard.press('Escape'); assert.equal(await page.evaluate(() => __offcut.paused), false, 'Esc belongs to the browser');
console.log(`portal build ok: ${rms.toFixed(3)} RMS, mp3 padding ${shift.map((v) => (v * 1000).toFixed(1) + ' ms').join(' and ')}, other hosts asked: ${[...new Set(outside.map((u) => new URL(u).host))].join(', ') || 'none'}`);
await browser.close(); server.close();
