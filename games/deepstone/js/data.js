/* Deepstone — tiles, items, recipes and loot.
   All names and numbers are original to this game. */

export const TS = 16;                 // tile size in pixels
export const WORLD_W = 900;           // tiles
export const WORLD_H = 320;
export const DAY_LEN = 480;           // seconds for one full day
export const SAVE_KEY = "deepstone.save.v1";

export const T = {
  AIR: 0, DIRT: 1, GRASS: 2, STONE: 3, DEEP: 4, SAND: 5, SANDSTONE: 6, SNOW: 7, ICE: 8,
  WOOD: 9, LEAVES: 10, PLANKS: 11, BRICK: 12, GLASS: 13, TORCH: 14, BENCH: 15,
  FURNACE: 16, ANVIL: 17, CHEST: 18, LADDER: 19, COPPER: 20, IRON: 21, GOLD: 22,
  CRYSTAL: 23, BEDROCK: 24, LAVA: 25, SEAL: 26, TUFT: 27, MUSHROOM: 28, WATER: 29,
  STALACTITE: 30, GLOWSHROOM: 31, VINE: 32, CAMPFIRE: 33, FLOWER: 34
};

/* solid    blocks the player
   hard     base seconds to mine with a tier-matched tool
   tier     lowest pick tier that can break it
   tool     "pick", "axe" or null
   drop     item id, or null
   light    light radius in tiles (0 = no light)
   station  crafting station type
   map      minimap colour                                                   */
