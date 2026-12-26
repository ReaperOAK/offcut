// Offcut leaderboard, feedback and run counts: one Cloudflare Worker, three D1 tables. Scores hold a random player id, a nickname
// and a score. Feedback holds a mood, what the player typed and a few numbers about their play. Runs hold how one run went,
// with nothing that says who played it. No IP address is stored.
// shortcut: scores are checked for plausibility, not proven; replay the inputs on the server if cheating becomes a problem.
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } });
const BLOCKED = new Set(['ASS', 'CUM', 'FAG', 'FUC', 'FUK', 'GAY', 'JEW', 'KKK', 'KYS', 'NIG', 'SEX', 'TIT', 'WTF', 'XXX']);
const RUDE = /N[I1]GG|FAGG|FUCK|CUNT|SH[I1]T|B[I1]TCH|WHORE|PORN|NAZ[I1]|H[I1]TLER|PEN[I1]S|VAG[I1]NA|CHUT[I1]Y|MADARCH|B(EH|HE|HO)NCH|GANDU/; // only strings that no ordinary name contains
const rude = (name) => { const n = name.toUpperCase().replace(/[ _-]/g, ''); return BLOCKED.has(n) || RUDE.test(n); };
const whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;

// 'all', or a date players somewhere on Earth can be living in right now
export function validBoard(board, now) {
  if (board === 'all') return true;
  return typeof board === 'string' && [-864e5, 0, 864e5].some((d) => new Date(now + d).toISOString().slice(0, 10) === board);
}
export function validRun(r, now) {
  return !!r && typeof r === 'object' && validBoard(r.board, now) && /^[0-9a-f-]{36}$/.test(r.id) && typeof r.name === 'string' && /^(?! )[A-Za-z0-9 _-]{1,12}(?<! )$/.test(r.name)
    && whole(r.score, 5e6) && r.score > 0 && whole(r.cut, 80) && whole(r.sheet, 200) && r.sheet >= 1 && Number.isFinite(r.time) && r.time > 1 && r.time < 7200
    && r.time >= (r.sheet - 1) * 2.5 // no sheet clears faster
    && r.score <= 4000 + r.time * 3000;
}
export function validFeedback(r) {
  return !!r && typeof r === 'object' && [1, 2, 3].includes(r.mood) && typeof r.text === 'string' && r.text.length <= 400
    && whole(r.runs, 1e6) && whole(r.best, 5e6) && whole(r.sheet, 200) && ['mouse', 'touch'].includes(r.input);
}
export function validLog(r) {
  return !!r && typeof r === 'object' && whole(r.run, 1e6) && Number.isFinite(r.time) && r.time >= 0 && r.time < 7200 && whole(r.score, 5e6)
    && whole(r.cut, 80) && whole(r.sheet, 200) && typeof r.daily === 'boolean' && ['mouse', 'touch'].includes(r.input);
}
// The other games of the same maker use one box for all: a mood, the player's words and a few numbers about their play.
const GAMES = new Set(['sametime', 'badpress', 'orbit']);
export function validNote(r, said) {
  return !!r && typeof r === 'object' && GAMES.has(r.game) && !!r.info && typeof r.info === 'object' && !Array.isArray(r.info) && JSON.stringify(r.info).length <= 700
    && Object.values(r.info).every((v) => typeof v === 'number' || (typeof v === 'string' && v.length <= 40)) && (!said || ([1, 2, 3].includes(r.mood) && typeof r.text === 'string' && r.text.length <= 600));
}
// NEW means no name given. Four characters of the id tell those players apart; the other 28 stay private.
const top = async (db, board) => (await db.prepare("SELECT CASE name WHEN 'NEW' THEN 'Cutter ' || upper(substr(id, 1, 4)) ELSE name END AS name, score FROM scores WHERE board = ? ORDER BY score DESC, at LIMIT 10").bind(board).all()).results;
// Counting stops at 1000, so one busy board cannot use up the daily read allowance.
const rank = async (db, board, score) => 1 + (await db.prepare('SELECT count(*) AS n FROM (SELECT 1 FROM scores WHERE board = ? AND score > ? LIMIT 1000)').bind(board, score).first()).n;

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(request.url), now = Date.now();
    try {
      const ip = request.headers.get('cf-connecting-ip') || 'none';
      if (!(await env.LIMIT.limit({ key: ip })).success) return reply({ error: 'slow down' }, 429);
      if (request.method === 'GET' && url.pathname === '/top') {
        const board = url.searchParams.get('board');
        return validBoard(board, now) ? reply({ top: await top(env.DB, board) }) : reply({ error: 'no such board' }, 400);
      }
      if (request.method === 'POST' && url.pathname === '/score') {
        const text = await request.text(); let r;
        try { r = text.length < 500 && JSON.parse(text); } catch {}
        if (!validRun(r, now)) return reply({ error: 'bad score' }, 400);
        const name = rude(r.name) ? 'NEW' : r.name;
        await env.DB.prepare('INSERT INTO scores (board, id, name, score, at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (board, id) DO UPDATE SET name = excluded.name, at = CASE WHEN excluded.score > score THEN excluded.at ELSE at END, score = max(score, excluded.score)')
          .bind(r.board, r.id, name, r.score, now).run();
        const mine = (await env.DB.prepare('SELECT score FROM scores WHERE board = ? AND id = ?').bind(r.board, r.id).first()).score;
        return reply({ rank: await rank(env.DB, r.board, mine), best: mine, top: await top(env.DB, r.board) });
      }
      if (request.method === 'POST' && url.pathname === '/feedback') {
        if (!(await env.LIMIT.limit({ key: 'feedback ' + ip, delta: 10 })).success) return reply({ error: 'slow down' }, 429);
        const text = await request.text(); let r;
        try { r = text.length < 3000 && JSON.parse(text); } catch {}
        if (!validFeedback(r)) return reply({ error: 'bad feedback' }, 400);
        await env.DB.prepare('INSERT INTO feedback (mood, text, runs, best, sheet, input, at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .bind(r.mood, r.text.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim(), r.runs, r.best, r.sheet, r.input, now).run();
        return reply({ ok: true });
      }
      if (request.method === 'POST' && url.pathname === '/run') {
        const text = await request.text(); let r;
        try { r = text.length < 500 && JSON.parse(text); } catch {}
        if (!validLog(r)) return reply({ error: 'bad run' }, 400);
        await env.DB.prepare('INSERT INTO runs (run, time, score, cut, sheet, daily, input, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(r.run, r.time, r.score, r.cut, r.sheet, +r.daily, r.input, now).run();
        return reply({ ok: true });
      }
      if (request.method === 'POST' && (url.pathname === '/say' || url.pathname === '/log')) {
        const said = url.pathname === '/say';
        if (said && !(await env.LIMIT.limit({ key: 'feedback ' + ip, delta: 10 })).success) return reply({ error: 'slow down' }, 429);
        const text = await request.text(); let r;
        try { r = text.length < 4000 && JSON.parse(text); } catch {}
        if (!validNote(r, said)) return reply({ error: 'bad note' }, 400);
        if (said) await env.DB.prepare('INSERT INTO said (game, mood, text, info, at) VALUES (?, ?, ?, ?, ?)').bind(r.game, r.mood, r.text.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim(), JSON.stringify(r.info), now).run();
        else await env.DB.prepare('INSERT INTO plays (game, info, at) VALUES (?, ?, ?)').bind(r.game, JSON.stringify(r.info), now).run();
        return reply({ ok: true });
      }
      return reply({ error: 'not found' }, 404);
    } catch (e) {
      console.error(e);
      return reply({ error: 'board is down' }, 500);
    }
  },
};
