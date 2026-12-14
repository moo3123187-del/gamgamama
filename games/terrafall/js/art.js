/* Terrafall — all art is drawn in code at load time.
   No image files, no fonts, no assets from other games.
   The tile atlas holds four textured variants per edge mask, so large
   areas do not repeat and every surface has hand-placed pixel detail. */
import { T, TILES, WALLS, ITEMS } from "./content.js";
import { mulberry32, clamp } from "./util.js";
import { makeBlock16 } from "./art-blocks16.js";

export const TS = 16;
const PER_MASK = 4;

/* Pixel hearts for the HUD. Kept here so the HUD uses the same art rules. */
const HEART_MASK = [
  "..##..##..",
  ".########.",
  "##########",
  "##########",
  ".########.",
  "..######..",
  "...####...",
  "....##....",
  "....#.....",
];
function heartCanvas(kind) {
  const cell = 2, cols = 10, rows = 9;
  const c = cv((cols + 2) * cell, (rows + 2) * cell), g = ctx2d(c);
  const body = kind === "empty" ? "#34363e" : "#e83a52";
  const glow = kind === "empty" ? "#454852" : "#ff9aa8";
  const low = kind === "empty" ? "#2b2d34" : "#a82038";
  const edge = kind === "empty" ? "#1c1e24" : "#4a0e1a";
  const fill = (col, ox, oy) => {
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (HEART_MASK[y][x] === "#") px(g, (x + 1 + ox) * cell, (y + 1 + oy) * cell, cell, cell, col);
    }
  };
  fill(edge, 1, 0); fill(edge, -1, 0); fill(edge, 0, 1); fill(edge, 0, -1);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (HEART_MASK[y][x] !== "#") continue;
    const half = kind === "half" && x >= 5;
    let col = half ? "#34363e" : body;
    if (!half && ((x === 2 && y === 2) || (x === 2 && y === 3) || (x === 7 && y === 2))) col = glow;
    if (!half && (y >= 7 || (y === 6 && x > 2 && x < 7))) col = low;
    if (kind === "half" && x === 5) col = "#2a2c34";
    px(g, (x + 1) * cell, (y + 1) * cell, cell, cell, col);
  }
  return c.toDataURL();
}
const _heartBuild = {};
export function heartURL(kind) {
  if (!_heartBuild[kind]) _heartBuild[kind] = heartCanvas(kind);
  return _heartBuild[kind];
}

/* Small pixel mountain for the title screen, so the first screen matches the game. */
let _titleMark = null;
export function titleMarkURL() {
  if (_titleMark) return _titleMark;
  const c = cv(48, 36), g = ctx2d(c);
  pell(g, 37, 9, 6, 6, "rgba(255,200,100,.35)");
  pell(g, 37, 9, 4, 4, "#e8b85a");
  pell(g, 36, 8, 2, 2, "#ffe6a0");
  const peak = (cx, top, base, half, col, lit) => {
    for (let y = top; y <= base; y += 2) {
      const t = (y - top) / (base - top);
      const w = Math.round(half * t) + (y % 4 === 0 ? 1 : 0);
      px(g, cx - w, y, w * 2, 2, col);
      px(g, cx - w, y, Math.max(1, Math.round(w * 0.4)), 2, lit);
    }
  };
  peak(33, 10, 34, 14, "#2f3d3e", "#44504c");
  peak(16, 4, 34, 20, "#53604f", "#76825f");
  /* snow caps with a broken lower edge */
  for (let y = 4; y <= 12; y += 2) {
    const t = (y - 4) / 30, w = Math.round(20 * t) + 2;
    if (y > 8 && y % 4 === 0) continue;
    px(g, 16 - w, y, w * 2, 2, y < 8 ? "#fff8e6" : "#d8d6c0");
  }
  px(g, 4, 32, 41, 3, "#1a2324");
  px(g, 8, 29, 9, 3, "#6f7c5c");
  px(g, 31, 27, 7, 3, "#3c473d");
  _titleMark = c.toDataURL();
  return _titleMark;
}
export const VARIANTS = 16 * PER_MASK;

const OUTLINE = "rgba(12,9,14,.72)";
const WHITE = "#ffffff";

