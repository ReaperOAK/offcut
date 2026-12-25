// Builds dist-playgama/ (game + Playgama Bridge) and dist-web/ (the plain game, for portals that need no SDK).
// The Bridge comes from ../orbit/node_modules, which pins its version.
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import assert from 'node:assert/strict';
const html = readFileSync('index.html', 'utf8').replace(/\r\n/g, '\n'), head = '<meta charset="utf-8">';
assert.equal(html.split(head).length, 2);
const web = html.replace(/<meta (name="claude:search"|property="og:|name="twitter:).*\n/g, '');
for (const d of ['dist-playgama', 'dist-web']) { rmSync(d, { recursive: true, force: true }); mkdirSync(d); }
writeFileSync('dist-web/index.html', web);
const from = web.indexOf('// SYNTH START'), to = web.indexOf('// SYNTH END'); assert(from > 0 && to > from);
const filed = web.slice(0, from) + readFileSync('sound-files.js', 'utf8').replace(/\r\n/g, '\n').replace('/*map*/ {}', readFileSync('audio/sounds.json', 'utf8')) + web.slice(to);
assert(!/createOscillator|Math\.random\(\) \* 2 - 1/.test(filed), 'the Playgama build plays files, it does not synthesise');
writeFileSync('dist-playgama/index.html', filed.replace(head, `${head}\n<script src="playgama-bridge.js"></script>\n<script src="portal.js"></script>`));
for (const id of ['music', 'sfx']) cpSync(`audio/${id}.mp3`, `dist-playgama/audio/${id}.mp3`);
cpSync('portal.js', 'dist-playgama/portal.js');
cpSync('../orbit/node_modules/@playgama/bridge/dist/playgama-bridge.js', 'dist-playgama/playgama-bridge.js');
writeFileSync('dist-playgama/playgama-bridge-config.json', JSON.stringify({ advertisement: { banner: { disable: true }, rewarded: { placementFallback: 'revive' } } }, null, 2) + '\n');
console.log('built dist-playgama and dist-web');
