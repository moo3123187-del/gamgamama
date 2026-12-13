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
  ['Cards', /\b(solitaire|poker|blackjack|mahjong|card|cards|klondike|spider|rummy|uno|bridge|hearts|freecell|domino|dominoes)\b/],
  ['Word', /\b(word|words|hangman|typing|type|quiz|riddle|scrabble|anagram|cipher|spelling|speak|guess|math|trivia|translate|emoji)\b/],
  ['Strategy', /\b(chess|checkers|strategy|tower|defen[cs]e|city|empire|war|risk|tactics|hex|go|othello|dominion|logic|gate|sequence|mastermind|sudoku|nonogram|kakuro|futoshiki|nurikabe|slitherlink|hitori|tents|skyscraper|akari|zip|queens|patches|battleships|hashi|lits|norinori|star|go|knight|auto|forge|chess)\b/],
  ['Puzzle', /\b(2048|tetris|maze|puzzle|match|mine|sokoban|hanoi|slide|connect|memory|flood|merge|block|blocks|bubble|jigsaw|wordle|sort|stack|labyrinth|drop|pipe|link|nonogram|light|lights)\b/],
  ['Sports', /\b(golf|pool|soccer|football|basket|tennis|bowl|hockey|racing|race|car|bike|skate|curling|darts|archery|penalty|hoop|throw|derby|air hockey)\b/],
  ['Casual', /\b(simon|whack|paint|pixel|clicker|dress|pet|farm|music|rhythm|tap|idle|color|catch|garden|cook|kitchen|pizza|cafe|burger|sushi|taco|diner|bakery|coffee|noodle|ramen|donut|bbq|grill|click|cookie|beat|piano)\b/],
  ['Arcade', /\b(snake|breakout|brick|flappy|asteroid|space|invader|pong|pac|runner|run|jump|dash|shoot|bullet|dodge|meteor|laser|neon|retro|arcade|climber|flyer|surfer|blaster|breach|cyber|fling|leap|bounce|reflex|reaction|bug|survivors|fighter|racer|jet|blast|frog|pill|astro)\b/],
];

const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

// The saved mute choice must work on a game page too, so every imported page
// loads the guard before its own scripts.
function withAudioGuard(html) {
  if (html.includes('game-audio.js')) return html;
  const tag = '<script src="../../js/game-audio.js?v=841"></script>';
  if (/<meta[^>]+charset[^>]*>/i.test(html)) return html.replace(/(<meta[^>]+charset[^>]*>)/i, `$1\n${tag}`);
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head([^>]*)>/i, `<head$1>\n${tag}`);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html([^>]*)>/i, `<html$1>\n${tag}`);
  if (/<body[^>]*>/i.test(html)) return html.replace(/<body([^>]*)>/i, `<body$1>\n${tag}`);
  return tag + html;
}

function pickCategory(slug, title) {
  const hay = (slug + ' ' + title).toLowerCase();
  for (const [cat, rx] of RULES) if (rx.test(hay)) return cat;
  return 'Arcade';
}