function cv(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function ctx2d(c) { const x = c.getContext("2d"); x.imageSmoothingEnabled = false; return x; }
/* All art is built on a 2px grid. A 16px tile is an 8x8 picture. */
const GRID = 2;
const snap = (v) => Math.round(v / GRID) * GRID;
function px(c, x, y, w, h, col) {
  c.fillStyle = col;
  c.fillRect(snap(x), snap(y), Math.max(GRID, snap(w)), Math.max(GRID, snap(h)));
}
function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function shade(hex, amt) {
  const [r, g, b] = rgb(hex);
  const f = (v) => clamp(Math.round(v + amt), 0, 255);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function alpha(hex, a) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
/* Pixel ellipse: horizontal runs, no anti-aliasing. */
function pell(g, cx, cy, rx, ry, col) {
  for (let y = -ry; y < ry; y++) {
    const k = 1 - (y * y) / (ry * ry);
    if (k <= 0) continue;
    const w = Math.round(rx * Math.sqrt(k));
    if (w <= 0) continue;
    px(g, cx - w, cy + y, w * 2, 1, col);
  }
}
function outlineBox(g, x, y, w, h, a = 0.55) {
  g.fillStyle = `rgba(12,9,14,${a})`;
  g.fillRect(x, y, w, 1); g.fillRect(x, y + h - 1, w, 1);
  g.fillRect(x, y, 1, h); g.fillRect(x + w - 1, y, 1, h);
}

/* ================= tile atlas ================= */
const atlas = cv(TS * VARIANTS, TS * TILES.length);
const actx = ctx2d(atlas);

const SOIL = { c1: "#7a5232", c2: "#57391f", c3: "#9a6f45" };
const ROCK = { c1: "#6b6f78", c2: "#484d57", c3: "#959ba6" };
const ASHST = { c1: "#5d4f54", c2: "#3b3136", c3: "#84727a" };
const BONE = { c1: "#ded5bd", c2: "#a99d81", c3: "#fff8e6" };

function earthBody(g, rng, base, light, dark) {
  px(g, 0, 0, 16, 16, base);
  for (let y = 3; y < 16; y += 5) {
    for (let x = 0; x < 16; x += 2) if (rng() > 0.45) px(g, x, y, 2, 1, alpha(dark, 0.28));
  }
  for (let i = 0; i < 11; i++) {
    const c = i % 5 === 0 ? light : i % 3 === 0 ? dark : shade(base, i % 2 ? 8 : -8);
    px(g, rng() * 14, rng() * 14, 2, 2, c);
  }
  for (let i = 0; i < 2; i++) {
    const x = 2 + rng() * 10, y = 4 + rng() * 8;
    px(g, x, y, 4, 2, dark);
    px(g, x, y, 2, 2, light);
  }
  if (rng() > 0.4) {
    let x = 3 + rng() * 9;
    for (let y = 4; y < 14; y += 3) {
      px(g, x, y, 2, 2, alpha(dark, 0.8));
      x += rng() > 0.5 ? 2 : -2;
      x = clamp(x, 2, 12);
    }
  }
}
function rockBody(g, rng, base, light, dark, cracks = 3) {
  px(g, 0, 0, 16, 16, base);
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(rng() * 10) * 2, y = Math.floor(rng() * 10) * 2;
    const w = 2 + Math.floor(rng() * 2) * 2, h = 2 + Math.floor(rng() * 2) * 2;
    px(g, x, y, w, h, i % 3 === 0 ? light : i % 2 ? dark : shade(base, 6));
  }
  for (let i = 0; i < cracks; i++) {
    let x = 2 + Math.floor(rng() * 6) * 2, y = 2 + Math.floor(rng() * 4) * 2;
    for (let k = 0; k < 3; k++) {
      px(g, x, y, 2, 2, alpha(dark, 0.85));
      x += rng() > 0.5 ? 2 : -2; y += 2;
    }
  }
  for (let i = 0; i < 2; i++) px(g, Math.floor(rng() * 7) * 2, Math.floor(rng() * 7) * 2, 2, 2, light);
}
function edgeFinish(g, t, mask, grass = false) {
  const openN = !!(mask & 1), openE = !!(mask & 2), openS = !!(mask & 4), openW = !!(mask & 8);
  if (!grass) {
    if (openN) { px(g, 0, 0, 16, 1, OUTLINE); px(g, 1, 1, 14, 1, t.c3); }
    if (openS) { px(g, 0, 15, 16, 1, OUTLINE); px(g, 0, 13, 16, 2, shade(t.c2, -14)); }
    if (openW) { px(g, 0, 0, 1, 16, OUTLINE); px(g, 1, 1, 1, 14, t.c2); }
    if (openE) { px(g, 15, 0, 1, 16, OUTLINE); px(g, 14, 1, 1, 14, t.c2); }
  } else {
    if (openW) { px(g, 0, 0, 1, 8, OUTLINE); }
    if (openE) { px(g, 15, 0, 1, 8, OUTLINE); }
    if (openS) { px(g, 0, 15, 16, 1, OUTLINE); }
  }
  if (openN && openW) px(g, 0, 0, 3, 1, OUTLINE);
  if (openS && openE) px(g, 13, 15, 3, 1, OUTLINE);
  if (openN && openS) { px(g, 0, 0, 1, 16, alpha(OUTLINE, 0.5)); }
}

/* Ground blocks are drawn on an 8x8 picture grid. One art pixel is 2 world px,
   so a 16px block is exactly 8x8 pixels and the big shapes stay readable. */
const BASE8 = new Set([
  T.DIRT, T.GRASS, T.STONE, T.WOOD, T.LEAVES, T.COPPER, T.IRON, T.SILVER, T.GOLD,
  T.AETHER, T.PLANK, T.BRICK, T.GLASS, T.SAND, T.SANDSTONE, T.CLAY, T.ASH, T.ASHSTONE,
  T.HELLSTONE, T.OBSIDIAN, T.SUNSTEEL, T.BEDROCK, T.DUNGEON_BRICK, T.ASH_GRASS,
  T.GLADE_GRASS, T.GLADE_WOOD, T.ROOF,
]);
const BASE16 = new Set([...BASE8, T.EMBER_BRICK, T.DAWNSTONE, T.EMBER_ORE, T.ROOT, T.EMBER_ALTAR, T.DAWN_ALTAR]);
const ORE_GEM = {
  [T.COPPER]: "#e09a62", [T.IRON]: "#dbe4ee", [T.SILVER]: "#f2fbff",
  [T.GOLD]: "#ffdf6a", [T.AETHER]: "#c9a6ff", [T.SUNSTEEL]: "#ffe873",
};

function makeBlock8(t, mask, variant) {
  const c = cv(TS, TS), g = ctx2d(c);
  const p = (x, y, w = 1, h = 1, col = t.c1) => px(g, x * 2, y * 2, w * 2, h * 2, col);
  const rng = mulberry32(t.id * 613 + variant * 97 + 5);
  const openN = !!(mask & 1), openE = !!(mask & 2), openS = !!(mask & 4), openW = !!(mask & 8);
  const c1 = t.c1, c2 = t.c2, c3 = t.c3;
  const v = variant % 4;

  const dirt = () => {
    p(0, 0, 8, 8, c1);
    p(1 + (v % 2), 2, 2, 1, alpha(c2, 0.5));
    p(4, 4 + (v % 2), 2, 2, alpha(c2, 0.4));
    p(6, 1 + (v % 2), 1, 2, alpha(c3, 0.55));
    p(2, 6, 1, 1, alpha(c3, 0.45));
    if (v % 2 === 0) { p(3, 3, 2, 1, shade(c2, -6)); p(3, 2, 1, 1, c3); }
    if (v === 1) { p(5, 3, 1, 1, shade(c3, 18)); p(5, 4, 1, 1, shade(c2, -8)); }
    if (v === 3) { p(1, 4, 1, 2, alpha(c2, 0.6)); p(2, 5, 1, 1, shade(c3, 8)); }
  };
  const stone = () => {
    p(0, 0, 8, 8, c1);
    p(1, 1, 3, 2, c3);
    p(4, 3, 3, 3, c2);
    p(2, 5, 2, 2, alpha(c2, 0.8));
    p(5, 1, 2, 1, alpha(c3, 0.7));
    p(3, 1, 1, 3, alpha(c2, 0.75));
    p(2, 4, 2, 1, alpha(c2, 0.75));
    if (v % 2) p(6, 6, 1, 1, c3);
  };

  switch (t.id) {
    case T.DIRT: { dirt(); break; }
    case T.GRASS: case T.ASH_GRASS: case T.GLADE_GRASS: {
      dirt();
      const depth = [3, 2, 3, 3, 2, 3, 2, 3];
      for (let x = 0; x < 8; x++) p(x, 0, 1, depth[(x + v) % 8], c1);
      for (let x = 0; x < 8; x++) p(x, 0, 1, 1, (x + v) % 4 === 0 ? shade(c3, 10) : shade(c3, -4));
      for (let x = 0; x < 8; x++) if ((x + v) % 3 !== 0) p(x, depth[(x + v) % 8] - 1, 1, 1, alpha(c2, 0.85));
      if (v % 2 === 0) p(1, 0, 1, 2, shade(c3, 28));
      if (v === 2) p(6, 0, 1, 3, shade(c3, 8));
      break;
    }
    case T.STONE: case T.ASHSTONE: { stone(); break; }
    case T.COPPER: case T.IRON: case T.SILVER: case T.GOLD: case T.AETHER: case T.SUNSTEEL: {
      stone();
      const gem = ORE_GEM[t.id] || c3;
      const spots = [[1, 2], [4, 4], [5, 1]];
      const s = spots[v % 3];
      p(s[0], s[1], 2, 2, shade(gem, -70));
      p(s[0], s[1], 1, 1, shade(gem, 45));
      p(s[0] + 1, s[1] + 1, 1, 1, gem);
      p(s[0], s[1] + 1, 1, 1, gem);
      if (v !== 1) {
        const s2 = spots[(v + 1) % 3];
        p(s2[0] + 1, s2[1], 1, 1, shade(gem, -50));
        p(s2[0] + 1, s2[1], 1, 2, gem);
      }
      break;
    }
    case T.WOOD: case T.GLADE_WOOD: {
      p(0, 0, 8, 8, c1);
      p(2, 0, 1, 8, c2);
      p(5, 0, 1, 8, alpha(c2, 0.8));
      p(3, 0, 1, 8, alpha(c3, 0.45));
      p(4, 3 + (v % 2), 2, 1, c2);
      p(4, 3 + (v % 2), 1, 1, c3);
      break;
    }
    case T.LEAVES: {
      p(0, 0, 8, 8, c1);
      /* broad leaf clumps, not a field of single pixels */
      p(0, 3, 4, 4, alpha(c2, 0.55));
      p(4, 0, 3, 3, alpha(c2, 0.45));
      p(1, 1, 3, 2, c3);
      p(1, 1, 2, 1, shade(c3, 18));
      p(5, 2, 2, 1, alpha(c3, 0.7));
      p(2, 5, 2, 2, shade(c1, 12));
      p(5, 4, 2, 2, alpha(c2, 0.8));
      p(6, 1, 1, 1, shade(c3, 10));
      p(3, 4, 1, 1, shade(c1, -28));
      p(0, 7, 8, 1, alpha(c2, 0.65));
      if (openN) { p(0, 0, 8, 1, alpha(c3, 0.8)); p(2, 0, 2, 1, shade(c3, 22)); }
      if (openS) p(0, 7, 8, 1, alpha(c2, 0.8));
      if (openN) g.clearRect(2 * (v % 2), 0, 2, 2);
      if (openS) g.clearRect(2 * (1 + v % 3), 14, 2, 2);
      if (openW) g.clearRect(0, 2 * (v % 3), 2, 2);
      if (openE) g.clearRect(14, 2 * (1 + v % 3), 2, 2);
      break;
    }
    case T.SAND: {
      p(0, 0, 8, 8, c1);
      p(0, 2, 8, 1, alpha(c2, 0.55));
      p(0, 5, 8, 1, alpha(c2, 0.35));
      p(2, 3, 1, 1, c3); p(6, 1, 1, 1, c3); p(4, 6, 1, 1, alpha(c3, 0.7));
      break;
    }
    case T.SANDSTONE: {
      p(0, 0, 8, 8, c1);
      p(0, 2, 8, 1, c2); p(0, 3, 8, 1, alpha(c3, 0.45));
      p(0, 6, 8, 1, alpha(c2, 0.7));
      p(2, 1, 2, 1, alpha(c3, 0.5)); p(5, 5, 2, 1, alpha(c3, 0.4));
      break;
    }
    case T.CLAY: {
      p(0, 0, 8, 8, c1);
      p(1, 2, 2, 2, alpha(c2, 0.6));
      p(4, 4, 2, 1, alpha(c2, 0.5));
      p(5, 1, 1, 2, alpha(c3, 0.6));
      p(3, 5, 1, 2, alpha(c2, 0.6));
      break;
    }
    case T.ASH: {
      p(0, 0, 8, 8, c1);
      p(1, 1, 2, 1, alpha(c3, 0.5));
      p(4, 3, 2, 2, alpha(c2, 0.55));
      p(2, 5, 1, 1, alpha(c3, 0.45));
      p(6, 5, 1, 2, alpha(c2, 0.5));
      break;
    }
    case T.PLANK: {
      p(0, 0, 8, 8, c1);
      for (const y of [0, 4]) {
        p(0, y, 8, 1, shade(c2, -10));
        p(0, y + 1, 8, 1, alpha(c3, 0.5));
      }
      if (v % 2 === 0) p(5, 0, 1, 4, alpha(c2, 0.8));
      else p(2, 4, 1, 4, alpha(c2, 0.8));
      if (v === 1) p(1, 2, 1, 1, shade(c3, 16));
      if (v === 3) p(4, 6, 1, 1, shade(c3, 16));
      break;
    }
    case T.ROOF: {
      p(0, 0, 8, 8, c1);
      for (let row = 0; row < 4; row++) {
        const y = row * 2;
        p(0, y, 8, 1, shade(c2, -8));
        p(0, y + 1, 8, 1, row % 2 ? shade(c1, 8) : c1);
        const off = row % 2 ? 2 : 0;
        for (let x = off; x < 8; x += 4) p(x, y, 1, 2, alpha(c2, 0.55));
      }
      p(0, 0, 8, 1, alpha(c3, 0.55));
      /* straw fringe: shows as a soft edge on each roof step */
      p(0, 7, 1, 1, c3);
      p(2, 7, 1, 1, c2);
      p(4, 7, 1, 1, c3);
      p(6, 7, 1, 1, c2);
      break;
    }
    case T.BRICK: case T.DUNGEON_BRICK: {
      p(0, 0, 8, 8, c1);
      for (let row = 0; row < 2; row++) {
        const y = row * 4;
        p(0, y, 8, 1, c2);
        const xs = row === 0 ? [0, 4] : [2, 6];
        for (const x of xs) p(x, y, 1, 4, c2);
        for (const x of xs) p(x + 1, y + 1, 2, 1, alpha(c3, 0.45));
      }
      if (t.id === T.DUNGEON_BRICK) {
        p(3, 5, 1, 1, alpha("#9fe8f4", 0.8));
        p(4, 6, 1, 1, alpha("#9fe8f4", 0.55));
        p(6, 1, 1, 1, alpha("#9fe8f4", 0.4));
      }
      break;
    }
    case T.GLASS: {
      p(0, 0, 8, 8, alpha(c1, 0.22));
      p(0, 0, 8, 1, alpha(c3, 0.85));
      p(0, 0, 1, 8, alpha(c3, 0.65));
      p(1, 2, 4, 1, alpha(WHITE, 0.45));
      p(1, 2, 1, 3, alpha(WHITE, 0.4));
      p(5, 5, 2, 1, alpha(WHITE, 0.3));
      break;
    }
    case T.HELLSTONE: {
      p(0, 0, 8, 8, shade(c2, -8));
      p(1, 1, 3, 2, c2);
      p(4, 4, 3, 2, alpha(c1, 0.8));
      p(2, 2, 1, 3, c3); p(5, 5, 1, 2, "#ffb04a");
      p(6, 2, 1, 1, c3);
      break;
    }
    case T.OBSIDIAN: {
      p(0, 0, 8, 8, shade(c2, -4));
      p(1, 1, 2, 2, c2);
      p(4, 2, 2, 3, alpha(c1, 0.7));
      p(2, 5, 1, 2, c3);
      p(6, 1, 1, 1, alpha(c3, 0.6));
      break;
    }
    case T.BEDROCK: {
      p(0, 0, 8, 8, c1);
      for (let y = 0; y < 8; y += 2) for (let x = 0; x < 8; x += 4) {
        p(x + (y % 4 ? 2 : 0), y, 2, 2, (x + y) % 8 === 0 ? c2 : alpha(c3, 0.25));
      }
      break;
    }
    default: dirt();
  }

  /* Exposed faces get one dark art pixel. Interior faces stay seamless. */
  const rim = alpha("#16100e", 0.55);
  const rimLow = alpha("#100c0a", 0.62);
  if (openW) p(0, 0, 1, 8, rim);
  if (openE) p(7, 0, 1, 8, rim);
  if (openS) p(0, 7, 8, 1, rimLow);
  if (openN && t.id !== T.GRASS && t.id !== T.ASH_GRASS && t.id !== T.GLADE_GRASS && t.id !== T.LEAVES) p(0, 0, 8, 1, alpha(c3, 0.18));
  return c;
}

function makeTileArt(t, mask, variant) {
  if (BASE16.has(t.id)) return makeBlock16(t, mask, variant);
  const c = cv(TS, TS);
  const g = ctx2d(c);
  const id = t.id;
  const rng = mulberry32(id * 977 + (mask & 15) * 53 + variant * 7919 + 11);
  const openN = !!(mask & 1), openE = !!(mask & 2), openS = !!(mask & 4), openW = !!(mask & 8);

  if (id === T.WATER || id === T.LAVA) {
    const lava = id === T.LAVA;
    px(g, 0, 0, 16, 16, lava ? "#b83a10" : "#2a6a9e");
    for (let y = 0; y < 16; y += 3) px(g, 0, y, 16, 1, lava ? "#d9581a" : "#3379ad");
    for (let i = 0; i < 6; i++) {
      px(g, rng() * 14, rng() * 15, 2 + rng() * 3, 1, lava ? "#ff9a3c" : "#6fbde2");
    }
    px(g, 0, 0, 16, 1, lava ? "#ffc45a" : "#8fd2ef");
    return c;
  }
  if (id === T.LEAVES) {
    px(g, 0, 0, 16, 16, t.c1);
    for (let i = 0; i < 16; i++) {
      const x = Math.floor(rng() * 7) * 2, y = Math.floor(rng() * 7) * 2;
      const col = i % 5 === 0 ? t.c3 : i % 3 === 0 ? shade(t.c1, 14) : i % 2 ? t.c2 : shade(t.c1, -12);
      px(g, x, y, 2, 2, col);
    }
    for (let i = 0; i < 4; i++) px(g, Math.floor(rng() * 8) * 2, Math.floor(rng() * 8) * 2, 2, 2, alpha("#06140c", 0.55));
    /* ragged canopy edges so a leaf mass is not a square block */
    const openN = !!(mask & 1), openE = !!(mask & 2), openS = !!(mask & 4), openW = !!(mask & 8);
    if (openN) {
      for (let x = 0; x < 16; x += 2) if (rng() > 0.32) g.clearRect(x, 0, 1 + (rng() > 0.75 ? 1 : 0), 1 + (rng() > 0.5 ? 1 : 0));
      px(g, 1, 1, 14, 1, alpha(t.c3, 0.45));
    }
    if (openS) {
      for (let x = 0; x < 16; x += 2) if (rng() > 0.4) g.clearRect(x, 15, 1 + (rng() > 0.7 ? 1 : 0), 1);
      px(g, 0, 13, 16, 2, alpha("#06120a", 0.5));
    }
    if (openW) {
      for (let y = 0; y < 16; y += 2) if (rng() > 0.45) g.clearRect(0, y, 1, 1 + (rng() > 0.7 ? 1 : 0));
      px(g, 1, 0, 1, 16, alpha("#06120a", 0.3));
    }
    if (openE) {
      for (let y = 0; y < 15; y += 2) if (rng() > 0.45) g.clearRect(15, y, 1, 1 + (rng() > 0.7 ? 1 : 0));
      px(g, 14, 0, 1, 16, alpha("#06120a", 0.3));
    }
    if (variant % 3 === 0) {
      px(g, 5 + (variant % 4), 6, 1, 1, "#f0d880");
      px(g, 10, 10, 1, 1, "#f0d880");
    }
    return c;
  }
  if (id === T.COBWEB) {
    g.strokeStyle = "rgba(235,242,248,.66)"; g.lineWidth = 1;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, 2 + i * 4); g.lineTo(16, 2 + i * 4); g.stroke(); }
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(3 + i * 4, 0); g.lineTo(9 + i * 3, 16); g.stroke(); }
    return c;
  }

  switch (id) {
    case T.DIRT: {
      earthBody(g, rng, SOIL.c1, SOIL.c3, SOIL.c2);
      edgeFinish(g, SOIL, mask);
      break;
    }
    case T.GRASS: case T.ASH_GRASS: case T.GLADE_GRASS: {
      earthBody(g, rng, SOIL.c1, SOIL.c3, SOIL.c2);
      const turf = t.c1, dark = t.c2, light = t.c3;
      for (let x = 0; x < 16; x++) {
        const d = 4 + ((x * 5 + id + variant) % 3);
        px(g, x, 0, 1, d, turf);
        px(g, x, d - 1, 1, 1, alpha(dark, 0.7));
        if ((x + variant) % 4 === 0) px(g, x, 1, 1, Math.max(1, d - 2), light);
      }
      for (let i = 0; i < 5; i++) {
        const x = Math.floor(rng() * 7) * 2, h = 2 + Math.floor(rng() * 2) * 2;
        px(g, x, 0, 2, h, i % 3 === 0 ? light : turf);
      }
      for (let i = 0; i < 2; i++) px(g, Math.floor(rng() * 7) * 2, 6 + Math.floor(rng() * 3) * 2, 2, 2, light);
      if (openE) px(g, 14, 0, 2, 6 + variant % 3, turf);
      if (openW) px(g, 0, 0, 2, 5 + variant % 4, turf);
      if (openN) px(g, 0, 0, 16, 1, id === T.ASH_GRASS ? "#b07a86" : id === T.GLADE_GRASS ? "#8fe0a8" : "#a8e078");
      if (openS) { px(g, 0, 15, 16, 1, OUTLINE); }
      if (openW) px(g, 0, 0, 1, 6, OUTLINE);
      if (openE) px(g, 15, 0, 1, 6, OUTLINE);
      break;
    }
    case T.STONE: {
      rockBody(g, rng, ROCK.c1, ROCK.c3, ROCK.c2);
      edgeFinish(g, ROCK, mask);
      break;
    }
    case T.ASHSTONE: {
      rockBody(g, rng, ASHST.c1, ASHST.c3, ASHST.c2, 4);
      edgeFinish(g, ASHST, mask);
      break;
    }
    case T.COPPER: case T.IRON: case T.SILVER: case T.GOLD: case T.AETHER: case T.SUNSTEEL: {
      rockBody(g, rng, ROCK.c1, ROCK.c3, ROCK.c2, 2);
      const gem = id === T.COPPER ? "#e09a62" : id === T.IRON ? "#dbe4ee" : id === T.SILVER ? "#f6fdff"
        : id === T.GOLD ? "#ffdf6a" : id === T.AETHER ? "#c9a6ff" : "#ffe873";
      for (let i = 0; i < 3; i++) {
        const x = 2 + Math.floor(rng() * 10), y = 2 + Math.floor(rng() * 10);
        px(g, x, y, 3, 2, shade(gem, -50));
        px(g, x, y + 1, 3, 1, gem);
        px(g, x + 1, y, 2, 1, shade(gem, 30));
        px(g, x, y + 2, 1, 1, shade(gem, -75));
        if (i === 0) px(g, x + 1, y, 1, 1, "#ffffff");
      }
      if (id === T.AETHER || id === T.SUNSTEEL) px(g, 3, 3, 1, 1, "#ffffff");
      edgeFinish(g, ROCK, mask);
      break;
    }
    case T.SAND: {
      px(g, 0, 0, 16, 16, t.c1);
      for (let y = 2; y < 16; y += 4) {
        for (let x = 0; x < 16; x += 2) px(g, x + (y % 8 === 2 ? 0 : 1), y, 2, 1, alpha(t.c2, 0.5));
      }
      for (let i = 0; i < 18; i++) px(g, rng() * 15, rng() * 15, 1, 1, i % 4 ? t.c2 : t.c3);
      px(g, 4, 5, 2, 1, t.c3); px(g, 4, 4, 1, 1, t.c3);
      edgeFinish(g, t, mask);
      break;
    }
    case T.SANDSTONE: {
      px(g, 0, 0, 16, 16, t.c1);
      for (let y = 0; y < 16; y += 5) { px(g, 0, y, 16, 1, t.c2); px(g, 0, y + 1, 16, 1, alpha(t.c3, 0.35)); }
      for (let i = 0; i < 8; i++) px(g, rng() * 15, rng() * 15, 1, 1, i % 2 ? t.c2 : t.c3);
      edgeFinish(g, t, mask);
      break;
    }
    case T.CLAY: {
      px(g, 0, 0, 16, 16, t.c1);
      for (let i = 0; i < 6; i++) px(g, rng() * 15, rng() * 15, 1, 1, i % 2 ? t.c2 : t.c3);
      for (let i = 0; i < 3; i++) {
        let x = 3 + Math.floor(rng() * 10), y = 2 + Math.floor(rng() * 8);
        for (let k = 0; k < 4; k++) { px(g, x, y, 1, 1, alpha(t.c2, 0.85)); x++; y += rng() > 0.5 ? 1 : 0; }
      }
      edgeFinish(g, t, mask);
      break;
    }
    case T.ASH: {
      px(g, 0, 0, 16, 16, t.c1);
      for (let i = 0; i < 10; i++) px(g, Math.floor(rng() * 8) * 2, Math.floor(rng() * 8) * 2, 2, 2, i % 3 === 0 ? t.c3 : t.c2);
      for (let i = 0; i < 2; i++) px(g, 2 + Math.floor(rng() * 5) * 2, 2 + Math.floor(rng() * 5) * 2, 4, 2, alpha("#e8d8c0", 0.5));
      edgeFinish(g, t, mask);
      break;
    }
    case T.WOOD: case T.GLADE_WOOD: {
      px(g, 0, 0, 16, 16, t.c1);
      for (let x = 1; x < 16; x += 3) {
        px(g, x, 0, 1, 16, shade(t.c2, -12));
        px(g, x + 1, 0, 1, 16, alpha(t.c3, 0.35));
        for (let i = 0; i < 3; i++) px(g, x + 2, rng() * 15, 1, 2, alpha(t.c3, 0.5));
      }
      for (let i = 0; i < 2; i++) {
        const x = 3 + rng() * 9, y = 3 + rng() * 9;
        px(g, x, y, 2, 2, t.c2); px(g, x, y, 1, 1, t.c3);
      }
      if (openN) px(g, 0, 0, 16, 2, shade(t.c2, 16));
      if (openS) px(g, 0, 14, 16, 2, shade(t.c2, -18));
      if (openW) px(g, 0, 0, 1, 16, OUTLINE);
      if (openE) px(g, 15, 0, 1, 16, OUTLINE);
      break;
    }
    case T.PLANK: {
      px(g, 0, 0, 16, 16, t.c1);
      for (let y = 0; y < 16; y += 4) {
        px(g, 0, y, 16, 1, shade(t.c2, -20));
        px(g, 0, y + 1, 16, 1, alpha(t.c3, 0.4));
        for (let i = 0; i < 4; i++) px(g, rng() * 14, y + 2, 2, 1, alpha(t.c2, 0.5));
        const nx = (y * 5 + 3) % 14;
        px(g, nx, y + 2, 1, 1, "#6a4a22");
        px(g, nx, y + 2, 1, 1, alpha("#2a1c10", 0.7));
      }
      edgeFinish(g, t, mask);
      break;
    }
    case T.BRICK: case T.DUNGEON_BRICK: {
      const brick = id === T.DUNGEON_BRICK ? { c1: "#3f5360", c2: "#26343e", c3: "#6a8494" } : { c1: "#7c7f88", c2: "#545861", c3: "#a7abb4" };
      px(g, 0, 0, 16, 16, brick.c1);
      for (let row = 0; row < 4; row++) {
        const y = row * 4;
        px(g, 0, y, 16, 1, brick.c2);
        const off = row % 2 ? 0 : 4;
        for (let x = off; x < 16; x += 8) px(g, x, y, 1, 4, brick.c2);
        for (let x = 0; x < 16; x += 8) {
          px(g, (x + off + 1) % 16, y + 1, 6, 1, alpha(brick.c3, 0.5));
        }
      }
      for (let i = 0; i < 5; i++) px(g, rng() * 15, rng() * 15, 1, 1, rng() > 0.5 ? brick.c3 : brick.c2);
      if (id === T.DUNGEON_BRICK) {
        px(g, 3, 6, 1, 1, "#b8e8f0"); px(g, 4, 7, 1, 1, "#b8e8f0"); px(g, 5, 8, 1, 1, "#b8e8f0");
        px(g, 11, 2, 1, 1, "#8fb8c8"); px(g, 10, 3, 2, 1, "#8fb8c8");
      }
      edgeFinish(g, brick, mask);
      break;
    }
    case T.GLASS: {
      px(g, 0, 0, 16, 16, alpha(t.c1, 0.30));
      px(g, 0, 0, 16, 1, alpha(t.c3, 0.85));
      px(g, 0, 0, 1, 16, alpha(t.c3, 0.7));
      px(g, 2, 2, 6, 1, alpha(WHITE, 0.6));
      px(g, 2, 2, 1, 5, alpha(WHITE, 0.5));
      px(g, 9, 10, 3, 1, alpha(WHITE, 0.4));
      if (openS) px(g, 0, 15, 16, 1, alpha(t.c2, 0.8));
      break;
    }
    case T.HELLSTONE: {
      px(g, 0, 0, 16, 16, "#4e241c");
      rockBody(g, rng, "#5f2a20", "#7e3a2a", "#3a160f", 2);
      for (let i = 0; i < 4; i++) {
        let x = 2 + Math.floor(rng() * 11), y = 2 + Math.floor(rng() * 10);
        for (let k = 0; k < 4; k++) {
          px(g, x, y, 1, 1, t.c3);
          if (k === 1) px(g, x + 1, y, 1, 1, "#ffd06a");
          x += rng() > 0.6 ? 1 : 0; y++;
        }
      }
      edgeFinish(g, t, mask);
      break;
    }
    case T.OBSIDIAN: {
      px(g, 0, 0, 16, 16, t.c1);
      for (let i = 0; i < 6; i++) {
        const x = Math.floor(rng() * 11), y = Math.floor(rng() * 11);
        px(g, x, y, 3, 3, i % 2 ? t.c2 : shade(t.c1, 10));
        px(g, x, y, 2, 1, alpha(t.c3, 0.6));
      }
      edgeFinish(g, t, mask);
      break;
    }
    case T.TALLGRASS: case T.ASH_BLADE: {
      for (let i = 0; i < 5; i++) {
        const x = 1 + i * 3, h = 4 + Math.floor(rng() * 5) * 2;
        px(g, x, 16 - h, 2, h, i % 3 === 0 ? t.c3 : i % 2 ? t.c1 : t.c2);
        if (i % 3 === 0) { px(g, x - 2, 16 - h + 2, 2, 2, t.c3); px(g, x + 2, 16 - h + 4, 2, 2, t.c2); }
      }
      if (variant % 2) { px(g, 6, 2, 2, 4, t.c3); px(g, 8, 4, 2, 2, t.c2); }
      break;
    }
    case T.FLOWER: {
      const stem = t.c2;
      px(g, 7, 8, 1, 8, stem); px(g, 8, 9, 1, 7, shade(stem, 14));
      px(g, 5, 11, 2, 1, "#5a9a4a"); px(g, 3, 10, 2, 1, "#5a9a4a");
      px(g, 9, 13, 2, 1, "#4c8a3a");
      px(g, 7, 4, 5, 5, t.c1); px(g, 6, 5, 7, 3, t.c1); px(g, 8, 3, 3, 2, t.c3);
      px(g, 8, 6, 2, 2, t.c2); px(g, 8, 6, 1, 1, "#ffe89a");
      px(g, 12, 6, 1, 1, t.c3);
      px(g, 3, 5, 1, 2, t.c2); px(g, 2, 6, 2, 1, t.c1);
      break;
    }
    case T.MUSHROOM: {
      px(g, 7, 10, 1, 5, "#d8cebe"); px(g, 6, 9, 3, 2, "#c8bca8");
      px(g, 2, 7, 10, 3, t.c1); px(g, 3, 5, 8, 2, t.c1); px(g, 4, 4, 6, 1, t.c1);
      px(g, 4, 6, 2, 1, t.c3); px(g, 8, 5, 1, 1, t.c3); px(g, 10, 8, 1, 1, t.c3);
      px(g, 5, 9, 4, 1, t.c2);
      px(g, 11, 11, 3, 2, t.c2); px(g, 11, 13, 1, 2, "#c8bca8");
      break;
    }
    case T.VINE: {
      for (const [vx, len] of [[3, 16], [8, 13], [12, 9]]) {
        px(g, vx, 0, 1, len, t.c2);
        px(g, vx + 1, 1, 1, Math.max(1, len - 3), t.c1);
        for (let y = 2; y < len; y += 4) {
          px(g, vx - 1, y, 1, 2, t.c1); px(g, vx + 2, y + 1, 1, 2, t.c3);
        }
      }
      break;
    }
    case T.TORCH: {
      px(g, 6, 7, 4, 9, "#3a2a18");
      px(g, 7, 8, 2, 8, "#8a6234");
      px(g, 7, 8, 1, 8, "#c89658");
      px(g, 5, 5, 6, 3, "#5a4a30");
      px(g, 6, 6, 4, 1, "#e0b070");
      px(g, 5, 2, 6, 5, "#ff8a2a");
      px(g, 6, 1, 4, 5, "#ffb347");
      px(g, 7, 0, 2, 4, "#ffe89a");
      px(g, 7, 1, 1, 2, "#ffffff");
      px(g, 4, 3, 1, 2, "#ff8a2a"); px(g, 11, 3, 1, 2, "#ff6a1a");
      break;
    }
    case T.LANTERN: {
      px(g, 7, 0, 2, 3, "#5a4a30");
      px(g, 5, 3, 6, 2, "#8a7050");
      px(g, 4, 5, 9, 8, "#3a3024");
      px(g, 5, 6, 7, 6, "#ffd06a");
      px(g, 6, 7, 5, 4, "#fff0a6");
      px(g, 7, 8, 3, 2, "#ffffff");
      px(g, 4, 13, 9, 2, "#5a4a30");
      px(g, 6, 15, 5, 1, "#8a7050");
      break;
    }
    case T.WORKBENCH: {
      px(g, 1, 7, 14, 3, t.c1);
      px(g, 1, 7, 14, 1, t.c3);
      px(g, 1, 10, 14, 1, t.c2);
      px(g, 2, 11, 2, 5, t.c2); px(g, 12, 11, 2, 5, t.c2);
      px(g, 4, 12, 8, 1, t.c2);
      px(g, 3, 4, 5, 2, "#b8b0a0"); px(g, 4, 3, 3, 1, "#8a8070");
      px(g, 9, 5, 4, 1, "#8a8070"); px(g, 10, 4, 2, 1, t.c2);
      px(g, 2, 8, 12, 1, alpha("#fff0c0", 0.25));
      break;
    }
    case T.TABLE: {
      px(g, 0, 6, 16, 3, t.c1); px(g, 0, 6, 16, 1, t.c3); px(g, 0, 9, 16, 1, t.c2);
      px(g, 2, 10, 2, 6, t.c2); px(g, 12, 10, 2, 6, t.c2);
      px(g, 6, 4, 3, 2, "#c8b898"); px(g, 6, 3, 3, 1, "#f0e0c0");
      break;
    }
    case T.CHAIR: {
      px(g, 3, 2, 3, 9, t.c1); px(g, 3, 2, 3, 1, t.c3); px(g, 4, 4, 1, 6, t.c2);
      px(g, 3, 8, 9, 2, t.c1); px(g, 3, 8, 9, 1, t.c3);
      px(g, 4, 10, 1, 6, t.c2); px(g, 10, 10, 1, 6, t.c2);
      px(g, 11, 2, 2, 8, t.c2);
      break;
    }
    case T.CHEST: {
      px(g, 2, 6, 12, 9, t.c1);
      px(g, 2, 6, 12, 4, t.c3);
      px(g, 2, 6, 12, 1, shade(t.c3, 24));
      px(g, 2, 9, 12, 1, t.c2);
      px(g, 3, 11, 10, 1, alpha(t.c2, 0.7));
      px(g, 7, 8, 2, 4, "#5a4a20");
      px(g, 7, 9, 2, 1, "#ffe08a");
      px(g, 3, 5, 1, 1, t.c3); px(g, 12, 5, 1, 1, t.c3);
      break;
    }
    case T.PLATFORM: {
      px(g, 0, 4, 16, 3, t.c1); px(g, 0, 4, 16, 1, t.c3); px(g, 0, 7, 16, 1, t.c2);
      for (let x = 2; x < 16; x += 5) px(g, x, 5, 1, 2, t.c2);
      px(g, 2, 8, 1, 3, t.c2); px(g, 13, 8, 1, 3, t.c2);
      break;
    }
    case T.FURNACE: {
      px(g, 0, 1, 16, 15, t.c2);
      px(g, 0, 1, 16, 2, t.c3);
      px(g, 1, 4, 14, 11, t.c1);
      px(g, 2, 4, 12, 1, alpha("#d8d0c0", 0.3));
      px(g, 4, 6, 8, 7, "#2a2420");
      px(g, 5, 9, 6, 4, "#ff8a2a");
      px(g, 6, 10, 4, 3, "#ffd06a");
      px(g, 7, 11, 2, 2, "#fff6c0");
      px(g, 2, 13, 2, 2, t.c2); px(g, 12, 13, 2, 2, t.c2);
      px(g, 7, 0, 2, 2, "#4a4a4a");
      break;
    }
    case T.ANVIL: {
      px(g, 4, 4, 8, 3, t.c1); px(g, 2, 4, 12, 2, t.c1);
      px(g, 3, 4, 10, 1, t.c3);
      px(g, 5, 7, 6, 2, t.c2); px(g, 4, 9, 8, 2, t.c2);
      px(g, 3, 11, 10, 4, t.c2); px(g, 3, 11, 10, 1, t.c1);
      px(g, 1, 5, 2, 1, t.c3);
      break;
    }
    case T.BED: {
      px(g, 0, 5, 16, 8, t.c1);
      px(g, 0, 5, 16, 4, t.c3);
      px(g, 1, 5, 5, 3, "#f4ecdc");
      px(g, 1, 5, 4, 1, WHITE);
      px(g, 7, 6, 8, 2, t.c2);
      px(g, 0, 12, 2, 4, t.c2); px(g, 14, 12, 2, 4, t.c2);
      px(g, 0, 5, 1, 8, t.c2);
      break;
    }
    case T.LIFE_CRYSTAL: {
      px(g, 6, 5, 4, 10, t.c1);
      px(g, 7, 3, 2, 4, t.c3);
      px(g, 3, 8, 3, 7, t.c2);
      px(g, 10, 7, 3, 8, t.c2);
      px(g, 7, 7, 1, 5, WHITE);
      px(g, 4, 9, 1, 3, t.c3);
      px(g, 11, 8, 1, 2, t.c1);
      px(g, 8, 2, 1, 2, t.c3);
      break;
    }
    case T.BONE: {
      px(g, 2, 11, 9, 2, BONE.c1); px(g, 11, 10, 3, 4, BONE.c1);
      px(g, 2, 9, 2, 2, BONE.c3); px(g, 2, 12, 2, 2, BONE.c3);
      px(g, 5, 7, 3, 2, BONE.c2); px(g, 9, 4, 3, 3, BONE.c1);
      px(g, 10, 5, 1, 1, "#3a3028"); px(g, 12, 5, 1, 1, "#3a3028");
      px(g, 4, 13, 7, 1, alpha(BONE.c2, 0.6));
      break;
    }
    case T.POT: {
      px(g, 3, 5, 10, 9, t.c1);
      px(g, 2, 12, 12, 3, t.c2);
      px(g, 4, 3, 8, 3, t.c2);
      px(g, 5, 4, 6, 1, t.c3);
      px(g, 4, 8, 2, 4, t.c3);
      px(g, 9, 7, 1, 5, alpha(t.c2, 0.75));
      px(g, 6, 13, 4, 1, "#2a1a10");
      break;
    }
    case T.SPIKE: {
      for (let i = 0; i < 4; i++) {
        const x = i * 4 + 1;
        px(g, x, 10, 2, 5, t.c2);
        px(g, x, 5, 2, 6, t.c1);
        px(g, x, 5, 1, 3, t.c3);
        px(g, x + 1, 6, 1, 2, WHITE);
      }
      px(g, 0, 14, 16, 2, "#4a4e56");
      px(g, 0, 14, 16, 1, "#8a8e96");
      break;
    }
    case T.BEDROCK: {
      px(g, 0, 0, 16, 16, t.c1);
      for (let i = 0; i < 9; i++) {
        const x = Math.floor(rng() * 12), y = Math.floor(rng() * 12);
        px(g, x, y, 2 + Math.floor(rng() * 3), 2 + Math.floor(rng() * 2), i % 2 ? t.c2 : t.c3);
      }
      px(g, 0, 0, 16, 1, "#141218");
      break;
    }
    default: {
      px(g, 0, 0, 16, 16, t.c1);
      for (let i = 0; i < 12; i++) px(g, rng() * 15, rng() * 15, 1, 1, i % 2 ? t.c2 : t.c3);
      edgeFinish(g, t, mask);
    }
  }
  return c;
}

