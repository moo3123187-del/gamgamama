/* Terrafall — game content.
   Original names, stats, art and dialogue. The game is inspired by the
   sandbox genre; it does not use third-party game files, names or pictures. */

/* ---------------- tiles ---------------- */
export const T = {
  AIR: 0, DIRT: 1, GRASS: 2, STONE: 3, WOOD: 4, LEAVES: 5,
  COPPER: 6, IRON: 7, SILVER: 8, GOLD: 9, AETHER: 10,
  PLANK: 11, BRICK: 12, GLASS: 13, TORCH: 14, WORKBENCH: 15,
  DOOR: 16, TABLE: 17, CHAIR: 18, CHEST: 19, PLATFORM: 20,
  SAND: 21, SANDSTONE: 22, CLAY: 23, ASH: 24, ASHSTONE: 25,
  HELLSTONE: 26, OBSIDIAN: 27, LAVA: 28, WATER: 29,
  TALLGRASS: 30, FLOWER: 31, MUSHROOM: 32, SUNSTEEL: 33,
  LIFE_CRYSTAL: 34, COBWEB: 35, BEDROCK: 36, DUNGEON_BRICK: 37,
  SPIKE: 38, FURNACE: 39, ANVIL: 40, ASH_GRASS: 41, GLADE_GRASS: 42,
  GLADE_WOOD: 43, VINE: 44, BONE: 45, POT: 46, BED: 47, LANTERN: 48, ROOF: 49, ASH_BLADE: 50,
  EMBER_BRICK: 51, DAWNSTONE: 52, EMBER_ORE: 53, ROOT: 54, EMBER_ALTAR: 55, DAWN_ALTAR: 56,
};

const tile = (id, name, o = {}) => ({
  id, name,
  solid: o.solid !== false && !o.deco && !o.liquid,
  platform: !!o.platform,
  liquid: o.liquid || null,
  deco: !!o.deco,
  hp: o.hp ?? 20,
  drop: o.drop ?? null,
  light: o.light || 0,
  c1: o.c1 || "#6b4a2f",
  c2: o.c2 || "#4a3220",
  c3: o.c3 || "#8a6644",
  hit: o.hit || null,
  placeOn: o.placeOn || null,
  damage: o.damage || 0,
  glow: o.glow || 0,
  climb: !!o.climb,
});

/* For tiles, "hp" is the pick work needed. Copper pick: 34 per second. */
export const TILES = [];
function addTile(t) { TILES[t.id] = t; }

addTile(tile(T.AIR, "Air", { solid: false }));
addTile(tile(T.DIRT, "Dirt", { hp: 16, drop: "dirt", c1: "#7a5232", c2: "#5a3a20", c3: "#966a44" }));
addTile(tile(T.GRASS, "Grass", { hp: 16, drop: "dirt", c1: "#5c9c4c", c2: "#3f7436", c3: "#7ec45e" }));
addTile(tile(T.STONE, "Stone", { hp: 34, drop: "stone", c1: "#6b6f78", c2: "#4a4e57", c3: "#8e939c" }));
/* Trees do not block movement, as in the sandbox games this one follows. */
addTile(tile(T.WOOD, "Trunk", { solid: false, hp: 26, drop: "wood", c1: "#6a4426", c2: "#4a2d17", c3: "#8b5d34" }));
addTile(tile(T.LEAVES, "Leaves", { solid: false, hp: 8, drop: null, c1: "#3f7d3a", c2: "#2c5a2a", c3: "#63a94e" }));
addTile(tile(T.COPPER, "Copper Ore", { hp: 38, drop: "copper_ore", c1: "#a86f46", c2: "#7c4c2c", c3: "#d99a6a" }));
addTile(tile(T.IRON, "Iron Ore", { hp: 46, drop: "iron_ore", c1: "#9aa3ae", c2: "#6a737e", c3: "#d4dbe3" }));
addTile(tile(T.SILVER, "Silver Ore", { hp: 56, drop: "silver_ore", c1: "#b9c7d4", c2: "#8494a4", c3: "#eef6ff" }));
addTile(tile(T.GOLD, "Gold Ore", { hp: 64, drop: "gold_ore", c1: "#d8b04a", c2: "#a37b20", c3: "#ffe08a" }));
addTile(tile(T.AETHER, "Aether Ore", { hp: 50, drop: "aether_ore", light: 4, glow: 1, c1: "#8e6bd6", c2: "#5c4296", c3: "#c7a6ff" }));
addTile(tile(T.PLANK, "Planks", { hp: 18, drop: "plank", c1: "#9c7044", c2: "#73502e", c3: "#bf915c" }));
addTile(tile(T.BRICK, "Stone Brick", { hp: 38, drop: "brick", c1: "#7c7f88", c2: "#5a5d66", c3: "#a2a5ae" }));
addTile(tile(T.GLASS, "Glass", { hp: 10, drop: "glass", c1: "#9fd5df", c2: "#78b4c4", c3: "#d8f6ff" }));
addTile(tile(T.TORCH, "Torch", { solid: false, deco: true, hp: 2, drop: "torch", light: 14, c1: "#ffb347", c2: "#7a4a20", c3: "#fff0a6", hit: "light" }));
addTile(tile(T.WORKBENCH, "Workbench", { solid: false, hp: 16, drop: "workbench", c1: "#a87948", c2: "#744e2a", c3: "#c79a66", hit: "craft" }));
addTile(tile(T.DOOR, "Door", { hp: 18, drop: "door", c1: "#8f6236", c2: "#5f3d1e", c3: "#b98450", hit: "door" }));
addTile(tile(T.TABLE, "Table", { solid: false, hp: 16, drop: "table", c1: "#96683c", c2: "#654323", c3: "#bb8a55" }));
addTile(tile(T.CHAIR, "Chair", { solid: false, hp: 12, drop: "chair", c1: "#8b5e36", c2: "#5c3b1e", c3: "#b07c4a" }));
addTile(tile(T.CHEST, "Chest", { solid: false, hp: 18, drop: "chest", c1: "#b08743", c2: "#6c4d1f", c3: "#e2bd6a", hit: "chest" }));
addTile(tile(T.PLATFORM, "Platform", { solid: false, platform: true, hp: 10, drop: "platform", c1: "#a77a48", c2: "#74502b", c3: "#c99c67" }));
addTile(tile(T.SAND, "Sand", { hp: 12, drop: "sand", c1: "#d6bd7d", c2: "#b1975a", c3: "#f0dca4" }));
addTile(tile(T.SANDSTONE, "Sandstone", { hp: 30, drop: "sandstone", c1: "#b99a5e", c2: "#8c703c", c3: "#dbc086" }));
addTile(tile(T.CLAY, "Clay", { hp: 20, drop: "clay", c1: "#9c6a58", c2: "#744a3c", c3: "#bd8a74" }));
addTile(tile(T.ASH, "Ash", { hp: 16, drop: "ash", c1: "#6a5e60", c2: "#4c4144", c3: "#8a7c7e" }));
addTile(tile(T.ASHSTONE, "Ashen Stone", { hp: 40, drop: "ashstone", c1: "#5d4f54", c2: "#3e3438", c3: "#7d6c72" }));
addTile(tile(T.HELLSTONE, "Hellstone", { hp: 85, drop: "hellstone", light: 7, glow: 1, damage: 4, c1: "#8e3e2a", c2: "#5f2318", c3: "#ff7a3c" }));
addTile(tile(T.OBSIDIAN, "Obsidian", { hp: 70, drop: "obsidian", c1: "#3a3149", c2: "#241e30", c3: "#6a5b84" }));
addTile(tile(T.LAVA, "Lava", { liquid: "lava", solid: false, deco: true, light: 13, glow: 1, damage: 28, c1: "#d44a16", c2: "#a32c0c", c3: "#ffb03a" }));
addTile(tile(T.WATER, "Water", { liquid: "water", solid: false, deco: true, c1: "#2a6fa8", c2: "#1d527e", c3: "#5aa6d8" }));
addTile(tile(T.TALLGRASS, "Grass Blades", { solid: false, deco: true, hp: 2, drop: "fiber", c1: "#76b84e", c2: "#4c8a34", c3: "#a3d96a" }));
addTile(tile(T.ASH_BLADE, "Ashen Blades", { solid: false, deco: true, hp: 2, drop: "fiber", c1: "#8a5a6a", c2: "#5a3a48", c3: "#b07a8a" }));
addTile(tile(T.FLOWER, "Wildflower", { solid: false, deco: true, hp: 2, drop: "fiber", c1: "#f2c15c", c2: "#c07c2e", c3: "#ffe89a" }));
addTile(tile(T.MUSHROOM, "Glow Mushroom", { solid: false, deco: true, hp: 2, drop: "glow_mushroom", light: 3, c1: "#7fd4c8", c2: "#3d8f8a", c3: "#c8fff4" }));
addTile(tile(T.SUNSTEEL, "Sunsteel Ore", { hp: 88, drop: "sunsteel_ore", light: 6, glow: 1, c1: "#d8a02e", c2: "#a06a10", c3: "#ffe25a" }));
addTile(tile(T.LIFE_CRYSTAL, "Life Crystal", { hp: 50, drop: "life_crystal", light: 8, glow: 1, c1: "#e4536b", c2: "#a32a44", c3: "#ff9db0" }));
addTile(tile(T.COBWEB, "Cobweb", { solid: false, deco: true, hp: 3, drop: "silk", c1: "#cfd6dd", c2: "#9aa4ae", c3: "#f2f6fa" }));
addTile(tile(T.BEDROCK, "Bedrock", { hp: 9999, drop: null, c1: "#2c2b33", c2: "#1a191f", c3: "#44424e" }));
addTile(tile(T.DUNGEON_BRICK, "Archive Brick", { hp: 60, drop: "dungeon_brick", c1: "#3f5360", c2: "#2a3944", c3: "#617889" }));
addTile(tile(T.SPIKE, "Iron Spikes", { solid: false, deco: true, hp: 20, drop: "spike", damage: 18, c1: "#a7b0ba", c2: "#6d7680", c3: "#dce4ec" }));
addTile(tile(T.FURNACE, "Furnace", { solid: false, hp: 24, drop: "furnace", light: 9, glow: 1, c1: "#7e7a76", c2: "#4c4946", c3: "#ff9a3c", hit: "craft" }));
addTile(tile(T.ANVIL, "Anvil", { solid: false, hp: 30, drop: "anvil", c1: "#5c6068", c2: "#3a3d44", c3: "#9aa0a8", hit: "craft" }));
addTile(tile(T.ASH_GRASS, "Ashen Turf", { hp: 16, drop: "ash", c1: "#704a58", c2: "#4c303c", c3: "#95616f" }));
addTile(tile(T.GLADE_GRASS, "Glade Moss", { hp: 16, drop: "dirt", c1: "#3f8a62", c2: "#2a6044", c3: "#67bd84" }));
addTile(tile(T.GLADE_WOOD, "Glade Trunk", { solid: false, hp: 34, drop: "wood", c1: "#4c6a3c", c2: "#334a27", c3: "#729854" }));
addTile(tile(T.VINE, "Vine", { solid: false, deco: true, hp: 2, drop: "fiber", c1: "#4b9a54", c2: "#2f6d37", c3: "#7fc46a" }));
addTile(tile(T.BONE, "Old Bones", { solid: false, deco: true, hp: 10, drop: "bone", c1: "#d9d0b8", c2: "#a99e83", c3: "#f4ecd8" }));
addTile(tile(T.POT, "Clay Pot", { solid: false, deco: true, hp: 6, drop: "pot", c1: "#b07a58", c2: "#7c5038", c3: "#d6a078" }));
addTile(tile(T.BED, "Bed", { solid: false, hp: 16, drop: "bed", c1: "#b24a54", c2: "#7a2a34", c3: "#e28a90", hit: "bed" }));
addTile(tile(T.LANTERN, "Lantern", { solid: false, deco: true, hp: 6, drop: "lantern", light: 15, glow: 1, c1: "#ffd06a", c2: "#8a5a20", c3: "#fff6c0" }));
addTile(tile(T.ROOF, "Thatch Roof", { hp: 18, drop: null, c1: "#6a4a2e", c2: "#3f2a18", c3: "#8a6238" }));
addTile(tile(T.EMBER_BRICK, "Ember Brick", { hp: 70, drop: "ember_brick", c1: "#7a3a2a", c2: "#4e2018", c3: "#c26a3a" }));
addTile(tile(T.DAWNSTONE, "Dawnstone", { hp: 90, drop: "dawnstone", light: 5, glow: 1, c1: "#c8a04a", c2: "#8a6420", c3: "#ffe6a0" }));
addTile(tile(T.EMBER_ORE, "Ember Ore", { hp: 70, drop: "ember_ore", light: 5, glow: 1, c1: "#b04a2a", c2: "#6a2414", c3: "#ff9a4a" }));
addTile(tile(T.ROOT, "Elder Root", { hp: 80, drop: "root", c1: "#5a4a2a", c2: "#3a2e18", c3: "#8a7440" }));
addTile(tile(T.EMBER_ALTAR, "Ember Altar", { solid: false, deco: true, hp: 9999, drop: null, light: 12, glow: 1, hit: "altar", c1: "#ff8a3c", c2: "#7a2a12", c3: "#ffd06a" }));
addTile(tile(T.DAWN_ALTAR, "Dawn Altar", { solid: false, deco: true, hp: 9999, drop: null, light: 12, glow: 1, hit: "altar", c1: "#ffe6a0", c2: "#b08a40", c3: "#fff8e0" }));

