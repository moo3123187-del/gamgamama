/* Ironwake — campaign data: four episodes, twenty levels, difficulty and story.
   Levels are assembled from a seeded room chain so every mission has keycard doors,
   secret rooms, an exit switch, pickups and placed monsters. */
(function () {
  "use strict";
  var IW = window.IW = window.IW || {};
  var L = IW.Levels = IW.Levels || {};

  function mulberry(seed) {
    var s = seed >>> 0 || 1;
    return function () {
      s += 0x6D2B79F5;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function ri(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }

  /* ------------------------------------------------------------ episodes */
  L.EPISODE_COUNT = 4;
  L.LEVELS_PER_EP = 5;
  L.EPISODES = [
    {
      id: "ep1", name: "EPISODE I", title: "The Black Furnace", theme: "foundry",
      blurb: "The foundry moon has gone dark. Break out of the receiving dock and shut the furnace down.",
      story: [
        "The orbital yard on Crucible Moon went silent at 0312 hours. No distress call. No survivors on the radio. Only heat signatures where the smelting halls should be cold.",
        "You are the last marine left in the receiving dock when the blast doors seal. Something on the other side is wearing the foundry crew like coats.",
        "They came up from the old mine workings. The engineers dug too deep for a new power source, opened something that was never meant to be opened, and called it a black furnace.",
        "Fight through the works. Find the cores. Burn the Forgeheart. And if you find the thing that gave the orders, leave nothing standing."
      ]
    },
    {
      id: "ep2", name: "EPISODE II", title: "Ashen Colony", theme: "colony",
      blurb: "The colony below the foundry is warped and hollow. Cut through the drowned harbour and the bonefoundry.",
      story: [
        "The lift drops you into the colony that fed the foundry. The pumps are still running, but the water is wrong: thick, warm, and lit from below.",
        "The colonists are gone. Their bones have been rebuilt into the pumps and the walls, and the things that walk the halls wear the leftovers.",
        "At the far end of the colony, on the iron bridge, something with horns and rocket racks is waiting. The survivors' logs call it the Warlord.",
        "Kill it. Lower the bridge. Find out what the colony was digging toward."
      ]
    },
    {
      id: "ep3", name: "EPISODE III", title: "The Burning Gate", theme: "hell",
      blurb: "The gate is open and the heat is alive. March through the burning citadel and close it from the inside.",
      story: [
        "The iron bridge leads into a country that has no sky. The floor is crusted lava, the walls are ribs, and the air tastes of copper and ash.",
        "This is where the black furnace was sending everything. Not fuel. Not ore. Soldiers. An army folded through a hole in the world.",
        "At the heart of the citadel sits the Overmind: a brain grown around a machine, directing every corpse in the foundry and every beast on the bridge.",
        "Kill it. Reach the gate switch. And close the burning gate behind you, even if you have to seal yourself in with the dead."
      ]
    },
    {
      id: "ep4", name: "EPISODE IV", title: "The Glass Winter", theme: "cryo",
      blurb: "Below the closed gate a cold signal wakes. Descend into the glass vault and break the mind that dreamed the furnace.",
      story: [
        "The burning gate is shut, but the cold has been waiting. Under the closed gate a vault older than the foundry hums with a signal that is not heat and not life.",
        "The lift drops past frozen coolant lakes into the Glass Winter: a buried archive of blue ice and broken machines, where the first engineers found the thing they called the black furnace.",
        "The dead here do not burn. They are glass and rime and frost, and they keep the vault's last orders: guard the engine, wake the Glazier, protect the Architect.",
        "Break the Glazier at the white cenote. Then reach the heart of the engine and end the mind that dreamed the gate. This time, close the door behind you and leave the cold to its sleep."
      ]
    }
  ];

  /* ------------------------------------------------------------ difficulty */
  L.DIFFICULTY = [
    { id: 0, name: "RECRUIT", tag: "I JUST WANT TO SEE THE ENDING", dmgTake: 0.5, dmgDeal: 1.0, hpMul: 0.8, speedMul: 0.85, ammoMul: 2.0, wakeMul: 0.8 },
    { id: 1, name: "SOLDIER", tag: "THE INTENDED FIGHT", dmgTake: 1.0, dmgDeal: 1.0, hpMul: 1.0, speedMul: 1.0, ammoMul: 1.0, wakeMul: 1.0 },
    { id: 2, name: "VETERAN", tag: "THEY HIT HARDER NOW", dmgTake: 1.25, dmgDeal: 1.0, hpMul: 1.15, speedMul: 1.06, ammoMul: 1.0, wakeMul: 1.15 },
    { id: 3, name: "SLAYER", tag: "FAST, MEAN AND THIRSTY", dmgTake: 1.5, dmgDeal: 1.0, hpMul: 1.3, speedMul: 1.14, ammoMul: 1.0, wakeMul: 1.3 },
    { id: 4, name: "NIGHT TERROR", tag: "NO MERCY. NONE AT ALL. THE DEAD GET BACK UP.", dmgTake: 1.85, dmgDeal: 1.0, hpMul: 1.45, speedMul: 1.28, ammoMul: 2.0, wakeMul: 1.5, respawn: true }
  ];

  /* ------------------------------------------------------------ story text */
  L.ENDING_TITLE = "The engine sleeps";
  L.ENDING_TEXT = [
    "The Architect comes apart like a frozen lake and the glass winter lets out one long, cracking breath. Every frozen soldier in the vault drops where it stands.",
    "Above you the burning gate is still shut. Below you the engine that dreamed it slows, ticks, and goes still. The signal that called the dead up through the foundry is finally quiet.",
    "You ride the lift back through the cold forge and the glass archive. On Crucible Moon the smelters are cooling. In the colony the bone pumps have stopped. Nothing follows you up.",
    "You walk out into the pale morning with a frostbitten rifle and nothing behind you that still moves. The Starlift Command log will call it a containment action.",
    "You call it finishing the job."
  ];

  L.EPISODE_OUTRO = [
    "EPISODE I CLEARED — The Forgeheart cools to scrap. The lift rattles down into the ashen colony, and whatever waited below has heard you coming.",
    "EPISODE II CLEARED — The Warlord topples off the iron bridge. The road into the burning country stands open, and the heat on the other side is alive.",
    "EPISODE III CLEARED — The Overmind bursts and the burning gate folds shut behind you. Then, far below the gate, a cold bell begins to ring.",
    "EPISODE IV CLEARED — The Architect shatters and the glass winter goes dark. The engine sleeps."
  ];
  L.CREDITS = [
    "IRONWAKE — an original retro first-person shooter.",
    "Design, code, levels, monsters, weapons and textures: made in code for this site.",
    "Music and sound effects: synthesized live in your browser with Web Audio. No audio files.",
    "Starring: the last marine on Crucible Moon, thirteen weapons and a foundry full of bad ideas.",
    "Four episodes, twenty sectors and four secret sectors. Every sector is generated from the seeds in this file.",
    "No sprites, sounds or maps from any other game were used.",
    "Thank you for closing the gate."
  ];

  /* ------------------------------------------------------------ palettes */
  function P(base, over) {
    var o = {}, k;
    for (k in base) if (Object.prototype.hasOwnProperty.call(base, k)) o[k] = base[k];
    for (k in over) if (Object.prototype.hasOwnProperty.call(over, k)) o[k] = over[k];
    return o;
  }
  var FOUNDRY = {
    wall: "wallFoundry", floorA: "floorFoundry", floorB: "floorFoundry", hazard: "hazard",
    trim: "trim", ceiling: "ceiling", accentA: 0xff8a3a, accentB: 0x68e6ff,
    bg: 0x1a0c08, fog: 0x1a0c08, fogNear: 8, fogFar: 54,
    hemiSky: 0xffc090, hemiGround: 0x3a1c12, hemiInt: 0.6,
    dir: 0xffd8b8, dirInt: 0.7, dirPos: [-0.45, 1, 0.32], ambient: 0x5a3424, ambientInt: 0.34,
    light: 0xffc78e
  };
  var FOUNDRY_DEEP = P(FOUNDRY, { bg: 0x120908, fog: 0x120908, fogNear: 8, fogFar: 50, hemiInt: 0.52, dirInt: 0.62, ambientInt: 0.3, accentA: 0xff7a2a });
  var FOUNDRY_RED = P(FOUNDRY, { bg: 0x160a07, fog: 0x160a07, fogNear: 10, fogFar: 62, hemiSky: 0xffb080, ambient: 0x5c2a1c, accentA: 0xffa63e });
  var OSSUARY = {
    wall: "wallOssuary", floorA: "floorOssuary", floorB: "floorOssuary", hazard: "hazard",
    trim: "trim", ceiling: "ceiling", accentA: 0x63e6b0, accentB: 0x7fe9ff,
    bg: 0x071515, fog: 0x071515, fogNear: 8, fogFar: 52,
    hemiSky: 0x9fe4d4, hemiGround: 0x122a2b, hemiInt: 0.56,
    dir: 0xc2e2dc, dirInt: 0.6, dirPos: [0.38, 1, 0.25], ambient: 0x1e4444, ambientInt: 0.34,
    light: 0x9adfd0
  };
  var OSSUARY_TOXIC = P(OSSUARY, { hazard: "toxic", bg: 0x0e1408, fog: 0x0e1408, accentA: 0xa8e65a, hemiSky: 0xcde0a0, ambient: 0x2c3a18, light: 0xb6e070 });
  var REACTOR = {
    wall: "wallReactor", floorA: "floorReactor", floorB: "floorReactor", hazard: "hazard",
    trim: "trim", ceiling: "ceiling", accentA: 0xffa63e, accentB: 0x74eaff,
    bg: 0x0d0707, fog: 0x0d0707, fogNear: 9, fogFar: 56,
    hemiSky: 0xffc090, hemiGround: 0x2a1414, hemiInt: 0.64,
    dir: 0xffe0c6, dirInt: 0.74, dirPos: [-0.3, 1, 0.4], ambient: 0x5c352a, ambientInt: 0.36,
    light: 0xffb46a
  };
  var COLONY = P(OSSUARY, { bg: 0x0b1014, fog: 0x0b1014, fogFar: 58, hemiSky: 0xa9d8d0, ambient: 0x1c3a3a, accentA: 0x8fe6a8, light: 0x8ad8c0 });
  var COLONY_FOUNDRY = P(FOUNDRY, { wall: "wallReactor", floorA: "floorReactor", floorB: "floorReactor", hazard: "toxic", bg: 0x0a120f, fog: 0x0a120f, hemiSky: 0xb2d8b8, hemiGround: 0x16261e, ambient: 0x243a2c, accentA: 0x9fe66a, light: 0xa8e080 });
  var BLIGHT = P(REACTOR, { hazard: "toxic", bg: 0x0a120c, fog: 0x0a120c, hemiSky: 0xc2d8a0, hemiGround: 0x1c2a1e, ambient: 0x2c3c2a, accentA: 0xb4e65a, accentB: 0xffd166, light: 0xb0e06a });
  var BLIGHT_RED = P(REACTOR, { hazard: "toxic", bg: 0x140a09, fog: 0x140a09, hemiSky: 0xffb890, ambient: 0x4a2c22, accentA: 0xff8a4a, accentB: 0xb4e65a, light: 0xffa860 });
  var HELL_1 = P(REACTOR, { hazard: "lava", bg: 0x160606, fog: 0x1c0705, fogNear: 9, fogFar: 58, hemiSky: 0xff9a70, hemiGround: 0x2c0c0c, hemiInt: 0.72, dir: 0xffc8a8, dirInt: 0.8, ambient: 0x6a2a20, ambientInt: 0.42, accentA: 0xff5a2a, accentB: 0xffc266, light: 0xff8040 });
  var HELL_2 = P(HELL_1, { wall: "wallOssuary", floorA: "floorReactor", floorB: "floorReactor", bg: 0x1a0805, fog: 0x220906, fogFar: 62, accentA: 0xff6a2a, light: 0xff8a48 });
  var HELL_3 = P(REACTOR, { hazard: "lava", bg: 0x1c0605, fog: 0x260805, fogNear: 9, fogFar: 56, hemiSky: 0xffa070, hemiGround: 0x300a0a, hemiInt: 0.74, dir: 0xffd0b0, dirInt: 0.82, ambient: 0x742c20, ambientInt: 0.44, accentA: 0xff4a22, accentB: 0xffd27a, light: 0xff7438 });
  var CRYO = {
    wall: "wallCryo", floorA: "floorCryo", floorB: "floorCryo", hazard: "frost",
    trim: "trim", ceiling: "ceiling", accentA: 0x8fe6ff, accentB: 0xbfefff,
    bg: 0x07131e, fog: 0x07131e, fogNear: 9, fogFar: 58,
    hemiSky: 0xc2e8ff, hemiGround: 0x16283a, hemiInt: 0.66,
    dir: 0xe2f4ff, dirInt: 0.74, dirPos: [0.35, 1, 0.3], ambient: 0x2c4c64, ambientInt: 0.36,
    light: 0x9fe2ff
  };
  var CRYO_1 = P(CRYO, { bg: 0x061019, fog: 0x061019, near: 10, accentA: 0x8fe6ff });
  var CRYO_2 = P(CRYO, { wall: "wallReactor", bg: 0x0a1622, fog: 0x0a1622, hemiSky: 0xb6e2ff, ambient: 0x34506a, accentA: 0xaeeaff, light: 0xa8e6ff });
  var CRYO_3 = P(CRYO, { bg: 0x0c1a26, fog: 0x0c1a26, fogNear: 9, fogFar: 54, hemiSky: 0xd6f0ff, hemiGround: 0x1e3246, hemiInt: 0.72, dir: 0xf0faff, dirInt: 0.8, ambient: 0x3a5c78, ambientInt: 0.42, accentA: 0x6fdcff, accentB: 0xffffff, light: 0xc2eeff });
  var CRYO_VAULT = P(CRYO, { bg: 0x050d16, fog: 0x050d16, fogNear: 9, fogFar: 58, hemiSky: 0xa8d8ff, ambient: 0x223e58, accentA: 0x6fdcff, light: 0x8ad8ff });

  /* ------------------------------------------------------------ tables */
  var LEVELS = [
    { name: "Slagworks", objective: "Break out of the receiving dock, find the blue key and use the outflow switch.", pal: FOUNDRY, keys: [], pool: ["rifleman", "rifleman", "imp", "trooper"] },
    { name: "Cold Drains", objective: "Push through the coolant drains and use the switch in the pump control room.", pal: FOUNDRY_DEEP, keys: ["blue"], pool: ["rifleman", "trooper", "imp", "demon", "rifleman", "imp"] },
    { name: "Bonefoundry Wing", objective: "Cross the bonefoundry wing, grab the blue key and reach the chapel switch.", pal: OSSUARY, keys: ["blue"], pool: ["trooper", "imp", "demon", "spectre", "skull", "gazer"] },
    { name: "The Undercroft", objective: "Cut through the undercroft vaults and find the lift switch.", pal: FOUNDRY_RED, keys: ["blue", "yellow"], pool: ["imp", "demon", "spectre", "skull", "gazer", "brood", "rifleman"] },
    { name: "Core Crucible", objective: "Destroy The Forgeheart. Its death unlocks the core switch.", pal: REACTOR, keys: ["blue", "yellow"], pool: ["imp", "demon", "skull", "gazer", "knight"], boss: "boss" },
    { name: "Dead Harbour", objective: "Cross the drowned harbour, find the blue key and open the colony gate.", pal: COLONY, keys: ["blue"], pool: ["imp", "demon", "trooper", "skull", "spectre", "gazer"] },
    { name: "The Bonefoundry", objective: "Push through the bonefoundry and use the switch beyond the yellow door.", pal: COLONY_FOUNDRY, keys: ["blue", "yellow"], pool: ["imp", "demon", "spectre", "gazer", "rifleman", "brood", "skull"] },
    { name: "Fleshwarped Halls", objective: "Clear the fleshwarped halls and reach the quarantine switch.", pal: OSSUARY_TOXIC, keys: ["blue", "yellow"], pool: ["imp", "demon", "spectre", "knight", "brood", "gunner", "skull"] },
    { name: "The Blight Silos", objective: "Cross the blight silos and take the red key to the bridge switch.", pal: BLIGHT, keys: ["blue", "yellow", "red"], pool: ["imp", "demon", "spectre", "knight", "gunner", "mortar", "gazer", "brood"] },
    { name: "The Iron Bridge", objective: "Kill The Warlord. The bridge switch unlocks when it falls.", pal: BLIGHT_RED, keys: ["blue", "yellow", "red"], pool: ["knight", "demon", "imp", "spectre", "gunner"], boss: "warlord" },
    { name: "Cinder Shore", objective: "Land on the cinder shore and fight to the gatehouse switch.", pal: HELL_1, keys: ["blue", "yellow"], pool: ["demon", "imp", "skull", "gazer", "mortar", "trooper"] },
    { name: "Halls of Ash", objective: "Cut through the halls of ash and take the red key to the inner gate.", pal: HELL_2, keys: ["blue", "yellow", "red"], pool: ["demon", "spectre", "gazer", "brood", "knight", "mortar"] },
    { name: "The Bone Throne", objective: "Break the bone throne and reach the inner gate switch.", pal: HELL_3, keys: ["blue", "yellow", "red"], pool: ["skull", "gazer", "knight", "gunner", "mortar", "spectre", "demon"] },
    { name: "Infernal Foundry", objective: "Cross the infernal foundry and use the switch at the heart of the gate.", pal: HELL_2, keys: ["blue", "yellow", "red"], pool: ["knight", "gunner", "mortar", "brood", "spectre", "demon", "imp"] },
    { name: "Heart of the Gate", objective: "Destroy The Overmind. The gate switch unlocks when it falls.", pal: HELL_3, keys: ["blue", "yellow", "red"], pool: ["knight", "gunner", "mortar", "spectre", "brood"], boss: "overmind" },
    { name: "Frostgate Landing", objective: "Climb out of the frozen dock, take the blue key and use the lift switch.", pal: CRYO_1, keys: ["blue"], pool: ["ghoul", "ghoul", "shard", "acolyte", "shard", "hailgun"] },
    { name: "The Glass Archive", objective: "Push through the glass archive, take the blue and yellow keys and reach the reading-room switch.", pal: CRYO_2, keys: ["blue", "yellow"], pool: ["ghoul", "shard", "acolyte", "wisp", "hailgun", "ghoul", "shard"] },
    { name: "The Cold Forge", objective: "Break the cold forge, take the red key to the vault door and use the inner switch.", pal: CRYO_3, keys: ["blue", "yellow", "red"], pool: ["acolyte", "ghoul", "shard", "wisp", "sentinel", "hailgun", "ghoul"] },
    { name: "White Cenote", objective: "Cross the white cenote and destroy The Glazier. Its fall unlocks the last switch.", pal: CRYO_1, keys: ["blue", "yellow", "red"], pool: ["shard", "ghoul", "acolyte", "wisp", "hailgun", "sentinel"], boss: "glazier" },
    { name: "Heart of the Engine", objective: "Destroy The Architect. The vault switch unlocks when it falls.", pal: CRYO_3, keys: ["blue", "yellow", "red"], pool: ["shard", "ghoul", "acolyte", "wisp", "sentinel", "hailgun", "ghoul"], boss: "architect" }
  ];
  /* Secret sectors (E1M9..E4M9). Reached through a hidden gate behind a secret wall in E#M3. */
  LEVELS[20] = { name: "The Black Vault", objective: "Secret sector: break the vault, take the blue and yellow keys and use the hidden exit gate.", pal: FOUNDRY_DEEP, keys: ["blue", "yellow"], pool: ["rifleman", "trooper", "imp", "demon", "spectre", "gazer", "gunner", "knight"], secret: true };
  LEVELS[21] = { name: "The Drowned Nursery", objective: "Secret sector: purge the drowned nursery and use the hidden exit gate.", pal: OSSUARY_TOXIC, keys: ["blue", "yellow"], pool: ["imp", "demon", "spectre", "skull", "gazer", "gunner", "mortar", "knight"], secret: true };
  LEVELS[22] = { name: "Cinder Cloister", objective: "Secret sector: break the cinder cloister and use the hidden exit gate.", pal: HELL_2, keys: ["blue", "yellow", "red"], pool: ["demon", "spectre", "knight", "gunner", "mortar", "gazer", "brood", "skull"], secret: true };
  LEVELS[23] = { name: "The Silent Greenhouse", objective: "Secret sector: thaw the silent greenhouse and use the hidden exit gate.", pal: CRYO_VAULT, keys: ["blue", "yellow", "red"], pool: ["acolyte", "shard", "ghoul", "wisp", "hailgun", "sentinel", "knight", "gazer"], secret: true };
  var THEMES = ["foundry", "foundry", "ossuary", "foundry", "reactor", "colony", "colony", "ossuary", "colony", "colony", "hell", "hell", "hell", "hell", "hell", "cryo", "cryo", "cryo", "cryo", "cryo", "foundry", "ossuary", "hell", "cryo"];
  var ROSTERS = [
    ["rifleman", "rifleman", "imp", "trooper", "rifleman"],
    ["rifleman", "trooper", "imp", "demon", "rifleman", "imp"],
    ["trooper", "imp", "demon", "spectre", "skull", "gazer"],
    ["imp", "demon", "spectre", "skull", "gazer", "brood", "trooper", "rifleman"],
    ["imp", "demon", "skull", "gazer", "knight"],
    ["imp", "demon", "trooper", "skull", "spectre", "gazer"],
    ["imp", "demon", "spectre", "gazer", "rifleman", "brood", "skull"],
    ["imp", "demon", "spectre", "knight", "brood", "gunner", "skull"],
    ["imp", "demon", "spectre", "knight", "gunner", "mortar", "gazer", "brood"],
    ["knight", "demon", "imp", "spectre", "gunner"],
    ["demon", "imp", "skull", "gazer", "mortar", "trooper"],
    ["demon", "spectre", "gazer", "brood", "knight", "mortar"],
    ["skull", "gazer", "knight", "gunner", "mortar", "spectre", "demon"],
    ["knight", "gunner", "mortar", "brood", "spectre", "demon", "imp"],
    ["knight", "gunner", "mortar", "spectre", "brood"],
    ["ghoul", "ghoul", "shard", "acolyte", "shard", "hailgun"],
    ["ghoul", "shard", "acolyte", "wisp", "hailgun", "ghoul", "shard"],
    ["acolyte", "ghoul", "shard", "wisp", "sentinel", "hailgun", "ghoul"],
    ["shard", "ghoul", "acolyte", "wisp", "hailgun", "sentinel", "ghoul"],
    ["shard", "ghoul", "acolyte", "wisp", "sentinel", "hailgun"],
    ["rifleman", "trooper", "imp", "demon", "spectre", "gunner", "gazer"],
    ["imp", "demon", "spectre", "skull", "gazer", "knight", "mortar", "gunner"],
    ["demon", "spectre", "knight", "gunner", "mortar", "gazer", "brood", "skull"],
    ["acolyte", "shard", "ghoul", "wisp", "hailgun", "sentinel", "knight", "gazer"]
  ];

  /* Campaign structure: 20 regular sectors plus four secret sectors. */
  L.REGULAR_COUNT = 20;
  L.SECRET_START = 20;
  L.SECRET_OF = { 2: 20, 7: 21, 12: 22, 17: 23 };
  L.secretForEpisode = function (ep) { return L.SECRET_START + ep; };
  L.nextAfter = function (g) { if (g >= L.SECRET_START) return (g - L.SECRET_START) * 5 + 3; if (g >= L.REGULAR_COUNT - 1) return null; return g + 1; };
  L.arsenalIndex = function (g) { return g >= L.SECRET_START ? 99 : g; };

  /* Weapons found in the first eleven levels; everything after that starts with the full arsenal. */
  var WEAPON_FINDS = ["breacher", "vulcan", "hammer", "ion", "twin", "ripper", "sunfire", "rail", "rime", "thumper", "arc"];
  L.WEAPON_FINDS = WEAPON_FINDS;
  L.weaponAtLevel = function (g) { return g >= 1 && g <= WEAPON_FINDS.length ? WEAPON_FINDS[g - 1] : null; };
  L.baselineWeapons = function (g) {
    var out = ["gauntlet", "rivet"], i;
    for (i = 0; i < WEAPON_FINDS.length; i++) if (i + 1 < g) out.push(WEAPON_FINDS[i]);
    return out;
  };
  L.bossName = function (type) { return type === "warlord" ? "THE WARLORD" : type === "overmind" ? "THE OVERMIND" : type === "glazier" ? "THE GLAZIER" : type === "architect" ? "THE ARCHITECT" : "THE FORGEHEART"; };
  L.bossTip = function (type) {
    if (type === "warlord") return "It fires rocket salvos and stomps shockwaves. Jump the ring, keep moving and hit it hard when it reloads.";
    if (type === "overmind") return "It spits plasma fans, summons skulls and guards with shields. Break the fodder, stay off the shockwaves and unload everything.";
    if (type === "glazier") return "It lobs frost fans and calls shardlings. Jump the cold ring, hit the exposed core and keep moving.";
    if (type === "architect") return "It teleports frost fans around the hall and wakes the frozen dead. Break its summons, dodge the rings and unload into the core.";
    return "Wait for the ground slam, jump the shockwave, then empty your guns into the exposed core.";
  };

  /* ------------------------------------------------------------ level builder */
  function makeDef(g) {
    var secretLv = g >= L.SECRET_START;
    var ep = secretLv ? g - L.SECRET_START : Math.floor(g / 5), li = secretLv ? 9 : g % 5;
    var effG = secretLv ? 99 : g;   /* arsenal tier for secret sectors: everything unlocked */
    var T = LEVELS[g], r = mulberry(9173 + ep * 1013 + li * 7919);
    var cols = 39, rows = 30;
    var grid = new Uint8Array(cols * rows);
    var mw = Math.floor(cols / 3), mh = Math.floor(rows / 3);
    var seq = [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1], [0, 1], [0, 2], [1, 2], [2, 2]];
    var rooms = [], paths = [], i, c, rr;
    function inB(cc, r2) { return cc >= 1 && r2 >= 1 && cc < cols - 1 && r2 < rows - 1; }
    function idx(cc, r2) { return r2 * cols + cc; }

    for (i = 0; i < seq.length; i++) {
      var mx = seq[i][0], my = seq[i][1];
      var bx = mx * mw, by = my * mh;
      var bossRoom = (i === 8 && T.boss);
      var w = bossRoom ? 9 : ri(r, 5, 8);
      var h = bossRoom ? 7 : ri(r, 4, 6);
      if (w > mw - 3) w = mw - 3; if (h > mh - 3) h = mh - 3;
      var jx = ri(r, 1, Math.max(1, mw - w - 2)), jy = ri(r, 1, Math.max(1, mh - h - 2));
      var x0 = bx + jx, z0 = by + jy, x1 = x0 + w - 1, z1 = z0 + h - 1;
      if (x1 > cols - 3) { x1 = cols - 3; x0 = x1 - w + 1; }
      if (z1 > rows - 3) { z1 = rows - 3; z0 = z1 - h + 1; }
      rooms.push({ x0: x0, z0: z0, x1: x1, z1: z1 });
    }
    function roomAt(cc, r2) {
      for (var q = 0; q < rooms.length; q++) { var m = rooms[q]; if (cc >= m.x0 && cc <= m.x1 && r2 >= m.z0 && r2 <= m.z1) return q; }
      return -1;
    }
    rooms.forEach(function (rm, q) {
      var tag = q % 2 ? 2 : 1;
      for (var zz = rm.z0; zz <= rm.z1; zz++) for (var xx = rm.x0; xx <= rm.x1; xx++) grid[idx(xx, zz)] = tag;
    });
    // corridors: horizontal then vertical from room centre to room centre
    for (i = 0; i < rooms.length - 1; i++) {
      var A = rooms[i], B = rooms[i + 1];
      var ax = Math.floor((A.x0 + A.x1) / 2), az = Math.floor((A.z0 + A.z1) / 2);
      var bx2 = Math.floor((B.x0 + B.x1) / 2), bz2 = Math.floor((B.z0 + B.z1) / 2);
      var cells = [];
      function carve(cc, r2) {
        if (!inB(cc, r2)) return;
        var k = idx(cc, r2);
        if (!grid[k]) grid[k] = 2;
        cells.push([cc, r2]);
      }
      var st = ax < bx2 ? 1 : -1;
      for (c = ax; c !== bx2 + st; c += st) carve(c, az);
      st = az < bz2 ? 1 : -1;
      for (rr = az; rr !== bz2 + st; rr += st) carve(bx2, rr);
      paths.push(cells);
    }
    function cellTag(cc, r2) { return (cc >= 0 && r2 >= 0 && cc < cols && r2 < rows) ? grid[idx(cc, r2)] : 0; }

    /* ---------- keycard doors ---------- */
    var doors = [], doorCell = {};
    var nConn = paths.length;
    for (i = 0; i < T.keys.length; i++) {
      var ci = Math.floor((i + 1) * nConn / (T.keys.length + 1));
      var path = paths[ci], pick = -1, bestDn = 1e9;
      for (var q = 0; q < path.length; q++) {
        var pc = path[q][0], pr = path[q][1];
        if (roomAt(pc, pr) >= 0) continue;
        var horiz = cellTag(pc - 1, pr) && cellTag(pc + 1, pr) && !cellTag(pc, pr - 1) && !cellTag(pc, pr + 1);
        var vert = cellTag(pc, pr - 1) && cellTag(pc, pr + 1) && !cellTag(pc - 1, pr) && !cellTag(pc + 1, pr);
        if (!horiz && !vert) continue;
        var dn = Math.abs(q - path.length / 2);
        if (dn < bestDn) { bestDn = dn; pick = q; }
      }
      if (pick >= 0) {
        var dc = path[pick][0], dr = path[pick][1];
        if (!doorCell[dc + "," + dr]) {
          doorCell[dc + "," + dr] = 1;
          doors.push({ c: dc, r: dr, key: T.keys[i], top: T.keys[i] });
          rooms[ci].key = T.keys[i];
          rooms[ci].keyConn = ci;
        }
      }
    }
    // which room holds each key: the room before the locked connection (ci - 1)
    var keyDrops = [];
    var lockedCount = doors.length;
    for (i = 0; i < lockedCount; i++) {
      var ciKey = Math.floor((i + 1) * nConn / (lockedCount + 1));
      var kr = Math.max(1, ciKey - 1);
      keyDrops.push({ key: doors[i].key, room: kr });
    }

    /* ---------- exit switch ---------- */
    var exRoom = rooms[rooms.length - 1];
    var exC = Math.floor((exRoom.x0 + exRoom.x1) / 2), exR = T.boss ? exRoom.z0 : Math.floor((exRoom.z0 + exRoom.z1) / 2);
    var boss = T.boss ? { type: T.boss, c: Math.floor((exRoom.x0 + exRoom.x1) / 2), r: Math.floor((exRoom.z0 + exRoom.z1) / 2) } : null;

    /* ---------- secrets ---------- */
    var used = {};
    function markCell(cc, r2) { used[cc + "," + r2] = 1; }
    function isUsed(cc, r2) { return !!used[cc + "," + r2]; }
    for (i = 0; i < doors.length; i++) markCell(doors[i].c, doors[i].r);
    markCell(exC, exR);
    if (boss) markCell(boss.c, boss.r);
    var startC = rooms[0].x0 + 1, startR = Math.floor((rooms[0].z0 + rooms[0].z1) / 2);
    markCell(startC, startR); markCell(startC + 1, startR); markCell(startC, startR + 1); markCell(startC, startR - 1);

    var secretRooms = [];
    var wantSecrets = 1 + (g >= 3 ? 1 : 0) + (ep >= 1 ? 1 : 0) + (ep >= 3 ? 1 : 0);
    function trySecret(roomIdx) {
      var rm = rooms[roomIdx];
      var sides = [0, 1, 2, 3];
      for (var s = 3; s > 0; s--) { var j = ri(r, 0, s), tmp = sides[s]; sides[s] = sides[j]; sides[j] = tmp; }
      for (var si = 0; si < sides.length; si++) {
        var side = sides[si], dcc, drr, alc = [], center;
        if (side === 0 || side === 1) {
          dcc = ri(r, rm.x0 + 1, rm.x1 - 1);
          if (side === 0) { drr = rm.z0 - 1; alc = [[dcc - 1, drr - 1], [dcc, drr - 1], [dcc - 1, drr - 2], [dcc, drr - 2]]; center = [dcc, drr - 2]; }
          else { drr = rm.z1 + 1; alc = [[dcc - 1, drr + 1], [dcc, drr + 1], [dcc - 1, drr + 2], [dcc, drr + 2]]; center = [dcc, drr + 2]; }
        } else {
          drr = ri(r, rm.z0 + 1, rm.z1 - 1);
          if (side === 2) { dcc = rm.x0 - 1; alc = [[dcc - 1, drr - 1], [dcc - 1, drr], [dcc - 2, drr - 1], [dcc - 2, drr]]; center = [dcc - 2, drr]; }
          else { dcc = rm.x1 + 1; alc = [[dcc + 1, drr - 1], [dcc + 1, drr], [dcc + 2, drr - 1], [dcc + 2, drr]]; center = [dcc + 2, drr]; }
        }
        var ok = inB(dcc, drr), q2;
        // the two sides next to the secret door must be solid wall so the panel seals the opening
        if (side === 0 || side === 1) { if (cellTag(dcc - 1, drr) || cellTag(dcc + 1, drr)) ok = false; }
        else { if (cellTag(dcc, drr - 1) || cellTag(dcc, drr + 1)) ok = false; }
        var acells = alc.concat([[dcc, drr]]);
        for (q2 = 0; q2 < acells.length && ok; q2++) if (!inB(acells[q2][0], acells[q2][1]) || cellTag(acells[q2][0], acells[q2][1])) ok = false;
        // alcove must not touch any open cell except through the door
        var set = {}; for (q2 = 0; q2 < acells.length; q2++) set[acells[q2][0] + "," + acells[q2][1]] = 1;
        for (q2 = 0; q2 < alc.length && ok; q2++) {
          var nc = [[alc[q2][0] + 1, alc[q2][1]], [alc[q2][0] - 1, alc[q2][1]], [alc[q2][0], alc[q2][1] + 1], [alc[q2][0], alc[q2][1] - 1]];
          for (var n2 = 0; n2 < 4; n2++) {
            var nn = nc[n2], key2 = nn[0] + "," + nn[1];
            if (set[key2]) continue;
            if (cellTag(nn[0], nn[1])) ok = false;
          }
        }
        if (!ok) continue;
        for (q2 = 0; q2 < alc.length; q2++) grid[idx(alc[q2][0], alc[q2][1])] = 1;
        grid[idx(dcc, drr)] = 2;
        var door = { c: dcc, r: drr, key: "secret", secret: true };
        doors.push(door); markCell(dcc, drr);
        secretRooms.push({ room: roomIdx, centerC: center[0], centerR: center[1], doorC: dcc, doorR: drr, cells: alc });
        return true;
      }
      return false;
    }
    var order = [2, 3, 4, 5, 6, 7, 1, 8];
    for (i = 0; i < order.length && secretRooms.length < wantSecrets; i++) trySecret(order[(i + g) % order.length]);
    /* Hidden gate to the secret sector: sits in the deepest secret room of E#M3. */
    var secretExit = null;
    if (!secretLv && L.SECRET_OF[g] != null && secretRooms.length) {
      var sxr = secretRooms[secretRooms.length - 1];
      sxr.isExit = true; secretExit = { c: sxr.centerC, r: sxr.centerR };
      markCell(sxr.centerC, sxr.centerR);
    }

    /* ---------- pickups ---------- */
    var pickups = [], occupied = {};
    function occKey(cc, r2) { return cc + "," + r2; }
    function freeCell(room, margin) {
      var m = margin == null ? 1 : margin;
      for (var tries = 0; tries < 40; tries++) {
        var cc = ri(r, room.x0 + m, Math.max(room.x0 + m, room.x1 - m));
        var rr2 = ri(r, room.z0 + m, Math.max(room.z0 + m, room.z1 - m));
        if (cellTag(cc, rr2) !== 1 && cellTag(cc, rr2) !== 2) continue;
        if (isUsed(cc, rr2) || occupied[occKey(cc, rr2)]) continue;
        if (doorCell[cc + "," + rr2]) continue;
        return { c: cc, r: rr2 };
      }
      return null;
    }
    function addPickup(type, cell, extra) {
      if (!cell) return null;
      var o = { type: type, c: cell.c, r: cell.r };
      if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) o[k] = extra[k];
      pickups.push(o); occupied[occKey(cell.c, cell.r)] = 1; return o;
    }
    var avail = L.baselineWeapons(effG).concat(L.weaponAtLevel(effG) ? [L.weaponAtLevel(effG)] : []);
    function hasW(id) { return avail.indexOf(id) >= 0; }

    // weapon pickup in the second room
    var wl = L.weaponAtLevel(effG);
    if (wl) addPickup("weapon", freeCell(rooms[1], 1), { weapon: wl });

    // keycards
    for (i = 0; i < keyDrops.length; i++) {
      var kd = keyDrops[i], kcell = freeCell(rooms[kd.room], 1);
      if (!kcell) kcell = freeCell(rooms[Math.max(0, kd.room - 1)], 1);
      addPickup("key_" + kd.key, kcell, { key: kd.key });
    }

    // health and armor
    var healthSpots = [1, 2, 4, 6, 7], hIdx;
    var hTypes = ["medkit", "stim", "medkit", "stim", "medkit", "medkit", "stim"];
    for (i = 0; i < healthSpots.length; i++) addPickup(hTypes[(i + g) % hTypes.length], freeCell(rooms[healthSpots[i]], 1));
    addPickup("armor", freeCell(rooms[3], 1));
    if (effG >= 4) addPickup("megaarmor", freeCell(rooms[6], 1));
    /* small bonus orbs and the new special items */
    for (i = 0; i < 4; i++) addPickup(i % 2 ? "armorbonus" : "healthbonus", freeCell(rooms[[1, 3, 5, 7][i]], 1));
    if (g === 2 || g === 7 || g === 12 || g === 17 || secretLv) addPickup("map", freeCell(rooms[5], 1));
    if (g === 1 || g === 6 || g === 11 || g === 16 || secretLv) addPickup("backpack", freeCell(rooms[4], 1));
    if (g % 3 === 0 || secretLv) addPickup("soulorb", freeCell(rooms[2], 1));

    // ammo
    if (hasW("rivet") || hasW("vulcan")) {
      addPickup("bullets", freeCell(rooms[2], 1)); addPickup("bullets", freeCell(rooms[5], 1));
      addPickup("bullets", freeCell(rooms[7], 1));
    }
    if (hasW("breacher") || hasW("twin")) {
      addPickup("shells", freeCell(rooms[1], 1)); addPickup("shells", freeCell(rooms[4], 1));
      addPickup("shells", freeCell(rooms[7], 1));
    }
    if (hasW("hammer") || hasW("thumper")) { addPickup("rockets", freeCell(rooms[3], 1)); addPickup("rockets", freeCell(rooms[6], 1)); }
    if (hasW("ion") || hasW("sunfire") || hasW("rail") || hasW("arc")) { addPickup("cells", freeCell(rooms[4], 1)); addPickup("cells", freeCell(rooms[6], 1)); addPickup("cells", freeCell(rooms[7], 1)); }
    if (hasW("rime")) { addPickup("fuel", freeCell(rooms[2], 1)); addPickup("fuel", freeCell(rooms[5], 1)); addPickup("fuel", freeCell(rooms[7], 1)); }

    // hazards: one or two rooms with a damaging pool
    var hasHazard = (ep === 1 || ep === 2 || ep === 3);
    if (hasHazard) {
      var hzRooms = ep === 1 ? [3, 5] : ep === 2 ? [2, 5, 6] : [3, 5];
      for (i = 0; i < hzRooms.length; i++) {
        var hr = rooms[hzRooms[i]], hw = Math.min(2, hr.x1 - hr.x0 - 2), hh = Math.min(2, hr.z1 - hr.z0 - 2);
        if (hw < 1 || hh < 1) continue;
        var hx0 = hr.x0 + 1 + ri(r, 0, Math.max(0, (hr.x1 - hr.x0 - 1) - hw - 1));
        var hz0 = hr.z0 + 1 + ri(r, 0, Math.max(0, (hr.z1 - hr.z0 - 1) - hh - 1));
        for (var hz = hz0; hz <= hz0 + hh; hz++) for (var hxx = hx0; hxx <= hx0 + hw; hxx++) {
          if (grid[idx(hxx, hz)] === 1 || grid[idx(hxx, hz)] === 2) grid[idx(hxx, hz)] = 3;
        }
      }
    }

    // powerups
    if (T.boss) addPickup("invuln", freeCell(rooms[7], 1));
    if (hasHazard) addPickup("hazmat", freeCell(rooms[2], 1));
    if (g === 2 || g === 6 || g === 9 || g === 12 || g === 16 || g === 18 || secretLv) addPickup("berserk", freeCell(rooms[4], 1));
    if (g === 0 || g === 5 || g === 15 || secretLv) addPickup("supercharge", freeCell(rooms[5], 1));
    if (secretLv) addPickup("megaarmor", freeCell(rooms[7], 1));
    /* new support pickups: nano repair (regeneration) and the pulse scanner (enemy radar) */
    if (g % 2 === 1 || ep >= 3 || secretLv) addPickup("regen", freeCell(rooms[5], 1));
    if (ep >= 1 || g % 3 === 1 || secretLv) addPickup("radar", freeCell(rooms[6], 1));

    // secret stashes
    var secretBonus = ["supercharge", "megaarmor", "invuln", "berserk", "rockets", "cells", "shells", "bullets", "regen", "radar", "fuel"];
    for (i = 0; i < secretRooms.length; i++) {
      var sr = secretRooms[i];
      var bonus = secretBonus[(i + g) % secretBonus.length];
      var sc = { c: sr.centerC, r: sr.centerR };
      if (sr.isExit) {
        // the pad takes the centre cell; stash the bonus and an ammo box in the alcove cells
        var placedS = 0;
        for (var ai2 = 0; ai2 < sr.cells.length && placedS < 2; ai2++) { var ac2 = sr.cells[ai2]; if (!occupied[occKey(ac2[0], ac2[1])]) { addPickup(placedS === 0 ? bonus : (i % 2 ? "shells" : "cells"), { c: ac2[0], r: ac2[1] }); placedS++; } }
        continue;
      }
      addPickup(bonus, sc);
      // second small item in the alcove when there is a free cell
      var alt = null;
      for (var ai = 0; ai < sr.cells.length; ai++) { var ac = sr.cells[ai]; if (!occupied[occKey(ac[0], ac[1])]) { alt = { c: ac[0], r: ac[1] }; break; } }
      addPickup(i % 2 ? "shells" : "cells", alt);
    }

    /* ---------- jump pads: launch the player up and forward ---------- */
    var jumpPads = [];
    if (g >= 1) {
      var jpRooms = [2, 6, 4, 7, 1, 3, 5, 0];
      for (i = 0; i < jpRooms.length && jumpPads.length < 2; i++) {
        var jp = freeCell(rooms[jpRooms[i]], 1);
        if (jp) {
          jumpPads.push({ c: jp.c, r: jp.r, power: jumpPads.length === 0 ? 10.2 : 9.4, push: jumpPads.length === 0 ? 5.8 : 4.8 });
          occupied[occKey(jp.c, jp.r)] = 1;
        }
      }
    }

    /* ---------- teleporter pairs ---------- */
    var teleporters = [];
    if (g !== 0 && rooms.length >= 8) {
      var tpA = freeCell(rooms[4], 1), tpB = freeCell(rooms[1], 1);
      if (tpA && tpB) {
        teleporters.push({ a: tpA, b: tpB });
        occupied[occKey(tpA.c, tpA.r)] = 1; occupied[occKey(tpB.c, tpB.r)] = 1;
      }
    }

    /* ---------- crushers: a piston ceiling across one corridor ---------- */
    var crushers = [], crusherCell = {};
    if (!T.boss && g >= 2) {
      var run = [];
      for (var pth = 0; pth < paths.length && !run.length; pth++) {
        var path = paths[pth], cur = [];
        for (var pq = 0; pq < path.length; pq++) {
          var pcc = path[pq][0], prr = path[pq][1];
          if (roomAt(pcc, prr) >= 0 || doorCell[pcc + "," + prr] || grid[idx(pcc, prr)] !== 2) { if (cur.length >= 2) { run = cur; break; } cur = []; continue; }
          var sH = cellTag(pcc - 1, prr) && cellTag(pcc + 1, prr) && !cellTag(pcc, prr - 1) && !cellTag(pcc, prr + 1);
          var sV = cellTag(pcc, prr - 1) && cellTag(pcc, prr + 1) && !cellTag(pcc - 1, prr) && !cellTag(pcc + 1, prr);
          if (!sH && !sV) { if (cur.length >= 2) { run = cur; break; } cur = []; continue; }
          cur.push([pcc, prr]);
          if (cur.length >= 3) { run = cur; break; }
        }
        if (!run.length && cur.length >= 2) run = cur;
      }
      if (run.length >= 2) {
        crushers.push({ cells: run, phase: 0 });
        for (i = 0; i < run.length; i++) crusherCell[run[i][0] + "," + run[i][1]] = 1;
      }
    }

    /* ---------- monsters ---------- */
    var enemies = [], pool = ROSTERS[g];
    function freeMonsterCell(room) {
      for (var tries = 0; tries < 50; tries++) {
        var cc = ri(r, room.x0 + 1, Math.max(room.x0 + 1, room.x1 - 1));
        var rr2 = ri(r, room.z0 + 1, Math.max(room.z0 + 1, room.z1 - 1));
        var tag = cellTag(cc, rr2);
        if (tag !== 1 && tag !== 2) continue;
        if (isUsed(cc, rr2) || occupied[occKey(cc, rr2)]) continue;
        if (Math.abs(cc - startC) + Math.abs(rr2 - startR) < 5) continue;
        if (doorCell[cc + "," + rr2] || crusherCell[cc + "," + rr2]) continue;
        return { c: cc, r: rr2 };
      }
      return null;
    }
    var baseCount = 9 + (secretLv ? 9 : li) * 2 + ep * 2;
    for (i = 0; i < rooms.length; i++) {
      var rm2 = rooms[i], n = 0;
      if (i === 0) n = 1;
      else if (i === 8 && T.boss) n = 2;
      else n = 1 + ((i + g) % 2) + (li >= 2 ? 1 : 0);
      var area = (rm2.x1 - rm2.x0) * (rm2.z1 - rm2.z0);
      var cap = Math.max(1, Math.floor(area / 11));
      if (n > cap) n = cap;
      for (var e = 0; e < n; e++) {
        var mc = freeMonsterCell(rm2);
        if (!mc) continue;
        var type = pool[(i * 3 + e * 2 + ri(r, 0, pool.length - 1)) % pool.length];
        if (i === 8 && T.boss) type = pool[e % pool.length];
        enemies.push({ type: type, c: mc.c, r: mc.r });
        occupied[occKey(mc.c, mc.r)] = 1;
      }
    }
    // keep the base count honest by adding extras to the middle rooms
    var guard = 0;
    while (enemies.length < Math.min(baseCount, pool.length ? baseCount : 0) && guard++ < 40) {
      var rr3 = rooms[ri(r, 1, 7)], mc2 = freeMonsterCell(rr3);
      if (!mc2) continue;
      enemies.push({ type: pool[ri(r, 0, pool.length - 1)], c: mc2.c, r: mc2.r });
      occupied[occKey(mc2.c, mc2.r)] = 1;
    }
    if (T.boss) { enemies.push({ type: T.boss, c: boss.c, r: boss.r, boss: true }); occupied[occKey(boss.c, boss.r)] = 1; }

    /* ---------- props, lights ---------- */
    var props = [], lights = [], pal = T.pal;
    // A corner prop must never sit in front of a door or a corridor mouth, or it can wall off the way through.
    function cornerBlocked(cc, rr) {
      for (var oz = -1; oz <= 1; oz++) for (var ox = -1; ox <= 1; ox++) {
        if (!ox && !oz) continue;
        var nc = cc + ox, nr = rr + oz;
        if (doorCell[nc + "," + nr]) return true;
        if (cellTag(nc, nr) === 2 && roomAt(nc, nr) < 0) return true;
      }
      return false;
    }
    var propTypes = ep === 0 ? ["crate", "barrel", "crucible", "crate", "barrel"] : ep === 1 ? ["crate", "barrel", "vat", "barrel", "brazier"] : ep === 2 ? ["brazier", "barrel", "crucible", "barrel", "crate"] : ["brazier", "crate", "vat", "barrel", "brazier"];
    rooms.forEach(function (rm, qi) {
      // ceiling lights
      var lx = (rm.x0 + rm.x1) / 2 + 0.5, lz = (rm.z0 + rm.z1) / 2 + 0.5;
      lights.push({ x: lx, z: lz, y: 4.75, color: pal.light, intensity: qi === 8 && T.boss ? 2.0 : 1.5, distance: 22 });
      // beams across the ceiling
      var bz1 = rm.z0 + 0.5, bz2 = rm.z1 + 0.5;
      props.push({ type: "beam", a: [rm.x0, bz1], b: [rm.x1 + 1, bz1], y: 5.02 });
      if (rm.z1 - rm.z0 >= 4) props.push({ type: "beam", a: [rm.x0, bz2], b: [rm.x1 + 1, bz2], y: 5.02 });
      // wall pipes
      props.push({ type: "pipe", a: [rm.x0 + 0.15, rm.z0 + 1.3], b: [rm.x0 + 0.15, rm.z1 + 1 - 1.3], y: 4.05 });
      // corner props
      var corners = [[rm.x0 + 0.4, rm.z0 + 0.4], [rm.x1 + 0.6, rm.z0 + 0.4], [rm.x0 + 0.4, rm.z1 + 0.6], [rm.x1 + 0.6, rm.z1 + 0.6]];
      var cornerCells = [[rm.x0, rm.z0], [rm.x1, rm.z0], [rm.x0, rm.z1], [rm.x1, rm.z1]];
      var nprops = qi === 0 ? 2 : ri(r, 2, 4);
      for (var pi = 0; pi < nprops; pi++) {
        var cnIdx = (pi + qi) % 4, cn = corners[cnIdx];
        if (pi >= 2 && ri(r, 0, 2) === 0) break;
        if (cornerBlocked(cornerCells[cnIdx][0], cornerCells[cnIdx][1])) continue;
        var pt = propTypes[ri(r, 0, propTypes.length - 1)];
        // never put a crucible / vat in a boss room doorway or in the start room's first corner
        if ((pt === "crucible" || pt === "vat") && (rm.x1 - rm.x0) < 6) pt = "crate";
        var pr = { type: pt, x: cn[0], z: cn[1] };
        if (pt === "crate") { pr.scale = 0.85 + r() * 0.25; if (r() < 0.3) pr.stack = 2; }
        if (pt === "barrel") pr.light = false;
        if (pt === "brazier") pr.color = ep === 2 ? 0xff7030 : ep === 3 ? 0x7fe6ff : 0x6cf0c0;
        props.push(pr);
      }
      if (qi === 8 && T.boss) {
        props.push({ type: "brazier", x: rm.x0 + 0.9, z: rm.z0 + 0.9, color: ep === 3 ? 0x7fe6ff : 0xff8a3a });
        props.push({ type: "brazier", x: rm.x1 + 0.1, z: rm.z0 + 0.9, color: ep === 3 ? 0x7fe6ff : 0xff8a3a });
      }
    });

    /* ---------- assemble ---------- */
    var epInfo = L.EPISODES[ep];
    var nextRoom = rooms[1];
    var ncx = Math.floor((nextRoom.x0 + nextRoom.x1) / 2), ncz = Math.floor((nextRoom.z0 + nextRoom.z1) / 2);
    var yaw = Math.atan2(-(ncx - startC), -(ncz - startR));
    return {
      id: "e" + (ep + 1) + "m" + (secretLv ? 9 : li + 1), name: T.name,
      number: "E" + (ep + 1) + "M" + (secretLv ? 9 : li + 1),
      tag: (secretLv ? "SECRET SECTOR · " : "EPISODE " + (ep + 1) + " · ") + T.name.toUpperCase(),
      episode: ep, level: li, global: g, theme: THEMES[g], secret: secretLv,
      objective: T.objective, cols: cols, rows: rows,
      rooms: rooms, corridors: [], extras: [], solids: [],
      start: { c: startC, r: startR, yaw: yaw },
      exit: { c: exC, r: exR, side: "N" },
      boss: boss, bossReq: !!T.boss, par: secretLv ? 105 : Math.round(120 + effG * 14),
      doors: doors, keyList: T.keys.slice(),
      palette: pal, lights: lights, props: props, pickups: pickups, enemies: enemies,
      secretExit: secretExit, teleporters: teleporters, crushers: crushers, jumpPads: jumpPads,
      hasHazard: hasHazard, hazardName: ep === 2 ? "lava" : ep === 3 ? "frost" : "toxic",
      secretsTotal: secretRooms.length, secretAreas: secretRooms.map(function (sr) { return { cells: sr.cells.slice(), doorC: sr.doorC, doorR: sr.doorR }; }), grid: grid
    };
  }

  L.defs = [];
  for (var gi = 0; gi < 24; gi++) L.defs.push(makeDef(gi));
  L.count = L.defs.length;
  L.episodeOf = function (g) { return g >= L.SECRET_START ? g - L.SECRET_START : Math.floor(g / 5); };
  L.levelInEpisode = function (g) { return g >= L.SECRET_START ? 9 : g % 5; };
  L.episodeTitle = function (g) { return L.EPISODES[L.episodeOf(g)].title; };
})();
