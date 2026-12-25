// Plays the real rules with bots of different skill. Usage: node balance.mjs [runs]   (T=1 adds a table of the daily twists)
import { readFileSync } from 'node:fs';
const { createSim, KIND, TWISTS } = new Function(readFileSync(new URL('./index.html', import.meta.url), 'utf8').match(/<script id="sim">([\s\S]*?)<\/script>/)[1] + ';return {createSim,KIND,TWISTS}')();
const N = +process.argv[2] || 120, DT = 1 / 120, MAX = 600;
const norm = (x, y) => { const d = Math.hypot(x, y); return d > 1 ? [x / d, y / d] : [x, y]; };

function orbit(s, cx, cy, R, m) {
  const dx = s.p.x - cx, dy = s.p.y - cy, d = Math.hypot(dx, dy) || 1, k = (R - d) / 30;
  return [(-dy / d) * m.dir + (dx / d) * k, (dx / d) * m.dir + (dy / d) * k];
}
function avoid(s, v, range, w) {
  for (const e of s.enemies) {
    if (e.born > 0.15) continue;
    const ex = e.x + e.vx * 0.12, ey = e.y + e.vy * 0.12, dx = s.p.x - ex, dy = s.p.y - ey;
    const d = Math.hypot(dx, dy) - KIND[e.k].hit;
    if (d < range) { const f = (w * (range - d)) / range / Math.hypot(dx, dy); v[0] += dx * f; v[1] += dy * f; }
  }
  return v;
}
const pickup = (s, m) => { const k = s.stickers[0]; return orbit(s, k.x, k.y, 45, m); };
// skill: reaction time in s, wait: how many must cluster before it goes for a cut
const hunter = (react, wait) => (s, m) => {
  if (s.phase === 'pick') return pickup(s, m);
  if (s.t < (m.next || 0)) return m.v;
  m.next = s.t + react;
  let best = null, bs = 0;
  for (const e of s.enemies) {
    if (e.born > 0.3) continue;
    const near = s.enemies.filter((o) => o.born <= 0.3 && Math.hypot(o.x - e.x, o.y - e.y) < 55);
    const sc = near.length - Math.hypot(e.x - s.p.x, e.y - s.p.y) / 300;
    if (!best || sc > bs) { bs = sc; best = near; }
  }
  if (!best) return (m.v = norm(s.W / 2 - s.p.x, s.H / 2 - s.p.y));
  const cx = best.reduce((a, e) => a + e.x + e.vx * 0.3, 0) / best.length, cy = best.reduce((a, e) => a + e.y + e.vy * 0.3, 0) / best.length;
  const spread = Math.max(...best.map((e) => Math.hypot(e.x - cx, e.y - cy)));
  const v = orbit(s, cx, cy, best.length < wait && s.enemies.length < 25 ? 130 : Math.min(74, Math.max(48, spread + 36)), m);
  return (m.v = norm(...avoid(s, v, 34, 2.6)));
};
// Plans arcs ahead against predicted chasers, then commits to one, like a person drawing a loop.
// lag: replan delay in s, err: aim error in px, want: smallest catch worth starting while calm
const planner = (lag, err, want) => (s, m) => {
  if (s.phase === 'pick') { m.plan = null; return pickup(s, m); }
  const p = s.p, sp = s.speed(), dt = 0.04;
  if (s.t < (m.next || 0) && m.plan) { return arc(m, s); }
  m.next = s.t + lag;
  const foes = s.enemies.filter((e) => e.born < 0.6).map((e) => ({ e, x: e.x + (Math.random() - 0.5) * err, y: e.y + (Math.random() - 0.5) * err }));
  const roll = (h, curv, T) => {
    let x = p.x, y = p.y, a = h, danger = 0;
    const f = foes.map((o) => ({ ...o }));
    const cx = x - Math.sin(h) / (curv || 1) , cy = y + Math.cos(h) / (curv || 1);
    for (let t = 0; t < T; t += dt) {
      a += curv * sp * dt; x += Math.cos(a) * sp * dt; y += Math.sin(a) * sp * dt;
      if (x < 14 || y < 14 || x > s.W - 14 || y > s.H - 14) danger += curv ? 3 : 1;
      for (const o of f) {
        const d = Math.hypot(x - o.x, y - o.y) || 1, v = o.e.k === 'rock' ? 0 : Math.hypot(o.e.vx, o.e.vy) || 60;
        if (o.e.k === 'rock') { o.x += o.e.vx * dt; o.y += o.e.vy * dt; } else { o.x += ((x - o.x) / d) * v * dt; o.y += ((y - o.y) / d) * v * dt; }
        const g = d - KIND[o.e.k].hit - 5;
        if (o.e.born < t && g < 9) danger += g < 3 ? 900 : 6;
      }
      if (danger > 800) break;
    }
    const n = curv ? f.filter((o) => Math.hypot(o.x - cx, o.y - cy) < 1 / Math.abs(curv) - 4).length : 0;
    return { h, curv, n, score: n * n * (n >= want || s.enemies.length > 18 ? 3 : 0.4) - danger + (curv ? 0 : 1) - Math.hypot(x - s.W / 2, y - s.H / 2) / 200 };
  };
  if (m.plan?.curv) { // keep drawing unless it turned deadly
    m.left -= lag;
    const now = roll(Math.atan2(p.vy, p.vx), m.plan.curv, Math.max(0.2, Math.min(m.left, 0.8)));
    if (m.left > 0 && now.score > -200) return arc(m, s);
  }
  let best = null;
  for (let i = 0; i < 12; i++) for (const c of [0, 1 / 48, -1 / 48, 1 / 60, -1 / 60, 1 / 70, -1 / 70]) {
    const r = roll((i / 12) * Math.PI * 2, c, c ? (2 * Math.PI) / Math.abs(c) / sp : 0.9);
    if (!best || r.score > best.score) best = r;
  }
  m.plan = best; m.left = best.curv ? (2 * Math.PI) / Math.abs(best.curv) / sp + 0.25 : 0; m.a = best.h;
  return arc(m, s);
};
function arc(m, s) { m.a += m.plan.curv * s.speed() * DT; return [Math.cos(m.a), Math.sin(m.a)]; }
const BOTS = {
  casual: planner(0.3, 26, 1), regular: planner(0.15, 12, 2), expert: planner(0.06, 0, 3), hoarder: planner(0.06, 0, 6),
  idle: () => [0, 0],
  runner: (s, m) => (s.phase === 'pick' ? [0, 0] : norm(...avoid(s, norm(s.W / 2 - s.p.x, s.H / 2 - s.p.y).map((x) => x * 0.5), 110, 3))),
  spinner: (s, m) => { if (s.phase === 'pick') return pickup(s, m); return norm(...orbit(s, s.W / 2, s.H / 2, 55, m)); },
  novice: hunter(0.22, 1), decent: hunter(0.09, 2), sharp: hunter(0.02, 3), greedy: hunter(0.02, 6),
};
const q = (a, f) => a.sort((x, y) => x - y)[Math.floor((a.length - 1) * f)];
for (const [W, H] of [[904, 509], [461, 998]]) {
  console.log(`\n${W}x${H}`);
  for (const [name, bot] of Object.entries(BOTS)) {
    const T = [], S = [], G = [], C = [], killers = {};
    let gap = 0;
    for (let i = 0; i < N; i++) {
      const s = createSim({ W, H, seed: i * 7919 + 1 }), m = { dir: i % 2 ? 1 : -1, v: [0, 0] };
      let empty = 0;
      while (s.phase !== 'dead' && s.t < MAX) {
        s.step(DT, ...bot(s, m)); s.events.length = 0;
        empty = s.phase === 'play' && !s.enemies.length ? empty + DT : 0; gap = Math.max(gap, empty);
        if (![s.p.x, s.p.y, s.score].every(Number.isFinite)) throw Error('NaN state seed ' + i);
      }
      if (s.phase !== 'dead' && process.env.V) console.log(name, 'survivor seed', i, { stage: s.stage, phase: s.phase, foes: s.enemies.length, x: s.p.x | 0, y: s.p.y | 0, got: s.got, quota: s.quota, trail: s.trail.length, stickers: s.stickers.length, sample: s.enemies.slice(0, 3).map((e) => [e.k, e.x | 0, e.y | 0, e.born, e.angry]) });
      T.push(s.t); S.push(s.score); G.push(s.stage); C.push(s.bestCut);
      const k = s.killer?.k ?? 'alive'; killers[k] = (killers[k] || 0) + 1;
    }
    console.log(name.padEnd(8), `t ${[.1, .5, .9].map((f) => q(T, f).toFixed(0)).join('/')}s  score ${[.1, .5, .9].map((f) => q(S, f)).join('/')}  stage ${q(G, .5)}/${q(G, .9)}  cut ${q(C, .5)}/${q(C, .9)}  empty ${gap.toFixed(1)}s`, JSON.stringify(killers));
  }
}

if (process.env.T) for (const twist of TWISTS) for (const name of ['idle', 'casual', 'regular', 'expert']) {
  const T = [], S = [], G = [];
  for (let i = 0; i < N; i++) {
    const s = createSim({ W: 904, H: 509, seed: i * 7919 + 1, twist }), m = { dir: i % 2 ? 1 : -1, v: [0, 0] };
    while (s.phase !== 'dead' && s.t < MAX) { s.step(DT, ...BOTS[name](s, m)); s.events.length = 0; }
    T.push(s.t); S.push(s.score); G.push(s.stage);
  }
  console.log(twist.name.padEnd(12), name.padEnd(8), `t ${[.1, .5, .9].map((f) => q(T, f).toFixed(0)).join('/')}s  score ${q(S, .5)}/${q(S, .9)}  stage ${q(G, .5)}/${q(G, .9)}`);
}
