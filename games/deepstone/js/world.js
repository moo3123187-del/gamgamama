/* Deepstone — world generation, tiles, light sources and saving. */
import { TS, WORLD_W as W, WORLD_H as H, T, TILES } from "./data.js?v=6";

export function hashString(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y, s) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);

function noise2(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const u = smooth(x - xi), v = smooth(y - yi);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}
function fbm2(x, y, s, oct = 3) {
  let v = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += noise2(x * f, y * f, s + i * 31) * amp; amp *= 0.5; f *= 2; }
  return v;
}
const fbm1 = (x, s, oct = 3) => fbm2(x, 0.37, s, oct);

const GROUND_TILES = new Set([T.DIRT, T.GRASS, T.STONE, T.DEEP, T.SAND, T.SANDSTONE, T.SNOW, T.ICE]);

const LIGHT_COLOURS = {
  [T.TORCH]: "#ffb457", [T.FURNACE]: "#ff8a42", [T.CRYSTAL]: "#6fe6ff",
  [T.LAVA]: "#ff6a2a", [T.SEAL]: "#c07cff", [T.GLOWSHROOM]: "#5fe0c8", [T.CAMPFIRE]: "#ffb054"
};

export class World {
  constructor(seedStr) {
    this.seedStr = seedStr;
    this.seed = hashString(seedStr);
    this.tiles = new Uint8Array(W * H);
    this.surface = new Int16Array(W);
    this.diffs = Object.create(null);
    this.chests = new Map();      // "x,y" -> array of stacks (filled on demand)
    this.lights = new Map();      // "x,y" -> {x,y,r,i,c}
    this.campChest = null;
    this.spawn = { x: Math.floor(W / 2), y: 90 };
    this.bossRoom = { x: Math.floor(W / 2), y: 252 };
    this.generate();
    this.recomputeLightMap();
    this.updateSpawn();
  }

  idx(x, y) { return y * W + x; }
  inBounds(x, y) { return x >= 0 && x < W && y >= 0 && y < H; }
  get(x, y) {
    if (x < 0 || x >= W) return T.BEDROCK;
    if (y < 0) return T.AIR;
    if (y >= H) return T.BEDROCK;
    return this.tiles[y * W + x];
  }
  set(x, y, id, record = true) {
    if (!this.inBounds(x, y)) return;
    this.tiles[y * W + x] = id;
    this.updateLight(x, y, id);
    if (record) this.diffs[x + "," + y] = id;
    this.updateSurface(x);
  }
  solid(x, y) {
    const t = TILES[this.get(x, y)];
    return !!(t && t.solid);
  }
  isAir(x, y) { return this.get(x, y) === T.AIR; }
  tileDef(x, y) { return TILES[this.get(x, y)] || TILES[0]; }

  setRaw(x, y, id) { this.tiles[y * W + x] = id; }

  updateLight(x, y, id) {
    const key = x + "," + y;
    const def = TILES[id];
    if (def && def.light) this.lights.set(key, { x, y, r: def.light, i: 1, c: LIGHT_COLOURS[id] || "#ffcf80" });
    else this.lights.delete(key);
  }

  updateSurface(x) {
    for (let y = 0; y < H; y++) {
      if (GROUND_TILES.has(this.tiles[y * W + x])) { this.surface[x] = y; return; }
    }
    this.surface[x] = H - 1;
  }