export const SOLID = TILES.map((t) => !!(t && t.solid));
export const OPAQUE = TILES.map((t) => !!(t && t.solid && t.id !== T.GLASS && t.id !== T.LEAVES));
export const LIGHT_SOURCE = TILES.map((t) => (t ? t.light : 0));

/* ---------------- walls ---------------- */
export const W = { NONE: 0, DIRT: 1, STONE: 2, PLANK: 3, BRICK: 4, DUNGEON: 5, ASH: 6 };
export const WALLS = [
  null,
  { id: 1, name: "Dirt Wall", c1: "#4d3522", c2: "#382516", drop: "dirt_wall" },
  { id: 2, name: "Stone Wall", c1: "#44474e", c2: "#303238", drop: "stone_wall" },
  { id: 3, name: "Plank Wall", c1: "#6b4b2c", c2: "#50361e", drop: "plank_wall" },
  { id: 4, name: "Brick Wall", c1: "#55585f", c2: "#3d4046", drop: "brick_wall" },
  { id: 5, name: "Archive Wall", c1: "#2e3f4a", c2: "#1f2c34", drop: "dungeon_wall" },
  { id: 6, name: "Ash Wall", c1: "#423639", c2: "#2e2528", drop: "ash_wall" },
];

/* ---------------- items ---------------- */
export const ITEMS = {};
const item = (o) => {
  const it = {
    stack: 1, rarity: 0, value: 1, desc: "", kind: "material",
    c1: "#c9c2b0", c2: "#8a826f", c3: "#efe9da", ...o,
  };
  ITEMS[it.id] = it;
  return it;
};
const block = (id, name, place, c1, c2, c3, extra = {}) =>
  item({ id, name, kind: "block", stack: 999, place, c1, c2, c3, ...extra });
const mat = (id, name, c1, c2, c3, extra = {}) =>
  item({ id, name, kind: "material", stack: 999, c1, c2, c3, ...extra });

/* blocks and walls */
block("dirt", "Dirt Block", T.DIRT, "#7a5232", "#5a3a20", "#966a44");
block("stone", "Stone Block", T.STONE, "#6b6f78", "#4a4e57", "#8e939c");
block("plank", "Plank", T.PLANK, "#9c7044", "#73502e", "#bf915c");
block("brick", "Stone Brick", T.BRICK, "#7c7f88", "#5a5d66", "#a2a5ae");
block("glass", "Glass Block", T.GLASS, "#9fd5df", "#78b4c4", "#d8f6ff");
block("sand", "Sand Block", T.SAND, "#d6bd7d", "#b1975a", "#f0dca4");
block("sandstone", "Sandstone", T.SANDSTONE, "#b99a5e", "#8c703c", "#dbc086");
block("clay", "Clay Block", T.CLAY, "#9c6a58", "#744a3c", "#bd8a74");
block("ash", "Ash Block", T.ASH, "#6a5e60", "#4c4144", "#8a7c7e");
block("ashstone", "Ashen Stone", T.ASHSTONE, "#5d4f54", "#3e3438", "#7d6c72");
block("hellstone", "Hellstone", T.HELLSTONE, "#8e3e2a", "#5f2318", "#ff7a3c", { desc: "Hot to the touch. Wear something thick." });
block("obsidian", "Obsidian", T.OBSIDIAN, "#3a3149", "#241e30", "#6a5b84");
block("dungeon_brick", "Archive Brick", T.DUNGEON_BRICK, "#3f5360", "#2a3944", "#617889");
block("spike", "Iron Spikes", T.SPIKE, "#a7b0ba", "#6d7680", "#dce4ec", { desc: "A trap for careless feet." });
block("ember_brick", "Ember Brick", T.EMBER_BRICK, "#7a3a2a", "#4e2018", "#c26a3a");
block("dawnstone", "Dawnstone", T.DAWNSTONE, "#c8a04a", "#8a6420", "#ffe6a0");
item({ id: "dirt_wall", name: "Dirt Wall", kind: "wall", wall: W.DIRT, stack: 999, c1: "#4d3522", c2: "#382516", c3: "#654830" });
item({ id: "stone_wall", name: "Stone Wall", kind: "wall", wall: W.STONE, stack: 999, c1: "#44474e", c2: "#303238", c3: "#61656e" });
item({ id: "plank_wall", name: "Plank Wall", kind: "wall", wall: W.PLANK, stack: 999, c1: "#6b4b2c", c2: "#50361e", c3: "#8c663f" });
item({ id: "brick_wall", name: "Brick Wall", kind: "wall", wall: W.BRICK, stack: 999, c1: "#55585f", c2: "#3d4046", c3: "#757982" });
item({ id: "dungeon_wall", name: "Archive Wall", kind: "wall", wall: W.DUNGEON, stack: 999, c1: "#2e3f4a", c2: "#1f2c34", c3: "#4a606e" });
item({ id: "ash_wall", name: "Ash Wall", kind: "wall", wall: W.ASH, stack: 999, c1: "#423639", c2: "#2e2528", c3: "#5d4d50" });

