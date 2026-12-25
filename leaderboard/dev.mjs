// Runs the real Worker locally on SQLite, for tests and play. Usage: node leaderboard/dev.mjs [port]
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import worker from './worker.js';
export async function serve(port = 0, limit = async () => ({ success: true })) {
  const sql = new DatabaseSync(':memory:'); sql.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const stmt = (q, a = []) => ({ bind: (...b) => stmt(q, b), all: async () => ({ results: sql.prepare(q).all(...a) }), first: async () => sql.prepare(q).get(...a) ?? null, run: async () => sql.prepare(q).run(...a) });
  const env = { DB: { prepare: (q) => stmt(q) }, LIMIT: { limit } };
  const server = http.createServer(async (q, r) => {
    const body = []; for await (const c of q) body.push(c);
    const res = await worker.fetch(new Request(`http://localhost${q.url}`, { method: q.method, headers: q.headers, body: q.method === 'POST' ? Buffer.concat(body) : undefined }), env);
    r.writeHead(res.status, Object.fromEntries(res.headers)); r.end(await res.text());
  });
  await new Promise((ok) => server.listen(port, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}`, env, close: () => server.close() };
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) console.log((await serve(+process.argv[2] || 8787)).url);