for (let id = 0; id < TILES.length; id++) {
  const t = TILES[id];
  if (!t) continue;
  for (let mask = 0; mask < 16; mask++) {
    for (let v = 0; v < PER_MASK; v++) {
      const frame = makeTileArt(t, mask, v);
      actx.drawImage(frame, (mask + v * 16) * TS, id * TS);
    }
  }
}
export const tileset = atlas;

/* ================= wall atlas ================= */
const W_DUNGEON = 5;
const wallAtlas = cv(TS * 8, TS);
{
  const g = ctx2d(wallAtlas);
  for (let id = 1; id < WALLS.length; id++) {
    const w = WALLS[id];
    const ox = id * TS;
    const rng = mulberry32(id * 977 + 11);
    const p = (x, y, ww = 1, hh = 1, col = w.c1) => {
      g.fillStyle = col;
      g.fillRect(ox + x, y, ww, hh);
    };
    p(0, 0, 16, 16, w.c1);
    if (id === 1 || id === 6) {
      /* flat cave wall with a little 1px grit, never a repeating grid */
      for (let i = 0; i < 7; i++) p((rng() * 15) | 0, (rng() * 15) | 0, 1, 1, alpha(w.c2, 0.35));
    } else if (id === 2 || id === 4) {
      for (let row = 0; row < 4; row++) {
        const y = row * 4;
        p(0, y, 16, 1, alpha(w.c2, 0.8));
        p(0, y + 1, 16, 1, alpha("#ffffff", 0.08));
        for (let x = row % 2 ? 4 : 0; x < 16; x += 8) p(x, y + 1, 1, 3, alpha(w.c2, 0.55));
      }
      p(0, 15, 16, 1, alpha(w.c2, 0.8));
    } else if (id === 3) {
      for (const y of [0, 4, 8, 12]) {
        p(0, y, 16, 1, alpha(w.c2, 0.8));
        p(0, y + 1, 16, 1, alpha("#ffffff", 0.08));
      }
      p(6, 0, 1, 16, alpha(w.c2, 0.4));
      p(12, 0, 1, 16, alpha(w.c2, 0.3));
    } else if (id === W_DUNGEON) {
      for (const y of [0, 8]) p(0, y, 16, 1, alpha(w.c2, 0.8));
      for (let row = 0; row < 2; row++) {
        for (let x = 0; x < 16; x += 8) p(x + (row ? 4 : 0), row * 8, 1, 8, alpha(w.c2, 0.6));
      }
      for (let i = 0; i < 5; i++) p((rng() * 15) | 0, (rng() * 15) | 0, 1, 1, alpha("#7fd4e4", 0.3));
    }
  }
}
export const wallset = wallAtlas;

/* ================= doors ================= */
const doorCanvas = (open, top) => {
  const c = cv(16, 16), g = ctx2d(c);
  if (open) {
    px(g, 0, 0, 2, 16, "#4a3218");
    px(g, 1, 0, 1, 16, "#7a5630");
    px(g, 2, 0, 14, 16, "rgba(18,20,28,.45)");
    return c;
  }
  px(g, 0, 0, 16, 16, OUTLINE);
  px(g, 1, 0, 14, 16, "#8a5a30");
  for (let x = 2; x < 14; x += 4) px(g, x, 1, 1, 14, "#6a4220");
  px(g, 2, 2, 5, 4, "#b98450"); px(g, 2, 2, 5, 1, "#d8a870");
  if (top) {
    px(g, 8, 2, 6, 4, "#a06a3c"); px(g, 8, 2, 6, 1, "#d8a870");
    px(g, 3, 8, 10, 1, "#5a3a1a");
  } else {
    px(g, 3, 8, 10, 5, "#9a6638"); px(g, 3, 8, 10, 1, "#c08a58");
    px(g, 11, 4, 2, 2, "#ffd06a"); px(g, 11, 4, 1, 1, "#fff6c0");
    px(g, 3, 13, 10, 1, "#5a3a1a");
  }
  return c;
};
const doorClosedTop = doorCanvas(false, true);
const doorClosedBot = doorCanvas(false, false);
const doorOpenTop = doorCanvas(true, true);
const doorOpenBot = doorCanvas(true, false);

export function drawTile(g, x, y, id, mask = 0, size = 32, variant = 0) {
  if (!id) return;
  const v = (variant | 0) & 3;
  const sx = ((mask & 15) + v * 16) * TS;
  const sy = id * TS;
  g.drawImage(atlas, sx, sy, TS, TS, x, y, size, size);
}

/* Tall or out-of-cell objects are drawn after the tile grid. */
export function drawObject(g, x, y, id, world, size = 32, time = 0) {
  if (id === T.DOOR) {
    const topExists = world && world.get(x, y - 1) === T.DOOR;
    const bottomExists = world && world.get(x, y + 1) === T.DOOR;
    const isTop = !topExists && bottomExists;
    const door = world && world.openDoors && world.openDoors.has(x + "," + (isTop ? y + 1 : y));
    const c = door ? (isTop ? doorOpenTop : doorOpenBot) : (isTop ? doorClosedTop : doorClosedBot);
    g.drawImage(c, 0, 0, 16, 16, x, y, size, size);
  }
}

/* Glow shapes, drawn additively. */
export function glow(g, x, y, r, color, a = 0.5) {
  if (r <= 0) return;
  const grd = g.createRadialGradient(x, y, 0, x, y, r);
  grd.addColorStop(0, alpha(color, a));
  grd.addColorStop(0.45, alpha(color, a * 0.45));
  grd.addColorStop(1, alpha(color, 0));
  g.fillStyle = grd;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}

/* ================= item icons ================= */
const iconCache = new Map();
export const iconURLs = new Map();

function iconBorder(g) {
  g.fillStyle = "rgba(10,8,14,.28)";
  g.fillRect(2, 27, 28, 3);
  g.strokeStyle = "rgba(10,8,14,.55)";
  g.lineWidth = 1;
  g.strokeRect(1.5, 1.5, 29, 29);
}
function iconTile(g, tile) {
  if (!tile) return false;
  drawTile(g, 4, 4, tile, 0, 24, 1);
  g.strokeStyle = "rgba(10,8,14,.55)";
  g.strokeRect(3.5, 3.5, 25, 25);
  return true;
}
function iconWall(g, wall) {
  const w = WALLS[wall];
  if (!w) return false;
  const sx = (wall % 8) * TS;
  g.drawImage(wallset, sx, 0, TS, TS, 5, 5, 22, 22);
  g.strokeStyle = "rgba(10,8,14,.55)";
  g.strokeRect(4.5, 4.5, 23, 23);
  return true;
}