/* furniture */
item({ id: "torch", name: "Torch", kind: "furniture", place: T.TORCH, stack: 99, c1: "#ffb347", c2: "#7a4a20", c3: "#fff0a6", desc: "A small warm light." });
item({ id: "workbench", name: "Workbench", kind: "furniture", place: T.WORKBENCH, stack: 9, c1: "#a87948", c2: "#744e2a", c3: "#c79a66", desc: "Craft here." });
item({ id: "furnace", name: "Furnace", kind: "furniture", place: T.FURNACE, stack: 9, c1: "#7e7a76", c2: "#4c4946", c3: "#ff9a3c", desc: "Smelts ore into bars." });
item({ id: "anvil", name: "Anvil", kind: "furniture", place: T.ANVIL, stack: 9, c1: "#5c6068", c2: "#3a3d44", c3: "#9aa0a8", desc: "Forge weapons and armour here." });
item({ id: "table", name: "Table", kind: "furniture", place: T.TABLE, stack: 9, c1: "#96683c", c2: "#654323", c3: "#bb8a55" });
item({ id: "chair", name: "Chair", kind: "furniture", place: T.CHAIR, stack: 9, c1: "#8b5e36", c2: "#5c3b1e", c3: "#b07c4a" });
item({ id: "door", name: "Door", kind: "furniture", place: T.DOOR, stack: 9, c1: "#8f6236", c2: "#5f3d1e", c3: "#b98450", desc: "Opens when you press E." });
item({ id: "chest", name: "Chest", kind: "furniture", place: T.CHEST, stack: 9, c1: "#b08743", c2: "#6c4d1f", c3: "#e2bd6a", desc: "Stores 20 kinds of item." });
item({ id: "platform", name: "Wood Platform", kind: "furniture", place: T.PLATFORM, stack: 999, c1: "#a77a48", c2: "#74502b", c3: "#c99c67", desc: "Jump up through it. Press S to drop." });
item({ id: "bed", name: "Bed", kind: "furniture", place: T.BED, stack: 9, c1: "#b24a54", c2: "#7a2a34", c3: "#e28a90", desc: "Use it to set your home point." });
item({ id: "lantern", name: "Lantern", kind: "furniture", place: T.LANTERN, stack: 99, c1: "#ffd06a", c2: "#8a5a20", c3: "#fff6c0", desc: "A brighter light than a torch." });
item({ id: "pot", name: "Clay Pot", kind: "furniture", place: T.POT, stack: 99, c1: "#b07a58", c2: "#7c5038", c3: "#d6a078" });

/* materials */
mat("wood", "Wood", "#8b5d34", "#5e3d1f", "#b98552");
mat("stone_mat", "Stone", "#7d818a", "#555a63", "#a3a8b0");
mat("gel", "Gel", "#5fc0a0", "#2f8a70", "#a0f0d2", { desc: "Wobbly. Useful for torches and potions." });
mat("fiber", "Plant Fiber", "#8aab56", "#5f7a36", "#b8d784");
mat("silk", "Silk", "#d7dde4", "#a2aab4", "#f5f8fb");
mat("copper_ore", "Copper Ore", "#a86f46", "#7c4c2c", "#d99a6a");
mat("iron_ore", "Iron Ore", "#9aa3ae", "#6a737e", "#d4dbe3");
mat("silver_ore", "Silver Ore", "#b9c7d4", "#8494a4", "#eef6ff");
mat("gold_ore", "Gold Ore", "#d8b04a", "#a37b20", "#ffe08a");
mat("aether_ore", "Aether Ore", "#8e6bd6", "#5c4296", "#c7a6ff", { desc: "It hums when you hold it." });
mat("sunsteel_ore", "Sunsteel Ore", "#d8a02e", "#a06a10", "#ffe25a");
mat("copper_bar", "Copper Bar", "#c08454", "#8a552e", "#eab47c");
mat("iron_bar", "Iron Bar", "#aeb6bf", "#7b848e", "#e2e8ef");
mat("silver_bar", "Silver Bar", "#d3e0eb", "#9caab8", "#ffffff");
mat("gold_bar", "Gold Bar", "#eac45c", "#b58a24", "#fff0a0");
mat("aether_bar", "Aether Bar", "#a487e6", "#6f52b0", "#d9c4ff");
mat("sunsteel_bar", "Sunsteel Bar", "#e8b444", "#b17c12", "#ffe98a");
mat("lens", "Glass Lens", "#b9e4ee", "#74b4c4", "#e8ffff");
mat("bone", "Bone", "#e6ddc5", "#b3a98f", "#fbf5e4");
mat("blight_shard", "Blight Shard", "#b45a9a", "#7a2f66", "#e090cc");
mat("soul_ember", "Soul Ember", "#ff8a3c", "#c24d14", "#ffd06a", { desc: "A small piece of a fire that will not die." });
mat("glow_mushroom", "Glow Mushroom", "#7fd4c8", "#3d8f8a", "#c8fff4");
mat("life_crystal", "Life Crystal", "#e4536b", "#a32a44", "#ff9db0", { kind: "permanent", hp: 20, stack: 99, desc: "Use it to raise your max health by 20." });
mat("mana_crystal", "Mana Crystal", "#6e8cff", "#3a51b0", "#b8c8ff", { kind: "permanent", mana: 20, stack: 99, desc: "Use it to raise your max mana by 20." });
mat("coin_pouch", "Coin Pouch", "#d8b04a", "#a37b20", "#ffe08a", { desc: "A little luck in a pouch." });
mat("cloth", "Cloth", "#b78460", "#855636", "#d9a880");
mat("slime_core", "Slime Core", "#68c89c", "#359a70", "#a8f2d0");
mat("ember_ore", "Ember Ore", "#b04a2a", "#6a2414", "#ff9a4a", { desc: "Still warm from the forge below." });
mat("ember_bar", "Ember Bar", "#e06a3a", "#8a2e14", "#ffb07a", { desc: "A bar of fire-forged metal." });
mat("root", "Elder Root", "#8a7440", "#5a4a2a", "#b8a060", { desc: "The old roots remember when the world was young." });

/* ammo */
item({ id: "arrow", name: "Wooden Arrow", kind: "ammo", ammoKind: "arrow", stack: 999, c1: "#c9a06a", c2: "#82623a", c3: "#f0d5a0", desc: "Ammo for bows." });
item({ id: "fire_arrow", name: "Flame Arrow", kind: "ammo", ammoKind: "arrow", stack: 999, dmg: 4, fire: true, c1: "#ff9a4a", c2: "#b04a16", c3: "#ffe08a", desc: "Burns on impact." });
item({ id: "bone_arrow", name: "Bone Arrow", kind: "ammo", ammoKind: "arrow", stack: 999, dmg: 6, c1: "#e6ddc5", c2: "#a89d80", c3: "#fff8e8" });

/* tools */
item({ id: "copper_pick", name: "Copper Pickaxe", kind: "pick", power: 34, use: 0.24, stack: 1, c1: "#c08454", c2: "#8a552e", c3: "#eab47c", desc: "Digs dirt, stone and copper." });
item({ id: "iron_pick", name: "Iron Pickaxe", kind: "pick", power: 52, use: 0.22, c1: "#aeb6bf", c2: "#7b848e", c3: "#e2e8ef", desc: "Cuts silver and gold ore." });
item({ id: "aether_pick", name: "Aether Pickaxe", kind: "pick", power: 76, use: 0.19, c1: "#a487e6", c2: "#6f52b0", c3: "#d9c4ff", desc: "Cuts aether and sunsteel." });
item({ id: "ember_pick", name: "Ember Pickaxe", kind: "pick", power: 100, use: 0.18, c1: "#e06a3a", c2: "#8a2e14", c3: "#ffb07a", desc: "Cuts ember ore and dawnstone." });
item({ id: "dawn_pick", name: "Dawn Pickaxe", kind: "pick", power: 130, use: 0.16, c1: "#ffe6a0", c2: "#b08a40", c3: "#fff8e0", desc: "The last pick you will need." });
item({ id: "copper_axe", name: "Copper Axe", kind: "axe", power: 36, use: 0.24, c1: "#c08454", c2: "#8a552e", c3: "#eab47c", desc: "Chops trees." });
item({ id: "iron_axe", name: "Iron Axe", kind: "axe", power: 58, use: 0.22, c1: "#aeb6bf", c2: "#7b848e", c3: "#e2e8ef" });
/* A hook that pulls you to stone. Right click to throw it, right click again to let go. */
item({ id: "trail_hook", name: "Trail Hook", kind: "hook", reach: 26, use: 0.35, stack: 1, rarity: 2, c1: "#b98b52", c2: "#7a5a2c", c3: "#e8c88a", desc: "Right click to throw the hook. It pulls you up to the rock." });
item({ id: "wood_hammer", name: "Wood Hammer", kind: "hammer", power: 30, use: 0.24, c1: "#9c7044", c2: "#654323", c3: "#c99c67", desc: "Removes walls." });

