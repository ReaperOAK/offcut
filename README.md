# Offcut

You are a pair of scissors. Circle the ink, cut it out, watch it fall.

**Play: https://reaperoak.github.io/offcut/**

Open `index.html`. One file, no build, no downloads. Mouse, touch, or WASD/arrows. `M` mutes, `P` pauses.

- `node test.mjs [url]` checks the rules and plays the page in Edge (uses `playwright-core` from `../orbit`)
- `node balance.mjs [runs]` plays the real rules with bots of different skill; `T=1` adds the daily twists
- `node build-portal.mjs` writes `dist-web/` (no SDK) and `dist-playgama/` (Playgama Bridge, ads between runs, one ad revive)
- `node make-covers.mjs` and `node make-clip.mjs` write store covers and preview clips to `covers/`

The rules live in `<script id="sim">`: seeded, with no DOM access. The second script draws, plays sound and reads input.
A portal build defines `window.offcutHost` (see `portal.js`) for saves, ads and lifecycle messages.

## Leaderboard and feedback

`leaderboard/` holds one Cloudflare Worker and a D1 database for the leaderboard, player feedback and anonymous run counts. Scores keep a random player id, an optional nickname and a score. Feedback keeps a mood, the message and a few play numbers. Runs keep the run number, length and score, with no player id. No IP address is stored.
`node leaderboard/test.mjs` tests it, `node leaderboard/dev.mjs` runs it locally. Only the public page talks to the live server (`BOARD_URL` in `index.html`); elsewhere the leaderboard and feedback buttons stay hidden.

To deploy, from `leaderboard/`: `npx wrangler login`, `npx wrangler d1 create offcut-board`, put the printed `database_id` in `wrangler.toml`, `npx wrangler d1 execute offcut-board --remote --file=schema.sql`, `npx wrangler deploy`. Its public address is the custom domain in `wrangler.toml`; use your own there and in `BOARD_URL`. Avoid `pages.dev` addresses: some Indian networks block them.

To read feedback: `npx wrangler d1 execute offcut-board --remote --command "SELECT * FROM feedback ORDER BY at DESC"`

To see how many players come back for another run: `npx wrangler d1 execute offcut-board --remote --command "SELECT run, count(*) AS players, round(avg(time)) AS seconds FROM runs GROUP BY run ORDER BY run"`

## Playgama build

`node build-portal.mjs` writes `dist-playgama/`, `node test-portal.mjs` checks it. That build plays every sound from `audio/*.mp3`. After changing a sound in `index.html`, run `node make-sounds.mjs` (needs ffmpeg) first.