function titleOf(html, fallback, brand = '') {
  let t = (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || fallback;
  t = clean(t)
    .replace(/\s*[-–|:]\s*(arcadia|90s games|action game|puzzle game|arcade game|games?|talha|game)\s*$/i, '')
    .replace(/\s*—.*$/, '')
    .replace(/\s*\|.*$/, '')
    .replace(/^littlejs\s*[-–—:]?\s*/i, '')
    .replace(/^talha\s*[-–]\s*/i, '')
    .replace(/\s*\(prototype\)\s*$/i, '')
    .replace(/\s*game$/i, '')
    .replace(/\s*[-–|]\s*$/, '');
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
    .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/phaser@3\.60\.0\/dist\/phaser\.min\.js/g, '../vendor/phaser-3.60.0.min.js')
    .replace(/<script[^>]+src=["'](?:https?:)?\/\/[^"']*["'][^>]*>\s*<\/script>/gi, '')
    .replace(/<link[^>]+href=["'](?:https?:)?\/\/[^"']*["'][^>]*>/gi, '')
    .replace(/@import\s+url\(["']?(?:https?:)?\/\/[^)]*\)[^;]*;/gi, '')
    .replace(/<link[^>]+href=["']\/(?!\/)[^"']*["'][^>]*>/gi, '')
    .replace(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]+href=["']\.\.\/[^"']*["'][^>]*>/gi, '')
    .replace(/<a[^>]+saveone\.pro[^>]*>[\s\S]*?<\/a>\s*(?:<span[^>]*common\.freeVideo[^>]*>[\s\S]*?<\/span>)?/gi, '')
    .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\/build\/three\.min\.js/g, '../assets/three.min.js');
}

const imported = [];
const usedTitles = new Set();
const usedSlugs = new Set();
if (fs.existsSync('js/games-data.js')) {
  const text = fs.readFileSync('js/games-data.js', 'utf8');
  for (const m of text.matchAll(/title:"([^"]+)"/g)) usedTitles.add(m[1].toLowerCase());
  for (const m of text.matchAll(/slug:"([^"]+)"/g)) usedSlugs.add(m[1]);
}

function addGame(slug, srcDir, htmlFile, opts = {}) {
  let finalSlug = slug;
  if (opts.skipIfExists && (usedSlugs.has(finalSlug) || fs.existsSync(path.join(GAMES, finalSlug)))) return null;
  if (usedSlugs.has(finalSlug) || fs.existsSync(path.join(GAMES, finalSlug))) {
    finalSlug = `${slug}-${opts.tag || 'more'}`;
    let n = 2;
    while (usedSlugs.has(finalSlug) || fs.existsSync(path.join(GAMES, finalSlug))) finalSlug = `${slug}-${opts.tag || 'more'}-${n++}`;
  }
  const dest = path.join(GAMES, finalSlug);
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
  html = withAudioGuard(html);
  fs.writeFileSync(path.join(dest, 'index.html'), html);

  const title0 = opts.title || titleOf(html, finalSlug);
  let title = title0;
  if (usedTitles.has(title.toLowerCase())) title = `${title0} ${opts.brand || 'Classic'}`;
  if (usedTitles.has(title.toLowerCase())) title = `${title0} ${opts.brand || 'Classic'} 2`;
  usedTitles.add(title.toLowerCase());
  usedSlugs.add(finalSlug);
  const cat = opts.cat || pickCategory(finalSlug, title);
  imported.push({
    slug: finalSlug,
    title,
    cat,
    icon: (CATS[cat] || CATS.Arcade).icon,
    tint: (CATS[cat] || CATS.Arcade).tint,
    desc: opts.desc || descOf(html, title, cat),
    controls: opts.controls || 'Keyboard / mouse / touch',
    tags: opts.tags || [...new Set((finalSlug + ' ' + title).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1))].slice(0, 6).join(', '),
  });
  return finalSlug;
}

const exists = (p) => fs.existsSync(p);

// Shared runtime folders that imported pages point at from games/<slug>/.
const share = (from, to) => {
  if (!exists(to)) fs.cpSync(from, to, { recursive: true });
};

// Stop the LittleJS screenshot/report page from being treated as a game.
const SKIP_DIRS = new Set(['report']);
// Games with well-known characters from other companies are left out.
const SKIP_SLUGS = new Set(['mario', 'flip-jump']);

// 1. 90s-games: single-file HTML games.
const s90 = '/tmp/src90/games';
if (exists(s90)) {
  for (const f of fs.readdirSync(s90).filter((f) => f.endsWith('.html')).sort()) {
    addGame(f.replace(/\.html$/, ''), s90, path.join(s90, f), { brand: '90s', tag: '90s', skipIfExists: true });
  }
}

// 2. Talha: folder per game.
const talha = '/tmp/srcgames';
if (exists(talha)) {
  for (const d of fs.readdirSync(talha).sort()) {
    const dir = path.join(talha, d);
    const idx = path.join(dir, 'index.html');
    if (!fs.statSync(dir).isDirectory() || !exists(idx)) continue;
    const slug = d.replace(/^\d+-/, '').replace(/-Game$/, '').toLowerCase();
    addGame(slug, dir, idx, { copyDir: true, brand: 'Classic', tag: 'classic', skipIfExists: true });
  }
}

// 3. tvanas: folder per game.
const tv = '/tmp/srctv';
if (exists(tv)) {
  const map = { bounceit: 'bounce-it', brickit: 'brick-it', snakeit: 'snake-it', sweepit: 'sweep-it' };
  for (const d of Object.keys(map)) {
    const dir = path.join(tv, d);
    const idx = path.join(dir, 'index.html');
    if (!exists(idx)) continue;
    addGame(map[d], dir, idx, { copyDir: true, brand: 'Classic', tag: 'classic', skipIfExists: true });
  }
}

