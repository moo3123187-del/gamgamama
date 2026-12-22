/* Hollowroot — extended content: items, recipes, quests, NPCs, bosses, biomes and hardmode.
   Runs right after world.js and before art.js / game.js. Everything original. */
(function () {
  "use strict";
  const HW = window.HW, T = HW.T, TILES = HW.TILES, ITEMS = HW.ITEMS, RECIPES = HW.RECIPES, QUESTS = HW.QUESTS;
  const TILE = HW.TILE, W = HW.W, H = HW.H;

  /* ---------------------------------------------------------------- tile flags */
  const D = (id, props) => { if (TILES[id]) Object.assign(TILES[id], props); };
  D(T.CHEST, { needsGround: true, drops: [], station: null });
  D(T.CHEST_OPEN, { needsGround: true, drops: [{ id: "chest_item", min: 1, max: 1 }] });
  D(T.FURNACE, { needsGround: true, station: "furnace" });
  D(T.ANVIL, { needsGround: true, station: "anvil" });
  D(T.ALCHEMY, { needsGround: true, station: "alchemy" });
  D(T.TINKER, { needsGround: true, station: "tinker" });
  D(T.TABLE, { needsGround: true });
  D(T.WORKBENCH, { needsGround: true });
  D(T.CHAIR, { needsSupport: false });
  D(T.DOOR, { needsSupport: false });
  D(T.HELLFORGE, { station: "furnace" });
  D(T.ALTAR, { station: "altar" });
  D(T.LIFE_CRYSTAL, { needsSupport: true });
  D(T.BLIGHT_ORB, { needsSupport: true, light: ["cool", 1.05], orb: true });
  D(T.DUSK_ORE, { tier: 2, drops: [{ id: "dusk_ore", min: 1, max: 1 }] });
  D(T.HELLSTONE, { tier: 3 });
  D(T.CACTUS, { needsSupport: true });
  D(T.CRYSTAL_BRICK, { drops: [{ id: "crystal_brick", min: 1, max: 1 }] });
  D(T.JUNGLE_LOG, { tree: true });
  D(T.EBON_LOG, { tree: true });

  /* ---------------------------------------------------------------- expansion tiles (added after the base 64) */
  const addNewTile = (key, def) => { const id = TILES.length; T[key] = id; TILES.push(def); return id; };
  addNewTile("MIRE_GRASS", { name: "Mire Grass", solid: true, opaque: true, tier: 0, hardness: 0.34, drops: [{ id: "dirt", min: 1, max: 1 }, { id: "reed", min: 1, max: 1, chance: 0.22 }], sound: "dirt" });
  addNewTile("MIRE_MUD", { name: "Mire Mud", solid: true, opaque: true, tier: 0, hardness: 0.28, drops: [{ id: "dirt", min: 1, max: 1 }], sound: "dirt" });
  addNewTile("BOG", { name: "Bog Water", solid: false, opaque: false, tier: 0, hardness: 0, drops: [], sound: "dirt", liquid: true });
  addNewTile("REED", { name: "Marsh Reed", solid: false, opaque: false, tier: 0, hardness: 0.08, drops: [{ id: "reed", min: 1, max: 1 }], sound: "plant", needsSupport: true });
  addNewTile("PEARL_ORE", { name: "Pearl Ore", solid: true, opaque: true, tier: 3, hardness: 1.15, drops: [{ id: "pearl_ore", min: 1, max: 1 }], sound: "stone", light: ["cool", 0.45] });
  addNewTile("CINDER_ROCK", { name: "Cinder Rock", solid: true, opaque: true, tier: 1, hardness: 0.72, drops: [{ id: "cinder_rock", min: 1, max: 1 }], sound: "stone" });
  addNewTile("GLASS_SAND", { name: "Glass Sand", solid: true, opaque: true, tier: 0, hardness: 0.3, drops: [{ id: "sand", min: 1, max: 1 }], sound: "dirt" });
  addNewTile("EMBER_VENT", { name: "Ember Vent", solid: true, opaque: false, tier: 2, hardness: 1.0, drops: [{ id: "cinder_rock", min: 1, max: 1 }], sound: "stone", light: ["warm", 1.0], vent: true });
  addNewTile("AETHER_ORE", { name: "Aether Ore", solid: true, opaque: true, tier: 6, hardness: 1.45, drops: [{ id: "aether_ore", min: 1, max: 1 }], sound: "stone", light: ["cool", 0.7] });
  addNewTile("CINDER_SPIRE", { name: "Cinder Spire", solid: true, opaque: false, tier: 0, hardness: 0.35, drops: [{ id: "cinder_shard", min: 1, max: 1 }], sound: "plant" });
  addNewTile("CINDER_BRICK", { name: "Cinder Brick", solid: true, opaque: true, tier: 2, hardness: 0.8, drops: [{ id: "cinder_brick", min: 1, max: 1 }], sound: "stone" });
  addNewTile("TIMER_RELAY", { name: "Timer Relay", solid: false, opaque: false, tier: 0, hardness: 0.14, drops: [{ id: "timer_relay", min: 1, max: 1 }], sound: "wood", light: ["warm", 0.32] });
  addNewTile("PLATE", { name: "Pressure Plate", solid: false, opaque: false, tier: 0, hardness: 0.1, drops: [{ id: "pressure_plate", min: 1, max: 1 }], sound: "stone", needsGround: true });
  addNewTile("DART_OFF", { name: "Dart Trap", solid: false, opaque: false, tier: 0, hardness: 0.22, drops: [{ id: "dart_trap", min: 1, max: 1 }], sound: "stone" });
  addNewTile("DART_ON", { name: "Dart Trap", solid: false, opaque: false, tier: 0, hardness: 0.22, drops: [{ id: "dart_trap", min: 1, max: 1 }], sound: "stone", light: ["warm", 0.35] });

  /* ---------------------------------------------------------------- tile art for new tiles */
  const extraTileArt = {};
  function regTile(id, fn) { extraTileArt[id] = fn; }

  regTile(T.BLIGHT, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#3a2c44");
    for (let i = 0; i < 9; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2 + ((rng() * 2) | 0), 1 + ((rng() * 2) | 0), rng() < 0.5 ? "#523c62" : "#2a2033");
    R(3, 2, 4, 1, "#6a4a80"); R(9, 7, 4, 1, "#6a4a80"); R(5, 11, 4, 1, "#2a2033");
    for (let i = 0; i < 3; i++) { const x = 2 + ((rng() * 11) | 0), y = 2 + ((rng() * 11) | 0); P(x, y, "#c07cff"); P(x + 1, y, "#8a4fd0"); }
  });
  regTile(T.EBON_LOG, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#2d2036"); R(0, 0, 16, 1, "#4a3558"); R(0, 15, 16, 1, "#1a1222");
    R(2, 0, 2, 16, "#22182c"); R(7, 1, 1, 15, "#4c3760"); R(11, 0, 2, 16, "#241a30"); R(14, 2, 1, 14, "#46325a");
    R(4, 4, 2, 3, "#160f1e"); P(4, 4, "#6a4a80"); R(9, 10, 1, 3, "#160f1e");
    if (rng() < 0.5) P(12, 3 + ((rng() * 8) | 0), "#b06cff");
    R(0, 0, 1, 16, "#1b1324"); R(15, 0, 1, 16, "rgba(0,0,0,.3)");
  });
  regTile(T.EBON_LEAF, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    const cols = ["#1d1630", "#2d2248", "#41306a", "#5a3f8e", "#8a63c4"];
    for (let i = 0; i < 40; i++) { const x = (rng() * 13) | 0, y = (rng() * 13) | 0; R(x, y, 2 + ((rng() * 2) | 0), 2, cols[(rng() * 5) | 0]); }
    R(3, 2, 3, 2, "#b78cff"); P(4, 2, "#e6d2ff"); R(10, 8, 2, 2, "#8a63c4"); P(11, 8, "#c9a6ff");
    if (rng() < 0.35) { R(7, 11, 2, 2, "#c07cff"); P(8, 11, "#f0dcff"); }
  });
  regTile(T.BLIGHT_ORB, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(6, 10, 4, 6, "#3a2a48"); R(5, 14, 6, 2, "#241a30"); R(7, 10, 1, 6, "#5a4070");
    R(3, 4, 10, 8, "#6a3ea8"); R(4, 3, 8, 10, "#8c56d6"); R(5, 3, 6, 3, "#c08cff"); R(6, 4, 3, 2, "#f0dcff");
    R(11, 7, 2, 4, "#4a2c82"); P(4, 9, "#d8a8ff"); P(12, 4, "#e6c8ff"); if (rng() < 0.5) { P(3, 3, "#c08cff"); P(13, 9, "#b47cff"); }
  });
  regTile(T.DUSK_ORE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#5c5462");
    for (let i = 0; i < 6; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2, 1 + ((rng() * 2) | 0), rng() < 0.5 ? "#746a7c" : "#463f4c");
    const cols = ["#5a3ea0", "#9a6be8", "#d4b4ff"];
    for (let i = 0; i < 5; i++) { const x = 2 + ((rng() * 11) | 0), y = 2 + ((rng() * 11) | 0); R(x, y, 3, 2, cols[0]); R(x, y, 2, 1, cols[1]); P(x, y, cols[2]); }
    R(15, 0, 1, 16, "rgba(0,0,0,.22)"); R(0, 15, 16, 1, "rgba(0,0,0,.24)");
  });
  regTile(T.ASH, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#4a4648");
    for (let i = 0; i < 12; i++) R((rng() * 14) | 0, (rng() * 14) | 0, 1 + ((rng() * 2) | 0), 1, rng() < 0.5 ? "#625d5e" : "#353234");
    R(2 + ((rng() * 8) | 0), 6, 4, 1, "#2a2628"); P(3 + ((rng() * 9) | 0), 11, "#8a7a70"); if (rng() < 0.3) P(10, 3, "#ff9a4a");
  });
  regTile(T.HELLSTONE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#3a2624");
    for (let i = 0; i < 7; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2, 2, rng() < 0.5 ? "#523330" : "#2a1a18");
    R(3, 4, 2, 7, "#ff7a2a"); R(4, 5, 1, 5, "#ffd05a"); R(9, 3, 2, 6, "#ff8a34"); R(10, 4, 1, 3, "#fff0a8"); R(7, 10, 5, 2, "#e85a20"); R(11, 11, 2, 3, "#ffb84a");
    P(4, 7, "#fff6d0"); P(10, 5, "#fff6d0");
  });
  regTile(T.OBSIDIAN, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#1a1424");
    R(0, 0, 16, 2, "#3a2c52"); R(3, 3, 4, 1, "#4a3a6a"); R(9, 7, 5, 1, "#33284c"); R(4, 11, 4, 1, "#33284c");
    R(6, 4, 1, 6, "#6a549c"); P(6, 4, "#b89aff"); R(12, 9, 1, 4, "#54427e"); P(12, 9, "#8a70c0");
    R(15, 0, 1, 16, "rgba(0,0,0,.3)"); R(0, 15, 16, 1, "rgba(0,0,0,.3)");
  });
  regTile(T.CHEST, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(1, 6, 14, 9, "#8a5a2f"); R(1, 6, 14, 2, "#b9824a"); R(2, 8, 12, 6, "#7a4d28"); R(1, 13, 14, 2, "#5c3a1e");
    R(1, 9, 2, 3, "#e0b04a"); R(13, 9, 2, 3, "#e0b04a"); R(7, 9, 2, 4, "#f0c860"); P(7, 10, "#5c3a1e"); P(8, 10, "#fff0b0");
    R(1, 6, 14, 1, "#e0b04a"); if (rng() < 0.5) P(4, 11, "#c99a58");
  });
  regTile(T.CHEST_OPEN, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(1, 8, 14, 7, "#8a5a2f"); R(2, 10, 12, 4, "#3a2414"); R(1, 13, 14, 2, "#5c3a1e"); R(1, 8, 14, 1, "#e0b04a");
    R(1, 2, 14, 3, "#b9824a"); R(1, 2, 14, 1, "#e0b04a"); R(2, 5, 12, 2, "#7a4d28"); R(1, 5, 14, 1, "#5c3a1e");
    P(7, 10, "#ffe27a"); P(10, 11, "#9fe0ff"); P(4, 11, "#c99a58");
  });
  regTile(T.FURNACE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(2, 3, 12, 13, "#5a5f66"); R(2, 3, 12, 2, "#7e858c"); R(3, 5, 10, 10, "#474c52");
    R(5, 9, 6, 5, "#1c1410"); R(5, 11, 6, 3, "#ff8a30"); R(6, 10, 4, 3, "#ffd05a"); R(7, 11, 2, 2, "#fff4c0");
    R(2, 15, 12, 2, "#3a3e43"); R(12, 4, 2, 2, "#2a2d31"); if (rng() < 0.4) P(4, 2, "#9aa2a8");
  });
  regTile(T.ANVIL, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(2, 5, 12, 3, "#4a4f57"); R(3, 5, 10, 1, "#8a939c"); R(1, 6, 3, 3, "#5c626b"); R(12, 6, 3, 2, "#3a3e45");
    R(6, 8, 4, 4, "#3f444b"); R(4, 12, 8, 3, "#34383e"); R(4, 12, 8, 1, "#646b74"); P(5, 5, "#c8d0d8");
  });
  regTile(T.ALCHEMY, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(1, 8, 14, 2, "#c79a5c"); R(1, 8, 14, 1, "#e9c98a"); R(2, 10, 2, 6, "#7c5730"); R(12, 10, 2, 6, "#7c5730");
    R(5, 5, 4, 4, "#9ad8ff"); R(6, 3, 2, 2, "#d6f2ff"); R(6, 6, 2, 2, "#e8ffff"); R(5, 9, 4, 1, "#5c8eb0");
    R(10, 6, 3, 3, "#c07cff"); R(11, 4, 1, 2, "#e6d2ff"); P(12, 5, "#f0dcff"); if (rng() < 0.5) P(14, 6, "#9ad8ff");
  });
  regTile(T.LIFE_CRYSTAL, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(7, 11, 2, 5, "#5c3a2c"); R(6, 14, 4, 2, "#3e2620"); R(5, 6, 6, 7, "#c8324a"); R(6, 4, 4, 9, "#f05a6a"); R(7, 3, 2, 4, "#ffb0a8");
    R(11, 8, 3, 5, "#e0485e"); R(12, 7, 1, 3, "#ffd0c8"); R(3, 9, 3, 4, "#d83e56"); R(4, 8, 1, 2, "#ffb8b0");
    if (rng() < 0.6) P(8, 5, "#ffffff"); P(12, 9, "#fff0e8");
  });
  regTile(T.JUNGLE_GRASS, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#4f3a26");
    for (let i = 0; i < 9; i++) R((rng() * 13) | 0, 5 + ((rng() * 10) | 0), 2, 1, rng() < 0.5 ? "#634a30" : "#3c2b1c");
    R(0, 0, 16, 4, "#2f6e3a"); R(0, 0, 16, 1, "#63b85a");
    for (let x = 0; x < 16; x++) { const h = rng(); if (h < 0.55) R(x, 4, 1, 1 + ((rng() * 3) | 0), h < 0.25 ? "#3f8a48" : "#24562f"); if (h > 0.75) R(x, 0, 1, 2, "#93dd72"); }
    if (rng() < 0.4) { P(4 + ((rng() * 8) | 0), 1, "#f3d160"); }
  });
  regTile(T.JUNGLE_LOG, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#59402a"); R(0, 0, 16, 1, "#7a5a3a"); R(2, 0, 2, 16, "#44301f"); R(7, 1, 1, 15, "#6e5236"); R(11, 0, 2, 16, "#46321f");
    R(4, 5 + ((rng() * 4) | 0), 2, 3, "#2e2014"); R(10, 8, 1, 3, "#2e2014");
    for (let i = 0; i < 3; i++) { const y = (rng() * 12) | 0; R(13, y, 3, 2, "#3f8a48"); P(14, y, "#7cc16d"); }
    R(0, 0, 1, 16, "#3a2918"); R(15, 0, 1, 16, "rgba(0,0,0,.25)");
  });
  regTile(T.MUD, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#4a3524");
    for (let i = 0; i < 12; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2, 1 + ((rng() * 2) | 0), rng() < 0.5 ? "#5e4630" : "#33241a");
    R(2 + v3(rng), 5, 4, 1, "#6e5438"); P(9, 11, "#2a1d14"); P(12, 3, "#6e5438");
  });
  function v3(rng) { return (rng() * 6) | 0; }
  regTile(T.HIVE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#b8822a");
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const cx = 2 + x * 4 + (y % 2 ? 2 : 0), cy = 2 + y * 4;
      R(cx, cy, 3, 3, "#e8b23e"); R(cx, cy, 3, 1, "#ffd670"); P(cx + 1, cy + 2, "#8a5c18");
    }
    R(0, 0, 16, 1, "rgba(255,240,190,.3)"); R(0, 15, 16, 1, "rgba(0,0,0,.25)");
  });
  regTile(T.TEMPLE_BRICK, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#2e3a26");
    for (let row = 0; row < 4; row++) { const y = row * 4, off = (row % 2) * 4; for (let bx = -8; bx < 16; bx += 8) { const x0 = Math.max(0, bx + off), x1 = Math.min(16, bx + off + 7); if (x1 > x0) { R(x0, y, x1 - x0, 3, (row + bx / 8) % 2 ? "#5c6e3e" : "#4c5c34"); R(x0, y, x1 - x0, 1, "#7e9258"); } } }
    R(6, 2, 4, 2, "#c8a23c"); R(7, 2, 2, 1, "#ffe27a"); if (rng() < 0.5) P(11, 10, "#c8a23c");
  });
  regTile(T.DUNGEON_BRICK, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#1c2636");
    for (let row = 0; row < 4; row++) { const y = row * 4, off = (row % 2) * 4; for (let bx = -8; bx < 16; bx += 8) { const x0 = Math.max(0, bx + off), x1 = Math.min(16, bx + off + 7); if (x1 > x0) { R(x0, y, x1 - x0, 3, (row + bx / 8) % 2 ? "#3c4e68" : "#33445c"); R(x0, y, x1 - x0, 1, "#58708e"); } } }
    if (rng() < 0.3) { R(5, 9, 3, 2, "#1c2636"); P(6, 9, "#8aa4c4"); }
  });
  regTile(T.SNOW, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#dbe8f2"); R(0, 0, 16, 3, "#f4fbff");
    for (let i = 0; i < 7; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2, 1, rng() < 0.5 ? "#c2d6e6" : "#eef7ff");
    P(4 + ((rng() * 8) | 0), 6, "#a8c4da"); R(0, 15, 16, 1, "#b6cfe2");
  });
  regTile(T.ICE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#8ec8e6"); R(0, 0, 16, 2, "#c6ecfa"); R(2, 4, 5, 1, "#e8fbff"); R(9, 8, 5, 1, "#b6e2f6"); R(4, 12, 6, 1, "#6aa8c8");
    R(6, 3, 1, 9, "#d0f2ff"); P(11, 5, "#ffffff"); P(3, 9, "#ffffff"); R(0, 15, 16, 1, "rgba(30,80,110,.4)");
  });
  regTile(T.CACTUS, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(6, 1, 4, 15, "#3f8a4e"); R(7, 1, 1, 15, "#72c47a"); R(9, 1, 1, 15, "#2c6537");
    R(2, 5, 4, 2, "#3f8a4e"); R(2, 3, 2, 3, "#4a9a58"); R(10, 8, 4, 2, "#3f8a4e"); R(12, 10, 2, 3, "#4a9a58");
    P(6, 3, "#f0e0a0"); P(9, 6, "#f0e0a0"); P(6, 10, "#f0e0a0"); P(9, 13, "#f0e0a0"); P(4, 3, "#ffe9a8");
  });
  regTile(T.LAVA, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "rgba(224,88,24,.94)"); R(0, 0, 16, 3, "#ffb23e"); R(0, 0, 16, 1, "#ffe98a");
    for (let i = 0; i < 6; i++) R((rng() * 12) | 0, 4 + ((rng() * 10) | 0), 3 + ((rng() * 2) | 0), 1, rng() < 0.5 ? "#ff8a2a" : "#c94a1c");
    P(4 + ((rng() * 8) | 0), 5, "#fff0a8"); P(10, 11, "#ffd05a"); R(2, 14, 5, 1, "#a83a14");
  });
  regTile(T.HELLFORGE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(1, 4, 14, 12, "#2c2228"); R(1, 4, 14, 2, "#54404a"); R(2, 6, 12, 9, "#1e161a");
    R(4, 9, 8, 5, "#2a1410"); R(4, 11, 8, 3, "#ff5a1c"); R(5, 9, 6, 4, "#ffb23e"); R(7, 10, 2, 3, "#fff4c0");
    R(13, 2, 2, 4, "#3a2c32"); P(3, 3, "#ff8a30"); if (rng() < 0.5) P(12, 2, "#ffd05a");
  });
  regTile(T.GLIMMER_GRASS, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#6a4a5a");
    for (let i = 0; i < 8; i++) R((rng() * 13) | 0, 5 + ((rng() * 10) | 0), 2, 1, rng() < 0.5 ? "#a8789a" : "#523644");
    R(0, 0, 16, 4, "#c87ab0"); R(0, 0, 16, 1, "#ffc8ec");
    for (let x = 0; x < 16; x++) { const h = rng(); if (h < 0.55) R(x, 4, 1, 1 + ((rng() * 2) | 0), h < 0.25 ? "#9ad8e8" : "#e69ad0"); if (h > 0.7) R(x, 0, 1, 2, "#b0f0ff"); }
    if (rng() < 0.5) { R(2, 5, 1, 5, "#3f8a8e"); P(2, 4, "#a9fbf0"); R(12, 4, 1, 4, "#3f8a8e"); P(12, 3, "#ffd0f0"); }
  });
  regTile(T.ALTAR, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(2, 10, 12, 6, "#3a2440"); R(3, 8, 10, 3, "#5a3a66"); R(3, 8, 10, 1, "#8a5a9c");
    R(1, 13, 3, 3, "#2a1a30"); R(12, 13, 3, 3, "#2a1a30"); R(4, 5, 8, 4, "#7a4a9a"); R(5, 4, 6, 2, "#b87cff"); R(7, 2, 2, 3, "#e6c8ff");
    P(8, 1, "#ffe8a8"); P(2, 7, "#ffd0ff"); P(14, 7, "#ffd0ff"); if (rng() < 0.5) P(11, 6, "#f0dcff");
  });
  regTile(T.TABLE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(1, 6, 14, 3, "#c79a5c"); R(1, 6, 14, 1, "#ecc588"); R(1, 9, 14, 1, "#7c5730");
    R(2, 10, 2, 6, "#8c6236"); R(12, 10, 2, 6, "#8c6236"); P(5, 7, "#fff0c0"); P(10, 7, "#fff0c0"); R(6, 4, 4, 2, "#e9d8a8");
  });
  regTile(T.CHAIR, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(4, 4, 2, 12, "#9c6e3a"); R(4, 4, 2, 1, "#d0a060"); R(4, 8, 8, 2, "#c79a5c"); R(11, 10, 2, 6, "#7c5730"); R(4, 9, 9, 1, "#e2b878"); P(10, 6, "#8c6236");
  });
  regTile(T.DOOR, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(3, 1, 10, 15, "#7a5228"); R(4, 2, 8, 13, "#9c6e38"); R(4, 2, 8, 1, "#c89858"); R(5, 4, 6, 3, "#8a5c2c"); R(5, 9, 6, 4, "#8a5c2c");
    R(10, 8, 2, 2, "#f0c860"); P(11, 8, "#fff0b0"); R(3, 14, 10, 2, "#5c3c1c"); if (rng() < 0.5) P(6, 6, "#b88648");
  });
  regTile(T.TINKER, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(1, 6, 14, 3, "#8c9298"); R(1, 6, 14, 1, "#c8d0d6"); R(1, 9, 14, 1, "#5c6268");
    R(2, 10, 2, 6, "#6a4526"); R(12, 10, 2, 6, "#6a4526"); R(4, 3, 5, 4, "#c8a23c"); R(5, 4, 3, 2, "#5c4a18"); P(8, 4, "#ffe27a");
    R(10, 4, 4, 3, "#7a8a94"); R(11, 5, 2, 1, "#e8f0f4"); P(7, 7, "#f0c860");
  });
  regTile(T.AZURE_ORE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#586068");
    for (let i = 0; i < 6; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2, 2, rng() < 0.5 ? "#6e7880" : "#454c54");
    for (let i = 0; i < 5; i++) { const x = 2 + ((rng() * 11) | 0), y = 2 + ((rng() * 11) | 0); R(x, y, 3, 2, "#1f6a92"); R(x, y, 2, 1, "#58c8f0"); P(x, y, "#d0f6ff"); }
    R(15, 0, 1, 16, "rgba(0,0,0,.22)"); R(0, 15, 16, 1, "rgba(0,0,0,.24)");
  });
  regTile(T.AMBER_ORE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#5c5a58");
    for (let i = 0; i < 6; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2, 2, rng() < 0.5 ? "#74706c" : "#484542");
    for (let i = 0; i < 5; i++) { const x = 2 + ((rng() * 11) | 0), y = 2 + ((rng() * 11) | 0); R(x, y, 3, 2, "#b06a18"); R(x, y, 2, 1, "#ffb84a"); P(x, y, "#fff0c0"); }
    R(15, 0, 1, 16, "rgba(0,0,0,.22)"); R(0, 15, 16, 1, "rgba(0,0,0,.24)");
  });
  regTile(T.LUMEN_ORE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#4a4e58");
    for (let i = 0; i < 6; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2, 2, rng() < 0.5 ? "#626874" : "#383c44");
    for (let i = 0; i < 5; i++) { const x = 2 + ((rng() * 11) | 0), y = 2 + ((rng() * 11) | 0); R(x, y, 3, 2, "#b8a22a"); R(x, y, 2, 1, "#fff08a"); P(x, y, "#ffffff"); }
    R(15, 0, 1, 16, "rgba(0,0,0,.22)"); R(0, 15, 16, 1, "rgba(0,0,0,.24)");
  });
  regTile(T.CRYSTAL_BRICK, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#3c5a6e");
    for (let row = 0; row < 4; row++) { const y = row * 4, off = (row % 2) * 4; for (let bx = -8; bx < 16; bx += 8) { const x0 = Math.max(0, bx + off), x1 = Math.min(16, bx + off + 7); if (x1 > x0) { R(x0, y, x1 - x0, 3, (row + bx / 8) % 2 ? "#6fb6d6" : "#5aa2c2"); R(x0, y, x1 - x0, 1, "#b6ecff"); } } }
    if (rng() < 0.4) P(7, 8, "#ffffff");
  });
  /* mechanisms, brewing stand and starfall ore */
  regTile(T.WIRE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 7, 16, 2, "#7a4a28"); R(0, 7, 16, 1, "#d8944a"); R(7, 1, 2, 14, "#8a542c"); R(7, 1, 1, 14, "#e8a85a");
    R(7, 7, 2, 2, "#ffd88a"); P(8, 8, "#fff2c8"); if (rng() < 0.5) P(3, 7, "#ffe6b0"); if (rng() < 0.5) P(12, 8, "#ffe6b0");
  });
  regTile(T.LAMP_OFF, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(7, 0, 2, 3, "#4a4f57"); R(5, 3, 6, 2, "#6a727c"); R(5, 3, 6, 1, "#9aa4ae");
    R(4, 5, 8, 9, "#3a4048"); R(5, 6, 6, 7, "#525c66"); R(6, 7, 4, 5, "#3e4852"); R(5, 13, 6, 2, "#59626c");
    R(6, 8, 1, 3, "#6c7884"); P(9, 10, "#6c7884"); R(2, 6, 1, 6, "#4a4f57"); R(13, 6, 1, 6, "#4a4f57");
  });
  regTile(T.LAMP_ON, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(7, 0, 2, 3, "#6a5a3a"); R(5, 3, 6, 2, "#c8a86a"); R(5, 3, 6, 1, "#f4e2a8");
    R(4, 5, 8, 9, "#c8a23c"); R(5, 6, 6, 7, "#ffe27a"); R(6, 7, 4, 5, "#fff6c0"); R(7, 8, 2, 3, "#ffffff"); R(5, 13, 6, 2, "#b08a3a");
    R(2, 6, 1, 6, "#e9c46a"); R(13, 6, 1, 6, "#e9c46a"); if (rng() < 0.6) { P(3, 4, "#fff0b0"); P(12, 4, "#fff0b0"); }
  });
  regTile(T.LEVER, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(4, 11, 8, 4, "#5a5f66"); R(4, 11, 8, 1, "#9aa4ae"); R(5, 13, 6, 1, "#3a3e44"); R(7, 9, 2, 3, "#3a3e44");
    R(8, 4, 3, 7, "#8a6a3a"); R(8, 4, 1, 7, "#d8b46a"); R(6, 2, 6, 4, "#c8402e"); R(7, 2, 4, 2, "#ff7a5a"); P(7, 3, "#ffd0b8");
    R(12, 12, 2, 2, "#f0c860");
  });
  regTile(T.SPIKE_OFF, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(1, 12, 14, 3, "#4a4f57"); R(1, 12, 14, 1, "#7c848c"); R(3, 7, 2, 6, "#5a5f66"); R(7, 6, 2, 7, "#5a5f66"); R(11, 7, 2, 6, "#5a5f66");
    R(3, 7, 2, 1, "#aab4be"); R(7, 6, 2, 1, "#aab4be"); R(11, 7, 2, 1, "#aab4be"); P(5, 14, "#2e3136"); P(10, 14, "#2e3136");
  });
  regTile(T.SPIKE_ON, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(1, 13, 14, 2, "#5a4038"); R(1, 13, 14, 1, "#b06a4a"); R(2, 8, 3, 5, "#c8d0d8"); R(2, 4, 1, 5, "#eef4f8"); R(4, 9, 1, 4, "#8a949c");
    R(6, 7, 3, 6, "#c8d0d8"); R(7, 2, 1, 6, "#f6fafc"); R(8, 8, 1, 5, "#8a949c"); R(10, 8, 3, 5, "#c8d0d8"); R(11, 4, 1, 5, "#eef4f8"); R(12, 9, 1, 4, "#8a949c");
    P(3, 4, "#ff8a6a"); P(7, 2, "#ff8a6a"); P(11, 4, "#ff8a6a");
  });
  regTile(T.BREW, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(2, 9, 12, 2, "#8a6a3a"); R(2, 9, 12, 1, "#d0a860"); R(3, 11, 2, 5, "#5c4222"); R(11, 11, 2, 5, "#5c4222"); R(5, 13, 6, 1, "#5c4222");
    R(5, 5, 6, 5, "#5a6470"); R(6, 5, 4, 1, "#9aa8b4"); R(6, 6, 4, 3, "#8fd077"); P(7, 7, "#d6ffc0"); P(9, 6, "#b8f0a0");
    R(6, 3, 4, 2, "#7a4a8a"); R(7, 1, 2, 2, "#c88aff"); P(9, 2, "#ffe0ff"); R(12, 6, 2, 4, "#3f9ac8"); R(12, 6, 2, 1, "#9ad8ff"); P(12, 4, "#d6f2ff");
    R(1, 6, 1, 8, "#6a5230"); R(14, 6, 1, 8, "#6a5230");
  });
  regTile(T.METEOR, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#3a2c4e");
    for (let i = 0; i < 7; i++) R((rng() * 12) | 0, (rng() * 12) | 0, 2 + ((rng() * 2) | 0), 2, rng() < 0.5 ? "#52406e" : "#2a2038");
    R(3, 4, 3, 5, "#8a4ad0"); R(4, 3, 2, 6, "#e08aff"); P(4, 4, "#fff0ff"); R(9, 8, 3, 4, "#b06aff"); R(10, 7, 2, 5, "#ffb0ff"); P(11, 8, "#ffffff");
    R(6, 11, 4, 2, "#6a3aa8"); P(7, 11, "#d8a0ff"); R(16, 0, 0, 0, "#000"); R(0, 0, 16, 1, "rgba(255,220,255,.18)"); R(15, 0, 1, 16, "rgba(0,0,0,.2)"); R(0, 15, 16, 1, "rgba(0,0,0,.24)");
  });

  /* ---------------------------------------------------------------- tile art for the expansion tiles */
  regTile(T.MIRE_GRASS, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#3b4428");
    for (let i = 0; i < 10; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2, 2, rng() < 0.5 ? "#4c5732" : "#2c3420");
    R(0, 0, 16, 3, "#6f8a3e"); R(0, 3, 16, 1, "#4e6a30");
    for (let i = 0; i < 6; i++) { const x = (rng() * 14) | 0; R(x, 0, 1, 2 + ((rng() * 2) | 0), i % 2 ? "#9ab858" : "#86a44c"); }
    P(3 + ((rng() * 9) | 0), 6, "#c8d878");
  });
  regTile(T.MIRE_MUD, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#4a3f2c");
    for (let i = 0; i < 11; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2 + ((rng() * 2) | 0), 1 + ((rng() * 2) | 0), rng() < 0.5 ? "#5c4e38" : "#352d1e");
    R(2 + ((rng() * 8) | 0), 5, 5, 1, "#6a5c42"); P(4 + ((rng() * 7) | 0), 11, "#7c6c50");
    if (rng() < 0.4) P(10, 3, "#3f6a4a");
  });
  regTile(T.BOG, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#2c4440"); R(0, 0, 16, 2, "#3f6258"); R(0, 2, 16, 1, "#35524a");
    for (let i = 0; i < 7; i++) R((rng() * 11) | 0, 4 + ((rng() * 10) | 0), 3 + ((rng() * 3) | 0), 1, rng() < 0.5 ? "#3c5a52" : "#243834");
    P(3 + ((rng() * 9) | 0), 5 + ((rng() * 8) | 0), "#7ab09a");
    if (rng() < 0.55) { R(9, 3, 3, 2, "#4f8a5c"); P(10, 3, "#8ad890"); }
  });
  regTile(T.REED, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(4, 5, 2, 11, "#5a7a3a"); R(9, 3, 2, 13, "#4c6a34"); R(12, 7, 1, 9, "#668a44");
    R(4, 5, 1, 11, "#8aa858"); R(9, 3, 1, 13, "#7c9a4c");
    R(4, 2, 2, 4, "#7a5a32"); R(9, 1, 2, 3, "#6a4c2a"); P(5, 2, "#c8a86a"); P(10, 1, "#c8a86a");
    if (rng() < 0.5) P(12, 6, "#d8c878");
  });
  regTile(T.PEARL_ORE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#5a6468");
    for (let i = 0; i < 7; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2, 1, rng() < 0.5 ? "#748086" : "#444c50");
    for (let i = 0; i < 4; i++) { const x = 2 + ((rng() * 10) | 0), y = 2 + ((rng() * 10) | 0); R(x, y, 4, 3, "#c8dce4"); R(x + 1, y, 2, 2, "#ffffff"); P(x, y + 2, "#8fb8c8"); }
    R(15, 0, 1, 16, "rgba(0,0,0,.22)"); R(0, 15, 16, 1, "rgba(0,0,0,.24)");
  });
  regTile(T.CINDER_ROCK, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#3c3434");
    for (let i = 0; i < 9; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2 + ((rng() * 2) | 0), 2, rng() < 0.5 ? "#523f3a" : "#2a2426");
    R(3, 4, 5, 2, "#5e433c"); R(8, 9, 4, 2, "#2e2628"); R(2, 11, 4, 1, "#6a4034");
    if (rng() < 0.5) { P(10, 4, "#ff8a3c"); P(9, 13, "#ffb544"); } R(0, 0, 16, 1, "rgba(255,150,80,.18)");
  });
  regTile(T.GLASS_SAND, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#b89a6a"); R(0, 0, 16, 2, "#dcc48e");
    for (let i = 0; i < 8; i++) R((rng() * 13) | 0, 3 + ((rng() * 11) | 0), 2, 1, rng() < 0.5 ? "#8a7450" : "#e8d8b0");
    P(3 + ((rng() * 10) | 0), 5 + ((rng() * 8) | 0), "#fff6e0"); P(3 + ((rng() * 10) | 0), 5 + ((rng() * 8) | 0), "#c8f0ff");
    if (rng() < 0.5) { R(5, 8, 4, 1, "#7fd0d8"); P(6, 8, "#e0fbff"); }
  });
  regTile(T.EMBER_VENT, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#2e2626"); R(0, 10, 16, 6, "#3e3331");
    R(3, 11, 10, 4, "#1a1416"); R(4, 9, 8, 3, "#2a1e1e");
    R(5, 12, 6, 2, "#ff8a2e"); R(6, 12, 4, 2, "#ffd05a"); R(7, 13, 2, 1, "#fff3c0");
    P(3 + ((rng() * 3) | 0), 4 + ((rng() * 4) | 0), "#ff9a3c"); P(11 + ((rng() * 2) | 0), 3 + ((rng() * 5) | 0), "#ffb544");
    R(2, 8, 2, 2, "#5a3a30"); R(12, 7, 2, 2, "#5a3a30");
  });
  regTile(T.AETHER_ORE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#3a4a58");
    for (let i = 0; i < 7; i++) R((rng() * 13) | 0, (rng() * 13) | 0, 2, 1, rng() < 0.5 ? "#4c6274" : "#2a3640");
    for (let i = 0; i < 4; i++) { const x = 2 + ((rng() * 10) | 0), y = 2 + ((rng() * 10) | 0); R(x, y, 3, 4, "#3f9ac8"); R(x + 1, y, 2, 2, "#b8f2ff"); P(x, y + 1, "#e8ffff"); P(x + 2, y + 3, "#6fd0f0"); }
    R(15, 0, 1, 16, "rgba(0,0,0,.22)"); R(0, 15, 16, 1, "rgba(0,0,0,.24)");
  });
  regTile(T.CINDER_SPIRE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(6, 6, 4, 10, "#4a3434"); R(7, 3, 2, 12, "#5e403c"); R(8, 5, 1, 10, "#7a5450");
    R(5, 9, 1, 3, "#5e403c"); R(10, 7, 1, 4, "#3e2c2c"); R(4, 12, 2, 2, "#3e2c2c");
    P(8, 4, "#ff8a3c"); P(7, 8, "#ffb544"); if (rng() < 0.5) P(9, 11, "#ffd05a");
    R(6, 12, 4, 4, "#3a2a2c");
  });
  regTile(T.CINDER_BRICK, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(0, 0, 16, 16, "#2a2222");
    for (let r = 0; r < 4; r++) for (let b = 0; b < 3; b++) {
      const x = b * 6 - (r % 2) * 3, y = r * 4;
      const w = Math.min(5, 16 - Math.max(0, x)), x0 = Math.max(0, x);
      if (w > 0) { R(x0, y, w, 3, r % 2 ? "#4c3a38" : "#58423e"); R(x0, y, w, 1, "#6e5450"); }
    }
    if (rng() < 0.4) P(11, 11, "#ff8a3c");
  });
  regTile(T.TIMER_RELAY, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(2, 2, 12, 12, "#5a4632"); R(3, 3, 10, 10, "#8a6c48"); R(4, 4, 8, 8, "#2a2622");
    P(8, 8, "#ffd05a"); R(8, 5, 1, 3, "#ffe9a0"); R(8, 8, 3, 1, "#ffe9a0"); R(5, 5, 1, 1, "#c8a86a"); R(11, 11, 1, 1, "#c8a86a");
    R(1, 1, 14, 1, "#3a2e20"); R(1, 14, 14, 1, "#3a2e20"); P(4, 12, "#ff8a3c"); P(11, 12, "#ff8a3c");
  });
  regTile(T.PLATE, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(1, 11, 14, 4, "#3a3e44"); R(2, 9, 12, 4, "#6a7078"); R(3, 9, 10, 2, "#9aa2aa"); R(5, 8, 6, 1, "#c8d0d8");
    P(4, 8, "#7fb0c8"); P(11, 8, "#7fb0c8"); P(7, 11, "#ffe27a"); P(8, 11, "#ffe27a");
  });
  regTile(T.DART_OFF, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(2, 3, 12, 11, "#42474e"); R(3, 4, 10, 9, "#5c646c"); R(4, 5, 8, 3, "#2a2e33");
    R(6, 8, 4, 1, "#c8a86a"); R(5, 9, 6, 1, "#8a6a3a"); R(7, 10, 2, 3, "#6a7078");
    P(11, 6, "#353a40"); P(3, 11, "#23272b");
  });
  regTile(T.DART_ON, (c, id, rng, H) => {
    const R = H.R, P = H.P;
    R(2, 3, 12, 11, "#4a4248"); R(3, 4, 10, 9, "#6c5c64"); R(4, 5, 8, 3, "#221c1e");
    R(6, 8, 4, 1, "#ffd05a"); R(5, 9, 6, 1, "#ffb544"); R(8, 4, 2, 3, "#e8eef2"); P(9, 3, "#ffffff");
    P(11, 6, "#ff8a3c"); P(3, 11, "#ffb544"); P(5, 5, "#fff3c0");
  });

  const _origRegister = HW.registerTileArt;
  if (_origRegister) _origRegister(extraTileArt);
  HW.extraTileArt = extraTileArt;

  /* ---------------------------------------------------------------- new items */
  const I = (id, def) => { ITEMS[id] = def; };
  const ORES = { icon: "ore" };
  // tools
  I("pick_dusk", { name: "Dusk Pickaxe", short: "Tool · mines azure", desc: "A violet pick forged from blight metal. Cracks azure ore in hardmode rock.", tool: true, tier: 4, speed: 1.68, dmg: 16, icon: "pick2", c1: "#5a4a8c", c2: "#c3b2ff" });
  I("pick_azure", { name: "Azure Pickaxe", short: "Tool · mines amber", desc: "A cold blue pick. Splits amber ore and everything softer.", tool: true, tier: 5, speed: 1.95, dmg: 20, icon: "pick2", c1: "#2f7fa8", c2: "#a6eaff" });
  I("pick_lumen", { name: "Lumen Pickaxe", short: "Tool · mines everything", desc: "A radiant pick that breaks every ore in the grove.", tool: true, tier: 6, speed: 2.2, dmg: 24, icon: "pick2", c1: "#b88a22", c2: "#fff2a8" });
  // swords
  I("sword_dusk", { name: "Dusk Sword", short: "Weapon · 40 dmg", desc: "A violet longsword that hums near the blight.", weapon: 40, icon: "sword2", c1: "#5a4a8c", c2: "#cbb8ff" });
  I("sword_ember", { name: "Ember Sword", short: "Weapon · 52 dmg", desc: "A blazing blade forged from hellstone. Wide, burning arcs.", weapon: 52, icon: "sword2", c1: "#a3441e", c2: "#ffd07a" });
  I("sword_azure", { name: "Azure Sword", short: "Weapon · 66 dmg", desc: "A hardmode blade of singing blue steel.", weapon: 66, icon: "sword2", c1: "#2f7fa8", c2: "#b6f0ff" });
  I("sword_lumen", { name: "Lumen Sword", short: "Weapon · 82 dmg", desc: "The brightest blade in the grove. It cuts like dawn.", weapon: 82, icon: "sword2", c1: "#b88a22", c2: "#fff6c0" });
  // bows
  I("bow_wood", { name: "Hunter's Bow", short: "Bow · 10 dmg · uses arrows", desc: "A simple yew bow. Fires Barbed Arrows toward your cursor with RMB or the Use button.", weapon: 10, kind: "bow", ammo: "arrow", icon: "bow", c1: "#9a6a3a", c2: "#e2b878" });
  I("bow_dusk", { name: "Dusk Bow", short: "Bow · 19 dmg · uses arrows", desc: "A blightwood bow that flings arrows with a violet trail.", weapon: 19, kind: "bow", ammo: "arrow", icon: "bow", c1: "#5a4a8c", c2: "#c3b2ff" });
  I("bow_amber", { name: "Amber Bow", short: "Bow · 33 dmg · uses arrows", desc: "A hardmode greatbow of amber and sinew.", weapon: 33, kind: "bow", ammo: "arrow", icon: "bow", c1: "#b06a18", c2: "#ffd07a" });
  I("bow_lumen", { name: "Lumen Bow", short: "Bow · 48 dmg · uses arrows", desc: "A radiant bow that fires bolts of light.", weapon: 48, kind: "bow", ammo: "arrow", icon: "bow", c1: "#b88a22", c2: "#fff6c0" });
  // staffs
  I("staff_ember", { name: "Ember Staff", short: "Magic · 16 dmg · 6 mana", desc: "Hurls a bolt of fire toward your cursor. Uses mana (RMB or Use button).", weapon: 16, kind: "staff", mana: 6, elem: "ember", icon: "staff", c1: "#8a3a1c", c2: "#ffb544" });
  I("staff_frost", { name: "Frost Staff", short: "Magic · 24 dmg · 8 mana", desc: "Fires a shard of ice that pierces one foe. Uses mana.", weapon: 24, kind: "staff", mana: 8, elem: "frost", icon: "staff", c1: "#2f6a9a", c2: "#b6f0ff" });
  I("staff_amber", { name: "Amber Staff", short: "Magic · 34 dmg · 10 mana", desc: "Looses a heavy amber orb that bursts on impact. Uses mana.", weapon: 34, kind: "staff", mana: 10, elem: "amber", icon: "staff", c1: "#b06a18", c2: "#ffe08a" });
  I("staff_lumen", { name: "Lumen Staff", short: "Magic · 48 dmg · 13 mana", desc: "Casts lances of daylight that pierce through foes. Uses mana.", weapon: 48, kind: "staff", mana: 13, elem: "lumen", icon: "staff", c1: "#b88a22", c2: "#fff6c0" });
  // armor sets
  const ARMOR = {
    copper: { label: "Copper", def: [2, 3, 2], c1: "#b96a3c", c2: "#ffc58a" },
    iron: { label: "Iron", def: [4, 5, 4], c1: "#8c9dad", c2: "#eef5fa" },
    dusk: { label: "Dusk", def: [6, 8, 6], c1: "#5a4a8c", c2: "#c3b2ff" },
    ember: { label: "Ember", def: [8, 10, 8], c1: "#9a3e1c", c2: "#ffb85a" },
    azure: { label: "Azure", def: [11, 13, 11], c1: "#2f7fa8", c2: "#a6eaff" },
    amber: { label: "Amber", def: [14, 17, 14], c1: "#b06a18", c2: "#ffe08a" },
    lumen: { label: "Lumen", def: [18, 21, 18], c1: "#b88a22", c2: "#fff6c0" },
    reed: { label: "Reed", def: [5, 6, 5], c1: "#6f8a3e", c2: "#d8e08a" },
    pearl: { label: "Pearl", def: [9, 11, 9], c1: "#8fa8b8", c2: "#f4fbff" },
    aether: { label: "Aether", def: [20, 24, 20], c1: "#2f7f9a", c2: "#d8f6ff" }
  };
  const PIECES = [["helm", "Helm"], ["mail", "Breastplate"], ["greaves", "Greaves"]];
  const SETS = {
    copper: { name: "Copper Set", bonus: "+10 max health", hp: 10 },
    iron: { name: "Iron Set", bonus: "+4 defense", def: 4 },
    dusk: { name: "Dusk Set", bonus: "+8% critical chance", crit: 0.08 },
    ember: { name: "Ember Set", bonus: "+15 max mana", mana: 15 },
    azure: { name: "Azure Set", bonus: "+20 max mana", mana: 20 },
    amber: { name: "Amber Set", bonus: "+12% move speed", speed: 0.12 },
    lumen: { name: "Lumen Set", bonus: "+12% damage", dmg: 0.12 },
    reed: { name: "Reed Set", bonus: "+12% move speed", speed: 0.12 },
    pearl: { name: "Pearl Set", bonus: "regrows 1 health each second", regen: 1 },
    aether: { name: "Aether Set", bonus: "+18% damage", dmg: 0.18 }
  };
  for (const key in ARMOR) {
    const A = ARMOR[key];
    for (let p = 0; p < 3; p++) {
      const slot = PIECES[p][0], name = PIECES[p][1];
      I(key + "_" + slot, { name: A.label + " " + name, short: "Armor · +" + A.def[p] + " defense", desc: A.label + " armor. Wear all three pieces for the set bonus: " + SETS[key].bonus + ".", armor: true, slot: slot, def: A.def[p], set: key, icon: "armor", c1: A.c1, c2: A.c2 });
    }
  }
  // accessories
  I("acc_boots", { name: "Wayfarer Boots", short: "Accessory · faster movement", desc: "Light boots that add 14% move speed. Equip from your bag.", acc: "boots", icon: "acc", c1: "#6a8a4a", c2: "#c4e2a0" });
  I("acc_cloud", { name: "Cloud Jar", short: "Accessory · double jump", desc: "A little jar of sky. Press Jump again in mid-air to leap a second time.", acc: "cloud", icon: "acc", c1: "#6ab6d8", c2: "#e6f8ff" });
  I("acc_hook", { name: "Root Hook", short: "Accessory · grapple with F", desc: "A hooked root. Press F (or G) to fire it at the tile under your cursor and pull yourself across gaps.", acc: "hook", icon: "acc", c1: "#7a5a2c", c2: "#d8b46a" });
  I("acc_shield", { name: "Bark Shield", short: "Accessory · +3 defense", desc: "A living buckler that adds 3 defense and steadies your feet.", acc: "shield", def: 3, icon: "acc", c1: "#5c6e3e", c2: "#c0d68a" });
  I("acc_regen", { name: "Verdant Band", short: "Accessory · slowly heals you", desc: "A mossy ring. Restores 1 health every second.", acc: "regen", icon: "acc", c1: "#3f8a5a", c2: "#a0f0c0" });
  I("acc_charm", { name: "Lucky Charm", short: "Accessory · +8% critical chance", desc: "A four-leaf charm. Adds 8% critical strike chance.", acc: "charm", icon: "acc", c1: "#3f8a48", c2: "#ffe27a" });
  I("acc_owl", { name: "Owl Totem", short: "Accessory · glowing sight", desc: "A small carved owl. Lights the dark around you wherever you go.", acc: "owl", icon: "acc", c1: "#8a6a3a", c2: "#ffe9a8" });
  // consumables
  I("honey", { name: "Wild Honey", short: "Restores 25 HP · RMB to use", desc: "Thick honey from a jungle hive. Restores 25 health.", heal: 25, icon: "stew" });
  I("potion_heal2", { name: "Greater Salve", short: "Restores 120 HP · RMB to use", desc: "A clay pot of strong green salve. Restores 120 health.", heal: 120, icon: "potion", c1: "#3f9a4a", c2: "#b8ffc0" });
  I("potion_mana", { name: "Mana Tonic", short: "Restores 70 mana · RMB to use", desc: "A fizzing blue tonic. Restores 70 mana.", manaRestore: 70, icon: "potion", c1: "#2f6ac8", c2: "#b8e0ff" });
  I("potion_iron", { name: "Ironskin Brew", short: "Buff · +8 defense (3 min)", desc: "Harden your skin like old oak. +8 defense for 3 minutes.", buff: { id: "iron", dur: 180 }, icon: "potion", c1: "#8a8a8a", c2: "#ebe6c8" });
  I("potion_swift", { name: "Swiftness Brew", short: "Buff · +25% speed (3 min)", desc: "Quick as a hare. +25% move speed for 3 minutes.", buff: { id: "swift", dur: 180 }, icon: "potion", c1: "#c88a2a", c2: "#fff0a8" });
  I("potion_regen", { name: "Regen Brew", short: "Buff · heals over time (2.5 min)", desc: "Warm green brew. Restores health steadily for 2.5 minutes.", buff: { id: "regen", dur: 150 }, icon: "potion", c1: "#b04a6a", c2: "#ffc0d0" });
  I("potion_owl", { name: "Night Owl Brew", short: "Buff · glowing sight (4 min)", desc: "See in the dark as if you carried a lantern. Lasts 4 minutes.", buff: { id: "owl", dur: 240 }, icon: "potion", c1: "#6a4a9a", c2: "#d8c0ff" });
  I("mana_star", { name: "Mana Star", short: "Use · +20 max mana", desc: "A fallen star. Use it (RMB) to raise your maximum mana by 20.", manaUp: 20, icon: "star" });
  I("life_crystal", { name: "Life Crystal", short: "Use · +20 max health", desc: "A crystal heart. Use it (RMB) to raise your maximum health by 20.", lifeUp: 20, icon: "star", c1: "#c8324a", c2: "#ffb0a8" });
  // materials
  I("blightstone", { name: "Blightstone", short: "Building block", desc: "Purple stone from the blighted chasm. Right-click to place.", place: T.BLIGHT, icon: "block", c1: "#3a2c44", c2: "#6a4a80" });
  I("dusk_ore", { name: "Dusk Ore", short: "Blight metal", desc: "Violet ore from the blight and its coils. Smelt it into Dusk Bars in a furnace.", icon: "ore", c1: "#5a3ea0", c2: "#d4b4ff" });
  I("dusk_bar", { name: "Dusk Bar", short: "Refined metal", desc: "A bar of dusk metal. Used for blight and hardmode gear.", icon: "bar", c1: "#6a4ab0", c2: "#d4b8ff" });
  I("ash", { name: "Ash", short: "Underworld block", desc: "Grey ash from the deep dark. Right-click to place.", place: T.ASH, icon: "block", c1: "#4a4648", c2: "#7a7476" });
  I("hellstone", { name: "Hellstone", short: "Underworld ore", desc: "Molten ore from the underworld. Smelt it into Ember Bars in a furnace.", icon: "ore", c1: "#c94a1c", c2: "#ffe27a" });
  I("hell_bar", { name: "Ember Bar", short: "Refined metal", desc: "A bar of glowing ember metal. Forge Ember gear at an anvil.", icon: "bar", c1: "#c9521c", c2: "#ffd67a" });
  I("bone", { name: "Bone Shard", short: "Crafting · Effigies", desc: "A splinter of old bone. Used for effigies and the Root Hook.", icon: "misc", c1: "#d8cfb0", c2: "#f6f0d8" });
  I("snow", { name: "Snow", short: "Tundra block", desc: "A cold white block. Right-click to place.", place: T.SNOW, icon: "block", c1: "#dbe8f2", c2: "#f4fbff" });
  I("ice", { name: "Ice", short: "Tundra block", desc: "A shard of blue ice. Right-click to place.", place: T.ICE, icon: "block", c1: "#8ec8e6", c2: "#e8fbff" });
  I("cactus", { name: "Cactus", short: "Desert plant", desc: "A spiny desert stem. Right-click to place.", place: T.CACTUS, icon: "block", c1: "#3f8a4e", c2: "#8ad890" });
  I("azure_ore", { name: "Azure Ore", short: "Hardmode metal", desc: "Cold blue ore that appears when hardmode begins. Smelt it into Azure Bars.", icon: "ore", c1: "#1f6a92", c2: "#a6eaff" });
  I("azure_bar", { name: "Azure Bar", short: "Refined metal", desc: "A bar of hardmode azure metal.", icon: "bar", c1: "#2f86b4", c2: "#b6f0ff" });
  I("amber_ore", { name: "Amber Ore", short: "Hardmode metal", desc: "Warm amber ore from the deep hardmode rock. Smelt it into Amber Bars.", icon: "ore", c1: "#b06a18", c2: "#ffe08a" });
  I("amber_bar", { name: "Amber Bar", short: "Refined metal", desc: "A bar of hardmode amber metal.", icon: "bar", c1: "#c07a1c", c2: "#ffe8a0" });
  I("lumen_ore", { name: "Lumen Ore", short: "Hardmode metal", desc: "Radiant ore from the deepest hardmode stone. Smelt it into Lumen Bars.", icon: "ore", c1: "#b8a22a", c2: "#fff6b0" });
  I("lumen_bar", { name: "Lumen Bar", short: "Refined metal", desc: "A bar of pure gathered light.", icon: "bar", c1: "#d0a82a", c2: "#fffbd0" });
  I("dungeon_brick", { name: "Dungeon Brick", short: "Building block", desc: "A cold blue brick from the old dungeon. Right-click to place.", place: T.DUNGEON_BRICK, icon: "block", c1: "#33445c", c2: "#7c96b8" });
  I("crystal_brick", { name: "Crystal Brick", short: "Building block", desc: "A pale crystal brick. Right-click to place.", place: T.CRYSTAL_BRICK, icon: "block", c1: "#5aa2c2", c2: "#c6f2ff" });
  I("arrow", { name: "Barbed Arrow", short: "Ammo for bows", desc: "A sharp arrow. Bows use one arrow per shot.", ammo: true, icon: "misc", c1: "#c8a86a", c2: "#f0e0b8" });
  // placeables
  I("chest_item", { name: "Storage Chest", short: "Placeable · stores your items", desc: "A sturdy wooden chest. Place it on firm ground, then press E to store or take items. Break it to spill what it holds. Chests found in the wild keep one-time loot.", place: T.CHEST, icon: "block", c1: "#8a5a2f", c2: "#e0b04a" });
  I("furnace", { name: "Furnace", short: "Station · smelts ore into bars", desc: "Place it and stand nearby to smelt dusk, ember, azure, amber and lumen bars.", place: T.FURNACE, icon: "station", c1: "#5a5f66", c2: "#ffb544" });
  I("anvil", { name: "Anvil", short: "Station · forges metal gear", desc: "Place it and stand nearby to forge swords, picks, bows, armour and the Root Hook.", place: T.ANVIL, icon: "station", c1: "#4a4f57", c2: "#aab4be" });
  I("alchemy", { name: "Alchemy Table", short: "Station · brews potions", desc: "Place it and stand nearby to brew greater salves, tonics and buff potions.", place: T.ALCHEMY, icon: "station", c1: "#c79a5c", c2: "#9ad8ff" });
  I("tinkerer", { name: "Tinkerer's Bench", short: "Station · effigies & trinkets", desc: "Place it and stand nearby to craft effigies, the Root Hook and lucky trinkets.", place: T.TINKER, icon: "station", c1: "#8c9298", c2: "#ffe27a" });
  I("table", { name: "Table", short: "Furniture · houses need one", desc: "A plain table. A house for a new neighbour needs a table, a chair, a door and a light.", place: T.TABLE, icon: "block", c1: "#c79a5c", c2: "#ecc588" });
  I("chair", { name: "Chair", short: "Furniture · houses need one", desc: "A wooden chair for a neighbour's house.", place: T.CHAIR, icon: "block", c1: "#9c6e3a", c2: "#d0a060" });
  I("door", { name: "Door", short: "Furniture · houses need one", desc: "A wooden door. Counts as a door for a neighbour's house.", place: T.DOOR, icon: "block", c1: "#7a5228", c2: "#f0c860" });
  // summon items
  I("lens", { name: "Gloom Lens", short: "Use at night · summons a boss", desc: "A cloudy eye-shaped lens. Use it (RMB) outdoors at night to call the Duskwing Matriarch.", summon: "matriarch", icon: "summon", c1: "#5a3a8a", c2: "#ff7ad8" });
  I("lure", { name: "Blight Lure", short: "Use in the Blight · summons a boss", desc: "A pulsing scent of blight. Use it (RMB) inside the Blight to wake Blightcoil.", summon: "blightcoil", icon: "summon", c1: "#4a2c82", c2: "#c08cff" });
  I("voodoo", { name: "Guiding Effigy", short: "Drop in lava · summons a boss", desc: "A small woven effigy. Use it (RMB) beside lava in the underworld to summon the Hollow Maw.", summon: "maw", icon: "summon", c1: "#7a4a2c", c2: "#ffb04a" });
  I("twin_lens", { name: "Twin Lens", short: "Hardmode · use anywhere at night", desc: "Two lenses bound as one. Use it at night in hardmode to summon the Twin Watchers.", summon: "twin", icon: "summon", c1: "#2f6a9a", c2: "#b6f0ff" });
  I("prime_idol", { name: "Prime Idol", short: "Hardmode · use in the dungeon", desc: "An iron idol. Use it inside the dungeon in hardmode to wake the Prime Skull.", summon: "prime", icon: "summon", c1: "#3a4a62", c2: "#e8f0f8" });
  I("iron_lure", { name: "Iron Lure", short: "Hardmode · use in the Blight", desc: "A rattling metal lure. Use it inside the Blight in hardmode to wake Ironcoil.", summon: "ironworm", icon: "summon", c1: "#5a5f70", c2: "#ffb04a" });
  I("colossus_idol", { name: "Colossus Idol", short: "Hardmode · use in the jungle temple", desc: "A stone idol carved with vines. Use it inside the jungle temple to wake the Groveheart Colossus.", summon: "golem", icon: "summon", c1: "#5c6e3e", c2: "#ffe27a" });
  // whips and summon weapons
  I("whip_bramble", { name: "Bramble Lash", short: "Whip · 15 dmg · boosts minions", desc: "A long thorned whip. Strikes far ahead and marks foes so your minions hit them harder for 3 seconds.", weapon: 15, kind: "whip", reach: 58, icon: "whip", c1: "#3f7f46", c2: "#8cdc78" });
  I("whip_ember", { name: "Ember Lash", short: "Whip · 30 dmg · boosts minions", desc: "A blazing whip of linked embers. Long reach, fast swings, and lashed foes take extra damage from minions.", weapon: 30, kind: "whip", reach: 66, icon: "whip", c1: "#a3441e", c2: "#ffd07a" });
  I("staff_thornling", { name: "Thornling Staff", short: "Summon · Thornling · 10 mana", desc: "Summons a loyal Thornling that follows you and slashes nearby foes. Uses one minion slot and 10 mana per cast.", summonStaff: "thornling", dmg: 11, mana: 10, weapon: 6, icon: "staff", c1: "#3f7f46", c2: "#b8f0a0" });
  I("staff_wisp", { name: "Wisp Staff", short: "Summon · Ember Wisp · 12 mana", desc: "Calls a floating Ember Wisp that hurls firebolts at enemies from a distance. Uses one minion slot and 12 mana.", summonStaff: "wisp", dmg: 16, mana: 12, weapon: 7, icon: "staff", c1: "#8a3a1c", c2: "#ffb544" });
  I("staff_sentinel", { name: "Sentinel Staff", short: "Summon · Grove Sentinel · 18 mana", desc: "Summons a hardmode Grove Sentinel that strikes fast and hard beside you. Uses one minion slot and 18 mana.", summonStaff: "sentinel", dmg: 30, mana: 18, weapon: 9, icon: "staff", c1: "#b88a22", c2: "#fff6c0" });
  I("rod_sentry", { name: "Spore Turret Rod", short: "Sentry · Spore Turret · 12 mana", desc: "Plants a Spore Turret at the cursor for 26 seconds. It shoots nearby foes. Up to two sentries at once. Uses 12 mana.", sentryRod: "spore", dmg: 14, mana: 12, weapon: 5, icon: "staff", c1: "#4a8f5a", c2: "#c8ffb0" });
  I("rod_sentry_lumen", { name: "Lumen Turret Rod", short: "Sentry · Lumen Turret · 16 mana", desc: "Plants a radiant Lumen Turret at the cursor for 30 seconds. It fires piercing bolts at nearby foes. Up to two sentries. Uses 16 mana.", sentryRod: "lumen", dmg: 26, mana: 16, weapon: 6, icon: "staff", c1: "#b88a22", c2: "#fff6c0" });
  // fishing
  I("fishing_rod", { name: "Reed Fishing Rod", short: "Fishing · cast at water", desc: "A bendy reed rod. Face water, then right-click or press Use to cast. When the bobber dips, use again to reel in fish, crates and curios.", rod: true, luck: 0, icon: "rod", c1: "#8a6a3a", c2: "#e2d0a0" });
  I("fishing_rod_lumen", { name: "Lumen Fishing Rod", short: "Fishing · faster bites, rarer catch", desc: "A glowing rod that bites sooner and lands rarer fish and more crates.", rod: true, luck: 1, icon: "rod", c1: "#b88a22", c2: "#fff6c0" });
  I("fish_riverfin", { name: "Riverfin", short: "Fish · cook it or eat raw", desc: "A silver meadow fish. Eat it raw for a little health, or cook it at the campfire for a hearty meal.", heal: 14, icon: "fish", c1: "#8fb8d8", c2: "#e8f6ff" });
  I("fish_duskpike", { name: "Duskpike", short: "Fish · restores 30 HP raw", desc: "A lean night-feeding pike with dusky scales. Restores 30 health raw.", heal: 30, icon: "fish", c1: "#5a4a8c", c2: "#c3b2ff" });
  I("fish_glowfin", { name: "Glowfin", short: "Fish · restores 20 HP and 25 mana", desc: "A luminous cave fish. Restores 20 health and 25 mana.", heal: 20, manaRestore: 25, icon: "fish", c1: "#2f8a9a", c2: "#9af0ff" });
  I("fish_mudjaw", { name: "Mudjaw", short: "Fish · restores 40 HP raw", desc: "A big grumpy bottom-feeder from the deep pools. Restores 40 health raw.", heal: 40, icon: "fish", c1: "#6a5a3a", c2: "#d8c890" });
  I("fish_cooked", { name: "Campfire Fish", short: "Food · restores 60 HP", desc: "A whole fish roasted over the fire. Restores 60 health.", heal: 60, icon: "fish", c1: "#c88a4a", c2: "#ffe0a8" });
  I("fish_star", { name: "Starfin", short: "Rare fish · Pike pays well", desc: "A rare fish marked with a shining star. Pike the Angler will trade coin for it, or you can eat it for 35 health.", heal: 35, icon: "fish", c1: "#c8a23c", c2: "#fff3b0" });
  I("junk_boot", { name: "Old Boot", short: "Junk · maybe useful?", desc: "A soggy boot fished out of the lake. Not tasty. Brann might find a use for the leather.", icon: "misc", c1: "#5a4a3a", c2: "#8a7460" });
  I("junk_weed", { name: "Lake Weed", short: "Junk · compost and bait", desc: "A tangle of lake weed. Useless on its own — the Angler uses it for bait.", icon: "misc", c1: "#3f8a4e", c2: "#8ad890" });
  I("crate_fish", { name: "Sunken Crate", short: "Use · open for loot", desc: "A waterlogged crate hauled from the lake. Use it to pry it open for coin and supplies.", crate: true, icon: "block", c1: "#7a5a32", c2: "#d0a860" });
  I("scale_ancient", { name: "Ancient Scale", short: "Trophy · a rare catch", desc: "A huge iridescent scale from something old and deep. A fine trophy.", icon: "misc", c1: "#3f8a9a", c2: "#c8f8ff" });
  // brewing
  I("bottle", { name: "Glass Bottle", short: "Brewing · fill at water", desc: "A clear glass bottle. Use it beside water to fill it with Spring Water, then brew it at a Brewing Stand or Alchemy Table.", fillBottle: true, icon: "bottle", c1: "#9fd8e8", c2: "#ffffff" });
  I("water_bottle", { name: "Spring Water", short: "Brewing base", desc: "A bottle of clean spring water. Brew it with herbs into potions and tonics.", icon: "bottle", c1: "#5aa8d8", c2: "#d6f2ff" });
  I("brew_base", { name: "Herb Broth", short: "Brewing base · made at a fire", desc: "A warm broth of water and herbs. The base for stronger brews at a Brewing Stand or Alchemy Table.", icon: "bottle", c1: "#9a8a4a", c2: "#e8e0b0" });
  I("herb_night", { name: "Nightbloom", short: "Herb · drops under the blood moon", desc: "A pale flower that opens only under a blood-red moon. Night creatures carry it.", icon: "misc", c1: "#4a3a6a", c2: "#d8b8ff" });
  I("herb_ember", { name: "Cinder Petal", short: "Herb · from underworld foes", desc: "A warm petal that never cools. Imps and Burners shed them in the Underworld.", icon: "misc", c1: "#a3441e", c2: "#ffb544" });
  I("herb_frost", { name: "Rimeleaf", short: "Herb · from Frostreach foes", desc: "A leaf crusted with frost. Walkers and Duskwings of the Frostreach drop them.", icon: "misc", c1: "#4a8ab8", c2: "#d6f6ff" });
  I("potion_might", { name: "Strength Brew", short: "Buff · +18% damage (3 min)", desc: "A bitter red brew. Your strikes deal 18% more damage for 3 minutes.", buff: { id: "might", dur: 180 }, icon: "potion", c1: "#a83232", c2: "#ffb0a0" });
  I("potion_haste", { name: "Haste Brew", short: "Buff · faster attacks (3 min)", desc: "A fizzing amber brew. Swings, shots and spells come 20% faster for 3 minutes.", buff: { id: "haste", dur: 180 }, icon: "potion", c1: "#c88a2a", c2: "#ffe9a8" });
  I("potion_mregen", { name: "Mana Dew", short: "Buff · mana returns 3× faster (3 min)", desc: "A cool blue dew. Your mana refills three times faster for 3 minutes.", buff: { id: "mregen", dur: 180 }, icon: "potion", c1: "#2f6ac8", c2: "#b8e0ff" });
  I("potion_feather", { name: "Feather Brew", short: "Buff · float down slowly (3 min)", desc: "A light pale brew. You fall gently like a leaf for 3 minutes.", buff: { id: "feather", dur: 180 }, icon: "potion", c1: "#9ab8c8", c2: "#ffffff" });
  I("potion_heal3", { name: "Grove Flask", short: "Food · restores 200 HP", desc: "A flask of deep green elixir. Restores 200 health.", heal: 200, icon: "potion", c1: "#2f8a4a", c2: "#b8ffc0" });
  // mechanisms
  I("wire", { name: "Wire", short: "Mechanism · carries power", desc: "Copper wire. Place it in lines from a Lever to Lumen Lamps and Spike Traps. A powered wire lights lamps and arms spikes within one tile.", place: T.WIRE, icon: "misc", c1: "#b06a3a", c2: "#ffd08a" });
  I("lever", { name: "Lever", short: "Mechanism · switches wires on and off", desc: "A sturdy wall lever. Use it (RMB or E) to switch it on and off — powered wires light lamps and arm spikes.", place: T.LEVER, icon: "misc", c1: "#8a6a3a", c2: "#f0c860" });
  I("lamp", { name: "Lumen Lamp", short: "Mechanism · lights when powered", desc: "A hanging lamp. It stays dark until a powered wire touches it, then glows warm and bright.", place: T.LAMP_OFF, icon: "station", c1: "#5a5f66", c2: "#ffd873" });
  I("spike_trap", { name: "Spike Trap", short: "Mechanism · hurts when armed", desc: "A spring-loaded spike plate. Wiring it to an active Lever arms the spikes; they wound foes and careless feet.", place: T.SPIKE_OFF, icon: "misc", c1: "#4a4f57", c2: "#d8e0e8" });
  I("brew_stand", { name: "Brewing Stand", short: "Station · brews potions", desc: "Place it and stand nearby to brew potions, tonics and buffs from water, herbs and fish.", place: T.BREW, icon: "station", c1: "#7a5a3a", c2: "#9ad8ff" });
  // events, meteor and summoner trinket
  I("blood_tear", { name: "Blood Tear", short: "Blood moon drop · brewing reagent", desc: "A warm red droplet left by blood moon creatures. Used in potent brews and the Ember Lash.", icon: "misc", c1: "#8a1c2c", c2: "#ff8a8a" });
  I("raider_horn", { name: "Raider Horn", short: "Use · calls a Thornraid invasion", desc: "A rough horn taken from a Thornraider. Use it on the surface to call a three-wave raid — and the loot that comes with breaking it.", eventItem: "invasion", icon: "misc", c1: "#6a4a2a", c2: "#ffd08a" });
  I("raider_banner", { name: "Thornraid Banner", short: "Trophy · proof of a broken raid", desc: "A tattered banner dropped by the Thornraid's last champion. A mark of a defended grove.", icon: "misc", c1: "#7a2a2a", c2: "#ffd07a" });
  I("meteor_ore", { name: "Starfall Ore", short: "Meteor metal · smelt at a furnace", desc: "Glowing ore from a fallen star. Smelt it into Starfall Bars in a furnace.", icon: "ore", c1: "#6a3e9a", c2: "#ffc8ff" });
  I("meteor_bar", { name: "Starfall Bar", short: "Refined metal", desc: "A bar of star-metal. Forge starfall weapons at an anvil.", icon: "bar", c1: "#7a4ab0", c2: "#ffd8ff" });
  I("sword_meteor", { name: "Starfall Blade", short: "Weapon · 48 dmg", desc: "A violet blade hammered from fallen star. Light in the hand and sharp as dusk.", weapon: 48, icon: "sword2", c1: "#5a3a92", c2: "#e6c8ff" });
  I("acc_summoner", { name: "Summoner's Charm", short: "Trinket · +1 minion slot", desc: "A braided charm that lets you keep one extra minion at your side.", acc: "summoner", icon: "acc", c1: "#3f7f6a", c2: "#b8f0d8" });

  /* ---------------------------------------------------------------- expansion II: marsh and cinder items */
  // materials and ores
  I("reed", { name: "Marsh Reed", short: "Crafting · marsh plant", desc: "A tough reed from the Mistmoor. Weave it into light Reed gear, charms and torches.", icon: "misc", c1: "#7a8a3c", c2: "#d8e08a" });
  I("pearl_ore", { name: "Pearl Ore", short: "Mistmoor metal", desc: "Iridescent ore from the Mistmoor deeps. Smelt it into Pearl Bars in a furnace.", icon: "ore", c1: "#8fb8c8", c2: "#f4fbff" });
  I("pearl_bar", { name: "Pearl Bar", short: "Refined metal", desc: "A bright bar of pearl metal. Forge Pearl gear at an anvil.", icon: "bar", c1: "#9fb8c8", c2: "#f4fbff" });
  I("aether_ore", { name: "Aether Ore", short: "Cinderwaste metal", desc: "Sky-blue ore from the Cinderwaste. Needs a Lumen Pickaxe. Smelt it into Aether Bars.", icon: "ore", c1: "#3f9ac8", c2: "#b8f2ff" });
  I("aether_bar", { name: "Aether Bar", short: "Refined metal", desc: "A humming bar of aether metal. The finest gear in the grove starts here.", icon: "bar", c1: "#3f9ac8", c2: "#d8f6ff" });
  I("cinder_rock", { name: "Cinder Rock", short: "Cinderwaste block", desc: "Warm, rough stone from the Cinderwaste. Right-click to place.", place: T.CINDER_ROCK, icon: "block", c1: "#3c3434", c2: "#5e433c" });
  I("cinder_brick", { name: "Cinder Brick", short: "Building block", desc: "A fired brick from the old slag works. Right-click to place.", place: T.CINDER_BRICK, icon: "block", c1: "#4c3a38", c2: "#6e5450" });
  I("cinder_shard", { name: "Cinder Shard", short: "Crafting · ember glass", desc: "A hot sliver of glass from a Cinder Spire. Used in ember and thorns brews.", icon: "misc", c1: "#ff8a3c", c2: "#ffd05a" });
  I("cinder_scale", { name: "Cinder Scale", short: "Boss trophy · Cinderhorn", desc: "A plate of scorched hide from Cinderhorn. Forge Cinder gear and the Emberfall Horn with it.", icon: "misc", c1: "#a83c1c", c2: "#ffb544" });
  I("widow_silk", { name: "Widow Silk", short: "Boss trophy · Reed Widow", desc: "Strong violet silk from the Reed Widow's web. Weaving it makes keen charms, staffs and whips.", icon: "misc", c1: "#5a4a8c", c2: "#d8c8ff" });
  I("seraph_plume", { name: "Seraph Plume", short: "Boss trophy · Glass Seraph", desc: "A glass-bright feather that hums with light. A trophy of the Glass Seraph.", icon: "misc", c1: "#7fd8e8", c2: "#ffffff" });
  I("moth_dust", { name: "Moth Dust", short: "Brewing · glow powder", desc: "Soft glowing dust from a Glowmoth. Glowmoths carry it over the Mistmoor and the Cinderwaste.", icon: "misc", c1: "#c8a2ff", c2: "#f2e8ff" });
  I("herb_mire", { name: "Mireweed", short: "Herb · from the Mistmoor", desc: "A pale green marsh herb. Brew it for aegis brews and moor stews.", icon: "misc", c1: "#4a8a6a", c2: "#b8f0d0" });
  I("herb_cinder", { name: "Cinder Bloom", short: "Herb · from the Cinderwaste", desc: "A red flower that grows beside ember vents. Brew it for thorns brews and ember skewers.", icon: "misc", c1: "#c84a2a", c2: "#ffc06a" });
  // marsh and cinder gear
  I("pick_aether", { name: "Aether Pickaxe", short: "Tool · breaks everything", desc: "A humming sky-blue pick. It breaks every ore in the grove and never slows down.", tool: true, tier: 7, speed: 2.45, dmg: 28, icon: "pick2", c1: "#2f7f9a", c2: "#d8f6ff" });
  I("sword_reed", { name: "Reed Sabre", short: "Weapon · 27 dmg", desc: "A light sabre woven with marsh reed and iron. Fast in the hand.", weapon: 27, icon: "sword2", c1: "#6f8a3e", c2: "#d8e08a" });
  I("sword_fen", { name: "Fenbite Blade", short: "Weapon · 43 dmg", desc: "A violet blade grown from the Reed Widow's silk. It cuts deep and true.", weapon: 43, icon: "sword2", c1: "#4a3a7a", c2: "#e6d2ff" });
  I("sword_pearl", { name: "Pearlblade", short: "Weapon · 58 dmg", desc: "A pale hardmode longsword forged from pearl metal. It shines like sunlit water.", weapon: 58, icon: "sword2", c1: "#7aa0b4", c2: "#ffffff" });
  I("sword_cinder", { name: "Cinderhorn Cleaver", short: "Weapon · 74 dmg", desc: "A huge cleaver of cinder scale and ember metal. Heavy, hot and unforgiving.", weapon: 74, icon: "sword2", c1: "#8a2c1c", c2: "#ffd07a" });
  I("sword_aether", { name: "Aether Glaive", short: "Weapon · 96 dmg", desc: "A radiant glaive of aether metal. It leaves a trail of blue light.", weapon: 96, icon: "sword2", c1: "#236a86", c2: "#d8f6ff" });
  I("sword_seraph", { name: "Dawnreaver", short: "Weapon · 104 dmg", desc: "A glass-bright blade dropped by the Glass Seraph. It cuts like sunrise.", weapon: 104, icon: "sword2", c1: "#4a9ab8", c2: "#ffffff" });
  I("bow_reed", { name: "Reed Bow", short: "Bow · 23 dmg · uses arrows", desc: "A springy marsh-reed bow. Fires Barbed Arrows toward your cursor with RMB or the Use button.", weapon: 23, kind: "bow", ammo: "arrow", icon: "bow", c1: "#6f8a3e", c2: "#d8e08a" });
  I("bow_pearl", { name: "Pearl Longbow", short: "Bow · 38 dmg · uses arrows", desc: "A hardmode longbow inlaid with pearl. Its arrows fly straight and fast.", weapon: 38, kind: "bow", ammo: "arrow", icon: "bow", c1: "#7aa0b4", c2: "#ffffff" });
  I("bow_aether", { name: "Aether Recurve", short: "Bow · 60 dmg · uses arrows", desc: "A humming recurve bow of aether metal. Arrows burn with blue light.", weapon: 60, kind: "bow", ammo: "arrow", icon: "bow", c1: "#236a86", c2: "#d8f6ff" });
  I("staff_mire", { name: "Mire Staff", short: "Magic · 28 dmg · 7 mana", desc: "Hurls a spore of marsh light toward your cursor. Uses mana (RMB or Use button).", weapon: 28, kind: "staff", mana: 7, elem: "mire", icon: "staff", c1: "#3f6a4a", c2: "#b8f0a0" });
  I("staff_cinder", { name: "Cinder Staff", short: "Magic · 40 dmg · 10 mana", desc: "Looses a heavy ember bolt that bursts into sparks. Uses mana.", weapon: 40, kind: "staff", mana: 10, elem: "cinder", icon: "staff", c1: "#8a2c1c", c2: "#ffd07a" });
  I("staff_aether", { name: "Aether Staff", short: "Magic · 58 dmg · 14 mana", desc: "Casts lances of blue aether light that pierce through foes. Uses mana.", weapon: 58, kind: "staff", mana: 14, elem: "aether", icon: "staff", c1: "#236a86", c2: "#d8f6ff" });
  I("staff_mothqueen", { name: "Moth Queen Staff", short: "Summon · Moth Queen · 18 mana", desc: "Calls a glowing Moth Queen that fires dust bolts at enemies from afar. Uses one minion slot and 18 mana per cast.", summonStaff: "moth", dmg: 34, mana: 18, weapon: 9, icon: "staff", c1: "#6a4a9a", c2: "#f0dcff" });
  I("rod_sentry_mire", { name: "Bog Spitter Rod", short: "Sentry · Bog Spitter · 14 mana", desc: "Plants a Bog Spitter at the cursor for 28 seconds. It spits at nearby foes. Up to two sentries. Uses 14 mana.", sentryRod: "mire", dmg: 20, mana: 14, weapon: 6, icon: "staff", c1: "#3f6a4a", c2: "#d8f0a0" });
  I("whip_mire", { name: "Reed Lash", short: "Whip · 24 dmg · boosts minions", desc: "A long woven reed whip. Lashed foes take extra damage from your minions for 3 seconds.", weapon: 24, kind: "whip", reach: 62, icon: "whip", c1: "#5a7a3a", c2: "#c8e88a" });
  I("whip_aether", { name: "Aether Chain", short: "Whip · 46 dmg · boosts minions", desc: "A whip of linked blue light. Long reach, fast swings, and lashed foes take extra damage from minions.", weapon: 46, kind: "whip", reach: 74, icon: "whip", c1: "#236a86", c2: "#d8f6ff" });
  // trinkets
  I("acc_magnet", { name: "Lodestone Heart", short: "Accessory · wider pickup reach", desc: "A humped lodestone in a reed band. Drops fly to you from much further away.", acc: "magnet", icon: "acc", c1: "#5a6a78", c2: "#c8d8e8" });
  I("acc_aegis", { name: "Aegis Shell", short: "Accessory · +5 defense", desc: "A pearl shell buckler. Adds 5 defense.", acc: "aegis", def: 5, icon: "acc", c1: "#7aa8b8", c2: "#e8fbff" });
  I("acc_ember", { name: "Emberheart", short: "Accessory · +16% damage", desc: "A coal that never cools. Your strikes deal 16% more damage.", acc: "ember", icon: "acc", c1: "#a83c1c", c2: "#ffb544" });
  I("acc_well", { name: "Wellspring Tear", short: "Accessory · +40 max mana", desc: "A drop of spring water that never dries. Adds 40 max mana and refills your mana faster.", acc: "well", icon: "acc", c1: "#2f6ac8", c2: "#b8e0ff" });
  I("acc_quiver", { name: "Deep Quiver", short: "Accessory · +25% bow damage", desc: "A reed quiver that steadies your aim. Bows deal 25% more damage.", acc: "quiver", icon: "acc", c1: "#7a5a2c", c2: "#e2c07a" });
  I("acc_vamp", { name: "Leech Fang", short: "Accessory · kills heal you", desc: "A curved fang. Every foe you slay restores 2 health.", acc: "vamp", icon: "acc", c1: "#5a2c2c", c2: "#e88a8a" });
  I("acc_feather", { name: "Moor Plume", short: "Accessory · fall slowly", desc: "A soft grey plume. You drift down gently like a feather.", acc: "feather", icon: "acc", c1: "#9ab8c8", c2: "#ffffff" });
  I("acc_fins", { name: "Fen Flippers", short: "Accessory · swim faster", desc: "Weeded fins for the marsh pools. You swim faster through water and bog.", acc: "fins", icon: "acc", c1: "#3f8a6a", c2: "#b8f0d0" });
  I("acc_thorns", { name: "Thorn Aegis", short: "Accessory · wounds attackers", desc: "A ring of cinder thorns. Foes that strike you take 8 damage in return.", acc: "thorns", icon: "acc", c1: "#3f7f46", c2: "#ffb544" });
  I("acc_hook2", { name: "Titanroot Hook", short: "Accessory · long grapple with F", desc: "A huge hooked root. Press F (or G) to fire it at the tile under your cursor and pull yourself a long way across gaps.", acc: "hook", hook2: true, icon: "acc", c1: "#7a5a2c", c2: "#c8f0ff" });
  // brews, dishes and fish
  I("potion_aegis", { name: "Aegis Brew", short: "Buff · +12 defense (3 min)", desc: "A pearl-grey brew. Adds 12 defense for 3 minutes.", buff: { id: "aegis", dur: 180 }, icon: "potion", c1: "#7aa8b8", c2: "#e8fbff" });
  I("potion_thorns", { name: "Thorns Brew", short: "Buff · wounds attackers (3 min)", desc: "A bristling red brew. Foes that strike you take 14 damage for 3 minutes.", buff: { id: "thorns", dur: 180 }, icon: "potion", c1: "#8a3c2a", c2: "#ffd05a" });
  I("elixir_aether", { name: "Aether Elixir", short: "Restores 280 HP and 140 mana", desc: "A shimmering elixir of aether. Restores 280 health and 140 mana.", heal: 280, manaRestore: 140, icon: "potion", c1: "#2f7f9a", c2: "#d8f6ff" });
  I("stew_mire", { name: "Moor Stew", short: "Food · restores 110 HP and 40 mana", desc: "A thick marsh stew of fish, reeds and mireweed. Restores 110 health and 40 mana.", heal: 110, manaRestore: 40, icon: "stew" });
  I("kebab_cinder", { name: "Ember Skewer", short: "Food · restores 95 HP", desc: "Fish and cinder bloom roasted over a hot stone. Restores 95 health.", heal: 95, icon: "stew" });
  I("fish_smoked", { name: "Smoked Fish", short: "Food · restores 90 HP", desc: "A whole cinderfin slow-smoked over embers. Restores 90 health.", heal: 90, icon: "fish", c1: "#b8783c", c2: "#ffe0a8" });
  I("fish_moorfin", { name: "Moorfin", short: "Fish · restores 22 HP and 12 mana", desc: "A green marsh fish from the Mistmoor pools. Restores 22 health and 12 mana raw.", heal: 22, manaRestore: 12, icon: "fish", c1: "#5a8a5c", c2: "#c8e8a8" });
  I("fish_pearlscale", { name: "Pearlscale", short: "Fish · restores 30 HP raw", desc: "A shining pale fish from the Mistmoor deeps. Restores 30 health raw.", heal: 30, icon: "fish", c1: "#9fb8c8", c2: "#ffffff" });
  I("fish_embercarp", { name: "Embercarp", short: "Fish · restores 38 HP raw", desc: "A red-scaled carp that lives in warm vents. Restores 38 health raw.", heal: 38, icon: "fish", c1: "#b84a2c", c2: "#ffd07a" });
  I("fish_cinderfin", { name: "Cinderfin", short: "Fish · restores 28 HP and 20 mana", desc: "A dark fish with glowing fins. Restores 28 health and 20 mana raw.", heal: 28, manaRestore: 20, icon: "fish", c1: "#5a3a4a", c2: "#ff9a6a" });
  // summon items, events and mechanisms
  I("bog_charm", { name: "Marsh Charm", short: "Use in the Mistmoor · summons a boss", desc: "A woven reed charm that hums in still water. Use it in the Mistmoor to call the Reed Widow.", summon: "widow", icon: "summon", c1: "#3f6a4a", c2: "#b8e08a" });
  I("cinder_idol", { name: "Slag Idol", short: "Hardmode · use in the Cinderwaste", desc: "A crude idol of cinder brick. Use it in the Cinderwaste in hardmode to wake Cinderhorn.", summon: "cinderhorn", icon: "summon", c1: "#8a3c1c", c2: "#ffb544" });
  I("seraph_feather", { name: "Glass Feather", short: "Hardmode · use at night", desc: "A clear glass feather. Use it outdoors at night in hardmode, after Cinderhorn has fallen, to call the Glass Seraph.", summon: "seraph", icon: "summon", c1: "#4a9ab8", c2: "#e0fbff" });
  I("storm_call", { name: "Emberfall Horn", short: "Use on the surface · calls an Emberfall", desc: "A horn wrapped in cinder scales. Use it on the surface to call an Emberfall: a rain of fire rocks and cinderlings. Outlast it for rich loot.", eventItem: "emberfall", icon: "misc", c1: "#8a3c1c", c2: "#ffd05a" });
  I("timer_relay", { name: "Timer Relay", short: "Mechanism · pulses wires on and off", desc: "A ticking brass relay. Every couple of seconds it switches nearby wires on and off. Place it beside a wire.", place: T.TIMER_RELAY, icon: "station", c1: "#5a4632", c2: "#ffd05a" });
  I("pressure_plate", { name: "Pressure Plate", short: "Mechanism · powers wires when stood on", desc: "A flat stone plate. While you or a foe stand on it, wires beside it carry power.", place: T.PLATE, icon: "block", c1: "#5a6068", c2: "#c8d0d8" });
  I("dart_trap", { name: "Dart Trap", short: "Mechanism · shoots foes when powered", desc: "A wall-mounted dart trap. When its wire is powered, it fires darts at nearby foes. Safe for you, deadly for monsters.", place: T.DART_OFF, icon: "misc", c1: "#5c646c", c2: "#e8eef2" });

  /* ---------------------------------------------------------------- custom item icons */
  const CUSTOM_ICONS = {};
  function iconBase(id, fn) { CUSTOM_ICONS[id] = fn; }
  const _iconCanvas = HW.iconCanvas, _iconURL = HW.iconURL;
  const custCanv = {}, custUrl = {};
  HW.iconCanvas = function (id) {
    const it = ITEMS[id];
    if (it && it.icon && CUSTOM_ICONS[it.icon]) {
      if (!custCanv[id]) { const res = CUSTOM_ICONS[it.icon](it, id); custCanv[id] = (res && res.canvas) ? res.canvas : res; }
      return custCanv[id];
    }
    return _iconCanvas(id);
  };
  HW.iconURL = function (id) {
    const it = ITEMS[id];
    if (it && it.icon && CUSTOM_ICONS[it.icon]) { if (!custUrl[id]) custUrl[id] = HW.iconCanvas(id).toDataURL("image/png"); return custUrl[id]; }
    return _iconURL(id);
  };
  function newIcon() { const cv = document.createElement("canvas"); cv.width = 24; cv.height = 24; const c = cv.getContext("2d"); c.imageSmoothingEnabled = false; return c; }
  const PX = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  function toolIcon(c, c1, c2, sword) {
    c.save(); c.translate(12, 12); c.rotate(0.72); c.translate(-12, -12);
    PX(c, 10, 9, 3, 13, "#7c5431"); PX(c, 10, 9, 1, 13, "#b18050"); PX(c, 12, 9, 1, 13, "#4f341c"); PX(c, 9, 20, 5, 2, "#4f341c");
    if (sword) { PX(c, 11, 2, 2, 13, c1); PX(c, 11, 2, 1, 12, c2); PX(c, 12, 1, 1, 2, c2); PX(c, 7, 14, 10, 2, "#b0813e"); PX(c, 7, 14, 10, 1, "#ecc67d"); PX(c, 11, 16, 2, 5, "#6f4827"); PX(c, 10, 21, 4, 2, "#e2b455"); }
    else { PX(c, 3, 8, 3, 3, c2); PX(c, 5, 6, 4, 2, c1); PX(c, 8, 4, 5, 2, c1); PX(c, 7, 4, 6, 1, c2); PX(c, 12, 4, 5, 2, c1); PX(c, 15, 5, 4, 2, c1); PX(c, 18, 7, 3, 4, c1); PX(c, 18, 10, 2, 2, c2); PX(c, 9, 6, 3, 3, c1); PX(c, 10, 5, 5, 2, c2); }
    c.restore();
  }
  iconBase("pick2", (it) => { const c = newIcon(); toolIcon(c, it.c1, it.c2, false); return c; });
  iconBase("sword2", (it) => { const c = newIcon(); toolIcon(c, it.c1, it.c2, true); return c; });
  iconBase("bow", (it) => {
    const c = newIcon();
    c.strokeStyle = it.c1; c.lineWidth = 3; c.beginPath(); c.arc(8, 12, 8, -1.25, 1.25); c.stroke();
    c.strokeStyle = it.c2; c.lineWidth = 2; c.beginPath(); c.arc(8, 12, 8, -1.2, 1.2); c.stroke();
    c.strokeStyle = "#e8e0c8"; c.lineWidth = 1; c.beginPath(); c.moveTo(10.5, 4.5); c.lineTo(10.5, 19.5); c.stroke();
    PX(c, 5, 11, 16, 2, "#c8a86a"); PX(c, 19, 10, 3, 4, it.c2); PX(c, 3, 10, 3, 4, "#8a6a3a"); return c;
  });
  iconBase("staff", (it) => {
    const c = newIcon();
    c.save(); c.translate(12, 12); c.rotate(0.66); c.translate(-12, -12);
    PX(c, 11, 7, 2, 15, "#7c5431"); PX(c, 11, 7, 1, 15, "#b18050"); PX(c, 8, 12, 8, 2, it.c1);
    PX(c, 8, 2, 8, 7, it.c1); PX(c, 9, 1, 6, 8, it.c2); PX(c, 11, 2, 3, 4, "#ffffff"); PX(c, 10, 4, 1, 2, it.c1);
    c.restore(); PX(c, 3, 18, 2, 2, it.c2); PX(c, 19, 4, 2, 2, it.c2); return c;
  });
  iconBase("armor", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    if (it.slot === "helm") { PX(c, 6, 5, 12, 5, a); PX(c, 7, 4, 10, 3, b); PX(c, 5, 9, 14, 5, a); PX(c, 8, 13, 8, 6, a); PX(c, 9, 10, 2, 3, "#10151a"); PX(c, 13, 10, 2, 3, "#10151a"); PX(c, 10, 15, 4, 1, b); PX(c, 11, 3, 2, 4, b); }
    else if (it.slot === "mail") { PX(c, 4, 5, 16, 5, a); PX(c, 6, 4, 12, 2, b); PX(c, 4, 9, 5, 10, a); PX(c, 15, 9, 5, 10, a); PX(c, 8, 9, 8, 11, a); PX(c, 9, 9, 6, 4, b); PX(c, 11, 12, 2, 5, "#10151a"); PX(c, 9, 18, 6, 2, "#10151a"); PX(c, 5, 6, 2, 3, b); PX(c, 17, 6, 2, 3, b); }
    else { PX(c, 6, 4, 12, 4, a); PX(c, 7, 3, 10, 2, b); PX(c, 6, 8, 5, 12, a); PX(c, 13, 8, 5, 12, a); PX(c, 7, 8, 2, 9, b); PX(c, 15, 8, 2, 9, b); PX(c, 5, 18, 7, 3, "#2a2f36"); PX(c, 12, 18, 7, 3, "#2a2f36"); }
    return c;
  });
  iconBase("acc", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    c.strokeStyle = a; c.lineWidth = 4; c.beginPath(); c.arc(12, 14, 6.5, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = b; c.lineWidth = 2; c.beginPath(); c.arc(12, 14, 6.5, 0.4, 2.4); c.stroke();
    PX(c, 9, 3, 6, 5, b); PX(c, 10, 4, 4, 2, "#ffffff"); PX(c, 10, 2, 2, 2, a); PX(c, 14, 2, 2, 2, a); return c;
  });
  iconBase("ore", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    PX(c, 4, 10, 16, 10, "#5c646c"); PX(c, 4, 10, 16, 2, "#7e8890"); PX(c, 6, 7, 6, 4, "#6c747c"); PX(c, 13, 8, 5, 3, "#545c64");
    PX(c, 6, 11, 4, 4, a); PX(c, 6, 11, 3, 2, b); PX(c, 7, 12, 1, 1, "#ffffff"); PX(c, 13, 10, 4, 4, a); PX(c, 13, 10, 3, 2, b); PX(c, 10, 15, 4, 3, a); PX(c, 10, 15, 3, 2, b); return c;
  });
  iconBase("bar", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    PX(c, 4, 13, 16, 6, a); PX(c, 4, 13, 16, 2, b); PX(c, 6, 10, 12, 4, a); PX(c, 6, 10, 12, 2, b); PX(c, 8, 7, 8, 3, a); PX(c, 8, 7, 8, 1, b); PX(c, 6, 12, 2, 2, "#ffffff"); PX(c, 4, 18, 16, 2, "#2a2f36"); return c;
  });
  iconBase("potion", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    PX(c, 10, 3, 4, 3, "#c8a878"); PX(c, 9, 5, 6, 2, "#8a6a3a"); PX(c, 7, 8, 10, 11, a); PX(c, 8, 10, 8, 8, b); PX(c, 8, 7, 8, 2, "rgba(255,255,255,.35)"); PX(c, 9, 12, 2, 3, "#ffffff"); PX(c, 6, 19, 12, 2, "#2a2f36"); PX(c, 15, 15, 2, 2, a); return c;
  });
  iconBase("star", (it) => {
    const c = newIcon(); const a = it.c1 || "#4a7ad8", b = it.c2 || "#b8e0ff";
    PX(c, 10, 3, 4, 18, a); PX(c, 4, 9, 16, 6, a); PX(c, 7, 6, 10, 12, a); PX(c, 9, 5, 5, 14, b); PX(c, 6, 10, 12, 4, b); PX(c, 11, 8, 2, 8, "#ffffff"); PX(c, 8, 11, 8, 2, "#ffffff"); return c;
  });
  iconBase("block", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    PX(c, 3, 5, 18, 15, a); PX(c, 3, 5, 18, 2, b); PX(c, 3, 5, 2, 15, b); PX(c, 19, 5, 2, 15, "rgba(0,0,0,.28)"); PX(c, 3, 18, 18, 2, "rgba(0,0,0,.3)"); PX(c, 7, 10, 4, 2, b); PX(c, 13, 13, 4, 2, b); return c;
  });
  iconBase("station", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    PX(c, 3, 6, 18, 4, a); PX(c, 3, 6, 18, 1, "#e8eef2"); PX(c, 4, 10, 3, 11, "#6a4526"); PX(c, 17, 10, 3, 11, "#6a4526"); PX(c, 7, 12, 10, 7, "#2a2f36"); PX(c, 9, 14, 6, 3, b); PX(c, 11, 15, 2, 1, "#ffffff"); PX(c, 8, 3, 8, 3, b); return c;
  });
  iconBase("misc", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    PX(c, 5, 15, 14, 3, a); PX(c, 19, 13, 3, 5, b); PX(c, 21, 9, 2, 4, b); PX(c, 4, 14, 4, 2, a); PX(c, 3, 16, 3, 3, b); PX(c, 8, 17, 3, 4, b); PX(c, 14, 17, 4, 4, b); return c;
  });
  iconBase("whip", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    c.strokeStyle = a; c.lineWidth = 3; c.beginPath(); c.moveTo(4, 20); c.quadraticCurveTo(14, 18, 12, 10); c.quadraticCurveTo(11, 5, 17, 3); c.stroke();
    c.strokeStyle = b; c.lineWidth = 1.4; c.beginPath(); c.moveTo(5, 19); c.quadraticCurveTo(14, 17, 12, 10); c.quadraticCurveTo(11, 5, 17, 3); c.stroke();
    PX(c, 16, 2, 4, 3, a); PX(c, 18, 2, 2, 1, b); PX(c, 8, 15, 2, 2, b); PX(c, 13, 11, 2, 2, b); PX(c, 2, 18, 4, 4, "#5c3d20"); PX(c, 3, 19, 2, 2, b); return c;
  });
  iconBase("rod", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    c.strokeStyle = a; c.lineWidth = 2.4; c.beginPath(); c.moveTo(4, 21); c.lineTo(16, 3); c.stroke();
    c.strokeStyle = b; c.lineWidth = 1.2; c.beginPath(); c.moveTo(5, 21); c.lineTo(17, 3); c.stroke();
    c.strokeStyle = "#e8e0c8"; c.lineWidth = 1; c.beginPath(); c.moveTo(16, 3); c.lineTo(19, 14); c.stroke();
    PX(c, 17, 14, 5, 5, "#d84a3a"); PX(c, 18, 13, 3, 2, "#f6f0e0"); PX(c, 19, 16, 2, 2, "#ffffff"); PX(c, 3, 19, 3, 3, "#f0c860"); PX(c, 15, 13, 2, 2, b); return c;
  });
  iconBase("fish", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    PX(c, 5, 9, 12, 7, a); PX(c, 7, 8, 8, 9, a); PX(c, 7, 10, 8, 4, b); PX(c, 17, 7, 4, 4, a); PX(c, 19, 5, 3, 4, a); PX(c, 19, 12, 3, 4, a); PX(c, 20, 10, 2, 3, a);
    PX(c, 8, 10, 2, 2, "#12202a"); PX(c, 9, 10, 1, 1, "#ffffff"); PX(c, 5, 12, 2, 2, b); PX(c, 11, 14, 4, 1, b); PX(c, 12, 11, 1, 3, a); PX(c, 6, 8, 4, 1, b); return c;
  });
  iconBase("bottle", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    PX(c, 10, 2, 4, 2, "#d8c8a0"); PX(c, 9, 4, 6, 3, a); PX(c, 7, 7, 10, 13, a); PX(c, 8, 9, 8, 10, b); PX(c, 8, 8, 8, 2, "rgba(255,255,255,.35)");
    PX(c, 9, 11, 2, 4, "#ffffff"); PX(c, 15, 14, 2, 3, b); PX(c, 6, 19, 12, 2, "#2a2f36"); PX(c, 10, 1, 4, 2, "#8a6a3a"); return c;
  });
  iconBase("summon", (it) => {
    const c = newIcon(); const a = it.c1, b = it.c2;
    PX(c, 4, 7, 16, 10, a); PX(c, 6, 5, 12, 14, a); PX(c, 8, 8, 8, 8, b); PX(c, 10, 9, 4, 6, "#141018"); PX(c, 11, 10, 2, 2, "#ffffff"); PX(c, 5, 15, 4, 4, a); PX(c, 15, 15, 4, 4, a); PX(c, 9, 3, 2, 3, b); PX(c, 13, 3, 2, 3, b); return c;
  });

  /* ---------------------------------------------------------------- recipes */
  function addR(id, out, n, req, st) { RECIPES.push(Object.assign({ id: id, out: out, n: n, req: req }, st || {})); }
  // furnace smelting
  addR("smelt_dusk", "dusk_bar", 1, { dusk_ore: 2 }, { station: "furnace" });
  addR("smelt_ember", "hell_bar", 1, { hellstone: 2, ash: 1 }, { station: "furnace" });
  addR("smelt_azure", "azure_bar", 1, { azure_ore: 2 }, { station: "furnace" });
  addR("smelt_amber", "amber_bar", 1, { amber_ore: 2 }, { station: "furnace" });
  addR("smelt_lumen", "lumen_bar", 1, { lumen_ore: 2 }, { station: "furnace" });
  // workbench
  addR("arrows", "arrow", 8, { planks: 1, stone: 1 }, { wb: true });
  addR("bow_wood", "bow_wood", 1, { planks: 4, herb: 2 }, { wb: true });
  addR("chest_item", "chest_item", 1, { planks: 8 }, { wb: true });
  addR("furnace", "furnace", 1, { stone: 8, torch: 1 }, { wb: true });
  addR("anvil", "anvil", 1, { iron: 5, stone: 4 }, { wb: true });
  addR("alchemy", "alchemy", 1, { planks: 4, herb: 3, crystal: 1 }, { wb: true });
  addR("tinkerer", "tinkerer", 1, { planks: 6, iron: 2, gel: 2 }, { wb: true });
  addR("table", "table", 1, { planks: 4 }, { wb: true });
  addR("chair", "chair", 1, { planks: 2 }, { wb: true });
  addR("door", "door", 1, { planks: 4 }, { wb: true });
  addR("crystal_brick", "crystal_brick", 2, { crystal: 1, stone: 2 }, { wb: true });
  addR("copper_helm", "copper_helm", 1, { copper: 4, planks: 2 }, { wb: true });
  addR("copper_mail", "copper_mail", 1, { copper: 6, planks: 3 }, { wb: true });
  addR("copper_greaves", "copper_greaves", 1, { copper: 5, planks: 2 }, { wb: true });
  addR("acc_boots", "acc_boots", 1, { planks: 3, gel: 4 }, { wb: true });
  addR("acc_shield", "acc_shield", 1, { planks: 6, iron: 3 }, { wb: true });
  addR("acc_charm", "acc_charm", 1, { gold: 3, herb: 3 }, { wb: true });
  addR("lens", "lens", 1, { gel: 5, herb: 2, planks: 2 }, { wb: true });
  addR("lure", "lure", 1, { dusk_bar: 2, gel: 4, herb: 2 }, { wb: true });
  // anvil
  addR("pick_dusk", "pick_dusk", 1, { dusk_bar: 5, planks: 2 }, { station: "anvil" });
  addR("sword_dusk", "sword_dusk", 1, { dusk_bar: 5 }, { station: "anvil" });
  addR("bow_dusk", "bow_dusk", 1, { dusk_bar: 4, planks: 2 }, { station: "anvil" });
  addR("dusk_helm", "dusk_helm", 1, { dusk_bar: 4 }, { station: "anvil" });
  addR("dusk_mail", "dusk_mail", 1, { dusk_bar: 6 }, { station: "anvil" });
  addR("dusk_greaves", "dusk_greaves", 1, { dusk_bar: 5 }, { station: "anvil" });
  addR("sword_ember", "sword_ember", 1, { hell_bar: 6 }, { station: "anvil" });
  addR("ember_helm", "ember_helm", 1, { hell_bar: 5 }, { station: "anvil" });
  addR("ember_mail", "ember_mail", 1, { hell_bar: 7 }, { station: "anvil" });
  addR("ember_greaves", "ember_greaves", 1, { hell_bar: 6 }, { station: "anvil" });
  addR("staff_ember", "staff_ember", 1, { hell_bar: 4, crystal: 2, planks: 2 }, { station: "anvil" });
  addR("staff_frost", "staff_frost", 1, { crystal: 4, iron: 4, planks: 2 }, { station: "anvil" });
  addR("iron_helm", "iron_helm", 1, { iron: 5, planks: 2 }, { station: "anvil" });
  addR("iron_mail", "iron_mail", 1, { iron: 7, planks: 3 }, { station: "anvil" });
  addR("iron_greaves", "iron_greaves", 1, { iron: 6, planks: 2 }, { station: "anvil" });
  addR("acc_hook", "acc_hook", 1, { iron: 4, dusk_bar: 2, planks: 2 }, { station: "anvil" });
  addR("pick_azure", "pick_azure", 1, { azure_bar: 6, planks: 2 }, { station: "anvil" });
  addR("sword_azure", "sword_azure", 1, { azure_bar: 7 }, { station: "anvil" });
  addR("azure_helm", "azure_helm", 1, { azure_bar: 6 }, { station: "anvil" });
  addR("azure_mail", "azure_mail", 1, { azure_bar: 8 }, { station: "anvil" });
  addR("azure_greaves", "azure_greaves", 1, { azure_bar: 7 }, { station: "anvil" });
  addR("staff_amber", "staff_amber", 1, { amber_bar: 5, crystal: 4 }, { station: "anvil" });
  addR("bow_amber", "bow_amber", 1, { amber_bar: 6, planks: 2 }, { station: "anvil" });
  addR("amber_helm", "amber_helm", 1, { amber_bar: 7 }, { station: "anvil" });
  addR("amber_mail", "amber_mail", 1, { amber_bar: 9 }, { station: "anvil" });
  addR("amber_greaves", "amber_greaves", 1, { amber_bar: 8 }, { station: "anvil" });
  addR("pick_lumen", "pick_lumen", 1, { lumen_bar: 6, amber_bar: 4 }, { station: "anvil" });
  addR("sword_lumen", "sword_lumen", 1, { lumen_bar: 7, amber_bar: 5 }, { station: "anvil" });
  addR("staff_lumen", "staff_lumen", 1, { lumen_bar: 5, amber_bar: 4 }, { station: "anvil" });
  addR("bow_lumen", "bow_lumen", 1, { lumen_bar: 6, amber_bar: 2 }, { station: "anvil" });
  addR("lumen_helm", "lumen_helm", 1, { lumen_bar: 6, amber_bar: 2 }, { station: "anvil" });
  addR("lumen_mail", "lumen_mail", 1, { lumen_bar: 8, amber_bar: 3 }, { station: "anvil" });
  addR("lumen_greaves", "lumen_greaves", 1, { lumen_bar: 7, amber_bar: 2 }, { station: "anvil" });
  // alchemy
  addR("potion_heal2", "potion_heal2", 1, { salve: 1, herb: 3, apple: 1 }, { station: "alchemy" });
  addR("potion_mana", "potion_mana", 1, { crystal: 1, herb: 2, gel: 2 }, { station: "alchemy" });
  addR("potion_iron", "potion_iron", 1, { iron: 1, herb: 2, gel: 2 }, { station: "alchemy" });
  addR("potion_swift", "potion_swift", 1, { herb: 2, apple: 1, gel: 2 }, { station: "alchemy" });
  addR("potion_regen", "potion_regen", 1, { herb: 3, gel: 3, honey: 1 }, { station: "alchemy" });
  addR("potion_owl", "potion_owl", 1, { herb: 2, crystal: 1, gel: 3 }, { station: "alchemy" });
  addR("acc_regen", "acc_regen", 1, { herb: 5, gel: 3, iron: 2 }, { station: "alchemy" });
  addR("acc_owl", "acc_owl", 1, { crystal: 2, herb: 3 }, { station: "alchemy" });
  // tinkerer
  addR("voodoo", "voodoo", 1, { bone: 3, dusk_bar: 1, herb: 2 }, { station: "tinker" });
  addR("acc_cloud", "acc_cloud", 1, { gel: 6, herb: 4, crystal: 1 }, { station: "tinker" });
  // blight altar
  addR("twin_lens", "twin_lens", 1, { azure_bar: 2, lens: 1, bone: 2 }, { station: "altar" });
  addR("prime_idol", "prime_idol", 1, { azure_bar: 3, bone: 4, crystal: 2 }, { station: "altar" });
  addR("iron_lure", "iron_lure", 1, { azure_bar: 2, amber_bar: 2, gel: 5 }, { station: "altar" });
  addR("colossus_idol", "colossus_idol", 1, { amber_bar: 3, lumen_ore: 2, bone: 3 }, { station: "altar" });
  // summons & whips (workbench / anvil)
  addR("whip_bramble", "whip_bramble", 1, { planks: 3, gel: 3, herb: 2 }, { wb: true });
  addR("staff_thornling", "staff_thornling", 1, { planks: 4, herb: 3, gel: 3 }, { wb: true });
  addR("rod_sentry", "rod_sentry", 1, { planks: 3, iron: 2, gel: 2 }, { wb: true });
  addR("whip_ember", "whip_ember", 1, { hell_bar: 4, herb_ember: 1, blood_tear: 1 }, { station: "anvil" });
  addR("staff_wisp", "staff_wisp", 1, { meteor_bar: 4, crystal: 2 }, { station: "anvil" });
  addR("staff_sentinel", "staff_sentinel", 1, { lumen_bar: 4, amber_bar: 3, bone: 2 }, { station: "anvil" });
  addR("rod_sentry_lumen", "rod_sentry_lumen", 1, { lumen_bar: 3, amber_bar: 2 }, { station: "anvil" });
  addR("sword_meteor", "sword_meteor", 1, { meteor_bar: 6 }, { station: "anvil" });
  addR("acc_summoner", "acc_summoner", 1, { crystal: 2, gel: 4, bone: 2, dusk_bar: 1 }, { station: "tinker" });
  // fishing & cooking
  addR("fishing_rod", "fishing_rod", 1, { planks: 4, herb: 2, gel: 1 }, { wb: true });
  addR("fishing_rod_lumen", "fishing_rod_lumen", 1, { lumen_bar: 2, planks: 2 }, { station: "anvil" });
  addR("cook_riverfin", "fish_cooked", 1, { fish_riverfin: 1 }, { fire: true });
  addR("cook_duskpike", "fish_cooked", 1, { fish_duskpike: 1 }, { fire: true });
  addR("cook_mudjaw", "fish_cooked", 1, { fish_mudjaw: 1 }, { fire: true });
  addR("cook_glowfin", "fish_cooked", 1, { fish_glowfin: 1 }, { fire: true });
  // brewing
  addR("brew_stand", "brew_stand", 1, { planks: 6, torch: 1, gel: 2 }, { wb: true });
  addR("smelt_bottle", "bottle", 2, { sand: 2 }, { station: "furnace" });
  addR("brew_base", "brew_base", 1, { water_bottle: 1, herb: 1 }, { fire: true });
  addR("potion_might", "potion_might", 1, { brew_base: 1, herb_ember: 1, blood_tear: 1 }, { station: "brew" });
  addR("potion_haste", "potion_haste", 1, { brew_base: 1, herb: 1, gel: 3 }, { station: "brew" });
  addR("potion_mregen", "potion_mregen", 1, { brew_base: 1, herb_night: 1, crystal: 1 }, { station: "brew" });
  addR("potion_feather", "potion_feather", 1, { brew_base: 1, herb_frost: 1, gel: 2 }, { station: "brew" });
  addR("potion_heal3", "potion_heal3", 1, { brew_base: 2, fish_glowfin: 1, herb: 2 }, { station: "brew" });
  // mechanisms
  addR("wire", "wire", 8, { copper: 1 }, { wb: true });
  addR("lever", "lever", 1, { planks: 2, iron: 1, gel: 1 }, { wb: true });
  addR("lamp", "lamp", 1, { planks: 2, crystal: 1, gel: 1 }, { wb: true });
  addR("spike_trap", "spike_trap", 2, { iron: 3, stone: 2 }, { wb: true });
  // events & meteor
  addR("raider_horn", "raider_horn", 1, { bone: 2, planks: 2, gel: 3 }, { wb: true });
  addR("smelt_meteor", "meteor_bar", 1, { meteor_ore: 2 }, { station: "furnace" });

  /* ---------------------------------------------------------------- expansion II recipes */
  addR("smelt_pearl", "pearl_bar", 1, { pearl_ore: 2 }, { station: "furnace" });
  addR("smelt_aether", "aether_bar", 1, { aether_ore: 2 }, { station: "furnace" });
  addR("smelt_cinder_brick", "cinder_brick", 2, { cinder_rock: 2 }, { station: "furnace" });
  // reed gear and marsh crafts (workbench)
  addR("reed_helm", "reed_helm", 1, { reed: 6, planks: 2 }, { wb: true });
  addR("reed_mail", "reed_mail", 1, { reed: 9, planks: 3 }, { wb: true });
  addR("reed_greaves", "reed_greaves", 1, { reed: 7, planks: 2 }, { wb: true });
  addR("sword_reed", "sword_reed", 1, { reed: 5, iron: 3 }, { wb: true });
  addR("bow_reed", "bow_reed", 1, { reed: 4, planks: 2, gel: 2 }, { wb: true });
  addR("staff_mire", "staff_mire", 1, { reed: 4, crystal: 2, herb_mire: 2 }, { wb: true });
  addR("whip_mire", "whip_mire", 1, { reed: 5, gel: 4, herb_mire: 1 }, { wb: true });
  addR("rod_sentry_mire", "rod_sentry_mire", 1, { reed: 4, iron: 3, herb_mire: 1 }, { wb: true });
  addR("acc_feather", "acc_feather", 1, { reed: 4, gel: 3, herb: 2 }, { wb: true });
  addR("acc_fins", "acc_fins", 1, { reed: 5, gel: 5, herb_mire: 2 }, { wb: true });
  addR("acc_thorns", "acc_thorns", 1, { cinder_shard: 3, iron: 3, gel: 2 }, { wb: true });
  addR("bog_charm", "bog_charm", 1, { reed: 4, gel: 4, herb_mire: 2, bone: 1 }, { wb: true });
  addR("storm_call", "storm_call", 1, { cinder_scale: 2, bone: 2, gel: 3 }, { wb: true });
  addR("timer_relay", "timer_relay", 1, { planks: 2, copper: 2, crystal: 1, gel: 1 }, { wb: true });
  addR("pressure_plate", "pressure_plate", 1, { planks: 2, iron: 2, stone: 2 }, { wb: true });
  addR("dart_trap", "dart_trap", 1, { planks: 2, iron: 3, gel: 1, arrow: 4 }, { wb: true });
  // anvil: pearl, cinder and aether gear
  addR("sword_pearl", "sword_pearl", 1, { pearl_bar: 7 }, { station: "anvil" });
  addR("bow_pearl", "bow_pearl", 1, { pearl_bar: 6, planks: 2 }, { station: "anvil" });
  addR("pearl_helm", "pearl_helm", 1, { pearl_bar: 6 }, { station: "anvil" });
  addR("pearl_mail", "pearl_mail", 1, { pearl_bar: 8 }, { station: "anvil" });
  addR("pearl_greaves", "pearl_greaves", 1, { pearl_bar: 7 }, { station: "anvil" });
  addR("sword_cinder", "sword_cinder", 1, { cinder_scale: 4, hell_bar: 4 }, { station: "anvil" });
  addR("staff_cinder", "staff_cinder", 1, { cinder_scale: 3, hell_bar: 3, crystal: 3 }, { station: "anvil" });
  addR("staff_mothqueen", "staff_mothqueen", 1, { lumen_bar: 3, widow_silk: 2, amber_bar: 2 }, { station: "anvil" });
  addR("pick_aether", "pick_aether", 1, { aether_bar: 7, lumen_bar: 3 }, { station: "anvil" });
  addR("sword_aether", "sword_aether", 1, { aether_bar: 9, lumen_bar: 4 }, { station: "anvil" });
  addR("bow_aether", "bow_aether", 1, { aether_bar: 7, lumen_bar: 3 }, { station: "anvil" });
  addR("staff_aether", "staff_aether", 1, { aether_bar: 7, lumen_bar: 4 }, { station: "anvil" });
  addR("whip_aether", "whip_aether", 1, { aether_bar: 6, lumen_bar: 3, widow_silk: 2 }, { station: "anvil" });
  addR("aether_helm", "aether_helm", 1, { aether_bar: 7, lumen_bar: 2 }, { station: "anvil" });
  addR("aether_mail", "aether_mail", 1, { aether_bar: 9, lumen_bar: 3 }, { station: "anvil" });
  addR("aether_greaves", "aether_greaves", 1, { aether_bar: 8, lumen_bar: 2 }, { station: "anvil" });
  // tinkerer: charms
  addR("acc_magnet", "acc_magnet", 1, { pearl_bar: 2, iron: 2, gel: 4 }, { station: "tinker" });
  addR("acc_aegis", "acc_aegis", 1, { pearl_bar: 3, iron: 3 }, { station: "tinker" });
  addR("acc_ember", "acc_ember", 1, { cinder_scale: 2, hell_bar: 2, gel: 3 }, { station: "tinker" });
  addR("acc_quiver", "acc_quiver", 1, { aether_bar: 3, arrow: 30, gel: 3 }, { station: "tinker" });
  addR("acc_well", "acc_well", 1, { aether_bar: 3, crystal: 4 }, { station: "tinker" });
  addR("acc_vamp", "acc_vamp", 1, { widow_silk: 2, amber_bar: 2, bone: 2 }, { station: "tinker" });
  addR("acc_hook2", "acc_hook2", 1, { aether_bar: 2, dusk_bar: 3, planks: 2 }, { station: "tinker" });
  // Blight Altar: late summon items
  addR("cinder_idol", "cinder_idol", 1, { cinder_scale: 2, hell_bar: 3, bone: 3 }, { station: "altar" });
  addR("seraph_feather", "seraph_feather", 1, { aether_bar: 2, lumen_bar: 3, widow_silk: 2, crystal: 4 }, { station: "altar" });
  // brewing
  addR("potion_aegis", "potion_aegis", 1, { brew_base: 1, herb_mire: 1, pearl_ore: 1 }, { station: "brew" });
  addR("potion_thorns", "potion_thorns", 1, { brew_base: 1, herb_cinder: 1, cinder_shard: 1 }, { station: "brew" });
  addR("elixir_aether", "elixir_aether", 1, { brew_base: 2, herb_mire: 1, herb_cinder: 1, aether_bar: 1 }, { station: "brew" });
  // cooking
  addR("cook_moorfin", "stew_mire", 1, { fish_moorfin: 1, herb_mire: 1, reed: 1 }, { fire: true });
  addR("cook_embercarp", "kebab_cinder", 1, { fish_embercarp: 1, herb_cinder: 1 }, { fire: true });
  addR("cook_cinderfin", "fish_smoked", 1, { fish_cinderfin: 1 }, { fire: true });
  addR("cook_pearlscale", "fish_smoked", 1, { fish_pearlscale: 1, herb: 1 }, { fire: true });

  /* ---------------------------------------------------------------- quests */
  const NEW_QUESTS = [
    { key: "woodGathered", label: "Gather wood", sub: "Chop the old trees near camp" },
    { key: "craftedBench", label: "Craft a Workbench", sub: "Wood → Planks → Workbench in your bag" },
    { key: "craftedCopperPick", label: "Forge a Copper Pickaxe", sub: "Place the bench, bring 3 copper + 2 planks" },
    { key: "npcMoved", label: "House a neighbour", sub: "Build a room with roof, door, table, chair and torch" },
    { key: "eyeDead", label: "Defeat the Duskwing Matriarch", sub: "Craft a Gloom Lens and use it at night" },
    { key: "wormDead", label: "Defeat Blightcoil", sub: "Break three Blight Orbs in the chasm, or use a Blight Lure there" },
    { key: "guardianDead", label: "Defeat the Hollow Guardian", sub: "Enter the old dungeon east of the Blight" },
    { key: "reachedUnderworld", label: "Reach the Underworld", sub: "Follow the broken shaft below the shrine" },
    { key: "hardmode", label: "Defeat the Hollow Maw", sub: "Use a Guiding Effigy beside underworld lava" },
    { key: "hardmodeGear", label: "Forge hardmode gear", sub: "Mine azure ore and smelt an Azure Bar in a furnace" },
    { key: "mechEye", label: "Defeat the Twin Watchers", sub: "Use a Twin Lens at night (crafted at a Blight Altar)" },
    { key: "mechSkull", label: "Defeat the Prime Skull", sub: "Use a Prime Idol inside the dungeon" },
    { key: "mechWorm", label: "Defeat Ironcoil", sub: "Use an Iron Lure inside the Blight" },
    { key: "golemDead", label: "Defeat the Groveheart Colossus", sub: "Use a Colossus Idol inside the jungle temple" },
    { key: "bossDead", label: "Defeat the Rootbound Warden", sub: "Lift the Sunken Rootheart from the shrine" },
    { key: "invasionDone", label: "Break a Thornraid", sub: "Use a Raider Horn on the surface and beat three waves" },
    { key: "bloodMoonDone", label: "Survive a Blood Moon", sub: "Stay alive through a red night above ground" },
    { key: "moorSeen", label: "Explore the Mistmoor", sub: "Go east past the old dungeon to the marsh" },
    { key: "widowDead", label: "Defeat the Reed Widow", sub: "Use a Marsh Charm inside the Mistmoor" },
    { key: "pearlGear", label: "Forge Pearl gear", sub: "Smelt Pearl Bars at a furnace and forge gear at an anvil" },
    { key: "mirelMoved", label: "Welcome the Marshwife", sub: "Build a house with a roof, door, table, chair and torch" },
    { key: "cinderSeen", label: "Cross the Cinderwaste", sub: "Go further east, past the Mistmoor, to the ash field" },
    { key: "cinderhornDead", label: "Defeat Cinderhorn", sub: "Use a Slag Idol in the Cinderwaste in hardmode" },
    { key: "ashwrightMoved", label: "Welcome the Ashwright", sub: "House Sable in a finished room" },
    { key: "aetherGear", label: "Forge Aether gear", sub: "Mine Aether Ore in the Cinderwaste and smelt Aether Bars" },
    { key: "mistDone", label: "Weather a Mistfall", sub: "Stay above ground through a marsh fog (every fifth day)" },
    { key: "emberfallDone", label: "Outlast an Emberfall", sub: "Use an Emberfall Horn on the surface and survive the rain of fire" },
    { key: "seraphDead", label: "Defeat the Glass Seraph", sub: "Use a Glass Feather at night, after Cinderhorn has fallen" },
    { key: "stargazerMoved", label: "Welcome the Stargazer", sub: "House Orin in a finished room" }
  ];
  QUESTS.length = 0;
  for (const q of NEW_QUESTS) QUESTS.push({ key: q.key, label: q.label, sub: q.sub, done: (f) => !!f[q.key] });

  /* ---------------------------------------------------------------- NPCs */
  const NPCS = {
    wayfarer: { id: "wayfarer", name: "The Wayfarer", role: "guide", color: "#8fd077" },
    merchant: {
      id: "merchant", name: "Marrow the Peddler", role: "shop", color: "#e0a35a", arrive: (f) => !!f.craftedBench, biome: "meadow", bonus: "Housed: wares cost 10% less.",
      shop: [
        { id: "torch", n: 3, price: 3 }, { id: "arrow", n: 10, price: 6 }, { id: "salve", n: 1, price: 10 }, { id: "apple", n: 1, price: 4 },
        { id: "planks", n: 8, price: 5 }, { id: "lantern", n: 1, price: 18 }, { id: "table", n: 1, price: 12 }, { id: "door", n: 1, price: 12 },
        { id: "chest_item", n: 1, price: 14 }, { id: "lens", n: 1, price: 35, when: (f) => !f.eyeDead }
      ]
    },
    healer: {
      id: "healer", name: "Sister Fern", role: "healer", color: "#f0e6d0", arrive: (f) => !!f.eyeDead, healCost: 15, biome: "snow", bonus: "Housed: healing costs 5 less and restores mana too.",
      shop: [ { id: "salve", n: 1, price: 9 }, { id: "potion_heal2", n: 1, price: 24 }, { id: "potion_regen", n: 1, price: 30 } ]
    },
    tinkerer: {
      id: "tinkerer", name: "Brann the Tinkerer", role: "shop", color: "#e08a4a", arrive: (f) => !!f.guardianDead, biome: "desert", bonus: "Housed: +6% critical chance for you.",
      shop: [
        { id: "anvil", n: 1, price: 55 }, { id: "iron", n: 3, price: 14 }, { id: "dusk_bar", n: 2, price: 20 }, { id: "arrow", n: 20, price: 9 },
        { id: "voodoo", n: 1, price: 30, when: (f) => !f.hardmode }, { id: "acc_hook", n: 1, price: 85 }
      ]
    },
    wizard: {
      id: "wizard", name: "Mossbeard the Adept", role: "shop", color: "#b48cff", arrive: (f) => !!f.hardmode, biome: "blight", bonus: "Housed: +10 max mana for you.",
      shop: [
        { id: "staff_frost", n: 1, price: 110 }, { id: "potion_mana", n: 1, price: 16 }, { id: "crystal", n: 3, price: 18 },
        { id: "acc_cloud", n: 1, price: 70 }, { id: "mana_star", n: 1, price: 50 }, { id: "twin_lens", n: 1, price: 80, when: (f) => f.hardmode },
        { id: "prime_idol", n: 1, price: 80, when: (f) => f.hardmode }, { id: "iron_lure", n: 1, price: 80, when: (f) => f.hardmode }
      ]
    },
    angler: {
      id: "angler", name: "Pike the Angler", role: "angler", color: "#7fc8d8", arrive: (f) => !!f.eyeDead, biome: "lake", bonus: "Housed: fish bite sooner and his quest pays 10 extra coin.",
      shop: [ { id: "fishing_rod", n: 1, price: 30 }, { id: "fish_cooked", n: 2, price: 12 }, { id: "crate_fish", n: 1, price: 25 }, { id: "herb_night", n: 1, price: 10 }, { id: "herb_frost", n: 1, price: 10 } ]
    },
    mirel: {
      id: "mirel", name: "Mirel the Marshwife", role: "shop", color: "#7fd6a4", arrive: (f) => !!f.widowDead, biome: "moor", bonus: "Housed: fish bite sooner and her wares cost 10% less.",
      shop: [
        { id: "reed", n: 6, price: 8 }, { id: "herb_mire", n: 2, price: 10 }, { id: "fish_moorfin", n: 2, price: 12 }, { id: "stew_mire", n: 1, price: 22 },
        { id: "pearl_ore", n: 2, price: 18 }, { id: "potion_aegis", n: 1, price: 34 }, { id: "acc_fins", n: 1, price: 60 }
      ]
    },
    ashwright: {
      id: "ashwright", name: "Sable the Ashwright", role: "shop", color: "#ff9a4a", arrive: (f) => !!f.cinderhornDead, biome: "cinderwaste", bonus: "Housed: +8% critical chance for you.",
      shop: [
        { id: "cinder_rock", n: 8, price: 10 }, { id: "cinder_brick", n: 8, price: 12 }, { id: "cinder_shard", n: 3, price: 14 }, { id: "herb_cinder", n: 2, price: 10 },
        { id: "kebab_cinder", n: 1, price: 20 }, { id: "potion_thorns", n: 1, price: 34 }, { id: "aether_ore", n: 2, price: 26 }, { id: "storm_call", n: 1, price: 70 }
      ]
    },
    stargazer: {
      id: "stargazer", name: "Orin the Stargazer", role: "shop", color: "#9ab8ff", arrive: (f) => !!f.meteorLanded, biome: "meadow", bonus: "Housed: +20 max mana for you.",
      shop: [
        { id: "arrow", n: 20, price: 8 }, { id: "mana_star", n: 1, price: 55 }, { id: "potion_mregen", n: 1, price: 30 },
        { id: "elixir_aether", n: 1, price: 80, when: (f) => !!f.hardmode }, { id: "acc_quiver", n: 1, price: 90, when: (f) => !!f.hardmode }, { id: "seraph_feather", n: 1, price: 120, when: (f) => !!f.cinderhornDead }
      ]
    }
  };
  function guideLine(f) {
    if (!f.woodGathered) return "Chop a tree, friend. Hold your attack on a trunk until it falls, then turn the logs into planks in your bag.";
    if (!f.craftedBench) return "Craft a Workbench from planks and set it on firm ground. Stand beside it to use its recipes.";
    if (!f.craftedCopperPick) return "Copper hides at the meadow's edge. Bring three copper ore and two planks to the Workbench for a Copper Pickaxe.";
    if (!f.npcMoved) return "Build a small house — a roof, a door, a table, a chair and a torch inside. Someone will move in, and more will follow as word spreads.";
    if (!f.eyeDead) return "At night a great eye haunts the sky. Craft a Gloom Lens at a Workbench (five gel, two herbs, two planks) and use it after dark.";
    if (!f.wormDead) return "East past the lake lies the Blight. Break three glowing Blight Orbs in the chasm and Blightcoil will rise. A Blight Lure works too.";
    if (!f.guardianDead) return "The old dungeon stands beyond the Blight. Walk into the vault at the bottom and the Hollow Guardian will wake. Its bones make fine tinkering.";
    if (!f.reachedUnderworld) return "A broken shaft drops from the shrine cave to the Underworld. Bring torches, a strong pick, and courage.";
    if (!f.hardmode) return "I sell Guiding Effigies once the guardian is gone. Use one beside underworld lava and the Hollow Maw will rise. Beat it and the whole grove changes.";
    if (!f.hardmodeGear) return "Hardmode rock holds azure, amber and lumen ore. Mine azure, smelt a bar in a furnace, and forge something stronger.";
    if (!f.mechEye || !f.mechSkull || !f.mechWorm) return "Hardmode woke three nightmares: the Twin Watchers in the night sky, the Prime Skull in the dungeon, and Ironcoil beneath the Blight. Blight Altars craft their summons.";
    if (!f.golemDead) return "In the deep jungle a sunken temple hides the Groveheart Colossus. Craft a Colossus Idol at a Blight Altar and use it inside.";
    if (!f.bossDead) return "The Sunken Rootheart at the bottom of the shrine cave sleeps no more. Lift it, and face the Rootbound Warden.";
    if (!f.invasionDone) return "Thornraiders mass on the roads. Use a Raider Horn (or wait for them at daybreak) and drive off all three waves.";
    if (!f.bloodMoonDone) return "Some nights the moon turns red. Stay above ground, outlast the blood moon, and keep its tears for brewing.";
    if (!f.moorSeen) return "Far east, past the old dungeon, the ground turns soft and green. Walk the Mistmoor and gather its reeds.";
    if (!f.widowDead) return "In the Mistmoor, weave a Marsh Charm (reeds, gel, mireweed and a bone at a Workbench) and use it in the marsh to call the Reed Widow.";
    if (!f.cinderSeen) return "Past the Mistmoor the air turns hot and grey. Cross the Cinderwaste and mind the ember vents.";
    if (!f.pearlGear) return "Pearl ore hides under the Mistmoor. Smelt Pearl Bars in a furnace and forge Pearl gear at an anvil.";
    if (!f.cinderhornDead) return "Hardmode wakes the Cinderwaste. Craft a Slag Idol at a Blight Altar and use it there to break Cinderhorn.";
    if (!f.aetherGear) return "Aether ore sleeps in the Cinderwaste deeps. Bring a Lumen Pickaxe, smelt Aether Bars, and forge Aether gear.";
    if (!f.mistDone) return "Every fifth day a pale fog rolls in. Stay above ground through a Mistfall to learn the marsh's moods.";
    if (!f.emberfallDone) return "Take an Emberfall Horn to the surface and blow it. Outlast the falling fire to earn cinder loot.";
    if (!f.seraphDead) return "After Cinderhorn falls, craft a Glass Feather at a Blight Altar and use it outdoors at night to call the Glass Seraph.";
    return "The grove sings again. Build, dig, or rest — the world is yours now.";
  }

  /* ---------------------------------------------------------------- bosses */
  const BOSSES = {
    matriarch: { kind: "eye", name: "THE DUSKWING MATRIARCH", kicker: "THE NIGHT STIRS", sub: "Mother of the dusk", hp: 420, flag: "eyeDead", dmg: 16, speed: 1 },
    blightcoil: { kind: "worm", name: "BLIGHTCOIL", kicker: "THE BLIGHT STIRS", sub: "Devourer of the chasm", hp: 520, flag: "wormDead", dmg: 18, speed: 1 },
    guardian: { kind: "skull", name: "THE HOLLOW GUARDIAN", kicker: "THE DUNGEON WAKES", sub: "Cursed keeper of the vault", hp: 620, flag: "guardianDead", dmg: 20, speed: 1 },
    maw: { kind: "maw", name: "THE HOLLOW MAW", kicker: "THE UNDERWORLD OPENS", sub: "That which gnaws the roots", hp: 900, flag: "hardmode", dmg: 24, speed: 1 },
    twin: { kind: "eye", twin: true, name: "THE TWIN WATCHERS", kicker: "HARDMODE", sub: "Two eyes that never blink", hp: 900, flag: "mechEye", dmg: 22, speed: 1.2 },
    prime: { kind: "skull", prime: true, name: "THE PRIME SKULL", kicker: "HARDMODE", sub: "A skull of iron and spite", hp: 1100, flag: "mechSkull", dmg: 26, speed: 1.25 },
    ironcoil: { kind: "worm", iron: true, name: "IRONCOIL", kicker: "HARDMODE", sub: "A machine that burrows", hp: 1300, flag: "mechWorm", dmg: 28, speed: 1.2 },
    golem: { kind: "golem", name: "THE GROVEHEART COLOSSUS", kicker: "THE TEMPLE STIRS", sub: "Guardian of the sunken temple", hp: 1700, flag: "golemDead", dmg: 32, speed: 1 },
    warden: { kind: "warden", name: "THE ROOTBOUND WARDEN", kicker: "THE HEART WAKES", sub: "Keeper of the Sunken Root", hp: 2600, flag: "bossDead", dmg: 36, speed: 1 },
    widow: { kind: "widow", name: "THE REED WIDOW", kicker: "THE MARSH STIRS", sub: "Weaver of the drowned reeds", hp: 760, flag: "widowDead", dmg: 22, speed: 1 },
    cinderhorn: { kind: "cinderhorn", name: "CINDERHORN", kicker: "THE WASTE BURNS", sub: "The horned terror of the ash", hp: 1900, flag: "cinderhornDead", dmg: 30, speed: 1 },
    seraph: { kind: "seraph", name: "THE GLASS SERAPH", kicker: "THE SKY SHATTERS", sub: "A winged judge of glass and light", hp: 3000, flag: "seraphDead", dmg: 34, speed: 1.1 }
  };

  /* ---------------------------------------------------------------- world biomes (run inside HW.generate) */
  function postGenerate(w, extra) {
    const tiles = w.tiles, surface = w.surface, rng = w.rng, seed = w.seed, W_ = w.W, H_ = w.H;
    const lakeX = w.lakeX, lakeR = w.lakeR, floorY = w.floorY, sx = w.sx, T_ = T;
    const inb = (x, y) => x >= 4 && y >= 1 && x < W_ - 4 && y < H_ - 2;
    const S = (x, y, id) => { if (inb(x, y)) tiles[y * W_ + x] = id; };
    const G = (x, y) => inb(x, y) ? tiles[y * W_ + x] : T_.THORN;
    const hsh = (x, y, salt) => HW.hash2(seed + salt, x, y);
    const chests = extra.chests = {};
    const regions = extra.regions = {};
    const addChest = (tx, ty, loot) => { if (!inb(tx, ty)) return; S(tx, ty, T_.CHEST); chests[tx + "," + ty] = loot; };
    function vein(ore, x0, y0, n) {
      let cx = Math.floor(x0), cy = Math.floor(y0);
      for (let i = 0; i < n; i++) {
        if (inb(cx, cy)) {
          const id = G(cx, cy);
          if (id === T_.STONE || id === T_.BLIGHTSTONE || id === T_.MUD) S(cx, cy, ore);
          if (G(cx + 1, cy) === T_.STONE && rng() < 0.55) S(cx + 1, cy, ore);
          if (G(cx, cy + 1) === T_.STONE && rng() < 0.4) S(cx, cy + 1, ore);
        }
        const r = rng(); if (r < 0.3) cx++; else if (r < 0.55) cx--; else if (r < 0.8) cy++; else cy--;
      }
    }
    function floorAir(tx, y0) {
      for (let d = 0; d <= 7; d++) {
        for (const y of d === 0 ? [y0] : [y0 + d, y0 - d]) {
          if (!inb(tx, y) || y < 30 || y > H_ - 12) continue;
          if (G(tx, y) === T_.AIR && G(tx, y - 1) === T_.AIR) {
            const b = G(tx, y + 1);
            if (TILES[b].solid && b !== T_.THORN && b !== T_.LAVA && b !== T_.WATER && b !== T_.HIVE && b !== T_.TEMPLE_BRICK && b !== T_.CHEST) return { x: tx, y: y };
          }
        }
      }
      return null;
    }

    /* 1. western snow tundra */
    for (let x = 6; x <= 34; x++) {
      const h = surface[x]; if (h < 4 || h > H_ - 12) continue;
      if (G(x, h) !== T_.WATER) S(x, h, T_.SNOW);
      for (let d = 1; d <= 4; d++) { const id = G(x, h + d); if (id === T_.DIRT || id === T_.GRASS) S(x, h + d, T_.SNOW); }
      for (let d = 5; d < 24; d++) if (G(x, h + d) === T_.STONE && hsh(x, h + d, 31) < 0.16) S(x, h + d, T_.ICE);
    }
    regions.snow = { x1: 4, x2: 34 };
    regions.lake = { x: lakeX, r: lakeR };

    /* 2. eastern desert */
    for (let x = 222; x <= 268; x++) {
      const h = surface[x]; if (h < 4 || h > H_ - 12) continue;
      for (let y = Math.max(2, h - 15); y < h; y++) { const id = G(x, y); if (id === T_.LOG || id === T_.LEAF || id === T_.HERB || id === T_.SHROOM) S(x, y, T_.AIR); }
      if (G(x, h) !== T_.WATER) S(x, h, T_.SAND);
      for (let d = 1; d <= 5; d++) { const id = G(x, h + d); if (id === T_.DIRT || id === T_.GRASS || (d <= 2 && id === T_.STONE)) S(x, h + d, T_.SAND); }
      if (x % 11 === 3 && G(x, h - 1) === T_.AIR && G(x, h) === T_.SAND) { S(x, h - 1, T_.CACTUS); if (hsh(x, 2, 37) < 0.5 && G(x, h - 2) === T_.AIR) S(x, h - 2, T_.CACTUS); }
    }
    regions.desert = { x1: 222, x2: 268 };

    /* 3. blight biome with chasms, ebon trees, altars and orbs */
    const blight = regions.blight = { x1: 274, x2: 322, altars: [], orbs: [] };
    for (let x = 274; x <= 322; x++) {
      const h = surface[x]; if (h < 4 || h > H_ - 14) continue;
      for (let y = Math.max(2, h - 15); y < h; y++) { const id = G(x, y); if (id === T_.LOG || id === T_.LEAF || id === T_.HERB || id === T_.SHROOM) S(x, y, T_.AIR); }
      if (G(x, h) !== T_.WATER) S(x, h, T_.BLIGHT);
      for (let d = 1; d <= 6; d++) { const id = G(x, h + d); if (id === T_.DIRT || id === T_.GRASS || id === T_.SAND) S(x, h + d, T_.BLIGHTSTONE); }
      for (let y = h + 4; y < 112; y++) if (G(x, y) === T_.STONE && hsh(x, y, 53) < 0.34) S(x, y, T_.BLIGHTSTONE);
    }
    const chasms = [{ cx: 290, w: 4, depth: 50 }, { cx: 302, w: 3, depth: 40 }, { cx: 313, w: 3, depth: 30 }];
    for (let ci = 0; ci < chasms.length; ci++) {
      const ch = chasms[ci]; const top = surface[ch.cx]; if (top < 4) continue;
      const bottom = Math.min(H_ - 22, top + ch.depth);
      let cx = ch.cx; const half = Math.floor(ch.w / 2);
      for (let y = top; y <= bottom; y++) {
        cx += Math.round((hsh(y, 7, 91 + ci) - 0.5) * 1.6);
        cx = HW.clamp(cx, ch.cx - 5, ch.cx + 5);
        for (let dx = -half; dx <= half; dx++) S(cx + dx, y, T_.AIR);
        if (y > top) {
          if (TILES[G(cx - half - 1, y)].solid) S(cx - half - 1, y, T_.BLIGHTSTONE);
          if (TILES[G(cx + half + 1, y)].solid) S(cx + half + 1, y, T_.BLIGHTSTONE);
        }
      }
      for (let dx = -2; dx <= 2; dx++) { S(cx + dx, bottom + 1, T_.BLIGHTSTONE); S(cx + dx, bottom, T_.AIR); S(cx + dx, bottom - 1, T_.AIR); }
      S(cx, bottom, T_.ALTAR); blight.altars.push({ x: cx, y: bottom });
      if (ci === 0) { S(cx, bottom - 5, T_.BLIGHT_ORB); blight.orbs.push({ x: cx, y: bottom - 5 }); }
      if (ci === 1) { S(cx, bottom - 4, T_.BLIGHT_ORB); blight.orbs.push({ x: cx, y: bottom - 4 }); }
    }
    for (let x = 280; x <= 318; x += 6) {
      const tx = x + ((hsh(x, 3, 41) * 3) | 0);
      if (Math.abs(tx - 290) < 4 || Math.abs(tx - 302) < 4 || Math.abs(tx - 313) < 4) continue;
      const h = surface[tx]; if (G(tx, h) !== T_.BLIGHT) continue;
      const th = 6 + ((hsh(tx, 5, 43) * 4) | 0);
      let ok = true; for (let d = 1; d <= th; d++) if (G(tx, h - d) !== T_.AIR) { ok = false; break; }
      if (!ok) continue;
      for (let d = 1; d <= th; d++) S(tx, h - d, T_.EBON_LOG);
      const ty = h - th;
      for (let dy = -2; dy <= 1; dy++) for (let dx = -3; dx <= 3; dx++) {
        if (Math.abs(dx) === 3 && dy < -1) continue; if (dx * dx + dy * dy * 2 > 11) continue;
        if (G(tx + dx, ty + dy) === T_.AIR) S(tx + dx, ty + dy, T_.EBON_LEAF);
      }
      if (blight.orbs.length < 7 && G(tx, ty - 4) === T_.AIR) { S(tx, ty - 4, T_.BLIGHT_ORB); blight.orbs.push({ x: tx, y: ty - 4 }); }
    }
    for (let i = 0; i < 30; i++) vein(T_.DUSK_ORE, 276 + rng() * 44, 58 + rng() * 54, 3 + ((rng() * 3) | 0));

    /* 4. the old dungeon (east, beyond the blight) */
    const dx0 = 352; const dTop = surface[dx0];
    const dng = regions.dungeon = { x: dx0, top: dTop - 10, x1: dx0 - 10, x2: dx0 + 10 };
    for (let x = dx0 - 8; x <= dx0 + 8; x++) { const h = surface[x]; for (let y = Math.max(2, h - 18); y < h; y++) { const id = G(x, y); if (id === T_.LOG || id === T_.LEAF || id === T_.HERB) S(x, y, T_.AIR); } }
    for (let x = dx0 - 6; x <= dx0 + 6; x++) for (let y = dTop - 10; y <= dTop - 1; y++) S(x, y, T_.DUNGEON_BRICK);
    for (let x = dx0 - 4; x <= dx0 + 4; x++) { for (let y = dTop - 8; y <= dTop - 1; y++) S(x, y, T_.AIR); S(x, dTop, T_.DUNGEON_BRICK); }
    for (let x = dx0 - 1; x <= dx0 + 1; x++) for (let y = dTop - 4; y <= dTop - 1; y++) S(x, y, T_.AIR);
    S(dx0 - 4, dTop - 4, T_.LANTERN); S(dx0 + 4, dTop - 4, T_.LANTERN);
    // rooms
    function buildRoom(cx, half, topY, height) {
      for (let x = cx - half - 1; x <= cx + half + 1; x++) for (let y = topY - 1; y <= topY + height; y++) S(x, y, T_.DUNGEON_BRICK);
      for (let x = cx - half; x <= cx + half; x++) for (let y = topY; y <= topY + height - 1; y++) S(x, y, T_.AIR);
      S(cx - half, topY + 1, T_.LANTERN); S(cx + half, topY + 1, T_.LANTERN);
      return { x1: cx - half, x2: cx + half, y1: topY, floorY: topY + height };
    }
    const roomA = buildRoom(dx0, 7, dTop + 24, 6);
    const roomB = buildRoom(dx0, 6, dTop + 42, 6);
    const vault = buildRoom(dx0, 9, dTop + 60, 8);
    // shaft through all rooms
    const spans = [roomA, roomB, vault];
    for (let y = dTop + 1; y < vault.floorY; y++) {
      let insideRoom = false; for (const r of spans) if (y >= r.y1 && y < r.floorY) insideRoom = true;
      S(dx0 - 1, y, T_.AIR); S(dx0, y, T_.AIR); S(dx0 + 1, y, T_.AIR);
      if (!insideRoom) {
        S(dx0 - 2, y, T_.DUNGEON_BRICK); S(dx0 + 2, y, T_.DUNGEON_BRICK);
        if ((y - dTop) % 5 === 0) S((((y - dTop) / 5) | 0) % 2 ? dx0 - 1 : dx0 + 1, y, T_.DUNGEON_BRICK);
        if ((y - dTop) % 9 === 3) S((((y - dTop) / 9) | 0) % 2 ? dx0 - 1 : dx0 + 1, y, T_.TORCH);
      }
    }
    addChest(dx0 - 4, roomA.floorY - 1, [{ id: "torch", n: 8 }, { id: "salve", n: 2 }, { id: "coin", n: 12 }, { id: "iron", n: 3 }, { id: "arrow", n: 16 }]);
    addChest(dx0 + 3, roomB.floorY - 1, [{ id: "dungeon_brick", n: 12 }, { id: "potion_heal2", n: 1 }, { id: "coin", n: 18 }, { id: "dusk_ore", n: 3 }, { id: "bone", n: 4 }]);
    addChest(dx0 + 5, vault.floorY - 1, [{ id: "coin", n: 40 }, { id: "crystal", n: 4 }, { id: "potion_heal2", n: 2 }, { id: "acc_shield", n: 1 }, { id: "bone", n: 6 }]);
    dng.vault = { x1: vault.x1, x2: vault.x2, y1: vault.y1, y2: vault.floorY - 1, cx: dx0, floorY: vault.floorY };
    dng.entrance = { x: dx0, y: dTop - 3 };

    /* 5. floating island above the forest */
    const fx = 124, fy = 20;
    const islTopAt = (dx) => fy + Math.round((dx * dx) / 30);
    for (let dx = -11; dx <= 11; dx++) {
      const tx = fx + dx, t = 1 - (dx * dx) / 132, th = Math.round(t * 4);
      if (th <= 0) continue;
      const top = islTopAt(dx);
      S(tx, top, T_.GRASS);
      for (let d = 1; d <= th + 1; d++) S(tx, top + d, T_.DIRT);
      if (th >= 2) S(tx, top + th + 2, T_.STONE);
    }
    { const ty0 = islTopAt(-5) - 1; for (let k = 0; k < 4; k++) S(fx - 5, ty0 - k, T_.LOG); for (let dy = -2; dy <= 0; dy++) for (let dx = -2; dx <= 2; dx++) { if (Math.abs(dx) + Math.abs(dy) > 3) continue; if (G(fx - 5 + dx, ty0 - 4 + dy) === T_.AIR) S(fx - 5 + dx, ty0 - 4 + dy, T_.LEAF); } }
    S(fx - 1, islTopAt(-1) - 1, T_.LIFE_CRYSTAL);
    addChest(fx + 3, islTopAt(3) - 1, [{ id: "gold", n: 5 }, { id: "coin", n: 25 }, { id: "salve", n: 2 }, { id: "acc_cloud", n: 1 }, { id: "crystal", n: 2 }]);
    regions.island = { x1: fx - 11, x2: fx + 11, y1: fy - 6, y2: fy + 12 };

    /* 6. underground jungle, hives and the sunken temple */
    for (let x = 188; x <= 252; x++) for (let y = 86; y <= 136; y++) {
      const id = G(x, y);
      if (id === T_.STONE || id === T_.COPPER || id === T_.IRON || id === T_.GOLD || id === T_.CRYSTAL) {
        const n = HW.fbm(seed + 777, x * 0.085, y * 0.12, 3);
        if (n > 0.58) S(x, y, T_.AIR); else S(x, y, T_.MUD);
      }
    }
    for (let x = 188; x <= 252; x++) for (let y = 87; y <= 135; y++) {
      if (G(x, y) === T_.AIR && G(x, y + 1) === T_.MUD) {
        S(x, y + 1, T_.JUNGLE_GRASS);
        if (hsh(x, y, 71) < 0.2 && G(x, y - 1) === T_.AIR) S(x, y - 1, hsh(x, y, 72) < 0.4 ? T_.HERB : T_.SHROOM);
      }
    }
    for (let i = 0; i < 12; i++) {
      const tx = 192 + ((hsh(i, 1, 81) * 54) | 0);
      for (let y = 92 + ((hsh(i, 2, 81) * 30) | 0); y < 132; y++) {
        if (G(tx, y) === T_.AIR && (G(tx, y + 1) === T_.JUNGLE_GRASS || G(tx, y + 1) === T_.MUD)) {
          let hgt = 0; while (hgt < 5 && G(tx, y - hgt) === T_.AIR) hgt++;
          if (hgt >= 3) { for (let k = 0; k < Math.min(hgt, 4); k++) S(tx, y - k, T_.JUNGLE_LOG); S(tx - 1, y - 4, T_.LEAF); S(tx + 1, y - 4, T_.LEAF); S(tx, y - 5, T_.LEAF); }
          break;
        }
      }
    }
    const hives = [{ x: 204, y: 106 }, { x: 214, y: 124 }, { x: 196, y: 120 }];
    for (const hv of hives) {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -6; dx <= 6; dx++) {
        const e = (dx * dx) / 36 + (dy * dy) / 16; if (e > 1.25) continue;
        const tx = hv.x + dx, ty = hv.y + dy;
        if (e > 0.55) { if (G(tx, ty) !== T_.AIR) S(tx, ty, T_.HIVE); } else S(tx, ty, T_.AIR);
      }
      S(hv.x, hv.y + 3, T_.HIVE); S(hv.x + 2, hv.y + 2, T_.HIVE); S(hv.x - 2, hv.y + 2, T_.HIVE);
    }
    const temp = regions.temple = { x1: 228, x2: 246, y1: 112, y2: 131, cx: 237, floorY: 130 };
    for (let x = temp.x1; x <= temp.x2; x++) for (let y = temp.y1; y <= temp.y2; y++) S(x, y, T_.TEMPLE_BRICK);
    for (let x = temp.x1 + 2; x <= temp.x2 - 2; x++) for (let y = temp.y1 + 2; y <= temp.floorY - 1; y++) S(x, y, T_.AIR);
    for (let x = temp.x1 - 3; x <= temp.x1 + 2; x++) for (let y = temp.floorY - 4; y <= temp.floorY - 1; y++) S(x, y, T_.AIR);
    for (let x = temp.x1 - 3; x <= temp.x1 + 2; x++) S(x, temp.floorY, T_.TEMPLE_BRICK);
    S(temp.cx, temp.floorY - 1, T_.ALTAR);
    S(temp.x1 + 4, temp.floorY - 6, T_.LANTERN); S(temp.x2 - 4, temp.floorY - 6, T_.LANTERN);
    temp.altar = { x: temp.cx, y: temp.floorY - 1 };
    regions.jungle = { x1: 188, x2: 252, y1: 86, y2: 136 };

    /* 7. broken descent from the shrine down to the underworld */
    const xd = sx + 20; const dStart = floorY + 2, dEnd = 147;
    for (let y = dStart; y <= dEnd; y++) {
      S(xd - 1, y, T_.AIR); S(xd, y, T_.AIR); S(xd + 1, y, T_.AIR);
      if ((y - dStart) % 5 === 0) S((((y - dStart) / 5) | 0) % 2 ? xd - 1 : xd + 1, y, T_.BRICK);
      if ((y - dStart) % 12 === 4) S((((y - dStart) / 12) | 0) % 2 ? xd - 1 : xd + 1, y, T_.TORCH);
    }
    regions.descent = { x: xd, top: dStart, bottom: dEnd };

    /* 8. the underworld */
    const uw = regions.underworld = { top: 138, floorBase: 151, pools: [] };
    const uf = new Int16Array(W_);
    for (let x = 4; x < W_ - 4; x++) {
      const f = Math.round(151 + (HW.vnoise(seed + 903, x * 0.045, 4.2) - 0.5) * 8 + (HW.vnoise(seed + 907, x * 0.13, 8.8) - 0.5) * 3);
      uf[x] = HW.clamp(f, 148, 158);
    }
    for (let p = 0; p < 8; p++) {
      const pc = Math.round(26 + p * 52 + hsh(p, 3, 31) * 18);
      const half = 5 + Math.floor(hsh(p, 4, 31) * 6);
      const x1 = Math.max(8, pc - half), x2 = Math.min(W_ - 9, pc + half);
      for (let x = x1; x <= x2; x++) uf[x] = 160;
      uw.pools.push({ x1: x1, x2: x2 });
    }
    for (let x = 4; x < W_ - 4; x++) {
      S(x, 139, hsh(x, 1, 61) < 0.3 ? T_.ASH : T_.STONE);
      if (hsh(x, 2, 61) < 0.62) S(x, 140, hsh(x, 3, 61) < 0.5 ? T_.ASH : T_.STONE); else S(x, 140, T_.AIR);
      if (hsh(x, 4, 61) < 0.28) S(x, 141, T_.ASH);
      const fl = uf[x];
      for (let y = 142; y < fl; y++) S(x, y, T_.AIR);
      for (let y = 136; y <= 165; y++) if (G(x, y) === T_.WATER) S(x, y, T_.AIR);
      if (fl >= 160) {
        for (let y = 156; y <= 159; y++) S(x, y, T_.LAVA);
        for (let y = 160; y <= 163; y++) S(x, y, hsh(x, y, 67) < 0.2 ? T_.HELLSTONE : T_.ASH);
        for (let y = 164; y < H_ - 2; y++) S(x, y, T_.STONE);
      } else {
        for (let y = fl; y <= fl + 3; y++) S(x, y, T_.ASH);
        for (let y = fl + 4; y < fl + 7; y++) S(x, y, hsh(x, y, 63) < 0.4 ? T_.ASH : T_.STONE);
        for (let y = fl + 7; y < H_ - 2; y++) S(x, y, T_.STONE);
        for (let y = fl; y <= fl + 2; y++) if (hsh(x, y, 67) < 0.085) S(x, y, T_.HELLSTONE);
      }
    }
    const towerXs = [40, 96, 170, 236, 300, 372, 414];
    for (let ti = 0; ti < towerXs.length; ti++) {
      const tx = towerXs[ti]; let base = 0;
      for (let y = 142; y < H_ - 6; y++) { if (TILES[G(tx, y)].solid && G(tx, y) !== T_.LAVA) { base = y; break; } }
      if (!base) continue;
      const x1 = tx - 3, x2 = tx + 3, topY = Math.max(143, base - 20);
      for (let y = topY; y < base; y++) {
        if (G(x1, y) === T_.AIR && hsh(x1, y, 73) < 0.84) S(x1, y, T_.OBSIDIAN);
        if (G(x2, y) === T_.AIR && hsh(x2, y, 73) < 0.84) S(x2, y, T_.OBSIDIAN);
        if (y < topY + 3) { if (G(x1 + 1, y) === T_.AIR) S(x1 + 1, y, T_.OBSIDIAN); if (G(x2 - 1, y) === T_.AIR) S(x2 - 1, y, T_.OBSIDIAN); if (G(tx, y) === T_.AIR) S(tx, y, T_.OBSIDIAN); }
        if ((base - y) % 5 === 0) {
          const gap = (ti + (((base - y) / 5) | 0)) % 2 ? x1 + 1 : x2 - 1;
          for (let x = x1 + 1; x <= x2 - 1; x++) if (x !== gap && G(x, y) === T_.AIR) S(x, y, T_.DUNGEON_BRICK);
        }
      }
      const py = base - 5;
      let px = -1; for (const c of [tx, tx - 1, tx + 1, tx - 2, tx + 2]) if (G(c, py) === T_.DUNGEON_BRICK && G(c, py - 1) === T_.AIR) { px = c; break; }
      if (px >= 0) {
        if (ti === 2 || ti === 4) S(px, py - 1, T_.HELLFORGE);
        else if (ti === 0 || ti === 3 || ti === 5) addChest(px, py - 1, [{ id: "coin", n: 15 + ti * 3 }, { id: "hellstone", n: 3 }, { id: "potion_heal2", n: 1 }, { id: "ash", n: 6 }, ti % 2 ? { id: "bone", n: 3 } : { id: "acc_regen", n: 1 }]);
      }
    }

    /* 10. the Mistmoor: a marsh east of the old dungeon with bog pools, reeds and pearl ore */
    const moor = regions.moor = { x1: 366, x2: 398, pools: [], hut: null, marker: { x: 386, y: 0 } };
    for (let x = 366; x <= 398; x++) {
      const h = surface[x]; if (h < 6 || h > H_ - 16) continue;
      for (let y = Math.max(2, h - 18); y < h; y++) { const id = G(x, y); if (id === T_.LOG || id === T_.LEAF || id === T_.HERB || id === T_.SHROOM) S(x, y, T_.AIR); }
      if (G(x, h) === T_.GRASS || G(x, h) === T_.DIRT) S(x, h, T_.MIRE_GRASS);
      for (let d = 1; d <= 6; d++) { const id = G(x, h + d); if (id === T_.DIRT || id === T_.GRASS || id === T_.STONE) S(x, h + d, T_.MIRE_MUD); }
      for (let y = h + 7; y < 112; y++) if (G(x, y) === T_.STONE && hsh(x, y, 131) < 0.16) S(x, y, T_.MIRE_MUD);
    }
    {
      const poolDefs = [{ cx: 374, r: 4 }, { cx: 390, r: 3 }];
      for (let pi = 0; pi < poolDefs.length; pi++) {
        const pdef = poolDefs[pi];
        let bankY = surface[pdef.cx];
        for (let x = pdef.cx - pdef.r - 1; x <= pdef.cx + pdef.r + 1; x++) if (surface[x] > bankY) bankY = surface[x];
        const wl = bankY + 1, fl = bankY + 4;
        for (let x = pdef.cx - pdef.r; x <= pdef.cx + pdef.r; x++) {
          if (x < 360 || x > 400) continue;
          for (let y = Math.max(2, bankY - 5); y <= fl + 1; y++) {
            if (y < wl) S(x, y, T_.AIR);
            else if (y <= fl) S(x, y, T_.BOG);
          }
          S(x, fl + 1, T_.MIRE_MUD);
        }
        /* re-shape the banks so the pool sits in a shallow bowl that opens to the sky */
        for (const s of [-1, 1]) {
          const bx2 = pdef.cx + s * (pdef.r + 1);
          for (let y = Math.max(2, bankY - 5); y < fl; y++) if (y <= bankY - 2) S(bx2, y, T_.AIR);
          S(bx2, bankY - 1, T_.AIR); S(bx2, bankY, T_.MIRE_GRASS);
          for (let d = 1; d <= 4; d++) S(bx2, bankY + d, T_.MIRE_MUD);
        }
        const jx = pdef.cx - pdef.r - 1, jy = wl - 1;
        for (let k = 0; k < 4; k++) { S(jx + k, jy, T_.PLANK); S(jx + k, jy - 1, T_.AIR); S(jx + k, jy + 1, T_.AIR); }
        S(jx, jy - 2, T_.LANTERN);
        moor.pools.push({ x: pdef.cx, r: pdef.r, y: wl });
      }
    }
    for (let x = 366; x <= 398; x++) {
      const h = surface[x];
      if (G(x, h) !== T_.MIRE_GRASS || G(x, h - 1) !== T_.AIR) continue;
      const r = hsh(x, 1, 141);
      if (r < 0.42) { S(x, h - 1, T_.REED); if (hsh(x, 2, 142) < 0.5 && G(x, h - 2) === T_.AIR) S(x, h - 2, T_.REED); }
      else if (r < 0.6) S(x, h - 1, T_.HERB);
    }
    for (let i = 0; i < 16; i++) vein(T_.PEARL_ORE, 367 + rng() * 30, 64 + rng() * 44, 3 + ((rng() * 3) | 0));
    {
      const hx = 384, hy = surface[385];
      for (let x = hx - 2; x <= hx + 6; x++) { for (let y = hy - 4; y <= hy + 3; y++) S(x, y, T_.AIR); S(x, hy + 4, T_.PLANK); S(x, hy + 5, T_.PLANK); }
      for (let y = hy; y <= hy + 3; y++) { if (y !== hy + 3) S(hx, y, T_.PLANK); S(hx + 5, y, T_.PLANK); }
      for (let x = hx; x <= hx + 5; x++) S(x, hy - 1, T_.PLANK);
      S(hx, hy + 3, T_.DOOR); S(hx + 1, hy + 3, T_.LANTERN); S(hx + 3, hy + 3, T_.CHAIR); S(hx + 4, hy + 3, T_.TABLE);
      S(hx + 2, hy + 3, T_.CHEST); chests[(hx + 2) + "," + (hy + 3)] = [{ id: "pearl_ore", n: 4 }, { id: "reed", n: 5 }, { id: "coin", n: 18 }, { id: "potion_aegis", n: 1 }, { id: "acc_magnet", n: 1 }, { id: "herb_mire", n: 2 }];
      moor.hut = { x: hx, y: hy + 3 };
    }

    /* 11. the Cinderwaste: a volcanic ash field at the far east edge with vents, spires, aether ore and an old slag works */
    const cinder = regions.cinder = { x1: 404, x2: 432, vents: [], forge: null, marker: { x: 420, y: 0 } };
    for (let x = 404; x <= 432; x++) {
      const h = surface[x]; if (h < 6 || h > H_ - 16) continue;
      for (let y = Math.max(2, h - 18); y < h; y++) { const id = G(x, y); if (id === T_.LOG || id === T_.LEAF || id === T_.HERB || id === T_.SHROOM) S(x, y, T_.AIR); }
      const gl = hsh(x, 7, 151) < 0.3 || (x >= 405 && x <= 408) || (x >= 428 && x <= 431);
      if (G(x, h) === T_.GRASS || G(x, h) === T_.DIRT || G(x, h) === T_.SAND) S(x, h, gl ? T_.GLASS_SAND : T_.CINDER_ROCK);
      for (let d = 1; d <= 5; d++) { const id = G(x, h + d); if (id === T_.DIRT || id === T_.GRASS || id === T_.STONE || id === T_.SAND) S(x, h + d, d <= 2 && hsh(x, d, 152) < 0.4 ? T_.ASH : T_.CINDER_ROCK); }
      if ((G(x, h) === T_.CINDER_ROCK || G(x, h) === T_.GLASS_SAND) && hsh(x, 3, 153) < 0.22 && G(x, h - 1) === T_.AIR) { S(x, h - 1, T_.CINDER_SPIRE); if (hsh(x, 4, 154) < 0.45 && G(x, h - 2) === T_.AIR) S(x, h - 2, T_.CINDER_SPIRE); }
    }
    for (const sx2 of [406, 409, 414, 429, 432]) {
      const h = surface[sx2];
      if ((G(sx2, h) === T_.CINDER_ROCK || G(sx2, h) === T_.GLASS_SAND) && G(sx2, h - 1) === T_.AIR) { S(sx2, h - 1, T_.CINDER_SPIRE); if (G(sx2, h - 2) === T_.AIR) S(sx2, h - 2, T_.CINDER_SPIRE); }
    }
    for (const vx of [410, 413, 431]) {
      const h = surface[vx]; if (G(vx, h) === T_.AIR || G(vx, h) === T_.WATER) continue;
      S(vx, h, T_.EMBER_VENT); S(vx - 1, h, T_.CINDER_ROCK); S(vx + 1, h, T_.CINDER_ROCK);
      cinder.vents.push({ x: vx, y: h });
    }
    { const lx = 404, lh = Math.max(surface[404], surface[405], surface[406]); for (let x = lx; x <= lx + 2; x++) { for (let y = lh - 2; y < lh; y++) S(x, y, T_.AIR); S(x, lh, T_.LAVA); S(x, lh + 1, T_.LAVA); S(x, lh + 2, T_.OBSIDIAN); } }
    for (let i = 0; i < 12; i++) vein(T_.AETHER_ORE, 405 + rng() * 26, 78 + rng() * 44, 2 + ((rng() * 3) | 0));
    for (let i = 0; i < 8; i++) vein(T_.PEARL_ORE, 405 + rng() * 26, 70 + rng() * 30, 2 + ((rng() * 2) | 0));
    {
      const fx = 418, fy = surface[420];
      for (let x = fx - 2; x <= fx + 9; x++) { for (let y = fy - 4; y <= fy + 3; y++) S(x, y, T_.AIR); S(x, fy + 4, T_.CINDER_BRICK); S(x, fy + 5, T_.CINDER_BRICK); }
      for (let y = fy; y <= fy + 3; y++) { if (y !== fy + 3) S(fx, y, T_.CINDER_BRICK); S(fx + 8, y, T_.CINDER_BRICK); }
      for (let x = fx; x <= fx + 8; x++) S(x, fy - 1, T_.CINDER_BRICK);
      S(fx, fy + 3, T_.DOOR); S(fx + 1, fy + 3, T_.LANTERN); S(fx + 2, fy + 3, T_.HELLFORGE); S(fx + 4, fy + 3, T_.ANVIL); S(fx + 6, fy + 3, T_.LANTERN); S(fx + 7, fy + 3, T_.CHEST);
      chests[(fx + 7) + "," + (fy + 3)] = [{ id: "cinder_scale", n: 1 }, { id: "cinder_shard", n: 3 }, { id: "herb_cinder", n: 3 }, { id: "coin", n: 30 }, { id: "potion_thorns", n: 1 }, { id: "acc_thorns", n: 1 }];
      cinder.forge = { x: fx, y: fy + 3 };
    }

    /* 9. life crystals, scattered loot chests and deeper dusk veins */
    let crystals = 0;
    for (let i = 0; i < 260 && crystals < 12; i++) {
      const tx = 12 + ((rng() * (W_ - 24)) | 0), ty = 58 + ((rng() * 72) | 0);
      if (tx >= temp.x1 - 1 && tx <= temp.x2 + 1 && ty >= temp.y1 && ty <= temp.y2) continue;
      const f = floorAir(tx, ty); if (!f) continue;
      if (G(f.x, f.y) !== T_.AIR) continue;
      S(f.x, f.y, T_.LIFE_CRYSTAL); crystals++;
    }
    let chestCount = 0;
    for (let i = 0; i < 320 && chestCount < 11; i++) {
      const tx = 12 + ((rng() * (W_ - 24)) | 0), ty = 54 + ((rng() * 76) | 0);
      if (tx >= temp.x1 - 2 && tx <= temp.x2 + 2 && ty >= temp.y1 && ty <= temp.y2) continue;
      if (tx >= 340 && tx <= 366 && ty >= 50 && ty <= 120) continue;
      const f = floorAir(tx, ty); if (!f || G(f.x, f.y) !== T_.AIR) continue;
      if (G(f.x + 1, f.y) === T_.CHEST || G(f.x - 1, f.y) === T_.CHEST) continue;
      const deep = f.y > 104, mid = f.y > 78;
      const loot = [{ id: "coin", n: deep ? 20 + ((rng() * 16) | 0) : mid ? 12 + ((rng() * 12) | 0) : 6 + ((rng() * 8) | 0) }, { id: "torch", n: 4 + ((rng() * 5) | 0) }];
      if (deep) { loot.push({ id: "crystal", n: 2 }, { id: "potion_heal2", n: 1 }, rng() < 0.5 ? { id: "gold", n: 3 } : { id: "dusk_ore", n: 3 }); if (rng() < 0.35) loot.push({ id: "potion_regen", n: 1 }); }
      else if (mid) { loot.push({ id: "salve", n: 1 + ((rng() * 2) | 0) }, rng() < 0.5 ? { id: "iron", n: 3 } : { id: "crystal", n: 1 }, rng() < 0.4 ? { id: "bow_wood", n: 1 } : { id: "arrow", n: 14 }); }
      else { loot.push({ id: "apple", n: 2 }, rng() < 0.5 ? { id: "copper", n: 4 } : { id: "planks", n: 6 }, rng() < 0.4 ? { id: "iron", n: 2 } : { id: "herb", n: 2 }); }
      addChest(f.x, f.y, loot); chestCount++;
    }
    for (let i = 0; i < 16; i++) vein(T_.DUSK_ORE, 276 + rng() * 44, 70 + rng() * 44, 3 + ((rng() * 3) | 0));
  }

  function extendWorld(world, extra) {
    world.chests = extra.chests || {};
    world.regions = extra.regions || {};
    world.hardmode = false;
  }

  /* ---------------------------------------------------------------- hardmode conversion */
  function applyHardmode(world, setT) {
    const rng = HW.mulberry32((world.seed ^ 0x51f15e) >>> 0);
    const W_ = HW.W, H_ = HW.H;
    const G = (x, y) => HW.getTile(world, x, y);
    const surf = world.surface;
    for (let x = 6; x < W_ - 6; x++) {
      const h = surf[x]; if (!h || h < 4) continue;
      const glimmerBand = x >= 134 && x <= 184;
      const blightBand = x >= 264 && x <= 334;
      for (let y = h; y <= h + 6; y++) {
        const id = G(x, y);
        if (glimmerBand && (id === T.GRASS || id === T.DIRT)) { if (y === h || rng() < 0.6) setT(x, y, y === h || id === T.GRASS ? T.GLIMMER_GRASS : (rng() < 0.5 ? T.CRYSTAL_BRICK : T.DIRT)); }
        else if (blightBand && (id === T.GRASS || id === T.DIRT)) setT(x, y, y === h ? T.BLIGHT : T.BLIGHTSTONE);
        else if (id === T.GRASS && (x < 60 || rng() < 0.1)) setT(x, y, T.GLIMMER_GRASS);
      }
    }
    const vein = (ore, cx, cy, n) => {
      cx = Math.floor(cx); cy = Math.floor(cy);
      for (let i = 0; i < n; i++) {
        if (cx > 6 && cx < W_ - 7 && cy > 60 && cy < H_ - 12) {
          if (G(cx, cy) === T.STONE) setT(cx, cy, ore);
          if (G(cx + 1, cy) === T.STONE && rng() < 0.55) setT(cx + 1, cy, ore);
          if (G(cx, cy + 1) === T.STONE && rng() < 0.4) setT(cx, cy + 1, ore);
        }
        const r = rng(); if (r < 0.3) cx++; else if (r < 0.55) cx--; else if (r < 0.8) cy++; else cy--;
      }
    };
    for (let i = 0; i < 78; i++) vein(T.AZURE_ORE, 8 + rng() * (W_ - 16), 76 + rng() * 48, 3 + ((rng() * 4) | 0));
    for (let i = 0; i < 66; i++) vein(T.AMBER_ORE, 8 + rng() * (W_ - 16), 96 + rng() * 42, 3 + ((rng() * 4) | 0));
    for (let i = 0; i < 54; i++) vein(T.LUMEN_ORE, 8 + rng() * (W_ - 16), 110 + rng() * 28, 3 + ((rng() * 3) | 0));
    /* Expansion II: hardmode veins wake under the Mistmoor and the Cinderwaste, and new vents crack the waste */
    for (let i = 0; i < 26; i++) vein(T.AETHER_ORE, 404 + rng() * 28, 78 + rng() * 58, 3 + ((rng() * 3) | 0));
    for (let i = 0; i < 12; i++) vein(T.AETHER_ORE, 8 + rng() * (W_ - 16), 108 + rng() * 28, 2 + ((rng() * 2) | 0));
    for (let i = 0; i < 20; i++) vein(T.PEARL_ORE, 8 + rng() * (W_ - 16), 68 + rng() * 44, 2 + ((rng() * 2) | 0));
    for (let i = 0; i < 6; i++) { const vx = 405 + ((rng() * 26) | 0); if (vx > 6 && vx < W_ - 6) { const hh = surf[vx]; if (hh && G(vx, hh) === T.CINDER_ROCK) setT(vx, hh, T.EMBER_VENT); } }
    world.hardmode = true;
  }

  /* ---------------------------------------------------------------- regions */
  function regionAt(world, wx, wy) {
    const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
    const R = world.regions || {};
    if (ty >= (R.underworld ? R.underworld.top : 138)) return "underworld";
    if (R.temple && tx >= R.temple.x1 && tx <= R.temple.x2 && ty >= R.temple.y1 && ty <= R.temple.y2) return "temple";
    if (R.dungeon && tx >= R.dungeon.x1 && tx <= R.dungeon.x2 && ty >= R.dungeon.top) return "dungeon";
    const sx = HW.clamp(tx, 0, W - 1);
    const surf = world.surface[sx] || 40;
    if (ty < surf - 2) {
      if (R.island && tx >= R.island.x1 && tx <= R.island.x2 && ty >= R.island.y1 && ty <= R.island.y2) return "island";
      /* standing on a tall spire or a placed block above the base terrain still counts as that biome, not sky */
      const below = TILES[HW.getTile(world, tx, ty + 1)];
      if (!(below && below.solid)) return "sky";
    }
    if (ty > surf + 6) { if (R.jungle && tx >= R.jungle.x1 && tx <= R.jungle.x2 && ty >= R.jungle.y1 && ty <= R.jungle.y2) return "jungle"; if (R.blight && tx >= R.blight.x1 && tx <= R.blight.x2) return "blight"; if (R.moor && tx >= R.moor.x1 && tx <= R.moor.x2) return "moor"; if (R.cinder && tx >= R.cinder.x1 && tx <= R.cinder.x2) return "cinderwaste"; return "cave"; }
    if (R.snow && tx <= R.snow.x2) return "snow";
    if (R.desert && tx >= R.desert.x1 && tx <= R.desert.x2) return "desert";
    if (R.blight && tx >= R.blight.x1 && tx <= R.blight.x2) return "blight";
    if (R.moor && tx >= R.moor.x1 && tx <= R.moor.x2) return "moor";
    if (R.cinder && tx >= R.cinder.x1 && tx <= R.cinder.x2) return "cinderwaste";
    if (R.dungeon && tx >= R.dungeon.x && Math.abs(tx - R.dungeon.x) <= 7) return "dungeon";
    if (Math.abs(tx - world.lakeX) < world.lakeR + 4) return "lake";
    return "meadow";
  }
  const REGION_LABEL = { meadow: "Meadow", lake: "Lakeshore", snow: "Frostreach", desert: "Sunscorch Dunes", blight: "The Blight", dungeon: "Old Dungeon", island: "Sky Isle", jungle: "Underground Jungle", temple: "Sunken Temple", underworld: "Underworld", cave: "Caverns", sky: "Sky", moor: "Mistmoor", cinderwaste: "Cinderwaste" };
  function regionLabel(name) { return REGION_LABEL[name] || "Meadow"; }

  /* ---------------------------------------------------------------- house finder for NPCs */
  function findHouseSpot(world, nearTx, taken, range) {
    range = range || 48;
    const G = (x, y) => HW.getTile(world, x, y);
    const solid = (x, y) => { const d = TILES[G(x, y)]; return !!(d && d.solid); };
    let best = null, bd = 1e9;
    for (let tx = Math.max(8, nearTx - range); tx <= Math.min(W - 9, nearTx + range); tx++) {
      for (let ty = 24; ty < Math.min(H - 10, 134); ty++) {
        if (G(tx, ty) !== T.AIR || !solid(tx, ty + 1) || G(tx, ty - 1) !== T.AIR) continue;
        let ceil = false; for (let k = 3; k <= 12; k++) if (solid(tx, ty - k)) { ceil = true; break; }
        if (!ceil) continue;
        // walls a short step either side count too: a small 5-wide house has walls just 1 tile from its middle
        let lft = 99, rgt = 99;
        for (let k = 1; k <= 14; k++) { if (lft === 99 && solid(tx - k, ty - 1)) lft = k; if (rgt === 99 && solid(tx + k, ty - 1)) rgt = k; }
        if (lft === 99 || rgt === 99) continue;
        let door = false, table = false, chair = false, light = false;
        for (let dy = -8; dy <= 3; dy++) for (let dx = -9; dx <= 9; dx++) {
          const id = G(tx + dx, ty + dy);
          if (id === T.DOOR) door = true; else if (id === T.TABLE) table = true; else if (id === T.CHAIR) chair = true;
          else if (id === T.TORCH || id === T.LANTERN || id === T.FURNACE || id === T.HELLFORGE || id === T.LIFE_CRYSTAL) light = true;
        }
        if (!(door && table && chair && light)) continue;
        if (taken) { let clash = false; for (const h of taken) if (h && Math.hypot(h.x - tx, h.y - ty) < 10) { clash = true; break; } if (clash) continue; }
        const d = Math.abs(tx - nearTx);
        if (d < bd) { bd = d; best = { tx: tx, ty: ty, x: tx * TILE + 8, y: (ty + 1) * TILE }; }
      }
    }
    return best;
  }

  window.HContent = {
    postGenerate: postGenerate, extendWorld: extendWorld, applyHardmode: applyHardmode, regionAt: regionAt, regionLabel: regionLabel,
    findHouseSpot: findHouseSpot, guideLine: guideLine, NPCS: NPCS, BOSSES: BOSSES, SETS: SETS, ARMOR: ARMOR
  };
  HW.SETS = SETS; HW.NPCS = NPCS; HW.BOSSES = BOSSES; HW.regionAt = regionAt; HW.regionLabel = regionLabel;
})();
