#!/usr/bin/env node
/* Static health check for every game folder.
   - every slug in js/games-data.js has an index.html
   - every local file the HTML points at exists on disk
   Run: node tools/check-games.mjs
*/
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const data = fs.readFileSync(path.join(root, 'js/games-data.js'), 'utf8');
const sandbox = {};
vm.runInNewContext(data + '\n;globalThis.__GAMES = GAMES;', sandbox);
const games = sandbox.__GAMES;

const missingPage = [];
const missingAssets = [];
const ok = [];

function isExternal(ref) {
  return /^(https?:|data:|blob:|mailto:|tel:|javascript:|\/\/|#)/i.test(ref);
}

function checkRef(gameDir, ref, from) {
  let clean = decodeURIComponent(ref).split('#')[0].split('?')[0].trim();
  if (!clean || isExternal(clean)) return;
  if (clean.startsWith('/')) clean = clean.slice(1); // site-root relative
  const abs = path.resolve(gameDir, decodeURIComponent(clean));
  if (!abs.startsWith(root)) return;
  if (!fs.existsSync(abs)) missingAssets.push({ game: path.basename(gameDir), from, ref });
}

for (const g of games) {
  const dir = path.join(root, 'games', g.slug);
  const page = path.join(dir, 'index.html');
  if (!fs.existsSync(page)) { missingPage.push(g.slug); continue; }
  const html = fs.readFileSync(page, 'utf8');
  // src="..." and href="..."
  for (const m of html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)) checkRef(dir, m[1], 'index.html');
  // url(...) in inline CSS and <style> (skip JS strings that also call url())
  const css = html.replace(/<script[\s\S]*?<\/script>/gi, ' ');
  for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) checkRef(dir, m[1], 'index.html css');
  ok.push(g.slug);
}

// JS files that pages reference: also make sure a script that is an ES module is not loaded as classic,
// and that inline JSON can be parsed. Only report file existence here.
const report = {
  games: games.length,
  pages: ok.length,
  missingPage,
  missingAssets,
};
fs.writeFileSync(path.join(root, 'tools/game-check.json'), JSON.stringify(report, null, 2));
console.log(`games in catalogue: ${games.length}`);
console.log(`pages found: ${ok.length}`);
console.log(`missing pages: ${missingPage.length}${missingPage.length ? ' -> ' + missingPage.join(', ') : ''}`);
console.log(`missing assets: ${missingAssets.length}`);
for (const a of missingAssets.slice(0, 40)) console.log(`  ${a.game}: ${a.ref} (from ${a.from})`);
if (missingAssets.length > 40) console.log(`  ... and ${missingAssets.length - 40} more`);
process.exitCode = missingPage.length || missingAssets.length ? 1 : 0;
