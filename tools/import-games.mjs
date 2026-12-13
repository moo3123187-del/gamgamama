// Bulk import: copies every game we can from the local source clones into
// games/<slug>/, cleans external requests, and writes tools/imported.json.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const GAMES = path.join(ROOT, 'games');

const CATS = {
  Arcade:  { icon: '🕹️', tint: '#f97316,#7c2d12' },
  Puzzle:  { icon: '🧩', tint: '#38bdf8,#0c4a6e' },
  Strategy:{ icon: '♟️', tint: '#a78bfa,#4c1d95' },
  Sports:  { icon: '🏆', tint: '#4ade80,#14532d' },
  Cards:   { icon: '🃏', tint: '#fda4af,#881337' },
  Word:    { icon: '🔤', tint: '#facc15,#713f12' },
  Casual:  { icon: '🎈', tint: '#f472b6,#831843' },
};

const RULES = [
  ['Cards', /\b(solitaire|poker|blackjack|mahjong|card|cards|klondike|spider|rummy|uno|bridge|hearts|freecell)\b/],
  ['Word', /\b(word|words|hangman|typing|type|quiz|riddle|scrabble|anagram|cipher|spelling|speak|guess|math|trivia)\b/],
  ['Strategy', /\b(chess|checkers|strategy|tower|defen[cs]e|city|empire|war|risk|tactics|hex|go|othello|dominion|logic|gate|sequence|mastermind|sudoku|nonogram|kakuro|futoshiki|nurikabe|slitherlink|hitori|tents|skyscraper|akari|zip|queens|patches|battleships|hashi|lits|norinori|star)\b/],
  ['Puzzle', /\b(2048|tetris|maze|puzzle|match|mine|sokoban|hanoi|slide|connect|memory|flood|merge|block|blocks|bubble|jigsaw|wordle|sort|stack|labyrinth)\b/],
  ['Sports', /\b(golf|pool|soccer|football|basket|tennis|bowl|hockey|racing|race|car|bike|skate)\b/],
  ['Casual', /\b(simon|whack|paint|pixel|clicker|dress|pet|farm|music|rhythm|tap|idle|color|catch|garden|cook|kitchen|pizza|cafe|burger|sushi|taco|diner|bakery|coffee|noodle|ramen|donut|bbq|grill|bakery)\b/],
  ['Arcade', /\b(snake|breakout|brick|flappy|asteroid|space|invader|pong|pac|runner|run|jump|dash|shoot|bullet|dodge|meteor|laser|neon|retro|arcade|climber|flyer|surfer|blaster|breach|cyber|fling|leap|bounce|reflex|reaction|tap|tap)\b/],
];

const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

function pickCategory(slug, title) {
  const hay = (slug + ' ' + title).toLowerCase();
  for (const [cat, rx] of RULES) if (rx.test(hay)) return cat;
  return 'Arcade';
}