/* melee */
item({ id: "copper_shortsword", name: "Copper Shortsword", kind: "sword", dmg: 9, use: 0.28, reach: 2.1, knock: 2, c1: "#c08454", c2: "#8a552e", c3: "#eab47c" });
item({ id: "iron_broadsword", name: "Iron Broadsword", kind: "sword", dmg: 15, use: 0.34, reach: 2.6, knock: 3, c1: "#aeb6bf", c2: "#7b848e", c3: "#e2e8ef" });
item({ id: "silver_sabre", name: "Silver Sabre", kind: "sword", dmg: 20, use: 0.30, reach: 2.7, knock: 3, c1: "#d3e0eb", c2: "#9caab8", c3: "#ffffff" });
item({ id: "gold_greatblade", name: "Gold Greatblade", kind: "sword", dmg: 27, use: 0.40, reach: 3.0, knock: 4, c1: "#eac45c", c2: "#b58a24", c3: "#fff0a0" });
item({ id: "aether_edge", name: "Aether Edge", kind: "sword", dmg: 34, use: 0.31, reach: 2.9, knock: 4, glow: 1, c1: "#a487e6", c2: "#6f52b0", c3: "#e8d8ff" });
item({ id: "sunsteel_blade", name: "Sunsteel Claymore", kind: "sword", dmg: 44, use: 0.44, reach: 3.2, knock: 5, glow: 1, fire: true, c1: "#ffcf5a", c2: "#b17c12", c3: "#fff6c0" });
item({ id: "ember_sword", name: "Ember Greatsword", kind: "sword", dmg: 62, use: 0.42, reach: 3.4, knock: 6, glow: 1, fire: true, rarity: 3, c1: "#ff8a4a", c2: "#8a2e14", c3: "#ffd06a", desc: "Forged in the Ember Fortress. It never cools." });
item({ id: "dawn_sword", name: "Dawnblade", kind: "sword", dmg: 78, use: 0.36, reach: 3.6, knock: 8, glow: 1, fire: true, rarity: 4, c1: "#ffe6a0", c2: "#b08a40", c3: "#fff8e0", desc: "The first light, given an edge." });
item({ id: "gelcleaver", name: "Gelcleaver", kind: "sword", dmg: 21, use: 0.32, reach: 2.8, knock: 3, c1: "#65cba6", c2: "#2f8a70", c3: "#b6ffe4", desc: "It wobbles, but it cuts." });
item({ id: "gaze_staff", name: "Gaze Staff", kind: "staff", dmg: 22, use: 0.38, mana: 5, shot: "gaze", speed: 8.5, glow: 1, c1: "#8e7ad8", c2: "#4e3c8e", c3: "#d8c8ff" });
item({ id: "bonecoil_blade", name: "Bonecoil Blade", kind: "sword", dmg: 38, use: 0.36, reach: 3.1, knock: 4, c1: "#e6ddc5", c2: "#8e8266", c3: "#fff8e8", desc: "It remembers the worm that wore it." });
item({ id: "dawnbreaker", name: "Dawnbreaker", kind: "sword", dmg: 56, use: 0.34, reach: 3.4, knock: 6, glow: 1, fire: true, c1: "#ffe27a", c2: "#c98a18", c3: "#ffffff", desc: "The first warm light of a new morning." });

/* ranged */
item({ id: "wood_bow", name: "Thornwood Bow", kind: "bow", dmg: 11, use: 0.38, ammoKind: "arrow", speed: 13, knock: 2, c1: "#9c7044", c2: "#5e3d1f", c3: "#c99c67" });
item({ id: "bone_bow", name: "Bone Bow", kind: "bow", dmg: 19, use: 0.36, ammoKind: "arrow", speed: 14, knock: 3, c1: "#e6ddc5", c2: "#a89d80", c3: "#fff8e8" });
item({ id: "ashen_longbow", name: "Ashen Longbow", kind: "bow", dmg: 30, use: 0.42, ammoKind: "arrow", speed: 15, knock: 3, fire: true, c1: "#8e4a52", c2: "#5e2a32", c3: "#e08a78" });
item({ id: "ember_bow", name: "Ember Longbow", kind: "bow", dmg: 48, use: 0.44, ammoKind: "arrow", speed: 16, knock: 4, fire: true, rarity: 3, c1: "#ff8a4a", c2: "#8a2e14", c3: "#ffd06a" });

/* magic */
item({ id: "spark_wand", name: "Spark Wand", kind: "staff", dmg: 12, use: 0.34, mana: 4, shot: "spark", speed: 10, c1: "#8b5d34", c2: "#5e3d1f", c3: "#8fe7ff", glow: 1 });
item({ id: "frost_scepter", name: "Frost Scepter", kind: "staff", dmg: 18, use: 0.42, mana: 6, shot: "frost", speed: 9, slow: true, c1: "#b9e4ee", c2: "#5f9cb0", c3: "#e8ffff", glow: 1 });
item({ id: "ember_staff", name: "Ember Staff", kind: "staff", dmg: 26, use: 0.46, mana: 8, shot: "ember", speed: 8, fire: true, c1: "#ff9a4a", c2: "#a33a10", c3: "#ffe08a", glow: 1 });
item({ id: "soul_lantern", name: "Soul Lantern", kind: "staff", dmg: 24, use: 0.55, mana: 9, shot: "soul", speed: 6, homing: true, c1: "#8f7ad8", c2: "#4e3a96", c3: "#d8c8ff", glow: 1 });

/* thrown */
item({ id: "gel_grenade", name: "Gel Grenade", kind: "throw", dmg: 32, use: 0.6, stack: 99, shot: "grenade", speed: 7, blast: 2.7, c1: "#66cba6", c2: "#2f8a70", c3: "#b6ffe4", desc: "Throw, wait, boom. Breaks blocks." });
item({ id: "bomb", name: "Bomb", kind: "throw", dmg: 42, use: 0.55, stack: 99, shot: "bomb", speed: 7.5, blast: 3.2, c1: "#5a5f68", c2: "#31343a", c3: "#d8b04a", desc: "Breaks a hole in most blocks." });
item({ id: "thorn_chakram", name: "Thorn Chakram", kind: "throw", dmg: 17, use: 0.5, shot: "chakram", speed: 10, pierce: true, c1: "#8ab85a", c2: "#4c7a2e", c3: "#c8e894", desc: "Returns to your hand." });
item({ id: "star_shuriken", name: "Star Shuriken", kind: "throw", dmg: 14, use: 0.28, shot: "star", speed: 12, stack: 999, c1: "#ffe27a", c2: "#c99a20", c3: "#fffbe0" });

/* armour: three slots */
const armour = (id, name, slot, def, set, c1, c2, c3) =>
  item({ id, name, kind: "armor", slot, defense: def, set, c1, c2, c3 });
armour("cloth_hood", "Wanderer's Hood", "head", 1, "cloth", "#b78460", "#855636", "#d9a880");
armour("cloth_tunic", "Wanderer's Tunic", "chest", 2, "cloth", "#b78460", "#855636", "#d9a880");
armour("cloth_wraps", "Wanderer's Wraps", "legs", 1, "cloth", "#b78460", "#855636", "#d9a880");
armour("iron_helm", "Iron Helm", "head", 3, "iron", "#aeb6bf", "#7b848e", "#e2e8ef");
armour("iron_plate", "Iron Plate", "chest", 5, "iron", "#aeb6bf", "#7b848e", "#e2e8ef");
armour("iron_greaves", "Iron Greaves", "legs", 3, "iron", "#aeb6bf", "#7b848e", "#e2e8ef");
armour("silver_circlet", "Silver Circlet", "head", 4, "silver", "#d3e0eb", "#9caab8", "#ffffff");
armour("silver_robe", "Silver Robe", "chest", 6, "silver", "#d3e0eb", "#9caab8", "#ffffff");
armour("silver_steps", "Silver Steps", "legs", 4, "silver", "#d3e0eb", "#9caab8", "#ffffff");
armour("aether_hood", "Aether Hood", "head", 5, "aether", "#a487e6", "#6f52b0", "#d9c4ff");
armour("aether_robe", "Aether Robe", "chest", 8, "aether", "#a487e6", "#6f52b0", "#d9c4ff");
armour("aether_leggings", "Aether Leggings", "legs", 5, "aether", "#a487e6", "#6f52b0", "#d9c4ff");
armour("ashwalker_hood", "Ashwalker Hood", "head", 8, "ash", "#7a5a60", "#4c3438", "#a88288");
armour("ashwalker_plate", "Ashwalker Plate", "chest", 12, "ash", "#7a5a60", "#4c3438", "#a88288");
armour("ashwalker_greaves", "Ashwalker Greaves", "legs", 8, "ash", "#7a5a60", "#4c3438", "#a88288");
armour("ember_helm", "Ember Helm", "head", 10, "ember", "#ff8a4a", "#8a2e14", "#ffd06a");
armour("ember_plate", "Ember Plate", "chest", 16, "ember", "#ff8a4a", "#8a2e14", "#ffd06a");
armour("ember_greaves", "Ember Greaves", "legs", 11, "ember", "#ff8a4a", "#8a2e14", "#ffd06a");
armour("dawn_helm", "Dawn Helm", "head", 14, "dawn", "#ffe6a0", "#b08a40", "#fff8e0");
armour("dawn_plate", "Dawn Plate", "chest", 20, "dawn", "#ffe6a0", "#b08a40", "#fff8e0");
armour("dawn_greaves", "Dawn Greaves", "legs", 15, "dawn", "#ffe6a0", "#b08a40", "#fff8e0");

