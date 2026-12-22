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
    BRICKS: 15, WORKBENCH: 16, BEDROCK: 17, FURNACE: 18,
    GOLD_ORE: 19, DIAMOND_ORE: 20, CHEST: 21, BED: 22, VOIDSTONE: 23, EMBERSTONE: 24,
    CINDERSOIL: 25, EMBER_BRICKS: 26, EMBERLIGHT: 27, EMBERQUARTZ: 28, EMBER_PORTAL: 29,
    VOID_PORTAL: 30, LAVA: 31, PALE_STONE: 32, VOID_CRYSTAL: 33, PALE_ALTAR: 34,
    CROP: 35, CROP_RIPE: 36, FARMLAND: 37, WOOL: 38, GEM_BLOCK: 39, GOLD_BLOCK: 40,
    EMBERBLOOM: 41, PALE_BRICKS: 42,
    ENCHANT_TABLE: 43, BREW_STAND: 44, LAMP_OFF: 45, LAMP_ON: 46, LEVER_OFF: 47, LEVER_ON: 48,
    WIRE_OFF: 49, WIRE_ON: 50, PLATE_OFF: 51, PLATE_ON: 52, DOOR_CLOSED: 53, DOOR_OPEN: 54,
    PISTON: 55, PISTON_HEAD: 56, ARCANITE_ORE: 57,
    STONE_SLAB: 58, COBBLE_SLAB: 59, PLANKS_SLAB: 60, BRICKS_SLAB: 61,
    STONE_STAIRS_N: 62, STONE_STAIRS_E: 63, STONE_STAIRS_S: 64, STONE_STAIRS_W: 65,
    COBBLE_STAIRS_N: 66, COBBLE_STAIRS_E: 67, COBBLE_STAIRS_S: 68, COBBLE_STAIRS_W: 69,
    PLANKS_STAIRS_N: 70, PLANKS_STAIRS_E: 71, PLANKS_STAIRS_S: 72, PLANKS_STAIRS_W: 73,
    BRICKS_STAIRS_N: 74, BRICKS_STAIRS_E: 75, BRICKS_STAIRS_S: 76, BRICKS_STAIRS_W: 77,
    /* expansion: new biomes, ores, crops, decorations and new slabs/stairs. Ids are appended so old saves stay valid. */
    TERRACOTTA_BRICKS: 78, DARK_PLANKS: 79, SWAMP_GRASS: 80, MUD: 81, MESA_SAND: 82, MESA_CLAY: 83,
    SAVANNA_GRASS: 84, ACACIA_LOG: 85, ACACIA_LEAVES: 86, CACTUS: 87, VINE: 88, REED: 89, GLOWCAP: 90,
    COPPER_ORE: 91, TIN_ORE: 92, LANTERN: 93, PACKED_PATH: 94, HAY_BALE: 95,
    CORN_CROP: 96, CORN_RIPE: 97, TOMATO_CROP: 98, TOMATO_RIPE: 99, PUMPKIN_CROP: 100, PUMPKIN_RIPE: 101,
    TERRACOTTA_SLAB: 102, TERRACOTTA_STAIRS_N: 103, TERRACOTTA_STAIRS_E: 104, TERRACOTTA_STAIRS_S: 105, TERRACOTTA_STAIRS_W: 106,
    DARKWOOD_SLAB: 107, DARKWOOD_STAIRS_N: 108, DARKWOOD_STAIRS_E: 109, DARKWOOD_STAIRS_S: 110, DARKWOOD_STAIRS_W: 111,
    SAPLING: 112, BLAST_KEG: 113
  };

  /* Atlas tile indices */
  var T = {
    GRASS_TOP: 0, GRASS_SIDE: 1, DIRT: 2, STONE: 3, COBBLE: 4, SAND: 5,
    LOG_SIDE: 6, LOG_TOP: 7, LEAVES: 8, PLANKS: 9, WATER: 10, COAL: 11,
    IRON: 12, SNOW: 13, GLASS: 14, TORCH: 15, BRICKS: 16, WB_TOP: 17,
    WB_SIDE: 18, BEDROCK: 19, FURN_TOP: 20, FURN_SIDE: 21, FURN_FRONT: 22,
    GOLD: 23, DIAMOND: 24, CHEST_TOP: 25, CHEST_SIDE: 26, CHEST_FRONT: 27,
    BED_TOP: 28, BED_SIDE: 29, VOIDSTONE: 30, EMBERSTONE: 31, CINDERSOIL: 32,
    EMBER_BRICKS: 33, EMBERLIGHT: 34, EMBERQUARTZ: 35, EMBER_PORTAL: 36, VOID_PORTAL: 37,
    LAVA: 38, PALE_STONE: 39, VOID_CRYSTAL: 40, ALTAR_TOP: 41, ALTAR_SIDE: 42,
    CROP0: 43, CROP1: 44, FARMLAND: 45, WOOL: 46, GEM_BLOCK: 47, GOLD_BLOCK: 48,
    EMBERBLOOM: 49, PALE_BRICKS: 50,
    ENCH_TOP: 51, ENCH_SIDE: 52, BREW_TOP: 53, BREW_SIDE: 54, LAMP_OFF: 55, LAMP_ON: 56,
    LEVER: 57, LEVER_ON: 58, WIRE: 59, WIRE_ON: 60, PLATE: 61, PLATE_ON: 62,
    DOOR: 63, PISTON_SIDE: 64, PISTON_TOP: 65, PISTON_HEAD: 66, ARCANITE: 67, PISTON_FACE: 68,
    TERRACOTTA_BRICKS: 69, DARK_PLANKS: 70, SWAMP_TOP: 71, SWAMP_SIDE: 72, MUD: 73, MESA_SAND: 74, MESA_CLAY: 75,
    SAV_TOP: 76, SAV_SIDE: 77, ACACIA_SIDE: 78, ACACIA_TOP: 79, ACACIA_LEAVES: 80, CACTUS: 81, VINE: 82, REED: 83,
    GLOWCAP: 84, COPPER_ORE: 85, TIN_ORE: 86, LANTERN: 87, PACKED_PATH: 88, HAY_BALE: 89, HAY_TOP: 90,
    CORN0: 91, CORN1: 92, TOMATO0: 93, TOMATO1: 94, PUMPKIN0: 95, PUMPKIN1: 96,
    SAPLING: 97, KEG_TOP: 98, KEG_SIDE: 99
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
  DEFS[B.GOLD_ORE] = { name: "Gold Ore", tiles: [T.GOLD, T.GOLD, T.GOLD], solid: true, opaque: true, pick: 2, hard: 2.8, drop: "raw_gold", snd: "stone", xp: 3 };
  DEFS[B.DIAMOND_ORE] = { name: "Diamond Ore", tiles: [T.DIAMOND, T.DIAMOND, T.DIAMOND], solid: true, opaque: true, pick: 3, hard: 3.2, drop: "diamond", snd: "stone", xp: 8 };
  DEFS[B.CHEST] = { name: "Chest", tiles: [T.CHEST_TOP, T.CHEST_SIDE, T.CHEST_FRONT], solid: true, opaque: true, pick: 0, hard: 1.3, drop: "chest", snd: "wood", use: "chest" };
  DEFS[B.BED] = { name: "Bed", tiles: [T.BED_TOP, T.PLANKS, T.BED_SIDE], solid: true, opaque: true, pick: 0, hard: 0.7, drop: "bed", snd: "wood", use: "bed" };
  DEFS[B.VOIDSTONE] = { name: "Voidstone", tiles: [T.VOIDSTONE, T.VOIDSTONE, T.VOIDSTONE], solid: true, opaque: true, pick: 3, hard: 4.8, drop: "voidstone", snd: "stone" };
  DEFS[B.EMBERSTONE] = { name: "Emberstone", tiles: [T.EMBERSTONE, T.EMBERSTONE, T.EMBERSTONE], solid: true, opaque: true, pick: 1, hard: 2.2, drop: "emberstone", snd: "stone" };
  DEFS[B.CINDERSOIL] = { name: "Cindersoil", tiles: [T.CINDERSOIL, T.CINDERSOIL, T.CINDERSOIL], solid: true, opaque: true, pick: 0, hard: 0.9, drop: "cindersoil", snd: "sand" };
  DEFS[B.EMBER_BRICKS] = { name: "Ember Bricks", tiles: [T.EMBER_BRICKS, T.EMBER_BRICKS, T.EMBER_BRICKS], solid: true, opaque: true, pick: 1, hard: 2.8, drop: "ember_bricks", snd: "stone" };
  DEFS[B.EMBERLIGHT] = { name: "Emberlight", tiles: [T.EMBERLIGHT, T.EMBERLIGHT, T.EMBERLIGHT], solid: true, opaque: true, pick: 0, hard: 0.5, drop: "emberlight", snd: "glass", glow: true };
  DEFS[B.EMBERQUARTZ] = { name: "Ember Quartz Ore", tiles: [T.EMBERQUARTZ, T.EMBERQUARTZ, T.EMBERQUARTZ], solid: true, opaque: true, pick: 1, hard: 2.8, drop: "ember_quartz", snd: "stone", xp: 3 };
  DEFS[B.EMBER_PORTAL] = { name: "Ember Portal", tiles: [T.EMBER_PORTAL, T.EMBER_PORTAL, T.EMBER_PORTAL], solid: false, opaque: false, pick: 0, hard: 9999, drop: null, snd: "portal", portal: true, dim: "ember" };
  DEFS[B.VOID_PORTAL] = { name: "Void Portal", tiles: [T.VOID_PORTAL, T.VOID_PORTAL, T.VOID_PORTAL], solid: false, opaque: false, pick: 0, hard: 9999, drop: null, snd: "portal", portal: true, dim: "void" };
  DEFS[B.LAVA] = { name: "Lava", tiles: [T.LAVA, T.LAVA, T.LAVA], solid: false, opaque: false, pick: 0, hard: 9999, drop: null, snd: "water", liquid: true, lava: true };
  DEFS[B.PALE_STONE] = { name: "Pale Stone", tiles: [T.PALE_STONE, T.PALE_STONE, T.PALE_STONE], solid: true, opaque: true, pick: 1, hard: 2.4, drop: "pale_stone", snd: "stone" };
  DEFS[B.VOID_CRYSTAL] = { name: "Void Crystal", tiles: [T.VOID_CRYSTAL, T.VOID_CRYSTAL, T.VOID_CRYSTAL], solid: true, opaque: true, pick: 0, hard: 0.3, drop: "crystal_shard", snd: "glass", glow: true, crystal: true };
  DEFS[B.PALE_ALTAR] = { name: "Pale Altar", tiles: [T.ALTAR_TOP, T.ALTAR_SIDE, T.ALTAR_SIDE], solid: true, opaque: true, pick: 0, hard: 9999, drop: null, snd: "stone", use: "altar" };
  DEFS[B.CROP] = { name: "Young Wheat", tiles: [T.CROP0, T.CROP0, T.CROP0], solid: false, opaque: false, pick: 0, hard: 0.05, drop: "seeds", snd: "leaves", plant: true, cutout: true, crop: true };
  DEFS[B.CROP_RIPE] = { name: "Ripe Wheat", tiles: [T.CROP1, T.CROP1, T.CROP1], solid: false, opaque: false, pick: 0, hard: 0.05, drop: "wheat", snd: "leaves", plant: true, cutout: true, crop: true };
  DEFS[B.FARMLAND] = { name: "Farmland", tiles: [T.FARMLAND, T.FARMLAND, T.FARMLAND], solid: true, opaque: true, pick: 0, hard: 0.6, drop: "dirt", snd: "grass" };
  DEFS[B.WOOL] = { name: "Wool", tiles: [T.WOOL, T.WOOL, T.WOOL], solid: true, opaque: true, pick: 0, hard: 0.7, drop: "wool", snd: "grass" };
  DEFS[B.GEM_BLOCK] = { name: "Diamond Block", tiles: [T.GEM_BLOCK, T.GEM_BLOCK, T.GEM_BLOCK], solid: true, opaque: true, pick: 3, hard: 4.2, drop: "gem_block", snd: "stone" };
  DEFS[B.GOLD_BLOCK] = { name: "Gold Block", tiles: [T.GOLD_BLOCK, T.GOLD_BLOCK, T.GOLD_BLOCK], solid: true, opaque: true, pick: 2, hard: 4.0, drop: "gold_block", snd: "stone" };
  DEFS[B.EMBERBLOOM] = { name: "Emberbloom", tiles: [T.EMBERBLOOM, T.EMBERBLOOM, T.EMBERBLOOM], solid: false, opaque: false, pick: 0, hard: 0.05, drop: "ember_bloom", snd: "leaves", plant: true, cutout: true };
  DEFS[B.PALE_BRICKS] = { name: "Pale Bricks", tiles: [T.PALE_BRICKS, T.PALE_BRICKS, T.PALE_BRICKS], solid: true, opaque: true, pick: 1, hard: 2.8, drop: "pale_bricks", snd: "stone" };
  DEFS[B.ENCHANT_TABLE] = { name: "Enchanting Table", tiles: [T.ENCH_TOP, T.PLANKS, T.ENCH_SIDE], solid: true, opaque: true, pick: 0, hard: 1.3, drop: "enchanting_table", snd: "wood", use: "enchant" };
  DEFS[B.BREW_STAND] = { name: "Brewing Stand", tiles: [T.BREW_TOP, T.COBBLE, T.BREW_SIDE], solid: true, opaque: true, pick: 1, hard: 1.5, drop: "brewing_stand", snd: "stone", use: "brew" };
  DEFS[B.LAMP_OFF] = { name: "Lamp", tiles: [T.LAMP_OFF, T.LAMP_OFF, T.LAMP_OFF], solid: true, opaque: true, pick: 0, hard: 0.6, drop: "lamp", snd: "glass" };
  DEFS[B.LAMP_ON] = { name: "Lit Lamp", tiles: [T.LAMP_ON, T.LAMP_ON, T.LAMP_ON], solid: true, opaque: true, pick: 0, hard: 0.6, drop: "lamp", snd: "glass", glow: true };
  DEFS[B.LEVER_OFF] = { name: "Lever", tiles: [T.LEVER, T.LEVER, T.LEVER], solid: false, opaque: false, pick: 0, hard: 0.08, drop: "lever", snd: "wood", cross: true, lever: true, use: "lever" };
  DEFS[B.LEVER_ON] = { name: "Lever (on)", tiles: [T.LEVER_ON, T.LEVER_ON, T.LEVER_ON], solid: false, opaque: false, pick: 0, hard: 0.08, drop: "lever", snd: "wood", cross: true, lever: true, use: "lever" };
  DEFS[B.WIRE_OFF] = { name: "Sparkwire", tiles: [T.WIRE, T.WIRE, T.WIRE], solid: false, opaque: false, pick: 0, hard: 0.05, drop: "sparkwire", snd: "leaves", flat: true, wire: true };
  DEFS[B.WIRE_ON] = { name: "Live Sparkwire", tiles: [T.WIRE_ON, T.WIRE_ON, T.WIRE_ON], solid: false, opaque: false, pick: 0, hard: 0.05, drop: "sparkwire", snd: "leaves", flat: true, wire: true, glow: true };
  DEFS[B.PLATE_OFF] = { name: "Pressure Plate", tiles: [T.PLATE, T.PLATE, T.PLATE], solid: false, opaque: false, pick: 0, hard: 0.08, drop: "pressure_plate", snd: "wood", flat: true, plate: true, use: "plate" };
  DEFS[B.PLATE_ON] = { name: "Pressure Plate (pressed)", tiles: [T.PLATE_ON, T.PLATE_ON, T.PLATE_ON], solid: false, opaque: false, pick: 0, hard: 0.08, drop: "pressure_plate", snd: "wood", flat: true, plate: true, use: "plate" };
  DEFS[B.DOOR_CLOSED] = { name: "Timber Door", tiles: [T.DOOR, T.DOOR, T.DOOR], solid: true, opaque: true, pick: 0, hard: 0.9, drop: "door", snd: "wood", use: "door" };
  DEFS[B.DOOR_OPEN] = { name: "Timber Door (open)", tiles: [T.DOOR, T.DOOR, T.DOOR], solid: false, opaque: false, pick: 0, hard: 0.9, drop: "door", snd: "wood", use: "door", thin: true };
  DEFS[B.PISTON] = { name: "Piston", tiles: [T.PISTON_TOP, T.COBBLE, T.PISTON_SIDE], solid: true, opaque: true, pick: 0, hard: 1.2, drop: "piston", snd: "stone", use: "piston", piston: true };
  DEFS[B.PISTON_HEAD] = { name: "Piston Head", tiles: [T.PISTON_TOP, T.COBBLE, T.PISTON_HEAD], solid: true, opaque: true, pick: 0, hard: 1.0, drop: null, snd: "stone" };
  DEFS[B.ARCANITE_ORE] = { name: "Arcanite Ore", tiles: [T.ARCANITE, T.ARCANITE, T.ARCANITE], solid: true, opaque: true, pick: 2, hard: 2.6, drop: "arcanite", snd: "stone", xp: 4 };

  /* ---- expansion blocks ---- */
  DEFS[B.TERRACOTTA_BRICKS] = { name: "Terracotta Bricks", tiles: [T.TERRACOTTA_BRICKS, T.TERRACOTTA_BRICKS, T.TERRACOTTA_BRICKS], solid: true, opaque: true, pick: 1, hard: 1.5, drop: "terracotta_bricks", snd: "stone" };
  DEFS[B.DARK_PLANKS] = { name: "Dark Planks", tiles: [T.DARK_PLANKS, T.DARK_PLANKS, T.DARK_PLANKS], solid: true, opaque: true, pick: 0, hard: 0.8, drop: "dark_planks", snd: "wood" };
  DEFS[B.SWAMP_GRASS] = { name: "Mire Grass", tiles: [T.SWAMP_TOP, T.MUD, T.SWAMP_SIDE], solid: true, opaque: true, pick: 0, hard: 0.55, drop: "mud", snd: "grass" };
  DEFS[B.MUD] = { name: "Mud", tiles: [T.MUD, T.MUD, T.MUD], solid: true, opaque: true, pick: 0, hard: 0.5, drop: "mud", snd: "grass" };
  DEFS[B.MESA_SAND] = { name: "Red Sand", tiles: [T.MESA_SAND, T.MESA_SAND, T.MESA_SAND], solid: true, opaque: true, pick: 0, hard: 0.5, drop: "red_sand", snd: "sand" };
  DEFS[B.MESA_CLAY] = { name: "Banded Clay", tiles: [T.MESA_CLAY, T.MESA_CLAY, T.MESA_CLAY], solid: true, opaque: true, pick: 1, hard: 1.2, drop: "mesa_clay", snd: "stone" };
  DEFS[B.SAVANNA_GRASS] = { name: "Dry Grass", tiles: [T.SAV_TOP, T.DIRT, T.SAV_SIDE], solid: true, opaque: true, pick: 0, hard: 0.55, drop: "dirt", snd: "grass" };
  DEFS[B.ACACIA_LOG] = { name: "Acacia Log", tiles: [T.ACACIA_TOP, T.ACACIA_TOP, T.ACACIA_SIDE], solid: true, opaque: true, pick: 0, hard: 1.0, drop: "acacia_log", snd: "wood" };
  DEFS[B.ACACIA_LEAVES] = { name: "Acacia Leaves", tiles: [T.ACACIA_LEAVES, T.ACACIA_LEAVES, T.ACACIA_LEAVES], solid: true, opaque: true, pick: 0, hard: 0.25, drop: "acacia_leaves", snd: "leaves", cutout: true };
  DEFS[B.CACTUS] = { name: "Cactus", tiles: [T.CACTUS, T.CACTUS, T.CACTUS], solid: true, opaque: true, pick: 0, hard: 0.4, drop: "cactus", snd: "leaves" };
  DEFS[B.VINE] = { name: "Hanging Vine", tiles: [T.VINE, T.VINE, T.VINE], solid: false, opaque: false, pick: 0, hard: 0.05, drop: "vine", snd: "leaves", cross: true, cutout: true, plantH: 0.82 };
  DEFS[B.REED] = { name: "Reed", tiles: [T.REED, T.REED, T.REED], solid: false, opaque: false, pick: 0, hard: 0.05, drop: "reed", snd: "leaves", cross: true, cutout: true, plantH: 0.86 };
  DEFS[B.GLOWCAP] = { name: "Glowcap", tiles: [T.GLOWCAP, T.GLOWCAP, T.GLOWCAP], solid: false, opaque: false, pick: 0, hard: 0.05, drop: "glowcap", snd: "leaves", plant: true, cutout: true, glow: true };
  DEFS[B.COPPER_ORE] = { name: "Copper Ore", tiles: [T.COPPER_ORE, T.COPPER_ORE, T.COPPER_ORE], solid: true, opaque: true, pick: 1, hard: 2.0, drop: "raw_copper", snd: "stone", xp: 2 };
  DEFS[B.TIN_ORE] = { name: "Tin Ore", tiles: [T.TIN_ORE, T.TIN_ORE, T.TIN_ORE], solid: true, opaque: true, pick: 1, hard: 2.0, drop: "raw_tin", snd: "stone", xp: 2 };
  DEFS[B.LANTERN] = { name: "Glow Lantern", tiles: [T.LANTERN, T.LANTERN, T.LANTERN], solid: true, opaque: true, pick: 0, hard: 0.6, drop: "lantern", snd: "glass", glow: true };
  DEFS[B.PACKED_PATH] = { name: "Packed Path", tiles: [T.PACKED_PATH, T.PACKED_PATH, T.PACKED_PATH], solid: true, opaque: true, pick: 0, hard: 0.6, drop: "packed_path", snd: "sand" };
  DEFS[B.HAY_BALE] = { name: "Hay Bale", tiles: [T.HAY_TOP, T.HAY_BALE, T.HAY_BALE], solid: true, opaque: true, pick: 0, hard: 0.6, drop: "hay_bale", snd: "grass" };
  DEFS[B.CORN_CROP] = { name: "Young Corn", tiles: [T.CORN0, T.CORN0, T.CORN0], solid: false, opaque: false, pick: 0, hard: 0.05, drop: null, snd: "leaves", plant: true, cutout: true, crop: true, plantH: 0.5, cropKind: "corn" };
  DEFS[B.CORN_RIPE] = { name: "Ripe Corn", tiles: [T.CORN1, T.CORN1, T.CORN1], solid: false, opaque: false, pick: 0, hard: 0.05, drop: null, snd: "leaves", plant: true, cutout: true, crop: true, plantH: 0.96, cropKind: "corn" };
  DEFS[B.TOMATO_CROP] = { name: "Young Tomato", tiles: [T.TOMATO0, T.TOMATO0, T.TOMATO0], solid: false, opaque: false, pick: 0, hard: 0.05, drop: null, snd: "leaves", plant: true, cutout: true, crop: true, plantH: 0.48, cropKind: "tomato" };
  DEFS[B.TOMATO_RIPE] = { name: "Ripe Tomato", tiles: [T.TOMATO1, T.TOMATO1, T.TOMATO1], solid: false, opaque: false, pick: 0, hard: 0.05, drop: null, snd: "leaves", plant: true, cutout: true, crop: true, plantH: 0.82, cropKind: "tomato" };
  DEFS[B.PUMPKIN_CROP] = { name: "Young Pumpkin", tiles: [T.PUMPKIN0, T.PUMPKIN0, T.PUMPKIN0], solid: false, opaque: false, pick: 0, hard: 0.05, drop: null, snd: "leaves", plant: true, cutout: true, crop: true, plantH: 0.42, cropKind: "pumpkin" };
  DEFS[B.PUMPKIN_RIPE] = { name: "Ripe Pumpkin", tiles: [T.PUMPKIN1, T.PUMPKIN1, T.PUMPKIN1], solid: false, opaque: false, pick: 0, hard: 0.05, drop: null, snd: "leaves", plant: true, cutout: true, crop: true, plantH: 0.88, cropKind: "pumpkin" };
  /* sapling: drops from oak leaves, plants on soil and grows into a new oak tree */
  DEFS[B.SAPLING] = { name: "Oak Sapling", tiles: [T.SAPLING, T.SAPLING, T.SAPLING], solid: false, opaque: false, pick: 0, hard: 0.05, drop: "sapling", snd: "leaves", plant: true, cutout: true, sapling: true, plantH: 0.42 };
  /* blast keg: a craftable barrel of blasting powder. Right-click lights the fuse. */
  DEFS[B.BLAST_KEG] = { name: "Blast Keg", tiles: [T.KEG_TOP, T.KEG_TOP, T.KEG_SIDE], solid: true, opaque: true, pick: 0, hard: 0.7, drop: "blast_keg", snd: "wood", use: "keg" };
  /* slabs and stairs: shape boxes [x0,y0,z0,x1,y1,z1], tile comes from the material. */
  var MAT_TILE = { STONE: T.STONE, COBBLE: T.COBBLE, PLANKS: T.PLANKS, BRICKS: T.BRICKS, TERRACOTTA: T.TERRACOTTA_BRICKS, DARKWOOD: T.DARK_PLANKS };
  var MAT_NAME = { STONE: "Stone", COBBLE: "Cobblestone", PLANKS: "Planks", BRICKS: "Stone Bricks", TERRACOTTA: "Terracotta Bricks", DARKWOOD: "Darkwood Planks" };
  var MAT_PICK = { STONE: 1, COBBLE: 1, PLANKS: 0, BRICKS: 1, TERRACOTTA: 1, DARKWOOD: 0 };
  var MAT_DROP = { STONE: "stone", COBBLE: "cobblestone", PLANKS: "planks", BRICKS: "stone_bricks", TERRACOTTA: "terracotta_bricks", DARKWOOD: "dark_planks" };
  var SHAPES = {};
  (function () {
    var mats = ["STONE", "COBBLE", "PLANKS", "BRICKS", "TERRACOTTA", "DARKWOOD"];
    for (var m = 0; m < mats.length; m++) {
      var mt = mats[m], tile = MAT_TILE[mt], low = mt.toLowerCase(), snd = (mt === "PLANKS" || mt === "DARKWOOD") ? "wood" : "stone", hard = (mt === "PLANKS" || mt === "DARKWOOD") ? 0.8 : (mt === "BRICKS" || mt === "TERRACOTTA") ? 1.5 : mt === "COBBLE" ? 1.2 : 1.25;
      var slabId = B[mt + "_SLAB"];
      DEFS[slabId] = { name: MAT_NAME[mt] + " Slab", tiles: [tile, tile, tile], solid: true, opaque: true, pick: MAT_PICK[mt], hard: hard, drop: low + "_slab", snd: snd, shape: true };
      SHAPES[slabId] = [{ x0: 0, y0: 0, z0: 0, x1: 1, y1: 0.5, z1: 1, tile: tile }];
      var dirs = ["N", "E", "S", "W"];
      for (var d = 0; d < 4; d++) {
        var stId = B[mt + "_STAIRS_" + dirs[d]];
        DEFS[stId] = { name: MAT_NAME[mt] + " Stairs", tiles: [tile, tile, tile], solid: true, opaque: true, pick: MAT_PICK[mt], hard: hard, drop: low + "_stairs_" + dirs[d].toLowerCase(), snd: snd, shape: true, stairs: dirs[d].toLowerCase(), stairMat: low };
        var hi = { N: { x0: 0, y0: 0.5, z0: 0, x1: 1, y1: 1, z1: 0.5 }, E: { x0: 0.5, y0: 0.5, z0: 0, x1: 1, y1: 1, z1: 1 }, S: { x0: 0, y0: 0.5, z0: 0.5, x1: 1, y1: 1, z1: 1 }, W: { x0: 0, y0: 0.5, z0: 0, x1: 0.5, y1: 1, z1: 1 } }[dirs[d]];
        SHAPES[stId] = [{ x0: 0, y0: 0, z0: 0, x1: 1, y1: 0.5, z1: 1, tile: tile }, { x0: hi.x0, y0: hi.y0, z0: hi.z0, x1: hi.x1, y1: hi.y1, z1: hi.z1, tile: tile }];
      }
    }
  })();

  /* Tool and armour tiers. lvl: lowest pickaxe tier that harvests the block (1 wood, 2 stone, 3 iron).
     speed: mining multiplier. uses: durability. */
  var TIER_DEFS = {
    wood: { lvl: 1, speed: 2.2, uses: 60, label: "Wooden", mat: "planks", col: "#b8834b", hi: "#dcab72", dk: "#8c5f32", dmg: { sword: 5, axe: 4, pick: 3, shovel: 2, hoe: 2 } },
    stone: { lvl: 2, speed: 3.6, uses: 132, label: "Stone", mat: "cobblestone", col: "#9099a1", hi: "#c3ccd3", dk: "#69727a", dmg: { sword: 6, axe: 5, pick: 4, shovel: 2, hoe: 2 } },
    iron: { lvl: 3, speed: 5.4, uses: 250, label: "Iron", mat: "iron", col: "#c3d2de", hi: "#f2f9ff", dk: "#8a9aa9", dmg: { sword: 8, axe: 7, pick: 5, shovel: 3, hoe: 3 } },
    gold: { lvl: 2, speed: 8.0, uses: 40, label: "Gold", mat: "gold_ingot", col: "#f0c94a", hi: "#fff0a0", dk: "#b58a1f", dmg: { sword: 7, axe: 6, pick: 4, shovel: 3, hoe: 3 } },
    diamond: { lvl: 4, speed: 9.6, uses: 600, label: "Diamond", mat: "diamond", col: "#5fe6e0", hi: "#c8fffb", dk: "#2b9ea6", dmg: { sword: 10, axe: 9, pick: 6, shovel: 4, hoe: 4 } },
    bronze: { lvl: 3, speed: 6.4, uses: 190, label: "Bronze", mat: "bronze_ingot", col: "#d08a4a", hi: "#f2b77e", dk: "#8f5728", dmg: { sword: 8, axe: 7, pick: 5, shovel: 3, hoe: 3 } },
    steel: { lvl: 4, speed: 10.4, uses: 760, label: "Steel", mat: "steel_ingot", col: "#9fb3c8", hi: "#e2f0ff", dk: "#5e7186", dmg: { sword: 11, axe: 10, pick: 7, shovel: 5, hoe: 4 } }
  };
  var TOOL_NAMES = { pick: { one: "Pickaxe", cat: "tools" }, axe: { one: "Axe", cat: "tools" }, shovel: { one: "Shovel", cat: "tools" }, sword: { one: "Sword", cat: "tools" }, hoe: { one: "Hoe", cat: "tools" } };
  var ARMOR_DEFS = {
    leather: { label: "Leather", mat: "leather", points: { helmet: 1, chest: 3, legs: 2, boots: 1 }, uses: { helmet: 55, chest: 80, legs: 75, boots: 65 }, col: "#a86a3d", hi: "#d39a65", dk: "#74441f" },
    iron: { label: "Iron", mat: "iron", points: { helmet: 2, chest: 6, legs: 5, boots: 2 }, uses: { helmet: 165, chest: 240, legs: 225, boots: 195 }, col: "#c3d2de", hi: "#f2f9ff", dk: "#8a9aa9" },
    gold: { label: "Gold", mat: "gold_ingot", points: { helmet: 2, chest: 5, legs: 3, boots: 1 }, uses: { helmet: 77, chest: 112, legs: 105, boots: 91 }, col: "#f0c94a", hi: "#fff0a0", dk: "#b58a1f" },
    diamond: { label: "Diamond", mat: "diamond", points: { helmet: 3, chest: 8, legs: 6, boots: 3 }, uses: { helmet: 363, chest: 528, legs: 495, boots: 429 }, col: "#5fe6e0", hi: "#c8fffb", dk: "#2b9ea6" },
    bronze: { label: "Bronze", mat: "bronze_ingot", points: { helmet: 2, chest: 6, legs: 5, boots: 2 }, uses: { helmet: 180, chest: 260, legs: 240, boots: 210 }, col: "#d08a4a", hi: "#f2b77e", dk: "#8f5728" },
    steel: { label: "Steel", mat: "steel_ingot", points: { helmet: 3, chest: 9, legs: 7, boots: 3 }, uses: { helmet: 430, chest: 620, legs: 580, boots: 500 }, col: "#9fb3c8", hi: "#e2f0ff", dk: "#5e7186" }
  };
  var ARMOR_PIECES = { helmet: { slot: "head", name: "Helmet", n: 5 }, chest: { slot: "chest", name: "Chestplate", n: 8 }, legs: { slot: "legs", name: "Leggings", n: 7 }, boots: { slot: "feet", name: "Boots", n: 4 } };
  var ARMOR_ORDER = ["head", "chest", "legs", "feet"];

  /* Items: block items point at a block id. Tools, armour and materials are not placeable. */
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
    gold_ore: { name: "Gold Ore", block: B.GOLD_ORE, tile: T.GOLD },
    diamond_ore: { name: "Diamond Ore", block: B.DIAMOND_ORE, tile: T.DIAMOND },
    chest: { name: "Chest", block: B.CHEST, tile: T.CHEST_FRONT },
    bed: { name: "Bed", block: B.BED, tile: T.BED_TOP },
    voidstone: { name: "Voidstone", block: B.VOIDSTONE, tile: T.VOIDSTONE },
    emberstone: { name: "Emberstone", block: B.EMBERSTONE, tile: T.EMBERSTONE },
    cindersoil: { name: "Cindersoil", block: B.CINDERSOIL, tile: T.CINDERSOIL },
    ember_bricks: { name: "Ember Bricks", block: B.EMBER_BRICKS, tile: T.EMBER_BRICKS },
    emberlight: { name: "Emberlight", block: B.EMBERLIGHT, tile: T.EMBERLIGHT },
    pale_stone: { name: "Pale Stone", block: B.PALE_STONE, tile: T.PALE_STONE },
    pale_bricks: { name: "Pale Bricks", block: B.PALE_BRICKS, tile: T.PALE_BRICKS },
    wool: { name: "Wool", block: B.WOOL, tile: T.WOOL },
    gem_block: { name: "Diamond Block", block: B.GEM_BLOCK, tile: T.GEM_BLOCK },
    gold_block: { name: "Gold Block", block: B.GOLD_BLOCK, tile: T.GOLD_BLOCK },
    /* expansion block items */
    terracotta_bricks: { name: "Terracotta Bricks", block: B.TERRACOTTA_BRICKS, tile: T.TERRACOTTA_BRICKS },
    dark_planks: { name: "Dark Planks", block: B.DARK_PLANKS, tile: T.DARK_PLANKS },
    mire_grass: { name: "Mire Grass", block: B.SWAMP_GRASS, tile: T.SWAMP_SIDE },
    mud: { name: "Mud", block: B.MUD, tile: T.MUD },
    red_sand: { name: "Red Sand", block: B.MESA_SAND, tile: T.MESA_SAND },
    mesa_clay: { name: "Banded Clay", block: B.MESA_CLAY, tile: T.MESA_CLAY },
    dry_grass: { name: "Dry Grass", block: B.SAVANNA_GRASS, tile: T.SAV_SIDE },
    acacia_log: { name: "Acacia Log", block: B.ACACIA_LOG, tile: T.ACACIA_SIDE },
    acacia_leaves: { name: "Acacia Leaves", block: B.ACACIA_LEAVES, tile: T.ACACIA_LEAVES },
    cactus: { name: "Cactus", block: B.CACTUS, tile: T.CACTUS },
    vine: { name: "Hanging Vine", block: B.VINE, tile: T.VINE },
    reed: { name: "Reed", block: B.REED, tile: T.REED },
    lantern: { name: "Glow Lantern", block: B.LANTERN, tile: T.LANTERN },
    packed_path: { name: "Packed Path", block: B.PACKED_PATH, tile: T.PACKED_PATH },
    hay_bale: { name: "Hay Bale", block: B.HAY_BALE, tile: T.HAY_BALE },
    copper_ore: { name: "Copper Ore", block: B.COPPER_ORE, tile: T.COPPER_ORE },
    tin_ore: { name: "Tin Ore", block: B.TIN_ORE, tile: T.TIN_ORE },
    sapling: { name: "Oak Sapling", block: B.SAPLING, tile: T.SAPLING },
    blast_keg: { name: "Blast Keg", block: B.BLAST_KEG, tile: T.KEG_SIDE },
    terracotta_slab: { name: "Terracotta Slab", block: B.TERRACOTTA_SLAB, tile: T.TERRACOTTA_BRICKS },
    terracotta_stairs_n: { name: "Terracotta Stairs", block: B.TERRACOTTA_STAIRS_N, tile: T.TERRACOTTA_BRICKS },
    terracotta_stairs_e: { name: "Terracotta Stairs (east)", block: B.TERRACOTTA_STAIRS_E, tile: T.TERRACOTTA_BRICKS },
    terracotta_stairs_s: { name: "Terracotta Stairs (south)", block: B.TERRACOTTA_STAIRS_S, tile: T.TERRACOTTA_BRICKS },
    terracotta_stairs_w: { name: "Terracotta Stairs (west)", block: B.TERRACOTTA_STAIRS_W, tile: T.TERRACOTTA_BRICKS },
    darkwood_slab: { name: "Darkwood Slab", block: B.DARKWOOD_SLAB, tile: T.DARK_PLANKS },
    darkwood_stairs_n: { name: "Darkwood Stairs", block: B.DARKWOOD_STAIRS_N, tile: T.DARK_PLANKS },
    darkwood_stairs_e: { name: "Darkwood Stairs (east)", block: B.DARKWOOD_STAIRS_E, tile: T.DARK_PLANKS },
    darkwood_stairs_s: { name: "Darkwood Stairs (south)", block: B.DARKWOOD_STAIRS_S, tile: T.DARK_PLANKS },
    darkwood_stairs_w: { name: "Darkwood Stairs (west)", block: B.DARKWOOD_STAIRS_W, tile: T.DARK_PLANKS },
    stick: { name: "Stick" },
    coal: { name: "Coal" },
    charcoal: { name: "Charcoal" },
    raw_iron: { name: "Raw Iron" },
    iron: { name: "Iron Ingot" },
    raw_gold: { name: "Raw Gold" },
    gold_ingot: { name: "Gold Ingot" },
    diamond: { name: "Diamond" },
    ember_quartz: { name: "Ember Quartz" },
    ember_core: { name: "Ember Core" },
    ember_bloom: { name: "Emberbloom" },
    crystal_shard: { name: "Void Shard" },
    void_eye: { name: "Void Eye" },
    sparkstone: { name: "Sparkstone" },
    wheat: { name: "Wheat" },
    seeds: { name: "Seeds" },
    leather: { name: "Leather" },
    feather: { name: "Feather" },
    apple: { name: "Wild Apple", food: 4 },
    roasted_apple: { name: "Roasted Apple", food: 7 },
    bread: { name: "Bread", food: 5 },
    raw_pork: { name: "Raw Pork", food: 2 },
    cooked_pork: { name: "Roast Pork", food: 8 },
    raw_beef: { name: "Raw Beef", food: 2 },
    steak: { name: "Steak", food: 8 },
    raw_mutton: { name: "Raw Mutton", food: 2 },
    cooked_mutton: { name: "Roast Mutton", food: 7 },
    raw_chicken: { name: "Raw Chicken", food: 2 },
    cooked_chicken: { name: "Roast Chicken", food: 6 },
    /* village, magic, brewing, fishing and mechanism items */
    enchanting_table: { name: "Enchanting Table", block: B.ENCHANT_TABLE, tile: T.ENCH_SIDE },
    brewing_stand: { name: "Brewing Stand", block: B.BREW_STAND, tile: T.BREW_SIDE },
    lamp: { name: "Lamp", block: B.LAMP_OFF, tile: T.LAMP_OFF },
    lever: { name: "Lever", block: B.LEVER_OFF, tile: T.LEVER },
    sparkwire: { name: "Sparkwire", block: B.WIRE_OFF, tile: T.WIRE },
    pressure_plate: { name: "Pressure Plate", block: B.PLATE_OFF, tile: T.PLATE },
    door: { name: "Timber Door", block: B.DOOR_CLOSED, tile: T.DOOR },
    piston: { name: "Piston", block: B.PISTON, tile: T.PISTON_SIDE },
    arcanite_ore: { name: "Arcanite Ore", block: B.ARCANITE_ORE, tile: T.ARCANITE },
    stone_slab: { name: "Stone Slab", block: B.STONE_SLAB, tile: T.STONE },
    cobble_slab: { name: "Cobblestone Slab", block: B.COBBLE_SLAB, tile: T.COBBLE },
    planks_slab: { name: "Planks Slab", block: B.PLANKS_SLAB, tile: T.PLANKS },
    bricks_slab: { name: "Stone Bricks Slab", block: B.BRICKS_SLAB, tile: T.BRICKS },
    stone_stairs_n: { name: "Stone Stairs", block: B.STONE_STAIRS_N, tile: T.STONE },
    stone_stairs_e: { name: "Stone Stairs (east)", block: B.STONE_STAIRS_E, tile: T.STONE },
    stone_stairs_s: { name: "Stone Stairs (south)", block: B.STONE_STAIRS_S, tile: T.STONE },
    stone_stairs_w: { name: "Stone Stairs (west)", block: B.STONE_STAIRS_W, tile: T.STONE },
    cobble_stairs_n: { name: "Cobblestone Stairs", block: B.COBBLE_STAIRS_N, tile: T.COBBLE },
    cobble_stairs_e: { name: "Cobblestone Stairs (east)", block: B.COBBLE_STAIRS_E, tile: T.COBBLE },
    cobble_stairs_s: { name: "Cobblestone Stairs (south)", block: B.COBBLE_STAIRS_S, tile: T.COBBLE },
    cobble_stairs_w: { name: "Cobblestone Stairs (west)", block: B.COBBLE_STAIRS_W, tile: T.COBBLE },
    planks_stairs_n: { name: "Planks Stairs", block: B.PLANKS_STAIRS_N, tile: T.PLANKS },
    planks_stairs_e: { name: "Planks Stairs (east)", block: B.PLANKS_STAIRS_E, tile: T.PLANKS },
    planks_stairs_s: { name: "Planks Stairs (south)", block: B.PLANKS_STAIRS_S, tile: T.PLANKS },
    planks_stairs_w: { name: "Planks Stairs (west)", block: B.PLANKS_STAIRS_W, tile: T.PLANKS },
    bricks_stairs_n: { name: "Stone Bricks Stairs", block: B.BRICKS_STAIRS_N, tile: T.BRICKS },
    bricks_stairs_e: { name: "Stone Bricks Stairs (east)", block: B.BRICKS_STAIRS_E, tile: T.BRICKS },
    bricks_stairs_s: { name: "Stone Bricks Stairs (south)", block: B.BRICKS_STAIRS_S, tile: T.BRICKS },
    bricks_stairs_w: { name: "Stone Bricks Stairs (west)", block: B.BRICKS_STAIRS_W, tile: T.BRICKS },
    emerald: { name: "Emerald" },
    arcanite: { name: "Arcanite" },
    glowroot: { name: "Glowroot" },
    gillweed: { name: "Gillweed" },
    string: { name: "String" },
    fishing_rod: { name: "Fishing Rod", dur: 64, rod: true },
    raw_fish: { name: "Raw Fish", food: 2 },
    cooked_fish: { name: "Cooked Fish", food: 7 },
    water_flask: { name: "Flask of Water", potion: true, potionKind: "base", drinkText: "A plain flask of water" },
    awkward_potion: { name: "Cloudy Brew", potion: true, potionKind: "base", drinkText: "The base for every potion" },
    potion_healing: { name: "Potion of Healing", potion: true, potionKind: "heal", drinkText: "Restores 8 health at once" },
    potion_strength: { name: "Potion of Strength", potion: true, potionKind: "strength", drinkText: "+40% melee damage for 45 s" },
    potion_swiftness: { name: "Potion of Swiftness", potion: true, potionKind: "swift", drinkText: "+35% speed for 45 s" },
    potion_fireres: { name: "Potion of Fire Resistance", potion: true, potionKind: "fireres", drinkText: "Lava and fire cannot hurt you for 60 s" },
    potion_breath: { name: "Potion of Water Breathing", potion: true, potionKind: "breath", drinkText: "Breathe under water for 60 s" },
    xp_bottle: { name: "Bottled Insight", potion: true, potionKind: "xp", drinkText: "Grants 12 experience" },
    /* expansion materials, crops, foods and potions */
    raw_copper: { name: "Raw Copper" },
    copper_ingot: { name: "Copper Ingot" },
    raw_tin: { name: "Raw Tin" },
    tin_ingot: { name: "Tin Ingot" },
    bronze_ingot: { name: "Bronze Ingot" },
    steel_ingot: { name: "Steel Ingot" },
    hydra_scale: { name: "Hydra Scale" },
    corn_seeds: { name: "Corn Seeds" },
    corn: { name: "Corn", food: 3 },
    roasted_corn: { name: "Roasted Corn", food: 8 },
    tomato_seeds: { name: "Tomato Seeds" },
    tomato: { name: "Tomato", food: 4 },
    tomato_bread: { name: "Tomato Bread", food: 10 },
    pumpkin_seeds: { name: "Pumpkin Seeds" },
    pumpkin: { name: "Pumpkin", food: 2 },
    pumpkin_pie: { name: "Pumpkin Pie", food: 12 },
    glowcap: { name: "Glowcap", food: 2 },
    mushroom_stew: { name: "Glowcap Stew", food: 11 },
    potion_regen: { name: "Potion of Regeneration", potion: true, potionKind: "regen", drinkText: "Restores 1 health every 2 s for 30 s" },
    potion_haste: { name: "Potion of Haste", potion: true, potionKind: "haste", drinkText: "Mines 45% faster for 45 s" },
    potion_nightsight: { name: "Potion of Night Sight", potion: true, potionKind: "nightsight", drinkText: "See clearly in the dark for 90 s" }
  };
  var ITEM_ORDER = [
    "planks", "log", "cobblestone", "dirt", "grass_block", "sand", "stone_bricks", "pale_bricks", "ember_bricks",
    "workbench", "furnace", "chest", "bed", "torch", "glass", "leaves", "snow", "wool", "voidstone", "emberstone", "cindersoil",
    "emberlight", "pale_stone", "gold_block", "gem_block",
    "stick", "coal", "charcoal", "raw_iron", "iron", "raw_gold", "gold_ingot", "diamond", "ember_quartz", "ember_core", "ember_bloom", "crystal_shard", "void_eye", "sparkstone", "wheat", "seeds", "leather", "feather",
    "apple", "roasted_apple", "bread", "raw_pork", "cooked_pork", "raw_beef", "steak", "raw_mutton", "cooked_mutton", "raw_chicken", "cooked_chicken",
    "raw_fish", "cooked_fish",
    "enchanting_table", "brewing_stand", "lamp", "lever", "sparkwire", "pressure_plate", "door", "piston", "arcanite_ore",
    "stone_slab", "cobble_slab", "planks_slab", "bricks_slab",
    "stone_stairs_n", "stone_stairs_e", "stone_stairs_s", "stone_stairs_w", "cobble_stairs_n", "cobble_stairs_e", "cobble_stairs_s", "cobble_stairs_w",
    "planks_stairs_n", "planks_stairs_e", "planks_stairs_s", "planks_stairs_w", "bricks_stairs_n", "bricks_stairs_e", "bricks_stairs_s", "bricks_stairs_w",
    "emerald", "arcanite", "glowroot", "gillweed", "string", "fishing_rod",
    "water_flask", "awkward_potion", "potion_healing", "potion_strength", "potion_swiftness", "potion_fireres", "potion_breath", "xp_bottle",
    "terracotta_bricks", "dark_planks", "mire_grass", "mud", "red_sand", "mesa_clay", "dry_grass", "acacia_log", "acacia_leaves", "cactus", "vine", "reed", "lantern", "packed_path", "hay_bale", "copper_ore", "tin_ore",
    "terracotta_slab", "terracotta_stairs_n", "terracotta_stairs_e", "terracotta_stairs_s", "terracotta_stairs_w", "darkwood_slab", "darkwood_stairs_n", "darkwood_stairs_e", "darkwood_stairs_s", "darkwood_stairs_w",
    "raw_copper", "copper_ingot", "raw_tin", "tin_ingot", "bronze_ingot", "steel_ingot", "hydra_scale",
    "corn_seeds", "corn", "roasted_corn", "tomato_seeds", "tomato", "tomato_bread", "pumpkin_seeds", "pumpkin", "pumpkin_pie", "glowcap", "mushroom_stew",
    "potion_regen", "potion_haste", "potion_nightsight",
    "sapling", "blast_keg"
  ];

  /* Build tool and armour items + recipes from the tier tables. */
  (function () {
    for (var tierName in TIER_DEFS) {
      var td = TIER_DEFS[tierName];
      for (var tool in TOOL_NAMES) {
        ITEM_DEFS[tool + "_" + tierName] = { name: td.label + " " + TOOL_NAMES[tool].one, tool: tool, tierName: tierName, tier: td.lvl, speed: td.speed, dur: td.uses, dmg: td.dmg[tool] };
        ITEM_ORDER.push(tool + "_" + tierName);
      }
    }
    for (var aName in ARMOR_DEFS) {
      var ad = ARMOR_DEFS[aName];
      for (var piece in ARMOR_PIECES) {
        var pd = ARMOR_PIECES[piece];
        ITEM_DEFS[aName + "_" + piece] = { name: ad.label + " " + pd.name, armor: { slot: pd.slot, points: ad.points[piece] }, tierName: aName, dur: ad.uses[piece] };
        ITEM_ORDER.push(aName + "_" + piece);
      }
    }
  })();

  var RECIPES = [
    /* basics */
    { id: "planks", out: "planks", n: 4, need: { log: 1 }, station: null, cat: "basic" },
    { id: "sticks", out: "stick", n: 4, need: { planks: 2 }, station: null, cat: "basic" },
    { id: "workbench", out: "workbench", n: 1, need: { planks: 4 }, station: null, cat: "basic" },
    { id: "torches", out: "torch", n: 4, need: { stick: 1, coal: 1 }, station: null, cat: "basic" },
    { id: "torches_charcoal", out: "torch", n: 4, need: { stick: 1, charcoal: 1 }, station: null, cat: "basic", hideIf: "coal" },
    { id: "chest", out: "chest", n: 1, need: { planks: 8 }, station: null, cat: "basic" },
    { id: "furnace", out: "furnace", n: 1, need: { cobblestone: 8 }, station: null, cat: "basic" },
    { id: "bed", out: "bed", n: 1, need: { planks: 3, wool: 3 }, station: null, cat: "basic" },
    { id: "bricks", out: "stone_bricks", n: 4, need: { cobblestone: 4 }, station: null, cat: "build" },
    { id: "ember_bricks", out: "ember_bricks", n: 4, need: { emberstone: 4 }, station: "workbench", cat: "build" },
    { id: "pale_bricks", out: "pale_bricks", n: 4, need: { pale_stone: 4 }, station: "workbench", cat: "build" },
    { id: "voidstone", out: "voidstone", n: 2, need: { cobblestone: 4, coal: 1 }, station: "workbench", cat: "build" },
    { id: "gold_block", out: "gold_block", n: 1, need: { gold_ingot: 9 }, station: "workbench", cat: "build" },
    { id: "gem_block", out: "gem_block", n: 1, need: { diamond: 9 }, station: "workbench", cat: "build" },
    /* gear */
    { id: "sparkstone", out: "sparkstone", n: 1, need: { iron: 1, coal: 1 }, station: null, cat: "gear" },
    { id: "sparkstone_charcoal", out: "sparkstone", n: 1, need: { iron: 1, charcoal: 1 }, station: null, cat: "gear", hideIf: "coal" },
    { id: "bread", out: "bread", n: 1, need: { wheat: 3 }, station: null, cat: "food" },
    { id: "void_eye", out: "void_eye", n: 1, need: { diamond: 1, ember_quartz: 1, ember_core: 1 }, station: "workbench", cat: "gear" },
    /* expansion recipes */
    { id: "bronze_ingot", out: "bronze_ingot", n: 1, need: { copper_ingot: 1, tin_ingot: 1 }, station: "workbench", cat: "gear" },
    { id: "steel_ingot", out: "steel_ingot", n: 1, need: { iron: 2, coal: 1 }, station: "workbench", cat: "gear" },
    { id: "steel_ingot_charcoal", out: "steel_ingot", n: 1, need: { iron: 2, charcoal: 1 }, station: "workbench", cat: "gear", hideIf: "coal" },
    { id: "dark_planks", out: "dark_planks", n: 4, need: { acacia_log: 1 }, station: null, cat: "basic" },
    { id: "terracotta_bricks", out: "terracotta_bricks", n: 4, need: { mesa_clay: 4 }, station: "workbench", cat: "build" },
    { id: "lantern", out: "lantern", n: 1, need: { glass: 2, torch: 2, iron: 1 }, station: "workbench", cat: "build" },
    { id: "packed_path", out: "packed_path", n: 4, need: { dirt: 2, sand: 1 }, station: null, cat: "build" },
    { id: "hay_bale", out: "hay_bale", n: 1, need: { wheat: 4 }, station: null, cat: "build" },
    { id: "tomato_bread", out: "tomato_bread", n: 1, need: { tomato: 1, bread: 1 }, station: null, cat: "food" },
    { id: "pumpkin_pie", out: "pumpkin_pie", n: 1, need: { pumpkin: 1, wheat: 2, apple: 1 }, station: "workbench", cat: "food" },
    { id: "mushroom_stew", out: "mushroom_stew", n: 1, need: { glowcap: 2, wheat: 1 }, station: null, cat: "food" },
    { id: "blast_keg", out: "blast_keg", n: 1, need: { sand: 3, coal: 2, planks: 1 }, station: "workbench", cat: "build" },
    { id: "blast_keg_charcoal", out: "blast_keg", n: 1, need: { sand: 3, charcoal: 2, planks: 1 }, station: "workbench", cat: "build", hideIf: "coal" }
  ];
  (function () {
    function gearNeed(mat, matN, stickN) { var o = {}; o[mat] = matN; o.stick = stickN; return o; }
    for (var tierName in TIER_DEFS) {
      var td = TIER_DEFS[tierName];
      var st = tierName === "wood" ? null : "workbench";
      RECIPES.push({ id: "pick_" + tierName, out: "pick_" + tierName, n: 1, need: gearNeed(td.mat, 3, 2), station: st, cat: "tools" });
      RECIPES.push({ id: "axe_" + tierName, out: "axe_" + tierName, n: 1, need: gearNeed(td.mat, 3, 2), station: st, cat: "tools" });
      RECIPES.push({ id: "shovel_" + tierName, out: "shovel_" + tierName, n: 1, need: gearNeed(td.mat, 1, 2), station: st, cat: "tools" });
      RECIPES.push({ id: "sword_" + tierName, out: "sword_" + tierName, n: 1, need: gearNeed(td.mat, 2, 1), station: st, cat: "tools" });
      RECIPES.push({ id: "hoe_" + tierName, out: "hoe_" + tierName, n: 1, need: gearNeed(td.mat, 2, 2), station: st, cat: "tools" });
    }
    for (var aName in ARMOR_DEFS) {
      var ad = ARMOR_DEFS[aName];
      for (var piece in ARMOR_PIECES) {
        var pd = ARMOR_PIECES[piece];
        var an = {}; an[ad.mat] = pd.n;
        RECIPES.push({ id: aName + "_" + piece, out: aName + "_" + piece, n: 1, need: an, station: "workbench", cat: "armor" });
      }
    }
  })();

  RECIPES.push(
    { id: "enchanting_table", out: "enchanting_table", n: 1, need: { planks: 4, gold_ingot: 2, diamond: 1 }, station: "workbench", cat: "gear" },
    { id: "brewing_stand", out: "brewing_stand", n: 1, need: { cobblestone: 3, glass: 1, stick: 1 }, station: "workbench", cat: "gear" },
    { id: "lamp", out: "lamp", n: 1, need: { glass: 2, stick: 2, coal: 1 }, station: "workbench", cat: "build" },
    { id: "lamp_charcoal", out: "lamp", n: 1, need: { glass: 2, stick: 2, charcoal: 1 }, station: "workbench", cat: "build", hideIf: "coal" },
    { id: "lever", out: "lever", n: 1, need: { cobblestone: 1, stick: 1 }, station: null, cat: "basic" },
    { id: "sparkwire", out: "sparkwire", n: 6, need: { coal: 1, cobblestone: 1 }, station: null, cat: "basic" },
    { id: "sparkwire_charcoal", out: "sparkwire", n: 6, need: { charcoal: 1, cobblestone: 1 }, station: null, cat: "basic", hideIf: "coal" },
    { id: "pressure_plate", out: "pressure_plate", n: 1, need: { planks: 2 }, station: null, cat: "basic" },
    { id: "door", out: "door", n: 1, need: { planks: 4, iron: 1 }, station: "workbench", cat: "build" },
    { id: "piston", out: "piston", n: 1, need: { planks: 3, cobblestone: 2, iron: 1, sparkwire: 1 }, station: "workbench", cat: "build" },
    { id: "fishing_rod", out: "fishing_rod", n: 1, need: { stick: 3, string: 2 }, station: null, cat: "tools" },
    { id: "water_flask", out: "water_flask", n: 2, need: { glass: 1 }, station: null, cat: "gear" }
  );
  (function () {
    var mats = [["stone", "STONE"], ["cobblestone", "COBBLE"], ["planks", "PLANKS"], ["stone_bricks", "BRICKS"], ["terracotta_bricks", "TERRACOTTA"], ["dark_planks", "DARKWOOD"]];
    for (var m = 0; m < mats.length; m++) {
      var mat = mats[m][0], key = mats[m][1].toLowerCase();
      RECIPES.push({ id: key + "_slab", out: key + "_slab", n: 6, need: (function () { var o = {}; o[mat] = 3; return o; })(), station: mat === "planks" ? null : "workbench", cat: "build" });
      var dirs = ["n", "e", "s", "w"];
      for (var d = 0; d < 4; d++) RECIPES.push({ id: key + "_stairs_" + dirs[d], out: key + "_stairs_" + dirs[d], n: 4, need: (function () { var o = {}; o[mat] = 6; return o; })(), station: "workbench", cat: "build" });
    }
  })();

  /* Furnace smelting recipes. A furnace must be within five blocks. */
  var SMELT = [
    { id: "smelt_iron", in: "raw_iron", out: "iron", n: 1, cat: "smelt" },
    { id: "smelt_gold", in: "raw_gold", out: "gold_ingot", n: 1, cat: "smelt" },
    { id: "smelt_glass", in: "sand", out: "glass", n: 1, cat: "smelt" },
    { id: "smelt_stone", in: "cobblestone", out: "stone", n: 1, cat: "smelt" },
    { id: "smelt_charcoal", in: "log", out: "charcoal", n: 1, cat: "smelt" },
    { id: "smelt_pork", in: "raw_pork", out: "cooked_pork", n: 1, cat: "smelt" },
    { id: "smelt_beef", in: "raw_beef", out: "steak", n: 1, cat: "smelt" },
    { id: "smelt_mutton", in: "raw_mutton", out: "cooked_mutton", n: 1, cat: "smelt" },
    { id: "smelt_chicken", in: "raw_chicken", out: "cooked_chicken", n: 1, cat: "smelt" },
    { id: "smelt_apple", in: "apple", out: "roasted_apple", n: 1, cat: "smelt" },
    { id: "smelt_emberstone", in: "emberstone", out: "ember_bricks", n: 1, cat: "smelt" },
    { id: "smelt_fish", in: "raw_fish", out: "cooked_fish", n: 1, cat: "smelt" },
    { id: "smelt_copper", in: "raw_copper", out: "copper_ingot", n: 1, cat: "smelt" },
    { id: "smelt_tin", in: "raw_tin", out: "tin_ingot", n: 1, cat: "smelt" },
    { id: "smelt_corn", in: "corn", out: "roasted_corn", n: 1, cat: "smelt" }
  ];
  ITEM_DEFS.stone = { name: "Stone", block: B.STONE, tile: T.STONE };
  ITEM_DEFS.ember_quartz_ore = { name: "Ember Quartz Ore", block: B.EMBERQUARTZ, tile: T.EMBERQUARTZ };
  ITEM_ORDER.splice(ITEM_ORDER.indexOf("cobblestone") + 1, 0, "stone", "gold_ore", "diamond_ore");
  ITEM_ORDER.splice(ITEM_ORDER.indexOf("emberstone") + 1, 0, "ember_quartz_ore");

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

  /* kind: "overworld" (default), "ember" (Emberdepths) or "void" (Pale Void). */
  function generateOverworld(seed) {
    seed = (seed >>> 0) || 1;
    var w = { kind: "overworld", seed: seed, data: new Uint8Array(WX * WY * WZ), edits: [], spawn: { x: 48.5, y: 26, z: 49.5 }, heights: new Int16Array(WX * WZ), biome: new Uint8Array(WX * WZ), lootChests: [] };
    var rnd = mulberry32(seed ^ 0x9e3779b9);
    var x, y, z, h, b;
    var heights = w.heights;
    for (z = 0; z < WZ; z++) for (x = 0; x < WX; x++) heights[x + z * WX] = rawHeight(x, z, seed);
    function H(x, z) { x = clamp(x, 0, WX - 1); z = clamp(z, 0, WZ - 1); return heights[x + z * WX]; }

    /* biomes: 0 ocean, 1 plains/forest, 2 desert, 3 snowy, 4 mountain, 5 mirewood swamp, 6 amber mesa, 7 golden savanna */
    var biome = w.biome;
    function inBlob(cx, cz, r, x2, z2, wob) {
      var dxb = x2 - cx, dzb = z2 - cz, rr = r * (1 + 0.16 * Math.sin(Math.atan2(dzb, dxb) * 3 + wob));
      return Math.hypot(dxb, dzb) < rr;
    }
    var BIOME_SPOTS = { swamp: { x: 30, z: 29, r: 10.5, id: 5 }, mesa: { x: 64, z: 65, r: 12, id: 6 }, savanna: { x: 28, z: 56, r: 10.5, id: 7 } };
    w.biomeSpots = BIOME_SPOTS;
    for (z = 0; z < WZ; z++) for (x = 0; x < WX; x++) {
      h = heights[x + z * WX];
      var temp = fbm2(x * 0.021 + 11.3, z * 0.021 + 4.6, seed + 501, 2);
      var humid = fbm2(x * 0.024 + 2.1, z * 0.024 + 9.4, seed + 577, 2);
      var bi = 1;
      if (h <= SY + 1) bi = 0;
      else if (h >= 31) bi = 4;
      else if (temp < -0.06) bi = 3;
      else if (temp > 0.08 && humid < 0.12) bi = 2;
      /* three guaranteed patches so every seed has a swamp, a mesa and a savanna near spawn */
      if (bi !== 0 && bi !== 4) {
        if (inBlob(BIOME_SPOTS.swamp.x, BIOME_SPOTS.swamp.z, BIOME_SPOTS.swamp.r, x, z, 1.3)) bi = 5;
        else if (inBlob(BIOME_SPOTS.mesa.x, BIOME_SPOTS.mesa.z, BIOME_SPOTS.mesa.r, x, z, 0.4)) bi = 6;
        else if (inBlob(BIOME_SPOTS.savanna.x, BIOME_SPOTS.savanna.z, BIOME_SPOTS.savanna.r, x, z, 2.2)) bi = 7;
      }
      biome[x + z * WX] = bi;
    }
    /* the swamp sits in a shallow basin: low noise makes muddy pools and creeks */
    for (z = 0; z < WZ; z++) for (x = 0; x < WX; x++) {
      if (biome[x + z * WX] !== 5) continue;
      var hs = heights[x + z * WX];
      var pool = noise2(x * 0.17 + 3.4, z * 0.17 + 8.1, seed + 811);
      var want = SY + 1 + Math.round(pool * 2.2 + 0.9);
      heights[x + z * WX] = clamp(Math.round(lerp(hs, Math.min(hs, want), 0.82)), SY - 2, WY - 10);
    }

    /* columns */
    for (z = 0; z < WZ; z++) for (x = 0; x < WX; x++) {
      h = heights[x + z * WX];
      var bi2 = biome[x + z * WX];
      var rocky = bi2 === 4;
      var top = (bi2 === 5) ? (h <= SY ? B.MUD : B.SWAMP_GRASS) : bi2 === 6 ? B.MESA_SAND : bi2 === 7 ? B.SAVANNA_GRASS : (h <= SY + 1) ? B.SAND : bi2 === 2 ? B.SAND : bi2 === 3 ? B.SNOW : rocky ? B.STONE : B.GRASS;
      for (y = 0; y <= h; y++) {
        if (y === 0) b = B.BEDROCK;
        else if (y === h) b = top;
        else if (bi2 === 5) b = (y >= h - 3) ? B.MUD : B.STONE;
        else if (bi2 === 6) b = (y >= h - 6) ? ((y % 2 === 0) ? B.MESA_CLAY : B.MESA_SAND) : B.STONE;
        else if (y >= h - 3) b = (h <= SY + 1 || bi2 === 2) ? B.SAND : rocky ? B.STONE : B.DIRT;
        else b = B.STONE;
        w.data[idx(x, y, z)] = b;
      }
      for (y = h + 1; y <= (bi2 === 5 && h > SY ? h : SY); y++) w.data[idx(x, y, z)] = B.WATER;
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
    /* ore seams on the chamber walls: coal, iron, gold and an early diamond */
    var chamberOres = [B.COAL, B.IRON, B.COAL, B.GOLD_ORE, B.IRON, B.COAL, B.IRON, B.COAL, B.GOLD_ORE];
    for (i = 0; i < 9; i++) {
      var sx = chamberX - 2 + (i % 3), sy = chamberFloor + 1 + (i % 2), sz2 = chamberZ - 3;
      if (inBounds(sx, sy, sz2) && getRaw(w, sx, sy, sz2) === B.STONE) w.data[idx(sx, sy, sz2)] = chamberOres[i];
    }
    if (inBounds(chamberX + 2, chamberFloor + 1, chamberZ - 2) && getRaw(w, chamberX + 2, chamberFloor + 1, chamberZ - 2) === B.STONE) w.data[idx(chamberX + 2, chamberFloor + 1, chamberZ - 2)] = B.DIAMOND_ORE;
    /* early arcanite seam beside the chamber, so enchanters can start without deep mining */
    [[chamberX + 1, chamberFloor + 1, chamberZ - 3], [chamberX, chamberFloor + 2, chamberZ - 3], [chamberX - 1, chamberFloor + 2, chamberZ - 3]].forEach(function (c) {
      if (inBounds(c[0], c[1], c[2]) && getRaw(w, c[0], c[1], c[2]) !== B.AIR) w.data[idx(c[0], c[1], c[2])] = B.ARCANITE_ORE;
    });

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
      if (Math.abs(tx2 - 36) < 10 && Math.abs(tz2 - 41) < 10) continue;
      var bi3 = biome[tx2 + tz2 * WX];
      if (bi3 === 2) continue;
      if (bi3 === 3 && rnd() > 0.45) continue;
      var gh2 = H(tx2, tz2);
      if (gh2 <= SY + 1 || gh2 >= 29) continue;
      if (Math.abs(H(tx2 + 1, tz2) - gh2) > 1 || Math.abs(H(tx2, tz2 + 1) - gh2) > 1) continue;
      if (getRaw(w, tx2, gh2, tz2) !== B.GRASS) continue;
      var ok = true;
      for (var k = 0; k < trees.length; k++) if (Math.hypot(tx2 - trees[k][0], tz2 - trees[k][1]) < 5.5) { ok = false; break; }
      if (!ok) continue;
      if (treeAt(tx2, tz2, 4 + Math.floor(rnd() * 3), false)) { trees.push([tx2, tz2]); treeCount++; }
    }

    /* golden savanna: flat-topped acacia trees */
    function acaciaAt(tx, tz) {
      if (tx < 3 || tx >= WX - 3 || tz < 3 || tz >= WZ - 3) return false;
      var ground = topSolidY(w, tx, tz);
      if (ground < 0 || getRaw(w, tx, ground, tz) !== B.SAVANNA_GRASS) return false;
      var th = 4 + Math.floor(rnd() * 2), topY = ground + th;
      for (y = ground + 1; y <= topY; y++) setRaw(w, tx, y, tz, B.ACACIA_LOG);
      var bdir = rnd() < 0.5 ? 1 : -1;
      if (inBounds(tx + bdir, topY, tz)) setRaw(w, tx + bdir, topY, tz, B.ACACIA_LOG);
      for (var ax = -3; ax <= 3; ax++) for (var az = -3; az <= 3; az++) {
        var dd2 = Math.abs(ax) + Math.abs(az);
        if (dd2 > 4) continue;
        for (var layer = 0; layer < 2; layer++) {
          if (layer === 1 && dd2 > 1 && dd2 !== 3) continue;
          var lyy = topY + (layer === 0 ? (dd2 > 2 ? 1 : 0) : 1);
          var fx2 = tx + ax, fz2 = tz + az;
          if (inBounds(fx2, lyy, fz2) && getRaw(w, fx2, lyy, fz2) === B.AIR) setRaw(w, fx2, lyy, fz2, B.ACACIA_LEAVES);
        }
      }
      return true;
    }
    var acaciaMade = 0;
    for (var at = 0; at < 3000 && acaciaMade < 8; at++) {
      var axx = 6 + Math.floor(rnd() * (WX - 12)), azz = 6 + Math.floor(rnd() * (WZ - 12));
      if (biome[axx + azz * WX] !== 7) continue;
      if (Math.hypot(axx - 28, azz - 56) < 6) continue;
      if (acaciaAt(axx, azz)) acaciaMade++;
    }
    /* mirewood swamp: mossy trees with hanging vines, reeds and glowcaps */
    var swampTrees = 0;
    for (var st = 0; st < 3000 && swampTrees < 12; st++) {
      var stx = 5 + Math.floor(rnd() * (WX - 10)), stz = 5 + Math.floor(rnd() * (WZ - 10));
      if (biome[stx + stz * WX] !== 5) continue;
      if (Math.hypot(stx - 30, stz - 29) < 6) continue;
      var sgyc = topSolidY(w, stx, stz);
      if (sgyc <= SY + 1 || getRaw(w, stx, sgyc, stz) !== B.SWAMP_GRASS) continue;
      if (getRaw(w, stx, sgyc + 1, stz) !== B.AIR) continue;
      var sth = 4 + Math.floor(rnd() * 2), stop = sgyc + sth;
      for (y = sgyc + 1; y <= stop; y++) setRaw(w, stx, y, stz, B.LOG);
      for (var sl = 0; sl < 3; sl++) {
        var sdy = sl === 2 ? 1 : 0, srad = sl < 2 ? 2 : 1;
        for (var sx = -srad; sx <= srad; sx++) for (var sz = -srad; sz <= srad; sz++) {
          if (Math.abs(sx) === srad && Math.abs(sz) === srad && sl > 0) continue;
          var lxx = stx + sx, lyy2 = stop + sdy, lzz = stz + sz;
          if (inBounds(lxx, lyy2, lzz) && getRaw(w, lxx, lyy2, lzz) === B.AIR) setRaw(w, lxx, lyy2, lzz, B.LEAVES);
        }
      }
      setRaw(w, stx, stop + 1, stz, B.LEAVES);
      for (var vv2 = 0; vv2 < 7; vv2++) {
        var vang = rnd(0, 6.28), vr = 2 + Math.floor(rnd() * 2);
        var vx2 = stx + Math.round(Math.cos(vang) * vr), vz2 = stz + Math.round(Math.sin(vang) * vr);
        var vlen = 1 + Math.floor(rnd() * 3);
        for (var vl = 0; vl < vlen; vl++) {
          var vy2 = stop + 1 - vl;
          if (inBounds(vx2, vy2, vz2) && getRaw(w, vx2, vy2, vz2) === B.AIR) setRaw(w, vx2, vy2, vz2, B.VINE);
        }
      }
      swampTrees++;
    }
    /* swamp floor: reeds and glowcaps on mire grass */
    for (z = 8; z < WZ - 8; z++) for (x = 8; x < WX - 8; x++) {
      if (biome[x + z * WX] !== 5) continue;
      if (rnd() > 0.22) continue;
      var wgy = topSolidY(w, x, z);
      if (wgy < 0 || getRaw(w, x, wgy, z) !== B.SWAMP_GRASS) continue;
      if (getRaw(w, x, wgy + 1, z) !== B.AIR) continue;
      var swPick = rnd();
      if (swPick < 0.55) setRaw(w, x, wgy + 1, z, B.REED); else if (swPick < 0.93) setRaw(w, x, wgy + 1, z, B.GLOWCAP);
    }
    /* cactus in the amber mesa */
    var cactusMade = 0;
    for (var ct2 = 0; ct2 < 2500 && cactusMade < 18; ct2++) {
      var cxx2 = 6 + Math.floor(rnd() * (WX - 12)), czz2 = 6 + Math.floor(rnd() * (WZ - 12));
      if (biome[cxx2 + czz2 * WX] !== 6) continue;
      if (Math.hypot(cxx2 - 64, czz2 - 65) < 7) continue;
      var cgy = topSolidY(w, cxx2, czz2);
      if (cgy < 0 || getRaw(w, cxx2, cgy, czz2) !== B.MESA_SAND) continue;
      var chh = 1 + Math.floor(rnd() * 3), placedC = true;
      for (var cy2 = 1; cy2 <= chh; cy2++) if (getRaw(w, cxx2, cgy + cy2, czz2) !== B.AIR) placedC = false;
      if (!placedC) continue;
      for (var cy3 = 1; cy3 <= chh; cy3++) setRaw(w, cxx2, cgy + cy3, czz2, B.CACTUS);
      cactusMade++;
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

    /* extra deep ores: gold, diamond and voidstone seams in the stone layer */
    for (z = 2; z < WZ - 3; z += 2) for (x = 2; x < WX - 3; x += 2) {
      h = heights[x + z * WX];
      for (y = 2; y < Math.min(h - 2, 24); y += 2) {
        if (w.data[idx(x, y, z)] !== B.STONE) continue;
        var gv = noise3(x * 0.2 + 41, y * 0.24 + 7, z * 0.2 + 13, seed + 401);
        var dv = noise3(x * 0.23 + 23, y * 0.26 + 31, z * 0.23 + 5, seed + 433);
        var vv = noise3(x * 0.19 + 53, y * 0.22 + 17, z * 0.19 + 29, seed + 467);
        var av = noise3(x * 0.21 + 71, y * 0.23 + 43, z * 0.21 + 59, seed + 491);
        var cuv = noise3(x * 0.24 + 83, y * 0.25 + 11, z * 0.24 + 37, seed + 521);
        var tiv = noise3(x * 0.26 + 97, y * 0.27 + 19, z * 0.26 + 61, seed + 547);
        if (cuv > 0.56 && cuv < 0.72 && y < 27) {
          if (w.data[idx(x, y, z)] === B.STONE) w.data[idx(x, y, z)] = B.COPPER_ORE;
          if (x + 1 < WX && w.data[idx(x + 1, y, z)] === B.STONE) w.data[idx(x + 1, y, z)] = B.COPPER_ORE;
          if (z + 1 < WZ && y + 1 < 27 && w.data[idx(x, y + 1, z + 1)] === B.STONE) w.data[idx(x, y + 1, z + 1)] = B.COPPER_ORE;
        } else if (tiv > 0.6 && tiv < 0.75 && y < 20) {
          if (w.data[idx(x, y, z)] === B.STONE) w.data[idx(x, y, z)] = B.TIN_ORE;
          if (y + 1 < 20 && w.data[idx(x, y + 1, z)] === B.STONE) w.data[idx(x, y + 1, z)] = B.TIN_ORE;
          if (x + 1 < WX && w.data[idx(x + 1, y, z)] === B.STONE) w.data[idx(x + 1, y, z)] = B.TIN_ORE;
        } else if (gv > 0.8 && gv < 0.88 && y < 16) {
          if (w.data[idx(x, y, z)] === B.STONE) w.data[idx(x, y, z)] = B.GOLD_ORE;
          if (x + 1 < WX && w.data[idx(x + 1, y, z)] === B.STONE) w.data[idx(x + 1, y, z)] = B.GOLD_ORE;
        } else if (dv > 0.83 && y < 10) {
          if (w.data[idx(x, y, z)] === B.STONE) w.data[idx(x, y, z)] = B.DIAMOND_ORE;
          if (y + 1 < 10 && w.data[idx(x, y + 1, z)] === B.STONE) w.data[idx(x, y + 1, z)] = B.DIAMOND_ORE;
        } else if (av > 0.78 && y < 15) {
          if (w.data[idx(x, y, z)] === B.STONE) w.data[idx(x, y, z)] = B.ARCANITE_ORE;
          if (x + 1 < WX && w.data[idx(x + 1, y, z)] === B.STONE) w.data[idx(x + 1, y, z)] = B.ARCANITE_ORE;
        } else if (vv > 0.8 && y < 7) {
          if (w.data[idx(x, y, z)] === B.STONE) w.data[idx(x, y, z)] = B.VOIDSTONE;
          if (x + 1 < WX && w.data[idx(x + 1, y, z)] === B.STONE) w.data[idx(x + 1, y, z)] = B.VOIDSTONE;
          if (z + 1 < WZ && w.data[idx(x, y, z + 1)] === B.STONE) w.data[idx(x, y, z + 1)] = B.VOIDSTONE;
        }
      }
    }

    /* guaranteed copper and tin outcrop south-east of the trailhead, so bronze is reachable early */
    (function () {
      var ox = 53, oz = 58, oy = topSolidY(w, ox, oz);
      var cells2 = [[0, 1, 0, "cu"], [1, 1, 0, "cu"], [0, 2, 0, "ti"], [0, 1, 1, "cu"], [-1, 1, 0, "ti"], [0, 1, -1, "cu"], [1, 1, 1, "ti"], [0, 0, 0, "cu"]];
      for (var oi2 = 0; oi2 < cells2.length; oi2++) {
        var c2 = cells2[oi2], px2 = ox + c2[0], pz2 = oz + c2[2];
        var py2 = oi2 === cells2.length - 1 ? topSolidY(w, px2, pz2) : oy + c2[1];
        if (!inBounds(px2, py2, pz2)) continue;
        var curO = getRaw(w, px2, py2, pz2);
        if (curO === B.AIR || curO === B.LEAVES || (oi2 === cells2.length - 1 && curO === B.GRASS)) setRaw(w, px2, py2, pz2, c2[3] === "cu" ? B.COPPER_ORE : B.TIN_ORE);
      }
    })();

    /* Pale Shrine: a ruined platform south-west of the trailhead with the Void portal frame and altar.
       Every seed has it at the same place so hints can point to it. */
    (function () {
      var sx0 = 24, sz0 = 70, gyS = SY + 3;
      for (var dz = -5; dz <= 5; dz++) for (var dx = -5; dx <= 5; dx++) {
        var hh = rawHeight(sx0 + dx, sz0 + dz, seed);
        if (Math.abs(dx) <= 4 && Math.abs(dz) <= 4 && hh > gyS) gyS = hh;
      }
      for (var dz2 = -5; dz2 <= 5; dz2++) for (var dx2 = -5; dx2 <= 5; dx2++) {
        var cxx = sx0 + dx2, czz = sz0 + dz2;
        if (cxx < 1 || czz < 1 || cxx >= WX - 1 || czz >= WZ - 1) continue;
        var inner = Math.abs(dx2) <= 4 && Math.abs(dz2) <= 4;
        for (var yy = gyS + 1; yy <= gyS + 9 && yy < WY; yy++) w.data[idx(cxx, yy, czz)] = B.AIR;
        if (inner) {
          for (var fy = gyS - 4; fy <= gyS; fy++) {
            if (fy < 1) continue;
            var cur = w.data[idx(cxx, fy, czz)];
            if (fy === gyS) w.data[idx(cxx, fy, czz)] = B.BRICKS;
            else if (cur === B.AIR || cur === B.WATER) w.data[idx(cxx, fy, czz)] = B.STONE;
          }
        } else {
          for (var wy = SY; wy <= gyS; wy++) if (w.data[idx(cxx, wy, czz)] === B.WATER || w.data[idx(cxx, wy, czz)] === B.AIR) w.data[idx(cxx, wy, czz)] = B.DIRT;
          w.data[idx(cxx, gyS, czz)] = B.GRASS;
          for (var cy2 = gyS + 1; cy2 <= gyS + 3; cy2++) if (cy2 < WY) w.data[idx(cxx, cy2, czz)] = B.AIR;
        }
        heights[cxx + czz * WX] = gyS; biome[cxx + czz * WX] = 1;
      }
      /* pedestal and altar */
      for (var pz = -1; pz <= 1; pz++) for (var px2 = -1; px2 <= 1; px2++) {
        w.data[idx(sx0 + px2, gyS, sz0 + pz)] = (px2 === 0 && pz === 0) ? B.PALE_BRICKS : B.BRICKS;
      }
      w.data[idx(sx0, gyS + 1, sz0)] = B.PALE_ALTAR;
      /* four corner pillars with glowing emberlights */
      [[-3, -3], [3, -3], [-3, 3], [3, 3]].forEach(function (c) {
        for (var py2 = 1; py2 <= 3; py2++) w.data[idx(sx0 + c[0], gyS + py2, sz0 + c[1])] = B.VOIDSTONE;
        w.data[idx(sx0 + c[0], gyS + 4, sz0 + c[1])] = B.EMBERLIGHT;
      });
      /* portal frame (4 wide, 5 tall) on the north side of the platform, bottom row flush with the floor so you can walk in */
      var fz = sz0 - 4, fx0 = sx0 - 2;
      for (var rxx = 0; rxx <= 3; rxx++) for (var ryy = 0; ryy <= 4; ryy++) {
        var edgeF = (rxx === 0 || rxx === 3 || ryy === 0 || ryy === 4);
        var bx4 = fx0 + rxx, by4 = gyS + ryy;
        w.data[idx(bx4, by4, fz)] = edgeF ? B.VOIDSTONE : (ryy === 0 ? B.BRICKS : B.AIR);
      }
      /* a chest with supplies tucked beside the altar */
      w.data[idx(sx0 + 2, gyS + 1, sz0 + 2)] = B.CHEST;
      w.lootChests.push([sx0 + 2, gyS + 1, sz0 + 2, "shrine"]);
      w.shrine = { x: sx0, z: sz0, y: gyS, frame: { x0: fx0, x1: fx0 + 3, y0: gyS, y1: gyS + 4, z: fz }, portal: { x0: fx0 + 1, x1: fx0 + 2, y0: gyS + 1, y1: gyS + 3, z: fz } };
    })();

    /* Trailside village west of the trailhead: a well, four huts with workstations and four traders. */
    (function () {
      var vx = 36, vz = 41, R = 7;
      var gyV = 0;
      for (var dz = -R; dz <= R; dz++) for (var dx = -R; dx <= R; dx++) {
        var hh = rawHeight(vx + dx, vz + dz, seed); if (hh > gyV && hh <= 29) gyV = hh;
      }
      gyV = clamp(gyV, SY + 2, 27);
      for (var dz2 = -R; dz2 <= R; dz2++) for (var dx2 = -R; dx2 <= R; dx2++) {
        if (Math.abs(dx2) === R && Math.abs(dz2) === R) continue;
        var cxx = vx + dx2, czz = vz + dz2;
        if (cxx < 2 || czz < 2 || cxx >= WX - 2 || czz >= WZ - 2) continue;
        for (var yy = gyV + 1; yy <= gyV + 9 && yy < WY; yy++) w.data[idx(cxx, yy, czz)] = B.AIR;
        for (var fy = gyV - 3; fy <= gyV; fy++) {
          if (fy < 1) continue;
          var cc = w.data[idx(cxx, fy, czz)];
          if (fy === gyV) {
            var path = (Math.abs(dx2) <= 1 && Math.abs(dz2) <= 1) || (Math.abs(dx2) + Math.abs(dz2) <= 4 && (dx2 === 0 || dz2 === 0));
            w.data[idx(cxx, fy, czz)] = path ? B.COBBLE : B.GRASS;
          } else if (cc === B.AIR || cc === B.WATER || cc === B.LEAVES || cc === B.LOG) w.data[idx(cxx, fy, czz)] = B.DIRT;
        }
        heights[cxx + czz * WX] = gyV; biome[cxx + czz * WX] = 1;
      }
      function put(x, y, z, b) { if (inBounds(x, y, z)) w.data[idx(x, y, z)] = b; }
      function fillB(x0, y0, z0, x1, y1, z1, b) { for (var y = y0; y <= y1; y++) for (var z = z0; z <= z1; z++) for (var x = x0; x <= x1; x++) put(x, y, z, b); }
      /* well */
      for (var wx = -1; wx <= 1; wx++) for (var wz = -1; wz <= 1; wz++) {
        put(vx + wx, gyV, vz + wz, (wx === 0 && wz === 0) ? B.WATER : B.COBBLE);
        put(vx + wx, gyV - 1, vz + wz, B.COBBLE);
      }
      put(vx, gyV - 1, vz, B.WATER);
      [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(function (c) { put(vx + c[0], gyV + 1, vz + c[1], B.LOG); put(vx + c[0], gyV + 2, vz + c[1], B.LOG); put(vx + c[0], gyV + 3, vz + c[1], B.LAMP_OFF); });
      /* huts: doorSide = the wall facing the well. */
      function hut(hx, hz, doorSide, roofB, station) {
        var x0 = hx, z0 = hz, x1 = hx + 4, z1 = hz + 4;
        fillB(x0, gyV + 1, z0, x1, gyV + 5, z1, B.AIR);
        fillB(x0, gyV, z0, x1, gyV, z1, B.PLANKS);
        for (var y = gyV + 1; y <= gyV + 3; y++) {
          for (var x = x0; x <= x1; x++) { put(x, y, z0, B.PLANKS); put(x, y, z1, B.PLANKS); }
          for (var z = z0; z <= z1; z++) { put(x0, y, z, B.PLANKS); put(x1, y, z, B.PLANKS); }
        }
        [[x0, z0], [x0, z1], [x1, z0], [x1, z1]].forEach(function (c) { for (var y2 = gyV + 1; y2 <= gyV + 3; y2++) put(c[0], y2, c[1], B.LOG); });
        fillB(x0 - 1, gyV + 4, z0 - 1, x1 + 1, gyV + 4, z1 + 1, roofB);
        /* windows */
        put(x0 + 2, gyV + 2, z0, B.GLASS); put(x0 + 2, gyV + 2, z1, B.GLASS); put(x0, gyV + 2, z0 + 2, B.GLASS); put(x1, gyV + 2, z0 + 2, B.GLASS);
        /* doorway */
        var dxo, dzo;
        if (doorSide === "n") { dxo = x0 + 2; dzo = z0; } else if (doorSide === "s") { dxo = x0 + 2; dzo = z1; } else if (doorSide === "w") { dxo = x0; dzo = z0 + 2; } else { dxo = x1; dzo = z0 + 2; }
        put(dxo, gyV + 1, dzo, B.DOOR_CLOSED); put(dxo, gyV + 2, dzo, B.AIR);
        if (station) put(station[0], gyV + 1, station[1], station[2]);
      }
      hut(vx - 6, vz - 6, "s", B.BRICKS, [vx - 4, vz - 4, B.ENCHANT_TABLE]);
      hut(vx + 2, vz - 6, "s", B.PLANKS, [vx + 4, vz - 4, B.BREW_STAND]);
      hut(vx - 6, vz + 2, "n", B.PLANKS, [vx - 4, vz + 4, B.FURNACE]);
      put(vx - 3, gyV + 1, vz + 4, B.WORKBENCH);
      hut(vx + 2, vz + 2, "n", B.BRICKS, [vx + 4, vz + 4, B.WORKBENCH]);
      put(vx + 3, gyV + 1, vz + 4, B.CHEST);
      w.village = { x: vx, z: vz, y: gyV };
      w.npcs = [
        { kind: "trader", name: "Mira", x: vx - 2.5, z: vz + 0.5, y: gyV + 1 },
        { kind: "smith", name: "Bran", x: vx + 2.5, z: vz - 1.5, y: gyV + 1 },
        { kind: "brewer", name: "Nessa", x: vx - 1.5, z: vz + 2.5, y: gyV + 1 },
        { kind: "enchanter", name: "Fen", x: vx + 2.5, z: vz + 2.5, y: gyV + 1 }
      ];
    })();

    /* ---- expansion structures: bog stilt hut, mesa vault, savanna lodge, wayfarer camp ---- */
    (function () {
      function put(x2, y2, z2, b2) { if (inBounds(x2, y2, z2)) w.data[idx(x2, y2, z2)] = b2; }
      function fillB(x0, y0, z0, x1, y1, z1, b2) { for (var yy = y0; yy <= y1; yy++) for (var zz = z0; zz <= z1; zz++) for (var xx = x0; xx <= x1; xx++) put(xx, yy, zz, b2); }
      function makePad(cx, cz, r, y, topB, underB, biId) {
        for (var zz = cz - r; zz <= cz + r; zz++) for (var xx = cx - r; xx <= cx + r; xx++) {
          if (xx < 1 || zz < 1 || xx >= WX - 1 || zz >= WZ - 1) continue;
          put(xx, y, zz, topB);
          for (var yy = y - 1; yy >= y - 2; yy--) { var c0 = getRaw(w, xx, yy, zz); if (c0 === B.AIR || c0 === B.WATER || c0 === B.LEAVES || c0 === B.LOG || (DEFS[c0] && (DEFS[c0].plant || DEFS[c0].cross))) put(xx, yy, zz, underB); }
          for (var y2 = y + 1; y2 <= y + 7 && y2 < WY; y2++) put(xx, y2, zz, B.AIR);
          heights[xx + zz * WX] = y;
          if (biId) biome[xx + zz * WX] = biId;
        }
      }

      /* 1. Mirewood bog hut on stilts */
      (function () {
        var cx = 30, cz = 29, gy = topSolidY(w, cx, cz), y0 = Math.max(gy, SY + 1) + 1;
        makePad(cx, cz, 4, y0, B.DARK_PLANKS, B.LOG, 5);
        [[-4, -4], [4, -4], [-4, 4], [4, 4], [0, -4], [0, 4], [-4, 0], [4, 0]].forEach(function (s) {
          for (var sy = y0 - 1; sy >= y0 - 8 && sy > 0; sy--) { var c0 = getRaw(w, cx + s[0], sy, cz + s[1]); if (sy < y0 - 1 && c0 !== B.AIR && c0 !== B.WATER) break; put(cx + s[0], sy, cz + s[1], B.LOG); }
        });
        for (var hy = y0 + 1; hy <= y0 + 3; hy++) {
          for (var hx = -2; hx <= 2; hx++) {
            put(cx + hx, hy, cz - 2, (hx === 0 && hy <= y0 + 2) ? B.AIR : B.DARK_PLANKS);
            put(cx + hx, hy, cz + 2, (Math.abs(hx) === 1 && hy === y0 + 2) ? B.GLASS : B.DARK_PLANKS);
          }
          for (var hz = -2; hz <= 2; hz++) {
            put(cx - 2, hy, cz + hz, (hz === 0 && hy === y0 + 2) ? B.GLASS : B.DARK_PLANKS);
            put(cx + 2, hy, cz + hz, (hz === 0 && hy === y0 + 2) ? B.GLASS : B.DARK_PLANKS);
          }
        }
        fillB(cx - 3, y0 + 4, cz - 3, cx + 3, y0 + 4, cz + 3, B.DARK_PLANKS);
        put(cx, y0 + 5, cz, B.LANTERN);
        put(cx - 3, y0 + 1, cz - 3, B.LANTERN); put(cx + 3, y0 + 1, cz + 3, B.LANTERN);
        put(cx + 1, y0 + 1, cz + 1, B.BREW_STAND);
        put(cx - 1, y0 + 1, cz + 1, B.CHEST);
        w.lootChests.push([cx - 1, y0 + 1, cz + 1, "bog"]);
        w.bog = { x: cx, z: cz, y: y0 + 1 };
      })();

      /* 2. Amber mesa vault: a terracotta hall with banded clay pillars */
      (function () {
        var cx = 64, cz = 65, gy = topSolidY(w, cx, cz), y0 = Math.max(gy, SY + 2);
        makePad(cx, cz, 5, y0, B.MESA_SAND, B.MESA_CLAY, 6);
        fillB(cx - 3, y0, cz - 3, cx + 3, y0, cz + 3, B.TERRACOTTA_BRICKS);
        fillB(cx - 2, y0 + 1, cz - 2, cx + 2, y0 + 4, cz + 2, B.AIR);
        for (var hy = y0 + 1; hy <= y0 + 4; hy++) {
          for (var hx = -3; hx <= 3; hx++) {
            put(cx + hx, hy, cz - 3, B.TERRACOTTA_BRICKS);
            put(cx + hx, hy, cz + 3, (hx === 0 && hy <= y0 + 2) ? B.AIR : ((Math.abs(hx) === 2 && hy === y0 + 3) ? B.LANTERN : B.TERRACOTTA_BRICKS));
          }
          for (var hz = -3; hz <= 3; hz++) {
            put(cx - 3, hy, cz + hz, (hz === 0 && hy === y0 + 3) ? B.GLASS : B.TERRACOTTA_BRICKS);
            put(cx + 3, hy, cz + hz, (hz === 0 && hy === y0 + 3) ? B.GLASS : B.TERRACOTTA_BRICKS);
          }
        }
        fillB(cx - 3, y0 + 5, cz - 3, cx + 3, y0 + 5, cz + 3, B.TERRACOTTA_BRICKS);
        [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, -3], [0, 3], [-3, 0], [3, 0]].forEach(function (c) { put(cx + c[0], y0 + 6, cz + c[1], B.MESA_CLAY); });
        put(cx, y0 + 6, cz, B.LANTERN);
        put(cx - 2, y0 + 1, cz - 2, B.COPPER_ORE); put(cx + 2, y0 + 1, cz - 2, B.TIN_ORE); put(cx - 2, y0 + 2, cz - 2, B.COPPER_ORE);
        put(cx + 1, y0 + 1, cz - 2, B.CHEST);
        w.lootChests.push([cx + 1, y0 + 1, cz - 2, "mesa"]);
        w.mesa = { x: cx, z: cz, y: y0 + 1 };
      })();

      /* 3. Golden savanna lodge: open shelter, hay bales and a crop patch */
      (function () {
        var cx = 28, cz = 56, gy = topSolidY(w, cx, cz), y0 = Math.max(gy, SY + 2);
        makePad(cx, cz, 5, y0, B.SAVANNA_GRASS, B.DIRT, 7);
        fillB(cx - 2, y0, cz - 1, cx + 2, y0, cz + 2, B.PACKED_PATH);
        [[-3, -2], [3, -2], [-3, 3], [3, 3], [0, -2], [0, 3]].forEach(function (c) { for (var py = 1; py <= 3; py++) put(cx + c[0], y0 + py, cz + c[1], B.ACACIA_LOG); });
        fillB(cx - 4, y0 + 4, cz - 3, cx + 4, y0 + 4, cz + 4, B.DARK_PLANKS);
        put(cx - 4, y0 + 5, cz - 3, B.LANTERN); put(cx + 4, y0 + 5, cz + 4, B.LANTERN);
        put(cx - 2, y0 + 1, cz + 1, B.CHEST); w.lootChests.push([cx - 2, y0 + 1, cz + 1, "savanna"]);
        put(cx + 2, y0 + 1, cz + 2, B.HAY_BALE); put(cx + 2, y0 + 2, cz + 2, B.HAY_BALE); put(cx - 2, y0 + 1, cz + 2, B.HAY_BALE);
        put(cx + 1, y0 + 1, cz + 1, B.WORKBENCH);
        var crops = [[cx + 3, cz - 3, B.CORN_RIPE], [cx + 3, cz - 2, B.CORN_RIPE], [cx + 3, cz - 1, B.TOMATO_RIPE], [cx + 4, cz - 3, B.CORN_RIPE], [cx + 4, cz - 2, B.TOMATO_RIPE], [cx + 4, cz - 1, B.PUMPKIN_RIPE], [cx + 2, cz - 3, B.PUMPKIN_RIPE]];
        crops.forEach(function (c) {
          if (!inBounds(c[0], y0, c[1])) return;
          for (var yy = y0 + 1; yy <= y0 + 2; yy++) put(c[0], yy, c[1], B.AIR);
          put(c[0], y0, c[1], B.FARMLAND); put(c[0], y0 + 1, c[1], c[2]);
        });
        w.savanna = { x: cx, z: cz, y: y0 + 1 };
      })();

      /* 4. Wayfarer camp west of spawn: wool tent, lantern post and supply chest */
      (function () {
        var cx = 52, cz = 33, gy = topSolidY(w, cx, cz), y0 = Math.max(gy, SY + 2);
        makePad(cx, cz, 3, y0, B.GRASS, B.DIRT, 1);
        fillB(cx - 1, y0, cz - 1, cx + 1, y0, cz + 1, B.PACKED_PATH);
        for (var hy = 1; hy <= 2; hy++) {
          put(cx - 2, y0 + hy, cz + 2, B.WOOL); put(cx + 2, y0 + hy, cz + 2, B.WOOL);
          put(cx - 2, y0 + hy, cz + 1, B.WOOL); put(cx + 2, y0 + hy, cz + 1, B.WOOL);
          put(cx - 2, y0 + hy, cz, B.WOOL); put(cx + 2, y0 + hy, cz, B.WOOL);
          put(cx - 2, y0 + hy, cz - 1, B.WOOL); put(cx + 2, y0 + hy, cz - 1, B.WOOL);
          put(cx - 1, y0 + hy, cz - 1, B.WOOL); put(cx, y0 + hy, cz - 1, B.WOOL); put(cx + 1, y0 + hy, cz - 1, B.WOOL);
        }
        for (var rz = -1; rz <= 2; rz++) { put(cx, y0 + 3, cz + rz, B.DARK_PLANKS); put(cx - 1, y0 + 2, cz + rz, B.DARK_PLANKS); put(cx + 1, y0 + 2, cz + rz, B.DARK_PLANKS); }
        put(cx + 2, y0 + 1, cz - 2, B.CHEST); w.lootChests.push([cx + 2, y0 + 1, cz - 2, "camp"]);
        put(cx + 3, y0 + 1, cz - 2, B.HAY_BALE);
        put(cx - 2, y0 + 1, cz - 2, B.LOG); put(cx - 2, y0 + 2, cz - 2, B.LOG); put(cx - 2, y0 + 3, cz - 2, B.LANTERN);
        w.camp = { x: cx, z: cz, y: y0 + 1 };
      })();
    })();

    /* spawn */
    var sgy = topSolidY(w, 48, 49);
    w.spawn = { x: 48.5, y: sgy + 1, z: 49.5 };
    /* clear any leaves above spawn */
    for (y = sgy + 1; y <= sgy + 3; y++) for (x = 47; x <= 49; x++) for (z = 48; z <= 50; z++) if (getRaw(w, x, y, z) === B.LEAVES) setRaw(w, x, y, z, B.AIR);
    return w;
  }

  /* Emberdepths: a lava-sea cavern with a ceiling, glow clusters, quartz, emberbloom, a fortress bridge
     and a return portal. Everything is generated from the seed. */
  function generateEmber(seed) {
    seed = (seed >>> 0) || 1;
    var w = { kind: "ember", seed: seed, data: new Uint8Array(WX * WY * WZ), edits: [], spawn: { x: 48.5, y: 30, z: 63.5 }, heights: new Int16Array(WX * WZ), lootChests: [] };
    var heights = w.heights, LY = 15, x, y, z, h;
    for (z = 0; z < WZ; z++) for (x = 0; x < WX; x++) {
      var n1 = fbm2(x * 0.045 + 2.2, z * 0.045 + 7.1, seed + 11, 3);
      var n2 = noise2(x * 0.12 + 1.3, z * 0.12 + 4.9, seed + 37);
      heights[x + z * WX] = clamp(Math.round(12 + (n1 * 0.5 + 0.5) * 16 + (n2 > 0.3 ? 3 : 0)), 10, 31);
    }
    for (z = 0; z < WZ; z++) for (x = 0; x < WX; x++) {
      h = heights[x + z * WX];
      var ceilY = 40 + Math.round(fbm2(x * 0.05 + 5.1, z * 0.05 + 1.7, seed + 91, 2) * 3);
      for (y = 0; y < WY; y++) {
        var bb = B.AIR;
        if (y === 0) bb = B.BEDROCK;
        else if (y <= h) {
          bb = B.EMBERSTONE;
          if (y === h) { var cs = noise2(x * 0.07 + 9.1, z * 0.07 + 3.3, seed + 55); bb = (h > LY && (cs > 0.05 || noise2(x * 0.16, z * 0.16, seed + 61) > 0.62)) ? B.CINDERSOIL : B.EMBERSTONE; }
        } else if (y <= LY && h < LY) bb = B.LAVA;
        else if (y >= ceilY && y <= 46) bb = B.EMBERSTONE;
        w.data[idx(x, y, z)] = bb;
      }
      var cs2 = noise2(x * 0.14 + 3.7, z * 0.14 + 8.2, seed + 101);
      if (cs2 > 0.52) { w.data[idx(x, ceilY, z)] = B.EMBERLIGHT; if (cs2 > 0.64) w.data[idx(x, ceilY - 1, z)] = B.EMBERLIGHT; }
    }
    /* rock columns joining floor and ceiling */
    for (z = 2; z < WZ - 2; z++) for (x = 2; x < WX - 2; x++) {
      h = heights[x + z * WX];
      var ce = 40 + Math.round(fbm2(x * 0.05 + 5.1, z * 0.05 + 1.7, seed + 91, 2) * 3);
      if (noise2(x * 0.07 + 13.1, z * 0.07 + 6.4, seed + 131) > 0.62 && h > 15) for (y = h + 1; y < ce; y++) w.data[idx(x, y, z)] = B.EMBERSTONE;
    }
    /* caves carved through the emberstone */
    for (z = 2; z < WZ - 3; z += 2) for (x = 2; x < WX - 3; x += 2) {
      for (y = LY + 2; y < 39; y += 2) {
        if (w.data[idx(x, y, z)] !== B.EMBERSTONE) continue;
        var a1 = noise3(x * 0.075 + 11, y * 0.1 + 3, z * 0.075 + 7, seed + 71);
        var a2 = noise3(x * 0.075 + 31, y * 0.1 + 9, z * 0.075 + 17, seed + 113);
        if (a1 * a1 + a2 * a2 < 0.03) for (var cdz = 0; cdz < 2; cdz++) for (var cdx = 0; cdx < 2; cdx++) for (var cdy = 0; cdy < 2; cdy++) {
          var ccx = Math.min(WX - 1, x + cdx), ccy = y + cdy, ccz = Math.min(WZ - 1, z + cdz);
          if (ccy > LY && w.data[idx(ccx, ccy, ccz)] === B.EMBERSTONE) w.data[idx(ccx, ccy, ccz)] = B.AIR;
        }
      }
    }
    /* ember quartz veins */
    for (z = 1; z < WZ - 2; z += 2) for (x = 1; x < WX - 2; x += 2) {
      for (y = 2; y < 44; y += 2) {
        if (w.data[idx(x, y, z)] !== B.EMBERSTONE) continue;
        if (noise3(x * 0.21 + 5.5, y * 0.25 + 2.2, z * 0.21 + 8.8, seed + 201) > 0.78) for (var qdz = 0; qdz < 2; qdz++) for (var qdx = 0; qdx < 2; qdx++) for (var qdy = 0; qdy < 2; qdy++) {
          if (qdx + qdy + qdz > 1) continue;
          var qx = Math.min(WX - 1, x + qdx), qy = y + qdy, qz = Math.min(WZ - 1, z + qdz);
          if (qy < 45 && w.data[idx(qx, qy, qz)] === B.EMBERSTONE) w.data[idx(qx, qy, qz)] = B.EMBERQUARTZ;
        }
      }
    }
    /* emberbloom plants on cindersoil */
    var rb = mulberry32(seed ^ 0x77aa11);
    for (z = 2; z < WZ - 2; z++) for (x = 2; x < WX - 2; x++) {
      if (rb() > 0.12) continue;
      for (var py = LY + 1; py < 39; py++) {
        if (w.data[idx(x, py, z)] === B.CINDERSOIL && w.data[idx(x, py + 1, z)] === B.AIR) { w.data[idx(x, py + 1, z)] = B.EMBERBLOOM; break; }
      }
    }
    /* emberbrick fortress: a bridge and a tower across the cavern */
    var FY = 27, zb0 = 34, zb1 = 38;
    for (x = 26; x <= 64; x++) for (z = zb0; z <= zb1; z++) {
      for (y = FY + 1; y <= FY + 5; y++) w.data[idx(x, y, z)] = B.AIR;
      w.data[idx(x, FY, z)] = B.EMBER_BRICKS;
      if (z === zb0 || z === zb1) w.data[idx(x, FY + 1, z)] = (x % 2 === 0) ? B.EMBER_BRICKS : B.AIR;
    }
    for (x = 29; x <= 62; x += 8) for (z = zb0; z <= zb1; z += 4) for (y = 1; y < FY; y++) {
      var pv = w.data[idx(x, y, z)];
      if (pv === B.AIR || pv === B.LAVA) w.data[idx(x, y, z)] = B.EMBER_BRICKS;
    }
    var tx0 = 64, tx1 = 72, tz0 = 31, tz1 = 41;
    for (y = FY; y <= FY + 5; y++) for (z = tz0; z <= tz1; z++) for (x = tx0; x <= tx1; x++) {
      var edgeT = (x === tx0 || x === tx1 || z === tz0 || z === tz1);
      if (y === FY) w.data[idx(x, y, z)] = B.EMBER_BRICKS;
      else if (y <= FY + 4 && edgeT) w.data[idx(x, y, z)] = B.EMBER_BRICKS;
      else if (y === FY + 5 && edgeT) w.data[idx(x, y, z)] = ((x + z) % 2 === 0) ? B.EMBER_BRICKS : B.AIR;
      else w.data[idx(x, y, z)] = B.AIR;
    }
    for (z = 35; z <= 37; z++) for (y = FY + 1; y <= FY + 2; y++) w.data[idx(tx0, y, z)] = B.AIR;
    [[65, 32], [71, 32], [65, 40], [71, 40]].forEach(function (c) {
      for (var yy = FY + 1; yy <= FY + 5; yy++) w.data[idx(c[0], yy, c[1])] = B.EMBER_BRICKS;
      w.data[idx(c[0], FY + 6, c[1])] = B.EMBERLIGHT;
    });
    for (y = FY + 1; y <= FY + 4; y++) { w.data[idx(68, y, 36)] = B.EMBERLIGHT; }
    w.data[idx(67, FY + 1, 33)] = B.CHEST; w.lootChests.push([67, FY + 1, 33, "ember"]);
    /* return portal platform, away from the bridge */
    var gx = 48, gz = 62, gy = 0;
    for (var pz2 = -3; pz2 <= 3; pz2++) for (var px3 = -3; px3 <= 3; px3++) { var hh2 = heights[clamp(gx + px3, 0, WX - 1) + clamp(gz + pz2, 0, WZ - 1) * WX]; if (hh2 > gy) gy = hh2; }
    gy = Math.max(gy, LY + 2);
    for (var dz3 = -6; dz3 <= 4; dz3++) for (var dx3 = -4; dx3 <= 4; dx3++) {
      var cx4 = gx + dx3, cz4 = gz + dz3;
      if (cx4 < 1 || cz4 < 1 || cx4 >= WX - 1 || cz4 >= WZ - 1) continue;
      for (y = gy + 1; y <= gy + 8 && y < WY; y++) w.data[idx(cx4, y, cz4)] = B.AIR;
      if (Math.abs(dx3) <= 3 && dz3 >= -5 && dz3 <= 3) {
        w.data[idx(cx4, gy, cz4)] = B.EMBER_BRICKS;
        for (y = 1; y < gy; y++) if (w.data[idx(cx4, y, cz4)] === B.AIR || w.data[idx(cx4, y, cz4)] === B.LAVA) w.data[idx(cx4, y, cz4)] = B.EMBERSTONE;
      }
      heights[cx4 + cz4 * WX] = Math.max(heights[cx4 + cz4 * WX], gy);
    }
    var fzE = gz - 3, fx0E = gx - 2;
    for (var rx = 0; rx <= 3; rx++) for (var ry = 0; ry <= 4; ry++) {
      var edgeE = (rx === 0 || rx === 3 || ry === 0 || ry === 4);
      /* bottom row sits in the platform floor so the portal is walk-through */
      w.data[idx(fx0E + rx, gy + ry, fzE)] = edgeE ? B.VOIDSTONE : ((ry >= 1 && ry <= 3) ? B.EMBER_PORTAL : B.EMBER_BRICKS);
    }
    w.spawn = { x: gx + 0.5, y: gy + 1.02, z: gz + 1.5 };
    w.returnPortal = { x: fx0E + 1.5, z: fzE + 0.5, y: gy + 2 };
    return w;
  }

  /* Pale Void: a floating pale island above the void with voidstone pillars, healing crystals,
     an entry portal and a dormant exit portal at the centre. */
  function generateVoid(seed) {
    seed = (seed >>> 0) || 1;
    var w = { kind: "void", seed: seed, data: new Uint8Array(WX * WY * WZ), edits: [], spawn: { x: 48.5, y: 30, z: 62.5 }, heights: new Int16Array(WX * WZ), lootChests: [] };
    var heights = w.heights, cx = 48, cz = 49, baseTop = 26, x, y, z;
    for (z = 0; z < WZ; z++) for (x = 0; x < WX; x++) {
      var dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
      var edge = 25 + noise2(Math.cos(ang) * 2.4 + 7.1, Math.sin(ang) * 2.4 + 3.3, seed + 21) * 4 + Math.sin(ang * 3 + seed * 0.01) * 1.6;
      if (d > edge) { heights[x + z * WX] = -1; continue; }
      var topH = clamp(baseTop + Math.round((noise2(x * 0.1 + 3.2, z * 0.1 + 5.8, seed + 33) - 0.1) * 3 + (1 - d / edge) * 1.6), baseTop - 1, baseTop + 3);
      heights[x + z * WX] = topH;
      var bottom = Math.max(16, topH - 6 - Math.round((1 - d / edge) * 4) - Math.floor(noise2(x * 0.17, z * 0.17, seed + 44) * 3));
      for (y = bottom; y <= topH; y++) w.data[idx(x, y, z)] = (y === topH && ((x * 7 + z * 13 + seed) % 11 === 0)) ? B.PALE_BRICKS : B.PALE_STONE;
    }
    /* five voidstone pillars, each capped with a healing crystal */
    for (var pi = 0; pi < 5; pi++) {
      var pa = (pi / 5) * Math.PI * 2 + 0.55 + (seed % 7) * 0.04, pr = 15 + (pi % 2) * 2.5;
      var px = Math.round(cx + Math.cos(pa) * pr), pz = Math.round(cz + Math.sin(pa) * pr);
      var gy = topSolidY(w, px, pz); if (gy < 0) continue;
      var ph = 10 + ((pi * 3 + seed) % 4);
      for (y = gy + 1; y <= gy + ph; y++) for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) {
        if (Math.abs(ox) + Math.abs(oz) === 2 && ((pi + y) % 2 === 0)) continue;
        if (inBounds(px + ox, y, pz + oz)) w.data[idx(px + ox, y, pz + oz)] = B.VOIDSTONE;
      }
      if (inBounds(px, gy + ph + 1, pz)) w.data[idx(px, gy + ph + 1, pz)] = B.VOID_CRYSTAL;
    }
    /* entry portal near the south edge of the island */
    var fz = cz + 12, fx0 = cx - 2, sgy = 0;
    for (var sdx = -3; sdx <= 3; sdx++) for (var sdz = -1; sdz <= 1; sdz++) { var sv = topSolidY(w, cx + sdx, fz + sdz); if (sv > sgy) sgy = sv; }
    sgy = Math.max(sgy, baseTop);
    for (var pdz = -2; pdz <= 3; pdz++) for (var pdx = -3; pdx <= 3; pdx++) {
      var pcx = cx + pdx, pcz = fz + pdz;
      if (pcx < 1 || pcz < 1 || pcx >= WX - 1 || pcz >= WZ - 1) continue;
      for (y = sgy + 1; y <= sgy + 7 && y < WY; y++) w.data[idx(pcx, y, pcz)] = B.AIR;
      if (pdx >= -2 && pdx <= 1 && pdz >= -2 && pdz <= 1) {
        for (y = 1; y <= sgy; y++) if (w.data[idx(pcx, y, pcz)] === B.AIR) w.data[idx(pcx, y, pcz)] = B.PALE_STONE;
        w.data[idx(pcx, sgy, pcz)] = B.PALE_BRICKS;
      } else if (topSolidY(w, pcx, pcz) < 0) {
        for (y = sgy - 3; y <= sgy; y++) w.data[idx(pcx, y, pcz)] = B.PALE_STONE;
      }
    }
    for (var rx = 0; rx <= 3; rx++) for (var ry = 0; ry <= 4; ry++) {
      var edgeV = (rx === 0 || rx === 3 || ry === 0 || ry === 4);
      /* bottom row sits in the platform floor so the portal is walk-through */
      w.data[idx(fx0 + rx, sgy + ry, fz)] = edgeV ? B.VOIDSTONE : ((ry >= 1 && ry <= 3) ? B.VOID_PORTAL : B.PALE_BRICKS);
    }
    w.spawn = { x: cx + 0.5, y: sgy + 1.02, z: fz - 1.5 };
    /* dormant exit portal on the centre pad */
    var ey = topSolidY(w, cx, cz); if (ey < baseTop) ey = baseTop;
    for (var edz = -2; edz <= 2; edz++) for (var edx = -2; edx <= 2; edx++) {
      for (y = ey + 1; y <= ey + 8; y++) w.data[idx(cx + edx, y, cz + edz)] = B.AIR;
      w.data[idx(cx + edx, ey, cz + edz)] = B.PALE_BRICKS;
      for (y = 1; y < ey; y++) if (w.data[idx(cx + edx, y, cz + edz)] === B.AIR) w.data[idx(cx + edx, y, cz + edz)] = B.PALE_STONE;
      heights[(cx + edx) + (cz + edz) * WX] = Math.max(heights[(cx + edx) + (cz + edz) * WX], ey);
    }
    var efx = cx - 2;
    for (var erx = 0; erx <= 3; erx++) for (var ery = 0; ery <= 4; ery++) {
      var edgeX = (erx === 0 || erx === 3 || ery === 0 || ery === 4);
      w.data[idx(efx + erx, ey + ery, cz)] = edgeX ? B.VOIDSTONE : (ery === 0 ? B.PALE_BRICKS : B.AIR);
    }
    w.exit = { frame: { x0: efx, x1: efx + 3, y0: ey, y1: ey + 4, z: cz }, portal: { x0: efx + 1, x1: efx + 2, y0: ey + 1, y1: ey + 3, z: cz }, padY: ey };
    w.center = { x: cx + 0.5, y: ey + 1.02, z: cz + 0.5 };
    return w;
  }

  function generate(seed, kind) {
    if (kind === "ember") return generateEmber(seed);
    if (kind === "void") return generateVoid(seed);
    return generateOverworld(seed);
  }

  function load(seed, edits, kind) {
    var w = generate(seed, kind);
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

    /* 23 gold ore */
    noiseTile(ctx, T.GOLD, ["#7f858b", "#878e94", "#777d84", "#8c9399"], 123, function (c, r) {
      var spots = [[2, 2, 3, 3], [9, 3, 3, 2], [4, 9, 3, 3], [11, 10, 3, 2]];
      for (var i = 0; i < spots.length; i++) { var s = spots[i]; c.fillStyle = "#e2b23c"; c.fillRect(s[0], s[1], s[2], s[3]); c.fillStyle = "#ffe27a"; c.fillRect(s[0], s[1], s[2] - 1, 1); c.fillStyle = "#a67a1e"; c.fillRect(s[0] + 1, s[1] + s[3] - 1, s[2] - 1, 1); }
      for (var j = 0; j < 4; j++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), "#ffe98f");
    });
    /* 24 diamond ore */
    noiseTile(ctx, T.DIAMOND, ["#7f858b", "#878e94", "#777d84", "#8c9399"], 124, function (c, r) {
      var spots = [[2, 3, 3, 2], [9, 2, 3, 3], [4, 9, 3, 3], [11, 10, 3, 3]];
      for (var i = 0; i < spots.length; i++) { var s = spots[i]; c.fillStyle = "#3fd4dc"; c.fillRect(s[0], s[1], s[2], s[3]); c.fillStyle = "#c4fcff"; c.fillRect(s[0], s[1], s[2] - 1, 1); c.fillRect(s[0], s[1], 1, s[3] - 1); c.fillStyle = "#1b8e99"; c.fillRect(s[0] + 1, s[1] + s[3] - 1, s[2] - 1, 1); }
      for (var j = 0; j < 5; j++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), "#a8f6fa");
    });
    /* 25-27 chest */
    tileStart(ctx, T.CHEST_TOP);
    (function () {
      ctx.fillStyle = "#7a4f28"; ctx.fillRect(0, 0, 16, 16);
      var r = mulberry32(125);
      for (var y = 0; y < 16; y += 4) { ctx.fillStyle = "#5f3c1d"; ctx.fillRect(0, y, 16, 1); }
      for (var i = 0; i < 16; i++) px(ctx, Math.floor(r() * 16), Math.floor(r() * 16), i % 2 ? "#946438" : "#6e4724");
      ctx.fillStyle = "#4a2e16"; ctx.fillRect(0, 0, 16, 2); ctx.fillRect(0, 14, 16, 2); ctx.fillRect(0, 0, 2, 16); ctx.fillRect(14, 0,2,16);
      ctx.fillStyle = "#c9a24a"; ctx.fillRect(7, 7, 2, 2); px(ctx, 7, 7, "#ffe08a");
    })();
    tileEnd(ctx);
    tileStart(ctx, T.CHEST_SIDE);
    (function () {
      var r = mulberry32(126);
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) px(ctx, x, y, ["#7a4f28", "#83562d", "#6e4724", "#8c5d33"][Math.floor(r() * 4)]);
      for (var k = 0; k < 16; k += 4) { ctx.fillStyle = "#573617"; ctx.fillRect(0, k, 16, 1); }
      ctx.fillStyle = "#4a2e16"; ctx.fillRect(0, 0, 16, 2); ctx.fillRect(0, 14, 16, 2); ctx.fillRect(0, 0, 2, 16); ctx.fillRect(14, 0, 2, 16);
      ctx.fillStyle = "#8f9096"; ctx.fillRect(0, 4, 16, 1); ctx.fillRect(0, 11, 16, 1);
    })();
    tileEnd(ctx);
    tileStart(ctx, T.CHEST_FRONT);
    (function () {
      var r = mulberry32(127);
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) px(ctx, x, y, ["#7a4f28", "#83562d", "#6e4724", "#8c5d33"][Math.floor(r() * 4)]);
      for (var k = 0; k < 16; k += 4) { ctx.fillStyle = "#573617"; ctx.fillRect(0, k, 16, 1); }
      ctx.fillStyle = "#4a2e16"; ctx.fillRect(0, 0, 16, 2); ctx.fillRect(0, 14, 16, 2); ctx.fillRect(0, 0, 2, 16); ctx.fillRect(14, 0, 2, 16);
      ctx.fillStyle = "#3a2410"; ctx.fillRect(0, 7, 16, 1);
      ctx.fillStyle = "#d9b356"; ctx.fillRect(6, 6, 4, 4); px(ctx, 6, 6, "#fff0a6"); px(ctx, 8, 8, "#7a5a1c");
    })();
    tileEnd(ctx);
    /* 28-29 bed */
    tileStart(ctx, T.BED_TOP);
    (function () {
      ctx.fillStyle = "#b8323a"; ctx.fillRect(0, 0, 16, 16);
      for (var x = 0; x < 16; x += 4) { ctx.fillStyle = "#94262e"; ctx.fillRect(x, 5, 1, 11); }
      ctx.fillStyle = "#f1ead8"; ctx.fillRect(1, 1, 14, 5);
      ctx.fillStyle = "#d4cbb5"; ctx.fillRect(1, 5, 14, 1);
      ctx.fillStyle = "#6e4926"; ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1); ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
    })();
    tileEnd(ctx);
    tileStart(ctx, T.BED_SIDE);
    (function () {
      ctx.fillStyle = "#b8323a"; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = "#f1ead8"; ctx.fillRect(0, 0, 6, 16);
      ctx.fillStyle = "#d4cbb5"; ctx.fillRect(5, 0, 1, 16);
      ctx.fillStyle = "#6e4926"; ctx.fillRect(0, 10, 16, 4);
      for (var x = 0; x < 16; x += 4) { px(ctx, x, 11, "#8a5c30"); px(ctx, x, 12, "#54361a"); }
      px(ctx, 0, 14, "#3f2913"); px(ctx, 15, 14, "#3f2913");
      ctx.fillStyle = "#7e2028"; ctx.fillRect(0, 9, 16, 1);
    })();
    tileEnd(ctx);
    /* 30 voidstone */
    noiseTile(ctx, T.VOIDSTONE, ["#13101d", "#1c162b", "#0c0a14", "#241b36", "#181328"], 130, function (c, r) {
      for (var i = 0; i < 14; i++) { var x = Math.floor(r() * 15), y = Math.floor(r() * 15); px(c, x, y, i % 3 === 0 ? "#6a4fb0" : i % 3 === 1 ? "#3d2c66" : "#090710"); if (i % 4 === 0) px(c, x + 1, y, "#4a3780"); }
      c.fillStyle = "#2f2450"; c.fillRect(3, 5, 3, 1); c.fillRect(10, 11, 2, 1); px(c, 8, 3, "#8a6ee0");
    });
    /* 31 emberstone */
    noiseTile(ctx, T.EMBERSTONE, ["#4c2020", "#572626", "#3d1818", "#632d28", "#421b1b"], 131, function (c, r) {
      for (var i = 0; i < 7; i++) { var x = Math.floor(r() * 13) + 1, y = Math.floor(r() * 13) + 1; px(c, x, y, "#2a1010"); px(c, x + 1, y, "#2a1010"); px(c, x + 1, y + 1, "#7a3a30"); px(c, x, y + 2, "#331313"); }
      for (var j = 0; j < 8; j++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), "#7f4034");
    });
    /* 32 cindersoil */
    noiseTile(ctx, T.CINDERSOIL, ["#3b2620", "#472d25", "#2f1d18", "#52362b", "#35211b"], 132, function (c, r) {
      for (var i = 0; i < 12; i++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), i % 3 === 0 ? "#ff8a3a" : i % 3 === 1 ? "#1e120f" : "#6a4636");
    });
    /* 33 ember bricks */
    tileStart(ctx, T.EMBER_BRICKS);
    (function () {
      ctx.fillStyle = "#2a1010"; ctx.fillRect(0, 0, 16, 16);
      for (var row = 0; row < 4; row++) {
        var oy = row * 4, off = row % 2 === 0 ? 0 : -4;
        for (var bx = -1; bx < 4; bx++) {
          var sx = bx * 8 + off + 1, sy = oy + 1;
          ctx.fillStyle = (row + bx) % 2 === 0 ? "#7a3527" : "#692b20"; ctx.fillRect(sx, sy, 6, 2);
          px(ctx, sx, sy, "#96483a"); px(ctx, sx + 1, sy, "#8a3f31"); px(ctx, sx, sy + 1, "#531f17");
          if (row === 1 && bx === 1) px(ctx, sx + 3, sy, "#ffb347");
        }
      }
    })();
    tileEnd(ctx);
    /* 34 emberlight */
    tileStart(ctx, T.EMBERLIGHT);
    (function () {
      var r = mulberry32(134);
      ctx.fillStyle = "#8a4a12"; ctx.fillRect(0, 0, 16, 16);
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var v = (x % 4 === 0 || y % 4 === 0) ? 0 : Math.floor(r() * 4);
        px(ctx, x, y, ["#ffb43a", "#ffd66a", "#ffe9a0", "#ff9a24"][v]);
      }
      ctx.fillStyle = "#fff5c4"; ctx.fillRect(2, 2, 3, 3); ctx.fillRect(9, 6, 4, 4); ctx.fillRect(4, 10, 3, 2);
      ctx.fillStyle = "#c56a16"; ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1); ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
    })();
    tileEnd(ctx);
    /* 35 ember quartz ore */
    noiseTile(ctx, T.EMBERQUARTZ, ["#4c2020", "#572626", "#3d1818", "#632d28"], 135, function (c, r) {
      var spots = [[2, 2, 3, 2], [9, 3, 3, 3], [4, 9, 3, 3], [11, 10, 2, 3]];
      for (var i = 0; i < spots.length; i++) { var s = spots[i]; c.fillStyle = "#ead9ce"; c.fillRect(s[0], s[1], s[2], s[3]); c.fillStyle = "#fff6ee"; c.fillRect(s[0], s[1], s[2] - 1, 1); c.fillStyle = "#b99d90"; c.fillRect(s[0] + 1, s[1] + s[3] - 1, s[2] - 1, 1); }
    });
    /* 36 ember portal */
    tileStart(ctx, T.EMBER_PORTAL);
    (function () {
      var r = mulberry32(136);
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var v = Math.sin(x * 0.7 + y * 0.35) + Math.sin(y * 0.8 - x * 0.3) + r() * 0.6;
        px(ctx, x, y, v > 1.3 ? "#ffe07a" : v > 0.4 ? "#ff9a2e" : v > -0.6 ? "#d95a1e" : "#8a2a1a");
      }
      for (var i = 0; i < 8; i++) px(ctx, Math.floor(r() * 16), Math.floor(r() * 16), "#fff4c0");
    })();
    tileEnd(ctx);
    /* 37 void portal */
    tileStart(ctx, T.VOID_PORTAL);
    (function () {
      var r = mulberry32(137);
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var v = Math.sin(x * 0.65 + y * 0.5) + Math.sin(y * 0.85 - x * 0.35) + r() * 0.6;
        px(ctx, x, y, v > 1.45 ? "#ffd6ff" : v > 0.55 ? "#c46bff" : v > -0.45 ? "#6a2bc4" : v > -1.2 ? "#33106a" : "#12051f");
      }
      for (var i = 0; i < 9; i++) px(ctx, Math.floor(r() * 16), Math.floor(r() * 16), "#ffffff");
    })();
    tileEnd(ctx);
    /* 38 lava */
    tileStart(ctx, T.LAVA);
    (function () {
      var r = mulberry32(138);
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var v = Math.sin((x + y * 1.3) * 0.6) + r() * 0.9;
        px(ctx, x, y, v > 1.25 ? "#ffe06a" : v > 0.75 ? "#ffb23a" : v > 0.1 ? "#ff7a1c" : v > -0.5 ? "#e0501a" : "#a52c12");
      }
      ctx.fillStyle = "#ffd66a"; ctx.fillRect(3, 4, 3, 1); ctx.fillRect(10, 10, 4, 1); ctx.fillRect(6, 13, 2, 1);
    })();
    tileEnd(ctx);
    /* 39 pale stone */
    noiseTile(ctx, T.PALE_STONE, ["#d8d2a8", "#cfc79a", "#e2dcb4", "#bfb488", "#d2cb9f"], 139, function (c, r) {
      for (var i = 0; i < 10; i++) { var x = Math.floor(r() * 15), y = Math.floor(r() * 15); px(c, x, y, "#a89f75"); if (i % 2) px(c, x + 1, y, "#b5ab80"); }
      for (var j = 0; j < 5; j++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), "#f0ecc8");
    });
    /* 40 void crystal */
    tileStart(ctx, T.VOID_CRYSTAL);
    (function () {
      var r = mulberry32(140);
      ctx.fillStyle = "#5a1a8a"; ctx.fillRect(0, 0, 16, 16);
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var d = Math.abs(x - 7.5) + Math.abs(y - 7.5);
        px(ctx, x, y, d < 3 ? "#ffd0ff" : d < 6 ? "#ff7ae6" : d < 9 ? "#c04bff" : d < 12 ? "#8a2bd0" : "#3a0f5c");
      }
      for (var i = 0; i < 6; i++) px(ctx, Math.floor(r() * 16), Math.floor(r() * 16), "#ffffff");
      ctx.fillStyle = "#1c0730"; ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1); ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
    })();
    tileEnd(ctx);
    /* 41 altar top */
    tileStart(ctx, T.ALTAR_TOP);
    (function () {
      ctx.fillStyle = "#22182e"; ctx.fillRect(0, 0, 16, 16);
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var d = Math.hypot(x - 7.5, y - 7.5);
        var c = d > 6.8 ? "#3a2a4c" : d > 5.6 ? "#c46bff" : d > 4.6 ? "#2a1c3a" : d > 3.2 ? "#ffd6ff" : d > 2.0 ? "#8a2bd0" : "#f0b8ff";
        px(ctx, x, y, c);
      }
    })();
    tileEnd(ctx);
    /* 42 altar side */
    noiseTile(ctx, T.ALTAR_SIDE, ["#cfc79a", "#bfb488", "#d8d2a8"], 142, function (c) {
      c.fillStyle = "#3a2a4c"; c.fillRect(0, 0, 16, 2); c.fillRect(0, 14, 16, 2);
      for (var i = 2; i < 14; i++) px(c, i, 7 + Math.round(Math.sin(i * 0.9) * 2), "#c46bff");
      c.fillStyle = "#8a2bd0"; c.fillRect(7, 8, 2, 4);
    });
    /* 43 crop sprout */
    tileStart(ctx, T.CROP0);
    (function () {
      var r = mulberry32(143);
      for (var i = 0; i < 5; i++) {
        var x = 2 + i * 3;
        var hgt = 4 + Math.floor(r() * 5);
        for (var y = 15; y > 15 - hgt; y--) { px(ctx, x, y, i % 2 ? "#6fbf45" : "#58a337"); if (y > 12) px(ctx, x + (i % 2 ? 1 : -1), y, "#8ed35e"); }
      }
    })();
    tileEnd(ctx);
    /* 44 ripe wheat */
    tileStart(ctx, T.CROP1);
    (function () {
      var r = mulberry32(144);
      for (var i = 0; i < 5; i++) {
        var x = 1 + i * 3;
        for (var y = 15; y > 2; y--) px(ctx, x, y, y > 9 ? "#c9a13c" : "#8a9a3a");
        for (var k = 0; k < 5; k++) { px(ctx, x + (k % 2 ? 1 : -1), 3 + k * 2, k % 2 ? "#f2d26a" : "#e0b94a"); }
        if (r() < 0.6) px(ctx, x + 2, 7, "#b98f34");
      }
    })();
    tileEnd(ctx);
    /* 45 farmland */
    noiseTile(ctx, T.FARMLAND, ["#4a3120", "#553a25", "#3f2a1b", "#5e4129"], 145, function (c, r) {
      for (var y = 1; y < 16; y += 3) { c.fillStyle = "#2e1d12"; c.fillRect(0, y, 16, 1); c.fillStyle = "#6b4b30"; c.fillRect(0, y + 1, 16, 1); }
      for (var i = 0; i < 10; i++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), "#7a583a");
    });
    /* 46 wool */
    noiseTile(ctx, T.WOOL, ["#f2efe6", "#e8e4d8", "#fbf9f2", "#ded9cb", "#efeadf"], 146, function (c, r) {
      for (var i = 0; i < 18; i++) { var x = Math.floor(r() * 15), y = Math.floor(r() * 15); px(c, x, y, i % 2 ? "#ffffff" : "#cfc9ba"); px(c, x + 1, y + 1, "#d8d2c3"); }
    });
    /* 47 gem block */
    tileStart(ctx, T.GEM_BLOCK);
    (function () {
      ctx.fillStyle = "#3fd4dc"; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = "#b8fbff"; ctx.fillRect(1, 1, 14, 2); ctx.fillRect(1, 1, 2, 14);
      ctx.fillStyle = "#1b8e99"; ctx.fillRect(1, 13, 14, 2); ctx.fillRect(13, 1, 2, 14);
      ctx.fillStyle = "#a8f6fa"; ctx.fillRect(5, 4, 2, 2); ctx.fillRect(9, 7, 2, 2); ctx.fillRect(6, 10, 2, 2); ctx.fillStyle = "#2ab2bc"; ctx.fillRect(4, 8, 2, 2); ctx.fillRect(10, 4, 2, 2);
    })();
    tileEnd(ctx);
    /* 48 gold block */
    tileStart(ctx, T.GOLD_BLOCK);
    (function () {
      ctx.fillStyle = "#f0c94a"; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = "#fff0a0"; ctx.fillRect(1, 1, 14, 2); ctx.fillRect(1, 1, 2, 14);
      ctx.fillStyle = "#b58a1f"; ctx.fillRect(1, 13, 14, 2); ctx.fillRect(13, 1, 2, 14);
      ctx.fillStyle = "#ffe27a"; ctx.fillRect(4, 5, 4, 2); ctx.fillRect(8, 9, 4, 2); ctx.fillStyle = "#d9a62e"; ctx.fillRect(9, 5, 3, 2); ctx.fillRect(4, 10, 3, 2);
    })();
    tileEnd(ctx);
    /* 49 emberbloom */
    tileStart(ctx, T.EMBERBLOOM);
    (function () {
      for (var y = 8; y < 16; y++) { px(ctx, 7, y, "#5f8a3a"); px(ctx, 8, y, "#4e7a30"); }
      px(ctx, 6, 12, "#6fa044"); px(ctx, 5, 11, "#6fa044"); px(ctx, 9, 10, "#6fa044"); px(ctx, 10, 9, "#6fa044");
      ctx.fillStyle = "#e2452a"; ctx.fillRect(6, 4, 4, 4); ctx.fillStyle = "#ff7a3a"; ctx.fillRect(6, 3, 4, 2); ctx.fillRect(5, 5, 6, 2);
      ctx.fillStyle = "#ffe07a"; ctx.fillRect(7, 5, 2, 2); px(ctx, 8, 2, "#ffb347"); px(ctx, 11, 5, "#ffb347"); px(ctx, 4, 4, "#ffb347");
    })();
    tileEnd(ctx);
    /* 50 pale bricks */
    tileStart(ctx, T.PALE_BRICKS);
    (function () {
      ctx.fillStyle = "#8f8768"; ctx.fillRect(0, 0, 16, 16);
      for (var row = 0; row < 4; row++) {
        var oy = row * 4, off = row % 2 === 0 ? 0 : -4;
        for (var bx = -1; bx < 4; bx++) {
          var sx = bx * 8 + off + 1, sy = oy + 1;
          ctx.fillStyle = (row + bx) % 2 === 0 ? "#cfc79a" : "#c2b98c"; ctx.fillRect(sx, sy, 6, 2);
          px(ctx, sx, sy, "#e8e2b8"); px(ctx, sx, sy + 1, "#a69d76");
        }
      }
    })();
    tileEnd(ctx);

    /* 51 enchanting table top */
    tileStart(ctx, T.ENCH_TOP);
    (function () {
      ctx.fillStyle = "#241436"; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = "#3a2158"; ctx.fillRect(1, 1, 14, 14);
      ctx.fillStyle = "#6a3fb0"; ctx.fillRect(4, 4, 8, 8); ctx.fillRect(2, 7, 12, 2); ctx.fillRect(7, 2, 2, 12);
      ctx.fillStyle = "#a77cf0"; ctx.fillRect(6, 6, 4, 4);
      ctx.fillStyle = "#ffe07a"; ctx.fillRect(7, 7, 2, 2);
      ctx.fillStyle = "#e2b23c"; [[0,0],[13,0],[0,13],[13,13]].forEach(function (c) { ctx.fillRect(c[0], c[1], 3, 3); });
      ctx.fillStyle = "#fff0a0"; ctx.fillRect(1, 1, 1, 1); ctx.fillRect(14, 1, 1, 1); ctx.fillRect(1, 14, 1, 1); ctx.fillRect(14, 14, 1, 1);
    })();
    tileEnd(ctx);
    /* 52 enchanting table side */
    tileStart(ctx, T.ENCH_SIDE);
    (function () {
      noiseTile(ctx, 100, ["#8a5a33", "#7a4d2b", "#96643a"], 3412);
      ctx.fillStyle = "#241436"; ctx.fillRect(0, 0, 16, 5);
      ctx.fillStyle = "#4a2c78"; ctx.fillRect(0, 5, 16, 1);
      ctx.fillStyle = "#a77cf0"; ctx.fillRect(2, 2, 2, 2); ctx.fillRect(6, 1, 2, 3); ctx.fillRect(10, 2, 2, 2); ctx.fillRect(13, 1, 1, 3);
      ctx.fillStyle = "#e2b23c"; ctx.fillRect(7, 7, 2, 2); ctx.fillRect(4, 9, 8, 1);
    })();
    tileEnd(ctx);
    /* 53 brewing stand top */
    tileStart(ctx, T.BREW_TOP);
    (function () {
      ctx.fillStyle = "#5d646b"; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = "#7c838a"; ctx.fillRect(1, 1, 14, 14);
      [[3,3],[9,3],[6,9]].forEach(function (c, i) {
        ctx.fillStyle = "#2a2f34"; ctx.fillRect(c[0], c[1], 4, 4);
        ctx.fillStyle = i === 2 ? "#ffb347" : "#8fd4ea"; ctx.fillRect(c[0] + 1, c[1] + 1, 2, 2);
        ctx.fillStyle = "#e8f8ff"; ctx.fillRect(c[0] + 1, c[1] + 1, 1, 1);
      });
      ctx.fillStyle = "#4d5359"; ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1);
    })();
    tileEnd(ctx);
    /* 54 brewing stand side */
    tileStart(ctx, T.BREW_SIDE);
    (function () {
      noiseTile(ctx, 100, ["#737a81", "#7c838a", "#868d93"], 3413);
      [[2,3],[7,2],[12,3]].forEach(function (c, i) {
        ctx.fillStyle = "#2b3036"; ctx.fillRect(c[0] - 1, c[1] - 1, 4, 8);
        ctx.fillStyle = i === 1 ? "#ffb347" : "#8fd4ea"; ctx.fillRect(c[0], c[1], 2, 6);
        ctx.fillStyle = "#e8f8ff"; ctx.fillRect(c[0], c[1] + 1, 1, 3);
      });
      ctx.fillStyle = "#ff9a2e"; ctx.fillRect(6, 12, 4, 2); ctx.fillStyle = "#ffe07a"; ctx.fillRect(7, 13, 2, 2);
      ctx.fillStyle = "#4d5359"; ctx.fillRect(0, 0, 16, 1);
    })();
    tileEnd(ctx);
    /* 55 lamp off / 56 lamp on */
    tileStart(ctx, T.LAMP_OFF);
    (function () {
      ctx.fillStyle = "#3d352c"; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = "#5f5446"; ctx.fillRect(1, 1, 14, 14);
      ctx.fillStyle = "#7a6c58"; ctx.fillRect(3, 3, 10, 10);
      ctx.fillStyle = "#94846c"; ctx.fillRect(4, 4, 4, 4);
      ctx.fillStyle = "#3d352c"; ctx.fillRect(7, 0, 2, 16); ctx.fillRect(0, 7, 16, 2);
    })();
    tileEnd(ctx);
    tileStart(ctx, T.LAMP_ON);
    (function () {
      ctx.fillStyle = "#b58a1f"; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = "#ffd66a"; ctx.fillRect(1, 1, 14, 14);
      ctx.fillStyle = "#fff0a8"; ctx.fillRect(3, 3, 10, 10);
      ctx.fillStyle = "#fffbe8"; ctx.fillRect(5, 5, 6, 6);
      ctx.fillStyle = "#ffe07a"; ctx.fillRect(7, 0, 2, 16); ctx.fillRect(0, 7, 16, 2);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(6, 6, 2, 2);
    })();
    tileEnd(ctx);
    /* 57 lever / 58 lever on (crossed quad art) */
    function drawLeverTile(ti, on) {
      tileStart(ctx, ti);
      ctx.fillStyle = "#5a6067"; ctx.fillRect(5, 12, 6, 4);
      ctx.fillStyle = "#8a939b"; ctx.fillRect(6, 12, 4, 1);
      ctx.save(); ctx.translate(8, 12); ctx.rotate(on ? -0.7 : 0.7);
      ctx.fillStyle = "#8a5a33"; ctx.fillRect(-1, -10, 2, 10);
      ctx.fillStyle = "#b98750"; ctx.fillRect(-1, -10, 1, 10);
      ctx.fillStyle = on ? "#ff5a3a" : "#d9d2c0"; ctx.fillRect(-2, -12, 4, 3);
      if (on) { ctx.fillStyle = "#ffe07a"; ctx.fillRect(0, -13, 1, 1); ctx.fillRect(3, -9, 1, 1); }
      ctx.restore(); tileEnd(ctx);
    }
    drawLeverTile(T.LEVER, false); drawLeverTile(T.LEVER_ON, true);
    /* 59/60 sparkwire (flat fuse line) */
    function drawWireTile(ti, on) {
      tileStart(ctx, ti);
      var a = on ? "#ff6a3a" : "#7a2c24", b = on ? "#ffe07a" : "#a8443a";
      ctx.fillStyle = a; ctx.fillRect(6, 0, 4, 16); ctx.fillRect(0, 6, 16, 4);
      ctx.fillStyle = b; ctx.fillRect(7, 1, 2, 14); ctx.fillRect(1, 7, 14, 2);
      ctx.fillStyle = on ? "#fff6c4" : "#c26a5a"; ctx.fillRect(7, 7, 2, 2);
      ctx.fillRect(4, 4, 2, 2); ctx.fillRect(10, 4, 2, 2); ctx.fillRect(4, 10, 2, 2); ctx.fillRect(10, 10, 2, 2);
      tileEnd(ctx);
    }
    drawWireTile(T.WIRE, false); drawWireTile(T.WIRE_ON, true);
    /* 61/62 pressure plate */
    function drawPlateTile(ti, on) {
      tileStart(ctx, ti);
      ctx.fillStyle = on ? "#4f3a22" : "#6b4c2c"; ctx.fillRect(1, 1, 14, 14);
      ctx.fillStyle = on ? "#7a5a36" : "#a67a4a"; ctx.fillRect(2, 2, 12, 12);
      ctx.fillStyle = on ? "#ff8a5a" : "#c9a06a"; ctx.fillRect(3, 3, 10, 2);
      ctx.fillStyle = on ? "#3a2a18" : "#5a4026"; ctx.fillRect(3, 11, 10, 2);
      ctx.fillStyle = "#e2b23c"; [[4,5],[10,5],[4,8],[10,8]].forEach(function (c) { ctx.fillRect(c[0], c[1], 2, 2); });
      tileEnd(ctx);
    }
    drawPlateTile(T.PLATE, false); drawPlateTile(T.PLATE_ON, true);
    /* 63 timber door */
    tileStart(ctx, T.DOOR);
    (function () {
      noiseTile(ctx, 100, ["#8a5a33", "#7a4d2b", "#96643a"], 3415);
      ctx.fillStyle = "#5a3a1f"; [0, 5, 10, 15].forEach(function (x) { ctx.fillRect(x, 0, 1, 16); });
      ctx.fillStyle = "#b9c6d2"; ctx.fillRect(0, 2, 16, 2); ctx.fillRect(0, 12, 16, 2);
      ctx.fillStyle = "#eef6fc"; ctx.fillRect(1, 2, 14, 1); ctx.fillRect(1, 12, 14, 1);
      ctx.fillStyle = "#3d4449"; [[3,2],[8,2],[13,2],[3,13],[8,13],[13,13]].forEach(function (c) { ctx.fillRect(c[0], c[1], 1, 1); });
      ctx.fillStyle = "#e2b23c"; ctx.fillRect(11, 7, 2, 3); ctx.fillStyle = "#8a6a1e"; ctx.fillRect(12, 8, 1, 1);
    })();
    tileEnd(ctx);
    /* 64 piston side / 65 piston top / 66 piston head / 68 piston face */
    tileStart(ctx, T.PISTON_SIDE);
    (function () {
      noiseTile(ctx, 100, ["#7a6a5a", "#6a5c4e", "#8a7866"], 3416);
      ctx.fillStyle = "#4d4034"; ctx.fillRect(0, 0, 16, 2); ctx.fillRect(0, 14, 16, 2);
      ctx.fillStyle = "#b9c6d2"; ctx.fillRect(0, 3, 16, 2); ctx.fillRect(0, 11, 16, 2);
      ctx.fillStyle = "#8a9aa9"; ctx.fillRect(2, 6, 12, 4); ctx.fillStyle = "#c9d4dc"; ctx.fillRect(3, 6, 10, 1);
    })();
    tileEnd(ctx);
    tileStart(ctx, T.PISTON_TOP);
    (function () {
      noiseTile(ctx, 100, ["#b8834b", "#a2703f", "#c08e58"], 3417);
      ctx.fillStyle = "#7a5430"; ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1); ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
      ctx.fillStyle = "#8a9aa9"; [[2,2],[12,2],[2,12],[12,12]].forEach(function (c) { ctx.fillRect(c[0], c[1], 2, 2); });
      ctx.fillStyle = "#6b4a2a"; ctx.fillRect(6, 6, 4, 4);
    })();
    tileEnd(ctx);
    tileStart(ctx, T.PISTON_HEAD);
    (function () {
      ctx.fillStyle = "#8a9aa9"; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = "#b9c6d2"; ctx.fillRect(1, 1, 14, 14);
      ctx.fillStyle = "#eef6fc"; ctx.fillRect(2, 2, 5, 5);
      ctx.fillStyle = "#6b7b8a"; ctx.fillRect(2, 11, 12, 3); ctx.fillRect(11, 2, 3, 12);
      ctx.fillStyle = "#3d4449"; [[3,3],[11,3],[3,11],[11,11]].forEach(function (c) { ctx.fillRect(c[0], c[1], 2, 2); });
    })();
    tileEnd(ctx);
    tileStart(ctx, T.PISTON_FACE);
    (function () {
      noiseTile(ctx, 100, ["#7a6a5a", "#6a5c4e", "#8a7866"], 3418);
      ctx.fillStyle = "#b9c6d2"; ctx.fillRect(0, 0, 16, 2); ctx.fillRect(0, 14, 16, 2); ctx.fillRect(0, 0, 2, 16); ctx.fillRect(14, 0, 2, 16);
      ctx.fillStyle = "#5d646b"; ctx.fillRect(5, 5, 6, 6); ctx.fillStyle = "#c9d4dc"; ctx.fillRect(6, 6, 4, 4);
    })();
    tileEnd(ctx);
    /* 67 arcanite ore */
    tileStart(ctx, T.ARCANITE);
    (function () {
      noiseTile(ctx, 100, ["#7f858b", "#878e94", "#777d84", "#8c9399"], 3419);
      [[3,4,4,4],[9,2,4,5],[6,9,5,4],[11,10,3,3],[2,10,2,2]].forEach(function (c, i) {
        ctx.fillStyle = i % 2 ? "#3f7fe6" : "#2f63c4"; ctx.fillRect(c[0], c[1], c[2], c[3]);
        ctx.fillStyle = "#8fc4ff"; ctx.fillRect(c[0], c[1], c[2] - 1, 1); ctx.fillRect(c[0], c[1], 1, c[3] - 1);
        ctx.fillStyle = "#d6ecff"; ctx.fillRect(c[0] + 1, c[1] + 1, 1, 1);
      });
    })();
    tileEnd(ctx);

    /* ---- expansion tiles: new biomes, ores, crops and decor ---- */
    (function () {
      function sideTile(ti, topCols, dirtCols, seed, depth) {
        tileStart(ctx, ti);
        var r = mulberry32(seed);
        for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) px(ctx, x, y, dirtCols[Math.floor(r() * dirtCols.length)]);
        var dd = depth || [4, 3, 5, 3, 6, 4, 3, 5, 4, 6, 3, 4, 5, 3, 4, 4];
        for (var x2 = 0; x2 < 16; x2++) for (var y2 = 0; y2 < dd[x2]; y2++) px(ctx, x2, y2, topCols[Math.floor(r() * topCols.length)]);
        for (var x3 = 0; x3 < 16; x3 += 3) px(ctx, x3, dd[x3] + (r() < 0.5 ? 0 : 1), topCols[0]);
        tileEnd(ctx);
      }
      /* 69 terracotta bricks */
      noiseTile(ctx, T.TERRACOTTA_BRICKS, ["#b8633e", "#c06b45", "#ac5a37", "#c97850"], 5001, function (c) {
        c.fillStyle = "#874426"; [0, 5, 10, 15].forEach(function (y) { c.fillRect(0, y, 16, 1); });
        c.fillRect(4, 1, 1, 4); c.fillRect(11, 6, 1, 4); c.fillRect(6, 11, 1, 4);
        c.fillStyle = "#de966a"; [1, 6, 11].forEach(function (y) { c.fillRect(0, y, 16, 1); });
      });
      /* 70 dark planks */
      noiseTile(ctx, T.DARK_PLANKS, ["#5a4232", "#634a38", "#523b2c", "#6b5140"], 5002, function (c) {
        c.fillStyle = "#38271c"; [0, 4, 8, 12].forEach(function (y) { c.fillRect(0, y, 16, 1); });
        c.fillStyle = "#3f2d21"; c.fillRect(5, 1, 1, 3); c.fillRect(11, 5, 1, 3); c.fillRect(3, 9, 1, 3); c.fillRect(9, 13, 1, 3);
        c.fillStyle = "#7a5e4a"; c.fillRect(0, 1, 16, 1); c.fillRect(0, 9, 16, 1);
      });
      /* 71 swamp top, 72 swamp side, 73 mud */
      noiseTile(ctx, T.SWAMP_TOP, ["#3b5a34", "#44673c", "#355030", "#4d7344", "#2f4a2c"], 5003, function (c, r) {
        for (var i = 0; i < 14; i++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), i % 3 ? "#5c844c" : "#263f24");
      });
      sideTile(T.SWAMP_SIDE, ["#3b5a34", "#4a7040", "#355030", "#44673c"], ["#4a4033", "#55483a", "#42392e", "#5c4e3e"], 5004);
      noiseTile(ctx, T.MUD, ["#4a4033", "#55483a", "#42392e", "#5c4e3e", "#3b3329"], 5005, function (c, r) {
        for (var i = 0; i < 9; i++) { var x = Math.floor(r() * 14) + 1, y = Math.floor(r() * 14) + 1; px(c, x, y, "#2e2820"); px(c, x + 1, y, "#302a21"); }
      });
      /* 74 red sand, 75 banded clay */
      noiseTile(ctx, T.MESA_SAND, ["#c9723f", "#d17b47", "#bf6937", "#d98550"], 5006, function (c, r) {
        for (var i = 0; i < 10; i++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), i % 2 ? "#e39a64" : "#ad5c2e");
      });
      tileStart(ctx, T.MESA_CLAY);
      (function () {
        var r = mulberry32(5007), bands = ["#a8553a", "#c97a4a", "#8f4a3a", "#d6905a", "#b3613c", "#7a3d33", "#c06e46", "#9c5038"];
        for (var y = 0; y < 16; y++) {
          var base = bands[Math.floor(y / 2) % bands.length];
          for (var x = 0; x < 16; x++) {
            var v = r();
            px(ctx, x, y, base);
            if (v < 0.18) px(ctx, x, y, "#e0a070"); else if (v > 0.86) px(ctx, x, y, "#6b3329");
          }
        }
        ctx.fillStyle = "rgba(60,28,22,.35)"; ctx.fillRect(0, 3, 16, 1); ctx.fillRect(0, 9, 16, 1); ctx.fillRect(0, 13, 16, 1);
      })();
      tileEnd(ctx);
      /* 76 savanna top, 77 savanna side */
      noiseTile(ctx, T.SAV_TOP, ["#9a9a45", "#a8a64e", "#8e8f3e", "#b5ae58", "#848a3a"], 5008, function (c, r) {
        for (var i = 0; i < 12; i++) px(c, Math.floor(r() * 16), Math.floor(r() * 16), i % 2 ? "#c4bc66" : "#777b32");
      });
      sideTile(T.SAV_SIDE, ["#a8a64e", "#b5ae58", "#979743", "#9a9a45"], ["#845535", "#8c5c3a", "#7a4d2f", "#8f603e"], 5009);
      /* 78 acacia side, 79 acacia top, 80 acacia leaves */
      noiseTile(ctx, T.ACACIA_SIDE, ["#6f6156", "#7a6c60", "#65584e", "#85776a"], 5010, function (c, r) {
        for (var i = 0; i < 10; i++) { var x = Math.floor(r() * 15); c.fillStyle = r() < 0.5 ? "#51463e" : "#948577"; c.fillRect(x, Math.floor(r() * 10), 1, 4 + Math.floor(r() * 3)); }
      });
      tileStart(ctx, T.ACACIA_TOP);
      for (var ay = 0; ay < 16; ay++) for (var ax = 0; ax < 16; ax++) {
        var adr = Math.max(Math.abs(ax - 7.5), Math.abs(ay - 7.5)), aring = Math.floor(adr);
        px(ctx, ax, ay, aring === 7 ? "#4a3f36" : (aring % 2 === 0 ? "#a58f6c" : "#8c7757"));
      }
      px(ctx, 7, 7, "#6e5c42"); px(ctx, 8, 8, "#6e5c42"); px(ctx, 9, 6, "#7a684c");
      tileEnd(ctx);
      noiseTile(ctx, T.ACACIA_LEAVES, ["#6f8f3a", "#7fa044", "#5f7f32", "#8aac4c", "#557229"], 5011, function (c, r) {
        for (var i = 0; i < 16; i++) { var x = Math.floor(r() * 14), y = Math.floor(r() * 14); px(c, x, y, "#496326"); px(c, x + 1, y + 1, "#496326"); px(c, x + 1, y, "#9bba58"); }
      });
      /* 81 cactus */
      noiseTile(ctx, T.CACTUS, ["#3f8a4a", "#4a9a55", "#357a42", "#54a860"], 5012, function (c, r) {
        c.fillStyle = "#2a6335"; [2, 6, 10, 13].forEach(function (x) { c.fillRect(x, 0, 1, 16); });
        c.fillStyle = "#244f2c"; c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16);
        c.fillStyle = "#d9e8a8"; for (var i = 0; i < 9; i++) c.fillRect(2 + (i % 4) * 3, 1 + (i * 5) % 15, 1, 1);
        c.fillStyle = "#6fc47a"; c.fillRect(4, 0, 1, 16); c.fillRect(8, 0, 1, 16);
      });
      /* 82 hanging vine */
      tileStart(ctx, T.VINE);
      (function () {
        var r = mulberry32(5013);
        for (var s = 0; s < 3; s++) {
          var vx = 2 + s * 5 + Math.floor(r() * 2);
          for (var y = 0; y < 16; y++) {
            var xx = vx + (Math.sin(y * 0.8 + s * 2) > 0.2 ? 1 : 0);
            px(ctx, xx, y, y % 3 === 0 ? "#3f6b2f" : "#4f8438");
            if (y % 4 === 1) { px(ctx, xx - 1, y, "#6aa64a"); px(ctx, xx + 1, y + 1, "#5a9440"); }
            if (y % 5 === 3) { px(ctx, xx + 2, y, "#76b552"); px(ctx, xx + 2, y + 1, "#5a9440"); }
          }
        }
      })();
      tileEnd(ctx);
      /* 83 reed */
      tileStart(ctx, T.REED);
      (function () {
        for (var s = 0; s < 3; s++) {
          var vx = 3 + s * 4;
          for (var y = s === 1 ? 3 : 6; y < 16; y++) px(ctx, vx, y, y % 2 ? "#6d9a45" : "#5b8438");
          px(ctx, vx, s === 1 ? 1 : 4, "#6b4a2a"); px(ctx, vx, s === 1 ? 2 : 5, "#7a5632");
          px(ctx, vx + 1, s === 1 ? 2 : 5, "#8a633a");
          px(ctx, vx - 1, 9, "#7fb050"); px(ctx, vx - 2, 8, "#7fb050"); px(ctx, vx + 1, 12, "#7fb050"); px(ctx, vx + 2, 11, "#6d9a45");
        }
      })();
      tileEnd(ctx);
      /* 84 glowcap mushroom */
      tileStart(ctx, T.GLOWCAP);
      (function () {
        px(ctx, 7, 9, "#cfe8d0"); px(ctx, 8, 9, "#bfdcc2"); px(ctx, 7, 10, "#cfe8d0"); px(ctx, 8, 10, "#a8c8ac"); px(ctx, 7, 11, "#d9efd8"); px(ctx, 8, 11, "#b6d4b8"); px(ctx, 7, 12, "#cfe8d0"); px(ctx, 8, 12, "#9dbb9f");
        for (var y = 4; y <= 9; y++) { var half = y === 4 ? 2 : y === 5 ? 4 : y === 6 ? 6 : 7; for (var x = 8 - half; x < 8 + half; x++) px(ctx, x, y, y <= 5 ? "#7ce8ff" : (y === 6 ? "#4fd0e8" : "#35b2d0")); }
        px(ctx, 5, 5, "#d8feff"); px(ctx, 9, 4, "#d8feff"); px(ctx, 11, 6, "#a8f6ff"); px(ctx, 6, 7, "#a8f6ff"); px(ctx, 9, 7, "#8ae8f8");
        px(ctx, 4, 3, "#7ce8ff"); px(ctx, 11, 3, "#7ce8ff");
      })();
      tileEnd(ctx);
      /* 85 copper ore, 86 tin ore */
      noiseTile(ctx, T.COPPER_ORE, ["#7f858b", "#878e94", "#777d84", "#8c9399"], 5016, function (c) {
        [[3, 4, 4, 4], [9, 2, 4, 5], [6, 9, 5, 4], [11, 10, 3, 3], [2, 11, 2, 2]].forEach(function (b, i) {
          c.fillStyle = i % 2 ? "#c96f3a" : "#b65f2c"; c.fillRect(b[0], b[1], b[2], b[3]);
          c.fillStyle = "#f0a060"; c.fillRect(b[0], b[1], b[2] - 1, 1); c.fillRect(b[0], b[1], 1, b[3] - 1);
          c.fillStyle = "#8a4720"; c.fillRect(b[0] + 1, b[1] + b[3] - 1, b[2] - 1, 1);
        });
      });
      noiseTile(ctx, T.TIN_ORE, ["#7f858b", "#878e94", "#777d84", "#8c9399"], 5017, function (c) {
        [[3, 3, 4, 4], [9, 4, 4, 4], [5, 10, 5, 4], [11, 11, 3, 2], [2, 9, 2, 3]].forEach(function (b, i) {
          c.fillStyle = i % 2 ? "#b9c6d0" : "#a3b2bd"; c.fillRect(b[0], b[1], b[2], b[3]);
          c.fillStyle = "#f2fbff"; c.fillRect(b[0], b[1], b[2] - 1, 1); c.fillRect(b[0], b[1], 1, b[3] - 1);
          c.fillStyle = "#6e7e8a"; c.fillRect(b[0] + 1, b[1] + b[3] - 1, b[2] - 1, 1);
        });
      });
      /* 87 glow lantern */
      tileStart(ctx, T.LANTERN);
      (function () {
        ctx.fillStyle = "#2f3a45"; ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = "#46545f"; ctx.fillRect(1, 1, 14, 2); ctx.fillRect(1, 13, 14, 2); ctx.fillRect(1, 3, 2, 10); ctx.fillRect(13, 3, 2, 10);
        ctx.fillStyle = "#ffd87a"; ctx.fillRect(3, 3, 10, 10);
        ctx.fillStyle = "#fff3c0"; ctx.fillRect(4, 4, 8, 8);
        ctx.fillStyle = "#ffc24a"; ctx.fillRect(5, 10, 6, 2); ctx.fillRect(10, 5, 2, 5);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(5, 5, 2, 2);
        ctx.fillStyle = "#1f2830"; ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1); ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
        ctx.fillStyle = "#8a98a4"; ctx.fillRect(7, 0, 2, 2);
      })();
      tileEnd(ctx);
      /* 88 packed path */
      noiseTile(ctx, T.PACKED_PATH, ["#b59a63", "#ad915b", "#bfa36d", "#a3874f"], 5019, function (c, r) {
        for (var i = 0; i < 8; i++) { var x = Math.floor(r() * 13) + 1, y = Math.floor(r() * 13) + 1; px(c, x, y, "#e0c98f"); px(c, x + 1, y, "#e0c98f"); px(c, x + 2, y + 1, "#8a7042"); }
      });
      /* 89 hay bale side, 90 hay top */
      noiseTile(ctx, T.HAY_BALE, ["#d9b24a", "#cfa53e", "#e5c05a", "#c29634"], 5020, function (c, r) {
        c.fillStyle = "#8a6a24"; c.fillRect(0, 2, 16, 1); c.fillRect(0, 7, 16, 1); c.fillRect(0, 12, 16, 1);
        c.fillStyle = "#f0d274"; for (var i = 0; i < 14; i++) c.fillRect(Math.floor(r() * 15), 3 + Math.floor(r() * 3) * 5, 2, 1);
      });
      noiseTile(ctx, T.HAY_TOP, ["#e0bc56", "#d4ae48", "#eccb64", "#c9a03c"], 5021, function (c, r) {
        c.fillStyle = "#a88430"; for (var i = 0; i < 3; i++) { c.fillRect(2 + i, 4 + i, 11 - i * 2, 1); c.fillRect(2 + i, 11 - i, 11 - i * 2, 1); }
        c.fillStyle = "#f4dc8a"; for (var j = 0; j < 10; j++) c.fillRect(Math.floor(r() * 15), Math.floor(r() * 15), 2, 1);
      });
      /* 91/92 corn */
      tileStart(ctx, T.CORN0);
      (function () {
        px(ctx, 7, 12, "#4f8438"); px(ctx, 8, 12, "#4f8438"); px(ctx, 7, 11, "#5c9a42"); px(ctx, 8, 10, "#5c9a42"); px(ctx, 6, 10, "#6fae50"); px(ctx, 9, 9, "#6fae50"); px(ctx, 5, 9, "#5c9a42"); px(ctx, 7, 8, "#7cc05a"); px(ctx, 10, 8, "#6fae50"); px(ctx, 8, 13, "#3f6b2f"); px(ctx, 9, 13, "#3f6b2f"); px(ctx, 7, 9, "#7cc05a");
      })();
      tileEnd(ctx);
      tileStart(ctx, T.CORN1);
      (function () {
        for (var y = 2; y < 16; y++) { px(ctx, 8, y, "#5c9a42"); px(ctx, 7, y, "#4f8438"); }
        [[4, 4], [10, 5], [3, 7], [11, 8], [4, 10], [11, 11]].forEach(function (p) { px(ctx, p[0], p[1], "#7cc05a"); px(ctx, p[0] + 1, p[1] + 1, "#6fae50"); px(ctx, p[0], p[1] - 1, "#8fd468"); });
        [[9, 5], [10, 6], [9, 7], [10, 7], [9, 8], [6, 8], [5, 9], [6, 9], [5, 10], [6, 10], [6, 11]].forEach(function (p) { px(ctx, p[0], p[1], "#ffd24a"); });
        px(ctx, 9, 6, "#fff0a0"); px(ctx, 5, 9, "#fff0a0"); px(ctx, 10, 8, "#d9a82e"); px(ctx, 6, 11, "#d9a82e");
        px(ctx, 9, 3, "#f0b840"); px(ctx, 10, 3, "#f0b840"); px(ctx, 9, 2, "#ffe07a");
      })();
      tileEnd(ctx);
      /* 93/94 tomato */
      tileStart(ctx, T.TOMATO0);
      (function () {
        px(ctx, 8, 13, "#4f8438"); px(ctx, 7, 12, "#4f8438"); px(ctx, 8, 11, "#5c9a42"); px(ctx, 6, 11, "#6fae50"); px(ctx, 9, 10, "#6fae50"); px(ctx, 5, 9, "#5c9a42"); px(ctx, 10, 9, "#5c9a42"); px(ctx, 7, 9, "#7cc05a"); px(ctx, 8, 8, "#7cc05a"); px(ctx, 7, 10, "#6fae50"); px(ctx, 9, 12, "#3f6b2f");
      })();
      tileEnd(ctx);
      tileStart(ctx, T.TOMATO1);
      (function () {
        px(ctx, 8, 15, "#4f8438"); px(ctx, 7, 14, "#4f8438"); px(ctx, 8, 13, "#5c9a42"); px(ctx, 9, 12, "#5c9a42"); px(ctx, 6, 12, "#5c9a42"); px(ctx, 8, 10, "#5c9a42"); px(ctx, 10, 9, "#6fae50"); px(ctx, 5, 8, "#6fae50"); px(ctx, 7, 7, "#7cc05a"); px(ctx, 11, 6, "#6fae50"); px(ctx, 4, 5, "#7cc05a");
        [[5, 9, 3, 3], [10, 4, 3, 3], [3, 11, 3, 3], [9, 10, 2, 2]].forEach(function (b, i) { ctx.fillStyle = i % 2 ? "#e23a2e" : "#d92f26"; ctx.fillRect(b[0], b[1], b[2], b[3]); ctx.fillStyle = "#ff8a6a"; ctx.fillRect(b[0], b[1], 1, 1); });
      })();
      tileEnd(ctx);
      /* 95/96 pumpkin */
      tileStart(ctx, T.PUMPKIN0);
      (function () {
        px(ctx, 8, 13, "#4f8438"); px(ctx, 8, 12, "#5c9a42"); px(ctx, 9, 11, "#5c9a42"); px(ctx, 6, 11, "#6fae50"); px(ctx, 5, 10, "#6fae50"); px(ctx, 7, 10, "#7cc05a"); px(ctx, 10, 10, "#7cc05a"); px(ctx, 4, 9, "#5c9a42"); px(ctx, 11, 9, "#5c9a42"); px(ctx, 7, 8, "#8fd468"); px(ctx, 12, 11, "#6fae50"); px(ctx, 9, 12, "#3f6b2f");
      })();
      tileEnd(ctx);
      tileStart(ctx, T.PUMPKIN1);
      (function () {
        ctx.fillStyle = "#3f7a35"; ctx.fillRect(1, 13, 7, 1); ctx.fillRect(8, 14, 6, 1); ctx.fillStyle = "#7cc05a"; ctx.fillRect(2, 11, 3, 2); ctx.fillRect(11, 12, 4, 2);
        ctx.fillStyle = "#d97a1e"; ctx.fillRect(3, 5, 10, 8); ctx.fillRect(4, 4, 8, 10);
        ctx.fillStyle = "#f09a2e"; ctx.fillRect(4, 5, 3, 7); ctx.fillRect(9, 5, 3, 7); ctx.fillRect(7, 6, 2, 5);
        ctx.fillStyle = "#b85e12"; ctx.fillRect(6, 5, 1, 8); ctx.fillRect(8, 6, 1, 7); ctx.fillRect(3, 11, 10, 1);
        ctx.fillStyle = "#ffbe5a"; ctx.fillRect(4, 5, 1, 3); ctx.fillRect(9, 5, 1, 2);
                ctx.fillStyle="#4f8438"; ctx.fillRect(7, 2, 2, 3); ctx.fillStyle="#6fae50"; ctx.fillRect(9, 2, 2, 1); px(ctx, 8, 1, "#5c9a42");
      })();
      tileEnd(ctx);
      /* oak sapling: short stem with a crown of new leaves */
      tileStart(ctx, T.SAPLING);
      ctx.fillStyle = "#5a3a1e"; ctx.fillRect(7, 9, 2, 7);
      ctx.fillStyle = "#3f7d33"; ctx.fillRect(4, 5, 5, 5); ctx.fillRect(8, 3, 5, 6); ctx.fillRect(6, 3, 4, 2);
      ctx.fillStyle = "#5da444"; ctx.fillRect(5, 4, 4, 3); ctx.fillRect(9, 2, 4, 4);
      ctx.fillStyle = "#86cc62"; ctx.fillRect(6, 4, 2, 1); ctx.fillRect(10, 3, 2, 1); px(ctx, 12, 5, "#a3dc7c");
      ctx.fillStyle = "#2e5c26"; ctx.fillRect(4, 8, 5, 1); ctx.fillRect(9, 8, 4, 1);
      tileEnd(ctx);
      /* blast keg: staved barrel, red hazard band and a fuse hole */
      tileStart(ctx, T.KEG_SIDE);
      ctx.fillStyle = "#5f3d22"; ctx.fillRect(2, 2, 12, 13);
      ctx.fillStyle = "#8a5a33"; ctx.fillRect(3, 2, 2, 13); ctx.fillRect(7, 2, 2, 13); ctx.fillRect(11, 2, 2, 13);
      ctx.fillStyle = "#3a2412"; ctx.fillRect(2, 2, 1, 13); ctx.fillRect(13, 2, 1, 13); ctx.fillRect(2, 14, 12, 1);
      ctx.fillStyle = "#d8452e"; ctx.fillRect(3, 6, 10, 4);
      ctx.fillStyle = "#f4e2bd"; ctx.fillRect(4, 7, 2, 2); ctx.fillRect(10, 7, 2, 2); px(ctx, 7, 8, "#f4e2bd");
      ctx.fillStyle = "#9c2f1f"; ctx.fillRect(3, 9, 10, 1);
      ctx.fillStyle = "#3d2714"; ctx.fillRect(7, 2, 2, 3); px(ctx, 7, 1, "#d9c08a");
      tileEnd(ctx);
      tileStart(ctx, T.KEG_TOP);
      ctx.fillStyle = "#3a2412"; ctx.fillRect(1, 1, 14, 14);
      ctx.fillStyle = "#7b522e"; ctx.fillRect(2, 2, 12, 12);
      ctx.fillStyle = "#936538"; ctx.fillRect(4, 4, 8, 8);
      ctx.fillStyle = "#d8452e"; ctx.fillRect(5, 5, 6, 6);
      ctx.fillStyle = "#f4e2bd"; ctx.fillRect(7, 7, 2, 2);
      ctx.fillStyle = "#24150a"; ctx.fillRect(7, 6, 2, 2); px(ctx, 8, 5, "#d9c08a");
      tileEnd(ctx);
    })();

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

  /* Pixel-art 16x16 icons for every non-block item (tools, armour, food, materials). */
  function drawCustomIcon(id, d) {
    var cv = document.createElement("canvas"); cv.width = 16; cv.height = 16; var c = cv.getContext("2d");
    var P = function (x, y, col, w, h) { c.fillStyle = col; c.fillRect(x, y, w || 1, h || 1); };
    var i, j;
    if (d.tool) {
      var td = TIER_DEFS[d.tierName] || TIER_DEFS.wood;
      var head = td.col, hi = td.hi, dk = td.dk, hc = d.tierName === "wood" ? "#8a5a33" : "#7a4c2a", hhi = d.tierName === "wood" ? "#b98750" : "#9a6a3f";
      if (d.tool === "pick") {
        for (j = 0; j < 9; j++) { P(3 + j, 13 - j, hc, 2, 2); if (j < 8) P(3 + j, 13 - j, hhi); }
        [[5, 4], [6, 3], [8, 2], [10, 2], [12, 3], [13, 5], [13, 7], [12, 7], [11, 5], [9, 4], [7, 5], [6, 7]].forEach(function (p) { P(p[0], p[1], head, 2, 2); });
        [[6, 3], [8, 2], [10, 2]].forEach(function (p) { P(p[0], p[1], hi, 2, 1); });
        P(4, 6, dk, 2, 2); P(12, 8, dk, 2, 2);
      } else if (d.tool === "axe") {
        for (j = 0; j < 9; j++) { P(3 + j, 13 - j, hc, 2, 2); if (j < 8) P(3 + j, 13 - j, hhi); }
        [[9, 2, 4, 2], [8, 4, 5, 2], [8, 6, 5, 2], [9, 8, 3, 2], [12, 2, 2, 6]].forEach(function (r) { P(r[0], r[1], head, r[2], r[3]); });
        P(10, 3, hi, 3, 1); P(9, 4, hi, 2, 1); P(12, 7, dk, 2, 2);
      } else if (d.tool === "shovel") {
        for (j = 0; j < 8; j++) { P(2 + j, 13 - j, hc, 2, 2); if (j < 7) P(2 + j, 13 - j, hhi); }
        [[9, 3, 4, 2], [8, 5, 6, 3], [9, 8, 4, 2], [10, 10, 2, 1]].forEach(function (r) { P(r[0], r[1], head, r[2], r[3]); });
        P(10, 4, hi, 3, 1); P(9, 5, hi, 2, 1); P(11, 9, dk, 2, 1);
      } else if (d.tool === "sword") {
        for (j = 0; j < 8; j++) { P(6 + j, 9 - j, head, 3, 2); P(7 + j, 9 - j, hi, 1, 1); }
        P(12, 2, hi, 2, 2); P(13, 2, "#ffffff"); P(5, 10, dk, 2, 2);
        for (i = 0; i < 4; i++) P(4 + i, 8 + i, dk, 2, 1);
        P(2, 12, hc, 2, 2); P(3, 13, hc, 2, 1); P(4, 11, hc, 1, 2); P(2, 11, hhi, 1, 1);
      } else if (d.tool === "hoe") {
        for (j = 0; j < 9; j++) { P(3 + j, 13 - j, hc, 2, 2); if (j < 8) P(3 + j, 13 - j, hhi); }
        P(9, 2, head, 5, 2); P(12, 3, dk, 2, 2); P(10, 2, hi, 3, 1); P(13, 4, head, 2, 2);
      }
    } else if (d.armor) {
      var ad = ARMOR_DEFS[d.tierName] || ARMOR_DEFS.leather;
      var ac = ad.col, ahi = ad.hi, adk = ad.dk, sl = d.armor.slot;
      if (sl === "head") {
        [[5, 3, 6, 2], [4, 5, 8, 3], [4, 8, 2, 3], [10, 8, 2, 3], [6, 8, 4, 1]].forEach(function (r) { P(r[0], r[1], ac, r[2], r[3]); });
        P(5, 4, ahi, 4, 1); P(5, 9, adk, 2, 2); P(9, 9, adk, 2, 2); P(6, 7, adk, 4, 1);
      } else if (sl === "chest") {
        [[3, 3, 10, 3], [2, 5, 3, 4], [11, 5, 3, 4], [5, 6, 6, 7]].forEach(function (r) { P(r[0], r[1], ac, r[2], r[3]); });
        P(4, 3, ahi, 5, 1); P(5, 6, ahi, 2, 5); P(7, 8, adk, 2, 4); P(5, 12, adk, 6, 1);
      } else if (sl === "legs") {
        [[4, 2, 8, 3], [4, 5, 3, 8], [9, 5, 3, 8], [7, 5, 2, 2]].forEach(function (r) { P(r[0], r[1], ac, r[2], r[3]); });
        P(4, 2, ahi, 8, 1); P(4, 6, ahi, 1, 5); P(11, 6, adk, 1, 6); P(4, 12, adk, 3, 1); P(9, 12, adk, 3, 1);
      } else {
        [[4, 4, 3, 6], [9, 4, 3, 6], [3, 9, 5, 3], [8, 9, 5, 3]].forEach(function (r) { P(r[0], r[1], ac, r[2], r[3]); });
        P(4, 4, ahi, 2, 1); P(9, 4, ahi, 2, 1); P(3, 11, adk, 5, 1); P(8, 11, adk, 5, 1); P(3, 9, ahi, 1, 2); P(8, 9, ahi, 1, 2);
      }
    } else if (id === "stick") {
      for (i = 0; i < 9; i++) { P(3 + i, 13 - i, "#9a6a3c", 2, 2); P(3 + i, 13 - i, "#c18a55"); }
    } else if (id === "coal" || id === "charcoal") {
      var cc1 = id === "coal" ? "#1d2226" : "#2f2b28", cc2 = id === "coal" ? "#404952" : "#565049", cc3 = id === "coal" ? "#2c333a" : "#3d3833";
      [[5, 5, 6, 2], [4, 7, 8, 4], [5, 11, 6, 2], [6, 4, 4, 1]].forEach(function (r) { P(r[0], r[1], cc1, r[2], r[3]); });
      P(5, 5, cc2, 4); P(6, 6, cc3, 2, 2); P(9, 9, cc2);
    } else if (id === "raw_iron" || id === "iron") {
      if (id === "raw_iron") { [[4, 6, 8, 3], [3, 9, 10, 3], [4, 12, 8, 1]].forEach(function (r) { P(r[0], r[1], "#c88b61", r[2], r[3]); }); P(4, 6, "#f0c39d", 7); P(4, 7, "#d99a70", 6); P(5, 11, "#a76e4a", 8); }
      else { [[3, 6, 10, 4], [5, 4, 6, 8]].forEach(function (r) { P(r[0], r[1], "#b9c6d2", r[2], r[3]); }); P(4, 6, "#eef6fc", 8, 1); P(6, 5, "#f8fcff", 4, 1); P(4, 10, "#7f8d99", 8, 1); P(10, 7, "#8a99a6", 2, 3); }
    } else if (id === "raw_gold" || id === "gold_ingot") {
      if (id === "raw_gold") { [[4, 6, 8, 3], [3, 9, 10, 3], [4, 12, 8, 1]].forEach(function (r) { P(r[0], r[1], "#d9a62e", r[2], r[3]); }); P(4, 6, "#ffe27a", 7); P(5, 8, "#f0c94a", 4, 2); P(5, 11, "#a67a1e", 8); P(9, 9, "#fff0a0", 2); }
      else { [[3, 6, 10, 4], [5, 4, 6, 8]].forEach(function (r) { P(r[0], r[1], "#e2b23c", r[2], r[3]); }); P(4, 6, "#fff0a0", 8, 1); P(6, 5, "#fff6c4", 4, 1); P(4, 10, "#a67a1e", 8, 1); P(6, 7, "#ffe27a", 3, 2); }
    } else if (id === "diamond") {
      [[6, 3, 4, 2], [4, 5, 8, 3], [5, 8, 6, 3], [6, 11, 4, 2], [7, 13, 2, 1]].forEach(function (r) { P(r[0], r[1], "#3fd4dc", r[2], r[3]); });
      P(6, 4, "#c4fcff", 3, 1); P(5, 6, "#e8ffff", 3, 2); P(10, 6, "#1b8e99", 2, 3); P(7, 11, "#1b8e99", 2, 2); P(8, 5, "#a8f6fa", 2, 2);
    } else if (id === "ember_quartz") {
      [[7, 2, 2, 4], [5, 5, 6, 5], [4, 9, 3, 3], [9, 9, 3, 4], [6, 13, 4, 1]].forEach(function (r) { P(r[0], r[1], "#f4e8dc", r[2], r[3]); });
      P(7, 3, "#ffffff", 2, 3); P(6, 6, "#ffffff", 2, 2); P(4, 10, "#d8c2b4", 2, 2); P(10, 11, "#b99d90", 2, 2); P(9, 7, "#d8c2b4", 2, 2);
    } else if (id === "ember_core") {
      [[5, 4, 6, 8], [4, 6, 8, 4], [6, 2, 4, 2], [6, 12, 4, 2]].forEach(function (r) { P(r[0], r[1], "#e2452a", r[2], r[3]); });
      P(6, 5, "#ff9a2e", 4, 6); P(7, 6, "#ffe07a", 2, 4); P(7, 1, "#ffb347", 2, 1); P(7, 14, "#ffb347", 2, 1); P(3, 7, "#ffb347", 1, 2); P(12, 7, "#ffb347", 1, 2);
    } else if (id === "ember_bloom") {
      for (i = 8; i < 16; i++) { P(7, i, "#5f8a3a"); P(8, i, "#4e7a30"); }
      P(6, 12, "#6fa044"); P(5, 11, "#6fa044"); P(9, 10, "#6fa044"); P(10, 9, "#6fa044");
      P(6, 4, "#e2452a", 4, 4); P(6, 3, "#ff7a3a", 4, 2); P(5, 5, "#ff7a3a", 6, 2); P(7, 5, "#ffe07a", 2, 2);
    } else if (id === "crystal_shard") {
      [[7, 2, 2, 12], [5, 5, 2, 6], [9, 4, 2, 7], [4, 8, 2, 3], [10, 8, 2, 3]].forEach(function (r) { P(r[0], r[1], "#c04bff", r[2], r[3]); });
      P(7, 3, "#ffd0ff", 2, 4); P(5, 6, "#ff7ae6", 1, 3); P(9, 5, "#ff7ae6", 1, 3); P(10, 10, "#7a1fb0", 1, 2);
    } else if (id === "void_eye") {
      [[5, 3, 6, 10], [3, 5, 10, 6], [4, 4, 8, 8]].forEach(function (r) { P(r[0], r[1], "#5a1a8a", r[2], r[3]); });
      P(6, 4, "#8a2bd0", 4, 8); P(5, 6, "#2a0f3f", 6, 4); P(7, 7, "#c04bff", 2, 2); P(7, 2, "#ff7ae6", 2, 1); P(7, 13, "#ff7ae6", 2, 1); P(11, 7, "#ff7ae6", 1, 2); P(4, 7, "#ff7ae6", 1, 2);
    } else if (id === "sparkstone") {
      P(3, 9, "#9aa4ad", 7, 4); P(4, 8, "#c9d2da", 5, 2); P(10, 5, "#5b646b", 4, 5); P(11, 4, "#7a858d", 2, 2);
      P(12, 3, "#ffb347"); P(13, 2, "#ffe07a"); P(14, 3, "#ff8a1f"); P(13, 4, "#fff4c0"); P(10, 7, "#3d4449", 2, 2);
    } else if (id === "wheat") {
      for (i = 0; i < 4; i++) { var wx = 3 + i * 3; for (j = 3; j < 14; j++) P(wx, j, j > 9 ? "#c9a13c" : "#8a9a3a"); for (j = 0; j < 4; j++) P(wx + (j % 2 ? 1 : -1), 3 + j * 2, j % 2 ? "#f2d26a" : "#e0b94a"); }
      P(4, 11, "#e6c458", 2, 2); P(9, 9, "#f2d26a", 2, 2);
    } else if (id === "seeds") {
      [[4, 5], [8, 4], [11, 7], [5, 9], [9, 10], [6, 12], [11, 12]].forEach(function (p, k) { P(p[0], p[1], k % 2 ? "#8fb04a" : "#b7c96a", 2, 2); P(p[0], p[1], "#5f8a3a", 1, 1); });
    } else if (id === "leather") {
      [[4, 3, 8, 2], [3, 5, 10, 6], [4, 11, 8, 2], [2, 6, 2, 2], [12, 8, 2, 2], [5, 2, 2, 2], [9, 12, 2, 2]].forEach(function (r) { P(r[0], r[1], "#a86a3d", r[2], r[3]); });
      P(5, 4, "#d39a65", 6, 1); P(5, 6, "#8c5127", 2, 3); P(9, 8, "#d39a65", 2, 3); P(4, 11, "#74441f", 8, 1);
    } else if (id === "feather") {
      for (i = 0; i < 9; i++) { P(4 + i, 12 - i, "#f2f4f0", 3, 2); P(5 + i, 12 - i, "#cfd6d2"); }
      P(3, 13, "#9aa4ad", 2, 1); P(6, 6, "#ffffff", 2, 2); P(8, 4, "#ffffff", 2, 2); P(10, 8, "#b8c0bc", 1, 3);
    } else if (id === "bread") {
      [[3, 6, 10, 5], [5, 4, 6, 2], [2, 8, 12, 3]].forEach(function (r) { P(r[0], r[1], "#c98f45", r[2], r[3]); });
      P(4, 6, "#e8b56a", 8, 2); P(6, 5, "#f2c987", 4, 1); P(4, 10, "#96632c", 8, 2); P(6, 7, "#96632c", 1, 2); P(9, 7, "#96632c", 1, 2);
    } else if (id === "apple" || id === "roasted_apple") {
      var roast = id === "roasted_apple";
      [[5, 5, 6, 2], [4, 7, 8, 4], [5, 11, 6, 2], [6, 13, 4, 1]].forEach(function (r) { P(r[0], r[1], roast ? "#b96b2e" : "#d33a34", r[2], r[3]); });
      P(5, 6, roast ? "#f2b55a" : "#f06a5a", 2, 2); P(6, 12, roast ? "#7a431c" : "#9c2422", 4); P(8, 2, "#6b4a2c", 1, 3); P(9, 2, roast ? "#9c7a36" : "#69a83b", 3, 2); P(10, 3, roast ? "#7c5f28" : "#4d8b2d", 2, 1);
      if (roast) { P(9, 9, "#6b3a18", 2, 2); P(4, 10, "#d98a3e", 2, 1); }
    } else if (id === "raw_pork" || id === "cooked_pork" || id === "raw_beef" || id === "steak" || id === "raw_mutton" || id === "cooked_mutton" || id === "raw_chicken" || id === "cooked_chicken") {
      var cooked = id.indexOf("cooked_") === 0 || id === "steak";
      var rawCol = id.indexOf("chicken") >= 0 ? "#f0c8b4" : id.indexOf("mutton") >= 0 ? "#c44a4a" : id.indexOf("beef") >= 0 ? "#b83a3a" : "#e88a8a";
      var ckCol = id.indexOf("chicken") >= 0 ? "#d99a45" : "#8f5a2d";
      var base = cooked ? ckCol : rawCol, edge = cooked ? "#6b3f1c" : "#a84242";
      if (id.indexOf("chicken") >= 0) { [[6, 4, 4, 4], [4, 7, 8, 5], [8, 11, 3, 2], [5, 12, 2, 2]].forEach(function (r) { P(r[0], r[1], base, r[2], r[3]); }); P(6, 5, cooked ? "#f2c987" : "#ffdcd0", 2, 3); P(9, 9, edge, 2, 2); P(4, 11, edge, 3, 1); }
      else { [[4, 5, 8, 3], [3, 8, 10, 4], [5, 12, 6, 2], [11, 4, 2, 2], [3, 6, 2, 2]].forEach(function (r) { P(r[0], r[1], base, r[2], r[3]); }); P(4, 6, cooked ? "#c98745" : "#ffb8b8", 5, 2); P(4, 10, edge, 7, 1); P(9, 7, cooked ? "#5c3417" : "#e26464", 2, 3); if (cooked) P(6, 8, "#f2c987", 1, 3); }
    } else if (id === "emerald") {
      [[6, 2, 4, 2], [4, 4, 8, 4], [3, 7, 10, 2], [4, 9, 8, 3], [6, 12, 4, 2]].forEach(function (r, k) { P(r[0], r[1], k % 2 ? "#2fb85a" : "#3fd46e", r[2], r[3]); });
      P(5, 4, "#9ff2b4", 4, 1); P(6, 3, "#c8ffd6", 2, 1); P(4, 8, "#1f9a46", 2, 2); P(10, 8, "#1f9a46", 2, 2); P(7, 7, "#7ae89a", 2, 2);
    } else if (id === "arcanite") {
      [[7, 1, 2, 5], [4, 5, 8, 5], [5, 10, 6, 3], [7, 13, 2, 2]].forEach(function (r) { P(r[0], r[1], "#3f7fe6", r[2], r[3]); });
      P(7, 2, "#a8d8ff", 2, 3); P(5, 6, "#8fc4ff", 3, 2); P(9, 7, "#2f63c4", 2, 3); P(6, 11, "#d6ecff", 2, 1); P(7, 0, "#d6ecff", 2, 1);
    } else if (id === "glowroot") {
      for (i = 9; i < 16; i++) { P(7, i, "#8a6a3a"); P(8, i, "#6b4f28"); }
      P(5, 8, "#c9a45a", 3, 2); P(9, 7, "#c9a45a", 3, 2); P(4, 6, "#e8c878", 2, 2); P(10, 5, "#e8c878", 2, 2);
      P(6, 3, "#ffe07a", 4, 4); P(7, 2, "#fff6c4", 2, 3); P(5, 4, "#ffd66a", 2, 2); P(9, 4, "#ffd66a", 2, 2); P(4, 2, "#ffe07a"); P(12, 3, "#ffe07a");
    } else if (id === "gillweed") {
      for (i = 6; i < 16; i++) { P(7, i, "#2f8a5a"); P(8, i, "#3fa86a"); P(5, i, "#2a7a4e"); P(10, i, "#35a060"); }
      P(4, 4, "#5ac986", 3, 2); P(9, 3, "#5ac986", 3, 2); P(2, 8, "#3fa86a", 3, 2); P(11, 7, "#3fa86a", 3, 2); P(7, 3, "#8fe8a8", 2, 3);
      P(6, 10, "#8fe8a8"); P(9, 12, "#8fe8a8"); P(5, 13, "#1f6a44"); P(10, 14, "#1f6a44");
    } else if (id === "string") {
      for (i = 0; i < 5; i++) { P(3 + i * 2, 4, "#e8e4d8", 2, 1); P(2 + i * 2, 6, "#cfc9b8", 2, 1); P(3 + i * 2, 8, "#e8e4d8", 2, 1); P(2 + i * 2, 10, "#cfc9b8", 2, 1); }
      P(12, 11, "#e8e4d8", 2, 1); P(11, 12, "#cfc9b8", 2, 1); P(12, 13, "#b8b2a0", 2, 1); P(1, 5, "#ffffff", 1, 1); P(4, 2, "#ffffff", 1, 1);
    } else if (id === "fishing_rod") {
      for (j = 0; j < 10; j++) { P(2 + j, 13 - j, "#8a5a33", 2, 2); P(2 + j, 13 - j, "#b98750", 1, 1); }
      P(12, 15, "#e8e4d8", 1, 1); P(12, 14, "#e8e4d8", 1, 1); P(13, 13, "#cfc9b8", 1, 1); P(13, 12, "#cfc9b8", 1, 1); P(13, 11, "#e8e4d8", 1, 1);
      P(8, 9, "#e2b23c", 2, 2); P(4, 12, "#5a3a1e", 3, 2);
    } else if (id === "raw_fish" || id === "cooked_fish") {
      var ck = id === "cooked_fish";
      var f1 = ck ? "#c98f45" : "#6aa6c9", f2 = ck ? "#e8b56a" : "#a8d8f0", f3 = ck ? "#8a5a25" : "#3f6f94";
      [[5, 5, 7, 3], [4, 7, 9, 3], [6, 9, 6, 2], [8, 4, 3, 3]].forEach(function (r) { P(r[0], r[1], f1, r[2], r[3]); });
      P(5, 6, f2, 5, 2); P(11, 3, f3, 2, 3); P(12, 2, f3, 2, 2); P(12, 6, f3, 2, 2); P(11, 7, f3, 2, 2);
      P(3, 8, f3, 2, 2); P(6, 6, "#1c2024", 2, 1); P(7, 10, f3, 4, 1);
    } else if (id === "raw_copper" || id === "copper_ingot") {
      if (id === "raw_copper") { [[4, 6, 8, 3], [3, 9, 10, 3], [4, 12, 8, 1]].forEach(function (r) { P(r[0], r[1], "#c96f3a", r[2], r[3]); }); P(4, 6, "#f0a060", 7); P(5, 8, "#e0864e", 4, 2); P(5, 11, "#8a4720", 8); P(9, 9, "#ffc488", 2); }
      else { [[3, 6, 10, 4], [5, 4, 6, 8]].forEach(function (r) { P(r[0], r[1], "#c96f3a", r[2], r[3]); }); P(4, 6, "#f0a060", 8, 1); P(6, 5, "#ffc890", 4, 1); P(4, 10, "#8a4720", 8, 1); P(6, 7, "#e0864e", 3, 2); }
    } else if (id === "raw_tin" || id === "tin_ingot") {
      if (id === "raw_tin") { [[4, 6, 8, 3], [3, 9, 10, 3], [4, 12, 8, 1]].forEach(function (r) { P(r[0], r[1], "#a3b2bd", r[2], r[3]); }); P(4, 6, "#e8f4fb", 7); P(5, 8, "#c3d0d8", 4, 2); P(5, 11, "#6e7e8a", 8); P(9, 9, "#ffffff", 2); }
      else { [[3, 6, 10, 4], [5, 4, 6, 8]].forEach(function (r) { P(r[0], r[1], "#a3b2bd", r[2], r[3]); }); P(4, 6, "#e8f4fb", 8, 1); P(6, 5, "#ffffff", 4, 1); P(4, 10, "#6e7e8a", 8, 1); P(6, 7, "#c3d0d8", 3, 2); }
    } else if (id === "bronze_ingot" || id === "steel_ingot") {
      var brz = id === "bronze_ingot", bC = brz ? "#d08a4a" : "#9fb3c8", bH = brz ? "#f2b77e" : "#e2f0ff", bD = brz ? "#8f5728" : "#5e7186";
      [[3, 6, 10, 4], [5, 4, 6, 8]].forEach(function (r) { P(r[0], r[1], bC, r[2], r[3]); }); P(4, 6, bH, 8, 1); P(6, 5, bH, 4, 1); P(4, 10, bD, 8, 1); P(6, 7, bH, 3, 2); P(10, 8, bD, 2, 3);
    } else if (id === "hydra_scale") {
      [[5, 4, 6, 2], [4, 6, 8, 4], [5, 10, 6, 3], [6, 13, 4, 1]].forEach(function (r) { P(r[0], r[1], "#3f8f6a", r[2], r[3]); });
      P(5, 5, "#8fe0b0", 5, 1); P(4, 7, "#6fc898", 1, 3); P(6, 9, "#2f6f52", 4, 1); P(8, 7, "#b8ffd8", 2, 2); P(9, 11, "#2f6f52", 2, 2);
    } else if (id === "corn_seeds" || id === "tomato_seeds" || id === "pumpkin_seeds") {
      var sCol = id === "corn_seeds" ? "#f0c64a" : id === "tomato_seeds" ? "#e0c49a" : "#f4ecd4";
      [[4, 5], [8, 4], [11, 7], [5, 9], [9, 10], [3, 11], [12, 11]].forEach(function (p) { P(p[0], p[1], sCol, 2, 2); P(p[0], p[1], id === "corn_seeds" ? "#fff0a0" : "#ffffff"); });
    } else if (id === "corn" || id === "roasted_corn") {
      var rc = id === "roasted_corn", kC = rc ? "#b8762e" : "#ffd24a", kH = rc ? "#e8a84e" : "#fff0a0", kD = rc ? "#7a4a18" : "#d9a82e";
      [[6, 3, 4, 10], [7, 2, 2, 12]].forEach(function (r) { P(r[0], r[1], kC, r[2], r[3]); });
      for (var ky = 0; ky < 9; ky++) for (var kx = 0; kx < 2; kx++) P(6 + kx * 2 + (ky % 2), 4 + ky, (ky + kx) % 2 ? kH : kD);
      P(4, 5, "#5c9a42", 2, 6); P(10, 6, "#4f8438", 2, 6); P(5, 4, "#7cc05a", 1, 3); P(10, 11, "#3f6b2f", 2, 2); P(4, 11, "#3f6b2f", 2, 1);
    } else if (id === "tomato") {
      [[5, 5, 6, 2], [4, 7, 8, 4], [5, 11, 6, 2], [6, 13, 4, 1]].forEach(function (r) { P(r[0], r[1], "#d92f26", r[2], r[3]); });
      P(5, 6, "#ff8a6a", 2, 2); P(6, 12, "#9c1c18", 4); P(7, 3, "#4f8438", 2, 2); P(5, 4, "#7cc05a", 2, 1); P(9, 4, "#6fae50", 2, 1);
    } else if (id === "tomato_bread") {
      [[3, 6, 10, 5], [4, 5, 8, 7], [5, 4, 6, 1]].forEach(function (r) { P(r[0], r[1], "#c98f45", r[2], r[3]); });
      P(4, 6, "#e8b56a", 8, 2); P(5, 5, "#f2c884", 5, 1); P(3, 10, "#8a5a25", 10, 1); P(5, 8, "#d92f26", 2, 2); P(8, 7, "#e23a2e", 2, 2); P(10, 9, "#ff8a6a", 2, 1);
    } else if (id === "pumpkin") {
      [[5, 4, 6, 2], [4, 6, 8, 5], [5, 11, 6, 3]].forEach(function (r) { P(r[0], r[1], "#e0861e", r[2], r[3]); });
      P(5, 5, "#ffb44e", 2, 4); P(9, 6, "#f09a2e", 2, 5); P(7, 6, "#b85e12", 1, 6); P(4, 8, "#ffd07a", 1, 2); P(7, 2, "#4f8438", 2, 2); P(9, 2, "#6fae50", 2, 1);
    } else if (id === "pumpkin_pie") {
      [[4, 5, 8, 6], [3, 7, 10, 4], [5, 11, 6, 2]].forEach(function (r) { P(r[0], r[1], "#e0a04a", r[2], r[3]); });
      P(4, 5, "#f4c878", 8, 1); P(3, 7, "#c98f45", 10, 1); P(5, 9, "#e0861e", 6, 2); P(6, 8, "#ffb44e", 4, 1); P(4, 12, "#8a5a25", 8, 1); P(5, 4, "#fff0c0", 2, 1);
    } else if (id === "glowcap") {
      [[6, 3, 4, 2], [4, 5, 8, 3], [5, 8, 6, 1]].forEach(function (r) { P(r[0], r[1], "#35b2d0", r[2], r[3]); });
      P(5, 4, "#7ce8ff", 4, 1); P(6, 6, "#4fd0e8", 2, 2); P(10, 6, "#8ae8f8", 1, 1); P(7, 9, "#cfe8d0", 2, 5); P(8, 11, "#9dbb9f", 1, 3); P(9, 13, "#bfdcc2", 2, 1);
    } else if (id === "mushroom_stew") {
      [[3, 8, 10, 4], [4, 12, 8, 2], [5, 14, 6, 1]].forEach(function (r) { P(r[0], r[1], "#9a7a58", r[2], r[3]); });
      P(4, 8, "#c9a878", 8, 1); P(5, 9, "#8a6a48", 6, 2); P(6, 7, "#5fd0e0", 2, 2); P(9, 6, "#7ce8ff", 2, 2); P(5, 6, "#e8d8a8", 1, 2); P(10, 8, "#d92f26", 2, 1); P(4, 11, "#f2e2c0", 8, 1);
    } else if (id === "water_flask" || id === "awkward_potion" || id.indexOf("potion_") === 0 || id === "xp_bottle") {
      var liq = id === "water_flask" ? "#5fb8e8" : id === "awkward_potion" ? "#8a6ad0" : id === "potion_healing" ? "#e8556a" : id === "potion_strength" ? "#e8642a" : id === "potion_swiftness" ? "#3fd4dc" : id === "potion_fireres" ? "#ff9a2e" : id === "potion_breath" ? "#3f7fe6" : id === "potion_regen" ? "#e86a9a" : id === "potion_haste" ? "#f0c64a" : id === "potion_nightsight" ? "#5a4fc0" : "#9ee35b";
      var lhi = id === "water_flask" ? "#c8ecff" : id === "awkward_potion" ? "#c9b4ff" : id === "potion_healing" ? "#ffb0bc" : id === "potion_strength" ? "#ffb47a" : id === "potion_swiftness" ? "#a8f6fa" : id === "potion_fireres" ? "#ffe07a" : id === "potion_breath" ? "#a8c8ff" : id === "potion_regen" ? "#ffc0d8" : id === "potion_haste" ? "#fff0a0" : id === "potion_nightsight" ? "#c0b8ff" : "#e8ffc0";
      P(6, 1, "#b9c6d2", 4, 2); P(7, 0, "#8a9aa9", 2, 2);
      P(5, 3, "#d9e6ef", 6, 2); P(4, 5, "#e8f2f8", 8, 2); P(3, 7, "#d9e6ef", 2, 6); P(11, 7, "#d9e6ef", 2, 6); P(4, 12, "#b9c6d2", 8, 2);
      P(4, 8, liq, 8, 4); P(5, 7, liq, 6, 1); P(5, 8, lhi, 2, 3); P(8, 10, lhi, 3, 1); P(5, 13, "#8a9aa9", 6, 1);
      if (id === "xp_bottle") { P(9, 3, "#ffe07a", 2, 2); P(3, 4, "#ffe07a", 1, 1); P(13, 6, "#ffe07a", 1, 1); }
    }
    return cv.toDataURL("image/png");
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
      icons[id] = drawCustomIcon(id, d); continue;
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
  function isOccluder(b) {
    if (b === B.AIR || b === B.WATER || b === B.LAVA || b === B.GLASS || b === B.TORCH) return false;
    var d = DEFS[b];
    if (d && (d.plant || d.portal || d.shape || d.flat || d.cross || d.thin)) return false;
    return !(d && (d.plant || d.portal));
  }
  /* Solid collision boxes (relative to the block cell) for any block: full cubes, slabs, stairs. */
  function solidBoxes(b) {
    if (SHAPES[b]) return SHAPES[b];
    var d = DEFS[b];
    if (d && d.solid) return FULL_BOX;
    return null;
  }
  var FULL_BOX = [{ x0: 0, y0: 0, z0: 0, x1: 1, y1: 1, z1: 1 }];

  function buildChunkGeometry(w, cx, cz) {
    var op = { p: [], n: [], u: [], c: [], i: [] };
    var tr = { p: [], n: [], u: [], c: [], i: [] };
    var to = { p: [], n: [], u: [], c: [], i: [] };
    var wa = { p: [], n: [], u: [], c: [], i: [] };
    var la = { p: [], n: [], u: [], c: [], i: [] };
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
      if (b === B.TORCH || def.plant || def.cross) {
        /* crossed quads, bright and cutout: torches, wheat, emberbloom, levers */
        var tcol = b === B.TORCH ? T.TORCH : def.tiles[0];
        var cxp = x + 0.5, czp = z + 0.5, d = def.plant ? 0.42 : def.cross ? 0.38 : 0.36;
        var hgt = b === B.TORCH ? 0.86 : (def.plantH || (def.cross ? 0.68 : (b === B.CROP ? 0.5 : b === B.CROP_RIPE ? 0.9 : 0.62)));
        var quads = [
          [[cxp - d, y, czp - d, 0, 0], [cxp + d, y, czp + d, 1, 0], [cxp + d, y + hgt, czp + d, 1, 1], [cxp - d, y + hgt, czp - d, 0, 1]],
          [[cxp + d, y, czp - d, 0, 0], [cxp - d, y, czp + d, 1, 0], [cxp - d, y + hgt, czp + d, 1, 1], [cxp + d, y + hgt, czp - d, 0, 1]]
        ];
        for (var qi = 0; qi < 2; qi++) {
          var qd = quads[qi], baseT = to.p.length / 3;
          for (var ci = 0; ci < 4; ci++) {
            var cq = qd[ci]; var uvq = uvFor(tcol, cq[3], cq[4]);
            to.p.push(cq[0], cq[1], cq[2]); to.n.push(0, 1, 0); to.u.push(uvq[0], uvq[1]);
            if (b === B.TORCH) to.c.push(1.0, 0.93, 0.78); else if (def.cross) to.c.push(1, 1, 1); else to.c.push(0.86, 0.95, 0.82);
          }
          to.i.push(baseT, baseT + 1, baseT + 2, baseT, baseT + 2, baseT + 3);
        }
        continue;
      }
      /* flat blocks (sparkwire, pressure plates) are a thin unlit layer on the floor */
      if (def.flat) {
        var flTile = def.tiles[0], ins = def.wire ? 0.08 : 0.1, yq = y + (def.plate ? 0.045 : 0.03), fbase = to.p.length / 3;
        var fpts = [[x + ins, yq, z + 1 - ins, 0, 0], [x + 1 - ins, yq, z + 1 - ins, 1, 0], [x + 1 - ins, yq, z + ins, 1, 1], [x + ins, yq, z + ins, 0, 1]];
        for (var fq = 0; fq < 4; fq++) {
          var fp = fpts[fq], fuv = uvFor(flTile, fp[3], fp[4]);
          to.p.push(fp[0], fp[1], fp[2]); to.n.push(0, 1, 0); to.u.push(fuv[0], fuv[1]);
          var fc = def.glow ? 1.0 : 0.82; to.c.push(fc, fc, fc);
        }
        to.i.push(fbase, fbase + 1, fbase + 2, fbase, fbase + 2, fbase + 3);
        continue;
      }
      /* shaped blocks (slabs, stairs) and the open door panel: draw each shape box face */
      if (def.shape || def.thin) {
        var sboxes = def.shape ? SHAPES[b] : [{ x0: 0, y0: 0, z0: 0, x1: 0.18, y1: 1, z1: 1, tile: def.tiles[0] }];
        for (var sb = 0; sb < sboxes.length; sb++) {
          var bx = sboxes[sb], bTile = bx.tile;
          for (var sfi = 0; sfi < 6; sfi++) {
            var sf = FACES[sfi], sbase = op.p.length / 3;
            for (var sc = 0; sc < 4; sc++) {
              var scc = sf.corners[sc];
              var svx = x + (scc[0] ? bx.x1 : bx.x0), svy = y + (scc[1] ? bx.y1 : bx.y0), svz = z + (scc[2] ? bx.z1 : bx.z0);
              var suv = uvFor(bTile, scc[3], scc[4]);
              op.p.push(svx, svy, svz); op.n.push(sf.n[0], sf.n[1], sf.n[2]); op.u.push(suv[0], suv[1]);
              op.c.push(sf.shade, sf.shade, sf.shade);
            }
            op.i.push(sbase, sbase + 1, sbase + 2, sbase, sbase + 2, sbase + 3);
          }
        }
        continue;
      }
      /* glow blocks (emberlight, crystals) and portals are unlit and drawn in the bright batch */
      if (def.portal || def.glow) {
        for (var fi2 = 0; fi2 < 6; fi2++) {
          var f2 = FACES[fi2];
          var nb2 = at(x + f2.n[0], y + f2.n[1], z + f2.n[2]);
          var show2 = def.portal ? (nb2 !== b) : !isOccluder(nb2);
          if (!show2) continue;
          var baseG = to.p.length / 3;
          for (var ci3 = 0; ci3 < 4; ci3++) {
            var cc3 = f2.corners[ci3];
            var uw = uvFor(def.tiles[0], cc3[3], cc3[4]);
            to.p.push(x + cc3[0], y + cc3[1], z + cc3[2]); to.n.push(f2.n[0], f2.n[1], f2.n[2]); to.u.push(uw[0], uw[1]); to.c.push(1, 1, 1);
          }
          to.i.push(baseG, baseG + 1, baseG + 2, baseG, baseG + 2, baseG + 3);
        }
        continue;
      }
      if (b === B.WATER || b === B.LAVA) {
        var isLava = b === B.LAVA;
        var bagL = isLava ? la : wa;
        var yScaleL = isLava ? 0.9 : 0.88;
        for (var fi3 = 0; fi3 < 6; fi3++) {
          var f3 = FACES[fi3];
          var nb3 = at(x + f3.n[0], y + f3.n[1], z + f3.n[2]);
          var show3 = isLava ? (!isOccluder(nb3) && nb3 !== B.LAVA) : (nb3 === B.AIR || nb3 === B.GLASS || nb3 === B.TORCH || nb3 === B.LAVA || (DEFS[nb3] && (DEFS[nb3].plant || DEFS[nb3].portal)));
          if (!show3) continue;
          var baseW = bagL.p.length / 3;
          for (var ci4 = 0; ci4 < 4; ci4++) {
            var cc4 = f3.corners[ci4];
            var uvW = isLava ? uvFor(T.LAVA, cc4[3], cc4[4]) : [cc4[3], cc4[4]];
            bagL.p.push(x + cc4[0], y + cc4[1] * yScaleL, z + cc4[2]); bagL.n.push(f3.n[0], f3.n[1], f3.n[2]); bagL.u.push(uvW[0], uvW[1]);
            var shW = isLava ? 1 : 0.96; if (f3.n[1] === -1) shW *= 0.7; else if (f3.n[1] === 0) shW *= 0.86;
            bagL.c.push(shW, shW, shW);
          }
          bagL.i.push(baseW, baseW + 1, baseW + 2, baseW, baseW + 2, baseW + 3);
        }
        continue;
      }
      var isTrans = (b === B.GLASS);
      var bag = isTrans ? tr : op;
      var yScale = 1.0;
      for (var fi = 0; fi < 6; fi++) {
        var f = FACES[fi];
        var nbx = x + f.n[0], nby = y + f.n[1], nbz = z + f.n[2];
        var nb = at(nbx, nby, nbz);
        var show = isTrans ? (nb === B.AIR || nb === B.WATER || nb === B.LAVA || nb === B.TORCH || (DEFS[nb] && (DEFS[nb].plant || DEFS[nb].portal))) : !isOccluder(nb);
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
    return { opaque: geo(op), trans: geo(tr), torch: geo(to), water: geo(wa), lava: geo(la) };
  }

  window.BRWorld = {
    WX: WX, WZ: WZ, WY: WY, SY: SY, CH: CH, NCX: NCX, NCZ: NCZ, B: B, T: T, DEFS: DEFS, ITEM_DEFS: ITEM_DEFS,
    ITEM_ORDER: ITEM_ORDER, RECIPES: RECIPES, SMELT: SMELT, TIER_DEFS: TIER_DEFS, ARMOR_DEFS: ARMOR_DEFS, ARMOR_PIECES: ARMOR_PIECES, ARMOR_ORDER: ARMOR_ORDER, FACES: FACES,
    generate: generate, generateEmber: generateEmber, generateVoid: generateVoid, load: load, get: getRaw, setRaw: setRaw, setEdit: setEdit, solidAt: solidAt,
    solidBlock: solidBlock, opaqueBlock: opaqueBlock, groundY: groundY, topSolidY: topSolidY, inBounds: inBounds,
    raycast: raycast, makeAtlas: makeAtlas, makeCrackTextures: makeCrackTextures, makeIcons: makeIcons,
    SHAPES: SHAPES, solidBoxes: solidBoxes, fullBox: FULL_BOX,
    buildChunkGeometry: buildChunkGeometry, uvFor: uvFor, mulberry32: mulberry32, noise2: noise2, noise3: noise3, fbm2: fbm2,
    idx: idx
  };
})();
