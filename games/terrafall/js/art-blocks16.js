/* Terrafall — 16x16 ground-block art.
   One art pixel is one world pixel. The old 8x8 generator stays in art.js
   for reference; this file carries the finer detail. */
import { T } from "./content.js";

const TS = 16;
const OUTLINE = "rgba(12,9,14,.72)";

function cv(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function ctx2d(c) {
  const x = c.getContext("2d");
  x.imageSmoothingEnabled = false;
  return x;
}
function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(hex, amt) {
  const [r, g, b] = rgb(hex);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function alpha(hex, a) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeBlock16(t, mask, variant) {
  const c = cv(TS, TS), g = ctx2d(c);
  const f = (x, y, w = 1, h = 1, col = t.c1) => {
    g.fillStyle = col;
    g.fillRect(Math.floor(x), Math.floor(y), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));
  };
  const rng = mulberry32(t.id * 613 + variant * 97 + 5);
  const openN = !!(mask & 1), openE = !!(mask & 2), openS = !!(mask & 4), openW = !!(mask & 8);
  const c1 = t.c1, c2 = t.c2, c3 = t.c3;
  const v = variant % 4;
  const dot = (x, y, col) => f(x, y, 1, 1, col);

  const rim = (grass = false) => {
    if (grass) {
      if (openW) { f(0, 0, 1, 7, OUTLINE); f(0, 7, 1, 8, alpha(c2, 0.35)); }
      if (openE) { f(15, 0, 1, 7, OUTLINE); f(15, 7, 1, 8, alpha(c2, 0.35)); }
      if (openS) f(0, 15, 16, 1, OUTLINE);
    } else {
      if (openN) { f(0, 0, 16, 1, OUTLINE); f(1, 1, 14, 1, alpha(c3, 0.4)); }
      if (openS) { f(0, 15, 16, 1, OUTLINE); f(0, 14, 16, 1, alpha(c2, 0.45)); }
      if (openW) { f(0, 0, 1, 16, OUTLINE); f(1, 1, 1, 14, alpha(c2, 0.35)); }
      if (openE) { f(15, 0, 1, 16, OUTLINE); f(14, 1, 1, 14, alpha(c2, 0.35)); }
    }
  };

  const dirt = () => {
    f(0, 0, 16, 16, c1);
    for (let y = 4; y < 16; y += 5) {
      for (let x = 0; x < 16; x += 2) if (rng() > 0.45) f(x, y, 2, 1, alpha(c2, 0.22));
    }
    for (let i = 0; i < 26; i++) {
      const col = i % 6 === 0 ? c3 : i % 3 === 0 ? c2 : shade(c1, i % 2 ? 7 : -7);
      dot((rng() * 16) | 0, 2 + ((rng() * 14) | 0), col);
    }
    for (let i = 0; i < 4; i++) {
      const x = (rng() * 13) | 0, y = 4 + ((rng() * 10) | 0);
      f(x, y, 2, 1, c3);
      f(x, y + 1, 2, 1, alpha(c2, 0.5));
    }
  };

  const grass = (turf, dark, light) => {
    dirt();
    for (let x = 0; x < 16; x++) {
      const h = 3 + ((x * 5 + v * 3) % 3);
      f(x, 0, 1, h, turf);
      f(x, h - 1, 1, 1, dark);
      if ((x + v) % 4 === 0) f(x, 0, 1, 2, light);
      if ((x + v) % 5 === 0) f(x, 0, 1, 1, shade(light, 20));
    }
    for (let i = 0; i < 8; i++) {
      const x = (rng() * 16) | 0;
      f(x, 0, 1, 1 + ((rng() * 2) | 0), i % 2 ? light : turf);
    }
    for (let i = 0; i < 4; i++) dot((rng() * 14) | 0, 4 + ((rng() * 4) | 0), alpha(dark, 0.6));
    rim(true);
  };

  const stone = () => {
    f(0, 0, 16, 16, c1);
    for (let i = 0; i < 5; i++) {
      const x = (rng() * 12) | 0, y = (rng() * 12) | 0;
      const w = 2 + ((rng() * 3) | 0), h = 2 + ((rng() * 2) | 0);
      f(x, y, w, h, i % 3 === 0 ? c3 : i % 2 ? c2 : shade(c1, 7));
      f(x, y, 1, 1, shade(c3, 18));
      f(x, y + h - 1, w, 1, alpha(c2, 0.5));
    }
    for (let i = 0; i < 4; i++) {
      let x = 2 + ((rng() * 11) | 0), y = 2 + ((rng() * 10) | 0);
      for (let k = 0; k < 4; k++) {
        dot(x, y, alpha(c2, 0.8));
        x += rng() > 0.5 ? 1 : -1;
        y += 1;
      }
    }
    for (let i = 0; i < 12; i++) dot((rng() * 16) | 0, (rng() * 16) | 0, i % 2 ? alpha(c3, 0.4) : alpha(c2, 0.5));
  };

  const ore = (gem) => {
    stone();
    const spots = [[2, 3], [9, 4], [5, 10], [11, 11]];
    for (let i = 0; i < 3; i++) {
      const [sx, sy] = spots[(v + i) % 4];
      f(sx, sy, 3, 2, shade(gem, -70));
      f(sx, sy, 2, 1, gem);
      f(sx + 1, sy + 1, 1, 1, shade(gem, 45));
      f(sx, sy + 1, 1, 1, shade(gem, 15));
    }
  };

  const plank = () => {
    f(0, 0, 16, 16, c1);
    for (const y of [0, 4, 8, 12]) {
      f(0, y, 16, 1, shade(c2, -8));
      f(0, y + 1, 16, 1, alpha(c3, 0.45));
    }
    f(v % 2 === 0 ? 6 : 11, 0, 1, 16, alpha(c2, 0.5));
    for (let i = 0; i < 7; i++) dot((rng() * 16) | 0, (rng() * 16) | 0, i % 2 ? alpha(c3, 0.45) : alpha(c2, 0.35));
    rim();
  };

  const brick = () => {
    f(0, 0, 16, 16, c2);
    for (let row = 0; row < 4; row++) {
      const y = row * 4;
      for (let col = -1; col < 3; col++) {
        const x = col * 8 + (row % 2 ? 4 : 0);
        f(x + 1, y + 1, 6, 2, c1);
        f(x + 1, y + 1, 6, 1, c3);
        f(x + 1, y + 2, 6, 1, shade(c1, -8));
      }
    }
    rim();
  };

  switch (t.id) {
    case T.DIRT: { dirt(); rim(); break; }
    case T.GRASS: { grass(c1, c2, c3); break; }
    case T.ASH_GRASS: { grass(c1, c2, c3); break; }
    case T.GLADE_GRASS: { grass(c1, c2, c3); break; }
    case T.STONE: { stone(); rim(); break; }
    case T.ASHSTONE: { stone(); rim(); break; }
    case T.COPPER: case T.IRON: case T.SILVER: case T.GOLD: case T.AETHER: case T.SUNSTEEL: {
      const gem = t.id === T.COPPER ? "#e09a62" : t.id === T.IRON ? "#dbe4ee"
        : t.id === T.SILVER ? "#f2fbff" : t.id === T.GOLD ? "#ffdf6a"
          : t.id === T.AETHER ? "#c9a6ff" : "#ffe873";
      ore(gem);
      rim();
      break;
    }
    case T.WOOD: case T.GLADE_WOOD: {
      f(0, 0, 16, 16, c1);
      for (const x of [2, 6, 9, 13]) {
        f(x, 0, 1, 16, alpha(c2, 0.75));
        f(x + 1, 0, 1, 16, alpha(c3, 0.25));
      }
      for (let y = 0; y < 16; y += 4) f(0, y, 16, 1, alpha(c2, 0.18));
      for (let i = 0; i < 4; i++) {
        const x = (rng() * 13) | 0, y = (rng() * 13) | 0;
        f(x, y, 2, 1, c3);
        f(x, y, 1, 2, c2);
      }
      rim();
      break;
    }
    case T.LEAVES: {
      f(0, 0, 16, 16, c1);
      for (let i = 0; i < 16; i++) {
        const x = (rng() * 14) | 0, y = (rng() * 14) | 0;
        f(x, y, 2, 2, i % 4 === 0 ? c3 : i % 2 ? c2 : shade(c1, 10));
        f(x, y, 1, 1, alpha(c3, 0.5));
      }
      for (let i = 0; i < 9; i++) dot((rng() * 16) | 0, (rng() * 16) | 0, alpha(c2, 0.6));
      if (openN) { for (let x = 0; x < 16; x += 2) if (rng() > 0.3) g.clearRect(x, 0, 1, 1); f(1, 1, 14, 1, alpha(c3, 0.5)); }
      if (openS) { for (let x = 0; x < 16; x += 2) if (rng() > 0.4) g.clearRect(x, 15, 1, 1); f(0, 14, 16, 1, alpha(c2, 0.6)); }
      if (openW) { for (let y = 0; y < 16; y += 2) if (rng() > 0.4) g.clearRect(0, y, 1, 1); f(1, 0, 1, 16, alpha(c2, 0.4)); }
      if (openE) { for (let y = 0; y < 16; y += 2) if (rng() > 0.4) g.clearRect(15, y, 1, 1); f(14, 0, 1, 16, alpha(c2, 0.4)); }
      break;
    }
    case T.SAND: {
      f(0, 0, 16, 16, c1);
      for (let y = 2; y < 16; y += 5) for (let x = 0; x < 16; x += 3) if (rng() > 0.4) f(x, y, 2, 1, alpha(c2, 0.25));
      for (let i = 0; i < 22; i++) dot((rng() * 16) | 0, (rng() * 16) | 0, i % 4 === 0 ? c3 : shade(c1, i % 2 ? 10 : -12));
      rim();
      break;
    }
    case T.SANDSTONE: {
      f(0, 0, 16, 16, c1);
      for (let y = 3; y < 16; y += 4) {
        f(0, y, 16, 1, alpha(c2, 0.5));
        f(0, y + 1, 16, 1, alpha(c3, 0.35));
      }
      for (let i = 0; i < 5; i++) f((rng() * 13) | 0, (rng() * 14) | 0, 2, 1, alpha(c2, 0.35));
      rim();
      break;
    }
    case T.CLAY: {
      f(0, 0, 16, 16, c1);
      for (let i = 0; i < 18; i++) {
        const x = (rng() * 14) | 0, y = (rng() * 14) | 0;
        f(x, y, 2, 1, i % 3 === 0 ? c2 : alpha(c2, 0.5));
      }
      for (let i = 0; i < 10; i++) dot((rng() * 16) | 0, (rng() * 16) | 0, alpha(c3, 0.5));
      rim();
      break;
    }
    case T.ASH: {
      f(0, 0, 16, 16, c1);
      for (let i = 0; i < 24; i++) dot((rng() * 16) | 0, (rng() * 16) | 0, i % 3 === 0 ? c3 : alpha(c2, 0.5));
      for (let i = 0; i < 4; i++) f((rng() * 13) | 0, (rng() * 13) | 0, 2, 2, alpha(c2, 0.3));
      rim();
      break;
    }
    case T.PLANK: { plank(); break; }
    case T.ROOF: {
      f(0, 0, 16, 16, c1);
      for (let row = 0; row < 8; row++) {
        const y = row * 2;
        f(0, y, 16, 1, shade(c2, -8));
        f(0, y + 1, 16, 1, row % 2 ? shade(c1, 8) : c1);
        for (let x = row % 2 ? 2 : 0; x < 16; x += 4) f(x, y, 1, 2, alpha(c2, 0.5));
      }
      f(0, 0, 16, 1, alpha(c3, 0.5));
      for (let x = 0; x < 16; x += 2) f(x, 15, 1, 1, x % 4 ? c2 : c3);
      break;
    }
    case T.BRICK: { brick(); break; }
    case T.DUNGEON_BRICK: {
      brick();
      for (let i = 0; i < 5; i++) dot((rng() * 16) | 0, (rng() * 16) | 0, alpha("#7fd4e4", 0.35));
      break;
    }
    case T.GLASS: {
      g.clearRect(0, 0, 16, 16);
      f(0, 0, 16, 16, alpha(c1, 0.35));
      f(0, 0, 16, 1, c2); f(0, 15, 16, 1, c2); f(0, 0, 1, 16, c2); f(15, 0, 1, 16, c2);
      f(3, 3, 1, 8, alpha(c3, 0.8)); f(4, 2, 1, 8, alpha(c3, 0.5)); f(11, 5, 1, 6, alpha(c3, 0.4));
      break;
    }
    case T.HELLSTONE: {
      f(0, 0, 16, 16, c1);
      for (let i = 0; i < 6; i++) {
        const x = (rng() * 12) | 0, y = (rng() * 12) | 0;
        f(x, y, 3, 2, c2);
        dot(x, y, c3);
        f(x + 2, y + 1, 1, 1, shade(c3, 20));
      }
      for (let i = 0; i < 4; i++) {
        let x = 2 + ((rng() * 11) | 0), y = 2 + ((rng() * 10) | 0);
        for (let k = 0; k < 3; k++) { dot(x, y, c3); x += rng() > 0.5 ? 1 : -1; y += 1; }
      }
      rim();
      break;
    }
    case T.OBSIDIAN: {
      f(0, 0, 16, 16, c1);
      for (let i = 0; i < 5; i++) {
        const x = (rng() * 11) | 0, y = (rng() * 11) | 0;
        f(x, y, 2, 3, c2);
        f(x, y, 1, 2, c3);
        dot(x + 1, y + 1, alpha(c3, 0.6));
      }
      rim();
      break;
    }
    case T.BEDROCK: {
      f(0, 0, 16, 16, c1);
      for (let i = 0; i < 22; i++) f((rng() * 14) | 0, (rng() * 14) | 0, 1 + ((rng() * 2) | 0), 1, i % 2 ? c2 : c3);
      f(0, 0, 16, 1, "#141218");
      break;
    }
    case T.EMBER_BRICK: {
      f(0, 0, 16, 16, c2);
      for (let row = 0; row < 4; row++) {
        const y = row * 4;
        for (let col = -1; col < 3; col++) {
          const x = col * 8 + (row % 2 ? 4 : 0);
          f(x + 1, y + 1, 6, 2, c1);
          f(x + 1, y + 1, 6, 1, c3);
          f(x + 1, y + 2, 6, 1, shade(c1, -8));
        }
      }
      for (let i = 0; i < 6; i++) dot((rng() * 16) | 0, (rng() * 16) | 0, alpha(c3, 0.5));
      rim();
      break;
    }
    case T.DAWNSTONE: {
      f(0, 0, 16, 16, c1);
      for (let i = 0; i < 6; i++) {
        const x = (rng() * 12) | 0, y = (rng() * 12) | 0;
        f(x, y, 3, 2, alpha(c2, 0.5));
        f(x, y, 2, 1, c3);
        dot(x + 2, y + 1, "#fff8e0");
      }
      for (let i = 0; i < 10; i++) dot((rng() * 16) | 0, (rng() * 16) | 0, alpha(c3, 0.4));
      rim();
      break;
    }
    case T.EMBER_ORE: {
      ore("#ff9a4a");
      rim();
      break;
    }
    case T.ROOT: {
      f(0, 0, 16, 16, c2);
      for (let i = 0; i < 5; i++) {
        const x = 1 + ((rng() * 14) | 0);
        f(x, 0, 2, 16, c1);
        f(x, 0, 1, 16, alpha(c3, 0.45));
        for (let y = 2; y < 16; y += 4) dot(x + (rng() > 0.5 ? 1 : -1), y, c2);
      }
      rim();
      break;
    }
    case T.EMBER_ALTAR: {
      g.clearRect(0, 0, 16, 16);
      f(1, 14, 14, 2, "#241010");
      f(2, 10, 12, 5, "#3a1a14");
      f(2, 10, 12, 1, c2);
      f(3, 9, 10, 2, c1);
      f(4, 8, 8, 2, c3);
      f(5, 7, 6, 2, "#ff8a3c");
      f(6, 4, 4, 4, "#ffd06a");
      f(7, 3, 2, 3, "#fff0a6");
      dot(6, 3, "#ff8a3c");
      dot(9, 3, "#ff8a3c");
      break;
    }
    case T.DAWN_ALTAR: {
      g.clearRect(0, 0, 16, 16);
      f(1, 14, 14, 2, "#4a3a10");
      f(2, 10, 12, 5, "#6a5420");
      f(3, 9, 10, 2, c2);
      f(4, 7, 8, 3, c1);
      f(5, 5, 6, 3, c3);
      f(6, 3, 4, 4, "#fff8e0");
      f(7, 2, 2, 2, "#ffffff");
      dot(5, 4, c3);
      dot(10, 4, c3);
      break;
    }
    default: {
      f(0, 0, 16, 16, c1);
      for (let i = 0; i < 20; i++) dot((rng() * 16) | 0, (rng() * 16) | 0, i % 2 ? c2 : c3);
      rim();
    }
  }
  return c;
}