/* accessories */
item({ id: "swift_boots", name: "Wayfarer Boots", kind: "accessory", defense: 0, mods: { speed: 0.18 }, c1: "#b78460", c2: "#6a4328", c3: "#e8c8a0", desc: "You move 18% faster." });
item({ id: "cloud_charm", name: "Cloud Charm", kind: "accessory", defense: 0, mods: { doubleJump: true }, c1: "#d8ecf4", c2: "#8fb4c4", c3: "#ffffff", desc: "Jump again in mid-air." });
item({ id: "regen_band", name: "Verdant Band", kind: "accessory", defense: 1, mods: { regen: 1 }, c1: "#68b86a", c2: "#356b3a", c3: "#b6e8a8", desc: "Slowly closes your wounds." });
item({ id: "obsidian_skull", name: "Obsidian Skull", kind: "accessory", defense: 2, mods: { lava: true }, c1: "#4c4260", c2: "#2a2438", c3: "#8a7aa4", desc: "Lava no longer burns you badly." });
item({ id: "monarch_crown", name: "Monarch's Crown", kind: "accessory", defense: 2, mods: { regen: 1, maxHp: 20 }, c1: "#ffd06a", c2: "#b58a24", c3: "#fff6c0", desc: "Wobbles proudly. +20 max health, slow healing." });
item({ id: "hollow_lens", name: "Hollow Lens", kind: "accessory", defense: 1, mods: { glow: true, maxMana: 20 }, c1: "#a090e0", c2: "#584a94", c3: "#e0d4ff", desc: "See clearly in the dark. +20 max mana." });
item({ id: "bone_charm", name: "Bonecoil Charm", kind: "accessory", defense: 2, mods: { doubleJump: true, speed: 0.08 }, c1: "#e6ddc5", c2: "#8e8266", c3: "#fff8e8", desc: "A second jump, and a little more speed." });
item({ id: "warden_heart", name: "Warden's Heart", kind: "accessory", defense: 4, mods: { regen: 2, maxHp: 20 }, c1: "#ff8a3c", c2: "#a33a10", c3: "#ffd06a", desc: "Warm, steady and very hard to break." });
item({ id: "lucky_coin", name: "Lucky Coin", kind: "accessory", defense: 1, mods: { coins: 0.25 }, c1: "#eac45c", c2: "#b58a24", c3: "#fff0a0", desc: "Enemies drop 25% more coins." });
item({ id: "ember_charm", name: "Ember Charm", kind: "accessory", defense: 3, mods: { maxHp: 20, regen: 1 }, c1: "#ff8a4a", c2: "#8a2e14", c3: "#ffd06a", desc: "+20 max health. Your wounds close slowly." });
item({ id: "dawn_band", name: "Dawn Band", kind: "accessory", defense: 4, mods: { maxMana: 20, regen: 2 }, c1: "#ffe6a0", c2: "#b08a40", c3: "#fff8e0", desc: "+20 max mana. The light mends you faster." });

/* potions */
item({ id: "lesser_heal", name: "Weak Mending Draught", kind: "potion", heal: 45, use: 0.45, stack: 30, cooldown: 10, c1: "#e46a7a", c2: "#a3303e", c3: "#ffb0b8", desc: "Restores 45 health. 10s cooldown." });
item({ id: "heal", name: "Mending Draught", kind: "potion", heal: 100, use: 0.45, stack: 30, cooldown: 20, c1: "#e43a52", c2: "#8e1a2c", c3: "#ff8a9a", desc: "Restores 100 health. 20s cooldown." });
item({ id: "mana_tonic", name: "Mana Tonic", kind: "potion", mana: 60, use: 0.4, stack: 30, cooldown: 8, c1: "#6e8cff", c2: "#3a51b0", c3: "#c8d4ff", desc: "Restores 60 mana. 8s cooldown." });
item({ id: "swift_tonic", name: "Swift Tonic", kind: "potion", buff: "swift", buffTime: 45, use: 0.4, stack: 20, c1: "#e8d06a", c2: "#a08a20", c3: "#fff4a8", desc: "+30% speed for 45 seconds." });
item({ id: "iron_tonic", name: "Iron Tonic", kind: "potion", buff: "iron", buffTime: 60, use: 0.4, stack: 20, c1: "#9aa3ae", c2: "#5c636c", c3: "#d8e0e8", desc: "+8 defence for 60 seconds." });
item({ id: "night_tonic", name: "Owl Tonic", kind: "potion", buff: "night", buffTime: 90, use: 0.4, stack: 20, c1: "#8a7ac8", c2: "#4e3c8e", c3: "#d0c0ff", desc: "See far in the dark for 90 seconds." });
item({ id: "ember_tonic", name: "Ember Tonic", kind: "potion", heal: 80, buff: "iron", buffTime: 90, use: 0.4, stack: 20, cooldown: 16, c1: "#ff8a4a", c2: "#8a2e14", c3: "#ffd06a", desc: "Heals 80. +8 defence for 90 seconds." });
item({ id: "dawn_elixir", name: "Dawn Elixir", kind: "potion", heal: 180, use: 0.4, stack: 20, cooldown: 30, c1: "#ffe6a0", c2: "#b08a40", c3: "#fff8e0", desc: "Restores 180 health. 30s cooldown." });

/* boss summons and relics */
item({ id: "gel_crown", name: "Gel Crown", kind: "summon", boss: "gloop", where: "night", stack: 9, c1: "#68c89c", c2: "#2f8a70", c3: "#e0ffe8", desc: "Use at night under open sky. Calls the Gloop Monarch." });
item({ id: "sightless_lens", name: "Sightless Lens", kind: "summon", boss: "gaze", where: "night", stack: 9, c1: "#a090e0", c2: "#584a94", c3: "#e0d4ff", desc: "Use at night. Calls the Hollow Gaze." });
item({ id: "worm_bait", name: "Worm Bait", kind: "summon", boss: "coil", where: "ash", stack: 9, c1: "#b45a9a", c2: "#7a2f66", c3: "#e090cc", desc: "Use in the Ashlands. Calls Bonecoil from below." });
item({ id: "ashen_sigil", name: "Ashen Sigil", kind: "summon", boss: "warden", where: "under", stack: 9, c1: "#ff8a3c", c2: "#a33a10", c3: "#ffd06a", desc: "Use deep in the Underworld. Calls the Ashen Warden." });
item({ id: "gloop_core", name: "Gloop Core", kind: "quest", c1: "#68c89c", c2: "#2f8a70", c3: "#b6ffe4", desc: "It beats like a slow heart." });
item({ id: "hollow_eye", name: "Hollow Eye", kind: "quest", c1: "#a090e0", c2: "#584a94", c3: "#e0d4ff", desc: "It looks at you even when it is closed." });
item({ id: "bone_marker", name: "Bone Marker", kind: "quest", c1: "#e6ddc5", c2: "#8e8266", c3: "#fff8e8", desc: "A sign that the old road is open." });
item({ id: "ember_crown", name: "Ember Crown", kind: "summon", boss: "emberking", where: "ember", stack: 9, c1: "#ff8a3c", c2: "#7a2a12", c3: "#ffd06a", desc: "Use at the Ember Altar in the fortress below the camp." });
item({ id: "dawn_sigil", name: "Dawn Sigil", kind: "summon", boss: "firstroot", where: "dawn", stack: 9, c1: "#ffe6a0", c2: "#b08a40", c3: "#fff8e0", desc: "Use at the Dawn Altar in the lowest room of the Archive." });
item({ id: "ember_core", name: "Ember Core", kind: "quest", rarity: 3, c1: "#ff6a2a", c2: "#7a1e10", c3: "#ffd06a", desc: "The heart of the Ember King. It still beats." });
item({ id: "dawn_seed", name: "Dawn Seed", kind: "quest", rarity: 4, c1: "#ffe6a0", c2: "#b08a40", c3: "#fff8e0", desc: "One warm seed. One new morning." });

