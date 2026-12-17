// Merges tools/imported.json into js/games-data.js and rebuilds the static
// games/index.html list (all sections, counts and the search total).
import crypto from 'node:crypto';
import fs from 'node:fs';

const dataPath = 'js/games-data.js';
const listPath = 'games/index.html';
const CATS = ['Arcade', 'Puzzle', 'Strategy', 'Sports', 'Cards', 'Word', 'Cooking', 'Casual'];

let text = fs.readFileSync(dataPath, 'utf8');
const imported = fs.existsSync('tools/imported.json') ? JSON.parse(fs.readFileSync('tools/imported.json', 'utf8')) : [];

const existing = new Set([...text.matchAll(/slug:"([^"]+)"/g)].map((m) => m[1]));
const lines = imported
  .filter((g) => !existing.has(g.slug))
  .map((g) => `  { slug:"${g.slug}", title:"${g.title.replace(/"/g, "'")}", cat:"${g.cat}", icon:"${g.icon}", tint:"${g.tint}", desc:"${g.desc.replace(/"/g, "'")}", controls:"${g.controls}", tags:"${g.tags}" },`);

if (lines.length) {
  text = text.replace(/\n\];\s*$/, '\n' + lines.join('\n') + '\n];\n');
  fs.writeFileSync(dataPath, text);
}

// Parse the catalogue back out of the data file.
const games = [...text.matchAll(/^\s*\{\s*(slug:"[^\n]*?)\s*\},?\s*$/gm)].map((m) => {
  // eslint-disable-next-line no-new-func
  return new Function(`return {${m[1]}}`)();
});
if (games.length !== [...text.matchAll(/slug:"/g)].length) throw new Error('catalogue parse mismatch');

const total = games.length;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The browser tab must show the same name as the card.
let retitled = 0;
for (const g of games) {
  const f = `games/${g.slug}/index.html`;
  if (!fs.existsSync(f)) continue;
  const html = fs.readFileSync(f, 'utf8');
  const want = `<title>${esc(g.title)}</title>`;
  const found = html.match(/<title[^>]*>[^<]*<\/title>/i);
  if (found && found[0] !== want) {
    fs.writeFileSync(f, html.replace(found[0], want));
    retitled++;
  } else if (!found && /<head[^>]*>/i.test(html)) {
    fs.writeFileSync(f, html.replace(/<head([^>]*)>/i, `<head$1>${want}`));
    retitled++;
  }
}
if (retitled) console.log(`page titles fixed: ${retitled}`);

const sections = {};
for (const cat of CATS) sections[cat] = [];
for (const g of games) (sections[g.cat] || (sections[g.cat] = [])).push(g);

let html = '';
for (const cat of CATS) {
  const list = sections[cat] || [];
  html += `<h2 id="cat-${cat}">${cat} (${list.length})</h2>\n<ul>\n`;
  for (const g of list) {
    const s = esc(`${g.title} ${g.cat} ${g.tags || ''}`.toLowerCase().replace(/"/g, ''));
    html += `<li data-s="${s}"><a href="${g.slug}/index.html">${esc(g.title)}</a></li>\n`;
  }
  html += '</ul>\n';
}

let page = fs.readFileSync(listPath, 'utf8');
const start = page.indexOf('<h2 id="cat-');
const end = page.lastIndexOf('</ul>');
if (start < 0 || end < 0) throw new Error('list markers not found');
page = page.slice(0, start) + html.trimEnd() + page.slice(end + '</ul>'.length);
page = page
  .replace(/<title>[^<]*<\/title>/, `<title>All ${total} games — Unblocked Arcade</title>`)
  .replace(/<h1>[^<]*<\/h1>/, `<h1>All ${total} games</h1>`)
  .replace(/(<p id="count"[^>]*>)[^<]*(<\/p>)/, `$1${total} games$2`)
  .replace(/var total=\d+;/, `var total=${total};`);
fs.writeFileSync(listPath, page);

// The script cache version comes from the data file itself, so every rebuild
// that changes the list also changes the URL. Never hardcode it.
const dataVersion = crypto.createHash('sha256').update(fs.readFileSync(dataPath)).digest('hex').slice(0, 8);

// Hub page numbers and script version.
const hubPath = 'index.html';
let hub = fs.readFileSync(hubPath, 'utf8');
const made = 29;
let versioned = 0;
hub = hub
  .replace(/\d+ free browser games/, `${total} free browser games`)
  .replace(/content="\d+ browser games/, `content="${total} browser games`)
  .replace(/<p>\d+ browser games: \d+ open-source picks/, `<p>${total} browser games: ${total - made} open-source picks`)
  .replace(/id="statGames">\d+</, `id="statGames">${total}<`)
  .replace(/all \d+ games/g, `all ${total} games`)
  .replace(/((?:href|src)="[^"]*games-data\.js)(?:\?v=[^"]*)?"/g, (m, tag) => {
    versioned++;
    return `${tag}?v=${dataVersion}"`;
  });
if (!versioned) throw new Error('games-data.js script tag not found in index.html');
fs.writeFileSync(hubPath, hub);

console.log(`catalogue: ${total} games (games-data.js?v=${dataVersion})`);
for (const cat of CATS) console.log(` ${cat}: ${(sections[cat] || []).length}`);