export const TILES = [];
TILES[T.AIR] = { name: "Air", solid: false, hard: 0, tier: 0, tool: null, map: "#0b121c" };
TILES[T.DIRT] = { name: "Dirt", solid: true, hard: 0.24, tier: 0, tool: "pick", hand: true, drop: "dirt", map: "#7a5230" };
TILES[T.GRASS] = { name: "Grass", solid: true, hard: 0.24, tier: 0, tool: "pick", hand: true, drop: "dirt", map: "#4e8a4a" };
TILES[T.STONE] = { name: "Stone", solid: true, hard: 0.5, tier: 1, tool: "pick", drop: "stone", map: "#737a86" };
TILES[T.DEEP] = { name: "Deepstone", solid: true, hard: 1.0, tier: 2, tool: "pick", drop: "stone", map: "#495061" };
TILES[T.SAND] = { name: "Sand", solid: true, hard: 0.2, tier: 0, tool: "pick", hand: true, drop: "sand", map: "#d9bd7a" };
TILES[T.SANDSTONE] = { name: "Sandstone", solid: true, hard: 0.4, tier: 1, tool: "pick", drop: "sandstone", map: "#bb9a5e" };
TILES[T.SNOW] = { name: "Snow", solid: true, hard: 0.2, tier: 0, tool: "pick", hand: true, drop: "snow", map: "#e4eef8" };
TILES[T.ICE] = { name: "Ice", solid: true, hard: 0.35, tier: 1, tool: "pick", drop: "ice", map: "#a6d6e8" };
TILES[T.WOOD] = { name: "Wood", solid: true, hard: 0.38, tier: 1, tool: "axe", drop: "wood", map: "#7c5634" };
TILES[T.LEAVES] = { name: "Leaves", solid: false, hard: 0.14, tier: 0, tool: "axe", hand: true, drop: null, map: "#3f7a44" };
TILES[T.PLANKS] = { name: "Planks", solid: true, hard: 0.34, tier: 0, tool: "axe", hand: true, drop: "planks", map: "#a4794a" };
TILES[T.BRICK] = { name: "Stone Brick", solid: true, hard: 0.6, tier: 1, tool: "pick", drop: "brick", map: "#6b707c" };
TILES[T.GLASS] = { name: "Glass", solid: true, hard: 0.3, tier: 1, tool: "pick", drop: "glass", map: "#9fd6df" };
TILES[T.TORCH] = { name: "Torch", solid: false, hard: 0.02, tier: 0, tool: null, hand: true, drop: "torch", light: 6.5, map: "#ffcf70" };
TILES[T.BENCH] = { name: "Workbench", solid: true, hard: 0.35, tier: 0, tool: "axe", hand: true, drop: "bench", station: "bench", map: "#b5854f" };
TILES[T.FURNACE] = { name: "Furnace", solid: true, hard: 0.7, tier: 1, tool: "pick", drop: "furnace", station: "furnace", light: 3.2, map: "#8a6a58" };
TILES[T.ANVIL] = { name: "Anvil", solid: true, hard: 0.9, tier: 2, tool: "pick", drop: "anvil", station: "anvil", map: "#5f6672" };
TILES[T.CHEST] = { name: "Chest", solid: true, hard: 0.35, tier: 0, tool: "axe", hand: true, drop: "chest", station: null, map: "#b08540", chest: true };
TILES[T.LADDER] = { name: "Ladder", solid: false, climb: true, hard: 0.08, tier: 0, tool: "axe", hand: true, drop: "ladder", map: "#c09a5a" };
TILES[T.COPPER] = { name: "Copper Ore", solid: true, hard: 0.7, tier: 1, tool: "pick", drop: "copperOre", map: "#c07a4a" };
TILES[T.IRON] = { name: "Iron Ore", solid: true, hard: 0.9, tier: 2, tool: "pick", drop: "ironOre", map: "#b9c4cf" };
TILES[T.GOLD] = { name: "Gold Ore", solid: true, hard: 1.1, tier: 3, tool: "pick", drop: "goldOre", map: "#f0c54a" };
TILES[T.CRYSTAL] = { name: "Crystal", solid: true, hard: 1.5, tier: 4, tool: "pick", drop: "crystal", light: 2.6, map: "#6fe6ff" };
TILES[T.BEDROCK] = { name: "Bedrock", solid: true, hard: 99, tier: 99, tool: "pick", drop: null, map: "#23262e" };
TILES[T.LAVA] = { name: "Lava", solid: false, liquid: true, liquidType: "lava", hard: 99, tier: 99, tool: null, drop: null, light: 7.5, damage: 16, map: "#e85a2a" };
TILES[T.WATER] = { name: "Water", solid: false, liquid: true, liquidType: "water", hard: 99, tier: 99, tool: null, drop: null, map: "#2f7fa8" };
TILES[T.SEAL] = { name: "Warden Seal", solid: true, hard: 3.2, tier: 5, tool: "pick", drop: null, light: 1.2, map: "#b06ad6", seal: true };
TILES[T.TUFT] = { name: "Grass Tuft", solid: false, hard: 0.02, tier: 0, tool: null, hand: true, drop: null, map: "#5d9a52" };
TILES[T.MUSHROOM] = { name: "Mushroom", solid: false, hard: 0.03, tier: 0, tool: null, hand: true, drop: "mushroom", map: "#d8b85a" };
TILES[T.STALACTITE] = { name: "Stalactite", solid: false, hard: 0.06, tier: 0, tool: null, hand: true, drop: null, map: "#5a6270" };
TILES[T.GLOWSHROOM] = { name: "Glowcap", solid: false, hard: 0.03, tier: 0, tool: null, hand: true, drop: "mushroom", light: 2.6, map: "#5fe0c8" };
TILES[T.VINE] = { name: "Vine", solid: false, hard: 0.05, tier: 0, tool: "axe", hand: true, drop: null, map: "#3f7a44" };
TILES[T.CAMPFIRE] = { name: "Campfire", solid: false, hard: 0.25, tier: 0, tool: "axe", hand: true, drop: "campfire", light: 7.2, station: "fire", map: "#ffb054" };
TILES[T.FLOWER] = { name: "Flower", solid: false, hard: 0.02, tier: 0, tool: null, hand: true, drop: null, map: "#e8a0c0" };