function iconBase(id, border = true) {
  const c = cv(32, 32), g = ctx2d(c);
  const it = ITEMS[id];
  if (!it) return c;
  const c1 = it.c1, c2 = it.c2, c3 = it.c3;
  const L = (x, y, w, h, col) => px(g, x, y, w, h, col);
  const ol = (x, y, w, h) => { g.fillStyle = "rgba(12,9,14,.75)"; g.fillRect(x, y, w, h); };

  if (border) iconBorder(g);

  if (it.kind === "block") {
    if (!iconTile(g, it.place)) {
      ol(5, 6, 22, 20); L(6, 12, 20, 13, c1); L(6, 7, 20, 5, c3); L(6, 20, 20, 5, c2);
      for (let i = 0; i < 6; i++) L(8 + i * 3, 14 + (i % 3) * 3, 2, 1, i % 2 ? c2 : c3);
    }
    return c;
  }
  if (it.kind === "wall") { iconWall(g, it.wall); return c; }
  if (it.kind === "furniture") {
    if (it.place === T.BED) {
      ol(4, 9, 24, 15);
      L(5, 10, 22, 6, c1); L(5, 10, 22, 3, c3); L(6, 11, 7, 3, "#f4ecdc");
      L(5, 20, 22, 2, c2); L(7, 25, 3, 3, c2); L(22, 25, 3, 3, c2);
    } else if (it.place === T.TORCH) {
      ol(13, 12, 6, 18); L(14, 13, 4, 16, c2); L(15, 10, 3, 5, c1);
      L(12, 5, 8, 7, "#ff8a2a"); L(13, 4, 6, 6, c1); L(15, 2, 3, 5, c3); L(15, 3, 1, 2, WHITE);
    } else if (it.place === T.LANTERN) {
      ol(9, 7, 14, 18); L(11, 9, 10, 13, c2); L(12, 10, 8, 11, c3);
      L(14, 12, 4, 6, c1); L(15, 6, 2, 4, c2); L(13, 24, 6, 2, c2);
    } else {
      iconTile(g, it.place);
    }
    return c;
  }

  switch (it.kind) {
    case "sword": {
      g.save(); g.translate(16, 18); g.rotate(-0.72);
      ol(-4, -18, 8, 24); L(-3, -18, 6, 22, c1); L(-2, -18, 2, 19, c3); L(-3, -18, 6, 3, c3);
      L(-7, 4, 14, 4, c2); L(-7, 4, 14, 1, shade(c2, 20));
      L(-2, 8, 4, 8, "#4a3320"); L(-1, 8, 1, 6, "#8a6a40"); L(-3, 16, 6, 3, c2);
      g.restore(); if (it.glow) glow(g, 14, 12, 14, c3, 0.35); break;
    }
    case "pick": case "axe": case "hammer": {
      g.save(); g.translate(15, 18); g.rotate(-0.6);
      ol(-3, -2, 6, 16); L(-2, -2, 4, 15, c2); L(-1, -2, 1, 12, c3);
      if (it.kind === "pick") {
        ol(-11, -9, 22, 6); L(-11, -8, 22, 4, c1); L(-10, -8, 18, 1, c3);
        L(-13, -6, 4, 3, c1); L(9, -6, 4, 3, c1);
      } else if (it.kind === "axe") {
        ol(-10, -11, 12, 9); L(-9, -10, 10, 7, c1); L(-9, -10, 3, 7, c3); L(1, -8, 5, 4, c2);
      } else {
        ol(-11, -9, 22, 8); L(-10, -8, 20, 6, c1); L(-10, -8, 20, 2, c3); L(-2, -13, 5, 6, c2);
      }
      g.restore(); break;
    }
    case "bow": {
      g.strokeStyle = "rgba(12,9,14,.8)"; g.lineWidth = 5;
      g.beginPath(); g.arc(20, 16, 12, 1.30, 4.95); g.stroke();
      g.strokeStyle = c2; g.lineWidth = 3;
      g.beginPath(); g.arc(20, 16, 12, 1.32, 4.93); g.stroke();
      g.strokeStyle = c1; g.lineWidth = 1;
      g.beginPath(); g.arc(20, 16, 12, 1.35, 4.90); g.stroke();
      g.strokeStyle = c3; g.lineWidth = 1;
      g.beginPath(); g.moveTo(18, 5); g.lineTo(18, 27); g.stroke();
      L(6, 15, 13, 2, c2); L(6, 14, 3, 4, c3); L(3, 15, 3, 2, "#8a8e96");
      break;
    }
    case "staff": {
      g.save(); g.translate(16, 18); g.rotate(-0.5);
      ol(-3, -5, 6, 20); L(-2, -5, 4, 19, c2); L(-1, -4, 1, 16, c3);
      g.restore();
      ol(4, 4, 14, 14); pell(g, 11, 11, 6, 6, c2); pell(g, 11, 11, 5, 5, c1); pell(g, 10, 10, 2, 2, c3);
      if (it.glow) glow(g, 11, 11, 15, c3, 0.5);
      break;
    }
    case "potion": {
      ol(10, 9, 12, 19); L(11, 3, 10, 5, c2); L(12, 2, 8, 3, c3);
      L(11, 10, 10, 16, c1); L(12, 12, 3, 10, c3); L(12, 10, 8, 2, alpha(WHITE, 0.4));
      break;
    }
    case "permanent": {
      ol(5, 7, 22, 21); g.fillStyle = c2; g.beginPath(); g.moveTo(16, 3); g.lineTo(27, 13); g.lineTo(21, 29); g.lineTo(11, 29); g.lineTo(5, 13); g.closePath(); g.fill();
      g.fillStyle = c1; g.beginPath(); g.moveTo(16, 5); g.lineTo(24, 13); g.lineTo(19, 26); g.lineTo(12, 26); g.lineTo(8, 13); g.closePath(); g.fill();
      L(14, 8, 4, 5, c3); L(13, 13, 2, 6, c3);
      glow(g, 16, 14, 15, c1, 0.3);
      break;
    }
    case "ammo": {
      for (let i = 0; i < 2; i++) {
        const y = 10 + i * 8;
        L(4, y, 18, 2, c2); L(4, y, 6, 1, c3);
        L(21, y - 2, 5, 5, c3); L(22, y - 1, 3, 3, "#e8f0f6");
        L(4, y - 2, 4, 2, c1); L(4, y + 2, 4, 2, c1);
      }
      if (it.fire) glow(g, 25, 16, 10, "#ff9a3c", 0.4);
      break;
    }
    case "armor": {
      if (it.slot === "head") {
        ol(5, 7, 22, 17); g.fillStyle = c1; g.beginPath(); g.arc(16, 16, 10, Math.PI, 0); g.fill();
        L(6, 15, 20, 5, c2); L(8, 9, 5, 3, c3); L(7, 19, 4, 7, c2); L(21, 19, 4, 7, c2); L(13, 10, 6, 2, c3);
      } else if (it.slot === "chest") {
        ol(4, 7, 24, 22); g.fillStyle = c1; g.beginPath(); g.moveTo(8, 7); g.lineTo(24, 7); g.lineTo(28, 15); g.lineTo(24, 28); g.lineTo(8, 28); g.lineTo(4, 15); g.closePath(); g.fill();
        L(8, 7, 16, 4, c2); L(14, 10, 4, 15, c3); L(9, 13, 2, 8, alpha(WHITE, 0.25)); L(21, 13, 2, 8, c2);
      } else {
        ol(9, 4, 14, 24); g.fillStyle = c1; g.beginPath(); g.moveTo(9, 4); g.lineTo(23, 4); g.lineTo(23, 27); g.lineTo(16, 22); g.lineTo(9, 27); g.closePath(); g.fill();
        L(9, 4, 14, 3, c3); L(11, 12, 10, 2, c2); L(10, 20, 5, 2, c2);
      }
      break;
    }
    case "accessory": {
      if (it.id === "swift_boots") {
        ol(5, 16, 22, 11); L(6, 17, 8, 7, c1); L(14, 17, 8, 7, c1); L(6, 24, 13, 2, c2); L(20, 18, 6, 6, c1);
        L(7, 18, 5, 1, c3); L(15, 18, 5, 1, c3);
      } else if (it.id === "cloud_charm") {
        ol(3, 10, 26, 18); pell(g, 12, 16, 8, 5, c2); pell(g, 21, 20, 6, 4, c2);
        pell(g, 11, 15, 7, 4, c1); pell(g, 20, 19, 5, 3, c1); L(8, 13, 5, 2, c3);
        L(15, 26, 2, 4, c2);
      } else {
        ol(6, 4, 20, 24); g.strokeStyle = c1; g.lineWidth = 5;
        g.beginPath(); g.arc(16, 16, 9, 0, 7); g.stroke();
        g.strokeStyle = c2; g.lineWidth = 2; g.beginPath(); g.arc(16, 16, 9, 0, 7); g.stroke();
        g.fillStyle = c3; g.beginPath(); g.moveTo(16, 7); g.lineTo(21, 14); g.lineTo(16, 21); g.lineTo(11, 14); g.closePath(); g.fill();
        L(15, 9, 2, 6, WHITE);
      }
      if (it.glow) glow(g, 16, 16, 14, c3, 0.35);
      break;
    }
    case "summon": {
      ol(5, 5, 22, 22);
      if (it.boss === "gloop") {
        pell(g, 16, 18, 10, 8, c2); pell(g, 16, 17, 8, 6, c1);
        L(9, 7, 3, 5, "#ffd06a"); L(14, 4, 3, 8, "#ffd06a"); L(20, 7, 3, 5, "#ffd06a");
        L(15, 5, 1, 3, "#ff6a8a");
      } else if (it.boss === "gaze") {
        pell(g, 16, 17, 11, 8, c2); pell(g, 16, 17, 9, 6, "#f0e8ff"); pell(g, 16, 17, 4, 4, c1);
        pell(g, 16, 17, 2, 2, "#221a3a"); L(14, 13, 2, 2, WHITE);
        L(6, 9, 1, 4, c3); L(25, 9, 1, 4, c3);
      } else if (it.boss === "coil") {
        for (let i = 0; i < 4; i++) { pell(g, 11 + i * 3, 22 - i * 4, 4, 3, i % 2 ? c1 : c2); L(10 + i * 3, 20 - i * 4, 2, 1, c3); }
        L(13, 6, 7, 6, c1); L(15, 7, 2, 2, "#ff9a4a"); L(18, 7, 2, 2, "#ff9a4a");
      } else if (it.boss === "emberking") {
        L(7, 18, 18, 4, c2); L(8, 17, 16, 2, c1);
        for (let i = 0; i < 4; i++) { L(8 + i * 5, 12 - (i % 2) * 3, 3, 8, i % 2 ? c3 : c1); L(9 + i * 5, 9 - (i % 2) * 3, 1, 4, "#fff0a6"); }
        L(12, 21, 8, 3, c3); glow(g, 16, 14, 14, c1, 0.4);
      } else if (it.boss === "firstroot") {
        L(14, 8, 4, 18, c2); L(15, 9, 2, 16, c1);
        pell(g, 16, 12, 8, 6, c2); pell(g, 16, 12, 6, 4, c3); pell(g, 16, 12, 2, 2, "#fff8e0");
        L(5, 20, 22, 2, c1); L(7, 22, 3, 4, c1); L(22, 22, 3, 4, c1); glow(g, 16, 12, 13, c3, 0.35);
      } else {
        ol(8, 4, 16, 24); L(9, 6, 14, 20, c2); L(11, 8, 10, 16, c1);
        L(15, 8, 2, 16, c3); L(12, 14, 8, 2, c3); L(15, 4, 2, 4, "#ff8a3c");
        glow(g, 16, 16, 12, c1, 0.3);
      }
      break;
    }
    case "quest": {
      if (it.id === "hollow_eye") {
        pell(g, 16, 16, 11, 8, c2); pell(g, 16, 16, 9, 6, c1); pell(g, 16, 16, 4, 4, "#2a2040");
        L(13, 13, 2, 2, WHITE); L(5, 12, 2, 1, c3); L(24, 19, 2, 1, c3);
      } else if (it.id === "bone_marker") {
        L(7, 17, 18, 4, c1); L(5, 14, 4, 4, c3); L(5, 21, 4, 4, c3); L(23, 14, 4, 4, c3); L(23, 21, 4, 4, c3);
        L(14, 6, 4, 10, c2); L(15, 7, 2, 7, c3);
      } else {
        pell(g, 16, 17, 10, 8, c2); pell(g, 16, 16, 8, 6, c1); pell(g, 13, 13, 3, 2, c3);
        glow(g, 16, 16, 13, c1, 0.35);
      }
      if (id === "bone_marker") break;
      break;
    }
    default: {
      if (it.id.includes("ore")) {
        ol(4, 7, 24, 20); L(5, 15, 22, 11, c2); L(7, 10, 6, 7, c1); L(14, 8, 7, 6, c1); L(21, 13, 5, 7, c1);
        L(8, 11, 3, 2, c3); L(15, 9, 2, 2, c3); L(22, 14, 2, 2, c3);
      } else if (it.id.includes("bar")) {
        ol(4, 14, 24, 12); L(5, 16, 20, 6, c1); L(5, 15, 22, 3, c3); L(6, 21, 20, 2, c2);
        L(7, 16, 8, 1, alpha(WHITE, 0.5));
      } else if (it.id === "coin_pouch") {
        ol(7, 8, 18, 19); pell(g, 16, 21, 9, 7, c1); L(12, 8, 8, 5, c2); L(13, 7, 6, 2, c3);
        L(14, 18, 4, 5, c3); L(15, 19, 2, 3, c2);
      } else if (it.id === "cloth" || it.id === "silk" || it.id === "fiber") {
        ol(4, 5, 24, 22); pell(g, 16, 16, 10, 8, c1); L(6, 10, 20, 12, c1);
        g.strokeStyle = c2; g.lineWidth = 1;
        for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(8 + i * 4, 7); g.lineTo(6 + i * 4, 25); g.stroke(); }
        L(9, 9, 14, 1, c3);
      } else if (it.id === "lens") {
        pell(g, 16, 16, 12, 8, c2); pell(g, 16, 16, 10, 6, c1); pell(g, 15, 15, 4, 3, c3);
        L(13, 13, 3, 2, WHITE); L(3, 12, 2, 1, c3); L(27, 20, 2, 1, c3);
      } else if (it.id === "bone") {
        L(6, 15, 18, 5, c1); L(4, 12, 5, 5, c3); L(4, 18, 5, 5, c3); L(23, 12, 5, 5, c3); L(23, 18, 5, 5, c3);
        L(9, 16, 12, 1, c2);
      } else if (it.id === "blight_shard") {
        g.fillStyle = c2; g.beginPath(); g.moveTo(16, 3); g.lineTo(27, 14); g.lineTo(20, 29); g.lineTo(10, 24); g.lineTo(5, 12); g.closePath(); g.fill();
        g.fillStyle = c1; g.beginPath(); g.moveTo(16, 6); g.lineTo(23, 14); g.lineTo(18, 25); g.lineTo(11, 16); g.closePath(); g.fill();
        L(14, 9, 3, 4, c3); L(15, 14, 2, 4, c3);
      } else if (it.id === "soul_ember" || it.id === "slime_core" || it.id.includes("core")) {
        pell(g, 16, 18, 10, 8, c2); pell(g, 16, 17, 8, 6, c1); pell(g, 13, 14, 3, 2, c3);
        L(15, 10, 1, 4, alpha(c3, 0.7));
        glow(g, 16, 16, 14, c1, 0.4);
      } else if (it.id === "glow_mushroom") {
        L(13, 16, 6, 11, "#d8cebe"); L(12, 15, 8, 3, "#c8bca8");
        L(6, 9, 20, 6, c1); L(8, 6, 16, 4, c1); L(10, 11, 12, 3, c2);
        L(10, 8, 3, 2, c3); L(18, 7, 2, 2, c3); glow(g, 16, 10, 13, c1, 0.27);
      } else if (it.id === "ash" || it.id === "clay" || it.id === "sandstone") {
        ol(4, 8, 24, 19); L(5, 16, 22, 10, c2); L(7, 11, 7, 7, c1); L(15, 9, 8, 7, c1); L(8, 18, 5, 3, c3);
      } else if (it.id === "gel") {
        pell(g, 16, 20, 12, 9, c2); pell(g, 16, 19, 10, 7, c1); pell(g, 12, 16, 3, 2, c3);
        L(11, 14, 2, 1, WHITE);
      } else {
        pell(g, 16, 18, 10, 8, c2); pell(g, 16, 17, 8, 6, c1); pell(g, 13, 14, 3, 2, c3);
      }
    }
  }
  return c;
}

export function itemIcon(id) {
  if (iconCache.has(id)) return iconCache.get(id);
  const plain = iconBase(id, false);
  iconCache.set(id, plain);
  const framed = cv(32, 32), fg = ctx2d(framed);
  fg.drawImage(plain, 0, 0);
  iconBorder(fg);
  try { iconURLs.set(id, framed.toDataURL("image/png")); } catch (e) {}
  return plain;
}

/* ================= characters ================= */
function shadow(g, rx, ry = 3) {
  g.fillStyle = "rgba(0,0,0,.28)";
  pell(g, 0, 1, rx, ry, "rgba(0,0,0,.28)");
}
function limb(g, x, y, w, h, col, edge = OUTLINE) {
  px(g, x - 1, y - 1, w + 2, h + 2, edge);
  px(g, x, y, w, h, col);
}
function armorGlint(g, x, y, w, col) {
  px(g, x, y, w, 1, alpha(col, 0.55));
}

