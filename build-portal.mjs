// Builds dist-playgama/ (game + Playgama Bridge) and dist-web/ (the plain game, for portals that need no SDK).
// The Bridge comes from ../orbit/node_modules, which pins its version.
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import assert from 'node:assert/strict';
const html = readFileSync('index.html', 'utf8').replace(/\r\n/g, '\n'), head = '<meta charset="utf-8">';
assert.equal(html.split(head).length, 2);
const web = html.replace(/<meta (name="claude:search"|property="og:|name="twitter:).*\n/g, '');
for (const d of ['dist-playgama', 'dist-web']) { rmSync(d, { recursive: true, force: true }); mkdirSync(d); }
writeFileSync('dist-web/index.html', web);
writeFileSync('dist-playgama/index.html', web.replace(head, `${head}\n<script src="playgama-bridge.js"></script>\n<script src="portal.js"></script>`));
cpSync('portal.js', 'dist-playgama/portal.js');
cpSync('../orbit/node_modules/@playgama/bridge/dist/playgama-bridge.js', 'dist-playgama/playgama-bridge.js');
writeFileSync('dist-playgama/playgama-bridge-config.json', JSON.stringify({ advertisement: { banner: { disable: true }, rewarded: { placementFallback: 'revive' } } }, null, 2) + '\n');
console.log('built dist-playgama and dist-web');