function titleOf(html, fallback) {
  let t = (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || fallback;
  t = clean(t)
    .replace(/\s*[-–|]\s*(90s games|action game|puzzle game|arcade game|games?|talha|game)\s*$/i, '')
    .replace(/^talha\s*[-–]\s*/i, '')
    .replace(/\s*game$/i, '')
    .replace(/\s*[-–|]\s*$/,'');
  if (!t) t = fallback;
  return t;
}

function descOf(html, title, cat) {
  const meta = (html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{10,160})/i) || [])[1];
  if (meta) return clean(meta).replace(/"/g, "'");
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const ps = [...body.matchAll(/<p[^>]*>([\s\S]{20,220}?)<\/p>/gi)].map((m) => clean(m[1].replace(/<[^>]+>/g, '')));
  const good = ps.find((p) => /[a-z]{3}/i.test(p) && !/^(final score|score|time|level|high score)/i.test(p) && p.length > 30);
  if (good) return good.replace(/"/g, "'").slice(0, 150);
  return `${title} — a quick ${cat.toLowerCase()} game you can play in the browser.`;
}

function sanitize(html) {
  return html
    .replace(/<script[^>]+src=["'](?:https?:)?\/\/[^"']*["'][^>]*>\s*<\/script>/gi, '')
    .replace(/<link[^>]+href=["'](?:https?:)?\/\/[^"']*["'][^>]*>/gi, '')
    .replace(/@import\s+url\(["']?(?:https?:)?\/\/[^)]*\)[^;]*;/gi, '')
    .replace(/<link[^>]+href=["']\/(?!\/)[^"']*["'][^>]*>/gi, '');
}

const imported = [];
const usedTitles = new Set();
if (fs.existsSync('js/games-data.js')) {
  for (const m of fs.readFileSync('js/games-data.js', 'utf8').matchAll(/title:"([^"]+)"/g)) usedTitles.add(m[1].toLowerCase());
}

function addGame(slug, srcDir, htmlFile, opts = {}) {
  const dest = path.join(GAMES, slug);
  if (fs.existsSync(path.join(dest, 'index.html'))) return false;
  fs.mkdirSync(dest, { recursive: true });
  if (opts.copyDir) {
    for (const entry of fs.readdirSync(srcDir)) {
      const from = path.join(srcDir, entry);
      if (from === htmlFile) continue;
      fs.cpSync(from, path.join(dest, entry), { recursive: true });
    }
  }
  let html = fs.readFileSync(htmlFile, 'utf8');
  html = sanitize(html);
  if (!/<meta charset/i.test(html)) html = html.replace(/<head([^>]*)>/i, '<head$1><meta charset="utf-8">');
  fs.writeFileSync(path.join(dest, 'index.html'), html);

  const title0 = titleOf(html, slug);
  let title = title0;
  if (usedTitles.has(title.toLowerCase())) title = `${title0} Classic`;
  if (usedTitles.has(title.toLowerCase())) title = `${title0} ${opts.brand || '90s'}`;
  usedTitles.add(title.toLowerCase());
  const cat = pickCategory(slug, title);
  imported.push({
    slug,
    title,
    cat,
    icon: (CATS[cat] || CATS.Arcade).icon,
    tint: (CATS[cat] || CATS.Arcade).tint,
    desc: descOf(html, title, cat),
    controls: opts.controls || 'Keyboard / mouse / touch',
    tags: [...new Set((slug + ' ' + title).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1))].slice(0, 6).join(', '),
  });
  return true;
}

// 1. 90s-games: single-file HTML games.
const s90 = '/tmp/src90/games';
if (fs.existsSync(s90)) {
  for (const f of fs.readdirSync(s90).filter((f) => f.endsWith('.html')).sort()) {
    const slug = f.replace(/\.html$/, '');
    addGame(slug, s90, path.join(s90, f), { brand: '90s' });
  }
}

// 2. Talha: folder per game.
const talha = '/tmp/srcgames';
if (fs.existsSync(talha)) {
  for (const d of fs.readdirSync(talha).sort()) {
    const dir = path.join(talha, d);
    const idx = path.join(dir, 'index.html');
    if (!fs.statSync(dir).isDirectory() || !fs.existsSync(idx)) continue;
    const slug = d.replace(/^\d+-/, '').replace(/-Game$/, '').toLowerCase();
    addGame(slug, dir, idx, { copyDir: true, brand: 'Classic' });
  }
}

// 3. tvanas: folder per game.
const tv = '/tmp/srctv';
if (fs.existsSync(tv)) {
  const map = { bounceit: 'bounce-it', brickit: 'brick-it', snakeit: 'snake-it', sweepit: 'sweep-it' };
  for (const d of Object.keys(map)) {
    const dir = path.join(tv, d);
    const idx = path.join(dir, 'index.html');
    if (!fs.existsSync(idx)) continue;
    addGame(map[d], dir, idx, { copyDir: true, brand: 'Classic' });
  }
}

fs.writeFileSync('tools/imported.json', JSON.stringify(imported, null, 1));
console.log('imported', imported.length, 'games');
console.log(imported.map((g) => g.slug).join(' '));
