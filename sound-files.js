// Plays the notes from audio/*.mp3 (made by make-sounds.mjs). build-portal.mjs puts this in place of the synth block.
const SOUNDS = /*map*/ {}, soundFile = {};
async function loadSounds(step) {
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext, dec = new AC(1, 1, 44100);
  let done = 0;
  await Promise.all(['music', 'sfx'].map(async (id) => {
    const raw = await (await fetch(`audio/${id}.mp3`)).arrayBuffer(), buf = await new Promise((ok, no) => dec.decodeAudioData(raw, ok, no)), d = buf.getChannelData(0);
    let i = 0; while (i < 8000 && Math.abs(d[i]) < 0.4) i++; // the click sits at 0.05 s; browsers keep a different amount of mp3 padding
    soundFile[id] = { buf, shift: i < 8000 ? i / 44100 - 0.05 : 0 }; step?.(++done * 45);
  }));
}
function playFile(c, bus, t, vol, key) {
  const q = SOUNDS[key], file = q && soundFile[q[0]]; if (!file) { if (!q) console.warn('no sound for ' + key); return; }
  const s = c.createBufferSource(), a = c.createGain(); s.buffer = file.buf; a.gain.value = vol * q[3];
  s.connect(a).connect(bus); s.start(t, q[1] + file.shift, q[2]);
}
const playTone = (c, bus, t, vol, ...a) => playFile(c, bus, t, vol, 't' + a.join());
const playHiss = (c, bus, t, vol, ...a) => playFile(c, bus, t, vol, 'h' + a.join());