export function drawPlayer(g, p, time = 0) {
  const facing = p.facing || 1;
  const walk = p.moving ? Math.sin((p.walkTime || 0) * 12) : 0;
  const jump = p.onGround === false;
  g.save();
  g.translate(Math.round(p.x + p.w / 2), Math.round(p.y + p.h));
  if (facing < 0) g.scale(-1, 1);
  shadow(g, 9);

  const A = (x, y, w = 1, h = 1, col) => px(g, x * 2, y * 2, w * 2, h * 2, col);
  const F = (x, y, w = 1, h = 1, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const skin = p.skin || "#d8a878";
  const hair = p.hair || "#4a2e1a";
  const shirt = p.armorChest || p.shirt || "#4a7a8a";
  const pants = p.armorLegs || p.pants || "#3a4a5a";
  const arm = p.armorChest ? shade(shirt, 10) : shirt;
  const legShift = jump ? 0 : Math.round(walk);
  const armShift = jump ? -2 : Math.round(walk * 1.4);
  const bob = p.moving && p.onGround && Math.abs(walk) > 0.55 ? 1 : 0;
  const y0 = -bob - (jump ? 1 : 0);

  /* back arm */
  A(-4, -9 + y0, 1, 4, shade(arm, -22));
  A(-4, -5 + y0, 1, 1, shade(skin, -10));
  /* legs */
  A(-3 + legShift, -6 + y0, 2, 5, pants);
  A(1 - legShift, -6 + y0, 2, 5, pants);
  A(-3 + legShift, -1 + y0, 2, 1, "#2a2018");
  A(1 - legShift, -1 + y0, 2, 1, "#2a2018");
  if (p.armorLegs) {
    A(-3 + legShift, -6 + y0, 2, 1, shade(pants, 30));
    A(1 - legShift, -6 + y0, 2, 1, shade(pants, 30));
  }
  /* torso */
  A(-3, -11 + y0, 6, 5, shirt);
  A(-3, -11 + y0, 6, 1, shade(shirt, 24));
  A(-3, -7 + y0, 6, 1, shade(shirt, -22));
  A(-3, -7 + y0, 6, 1, "#46311e");
  A(-1, -7 + y0, 2, 1, "#e0b050");
  if (p.armorChest) {
    A(-4, -11 + y0, 1, 3, shade(shirt, 24));
    A(3, -11 + y0, 1, 3, shade(shirt, 24));
    A(-2, -10 + y0, 4, 1, shade(shirt, 38));
    A(-1, -9 + y0, 2, 2, shade(shirt, 20));
  }
  /* front arm */
  A(3, -10 + y0 + Math.min(0, armShift), 1, 4, arm);
  A(3, -6 + y0 + Math.min(0, armShift), 1, 1, skin);
  /* neck and head */
  A(-3, -16 + y0, 6, 6, "#1b1418");
  A(-2, -15 + y0, 4, 4, skin);
  A(-2, -15 + y0, 4, 1, shade(skin, 16));
  A(-1, -14 + y0, 1, 1, "#241f26");
  A(1, -14 + y0, 1, 1, "#241f26");
  A(0, -12 + y0, 1, 1, shade(skin, -30));
  /* 1px face and cloth detail on the 16px sprite grid */
  F(-2, -27 + y0, 1, 1, "#f4f0e8");
  F(2, -27 + y0, 1, 1, "#f4f0e8");
  F(0, -31 + y0, 1, 1, shade(hair, 26));
  F(-3, -22 + y0, 1, 1, shade(shirt, 22));
  F(0, -13 + y0, 1, 1, "#ffe08a");
  F(-4, -1 + y0, 1, 1, "#4a3a2a");
  F(2, -1 + y0, 1, 1, "#4a3a2a");
  /* hair */
  A(-3, -17 + y0, 6, 2, hair);
  A(-4, -16 + y0, 1, 3, hair);
  A(3, -16 + y0, 1, 2, hair);
  A(-2, -16 + y0, 2, 1, shade(hair, 22));
  A(-2, -15 + y0, 4, 1, shade(hair, -28));
  /* scarf */
  A(-3, -11 + y0, 6, 1, "#b64a48");
  A(-4, -11 + y0, 2, 1, "#df6d5c");
  /* helmet */
  if (p.armorHead) {
    const hc = p.armorHead;
    A(-4, -18 + y0, 8, 3, "#1b1418");
    A(-3, -18 + y0, 6, 3, hc);
    A(-3, -18 + y0, 6, 1, shade(hc, 34));
    A(-3, -16 + y0, 6, 1, shade(hc, -26));
  }
  if (p.accessoryGlow) glow(g, 0, -16, 18, p.accessoryGlow, 0.18);
  if (p.hurtFlash > 0) {
    g.globalCompositeOperation = "source-atop";
    A(-5, -18, 10, 18, "rgba(255,80,80,.5)");
    g.globalCompositeOperation = "source-over";
  }
  /* held item */
  const held = p.heldIcon;
  if (held) {
    g.save();
    g.translate(8, -15 + y0 * 2);
    g.rotate(p.attackAnim > 0 ? p.attackAngle : 0.65 + Math.sin(time * 2) * 0.03);
    g.imageSmoothingEnabled = false;
    g.drawImage(held, -6, -13, 12, 12);
    g.restore();
  }
  g.restore();
}

function drawPlayerDetailed(g, p, time = 0) {
  const facing = p.facing || 1;
  const walk = p.moving ? Math.sin((p.walkTime || 0) * 12) : 0;
  const jump = p.onGround === false;
  g.save();
  g.translate(Math.round(p.x + p.w / 2), Math.round(p.y + p.h));
  if (facing < 0) g.scale(-1, 1);
  shadow(g, 10);

  const skin = p.skin || "#d8a878";
  const hair = p.hair || "#4a2e1a";
  const shirt = p.armorChest || p.shirt || "#4a7a8a";
  const pants = p.armorLegs || p.pants || "#3a4a5a";
  const arm = p.armorChest ? shade(shirt, -10) : shirt;
  const bob = p.moving && p.onGround ? Math.abs(walk) * 1.2 : 0;
  const oy = Math.round(-bob - (jump ? 1 : 0));
  const sw = jump ? 2 : walk * 4;

  /* scarf tail */
  px(g, -8, -20 + oy, 4, 2, "#b64a48");
  px(g, -10 - Math.abs(walk), -19 + oy, 3, 1, "#d86a5a");
  /* back arm */
  limb(g, -9, -20 + oy + (jump ? -4 : -sw * 0.5), 3, 8, shade(arm, -14));
  px(g, -9, -13 + oy + (jump ? -4 : -sw * 0.5), 3, 2, shade(skin, -10));
  /* legs */
  limb(g, -5 + (jump ? -1 : sw * 0.4), -9 + oy, 4, 8, pants);
  limb(g, 1 - (jump ? -1 : sw * 0.4), -9 + oy, 4, 8, pants);
  px(g, -5 + (jump ? -1 : sw * 0.4), -3 + oy, 5, 2, "#2a2018");
  px(g, 1 - (jump ? -1 : sw * 0.4), -3 + oy, 5, 2, "#2a2018");
  if (p.armorLegs) {
    px(g, -5 + (jump ? -1 : sw * 0.4), -9 + oy, 4, 2, shade(pants, 26));
    px(g, 1 - (jump ? -1 : sw * 0.4), -9 + oy, 4, 2, shade(pants, 26));
    armorGlint(g, -5 + (jump ? -1 : sw * 0.4), -8 + oy, 3, shade(pants, 40));
  }
  /* belt */
  px(g, -6, -11 + oy, 12, 2, "#4a3420");
  px(g, -1, -11 + oy, 2, 2, "#e0b050");
  /* torso */
  limb(g, -6, -21 + oy, 12, 11, shirt);
  px(g, -6, -21 + oy, 12, 2, shade(shirt, 22));
  px(g, -6, -13 + oy, 12, 2, shade(shirt, -18));
  if (p.armorChest) {
    px(g, -7, -21 + oy, 3, 8, shade(shirt, 8));
    px(g, 4, -21 + oy, 3, 8, shade(shirt, 8));
    px(g, -7, -21 + oy, 3, 1, shade(shirt, 40));
    px(g, 4, -21 + oy, 3, 1, shade(shirt, 40));
    px(g, -2, -19 + oy, 4, 1, shade(shirt, 46));
    px(g, -1, -17 + oy, 2, 3, shade(shirt, 30));
  }
  /* front arm */
  const armY = -20 + oy - (jump ? 6 : Math.max(0, sw * 0.4));
  limb(g, 6, armY, 3, 8, arm);
  px(g, 6, armY + 7, 3, 2, skin);
  /* head */
  px(g, -6, -32 + oy, 12, 11, OUTLINE);
  px(g, -5, -31 + oy, 10, 9, skin);
  px(g, -5, -31 + oy, 10, 2, shade(skin, 14));
  px(g, -3, -23 + oy, 6, 1, shade(skin, -22));
  /* hair */
  px(g, -6, -33 + oy, 12, 4, hair);
  px(g, -6, -30 + oy, 2, 5, hair);
  px(g, 4, -30 + oy, 2, 5, hair);
  px(g, -4, -34 + oy, 7, 2, hair);
  px(g, 2, -35 + oy, 4, 2, hair);
  px(g, -3, -33 + oy, 4, 1, shade(hair, 20));
  /* face */
  px(g, 1, -28 + oy, 2, 2, "#20202a");
  px(g, 1, -28 + oy, 1, 1, WHITE);
  px(g, -4, -28 + oy, 2, 1, shade(skin, -22));
  px(g, 2, -24 + oy, 2, 1, "#7a4a38");
  /* helmet */
  if (p.armorHead) {
    const hc = p.armorHead;
    px(g, -7, -34 + oy, 14, 5, OUTLINE);
    px(g, -6, -34 + oy, 12, 5, hc);
    px(g, -7, -31 + oy, 3, 6, hc);
    px(g, 4, -31 + oy, 3, 6, hc);
    px(g, -6, -34 + oy, 12, 1, shade(hc, 34));
    px(g, -1, -36 + oy, 2, 4, shade(hc, 20));
    px(g, -4, -31 + oy, 8, 1, shade(hc, -18));
  }
  if (p.accessoryGlow) glow(g, 0, -17, 16, p.accessoryGlow, 0.16);
  if (p.hurtFlash > 0) {
    g.globalCompositeOperation = "source-atop";
    px(g, -14, -36, 28, 40, "rgba(255,80,80,.45)");
    g.globalCompositeOperation = "source-over";
  }
  /* held item */
  const held = p.heldIcon;
  if (held) {
    const ang = p.attackAnim > 0 ? p.attackAngle : 0.7;
    g.save();
    g.translate(8, -15 + oy);
    g.rotate(p.attackAnim > 0 ? ang : ang + Math.sin(time * 2) * 0.03);
    g.imageSmoothingEnabled = false;
    g.drawImage(held, -6, -14, 14, 14);
    g.restore();
  }
  g.restore();
}

export function drawNPC(g, npc, time) {
  const A = (x, y, w = 1, h = 1, col) => px(g, x * 2, y * 2, w * 2, h * 2, col);
  const F = (x, y, w = 1, h = 1, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const [skin, robe, accent] = npc.colors;
  const dark = shade(robe, -30);
  const bob = Math.sin(time * 1.8 + (npc.x || 0) * 0.02) > 0.35 ? 1 : 0;
  const y0 = -bob;
  g.save();
  g.translate(Math.round(npc.x + 7), Math.round(npc.y + 30));
  shadow(g, 8);

  /* legs and boots */
  A(-3, -5 + y0, 2, 5, dark);
  A(1, -5 + y0, 2, 5, dark);
  A(-3, -1 + y0, 2, 1, "#241a14");
  A(1, -1 + y0, 2, 1, "#241a14");
  /* robe */
  A(-3, -10 + y0, 6, 6, robe);
  A(-3, -10 + y0, 6, 1, accent);
  A(-3, -5 + y0, 6, 1, shade(robe, -18));
  A(-2, -8 + y0, 4, 1, shade(robe, -14));
  /* arms */
  A(-4, -9 + y0, 1, 4, shade(robe, -14));
  A(3, -9 + y0, 1, 4, robe);
  A(-4, -5 + y0, 1, 1, skin);
  A(3, -5 + y0, 1, 1, skin);
  /* head */
  A(-3, -15 + y0, 6, 5, "#1b1418");
  A(-2, -14 + y0, 4, 3, skin);
  A(-2, -14 + y0, 4, 1, shade(skin, 16));
  A(-1, -13 + y0, 1, 1, "#241f26");
  A(1, -13 + y0, 1, 1, "#241f26");
  A(0, -11 + y0, 1, 1, shade(skin, -30));
  F(-2, -25 + y0, 1, 1, "#f4f0e8");
  F(2, -25 + y0, 1, 1, "#f4f0e8");
  F(-1, -31 + y0, 1, 1, shade(dark, 20));
  F(-1, -18 + y0, 1, 1, shade(robe, 18));
  F(-4, -1 + y0, 1, 1, "#3a2a1a");
  F(2, -1 + y0, 1, 1, "#3a2a1a");
  /* hair */
  A(-3, -16 + y0, 6, 2, dark);
  A(-4, -15 + y0, 1, 3, dark);
  A(3, -15 + y0, 1, 2, dark);

  if (npc.id === "wren") {
    A(-5, -17 + y0, 10, 1, "#8a5a2a");
    A(-4, -18 + y0, 8, 1, "#d8b878");
    A(-3, -20 + y0, 6, 2, "#f0d8a0");
    A(-3, -19 + y0, 6, 1, "#a84a3a");
    A(4, -21 + y0, 1, 4, "#fff0c8");
    A(-4, -10 + y0, 1, 6, accent);
    A(4, -9 + y0, 1, 4, accent);
    A(5, -7 + y0, 1, 1, "#ffd06a");
    glow(g, 10, -14 + y0 * 2, 12, "#ffd06a", 0.18);
  } else if (npc.id === "moss") {
    A(-4, -17 + y0, 8, 2, "#4a2e1a");
    A(-3, -18 + y0, 6, 1, "#6a4a2a");
    A(-3, -10 + y0, 6, 1, "#8a6a4a");
    A(-2, -9 + y0, 2, 5, "#d8c8a8");
    A(4, -8 + y0, 2, 5, "#6a4a2a");
    A(5, -7 + y0, 1, 1, "#e0b050");
  } else if (npc.id === "lily") {
    A(-4, -17 + y0, 8, 2, "#e8e0c8");
    A(-3, -18 + y0, 5, 1, "#ffffff");
    A(-3, -9 + y0, 6, 1, "#ffffff");
    A(-2, -8 + y0, 4, 3, "#e8e0c8");
    A(3, -9 + y0, 2, 1, "#7aa86a");
    A(4, -10 + y0, 1, 2, "#9ac87a");
  } else if (npc.id === "bram") {
    A(-4, -17 + y0, 8, 1, "#4a5058");
    A(-3, -18 + y0, 6, 1, "#6a7078");
    A(-3, -18 + y0, 6, 1, shade(accent, -10));
    A(-3, -14 + y0, 6, 3, "#d8d8d0");
    A(-2, -13 + y0, 4, 2, "#c0c0b8");
    A(-2, -15 + y0, 4, 1, "#5a4a3a");
    A(4, -8 + y0, 2, 2, "#9aa0a8");
    A(5, -10 + y0, 1, 3, "#7a6040");
  } else if (npc.id === "pip") {
    A(-3, -18 + y0, 6, 2, "#5a4a2a");
    A(-4, -17 + y0, 1, 2, "#8a7a5a");
    A(3, -17 + y0, 1, 2, "#8a7a5a");
    A(-4, -10 + y0, 8, 1, "#8fd8e8");
    A(-4, -9 + y0, 1, 2, "#8fd8e8");
    A(4, -9 + y0, 2, 4, "#5a4a2a");
    A(5, -6 + y0, 1, 1, "#d8c84a");
  } else if (npc.id === "cinder") {
    A(-4, -17 + y0, 8, 2, "#2e1a14");
    A(-3, -18 + y0, 6, 1, "#ff8a3c");
    A(-3, -9 + y0, 6, 3, "#7a2e1e");
    A(-3, -8 + y0, 6, 1, "#ffb06a");
    A(4, -10 + y0, 1, 4, "#5a3a28");
    A(4, -11 + y0, 3, 2, "#9aa0a8");
    A(-4, -14 + y0, 1, 1, "#5a3020");
    glow(g, 3, -8 + y0 * 2, 12, "#ff8a3c", 0.16);
  }
  g.restore();
}

function drawNPCDetailed(g, npc, time) {
  const bob = Math.sin(time * 2 + (npc.x || 0) * 0.01) * 0.7;
  g.save();
  g.translate(Math.round(npc.x + 7), Math.round(npc.y + 30 + bob));
  const [skin, robe, accent] = npc.colors;
  const dark = shade(robe, -26);
  shadow(g, 9);
  const idle = Math.sin(time * 1.6 + (npc.x || 0) * 0.02) * 1.5;

  /* legs */
  limb(g, -5, -10, 3, 10, dark);
  limb(g, 2, -10, 3, 10, dark);
  px(g, -5, -3, 4, 2, "#241a14");
  px(g, 2, -3, 4, 2, "#241a14");
  /* robe */
  limb(g, -7, -23 + idle * 0.2, 14, 14, robe);
  px(g, -7, -23, 14, 2, accent);
  px(g, -7, -12, 14, 2, shade(robe, -16));
  /* arms */
  limb(g, -9, -21, 2, 9, robe);
  limb(g, 7, -21 + idle * 0.2, 2, 9, robe);
  px(g, -9, -13, 2, 2, skin);
  px(g, 7, -13 + idle * 0.2, 2, 2, skin);
  /* head */
  px(g, -6, -34, 12, 12, OUTLINE);
  px(g, -5, -33, 10, 10, skin);
  px(g, -5, -33, 10, 2, shade(skin, 14));
  px(g, 1, -29, 2, 2, "#24202a");
  px(g, 1, -29, 1, 1, WHITE);
  px(g, 2, -25, 2, 1, shade(skin, -30));
  /* hair base */
  px(g, -6, -35, 12, 4, dark);
  px(g, -6, -32, 2, 4, dark);

  if (npc.id === "wren") {
    px(g, -10, -37, 20, 2, "#8a6a3a");
    px(g, -8, -41, 16, 4, "#b08a58");
    px(g, -5, -44, 10, 3, "#d0aa72");
    px(g, -8, -38, 16, 1, "#e8cf9a");
    px(g, -6, -39, 12, 1, "#6a4a28");
    px(g, 6, -46, 2, 5, "#e8e0c8");
    px(g, -8, -23, 16, 2, accent);
    px(g, -8, -21, 5, 8, accent);
    px(g, 7, -38, 2, 2, "#e8d8b0");
    px(g, 8, -36, 1, 6, "#8a6a3a");
    px(g, 8, -31, 2, 2, "#ffd06a");
    glow(g, 8, -31, 12, "#ffd06a", 0.2);
  } else if (npc.id === "moss") {
    px(g, -8, -36, 16, 3, "#5a3a24");
    px(g, -7, -35, 5, 2, "#8a6a4a");
    px(g, 7, -30, 4, 10, "#6a4a2a");
    px(g, 7, -30, 4, 2, "#a07a4a");
    px(g, 5, -20, 3, 3, "#e0b050");
    px(g, -10, -18, 3, 5, "#8a6a4a");
  } else if (npc.id === "lily") {
    px(g, -8, -36, 16, 3, "#e8e0c8");
    px(g, -7, -39, 4, 4, "#b8a888");
    px(g, -7, -22, 14, 9, "#e8e0c8");
    px(g, -7, -22, 14, 1, "#ffffff");
    px(g, -2, -20, 4, 5, "#d8c8a8");
    px(g, 7, -16, 3, 5, robe);
  } else if (npc.id === "bram") {
    px(g, -6, -33, 12, 3, "#3a2a20");
    px(g, -5, -27, 10, 4, "#4a3020");
    px(g, -7, -23, 14, 9, "#8a6a4a");
    px(g, -7, -23, 14, 1, "#b08a5a");
    px(g, 7, -25, 4, 12, "#5a4028");
    px(g, 9, -26, 7, 4, "#9aa0a8");
    px(g, 9, -26, 7, 1, "#d0d8e0");
  } else if (npc.id === "pip") {
    px(g, -7, -36, 14, 4, "#6a5a3a");
    px(g, -6, -38, 3, 3, "#8a7a5a");
    px(g, 3, -38, 2, 3, "#8a7a5a");
    px(g, -7, -29, 5, 3, "#8fd8e8");
    px(g, 2, -29, 5, 3, "#8fd8e8");
    px(g, -6, -28, 3, 1, "#2a3038");
    px(g, 3, -28, 3, 1, "#2a3038");
    px(g, -8, -21, 3, 8, "#5a4a2a");
    px(g, 6, -21, 3, 8, "#5a4a2a");
    px(g, 6, -17, 2, 2, "#c8b84a");
  }
  g.restore();
}

/* ================= enemies ================= */
function enemyColors(e, flash) {
  const b = e.colors || ["#8a6a5a", "#4a3428", "#c8a890"];
  return flash ? ["#ffffff", "#f2f2f2", "#ffffff"] : b;
}

export function drawEnemy(g, e, time = 0) {
  const t = time + (e.seed || 0);
  const [base, dark, hi] = enemyColors(e, e.hitFlash > 0);
  g.save();
  g.translate(Math.round(e.x + e.w / 2), Math.round(e.y + e.h));
  if (e.facing) g.scale(e.facing < 0 ? -1 : 1, 1);
  shadow(g, e.w * 0.45, 3);
  const face = e.facing || 1;

  if (e.ai === "slime") {
    const sq = 1 + Math.sin(t * 5 + (e.seed || 0)) * 0.08;
    const h = Math.max(6, Math.round(e.h * sq));
    const w = e.w;
    pell(g, 0, -h * 0.30, w * 0.55, h * 0.42, dark);
    px(g, -Math.round(w * 0.55), Math.round(-h * 0.55), Math.round(w * 1.1), Math.round(h * 0.25), dark);
    pell(g, 0, -h * 0.38, w * 0.47, h * 0.35, base);
    px(g, -Math.round(w * 0.47), Math.round(-h * 0.55), Math.round(w * 0.94), Math.round(h * 0.2), base);
    pell(g, -w * 0.20, -h * 0.52, w * 0.18, h * 0.12, hi);
    px(g, w * 0.28, -h * 0.45, 2, 3, alpha(WHITE, 0.55));
    px(g, -w * 0.22, -h * 0.33, 2, 3, "#22302a");
    px(g, w * 0.12, -h * 0.33, 2, 3, "#22302a");
    px(g, -w * 0.06, -h * 0.18, Math.max(3, w * 0.16), 1, "#22302a");
    if (e.type === "ashslime") px(g, -w * 0.3, -h * 0.1, 2, 2, "#ff8a4a");
  } else if (e.ai === "flyer") {
    const flap = Math.sin(t * 15) * 0.8;
    const wing = e.type === "eye";
    g.save();
    if (wing) {
      pell(g, -e.w * 0.55, -e.h * 0.6 + flap * 3, e.w * 0.34, e.h * 0.2, dark);
      pell(g, e.w * 0.55, -e.h * 0.6 - flap * 3, e.w * 0.34, e.h * 0.2, dark);
      pell(g, 0, -e.h * 0.55, e.w * 0.32, e.h * 0.34, "#e8e0f0");
      pell(g, 0, -e.h * 0.55, e.w * 0.25, e.h * 0.27, base);
      pell(g, e.w * 0.08, -e.h * 0.55, e.w * 0.1, e.h * 0.12, "#6a4ab8");
      pell(g, e.w * 0.08, -e.h * 0.55, e.w * 0.04, e.h * 0.06, "#221a3a");
    } else if (e.type === "wasp") {
      pell(g, 0, -e.h * 0.5, e.w * 0.3, e.h * 0.38, dark);
      pell(g, 0, -e.h * 0.52, e.w * 0.24, e.h * 0.3, base);
      px(g, -e.w * 0.3, -e.h * 0.55, e.w * 0.6, 2, "#3a2e18");
      px(g, -e.w * 0.22, -e.h * 0.45, e.w * 0.44, 2, "#3a2e18");
      pell(g, -e.w * 0.35, -e.h * 0.78, e.w * 0.22, e.h * 0.16, "rgba(235,245,255,.55)");
      pell(g, e.w * 0.35, -e.h * 0.78, e.w * 0.22, e.h * 0.16, "rgba(235,245,255,.55)");
      px(g, -e.w * 0.1, -e.h * 0.62, 2, 2, "#ffe06a");
      px(g, e.w * 0.12, -e.h * 0.62, 2, 2, "#ffe06a");
      px(g, 0, -e.h * 0.2, 2, 4, "#3a2e18");
    } else {
      g.rotate(flap * 0.18);
      pell(g, -e.w * 0.52, -e.h * 0.62, e.w * 0.34, e.h * 0.26, dark);
      pell(g, e.w * 0.52, -e.h * 0.62, e.w * 0.34, e.h * 0.26, dark);
      px(g, -e.w * 0.78, -e.h * 0.66, e.w * 0.5, 1, hi);
      px(g, e.w * 0.28, -e.h * 0.66, e.w * 0.5, 1, hi);
      pell(g, 0, -e.h * 0.48, e.w * 0.25, e.h * 0.34, base);
      pell(g, -e.w * 0.12, -e.h * 0.7, e.w * 0.07, e.h * 0.12, dark);
      pell(g, e.w * 0.12, -e.h * 0.7, e.w * 0.07, e.h * 0.12, dark);
      px(g, -e.w * 0.15, -e.h * 0.55, 2, 2, "#ffe06a");
      px(g, e.w * 0.12, -e.h * 0.55, 2, 2, "#ffe06a");
      px(g, -1, -e.h * 0.32, 2, 2, "#e8d8e0");
    }
    g.restore();
  } else if (e.ai === "charger") {
    const legs = Math.sin(t * 12) * 2;
    for (let i = -2; i <= 2; i++) {
      const lx = i * (e.w * 0.14);
      px(g, lx - legs, -e.h * 0.2, 1, e.h * 0.2, dark);
      px(g, lx + legs, -e.h * 0.2, 1, e.h * 0.2, shade(dark, -12));
    }
    pell(g, 0, -e.h * 0.45, e.w * 0.52, e.h * 0.36, dark);
    pell(g, -e.w * 0.04, -e.h * 0.5, e.w * 0.45, e.h * 0.3, base);
    pell(g, -e.w * 0.28, -e.h * 0.55, e.w * 0.14, e.h * 0.12, hi);
    for (let i = 0; i < 3; i++) px(g, -e.w * 0.36 + i * 6, -e.h * 0.8, 2, 4, hi);
    px(g, e.w * 0.18, -e.h * 0.62, 3, 3, "#ffe06a");
    px(g, e.w * 0.19, -e.h * 0.61, 1, 1, "#3a2a10");
    if (e.type === "crawler") {
      for (let i = 0; i < 4; i++) px(g, -e.w * 0.4 + i * 5, -e.h * 0.85, 2, 4, e.colors[2]);
      px(g, -e.w * 0.4, -e.h * 0.4, e.w * 0.25, 2, shade(dark, -15));
    }
  } else if (e.ai === "worm") {
    for (let i = 5; i >= 0; i--) {
      const r = e.w * (0.13 + i * 0.038);
      const yy = -e.h * 0.3 - i * 4 + Math.sin(t * 6 - i) * 2.5;
      const xx = Math.sin(t * 4 - i * 0.7) * 4;
      const col = i % 2 ? base : dark;
      pell(g, xx, yy, r, r * 0.8, col);
      px(g, xx - r * 0.4, yy - r * 0.4, Math.max(1, r * 0.35), Math.max(1, r * 0.3), hi);
    }
    px(g, -3, -e.h * 0.3 - 5, 2, 3, "#ff9a4a");
    px(g, 1, -e.h * 0.3 - 5, 2, 3, "#ff9a4a");
  } else if (e.ai === "shooter") {
    const arc = e.type === "archer";
    const sw = Math.sin(t * 3) * 1;
    limb(g, -4, -e.h * 0.48, 3, e.h * 0.48, dark);
    limb(g, 1, -e.h * 0.48, 3, e.h * 0.48, dark);
    limb(g, -7, -e.h * 0.95, 14, e.h * 0.5, arc ? "#4a5a6a" : base);
    px(g, -7, -e.h * 0.95, 14, 2, arc ? "#6a7a8a" : hi);
    pell(g, 0, -e.h * 1.03, 6, 6, arc ? "#d8ceb4" : hi);
    if (arc) {
      px(g, -8, -e.h * 1.08, 16, 2, base);
      px(g, -2, -e.h * 0.95, 2, 2, "#2a2a32");
      px(g, 2, -e.h * 0.95, 2, 2, "#2a2a32");
      px(g, 8, -e.h * 0.7 + sw, 3, 12, "#8a6a3a");
      px(g, 10, -e.h * 0.72 + sw, 1, 12, "#c8a060");
      if (e.shootWind > 0) px(g, 5, -e.h * 0.55, 6, 2, hi);
    } else {
      px(g, -6, -e.h * 1.1, 3, 4, dark);
      px(g, 3, -e.h * 1.1, 3, 4, dark);
      px(g, -3, -e.h * 0.98, 2, 2, "#ffe06a");
      px(g, 1, -e.h * 0.98, 2, 2, "#ffe06a");
      px(g, -1, -e.h * 0.86, 2, 1, "#5a1a10");
      pell(g, 8, -e.h * 0.5, 3, 3, "#ff8a2a");
    }
  } else {
    /* humanoid walker */
    const sw = Math.sin(t * 8) * 3;
    if (e.type !== "skeleton") {
      limb(g, -5 + sw * 0.25, -e.h * 0.45, 4, e.h * 0.45, dark);
      limb(g, 1 - sw * 0.25, -e.h * 0.45, 4, e.h * 0.45, dark);
    }
    if (e.type === "skeleton") {
      const A = (x, y, w = 1, h = 1, col) => px(g, x * 2, y * 2, w * 2, h * 2, col);
      /* clean bone body: skull, ribs, arms and legs on the 2px grid */
      A(-3, -6, 2, 6, base); A(1, -6, 2, 6, base);
      A(-3, -1, 2, 1, dark); A(1, -1, 2, 1, dark);
      A(-3, -8, 6, 2, base); A(-2, -7, 4, 1, dark);
      A(-1, -12, 2, 5, base);
      for (let i = 0; i < 3; i++) { A(-3, -12 + i * 2, 6, 1, base); A(-3, -11 + i * 2, 6, 1, dark); }
      A(-4, -13, 8, 2, base);
      A(-4, -12, 1, 5, base); A(3, -12, 1, 5, base);
      A(-3, -16, 6, 5, "#1b1418");
      A(-2, -15, 4, 3, base);
      A(-2, -15, 4, 1, hi);
      A(-2, -14, 1, 1, "#241f26"); A(1, -14, 1, 1, "#241f26");
      A(-1, -12, 2, 1, dark);
      A(4, -11, 1, 4, base); A(5, -12, 2, 2, hi);
    } else {
      limb(g, -7, -e.h * 0.9, 14, e.h * 0.5, base);
      px(g, -7, -e.h * 0.9, 14, 2, shade(base, 18));
      px(g, -7, -e.h * 0.5, 14, 2, dark);
      px(g, -7, -e.h * 0.48, 4, 4, dark);
      px(g, 3, -e.h * 0.48, 4, 4, dark);
      pell(g, 0, -e.h * 0.98, 6, 6, hi);
      px(g, -3, -e.h * 1.0, 2, 2, "#c85a4a");
      px(g, 1, -e.h * 1.0, 2, 2, "#c85a4a");
      px(g, -1, -e.h * 0.88, 2, 1, "#4a3028");
      limb(g, -9, -e.h * 0.82 + sw * 0.2, 2, e.h * 0.42, shade(base, -12));
      limb(g, 7, -e.h * 0.82 - sw * 0.2, 2, e.h * 0.42, shade(base, -12));
    }
  }
  g.restore();
}

/* ================= bosses ================= */
export function drawBoss(g, b, time) {
  const t = time + (b.seed || 0);
  const flash = b.hitFlash > 0;
  const C = (i) => (flash ? "#ffffff" : b.colors[i]);
  g.save();
  g.translate(Math.round(b.x + b.w / 2), Math.round(b.y + b.h));
  shadow(g, b.w * 0.5, 5);

  if (b.bossId === "gloop") {
    const sq = 1 + Math.sin(t * 3.2) * 0.055;
    const W = b.w, H = Math.round(b.h * sq);
    const yb = -2;
    pell(g, 0, yb - H * 0.24, W * 0.56, H * 0.3, C(1));
    px(g, -Math.round(W * 0.56), Math.round(yb - H * 0.42), Math.round(W * 1.12), Math.round(H * 0.18), C(1));
    pell(g, 0, yb - H * 0.46, W * 0.5, H * 0.45, C(0));
    px(g, -Math.round(W * 0.5), Math.round(yb - H * 0.62), Math.round(W), Math.round(H * 0.18), C(0));
    pell(g, -W * 0.18, yb - H * 0.62, W * 0.2, H * 0.15, C(2));
    pell(g, 0, yb - H * 0.3, W * 0.2, H * 0.2, alpha(C(2), 0.25));
    /* bubbles */
    for (let i = 0; i < 4; i++) {
      const bx = Math.sin(t * 1.4 + i * 2.1) * W * 0.32;
      const by = yb - H * (0.2 + i * 0.1) + Math.sin(t * 2 + i) * 3;
      pell(g, bx, by, 2, 2, alpha("#ffffff", 0.35));
    }
    /* drips */
    for (let i = 0; i < 3; i++) {
      const dx = -W * 0.34 + i * W * 0.32;
      const dh = 3 + Math.sin(t * 2.2 + i) * 2;
      px(g, dx, yb - 2, 3, dh, C(1));
      px(g, dx + 1, yb - 2 + dh, 1, 1, C(2));
    }
    /* face */
    px(g, -W * 0.26, yb - H * 0.48, 7, 5, "#1e3a2a");
    px(g, W * 0.12, yb - H * 0.48, 7, 5, "#1e3a2a");
    px(g, -W * 0.26 + 1, yb - H * 0.48 + 1, 3, 2, "#eaffee");
    px(g, W * 0.12 + 1, yb - H * 0.48 + 1, 3, 2, "#eaffee");
    px(g, -W * 0.24, yb - H * 0.48 + 1, 2, 2, "#142018");
    px(g, W * 0.14, yb - H * 0.48 + 1, 2, 2, "#142018");
    px(g, -W * 0.1, yb - H * 0.24, W * 0.2, 2, "#1e3a2a");
    px(g, -W * 0.08, yb - H * 0.22, W * 0.16, 1, "#8ae8b0");
    /* crown */
    const cy = yb - H * 0.8;
    g.fillStyle = flash ? "#ffffff" : "#ffd06a";
    g.beginPath();
    g.moveTo(-W * 0.32, cy + 8); g.lineTo(-W * 0.28, cy - 4); g.lineTo(-W * 0.16, cy + 3);
    g.lineTo(-W * 0.04, cy - 9); g.lineTo(W * 0.1, cy + 2); g.lineTo(W * 0.24, cy - 6);
    g.lineTo(W * 0.3, cy + 8); g.closePath(); g.fill();
    px(g, -W * 0.18, cy + 3, 4, 2, "#ff6a8a");
    px(g, -W * 0.02, cy, 4, 2, "#7ae0ff");
    px(g, W * 0.16, cy + 3, 3, 2, "#ff6a8a");
    px(g, -W * 0.32, cy + 8, W * 0.62, 2, "#b58a24");
    glow(g, 0, cy, W * 0.5, "#ffd06a", 0.15);
  } else if (b.bossId === "gaze") {
    const R = b.w * 0.5;
    const cy = -b.h * 0.52;
    g.save();
    g.globalCompositeOperation = "lighter";
    glow(g, 0, cy, R * 1.9, "#8a70d0", 0.12);
    g.restore();
    /* tentacles */
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + Math.sin(t * 1.2 + i) * 0.12;
      const len = R * (1.5 + 0.15 * Math.sin(t * 2 + i));
      for (let s = 6; s >= 1; s--) {
        const k = s / 6;
        const wob = Math.sin(t * 2.4 + i + s * 0.55) * R * 0.12;
        const x = Math.cos(a) * len * k + Math.cos(a + 1.57) * wob;
        const y = cy + Math.sin(a) * len * k + Math.sin(a + 1.57) * wob;
        const rr = Math.max(2, Math.round(R * 0.10 * (1.15 - k)));
        pell(g, x, y, rr, rr, flash ? "#f2f2f2" : C(1));
        if (s % 2 === 0) px(g, x - 1, y - 1, 2, 2, C(2));
      }
    }
    /* eye body */
    pell(g, 0, cy, R * 0.92, R * 1.0, C(1));
    pell(g, 0, cy, R * 0.82, R * 0.9, C(0));
    pell(g, 0, cy + 2, R * 0.68, R * 0.72, "#f4f0ff");
    pell(g, 0, cy + 2, R * 0.62, R * 0.66, "#ffffff");
    const lookX = Math.cos(t * 0.8) * R * 0.12;
    const lookY = Math.sin(t * 0.7) * R * 0.08;
    pell(g, lookX, cy + 2 + lookY, R * 0.4, R * 0.44, "#7a5ac0");
    pell(g, lookX, cy + 2 + lookY, R * 0.28, R * 0.32, "#3a2a68");
    pell(g, lookX, cy + 2 + lookY, R * 0.13, R * 0.16, "#141024");
    pell(g, lookX - R * 0.12, cy - R * 0.12 + lookY, R * 0.07, R * 0.08, "#ffffff");
    /* veins */
    for (let i = 0; i < 5; i++) {
      const va = -0.9 + i * 0.45;
      let vx = Math.cos(va) * R * 0.55, vy = cy + Math.sin(va) * R * 0.55;
      for (let k = 0; k < 3; k++) { px(g, vx, vy, 1, 1, alpha("#8a70d0", 0.6)); vx += Math.cos(va) * 2; vy += Math.sin(va) * 2; }
    }
    /* lids */
    px(g, -R * 0.86, cy - R * 0.95, R * 1.72, 2, C(1));
    px(g, -R * 0.7, cy + R * 0.9, R * 1.4, 2, C(1));
    for (let i = 0; i < 5; i++) px(g, -R * 0.7 + i * R * 0.35, cy - R * 1.02, 2, 4, C(2));
    glow(g, lookX, cy + lookY, R * 0.55, "#b49aff", 0.16);
  } else if (b.bossId === "coil") {
    const segs = 10;
    for (let i = segs - 1; i >= 0; i--) {
      const rr = b.w * (0.13 + i * 0.026);
      const yy = -b.h * 0.3 - i * 7 + Math.sin(t * 2.2 - i * 0.55) * 5;
      const xx = Math.sin(t * 1.7 - i * 0.45) * 14;
      pell(g, xx, yy, rr, rr * 0.82, i % 2 ? C(0) : C(1));
      px(g, xx - rr * 0.4, yy - rr * 0.4, Math.max(2, rr * 0.3), Math.max(1, rr * 0.2), C(2));
      if (i % 2 === 0) {
        px(g, xx - rr * 0.7, yy - rr * 0.2, 2, 3, C(2));
        px(g, xx + rr * 0.4, yy - rr * 0.2, 2, 3, C(2));
      }
    }
    /* skull head */
    const hy = -b.h * 0.3 - 3;
    pell(g, 0, hy, b.w * 0.2, b.h * 0.19, C(1));
    pell(g, 0, hy - 2, b.w * 0.17, b.h * 0.15, C(0));
    px(g, -b.w * 0.11, hy - 7, 5, 5, "#ff9a4a");
    px(g, b.w * 0.04, hy - 7, 5, 5, "#ff9a4a");
    px(g, -b.w * 0.1, hy - 6, 3, 3, "#2a1a10");
    px(g, b.w * 0.05, hy - 6, 3, 3, "#2a1a10");
    px(g, -b.w * 0.06, hy + 4, 4, 4, "#2a1a10");
    for (let i = 0; i < 5; i++) px(g, -b.w * 0.13 + i * 5, hy + 7, 2, 3, C(2));
    /* ash dust */
    for (let i = 0; i < 5; i++) px(g, -b.w * 0.5 + i * 8, -2 - Math.sin(t * 2 + i) * 2, 2, 1, alpha("#c8a0a8", 0.35));
  } else if (b.bossId === "emberking") {
    drawEmberKing(g, b, t, C);
  } else if (b.bossId === "firstroot") {
    drawFirstRoot(g, b, t, C);
  } else if (b.bossId === "warden") {
    drawWardenHD(g, b, t, C);
  } else {
    /* fallback guardian */
    const H = b.h, W = b.w;
    /* cape */
    px(g, -W * 0.32, -H * 0.78, W * 0.64, H * 0.6, flash ? "#ffffff" : "#4a1c18");
    px(g, -W * 0.4, -H * 0.62, W * 0.8, H * 0.42, flash ? "#ffffff" : "#3a1414");
    for (let i = 0; i < 4; i++) px(g, -W * 0.34 + i * W * 0.2, -H * 0.24, W * 0.1, H * 0.08 + i * 2, alpha("#7a2a1a", 0.6));
    /* legs */
    limb(g, -W * 0.22, -H * 0.28, W * 0.16, H * 0.28, "#3a2620");
    limb(g, W * 0.06, -H * 0.28, W * 0.16, H * 0.28, "#3a2620");
    px(g, -W * 0.24, -H * 0.06, W * 0.2, H * 0.05, "#241612");
    px(g, W * 0.04, -H * 0.06, W * 0.2, H * 0.05, "#241612");
    /* torso armour */
    limb(g, -W * 0.3, -H * 0.72, W * 0.6, H * 0.48, "#5a3028");
    px(g, -W * 0.3, -H * 0.72, W * 0.6, H * 0.04, C(2));
    px(g, -W * 0.28, -H * 0.62, W * 0.56, H * 0.3, "#7a3a30");
    px(g, -W * 0.24, -H * 0.6, W * 0.48, H * 0.06, "#a04a38");
    /* chest core */
    pell(g, 0, -H * 0.48, W * 0.13, H * 0.1, "#3a1610");
    pell(g, 0, -H * 0.48, W * 0.09, H * 0.07, C(2));
    pell(g, 0, -H * 0.48, W * 0.045, H * 0.04, "#fff6c0");
    glow(g, 0, -H * 0.48, W * 0.4, "#ff8a3c", 0.3);
    /* shoulder pads */
    for (const s of [-1, 1]) {
      pell(g, s * W * 0.34, -H * 0.72, W * 0.14, H * 0.09, OUTLINE);
      pell(g, s * W * 0.34, -H * 0.72, W * 0.12, H * 0.08, C(1));
      px(g, s * W * 0.3 - 2, -H * 0.82, 4, H * 0.1, C(2));
      px(g, s * W * 0.3 - 2, -H * 0.82, 2, H * 0.06, "#ffd06a");
    }
    /* head and helm */
    pell(g, 0, -H * 0.84, W * 0.17, H * 0.12, OUTLINE);
    pell(g, 0, -H * 0.84, W * 0.15, H * 0.1, "#6a3428");
    px(g, -W * 0.1, -H * 0.87, W * 0.2, H * 0.025, C(2));
    px(g, -W * 0.08, -H * 0.84, W * 0.16, H * 0.02, "#2a1a16");
    px(g, -W * 0.06, -H * 0.83, 4, 3, "#fff0b0");
    px(g, W * 0.02, -H * 0.83, 4, 3, "#fff0b0");
    /* horns */
    for (const s of [-1, 1]) {
      g.fillStyle = C(2);
      g.beginPath();
      g.moveTo(s * W * 0.08, -H * 0.92);
      g.quadraticCurveTo(s * W * 0.26, -H * 1.0, s * W * 0.3, -H * 1.14);
      g.quadraticCurveTo(s * W * 0.18, -H * 1.02, s * W * 0.06, -H * 0.96);
      g.closePath(); g.fill();
    }
    /* arms */
    limb(g, -W * 0.43, -H * 0.66, W * 0.12, H * 0.3, "#5a2a22");
    limb(g, W * 0.3, -H * 0.66, W * 0.12, H * 0.3, "#5a2a22");
    px(g, -W * 0.43, -H * 0.38, W * 0.12, H * 0.04, "#a04a38");
    px(g, W * 0.3, -H * 0.38, W * 0.12, H * 0.04, "#a04a38");
    /* sword */
    g.save();
    g.translate(W * 0.42, -H * 0.46);
    g.rotate(-0.35 + Math.sin(t * 1.3) * 0.06);
    px(g, -5, -H * 0.55, 10, H * 0.55, OUTLINE);
    px(g, -4, -H * 0.55, 8, H * 0.54, C(2));
    px(g, -4, -H * 0.55, 2, H * 0.5, "#fff0b0");
    px(g, -2, -H * 0.5, 1, H * 0.4, "#ff8a3c");
    px(g, -8, 0, 16, 4, "#5a2a22");
    px(g, -8, 0, 16, 1, C(2));
    px(g, -2, 4, 4, 10, "#3a1c18");
    px(g, -3, 14, 6, 3, C(2));
    g.restore();
    /* embers */
    for (let i = 0; i < 6; i++) {
      const ex = -W * 0.35 + i * 11;
      const ey = -H * (0.75 + (i % 3) * 0.08) + Math.sin(t * 4 + i) * 3;
      px(g, ex, ey, 2, 2, i % 2 ? "#ffd06a" : "#ff8a3c");
    }
    glow(g, 0, -H * 0.5, W * 0.7, "#ff6a2a", 0.12);
  }
  g.restore();
}

/* The Ember King: a slag-crowned tyrant with a burning blade. */
function drawEmberKing(g, b, t, C) {
  const H = b.h, W = b.w;
  const flash = b.hitFlash > 0;
  /* cape and slag skirt */
  px(g, -W * 0.44, -H * 0.8, W * 0.88, H * 0.58, C(1));
  px(g, -W * 0.5, -H * 0.56, W * 0.16, H * 0.42, C(1));
  px(g, W * 0.34, -H * 0.56, W * 0.16, H * 0.42, C(1));
  for (let i = 0; i < 5; i++) px(g, -W * 0.42 + i * W * 0.2, -H * 0.22, W * 0.14, H * (0.05 + (i % 2) * 0.03), C(0));
  /* legs */
  for (const s of [-1, 1]) {
    const lx = s * W * 0.18;
    limb(g, lx - W * 0.1, -H * 0.34, W * 0.2, H * 0.28, "#2e1512");
    px(g, lx - W * 0.11, -H * 0.34, W * 0.22, 2, C(2));
    limb(g, lx - W * 0.11, -H * 0.08, W * 0.22, H * 0.08, "#1d0e0c");
    px(g, lx - W * 0.12, -H * 0.01, W * 0.26, 2, C(2));
  }
  /* torso and chest core */
  limb(g, -W * 0.3, -H * 0.74, W * 0.6, H * 0.4, C(1));
  px(g, -W * 0.3, -H * 0.74, W * 0.6, 2, C(2));
  px(g, -W * 0.27, -H * 0.68, W * 0.54, H * 0.11, "#55221a");
  px(g, -W * 0.27, -H * 0.68, W * 0.54, 2, C(0));
  pell(g, 0, -H * 0.49, W * 0.14, H * 0.1, "#2a0d08");
  pell(g, 0, -H * 0.49, W * 0.1, H * 0.07, C(2));
  pell(g, 0, -H * 0.49, W * 0.045, H * 0.035, "#fff2b0");
  for (let i = 0; i < 5; i++) {
    px(g, -W * 0.22 + i * W * 0.1, -H * 0.64, 1, H * 0.05, C(0));
    px(g, -W * 0.2 + i * W * 0.1, -H * 0.6, 1, H * 0.08, alpha(C(0), 0.55));
  }
  glow(g, 0, -H * 0.49, W * 0.48, "#ff7a2a", 0.3);
  /* pauldrons and arms */
  for (const s of [-1, 1]) {
    const ox = s * W * 0.34;
    pell(g, ox, -H * 0.78, W * 0.16, H * 0.09, "#2a1210");
    pell(g, ox, -H * 0.79, W * 0.13, H * 0.07, C(1));
    px(g, ox - 2, -H * 0.9, 3, H * 0.1, C(2));
    px(g, ox + W * 0.08, -H * 0.88, 3, H * 0.08, C(2));
    glow(g, ox, -H * 0.8, 12, "#ff8a3c", 0.12);
  }
  limb(g, -W * 0.46, -H * 0.66, W * 0.12, H * 0.26, "#4a2018");
  limb(g, W * 0.34, -H * 0.66, W * 0.12, H * 0.26, "#4a2018");
  px(g, -W * 0.46, -H * 0.42, W * 0.12, 2, C(2));
  px(g, W * 0.34, -H * 0.42, W * 0.12, 2, C(2));
  /* head, horns and flame crown */
  px(g, -W * 0.17, -H * 0.94, W * 0.34, H * 0.17, "#1f0e0a");
  px(g, -W * 0.15, -H * 0.93, W * 0.3, H * 0.14, C(1));
  px(g, -W * 0.15, -H * 0.93, W * 0.3, 2, C(2));
  px(g, -W * 0.12, -H * 0.86, W * 0.1, 3, "#ffd06a");
  px(g, W * 0.02, -H * 0.86, W * 0.1, 3, "#ffd06a");
  px(g, -W * 0.07, -H * 0.83, W * 0.14, 2, "#2a0d08");
  for (let i = 0; i < 4; i++) px(g, -W * 0.05 + i * 4, -H * 0.83, 1, 2, C(0));
  for (const s of [-1, 1]) {
    px(g, s * W * 0.17, -H * 0.98, 3, H * 0.08, C(2));
    px(g, s * W * 0.21, -H * 1.02, 3, H * 0.06, C(2));
  }
  const fy = -H * 1.03;
  for (let i = 0; i < 5; i++) {
    const fx = -W * 0.16 + i * W * 0.08;
    const fh = H * (0.05 + (i % 3) * 0.02) + Math.sin(t * 6 + i) * 1.5;
    px(g, fx, fy - fh, 3, fh, i % 2 ? C(2) : C(0));
    px(g, fx + 1, fy - fh + 1, 1, Math.max(1, fh - 2), "#fff0a6");
  }
  glow(g, 0, fy, W * 0.42, "#ff8a3c", 0.28);
  /* burning sword */
  g.save();
  g.translate(W * 0.44, -H * 0.42);
  g.rotate(-0.5 + Math.sin(t * 1.4) * 0.05);
  px(g, -6, -H * 0.5, 12, H * 0.5, OUTLINE);
  px(g, -5, -H * 0.5, 10, H * 0.49, C(2));
  px(g, -5, -H * 0.5, 2, H * 0.46, "#fff0a6");
  px(g, -2, -H * 0.45, 1, H * 0.38, "#ff6a2a");
  px(g, -10, 0, 20, 4, "#4a2018");
  px(g, -10, 0, 20, 1, C(2));
  px(g, -2, 4, 4, 10, "#2a1210");
  for (let i = 0; i < 4; i++) px(g, -8 + i * 5, -H * 0.52 - (i % 2) * 3, 2, 4, i % 2 ? C(0) : C(2));
  g.restore();
  /* embers */
  for (let i = 0; i < 8; i++) {
    const ex = -W * 0.4 + i * 11;
    const ey = -H * (0.7 + (i % 4) * 0.08) + Math.sin(t * 5 + i) * 4;
    px(g, ex, ey, 2, 2, i % 2 ? "#ffd06a" : "#ff8a3c");
  }
}

/* The First Root: a golden-eyed elder tree that never learned to sleep. */
function drawFirstRoot(g, b, t, C) {
  const H = b.h, W = b.w;
  const pulse = 1 + Math.sin(t * 2.2) * 0.03;
  const bark = C(1), gold = C(0), light = C(2);
  const olive = shade(C(1), 30);
  /* splayed root feet, tapering into the ground */
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.95 + i * (Math.PI * 0.9 / 8);
    const dx = Math.cos(a), dy = Math.sin(a);
    for (let k = 0; k < 6; k++) {
      const kk = k / 5;
      const x = dx * (W * 0.12 + kk * W * 0.38);
      const y = -H * 0.02 + dy * H * 0.035 * kk + Math.sin(t * 1.3 + i) * kk * 2;
      pell(g, x, y, Math.max(2, W * 0.075 * (1 - kk * 0.6)), Math.max(1, H * 0.04 * (1 - kk * 0.5)), bark);
      if (k === 5) pell(g, x, y, W * 0.03, H * 0.02, gold);
    }
  }
  /* tapered trunk with a ragged bark silhouette */
  for (let y = 0; y < H * 0.85; y += 2) {
    const k = y / (H * 0.85);
    const half = W * (0.15 + 0.1 * (1 - k)) + Math.sin(k * 9 + t * 0.8) * 2;
    px(g, -half - 1, -H * 0.85 + y, half * 2 + 2, 2, OUTLINE);
    px(g, -half, -H * 0.85 + y, half * 2, 2, k < 0.45 ? shade(bark, 8) : bark);
  }
  /* bark ridges and gold sap */
  for (let i = 0; i < 6; i++) {
    let bx = -W * 0.2 + i * W * 0.08;
    for (let y = 0; y < H * 0.7; y += 4) {
      const k = y / (H * 0.7);
      const x = bx + Math.sin(k * 8 + i) * 3;
      px(g, x, -H * 0.82 + y, 1, 3, alpha(OUTLINE, 0.5));
      if (i % 2 === 0 && y % 12 === 0) px(g, x + 2, -H * 0.82 + y + 1, 1, 2, alpha(gold, 0.55));
    }
  }
  /* the golden eye */
  pell(g, 0, -H * 0.64, W * 0.31 * pulse, H * 0.21 * pulse, OUTLINE);
  pell(g, 0, -H * 0.64, W * 0.28 * pulse, H * 0.18 * pulse, bark);
  pell(g, 0, -H * 0.64, W * 0.23 * pulse, H * 0.14 * pulse, gold);
  pell(g, 0, -H * 0.64, W * 0.15, H * 0.1, "#fff8e0");
  pell(g, 0, -H * 0.64, W * 0.035, H * 0.08, "#1a1410");
  pell(g, -W * 0.035, -H * 0.665, W * 0.018, H * 0.02, "#ffffff");
  /* root brows */
  for (const s of [-1, 1]) {
    pell(g, s * W * 0.24, -H * 0.78, W * 0.1, H * 0.025, bark);
    pell(g, s * W * 0.3, -H * 0.81, W * 0.07, H * 0.02, bark);
  }
  glow(g, 0, -H * 0.64, W * 0.5, "#ffe6a0", 0.3);
  /* curved branch arms with leaf crowns */
  for (const s of [-1, 1]) {
    let bx = s * W * 0.25, by = -H * 0.73;
    for (let k = 0; k < 7; k++) {
      bx += s * (W * 0.045 - k * W * 0.003);
      by -= H * 0.025;
      const wob = Math.sin(t * 1.5 + k + (s > 0 ? 2 : 0)) * 2;
      pell(g, bx, by + wob, W * 0.045, H * 0.022, bark);
      pell(g, bx, by + wob - 1, W * 0.03, H * 0.012, shade(bark, 12));
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + (s > 0 ? 0.4 : 0);
      const lx = bx + Math.cos(a) * W * 0.09;
      const ly = by + Math.sin(a) * H * 0.05 + Math.sin(t * 2 + i) * 2;
      pell(g, lx, ly, W * 0.075, H * 0.035, i % 3 === 0 ? gold : i % 2 ? olive : shade(bark, 16));
    }
    /* hanging vine */
    let vx = bx, vy = by + H * 0.03;
    for (let k = 0; k < 5; k++) {
      vx += Math.sin(t + k + s) * 2;
      vy += H * 0.035;
      px(g, vx, vy, 1, 3, bark);
      if (k === 4) pell(g, vx, vy, W * 0.025, H * 0.015, gold);
    }
  }
  /* crown of leaves and roots */
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.9 + i * (Math.PI * 0.8 / 6);
    const lx = Math.cos(a) * W * 0.22;
    const ly = -H * 0.86 + Math.sin(a) * H * 0.04;
    pell(g, lx, ly, W * 0.08, H * 0.035, i % 3 === 0 ? gold : i % 2 ? olive : bark);
  }
  px(g, -W * 0.06, -H * 0.93, W * 0.12, H * 0.05, bark);
  px(g, -W * 0.03, -H * 0.95, W * 0.06, H * 0.03, gold);
  /* drifting seeds */
  for (let i = 0; i < 7; i++) {
    const sx = -W * 0.42 + i * 11;
    const sy = -H * (0.9 + (i % 3) * 0.05) + Math.sin(t * 3 + i) * 5;
    px(g, sx, sy, 2, 2, i % 2 ? "#fff0b0" : light);
  }
}