/* ---------------- items ---------------- */
const block = (t) => ({ k: "block", t });
const pick = (c) => ({ k: "tool", type: "pick", c });
const axe = (c) => ({ k: "tool", type: "axe", c });
const sword = (c) => ({ k: "tool", type: "sword", c });
const gem = (c, shape = "orb") => ({ k: "gem", c, shape });
const bow = (c) => ({ k: "bow", c });
const arrowIcon = (c) => ({ k: "arrow", c });

export const ITEMS = {
  dirt: { name: "Dirt", tile: T.DIRT, stack: 999, icon: block(T.DIRT) },
  stone: { name: "Stone", tile: T.STONE, stack: 999, icon: block(T.STONE) },
  sand: { name: "Sand", tile: T.SAND, stack: 999, icon: block(T.SAND) },
  sandstone: { name: "Sandstone", tile: T.SANDSTONE, stack: 999, icon: block(T.SANDSTONE) },
  snow: { name: "Snow", tile: T.SNOW, stack: 999, icon: block(T.SNOW) },
  ice: { name: "Ice", tile: T.ICE, stack: 999, icon: block(T.ICE) },
  wood: { name: "Wood", tile: T.WOOD, stack: 999, icon: block(T.WOOD) },
  planks: { name: "Planks", tile: T.PLANKS, stack: 999, icon: block(T.PLANKS) },
  brick: { name: "Stone Brick", tile: T.BRICK, stack: 999, icon: block(T.BRICK) },
  glass: { name: "Glass", tile: T.GLASS, stack: 999, icon: block(T.GLASS) },
  torch: { name: "Torch", tile: T.TORCH, stack: 999, icon: block(T.TORCH), light: true },
  bench: { name: "Workbench", tile: T.BENCH, stack: 99, icon: block(T.BENCH) },
  furnace: { name: "Furnace", tile: T.FURNACE, stack: 99, icon: block(T.FURNACE) },
  anvil: { name: "Anvil", tile: T.ANVIL, stack: 99, icon: block(T.ANVIL) },
  chest: { name: "Chest", tile: T.CHEST, stack: 99, icon: block(T.CHEST) },
  ladder: { name: "Ladder", tile: T.LADDER, stack: 999, icon: block(T.LADDER) },
  campfire: { name: "Campfire", tile: T.CAMPFIRE, stack: 99, icon: block(T.CAMPFIRE), desc: "Lights the dark and cooks food." },
  arrow: { name: "Arrow", stack: 999, icon: arrowIcon("#e0d6b4"), desc: "Ammo for bows. Sometimes recovered from walls." },

  gel: { name: "Gel", stack: 999, icon: gem("#7fe2c4", "gel") },
  copperOre: { name: "Copper Ore", stack: 999, icon: gem("#d08a4e", "ore") },
  ironOre: { name: "Iron Ore", stack: 999, icon: gem("#cdd7e2", "ore") },
  goldOre: { name: "Gold Ore", stack: 999, icon: gem("#f4c542", "ore") },
  crystal: { name: "Crystal", stack: 999, icon: gem("#6fe6ff", "shard") },
  mushroom: { name: "Mushroom", stack: 999, icon: gem("#e8c27a", "shroom") },

  copperBar: { name: "Copper Bar", stack: 999, icon: gem("#c98750", "bar") },
  ironBar: { name: "Iron Bar", stack: 999, icon: gem("#c3cedb", "bar") },
  goldBar: { name: "Gold Bar", stack: 999, icon: gem("#f0c445", "bar") },
  wardenCore: { name: "Warden Core", stack: 9, icon: gem("#c07cff", "core") },

  pickWood: { name: "Worn Pick", kind: "pick", tier: 1, dmg: 4, stack: 1, icon: pick("#9a6b3f"), desc: "Mines stone. Slow." },
  pickStone: { name: "Stone Pick", kind: "pick", tier: 2, dmg: 6, stack: 1, icon: pick("#9aa0a6") },
  pickCopper: { name: "Copper Pick", kind: "pick", tier: 3, dmg: 8, stack: 1, icon: pick("#d08a4e") },
  pickIron: { name: "Iron Pick", kind: "pick", tier: 4, dmg: 10, stack: 1, icon: pick("#cdd7e2") },
  pickGold: { name: "Gold Pick", kind: "pick", tier: 5, dmg: 13, stack: 1, icon: pick("#f4c542") },
  pickCrystal: { name: "Crystal Pick", kind: "pick", tier: 6, dmg: 16, stack: 1, icon: pick("#6fe6ff") },

  axeWood: { name: "Worn Axe", kind: "axe", tier: 1, dmg: 4, stack: 1, icon: axe("#9a6b3f") },
  axeIron: { name: "Iron Axe", kind: "axe", tier: 3, dmg: 8, stack: 1, icon: axe("#cdd7e2") },

  swordWood: { name: "Wood Sword", kind: "sword", tier: 1, dmg: 8, stack: 1, icon: sword("#a4794a") },
  swordStone: { name: "Stone Sword", kind: "sword", tier: 2, dmg: 12, stack: 1, icon: sword("#9aa0a6") },
  swordCopper: { name: "Copper Sword", kind: "sword", tier: 3, dmg: 17, stack: 1, icon: sword("#d08a4e") },
  swordIron: { name: "Iron Sword", kind: "sword", tier: 4, dmg: 23, stack: 1, icon: sword("#cdd7e2") },
  swordGold: { name: "Gold Sword", kind: "sword", tier: 5, dmg: 30, stack: 1, icon: sword("#f4c542") },
  swordCrystal: { name: "Crystal Sword", kind: "sword", tier: 6, dmg: 38, stack: 1, icon: sword("#6fe6ff") },
  swordWarden: { name: "Warden Blade", kind: "sword", tier: 7, dmg: 52, stack: 1, icon: sword("#c07cff"), desc: "Cut from the Warden's heart." },

  bowWood: { name: "Wood Bow", kind: "bow", tier: 2, dmg: 11, stack: 1, icon: bow("#a4794a"), desc: "Fires arrows where you aim." },
  bowIron: { name: "Iron Bow", kind: "bow", tier: 3, dmg: 19, stack: 1, icon: bow("#cdd7e2"), desc: "Faster, harder shots." },
  bowCrystal: { name: "Crystal Bow", kind: "bow", tier: 4, dmg: 30, stack: 1, icon: bow("#6fe6ff"), desc: "A crystal bow. Fast, sharp arrows." },

  potion: { name: "Healing Draught", kind: "potion", heal: 50, stack: 30, icon: { k: "potion", c: "#ff5f7e" }, desc: "Restores 50 health." },
  skewer: { name: "Roasted Skewer", kind: "food", heal: 35, stack: 30, icon: { k: "food", c: "#e8a24a" }, desc: "Restores 35 health. Cooked at a campfire." },
  heart: { name: "Heart Crystal", kind: "heart", stack: 10, icon: gem("#ff5f8a", "heart"), desc: "Raises max health by 20." }
};

