/* Hollowroot — world data, procedural generation, pixel atlas, icons, lighting. */
(function () {
  "use strict";
  const W = 360, H = 140, TILE = 16;

  const T = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, LOG: 5, LEAF: 6, WATER: 7, PLANK: 8,
    WORKBENCH: 9, TORCH: 10, COPPER: 11, IRON: 12, GOLD: 13, CRYSTAL: 14, BRICK: 15,
    LANTERN: 16, THORN: 17, HERB: 18, SHROOM: 19, MOSS: 20
  };
  const NUM_TILES = 21;

  /* tile definitions:
     solid: blocks player; opaque: blocks light; tier: pickaxe tier needed (0 = any tool/hand);
     hardness: seconds at power 1; drops: array of {id,min,max,chance}; light: [kind, strength] */
  const TILES = [
    { name: "Air", solid: false, opaque: false, tier: 0, hardness: 0, drops: [], sound: "dirt" },
    { name: "Grass", solid: true, opaque: true, tier: 0, hardness: 0.34, drops: [{ id: "dirt", min: 1, max: 1 }], sound: "dirt", herbChance: 0.12 },
    { name: "Dirt", solid: true, opaque: true, tier: 0, hardness: 0.3, drops: [{ id: "dirt", min: 1, max: 1 }], sound: "dirt" },
    { name: "Stone", solid: true, opaque: true, tier: 1, hardness: 0.62, drops: [{ id: "stone", min: 1, max: 1 }], sound: "stone" },
    { name: "Sand", solid: true, opaque: true, tier: 0, hardness: 0.28, drops: [{ id: "sand", min: 1, max: 1 }], sound: "dirt" },
    { name: "Wood", solid: true, opaque: true, tier: 0, hardness: 0.48, drops: [{ id: "wood", min: 1, max: 1 }], sound: "wood", tree: true },
    { name: "Leaves", solid: false, opaque: false, tier: 0, hardness: 0.13, drops: [{ id: "wood", min: 1, max: 1, chance: 0.27 }, { id: "herb", min: 1, max: 1, chance: 0.07 }], sound: "plant" },
    { name: "Water", solid: false, opaque: false, tier: 0, hardness: 0, drops: [], sound: "dirt", liquid: true },
    { name: "Planks", solid: true, opaque: true, tier: 0, hardness: 0.36, drops: [{ id: "planks", min: 1, max: 1 }], sound: "wood" },
    { name: "Workbench", solid: true, opaque: false, tier: 0, hardness: 0.42, drops: [{ id: "workbench", min: 1, max: 1 }], sound: "wood", light: ["warm", 0.42] },
    { name: "Torch", solid: false, opaque: false, tier: 0, hardness: 0.06, drops: [{ id: "torch", min: 1, max: 1 }], sound: "wood", light: ["warm", 1.14], needsSupport: true },
    { name: "Copper Ore", solid: true, opaque: true, tier: 1, hardness: 0.82, drops: [{ id: "copper", min: 1, max: 1 }], sound: "stone" },
    { name: "Iron Ore", solid: true, opaque: true, tier: 2, hardness: 1.0, drops: [{ id: "iron", min: 1, max: 1 }], sound: "stone" },
    { name: "Gold Ore", solid: true, opaque: true, tier: 3, hardness: 1.15, drops: [{ id: "gold", min: 1, max: 1 }], sound: "stone" },
    { name: "Glow Crystal", solid: true, opaque: true, tier: 3, hardness: 1.25, drops: [{ id: "crystal", min: 1, max: 1 }], sound: "stone", light: ["cool", 1.0] },
    { name: "Stone Brick", solid: true, opaque: true, tier: 0, hardness: 0.7, drops: [{ id: "brick", min: 1, max: 1 }], sound: "stone" },
    { name: "Lantern", solid: false, opaque: false, tier: 0, hardness: 0.1, drops: [{ id: "lantern", min: 1, max: 1 }], sound: "wood", light: ["warm", 1.4], needsSupport: true },
    { name: "Thornwall", solid: true, opaque: true, tier: 99, hardness: Infinity, drops: [], sound: "stone" },
    { name: "Glowherb", solid: false, opaque: false, tier: 0, hardness: 0.08, drops: [{ id: "herb", min: 1, max: 1 }], sound: "plant" },
    { name: "Glowcap", solid: false, opaque: false, tier: 0, hardness: 0.1, drops: [{ id: "gel", min: 1, max: 1, chance: 0.65 }, { id: "herb", min: 1, max: 1, chance: 0.35 }], sound: "plant", light: ["cool", 0.55] },
    { name: "Mossy Stone", solid: true, opaque: true, tier: 1, hardness: 0.66, drops: [{ id: "stone", min: 1, max: 1 }], sound: "stone" }
  ];

  const ITEMS = {
    pick_worn: { name: "Worn Pickaxe", short: "Old reliable", desc: "Mines stone and copper. Works on wood and earth too. Can be improved at a workbench.", tool: true, tier: 1, speed: 0.74, dmg: 6, icon: "pick", c1: "#9aa2a8", c2: "#cdd4d6" },
    pick_copper: { name: "Copper Pickaxe", short: "Mines iron", desc: "A sturdy copper pick. Mines stone, copper and iron ore — and hits harder than the worn pick.", tool: true, tier: 2, speed: 1.08, dmg: 9, icon: "pick", c1: "#b96a3c", c2: "#ffb16e" },
    pick_iron: { name: "Iron Pickaxe", short: "Mines everything", desc: "A keen iron pick. Cracks gold and deep Glow Crystal, and swings with real force.", tool: true, tier: 3, speed: 1.42, dmg: 13, icon: "pick", c1: "#8c9dad", c2: "#e7f0f7" },
    sword_copper: { name: "Copper Sword", short: "Weapon · 20 dmg", desc: "A broad copper blade. Hold LMB to swing toward your cursor.", weapon: 20, icon: "sword", c1: "#c27a45", c2: "#ffc58a" },
    sword_iron: { name: "Iron Sword", short: "Weapon · 30 dmg", desc: "A forged iron longsword. Fast, wide arcs that bite through bark and stone hide.", weapon: 30, icon: "sword", c1: "#9aabb9", c2: "#f4fbff" },
    wood: { name: "Wood", short: "Crafting · Planks", desc: "Rough logs from the old grove. Turn them into planks in your bag. Right-click to place a log.", place: T.LOG, icon: "wood" },
    planks: { name: "Planks", short: "Building block", desc: "Warm, sturdy boards. Used for workbenches, torches and tools. Right-click to place.", place: T.PLANK, icon: "planks" },
    workbench: { name: "Workbench", short: "Unlocks tool recipes", desc: "Place it (right-click on firm ground), stand within 5 tiles, then open your bag to forge tools.", place: T.WORKBENCH, icon: "workbench" },
    torch: { name: "Torch", short: "Warm light", desc: "Place against a wall or floor to light the dark. Flickers with a warm orange glow.", place: T.TORCH, icon: "torch" },
    lantern: { name: "Lantern", short: "Bright camp light", desc: "A hanging lantern with a big, steady pool of light. Needs a wall or floor beside it.", place: T.LANTERN, icon: "lantern" },
    brick: { name: "Stone Brick", short: "Building block", desc: "Dressed stone blocks that make a fine floor or hearth. Right-click to place.", place: T.BRICK, icon: "brick" },
    dirt: { name: "Dirt", short: "Soft earth", desc: "A handful of soil. Good for filling gaps or climbing out of a hole.", place: T.DIRT, icon: "dirt" },
    stone: { name: "Stone", short: "Building block", desc: "Solid grey stone. Right-click to place.", place: T.STONE, icon: "stone" },
    sand: { name: "Sand", short: "Lakeshore block", desc: "Warm sand from the lake edge. Right-click to place.", place: T.SAND, icon: "sand" },
    copper: { name: "Copper Ore", short: "Tool metal", desc: "Warm orange ore. Smelt it into a Copper Pickaxe or Copper Sword at a workbench, with planks.", icon: "copper" },
    iron: { name: "Iron Ore", short: "Stronger metal", desc: "Pale ore flecked with iron. Needs a Copper Pickaxe to mine. Forge it into iron gear at a workbench.", icon: "iron" },
    gold: { name: "Gold Ore", short: "Glittering vein", desc: "Rich gold ore from the deep stone. Needs an Iron Pickaxe to mine.", icon: "gold" },
    crystal: { name: "Glow Crystal", short: "Deep-blue shard", desc: "A humming blue crystal. Needs an Iron Pickaxe to mine.", icon: "crystal" },
    gel: { name: "Bramble Gel", short: "Crafting · Torches & salve", desc: "Springy green gel dropped by Bramblelings. Sticks to planks to make torches.", icon: "gel" },
    herb: { name: "Glowherb", short: "Crafting · Healing", desc: "A fragrant little herb. Two gels and one herb make a Healing Salve.", icon: "herb" },
    salve: { name: "Healing Salve", short: "Restores 45 HP · RMB to use", desc: "A small clay pot of green salve. Right-click (or Use on touch) to restore 45 health.", heal: 45, icon: "salve" },
    apple: { name: "Moss Apple", short: "Restores 18 HP · RMB to use", desc: "A crisp apple with a faint mossy sweetness. Right-click (or Use on touch) to restore 18 health.", heal: 18, icon: "apple" },
    coin: { name: "Grove Coin", short: "Currency", desc: "A little gold coin stamped with a leaf.", currency: true, icon: "coin" }
  };

  const RECIPES = [
    { id: "planks", out: "planks", n: 4, req: { wood: 1 }, wb: false },
    { id: "workbench", out: "workbench", n: 1, req: { planks: 2 }, wb: false },
    { id: "torch", out: "torch", n: 3, req: { planks: 1, gel: 1 }, wb: false },
    { id: "brick", out: "brick", n: 2, req: { stone: 2 }, wb: false },
    { id: "pick_copper", out: "pick_copper", n: 1, req: { planks: 2, copper: 3 }, wb: true },
    { id: "sword_copper", out: "sword_copper", n: 1, req: { planks: 2, copper: 3 }, wb: true },
    { id: "salve", out: "salve", n: 1, req: { gel: 2, herb: 1 }, wb: false },
    { id: "pick_iron", out: "pick_iron", n: 1, req: { planks: 2, iron: 3 }, wb: true },
    { id: "sword_iron", out: "sword_iron", n: 1, req: { planks: 2, iron: 4 }, wb: true },
    { id: "lantern", out: "lantern", n: 1, req: { copper: 3, gel: 1 }, wb: true }
  ];

  const QUESTS = [
    { key: "wood", label: "Gather wood", sub: "Chop the old trees near camp", done: (f) => !!f.woodGathered },
    { key: "bench", label: "Craft a Workbench", sub: "Wood → Planks → Workbench in your bag", done: (f) => !!f.craftedBench },
    { key: "pick", label: "Forge a Copper Pickaxe", sub: "Place the bench, bring 3 copper + 2 planks", done: (f) => !!f.craftedCopperPick },
    { key: "heart", label: "Find the Sunken Rootheart", sub: "Follow the torch trail down the cave east of camp", done: (f) => !!f.heartTaken },
    { key: "warden", label: "Defeat the Rootbound Warden", sub: "Lift the Rootheart — and be ready", done: (f) => !!f.bossDead }
  ];

  /* ---------------- tiny math helpers ---------------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hash2(seed, x, y) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  }
  function vnoise(seed, x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = smooth(xf), v = smooth(yf);
    const a = hash2(seed, xi, yi), b = hash2(seed, xi + 1, yi), c = hash2(seed, xi, yi + 1), d = hash2(seed, xi + 1, yi + 1);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  function fbm(seed, x, y, oct) {
    let s = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < (oct || 3); i++) { s += vnoise(seed + i * 101, x * f, y * f) * amp; norm += amp; amp *= 0.5; f *= 2.03; }
    return s / norm;
  }
  const idx = (x, y) => y * W + x;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

  /* ============================================================
     ATLAS — every tile texture is drawn here with pixels
     ============================================================ */
  const ATLAS_COLS = 4, ATLAS_ROWS = NUM_TILES;
  let atlasCanvas = null, atlasCtx = null, crackCanvas = null, backwallCanvas = null;

  function px(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
  function speckle(c, rng, n, cols, x0, y0, w, h, minS, maxS) {
    for (let i = 0; i < n; i++) {
      const s = minS + Math.floor(rng() * (maxS - minS + 1));
      px(c, x0 + Math.floor(rng() * (w - s + 1)), y0 + Math.floor(rng() * (h - s + 1)), s, s, cols[Math.floor(rng() * cols.length)]);
    }
  }
  function drawStoneBase(c, rng, base, lite, dark) {
    px(c, 0, 0, 16, 16, base);
    speckle(c, rng, 7, [lite, dark, base], 0, 0, 16, 16, 2, 4);
    // chunky facets
    for (let i = 0; i < 3; i++) {
      const x = 1 + Math.floor(rng() * 10), y = 1 + Math.floor(rng() * 10);
      px(c, x, y, 4, 1, lite); px(c, x + 3, y + 1, 1, 3, dark);
    }
    px(c, 15, 0, 1, 16, "rgba(0,0,0,.22)"); px(c, 0, 15, 16, 1, "rgba(0,0,0,.24)");
    px(c, 0, 0, 1, 15, "rgba(255,255,255,.08)");
  }
  function drawDirtBase(c, rng, base, lite, dark) {
    px(c, 0, 0, 16, 16, base);
    speckle(c, rng, 10, [lite, dark, "rgba(0,0,0,.12)"], 0, 0, 16, 16, 1, 3);
    px(c, 15, 0, 1, 16, "rgba(0,0,0,.2)"); px(c, 0, 15, 16, 1, "rgba(0,0,0,.22)");
    px(c, 2 + Math.floor(rng() * 10), 3 + Math.floor(rng() * 9), 2, 2, lite);
  }
  function drawOre(c, id, rng) {
    drawStoneBase(c, rng, "#5f666e", "#7b838b", "#4a5058");
    const pal = id === T.COPPER ? ["#a85b2e", "#de8846", "#ffc078"] : id === T.IRON ? ["#8a7c70", "#cbbaa5", "#f3e6d2"] : ["#a97a1c", "#efbc2d", "#ffe785"];
    for (let i = 0; i < 5; i++) {
      const x = 2 + Math.floor(rng() * 11), y = 2 + Math.floor(rng() * 11), s = 2 + Math.floor(rng() * 2);
      px(c, x, y, s + 1, s, pal[0]); px(c, x, y, s, s - 1, pal[1]); px(c, x + (s > 2 ? 1 : 0), y + (s > 2 ? 1 : 0), 1, 1, pal[2]);
    }
  }
  function drawTileArt(c, id, v) {
    const rng = mulberry32(id * 977 + v * 131 + 7);
    c.clearRect(0, 0, 16, 16);
    switch (id) {
      case T.GRASS: {
        drawDirtBase(c, rng, "#744f33", "#8a603e", "#5b3b25");
        const top = 3 + (v % 2);
        px(c, 0, 0, 16, top, "#4ea24e");
        px(c, 0, 0, 16, 1, "#86d46a");
        px(c, 0, top, 16, 1, "#3a7d44");
        for (let x = 0; x < 16; x++) {
          if (rng() < 0.45) px(c, x, top, 1, 1 + Math.floor(rng() * 2), "#3a7d44");
          if (rng() < 0.28) px(c, x, 0, 1, 2, "#b4ec7e");
        }
        if (v === 1) { px(c, 3, 0, 1, 4, "#3f8747"); px(c, 4, 1, 1, 2, "#7ed16a"); }
        if (v === 2) { px(c, 11, 0, 1, 3, "#3f8747"); px(c, 7, top + 2, 2, 1, "#a07a4f"); }
        break;
      }
      case T.DIRT: drawDirtBase(c, rng, "#6f4c31", "#8a6240", "#5a3c26"); break;
      case T.SAND: {
        px(c, 0, 0, 16, 16, "#d9bd7a");
        speckle(c, rng, 11, ["#ecd79b", "#bfa05d", "#d1b16d"], 0, 0, 16, 16, 1, 2);
        px(c, 2, 4 + v, 6, 1, "#c5a662"); px(c, 8, 10 - v, 5, 1, "#eedaa1");
        px(c, 15, 0, 1, 16, "rgba(90,60,20,.2)"); px(c, 0, 15, 16, 1, "rgba(90,60,20,.24)");
        break;
      }
      case T.STONE: drawStoneBase(c, rng, "#687079", "#8a929b", "#4e555d"); break;
      case T.MOSS: {
        drawStoneBase(c, rng, "#646c6c", "#828b85", "#4b5355");
        px(c, 0, 0, 16, 3, "#4d8a58"); px(c, 0, 0, 16, 1, "#82c777");
        for (let x = 0; x < 16; x++) if (rng() < 0.5) px(c, x, 3, 1, 1 + Math.floor(rng() * 3), "#3f7550");
        break;
      }
      case T.LOG: {
        px(c, 0, 0, 16, 16, "#674326");
        px(c, 0, 0, 16, 1, "#8b5d36"); px(c, 0, 15, 16, 1, "#3e2716");
        px(c, 2, 0, 2, 16, "#52341e"); px(c, 7, 1, 1, 15, "#7e5532"); px(c, 10, 0, 2, 16, "#563820"); px(c, 13, 2, 1, 13, "#7a5130");
        px(c, 5, 5 + v, 2, 3, "#3e2716"); px(c, 5, 5 + v, 1, 2, "#8a5f3a");
        px(c, 15, 0, 1, 16, "rgba(0,0,0,.22)");
        break;
      }
      case T.LEAF: {
        const cols = ["#1f5a38", "#2b7443", "#3d9551", "#5cba5e", "#8cdc78"];
        for (let i = 0; i < 22; i++) {
          const x = Math.floor(rng() * 13), y = Math.floor(rng() * 13), s = 2 + Math.floor(rng() * 3), col = cols[Math.min(4, Math.floor(rng() * 5))];
          px(c, x, y, s + 1, s, col);
        }
        if (v === 0) { px(c, 2, 2, 3, 1, "#a5e98a"); px(c, 11, 4, 2, 2, "#2b7443"); }
        if (v === 2) { px(c, 4, 11, 3, 2, "#1c4e32"); px(c, 10, 10, 2, 1, "#a5e98a"); }
        break;
      }
      case T.WATER: {
        px(c, 0, 0, 16, 16, "rgba(30,100,164,.82)");
        const wave = [0, 1, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 0, 0, 1];
        const off = v * 3;
        for (let x = 0; x < 16; x++) {
          const h = wave[(x + off) % 16];
          px(c, x, 0, 1, 1 + h, "rgba(124,212,240,.58)");
          if (h === 2) px(c, x, 0, 1, 1, "rgba(214,248,255,.75)");
        }
        px(c, 2 + v * 3, 8 + (v % 2) * 2, 5, 1, "rgba(130,215,240,.3)");
        px(c, 9, 12 - v, 4, 1, "rgba(18,70,125,.35)");
        break;
      }
      case T.PLANK: {
        px(c, 0, 0, 16, 16, "#b4854c");
        px(c, 0, 0, 16, 1, "#d7a96b"); px(c, 0, 5, 16, 1, "#7b552d"); px(c, 0, 6, 16, 1, "#c7975d");
        px(c, 0, 11, 16, 1, "#7b552d"); px(c, 0, 12, 16, 1, "#c7975d"); px(c, 0, 15, 16, 1, "#6b4826");
        const sx = (v * 5 + 3) % 14;
        px(c, sx, 1, 1, 4, "#8c6236"); px(c, (sx + 7) % 15, 7, 1, 4, "#8c6236"); px(c, (sx + 3) % 15, 13, 1, 3, "#8c6236");
        px(c, 2 + (v % 3), 2, 1, 1, "#5f421f"); px(c, 12, 8, 1, 1, "#5f421f"); px(c, 6, 13, 1, 1, "#5f421f");
        px(c, 15, 0, 1, 16, "rgba(0,0,0,.2)");
        break;
      }
      case T.WORKBENCH: {
        // little work table with a tool on top
        px(c, 0, 5, 16, 2, "#d6a66a"); px(c, 0, 5, 16, 1, "#f0c48a"); px(c, 0, 7, 16, 2, "#96683a");
        px(c, 1, 9, 2, 7, "#6f4a29"); px(c, 13, 9, 2, 7, "#6f4a29"); px(c, 1, 15, 2, 1, "#4d321a"); px(c, 13, 15, 2, 1, "#4d321a");
        px(c, 5, 9, 6, 4, "#7c5630"); px(c, 6, 10, 4, 2, "#b4854c"); px(c, 8, 11, 1, 1, "#f2d07a");
        px(c, 3, 2, 8, 2, "#c7d0d2"); px(c, 3, 2, 8, 1, "#eef4f4"); px(c, 10, 3, 1, 2, "#8a6a3f");
        px(c, 5, 1, 4, 1, "#a9b5b8");
        if (v % 2) { px(c, 11, 1, 2, 3, "#e9c46a"); px(c, 11, 4, 2, 1, "#8d6b2a"); }
        break;
      }
      case T.TORCH: {
        px(c, 7, 7, 2, 9, "#8b5c34"); px(c, 8, 7, 1, 9, "#5f3c20"); px(c, 6, 9, 4, 1, "#5a3a21");
        const f = v % 2;
        px(c, 6 - f, 3, 4, 5, "#e97b24"); px(c, 5 + f, 4, 1, 3, "#f39a35"); px(c, 10 - f, 4, 1, 3, "#f39a35");
        px(c, 6, 2 + (v === 3 ? 1 : 0), 3, 4, "#ffc94f"); px(c, 7, 1 + (v === 3 ? 1 : 0), 1, 3, "#ffe98f"); px(c, 6, 6, 4, 1, "#ffb23e");
        px(c, 7, 5, 1, 2, "#fff6d0");
        if (v === 2) px(c, 11, 2, 1, 1, "#ffd36b");
        break;
      }
      case T.COPPER: case T.IRON: case T.GOLD: drawOre(c, id, rng); break;
      case T.CRYSTAL: {
        drawStoneBase(c, rng, "#3f4c5a", "#5b6b7a", "#2e3945");
        px(c, 5, 6, 3, 8, "#3f9cc0"); px(c, 6, 4, 2, 10, "#66d4ef"); px(c, 6, 5, 1, 5, "#c9f8ff");
        px(c, 9, 8, 3, 6, "#2e86ae"); px(c, 10, 6, 2, 8, "#7fe3fa"); px(c, 10, 7, 1, 3, "#effdff");
        px(c, 3, 10, 2, 4, "#367f9f"); px(c, 4, 9, 1, 4, "#9eecff");
        px(c, 12, 11, 2, 3, "#4fb4d6");
        break;
      }
      case T.BRICK: {
        px(c, 0, 0, 16, 16, "#4a2f2a");
        const bcols = ["#a85c48", "#b46750", "#9a5140"];
        for (let row = 0; row < 4; row++) {
          const y = row * 4, off = (row % 2) * 4;
          for (let bx = -8; bx < 16; bx += 8) {
            const x = bx + off;
            const x0 = Math.max(0, x), x1 = Math.min(16, x + 7);
            if (x1 > x0) {
              px(c, x0, y, x1 - x0, 3, bcols[(row + bx / 8 + 10) % 3 | 0]);
              px(c, x0, y, x1 - x0, 1, "rgba(255,220,190,.2)");
            }
          }
        }
        break;
      }
      case T.LANTERN: {
        px(c, 7, 0, 2, 2, "#4a3b2d"); px(c, 6, 2, 4, 1, "#6a533b"); px(c, 5, 3, 6, 2, "#c09653"); px(c, 5, 3, 6, 1, "#f0cd85");
        px(c, 4, 5, 1, 7, "#574433"); px(c, 11, 5, 1, 7, "#574433"); px(c, 8, 5, 1, 7, "#6e573d");
        px(c, 5, 6, 3, 5, "#ffd873"); px(c, 9, 6, 2, 5, "#ffc75c"); px(c, 6, 7, 1, 3, "#fff5c4");
        px(c, 5, 12, 6, 1, "#c09653"); px(c, 6, 13, 4, 1, "#6a533b");
        if (v === 1) px(c, 7, 7, 1, 2, "#ffffff");
        break;
      }
      case T.THORN: {
        px(c, 0, 0, 16, 16, "#241b17");
        for (let i = 0; i < 6; i++) {
          const x = Math.floor(rng() * 14), y = Math.floor(rng() * 14);
          px(c, x, y, 2, 4 + Math.floor(rng() * 3), i % 2 ? "#382920" : "#483326");
          px(c, x + (i % 2), y - 1, 1, 2, "#9c4438");
        }
        px(c, 0, 0, 16, 1, "#15100d");
        break;
      }
      case T.HERB: {
        px(c, 7, 7, 2, 9, "#4a8f4b"); px(c, 8, 8, 1, 8, "#31693b");
        px(c, 4, 8, 4, 2, "#7fd16e"); px(c, 4, 7, 2, 1, "#a9e98e"); px(c, 9, 10, 4, 2, "#6cc263"); px(c, 12, 9, 1, 1, "#a9e98e");
        px(c, 3, 12, 4, 2, "#5eb35d"); px(c, 9, 5, 3, 2, "#86d672");
        px(c, 6, 3 + (v % 2), 4, 4, "#f0cf5c"); px(c, 7, 2 + (v % 2), 2, 2, "#fff0a4"); px(c, 8, 4, 1, 1, "#c38d2c");
        if (v === 2) px(c, 4, 2, 1, 2, "#ffe9a1");
        break;
      }
      case T.SHROOM: {
        px(c, 6, 8, 3, 8, "#a7c5b8"); px(c, 8, 8, 1, 8, "#6f968c");
        px(c, 3, 6, 9, 2, "#47b5b6"); px(c, 4, 4, 7, 2, "#6fe0dc"); px(c, 5, 3, 5, 1, "#a9fbef"); px(c, 6, 5, 2, 1, "#ebffff"); px(c, 10, 5, 1, 1, "#d5fff8");
        px(c, 11, 11, 2, 5, "#b7d6cb"); px(c, 9, 9, 6, 2, "#7676dc"); px(c, 10, 8, 4, 1, "#aaa8ff"); px(c, 11, 9, 1, 1, "#f0eaff");
        px(c, 2, 12, 2, 2, "#4d8f91"); px(c, 3, 13, 2, 1, "#5fb8ae");
        break;
      }
    }
    // gentle edge shading for solid blocks
    if (TILES[id].solid && id !== T.THORN) {
      px(c, 0, 0, 16, 1, "rgba(255,255,255,.08)");
      px(c, 15, 0, 1, 16, "rgba(0,0,0,.16)");
      px(c, 0, 15, 16, 1, "rgba(0,0,0,.2)");
    }
  }

  function ensureAtlas() {
    if (atlasCanvas) return;
    atlasCanvas = document.createElement("canvas");
    atlasCanvas.width = ATLAS_COLS * 16; atlasCanvas.height = ATLAS_ROWS * 16;
    atlasCtx = atlasCanvas.getContext("2d");
    for (let id = 1; id < NUM_TILES; id++) {
      for (let v = 0; v < ATLAS_COLS; v++) {
        atlasCtx.save();
        atlasCtx.translate(v * 16, id * 16);
        atlasCtx.beginPath(); atlasCtx.rect(0, 0, 16, 16); atlasCtx.clip();
        drawTileArt(atlasCtx, id, v);
        atlasCtx.restore();
      }
    }
    // crack overlays (3 stages)
    crackCanvas = document.createElement("canvas");
    crackCanvas.width = 48; crackCanvas.height = 16;
    const cc = crackCanvas.getContext("2d");
    const crng = mulberry32(9182);
    for (let s = 0; s < 3; s++) {
      cc.save(); cc.translate(s * 16, 0);
      cc.strokeStyle = "rgba(8,6,4,.78)"; cc.lineWidth = 1;
      const cx = 8, cy = 8;
      const rays = s + 2;
      for (let r = 0; r < rays; r++) {
        let a = crng() * Math.PI * 2, x = cx, y = cy, len = 2 + s * 1.5 + crng() * 2;
        cc.beginPath(); cc.moveTo(Math.round(x) + 0.5, Math.round(y) + 0.5);
        for (let k = 0; k < len; k++) {
          x += Math.cos(a) * 2.2; y += Math.sin(a) * 2.2; a += (crng() - 0.5) * 1.2;
          cc.lineTo(Math.round(x) + 0.5, Math.round(y) + 0.5);
          if (crng() < 0.4) { cc.moveTo(Math.round(x) + 0.5, Math.round(y) + 0.5); a += 0.8; }
        }
        cc.stroke();
      }
      if (s === 2) {
        cc.strokeStyle = "rgba(255,255,255,.16)";
        cc.beginPath(); cc.moveTo(7.5, 7.5); cc.lineTo(4.5, 4.5); cc.moveTo(8.5, 8.5); cc.lineTo(12.5, 12.5); cc.stroke();
      }
      cc.restore();
    }
    // backwall for enclosed cave air: dark layered rock so underground pockets never show sky
    backwallCanvas = document.createElement("canvas");
    backwallCanvas.width = 64; backwallCanvas.height = 16;
    const bw = backwallCanvas.getContext("2d");
    for (let v = 0; v < 4; v++) {
      const br = mulberry32(5521 + v * 97);
      bw.save(); bw.translate(v * 16, 0);
      px(bw, 0, 0, 16, 16, "#2a3239");
      speckle(bw, br, 8, ["#323c44", "#252c32", "#37424a", "#20272c"], 0, 0, 16, 16, 2, 4);
      for (let i = 0; i < 3; i++) { const x = 1 + Math.floor(br() * 10), y = 1 + Math.floor(br() * 10); px(bw, x, y, 4, 1, "#3b464f"); px(bw, x + 3, y + 1, 1, 3, "#1f262b"); }
      if (v === 1 || v === 3) { px(bw, 3 + v, 2, 1, 6, "#33443c"); px(bw, 4 + v, 5, 2, 1, "#3d5346"); }
      px(bw, 0, 0, 1, 16, "rgba(255,255,255,.035)"); px(bw, 15, 0, 1, 16, "rgba(0,0,0,.25)"); px(bw, 0, 15, 16, 1, "rgba(0,0,0,.25)");
      bw.restore();
    }
  }

  /* ============================================================
     ITEM ICONS — 24x24 pixel canvases, cached
     ============================================================ */
  const iconCanvases = {}, iconUrls = {};
  function icoBox(c, x, y, w, h, base, lite, dark, seed) {
    px(c, x, y, w, h, base);
    px(c, x, y, w, 2, lite); px(c, x, y, 2, h, lite);
    px(c, x + w - 2, y, 2, h, dark); px(c, x, y + h - 2, w, 2, dark);
    const rng = mulberry32(seed || 1);
    for (let i = 0; i < 5; i++) px(c, x + 3 + Math.floor(rng() * (w - 7)), y + 3 + Math.floor(rng() * (h - 7)), 2 + Math.floor(rng() * 2), 2, rng() < 0.5 ? lite : dark);
  }
  function icoPick(c, c1, c2) {
    c.save(); c.translate(12, 12); c.rotate(0.72); c.translate(-12, -12);
    px(c, 10, 9, 3, 13, "#7c5431"); px(c, 10, 9, 1, 13, "#b18050"); px(c, 12, 9, 1, 13, "#4f341c");
    px(c, 9, 20, 5, 2, "#4f341c");
    px(c, 3, 8, 3, 3, c2); px(c, 5, 6, 4, 2, c1); px(c, 8, 4, 5, 2, c1); px(c, 7, 4, 6, 1, c2);
    px(c, 12, 4, 5, 2, c1); px(c, 15, 5, 4, 2, c1); px(c, 18, 7, 3, 4, c1); px(c, 18, 10, 2, 2, c2);
    px(c, 9, 6, 3, 3, c1); px(c, 12, 6, 3, 3, c1); px(c, 10, 5, 5, 2, c2);
    c.restore();
  }
  function icoSword(c, c1, c2) {
    c.save(); c.translate(12, 12); c.rotate(0.72); c.translate(-12, -12);
    px(c, 11, 2, 2, 13, c1); px(c, 11, 2, 1, 12, c2); px(c, 12, 1, 1, 2, c2); px(c, 10, 3, 1, 2, c2);
    px(c, 7, 14, 10, 2, "#b0813e"); px(c, 7, 14, 10, 1, "#ecc67d"); px(c, 8, 16, 8, 1, "#6e4a21");
    px(c, 11, 16, 2, 5, "#6f4827"); px(c, 11, 16, 1, 5, "#9c6b3f"); px(c, 10, 21, 4, 2, "#e2b455"); px(c, 11, 21, 2, 1, "#fff0b0");
    c.restore();
  }
  function buildIcon(id) {
    const cv = document.createElement("canvas"); cv.width = 24; cv.height = 24;
    const c = cv.getContext("2d"); c.imageSmoothingEnabled = false;
    const it = ITEMS[id] || {};
    if (id === "pick_worn" || id === "pick_copper" || id === "pick_iron") icoPick(c, it.c1, it.c2);
    else if (id === "sword_copper" || id === "sword_iron") icoSword(c, it.c1, it.c2);
    else if (id === "wood") {
      px(c, 3, 8, 16, 6, "#7b4c2a"); px(c, 3, 8, 16, 2, "#a06c42"); px(c, 5, 9, 2, 4, "#5b371e"); px(c, 11, 8, 2, 6, "#5b371e");
      px(c, 5, 13, 16, 6, "#8c5a33"); px(c, 5, 13, 16, 2, "#b98252"); px(c, 9, 14, 2, 4, "#613b20"); px(c, 15, 13, 2, 6, "#613b20");
      px(c, 19, 9, 3, 4, "#e2bd83"); px(c, 20, 10, 1, 2, "#a47743");
      px(c, 19, 15, 3, 3, "#e2bd83"); px(c, 20, 16, 1, 1, "#a47743");
    } else if (id === "planks") {
      px(c, 3, 5, 18, 5, "#bd8d52"); px(c, 3, 5, 18, 1, "#e0b77d"); px(c, 3, 9, 18, 1, "#80592f");
      px(c, 3, 11, 18, 5, "#b08049"); px(c, 3, 11, 18, 1, "#d9ad72"); px(c, 3, 15, 18, 1, "#80592f");
      px(c, 3, 17, 18, 4, "#a57542"); px(c, 3, 17, 18, 1, "#cfa168"); px(c, 3, 20, 18, 1, "#6f4b28");
      px(c, 9, 5, 1, 5, "#80592f"); px(c, 15, 11, 1, 5, "#80592f"); px(c, 7, 17, 1, 4, "#80592f");
      px(c, 5, 7, 1, 1, "#5e401f"); px(c, 19, 13, 1, 1, "#5e401f");
    } else if (id === "workbench") {
      px(c, 3, 7, 18, 4, "#d3a267"); px(c, 3, 7, 18, 2, "#f1c58b"); px(c, 3, 11, 18, 2, "#8d6037");
      px(c, 4, 13, 3, 8, "#6e4928"); px(c, 17, 13, 3, 8, "#6e4928"); px(c, 4, 13, 1, 8, "#966c40"); px(c, 17, 13, 1, 8, "#966c40");
      px(c, 8, 13, 8, 4, "#7e5730"); px(c, 9, 14, 6, 2, "#ae7f4b"); px(c, 11, 15, 2, 1, "#f4cf72");
      px(c, 6, 3, 9, 2, "#c8d1d2"); px(c, 6, 3, 9, 1, "#f0f5f4"); px(c, 15, 4, 2, 3, "#80603a"); px(c, 8, 2, 5, 1, "#9eabae");
    } else if (id === "torch") {
      px(c, 14, 12, 4, 10, "#8a5a33"); px(c, 14, 12, 2, 10, "#b98555"); px(c, 16, 12, 2, 10, "#5b3b20");
      px(c, 11, 4, 9, 8, "#e87922"); px(c, 9, 6, 4, 4, "#f59a35"); px(c, 19, 7, 3, 4, "#f59a35");
      px(c, 12, 2, 6, 8, "#ffcb50"); px(c, 14, 1, 3, 4, "#ffe991"); px(c, 13, 7, 4, 3, "#fff7d2"); px(c, 20, 3, 2, 2, "#ffd060");
    } else if (id === "lantern") {
      px(c, 11, 2, 2, 3, "#4c3d2e"); px(c, 9, 4, 6, 2, "#c59b58");
      px(c, 7, 6, 2, 12, "#584534"); px(c, 15, 6, 2, 12, "#584534"); px(c, 9, 6, 1, 12, "#7a5f42"); px(c, 14, 6, 1, 12, "#7a5f42");
      px(c, 9, 8, 6, 3, "#ffde7c"); px(c, 9, 12, 6, 4, "#ffc85e"); px(c, 11, 10, 2, 4, "#fff7cf"); px(c, 10, 6, 4, 2, "#ffcf65");
      px(c, 8, 17, 8, 2, "#c19856"); px(c, 10, 19, 4, 2, "#68513b");
    } else if (id === "brick") {
      px(c, 3, 5, 18, 15, "#4c2f29");
      for (let row = 0; row < 3; row++) {
        const y = 6 + row * 4.6, off = (row % 2) * 4;
        for (let bx = 4 - off; bx < 21; bx += 9) {
          const x0 = Math.max(4, bx), x1 = Math.min(21, bx + 8);
          if (x1 > x0) { px(c, x0, y, x1 - x0, 3, row % 2 ? "#b56850" : "#a95b47"); px(c, x0, y, x1 - x0, 1, "#d88f71"); }
        }
      }
    } else if (id === "dirt" || id === "stone" || id === "sand") {
      const pal = id === "dirt" ? ["#704c31", "#986b46", "#563720"] : id === "stone" ? ["#6c747c", "#99a1a8", "#4b525a"] : ["#d8bc7a", "#f0dca2", "#b59652"];
      icoBox(c, 3, 5, 18, 15, pal[0], pal[1], pal[2], id === "dirt" ? 3 : id === "stone" ? 5 : 7);
      if (id === "stone") { px(c, 7, 9, 5, 1, pal[1]); px(c, 12, 13, 4, 1, pal[2]); px(c, 5, 15, 3, 1, pal[1]); }
    } else if (id === "copper" || id === "iron" || id === "gold") {
      px(c, 4, 9, 16, 10, "#5e666e"); px(c, 4, 9, 16, 2, "#7f8891"); px(c, 5, 16, 14, 3, "#454c54");
      px(c, 6, 6, 5, 4, "#6c757d"); px(c, 13, 7, 5, 3, "#59616a");
      const pal = id === "copper" ? ["#b56332", "#e8934c", "#ffd28e"] : id === "iron" ? ["#8a7c70", "#d2c1ab", "#f8eddc"] : ["#aa7b1d", "#f1bf30", "#ffec96"];
      px(c, 6, 10, 4, 4, pal[0]); px(c, 6, 10, 3, 2, pal[1]); px(c, 7, 11, 1, 1, pal[2]);
      px(c, 12, 9, 4, 4, pal[0]); px(c, 12, 9, 3, 2, pal[1]); px(c, 13, 10, 1, 1, pal[2]);
      px(c, 9, 14, 4, 3, pal[0]); px(c, 9, 14, 3, 2, pal[1]); px(c, 10, 15, 1, 1, pal[2]);
    } else if (id === "crystal") {
      px(c, 4, 7, 16, 12, "#3e4b58"); px(c, 4, 7, 16, 2, "#5c6b7b"); px(c, 5, 18, 14, 2, "#2b3540");
      px(c, 10, 4, 4, 15, "#48a8c9"); px(c, 11, 2, 2, 16, "#7ce0f7"); px(c, 11, 5, 1, 6, "#d9fcff");
      px(c, 6, 10, 3, 8, "#3488ab"); px(c, 7, 9, 1, 8, "#a4eeff"); px(c, 15, 9, 3, 8, "#58b5d3"); px(c, 16, 11, 1, 4, "#e2fdff");
    } else if (id === "gel") {
      px(c, 6, 10, 12, 9, "#58b86a"); px(c, 5, 12, 14, 6, "#6ed07b"); px(c, 8, 8, 8, 3, "#8de38e"); px(c, 9, 14, 6, 4, "#4ba35d");
      px(c, 8, 10, 3, 2, "#d1ffc6"); px(c, 15, 13, 2, 3, "#3f9354");
      px(c, 9, 14, 2, 2, "#193a24"); px(c, 14, 14, 2, 2, "#193a24"); px(c, 9, 14, 1, 1, "#eaffdf"); px(c, 14, 14, 1, 1, "#eaffdf");
      px(c, 4, 18, 2, 2, "#70cf7d");
    } else if (id === "herb") {
      px(c, 11, 12, 2, 10, "#4d924c"); px(c, 12, 12, 1, 10, "#326a3a");
      px(c, 5, 10, 7, 4, "#73c967"); px(c, 6, 8, 4, 3, "#9ce589"); px(c, 12, 14, 7, 4, "#63b95c"); px(c, 15, 12, 3, 3, "#95dc80");
      px(c, 7, 16, 6, 3, "#58ac56"); px(c, 10, 4, 4, 5, "#f3d160"); px(c, 11, 2, 2, 3, "#fff0a6"); px(c, 12, 6, 1, 1, "#c5922e");
      px(c, 3, 14, 2, 2, "#8edb78");
    } else if (id === "salve") {
      px(c, 8, 5, 8, 3, "#b8813d"); px(c, 8, 5, 8, 1, "#e8bd74"); px(c, 7, 8, 10, 2, "#6d4c2e");
      px(c, 6, 10, 12, 10, "#cf9f68"); px(c, 6, 10, 12, 2, "#efc690"); px(c, 7, 12, 5, 6, "#7bd07e"); px(c, 8, 12, 4, 3, "#a4e89f");
      px(c, 13, 13, 4, 4, "#4f8f57"); px(c, 14, 14, 3, 2, "#e9f5d8"); px(c, 15, 13, 1, 4, "#e9f5d8");
      px(c, 16, 10, 2, 10, "#a87a4a"); px(c, 9, 18, 5, 1, "#8a5c34");
    } else if (id === "apple") {
      px(c, 7, 8, 10, 12, "#d8524a"); px(c, 6, 10, 12, 8, "#e66557"); px(c, 8, 7, 8, 2, "#ef7f67"); px(c, 8, 10, 3, 3, "#ffb09e");
      px(c, 15, 12, 2, 6, "#b23b3a"); px(c, 11, 4, 2, 5, "#6b4528"); px(c, 13, 5, 5, 3, "#6cc267"); px(c, 14, 4, 3, 2, "#9ae285");
      px(c, 9, 18, 6, 1, "#a23435");
    } else if (id === "coin") {
      px(c, 7, 4, 10, 16, "#b88422"); px(c, 5, 6, 14, 12, "#f1bf35"); px(c, 7, 5, 10, 14, "#f7cf55"); px(c, 8, 7, 8, 10, "#ffe58a");
      px(c, 11, 8, 2, 8, "#b88422"); px(c, 9, 10, 6, 2, "#b88422"); px(c, 7, 6, 4, 1, "#fff5c2"); px(c, 6, 16, 4, 1, "#9a6a17");
    } else {
      icoBox(c, 4, 4, 16, 16, "#718077", "#9eb0a2", "#4b5850", 11);
    }
    return cv;
  }
  function iconCanvas(id) {
    if (!iconCanvases[id]) iconCanvases[id] = buildIcon(id);
    return iconCanvases[id];
  }
  function iconURL(id) {
    if (!iconUrls[id]) iconUrls[id] = iconCanvas(id).toDataURL("image/png");
    return iconUrls[id];
  }

  /* ============================================================
     WORLD GENERATION
     ============================================================ */
  function generate(seed) {
    seed = (seed >>> 0) || 1;
    ensureAtlas();
    const tiles = new Uint8Array(W * H);
    const surface = new Int16Array(W);
    const rng = mulberry32(seed ^ 0x9e3779b9);
    const set = (x, y, id) => { if (x >= 0 && y >= 0 && x < W && y < H) tiles[y * W + x] = id; };
    const get = (x, y) => (x >= 0 && y >= 0 && x < W && y < H) ? tiles[y * W + x] : T.THORN;

    const startX = 72, caveX = 110, lakeX = 196, lakeR = 19;

    // 1. rolling surface
    for (let x = 0; x < W; x++) {
      let h = 43 + (fbm(seed + 17, x * 0.021, 3.7, 4) - 0.5) * 26 + (vnoise(seed + 5, x * 0.085, 8.2) - 0.5) * 7;
      surface[x] = Math.round(clamp(h, 27, 63));
    }
    // flatten the meadow around camp and the cave mouth
    const yCamp = surface[startX];
    for (let x = startX - 14; x <= startX + 14; x++) {
      if (x < 0 || x >= W) continue;
      const t = 1 - smooth((Math.abs(x - startX) - 6) / 9);
      surface[x] = Math.round(lerp(surface[x], yCamp, t));
    }
    const yMouth = surface[caveX];
    for (let x = caveX - 4; x <= caveX + 4; x++) {
      if (x < 0 || x >= W) continue;
      const t = 1 - smooth((Math.abs(x - caveX) - 1.5) / 3.5);
      surface[x] = Math.round(lerp(surface[x], yMouth, t));
    }
    // lake basin
    const baseLake = surface[lakeX];
    const waterLevel = Math.round(baseLake - 2);
    for (let x = lakeX - lakeR - 4; x <= lakeX + lakeR + 4; x++) {
      if (x < 0 || x >= W) continue;
      const dx = (x - lakeX) / (lakeR + 2);
      if (Math.abs(dx) < 1) {
        const dip = Math.round(Math.pow(1 - dx * dx, 0.75) * 9);
        surface[x] = Math.min(waterLevel + 1 + dip, waterLevel + 1 + dip);
        if (surface[x] <= waterLevel) surface[x] = waterLevel + 1;
        // smooth bank transition
        const edge = 1 - Math.min(1, Math.abs(x - lakeX) / (lakeR + 3));
        if (surface[x] < waterLevel) surface[x] = waterLevel + 1;
      }
    }

    // 2. fill base terrain
    for (let x = 0; x < W; x++) {
      const h = surface[x], inLake = Math.abs(x - lakeX) < lakeR + 2;
      const dirtD = 4 + Math.floor(vnoise(seed + 41, x * 0.16, 5.5) * 4);
      for (let y = 0; y < H; y++) {
        if (y < h) set(x, y, T.AIR);
        else if (y === h) set(x, y, (inLake ? T.SAND : T.GRASS));
        else if (y <= h + dirtD) set(x, y, (inLake ? T.SAND : T.DIRT));
        else set(x, y, T.STONE);
      }
    }
    // lake water
    for (let x = lakeX - lakeR; x <= lakeX + lakeR; x++) {
      if (x < 4 || x >= W - 4) continue;
      for (let y = waterLevel; y < surface[x]; y++) {
        if (get(x, y) === T.AIR) set(x, y, T.WATER);
      }
      // sandy lake bed
      for (let y = surface[x]; y < surface[x] + 4; y++) if (get(x, y) === T.DIRT || get(x, y) === T.GRASS) set(x, y, T.SAND);
    }

    // 3. natural caverns (noise pockets + worms)
    for (let x = 5; x < W - 5; x++) {
      const top = surface[x] + 9;
      for (let y = top; y < H - 5; y++) {
        if (get(x, y) !== T.STONE) continue;
        const n = fbm(seed + 71, x * 0.052, y * 0.078, 3);
        const detail = vnoise(seed + 97, x * 0.21, y * 0.21);
        if (n > 0.635 - Math.max(0, (y - top) / H) * 0.03 && detail > 0.3) set(x, y, T.AIR);
      }
    }
    const wormCount = 9;
    for (let w = 0; w < wormCount; w++) {
      let wx = 22 + rng() * (W - 44);
      let wy = surface[Math.floor(wx)] + 14 + rng() * 38;
      let ang = (rng() - 0.5) * 1.2, rad = 1.6 + rng() * 1.1;
      const len = 40 + Math.floor(rng() * 55);
      for (let i = 0; i < len; i++) {
        ang += (vnoise(seed + 300 + w, i * 0.11, 1.7) - 0.5) * 0.85;
        wx += Math.cos(ang) * 1.2; wy += Math.sin(ang) * 0.95 + 0.16;
        if (wx < 8 || wx > W - 9 || wy > H - 8) break;
        if (wy < surface[Math.floor(wx)] + 9) continue;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          if (dx * dx + dy * dy <= rad * rad) {
            const tx = Math.floor(wx + dx), ty = Math.floor(wy + dy);
            if (tx > 5 && tx < W - 6 && ty > 0 && ty < H - 4) {
              const cur = get(tx, ty);
              if (cur === T.STONE || cur === T.DIRT || cur === T.COPPER || cur === T.IRON || cur === T.GOLD) set(tx, ty, T.AIR);
            }
          }
        }
      }
    }

    // 4. the torch trail & shrine chamber
    const yShrine = Math.min(H - 22, yMouth + 54);
    const sx = caveX + 4;
    const trail = [];
    const steps = yShrine - yMouth;
    for (let t = 0; t <= steps + 6; t++) {
      const x = Math.round(caveX + Math.sin(t * 0.24) * 6 + Math.sin(t * 0.085 + 1.3) * 2.5);
      const y = yMouth + t;
      if (t <= 3) {
        // mouth: carve open sky entrance
        for (let dy = -3; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const tx = caveX + dx, ty = y + dy;
          if (tx > 4 && tx < W - 5 && ty > 0 && ty < H - 4) set(tx, ty, T.AIR);
        }
      }
      for (let dy = -3; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) {
        const e = (dx * dx) / 10.5 + (dy * dy) / 9.2;
        if (e <= 1) {
          const tx = x + dx, ty = y + dy;
          if (tx > 5 && tx < W - 6 && ty > 0 && ty < H - 6) {
            const cur = get(tx, ty);
            if (cur !== T.WATER && cur !== T.PLANK && cur !== T.BRICK && cur !== T.THORN) set(tx, ty, T.AIR);
          }
        }
      }
      if (t % 3 === 0) trail.push({ x, y });
    }
    // mouth supports: ensure the surface above entrance is not grass floating holes
    for (let dx = -3; dx <= 3; dx++) for (let dy = -2; dy <= 0; dy++) {
      const tx = caveX + dx, ty = yMouth + dy;
      if (tx > 4 && tx < W - 5) set(tx, ty, T.AIR);
    }
    // shrine ellipse
    for (let dy = -7; dy <= 5; dy++) for (let dx = -16; dx <= 16; dx++) {
      if ((dx * dx) / 256 + (dy * dy) / 49 <= 1) {
        const tx = sx + dx, ty = yShrine + dy;
        if (tx > 5 && tx < W - 6 && ty > 0 && ty < H - 6) set(tx, ty, T.AIR);
      }
    }
    // shrine floor and brick border
    const floorY = yShrine + 6;
    for (let dx = -18; dx <= 18; dx++) {
      for (let dy = 0; dy <= 4; dy++) {
        const tx = sx + dx, ty = floorY + dy;
        if (tx > 5 && tx < W - 6 && ty < H - 3) set(tx, ty, dy <= 1 ? T.BRICK : T.STONE);
      }
      if (Math.abs(dx) > 16) for (let dy = -6; dy < 0; dy++) { const tx = sx + dx, ty = floorY + dy; if (tx > 5 && tx < W - 6) { const cur = get(tx, ty); if (cur === T.AIR) set(tx, ty, T.BRICK); } }
    }
    // stone rim just above ceiling / sides so the room reads clearly
    for (let dy = -10; dy <= 6; dy++) for (let dx = -19; dx <= 19; dx++) {
      const tx = sx + dx, ty = yShrine + dy;
      if (tx <= 5 || tx >= W - 6) continue;
      const inside = (dx * dx) / 256 + (dy * dy) / 49 <= 1;
      if (!inside && get(tx, ty) === T.AIR) set(tx, ty, T.STONE);
    }
    // trail torches: place warm beacons on alternating sides of the passage
    for (let i = 4; i < trail.length - 1; i += 2) {
      const p = trail[i];
      const side = (i % 4 === 0) ? 2 : -2;
      let tx = p.x + side, ty = p.y;
      for (let k = 0; k < 5; k++) { if (get(tx, ty) === T.AIR) { set(tx, ty, T.TORCH); break; } tx -= Math.sign(side); }
    }
    // a few glowcaps and crystal clusters lining the shrine walls
    const deco = [
      [-14, -3, T.CRYSTAL], [-12, -5, T.SHROOM], [13, -4, T.CRYSTAL], [12, 1, T.SHROOM], [-13, 2, T.CRYSTAL],
      [14, -2, T.TORCH], [-15, -1, T.TORCH], [10, -6, T.CRYSTAL], [-9, -6, T.SHROOM]
    ];
    for (const d of deco) {
      const tx = sx + d[0], ty = yShrine + d[1];
      if (get(tx, ty) !== T.AIR) continue;
      // find nearby wall
      const adj = get(tx + 1, ty) !== T.AIR || get(tx - 1, ty) !== T.AIR || get(tx, ty + 1) !== T.AIR;
      if (adj) set(tx, ty, d[2]);
    }
    set(sx, floorY - 1, T.AIR); set(sx, floorY - 2, T.AIR);

    // 5. ore veins
    function vein(ore, x, y, n) {
      let cx = Math.floor(x), cy = Math.floor(y);
      for (let i = 0; i < n; i++) {
        if (cx > 4 && cx < W - 5 && cy > 2 && cy < H - 4) {
          if (get(cx, cy) === T.STONE) set(cx, cy, ore);
          if (get(cx + 1, cy) === T.STONE && rng() < 0.6) set(cx + 1, cy, ore);
          if (get(cx, cy + 1) === T.STONE && rng() < 0.4) set(cx, cy + 1, ore);
        }
        const r = rng();
        if (r < 0.3) cx++; else if (r < 0.55) cx--; else if (r < 0.8) cy++; else cy--;
      }
    }
    // guaranteed starter copper: visible blocks at the meadow's edge + shallow vein
    set(startX + 11, surface[startX + 11], T.COPPER);
    set(startX + 12, surface[startX + 12], T.COPPER);
    set(startX + 11, surface[startX + 11] + 1, T.COPPER);
    set(startX - 9, surface[startX - 9], T.COPPER);
    set(startX - 9, surface[startX - 9] + 1, T.COPPER);
    vein(T.COPPER, startX + 5, yCamp + 5, 7);
    vein(T.COPPER, startX - 5, yCamp + 6, 7);
    // general copper across the top stone layer
    for (let i = 0; i < 82; i++) {
      const x = 8 + rng() * (W - 16); const h = surface[Math.floor(x)];
      vein(T.COPPER, x, h + 3 + rng() * 24, 4 + Math.floor(rng() * 5));
    }
    for (let i = 0; i < 74; i++) {
      const x = 8 + rng() * (W - 16); const h = surface[Math.floor(x)];
      vein(T.IRON, x, h + 15 + rng() * Math.max(12, H - h - 30), 4 + Math.floor(rng() * 5));
    }
    for (let i = 0; i < 56; i++) {
      const x = 8 + rng() * (W - 16); const h = surface[Math.floor(x)];
      vein(T.GOLD, x, h + 38 + rng() * Math.max(10, H - h - 50), 3 + Math.floor(rng() * 4));
    }
    for (let i = 0; i < 38; i++) {
      const x = 8 + rng() * (W - 16);
      vein(T.CRYSTAL, x, 70 + rng() * 55, 3 + Math.floor(rng() * 3));
    }
    // starter iron pocket in the winding cave wall, reachable with a copper pick
    for (let i = 0; i < trail.length; i++) {
      const p = trail[i], q = trail[Math.min(trail.length - 1, i + 5)];
      if (p.x - q.x !== 0) {
        const tx = p.x + 4, ty = p.y;
        if (get(tx, ty) === T.STONE) vein(T.IRON, tx, ty, 5);
        break;
      }
    }

    // 6. trees, flowers, herbs
    const treeXs = [];
    function plantTree(x, trunkH, big) {
      const h = surface[x];
      if (x < 10 || x > W - 11) return false;
      for (let dy = 1; dy <= trunkH; dy++) {
        const y = h - dy;
        if (y < 3 || get(x, y) !== T.AIR) return false;
        set(x, y, T.LOG);
      }
      const topY = h - trunkH - 1;
      const cw = big ? 3 : 2, ch = big ? 3 : 2;
      for (let dy = -ch; dy <= 1; dy++) for (let dx = -cw; dx <= cw; dx++) {
        if (Math.abs(dx) === cw && (dy === -ch || dy === 1)) continue;
        if (Math.abs(dx) === cw && Math.abs(dy) > 1) continue;
        if (Math.abs(dx) + Math.abs(dy + 0.5) > cw + ch) continue;
        const tx = x + dx, ty = topY + dy;
        if (tx > 4 && tx < W - 5 && ty > 0 && get(tx, ty) === T.AIR) set(tx, ty, T.LEAF);
      }
      set(x, topY - ch - 1, T.LEAF);
      set(x - 1, topY - ch, T.LEAF); set(x + 1, topY - ch, T.LEAF);
      treeXs.push(x);
      return true;
    }
    // guarantee scenic trees framing the camp
    const nearTree = [startX - 8, startX + 7, startX - 15, startX + 16];
    for (let i = 0; i < nearTree.length; i++) {
      const x = nearTree[i];
      if (Math.abs(x - caveX) > 4 && Math.abs(x - lakeX) > lakeR + 3) plantTree(x, 5 + (i % 2), i < 2);
    }
    // scatter forest across the world
    let tx = 14;
    while (tx < W - 14) {
      tx += 5 + Math.floor(rng() * 9);
      if (tx >= W - 14) break;
      if (Math.abs(tx - startX) < 12 || Math.abs(tx - caveX) < 5 || Math.abs(tx - lakeX) < lakeR + 4) continue;
      // don't put trees in water/sand depressions
      if (get(tx, surface[tx]) !== T.GRASS) continue;
      // avoid steep slopes
      if (Math.abs(surface[tx + 1] - surface[tx - 1]) > 2) continue;
      if (rng() < 0.24) continue;
      const big = rng() < 0.3;
      plantTree(tx, big ? 7 + Math.floor(rng() * 3) : 4 + Math.floor(rng() * 3), big);
    }
    // herbs on the surface and glowing mushrooms at cave mouths
    for (let x = 8; x < W - 8; x++) {
      if (get(x, surface[x]) !== T.GRASS) continue;
      const y = surface[x] - 1;
      if (get(x, y) !== T.AIR) continue;
      if (Math.abs(x - startX) < 5) continue;
      const r = hash2(seed + 55, x, 3);
      if (r < 0.13) set(x, y, T.HERB);
    }
    set(startX + 5, surface[startX + 5] - 1, T.HERB);
    set(startX - 5, surface[startX - 5] - 1, T.HERB);
    set(startX + 6, surface[startX + 6] - 1, T.HERB);
    // glowcaps near cave mouth + a couple inside the trail
    for (let k = 0; k < 4; k++) {
      const tx2 = caveX - 3 + k * 2, ty2 = yMouth - 1;
      if (get(tx2, ty2) === T.AIR && k !== 2) set(tx2, ty2, T.SHROOM);
    }
    for (let i = 10; i < trail.length; i += 7) {
      const p = trail[i];
      const cx2 = p.x + (i % 2 ? 2 : -2), cy2 = p.y + 2;
      if (get(cx2, cy2) === T.AIR && (get(cx2, cy2 + 1) !== T.AIR)) set(cx2, cy2, T.SHROOM);
    }
    // deep mushroom dots on cave floors
    for (let i = 0; i < 70; i++) {
      const x = 8 + Math.floor(rng() * (W - 16)), y = 72 + Math.floor(rng() * 56);
      if (get(x, y) === T.AIR && get(x, y + 1) !== T.AIR && get(x, y + 1) !== T.WATER) set(x, y, T.SHROOM);
    }

    // 7. thorn walls & unbreakable bottom
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < 4; x++) { set(x, y, T.THORN); set(W - 1 - x, y, T.THORN); }
    }
    for (let x = 0; x < W; x++) for (let y = H - 2; y < H; y++) set(x, y, T.THORN);
    // clean up any water that leaked into the shrine/trail
    for (let dy = -7; dy <= 6; dy++) for (let dx = -16; dx <= 16; dx++) {
      const tx2 = sx + dx, ty2 = yShrine + dy;
      if (tx2 > 0 && tx2 < W && ty2 > 0 && ty2 < H && tiles[ty2 * W + tx2] === T.WATER) tiles[ty2 * W + tx2] = T.AIR;
    }

    // surface height after carving (for camera/depth queries)
    const surfFinal = new Int16Array(surface);
    for (let x = 4; x < W - 4; x++) {
      let y = 0; while (y < H - 3 && tiles[y * W + x] === T.AIR) y++;
      surfFinal[x] = y;
    }

    const campY = surfFinal[startX];
    // skyOpen: air cells with a clear vertical view to the sky. Enclosed cave air gets a rock backwall.
    const skyOpen = new Uint8Array(W * H);
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) {
        const id = tiles[y * W + x];
        if (TILES[id].opaque) break;
        if (id === T.AIR) skyOpen[y * W + x] = 1;
      }
    }
    return {
      seed, W, H, TILE, tiles, surface: surfFinal, rawSurface: surface, skyOpen, startX, caveX, caveMouthY: yMouth, yShrine, sx, floorY,
      waterLevel, lakeX, lakeR, campY, spawn: { x: startX * TILE + 8, y: campY * TILE - 0.5 },
      heart: { x: sx * TILE + 8, y: (yShrine + 3.4) * TILE },
      pedestal: { x: sx * TILE + 8, y: (floorY) * TILE },
      shrineLeft: (sx - 15) * TILE, shrineRight: (sx + 15) * TILE,
      lightR: new Float32Array(W * H), lightG: new Float32Array(W * H), lightB: new Float32Array(W * H),
      lightCanvas: null, lightImg: null, lightCtx: null, warmth: null,
      updatedAt: 0
    };
  }

  /* ============================================================
     LIGHTING — sky light flows down and sideways; torches and
     crystals add colour that fades smoothly into the dark.
     ============================================================ */
  function computeLight(world, skyR, skyG, skyB, extraLights) {
    const W_ = W, H_ = H, N = W_ * H_, tiles = world.tiles;
    const sr = world.lightR, sg = world.lightG, sb = world.lightB;
    const warm = world.warmth || (world.warmth = new Float32Array(N));
    const cool = world.lightCool || (world.lightCool = new Float32Array(N));
    sr.fill(0); sg.fill(0); sb.fill(0); warm.fill(0); cool.fill(0);
    const qSky = [], qWarm = [], qCool = [];
    // sky seeds: every air cell open to the sky (attenuated by leaves/water)
    for (let x = 0; x < W_; x++) {
      let att = 1;
      for (let y = 0; y < H_; y++) {
        const i = y * W_ + x, id = tiles[i], def = TILES[id];
        if (def.opaque) break;
        if (id === T.LEAF) att *= 0.66; else if (id === T.WATER) att *= 0.86;
        if (att < 0.04) break;
        const r = skyR * att, g = skyG * att, b = skyB * att;
        if (r > sr[i]) { sr[i] = r; qSky.push(i); }
        if (g > sg[i]) sg[i] = g;
        if (b > sb[i]) sb[i] = b;
        if (def.light) {
          const kind = def.light[0], val = def.light[1];
          if (kind === "warm") { if (val > warm[i]) { warm[i] = val; qWarm.push(i); } }
          else { if (val > cool[i]) { cool[i] = val; qCool.push(i); } }
        }
      }
    }
    // tile light sources hidden below opaque ceilings
    for (let y = 0; y < H_; y++) for (let x = 0; x < W_; x++) {
      const i = y * W_ + x, def = TILES[tiles[i]];
      if (!def.light) continue;
      const kind = def.light[0], val = def.light[1];
      if (kind === "warm") { if (val > warm[i]) { warm[i] = val; qWarm.push(i); } }
      else if (kind === "cool") { if (val > cool[i]) { cool[i] = val; qCool.push(i); } }
    }
    if (extraLights) {
      for (let k = 0; k < extraLights.length; k++) {
        const e = extraLights[k]; if (!inb(e.tx, e.ty)) continue;
        const i = e.ty * W_ + e.tx;
        if (e.kind === "warm") { if (e.val > warm[i]) { warm[i] = e.val; qWarm.push(i); } }
        else { if (e.val > cool[i]) { cool[i] = e.val; qCool.push(i); } }
      }
    }
    const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    // Light flows through open cells. Opaque blocks catch light on their exposed
    // faces (so grass, walls and ore glow when lit) but light does not pass through them.
    function bfs(q, arr, decay) {
      let head = 0;
      while (head < q.length) {
        const i = q[head++], cur = arr[i];
        if (cur <= 0.02) continue;
        const x = i % W_, y = (i - x) / W_;
        for (let n = 0; n < 4; n++) {
          const nx = x + NB[n][0], ny = y + NB[n][1];
          if (nx < 0 || ny < 0 || nx >= W_ || ny >= H_) continue;
          const ni = ny * W_ + nx, id = tiles[ni], def = TILES[id];
          let dec = decay;
          if (def.opaque) dec += 0.03; else if (id === T.LEAF) dec += 0.03; else if (id === T.WATER) dec += 0.022;
          const cand = cur - dec;
          if (cand > arr[ni] + 0.003) { arr[ni] = cand; if (!def.opaque) q.push(ni); }
        }
      }
    }
    // sky spread (propagates into cave mouths and lights exposed ground), then warmth and cool light
    (function () {
      const q = qSky.slice();
      let head = 0;
      while (head < q.length) {
        const i = q[head++], x = i % W_, y = (i - x) / W_;
        for (let n = 0; n < 4; n++) {
          const nx = x + NB[n][0], ny = y + NB[n][1];
          if (nx < 0 || ny < 0 || nx >= W_ || ny >= H_) continue;
          const ni = ny * W_ + nx, id = tiles[ni], def = TILES[id];
          let dec = 0.056; if (def.opaque) dec += 0.03; else if (id === T.LEAF) dec += 0.03; else if (id === T.WATER) dec += 0.02;
          let changed = false;
          if (sr[i] - dec > sr[ni] + 0.003) { sr[ni] = sr[i] - dec; changed = true; }
          if (sg[i] - dec > sg[ni] + 0.003) { sg[ni] = sg[i] - dec; changed = true; }
          if (sb[i] - dec > sb[ni] + 0.003) { sb[ni] = sb[i] - dec; changed = true; }
          if (changed && !def.opaque) q.push(ni);
        }
      }
    })();
    bfs(qWarm, warm, 0.102);
    bfs(qCool, cool, 0.108);

    if (!world.lightCanvas) {
      world.lightCanvas = document.createElement("canvas");
      world.lightCanvas.width = W_; world.lightCanvas.height = H_;
      world.lightCtx = world.lightCanvas.getContext("2d");
      world.lightImg = world.lightCtx.createImageData(W_, H_);
    }
    const data = world.lightImg.data;
    for (let i = 0, p = 0; i < N; i++, p += 4) {
      const wv = warm[i], cv = cool[i];
      let r = sr[i] + wv * 1.04 + cv * 0.42;
      let g = sg[i] + wv * 0.74 + cv * 0.88;
      let b = sb[i] + wv * 0.44 + cv * 1.02;
      // add a little warm/cool body even where sky is bright so torches glow in daytime caves
      data[p] = r >= 1 ? 255 : (r <= 0 ? 0 : (r * 255) | 0);
      data[p + 1] = g >= 1 ? 255 : (g <= 0 ? 0 : (g * 255) | 0);
      data[p + 2] = b >= 1 ? 255 : (b <= 0 ? 0 : (b * 255) | 0);
      data[p + 3] = 255;
    }
    world.lightCtx.putImageData(world.lightImg, 0, 0);
    world.lightUpdated = true;
  }

  function getTile(world, x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return T.THORN;
    return world.tiles[y * W + x];
  }
  function isSolid(world, x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return true;
    return TILES[world.tiles[y * W + x]].solid;
  }

  window.HW = {
    W, H, TILE, T, TILES, ITEMS, RECIPES, QUESTS, NUM_TILES, ATLAS_COLS, ATLAS_ROWS,
    generate, computeLight, getTile, isSolid, clamp, lerp, smooth, mulberry32, hash2, vnoise, fbm, idx, inb,
    get atlas() { ensureAtlas(); return atlasCanvas; },
    get cracks() { ensureAtlas(); return crackCanvas; },
    get backwall() { ensureAtlas(); return backwallCanvas; },
    iconCanvas, iconURL
  };
})();
