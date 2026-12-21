/* Crownbreakers — campaign content: knights, elements, items, enemies, stages and story.
   Pure data, loaded before game.js. All names, numbers and text are original. */
(function () {
  "use strict";

  /* Elements: each knight carries one. Four spells per knight use these. */
  var ELEMENTS = {
    fire: { name: "Fire", color: "#ff8a3c", light: "#ffd27a", accent: "#ffb347", dark: "#8a2a12",
      spells: {
        bolt: { name: "Cinder Lance", cost: 12, desc: "Hurl a burning lance that bursts on impact and scorches foes." },
        burst: { name: "Flare Burst", cost: 26, desc: "A ring of flame erupts around you, launching everything nearby." },
        jump: { name: "Meteor Plummet", cost: 24, desc: "In the air: dive like a meteor and scorch the landing zone." },
        ult: { name: "Inferno Crown", cost: 60, desc: "Columns of fire sweep the whole lane ahead of you." }
      } },
    ice: { name: "Ice", color: "#7fc8f0", light: "#d6f4ff", accent: "#bff4ff", dark: "#1f5a94",
      spells: {
        bolt: { name: "Frost Shard", cost: 12, desc: "Fire a piercing shard of ice that chills and slows foes." },
        burst: { name: "Rime Ring", cost: 26, desc: "Frost explodes around you, chilling and launching enemies." },
        jump: { name: "Glacier Drop", cost: 24, desc: "In the air: crash down and freeze the ground on impact." },
        ult: { name: "Winter's Hush", cost: 60, desc: "A blizzard freezes every foe in view and chips their health." }
      } },
    storm: { name: "Lightning", color: "#ffe08a", light: "#fff3c4", accent: "#f6c453", dark: "#a86a18",
      spells: {
        bolt: { name: "Storm Spark", cost: 10, desc: "A quick bolt that leaps from foe to foe in a chain." },
        burst: { name: "Thunder Ring", cost: 24, desc: "A thunderclap rips out around you and stuns nearby foes." },
        jump: { name: "Thunderfall", cost: 22, desc: "In the air: blink to the nearest foe and crash down in lightning." },
        ult: { name: "Tempest", cost: 55, desc: "Six lightning strikes hammer every enemy on the field." }
      } },
    venom: { name: "Venom", color: "#8fd06a", light: "#d9f99d", accent: "#b7f06a", dark: "#2a6b36",
      spells: {
        bolt: { name: "Venom Dart", cost: 11, desc: "Spit a toxic dart that poisons and pierces one foe." },
        burst: { name: "Spore Cloud", cost: 24, desc: "A cloud of spores bursts out, poisoning and knocking foes back." },
        jump: { name: "Vine Slam", cost: 22, desc: "In the air: lash the ground with vines and drag foes toward you." },
        ult: { name: "Plague Bloom", cost: 55, desc: "A giant blossom poisons every foe and drops healing spores." }
      } }
  };

  /* Ten playable knights: four starters with an element each, six to unlock. */
  var KNIGHTS = [
    { id: "cinder", name: "Cinder", title: "The Ember Duelist", element: "fire", weapon: "sword", style: "Fire",
      desc: "The red knight. A steady swordhand with flame magic and good all-round stats.",
      base: { hp: 112, dmg: 19, speed: 288, reach: 118, mana: 100 },
      pips: { Power: 4, Magic: 3, Speed: 3, Vitality: 3 },
      unlock: { type: "default", text: "Starter knight" } },
    { id: "marigold", name: "Marigold", title: "The Stormhammer", element: "storm", weapon: "axe", style: "Lightning",
      desc: "The orange knight. Quick on her feet, with chain lightning at her fingertips.",
      base: { hp: 106, dmg: 18, speed: 316, reach: 116, mana: 96 },
      pips: { Power: 4, Magic: 3, Speed: 5, Vitality: 2 },
      unlock: { type: "default", text: "Starter knight" } },
    { id: "tide", name: "Tide", title: "The Rime Lancer", element: "ice", weapon: "spear", style: "Ice",
      desc: "The blue knight. A long spear, heavy armour and ice magic that locks foes in place.",
      base: { hp: 134, dmg: 18, speed: 264, reach: 148, mana: 102 },
      pips: { Power: 3, Magic: 3, Speed: 2, Vitality: 5 },
      unlock: { type: "default", text: "Starter knight" } },
    { id: "bramble", name: "Bramble", title: "The Briar Blade", element: "venom", weapon: "twin", style: "Venom",
      desc: "The green knight. Twin briar daggers, a deep mana pool and the strongest spells of the four.",
      base: { hp: 98, dmg: 16, speed: 300, reach: 106, mana: 122 },
      pips: { Power: 3, Magic: 5, Speed: 4, Vitality: 2 },
      unlock: { type: "default", text: "Starter knight" } },
    { id: "turnip", name: "Turnip", title: "The Plucky Peasant", element: "venom", weapon: "axe", style: "Venom",
      desc: "A farmhand with a hatchet and a grudge. Surprisingly tough for someone with a turnip bucket.",
      base: { hp: 100, dmg: 17, speed: 292, reach: 112, mana: 100 },
      pips: { Power: 3, Magic: 3, Speed: 4, Vitality: 3 },
      unlock: { type: "stage", stage: 1, text: "Clear Willowbark Wilds" } },
    { id: "grum", name: "Grum", title: "The Storm Chieftain", element: "storm", weapon: "hammer", style: "Lightning",
      desc: "A wandering barbarian king. Slow swings, thunderous impact and a huge health pool.",
      base: { hp: 140, dmg: 25, speed: 256, reach: 126, mana: 92 },
      pips: { Power: 5, Magic: 2, Speed: 2, Vitality: 5 },
      unlock: { type: "stage", stage: 5, text: "Clear Sunken Courtyard" } },
    { id: "morrow", name: "Morrow", title: "The Cinder Corsair", element: "fire", weapon: "cutlass", style: "Fire",
      desc: "A sky-sailing freebooter with a flaming cutlass and a habit of finding treasure.",
      base: { hp: 110, dmg: 20, speed: 304, reach: 122, mana: 98 },
      pips: { Power: 4, Magic: 3, Speed: 4, Vitality: 3 },
      unlock: { type: "arena", value: 10, text: "Reach wave 10 in the Trial Arena" } },
    { id: "marrow", name: "Marrow", title: "The Risen King", element: "ice", weapon: "sword", style: "Ice",
      desc: "A fallen monarch who woke up on the right side of the crypt. Cold blade, cold magic.",
      base: { hp: 124, dmg: 22, speed: 284, reach: 122, mana: 108 },
      pips: { Power: 4, Magic: 4, Speed: 3, Vitality: 4 },
      unlock: { type: "win", text: "Defeat the Rotten Court Wizard" } },
    { id: "juniper", name: "Juniper", title: "The Glasswood Warden", element: "venom", weapon: "spear", style: "Venom",
      desc: "A reed-cloaked warden of the tideglass caves. A long spear, a level head and patient venom magic.",
      base: { hp: 108, dmg: 19, speed: 300, reach: 140, mana: 112 },
      pips: { Power: 3, Magic: 4, Speed: 4, Vitality: 2 },
      unlock: { type: "stage", stage: 12, text: "Clear Duskmoth Garden" } },
    { id: "sable", name: "Sable", title: "The Aurora Sage", element: "storm", weapon: "staff", style: "Lightning",
      desc: "A star-gazing scholar with a lantern staff. Storm magic crackles through every swing of the wood.",
      base: { hp: 98, dmg: 17, speed: 296, reach: 126, mana: 128 },
      pips: { Power: 2, Magic: 5, Speed: 4, Vitality: 2 },
      unlock: { type: "stage", stage: 13, text: "Clear Aurora Bastion" } }
  ];

  /* Shop stock. Weapons change damage, pace, reach and crit. */
  var WEAPONS = [
    { id: "iron_sword", name: "Ironbound Sword", type: "sword", cost: 55, dmg: 1.10, speed: 1.02, crit: 0, reach: 0, desc: "A dependable blade from the castle armoury." },
    { id: "oak_axe", name: "Oakfall Axe", type: "axe", cost: 45, dmg: 1.12, speed: 0.96, crit: 0, reach: 4, desc: "A woodcutter's axe with a heavy bite." },
    { id: "cutpurse_sting", name: "Cutpurse Sting", type: "twin", cost: 75, dmg: 0.95, speed: 1.16, crit: 8, reach: 0, desc: "Light hands, quick strikes, sharp crits." },
    { id: "pilgrim_staff", name: "Pilgrim's Staff", type: "staff", cost: 85, dmg: 0.96, speed: 1.02, crit: 0, reach: 10, spell: 0.10, mana: 15, desc: "Warm wood that hums with old magic. +10% spell power, +15 mana." },
    { id: "briar_scepter", name: "Briarwood Scepter", type: "staff", cost: 130, dmg: 1.04, speed: 1.03, crit: 2, reach: 8, spell: 0.15, mana: 15, desc: "A living branch set with a thorn gem. +15% spell power, +15 mana." },
    { id: "brigand_cleaver", name: "Brigand Cleaver", type: "axe", cost: 115, dmg: 1.19, speed: 0.95, crit: 2, reach: 4, desc: "Notched, ugly, and very effective." },
    { id: "gilded_rapier", name: "Gilded Rapier", type: "sword", cost: 150, dmg: 1.14, speed: 1.09, crit: 6, reach: 2, desc: "A duelist's blade with a golden bell guard." },
    { id: "frostfang_spear", name: "Frostfang Spear", type: "spear", cost: 175, dmg: 1.17, speed: 1.0, crit: 2, reach: 22, desc: "Long, cold and forgiving. Keeps foes at the tip." },
    { id: "storm_maul", name: "Storm Maul", type: "hammer", cost: 205, dmg: 1.29, speed: 0.92, crit: 4, reach: 4, desc: "A mighty maul that lands like thunder." },
    { id: "moonsilver_cutlass", name: "Moonsilver Cutlass", type: "cutlass", cost: 245, dmg: 1.22, speed: 1.06, crit: 5, reach: 2, desc: "A sailor's curved blade that gleams in moonlight." },
    { id: "dragonbone_blade", name: "Dragonbone Blade", type: "sword", cost: 320, dmg: 1.34, speed: 1.02, crit: 8, reach: 4, desc: "Cut from the femur of something best left asleep." },
    { id: "crystalbreaker", name: "Crystalbreaker", type: "hammer", cost: 390, dmg: 1.43, speed: 0.93, crit: 6, reach: 4, desc: "A shard of the Sun Crystal set in a huge head." },
    { id: "crownsplitter", name: "Crownsplitter", type: "axe", cost: 470, dmg: 1.50, speed: 0.97, crit: 6, reach: 6, desc: "Forged for knights who aim a little higher." },
    { id: "starfall_lance", name: "Starfall Lance", type: "spear", cost: 530, dmg: 1.52, speed: 1.02, crit: 5, reach: 28, desc: "A long lance tipped with a fallen star." },
    { id: "nightroot_fangs", name: "Nightroot Fangs", type: "twin", cost: 580, dmg: 1.29, speed: 1.21, crit: 12, reach: 0, desc: "Twin blades grown from a venomous root." },
    { id: "emberbell_maul", name: "Emberbell Maul", type: "hammer", cost: 285, dmg: 1.34, speed: 0.95, crit: 3, reach: 4, desc: "Every swing rings like a chapel bell on fire." },
    { id: "sunpetal_kris", name: "Sunpetal Kris", type: "twin", cost: 350, dmg: 1.17, speed: 1.18, crit: 10, reach: 0, desc: "Paired wavy blades that dance in the sunlight." },
    { id: "stormcaller_trident", name: "Stormcaller Trident", type: "spear", cost: 425, dmg: 1.38, speed: 1.04, crit: 4, reach: 24, desc: "Three prongs of cloud-forged steel. Keeps the whole lane at bay." },
    { id: "tideglass_glaive", name: "Tideglass Glaive", type: "spear", cost: 320, dmg: 1.31, speed: 1.03, crit: 4, reach: 24, desc: "A glaive cut from a single ripple of tideglass." },
    { id: "brasswork_maul", name: "Brasswork Maul", type: "hammer", cost: 345, dmg: 1.40, speed: 0.92, crit: 4, reach: 4, desc: "Foundry-forged, cog-studded and very heavy." },
    { id: "moonpetal_fans", name: "Moonpetal Fans", type: "twin", cost: 320, dmg: 1.19, speed: 1.21, crit: 9, reach: 0, desc: "Paired petal blades that flutter as they cut." },
    { id: "grotto_carver", name: "Grotto Carver", type: "cutlass", cost: 355, dmg: 1.28, speed: 1.09, crit: 6, reach: 2, desc: "A pearl-handled cutlass carried by the cave wardens." },
    { id: "duskmoth_edge", name: "Duskmoth Edge", type: "sword", cost: 410, dmg: 1.38, speed: 1.07, crit: 7, reach: 4, desc: "A lavender blade that hums in the moonlight." },
    { id: "sunshard_scepter", name: "Sunshard Scepter", type: "staff", cost: 450, dmg: 1.10, speed: 1.04, crit: 4, reach: 10, spell: 0.26, mana: 25, desc: "A prism-headed scepter. +26% spell power, +25 mana." },
    { id: "aurora_pike", name: "Aurora Pike", type: "spear", cost: 520, dmg: 1.49, speed: 1.0, crit: 5, reach: 28, desc: "A pike that trails cold starlight from its point." },
    { id: "cogbreaker", name: "Cogbreaker", type: "axe", cost: 470, dmg: 1.46, speed: 0.97, crit: 6, reach: 6, desc: "An axe built to stop machinery. It also stops everything else." }
  ];

  /* Shields change how much damage you soak while blocking (hold B). */
  var SHIELDS = [
    { id: "buckler", name: "Oak Buckler", cost: 40, block: 55, hp: 0, speed: 0, dmg: 1, desc: "A small round shield. Blocks 55% of damage." },
    { id: "round", name: "Round Shield", cost: 95, block: 68, hp: 0, speed: 0, dmg: 1, desc: "Bandits' favourite. Blocks 68% of damage." },
    { id: "kite", name: "Kite Shield", cost: 165, block: 76, hp: 10, speed: 0, dmg: 1, desc: "Tall and sturdy. Blocks 76% of damage, +10 health." },
    { id: "tower", name: "Tower Shield", cost: 270, block: 84, hp: 16, speed: -4, dmg: 1, desc: "A walking wall. Blocks 84% of damage, slightly slower." },
    { id: "aegis", name: "Sunforged Aegis", cost: 430, block: 90, hp: 25, speed: 0, dmg: 1.05, desc: "Gilded plate from the Sun Crystal's first forging. Blocks 90%, +25 health, +5% damage." },
    { id: "tideglass", name: "Tideglass Ward", cost: 370, block: 88, hp: 20, speed: 0, dmg: 1.02, desc: "A rippled shield of sea glass. Blocks 88%, +20 health, +2% damage." },
    { id: "aurora", name: "Aurora Bulwark", cost: 580, block: 93, hp: 34, speed: -2, dmg: 1.08, desc: "A star-lit tower shield. Blocks 93%, +34 health, +8% damage, slightly slower." }
  ];

  /* Animal companions ("orbs") float beside you and grant a passive effect. */
  var PETS = [
    { id: "pup", name: "Clover Pup", cost: 60, desc: "+15% gold from every source.", fx: "gold" },
    { id: "wisp", name: "Ember Wisp", cost: 110, desc: "+12% damage with every attack.", fx: "damage" },
    { id: "toad", name: "Mossback Toad", cost: 100, desc: "Regenerates 1.2 health every second.", fx: "regen" },
    { id: "moth", name: "Storm Moth", cost: 130, desc: "+15% experience from every knockout.", fx: "xp" },
    { id: "sprite", name: "Glimmer Sprite", cost: 150, desc: "+15 mana and +3 mana per second.", fx: "mana" },
    { id: "beetle", name: "Stone Beetle", cost: 165, desc: "Takes 10% less damage.", fx: "armor" },
    { id: "cat", name: "Lucky Cat", cost: 185, desc: "+10% critical hit chance.", fx: "crit" },
    { id: "phoenix", name: "Phoenix Chick", cost: 265, desc: "Rises you once per stage when you fall.", fx: "revive" },
    { id: "bat", name: "Dusk Bat", cost: 210, desc: "Heals you for 6% of the damage you deal.", fx: "leech" },
    { id: "bee", name: "Clockwork Bee", cost: 230, desc: "+10% attack speed.", fx: "speed" },
    { id: "otter", name: "Coral Otter", cost: 245, desc: "Regenerates 2 health every second.", fx: "regen2" },
    { id: "lantern", name: "Lantern Owl", cost: 285, desc: "+20% experience from every knockout.", fx: "xp2" },
    { id: "pebble", name: "Pebble Golem", cost: 310, desc: "Takes 16% less damage.", fx: "armor2" }
  ];

  var SUPPLIES = [
    { id: "feather", name: "Revive Feather", cost: 80, max: 3, desc: "Used automatically when you fall: get back up with half your health. One feather per fall." }
  ];

  /* Camp training upgrades (bought with gold, apply to every knight). */
  var UPGRADES = [
    { id: "damage", name: "Camp Sparring", icon: "⚔", desc: "Every knight hits 8% harder per level.", costs: [30, 52, 84, 124, 175, 236, 310] },
    { id: "vitality", name: "Hearty Stew", icon: "♥", desc: "Each knight gains 15 more health per level.", costs: [26, 46, 74, 110, 155, 210, 278] },
    { id: "focus", name: "Torchlight Study", icon: "✦", desc: "Gain 10 more mana and faster mana regen per level.", costs: [26, 46, 74, 110, 155, 210, 278] },
    { id: "fortune", name: "Lucky Charm", icon: "●", desc: "Earn 10% more gold from every source per level.", costs: [24, 42, 68, 100, 140, 190, 250] }
  ];

  var STAT_INFO = {
    str: { name: "Strength", icon: "⚔", desc: "+2.2 damage and +0.5% crit chance per point." },
    mag: { name: "Magic", icon: "✦", desc: "+2.5 mana, +0.4 mana regen and +3% spell power per point." },
    def: { name: "Defence", icon: "♥", desc: "+7 health and -0.7% damage taken per point." },
    agi: { name: "Agility", icon: "➤", desc: "+1.8 speed and +0.8% attack speed per point." }
  };

  /* Enemy roster. kind: melee | guard | archer | caster | bomber | lunge | flyer | spider */
  var ENEMIES = {
    grunt: { name: "Brigand", kind: "melee", hp: 46, speed: 118, dmg: 10, range: 82, windup: 0.42, attackDur: 0.24, cd: 0.95, score: 100, xp: 20, scale: 0.96, lane: 40 },
    thief: { name: "Cutpurse", kind: "melee", hp: 34, speed: 162, dmg: 9, range: 78, windup: 0.34, attackDur: 0.2, cd: 0.8, score: 140, xp: 26, scale: 0.9, lane: 38, gold: 2, dodge: 0.18 },
    brute: { name: "Ogre Bruiser", kind: "melee", hp: 120, speed: 76, dmg: 17, range: 98, windup: 0.66, attackDur: 0.28, cd: 1.35, score: 240, xp: 46, scale: 1.22, lane: 50, heavy: true },
    knight: { name: "Iron Guard", kind: "guard", hp: 92, speed: 94, dmg: 13, range: 88, windup: 0.5, attackDur: 0.24, cd: 1.05, score: 220, xp: 40, scale: 1.04, lane: 44 },
    bulwark: { name: "Shield Brute", kind: "guard", hp: 96, speed: 72, dmg: 16, range: 100, windup: 0.62, attackDur: 0.26, cd: 1.35, score: 200, xp: 36, scale: 1.06, lane: 42, heavy: true },
    archer: { name: "Fox Archer", kind: "archer", hp: 34, speed: 96, dmg: 9, range: 420, want: 340, windup: 0.62, attackDur: 0.22, cd: 1.7, score: 130, xp: 24, scale: 0.96, lane: 64 },
    crossbow: { name: "Bolt Ranger", kind: "archer", hp: 54, speed: 84, dmg: 14, range: 470, want: 385, bolt: "heavy", windup: 0.8, attackDur: 0.24, cd: 2.0, score: 195, xp: 38, scale: 1.04, lane: 64 },
    hexer: { name: "Bog Hexer", kind: "caster", hp: 40, speed: 88, dmg: 11, range: 460, want: 315, tp: 155, windup: 0.56, attackDur: 0.22, cd: 1.9, score: 180, xp: 32, scale: 0.98, lane: 70, shot: "orb" },
    mage: { name: "Flame Adept", kind: "caster", hp: 46, speed: 92, dmg: 12, range: 460, want: 300, tp: 130, windup: 0.6, attackDur: 0.22, cd: 1.85, score: 200, xp: 36, scale: 0.98, lane: 70, shot: "fire" },
    cultist: { name: "Spire Cultist", kind: "caster", hp: 58, speed: 98, dmg: 13, range: 480, want: 310, tp: 140, windup: 0.56, attackDur: 0.22, cd: 1.75, score: 240, xp: 44, scale: 1.0, lane: 72, shot: "dark" },
    bomber: { name: "Bomb Goblin", kind: "bomber", hp: 42, speed: 108, dmg: 16, range: 320, want: 235, windup: 0.66, attackDur: 0.24, cd: 2.1, score: 190, xp: 34, scale: 0.94, lane: 64 },
    hound: { name: "Briar Hound", kind: "lunge", hp: 30, speed: 190, dmg: 8, range: 220, windup: 0.32, attackDur: 0.3, cd: 1.25, score: 110, xp: 20, scale: 0.92, lane: 38 },
    wolf: { name: "Frost Wolf", kind: "lunge", hp: 44, speed: 208, dmg: 11, range: 240, windup: 0.3, attackDur: 0.3, cd: 1.15, score: 175, xp: 32, scale: 1.0, lane: 40 },
    imp: { name: "Cave Imp", kind: "flyer", hp: 30, speed: 172, dmg: 9, range: 250, windup: 0.42, attackDur: 0.34, cd: 1.4, score: 150, xp: 28, scale: 0.88, lane: 46 },
    spider: { name: "Crag Spider", kind: "spider", hp: 52, speed: 122, dmg: 10, range: 300, want: 200, windup: 0.5, attackDur: 0.22, cd: 1.5, score: 170, xp: 32, scale: 1.0, lane: 44 },
    lurker: { name: "Grotto Lurker", kind: "lunge", hp: 56, speed: 198, dmg: 12, range: 240, windup: 0.3, attackDur: 0.3, cd: 1.15, score: 185, xp: 34, scale: 0.98, lane: 40 },
    pearlguard: { name: "Pearl Guard", kind: "guard", hp: 112, speed: 78, dmg: 16, range: 104, windup: 0.62, attackDur: 0.26, cd: 1.35, score: 235, xp: 44, scale: 1.08, lane: 42, heavy: true },
    clockwork: { name: "Clockwork Sentry", kind: "archer", hp: 62, speed: 88, dmg: 14, range: 480, want: 380, bolt: "heavy", windup: 0.82, attackDur: 0.24, cd: 2.0, score: 225, xp: 42, scale: 1.02, lane: 64 },
    duskmoth: { name: "Duskmoth", kind: "flyer", hp: 40, speed: 182, dmg: 11, range: 260, windup: 0.4, attackDur: 0.34, cd: 1.35, score: 190, xp: 34, scale: 0.94, lane: 46 },
    shardling: { name: "Aurora Shardling", kind: "caster", hp: 54, speed: 94, dmg: 13, range: 470, want: 310, tp: 145, windup: 0.56, attackDur: 0.22, cd: 1.75, score: 250, xp: 46, scale: 1.0, lane: 72, shot: "ice" }
  };

  /* Sixteen stages across the kingdom. Each has three brawl zones and a boss lair. */
  var STAGES = [
    { name: "Thornwood Trail", kicker: "CHAPTER ONE", region: "Thornwood", music: "stage0", theme: 0,
      story: "The road to the keep begins under the old oaks. A greedy tollkeeper has barred the gate.",
      zoneNames: ["The Old Road", "Bramble Hollow", "Tollgate Yard", "Tollhouse Gate"],
      goals: ["Push down the old road", "Clear the bramble ambush", "Break the tollgate guard", "Defeat the Gilded Taxman"],
      waves: [["grunt", "grunt", "archer"], ["grunt", "hound", "grunt", "archer"], ["bulwark", "grunt", "archer", "hexer"]],
      boss: { kind: "taxman", name: "The Gilded Taxman", title: "Tollkeeper of Thornwood", hp: 560, scale: 1.02, phases: 2, adds: ["grunt", "grunt"], banter: "Toll's gone up, tin cans! Empty your pockets or empty your skulls!" } },
    { name: "Willowbark Wilds", kicker: "CHAPTER TWO", region: "Willowbark", music: "forest", theme: 1,
      story: "Beyond the tollgate the forest grows wild. Cutpurses lurk in the ferns, and something enormous is snoring under the roots.",
      zoneNames: ["Mossy Gate", "Willow Grove", "The Rootway", "Heartwood Glade"],
      goals: ["Enter the wilds", "Chase off the cutpurses", "Climb the rootway", "Defeat the Grumbling Treant"],
      waves: [["thief", "thief", "grunt"], ["thief", "archer", "hound", "grunt"], ["bulwark", "thief", "archer", "imp"]],
      boss: { kind: "treant", name: "The Grumbling Treant", title: "Elder of Willowbark", hp: 720, scale: 1.3, phases: 2, adds: ["thief", "grunt"], music: "boss",
        banter: "WHO DARES WAKE THE ELDER?! I WAS HAVING A LOVELY DREAM ABOUT MOSS!",
        acts: [[{ k: "slam", dur: 0.66, radius: 150, dmg: 17 }, { k: "fan", n: 3, spread: 0.2, speed: 300, type: "orb", color: "rgba(150,220,90,.9)", radius: 12, dmg: 11, dur: 0.55 }, { k: "summon", n: 2, dur: 0.55 }],
          [{ k: "slam", dur: 0.56, radius: 165, dmg: 19 }, { k: "rain", n: 4, radius: 70, dmg: 15, dur: 0.6 }, { k: "fan", n: 5, spread: 0.18, speed: 320, type: "orb", color: "rgba(150,220,90,.9)", radius: 12, dmg: 12, dur: 0.5 }, { k: "summon", n: 2, dur: 0.5 }]] } },
    { name: "Moonshade Bridge", kicker: "CHAPTER THREE", region: "Moonshade", music: "stage1", theme: 2,
      story: "A lantern-lit bridge crosses the mire. Princess Poppy is held in the witch's perch beyond it.",
      zoneNames: ["Bridgefoot", "Moonlit Span", "The Toll Arch", "Mirewitch's Perch"],
      goals: ["Step onto the bridge", "Hold the moonlit span", "Break the toll arch", "Defeat the Mirewitch"],
      waves: [["grunt", "grunt", "hexer"], ["archer", "hound", "hound", "archer"], ["hexer", "bulwark", "grunt", "grunt"]],
      boss: { kind: "mirewitch", name: "The Mirewitch", title: "Keeper of the Lantern Bridge", hp: 640, scale: 1.04, phases: 2, adds: ["hound", "hound"], banter: "Oh, how sweet. Four little knights, all dressed up for a drowning." },
      princess: { id: "poppy", name: "Princess Poppy", title: "The Giggling Princess", line: "You came! I knew you would. I only cried a little bit. Lord Maledict took the other princesses to his spire — please hurry!" } },
    { name: "Gloamswamp", kicker: "CHAPTER FOUR", region: "Gloamswamp", music: "swamp", theme: 3,
      story: "The mire stretches on, thick with fireflies and bad intentions. Something with far too many heads lives in the deep water.",
      zoneNames: ["Sinking Path", "Firefly Fen", "Drowned Grove", "The Black Pool"],
      goals: ["Wade into the swamp", "Cross the firefly fen", "Push past the drowned grove", "Defeat the Bog Hydra"],
      waves: [["spider", "hexer", "grunt"], ["spider", "bomber", "hound", "hexer"], ["bulwark", "bomber", "spider", "archer"]],
      boss: { kind: "hydra", name: "The Bog Hydra", title: "Terror of Gloamswamp", hp: 840, scale: 1.28, phases: 2, adds: ["spider", "spider"], music: "boss",
        banter: "Hissss... three heads, six appetites, and room for dessert.",
        acts: [[{ k: "fan", n: 3, spread: 0.22, speed: 300, type: "orb", color: "rgba(150,240,140,.9)", dmg: 12, dur: 0.56 }, { k: "volley", rows: 2, speed: 330, type: "orb", color: "rgba(170,240,100,.9)", dmg: 13, dur: 0.5 }, { k: "charge", speed: 640, dmg: 17, dur: 0.5 }, { k: "summon", n: 2, dur: 0.5 }],
          [{ k: "fan", n: 5, spread: 0.18, speed: 320, type: "orb", color: "rgba(150,240,140,.9)", dmg: 13, dur: 0.5 }, { k: "rain", n: 5, radius: 74, dmg: 15, dur: 0.56 }, { k: "volley", rows: 3, speed: 350, type: "orb", color: "rgba(170,240,100,.9)", dmg: 13, dur: 0.46 }, { k: "charge", speed: 700, dmg: 19, dur: 0.46 }]] } },
    { name: "Sunscorch Dunes", kicker: "CHAPTER FIVE", region: "Sunscorch", music: "dunes", theme: 4,
      story: "The swamp gives way to burning sand. A scorpion king rules the dunes from beneath the red rock.",
      zoneNames: ["Dune Gate", "Bleached Bones", "The Red Rocks", "Scorpion's Hollow"],
      goals: ["Cross the dune gate", "Scatter the sand raiders", "Climb the red rocks", "Defeat the Scorpion King"],
      waves: [["thief", "crossbow", "grunt"], ["brute", "imp", "crossbow", "thief"], ["bulwark", "crossbow", "imp", "knight"]],
      boss: { kind: "scorpion", name: "The Scorpion King", title: "Tyrant of the Dunes", hp: 880, scale: 1.26, phases: 2, adds: ["thief", "archer"], music: "boss",
        banter: "This desert belongs to me, claw and sting. You are just sand that wandered in.",
        acts: [[{ k: "charge", speed: 680, dmg: 18, dur: 0.56 }, { k: "fan", n: 3, spread: 0.2, speed: 330, type: "orb", color: "rgba(240,200,90,.95)", dmg: 12, dur: 0.5 }, { k: "slam", dur: 0.6, radius: 155, dmg: 17 }],
          [{ k: "charge", speed: 760, dmg: 20, dur: 0.5 }, { k: "rain", n: 5, radius: 76, dmg: 15, dur: 0.58 }, { k: "fan", n: 5, spread: 0.16, speed: 350, type: "orb", color: "rgba(240,200,90,.95)", dmg: 12, dur: 0.46 }, { k: "summon", n: 2, dur: 0.46 }]] } },
    { name: "Sunken Courtyard", kicker: "CHAPTER SIX", region: "Sunken Ruins", music: "stage2", theme: 5,
      story: "Half-buried ruins of an old siege fort. Princess Rosalind is locked in the courtyard vault, and the Boar Baron holds the key.",
      zoneNames: ["The Breach", "Banner Yard", "Catapult Row", "The Boar's Gate"],
      goals: ["Push through the breach", "Hold the banner yard", "Silence the catapults", "Defeat the Boar Baron"],
      waves: [["grunt", "grunt", "grunt", "archer"], ["bulwark", "hexer", "archer"], ["hound", "hound", "bulwark", "archer", "grunt"]],
      boss: { kind: "boarbaron", name: "The Boar Baron", title: "Warden of the Siege", hp: 780, scale: 1.08, phases: 2, adds: ["grunt", "archer"], banter: "HAR! More knights for my trophy wall! Come here and be flattened!" },
      princess: { id: "rosalind", name: "Princess Rosalind", title: "The Bookish Princess", line: "Thank goodness. I was running out of things to read on these walls. The wizard's champions are strong — spend your gold at the shops before you go on." } },
    { name: "Frostfang Pass", kicker: "CHAPTER SEVEN", region: "Frostfang", music: "frost", theme: 6,
      story: "Snow swallows the road north. Wolves howl between the pines, and the locals whisper about a yeti on the peak.",
      zoneNames: ["Snowline Gate", "Pine Hollow", "The Ice Trail", "Yeti's Cave"],
      goals: ["Enter the snowline", "Quiet the frost wolves", "Climb the ice trail", "Defeat the Frostfang Yeti"],
      waves: [["wolf", "archer", "thief"], ["wolf", "wolf", "mage", "brute"], ["brute", "mage", "crossbow", "imp"]],
      boss: { kind: "yeti", name: "The Frostfang Yeti", title: "Terror of the Pass", hp: 960, scale: 1.32, phases: 2, adds: ["wolf", "wolf"], music: "boss",
        banter: "GRAAAH! WHO WAKES YETI FROM SNOW NAP?!",
        acts: [[{ k: "leap", dur: 0.56, radius: 160, dmg: 18 }, { k: "fan", n: 5, spread: 0.18, speed: 300, type: "orb", color: "rgba(190,235,255,.95)", dmg: 11, dur: 0.54 }, { k: "slam", dur: 0.6, radius: 155, dmg: 18 }],
          [{ k: "leap", dur: 0.5, radius: 172, dmg: 20 }, { k: "fan", n: 6, spread: 0.16, speed: 330, type: "orb", color: "rgba(190,235,255,.95)", dmg: 12, dur: 0.48 }, { k: "charge", speed: 640, dmg: 18, dur: 0.5 }, { k: "summon", n: 2, dur: 0.46 }]] } },
    { name: "Frosthold Keep", kicker: "CHAPTER EIGHT", region: "Frosthold", music: "frost", theme: 7,
      story: "An ancient keep frozen to its foundations. The Rime Tyrant and his iron guard bar the way to the south.",
      zoneNames: ["Frozen Gate", "Hall of Icicles", "The Cold Armoury", "Throne of Rime"],
      goals: ["Break into Frosthold", "Cross the hall of icicles", "Raid the cold armoury", "Defeat the Rime Tyrant"],
      waves: [["knight", "crossbow", "wolf"], ["knight", "mage", "mage", "wolf"], ["knight", "knight", "crossbow", "brute"]],
      boss: { kind: "rimeknight", name: "The Rime Tyrant", title: "Lord of Frosthold", hp: 1040, scale: 1.16, phases: 2, adds: ["knight", "crossbow"], music: "boss",
        banter: "Kneel before Frosthold, or be carved into a very handsome ice sculpture.",
        acts: [[{ k: "charge", speed: 760, dmg: 18, dur: 0.5 }, { k: "fan", n: 4, spread: 0.18, speed: 330, type: "orb", color: "rgba(170,235,255,.95)", dmg: 12, dur: 0.48 }, { k: "ring", n: 8, speed: 250, type: "orb", color: "rgba(170,235,255,.95)", dmg: 11, dur: 0.56 }],
          [{ k: "charge", speed: 840, dmg: 20, dur: 0.46 }, { k: "rain", n: 6, radius: 74, dmg: 15, dur: 0.56 }, { k: "fan", n: 6, spread: 0.16, speed: 340, type: "orb", color: "rgba(170,235,255,.95)", dmg: 12, dur: 0.46 }, { k: "summon", n: 2, dur: 0.44 }]] } },
    { name: "Cinderpeak Forge", kicker: "CHAPTER NINE", region: "Cinderpeak", music: "forge", theme: 8,
      story: "The road climbs into a smoking volcano. In a forge of living rock, Princess Isolde is guarded by a mountain that walks.",
      zoneNames: ["Ash Road", "Lava Bridge", "The Bellows", "The Molten Heart"],
      goals: ["Walk the ash road", "Cross the lava bridge", "Stoke out the bellows", "Defeat the Magma Golem"],
      waves: [["bomber", "brute", "mage"], ["bomber", "spider", "knight", "mage"], ["brute", "brute", "bomber", "knight"]],
      boss: { kind: "golem", name: "The Magma Golem", title: "Heart of the Forge", hp: 1160, scale: 1.36, phases: 2, adds: ["mage", "bomber"], music: "boss",
        banter: "...HRRRUMBLE... FIRE... MELT... KNIGHTS...",
        acts: [[{ k: "slam", dur: 0.66, radius: 165, dmg: 19 }, { k: "rain", n: 5, radius: 76, dmg: 16, dur: 0.6 }, { k: "fan", n: 4, spread: 0.18, speed: 290, type: "fire", dmg: 13, dur: 0.54 }],
          [{ k: "slam", dur: 0.58, radius: 180, dmg: 21 }, { k: "rain", n: 7, radius: 78, dmg: 16, dur: 0.56 }, { k: "fan", n: 6, spread: 0.16, speed: 310, type: "fire", dmg: 13, dur: 0.5 }, { k: "summon", n: 2, dur: 0.46 }]] },
      princess: { id: "isolde", name: "Princess Isolde", title: "The Fearless Princess", line: "About time! I was two minutes from punching my way out myself. The last two princesses are in the spire — go, go!" } },
    { name: "Cloudtop Armada", kicker: "CHAPTER TEN", region: "Cloudtop", music: "sky", theme: 9,
      story: "The road climbs onto the clouds themselves. Airships of the wizard's armada sail the sky, led by a storm griffin.",
      zoneNames: ["Sky Dock", "Deck of Sails", "The Rigging", "Griffin's Nest"],
      goals: ["Board the sky dock", "Fight across the deck", "Climb the rigging", "Defeat the Storm Griffin"],
      waves: [["imp", "imp", "crossbow"], ["thief", "cultist", "imp", "bomber"], ["knight", "cultist", "imp", "crossbow"]],
      boss: { kind: "griffin", name: "The Storm Griffin", title: "Admiral of the Armada", hp: 1220, scale: 1.32, phases: 2, adds: ["imp", "imp"], music: "boss",
        banter: "SCREEEE! The sky belongs to the wizard and to me. Fall, little knights! Fall!",
        acts: [[{ k: "charge", speed: 760, dmg: 18, dur: 0.5, tp: true }, { k: "fan", n: 6, spread: 0.16, speed: 360, type: "orb", color: "rgba(255,235,160,.95)", radius: 10, dmg: 11, dur: 0.5 }, { k: "ring", n: 9, speed: 260, type: "orb", color: "rgba(200,235,255,.95)", dmg: 11, dur: 0.56 }],
          [{ k: "charge", speed: 840, dmg: 20, dur: 0.46, tp: true }, { k: "rain", n: 6, radius: 72, dmg: 15, dur: 0.56 }, { k: "fan", n: 7, spread: 0.15, speed: 380, type: "orb", color: "rgba(255,235,160,.95)", radius: 10, dmg: 12, dur: 0.46 }, { k: "summon", n: 2, dur: 0.44 }]] } },
    { name: "Tideglass Grotto", kicker: "CHAPTER ELEVEN", region: "Tideglass", music: "grotto", theme: 12,
      story: "Below the cloud docks the road drops into a glowing sea cave. The wizard's tidewardens guard a drowned vault here, and something enormous is stirring in the water.",
      zoneNames: ["The Wet Stair", "Coral Gallery", "The Sunken Vault", "Tidewarden's Pool"],
      goals: ["Descend the wet stair", "Cross the coral gallery", "Break into the sunken vault", "Defeat the Tidewarden"],
      waves: [["lurker", "pearlguard", "hexer"], ["lurker", "lurker", "crossbow", "pearlguard"], ["pearlguard", "hexer", "cultist", "lurker", "crossbow"]],
      boss: { kind: "tidewarden", name: "The Tidewarden", title: "Keeper of the Grotto", hp: 1320, scale: 1.3, phases: 2, adds: ["lurker", "pearlguard"], music: "boss",
        banter: "The tide keeps what it takes, little knights. And it has taken YOU.",
        acts: [[{ k: "fan", n: 4, spread: 0.2, speed: 320, type: "orb", color: "rgba(120,225,245,.95)", radius: 12, dmg: 12, dur: 0.54 }, { k: "charge", speed: 720, dmg: 18, dur: 0.5 }, { k: "slam", dur: 0.6, radius: 155, dmg: 17 }, { k: "summon", n: 2, dur: 0.5 }],
          [{ k: "ring", n: 10, speed: 260, type: "orb", color: "rgba(120,225,245,.95)", dmg: 12, dur: 0.56 }, { k: "rain", n: 6, radius: 74, dmg: 15, dur: 0.58 }, { k: "fan", n: 6, spread: 0.16, speed: 340, type: "orb", color: "rgba(120,225,245,.95)", dmg: 12, dur: 0.48 }, { k: "charge", speed: 800, dmg: 20, dur: 0.46 }, { k: "summon", n: 2, dur: 0.46 }]] } },
    { name: "Gilded Foundry", kicker: "CHAPTER TWELVE", region: "Gilded Foundry", music: "foundry", theme: 13,
      story: "The cave opens onto a roaring brassworks. Hammers fall by themselves, furnaces glow without fire, and the foundry's engine has just noticed ten muddy knights.",
      zoneNames: ["The Brass Gate", "Gearworks Floor", "The Pouring Hall", "The Engine Room"],
      goals: ["Enter the brass gate", "Cross the gearworks floor", "Survive the pouring hall", "Defeat the Brass Automaton"],
      waves: [["clockwork", "clockwork", "bomber"], ["pearlguard", "clockwork", "bomber", "brute"], ["clockwork", "brute", "knight", "bomber"]],
      boss: { kind: "automaton", name: "The Brass Automaton", title: "Engine of the Foundry", hp: 1420, scale: 1.34, phases: 3, adds: ["clockwork", "bomber"], music: "boss",
        banter: "TOCK. TOCK. INTRUDERS DETECTED. PLEASE REMAIN STILL FOR MELTING.",
        acts: [[{ k: "volley", rows: 3, speed: 340, type: "fire", dmg: 13, dur: 0.54 }, { k: "slam", dur: 0.62, radius: 160, dmg: 18 }, { k: "fan", n: 4, spread: 0.18, speed: 320, type: "fire", dmg: 12, dur: 0.5 }],
          [{ k: "rain", n: 5, radius: 74, dmg: 15, dur: 0.58 }, { k: "charge", speed: 700, dmg: 19, dur: 0.5 }, { k: "volley", rows: 4, speed: 350, type: "fire", dmg: 13, dur: 0.5 }, { k: "summon", n: 2, dur: 0.48 }],
          [{ k: "ring", n: 10, speed: 270, type: "fire", dmg: 13, dur: 0.54 }, { k: "slam", dur: 0.54, radius: 175, dmg: 20 }, { k: "rain", n: 7, radius: 76, dmg: 16, dur: 0.54 }, { k: "charge", speed: 780, dmg: 21, dur: 0.46 }, { k: "summon", n: 2, dur: 0.44 }]] } },
    { name: "Duskmoth Garden", kicker: "CHAPTER THIRTEEN", region: "Duskmoth Garden", music: "garden", theme: 14,
      story: "Night falls soft and violet over a garden grown to monstrous size. Giant petals glow in the dark, and the Duskmoth Queen does not like visitors picking her flowers.",
      zoneNames: ["The Petal Gate", "Moonlit Walk", "The Glasshouse", "Moth Queen's Bower"],
      goals: ["Open the petal gate", "Walk the moonlit path", "Break the glasshouse", "Defeat the Duskmoth Queen"],
      waves: [["duskmoth", "duskmoth", "hexer"], ["duskmoth", "crossbow", "hound", "hexer"], ["duskmoth", "duskmoth", "bulwark", "hexer", "crossbow"]],
      boss: { kind: "mothqueen", name: "The Duskmoth Queen", title: "Sovereign of the Bower", hp: 1340, scale: 1.24, phases: 2, adds: ["duskmoth", "duskmoth"], music: "boss",
        banter: "Hush, little knights. The garden is so lovely at night. Stay a while... forever.",
        acts: [[{ k: "fan", n: 5, spread: 0.18, speed: 310, type: "orb", color: "rgba(215,150,255,.95)", dmg: 12, dur: 0.52 }, { k: "rain", n: 5, radius: 70, dmg: 14, dur: 0.6 }, { k: "summon", n: 2, dur: 0.5 }, { k: "ring", n: 8, speed: 250, type: "orb", color: "rgba(255,170,220,.95)", dmg: 11, dur: 0.54 }],
          [{ k: "fan", n: 7, spread: 0.14, speed: 340, type: "orb", color: "rgba(215,150,255,.95)", dmg: 13, dur: 0.46 }, { k: "rain", n: 7, radius: 74, dmg: 15, dur: 0.54 }, { k: "leap", dur: 0.5, radius: 160, dmg: 19 }, { k: "summon", n: 2, dur: 0.46 }, { k: "ring", n: 10, speed: 270, type: "orb", color: "rgba(255,170,220,.95)", dmg: 12, dur: 0.5 }]] } },
    { name: "Aurora Bastion", kicker: "CHAPTER FOURTEEN", region: "Aurora Bastion", music: "aurora", theme: 15,
      story: "The last road before the spire climbs a frozen fortress under a sky on fire with aurora light. Its sentinel has stood guard since the first star was hung.",
      zoneNames: ["The Frost Gate", "Starlight Rampart", "The Aurora Hall", "The Sentinel's Crown"],
      goals: ["Pass the frost gate", "Scale the starlight rampart", "Enter the aurora hall", "Defeat the Aurora Sentinel"],
      waves: [["shardling", "shardling", "wolf"], ["shardling", "clockwork", "pearlguard", "shardling"], ["shardling", "brute", "clockwork", "shardling", "pearlguard"]],
      boss: { kind: "sentinel", name: "The Aurora Sentinel", title: "Warden of the Bastion", hp: 1520, scale: 1.3, phases: 3, adds: ["shardling", "clockwork"], music: "boss",
        banter: "The sky itself stands guard here. Turn back, or be written in starlight.",
        acts: [[{ k: "fan", n: 5, spread: 0.17, speed: 340, type: "orb", color: "rgba(150,230,255,.95)", dmg: 12, dur: 0.5 }, { k: "charge", speed: 760, dmg: 19, dur: 0.46 }, { k: "volley", rows: 3, speed: 340, type: "orb", color: "rgba(180,240,255,.95)", dmg: 12, dur: 0.5 }],
          [{ k: "ring", n: 10, speed: 270, type: "orb", color: "rgba(150,230,255,.95)", dmg: 12, dur: 0.52 }, { k: "rain", n: 6, radius: 74, dmg: 15, dur: 0.56 }, { k: "leap", dur: 0.5, radius: 165, dmg: 19 }, { k: "summon", n: 2, dur: 0.46 }],
          [{ k: "fan", n: 7, spread: 0.14, speed: 360, type: "orb", color: "rgba(190,240,255,.95)", dmg: 13, dur: 0.44 }, { k: "rain", n: 8, radius: 76, dmg: 16, dur: 0.52 }, { k: "charge", speed: 820, dmg: 21, dur: 0.44 }, { k: "leap", dur: 0.46, radius: 175, dmg: 20 }, { k: "summon", n: 2, dur: 0.42 }]] } },
    { name: "Rookspire Gate", kicker: "CHAPTER FIFTEEN", region: "Rookspire", music: "spire", theme: 10,
      story: "The Rotten Spire looms ahead. Its gate is guarded by the wizard's most loyal husk — and Princess Celeste is held within.",
      zoneNames: ["The Long Stair", "Hall of Mirrors", "The Ember Gallery", "Rookspire Gate"],
      goals: ["Climb the long stair", "Break through the hall of mirrors", "Cross the ember gallery", "Defeat the Ashen Regent"],
      waves: [["cultist", "knight", "wolf"], ["cultist", "cultist", "crossbow", "brute"], ["knight", "knight", "mage", "crossbow"]],
      boss: { kind: "regent", name: "The Ashen Regent", title: "The Fallen Crown", hp: 1280, scale: 1.1, phases: 3, adds: ["grunt", "hound"], banter: "The crown was promised to me. You will not take it. Not while one ember still burns." },
      princess: { id: "celeste", name: "Princess Celeste", title: "The Starry Princess", line: "The wizard waits at the top of the spire with the Sun Crystal. He's gone mad with it — end this, brave knights." } },
    { name: "The Rotten Spire", kicker: "CHAPTER SIXTEEN", region: "The Rotten Spire", music: "spire", theme: 11,
      story: "The top of the tower. Lord Maledict holds the stolen Sun Crystal over a pit of purple fire — and he is very glad to see you.",
      zoneNames: ["The Shattered Hall", "Crystal Gallery", "The Starless Walk", "The Crystal Throne"],
      goals: ["Enter the shattered hall", "Cross the crystal gallery", "Walk the starless path", "Defeat Lord Maledict"],
      waves: [["cultist", "knight", "mage"], ["cultist", "bomber", "knight", "brute"], ["knight", "knight", "cultist", "cultist"]],
      boss: { kind: "wizard", name: "Lord Maledict", title: "The Rotten Court Wizard", hp: 1560, scale: 1.3, phases: 3, adds: ["cultist", "knight"], music: "wizard",
        banter: "Four little knights, come to crash my coronation! How wonderfully rude. Let me introduce you to my crystal!" } }
  ];

  var STORY = {
    intro: [
      { art: "feast", kicker: "ONCE UPON A TIME", title: "A Grand Celebration",
        text: "In the merry kingdom of Evercrown, four young knights stuff themselves with cake at the royal castle. Princess Poppy's birthday feast is in full swing." },
      { art: "steal", kicker: "SUDDENLY...", title: "The Crystal Vanishes",
        text: "CRASH! Lord Maledict, the royal birthday entertainer, storms the hall in a swirl of purple smoke. He snatches the Sun Crystal that keeps the kingdom bright — and cackles like a kettle." },
      { art: "princesses", kicker: "OH NO", title: "The Princesses Are Taken",
        text: "With a snap of his fingers the rotten wizard spirals away with all four princesses: Poppy, Rosalind, Isolde and Celeste. Grey clouds roll over the kingdom." },
      { art: "march", kicker: "AND SO...", title: "Four Knights Set Out",
        text: "Our heroes grab their weapons and charge out of the castle gates. To rescue the princesses they must cross sixteen lands, topple the wizard's champions and climb the Rotten Spire." }
    ],
    ending: [
      { art: "crystal", kicker: "THE CROWN IS BROKEN", title: "The Crystal Restored",
        text: "With a final flash, Lord Maledict's staff snaps in two. The Sun Crystal floats home to the castle, and warm golden light spills over Evercrown once more." },
      { art: "party", kicker: "EVER AFTER", title: "Knights of Evercrown",
        text: "The four princesses throw the biggest feast the kingdom has ever seen. Bards sing of the brave knights who crossed sixteen lands, toppled sixteen champions and came home for cake." },
      { art: "march", kicker: "CREDITS", title: "Crownbreakers",
        text: "An original storybook brawler. Starring Cinder, Marigold, Tide, Bramble, Turnip, Grum, Morrow, Marrow, Juniper and Sable. Every knight, champion, song and brushstroke is made in your browser." }
    ],
    credits: "Crownbreakers — an original storybook brawler. Starring Cinder, Marigold, Tide and Bramble. Art, music and code are made in your browser.",
  };

  var DIFFICULTY = {
    normal: { name: "Adventure", hp: 1, dmg: 1, gold: 1, xp: 1, desc: "The classic tale. A fair fight for four brave knights." },
    insane: { name: "Insane", hp: 1.35, dmg: 1.25, gold: 1.5, xp: 1.5, desc: "Foes are tougher and hit harder, but gold and experience pour in." }
  };

  /* Boss Rush: every champion in the kingdom, back to back, with a breather between each. */
  var RUSH = {
    name: "Boss Rush", kicker: "GAUNTLET OF CHAMPIONS", region: "Gauntlet", music: "wizard", theme: 11,
    order: ["taxman", "treant", "mirewitch", "hydra", "scorpion", "boarbaron", "yeti", "rimeknight", "golem", "griffin", "tidewarden", "automaton", "mothqueen", "sentinel", "regent", "wizard"],
    heal: 0.3, goldBase: 55, goldStep: 16, xpBase: 80, xpStep: 24
  };

  var ARENA = {
    name: "Trial Arena", kicker: "ENDLESS TRIAL", region: "Arena", music: "arena", theme: 0,
    unlockWave: 10, goldPerWave: 9, xpPerWave: 26,
    pools: [
      ["grunt", "thief", "archer", "lurker"],
      ["hound", "hexer", "imp", "pearlguard", "duskmoth"],
      ["bulwark", "bomber", "crossbow", "clockwork"],
      ["mage", "knight", "wolf", "shardling"],
      ["brute", "spider", "cultist", "clockwork", "pearlguard"]
    ],
    miniBossWave: 5,
    miniBosses: ["treant", "hydra", "yeti", "golem", "griffin", "tidewarden", "automaton", "mothqueen", "sentinel"]
  };

  /* Endless Horde: a survival mode with its own roster, elite packs and frequent champions. */
  var HORDE = {
    name: "Endless Horde", kicker: "HORDE SURVIVAL", region: "Tideglass", music: "horde", theme: 12,
    pools: [
      ["lurker", "grunt", "thief", "duskmoth"],
      ["pearlguard", "clockwork", "hound", "hexer", "imp"],
      ["shardling", "crossbow", "wolf", "bomber"],
      ["brute", "knight", "spider", "cultist", "pearlguard"]
    ],
    miniBossWave: 4,
    miniBosses: ["tidewarden", "automaton", "mothqueen", "sentinel", "golem", "griffin"],
    startFoes: 3, eliteWave: 4, goldPerWave: 12, xpPerWave: 34
  };

  window.CBContent = {
    ELEMENTS: ELEMENTS, KNIGHTS: KNIGHTS, WEAPONS: WEAPONS, SHIELDS: SHIELDS, PETS: PETS, SUPPLIES: SUPPLIES,
    UPGRADES: UPGRADES, STAT_INFO: STAT_INFO, ENEMIES: ENEMIES, STAGES: STAGES, STORY: STORY,
    DIFFICULTY: DIFFICULTY, ARENA: ARENA, RUSH: RUSH, HORDE: HORDE
  };

})();