// 4. bytenimble/free-html5-games: the same 25 games already came in from the
// 90s-games set, so this source is off to keep the catalogue free of copies.
const free = '/tmp/srcfree/games';
if (false && exists(free)) {
  for (const d of fs.readdirSync(free).sort()) {
    const dir = path.join(free, d);
    const idx = path.join(dir, 'index.html');
    if (!fs.statSync(dir).isDirectory() || !exists(idx)) continue;
    addGame(d.toLowerCase(), dir, idx, { copyDir: true, brand: 'Studio', tag: 'studio', skipIfExists: true });
  }
}

// 5. LittleJS Arcade: single-file games that load shared templates + engine.
const lit = '/tmp/srclit';
if (exists(lit)) {
  share(path.join(lit, 'templates'), path.join(GAMES, 'templates'));
  share(path.join(lit, 'dist'), path.join(GAMES, 'dist'));
  for (const f of fs.readdirSync(path.join(lit, 'games')).filter((f) => f.endsWith('.html')).sort()) {
    const slug = f.replace(/\.html$/, '').replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
    addGame(slug, path.join(lit, 'games'), path.join(lit, 'games', f), { brand: 'Arcade', tag: 'arcade', skipIfExists: true });
  }
}

// 6. NnopponS/100-games: numbered folder per game, shared assets folder.
const nopp = '/tmp/srcnopp';
if (exists(nopp)) {
  share(path.join(nopp, 'assets'), path.join(GAMES, 'assets'));
  for (const d of fs.readdirSync(nopp).sort()) {
    const dir = path.join(nopp, d);
    const idx = path.join(dir, 'index.html');
    if (!fs.statSync(dir).isDirectory() || !exists(idx) || SKIP_DIRS.has(d)) continue;
    const slug = d.replace(/^\d+-/, '').toLowerCase();
    addGame(slug, dir, idx, { copyDir: true, brand: 'Deluxe', tag: 'deluxe', skipIfExists: true });
  }
}

// 7. mashukui/web-games: folder per game + shared i18n.js.
const mash = '/tmp/srcmash';
if (exists(mash)) {
  share(path.join(mash, 'i18n.js'), path.join(GAMES, 'i18n.js'));
  for (const d of fs.readdirSync(mash).sort()) {
    const dir = path.join(mash, d);
    const idx = path.join(dir, 'index.html');
    if (!fs.statSync(dir).isDirectory() || !exists(idx)) continue;
    addGame(d.toLowerCase(), dir, idx, { copyDir: true, brand: 'Lite', tag: 'lite', skipIfExists: true });
  }
}

// 8. Arcadia: folder per game.
const arc = '/tmp/srcarc/games';
if (exists(arc)) {
  for (const d of fs.readdirSync(arc).sort()) {
    const dir = path.join(arc, d);
    const idx = path.join(dir, 'index.html');
    if (!fs.statSync(dir).isDirectory() || !exists(idx)) continue;
    addGame(d.toLowerCase(), dir, idx, { copyDir: true, brand: 'Nova', tag: 'nova', skipIfExists: true });
  }
}

// 9. mini-browser-games: single-file HTML games at the repo root (Chinese UI).
const wang = '/tmp/srcwang';
if (exists(wang)) {
  for (const f of fs.readdirSync(wang).filter((f) => f.endsWith('.html') && f !== 'index.html').sort()) {
    const slug = f.replace(/\.html$/, '').toLowerCase();
    const title = slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    addGame(slug, wang, path.join(wang, f), {
      title,
      brand: 'Club',
      tag: 'club',
      desc: `${title} — a fast little game with a Chinese interface. Play free in your browser.`,
      tags: `${slug.replace(/-/g, ', ')}, chinese, 中文`,
      skipIfExists: true,
    });
  }
}