for (const id in ITEMS) {
  const it = ITEMS[id];
  if (!it.kind) it.kind = it.tile !== undefined ? "block" : "mat";
  if (!it.stack) it.stack = 999;
}

/* ---------------- recipes ---------------- */
/* station: null (anywhere), "bench", "furnace" or "anvil". */
export const RECIPES = [
  { out: "planks", n: 4, need: { wood: 1 }, station: null },
  { out: "torch", n: 4, need: { wood: 1, gel: 1 }, station: null },
  { out: "arrow", n: 5, need: { wood: 1, stone: 1 }, station: null },
  { out: "bowWood", n: 1, need: { planks: 6, gel: 2 }, station: null },
  { out: "ladder", n: 3, need: { wood: 2 }, station: null },
  { out: "brick", n: 2, need: { stone: 2 }, station: null },
  { out: "bench", n: 1, need: { wood: 10 }, station: null },
  { out: "bench", n: 1, need: { planks: 8 }, station: null },
  { out: "chest", n: 1, need: { planks: 8, copperOre: 2 }, station: "bench" },
  { out: "furnace", n: 1, need: { stone: 20, wood: 4, torch: 2 }, station: "bench" },
  { out: "anvil", n: 1, need: { copperBar: 5 }, station: "bench" },
  { out: "glass", n: 1, need: { sand: 2 }, station: "furnace" },
  { out: "copperBar", n: 1, need: { copperOre: 3 }, station: "furnace" },
  { out: "ironBar", n: 1, need: { ironOre: 3 }, station: "furnace" },
  { out: "goldBar", n: 1, need: { goldOre: 3 }, station: "furnace" },
  { out: "potion", n: 1, need: { mushroom: 2, gel: 2 }, station: "bench" },
  { out: "campfire", n: 1, need: { wood: 5, stone: 3 }, station: null },
  { out: "skewer", n: 1, need: { mushroom: 2, gel: 1 }, station: "fire" },
  { out: "swordWood", n: 1, need: { planks: 7 }, station: null },
  { out: "swordStone", n: 1, need: { stone: 8, wood: 2 }, station: "bench" },
  { out: "pickStone", n: 1, need: { stone: 8, wood: 3 }, station: "bench" },
  { out: "axeIron", n: 1, need: { ironBar: 8, wood: 3 }, station: "anvil" },
  { out: "swordCopper", n: 1, need: { copperBar: 8, wood: 2 }, station: "anvil" },
  { out: "pickCopper", n: 1, need: { copperBar: 8, wood: 3 }, station: "anvil" },
  { out: "swordIron", n: 1, need: { ironBar: 10, wood: 2 }, station: "anvil" },
  { out: "pickIron", n: 1, need: { ironBar: 10, wood: 4 }, station: "anvil" },
  { out: "swordGold", n: 1, need: { goldBar: 12, wood: 2 }, station: "anvil" },
  { out: "pickGold", n: 1, need: { goldBar: 12, wood: 5 }, station: "anvil" },
  { out: "swordCrystal", n: 1, need: { crystal: 10, goldBar: 6 }, station: "anvil" },
  { out: "pickCrystal", n: 1, need: { crystal: 8, goldBar: 8 }, station: "anvil" },
  { out: "bowIron", n: 1, need: { ironBar: 8, planks: 4 }, station: "anvil" },
  { out: "bowCrystal", n: 1, need: { crystal: 10, goldBar: 6 }, station: "anvil" },
  { out: "swordWarden", n: 1, need: { wardenCore: 1, crystal: 12 }, station: "anvil" }
];