/* ---------------- recipes ---------------- */
/* at: null = anywhere, "workbench", "furnace", "anvil" (workbench also counts) */
const R = (out, n, need, at = null) => ({ out, n, need, at });
export const RECIPES = [
  R("workbench", 1, { wood: 10 }),
  R("torch", 3, { wood: 1, gel: 1 }),
  R("table", 1, { wood: 8 }),
  R("chair", 1, { wood: 4 }),
  R("door", 1, { wood: 6 }),
  R("platform", 2, { wood: 1 }),
  R("chest", 1, { wood: 8, iron_bar: 2 }),
  R("plank", 1, { wood: 1 }),
  R("plank_wall", 4, { wood: 1 }),
  R("arrow", 8, { wood: 1, stone: 1 }),
  R("fire_arrow", 8, { arrow: 6, gel: 1 }),
  R("bomb", 1, { gel: 2, stone: 2 }),
  R("cloth", 1, { silk: 2 }),
  R("bed", 1, { wood: 10, cloth: 4 }),
  R("lantern", 1, { wood: 2, gel: 2, copper_bar: 1 }),
  R("furnace", 1, { stone: 20, wood: 4, torch: 1 }),
  R("stone_wall", 4, { stone: 1 }),
  R("brick", 1, { stone: 2 }, "furnace"),
  R("glass", 1, { sand: 2 }, "furnace"),
  R("copper_bar", 1, { copper_ore: 3 }, "furnace"),
  R("iron_bar", 1, { iron_ore: 3 }, "furnace"),
  R("silver_bar", 1, { silver_ore: 3 }, "furnace"),
  R("gold_bar", 1, { gold_ore: 3 }, "furnace"),
  R("aether_bar", 1, { aether_ore: 3 }, "furnace"),
  R("sunsteel_bar", 1, { sunsteel_ore: 3 }, "furnace"),
  R("brick_wall", 4, { brick: 1 }),
  R("anvil", 1, { iron_bar: 5, stone: 10 }, "workbench"),
  R("copper_pick", 1, { copper_bar: 8, wood: 3 }, "workbench"),
  R("copper_axe", 1, { copper_bar: 6, wood: 3 }, "workbench"),
  R("wood_hammer", 1, { wood: 6, stone: 3 }),
  R("copper_shortsword", 1, { copper_bar: 6, wood: 2 }, "workbench"),
  R("wood_bow", 1, { wood: 12, fiber: 3 }, "workbench"),
  R("cloth_hood", 1, { cloth: 3, fiber: 2 }, "workbench"),
  R("cloth_tunic", 1, { cloth: 5, fiber: 2 }, "workbench"),
  R("cloth_wraps", 1, { cloth: 4, fiber: 2 }, "workbench"),
  R("lesser_heal", 1, { glow_mushroom: 2, gel: 1 }, "workbench"),
  R("heal", 1, { glow_mushroom: 4, gel: 2, lesser_heal: 1 }, "workbench"),
  R("mana_tonic", 1, { glow_mushroom: 2, gel: 1 }, "workbench"),
  R("swift_tonic", 1, { glow_mushroom: 2, fiber: 4 }, "workbench"),
  R("iron_pick", 1, { iron_bar: 8, wood: 3 }, "anvil"),
  R("iron_axe", 1, { iron_bar: 7, wood: 3 }, "anvil"),
  R("trail_hook", 1, { iron_bar: 6, fiber: 12, silk: 4 }, "anvil"),
  R("iron_broadsword", 1, { iron_bar: 8, wood: 2 }, "anvil"),
  R("iron_helm", 1, { iron_bar: 5 }, "anvil"),
  R("iron_plate", 1, { iron_bar: 9 }, "anvil"),
  R("iron_greaves", 1, { iron_bar: 7 }, "anvil"),
  R("silver_sabre", 1, { silver_bar: 8, wood: 2 }, "anvil"),
  R("silver_circlet", 1, { silver_bar: 5 }, "anvil"),
  R("silver_robe", 1, { silver_bar: 9 }, "anvil"),
  R("silver_steps", 1, { silver_bar: 7 }, "anvil"),
  R("gold_greatblade", 1, { gold_bar: 10, wood: 2 }, "anvil"),
  R("spark_wand", 1, { wood: 8, lens: 2, copper_bar: 4 }, "anvil"),
  R("frost_scepter", 1, { silver_bar: 8, lens: 3 }, "anvil"),
  R("bone_bow", 1, { bone: 12, wood: 5 }, "workbench"),
  R("bone_arrow", 8, { arrow: 6, bone: 1 }),
  R("thorn_chakram", 1, { wood: 6, fiber: 6, gel: 3 }, "workbench"),
  R("star_shuriken", 8, { gold_bar: 1, stone: 4 }, "anvil"),
  R("gel_grenade", 3, { gel: 6, wood: 2 }, "workbench"),
  R("iron_tonic", 1, { iron_bar: 1, glow_mushroom: 2 }, "workbench"),
  R("night_tonic", 1, { lens: 1, glow_mushroom: 1 }, "workbench"),
  R("obsidian_skull", 1, { obsidian: 20, bone: 4 }, "anvil"),
  R("swift_boots", 1, { cloth: 4, iron_bar: 2 }, "anvil"),
  R("regen_band", 1, { cloth: 3, glow_mushroom: 4, silver_bar: 1 }, "anvil"),
  R("aether_edge", 1, { aether_bar: 8, gold_bar: 2 }, "anvil"),
  R("aether_hood", 1, { aether_bar: 5, cloth: 2 }, "anvil"),
  R("aether_robe", 1, { aether_bar: 9, cloth: 2 }, "anvil"),
  R("aether_leggings", 1, { aether_bar: 7, cloth: 2 }, "anvil"),
  R("aether_pick", 1, { aether_bar: 10, gold_bar: 3 }, "anvil"),
  R("ember_staff", 1, { hellstone: 8, soul_ember: 5 }, "anvil"),
  R("ashen_longbow", 1, { hellstone: 6, soul_ember: 3, bone: 6 }, "anvil"),
  R("sunsteel_blade", 1, { sunsteel_bar: 12, soul_ember: 4 }, "anvil"),
  R("ashwalker_hood", 1, { sunsteel_bar: 4, ashstone: 6 }, "anvil"),
  R("ashwalker_plate", 1, { sunsteel_bar: 8, ashstone: 10 }, "anvil"),
  R("ashwalker_greaves", 1, { sunsteel_bar: 6, ashstone: 8 }, "anvil"),
  R("gel_crown", 1, { gel: 15, wood: 5 }, "workbench"),
  R("sightless_lens", 1, { lens: 3, iron_bar: 2 }, "anvil"),
  R("worm_bait", 1, { bone: 8, blight_shard: 3 }, "workbench"),
  R("ashen_sigil", 1, { soul_ember: 8, hellstone: 6, ash: 10 }, "workbench"),
  R("ember_bar", 1, { ember_ore: 3 }, "furnace"),
  R("ember_brick", 1, { ember_bar: 1, stone: 2 }, "furnace"),
  R("ember_pick", 1, { ember_bar: 10, hellstone: 6 }, "anvil"),
  R("ember_sword", 1, { ember_bar: 12, soul_ember: 6 }, "anvil"),
  R("ember_bow", 1, { ember_bar: 8, bone: 8 }, "anvil"),
  R("ember_helm", 1, { ember_bar: 6 }, "anvil"),
  R("ember_plate", 1, { ember_bar: 10 }, "anvil"),
  R("ember_greaves", 1, { ember_bar: 8 }, "anvil"),
  R("ember_charm", 1, { ember_bar: 4, soul_ember: 2 }, "anvil"),
  R("ember_crown", 1, { ember_bar: 4, soul_ember: 6, ash: 10 }, "anvil"),
  R("dawn_pick", 1, { ember_bar: 10, dawnstone: 8 }, "anvil"),
  R("dawn_sword", 1, { dawnstone: 10, ember_bar: 8 }, "anvil"),
  R("dawn_helm", 1, { dawnstone: 6, ember_bar: 4 }, "anvil"),
  R("dawn_plate", 1, { dawnstone: 10, ember_bar: 6 }, "anvil"),
  R("dawn_greaves", 1, { dawnstone: 8, ember_bar: 5 }, "anvil"),
  R("dawn_band", 1, { dawnstone: 6, ember_bar: 4 }, "anvil"),
  R("dawn_sigil", 1, { dawnstone: 6, ember_core: 1, soul_ember: 6 }, "anvil"),
  R("dawn_elixir", 1, { glow_mushroom: 5, gel: 3, ember_bar: 1 }, "workbench"),
  R("ember_tonic", 1, { ember_ore: 1, glow_mushroom: 2 }, "workbench"),
];
export function recipesFor(stations) {
  return RECIPES.filter((r) => !r.at || stations.includes(r.at) || (r.at === "workbench" && stations.includes("anvil")));
}