// 10. TomMalbran/games: folder per game, shared utils/ folder, ES modules.
const mal = '/tmp/srcmal';
if (exists(mal)) {
  share(path.join(mal, 'utils'), path.join(GAMES, 'utils'));
  const info = {
    bounce: ['Bounce', 'Bounce a ball off your ship and break every brick. Clear the board to win.'],
    defender: ['Defender', 'Defend your base from waves of attackers. Move, aim and shoot.'],
    pacman: ['Pac-Man Retro', 'Eat every dot and dodge the ghosts in this maze chase.'],
    puzzle: ['Puzzle Retro', 'Slide and match the pieces to solve each board.'],
    snake: ['Snake Retro', 'Grow the snake, eat the food and do not hit the wall.'],
    spider: ['Spider Solitaire Retro', 'Play Spider Solitaire: build runs and clear the table.'],
    tetris: ['Tetris Retro', 'Stack falling blocks and clear full lines.'],
  };
  for (const d of Object.keys(info)) {
    const dir = path.join(mal, d);
    const idx = path.join(dir, 'index.html');
    if (!exists(idx)) continue;
    addGame(`${d}-retro`, dir, idx, {
      copyDir: true,
      brand: 'Retro',
      tag: 'retro',
      title: info[d][0],
      desc: info[d][1],
      skipIfExists: true,
    });
  }
}

// 11. sausi-7/games: Phaser 3.60 games with a shared engine in games/vendor.
const sausi = '/tmp/srcsausi';
if (exists(sausi)) {
  const engine = path.join(GAMES, 'vendor', 'phaser-3.60.0.min.js');
  if (!exists(engine)) {
    fs.mkdirSync(path.dirname(engine), { recursive: true });
    fs.copyFileSync('/tmp/vendor/phaser-3.60.0.min.js', engine);
  }
  const regFile = path.join(sausi, 'games/registry.json');
  const catMap = {
    puzzle: 'Puzzle', arcade: 'Arcade', shooter: 'Arcade', racing: 'Sports', sports: 'Sports',
    platformer: 'Arcade', '3d': 'Arcade', casual: 'Casual', board: 'Strategy', 'word-quiz': 'Word',
  };
  if (exists(regFile)) {
    for (const g of JSON.parse(fs.readFileSync(regFile, 'utf8')).games) {
      const idx = path.join(sausi, g.path);
      if (!exists(idx)) continue;
      const dir = path.dirname(idx);
      if (!fs.readFileSync(idx, 'utf8').includes('phaser@3.60.0')) continue;
      let size = 0;
      const walk = (x) => {
        for (const e of fs.readdirSync(x, { withFileTypes: true })) {
          const f = path.join(x, e.name);
          const st = fs.statSync(f);
          if (e.isDirectory()) walk(f); else size += st.size;
        }
      };
      walk(dir);
      if (size > 4e6) continue;
      const slug = String(g.slug).toLowerCase().replace(/[^a-z0-9-]/g, '-');
      if (SKIP_SLUGS.has(slug)) continue;
      addGame(slug, dir, idx, {
        copyDir: true,
        brand: 'Plus',
        tag: 'sausi',
        skipIfExists: true,
        title: g.name,
        desc: g.description,
        cat: catMap[g.category] || 'Arcade',
        tags: (g.tags || []).join(', '),
      });
    }
  }
}