/* ---------------- chest loot ---------------- */
export const LOOT = {
  shallow: [
    { id: "torch", n: 8, c: 1 }, { id: "potion", n: 1, c: 0.45 }, { id: "copperOre", n: 6, c: 0.8 },
    { id: "gel", n: 4, c: 0.7 }, { id: "planks", n: 12, c: 0.5 }, { id: "arrow", n: 10, c: 0.5 }, { id: "heart", n: 1, c: 0.06 }
  ],
  mid: [
    { id: "torch", n: 10, c: 1 }, { id: "ironOre", n: 7, c: 0.8 }, { id: "goldOre", n: 3, c: 0.45 },
    { id: "potion", n: 2, c: 0.6 }, { id: "heart", n: 1, c: 0.16 }, { id: "mushroom", n: 3, c: 0.5 }, { id: "arrow", n: 12, c: 0.45 }
  ],
  deep: [
    { id: "goldOre", n: 8, c: 0.85 }, { id: "crystal", n: 5, c: 0.75 }, { id: "potion", n: 3, c: 0.7 },
    { id: "heart", n: 1, c: 0.3 }, { id: "ladder", n: 18, c: 0.5 }, { id: "anvil", n: 1, c: 0.18 }
  ]
};

export const START_ITEMS = [
  { id: "pickWood", n: 1 }, { id: "axeWood", n: 1 }, { id: "swordWood", n: 1 },
  { id: "torch", n: 10 }, { id: "potion", n: 2 }, { id: "planks", n: 20 }, { id: "campfire", n: 1 }
];
