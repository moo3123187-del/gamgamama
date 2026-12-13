// Puts js/game-audio.js at the top of every game page. Safe to run again:
// pages that already load it are skipped.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const sandbox = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/games-data.js'), 'utf8') + ';globalThis.__G = GAMES;', sandbox);
const games = sandbox.__G;
const tag = '<script src="../../js/game-audio.js"></script>';

let changed = 0;
const skipped = [];

for (const g of games) {
  const file = path.join(root, 'games', g.slug, 'index.html');
  if (!fs.existsSync(file)) { skipped.push(g.slug + ' (no page)'); continue; }
  let html = fs.readFileSync(file, 'utf8');
  if (html.includes('game-audio.js')) continue;

  if (/<head[^>]*>/i.test(html)) {
    if (/<meta[^>]+charset[^>]*>/i.test(html)) {
      html = html.replace(/(<meta[^>]+charset[^>]*>)/i, `$1\n${tag}`);
    } else {
      html = html.replace(/<head([^>]*)>/i, `<head$1>\n${tag}`);
    }
  } else if (/<meta[^>]+charset[^>]*>/i.test(html)) {
    html = html.replace(/(<meta[^>]+charset[^>]*>)/i, `$1\n${tag}`);
  } else if (/<html[^>]*>/i.test(html)) {
    html = html.replace(/<html([^>]*)>/i, `<html$1>\n${tag}`);
  } else if (/<body[^>]*>/i.test(html)) {
    html = html.replace(/<body([^>]*)>/i, `<body$1>\n${tag}`);
  } else {
    skipped.push(g.slug + ' (no html tag)');
    continue;
  }
  fs.writeFileSync(file, html);
  changed++;
}

console.log(`audio guard added to ${changed} pages`);
if (skipped.length) console.log('skipped: ' + skipped.join(', '));