/* The Ashen Warden: a furnace-hearted giant in cracked black iron. */
function drawWardenHD(g, b, t, C) {
  const H = b.h, W = b.w;
  const flash = b.hitFlash > 0;
  const rage = b.hp < b.maxHp * 0.35;
  /* cape */
  px(g, -W * 0.52, -H * 0.8, W * 0.16, H * 0.74, flash ? "#ffffff" : "#5a1e1c");
  px(g, W * 0.36, -H * 0.8, W * 0.16, H * 0.74, flash ? "#ffffff" : "#5a1e1c");
  px(g, -W * 0.4, -H * 0.82, W * 0.8, H * 0.72, flash ? "#ffffff" : "#481a1a");
  px(g, -W * 0.46, -H * 0.64, W * 0.92, H * 0.52, flash ? "#ffffff" : "#340f12");
  for (let i = 0; i < 5; i++) {
    const cx = -W * 0.44 + i * W * 0.22;
    px(g, cx, -H * 0.15, W * 0.15, H * (0.06 + (i % 3) * 0.025), flash ? "#ffffff" : "#25090c");
  }
  px(g, -W * 0.4, -H * 0.82, W * 0.8, 2, C(2));
  /* legs and greaves */
  for (const s of [-1, 1]) {
    const lx = s * W * 0.18;
    limb(g, lx - W * 0.1, -H * 0.37, W * 0.2, H * 0.3, "#3c221d");
    px(g, lx - W * 0.11, -H * 0.37, W * 0.22, 2, C(1));
    px(g, lx - W * 0.09, -H * 0.29, W * 0.18, H * 0.03, "#8a4232");
    px(g, lx - W * 0.09, -H * 0.29, W * 0.08, H * 0.025, "#b86a4a");
    limb(g, lx - W * 0.11, -H * 0.1, W * 0.22, H * 0.08, "#2a1612");
    px(g, lx - W * 0.12, -H * 0.02, W * 0.26, H * 0.025, "#1a0e0c");
    px(g, lx - W * 0.12, -H * 0.02, W * 0.26, 1, C(2));
    px(g, lx + W * 0.03, -H * 0.27, 2, H * 0.045, C(2));
  }
  /* belt */
  px(g, -W * 0.32, -H * 0.39, W * 0.64, H * 0.05, "#281410");
  px(g, -W * 0.32, -H * 0.39, W * 0.64, 1, C(2));
  pell(g, 0, -H * 0.365, W * 0.07, H * 0.028, "#5a2a10");
  pell(g, 0, -H * 0.365, W * 0.045, H * 0.02, "#ffb347");
  /* torso and plates */
  limb(g, -W * 0.29, -H * 0.76, W * 0.58, H * 0.4, "#5a3026");
  px(g, -W * 0.29, -H * 0.76, W * 0.58, 2, C(2));
  px(g, -W * 0.29, -H * 0.74, 2, H * 0.37, "#b86a4a");
  px(g, W * 0.27, -H * 0.74, 1, H * 0.37, "#2a0e0a");
  px(g, -W * 0.27, -H * 0.72, W * 0.54, H * 0.12, C(1));
  px(g, -W * 0.27, -H * 0.72, W * 0.54, 2, "#b86a4a");
  px(g, -W * 0.25, -H * 0.58, W * 0.5, H * 0.1, "#6a3228");
  px(g, -W * 0.23, -H * 0.46, W * 0.46, H * 0.08, "#5a2a22");
  px(g, -W * 0.28, -H * 0.59, W * 0.56, 1, C(2));
  for (let i = 0; i < 5; i++) px(g, -W * 0.25 + i * W * 0.12, -H * 0.7, 1, 1, "#ffe08a");
  /* glowing cracks through the iron */
  for (let i = 0; i < (rage ? 5 : 3); i++) {
    let cx = -W * 0.22 + i * W * 0.11;
    let cy = -H * 0.66 + (i % 2) * H * 0.03;
    for (let k = 0; k < 4; k++) {
      px(g, cx, cy, 1, 1, k < 2 ? "#ff9a4a" : alpha("#ff6a2a", 0.65));
      cx += k % 2 ? 1 : -1; cy += 2;
    }
  }
  /* glowing core and cracks */
  pell(g, 0, -H * 0.49, W * 0.13, H * 0.09, "#2a0e08");
  pell(g, 0, -H * 0.49, W * 0.1, H * 0.065, C(2));
  pell(g, 0, -H * 0.49, W * 0.05, H * 0.035, "#fff2b0");
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    for (let k = 1; k < 5; k++) {
      const rx = Math.round(Math.cos(a) * (W * 0.06 + k * W * 0.022));
      const ry = Math.round(-H * 0.49 + Math.sin(a) * (H * 0.04 + k * H * 0.017));
      px(g, rx, ry, 1, 1, k < 3 ? "#ff8a3c" : alpha("#ff6a2a", 0.55));
    }
  }
  glow(g, 0, -H * 0.49, W * (rage ? 0.58 : 0.4), "#ff7a2a", rage ? 0.38 : 0.24);
  /* pauldrons */
  for (const s of [-1, 1]) {
    const ox = s * W * 0.31;
    pell(g, ox, -H * 0.75, W * 0.16, H * 0.095, "#2a1410");
    pell(g, ox, -H * 0.755, W * 0.13, H * 0.07, C(1));
    pell(g, ox, -H * 0.78, W * 0.09, H * 0.035, "#8a4232");
    px(g, ox - 2, -H * 0.87, 3, H * 0.1, C(2));
    px(g, ox + W * 0.07, -H * 0.85, 3, H * 0.08, C(2));
    px(g, ox - 1, -H * 0.87, 1, H * 0.05, "#ffe08a");
    px(g, ox + W * 0.08, -H * 0.85, 1, H * 0.035, "#ffe08a");
    glow(g, ox, -H * 0.78, 13, "#ff8a3c", 0.12);
  }
  /* arms */
  limb(g, -W * 0.44, -H * 0.68, W * 0.12, H * 0.26, "#4a241e");
  limb(g, -W * 0.46, -H * 0.44, W * 0.15, H * 0.14, "#6a3228");
  px(g, -W * 0.46, -H * 0.44, W * 0.15, 2, C(2));
  for (let i = 0; i < 3; i++) px(g, -W * 0.46 + i * 3, -H * 0.31, 2, 4, "#2a1612");
  limb(g, W * 0.32, -H * 0.68, W * 0.12, H * 0.26, "#4a241e");
  limb(g, W * 0.3, -H * 0.44, W * 0.16, H * 0.14, "#6a3228");
  px(g, W * 0.3, -H * 0.44, W * 0.16, 2, C(2));
  /* head and visor */
  px(g, -W * 0.17, -H * 0.93, W * 0.34, H * 0.17, "#2a1410");
  px(g, -W * 0.15, -H * 0.92, W * 0.3, H * 0.14, C(1));
  px(g, -W * 0.15, -H * 0.92, W * 0.3, 2, C(3));
  px(g, -W * 0.13, -H * 0.84, W * 0.26, 3, "#160a08");
  px(g, -W * 0.1, -H * 0.835, 5, 2, "#ffe27a");
  px(g, W * 0.05, -H * 0.835, 5, 2, "#ffe27a");
  glow(g, -W * 0.07, -H * 0.83, 10, "#ffd06a", 0.3);
  glow(g, W * 0.08, -H * 0.83, 10, "#ffd06a", 0.3);
  /* mouth grill */
  px(g, -W * 0.08, -H * 0.795, W * 0.16, 2, "#1a0c08");
  for (let i = 0; i < 4; i++) px(g, -W * 0.06 + i * 4, -H * 0.795, 1, 2, "#5a2a20");
  px(g, -W * 0.18, -H * 0.88, 3, H * 0.08, C(2));
  px(g, W * 0.15, -H * 0.88, 3, H * 0.08, C(2));
  /* crown spikes */
  for (let i = -1; i <= 1; i++) {
    const sx2 = i * W * 0.11;
    px(g, sx2 - 1, -H * 0.985, 3, H * 0.06, C(2));
    px(g, sx2, -H * 1.005, 1, H * 0.05, "#ffe08a");
  }
  /* helmet horns */
  for (const s of [-1, 1]) {
    px(g, s * W * 0.18, -H * 0.95, 3, H * 0.07, C(2));
    px(g, s * W * 0.22, -H * 0.99, 3, H * 0.05, C(2));
    px(g, s * W * 0.26, -H * 1.02, 2, H * 0.04, "#ffe08a");
  }
  /* sword */
  g.save();
  g.translate(W * 0.44, -H * 0.4);
  g.rotate(0.12 + Math.sin(t * 1.2) * 0.03);
  px(g, -5, -H * 0.52, 10, H * 0.52, OUTLINE);
  px(g, -3, -H * 0.52, 6, H * 0.5, "#b8b0a0");
  px(g, -2, -H * 0.52, 2, H * 0.47, "#f4f0e0");
  px(g, 2, -H * 0.46, 1, H * 0.36, "#ff8a3c");
  px(g, 2, -H * 0.46, 1, H * 0.36, "#ff8a3c");
  px(g, -9, 0, 18, 4, "#6a3228");
  px(g, -9, 0, 18, 1, C(2));
  px(g, -2, 4, 4, 9, "#3a1c18");
  px(g, -1, 4, 1, 7, "#b08a50");
  px(g, -4, 13, 8, 3, C(2));
  for (let i = 0; i < 4; i++) px(g, -2, -H * 0.46 + i * 9, 5, 1, alpha("#ff8a3c", 0.7));
  glow(g, 0, -H * 0.38, 26, "#ff9a4a", 0.25);
  g.restore();
  /* embers, smoke and floating cinders */
  for (let i = 0; i < 9; i++) {
    const ex = -W * 0.46 + ((i * 37 + Math.sin(t * 0.5 + i) * 9) % (W * 0.92) + W * 0.92) % (W * 0.92);
    const ey = -H * (0.16 + (i % 4) * 0.16) - ((t * (9 + i) + i * 20) % 34);
    px(g, ex, ey, 2, 2, i % 2 ? "#ffd06a" : "#ff6a2a");
  }
  for (let i = 0; i < 3; i++) {
    const ox = -W * 0.62 - i * 6 + Math.sin(t * 1.4 + i) * 4;
    const oy = -H * (0.3 + i * 0.18) + Math.cos(t * 1.1 + i) * 5;
    px(g, ox, oy, 4, 3, "#3a2220");
    px(g, ox + 1, oy, 2, 1, "#8a4232");
    px(g, ox + 1, oy + 1, 1, 1, "#ff8a3c");
    px(g, W * 0.58 + i * 5, oy + 6, 3, 2, "#3a2220");
    px(g, W * 0.59 + i * 5, oy + 6, 1, 1, "#ffb347");
  }
  px(g, -W * 0.2, -H * 0.95, 3, 2, alpha("#c8b0b0", 0.35));
  px(g, -W * 0.14, -H * 1.03, 2, 2, alpha("#c8b0b0", 0.25));
}

