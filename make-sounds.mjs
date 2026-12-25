// Renders every note and effect in index.html to audio/music.mp3, audio/sfx.mp3 and audio/sounds.json. Usage: node make-sounds.mjs (needs ffmpeg)
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('../orbit/package.json', import.meta.url))('playwright-core');
const browser = await chromium.launch({ channel: 'msedge' }), page = await browser.newPage();
await page.goto(new URL('./index.html', import.meta.url).href);
const out = await page.evaluate(async () => {
  const SR = 44100, found = {}, real = { playTone, playHiss };
  // 1. play everything once and write down what was asked for
  const note = (kind) => (c, bus, t, vol, ...a) => { const key = kind + a.join(), k = (found[key] ??= { kind, a, vol: 0, dur: kind === 'h' ? a[0] : a[1], group: bus === 'music' ? 'music' : 'sfx' }); k.vol = Math.max(k.vol, vol); };
  playTone = note('t'); playHiss = note('h');
  Object.assign(au, { ctx: { state: 'running', currentTime: 0 }, sfx: 'sfx', music: 'music' });
  const random = Math.random;
  for (let v = 0; v < 4; v++) { Math.random = () => v / 4; for (const [name, f] of Object.entries(SFX)) if (name === 'cut') for (let n = 1; n <= 13; n++) for (let c = 1; c <= 10; c++) f(n, c); else if (name === 'drum') for (let n = 0; n <= 13; n++) f(n); else f(); }
  Math.random = random;
  for (let i = 0; i < 64 * 63; i++) playStep(i, 0, 10, 9);
  // 2. render each one alone, as loud as it goes, and join them
  const files = {}, map = {};
  for (const [key, k] of Object.entries(found)) {
    const len = Math.ceil((k.dur + 0.03) * SR), c = new OfflineAudioContext(1, len, SR); noise = null;
    (k.kind === 't' ? real.playTone : real.playHiss)(c, c.destination, 0, k.vol, ...k.a);
    const d = (await c.startRendering()).getChannelData(0), peak = d.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    const f = (files[k.group] ??= { at: 0.2, parts: [] });
    map[key] = [k.group, +f.at.toFixed(5), +(len / SR).toFixed(4), +(peak / 0.8 / k.vol).toFixed(5)];
    f.parts.push({ at: Math.round(f.at * SR), d: d.map((x) => (x / peak) * 0.8) }); f.at = Math.ceil((f.at + len / SR + 0.05) * 1000) / 1000;
  }
  const wav = {};
  for (const [id, f] of Object.entries(files)) {
    const pcm = new Int16Array(Math.ceil(f.at * SR)); for (let i = 0; i < 40; i++) pcm[Math.round(0.05 * SR) + i] = 30000; // a click at 0.05 s: the game finds it to cancel mp3 padding
    for (const q of f.parts) q.d.forEach((x, i) => { pcm[q.at + i] = x * 32767; });
    let s = ''; const b = new Uint8Array(pcm.buffer); for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); wav[id] = btoa(s);
  }
  return { wav, map };
});
await browser.close(); mkdirSync('audio', { recursive: true });
for (const [id, b64] of Object.entries(out.wav)) {
  writeFileSync(`audio/${id}.raw`, Buffer.from(b64, 'base64'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', '44100', '-ac', '1', '-i', `audio/${id}.raw`, '-b:a', '112k', `audio/${id}.mp3`]); rmSync(`audio/${id}.raw`);
}
writeFileSync('audio/sounds.json', JSON.stringify(out.map)); console.log(Object.keys(out.map).length, 'sounds');
