/* Blockreach — voxel world, procedural atlas, chunk meshing and block rules.
   Original code and art made for this arcade. No external assets. */
(function () {
  "use strict";

  var WX = 96, WZ = 96, WY = 48, SY = 21, CH = 16;
  var NCX = WX / CH, NCZ = WZ / CH;
  var ATLAS_COLS = 16, ATLAS_ROWS = 16, TILE_PX = 16, ATLAS_PX = ATLAS_COLS * TILE_PX;

  var B = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, COBBLE: 4, SAND: 5, LOG: 6, LEAVES: 7,
    PLANKS: 8, WATER: 9, COAL: 10, IRON: 11, SNOW: 12, GLASS: 13, TORCH: 14,
    BRICKS: 15, WORKBENCH: 16, BEDROCK: 17, FURNACE: 18
  };

  /* Atlas tile indices */
  var T = {
    GRASS_TOP: 0, GRASS_SIDE: 1, DIRT: 2, STONE: 3, COBBLE: 4, SAND: 5,
    LOG_SIDE: 6, LOG_TOP: 7, LEAVES: 8, PLANKS: 9, WATER: 10, COAL: 11,
    IRON: 12, SNOW: 13, GLASS: 14, TORCH: 15, BRICKS: 16, WB_TOP: 17,
    WB_SIDE: 18, BEDROCK: 19, FURN_TOP: 20, FURN_SIDE: 21, FURN_FRONT: 22
  };

  /* tiles: [top, bottom, side]. solid: blocks the player. opaque: used for face culling.
     pick: 0 = any tool/hand, 1 = wooden pickaxe, 2 = stone pickaxe. hard: seconds by hand with the right tool. */
  var DEFS = {};
  DEFS[B.GRASS] = { name: "Grass Block", tiles: [T.GRASS_TOP, T.DIRT, T.GRASS_SIDE], solid: true, opaque: true, pick: 0, hard: 0.55, drop: "grass_block", snd: "grass" };
  DEFS[B.DIRT] = { name: "Dirt", tiles: [T.DIRT, T.DIRT, T.DIRT], solid: true, opaque: true, pick: 0, hard: 0.5, drop: "dirt", snd: "grass" };
  DEFS[B.STONE] = { name: "Stone", tiles: [T.STONE, T.STONE, T.STONE], solid: true, opaque: true, pick: 1, hard: 1.25, drop: "cobblestone", snd: "stone" };
  DEFS[B.COBBLE] = { name: "Cobblestone", tiles: [T.COBBLE, T.COBBLE, T.COBBLE], solid: true, opaque: true, pick: 1, hard: 1.2, drop: "cobblestone", snd: "stone" };
  DEFS[B.SAND] = { name: "Sand", tiles: [T.SAND, T.SAND, T.SAND], solid: true, opaque: true, pick: 0, hard: 0.5, drop: "sand", snd: "sand" };
  DEFS[B.LOG] = { name: "Oak Log", tiles: [T.LOG_TOP, T.LOG_TOP, T.LOG_SIDE], solid: true, opaque: true, pick: 0, hard: 1.0, drop: "log", snd: "wood" };
  DEFS[B.LEAVES] = { name: "Leaves", tiles: [T.LEAVES, T.LEAVES, T.LEAVES], solid: true, opaque: true, pick: 0, hard: 0.25, drop: "leaves_loot", snd: "leaves", cutout: true };
  DEFS[B.PLANKS] = { name: "Planks", tiles: [T.PLANKS, T.PLANKS, T.PLANKS], solid: true, opaque: true, pick: 0, hard: 0.8, drop: "planks", snd: "wood" };
  DEFS[B.WATER] = { name: "Water", tiles: [T.WATER, T.WATER, T.WATER], solid: false, opaque: false, pick: 0, hard: 0, drop: null, snd: "water", liquid: true };
  DEFS[B.COAL] = { name: "Coal Ore", tiles: [T.COAL, T.COAL, T.COAL], solid: true, opaque: true, pick: 1, hard: 1.8, drop: "coal", snd: "stone" };
  DEFS[B.IRON] = { name: "Iron Ore", tiles: [T.IRON, T.IRON, T.IRON], solid: true, opaque: true, pick: 2, hard: 2.3, drop: "iron", snd: "stone" };
  DEFS[B.SNOW] = { name: "Snow", tiles: [T.SNOW, T.SNOW, T.SNOW], solid: true, opaque: true, pick: 0, hard: 0.4, drop: "snow", snd: "snow" };
  DEFS[B.GLASS] = { name: "Glass", tiles: [T.GLASS, T.GLASS, T.GLASS], solid: true, opaque: false, pick: 0, hard: 0.35, drop: "glass", snd: "glass", glass: true };
  DEFS[B.TORCH] = { name: "Torch", tiles: [T.TORCH, T.TORCH, T.TORCH], solid: false, opaque: false, pick: 0, hard: 0.05, drop: "torch", snd: "wood", torch: true };
  DEFS[B.BRICKS] = { name: "Stone Bricks", tiles: [T.BRICKS, T.BRICKS, T.BRICKS], solid: true, opaque: true, pick: 1, hard: 1.5, drop: "stone_bricks", snd: "stone" };
  DEFS[B.WORKBENCH] = { name: "Workbench", tiles: [T.WB_TOP, T.PLANKS, T.WB_SIDE], solid: true, opaque: true, pick: 0, hard: 0.9, drop: "workbench", snd: "wood" };
  DEFS[B.BEDROCK] = { name: "Bedrock", tiles: [T.BEDROCK, T.BEDROCK, T.BEDROCK], solid: true, opaque: true, pick: 0, hard: 9999, drop: null, snd: "stone" };
  DEFS[B.FURNACE] = { name: "Furnace", tiles: [T.FURN_TOP, T.FURN_SIDE, T.FURN_FRONT], solid: true, opaque: true, pick: 1, hard: 1.7, drop: "furnace", snd: "stone" };

  /* Items: block items point at a block id. Tools and materials are not placeable. */
  var ITEM_DEFS = {
    grass_block: { name: "Grass Block", block: B.GRASS, tile: T.GRASS_SIDE },
    dirt: { name: "Dirt", block: B.DIRT, tile: T.DIRT },
    cobblestone: { name: "Cobblestone", block: B.COBBLE, tile: T.COBBLE },
    sand: { name: "Sand", block: B.SAND, tile: T.SAND },
    log: { name: "Oak Log", block: B.LOG, tile: T.LOG_SIDE },
    leaves: { name: "Leaves", block: B.LEAVES, tile: T.LEAVES },
    planks: { name: "Planks", block: B.PLANKS, tile: T.PLANKS },
    snow: { name: "Snow", block: B.SNOW, tile: T.SNOW },
    glass: { name: "Glass", block: B.GLASS, tile: T.GLASS },
    torch: { name: "Torch", block: B.TORCH, tile: T.TORCH },
    stone_bricks: { name: "Stone Bricks", block: B.BRICKS, tile: T.BRICKS },
    workbench: { name: "Workbench", block: B.WORKBENCH, tile: T.WB_SIDE },
    furnace: { name: "Furnace", block: B.FURNACE, tile: T.FURN_FRONT },
    stick: { name: "Stick", custom: "stick" },
    coal: { name: "Coal", custom: "coal" },
    iron: { name: "Iron Nugget", custom: "iron" },
    apple: { name: "Wild Apple", custom: "apple", food: 4 },
    roasted_apple: { name: "Roasted Apple", custom: "roasted_apple", food: 7 },
    pick_wood: { name: "Wooden Pickaxe", custom: "pick_wood", tool: "pick", tier: 1, dmg: 3 },
    pick_stone: { name: "Stone Pickaxe", custom: "pick_stone", tool: "pick", tier: 2, dmg: 4 },
    pick_iron: { name: "Iron Pickaxe", custom: "pick_iron", tool: "pick", tier: 3, dmg: 5 },
    sword_stone: { name: "Stone Sword", custom: "sword_stone", tool: "sword", tier: 2, dmg: 7 },
    sword_iron: { name: "Iron Sword", custom: "sword_iron", tool: "sword", tier: 3, dmg: 10 }
  };
  var ITEM_ORDER = ["planks", "log", "cobblestone", "dirt", "grass_block", "sand", "stone_bricks", "workbench", "furnace", "torch", "glass", "leaves", "snow", "stick", "coal", "iron", "apple", "roasted_apple", "pick_wood", "pick_stone", "pick_iron", "sword_stone", "sword_iron"];

  var RECIPES = [
    { id: "planks", out: "planks", n: 4, need: { log: 1 }, station: null },
    { id: "sticks", out: "stick", n: 4, need: { planks: 2 }, station: null },
    { id: "workbench", out: "workbench", n: 1, need: { planks: 4 }, station: null },
    { id: "furnace", out: "furnace", n: 1, need: { cobblestone: 8 }, station: null },
    { id: "pick_wood", out: "pick_wood", n: 1, need: { planks: 3, stick: 2 }, station: null },
    { id: "torches", out: "torch", n: 4, need: { stick: 1, coal: 1 }, station: null },
    { id: "bricks", out: "stone_bricks", n: 4, need: { cobblestone: 4 }, station: null },
    { id: "glass", out: "glass", n: 2, need: { sand: 2, coal: 1 }, station: null },
    { id: "pick_stone", out: "pick_stone", n: 1, need: { cobblestone: 3, stick: 2 }, station: "workbench" },
    { id: "sword_stone", out: "sword_stone", n: 1, need: { cobblestone: 2, stick: 1 }, station: "workbench" },
    { id: "pick_iron", out: "pick_iron", n: 1, need: { iron: 3, stick: 2 }, station: "workbench" },
    { id: "sword_iron", out: "sword_iron", n: 1, need: { iron: 2, stick: 1 }, station: "workbench" },
    { id: "roasted_apple", out: "roasted_apple", n: 1, need: { apple: 1, coal: 1 }, station: "furnace" }
  ];

  /* ---------------------------------------------------------------- RNG / noise */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash2(ix, iz, seed) {
    var h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = h ^ (h >>> 16);
    return (h >>> 0) / 2147483648 - 1;
  }
  function hash3(ix, iy, iz, seed) {
    var h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 1103515245) ^ Math.imul(iz | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = h ^ (h >>> 16);
    return (h >>> 0) / 2147483648 - 1;
  }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function noise2(x, z, seed) {
    var ix = Math.floor(x), iz = Math.floor(z), fx = smooth(x - ix), fz = smooth(z - iz);
    var a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fz);
  }
  function fbm2(x, z, seed, oct) {
    var s = 0, amp = 0.55, f = 1, norm = 0;
    for (var i = 0; i < (oct || 3); i++) { s += noise2(x * f, z * f, seed + i * 37) * amp; norm += amp; amp *= 0.5; f *= 2.03; }
    return s / norm;
  }
  function noise3(x, y, z, seed) {
    var ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    var fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
    var a = lerp(lerp(hash3(ix, iy, iz, seed), hash3(ix + 1, iy, iz, seed), fx), lerp(hash3(ix, iy + 1, iz, seed), hash3(ix + 1, iy + 1, iz, seed), fx), fy);
    var b = lerp(lerp(hash3(ix, iy, iz + 1, seed), hash3(ix + 1, iy, iz + 1, seed), fx), lerp(hash3(ix, iy + 1, iz + 1, seed), hash3(ix + 1, iy + 1, iz + 1, seed), fx), fy);
    return lerp(a, b, fz);
  }

  /* ---------------------------------------------------------------- world access */
  function idx(x, y, z) { return x + WX * (z + WZ * y); }
  function inBounds(x, y, z) { return x >= 0 && x < WX && y >= 0 && y < WY && z >= 0 && z < WZ; }
  function getRaw(w, x, y, z) {
    if (y < 0) return B.BEDROCK;
    if (y >= WY) return B.AIR;
    if (x < 0 || x >= WX || z < 0 || z >= WZ) return B.AIR;
    return w.data[x + WX * (z + WZ * y)];
  }
  function setRaw(w, x, y, z, b) {
    if (!inBounds(x, y, z)) return false;
    w.data[x + WX * (z + WZ * y)] = b; return true;
  }
  function solidBlock(b) { var d = DEFS[b]; return !!(d && d.solid); }
  function opaqueBlock(b) { var d = DEFS[b]; return !!(d && d.opaque); }
  function solidAt(w, x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y < 0) return true;
    if (y >= WY) return false;
    if (x < 0 || x >= WX || z < 0 || z >= WZ) return true; /* world border */
    return solidBlock(w.data[x + WX * (z + WZ * y)]);
  }
  function groundY(w, x, z) {
    x = Math.floor(x); z = Math.floor(z);
    if (x < 0 || x >= WX || z < 0 || z >= WZ) return -1;
    for (var y = WY - 1; y >= 0; y--) {
      var b = w.data[x + WX * (z + WZ * y)];
      if (b !== B.AIR && b !== B.WATER && b !== B.LEAVES && b !== B.LOG && b !== B.TORCH) return y;
    }
    return -1;
  }
  function topSolidY(w, x, z) {
    x = Math.floor(x); z = Math.floor(z);
    if (x < 0 || x >= WX || z < 0 || z >= WZ) return -1;
    for (var y = WY - 1; y >= 0; y--) {
      var b = w.data[x + WX * (z + WZ * y)];
      if (b !== B.AIR && b !== B.WATER && b !== B.LEAVES && b !== B.LOG && b !== B.TORCH) return y;
    }
    return -1;
  }
  function setEdit(w, x, y, z, b) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!inBounds(x, y, z)) return false;
    w.data[x + WX * (z + WZ * y)] = b;
    w.edits.push([x, y, z, b]);
    if (w.edits.length > 6000) w.edits.splice(0, w.edits.length - 6000);
    return true;
  }

  /* ---------------------------------------------------------------- terrain */
  function rawHeight(x, z, seed) {
    var dx = (x - 47.5) / 48, dz = (z - 48.5) / 48;
    var r = Math.max(Math.abs(dx), Math.abs(dz));
    var fall = smoothstep(0.48, 0.98, r);
    var h = 24.2 + fbm2(x * 0.034 + 3.1, z * 0.034 + 8.7, seed + 11, 4) * 7.8 + fbm2(x * 0.12 + 5.0, z * 0.12 + 2.0, seed + 29, 2) * 1.7;
    /* snow peak to the north-east of spawn */
    var mx = x - 66, mz = z - 33; h += 11.5 * Math.exp(-(mx * mx + mz * mz) / 135);
    /* rocky rise on the east side for the cave entrance */
    var cx = x - 62, cz = z - 40; h += 4.2 * Math.exp(-(cx * cx + cz * cz) / 50);
    /* small pond west of spawn */
    var px = x - 37, pz = z - 57; h -= 5.4 * Math.exp(-(px * px + pz * pz) / 34);
    h -= fall * 17;
    /* keep a broad, gentle meadow around the trailhead for every seed */
    var sd = Math.hypot(x - 48, z - 49);
    if (sd < 10.5) h = lerp(25.0, h, smoothstep(6.2, 10.5, sd));
    return clamp(Math.round(h), 3, WY - 10);
  }

  function generate(seed) {
    seed = (seed >>> 0) || 1;
    var w = { seed: seed, data: new Uint8Array(WX * WY * WZ), edits: [], spawn: { x: 48.5, y: 26, z: 49.5 }, heights: new Int16Array(WX * WZ) };
    var rnd = mulberry32(seed ^ 0x9e3779b9);
    var x, y, z, h, b;
    var heights = w.heights;
    for (z = 0; z < WZ; z++) for (x = 0; x < WX; x++) heights[x + z * WX] = rawHeight(x, z, seed);
    function H(x, z) { x = clamp(x, 0, WX - 1); z = clamp(z, 0, WZ - 1); return heights[x + z * WX]; }

    /* columns */
    for (z = 0; z < WZ; z++) for (x = 0; x < WX; x++) {
      h = heights[x + z * WX];
      var rocky = h >= 31;
      var snowy = h >= 34;
      var top = (h <= SY + 1) ? B.SAND : snowy ? B.SNOW : rocky ? B.STONE : B.GRASS;
      for (y = 0; y <= h; y++) {
        if (y === 0) b = B.BEDROCK;
        else if (y === h) b = top;
        else if (y >= h - 3) b = (h <= SY + 1) ? B.SAND : rocky ? B.STONE : B.DIRT;
        else b = B.STONE;
        w.data[idx(x, y, z)] = b;
      }
      for (y = h + 1; y <= SY; y++) w.data[idx(x, y, z)] = B.WATER;
    }

    /* cave entrance tunnel into the eastern rise, opens around (62, 43), heads north and down */
    var mouthX = 62, mouthZ = 43;
    var mouthTop = H(mouthX, mouthZ) + 1;
    var mY = mouthTop;
    for (var i = 0; i <= 12; i++) {
      var cz = mouthZ - i;
      var cy = Math.round(mouthTop - i * 0.48);
      var halfW = i >= 10 ? 2 : 1;
      for (var tx = mouthX - halfW; tx <= mouthX + halfW; tx++) for (var ty = cy; ty <= cy + 2; ty++) {
        if (tx > 0 && tx < WX - 1 && ty > 1 && ty < WY - 1 && cz > 0 && cz < WZ - 1) w.data[idx(tx, ty, cz)] = B.AIR;
      }
      mY = cy;
    }
    /* small treasure chamber at the end */
    var chamberZ = mouthZ - 13, chamberX = mouthX, chamberY = Math.round(mouthTop - 12 * 0.48);
    for (x = chamberX - 3; x <= chamberX + 3; x++) for (z = chamberZ - 3; z <= chamberZ + 2; z++) for (y = chamberY - 1; y <= chamberY + 2; y++) {
      var d2 = Math.abs(x - chamberX) + Math.abs(z - chamberZ + 0.5);
      if (d2 <= 4.5 && inBounds(x, y, z) && y > 1) w.data[idx(x, y, z)] = B.AIR;
    }
    /* light the chamber with two torches and leave an ore seam on its walls */
    var chamberFloor = chamberY - 2;
    for (y = chamberFloor; y < chamberFloor + 4; y++) {
      var fb = getRaw(w, chamberX, y, chamberZ + 1);
      if (fb === B.AIR) { var below = getRaw(w, chamberX, y - 1, chamberZ + 1); if (below !== B.AIR) { w.data[idx(chamberX, y, chamberZ + 1)] = B.TORCH; break; } }
    }
    for (y = chamberFloor; y < chamberFloor + 4; y++) {
      var fb2 = getRaw(w, chamberX - 2, y, chamberZ + 1);
      if (fb2 === B.AIR) { var below2 = getRaw(w, chamberX - 2, y - 1, chamberZ + 1); if (below2 !== B.AIR) { w.data[idx(chamberX - 2, y, chamberZ + 1)] = B.TORCH; break; } }
    }
    /* make sure the tunnel floor is solid near the mouth */
    for (i = 0; i < 12; i++) {
      var fz = mouthZ - i, fy = Math.round(mouthTop - i * 0.48) - 1;
      for (x = mouthX - 1; x <= mouthX + 1; x++) if (inBounds(x, fy, fz) && getRaw(w, x, fy, fz) === B.AIR) w.data[idx(x, fy, fz)] = B.STONE;
    }

    /* noise caves in the stone, sampled on 2x2x2 cells for quick startup */
    for (z = 2; z < WZ - 3; z += 2) for (x = 2; x < WX - 3; x += 2) {
      if (Math.hypot(x - 48, z - 49) < 6) continue;
      h = heights[x + z * WX];
      for (y = 4; y < h - 4; y += 2) {
        var a1 = noise3(x * 0.075, y * 0.115, z * 0.075, seed + 71);
        var a2 = noise3(x * 0.075 + 31, y * 0.115 + 9, z * 0.075 + 17, seed + 113);
        if (a1 * a1 + a2 * a2 < 0.024) {
          for (var cdz = 0; cdz < 2; cdz++) for (var cdx = 0; cdx < 2; cdx++) for (var cdy = 0; cdy < 2; cdy++) {
            var cxx = x + cdx, cyy = y + cdy, czz = z + cdz;
            if (cyy > 4 && cyy < heights[Math.min(WX - 1, cxx) + Math.min(WZ - 1, czz) * WX] - 2 && w.data[idx(cxx, cyy, czz)] === B.STONE) w.data[idx(cxx, cyy, czz)] = B.AIR;
          }
        }
      }
    }

    /* ores: coal is common, iron sits lower and deeper, in small 2x2x2 seams */
    for (z = 1; z < WZ - 2; z += 2) for (x = 1; x < WX - 2; x += 2) {
      h = heights[x + z * WX];
      for (y = 3; y < h - 2; y += 2) {
        if (w.data[idx(x, y, z)] !== B.STONE) continue;
        var oc = noise3(x * 0.2 + 4.2, y * 0.22, z * 0.2 + 1.3, seed + 201);
        var oc2 = noise3(x * 0.3 + 9, y * 0.3, z * 0.3 + 2, seed + 207);
        var oi = noise3(x * 0.22 + 17, y * 0.24 + 3, z * 0.22 + 11, seed + 301);
        var ore = 0;
        if (oc > 0.4 && oc2 > -0.08) ore = B.COAL;
        else if (oi > 0.4 && oc2 < 0.3 && y < 21) ore = B.IRON;
        if (ore) for (var odz = 0; odz < 2; odz++) for (var odx = 0; odx < 2; odx++) for (var ody = 0; ody < 2; ody++) {
          var ox2 = x + odx, oy2 = y + ody, oz2 = z + odz;
          if (ore === B.IRON && oy2 > 21) continue;
          if (w.data[idx(ox2, oy2, oz2)] === B.STONE) w.data[idx(ox2, oy2, oz2)] = ore;
        }
      }
    }
    /* rich ore seams on the chamber walls */
    for (i = 0; i < 5; i++) {
      var sx = chamberX - 2 + (i % 3), sy = chamberFloor + 1 + (i % 2), sz2 = chamberZ - 3;
      if (inBounds(sx, sy, sz2) && getRaw(w, sx, sy, sz2) === B.STONE) w.data[idx(sx, sy, sz2)] = (i % 2 === 0) ? B.COAL : B.IRON;
    }

    /* trees */
    var trees = [];
    function treeAt(tx, tz, th, force) {
      if (tx < 2 || tx >= WX - 2 || tz < 2 || tz >= WZ - 2) return false;
      var gh = H(tx, tz);
      var ground = topSolidY(w, tx, tz);
      if (ground < 0) return false;
      var gb = getRaw(w, tx, ground, tz);
      if (!force && (gb !== B.GRASS || gh <= SY + 1 || gh >= 30 || ground !== gh)) return false;
      if (force) {
        /* flatten and set grass under the trunk */
        if (getRaw(w, tx, ground, tz) === B.AIR) return false;
      }
      th = th || (4 + Math.floor(rnd() * 3));
      var topY = ground + th;
      if (topY + 3 >= WY) return false;
      for (y = ground + 1; y <= topY; y++) setRaw(w, tx, y, tz, B.LOG);
      var layers = [[0, 2], [1, 2], [2, 1], [3, 1]];
      for (var li = 0; li < layers.length; li++) {
        var dy = layers[li][0], rad = layers[li][1];
        var ly = topY - 1 + dy;
        for (var lx = -rad; lx <= rad; lx++) for (var lz = -rad; lz <= rad; lz++) {
          if (Math.abs(lx) === rad && Math.abs(lz) === rad && (rad > 1 || li > 1)) continue;
          if (li >= 2 && Math.abs(lx) + Math.abs(lz) > rad + 1) continue;
          if (lx === 0 && lz === 0) continue;
          var bx = tx + lx, bz = tz + lz;
          if (inBounds(bx, ly, bz) && getRaw(w, bx, ly, bz) === B.AIR) setRaw(w, bx, ly, bz, B.LEAVES);
        }
      }
      setRaw(w, tx, topY, tz, B.LEAVES);
      setRaw(w, tx, topY + 1, tz, B.LEAVES);
      return true;
    }
    /* hand-placed trees near spawn so the first minute is always easy */
    [[45, 47, 5], [52, 46, 5], [43, 51, 4], [54, 52, 6], [49, 41, 5], [52, 55, 4]].forEach(function (t) { treeAt(t[0], t[1], t[2], true); trees.push([t[0], t[1]]); });
    /* scattered forest */
    var treeCount = 0;
    for (var tries = 0; tries < 420 && treeCount < 46; tries++) {
      var tx2 = 5 + Math.floor(rnd() * (WX - 10)), tz2 = 5 + Math.floor(rnd() * (WZ - 10));
      if (Math.hypot(tx2 - 48, tz2 - 49) < 10.5) continue;
      if (Math.abs(tx2 - 62) < 5 && Math.abs(tz2 - 37) < 10) continue;
      if (Math.abs(tx2 - 37) < 4 && Math.abs(tz2 - 57) < 4) continue;
      if (Math.abs(tx2 - 55) < 4 && Math.abs(tz2 - 52) < 4) continue;
      var gh2 = H(tx2, tz2);
      if (gh2 <= SY + 1 || gh2 >= 29) continue;
      if (Math.abs(H(tx2 + 1, tz2) - gh2) > 1 || Math.abs(H(tx2, tz2 + 1) - gh2) > 1) continue;
      if (getRaw(w, tx2, gh2, tz2) !== B.GRASS) continue;
      var ok = true;
      for (var k = 0; k < trees.length; k++) if (Math.hypot(tx2 - trees[k][0], tz2 - trees[k][1]) < 5.5) { ok = false; break; }
      if (!ok) continue;
      if (treeAt(tx2, tz2, 4 + Math.floor(rnd() * 3), false)) { trees.push([tx2, tz2]); treeCount++; }
    }

    /* little stone-and-coal boulder clearing east of spawn */
    (function () {
      var bx = 55, bz = 52, by = H(bx, bz);
      var cells = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, 1, 1], [1, 1, 0], [0, 2, 0]];
      for (var i2 = 0; i2 < cells.length; i2++) {
        var xx = bx + cells[i2][0], yy = by + 1 + cells[i2][1], zz = bz + cells[i2][2];
        if (!inBounds(xx, yy, zz)) continue;
        var cur = getRaw(w, xx, yy, zz);
        if (cur === B.AIR || cur === B.LEAVES) setRaw(w, xx, yy, zz, (i2 === 1 || i2 === 5 || i2 === 6) ? B.COAL : B.STONE);
      }
      /* guarantee a few surface coal blocks */
      var c1x = bx, c1z = bz;
      for (var care = 0; care < 6; care++) {
        var cx2 = c1x + (care % 3) - 1, cz2 = c1z + Math.floor(care / 3) - 1;
        var gy = topSolidY(w, cx2, cz2);
        if (gy > 0 && inBounds(cx2, gy, cz2)) setRaw(w, cx2, gy, cz2, care % 2 ? B.COAL : B.STONE);
        if (gy > 0 && inBounds(cx2, gy + 1, cz2) && care < 3) setRaw(w, cx2, gy + 1, cz2, B.COAL);
      }
    })();

    /* spawn */
    var sgy = topSolidY(w, 48, 49);
    w.spawn = { x: 48.5, y: sgy + 1, z: 49.5 };
    /* clear any leaves above spawn */
    for (y = sgy + 1; y <= sgy + 3; y++) for (x = 47; x <= 49; x++) for (z = 48; z <= 50; z++) if (getRaw(w, x, y, z) === B.LEAVES) setRaw(w, x, y, z, B.AIR);
    return w;
  }

  function load(seed, edits) {
    var w = generate(seed);
    if (edits && edits.length) {
      for (var i = 0; i < edits.length; i++) {
        var e = edits[i];
        if (!e || e.length < 4) continue;
        if (inBounds(e[0], e[1], e[2])) w.data[idx(e[0], e[1], e[2])] = e[3];
      }
    }
    w.edits = [];
    if (edits) for (var j = 0; j < edits.length; j++) if (edits[j] && edits[j].length >= 4) w.edits.push(edits[j].slice(0, 4));
    return w;
  }

  /* ---------------------------------------------------------------- raycast (DDA) */
  function raycast(w, ox, oy, oz, dx, dy, dz, maxDist) {
    var x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    var stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
    var stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
    var stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;
    var tDeltaX = stepX ? Math.abs(1 / dx) : Infinity;
    var tDeltaY = stepY ? Math.abs(1 / dy) : Infinity;
    var tDeltaZ = stepZ ? Math.abs(1 / dz) : Infinity;
    var tMaxX = stepX ? ((stepX > 0 ? (x + 1 - ox) : (ox - x)) * tDeltaX) : Infinity;
    var tMaxY = stepY ? ((stepY > 0 ? (y + 1 - oy) : (oy - y)) * tDeltaY) : Infinity;
    var tMaxZ = stepZ ? ((stepZ > 0 ? (z + 1 - oz) : (oz - z)) * tDeltaZ) : Infinity;
    var nx = 0, ny = 0, nz = 0, t = 0;
    var guard = 0;
    while (t <= maxDist && guard++ < 128) {
      if (x >= 0 && x < WX && y >= 0 && y < WY && z >= 0 && z < WZ) {
        var b = w.data[idx(x, y, z)];
        if (b !== B.AIR && b !== B.WATER) {
          return { x: x, y: y, z: z, nx: nx, ny: ny, nz: nz, dist: t, block: b };
        }
      } else if (y < 0 || y >= WY) break;
      if (tMaxX <= tMaxY && tMaxX <= tMaxZ) { t = tMaxX; x += stepX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0; }
      else if (tMaxY <= tMaxZ) { t = tMaxY; y += stepY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0; }
      else { t = tMaxZ; z += stepZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ; }
    }
    return null;
  }

  /* ---------------------------------------------------------------- procedural atlas */
  function px(ctx, x, y, c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }
  function tileStart(ctx, ti) { var col = ti % ATLAS_COLS, row = Math.floor(ti / ATLAS_COLS); ctx.save(); ctx.translate(col * TILE_PX, row * TILE_PX); ctx.beginPath(); ctx.rect(0, 0, 16, 16); ctx.clip(); ctx.clearRect(0, 0, 16, 16); }
  function tileEnd(ctx) { ctx.restore(); }
  function noiseTile(ctx, ti, colors, seed, extras) {
    tileStart(ctx, ti);
    var r = mulberry32(seed);
    for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
      var idxc = Math.floor(r() * colors.length);
      px(ctx, x, y, colors[idxc]);
    }
    if (extras) extras(ctx, r);
    tileEnd(ctx);
  }

  function makeAtlas() {
    var cv = document.createElement("canvas"); cv.width = ATLAS_PX; cv.height = ATLAS_PX;
    var ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false;

    /* 0 grass top */
    noiseTile(ctx, T.GRASS_TOP, ["#68a63a", "#73b240", "#5f9c34", "#7dbc49", "#6eaa3c"], 101, function (c, r) {
      for (var i = 0; i < 16; i++) { var x = Math.floor(r() * 16), y = Math.floor(r() * 16); px(c, x, y, i % 2 ? "#8cc954" : "#548c2d"); if (i % 4 === 0) { px(c, (x + 1) % 16, y, "#88c650"); px(c, x, (y + 1) % 16, "#4d8229"); } }
    });
    /* 1 grass side */
    noiseTile(ctx, T.GRASS_SIDE, ["#845535", "#8c5c3a", "#7a4d2f", "#946442"], 102, function (c, r) {
      var depth = [4, 3, 5, 3, 6, 4, 3, 5, 4, 6, 3, 4, 5, 3, 4, 4];
      for (var x = 0; x < 16; x++) for (var y = 0; y < depth[x]; y++) px(c, x, y, ["#68a63a", "#76b544", "#5b9632"][Math.floor(r() * 3)]);
      for (var x2 = 0; x2 < 16; x2 += 3) px(c, x2, depth[x2] + (r() < 0.5 ? 0 : 1), "#5b9632");
      for (var i = 0; i < 7; i++) px(c, Math.floor(r() * 16), 7 + Math.floor(r() * 8), i % 2 ? "#6d4429" : "#9d6c48");
    });
    /* 2 dirt */
    noiseTile(ctx, T.DIRT, ["#845535", "#8c5c3a", "#7a4d2f", "#8f603e", "#754a2d"], 103, function (c, r) {
      for (var i = 0; i < 10; i++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), i % 2 ? "#6b4228" : "#9c6a46");
    });
    /* 3 stone */
    noiseTile(ctx, T.STONE, ["#7f858b", "#878e94", "#777d84", "#8c9399", "#72787f"], 104, function (c, r) {
      for (var i = 0; i < 5; i++) { var x = Math.floor(r() * 12) + 1, y = Math.floor(r() * 12) + 1; px(c, x, y, "#656b72"); px(c, x + 1, y, "#686e75"); px(c, x + 1, y + 1, "#666c73"); px(c, x + 2, y + 1, "#62686f"); px(c, x + 2, y, "#969da3"); }
      for (var j = 0; j < 8; j++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), "#9aa1a7");
    });
    /* 4 cobblestone */
    noiseTile(ctx, T.COBBLE, ["#737a81", "#7c838a", "#868d93"], 105, function (c) {
      var dark = "#4d5359", hi = "#98a0a6", mid = "#6f767d";
      /* irregular stones with dark mortar */
      var stones = [[1, 1, 5, 4], [7, 1, 4, 3], [12, 1, 3, 4], [1, 6, 3, 4], [5, 5, 5, 4], [11, 6, 4, 3], [1, 11, 6, 4], [8, 10, 3, 5], [12, 10, 3, 5], [5, 10, 2, 3]];
      c.fillStyle = dark; c.fillRect(0, 0, 16, 16);
      for (var i = 0; i < stones.length; i++) {
        var s = stones[i];
        c.fillStyle = i % 2 ? "#848b92" : "#737a81"; c.fillRect(s[0], s[1], s[2] - 1, s[3] - 1);
        c.fillStyle = hi; c.fillRect(s[0], s[1], Math.max(1, s[2] - 2), 1); c.fillRect(s[0], s[1], 1, Math.max(1, s[3] - 2));
        c.fillStyle = mid; c.fillRect(s[0] + 1, s[1] + s[3] - 2, Math.max(1, s[2] - 2), 1);
      }
    });
    /* 5 sand */
    noiseTile(ctx, T.SAND, ["#dfcc8e", "#d8c384", "#e6d599", "#d2bc7b", "#e2cf90"], 106, function (c, r) {
      for (var i = 0; i < 12; i++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), i % 2 ? "#c5ae6a" : "#f0e2ae");
    });
    /* 6 log side */
    noiseTile(ctx, T.LOG_SIDE, ["#6a492c", "#735032", "#614226", "#7a5636"], 107, function (c, r) {
      var dark = "#4c321d", light = "#89633f";
      for (var x = 0; x < 16; x++) {
        if (x % 4 === 0) for (var y = 0; y < 16; y++) px(c, x, y, dark);
        if (x % 4 === 2) for (var y2 = 0; y2 < 16; y2++) if (r() < 0.8) px(c, x, y2, light);
      }
      px(c, 5, 3, dark); px(c, 5, 4, "#3f2917"); px(c, 6, 4, dark); px(c, 6, 5, "#3f2917");
      px(c, 11, 10, dark); px(c, 11, 11, "#3f2917"); px(c, 12, 11, dark); px(c, 12, 12, "#3f2917");
      for (var k = 0; k < 12; k++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), r() < 0.5 ? "#583c22" : "#80603d");
    });
    /* 7 log top */
    tileStart(ctx, T.LOG_TOP);
    for (var ly = 0; ly < 16; ly++) for (var lx = 0; lx < 16; lx++) {
      var dr = Math.max(Math.abs(lx - 7.5), Math.abs(ly - 7.5));
      var ring = Math.floor(dr);
      var col = ring === 7 ? "#5a3d24" : (ring % 2 === 0 ? "#b58f5e" : "#9e784a");
      if (ring === 1) col = "#c19b69";
      px(ctx, lx, ly, col);
    }
    px(ctx, 6, 7, "#7f5c35"); px(ctx, 9, 8, "#7f5c35"); px(ctx, 8, 5, "#8b6740");
    tileEnd(ctx);
    /* 8 leaves */
    tileStart(ctx, T.LEAVES);
    (function () {
      var r = mulberry32(108);
      var pal = ["#2f6b2a", "#397a31", "#438b39", "#32712c", "#4f983f", "#2a6126"];
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        px(ctx, x, y, pal[Math.floor(r() * pal.length)]);
      }
      /* soft leafy clumps: dark underside, bright top highlight */
      for (var i = 0; i < 24; i++) {
        var x = Math.floor(r() * 14), y2 = Math.floor(r() * 14), c = i % 3 === 0 ? "#5daa48" : i % 3 === 1 ? "#2e6a29" : "#488f3c";
        px(ctx, x, y2, c); px(ctx, x + 1, y2, c); px(ctx, x, y2 + 1, c); px(ctx, x + 1, y2 + 1, "#3a7c32");
        if (i % 4 === 0) px(ctx, x, y2, "#74bd58");
        if (i % 5 === 0) px(ctx, x + 1, y2 + 2, "#235621");
      }
    })();
    tileEnd(ctx);
    /* 9 planks */
    noiseTile(ctx, T.PLANKS, ["#b8834b", "#b07a44", "#bf8c54", "#a9753f"], 109, function (c, r) {
      for (var band = 0; band < 4; band++) {
        var y = band * 4;
        for (var x = 0; x < 16; x++) px(c, x, y, "#6f4a29");
        for (var x2 = 0; x2 < 16; x2++) if (r() < 0.35) px(c, x2, y + 1 + Math.floor(r() * 2), "#946236");
        var joint = band % 2 === 0 ? 7 : 12;
        px(c, joint, y + 1, "#7a5230"); px(c, joint, y + 2, "#7a5230"); px(c, joint, y + 3, "#5d3b1e");
        px(c, (joint + 8) % 16, y + 1, "#d3a46c");
      }
      px(c, 0, 15, "#6f4a29");
    });
    /* 10 water (semi transparent) */
    tileStart(ctx, T.WATER);
    ctx.fillStyle = "rgba(48,124,190,0.74)"; ctx.fillRect(0, 0, 16, 16);
    for (var wy = 0; wy < 16; wy++) for (var wx = 0; wx < 16; wx++) {
      var wv = Math.sin((wx + wy * 2.1) * 0.8) + Math.sin(wx * 0.5 - wy * 0.9);
      if (wv > 1.25) px(ctx, wx, wy, "rgba(150,218,248,0.58)");
      else if (wv < -1.3) px(ctx, wx, wy, "rgba(24,84,146,0.5)");
    }
    tileEnd(ctx);
    /* 11 coal ore */
    noiseTile(ctx, T.COAL, ["#7f858b", "#878e94", "#777d84", "#8c9399"], 111, function (c, r) {
      var spots = [[2, 3, 3, 2], [9, 2, 3, 3], [5, 9, 4, 3], [11, 10, 3, 3]];
      for (var i = 0; i < spots.length; i++) {
        var s = spots[i];
        c.fillStyle = "#1d2226"; c.fillRect(s[0], s[1], s[2], s[3]);
        c.fillStyle = "#343c43"; c.fillRect(s[0], s[1], s[2] - 1, 1);
        c.fillStyle = "#111417"; c.fillRect(s[0] + 1, s[1] + s[3] - 1, s[2] - 1, 1);
      }
      for (var j = 0; j < 5; j++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), "#2a3137");
    });
    /* 12 iron ore */
    noiseTile(ctx, T.IRON, ["#7f858b", "#878e94", "#777d84", "#8c9399"], 112, function (c, r) {
      var spots = [[2, 2, 3, 2], [9, 3, 3, 3], [4, 9, 3, 3], [11, 10, 3, 2]];
      for (var i = 0; i < spots.length; i++) {
        var s = spots[i];
        c.fillStyle = "#d59a6f"; c.fillRect(s[0], s[1], s[2], s[3]);
        c.fillStyle = "#f2c9a4"; c.fillRect(s[0], s[1], s[2] - 1, 1);
        c.fillStyle = "#a96d48"; c.fillRect(s[0] + 1, s[1] + s[3] - 1, s[2] - 1, 1);
      }
      for (var j = 0; j < 4; j++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), "#e8b58c");
    });
    /* 13 snow */
    noiseTile(ctx, T.SNOW, ["#eef4fa", "#e4edf6", "#f8fbff", "#dde8f3"], 113, function (c, r) {
      for (var i = 0; i < 8; i++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), "#c9d9ea");
    });
    /* 14 glass */
    tileStart(ctx, T.GLASS);
    ctx.fillStyle = "rgba(175,228,245,0.20)"; ctx.fillRect(0, 0, 16, 16);
    (function () {
      var edge = "rgba(222,248,255,0.92)";
      for (var i = 0; i < 16; i++) { px(ctx, i, 0, edge); px(ctx, i, 15, edge); px(ctx, 0, i, edge); px(ctx, 15, i, edge); }
      for (var j = 0; j < 4; j++) { px(ctx, 3 + j, 9 - j, "rgba(235,252,255,0.85)"); px(ctx, 10 + j, 6 - j, "rgba(235,252,255,0.65)"); }
      px(ctx, 1, 1, "rgba(255,255,255,0.95)"); px(ctx, 14, 14, "rgba(160,220,240,0.9)");
    })();
    tileEnd(ctx);
    /* 15 torch */
    tileStart(ctx, T.TORCH);
    (function () {
      function p(x, y, c) { px(ctx, x, y, c); }
      for (var y = 7; y < 16; y++) { p(7, y, "#7b532d"); p(8, y, "#9c6b3f"); if (y % 3 === 0) p(8, y, "#6d4827"); }
      var flame = ["....oo..", "...oOOo.", "..oOyYO.", "..oyYYo.", "...oYYo.", "....oo.."];
      var cmap = { o: "#ff8a1f", O: "#ffb52e", y: "#ffd95a", Y: "#fff2a6" };
      for (var fy = 0; fy < flame.length; fy++) for (var fx = 0; fx < flame[fy].length; fx++) { var ch = flame[fy][fx]; if (cmap[ch]) p(4 + fx, 1 + fy, cmap[ch]); }
      p(7, 5, "#ff9d2b"); p(8, 5, "#ffe07a");
    })();
    tileEnd(ctx);
    /* 16 stone bricks */
    tileStart(ctx, T.BRICKS);
    ctx.fillStyle = "#b3a28e"; ctx.fillRect(0, 0, 16, 16);
    for (var row = 0; row < 4; row++) {
      var oy = row * 4;
      var off = row % 2 === 0 ? 0 : -4;
      for (var bx = -1; bx < 4; bx++) {
        var sx = bx * 8 + off + 1, sy = oy + 1;
        ctx.fillStyle = (row + bx) % 2 === 0 ? "#ad5a40" : "#9f4e36"; ctx.fillRect(sx, sy, 6, 2);
        px(ctx, sx, sy, "#c47457"); px(ctx, sx + 1, sy, "#bd6a4e");
        px(ctx, sx, sy + 1, "#8e422c"); px(ctx, sx + 5, sy + 1, "#86402b");
      }
    }
    tileEnd(ctx);
    /* 17 workbench top */
    noiseTile(ctx, T.WB_TOP, ["#a97745", "#a2703f", "#b27f4b"], 117, function (c) {
      c.fillStyle = "#6c4827"; c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16);
      for (var i = 2; i < 14; i++) { px(c, i, 4, "#7a5330"); px(c, 4, i, "#7a5330"); px(c, 11, i, "#7a5330"); px(c, i, 11, "#7a5330"); }
      /* tiny saw and hammer marks */
      c.fillStyle = "#c9d0d6"; c.fillRect(6, 2, 4, 1); c.fillRect(9, 3, 1, 1); px(c, 6, 2, "#8d949b");
      c.fillStyle = "#5c3a1d"; c.fillRect(7, 6, 1, 4); c.fillStyle = "#b9c1c8"; c.fillRect(6, 6, 3, 1);
      c.fillStyle = "#6c4827"; c.fillRect(13, 13, 1, 1); c.fillRect(2, 13, 1, 1); c.fillRect(13, 2, 1, 1);
    });
    /* 18 workbench side */
    noiseTile(ctx, T.WB_SIDE, ["#8f6238", "#865a33", "#9a6b3e"], 118, function (c, r) {
      for (var y = 3; y < 16; y += 4) for (var x = 0; x < 16; x++) px(c, x, y, "#5f3f22");
      c.fillStyle = "#5a3b20"; c.fillRect(0, 0, 3, 16); c.fillRect(13, 0, 3, 16);
      c.fillStyle = "#a97a4a"; c.fillRect(1, 1, 1, 14); c.fillRect(14, 1, 1, 14);
      c.fillStyle = "#c6ccd1"; c.fillRect(7, 4, 3, 1); c.fillRect(8, 5, 1, 1); c.fillRect(5, 4, 1, 2);
      c.fillStyle = "#6d4726"; c.fillRect(5, 6, 1, 3);
      c.fillStyle = "#b8c0c7"; c.fillRect(9, 9, 3, 2); c.fillStyle = "#6d4726"; c.fillRect(10, 11, 1, 1);
      for (var i = 0; i < 8; i++) px(c, 4 + Math.floor(r() * 6), 8 + Math.floor(r() * 6), "#744d2b");
    });
    /* 19 bedrock */
    noiseTile(ctx, T.BEDROCK, ["#2c3037", "#353a42", "#24282e", "#3e444c", "#1f2328"], 119, function (c, r) {
      for (var i = 0; i < 10; i++) { var x = Math.floor(r() * 14), y = Math.floor(r() * 15); c.fillStyle = i % 2 ? "#4a515a" : "#171a1e"; c.fillRect(x, y, 2, 2); }
    });
    /* 20 furnace top */
    tileStart(ctx, T.FURN_TOP);
    (function () {
      ctx.fillStyle = "#747b82"; ctx.fillRect(0, 0, 16, 16);
      for (var i = 0; i < 16; i++) { px(ctx, i, 0, "#5a6068"); px(ctx, i, 15, "#5a6068"); px(ctx, 0, i, "#5a6068"); px(ctx, 15, i, "#5a6068"); }
      for (var j = 3; j < 13; j++) for (var k = 3; k < 13; k++) px(ctx, j, k, ((j + k) % 2) ? "#3c4148" : "#2c3035");
      ctx.fillStyle = "#8a9198"; ctx.fillRect(2, 2, 12, 1); ctx.fillRect(2, 13, 12, 1);
      px(ctx, 7, 7, "#ffb347"); px(ctx, 8, 8, "#ff8a2a"); px(ctx, 6, 9, "#5a2d10");
    })();
    tileEnd(ctx);
    /* 21 furnace side (stone body with iron bands and rivets) */
    noiseTile(ctx, T.FURN_SIDE, ["#7b8289", "#858c93", "#727980", "#8e959c"], 121, function (c, r) {
      for (var row = 0; row < 4; row++) {
        var y = row * 4;
        for (var x = 0; x < 16; x++) if ((x + (row % 2) * 4) % 8 === 0) { px(c, x, y, "#5a6067"); px(c, x, y + 1, "#5a6067"); px(c, x, y + 2, "#5a6067"); }
      }
      c.fillStyle = "#3a3f45"; c.fillRect(0, 6, 16, 2); c.fillRect(0, 13, 16, 1);
      [[2, 6], [7, 6], [13, 6], [4, 13], [11, 13]].forEach(function (p) { px(c, p[0], p[1], "#c7ced4"); px(c, p[0] + 1, p[1] + 1, "#22262a"); });
      for (var i = 0; i < 6; i++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), r() < 0.5 ? "#666d74" : "#9aa1a8");
    });
    /* 22 furnace front (dark firebox with glowing embers and grate) */
    noiseTile(ctx, T.FURN_FRONT, ["#7b8289", "#858c93", "#727980", "#8e959c"], 122, function (c) {
      c.fillStyle = "#4a5057"; c.fillRect(0, 0, 16, 16);
      for (var i = 0; i < 16; i++) { px(c, i, 0, "#5a6067"); px(c, i, 15, "#4a5057"); px(c, 0, i, "#5a6067"); px(c, 15, i, "#4a5057"); }
      c.fillStyle = "#14171a"; c.fillRect(3, 4, 10, 9);
      c.fillStyle = "#ff8a24"; c.fillRect(4, 10, 8, 2);
      c.fillStyle = "#ffc44f"; c.fillRect(5, 10, 3, 1); c.fillRect(10, 10, 2, 1);
      c.fillStyle = "#ff5a14"; c.fillRect(4, 9, 8, 1); px(c, 7, 8, "#ffb43a"); px(c, 9, 8, "#ff7a1f");
      c.fillStyle = "#2a2e33"; c.fillRect(3, 7, 10, 1); c.fillRect(7, 4, 1, 6); c.fillRect(5, 4, 1, 4); c.fillRect(10, 4, 1, 4);
      c.fillStyle = "#8e959c"; c.fillRect(2, 2, 12, 1); c.fillStyle = "#c7ced4"; c.fillRect(3, 2, 2, 1); c.fillRect(11, 2, 2, 1);
    });
    tileEnd(ctx);

    var tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    tex.wrapS = THREE.ClampToEdgeWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.SRGBColorSpace || undefined;
    if (THREE.SRGBColorSpace !== undefined) tex.colorSpace = THREE.SRGBColorSpace; else tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return { texture: tex, canvas: cv };
  }

  function makeCrackTextures() {
    var out = [];
    for (var s = 1; s <= 3; s++) {
      var cv = document.createElement("canvas"); cv.width = 32; cv.height = 32; var c = cv.getContext("2d");
      c.strokeStyle = "rgba(10,12,14," + (0.55 + s * 0.12) + ")"; c.lineWidth = 1.4 + s * 0.35; c.lineCap = "square";
      var cracks = [
        [[16, 16], [9, 7]], [[16, 16], [24, 10]], [[16, 16], [22, 25]], [[16, 16], [8, 22]],
        [[9, 7], [4, 4]], [[24, 10], [29, 5]], [[22, 25], [27, 29]], [[8, 22], [3, 28]],
        [[16, 16], [16, 4]], [[16, 16], [5, 13]], [[16, 16], [27, 19]], [[12, 12], [13, 5]],
        [[19, 19], [21, 30]], [[12, 20], [6, 17]], [[20, 12], [25, 16]]
      ];
      var n = s === 1 ? 5 : s === 2 ? 9 : cracks.length;
      for (var i = 0; i < n; i++) { c.beginPath(); c.moveTo(cracks[i][0][0], cracks[i][0][1]); c.lineTo(cracks[i][1][0], cracks[i][1][1]); c.stroke(); }
      var t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
      out.push(t);
    }
    return out;
  }

  /* Build small dataURL icons for HUD and inventory */
  function makeIcons(atlasCanvas) {
    var icons = {};
    function crop(tile) {
      var cv = document.createElement("canvas"); cv.width = 32; cv.height = 32; var c = cv.getContext("2d"); c.imageSmoothingEnabled = false;
      var col = tile % ATLAS_COLS, row = Math.floor(tile / ATLAS_COLS);
      c.drawImage(atlasCanvas, col * 16, row * 16, 16, 16, 0, 0, 32, 32);
      return cv.toDataURL("image/png");
    }
    for (var id in ITEM_DEFS) {
      var d = ITEM_DEFS[id];
      if (d.tile !== undefined) { icons[id] = crop(d.tile); continue; }
      var cv = document.createElement("canvas"); cv.width = 16; cv.height = 16; var c = cv.getContext("2d");
      c.imageSmoothingEnabled = false;
      var P = function (x, y, col, w, h) { c.fillStyle = col; c.fillRect(x, y, w || 1, h || 1); };
      if (d.custom === "stick") {
        for (var i = 0; i < 9; i++) { P(3 + i, 13 - i, "#9a6a3c", 2, 2); P(3 + i, 13 - i, "#c18a55"); }
      } else if (d.custom === "coal") {
        [[5, 5, 6, 2], [4, 7, 8, 4], [5, 11, 6, 2], [6, 4, 4, 1]].forEach(function (r) { P(r[0], r[1], "#1d2226", r[2], r[3]); });
        P(5, 5, "#404952", 4); P(6, 6, "#2c333a", 2, 2); P(9, 9, "#59636d");
      } else if (d.custom === "iron") {
        [[4, 6, 8, 3], [3, 9, 10, 3], [4, 12, 8, 1]].forEach(function (r) { P(r[0], r[1], "#c88b61", r[2], r[3]); });
        P(4, 6, "#f0c39d", 7); P(4, 7, "#d99a70", 6); P(5, 11, "#a76e4a", 8);
      } else if (d.custom === "apple" || d.custom === "roasted_apple") {
        var roast = d.custom === "roasted_apple";
        [[5, 5, 6, 2], [4, 7, 8, 4], [5, 11, 6, 2], [6, 13, 4, 1]].forEach(function (r) { P(r[0], r[1], roast ? "#b96b2e" : "#d33a34", r[2], r[3]); });
        P(5, 6, roast ? "#f2b55a" : "#f06a5a", 2, 2); P(6, 12, roast ? "#7a431c" : "#9c2422", 4); P(8, 2, "#6b4a2c", 1, 3); P(9, 2, roast ? "#9c7a36" : "#69a83b", 3, 2); P(10, 3, roast ? "#7c5f28" : "#4d8b2d", 2, 1);
        if (roast) { P(9, 9, "#6b3a18", 2, 2); P(4, 10, "#d98a3e", 2, 1); }
      } else if (d.custom === "pick_wood" || d.custom === "pick_stone" || d.custom === "pick_iron") {
        var ironP = d.custom === "pick_iron";
        var head = d.custom === "pick_wood" ? "#b8834b" : ironP ? "#a9bccb" : "#8d959c"; var hi = d.custom === "pick_wood" ? "#d6a56e" : ironP ? "#e8f3fb" : "#bcc4ca";
        var hcol = ironP ? "#7a4c2a" : "#8f6038", hhi = ironP ? "#9a6a3f" : "#b88452";
        for (var j = 0; j < 9; j++) { P(3 + j, 13 - j, hcol, 2, 2); if (j < 8) P(3 + j, 13 - j, hhi); }
        for (var k = 0; k < 7; k++) { P(6 + k, 2 + Math.abs(k - 3) * 0 - (k < 3 ? k : 0), head, 2, 2); }
        /* hook-shaped head: row of pixels curving down on the right */
        [[5, 5], [6, 3], [8, 2], [10, 2], [12, 3], [13, 5], [13, 7], [12, 7], [11, 5], [9, 4], [7, 5], [6, 7]].forEach(function (p) { P(p[0], p[1], head, 2, 2); });
        [[6, 3], [8, 2], [10, 2]].forEach(function (p) { P(p[0], p[1], hi, 2, 1); });
        if (ironP) { P(4, 6, "#5e6f7c", 2, 2); P(12, 8, "#5e6f7c", 2, 2); }
      } else if (d.custom === "sword_stone" || d.custom === "sword_iron") {
        var ironS = d.custom === "sword_iron";
        var bl = ironS ? "#c3d4e2" : "#b8c0c7", bm = ironS ? "#8a9db0" : "#8d959c", bh = ironS ? "#f4fbff" : "#e2e8ec";
        for (var s = 0; s < 9; s++) { P(6 + s, 9 - s, bl, 2, 2); P(6 + s, 9 - s, bm); P(7 + s, 9 - s, bh); }
        P(10, 2, ironS ? "#f4fbff" : "#e8eef2", 2, 2); P(11, 2, "#ffffff");
        for (var q = 0; q < 4; q++) P(4 + q, 8 + q, ironS ? "#8fd0d6" : "#7c5632", 2, 1);
        P(3, 12, ironS ? "#6d4526" : "#6d4827", 2, 2); P(2, 13, "#8b623a", 2, 1); P(4, 10, ironS ? "#d9b04a" : "#5d3c20", 2, 1);
        for (var g = 0; g < 3; g++) P(2 + g, 10 - g + 4, ironS ? "#d9b04a" : "#b88452", 1, 1);
      }
      icons[id] = cv.toDataURL("image/png");
    }
    return icons;
  }

  /* ---------------------------------------------------------------- meshing */
  var FACES = [
    { n: [1, 0, 0], shade: 0.84, uAxis: [0, 0, -1], vAxis: [0, 1, 0], corners: [[1, 0, 1, 0, 0], [1, 0, 0, 1, 0], [1, 1, 0, 1, 1], [1, 1, 1, 0, 1]] },
    { n: [-1, 0, 0], shade: 0.84, uAxis: [0, 0, 1], vAxis: [0, 1, 0], corners: [[0, 0, 0, 0, 0], [0, 0, 1, 1, 0], [0, 1, 1, 1, 1], [0, 1, 0, 0, 1]] },
    { n: [0, 1, 0], shade: 1.0, uAxis: [1, 0, 0], vAxis: [0, 0, -1], corners: [[0, 1, 1, 0, 0], [1, 1, 1, 1, 0], [1, 1, 0, 1, 1], [0, 1, 0, 0, 1]] },
    { n: [0, -1, 0], shade: 0.6, uAxis: [1, 0, 0], vAxis: [0, 0, 1], corners: [[0, 0, 0, 0, 0], [1, 0, 0, 1, 0], [1, 0, 1, 1, 1], [0, 0, 1, 0, 1]] },
    { n: [0, 0, 1], shade: 0.92, uAxis: [1, 0, 0], vAxis: [0, 1, 0], corners: [[0, 0, 1, 0, 0], [1, 0, 1, 1, 0], [1, 1, 1, 1, 1], [0, 1, 1, 0, 1]] },
    { n: [0, 0, -1], shade: 0.8, uAxis: [-1, 0, 0], vAxis: [0, 1, 0], corners: [[1, 0, 0, 0, 0], [0, 0, 0, 1, 0], [0, 1, 0, 1, 1], [1, 1, 0, 0, 1]] }
  ];
  var AO_TABLE = [0.5, 0.69, 0.86, 1.0];

  function uvFor(tile, u, v) {
    var col = tile % ATLAS_COLS, row = Math.floor(tile / ATLAS_COLS);
    var uu = (col + u + (u === 0 ? 0.0005 : -0.0005)) / ATLAS_COLS;
    var vv = 1 - (row + (1 - v) + (v === 0 ? -0.0005 : 0.0005)) / ATLAS_ROWS;
    return [uu, vv];
  }
  function isOccluder(b) { return b !== B.AIR && b !== B.WATER && b !== B.GLASS && b !== B.TORCH; }

  function buildChunkGeometry(w, cx, cz) {
    var op = { p: [], n: [], u: [], c: [], i: [] };
    var tr = { p: [], n: [], u: [], c: [], i: [] };
    var to = { p: [], n: [], u: [], c: [], i: [] };
    var wa = { p: [], n: [], u: [], c: [], i: [] };
    var x0 = cx * CH, z0 = cz * CH;
    var data = w.data;
    function at(x, y, z) {
      if (y < 0) return B.BEDROCK;
      if (y >= WY) return B.AIR;
      if (x < 0 || x >= WX || z < 0 || z >= WZ) return B.AIR;
      return data[x + WX * (z + WZ * y)];
    }
    for (var z = z0; z < z0 + CH; z++) for (var y = 0; y < WY; y++) for (var x = x0; x < x0 + CH; x++) {
      var b = data[x + WX * (z + WZ * y)];
      if (b === B.AIR) continue;
      var def = DEFS[b];
      if (!def) continue;
      if (b === B.TORCH) {
        /* two crossed quads, bright and cutout */
        var tcol = T.TORCH;
        var cxp = x + 0.5, czp = z + 0.5, d = 0.36, hgt = 0.86;
        var quads = [
          [[cxp - d, y, czp - d, 0, 0], [cxp + d, y, czp + d, 1, 0], [cxp + d, y + hgt, czp + d, 1, 1], [cxp - d, y + hgt, czp - d, 0, 1]],
          [[cxp + d, y, czp - d, 0, 0], [cxp - d, y, czp + d, 1, 0], [cxp - d, y + hgt, czp + d, 1, 1], [cxp + d, y + hgt, czp - d, 0, 1]]
        ];
        for (var qi = 0; qi < 2; qi++) {
          var qd = quads[qi], baseT = to.p.length / 3;
          for (var ci = 0; ci < 4; ci++) {
            var cq = qd[ci]; var uvq = uvFor(tcol, cq[3], cq[4]);
            to.p.push(cq[0], cq[1], cq[2]); to.n.push(0, 0, 1); to.u.push(uvq[0], uvq[1]); to.c.push(1.0, 0.93, 0.78);
          }
          to.i.push(baseT, baseT + 1, baseT + 2, baseT, baseT + 2, baseT + 3);
        }
        continue;
      }
      var isTrans = (b === B.WATER || b === B.GLASS);
      var bag = b === B.WATER ? wa : isTrans ? tr : op;
      var yScale = b === B.WATER ? 0.88 : 1.0;
      for (var fi = 0; fi < 6; fi++) {
        var f = FACES[fi];
        var nbx = x + f.n[0], nby = y + f.n[1], nbz = z + f.n[2];
        var nb = at(nbx, nby, nbz);
        var show;
        if (isTrans) {
          if (b === B.WATER) show = (nb === B.AIR || nb === B.GLASS || nb === B.TORCH);
          else show = (nb === B.AIR || nb === B.WATER || nb === B.TORCH);
        } else {
          show = (nb === B.AIR || nb === B.WATER || nb === B.GLASS || nb === B.TORCH);
        }
        if (!show) continue;
        var tile = f.n[1] === 1 ? def.tiles[0] : f.n[1] === -1 ? def.tiles[1] : def.tiles[2];
        var uA = f.uAxis, vA = f.vAxis, nx = f.n[0], ny = f.n[1], nz = f.n[2];
        var vc = [];
        for (var ci2 = 0; ci2 < 4; ci2++) {
          var cc = f.corners[ci2];
          var vx = x + cc[0], vy = y + cc[1] * yScale, vz = z + cc[2];
          var shade = f.shade;
          if (!isTrans) {
            var du = cc[3] === 1 ? 1 : -1, dv = cc[4] === 1 ? 1 : -1;
            var s1 = at(nbx + uA[0] * du, nby + uA[1] * du, nbz + uA[2] * du);
            var s2 = at(nbx + vA[0] * dv, nby + vA[1] * dv, nbz + vA[2] * dv);
            var s3 = at(nbx + uA[0] * du + vA[0] * dv, nby + uA[1] * du + vA[1] * dv, nbz + uA[2] * du + vA[2] * dv);
            var o1 = isOccluder(s1) ? 1 : 0, o2 = isOccluder(s2) ? 1 : 0, o3 = isOccluder(s3) ? 1 : 0;
            var ao = (o1 && o2) ? 0 : 3 - (o1 + o2 + o3);
            shade *= AO_TABLE[ao];
            if (def.cutout) shade *= 0.94;
          } else {
            shade = b === B.WATER ? 0.96 : 1.0;
          }
          shade = clamp(shade, 0.32, 1.05);
          var uv = b === B.WATER ? [cc[3], cc[4]] : uvFor(tile, cc[3], cc[4]);
          vc.push([vx, vy, vz, shade, uv]);
        }
        var base = bag.p.length / 3;
        for (var oi = 0; oi < 4; oi++) {
          var v = vc[oi];
          bag.p.push(v[0], v[1], v[2]); bag.n.push(nx, ny, nz); bag.u.push(v[4][0], v[4][1]);
          bag.c.push(v[3], v[3], v[3]);
        }
        bag.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    function geo(bag) {
      if (!bag.p.length) return null;
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bag.p), 3));
      g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(bag.n), 3));
      g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(bag.u), 2));
      g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(bag.c), 3));
      g.setIndex(bag.i.length > 65535 ? new THREE.Uint32BufferAttribute(bag.i, 1) : new THREE.Uint16BufferAttribute(bag.i, 1));
      g.computeBoundingSphere();
      return g;
    }
    return { opaque: geo(op), trans: geo(tr), torch: geo(to), water: geo(wa) };
  }

  window.BRWorld = {
    WX: WX, WZ: WZ, WY: WY, SY: SY, CH: CH, NCX: NCX, NCZ: NCZ, B: B, T: T, DEFS: DEFS, ITEM_DEFS: ITEM_DEFS,
    ITEM_ORDER: ITEM_ORDER, RECIPES: RECIPES, FACES: FACES,
    generate: generate, load: load, get: getRaw, setRaw: setRaw, setEdit: setEdit, solidAt: solidAt,
    solidBlock: solidBlock, opaqueBlock: opaqueBlock, groundY: groundY, topSolidY: topSolidY, inBounds: inBounds,
    raycast: raycast, makeAtlas: makeAtlas, makeCrackTextures: makeCrackTextures, makeIcons: makeIcons,
    buildChunkGeometry: buildChunkGeometry, uvFor: uvFor, mulberry32: mulberry32, noise2: noise2, noise3: noise3, fbm2: fbm2,
    idx: idx
  };
})();