export function drawBurrow(g, b, time) {
  const t = time + (b.seed || 0);
  g.save();
  g.translate(Math.round(b.x + b.w / 2), Math.round(b.y + b.h));
  pell(g, 0, 1, b.w * 0.5, 8, "rgba(0,0,0,.35)");
  pell(g, 0, -1, b.w * 0.42, 6, "rgba(92,68,52,.62)");
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = b.w * (0.18 + (i % 5) * 0.07);
    const x = Math.cos(a) * r + Math.sin(t * 1.8 + i) * 5;
    const y = Math.sin(a) * r * 0.26 - 3 + Math.cos(t * 1.6 + i) * 2;
    const s = 3 + (i % 3) * 2;
    g.fillStyle = `rgba(${178 + (i % 4) * 12},${150 - (i % 5) * 8},${132 + (i % 3) * 10},${0.42 + (i % 4) * 0.07})`;
    g.fillRect(Math.round(x), Math.round(y), s, s);
    g.fillStyle = "rgba(50,34,26,.35)";
    g.fillRect(Math.round(x), Math.round(y + s - 1), s, 1);
  }
  for (let i = 0; i < 5; i++) {
    const bx = -b.w * 0.3 + i * b.w * 0.15;
    const by = -6 - (i % 2) * 4;
    px(g, bx - 1, by - 1, 5, 8, "#3a2a20");
    px(g, bx, by, 3, 6, "#d8ceb4");
    px(g, bx, by, 1, 4, "#fff6dc");
  }
  glow(g, 0, -6, 34, "#ff9a4a", 0.26);
  g.restore();
}