// 12. channingbreeze/games: MIT licence (README, section 许可), Phaser 2.6.2
// games with one folder each and a shared engine at the repo root. Only games
// that use that one shared file are taken; games that need other shared
// libraries are left out.
const chan = '/tmp/srcchan';
if (exists(chan)) {
  const engine = path.join(GAMES, 'vendor', 'phaser-2.6.2.min.js');
  if (!exists(engine)) {
    fs.mkdirSync(path.dirname(engine), { recursive: true });
    fs.copyFileSync(path.join(chan, 'phaser.min.js'), engine);
  }
  /* Games that copy a famous character or a famous title from another
     company are not taken. */
  const chanSkip = new Set([
    '40963', '2048', 'breakout3', 'flappybird', 'flappybird3', 'fruit', 'fruitwar',
    'hearthstone', 'hitgraywolf3', 'learn3', 'pacman', 'russianblock', 'simplechess',
    'jokingyou', 'arpg', 'rpgdemo', 'swordart', 'dinosaur', 'findpath', 'puzzle',
  ]);
  /* Only games that were checked in the browser are on this list. */
  const chanPick = [
    'candytbc', 'charge', 'circlepath', 'collectstar', 'crazybird', 'downfloor',
    'dragandmatch', 'eatball', 'kite', 'marathon', 'rocket', 'runrobot', 'snap',
    'stardog', 'susliks', 'wipeglass',
  ];
  const chanCats = {
    candytbc: 'Puzzle', circlepath: 'Puzzle', downfloor: 'Puzzle', dragandmatch: 'Puzzle',
    eatball: 'Casual', kite: 'Casual', wipeglass: 'Casual',
  };
  /* Checked by hand: the real name, what you do, and the keys that work. */
  const chanInfo = {
    candytbc: { title: 'Monster Wants Candy', desc: 'Tap the falling candy before it hits the floor. Grab as many as you can.', controls: 'Mouse / touch · arrows + Space' },
    charge: { title: 'Neon Charge', desc: 'Hold a charging post to keep the car moving. Do not let it slow down.', controls: 'Hold click / tap · keys 1 2 3' },
    circlepath: { title: 'Circle Path', desc: 'Tap when the moving ball reaches the next circle. The path turns each time.', controls: 'Click / tap · Space' },
    collectstar: { title: 'Star Collector', desc: 'Run, jump and collect the stars. Grab the diamond to win.', controls: 'Arrow keys · A D' },
    crazybird: { title: 'Crazy Bird', desc: 'Run and jump through the hills. Collect kiwi fruit, dodge the cats and reach the end.', controls: 'S jump · K run · arrows' },
    downfloor: { title: 'Down Floor', desc: 'Drop the hero and bounce down the floors. Collect coins and dodge the skulls.', controls: 'Click / tap · Space' },
    dragandmatch: { title: 'Drag and Match', desc: 'Drag a row or a column to line up three or more tiles and clear them.', controls: 'Drag / touch · arrows + Space' },
    eatball: { title: 'Ball Grow', desc: 'Eat the smaller balls, grow big and stay away from the bigger ones.', controls: 'Mouse / touch · arrow keys' },
    kite: { title: 'Fly a Kite', desc: 'Steer the kite through the branches and fly as far as you can.', controls: 'Drag / touch · arrow keys' },
    marathon: { title: 'Tokyo Marathon', desc: 'Run the city marathon. Change lanes to dodge the traffic and keep going.', controls: 'Lane buttons · up / down arrows' },
    rocket: { title: 'Rocket Ascent', desc: 'Fly the rocket up through the asteroids and score as far as you can.', controls: 'Arrows / click left or right' },
    runrobot: { title: 'Run Robot Run', desc: 'Run and jump through the robot course without falling.', controls: 'Click / tap · Space' },
    snap: { title: 'Car Snap', desc: 'Photograph each car before it leaves the road. Watch your film.', controls: 'Click / tap · Space' },
    stardog: { title: 'Star Dog', desc: 'Jump and climb for stars and diamonds. Do not fall on the enemies.', controls: 'Arrow keys' },
    susliks: { title: 'Whack a Suslik', desc: 'Whack every suslik that pops up before the time runs out.', controls: 'Mouse / touch · arrows + Space' },
    wipeglass: { title: 'Wipe the Glass', desc: 'Wipe the dirty glass clean with a cloth.', controls: 'Drag / touch · arrows + Space' },
  };
  for (const d of chanPick) {
    if (chanSkip.has(d)) continue;
    const dir = path.join(chan, d);
    const idx = path.join(dir, 'index.html');
    if (!exists(idx)) continue;
    const raw = fs.readFileSync(idx, 'utf8');
    /* Only the shared engine is allowed; other ../ links would be broken. */
    const other = [...raw.matchAll(/(?:src|href)=["'](\.\.\/[^"']*)["']/g)]
      .map((m) => m[1])
      .filter((p) => p !== '../phaser.min.js' && !/favicon/i.test(p));
    if (other.length) continue;
    let size = 0;
    const walk = (x) => {
      for (const e of fs.readdirSync(x, { withFileTypes: true })) {
        const f = path.join(x, e.name);
        const st = fs.statSync(f);
        if (e.isDirectory()) walk(f); else size += st.size;
      }
    };
    walk(dir);
    if (size > 2.6e6) continue;
    const slug = d.toLowerCase();
    const got = addGame(slug, dir, idx, {
      copyDir: true,
      brand: 'Arcade',
      tag: 'arcade',
      skipIfExists: true,
      cat: chanCats[d] || pickCategory(slug, d),
      ...(chanInfo[d] || {}),
    });
    if (!got) continue;
    const page = path.join(GAMES, got, 'index.html');
    fs.writeFileSync(page, fs.readFileSync(page, 'utf8')
      .replace(/\.\.\/phaser\.min\.js/g, '../vendor/phaser-2.6.2.min.js'));
  }
}

fs.writeFileSync('tools/imported.json', JSON.stringify(imported, null, 1));
console.log('imported', imported.length, 'games');
console.log(imported.map((g) => `${g.slug}=${g.title}`).join('\n'));