/* ---------------- enemies ---------------- */
/* spawn.where: surface | under | ash | glade | dungeon | hell; night: true means only at night */
const en = (o) => ({
  w: 24, h: 22, hp: 30, dmg: 8, defense: 0, speed: 40, ai: "walker",
  coins: [1, 4], drops: [], night: false, where: "surface", ...o,
});
export const ENEMIES = {
  slime: en({
    name: "Moss Slime", ai: "slime", hp: 24, dmg: 6, w: 22, h: 16, speed: 36,
    c1: "#59b97a", c2: "#2f7a46", c3: "#a8e8b8", drops: [{ id: "gel", min: 1, max: 2, chance: 0.9 }],
  }),
  blueslime: en({
    name: "Bog Slime", ai: "slime", hp: 38, dmg: 9, w: 26, h: 18, speed: 38, where: "under",
    c1: "#5a90c8", c2: "#2e5480", c3: "#a8d0f0", drops: [{ id: "gel", min: 1, max: 3, chance: 0.9 }],
    coins: [3, 7],
  }),
  ashslime: en({
    name: "Cinder Blob", ai: "slime", hp: 52, dmg: 12, w: 26, h: 18, speed: 42, where: "ash",
    c1: "#b45a6a", c2: "#6a2e3a", c3: "#e8a0a8", drops: [{ id: "ash", min: 1, max: 3, chance: 0.8 }, { id: "blight_shard", min: 1, max: 1, chance: 0.22 }],
    coins: [5, 12],
  }),
  zombie: en({
    name: "Hollow Walker", ai: "walker", hp: 42, dmg: 12, w: 20, h: 32, speed: 34, night: true,
    c1: "#7f8f6a", c2: "#4a563a", c3: "#b0c098", drops: [{ id: "cloth", min: 1, max: 2, chance: 0.35 }],
    coins: [4, 9],
  }),
  bat: en({
    name: "Cave Bat", ai: "flyer", hp: 22, dmg: 8, w: 20, h: 14, speed: 70, where: "under",
    c1: "#6a5a7a", c2: "#3a2e48", c3: "#a890c0", drops: [{ id: "lens", min: 1, max: 1, chance: 0.3 }],
    coins: [2, 6],
  }),
  gloom_bat: en({
    name: "Gloom Bat", ai: "flyer", hp: 30, dmg: 11, w: 22, h: 16, speed: 82, night: true, where: "surface",
    c1: "#5a4a7a", c2: "#2a1e48", c3: "#9a80c8", drops: [{ id: "lens", min: 1, max: 2, chance: 0.5 }],
    coins: [4, 9],
  }),
  skeleton: en({
    name: "Bone Wanderer", ai: "walker", hp: 56, dmg: 15, w: 20, h: 34, speed: 36, where: "under",
    c1: "#d8ceb4", c2: "#9a8e72", c3: "#f4ecd8", drops: [{ id: "bone", min: 1, max: 3, chance: 0.9 }],
    coins: [7, 14],
  }),
  archer: en({
    name: "Archive Archer", ai: "shooter", hp: 62, dmg: 13, w: 20, h: 34, speed: 26, where: "dungeon",
    c1: "#c8bea4", c2: "#8a7e62", c3: "#eee4cc", drops: [{ id: "bone", min: 2, max: 4, chance: 1 }, { id: "arrow", min: 4, max: 10, chance: 0.6 }],
    coins: [10, 20],
  }),
  thornling: en({
    name: "Thornling", ai: "charger", hp: 48, dmg: 14, w: 26, h: 30, speed: 30, where: "glade",
    c1: "#5a9a4a", c2: "#2f6028", c3: "#a8d884", drops: [{ id: "fiber", min: 2, max: 4, chance: 0.9 }, { id: "gel", min: 1, max: 2, chance: 0.5 }],
    coins: [6, 12],
  }),
  wasp: en({
    name: "Glade Wasp", ai: "flyer", hp: 34, dmg: 12, w: 20, h: 14, speed: 95, where: "glade",
    c1: "#d8b84a", c2: "#7a5a12", c3: "#fff09a", drops: [{ id: "fiber", min: 1, max: 2, chance: 0.5 }],
    coins: [4, 10],
  }),
  crawler: en({
    name: "Blight Crawler", ai: "charger", hp: 64, dmg: 16, w: 30, h: 20, speed: 52, where: "ash",
    c1: "#8a4a7a", c2: "#4e2444", c3: "#c88ab8", drops: [{ id: "blight_shard", min: 1, max: 2, chance: 0.55 }, { id: "ash", min: 1, max: 2, chance: 0.7 }],
    coins: [8, 16],
  }),
  wraith: en({
    name: "Ash Wraith", ai: "flyer", hp: 70, dmg: 18, w: 24, h: 30, speed: 58, where: "ash", night: true,
    c1: "#7a6a8a", c2: "#3e3448", c3: "#b8a8c8", drops: [{ id: "soul_ember", min: 1, max: 1, chance: 0.25 }],
    coins: [10, 22],
  }),
  imp: en({
    name: "Cinder Imp", ai: "shooter", hp: 78, dmg: 18, w: 22, h: 30, speed: 34, where: "hell",
    c1: "#c25a32", c2: "#7a2a12", c3: "#ff9a5a", drops: [{ id: "soul_ember", min: 1, max: 2, chance: 0.5 }],
    coins: [12, 24],
  }),
  serpent: en({
    name: "Bone Serpent", ai: "worm", hp: 95, dmg: 22, w: 26, h: 26, speed: 62, where: "hell",
    c1: "#d8b49a", c2: "#8a5a44", c3: "#f4dcc8", drops: [{ id: "bone", min: 2, max: 4, chance: 1 }, { id: "soul_ember", min: 1, max: 2, chance: 0.4 }],
    coins: [14, 28],
  }),
  eye: en({
    name: "Wandering Eye", ai: "flyer", hp: 36, dmg: 13, w: 24, h: 24, speed: 62, night: true, where: "surface",
    c1: "#d8d0e8", c2: "#8a7aa8", c3: "#ffffff", drops: [{ id: "lens", min: 1, max: 2, chance: 0.7 }],
    coins: [6, 14],
  }),
  magma_slime: en({
    name: "Magma Blob", ai: "slime", hp: 90, dmg: 22, w: 30, h: 20, speed: 42, where: "hell",
    c1: "#c25a32", c2: "#7a2a12", c3: "#ff9a5a", drops: [{ id: "ember_ore", min: 1, max: 2, chance: 0.8 }],
    coins: [14, 28],
  }),
  cinder_bat: en({
    name: "Cinder Bat", ai: "flyer", hp: 70, dmg: 18, w: 22, h: 16, speed: 88, where: "hell",
    c1: "#c86a4a", c2: "#6a2a18", c3: "#ffb07a", drops: [{ id: "ember_ore", min: 1, max: 1, chance: 0.35 }, { id: "soul_ember", min: 1, max: 1, chance: 0.3 }],
    coins: [12, 24],
  }),
  rootling: en({
    name: "Rootling", ai: "charger", hp: 120, dmg: 24, w: 30, h: 30, speed: 40, where: "dungeon",
    c1: "#6a5a2a", c2: "#3e3418", c3: "#a89050", drops: [{ id: "root", min: 1, max: 2, chance: 0.8 }],
    coins: [16, 30],
  }),
};
export const ENEMY_LIST = Object.entries(ENEMIES);

/* ---------------- bosses ---------------- */
export const BOSSES = {
  gloop: {
    id: "gloop", name: "The Gloop Monarch", hp: 900, dmg: 18, defense: 2, w: 56, h: 44,
    colors: ["#63c98e", "#2f8a5a", "#c8ffe0"], where: "night",
    drops: ["gloop_core", "gelcleaver", "monarch_crown", "gel"],
    lines: ["The woods go quiet.", "A crown of jelly rises from the moss."],
  },
  gaze: {
    id: "gaze", name: "The Hollow Gaze", hp: 1500, dmg: 22, defense: 4, w: 64, h: 64,
    colors: ["#a090e0", "#584a94", "#f0e8ff"], where: "night",
    drops: ["hollow_eye", "gaze_staff", "hollow_lens", "lens"],
    lines: ["The night blinks.", "Something old is looking at you."],
  },
  coil: {
    id: "coil", name: "Bonecoil", hp: 2400, dmg: 28, defense: 6, w: 76, h: 62,
    colors: ["#e6ddc5", "#8e8266", "#fff8e8"], where: "ash",
    drops: ["bone_marker", "bonecoil_blade", "bone_charm", "bone"],
    lines: ["The ash begins to move.", "Bonecoil wakes beneath the wastes."],
  },
  warden: {
    id: "warden", name: "The Ashen Warden", hp: 3800, dmg: 34, defense: 10, w: 72, h: 92,
    colors: ["#ff8a3c", "#7a2a12", "#ffd06a"], where: "under",
    drops: ["dawnbreaker", "warden_heart", "sunsteel_bar"],
    lines: ["The Underworld holds its breath.", "The Ashen Warden has kept this gate for a thousand years."],
  },
  emberking: {
    id: "emberking", name: "The Ember King", hp: 6200, dmg: 42, defense: 14, w: 84, h: 96,
    colors: ["#ff6a2a", "#7a1e10", "#ffd06a"], where: "ember",
    drops: ["ember_core", "ember_sword", "ember_helm", "ember_bar"],
    lines: ["The forge below the world roars.", "The Ember King rises from his throne of slag."],
  },
  firstroot: {
    id: "firstroot", name: "The First Root", hp: 9000, dmg: 50, defense: 18, w: 96, h: 110,
    colors: ["#c8a04a", "#4a3a1a", "#fff0b0"], where: "dawn",
    drops: ["dawn_seed", "dawn_sword", "dawn_plate", "dawnstone"],
    lines: ["The old roots remember a world before the fire.", "The First Root wakes under the Archive."],
  },
};
export const BOSS_LIST = Object.entries(BOSSES);

/* ---------------- NPCs ---------------- */
export const NPCS = {
  wren: {
    id: "wren", name: "Wren the Wayfarer", role: "Guide",
    colors: ["#c8a878", "#7a4a2a", "#6a8a4a"], always: true,
    lines: [
      "You are awake. Good. The old road is not kind to sleepers.",
      "Terrafall has been going grey. The Warden in the deep keeps the dawn locked away.",
      "Start small. Cut wood, find gel, build a bench. Then make noise. Something will answer.",
    ],
    hint: "Press E next to me. Q drops an item. C opens crafting.",
  },
  moss: {
    id: "moss", name: "Moss the Merchant", role: "Trader",
    colors: ["#8a6a4a", "#4a2e1a", "#6a9a5a"], arrive: (p) => p.flags.talkedWren || p.coins >= 30,
    shop: [
      { id: "torch", price: 3 }, { id: "lesser_heal", price: 24 }, { id: "glow_mushroom", price: 7 },
      { id: "arrow", price: 1, n: 5 }, { id: "wood", price: 2 }, { id: "bomb", price: 12 },
      { id: "swift_boots", price: 220 },
    ],
    lines: [
      "Dry goods! Wet goods! Goods I have not named yet!",
      "You look like someone who digs. I like diggers. They find things.",
      "No refunds after a boss steps on the wares.",
    ],
    hint: "Torches keep the dark off. Potions keep you on your feet.",
  },
  lily: {
    id: "lily", name: "Lily the Mender", role: "Healer",
    colors: ["#d8b0a0", "#8a3a4a", "#e8e0c8"], arrive: (p) => p.flags.gloopKilled,
    heal: 25,
    shop: [{ id: "heal", price: 45 }, { id: "mana_tonic", price: 25 }, { id: "iron_tonic", price: 60 }, { id: "night_tonic", price: 50 }],
    lines: [
      "Sit. Breathe. The world can wait one minute.",
      "I stitch people and I stitch cloth. People complain more.",
      "The Gloop Monarch's crown is heavy. Do not wear it on a bad neck day.",
    ],
    hint: "My hands mend for 25 coins.",
  },
  bram: {
    id: "bram", name: "Bram the Smith", role: "Smith",
    colors: ["#9a6a4a", "#3a2a20", "#c88a4a"], arrive: (p) => p.flags.ironBar || p.flags.gloopKilled,
    shop: [{ id: "anvil", price: 60 }, { id: "iron_bar", price: 35 }, { id: "iron_pick", price: 180 }, { id: "silver_sabre", price: 240 }, { id: "obsidian", price: 8 }],
    lines: [
      "Iron is honest. It bends before it lies.",
      "Bring me three ore, I give you a bar. Bring me a bar, I give you a blade.",
      "The deep road is lined with hellstone. Wear something better than a tunic.",
    ],
    hint: "A furnace smelts. An anvil forges. A workbench is for the small things.",
  },
  pip: {
    id: "pip", name: "Pip the Tinker", role: "Tinker",
    colors: ["#9a8a6a", "#3a4a3a", "#c8b84a"], arrive: (p) => p.flags.gazeKilled,
    shop: [{ id: "bomb", price: 9 }, { id: "star_shuriken", price: 4, n: 5 }, { id: "lens", price: 14 }, { id: "cloud_charm", price: 300 }, { id: "aether_pick", price: 900 }],
    lines: [
      "I made a lens that looks back. It was a mistake. It is also for sale.",
      "The Archive under the ash has doors that open inward. Bring bones. Do not ask.",
      "If it explodes before you throw it, that is a feature of the earlier model.",
    ],
    hint: "Cloud Charm lets you jump twice. Very useful over lava.",
  },
  cinder: {
    id: "cinder", name: "Cinder the Forge-Spirit", role: "Forge",
    colors: ["#d88a5a", "#5a2e1e", "#ffb06a"], arrive: (p) => p.flags.wardenKilled,
    shop: [
      { id: "ember_bar", price: 60 }, { id: "ember_pick", price: 900 },
      { id: "ember_brick", price: 8 }, { id: "ember_tonic", price: 40 }, { id: "dawn_elixir", price: 90 },
    ],
    lines: [
      "The Warden is gone, but the forge below still burns. I can hear it from here.",
      "Dig straight down from camp. The Ember Fortress was built under the old road.",
      "When the Ember King falls, bring his core to the Dawn Altar in the deepest Archive room.",
    ],
    hint: "The Ember Altar waits in the fortress below the camp.",
  },
};
export const NPC_LIST = Object.values(NPCS);