  recomputeLightMap() {
    this.lights.clear();
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const id = this.tiles[y * W + x];
        const def = TILES[id];
        if (!def || !def.light) continue;
        // Lava covers wide floors; one light per few surface tiles is plenty and
        // stops overlapping bloom from blowing the whole cavern out to white.
        if (id === T.LAVA && (x % 3 !== 0 || this.tiles[(y - 1) * W + x] === T.LAVA)) continue;
        this.lights.set(x + "," + y, { x, y, r: def.light, i: 1, c: LIGHT_COLOURS[id] || "#ffcf80" });
      }
    }
  }

  updateSpawn() {
    const x = this.spawn.x;
    let s = this.surface[x];
    if (s < 2) s = 90;
    this.spawn.y = s;
    this.spawn.x = x;
  }

  /* ---------------- generation ---------------- */
  generate() {
    const rng = mulberry32(this.seed);
    const bumps = new Int16Array(W);
    const biome = new Uint8Array(W); // 0 forest, 1 desert, 2 snow

    for (let x = 0; x < W; x++) {
      const bn = fbm1(x * 0.006 + 4, this.seed + 11, 2);
      let b = 0;
      if (bn > 0.545) b = 1; else if (bn < 0.43) b = 2;
      biome[x] = b;
      const hilly = b === 2 ? 1.35 : b === 1 ? 0.7 : 1;
      const h = 92 + Math.sin(x * 0.013) * 6 + (fbm1(x * 0.028 + 9, this.seed + 4, 3) - 0.47) * 30 * hilly;
      bumps[x] = Math.max(20, Math.min(160, Math.round(h)));
    }
    // keep the camp in a green forest, so the first view is warm and lively
    const home = Math.floor(W / 2);
    for (let x = Math.max(0, home - 34); x < Math.min(W, home + 34); x++) biome[x] = 0;
    this.biome = biome;
    this.bumps = bumps;

    for (let x = 0; x < W; x++) {
      const h = bumps[x];
      const b = biome[x];
      const soil = 3 + Math.floor(noise2(x * 0.11, 1, this.seed + 30) * 4);
      for (let y = 0; y < H; y++) {
        let id = T.AIR;
        if (y >= h) {
          if (b === 1) {
            if (y === h) id = T.SAND;
            else if (y < h + soil + 4) id = y < h + 3 ? T.SAND : T.SANDSTONE;
            else if (y < 212) id = y < h + soil + 12 ? T.SANDSTONE : T.STONE;
            else id = T.DEEP;
          } else if (b === 2) {
            if (y === h) id = T.SNOW;
            else if (y < h + soil) id = y < h + soil - 2 ? T.SNOW : T.DIRT;
            else if (y < 212) id = T.STONE;
            else id = T.DEEP;
          } else {
            if (y === h) id = T.GRASS;
            else if (y < h + soil) id = T.DIRT;
            else if (y < 212) id = T.STONE;
            else id = T.DEEP;
          }
          if (y > 212 && y < 230) {
            const mix = noise2(x * 0.06, y * 0.06, this.seed + 21);
            if (mix > 0.52) id = T.DEEP;
          }
        }
        this.tiles[y * W + x] = id;
      }
    }

    // caves from layered noise
    for (let x = 3; x < W - 3; x++) {
      const h = bumps[x];
      for (let y = h + 6; y < H - 3; y++) {
        const n = fbm2(x * 0.043, y * 0.052, this.seed + 3, 3);
        const n2 = fbm2(x * 0.018 + 7, y * 0.03, this.seed + 51, 2);
        if (n > 0.585 && n2 > 0.44) this.tiles[y * W + x] = T.AIR;
        else if (n > 0.545 && y > 180) this.tiles[y * W + x] = T.AIR;
      }
    }

    // worm tunnels make long connected caves
    for (let w = 0; w < 170; w++) {
      let x = 10 + Math.floor(rng() * (W - 20));
      let y = 110 + Math.floor(rng() * (H - 130));
      let ang = rng() * Math.PI * 2;
      const len = 30 + Math.floor(rng() * 90);
      const rad = 1.1 + rng() * 1.5;
      for (let i = 0; i < len; i++) {
        ang += (rng() - 0.5) * 0.45;
        if (y < 106) ang = Math.abs(ang);
        x += Math.cos(ang) * 1.15;
        y += Math.sin(ang) * 0.8 + 0.12;
        if (x < 3 || x > W - 4 || y > H - 4) break;
        const r = Math.ceil(rad);
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > rad * rad) continue;
          const tx = Math.round(x) + dx, ty = Math.round(y) + dy;
          if (ty < bumps[Math.max(0, Math.min(W - 1, tx))] + 5) continue;
          this.tiles[ty * W + tx] = T.AIR;
        }
      }
    }

    // ore veins
    const vein = (tile, count, y0, y1, size) => {
      for (let i = 0; i < count; i++) {
        const cx = 4 + Math.floor(rng() * (W - 8));
        const cy = y0 + Math.floor(rng() * (y1 - y0));
        const n = 2 + Math.floor(rng() * size);
        for (let j = 0; j < n; j++) {
          const x = Math.round(cx + (rng() - 0.5) * size * 1.6);
          const y = Math.round(cy + (rng() - 0.5) * size * 1.2);
          const cur = this.tiles[y * W + x];
          if (cur === T.STONE || cur === T.DEEP || cur === T.SANDSTONE) this.tiles[y * W + x] = tile;
        }
      }
    };
    vein(T.COPPER, 240, 100, 190, 5);
    vein(T.IRON, 190, 140, 250, 5);
    vein(T.GOLD, 120, 200, 300, 5);
    vein(T.CRYSTAL, 80, 245, 312, 4);

    // lava at the bottom
    for (let x = 2; x < W - 2; x++) {
      for (let y = H - 14; y < H - 3; y++) {
        if (this.tiles[y * W + x] === T.AIR && noise2(x * 0.09, y * 0.2, this.seed + 61) > 0.46) {
          this.tiles[y * W + x] = T.LAVA;
        }
      }
    }
    for (let y = H - 3; y < H; y++) for (let x = 0; x < W; x++) this.tiles[y * W + x] = T.BEDROCK;

    // ponds near the camp and in the wild; small pools in the caves
    const homeX = this.spawn.x;
    this.makeSurfacePond(homeX + 15, 5, 3);
    for (let i = 0; i < 3; i++) {
      const px = 20 + Math.floor(rng() * (W - 40));
      if (Math.abs(px - homeX) > 32) this.makeSurfacePond(px, 4 + Math.floor(rng() * 3), 2 + Math.floor(rng() * 2));
    }
    for (let i = 0; i < 26; i++) {
      const px = 6 + Math.floor(rng() * (W - 12));
      const py = 138 + Math.floor(rng() * (H - 168));
      if (this.tiles[py * W + px] !== T.AIR || !this.solid(px, py + 1)) continue;
      if (this.tiles[(py - 1) * W + px] !== T.AIR) continue;
      let nearLava = false;
      for (let dy = -2; dy <= 2 && !nearLava; dy++) for (let dx = -4; dx <= 4; dx++) {
        if (this.inBounds(px + dx, py + dy) && this.tiles[(py + dy) * W + px + dx] === T.LAVA) { nearLava = true; break; }
      }
      if (nearLava) continue;
      this.makeCavePool(px, py, 2 + Math.floor(rng() * 3), 1 + Math.floor(rng() * 2));
    }

    // boss chamber
    this.carveBossRoom(rng);

    // trees: oaks in the forest, narrow pines in the snow, layered canopies
    let lastTree = -9;
    for (let x = 5; x < W - 5; x++) {
      const h = bumps[x];
      const top = this.tiles[h * W + x];
      const pine = top === T.SNOW;
      if (top !== T.GRASS && !pine) continue;
      if (x - lastTree < (pine ? 3 : 4)) continue;
      if (Math.abs(x - this.spawn.x) < 8) continue;
      if (rng() > (pine ? 0.2 : 0.17)) continue;
      const height = pine ? 6 + Math.floor(rng() * 5) : 4 + Math.floor(rng() * 5);
      for (let i = 1; i <= height; i++) this.tiles[(h - i) * W + x] = T.WOOD;
      const cy = h - height;
      if (pine) {
        for (let dy = 0; dy < 7; dy++) {
          const half = dy < 2 ? 2 : dy < 4 ? 1 : dy < 6 ? 1 : 0;
          for (let dx = -half; dx <= half; dx++) {
            if (dy === 6 && dx !== 0) continue;
            const tx = x + dx, ty = cy - dy;
            if (this.inBounds(tx, ty) && this.tiles[ty * W + tx] === T.AIR) this.tiles[ty * W + tx] = T.LEAVES;
          }
        }
      } else {
        const rx = 2 + (rng() < 0.45 ? 1 : 0);
        const ry = 2 + (rng() < 0.4 ? 1 : 0);
        for (let dy = -ry; dy <= 1; dy++) for (let dx = -rx; dx <= rx; dx++) {
          const d = (dx * dx) / (rx * rx + 0.6) + (dy * dy) / (ry * ry + 0.6);
          if (d > 1.05) continue;
          if (d > 0.8 && rng() < 0.35) continue;
          const tx = x + dx, ty = cy + dy;
          if (this.inBounds(tx, ty) && this.tiles[ty * W + tx] === T.AIR) this.tiles[ty * W + tx] = T.LEAVES;
        }
        // a couple of side branches
        if (rng() < 0.6) {
          const s = rng() < 0.5 ? -1 : 1;
          const bx = x + s, by = cy + 1;
          if (this.inBounds(bx, by) && this.tiles[by * W + bx] === T.AIR) this.tiles[by * W + bx] = T.WOOD;
        }
        // hanging vines
        for (let dx = -rx; dx <= rx; dx++) {
          if (rng() > 0.3) continue;
          let ty = cy + 2;
          while (ty < cy + 5 && this.inBounds(x + dx, ty) && this.tiles[ty * W + x + dx] === T.AIR) {
            this.tiles[ty * W + x + dx] = T.VINE;
            ty++;
          }
        }
      }
      lastTree = x;
    }

    // grass tufts, flowers, mushrooms
    for (let i = 0; i < 900; i++) {
      const x = 3 + Math.floor(rng() * (W - 6));
      const h = bumps[x];
      if (this.tiles[h * W + x] === T.GRASS && this.tiles[(h - 1) * W + x] === T.AIR && rng() < 0.7) {
        this.tiles[(h - 1) * W + x] = rng() < 0.16 ? T.FLOWER : T.TUFT;
      }
    }
    for (let i = 0; i < 520; i++) {
      const x = 3 + Math.floor(rng() * (W - 6));
      const y = 120 + Math.floor(rng() * 185);
      if (this.tiles[y * W + x] === T.AIR && this.tiles[(y + 1) * W + x] !== T.AIR) {
        this.tiles[y * W + x] = T.MUSHROOM;
      }
    }

    // cave dressing: hanging stalactites and glowing caps on cave floors
    for (let i = 0; i < 2600; i++) {
      const x = 4 + Math.floor(rng() * (W - 8));
      const y = 108 + Math.floor(rng() * (H - 130));
      if (this.tiles[y * W + x] !== T.AIR) continue;
      const above = this.tiles[(y - 1) * W + x];
      const below = this.tiles[(y + 1) * W + x];
      if ((above === T.STONE || above === T.DEEP || above === T.BRICK) && below === T.AIR && rng() < 0.55) {
        this.tiles[y * W + x] = T.STALACTITE;
      } else if ((below === T.STONE || below === T.DEEP || below === T.SANDSTONE) && above === T.AIR && rng() < 0.4) {
        this.tiles[y * W + x] = T.GLOWSHROOM;
      }
    }

    // caves with chests
    let placed = 0;
    for (let i = 0; i < 4000 && placed < 46; i++) {
      const x = 8 + Math.floor(rng() * (W - 16));
      const y = 112 + Math.floor(rng() * 188);
      if (this.tiles[y * W + x] !== T.AIR || this.tiles[(y - 1) * W + x] !== T.AIR) continue;
      if (this.tiles[(y + 1) * W + x] === T.AIR || this.tiles[(y + 1) * W + x] === T.LAVA) continue;
      this.tiles[y * W + x] = T.CHEST;
      this.chests.set(x + "," + y, null);
      placed++;
    }

    // camp at spawn
    const sx = this.spawn.x;
    const sy = bumps[sx];
    for (let dx = -3; dx <= 3; dx++) {
      for (let dy = 1; dy <= 5; dy++) if (this.inBounds(sx + dx, sy - dy)) this.tiles[(sy - dy) * W + sx + dx] = T.AIR;
      this.tiles[sy * W + sx + dx] = T.GRASS;
    }
    const campX = sx + 2, campY = sy - 1;
    this.tiles[campY * W + campX] = T.CHEST;
    this.chests.set(campX + "," + campY, null);
    this.campChest = { x: campX, y: campY };
    this.tiles[(sy - 1) * W + sx - 3] = T.TORCH;
    this.tiles[(sy - 1) * W + sx - 2] = T.CAMPFIRE;
    this.spawn.y = sy;

    // the sky mask: first solid tile in each column
    for (let x = 0; x < W; x++) this.updateSurface(x);
  }

  carveBossRoom(rng) {
    const cx = this.bossRoom.x, cy = this.bossRoom.y;
    const hw = 17, hh = 8;
    for (let x = cx - hw - 2; x <= cx + hw + 2; x++) {
      for (let y = cy - hh - 2; y <= cy + hh + 2; y++) {
        if (!this.inBounds(x, y)) continue;
        const edge = Math.abs(x - cx) > hw || Math.abs(y - cy) > hh;
        this.tiles[y * W + x] = edge ? T.BRICK : T.AIR;
      }
    }
    for (let x = cx - hw; x <= cx + hw; x++) {
      this.tiles[(cy + hh) * W + x] = T.BRICK;
      this.tiles[(cy + hh + 1) * W + x] = T.BRICK;
      this.tiles[(cy + hh + 2) * W + x] = T.BRICK;
    }
    this.tiles[(cy + hh - 1) * W + cx] = T.SEAL;
    this.tiles[(cy + hh - 1) * W + cx - 6] = T.TORCH;
    this.tiles[(cy + hh - 1) * W + cx + 6] = T.TORCH;
    for (let i = 0; i < 6; i++) {
      const x = cx - hw + 2 + Math.floor(rng() * (hw * 2 - 4));
      const y = cy + hh - 1;
      this.tiles[y * W + x] = T.CRYSTAL;
    }
    for (let i = 0; i < 8; i++) {
      const x = cx - hw + 2 + Math.floor(rng() * (hw * 2 - 4));
      const y = cy - hh + 1;
      if (this.tiles[y * W + x] === T.AIR) this.tiles[y * W + x] = T.STALACTITE;
    }
    for (let i = 0; i < 4; i++) {
      const x = cx - hw + 3 + Math.floor(rng() * (hw * 2 - 6));
      const y = cy + hh - 1;
      if (this.tiles[y * W + x] === T.AIR) this.tiles[y * W + x] = T.GLOWSHROOM;
    }
  }

  /* ---------------- water ---------------- */
  makeSurfacePond(cx, halfW = 5, depth = 3) {
    cx = Math.max(halfW + 5, Math.min(W - halfW - 5, cx | 0));
    const level = this.bumps[cx];
    if (level < 8 || level > H - 24) return;
    const left = cx - halfW, right = cx + halfW;
    for (let x = left; x <= right; x++) {
      const edge = Math.abs(x - cx) / Math.max(1, halfW);
      const d = Math.max(1, Math.round(depth * (1 - edge * 0.36)));
      for (let y = level - 2; y < level; y++) if (this.inBounds(x, y)) this.tiles[y * W + x] = T.AIR;
      for (let y = level; y <= level + d; y++) if (this.inBounds(x, y)) this.tiles[y * W + x] = T.WATER;
      const fy = level + d + 1;
      if (this.inBounds(x, fy)) {
        const cur = this.tiles[fy * W + x];
        if (cur === T.AIR || cur === T.WATER) this.tiles[fy * W + x] = edge > 0.72 ? T.SAND : T.DIRT;
      }
      if (this.inBounds(x, fy + 1)) {
        const cur2 = this.tiles[(fy + 1) * W + x];
        if (cur2 === T.AIR || cur2 === T.WATER) this.tiles[(fy + 1) * W + x] = T.STONE;
      }
    }
  }

  makeCavePool(x, y, halfW = 3, depth = 2) {
    for (let dx = -halfW; dx <= halfW; dx++) {
      const edge = Math.abs(dx) / Math.max(1, halfW);
      const d = Math.max(1, depth - (edge > 0.66 ? 1 : 0));
      for (let dy = 0; dy <= d; dy++) {
        const tx = x + dx, ty = y - dy;
        if (!this.inBounds(tx, ty)) continue;
        if (this.tiles[ty * W + tx] === T.AIR) this.tiles[ty * W + tx] = T.WATER;
      }
      const fy = y + 1;
      if (this.inBounds(x + dx, fy)) {
        const cur = this.tiles[fy * W + x + dx];
        if (cur === T.AIR || cur === T.WATER) this.tiles[fy * W + x + dx] = T.STONE;
      }
    }
  }

  /* ---------------- save ---------------- */
  applyDiffs(diffs) {
    if (!diffs) return;
    for (const key in diffs) {
      const [x, y] = key.split(",").map(Number);
      if (this.inBounds(x, y)) this.tiles[y * W + x] = diffs[key] | 0;
    }
    for (let x = 0; x < W; x++) this.updateSurface(x);
    this.recomputeLightMap();
  }

  depthOf(px) { return Math.max(0, Math.floor(px / TS) - this.surface[Math.max(0, Math.min(W - 1, Math.floor(px / TS)))]); }

  depthAt(tx, ty) { return ty - this.surface[Math.max(0, Math.min(W - 1, tx))]; }
}
