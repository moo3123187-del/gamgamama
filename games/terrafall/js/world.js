/* Terrafall — world generation, tiles, light and the terrain renderer. */
import {
  T, TILES, W, WALLS, SOLID, OPAQUE, LOOT, ITEMS,
} from "./content.js";
import {
  TS, tileset, wallset, drawTile, drawObject, glow, makeBackdrop, drawCloud, shade, mapColor,
} from "./art.js";
import {
  WORLD_W, WORLD_H, clamp, lerp, mulberry32, hash2, fbm, noise2, randInt, pick, aabb,
} from "./util.js";

const idx = (x, y) => y * WORLD_W + x;

export const BIOME = { HEART: 0, ASH: 1, GLADE: 2 };

export class World {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.w = WORLD_W;
    this.h = WORLD_H;
    this.tiles = new Uint16Array(WORLD_W * WORLD_H);
    this.walls = new Uint8Array(WORLD_W * WORLD_H);
    this.surface = new Int16Array(WORLD_W);
    this.biome = new Uint8Array(WORLD_W);
    this.skyTop = new Int16Array(WORLD_W);
    this.openDoors = new Set();
    this.chests = new Map();
    this.edits = new Map();
    this.spawn = { x: 525 * TS, y: 100 * TS };
    this.backdrop = makeBackdrop(this.seed);
    this.npcGuide = null;
    this.archiveX = 0;
    this.emberFortress = null;
    this.dawnShrine = null;
    this.weather = 0;
    this._light = null;
    this._lightCanvas = document.createElement("canvas");
    this._lightCtx = this._lightCanvas.getContext("2d");
    this._lightCtx.imageSmoothingEnabled = false;
    this._glows = [];
  }

  get(x, y) {
    if (x < 0 || x >= this.w) return T.BEDROCK;
    if (y < 0) return T.AIR;
    if (y >= this.h) return T.BEDROCK;
    return this.tiles[y * this.w + x];
  }
  getWall(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return 0;
    return this.walls[y * this.w + x];
  }
  biomeAt(x) {
    if (x < 0) return BIOME.ASH;
    if (x >= this.w) return BIOME.GLADE;
    return this.biome[x];
  }
  /* true if a tile is within radiusTiles of a world-pixel point */
  nearTile(x, y, tile, radiusTiles = 8) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    for (let yy = ty - radiusTiles; yy <= ty + radiusTiles; yy++) {
      for (let xx = tx - radiusTiles; xx <= tx + radiusTiles; xx++) {
        if (this.get(xx, yy) === tile) return true;
      }
    }
    return false;
  }
  /* Old saves applied their edits after generation. Put the two endgame
     altars back if an old tunnel or chest removed them. */
  ensureEndgameShrines() {
    const place = (pos, altar, floor) => {
      if (!pos) return;
      const tx = Math.floor(pos.x / TS), ty = Math.floor(pos.y / TS);
      if (this.get(tx, ty) !== altar) this.tiles[idx(tx, ty)] = altar;
      if (!this.solidRaw(tx, ty + 1)) this.tiles[idx(tx, ty + 1)] = floor;
      this.walls[idx(tx, ty)] = W.ASH;
    };
    place(this.emberFortress, T.EMBER_ALTAR, T.EMBER_BRICK);
    place(this.dawnShrine, T.DAWN_ALTAR, T.DAWNSTONE);
  }
  solidRaw(x, y) {
    const t = this.get(x, y);
    if (t === T.DOOR) {
      if (this.openDoors.has(x + "," + y)) return false;
      return true;
    }
    return !!(TILES[t] && TILES[t].solid);
  }
  platformAt(x, y) {
    const t = this.get(x, y);
    return !!(TILES[t] && TILES[t].platform);
  }
  liquidAt(x, y) {
    const t = this.get(x, y);
    return TILES[t] ? TILES[t].liquid : null;
  }
  lightSourceAt(x, y) {
    const t = this.get(x, y);
    return TILES[t] ? TILES[t].light : 0;
  }

  set(x, y, t, wall = null, record = true) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    const i = y * this.w + x;
    const old = this.tiles[i];
    if (old === T.CHEST && t !== T.CHEST) this.chests.delete(x + "," + y);
    if (t === T.CHEST && old !== T.CHEST && !this.chests.has(x + "," + y)) this.chests.set(x + "," + y, []);
    this.tiles[i] = t;
    if (wall !== null) this.walls[i] = wall;
    if (old === T.DOOR || t === T.DOOR) {
      this.openDoors.delete(x + "," + y);
      this.openDoors.delete(x + "," + (y - 1));
      this.openDoors.delete(x + "," + (y + 1));
    }
    this.updateSkyTop(x);
    if (record) this.edits.set(x + "," + y, [t, this.walls[i]]);
  }
  setWall(x, y, wall, record = true) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    this.walls[y * this.w + x] = wall;
    if (record) this.edits.set(x + "," + y, [this.tiles[y * this.w + x], wall]);
  }
  updateSkyTop(x) {
    for (let y = 0; y < this.h - 2; y++) {
      const t = this.get(x, y);
      if (OPAQUE[t]) { this.skyTop[x] = y; return; }
    }
    this.skyTop[x] = this.h;
  }
  toggleDoor(x, y) {
    let ty = y;
    if (this.get(x, y + 1) === T.DOOR) ty = y + 1;
    else if (this.get(x, y - 1) === T.DOOR) ty = y - 1;
    if (this.get(x, ty) !== T.DOOR) return false;
    const k = x + "," + ty;
    if (this.openDoors.has(k)) this.openDoors.delete(k);
    else this.openDoors.add(k);
    return true;
  }

  /* ================= generation ================= */
  generate() {
    const rng = mulberry32(this.seed);
    const w = this.w, h = this.h;
    const surf = this.surface;

    for (let x = 0; x < w; x++) {
      const n = fbm(x * 0.006, 0.5, this.seed, 4);
      const n2 = fbm(x * 0.03, 4.5, this.seed + 7, 3);
      let base = 104 + (n - 0.5) * 46 + (n2 - 0.5) * 8;
      /* softer land around the starting camp */
      const dc = Math.abs(x - 525) / 110;
      if (dc < 1) base = lerp(104, base, dc * dc * (3 - 2 * dc));
      /* Ashlands roll low, the Glade rises a little */
      this.biome[x] = x < 205 ? BIOME.ASH : x > 845 ? BIOME.GLADE : BIOME.HEART;
      if (this.biome[x] === BIOME.ASH) base += 4;
      if (this.biome[x] === BIOME.GLADE) base -= 5;
      surf[x] = Math.round(base);
    }
    /* blend biome borders */
    for (let x = 1; x < w; x++) {
      if (Math.abs(surf[x] - surf[x - 1]) > 6) surf[x] = surf[x - 1] + Math.sign(surf[x] - surf[x - 1]) * 3;
    }

    const stoneTop = (x) => surf[x] + 9 + Math.floor(noise2(x * 0.05, 9, this.seed) * 8);

    for (let x = 0; x < w; x++) {
      const s = surf[x];
      const b = this.biome[x];
      const st = stoneTop(x);
      for (let y = 0; y < h; y++) {
        let t = T.AIR;
        if (y === s) t = b === BIOME.ASH ? T.ASH_GRASS : b === BIOME.GLADE ? T.GLADE_GRASS : T.GRASS;
        else if (y > s && y <= st) t = T.DIRT;
        else if (y > st) t = T.STONE;
        if (y > 262) t = y > 292 ? T.BEDROCK : T.ASHSTONE;
        if (y >= h - 3) t = T.BEDROCK;
        this.tiles[idx(x, y)] = t;
      }
    }

    /* beaches and clay */
    for (let x = 0; x < w; x++) {
      const s = surf[x];
      if ((x > 330 && x < 365) || (x > 660 && x < 685)) {
        for (let y = s; y < s + 4; y++) this.tiles[idx(x, y)] = T.SAND;
        for (let y = s + 4; y < s + 9; y++) if (this.tiles[idx(x, y)] === T.DIRT) this.tiles[idx(x, y)] = T.SANDSTONE;
      }
      const clay = fbm(x * 0.08, 0.2, this.seed + 51, 2);
      if (clay > 0.66) {
        for (let y = s + 2; y < s + 8; y++) if (this.tiles[idx(x, y)] === T.DIRT) this.tiles[idx(x, y)] = T.CLAY;
      }
    }

    /* caves: two noise patterns make wide caverns and narrow tunnels */
    for (let x = 2; x < w - 2; x++) {
      const s = surf[x];
      for (let y = s + 5; y < 292; y++) {
        const big = fbm(x * 0.033, y * 0.045, this.seed + 31, 3);
        const tun = Math.abs(fbm(x * 0.02, y * 0.055, this.seed + 44, 2) - 0.5);
        const depth = y / 292;
        const cut = big > 0.61 - depth * 0.05 || tun < 0.030 + depth * 0.012;
        if (cut && y > s + 8) this.tiles[idx(x, y)] = T.AIR;
        if (y > 266 && noise2(x * 0.03, y * 0.05, this.seed + 71) > 0.55) {
          this.tiles[idx(x, y)] = T.AIR;
        }
      }
    }
    /* small surface pockets and ponds */
    for (let i = 0; i < 26; i++) {
      const x = randInt(rng, 20, w - 20);
      if (Math.abs(x - 525) < 40) continue;
      const y = surf[x] + randInt(rng, 5, 20);
      if (this.tiles[idx(x, y)] === T.AIR) continue;
      const rx = randInt(rng, 2, 5), ry = randInt(rng, 1, 2);
      for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) {
        if (xx * xx / (rx * rx) + yy * yy / (ry * ry) < 1) this.tiles[idx(clamp(x + xx, 1, w - 2), clamp(y + yy, 1, h - 2))] = T.AIR;
      }
    }
    this.addPonds(rng);
    this.addOres(rng);
    this.addUnderworld(rng);

    /* walls behind underground: dirt near the top, stone deeper */
    for (let x = 0; x < w; x++) {
      for (let y = surf[x] + 1; y < h; y++) {
        if (this.tiles[idx(x, y)] === T.AIR) {
          this.walls[idx(x, y)] = y < stoneTop(x) + 2 ? W.DIRT : W.STONE;
        }
      }
    }

    this.makeTrees(rng);
    this.makeCabin();
    this.makeArchive(rng);
    this.addLifeCrystals(rng);
    this.addChests(rng);
    this.makePlants(rng);
    /* Build the endgame fortress last, so no cave, chest or plant pass
       overwrites its rooms or its altar. */
    this.makeEmberFortress(rng);

    for (let x = 0; x < w; x++) this.updateSkyTop(x);
    return this;
  }

  addPonds(rng) {
    for (let i = 0; i < 14; i++) {
      const x = randInt(rng, 20, this.w - 20);
      const s = this.surface[x];
      const y = s + randInt(rng, 10, 50);
      if (y < 150) continue;
      let floor = y;
      while (floor < 280 && this.get(x, floor) === T.AIR) floor++;
      if (floor >= 280) continue;
      const depth = randInt(rng, 2, 5);
      for (let yy = floor - depth; yy < floor; yy++) {
        for (let xx = x - randInt(rng, 2, 4); xx <= x + randInt(rng, 2, 4); xx++) {
          if (this.get(xx, yy) === T.AIR) this.tiles[idx(xx, yy)] = T.WATER;
        }
      }
      this.walls[idx(x, floor)] = W.DIRT;
    }
  }

  addOres(rng) {
    const veins = [
      [T.COPPER, 240, 70, 200, 3, 6], [T.IRON, 200, 110, 240, 2, 5],
      [T.SILVER, 150, 170, 270, 2, 4], [T.GOLD, 110, 200, 285, 2, 4],
      [T.AETHER, 90, 215, 288, 2, 3], [T.SUNSTEEL, 70, 265, 291, 2, 3],
      [T.HELLSTONE, 190, 264, 291, 2, 4], [T.EMBER_ORE, 90, 266, 291, 2, 3],
    ];
    for (const [tile, count, minY, maxY, minN, maxN] of veins) {
      for (let i = 0; i < count; i++) {
        let x = randInt(rng, 5, this.w - 5);
        let y = randInt(rng, minY, maxY);
        const n = randInt(rng, minN, maxN);
        for (let k = 0; k < n; k++) {
          if (y > this.surface[x] + 4 && this.get(x, y) !== T.AIR && this.get(x, y) !== T.BEDROCK) {
            this.tiles[idx(x, y)] = tile;
          }
          x = clamp(x + randInt(rng, -1, 1), 2, this.w - 3);
          y = clamp(y + randInt(rng, -1, 1), 2, this.h - 4);
        }
      }
    }
    /* aether clusters that are easier to spot */
    for (let i = 0; i < 26; i++) {
      const x = randInt(rng, 20, this.w - 20);
      const y = randInt(rng, 220, 280);
      for (let k = 0; k < 4; k++) {
        const xx = clamp(x + randInt(rng, -1, 1), 1, this.w - 2);
        const yy = clamp(y + randInt(rng, -1, 1), 1, this.h - 2);
        if (this.get(xx, yy) === T.STONE) this.tiles[idx(xx, yy)] = T.AETHER;
      }
    }
  }

  addUnderworld(rng) {
    for (let x = 0; x < this.w; x++) {
      for (let y = 266; y < this.h - 4; y++) {
        const t = this.get(x, y);
        if (t === T.AIR) {
          const floor = this.get(x, y + 1);
          if (floor !== T.AIR && y > 274 && noise2(x * 0.05, y * 0.08, this.seed + 91) > 0.32) {
            this.tiles[idx(x, y)] = T.LAVA;
          }
          this.walls[idx(x, y)] = W.ASH;
        } else if (t === T.STONE || t === T.ASHSTONE) {
          if (noise2(x * 0.09, y * 0.1, this.seed + 13) > 0.62) this.tiles[idx(x, y)] = T.ASHSTONE;
          if (noise2(x * 0.18, y * 0.15, this.seed + 27) > 0.88) this.tiles[idx(x, y)] = T.HELLSTONE;
        }
      }
    }
    /* a few big lava lakes near the bottom */
    for (let i = 0; i < 10; i++) {
      const x = randInt(rng, 30, this.w - 30);
      const y = randInt(rng, 280, 292);
      const rx = randInt(rng, 8, 22);
      for (let xx = x - rx; xx <= x + rx; xx++) {
        for (let yy = y - 5; yy <= y; yy++) {
          if (this.get(xx, yy) !== T.BEDROCK) this.tiles[idx(xx, yy)] = T.AIR;
        }
        for (let yy = y + 1; yy <= y + 3; yy++) {
          if (this.get(xx, yy) !== T.BEDROCK) this.tiles[idx(xx, yy)] = yy === y + 3 ? T.OBSIDIAN : T.LAVA;
        }
      }
    }
  }

  makeTrees(rng) {
    let x = 18;
    while (x < this.w - 18) {
      const gap = randInt(rng, 5, 15);
      x += gap;
      if (Math.abs(x - 525) < 28) continue;
      const b = this.biome[x];
      const s = this.surface[x];
      if (this.get(x, s) !== T.GRASS && this.get(x, s) !== T.GLADE_GRASS && this.get(x, s) !== T.ASH_GRASS) continue;
      if (this.get(x, s - 1) !== T.AIR) continue;
      if (b === BIOME.ASH) {
        const h = randInt(rng, 4, 8);
        for (let i = 1; i <= h; i++) this.tiles[idx(x, s - i)] = T.WOOD;
        this.tiles[idx(x, s - h - 1)] = T.AIR;
        continue;
      }
      const treeTile = b === BIOME.GLADE ? T.GLADE_WOOD : T.WOOD;
      const h = randInt(rng, b === BIOME.GLADE ? 9 : 6, b === BIOME.GLADE ? 18 : 13);
      for (let i = 1; i <= h; i++) this.tiles[idx(x, s - i)] = treeTile;
      const top = s - h;
      const r = b === BIOME.GLADE ? 4 : 3;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r * r + 1) {
            const xx = clamp(x + dx, 1, this.w - 2), yy = clamp(top + dy, 1, this.h - 2);
            if (this.get(xx, yy) === T.AIR) this.tiles[idx(xx, yy)] = T.LEAVES;
          }
        }
      }
      if (b === BIOME.GLADE) {
        for (let i = 0; i < 6; i++) {
          const vx = x + randInt(rng, -2, 2);
          const len = randInt(rng, 2, 9);
          for (let yy = top + 2; yy < top + 2 + len; yy++) {
            if (this.get(vx, yy) === T.AIR) this.tiles[idx(vx, yy)] = T.VINE;
          }
        }
      }
    }
  }

  makePlants(rng) {
    for (let x = 4; x < this.w - 4; x += 1) {
      const s = this.surface[x];
      if (this.get(x, s - 1) !== T.AIR) continue;
      const top = this.get(x, s);
      if (top === T.GRASS || top === T.GLADE_GRASS) {
        const r = rng();
        if (r < 0.17) this.tiles[idx(x, s - 1)] = T.TALLGRASS;
        else if (r < 0.22) this.tiles[idx(x, s - 1)] = T.FLOWER;
      } else if (top === T.ASH_GRASS && rng() < 0.12) {
        this.tiles[idx(x, s - 1)] = T.ASH_BLADE;
      }
    }
    for (let i = 0; i < 260; i++) {
      const x = randInt(rng, 5, this.w - 5);
      const y = randInt(rng, 130, 285);
      if (this.get(x, y) === T.AIR && this.solidRaw(x, y + 1)) {
        if (rng() < 0.55) this.tiles[idx(x, y)] = T.MUSHROOM;
        else if (rng() < 0.4) this.tiles[idx(x, y)] = T.COBWEB;
      }
    }
  }

  makeCabin() {
    const cx = 525;
    let s = this.surface[cx];
    /* flatten a small yard */
    for (let x = cx - 12; x <= cx + 12; x++) {
      const sy = this.surface[x];
      for (let y = 0; y < this.h; y++) {
        if (y >= s && y <= s + 1) this.tiles[idx(x, y)] = T.GRASS;
        else if (y < s) this.tiles[idx(x, y)] = T.AIR;
      }
      this.surface[x] = s;
      this.updateSkyTop(x);
    }
    const floor = s;
    const left = cx - 7, right = cx + 5;
    const top = floor - 6;
    /* walls and back wall */
    for (let x = left; x <= right; x++) {
      for (let y = top; y <= floor; y++) {
        this.tiles[idx(x, y)] = T.AIR;
        this.walls[idx(x, y)] = W.PLANK;
      }
      this.tiles[idx(x, floor)] = T.PLANK;
      this.tiles[idx(x, top)] = T.PLANK;
      if (x === left || x === right) {
        for (let y = top + 1; y < floor; y++) this.tiles[idx(x, y)] = T.PLANK;
      }
    }
    /* stepped thatch roof above the ceiling */
    const roofInset = [-1, 1, 3, 5];
    for (let i = 0; i < roofInset.length; i++) {
      const inset = roofInset[i];
      const ry = top - 1 - i;
      for (let x = left + inset; x <= right - inset; x++) this.tiles[idx(x, ry)] = T.ROOF;
    }
    /* door on the right */
    this.tiles[idx(right, floor - 1)] = T.DOOR;
    this.tiles[idx(right, floor - 2)] = T.DOOR;
    /* furniture */
    this.tiles[idx(left + 2, floor - 1)] = T.TABLE;
    this.tiles[idx(left + 3, floor - 1)] = T.CHAIR;
    this.tiles[idx(left + 4, floor - 1)] = T.CHEST;
    this.chests.set(left + 4 + "," + (floor - 1), [
      { id: "torch", n: 6 }, { id: "wood", n: 12 }, { id: "lesser_heal", n: 2 },
    ]);
    this.tiles[idx(left + 1, floor - 1)] = T.TORCH;
    this.tiles[idx(right - 1, floor - 1)] = T.TORCH;
    /* a campfire spot outside the door */
    this.tiles[idx(right + 3, floor - 1)] = T.TORCH;
    this.tiles[idx(right - 4, floor - 3)] = T.LANTERN;
    /* two old trees frame the camp without crowding the yard */
    for (const [dx, h] of [[-16, 8], [10, 10]]) {
      const tx = cx + dx;
      const s = this.surface[tx];
      this.tiles[idx(tx, s)] = T.GRASS;
      this.tiles[idx(tx, s - 1)] = T.AIR;
      for (let i = 1; i <= h; i++) this.tiles[idx(tx, s - i)] = T.WOOD;
      const top = s - h;
      for (let dy = -3; dy <= 3; dy++) {
        for (let dxx = -3; dxx <= 3; dxx++) {
          if (dxx * dxx + dy * dy <= 10) {
            const xx = clamp(tx + dxx, 1, this.w - 2), yy = clamp(top + dy, 1, this.h - 2);
            if (this.get(xx, yy) === T.AIR) this.tiles[idx(xx, yy)] = T.LEAVES;
          }
        }
      }
    }
    /* Start outside, beside the campfire. The cabin stays a place to
       enter, not a box that traps a new player at the first step. */
    this.spawn = { x: (right + 1) * TS, y: (floor - 1) * TS - 28 };
    this.guideSpot = { x: (right + 4) * TS, y: (floor - 1) * TS - 28 };
    return floor;
  }

  makeArchive(rng) {
    const baseX = 690 + randInt(rng, 0, 40);
    this.archiveX = baseX;
    let startY = 0;
    for (let x = baseX - 20; x < baseX + 60; x++) startY = Math.max(startY, this.surface[x]);
    startY += 44;
    const rooms = [];
    for (let r = 0; r < 4; r++) {
      const rx = baseX + (r % 2 ? 24 : -2);
      const ry = startY + r * 17;
      rooms.push([rx, ry, 24, 10]);
    }
    for (const [rx, ry, rw, rh] of rooms) {
      for (let y = ry; y < ry + rh; y++) {
        for (let x = rx; x < rx + rw; x++) {
          if (x < 2 || x > this.w - 3 || y < 2 || y > this.h - 4) continue;
          const edge = x === rx || x === rx + rw - 1 || y === ry || y === ry + rh - 1;
          this.tiles[idx(x, y)] = edge ? T.DUNGEON_BRICK : T.AIR;
          this.walls[idx(x, y)] = edge ? W.DUNGEON : W.DUNGEON;
        }
      }
      /* doors between the rooms are just gaps in the brick */
      const midX = rx + Math.floor(rw / 2);
      this.tiles[idx(midX, ry + rh - 1)] = T.AIR;
      this.tiles[idx(midX, ry)] = T.AIR;
      /* spikes and bones */
      for (let i = 0; i < 4; i++) {
        const sx = rx + 3 + randInt(rng, 0, rw - 6);
        const sy = ry + rh - 2;
        if (this.get(sx, sy) === T.AIR) this.tiles[idx(sx, sy)] = rng() < 0.5 ? T.SPIKE : T.BONE;
      }
      for (let i = 0; i < 8; i++) {
        const sx = rx + 1 + randInt(rng, 0, rw - 3);
        const sy = ry + 1 + randInt(rng, 0, rh - 3);
        if (this.get(sx, sy) === T.AIR) this.tiles[idx(sx, sy)] = T.COBWEB;
      }
      /* light and a chest */
      const tx = rx + 2, ty = ry + 2;
      this.tiles[idx(tx, ty)] = T.TORCH;
      const chestX = rx + rw - 4, chestY = ry + rh - 2;
      if (this.get(chestX, chestY) === T.AIR) {
        this.tiles[idx(chestX, chestY)] = T.CHEST;
        const loot = pick(rng, LOOT.dungeon);
        this.chests.set(chestX + "," + chestY, loot.map((s) => ({ id: s.id, n: s.n })));
      }
    }

    /* The lowest room is the Dawn Shrine. Its gold stone hides the
       last altar, and the old roots are still wrapped around it. */
    {
      const [rx, ry, rw, rh] = rooms[rooms.length - 1];
      const midX = rx + Math.floor(rw / 2);
      const oldChestX = rx + rw - 4, oldChestY = ry + rh - 2;
      this.chests.delete(oldChestX + "," + oldChestY);
      for (let y = ry; y < ry + rh; y++) {
        for (let x = rx; x < rx + rw; x++) {
          if (x < 2 || x > this.w - 3 || y < 2 || y > this.h - 4) continue;
          const edge = x === rx || x === rx + rw - 1 || y === ry || y === ry + rh - 1;
          this.tiles[idx(x, y)] = edge ? T.DAWNSTONE : T.AIR;
          this.walls[idx(x, y)] = W.DUNGEON;
        }
      }
      /* keep the door gaps, and add two old roots at the ceiling */
      this.tiles[idx(midX, ry)] = T.AIR;
      this.tiles[idx(midX, ry + rh - 1)] = T.AIR;
      this.tiles[idx(rx + 2, ry + 1)] = T.ROOT;
      this.tiles[idx(rx + rw - 3, ry + 1)] = T.ROOT;
      const ax = rx + 4, ay = ry + rh - 2;
      this.tiles[idx(ax, ay)] = T.DAWN_ALTAR;
      this.tiles[idx(ax, ay + 1)] = T.DAWNSTONE;
      this.tiles[idx(rx + 2, ry + 2)] = T.LANTERN;
      this.tiles[idx(rx + rw - 3, ry + 2)] = T.LANTERN;
      const chestX = rx + rw - 4, chestY = ry + rh - 2;
      this.tiles[idx(chestX, chestY)] = T.CHEST;
      this.chests.set(chestX + "," + chestY, [
        { id: "dawnstone", n: 3 }, { id: "ember_bar", n: 2 }, { id: "heal", n: 2 },
      ]);
      this.dawnShrine = { x: ax * TS, y: ay * TS };
    }

    /* shaft down and a way out */
    const shaftX = baseX + 10;
    for (let y = startY - 12; y < startY + 52; y++) {
      for (let x = shaftX; x < shaftX + 3; x++) {
        this.tiles[idx(x, y)] = T.AIR;
        this.walls[idx(x, y)] = W.DUNGEON;
      }
    }
    this.tiles[idx(shaftX + 1, startY - 1)] = T.LANTERN;
  }

  /* The Ember Fortress: a brick keep in the bottom of the world. The
     player digs down at the camp and finds the Ember Altar inside. */
  makeEmberFortress(rng) {
    const cx = 525;
    const x0 = cx - 31, x1 = cx + 30;   // 62 tiles wide
    const y0 = 271, y1 = 288;           // 18 tiles tall
    const put = (x, y, t, wall = null) => {
      if (x < 1 || x >= this.w - 1 || y < 1 || y >= this.h - 1) return;
      if (this.tiles[idx(x, y)] === T.BEDROCK) return;
      this.tiles[idx(x, y)] = t;
      if (wall !== null) this.walls[idx(x, y)] = wall;
    };
    /* drop any old random chests that sat in this footprint */
    for (const k of [...this.chests.keys()]) {
      const [x, y] = k.split(",").map(Number);
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) this.chests.delete(k);
    }

    /* two-tile brick shell with a carved-out interior */
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const edge = x < x0 + 2 || x > x1 - 2 || y < y0 + 2 || y > y1 - 2;
        put(x, y, edge ? T.EMBER_BRICK : T.AIR, W.ASH);
      }
    }
    /* solid floor row just inside the shell */
    for (let x = x0 + 2; x <= x1 - 2; x++) put(x, y1 - 2, T.EMBER_BRICK, W.ASH);

    /* entrance chimney from the Underworld air down into the hall */
    for (let y = y0 - 6; y <= y0 + 1; y++) {
      for (let x = cx - 1; x <= cx + 1; x++) put(x, y, T.AIR, W.ASH);
      put(cx - 2, y, T.EMBER_BRICK, W.ASH);
      put(cx + 2, y, T.EMBER_BRICK, W.ASH);
    }
    put(cx, y0 - 2, T.PLATFORM, W.ASH);
    put(cx, y0 - 4, T.PLATFORM, W.ASH);

    /* two side rooms, each with a doorway into the central hall */
    for (let y = y0 + 2; y <= y1 - 3; y++) {
      put(cx - 16, y, T.EMBER_BRICK, W.ASH);
      put(cx + 16, y, T.EMBER_BRICK, W.ASH);
    }
    for (const yy of [y0 + 5, y0 + 6, y1 - 5, y1 - 4]) {
      put(cx - 16, yy, T.AIR, W.ASH);
      put(cx + 16, yy, T.AIR, W.ASH);
    }

    /* altar, pillars and old roots */
    put(cx, y1 - 3, T.EMBER_ALTAR, W.ASH);
    for (const px of [cx - 7, cx + 7]) {
      for (let y = y1 - 6; y <= y1 - 3; y++) put(px, y, T.EMBER_BRICK, W.ASH);
    }
    for (const rx of [x0 + 3, x1 - 3]) {
      for (let y = y1 - 7; y <= y1 - 3; y++) put(rx, y, T.ROOT, W.ASH);
    }

    /* ember ore in the brick shell, away from the altar and the doorway */
    for (let i = 0; i < 26; i++) {
      const x = randInt(rng, x0 + 2, x1 - 2);
      const y = randInt(rng, y0 + 2, y1 - 2);
      if (Math.abs(x - cx) < 4 && Math.abs(y - (y1 - 3)) < 4) continue;
      if (this.tiles[idx(x, y)] === T.EMBER_BRICK) put(x, y, T.EMBER_ORE, W.ASH);
    }

    /* warm lights */
    for (const [lx, ly] of [
      [cx - 12, y0 + 4], [cx + 12, y0 + 4],
      [cx - 22, y1 - 5], [cx + 22, y1 - 5],
      [cx - 3, y0 + 3], [cx + 3, y0 + 3],
    ]) {
      if (this.get(lx, ly) === T.AIR) put(lx, ly, T.LANTERN, W.ASH);
    }

    /* chests: ore, bars and a few tonics for the road */
    const addChest = (x, y, loot) => {
      if (x < 1 || x >= this.w - 1 || y < 1 || y >= this.h - 1) return;
      if (this.get(x, y) !== T.AIR || !this.solidRaw(x, y + 1)) return;
      put(x, y, T.CHEST, W.ASH);
      this.chests.set(x + "," + y, loot.map((s) => ({ id: s.id, n: s.n })));
    };
    addChest(cx - 24, y1 - 3, [
      { id: "ember_ore", n: 8 }, { id: "ember_bar", n: 2 }, { id: "ember_tonic", n: 2 },
    ]);
    addChest(cx + 24, y1 - 3, [
      { id: "ember_ore", n: 7 }, { id: "soul_ember", n: 3 }, { id: "heal", n: 2 },
    ]);
    addChest(cx - 11, y1 - 3, [
      { id: "ember_brick", n: 12 }, { id: "ember_ore", n: 4 }, { id: "torch", n: 8 },
    ]);
    addChest(cx + 11, y1 - 3, [
      { id: "ember_bar", n: 1 }, { id: "ember_ore", n: 5 }, { id: "glow_mushroom", n: 4 },
    ]);

    this.emberFortress = { x: cx * TS, y: (y1 - 3) * TS };
  }

  addLifeCrystals(rng) {
    for (let i = 0; i < 14; i++) {
      for (let tries = 0; tries < 40; tries++) {
        const x = randInt(rng, 20, this.w - 20);
        const y = randInt(rng, 140, 280);
        if (this.get(x, y) === T.AIR && this.solidRaw(x, y + 1) && this.get(x, y - 1) === T.AIR) {
          this.tiles[idx(x, y)] = T.LIFE_CRYSTAL;
          break;
        }
      }
    }
  }

  addChests(rng) {
    const put = (x, y, loot) => {
      if (this.get(x, y) !== T.AIR || !this.solidRaw(x, y + 1)) return false;
      this.tiles[idx(x, y)] = T.CHEST;
      this.chests.set(x + "," + y, loot.map((s) => ({ id: s.id, n: s.n })));
      return true;
    };
    let placed = 0;
    for (let tries = 0; tries < 500 && placed < 14; tries++) {
      const x = randInt(rng, 20, this.w - 20);
      const y = randInt(rng, 140, 270);
      if (Math.abs(x - this.archiveX) < 40 && y < 260) continue;
      if (put(x, y, pick(rng, LOOT.underground))) placed++;
    }
    placed = 0;
    for (let tries = 0; tries < 300 && placed < 5; tries++) {
      const x = randInt(rng, 20, this.w - 20);
      const y = randInt(rng, 276, 288);
      if (put(x, y, pick(rng, LOOT.hell))) placed++;
    }
    /* one chest near the surface, a small welcome gift */
    const sx = 525 + 8;
    const sy = this.surface[sx] - 1;
    if (this.get(sx, sy) === T.AIR) {
      this.tiles[idx(sx, sy)] = T.CHEST;
      this.chests.set(sx + "," + sy, pick(rng, LOOT.surface).map((s) => ({ id: s.id, n: s.n })));
    }
  }

  /* ================= saves and multiplayer edits ================= */
  applyEdits(list) {
    if (!list) return;
    for (const e of list) {
      if (!Array.isArray(e) || e.length < 3) continue;
      const [x, y, t, wall] = e;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      this.set(x, y, t, Number.isFinite(wall) ? wall : 0, false);
      this.edits.set(x + "," + y, [t, Number.isFinite(wall) ? wall : 0]);
    }
  }
  editList() {
    const out = [];
    for (const [k, v] of this.edits) {
      const [xs, ys] = k.split(",");
      out.push([+xs, +ys, v[0], v[1]]);
    }
    return out;
  }
  saveChests() {
    const out = [];
    for (const [k, items] of this.chests) out.push([k, items.filter((s) => s && s.n > 0)]);
    return out;
  }
  loadChests(list) {
    if (!Array.isArray(list)) return;
    this.chests.clear();
    for (const row of list) {
      if (Array.isArray(row) && typeof row[0] === "string") this.chests.set(row[0], row[1] || []);
    }
  }

  /* ================= lighting ================= */
  computeLight(cx, cy, viewW, viewH, ambient, extra = []) {
    const rw = Math.ceil(viewW / TS) + 28;
    const rh = Math.ceil(viewH / TS) + 28;
    const x0 = clamp(Math.floor(cx / TS) - 14, 0, this.w - 1);
    const y0 = clamp(Math.floor(cy / TS) - 14, 0, this.h - 1);
    const x1 = clamp(x0 + rw, 1, this.w);
    const y1 = clamp(y0 + rh, 1, this.h);
    const w = x1 - x0, h = y1 - y0;
    if (w <= 0 || h <= 0) return;
    const data = new Uint8Array(w * h);
    const queue = [];
    const push = (i) => queue.push(i);

    for (let y = 0; y < h; y++) {
      const wy = y + y0;
      for (let x = 0; x < w; x++) {
        const wx = x + x0;
        const i = y * w + x;
        const t = this.tiles[wy * this.w + wx];
        const aboveSky = wy < this.skyTop[wx];
        if (aboveSky) data[i] = Math.max(data[i], ambient);
        const src = TILES[t] ? TILES[t].light : 0;
        if (src) { data[i] = Math.max(data[i], src); push(i); }
        if (t === T.LAVA) { data[i] = 15; push(i); }
      }
    }
    for (const s of extra) {
      const sx = Math.floor(s.x / TS) - x0, sy = Math.floor(s.y / TS) - y0;
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
      const i = sy * w + sx;
      data[i] = Math.max(data[i], s.light);
      push(i);
    }
    /* seed the edge so sunlight can spill in from the side of the view */
    for (let y = 0; y < h; y++) {
      for (const x of [0, w - 1]) {
        const i = y * w + x;
        if (data[i] < 3) { data[i] = ambient * 0.8; push(i); }
      }
    }
    let head = 0;
    while (head < queue.length) {
      const i = queue[head++];
      const l = data[i];
      if (l <= 1) continue;
      const x = i % w, y = (i / w) | 0;
      const p = this.tiles[(y + y0) * this.w + x + x0];
      const loss = OPAQUE[p] ? 2 : 1;
      const nl = l - loss;
      if (nl <= 0) continue;
      if (x > 0 && data[i - 1] < nl) { data[i - 1] = nl; push(i - 1); }
      if (x < w - 1 && data[i + 1] < nl) { data[i + 1] = nl; push(i + 1); }
      if (y > 0 && data[i - w] < nl) { data[i - w] = nl; push(i - w); }
      if (y < h - 1 && data[i + w] < nl) { data[i + w] = nl; push(i + w); }
    }
    this._light = { x0, y0, w, h, data };
  }

  rebuildLightCanvas(maxDark = 0.96) {
    const L = this._light;
    if (!L) return;
    const c = this._lightCanvas;
    if (c.width !== L.w || c.height !== L.h) { c.width = L.w; c.height = L.h; }
    const g = this._lightCtx;
    const img = g.createImageData(L.w, L.h);
    for (let i = 0; i < L.data.length; i++) {
      const v = L.data[i];
      const a = Math.max(0, 1 - v / 15) ** 1.25 * maxDark;
      img.data[i * 4] = 5;
      img.data[i * 4 + 1] = 7;
      img.data[i * 4 + 2] = 13;
      img.data[i * 4 + 3] = Math.round(a * 255);
    }
    g.putImageData(img, 0, 0);
  }

  drawLight(g, cam, zoom, biome) {
    const L = this._light;
    if (!L) return;
    g.save();
    g.imageSmoothingEnabled = true;
    g.globalAlpha = 0.92;
    g.drawImage(this._lightCanvas,
      L.x0 * TS, L.y0 * TS, L.w * TS, L.h * TS);
    g.restore();
  }

  /* ================= render ================= */
  drawBackground(g, vw, vh, cam, day, time, biome, dayTime = 0.35) {
    const night = 1 - day;
    const skyDay = this.mixSky(biome, day);
    const grd = g.createLinearGradient(0, 0, 0, vh);
    grd.addColorStop(0, skyDay.top);
    grd.addColorStop(0.7, skyDay.mid);
    grd.addColorStop(1, skyDay.low);
    g.fillStyle = grd;
    g.fillRect(0, 0, vw, vh);

    /* stars */
    if (night > 0.1) {
      g.save();
      g.globalAlpha = Math.min(1, night * 1.4);
      for (let i = 0; i < 150; i++) {
        const sx = (hash2(i, 1, this.seed) * vw + cam.x * 0.012) % vw;
        const sy = hash2(i, 2, this.seed) * vh * 0.7;
        const tw = 0.3 + Math.abs(Math.sin(time * 1.1 + i * 1.7)) * 0.65;
        const big = i % 11 === 0;
        g.fillStyle = `rgba(${big ? "255,246,220" : "225,236,255"},${tw})`;
        g.fillRect(sx, sy, big ? 2 : 1, big ? 2 : 1);
        if (big) {
          g.fillStyle = `rgba(255,255,255,${tw * 0.35})`;
          g.fillRect(sx - 2, sy, 6, 1); g.fillRect(sx, sy - 2, 1, 6);
        }
      }
      /* a shooting star now and then */
      const cycle = time % 17;
      if (cycle < 0.9) {
        const k = cycle / 0.9;
        const sx = vw * (0.15 + hash2(3, 8, this.seed) * 0.6) + k * 210;
        const sy = vh * 0.12 + hash2(4, 9, this.seed) * vh * 0.22 - k * 36;
        g.strokeStyle = `rgba(255,248,220,${1 - k})`;
        g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - 34, sy + 15); g.stroke();
        g.fillStyle = `rgba(255,255,255,${1 - k})`;
        g.fillRect(sx, sy, 2, 2);
      }
      g.restore();
    }

    /* sun and moon follow the world clock, not the render timer */
    const arc = (dayTime % 1 + 1) % 1;
    const sunAng = (arc - 0.25) * Math.PI * 2;
    const sx = vw * 0.5 + Math.cos(sunAng) * vw * 0.46;
    const sy = vh * 0.52 - Math.sin(sunAng) * vh * 0.44;
    if (day > 0.05) {
      g.save();
      g.translate(Math.round(sx), Math.round(sy));
      const grd = g.createRadialGradient(0, 0, 8, 0, 0, 90);
      grd.addColorStop(0, "rgba(255,226,150,.38)");
      grd.addColorStop(0.45, "rgba(255,205,120,.14)");
      grd.addColorStop(1, "rgba(255,190,100,0)");
      g.fillStyle = grd; g.fillRect(-90, -90, 180, 180);
      g.fillStyle = "rgba(255,224,150,.5)";
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + time * 0.02;
        const long = i % 2 ? 40 : 48;
        g.fillRect(Math.round(Math.cos(a) * 28) - 1, Math.round(Math.sin(a) * 28) - 1, 2, long - 28);
      }
      const base = biome === BIOME.ASH ? "#ffb08a" : "#ffd15e";
      for (let y = -20; y < 20; y += 2) {
        const w = Math.round(Math.sqrt(400 - y * y));
        g.fillStyle = y > 6 ? shade(base, -18) : base;
        g.fillRect(-w, y, w * 2, 2);
      }
      g.fillStyle = "#fff4c0";
      for (let y = -14; y < 12; y += 2) {
        const w = Math.round(Math.sqrt(196 - y * y) * 0.8);
        g.fillRect(-w - 2, y - 2, w * 2, 2);
      }
      g.restore();
    }
    const moonAng = sunAng + Math.PI;
    const mx = vw * 0.5 + Math.cos(moonAng) * vw * 0.46;
    const my = vh * 0.52 - Math.sin(moonAng) * vh * 0.44;
    if (night > 0.05) {
      g.save();
      g.translate(Math.round(mx), Math.round(my));
      const halo = g.createRadialGradient(0, 0, 6, 0, 0, 58);
      halo.addColorStop(0, "rgba(190,210,255,.22)");
      halo.addColorStop(1, "rgba(170,190,255,0)");
      g.fillStyle = halo; g.fillRect(-58, -58, 116, 116);
      for (let y = -16; y < 16; y += 2) {
        const w = Math.round(Math.sqrt(256 - y * y));
        g.fillStyle = y > 3 ? "#c8d6f0" : "#e8f0ff";
        g.fillRect(-w, y, w * 2, 2);
      }
      g.fillStyle = "rgba(140,160,200,.45)";
      g.fillRect(-8, -5, 5, 3); g.fillRect(3, 4, 4, 3); g.fillRect(6, -8, 3, 2);
      g.fillStyle = "rgba(255,255,255,.85)";
      g.fillRect(-10, -9, 4, 2);
      g.restore();
    }
    /* birds on clear days, drawn as blocky wings */
    if (day > 0.5 && this.weather < 0.3) {
      g.save();
      g.globalAlpha = 0.4 + day * 0.2;
      g.fillStyle = "#2c3438";
      for (let i = 0; i < 5; i++) {
        const bx = Math.round(((hash2(i, 21, this.seed) * vw + time * (7 + i)) % (vw + 80)) - 40);
        const by = Math.round(vh * (0.16 + hash2(i, 22, this.seed) * 0.24) + Math.sin(time * 0.8 + i) * 6);
        const flap = Math.round(Math.sin(time * 6 + i) * 2) * 2;
        g.fillRect(bx - 8, by + flap, 6, 2);
        g.fillRect(bx - 2, by, 4, 2);
        g.fillRect(bx + 2, by + flap, 6, 2);
      }
      g.restore();
    }

    /* clouds */
    g.save();
    g.globalAlpha = 0.55 + night * 0.2;
    const cloudTint = biome === BIOME.ASH ? "#d8a0a0" : "#dce8f0";
    for (const c of this.backdrop.clouds) {
      const cx = ((c.x - cam.x * 0.08 + time * 7) % 1700 + 1700) % 1700 - 50;
      const cy = c.y - cam.y * 0.03;
      drawCloud(g, c, cx, cy, c.s * (vw / 1000), cloudTint);
    }
    g.restore();

    /* mountains and hills */
    const mw = 1600 * Math.max(1, vw / 900);
    const my2 = vh * 0.28 - (cam.y * 0.05) % 500;
    g.save();
    g.globalAlpha = 0.9;
    const mOff = -((cam.x * 0.10) % 1600);
    for (let x = mOff - 1600; x < vw + 1600; x += 1600) {
      g.drawImage(this.backdrop.mountains, x, my2, 1600 * (vh / 500), 420 * (vh / 500));
    }
    g.restore();
    const hOff = -((cam.x * 0.26) % 1600);
    const hy = vh * 0.38 - (cam.y * 0.12) % 500;
    for (let x = hOff - 1600; x < vw + 1600; x += 1600) {
      g.drawImage(this.backdrop.hills, x, hy, 1600 * (vh / 420), 300 * (vh / 420));
    }
    if (biome === BIOME.ASH) {
      g.fillStyle = "rgba(120,40,40,.16)";
      g.fillRect(0, 0, vw, vh);
    } else if (biome === BIOME.GLADE) {
      g.fillStyle = "rgba(30,110,80,.10)";
      g.fillRect(0, 0, vw, vh);
    }
    if (this.weather > 0) {
      g.fillStyle = `rgba(30,40,56,${0.18 + this.weather * 0.25})`;
      g.fillRect(0, 0, vw, vh);
    }
  }

  mixSky(biome, day) {
    const night = 1 - day;
    let top = [10, 15, 30], mid = [28, 42, 62], low = [52, 66, 84];
    if (biome === BIOME.ASH) { top = [30, 14, 22]; mid = [60, 30, 36]; low = [88, 48, 48]; }
    else if (biome === BIOME.GLADE) { top = [12, 24, 32]; mid = [26, 58, 58]; low = [58, 92, 76]; }
    const dayTop = biome === BIOME.ASH ? [80, 50, 64] : biome === BIOME.GLADE ? [70, 130, 140] : [92, 142, 196];
    const dayMid = biome === BIOME.ASH ? [160, 96, 92] : biome === BIOME.GLADE ? [110, 170, 150] : [150, 192, 224];
    const dayLow = biome === BIOME.ASH ? [214, 140, 108] : biome === BIOME.GLADE ? [186, 218, 174] : [232, 210, 170];
    const mix = (a, b, t) => `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
    return {
      top: mix(top, dayTop, day),
      mid: mix(mid, dayMid, day),
      low: mix(low, dayLow, day),
    };
  }

  drawTerrain(g, cam, vw, vh, time, day) {
    const x0 = Math.floor(cam.x / TS) - 2;
    const y0 = Math.floor(cam.y / TS) - 2;
    const x1 = Math.ceil((cam.x + vw) / TS) + 2;
    const y1 = Math.ceil((cam.y + vh) / TS) + 2;
    g.imageSmoothingEnabled = false;

    /* dark cave background under the surface */
    g.save();
    const surfPts = [];
    for (let sx = 0; sx <= vw + 16; sx += 16) {
      const wx = clamp(Math.floor((cam.x + sx) / TS), 0, this.w - 1);
      const sy = (this.surface[wx] + 1) * TS - cam.y;
      surfPts.push([sx, sy]);
    }
    if (surfPts.length) {
      const grd = g.createLinearGradient(0, 0, 0, vh);
      grd.addColorStop(0, "#16130f");
      grd.addColorStop(0.5, "#100f12");
      grd.addColorStop(1, "#08080c");
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(0, vh);
      for (const [sx, sy] of surfPts) g.lineTo(sx, Math.max(0, Math.min(vh, sy)));
      g.lineTo(vw, vh);
      g.closePath();
      g.fill();
    }
    g.restore();

    /* walls */
    for (let y = Math.max(0, y0); y < Math.min(this.h, y1); y++) {
      for (let x = Math.max(0, x0); x < Math.min(this.w, x1); x++) {
        const wl = this.walls[y * this.w + x];
        if (wl) {
          const sx = (wl % 8) * TS;
          g.globalAlpha = 1;
          g.drawImage(wallset, sx, 0, TS, TS, x * TS - 0.5, y * TS - 0.5, TS + 1, TS + 1);
        }
      }
    }
    g.globalAlpha = 1;

    /* tiles */
    this._glows = [];
    for (let y = Math.max(0, y0); y < Math.min(this.h, y1); y++) {
      for (let x = Math.max(0, x0); x < Math.min(this.w, x1); x++) {
        const t = this.tiles[y * this.w + x];
        if (!t) continue;
        if (t === T.DOOR) { drawObject(g, x * TS, y * TS, t, this, TS, time); continue; }
        let mask = 0;
        if (TILES[t] && TILES[t].solid) {
          if (!this.solidRaw(x, y - 1)) mask |= 1;
          if (!this.solidRaw(x + 1, y)) mask |= 2;
          if (!this.solidRaw(x, y + 1)) mask |= 4;
          if (!this.solidRaw(x - 1, y)) mask |= 8;
        }
        drawTile(g, x * TS - 0.5, y * TS - 0.5, t, mask, TS + 1, hash2(x, y, this.seed) & 3);
        const td = TILES[t];
        if (td && td.light) {
          this._glows.push([x * TS + 8, y * TS + 8, td.light, t, time]);
        }
      }
    }

    /* liquids, animated on top */
    for (let y = Math.max(0, y0); y < Math.min(this.h, y1); y++) {
      for (let x = Math.max(0, x0); x < Math.min(this.w, x1); x++) {
        const t = this.tiles[y * this.w + x];
        if (t !== T.WATER && t !== T.LAVA) continue;
        const isLava = t === T.LAVA;
        g.fillStyle = isLava ? "rgba(220,80,20,.75)" : "rgba(40,110,170,.62)";
        g.fillRect(x * TS - 0.5, y * TS - 0.5, TS + 1, TS + 1);
        const wave = Math.sin(time * 2 + x * 0.6 + y * 0.3) * 1.5;
        g.fillStyle = isLava ? "rgba(255,170,60,.7)" : "rgba(120,200,240,.55)";
        const above = this.get(x, y - 1) !== t;
        if (above) g.fillRect(x * TS - 0.5, y * TS + 1 + wave, TS + 1, 2);
        else g.fillRect(x * TS - 0.5, y * TS + 5 + wave, TS + 1, 1);
        if ((x + y) % 3 === 0) {
          g.fillStyle = isLava ? "rgba(255,230,130,.5)" : "rgba(180,230,255,.35)";
          g.fillRect(x * TS + ((time * 8 + x * 5) % 12), y * TS + 9 + wave, 3, 1);
        }
      }
    }
  }

  drawGlows(g, cam, vw, vh, time, zoom = 1) {
    g.save();
    g.globalCompositeOperation = "lighter";
    for (const [wx, wy, light, tile, t] of this._glows) {
      const sx = (wx - cam.x) * zoom, sy = (wy - cam.y) * zoom;
      const edge = 80 * zoom;
      if (sx < -edge || sy < -edge || sx > vw * zoom + edge || sy > vh * zoom + edge) continue;
      if (tile === T.LAVA) continue;
      const flick = 0.85 + Math.sin(time * 9 + wx) * 0.15;
      const r = (tile === T.TORCH ? 44 : tile === T.LANTERN ? 60 : tile === T.LIFE_CRYSTAL ? 40 : 30) * flick * zoom;
      const color = tile === T.HELLSTONE || tile === T.LAVA ? "#ff8a3c"
        : tile === T.LIFE_CRYSTAL ? "#ff6a8a" : tile === T.AETHER ? "#b090ff" : "#ffb347";
      glow(g, sx, sy, r, color, 0.20);
    }
    g.restore();
  }

  drawRain(g, cam, vw, vh, time, amount) {
    if (amount <= 0) return;
    g.save();
    g.fillStyle = "rgba(170,200,230,.35)";
    const count = Math.floor(90 * amount);
    for (let i = 0; i < count; i++) {
      const x = Math.round((((hash2(i, 3, this.seed) * vw + time * 260) % (vw + 60)) - 30) / 2) * 2;
      const y = Math.round((((hash2(i, 4, this.seed) * vh + time * 520) % (vh + 80)) - 40) / 2) * 2;
      g.fillRect(x, y, 2, 6);
      g.fillRect(x - 2, y + 6, 2, 6);
    }
    g.restore();
  }

  /* true if an area is open to the sky (for boss summons) */
  openSky(x, y) {
    const tx = clamp(Math.floor(x / TS), 0, this.w - 1);
    const ty = Math.floor(y / TS);
    for (let yy = ty; yy >= 0; yy--) if (OPAQUE[this.get(tx, yy)]) return false;
    return true;
  }
  depthTier(y) {
    const ty = y / TS;
    if (ty > 262) return "hell";
    if (ty > 190) return "deep";
    return "surface";
  }
  get minimapColor() { return mapColor; }
}