/* ---------------- story quests ---------------- */
export function countItem(p, id) {
  if (id === "coins") return p.coins;
  let n = 0;
  for (const s of p.inv) if (s && s.id === id) n += s.n;
  return n;
}
const step = (text, done) => ({ text, done });
export const QUESTS = [
  {
    id: "wake", chapter: "Chapter I", title: "A Voice at the Camp",
    hint: "Wren waits by the campfire, just right of the cabin door.",
    steps: [
      step("Talk to Wren at camp (press E).", (p) => p.flags.talkedWren),
    ],
  },
  {
    id: "gloop", chapter: "Chapter I", title: "The Gloop in the Woods",
    hint: "Slimes drop gel. Cut trees for wood. Craft at a workbench. Use the Gel Crown at night, outside.",
    steps: [
      step("Gather 12 gel.", (p) => countItem(p, "gel") >= 12 || p.flags.craftedCrown || p.flags.gloopKilled),
      step("Gather 20 wood.", (p) => countItem(p, "wood") >= 20 || p.flags.craftedWorkbench || p.flags.craftedCrown || p.flags.gloopKilled),
      step("Craft a workbench with C.", (p) => p.flags.craftedWorkbench),
      step("Craft a Gel Crown (15 gel, 5 wood).", (p) => countItem(p, "gel_crown") > 0 || p.flags.craftedCrown),
      step("Use the Gel Crown at night under open sky.", (p) => p.flags.gloopKilled),
    ],
  },
  {
    id: "gaze", chapter: "Chapter II", title: "A Lens for the Dark",
    hint: "Ore hides in stone. Smelt it in a furnace, forge at an anvil. Use the Sightless Lens at night.",
    steps: [
      step("Gather 9 iron ore.", (p) => countItem(p, "iron_ore") >= 9 || p.flags.ironBar),
      step("Smelt 5 iron bars at a furnace.", (p) => countItem(p, "iron_bar") >= 5 || p.flags.ironBar),
      step("Craft an anvil.", (p) => countItem(p, "anvil") > 0 || p.flags.hasAnvil),
      step("Craft and hold an Iron Broadsword.", (p) => countItem(p, "iron_broadsword") > 0 || p.flags.craftedIronSword),
      step("Craft a Sightless Lens (3 lens, 2 iron bars).", (p) => countItem(p, "sightless_lens") > 0 || p.flags.craftedLens),
      step("Use the Sightless Lens at night, outside.", (p) => p.flags.gazeKilled),
    ],
  },
  {
    id: "coil", chapter: "Chapter III", title: "Bones Beneath the Ash",
    hint: "The Sunken Archive is far east, below the hills. Bone Wanderers drop bones. Ash crawlers drop blight shards.",
    steps: [
      step("Open a chest in the Sunken Archive.", (p) => p.flags.archiveChest),
      step("Collect 8 bones.", (p) => countItem(p, "bone") >= 8 || p.flags.craftedBait || p.flags.coilKilled),
      step("Craft Worm Bait (8 bone, 3 blight shard).", (p) => countItem(p, "worm_bait") > 0 || p.flags.craftedBait),
      step("Use the Worm Bait in the Ashlands.", (p) => p.flags.coilKilled),
    ],
  },
  {
    id: "warden", chapter: "Chapter IV", title: "The Deep Road",
    hint: "Dig to the fire at the bottom of the world. Hellstone is hot. Soul Embers drop from imps and serpents.",
    steps: [
      step("Reach the Underworld.", (p) => p.flags.reachedUnder),
      step("Mine 10 hellstone.", (p) => countItem(p, "hellstone") >= 10 || p.flags.hellstoneMined),
      step("Craft an Ashen Sigil (8 soul ember, 6 hellstone, 10 ash).", (p) => countItem(p, "ashen_sigil") > 0 || p.flags.craftedSigil),
      step("Use the Ashen Sigil in the Underworld.", (p) => p.flags.wardenKilled),
    ],
  },
  {
    id: "emberking", chapter: "Chapter V", title: "The Ember Crown",
    hint: "Cinder arrived at camp. The Ember Fortress is deep below the camp, in the Underworld.",
    steps: [
      step("Talk to Cinder at camp.", (p) => p.flags.talkedCinder),
      step("Find the Ember Fortress below the camp.", (p) => p.flags.foundFortress),
      step("Mine 12 Ember Ore.", (p) => countItem(p, "ember_ore") >= 12 || p.flags.emberkingKilled),
      step("Craft an Ember Crown at an anvil.", (p) => countItem(p, "ember_crown") > 0 || p.flags.craftedEmberCrown),
      step("Use the Ember Crown at the Ember Altar.", (p) => p.flags.emberkingKilled),
    ],
  },
  {
    id: "firstroot", chapter: "Chapter VI", title: "The First Root",
    hint: "The Dawn Altar is in the lowest room of the Sunken Archive, far east.",
    steps: [
      step("Take the Ember Core from the Ember King.", (p) => p.flags.emberkingKilled),
      step("Find the Dawn Altar in the Sunken Archive.", (p) => p.flags.foundShrine),
      step("Craft a Dawn Sigil at an anvil.", (p) => countItem(p, "dawn_sigil") > 0 || p.flags.craftedDawnSigil),
      step("Use the Dawn Sigil at the Dawn Altar.", (p) => p.flags.firstrootKilled),
    ],
  },
];
export function questIndex(p) {
  for (let i = 0; i < QUESTS.length; i++) {
    const q = QUESTS[i];
    if (!q.steps.every((s) => s.done(p))) return i;
  }
  return QUESTS.length;
}
export function questStep(p) {
  const i = questIndex(p);
  if (i >= QUESTS.length) return null;
  const q = QUESTS[i];
  const si = q.steps.findIndex((s) => !s.done(p));
  return { quest: q, index: i, step: q.steps[si], stepIndex: si };
}

/* ---------------- travel tips ---------------- */
export const LOADING_TIPS = [
  "Torches keep the dark off. The dark does not like torches.",
  "A door needs a roof, a table and a chair to make a home. NPCs like homes.",
  "Right-click or E opens doors and chests.",
  "Press S on a wooden platform to drop through it.",
  "Bows use arrows from your bag. Magic uses mana.",
  "Lava is hot. Obsidian Skulls are not.",
  "Life Crystals raise your max health. They grow in caves.",
  "A bed sets your home point. Use it before a boss.",
  "Bosses drop keys to the next part of the story.",
  "Hold left click to keep mining. Your pickaxe does the work.",
];

/* chest loot by depth */
export const LOOT = {
  surface: [
    [{ id: "torch", n: 5 }, { id: "lesser_heal", n: 2 }],
    [{ id: "wood", n: 20 }, { id: "arrow", n: 25 }],
    [{ id: "copper_bar", n: 4 }, { id: "cloth", n: 2 }],
    [{ id: "swift_boots", n: 1 }],
  ],
  underground: [
    [{ id: "iron_bar", n: 4 }, { id: "lesser_heal", n: 3 }],
    [{ id: "silver_bar", n: 3 }, { id: "torch", n: 10 }],
    [{ id: "lens", n: 3 }, { id: "bomb", n: 3 }],
    [{ id: "regen_band", n: 1 }],
    [{ id: "gold_bar", n: 2 }, { id: "night_tonic", n: 1 }],
  ],
  dungeon: [
    [{ id: "bone", n: 8 }, { id: "heal", n: 2 }, { id: "silver_bar", n: 3 }],
    [{ id: "gold_bar", n: 4 }, { id: "star_shuriken", n: 10 }],
    [{ id: "obsidian_skull", n: 1 }],
    [{ id: "mana_crystal", n: 1 }, { id: "lens", n: 4 }],
  ],
  hell: [
    [{ id: "hellstone", n: 8 }, { id: "soul_ember", n: 3 }],
    [{ id: "sunsteel_bar", n: 4 }, { id: "heal", n: 3 }],
    [{ id: "ashwalker_plate", n: 1 }],
  ],
};