/* ================= projectiles ================= */
export function drawProjectile(g, p, time) {
  const x = p.x + p.w / 2, y = p.y + p.h / 2;
  g.save();
  switch (p.art) {
    case "arrow": case "fire_arrow": case "bone_arrow": {
      const bow = Math.atan2(p.vy, p.vx);
      g.translate(x, y); g.rotate(bow);
      px(g, -10, -1, 16, 2, OUTLINE);
      px(g, -9, -1, 14, 1, p.art === "bone_arrow" ? "#e8dfc8" : "#c8a06a");
      px(g, 3, -2, 6, 4, OUTLINE);
      px(g, 4, -1, 4, 2, "#dfe8ee");
      px(g, -9, -3, 4, 1, p.art === "bone_arrow" ? "#e8dfc8" : "#a04a4a");
      px(g, -9, 1, 4, 1, p.art === "bone_arrow" ? "#e8dfc8" : "#a04a4a");
      if (p.art === "fire_arrow") { px(g, 2, -1, 4, 2, "#ff9a3c"); glow(g, 5, 0, 9, "#ff9a3c", 0.45); }
      break;
    }
    case "chakram": case "star": {
      g.translate(x, y); g.rotate(time * 16);
      const col = p.art === "star" ? "#ffe27a" : "#8ab85a";
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        px(g, 0, -10, 3, 10, OUTLINE);
        px(g, 1, -9, 2, 8, col);
        px(g, 1, -9, 1, 5, "#fff6c0");
      }
      pell(g, 0, 0, 4, 4, OUTLINE);
      pell(g, 0, 0, 3, 3, col);
      px(g, -1, -1, 1, 1, WHITE);
      break;
    }
    case "grenade": case "bomb": {
      g.translate(x, y); g.rotate(p.spin || 0);
      pell(g, 0, 0, 8, 8, OUTLINE);
      pell(g, 0, 0, 7, 7, p.art === "bomb" ? "#4a4e56" : "#5fc0a0");
      pell(g, -2, -2, 3, 3, p.art === "bomb" ? "#7a8088" : "#a0f0d2");
      px(g, -2, -10, 4, 4, "#8a7a5a");
      px(g, 1, -11, 2, 2, "#ffd06a");
      break;
    }
    case "gaze": {
      g.translate(x, y);
      glow(g, 0, 0, 18, "#c8b0ff", 0.5);
      pell(g, 0, 0, 9, 6, "#8a70d0");
      pell(g, 0, 0, 7, 4, "#f4f0ff");
      pell(g, 0, 0, 3, 3, "#7a5ac0");
      pell(g, 0, 0, 2, 2, "#221a3a");
      px(g, -1, -1, 1, 1, WHITE);
      break;
    }
    case "enemy_bolt": {
      g.translate(x, y);
      glow(g, 0, 0, 14, "#ff8a3c", 0.5);
      pell(g, 0, 0, 6, 6, "#c24a14");
      pell(g, 0, 0, 4, 4, "#ff9a3c");
      pell(g, 0, 0, 2, 2, "#ffe08a");
      break;
    }
    case "enemy_bone": {
      const a = Math.atan2(p.vy, p.vx);
      g.translate(x, y); g.rotate(a + time * 5);
      px(g, -8, -2, 16, 4, OUTLINE);
      px(g, -7, -1, 14, 2, "#e6ddc5");
      px(g, -9, -3, 3, 2, "#c8bea4"); px(g, -9, 1, 3, 2, "#c8bea4");
      px(g, 6, -2, 2, 2, "#fff8e8");
      break;
    }
    default: {
      const col = p.color || "#8fe7ff";
      const r = p.r || 4.5;
      g.translate(x, y);
      glow(g, 0, 0, r * 7, col, 0.55);
      pell(g, 0, 0, r * 2.2, r * 2.2, col);
      pell(g, -1, -1, r * 1.2, r * 1.2, "#ffffff");
      px(g, -r - 1, r * 1.6, 2, 3, alpha(col, 0.5));
      break;
    }
  }
  g.restore();
}

/* ================= parallax backdrop ================= */
function mountainLayer(w, h, baseY, amp, col, seed, snow) {
  const c = cv(w, h), g = ctx2d(c);
  const rng = mulberry32(seed);
  const pts = [];
  for (let x = 0; x <= w; x += 10) {
    const n = Math.sin(x * 0.007 + seed * 0.01) * 0.5 + Math.sin(x * 0.019 + seed) * 0.24 + (rng() - 0.5) * 0.14;
    pts.push([x, Math.round(baseY - (n + 0.2) * amp)]);
  }
  g.fillStyle = col;
  g.beginPath(); g.moveTo(0, h);
  for (const [x, y] of pts) g.lineTo(x, y);
  g.lineTo(w, h); g.closePath(); g.fill();
  /* lit faces */
  g.fillStyle = "rgba(255,255,255,.055)";
  for (let i = 0; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [x2, y2] = pts[i + 1];
    if (y2 < y) g.fillRect(x, y2, 10, 3);
    if (i % 5 === 0) g.fillRect(x + 3, y + 12, 2, h - y);
  }
  if (snow) {
    g.fillStyle = "rgba(240,246,255,.7)";
    for (let i = 0; i < pts.length - 1; i++) {
      const [x, y] = pts[i];
      if (y < baseY - amp * 0.45) {
        g.fillRect(x, y, 10, 2);
        if (i % 2 === 0) g.fillRect(x + 2, y + 2, 5, 2);
      }
    }
  }
  return c;
}
function hillLayer(w, h, seed) {
  const c = cv(w, h), g = ctx2d(c);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#223f36"); grad.addColorStop(1, "#101d18");
  g.fillStyle = grad;
  g.beginPath(); g.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) {
    const n = Math.sin(x * 0.011 + 2) * 0.45 + Math.sin(x * 0.034 + 1) * 0.2;
    g.lineTo(x, Math.round((150 - n * 60) / 8) * 8);
  }
  g.lineTo(w, h); g.closePath(); g.fill();
  const rng = mulberry32(seed);
  for (let i = 0; i < 130; i++) {
    const x = rng() * w;
    const hh = 28 + rng() * 90;
    const y = 155 + Math.sin(x * 0.011 + 2) * 22 + rng() * 18;
    const pine = rng() > 0.45;
    const col = rng() > 0.4 ? "rgba(7,18,14,.85)" : "rgba(12,28,22,.85)";
    g.fillStyle = col;
    if (pine) {
      g.fillRect(Math.round(x - 2), Math.round(y - 6), 4, 7);
      for (let yy = 0; yy < hh; yy += 4) {
        const half = Math.max(4, Math.round((4 + (yy / hh) * 12) / 4) * 4);
        g.fillRect(Math.round(x - half), Math.round(y - hh + yy), half * 2, 4);
      }
    } else {
      const r = 8 + rng() * 10;
      g.fillRect(Math.round(x - 2), Math.round(y - hh - r), 4, Math.round(hh + r));
      for (let yy = -r; yy < r; yy += 4) {
        const ww = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy)) / 4) * 4;
        g.fillRect(Math.round(x - ww), Math.round(y - hh + yy), ww * 2, 4);
      }
    }
  }
  g.fillStyle = "rgba(255,230,160,.10)";
  for (let x = 0; x < w; x += 26) g.fillRect(x, 152 - Math.sin(x * 0.011 + 2) * 60, 12, 2);
  return c;
}
export function makeBackdrop(seed) {
  const rng = mulberry32(seed + 99);
  const mountains = cv(1600, 420);
  const mg = ctx2d(mountains);
  mg.drawImage(mountainLayer(1600, 420, 268, 100, "#223450", seed + 1, false), 0, 0);
  mg.drawImage(mountainLayer(1600, 420, 315, 88, "#2b405a", seed + 2, true), 0, 0);
  mg.drawImage(mountainLayer(1600, 420, 360, 74, "#344b66", seed + 3, false), 0, 0);
  mg.fillStyle = "rgba(210,225,245,.08)";
  for (let y = 300; y < 420; y += 18) mg.fillRect(0, y, 1600, 6);
  const hills = hillLayer(1600, 300, seed + 7);
  const clouds = [];
  for (let i = 0; i < 12; i++) {
    clouds.push({ x: rng() * 1600, y: 22 + rng() * 150, s: 0.6 + rng() * 1.3, a: 0.26 + rng() * 0.24 });
  }
  return { mountains, hills, clouds };
}

export function drawCloud(g, c, x, y, scale, color) {
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.scale(scale, scale);
  g.globalAlpha = c.a;
  const shadowCol = shade(color, -30);
  const puff = (dx, dy, r, col) => {
    for (let yy = -r; yy < r; yy += 4) {
      const w = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy)) / 4) * 4;
      g.fillStyle = col;
      g.fillRect(Math.round(dx - w), Math.round(dy + yy), w * 2, 4);
    }
  };
  puff(0, 2, 22, shadowCol); puff(26, -4, 17, shadowCol); puff(46, 4, 19, shadowCol);
  puff(0, 0, 22, color); puff(24, -7, 18, color); puff(44, 2, 20, color); puff(20, 9, 17, color);
  puff(-2, -6, 12, alpha(WHITE, 0.55));
  puff(20, -13, 10, alpha(WHITE, 0.45));
  g.fillStyle = alpha(color, 0.55);
  g.fillRect(4, 18, 36, 4);
  g.restore();
}

/* minimap colour, one per tile */
export function mapColor(id) {
  const t = TILES[id];
  if (!t) return "#0b1018";
  if (id === T.WATER) return "#2a5f98";
  if (id === T.LAVA) return "#c24d14";
  if (id === T.TORCH || id === T.LANTERN || id === T.LIFE_CRYSTAL) return "#ffd06a";
  if (id === T.LEAVES || id === T.GRASS || id === T.GLADE_GRASS || id === T.ASH_GRASS) return shade(t.c1, 10);
  if (id === T.HELLSTONE) return "#ff7a3c";
  return t.c1;
}

/* An ornate frame, used by dialogs and the item tooltip. */
export function framePath(g, x, y, w, h, r = 8) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}
