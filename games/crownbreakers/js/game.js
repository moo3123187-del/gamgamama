/* Crownbreakers — game logic, combat, stages and progression.
   Art lives in art.js (window.CBArt); music and effects in audio.js (window.CBAudio). */
(function () {
  "use strict";
  var Art = window.CBArt, A = window.CBAudio, C = window.CBContent;
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sign(v) { return v < 0 ? -1 : 1; }
  function rnd(a, b) { if (b == null) { b = a; a = 0; } return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function tx(el, v) { if (el && el.__t !== v) { el.__t = v; el.textContent = v; } }
  function wid(el, v) { var s = Math.round(v * 10) / 10 + "%"; if (el && el.__w !== s) { el.__w = s; el.style.width = s; } }
  function toggle(el, on) { if (el) el.classList.toggle("hidden", !on); }
  function fmtTime(t) { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ":" + (t % 60 < 10 ? "0" : "") + (t % 60); }

  var SAVE_KEY = "arcade.crownbreakers.v2", OLD_SAVE_KEY = "arcade.crownbreakers.v1";
  var ZONE_W = 1280, VH = 720, GROUND_TOP = Art.GROUND_TOP, GROUND_BOT = Art.GROUND_BOT;

  /* ------------------------------------------------------------ content */
  var KNIGHTS = [
    { id: "bramble", name: "Bramble", title: "The Briar Blade", weapon: "sword", style: "Balanced",
      desc: "A steady swordhand with a good mix of reach, pace and staying power.",
      special: { name: "Whirlwind", desc: "A wide spinning cut that launches everything nearby.", cost: 38 },
      hp: 112, dmg: 19, speed: 280, reach: 118, mana: 100, pips: { Power: 3, Speed: 3, Vitality: 3 } },
    { id: "cinder", name: "Cinder", title: "The Ember Duelist", weapon: "twin", style: "Swift",
      desc: "Twin daggers and quick feet. Hit first, hit often and roll clear.",
      special: { name: "Flame Dash", desc: "Blaze through enemies in a line, leaving fire in your wake.", cost: 34 },
      hp: 96, dmg: 15.5, speed: 314, reach: 102, mana: 96, pips: { Power: 2, Speed: 5, Vitality: 2 } },
    { id: "marigold", name: "Marigold", title: "The Golden Bulwark", weapon: "hammer", style: "Heavy",
      desc: "A patient warhammer knight. Slow swings, but every hit lands like a bell.",
      special: { name: "Quake Slam", desc: "Crush the ground and launch every foe around you.", cost: 44 },
      hp: 134, dmg: 25, speed: 252, reach: 124, mana: 90, pips: { Power: 5, Speed: 2, Vitality: 4 } },
    { id: "tide", name: "Tide", title: "The Riptide Lancer", weapon: "spear", style: "Reach",
      desc: "A long spear and flowing footwork. Keep foes at the tip and sweep the lane.",
      special: { name: "Riptide", desc: "Send a rolling wave of water through the whole lane.", cost: 38 },
      hp: 104, dmg: 20, speed: 292, reach: 146, mana: 108, pips: { Power: 3, Speed: 4, Vitality: 2 } }
  ];

  var STAGES = [
    { name: "Thornwood Trail", kicker: "CHAPTER ONE", music: "stage0", bg: 0,
      zoneNames: ["The Old Road", "Bramble Hollow", "Tollgate Yard", "Tollhouse Gate"],
      goals: ["Push down the old road", "Clear the bramble ambush", "Break the tollgate guard", "Defeat the Gilded Taxman"],
      waves: [["grunt", "grunt", "archer"], ["grunt", "hound", "grunt", "archer"], ["bulwark", "grunt", "archer", "hexer"]],
      boss: { kind: "taxman", name: "The Gilded Taxman", title: "Tollkeeper of Thornwood", hp: 560, scale: 1.02 },
      adds: ["grunt", "grunt"] },
    { name: "Moonshade Bridge", kicker: "CHAPTER TWO", music: "stage1", bg: 1,
      zoneNames: ["Bridgefoot", "Moonlit Span", "The Toll Arch", "Mirewitch's Perch"],
      goals: ["Step onto the bridge", "Hold the moonlit span", "Break the toll arch", "Defeat the Mirewitch"],
      waves: [["grunt", "grunt", "hexer"], ["archer", "hound", "hound", "archer"], ["hexer", "bulwark", "grunt", "grunt"]],
      boss: { kind: "mirewitch", name: "The Mirewitch", title: "Keeper of the Lantern Bridge", hp: 620, scale: 1.04 },
      adds: ["hound", "hound"] },
    { name: "Siege Courtyard", kicker: "CHAPTER THREE", music: "stage2", bg: 2,
      zoneNames: ["The Breach", "Banner Yard", "Catapult Row", "The Boar's Gate"],
      goals: ["Push through the breach", "Hold the banner yard", "Silence the catapults", "Defeat the Boar Baron"],
      waves: [["grunt", "grunt", "grunt", "archer"], ["bulwark", "hexer", "archer"], ["hound", "hound", "bulwark", "archer", "grunt"]],
      boss: { kind: "boarbaron", name: "The Boar Baron", title: "Warden of the Siege", hp: 700, scale: 1.08 },
      adds: ["grunt", "archer"] },
    { name: "Throne of Ashes", kicker: "CHAPTER FOUR", music: "stage3", bg: 3,
      zoneNames: ["The Cinder Hall", "Gallery of Kings", "The Burning Stair", "Throne of Ashes"],
      goals: ["Enter the Ashen Keep", "Cross the gallery of kings", "Climb the burning stair", "Defeat the Ashen Regent"],
      waves: [["bulwark", "hexer", "archer"], ["grunt", "grunt", "hound", "hound", "archer"], ["hexer", "hexer", "bulwark", "grunt", "grunt"]],
      boss: { kind: "regent", name: "The Ashen Regent", title: "The Fallen Crown", hp: 840, scale: 1.1 },
      adds: ["grunt", "hound"] }
  ];

  var UPGRADES = [
    { id: "damage", name: "Damage", icon: "⚔", desc: "Every knight hits 8% harder per level.", costs: [24, 42, 68, 100, 145] },
    { id: "vitality", name: "Vitality", icon: "♥", desc: "Each knight gains 15 more health per level.", costs: [20, 36, 58, 86, 124] },
    { id: "focus", name: "Focus", icon: "✦", desc: "Gain 10 more mana and faster mana regen per level.", costs: [20, 36, 58, 86, 124] },
    { id: "fortune", name: "Fortune", icon: "●", desc: "Earn 10% more gold from every source per level.", costs: [18, 32, 52, 78, 112] }
  ];

  var ENEMY = {
    grunt: { name: "Brigand", hp: 46, speed: 118, dmg: 10, range: 82, windup: 0.42, attackDur: 0.24, cd: 0.95, score: 100, xp: 20, scale: 0.96, lane: 40, weight: 0 },
    archer: { name: "Fox Archer", hp: 34, speed: 96, dmg: 9, range: 420, windup: 0.62, attackDur: 0.22, cd: 1.7, score: 130, xp: 24, scale: 0.96, lane: 64, weight: 0 },
    bulwark: { name: "Shield Brute", hp: 96, speed: 72, dmg: 16, range: 100, windup: 0.62, attackDur: 0.26, cd: 1.35, score: 200, xp: 34, scale: 1.06, lane: 42, weight: 1 },
    hexer: { name: "Bog Hexer", hp: 40, speed: 88, dmg: 11, range: 460, windup: 0.56, attackDur: 0.22, cd: 1.9, score: 180, xp: 30, scale: 0.98, lane: 70, weight: 0 },
    hound: { name: "Briar Hound", hp: 30, speed: 190, dmg: 8, range: 220, windup: 0.32, attackDur: 0.3, cd: 1.25, score: 110, xp: 20, scale: 0.92, lane: 38, weight: 0 }
  };

  /* Campaign data comes from content.js; these rebindings replace the short starter lists above. */
  KNIGHTS = C.KNIGHTS; STAGES = C.STAGES; UPGRADES = C.UPGRADES; ENEMY = C.ENEMIES;
  var ELEMENTS = C.ELEMENTS, WEAPONS = C.WEAPONS, SHIELDS = C.SHIELDS, PETS = C.PETS, SUPPLIES = C.SUPPLIES, STAT_INFO = C.STAT_INFO, STORY = C.STORY, DIFFICULTY = C.DIFFICULTY, ARENA = C.ARENA, RUSH = C.RUSH, HORDE = C.HORDE;
  var NSTAGES = STAGES.length, LAST_STAGE = NSTAGES - 1, MAX_LEVEL = 40;
  var PRINCESS_IDS = ["poppy", "rosalind", "isolde", "celeste"];
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function weaponById(id) { return id ? byId(WEAPONS, id) : null; }
  function shieldById(id) { return id ? byId(SHIELDS, id) : null; }
  function petById(id) { return id ? byId(PETS, id) : null; }
  function knightIndex(id) { for (var i = 0; i < KNIGHTS.length; i++) if (KNIGHTS[i].id === id) return i; return 0; }
  function xpNeedFor(lvl) { return Math.round(60 * Math.pow(lvl, 1.32) + 35); }
  function starterHero() { return { lvl: 1, xp: 0, str: 0, mag: 0, def: 0, agi: 0, points: 0, weapon: "", shield: "", pet: "" }; }
  function defaultProfile() {
    var heroes = {};
    for (var i = 0; i < KNIGHTS.length; i++) if (KNIGHTS[i].unlock.type === "default") heroes[KNIGHTS[i].id] = starterHero();
    var cleared = []; for (var j = 0; j < NSTAGES; j++) cleared.push(false);
    return { v: 3, knight: 0, unlockedStage: 0, currentStage: 0, cleared: cleared,
      upgrades: { damage: 0, vitality: 0, focus: 0, fortune: 0 }, gold: 0, bestScore: 0, bestCombo: 0, totalKos: 0, wins: 0,
      heroes: heroes, ownedWeapons: [], ownedShields: [], ownedPets: [], inventory: { feather: 0 },
      princesses: [false, false, false, false], completed: false, seenIntro: false, insane: false,
      options: { shake: true, numbers: true }, arenaBest: 0, rushBest: 0, hordeBest: 0, p2: { on: false, knight: 1 } };
  }
  function sanitizeHero(h) {
    var o = starterHero(); if (!h || typeof h !== "object") return o;
    o.lvl = clamp(parseInt(h.lvl, 10) || 1, 1, MAX_LEVEL); o.xp = Math.max(0, parseInt(h.xp, 10) || 0);
    o.str = clamp(parseInt(h.str, 10) || 0, 0, 99); o.mag = clamp(parseInt(h.mag, 10) || 0, 0, 99);
    o.def = clamp(parseInt(h.def, 10) || 0, 0, 99); o.agi = clamp(parseInt(h.agi, 10) || 0, 0, 99);
    o.points = clamp(parseInt(h.points, 10) || 0, 0, 99);
    o.weapon = weaponById(h.weapon) ? h.weapon : ""; o.shield = shieldById(h.shield) ? h.shield : ""; o.pet = petById(h.pet) ? h.pet : "";
    return o;
  }
  function sanitizeProfile(d) {
    if (!d || typeof d !== "object") return null;
    var p = defaultProfile();
    p.knight = clamp(parseInt(d.knight, 10) || 0, 0, KNIGHTS.length - 1);
    p.unlockedStage = clamp(parseInt(d.unlockedStage, 10) || 0, 0, LAST_STAGE);
    p.currentStage = clamp(parseInt(d.currentStage, 10) || 0, 0, p.unlockedStage);
    p.gold = Math.max(0, parseInt(d.gold, 10) || 0);
    p.bestScore = Math.max(0, parseInt(d.bestScore, 10) || 0); p.bestCombo = Math.max(0, parseInt(d.bestCombo, 10) || 0);
    p.totalKos = Math.max(0, parseInt(d.totalKos, 10) || 0); p.wins = Math.max(0, parseInt(d.wins, 10) || 0);
    p.arenaBest = Math.max(0, parseInt(d.arenaBest, 10) || 0);
    p.rushBest = clamp(parseInt(d.rushBest, 10) || 0, 0, RUSH ? RUSH.order.length : 16);
    p.hordeBest = Math.max(0, parseInt(d.hordeBest, 10) || 0);
    if (d.p2 && typeof d.p2 === "object") { p.p2.on = !!d.p2.on; p.p2.knight = clamp(parseInt(d.p2.knight, 10) || 1, 0, KNIGHTS.length - 1); }
    if (Array.isArray(d.cleared)) {
      /* Saves written by the 12-chapter campaign stored cleared[] by old index. Four new chapters
         were slotted in before Rookspire Gate, so old slots 10 and 11 are now 14 and 15. */
      if ((d.v || 2) < 3 && d.cleared.length === 12) {
        var oldGate = !!d.cleared[10], oldSpire = !!d.cleared[11];
        for (var oi = 0; oi < NSTAGES; oi++) p.cleared[oi] = oi < 10 ? !!d.cleared[oi] : oi === 14 ? oldGate : oi === 15 ? oldSpire : false;
        if (p.unlockedStage >= 10) p.unlockedStage = Math.min(LAST_STAGE, p.unlockedStage + 4);
        if (p.currentStage >= 10) p.currentStage = Math.min(p.unlockedStage, p.currentStage + 4);
        if (p.completed) { for (var cj = 0; cj < NSTAGES; cj++) if (cj < 10 || cj >= 14) p.cleared[cj] = true; p.unlockedStage = LAST_STAGE; }
      } else for (var i = 0; i < NSTAGES; i++) p.cleared[i] = !!d.cleared[i];
    }
    if (d.upgrades) for (var k in p.upgrades) p.upgrades[k] = clamp(parseInt(d.upgrades[k], 10) || 0, 0, 7);
    if (d.heroes && typeof d.heroes === "object") for (var hid in d.heroes) { var idx = knightIndex(hid); if (KNIGHTS[idx] && KNIGHTS[idx].id === hid) p.heroes[hid] = sanitizeHero(d.heroes[hid]); }
    for (var di = 0; di < KNIGHTS.length; di++) if (KNIGHTS[di].unlock.type === "default" && !p.heroes[KNIGHTS[di].id]) p.heroes[KNIGHTS[di].id] = starterHero();
    var wi, si, pi;
    if (Array.isArray(d.ownedWeapons)) for (wi = 0; wi < d.ownedWeapons.length; wi++) if (weaponById(d.ownedWeapons[wi]) && p.ownedWeapons.indexOf(d.ownedWeapons[wi]) < 0) p.ownedWeapons.push(d.ownedWeapons[wi]);
    if (Array.isArray(d.ownedShields)) for (si = 0; si < d.ownedShields.length; si++) if (shieldById(d.ownedShields[si]) && p.ownedShields.indexOf(d.ownedShields[si]) < 0) p.ownedShields.push(d.ownedShields[si]);
    if (Array.isArray(d.ownedPets)) for (pi = 0; pi < d.ownedPets.length; pi++) if (petById(d.ownedPets[pi]) && p.ownedPets.indexOf(d.ownedPets[pi]) < 0) p.ownedPets.push(d.ownedPets[pi]);
    for (var hid2 in p.heroes) { var hr = p.heroes[hid2]; if (hr.weapon && p.ownedWeapons.indexOf(hr.weapon) < 0) hr.weapon = ""; if (hr.shield && p.ownedShields.indexOf(hr.shield) < 0) hr.shield = ""; if (hr.pet && p.ownedPets.indexOf(hr.pet) < 0) hr.pet = ""; }
    if (d.inventory) p.inventory.feather = clamp(parseInt(d.inventory.feather, 10) || 0, 0, 3);
    if (Array.isArray(d.princesses)) for (var qi = 0; qi < 4; qi++) p.princesses[qi] = !!d.princesses[qi];
    p.completed = !!d.completed; p.seenIntro = !!d.seenIntro; p.insane = !!d.insane;
    if (d.options) { p.options.shake = d.options.shake !== false; p.options.numbers = d.options.numbers !== false; }
    if (!p.heroes[KNIGHTS[p.knight].id]) { p.knight = 0; for (var fi = 0; fi < KNIGHTS.length; fi++) if (p.heroes[KNIGHTS[fi].id]) { p.knight = fi; break; } }
    return p;
  }
  function migrateV1(d) {
    if (!d || typeof d !== "object") return null;
    var p = defaultProfile();
    p.knight = clamp(parseInt(d.knight, 10) || 0, 0, 3);
    /* The first four-chapter campaign: Thornwood Trail, Moonshade Bridge, Siege Courtyard and Throne of Ashes.
       Their chapters live on as stages 0, 2, 5 and 14 in the sixteen-chapter campaign. */
    var oldToNew = [0, 2, 5, 14], cleared = d.cleared || [], openOld = clamp(parseInt(d.unlockedStage, 10) || 0, 0, 4), openNew = 0, lastDone = -1;
    for (var i = 0; i < 4 && i < cleared.length; i++) if (cleared[i]) { p.cleared[oldToNew[i]] = true; lastDone = Math.max(lastDone, oldToNew[i]); }
    if (openOld >= 1) openNew = openOld === 1 ? 1 : openOld === 2 ? 3 : openOld === 3 ? 6 : 15;
    if (lastDone >= 0) openNew = Math.max(openNew, Math.min(LAST_STAGE, lastDone + 1));
    p.unlockedStage = clamp(openNew, 0, LAST_STAGE);
    p.currentStage = clamp(parseInt(d.currentStage, 10) || 0, 0, p.unlockedStage);
    p.gold = Math.max(0, parseInt(d.gold, 10) || 0); p.bestScore = Math.max(0, parseInt(d.bestScore, 10) || 0);
    p.bestCombo = Math.max(0, parseInt(d.bestCombo, 10) || 0); p.totalKos = Math.max(0, parseInt(d.totalKos, 10) || 0); p.wins = Math.max(0, parseInt(d.wins, 10) || 0);
    if (d.upgrades) for (var k in p.upgrades) p.upgrades[k] = clamp(parseInt(d.upgrades[k], 10) || 0, 0, 7);
    return p;
  }
  function loadProfile() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (raw) { var d = JSON.parse(raw); return sanitizeProfile(d); }
      var old = localStorage.getItem(OLD_SAVE_KEY);
      if (old) { var o = migrateV1(JSON.parse(old)); if (o) { profile = o; saveProfile(); return o; } }
      return null;
    } catch (e) { return null; }
  }
  function saveProfile() { try { profile.v = 3; localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); } catch (e) {} }
  function hasSave() { return !!loadProfile(); }
  function knightArt(i) { var k = KNIGHTS[i] || KNIGHTS[0]; return { id: k.id, weapon: k.weapon }; }
  function heroRec(id) { if (!profile.heroes[id]) profile.heroes[id] = starterHero(); return profile.heroes[id]; }
  function heroUnlocked(k) { return k.unlock.type === "default" || !!profile.heroes[k.id]; }
  function unlockedKnightList() { var out = []; for (var i = 0; i < KNIGHTS.length; i++) if (heroUnlocked(KNIGHTS[i])) out.push(i); return out; }
  function computeStats(idx) {
    var k = KNIGHTS[idx] || KNIGHTS[0], h = profile.heroes[k.id] || starterHero(), up = profile.upgrades || {};
    var w = weaponById(h.weapon), sh = shieldById(h.shield), pet = petById(h.pet), el = ELEMENTS[k.element] || ELEMENTS.fire;
    var lvl = h.lvl || 1, xpNeed = xpNeedFor(lvl);
    var hp = Math.round(k.base.hp + 7 * (h.def || 0) + 15 * (up.vitality || 0) + (sh && sh.hp ? sh.hp : 0));
    var mana = Math.round(k.base.mana + 2.5 * (h.mag || 0) + 10 * (up.focus || 0) + (pet && pet.fx === "mana" ? 15 : 0) + (w && (w.mana || (w.id === "pilgrim_staff" ? 15 : 0)) ? (w.mana || 15) : 0));
    var dmg = (k.base.dmg + 2.2 * (h.str || 0)) * (1 + 0.08 * (up.damage || 0)) * (w ? w.dmg : 1) * (sh ? sh.dmg : 1) * (pet && pet.fx === "damage" ? 1.12 : 1) * (pet && pet.fx === "crit2" ? 1.08 : 1);
    var speed = (k.base.speed + 1.8 * (h.agi || 0)) * (w ? w.speed : 1) * (sh && sh.speed ? 1 + sh.speed / 100 : 1);
    var crit = 4 + 0.5 * (h.str || 0) + (w ? w.crit || 0 : 0) + (pet && pet.fx === "crit" ? 10 : 0) + (pet && pet.fx === "crit2" ? 15 : 0);
    var spellPower = 1 + 0.03 * (h.mag || 0) + (w && (w.spell || (w.id === "pilgrim_staff" ? 0.10 : 0)) ? (w.spell || 0.10) : 0);
    var defense = Math.max(0.35, 1 - 0.007 * (h.def || 0) - (pet && pet.fx === "armor" ? 0.10 : 0) - (pet && pet.fx === "armor2" ? 0.16 : 0));
    var manaRegen = 9 + 0.4 * (h.mag || 0) + 3 * (up.focus || 0) + (pet && pet.fx === "mana" ? 3 : 0);
    var goldMult = (1 + 0.1 * (up.fortune || 0)) * (pet && pet.fx === "gold" ? 1.15 : 1);
    return { level: lvl, xp: h.xp || 0, xpNeed: xpNeed, points: h.points || 0, stats: h, hp: hp, mana: mana, dmg: dmg, speed: speed,
      reach: k.base.reach + (w ? w.reach || 0 : 0), manaRegen: manaRegen, crit: crit, spellPower: spellPower, defense: defense,
      blockPct: sh ? sh.block : 40, goldMult: goldMult, xpMult: pet && pet.fx === "xp" ? 1.15 : pet && pet.fx === "xp2" ? 1.20 : 1, regen: pet && pet.fx === "regen" ? 1.2 : pet && pet.fx === "regen2" ? 2.0 : 0,
      revivePet: !!(pet && pet.fx === "revive"), leech: pet && pet.fx === "leech" ? 0.06 : 0, attackSpeed: (1 + 0.008 * (h.agi || 0)) * (pet && pet.fx === "speed" ? 1.10 : 1), weaponType: w ? w.type : k.weapon, shieldId: sh ? sh.id : "", petId: pet ? pet.id : "",
      weapon: w, shield: sh, pet: pet, element: k.element, elementName: el.name };
  }
  function checkUnlocks() {
    var gained = [];
    for (var i = 0; i < KNIGHTS.length; i++) {
      var k = KNIGHTS[i]; if (k.unlock.type === "default" || profile.heroes[k.id]) continue;
      var u = k.unlock, ok = false;
      if (u.type === "stage") ok = !!profile.cleared[u.stage];
      else if (u.type === "arena") ok = (profile.arenaBest || 0) >= u.value;
      else if (u.type === "win") ok = !!profile.completed;
      if (ok) { profile.heroes[k.id] = starterHero(); gained.push(k); }
    }
    return gained;
  }

  /* ------------------------------------------------------------ ally bot */
  var ALLY_KEY = "crownbreakers.ally";
  var allyOn = true, BOT = null;
  try { allyOn = localStorage.getItem(ALLY_KEY) !== "0"; } catch (e) {}

  function makeBot() {
    if (!allyOn || !P || P2) { BOT = null; return; }
    var pi = KNIGHTS.indexOf(P.k);
    if (pi < 0) pi = profile.knight || 0;
    var bi = pi;
    for (var off = 1; off <= KNIGHTS.length; off++) { var cand = (pi + off) % KNIGHTS.length; if (heroUnlocked(KNIGHTS[cand])) { bi = cand; break; } }
    var k = KNIGHTS[bi], bs = computeStats(bi);
    BOT = { k: k, id: k.id, isAlly: true, x: clamp(P.x - P.facing * 84, ZONE_W * S.zone + 40, ZONE_W * (S.zone + 1) - 40), y: clamp(P.y + 24, GROUND_TOP + 26, GROUND_BOT - 8), z: 0, facing: P.facing,
      state: "idle", stateT: 0, attackKind: "light", attackStep: 0, hitDone: false, hitTarget: null, runPhase: 0, seed: 3.4, scale: 0.92, flash: 0,
      cool: 0.5, combo: 0, vx: 0, dmg: bs.dmg * 0.62, wtype: bs.weaponType, shieldId: bs.shieldId, petId: bs.petId, spellCd: 2.2 };
  }
  function updateBot(dt) {
    if (!allyOn) { BOT = null; return; }
    if (!P) return;
    if (!BOT) makeBot();
    if (!BOT) return;
    var b = BOT;
    b.stateT += dt; b.flash = Math.max(0, b.flash - dt); b.cool = Math.max(0, b.cool - dt); if (b.spellCd > 0) b.spellCd -= dt;
    var zs = S.zone * ZONE_W, left = zs + 40, right = zs + ZONE_W - 40;
    /* Ally revive: run to a fallen player and pull them back up. */
    if (S.reviveT > 0 && S.reviveNeedAlly) {
      var rdx = P.x - b.x, rdy = P.y - b.y, rdm = Math.hypot(rdx, rdy) || 1;
      b.facing = rdx >= 0 ? 1 : -1; b.state = "run"; b.runPhase += dt * 11;
      if (rdm > 74) { var rsp = b.k.speed * 1.25; b.x += rdx / rdm * rsp * dt; b.y += rdy / rdm * rsp * dt; b.x = clamp(b.x, zs + 40, zs + ZONE_W - 40); b.y = clamp(b.y, GROUND_TOP + 26, GROUND_BOT - 10); }
      else { S.reviveT -= dt; if (Math.random() < dt * 8) burst(P.x, P.y - 40, 40, Art.KSTYLE[b.id].accent, 2, "star", 0.6); if (S.reviveT <= 0) revivePlayer(); }
      return;
    }
    if (P.dead) return;
    if (S.finishT > 0) { b.state = "victory"; b.vx = 0; return; }
    if ((S.zonePhase === "cleared" || S.finishT > 0) && S.zone < 3) right = zs + ZONE_W + 40;

    var target = null, bestD = 1e9;
    eachTarget(function (e) {
      if (!e || e.dead) return;
      var dx = Math.abs(e.x - b.x), dy = Math.abs(e.y - b.y);
      if (dy > 150) return;
      var d = dx + dy * 0.7;
      if (dx < 640 && d < bestD) { bestD = d; target = e; }
    });

    if (b.state === "cast") {
      if (!b.hitDone && b.stateT >= 0.2) {
        b.hitDone = true; var cg = b.hitTarget;
        if (cg && !cg.dead) projectiles.push({ x: b.x + b.facing * 40, y: b.y, z: 40, vx: b.facing * 520, vy: (cg.y - b.y) * 0.35, type: "orb", radius: 12, dmg: b.dmg * 1.5, owner: "player", pierce: false, hitList: [], life: 1.5, maxLife: 1.5, color: Art.KSTYLE[b.id].accent });
        burst(b.x + b.facing * 34, b.y - 56, 40, Art.KSTYLE[b.id].accent, 6, "star", 0.8); if (A) A.sfx("spellcast", { pitch: 1.2 });
      }
      if (b.stateT >= 0.46) { b.state = "idle"; b.stateT = 0; b.cool = 0.25; }
      return;
    }
    if (b.state === "attack") {
      var heavy = b.attackKind === "heavy";
      var hitAt = heavy ? 0.33 : 0.115 + b.attackStep * 0.012, dur = heavy ? 0.62 : 0.36;
      if (!b.hitDone && b.stateT >= hitAt) {
        b.hitDone = true;
        var t = b.hitTarget;
        if (t && !t.dead && Math.abs(t.x - b.x) < (heavy ? 152 : b.k.reach + 22) && Math.abs(t.y - b.y) < 80) {
          damageEnemy(t, b.dmg * (heavy ? 1.75 : 1), { kind: heavy ? "heavy" : "light", dir: b.facing, launch: heavy });
          slashFx(b.x + b.facing * 26, b.y, b.facing, heavy ? 118 : 92, Art.KSTYLE[b.id].accent, heavy ? 16 : 11);
          b.flash = 0.06;
        }
      }
      b.x += b.vx * dt; b.vx *= Math.exp(-8 * dt);
      b.x = clamp(b.x, left, right);
      if (b.stateT >= dur) {
        b.combo = (b.combo + 1) % 3;
        b.state = "idle"; b.stateT = 0;
        b.cool = heavy ? 0.55 : 0.2;
      }
      return;
    }

    if (target && b.cool <= 0 && b.spellCd <= 0 && Math.abs(target.x - b.x) > 150 && Math.abs(target.x - b.x) < 520 && Math.abs(target.y - b.y) < 76) {
      b.state = "cast"; b.stateT = 0; b.hitDone = false; b.hitTarget = target; b.facing = target.x >= b.x ? 1 : -1; b.spellCd = 2.9 + Math.random() * 0.9;
      ring(b.x + b.facing * 26, b.y - 2, Art.KSTYLE[b.id].accent, 46);
      return;
    }
    var wantX, wantY, moving = false;
    if (target) {
      var side = b.x <= target.x ? -1 : 1;
      var inReach = Math.abs(target.x - b.x) < (b.k.reach - 4) && Math.abs(target.y - b.y) < 64;
      b.facing = target.x >= b.x ? 1 : -1;
      if (inReach) {
        wantX = b.x; wantY = b.y;
        if (b.cool <= 0) {
          b.state = "attack"; b.stateT = 0; b.hitDone = false; b.hitTarget = target;
          b.attackKind = b.combo === 2 ? "heavy" : "light";
          b.attackStep = b.combo === 2 ? 0 : b.combo;
          b.vx = b.facing * (b.attackKind === "heavy" ? 92 : 70);
          if (A) A.sfx(b.attackKind === "heavy" ? "swing2" : "swing", { pitch: 1.18 });
          return;
        }
      } else {
        wantX = target.x + side * b.k.reach * 0.72;
        wantY = clamp(target.y + 10, GROUND_TOP + 26, GROUND_BOT - 10);
        moving = Math.abs(wantX - b.x) > 5 || Math.abs(wantY - b.y) > 5;
      }
    } else {
      /* follow the player a few steps behind */
      wantX = clamp(P.x - P.facing * 86, left, right);
      wantY = clamp(P.y + 22, GROUND_TOP + 26, GROUND_BOT - 10);
      moving = Math.abs(wantX - b.x) > 6 || Math.abs(wantY - b.y) > 6;
      if (moving && Math.abs(wantX - b.x) > 12) b.facing = wantX > b.x ? 1 : -1;
    }
    if (moving) {
      var dxm = wantX - b.x, dym = wantY - b.y, dm = Math.hypot(dxm, dym) || 1;
      if (dm > 560) {
        b.x = clamp(P.x - P.facing * 86, left, right);
        b.y = clamp(P.y + 22, GROUND_TOP + 26, GROUND_BOT - 10);
        burst(b.x, b.y - 30, 26, "#ffe9c4", 6, "star", 0.8); ring(b.x, b.y - 2, Art.KSTYLE[b.id].accent, 50);
      } else {
        var sp = b.k.speed * (target ? 1 : 1.1) * Math.min(1, dm / 40 + 0.25);
        b.x += dxm / dm * sp * dt; b.y += dym / dm * sp * dt;
      }
      b.x = clamp(b.x, left, right); b.y = clamp(b.y, GROUND_TOP + 26, GROUND_BOT - 10);
      b.state = "run"; b.runPhase += dt * 11;
    } else if (b.state !== "idle") {
      b.state = "idle"; b.stateT = 0;
    }
  }
  function syncAllyBtn() {
    var btn = document.getElementById("allyToggle");
    if (!btn) return;
    btn.textContent = "Ally bot: " + (allyOn ? "On" : "Off");
    btn.setAttribute("aria-pressed", allyOn ? "true" : "false");
  }

  /* ------------------------------------------------------------ runtime state */
  var S = {
    ready: false, screen: "title", howReturn: "title", howFromPause: false, paused: false, time: 0,
    touchMode: false, touchOn: false, selKnight: 0, selectKeep: false, mapSel: 0,
    stageIdx: 0, zone: 0, zonePhase: "idle", stageTime: 0, gameTime: 0, camX: 0, camTX: 0,
    runGold: 0, score: 0, combo: 0, comboT: 0, maxCombo: 0, kos: 0, hits: 0, dealt: 0,
    shake: 0, hitStop: 0, slowmo: 1, slowmoT: 0, finishT: 0, deadT: 0, stageCleared: false,
    goT: 0, bannerT: 0, hintT: 0, flashA: 0, god: false, bossIntro: 0, zoneBanner: 0,
    waveT: 0, lastRank: "A", results: null, transitionT: 0,
    intro: 0, introDur: 2.3, introOut: 0, introCamFrom: 0, introLanded: false,
    bossCardT: 0, bossCardDur: 1.95, bossCardOut: 0, bossCardSeen: false, comboRankIdx: 0,
    arena: false, arenaWave: 0, arenaXp: 0, rush: false, rushIdx: 0, rushDefeated: 0, rushXp: 0, horde: false, hordeWave: 0, hordeXp: 0, reviveT: 0, reviveNeedAlly: false, ult: null, ultAcc: 0, storyNext: null, cut: null,
    heroReturn: "map", shopReturn: "map", optReturn: "title", heroSel: 0, shopTab: "weapons", pauseFrom: "playing", newUnlocks: [],
    stageXp: 0, stageLvlBefore: 1, stageLevelUps: 0, debugUnlock: false, mapInfo: null
  };
  var profile = loadProfile() || defaultProfile();
  var P = null, P2 = null, ACT1 = null, ACT2 = null, boss = null, coopReviveT = 0;
  var enemies = [], props = [], pickups = [], projectiles = [], hazards = [], particles = [], popups = [], slashes = [];
  var keys = {}, keys2 = {}, p2Block = false;
  var touchMove = { x: 0, y: 0, active: false, id: null };
  var canvas = $("game"), ctx = canvas.getContext("2d");
  var VW = 1280, sx = 1, sy = 1;
  var ui = {};

  var EL = {};
  ["hud","title","select","map","how","pause","results","gameover","victory","touch","muteBtn","banner","bannerTitle","bannerSub",
   "startBtn","continueBtn","howBtn","titleBest","selectBack","knightCards","selectHint","confirmKnight","mapBackBtn","mapGold",
   "mapNodes","mapMarker","campKnight","campPortrait","campKnightName","campKnightTitle","upgradeList","toBattleBtn","howClose",
   "resumeBtn","pauseHowBtn","restartBtn","quitBtn","pauseSub","resTitle","resRank","resQuip","resTime","resKos","resCombo","resGold","resScore",
   "resNextBtn","resReplayBtn","retryBtn","goQuitBtn","overSub","vicStats","vicCampBtn","vicTitleBtn",
   "hudEmblem","hudKnightName","hudLevel","hpFill","hpText","manaFill","manaText","xpFill","stageName","objectiveText","zonePips",
   "goldText","scoreText","comboWrap","comboNum","comboFill","bossBar","bossTitle","bossName","bossFill","goPrompt","hintBar",
   "intro","introKicker","introTitle","introZone","introGoal","introStory","bossCard","bossCardTitle","bossCardName","bossCardSub",
   "flash","stick","stickKnob","tDodge","tJump","tMagic","tHeavy","tLight","tBlock","tBurst","tUlt",
   "arenaBtn","hordeBtn","optBtn","diffToggle","titleFeats",
   "cutscene","cutCanvas","cutKicker","cutTitle","cutText","cutNext","cutSkip","cutStep",
   "storyCard","storyCanvas","storyKicker","storyTitle","storyText","storyNext","storyTag",
   "hero","heroClose","heroPortrait","heroName","heroTitle","heroTabs","heroLevel","heroXpFill","heroXpText","heroPoints",
   "heroStats","heroSum","heroGear","heroEquip","heroHint",
   "shop","shopClose","shopGold","shopTabs","shopList","shopSub",
   "options","optShake","optInsane","optSound","optClose",
   "heroBtn","shopBtn","mapSub","resXp","resXpFill","resNew","resLevelBtn","resKicker","heroFeat",
   "hudP2","p1Tag","p2Name","p2State","p2HpFill","p2HpText","p2ManaFill","p2ManaText","rushBtn","p2Toggle","p2MapBtn"
  ].forEach(function (id) { EL[id] = $(id); });

  function setBanner(title, sub, kind, dur) {
    EL.banner.className = "banner" + (kind ? " " + kind : "");
    tx(EL.bannerTitle, title || ""); tx(EL.bannerSub, sub || "");
    void EL.banner.offsetWidth; EL.banner.classList.add("show");
    S.bannerT = dur || 2.2;
  }
  function hideBanner() { EL.banner.classList.remove("show"); S.bannerT = 0; }
  function popup(x, y, text, color, size) {
    popups.push({ x: x, y: y, text: String(text), color: color || "#fff3d6", size: size || 22, life: 0.85, maxLife: 0.85 });
    if (popups.length > 46) popups.shift();
  }
  function burst(x, y, z, color, n, kind, power) {
    n = n || 6; power = power || 1;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = rnd(60, 220) * power;
      particles.push({ type: kind || "dot", x: x, y: y, z: z || 40, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.35, vz: rnd(70, 240) * power, gravity: 480,
        size: kind === "star" ? rnd(7, 13) : rnd(4, 8), color: typeof color === "function" ? color() : color, rot: rnd(0, 6), vr: rnd(-6, 6),
        life: rnd(0.35, 0.7), maxLife: 0.7 });
    }
    if (particles.length > 360) particles.splice(0, particles.length - 360);
  }
  function ring(x, y, color, size) {
    particles.push({ type: "ring", x: x, y: y, z: 2, vx: 0, vy: 0, vz: 0, gravity: 0, size: size || 80, color: color || "#ffe08a", life: 0.42, maxLife: 0.42 });
  }
  function slashFx(x, y, facing, radius, color, width) {
    slashes.push({ x: x, y: y, facing: facing, radius: radius || 90, color: color || "#fff3d6", width: width || 15, life: 0.2, maxLife: 0.2, cy: 62 });
    if (slashes.length > 24) slashes.shift();
  }
  function shake(v) { S.shake = Math.min(1.2, Math.max(S.shake, v)); }
  function flash(v) { S.flashA = Math.max(S.flashA, v); }

  /* ------------------------------------------------------------ audio + mute */
  function initAudio() {
    if (A) { A.init(); A.resume(); }
  }
  function refreshMute() {
    var m = A ? A.isMuted() : false;
    if (EL.muteBtn) { EL.muteBtn.textContent = m ? "✕" : "♪"; EL.muteBtn.setAttribute("aria-pressed", String(m)); EL.muteBtn.title = m ? "Unmute sound" : "Mute sound"; EL.muteBtn.setAttribute("aria-label", EL.muteBtn.title); }
  }
  function toggleMute() {
    if (!A) return;
    A.setMuted(!A.isMuted(), true); refreshMute();
  }
  function music(name) { if (!A) return; A.setMusic(name); A.resumeMusic(); }

  /* ------------------------------------------------------------ screens */
  function showScreen(name) {
    S.screen = name;
    document.body.dataset.screen = name === "pause" ? "paused" : name;
    toggle(EL.title, name === "title"); toggle(EL.select, name === "select"); toggle(EL.map, name === "map");
    toggle(EL.how, name === "how"); toggle(EL.pause, name === "pause"); toggle(EL.results, name === "results");
    toggle(EL.gameover, name === "gameover"); toggle(EL.victory, name === "victory");
    toggle(EL.cutscene, name === "cutscene"); toggle(EL.storyCard, name === "storyCard"); toggle(EL.shop, name === "shop"); toggle(EL.options, name === "options");
    toggle(EL.hero, name === "hero"); if (name === "hero" && S.heroReturn === "results") toggle(EL.results, true);
    toggle(EL.hud, name === "playing" || name === "pause");
    toggle(EL.touch, S.touchMode && name === "playing");
    if (name !== "playing" && name !== "pause") { toggle(EL.bossBar, false); toggle(EL.goPrompt, false); hideBanner(); document.body.classList.remove("coop"); }
    if (name !== "playing") { document.body.classList.remove("intro"); if (EL.intro) { EL.intro.classList.remove("show", "out"); EL.intro.classList.add("hidden"); } if (EL.bossCard) { EL.bossCard.classList.remove("show", "out"); EL.bossCard.classList.add("hidden"); } }
  }
  function refreshTitle() {
    var sv = loadProfile();
    if (sv) {
      var k = KNIGHTS[sv.knight], sh = sv.heroes[k.id] || starterHero();
      var done = 0; for (var i = 0; i < NSTAGES; i++) if (sv.cleared[i]) done++;
      var pr = 0; for (var p = 0; p < 4; p++) if (sv.princesses[p]) pr++;
      tx(EL.titleBest, k.name + " · Lv " + (sh.lvl || 1) + " · " + done + " / " + NSTAGES + " stages · " + pr + "/4 princesses rescued · " + sv.gold + " gold" + (sv.insane ? " · Insane" : "") + (sv.bestScore ? " · best " + sv.bestScore.toLocaleString() : ""));
      if (EL.continueBtn) { EL.continueBtn.classList.remove("hidden"); tx(EL.continueBtn, "Continue · " + k.name + " · " + done + "/" + NSTAGES); }
    } else {
      tx(EL.titleBest, "No tale written yet. Pick a knight and make some trouble.");
      if (EL.continueBtn) EL.continueBtn.classList.add("hidden");
    }
    var hb = (sv && sv.hordeBest) || 0;
    if (EL.hordeBtn) tx(EL.hordeBtn, hb ? "Endless Horde · best " + hb : "Endless Horde");
  }
  function openHow(fromPause) {
    S.howReturn = fromPause ? "pause" : (S.screen === "select" || S.screen === "map" ? S.screen : "title");
    S.howFromPause = !!fromPause;
    showScreen("how");
  }
  function closeHow() {
    var ret = S.howReturn || "title";
    if (ret === "pause") showScreen("pause"); else if (ret === "title") { showScreen("title"); refreshTitle(); } else showScreen(ret);
  }

  /* ------------------------------------------------------------ knight select */
  function buildSelect() {
    var box = EL.knightCards; if (!box) return;
    var html = "";
    box.classList.toggle("locked-view", false);
    for (var i = 0; i < KNIGHTS.length; i++) {
      var k = KNIGHTS[i], el = ELEMENTS[k.element] || ELEMENTS.fire, pips = "", locked = !heroUnlocked(k);
      var h = profile.heroes[k.id], lvl = h ? h.lvl || 1 : 1;
      for (var st in k.pips) {
        pips += '<div class="kstat"><span>' + st + '</span><div class="pips">';
        for (var p = 1; p <= 5; p++) pips += '<i class="' + (p <= k.pips[st] ? "on" : "") + '"></i>';
        pips += '</div></div>';
      }
      var spells = "";
      if (!locked) {
        var sp = el.spells;
        spells = '<div class="k-spells"><b>' + el.name + ' magic</b>' +
          '<span>' + sp.bolt.name + ' <em>' + sp.bolt.cost + '</em></span><span>' + sp.burst.name + ' <em>' + sp.burst.cost + '</em></span>' +
          '<span>' + sp.jump.name + ' <em>' + sp.jump.cost + '</em></span><span>' + sp.ult.name + ' <em>' + sp.ult.cost + '</em></span></div>';
      } else {
        spells = '<div class="k-spells k-locked"><b>Locked</b><span>' + k.unlock.text + '</span></div>';
      }
      html += '<button type="button" class="kcard' + (locked ? " locked" : "") + (i === profile.knight && !locked ? " active-hero" : "") + '" style="--kc:' + el.color + '" data-knight="' + i + '" aria-label="' + (locked ? "Locked: " : "Choose ") + k.name + ', ' + k.title + '">' +
        '<span class="sel-mark" aria-hidden="true">✓</span>' +
        '<canvas class="portrait" width="220" height="180" data-portrait="' + i + '"></canvas>' +
        '<div class="k-name"><span>' + k.name + '</span><small>' + (locked ? "Lv ?" : "Lv " + lvl) + '</small></div>' +
        '<div class="k-title">' + k.title + ' · <i>' + el.name + '</i></div><p class="k-desc">' + k.desc + '</p>' + spells +
        '<div class="k-stats">' + pips + '</div></button>';
    }
    box.innerHTML = html;
    drawSelectPortraits();
  }
  function drawSelectPortraits() {
    var box = EL.knightCards; if (!box) return;
    for (var j = 0; j < KNIGHTS.length; j++) {
      var cv = box.querySelector('[data-portrait="' + j + '"]');
      if (!cv) continue;
      if (heroUnlocked(KNIGHTS[j])) { try { Art.drawKnightPortrait(cv, knightArt(j), 0.4 + j * 0.7); } catch (e) {} }
      else { var c = cv.getContext("2d"); c.fillStyle = "#1a1220"; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = "rgba(255,243,214,.22)"; c.font = "900 64px Georgia"; c.textAlign = "center"; c.fillText("🔒", cv.width / 2, cv.height / 2 + 22); }
    }
  }
  function markSelect() {
    S.selKnight = clamp(S.selKnight, 0, KNIGHTS.length - 1);
    var cards = EL.knightCards ? EL.knightCards.querySelectorAll(".kcard") : [];
    for (var i = 0; i < cards.length; i++) {
      cards[i].classList.toggle("sel", i === S.selKnight);
      cards[i].setAttribute("aria-pressed", String(i === S.selKnight));
    }
    var k = KNIGHTS[S.selKnight], el = ELEMENTS[k.element];
    if (profile.p2 && profile.p2.on && profile.p2.knight === S.selKnight) {
      var ulist = unlockedKnightList();
      for (var pi2 = 0; pi2 < ulist.length; pi2++) if (ulist[pi2] !== S.selKnight) { profile.p2.knight = ulist[pi2]; saveProfile(); syncP2UI(); break; }
    }
    if (!heroUnlocked(k)) tx(EL.selectHint, k.name + " is locked — " + k.unlock.text + ".");
    else tx(EL.selectHint, k.name + " · " + k.title + " — " + el.name + " magic: " + el.spells.bolt.name + ", " + el.spells.burst.name + ", " + el.spells.jump.name + " and " + el.spells.ult.name + ". P2: " + (profile.p2 && profile.p2.on ? KNIGHTS[profile.p2.knight].name + " joins at camp." : "off."));
  }
  function openSelect(reset) {
    S.selectKeep = !reset;
    if (reset) { var keepOpts = profile.options ? { shake: profile.options.shake, numbers: profile.options.numbers } : null; var keepP2 = profile.p2 ? { on: profile.p2.on, knight: profile.p2.knight } : null; profile = defaultProfile(); if (keepOpts) profile.options = keepOpts; if (keepP2) profile.p2 = keepP2; }
    else profile = loadProfile() || profile;
    buildSelect(); syncP2UI();
    S.selKnight = reset ? 0 : (heroUnlocked(KNIGHTS[profile.knight]) ? profile.knight : (unlockedKnightList()[0] || 0));
    syncDiffToggle();
    showScreen("select"); markSelect(); syncP2UI();
  }
  function confirmKnight() {
    var k = KNIGHTS[S.selKnight];
    if (!heroUnlocked(k)) { if (A) A.sfx("deny"); tx(EL.selectHint, k.name + " is locked — " + k.unlock.text + "."); return; }
    if (S.selectKeep) {
      profile = loadProfile() || profile; profile.knight = S.selKnight; saveProfile(); if (A) A.sfx("confirm");
      showScreen("map"); renderMap(); music("map");
    } else {
      var keepOpts = profile.options ? { shake: profile.options.shake, numbers: profile.options.numbers } : null;
      var keepP2c = profile.p2 ? { on: profile.p2.on, knight: profile.p2.knight } : null;
      profile = defaultProfile(); if (keepOpts) profile.options = keepOpts; if (keepP2c) profile.p2 = keepP2c;
      profile.knight = S.selKnight; profile.seenIntro = true;
      if (profile.p2.on && (profile.p2.knight === S.selKnight || !profile.heroes[KNIGHTS[profile.p2.knight].id])) { var alts = unlockedKnightList(); profile.p2.on = false; for (var ai2 = 0; ai2 < alts.length; ai2++) if (alts[ai2] !== S.selKnight) { profile.p2.on = true; profile.p2.knight = alts[ai2]; break; } }
      saveProfile(); syncP2UI(); if (A) A.sfx("confirm"); openMap();
    }
  }
  function syncDiffToggle() {
    if (EL.diffToggle) tx(EL.diffToggle, "Mode: " + (profile.insane ? "Insane" : "Adventure"));
    if (EL.titleFeats) tx(EL.titleFeats, "◆ " + KNIGHTS.length + " knights   ◆ " + NSTAGES + " stages   ◆ 2-player co-op   ◆ Boss Rush, arena & horde");
  }

  /* ------------------------------------------------------------ world map + camp */
  var NODE_POS = [[7, 84], [22, 72], [39, 82], [44, 68], [62, 80], [72, 67], [86, 58], [83, 43], [69, 54], [57, 40], [40, 54], [31, 41], [19, 28], [33, 17], [52, 26], [68, 12]];
  var SHOP_POS = [[22, 56], [74, 91], [48, 12]];
  var ARENA_POS = [8, 64];
  var HORDE_POS = [88, 16];
  var SHOP_NAMES = ["Wayfarer's Wares", "Bridgefoot Bazaar", "The Spire Outfitter"];
  var PRINCESS_META = {
    poppy: { color: "#ff8ab0", dark: "#d65a8a", light: "#ffd6e4" }, rosalind: { color: "#b08ae0", dark: "#7a5ab0", light: "#e6d6ff" },
    isolde: { color: "#4fb8b0", dark: "#2f8a86", light: "#c6f4ee" }, celeste: { color: "#5a86e0", dark: "#3a5ab0", light: "#d6e4ff" }
  };
  function upgradeCost(up) { var lv = profile.upgrades[up.id] || 0; return lv >= up.costs.length ? null : up.costs[lv]; }
  function openMap() {
    profile = loadProfile() || profile; S.arena = false; S.rush = false; S.horde = false; S.reviveT = 0; S.ult = null;
    S.mapSel = clamp(profile.currentStage || 0, 0, profile.unlockedStage || 0);
    showScreen("map"); renderMap(); music("map");
    initAudio();
  }
  function mapPathD() {
    var pts = []; for (var i = 0; i < NODE_POS.length; i++) pts.push([NODE_POS[i][0] * 7, NODE_POS[i][1] * 4.7]);
    var d = "M" + pts[0][0].toFixed(1) + " " + pts[0][1].toFixed(1);
    for (var j = 1; j < pts.length; j++) {
      var p0 = pts[j - 1], p1 = pts[j], mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2 - 18;
      d += " Q" + mx.toFixed(1) + " " + my.toFixed(1) + " " + p1[0].toFixed(1) + " " + p1[1].toFixed(1);
    }
    return d;
  }
  function renderMap() {
    profile = loadProfile() || profile;
    tx(EL.mapGold, String(profile.gold));
    var k = KNIGHTS[profile.knight] || KNIGHTS[0], h = profile.heroes[k.id] || starterHero(), el = ELEMENTS[k.element] || ELEMENTS.fire;
    tx(EL.campKnightName, k.name); tx(EL.campKnightTitle, k.title + " · Lv " + (h.lvl || 1) + " · " + el.name);
    if (EL.campKnight) EL.campKnight.style.setProperty("--kc", Art.KSTYLE[k.id].color);
    try { Art.drawKnightPortrait(EL.campPortrait, knightArt(profile.knight), 0.6); } catch (e) {}
    var trail = document.getElementById("mapTrailPath"); if (trail) trail.setAttribute("d", mapPathD());
    var nodes = "";
    for (var i = 0; i < NSTAGES; i++) {
      var locked = i > profile.unlockedStage, cleared = !!profile.cleared[i], st = STAGES[i];
      var cls = "map-node" + (locked ? " locked" : cleared ? " cleared" : "") + (i === S.mapSel ? " current" : "");
      nodes += '<button type="button" class="' + cls + '" data-stage="' + i + '" style="left:' + NODE_POS[i][0] + '%;top:' + NODE_POS[i][1] + '%"' +
        (locked ? ' disabled aria-disabled="true"' : '') + ' aria-label="' + st.name + (st.princess ? " (Princess " + st.princess.name.split(" ")[1] + ")" : "") + (locked ? " (locked)" : cleared ? " (cleared)" : "") + '">' +
        '<span class="nnum">' + (i + 1) + '</span>' + (st.princess ? '<span class="nheart" aria-hidden="true">' + (profile.princesses[PRINCESS_IDS.indexOf(st.princess.id)] ? '♥' : '♡') + '</span>' : '') + '<span class="nlabel">' + st.name + '</span>' + (cleared ? '<span class="ncheck">✓</span>' : '') + '</button>';
    }
    for (var sh = 0; sh < SHOP_POS.length; sh++) {
      nodes += '<button type="button" class="map-node kiosk shop-node" data-shop="' + sh + '" style="left:' + SHOP_POS[sh][0] + '%;top:' + SHOP_POS[sh][1] + '%" aria-label="Shop: ' + SHOP_NAMES[sh] + '"><span class="nnum">$</span><span class="nlabel">' + SHOP_NAMES[sh] + '</span></button>';
    }
    nodes += '<button type="button" class="map-node kiosk arena-node" data-arena="1" style="left:' + ARENA_POS[0] + '%;top:' + ARENA_POS[1] + '%" aria-label="Trial Arena"><span class="nnum">⚔</span><span class="nlabel">Arena' + (profile.arenaBest ? ' · best ' + profile.arenaBest : '') + '</span></button>';
    nodes += '<button type="button" class="map-node kiosk rush-node" data-rush="1" style="left:91%;top:31%" aria-label="Boss Rush"><span class="nnum">♛</span><span class="nlabel">Boss Rush' + (profile.rushBest ? ' · ' + profile.rushBest + '/' + RUSH.order.length : '') + '</span></button>';
    nodes += '<button type="button" class="map-node kiosk horde-node" data-horde="1" style="left:' + HORDE_POS[0] + '%;top:' + HORDE_POS[1] + '%" aria-label="Endless Horde"><span class="nnum">☠</span><span class="nlabel">Horde' + (profile.hordeBest ? ' · best ' + profile.hordeBest : '') + '</span></button>';
    EL.mapNodes.innerHTML = nodes;
    EL.mapMarker.style.left = NODE_POS[S.mapSel][0] + "%"; EL.mapMarker.style.top = NODE_POS[S.mapSel][1] + "%";
    EL.mapMarker.style.setProperty("--kc", Art.KSTYLE[k.id].color);
    EL.mapMarker.querySelector(".marker-knight").textContent = k.id === "marigold" ? "🔨" : k.id === "tide" ? "🔱" : "⚔";
    var upHtml = "";
    for (var u = 0; u < UPGRADES.length; u++) {
      var up = UPGRADES[u], lv = profile.upgrades[up.id] || 0, cost = upgradeCost(up), pips = "";
      for (var p = 0; p < up.costs.length; p++) pips += '<i class="' + (p < lv ? "on" : "") + '"></i>';
      upHtml += '<div class="upg" data-up="' + up.id + '"><div class="u-name">' + up.icon + ' ' + up.name + ' <em>Lv ' + lv + ' / ' + up.costs.length + '</em></div>' +
        '<div class="u-desc">' + up.desc + '</div><div class="u-pips">' + pips + '</div>' +
        '<button type="button" class="btn u-buy' + (cost == null ? " maxed" : "") + '" data-buy="' + up.id + '"' + (cost == null ? " disabled" : "") + '>' +
        (cost == null ? "MAXED" : "Buy<small>" + cost + " gold</small>") + '</button></div>';
    }
    EL.upgradeList.innerHTML = upHtml;
    EL.toBattleBtn.disabled = S.mapSel > profile.unlockedStage;
    tx(EL.toBattleBtn, "To Battle: " + STAGES[S.mapSel].name + " →");
    if (EL.mapSub) {
      var prCount = 0; for (var q = 0; q < 4; q++) if (profile.princesses[q]) prCount++;
      tx(EL.mapSub, (profile.insane ? "Insane mode" : "Adventure mode") + " · " + prCount + "/4 princesses rescued · " + unlockedKnightList().length + "/" + KNIGHTS.length + " knights");
    }
    if (EL.heroBtn) tx(EL.heroBtn, "Hero" + (h.points > 0 ? " · +" + h.points : ""));
    syncP2UI();
  }
  function buyUpgrade(id) {
    var up = null; for (var i = 0; i < UPGRADES.length; i++) if (UPGRADES[i].id === id) up = UPGRADES[i];
    if (!up) return false;
    var cost = upgradeCost(up);
    if (cost == null || profile.gold < cost) { if (A) A.sfx("deny"); return false; }
    profile.gold -= cost; profile.upgrades[up.id] = (profile.upgrades[up.id] || 0) + 1; saveProfile(); renderMap();
    if (A) A.sfx("levelup"); return true;
  }
  function selectMapStage(i) {
    if (i < 0 || i > LAST_STAGE || i > (profile.unlockedStage || 0)) { if (A) A.sfx("deny"); return; }
    S.mapSel = i; profile.currentStage = i; saveProfile(); renderMap(); if (A) A.sfx("click");
  }

  /* ------------------------------------------------------------ hero sheet, shop, options */
  function openHero(ret) { S.heroReturn = ret || "map"; S.heroSel = heroUnlocked(KNIGHTS[profile.knight]) ? profile.knight : (unlockedKnightList()[0] || 0); showScreen("hero"); renderHero(); if (A) A.sfx("click"); }
  function closeHero() {
    if (A) A.sfx("click");
    if (S.heroReturn === "results") { showScreen("results"); }
    else if (S.heroReturn === "pause") { showScreen("pause"); }
    else { showScreen("map"); renderMap(); music("map"); }
  }
  function spendStat(stat, kIdx) {
    var idx = kIdx == null ? S.heroSel : kIdx, k = KNIGHTS[idx];
    if (!k || !heroUnlocked(k) || !STAT_INFO[stat]) return false;
    var h = heroRec(k.id);
    if (h.points <= 0) { if (A) A.sfx("deny"); return false; }
    h.points--; h[stat] = (h[stat] || 0) + 1; saveProfile();
    if (P && P.heroId === k.id) { var ratio = P.maxHp ? P.hp / P.maxHp : 1; applyStatsToPlayer(); P.hp = Math.min(P.maxHp, Math.max(1, Math.round(P.maxHp * ratio))); }
    if (A) A.sfx("equip"); renderHero(); return true;
  }
  function renderHero() {
    var idx = clamp(S.heroSel, 0, KNIGHTS.length - 1); S.heroSel = idx;
    var k = KNIGHTS[idx], h = profile.heroes[k.id] || starterHero(), cs = computeStats(idx), el = ELEMENTS[k.element] || ELEMENTS.fire;
    if (EL.heroTabs) {
      var tabs = ""; for (var i = 0; i < KNIGHTS.length; i++) { if (!heroUnlocked(KNIGHTS[i])) continue; var hh = profile.heroes[KNIGHTS[i].id], sel = i === idx; tabs += '<button type="button" class="hero-tab' + (sel ? " sel" : "") + '" data-hk="' + i + '" style="--kc:' + Art.KSTYLE[KNIGHTS[i].id].color + '">' + KNIGHTS[i].name + ' <em>Lv ' + (hh ? hh.lvl : 1) + '</em>' + (hh && hh.points > 0 ? ' <i>+' + hh.points + '</i>' : '') + '</button>'; }
      EL.heroTabs.innerHTML = tabs;
    }
    if (EL.heroPortrait) { try { Art.drawKnightPortrait(EL.heroPortrait, knightArt(idx), 0.5); } catch (e) {} }
    tx(EL.heroName, k.name); tx(EL.heroTitle, k.title + " · " + el.name + " knight"); tx(EL.heroLevel, "Lv " + cs.level + (cs.level >= MAX_LEVEL ? " (max)" : ""));
    wid(EL.heroXpFill, cs.level >= MAX_LEVEL ? 100 : clamp(cs.xp / cs.xpNeed * 100, 0, 100));
    tx(EL.heroXpText, cs.level >= MAX_LEVEL ? "Max level" : cs.xp + " / " + cs.xpNeed + " XP · " + Math.max(0, cs.xpNeed - cs.xp) + " to next level");
    tx(EL.heroPoints, cs.points > 0 ? cs.points + " stat point" + (cs.points > 1 ? "s" : "") + " to spend" : "No stat points to spend");
    var order = ["str", "mag", "def", "agi"], sh = "";
    for (var s = 0; s < order.length; s++) {
      var key = order[s], si = STAT_INFO[key];
      sh += '<div class="hstat"><div class="hstat-name"><b>' + si.icon + ' ' + si.name + '</b><span>' + (h[key] || 0) + '</span></div><p>' + si.desc + '</p>' +
        '<button type="button" class="btn small hstat-add" data-stat="' + key + '"' + (cs.points > 0 ? '' : ' disabled') + '>+</button></div>';
    }
    if (EL.heroStats) EL.heroStats.innerHTML = sh;
    if (EL.heroSum) EL.heroSum.innerHTML =
      '<div><span>Damage</span><b>' + Math.round(cs.dmg) + '</b></div><div><span>Spell power</span><b>' + Math.round(cs.spellPower * 100) + '%</b></div>' +
      '<div><span>Health</span><b>' + cs.hp + '</b></div><div><span>Mana</span><b>' + cs.mana + '</b></div>' +
      '<div><span>Speed</span><b>' + Math.round(cs.speed) + '</b></div><div><span>Crit chance</span><b>' + Math.round(cs.crit) + '%</b></div>' +
      '<div><span>Block</span><b>' + cs.blockPct + '%</b></div><div><span>Damage taken</span><b>' + Math.round(cs.defense * 100) + '%</b></div>';
    if (EL.heroGear) {
      tx(EL.heroGear, "");
      EL.heroGear.innerHTML =
        '<div class="gear-row"><span>Weapon</span><b>' + (cs.weapon ? cs.weapon.name : "Starter " + k.weapon) + '</b><p>' + (cs.weapon ? cs.weapon.desc : "The weapon " + k.name + " carried out of the castle.") + '</p></div>' +
        '<div class="gear-row"><span>Shield</span><b>' + (cs.shield ? cs.shield.name : "No shield") + '</b><p>' + (cs.shield ? cs.shield.desc : "Blocks 40% of damage while holding BLOCK.") + '</p></div>' +
        '<div class="gear-row"><span>Companion</span><b>' + (cs.pet ? cs.pet.name : "No companion") + '</b><p>' + (cs.pet ? cs.pet.desc : "Buy animal companions at the shops on the map.") + '</p></div>';
    }
  }
  function openShop(ret) { S.shopReturn = ret || "map"; profile = loadProfile() || profile; showScreen("shop"); renderShop(); initAudio(); if (A) A.sfx("click"); }
  function closeShop() { if (A) A.sfx("click"); showScreen("map"); renderMap(); music("map"); }
  function goldLabel(n) { return n + " gold"; }
  function shopRow(kind, id, name, desc, cost, state, extra) {
    return '<div class="srow"><div class="srow-info"><b>' + name + '</b>' + (extra ? '<em>' + extra + '</em>' : '') + '<p>' + desc + '</p></div>' +
      '<button type="button" class="btn small srow-btn ' + state.cls + '" data-shop-kind="' + kind + '" data-shop-id="' + id + '" data-shop-act="' + state.act + '"' + (state.disabled ? ' disabled' : '') + '>' + state.label + '</button></div>';
  }
  function renderShop() {
    var tab = S.shopTab || "weapons", k = KNIGHTS[profile.knight] || KNIGHTS[0], h = profile.heroes[k.id] || starterHero();
    tx(EL.shopGold, String(profile.gold));
    if (EL.shopSub) tx(EL.shopSub, "Shopping for " + k.name + " · Lv " + (h.lvl || 1));
    if (EL.shopTabs) {
      var tabs = [["weapons", "Weapons"], ["orbs", "Companions"], ["shields", "Shields"], ["supplies", "Supplies"]], th = "";
      for (var t = 0; t < tabs.length; t++) th += '<button type="button" class="shop-tab' + (tabs[t][0] === tab ? " sel" : "") + '" data-tab="' + tabs[t][0] + '">' + tabs[t][1] + '</button>';
      EL.shopTabs.innerHTML = th;
    }
    var html = "";
    if (tab === "weapons") {
      html += '<div class="srow srow-base"><div class="srow-info"><b>Starter ' + k.weapon + '</b><p>' + k.name + ' starter weapon. Always equipped when no other weapon is chosen.</p></div><button type="button" class="btn small srow-btn" data-shop-kind="weapon" data-shop-id="" data-shop-act="equip"' + (!h.weapon ? ' disabled' : '') + '>' + (!h.weapon ? 'Equipped' : 'Equip') + '</button></div>';
      for (var wi = 0; wi < WEAPONS.length; wi++) {
        var w = WEAPONS[wi], owned = profile.ownedWeapons.indexOf(w.id) >= 0, eq = h.weapon === w.id, st;
        if (eq) st = { act: "equip", label: "Equipped", cls: "equipped", disabled: false };
        else if (owned) st = { act: "equip", label: "Equip", cls: "owned", disabled: false };
        else st = { act: "buy", label: "Buy · " + w.cost + "g", cls: profile.gold >= w.cost ? "buy" : "cant", disabled: profile.gold < w.cost };
        html += shopRow("weapon", w.id, w.name, w.desc, w.cost, st, "DMG ×" + w.dmg.toFixed(2) + " · SPD ×" + w.speed.toFixed(2) + (w.crit ? " · CRIT +" + w.crit + "%" : "") + (w.reach ? " · Reach +" + w.reach : ""));
      }
    } else if (tab === "orbs") {
      for (var pi = 0; pi < PETS.length; pi++) {
        var p = PETS[pi], po = profile.ownedPets.indexOf(p.id) >= 0, peq = h.pet === p.id, ps;
        if (peq) ps = { act: "equip", label: "Equipped", cls: "equipped", disabled: false };
        else if (po) ps = { act: "equip", label: "Equip", cls: "owned", disabled: false };
        else ps = { act: "buy", label: "Buy · " + p.cost + "g", cls: profile.gold >= p.cost ? "buy" : "cant", disabled: profile.gold < p.cost };
        html += shopRow("pet", p.id, p.name, p.desc, p.cost, ps, "Animal companion");
      }
    } else if (tab === "shields") {
      html += '<div class="srow srow-base"><div class="srow-info"><b>No shield</b><p>Blocks 40% of damage with your arm alone.</p></div><button type="button" class="btn small srow-btn" data-shop-kind="shield" data-shop-id="" data-shop-act="equip"' + (!h.shield ? ' disabled' : '') + '>' + (!h.shield ? 'Equipped' : 'Equip') + '</button></div>';
      for (var si = 0; si < SHIELDS.length; si++) {
        var sd = SHIELDS[si], so = profile.ownedShields.indexOf(sd.id) >= 0, seq = h.shield === sd.id, ss;
        if (seq) ss = { act: "equip", label: "Equipped", cls: "equipped", disabled: false };
        else if (so) ss = { act: "equip", label: "Equip", cls: "owned", disabled: false };
        else ss = { act: "buy", label: "Buy · " + sd.cost + "g", cls: profile.gold >= sd.cost ? "buy" : "cant", disabled: profile.gold < sd.cost };
        html += shopRow("shield", sd.id, sd.name, sd.desc, sd.cost, ss, "Block " + sd.block + "%" + (sd.hp ? " · +" + sd.hp + " HP" : "") + (sd.dmg > 1 ? " · +" + Math.round((sd.dmg - 1) * 100) + "% damage" : ""));
      }
    } else {
      for (var ui = 0; ui < SUPPLIES.length; ui++) {
        var sp = SUPPLIES[ui], cnt = (profile.inventory && profile.inventory[sp.id]) || 0, full = cnt >= sp.max, sst;
        sst = full ? { act: "buy", label: "Carrying " + cnt + " / " + sp.max, cls: "cant", disabled: true } : { act: "buy", label: "Buy · " + sp.cost + "g", cls: profile.gold >= sp.cost ? "buy" : "cant", disabled: profile.gold < sp.cost };
        html += shopRow("supply", sp.id, sp.name, sp.desc, sp.cost, sst, "Carrying " + cnt + " / " + sp.max);
      }
    }
    if (EL.shopList) EL.shopList.innerHTML = html;
  }
  function shopAction(kind, id, act) {
    var k = KNIGHTS[profile.knight] || KNIGHTS[0], h = profile.heroes[k.id] || heroRec(k.id);
    function pay(cost) { if ((profile.gold || 0) < cost) { if (A) A.sfx("deny"); return false; } profile.gold -= cost; return true; }
    var ok = false;
    if (kind === "weapon") {
      var w = id ? weaponById(id) : null;
      if (act === "buy" && w) { if (pay(w.cost)) { profile.ownedWeapons.push(w.id); h.weapon = w.id; ok = true; if (A) A.sfx("buy"); } }
      else { h.weapon = (h.weapon === (w ? w.id : "")) ? "" : (w ? w.id : ""); ok = true; if (A) A.sfx("equip"); }
    } else if (kind === "shield") {
      var sd = id ? shieldById(id) : null;
      if (act === "buy" && sd) { if (pay(sd.cost)) { profile.ownedShields.push(sd.id); h.shield = sd.id; ok = true; if (A) A.sfx("buy"); } }
      else { h.shield = (h.shield === (sd ? sd.id : "")) ? "" : (sd ? sd.id : ""); ok = true; if (A) A.sfx("equip"); }
    } else if (kind === "pet") {
      var p = petById(id);
      if (!p) return false;
      if (act === "buy") { if (pay(p.cost)) { profile.ownedPets.push(p.id); h.pet = p.id; ok = true; if (A) A.sfx("buy"); } }
      else { h.pet = h.pet === p.id ? "" : p.id; ok = true; if (A) A.sfx("equip"); }
    } else if (kind === "supply") {
      var sp = byId(SUPPLIES, id); if (!sp) return false;
      var cnt = profile.inventory[sp.id] || 0;
      if (cnt >= sp.max) { if (A) A.sfx("deny"); return false; }
      if (pay(sp.cost)) { profile.inventory[sp.id] = cnt + 1; ok = true; if (A) A.sfx("buy"); }
    }
    if (!ok) return false;
    saveProfile(); renderShop();
    if (P && S.screen === "playing" && P.heroId === k.id) applyStatsToPlayer();
    return true;
  }
  function openOptions(ret) { S.optReturn = ret || (S.screen === "pause" ? "pause" : "title"); renderOptions(); showScreen("options"); if (A) A.sfx("click"); }
  function renderOptions() {
    tx(EL.optShake, "Screen shake: " + (profile.options.shake ? "On" : "Off"));
    tx(EL.optInsane, "Difficulty: " + (profile.insane ? "Insane" : "Adventure"));
    tx(EL.optSound, "Sound: " + (A && A.isMuted() ? "Off" : "On"));
  }
  function closeOptions() {
    if (A) A.sfx("click");
    if (S.optReturn === "pause") showScreen("pause");
    else { showScreen("title"); refreshTitle(); music("title"); }
  }

  /* ------------------------------------------------------------ cutscenes + story cards */
  function openCutscene(kind, onDone) {
    var slides = STORY[kind] || [];
    S.cut = { kind: kind, slides: slides, index: 0, onDone: onDone || function () {} };
    showScreen("cutscene"); if (A) { A.sfx(kind === "intro" ? "intro" : "fanfare"); A.setMusic(kind === "intro" ? "title" : "victory"); A.resumeMusic(); }
    renderCut();
  }
  function renderCut() {
    var cu = S.cut; if (!cu) return; var sl = cu.slides[cu.index]; if (!sl) return;
    tx(EL.cutKicker, sl.kicker); tx(EL.cutTitle, sl.title); tx(EL.cutText, sl.text);
    tx(EL.cutStep, (cu.index + 1) + " / " + cu.slides.length);
    tx(EL.cutNext, cu.index >= cu.slides.length - 1 ? (cu.kind === "intro" ? "Begin the Adventure →" : "Return to the Tale →") : "Next →");
    if (A) A.sfx("page");
  }
  function cutAdvance() { var cu = S.cut; if (!cu) return; cu.index++; if (cu.index >= cu.slides.length) cutClose(); else renderCut(); }
  function cutSkip() { var cu = S.cut; if (!cu) return; if (A) A.sfx("skip"); cutClose(); }
  function cutClose() {
    var cu = S.cut; if (!cu) return; S.cut = null;
    if (S.screen === "cutscene") showScreen("title");
    if (cu.onDone) cu.onDone();
  }
  function openStoryCard(data, onNext) {
    S.storyNext = onNext || null; S.storyCard = data || {}; var d = S.storyCard;
    tx(EL.storyKicker, d.kicker || ""); tx(EL.storyTitle, d.title || ""); tx(EL.storyText, d.text || ""); tx(EL.storyTag, d.tag || ""); tx(EL.storyNext, d.button || "Continue →");
    drawStoryCardArt(d);
    showScreen("storyCard"); if (A) A.sfx(d.sound || "princess");
  }
  function drawStoryCardArt(d) {
    var cv = EL.storyCanvas; if (!cv) return; var c = cv.getContext("2d"), w = cv.width, h = cv.height;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
    var col = d.color || "#f6c453", dark = d.dark || "#2a1c33";
    var g = c.createRadialGradient(w / 2, h * 0.45, 8, w / 2, h * 0.5, w * 0.72); g.addColorStop(0, col); g.addColorStop(0.6, dark); g.addColorStop(1, "#120c18"); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save(); c.globalAlpha = 0.2; for (var i = 0; i < 12; i++) { c.save(); c.translate(w / 2, h * 0.46); c.rotate(i * Math.PI / 6 + S.time * 0.15); c.fillStyle = "#fff3d6"; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, -10); c.lineTo(w, 10); c.closePath(); c.fill(); c.restore(); } c.restore();
    c.fillStyle = "rgba(255,243,214,.85)"; for (var st = 0; st < 18; st++) { var sx = ((st * 97 + S.time * (12 + st % 4 * 6)) % w + w) % w, sy = ((st * 53 + S.time * 18) % h + h) % h; c.globalAlpha = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(S.time * 3 + st * 1.7)); c.beginPath(); c.arc(sx, sy, 1.4 + (st % 3) * 0.7, 0, 6.3); c.fill(); } c.globalAlpha = 1;
    if (d.art === "princess" && typeof Art.drawPrincess === "function") { try { Art.drawPrincess(c, d.id, w / 2, h - 10, Math.min(w, h) / 200, S.time, { wave: true }); } catch (e) {} }
    else if (d.art === "knight") { try { Art.drawKnightPortrait(cv, { id: d.id, weapon: d.weapon || "sword" }, S.time); } catch (e) {} }
    else if (d.art === "pet" && typeof Art.drawPet === "function") { try { Art.drawPet(c, d.id, w / 2, h / 2, 1, S.time, col); } catch (e) {} }
  }
  function closeStoryCard() { var n = S.storyNext; S.storyNext = null; if (A) A.sfx("confirm"); if (n) n(); else openMap(); }

  /* ------------------------------------------------------------ stage flow */
  function resize() {
    var w = Math.max(240, window.innerWidth), h = Math.max(240, window.innerHeight);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    VW = clamp(720 * w / h, 300, 1700);
    canvas.width = Math.max(240, Math.round(w * dpr)); canvas.height = Math.max(240, Math.round(h * dpr));
    sx = canvas.width / VW; sy = canvas.height / VH;
  }
  function detectTouch() {
    var q = null; try { q = new URLSearchParams(location.search).get("touch"); } catch (e) {}
    if (q === "1") S.touchMode = true;
    else if (q === "0") S.touchMode = false;
    else S.touchMode = !!((window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || (("ontouchstart" in window) && navigator.maxTouchPoints > 0));
  }
  function clearInput() {
    keys = {}; keys2 = {}; p2Block = false; touchMove.x = 0; touchMove.y = 0; touchMove.active = false; touchMove.id = null;
    if (EL.stickKnob) EL.stickKnob.style.transform = "translate(-50%,-50%)";
  }
  /* Co-op helpers. P is always the knight whose action is running; withActor() swaps P for P2 during P2's turn. */
  function actor1() { return ACT1 || P; }
  function actor2() { return ACT2; }
  function withActor(a, fn) { if (!a) return undefined; var saved = P; P = a; try { return fn(); } finally { P = saved; } }
  function aliveActorList() { var out = []; if (ACT1 && !ACT1.dead) out.push(ACT1); if (ACT2 && !ACT2.dead) out.push(ACT2); return out; }
  function pickTarget(x, y) {
    var best = null, bd = 1e9, list = [ACT1, ACT2];
    for (var i = 0; i < list.length; i++) { var a = list[i]; if (!a || a.dead) continue; var d = Math.abs(a.x - x) + Math.abs(a.y - y) * 0.8; if (d < bd) { bd = d; best = a; } }
    if (best) return best;
    if (ACT1 && !ACT1.dead) return ACT1; if (ACT2 && !ACT2.dead) return ACT2;
    return ACT2 || ACT1 || P;
  }
  function canCoop() { return !!(profile.p2 && profile.p2.on && profile.heroes[KNIGHTS[profile.p2.knight] ? KNIGHTS[profile.p2.knight].id : ""]); }
  function makePlayer() {
    var idx = profile.knight, k = KNIGHTS[idx] || KNIGHTS[0], cs = computeStats(idx);
    P = { k: k, id: k.id, heroId: k.id, element: k.element, weapon: cs.weaponType, x: 200, y: 560, z: 0, vz: 0, vx: 0, facing: 1,
      state: "idle", stateT: 0, attackKind: "light", attackStep: 0, hitDone: false, comboBuf: false, heavyBuf: false, nextStep: 0, chainT: 0,
      magicDone: false, magicHit: null, magicKind: "", flash: 0, invuln: 0, runPhase: 0, seed: 0.8, scale: 1,
      hp: cs.hp, maxHp: cs.hp, mana: cs.mana, maxMana: cs.mana, dmg: cs.dmg, speed: cs.speed, reach: cs.reach,
      manaRegen: cs.manaRegen, goldMult: cs.goldMult, xpMult: cs.xpMult, crit: cs.crit, spellPower: cs.spellPower, defense: cs.defense, blockPct: cs.blockPct,
      regen: cs.regen, attackSpeed: cs.attackSpeed, revivePet: cs.revivePet, revivePetUsed: false, wtype: cs.weaponType, shieldId: cs.shieldId, petId: cs.petId,
      level: cs.level, xp: cs.xp, xpNeed: cs.xpNeed, points: cs.points, dead: false, deadT: 0, revives: (profile.inventory.feather || 0), allyReviveUsed: false, blockT: 0,
      isP2: false, reviveT: 0, reviveNeedAlly: false, coopIdle: 0, lastMagicT: -9, spellbladeKind: "", leech: cs.leech || 0, blockPct: cs.blockPct };
    ACT1 = P; return P;
  }
  /* Player 2: a real second knight on the same keyboard, with its own health, mana and hero sheet. */
  function makePlayer2() {
    ACT2 = null; P2 = null;
    if (!canCoop()) return null;
    var idx = profile.p2.knight, k = KNIGHTS[idx], cs = computeStats(idx);
    P2 = { k: k, id: k.id, heroId: k.id, isP2: true, element: k.element, weapon: cs.weaponType, x: 140, y: 604, z: 0, vz: 0, vx: 0, facing: 1,
      state: "idle", stateT: 0, attackKind: "light", attackStep: 0, hitDone: false, comboBuf: false, heavyBuf: false, nextStep: 0, chainT: 0,
      magicDone: false, magicHit: null, magicKind: "", flash: 0, invuln: 0, runPhase: 0, seed: 1.6, scale: 0.98,
      hp: cs.hp, maxHp: cs.hp, mana: cs.mana, maxMana: cs.mana, dmg: cs.dmg, speed: cs.speed, reach: cs.reach,
      manaRegen: cs.manaRegen, goldMult: cs.goldMult, xpMult: cs.xpMult, crit: cs.crit, spellPower: cs.spellPower, defense: cs.defense, blockPct: cs.blockPct,
      regen: cs.regen, attackSpeed: cs.attackSpeed, leech: cs.leech || 0, revivePet: cs.revivePet, revivePetUsed: false, wtype: cs.weaponType, shieldId: cs.shieldId, petId: cs.petId,
      level: cs.level, xp: cs.xp, xpNeed: cs.xpNeed, points: cs.points, dead: false, deadT: 0, revives: 0, allyReviveUsed: false, blockT: 0,
      reviveT: 0, reviveNeedAlly: false, coopIdle: 0, lastMagicT: -9, spellbladeKind: "" };
    ACT2 = P2; document.body.classList.toggle("coop", !!P2); return P2;
  }
  function syncP2UI() {
    var p2 = profile.p2 || (profile.p2 = { on: false, knight: 1 });
    var k = KNIGHTS[p2.knight] || KNIGHTS[1] || KNIGHTS[0];
    var txt = p2.on ? "Player 2: " + k.name + " ✓" : "Player 2: Off";
    var b1 = document.getElementById("p2Toggle"); if (b1) { b1.textContent = p2.on ? "2P: " + k.name + " (tap to change)" : "Player 2: Off"; b1.setAttribute("aria-pressed", p2.on ? "true" : "false"); b1.classList.toggle("on", !!p2.on); }
    var b2 = document.getElementById("p2MapBtn"); if (b2) { b2.textContent = p2.on ? "2P: " + k.name : "2P: Off"; b2.setAttribute("aria-pressed", p2.on ? "true" : "false"); }
    return txt;
  }
  function p2Cycle(fromSel) {
    var p2 = profile.p2 || (profile.p2 = { on: false, knight: 1 });
    var list = unlockedKnightList(), p1k = S.screen === "select" ? S.selKnight : (KNIGHTS[profile.knight] ? profile.knight : 0);
    if (!fromSel) {
      /* Camp button: plain join / leave toggle. */
      if (p2.on) p2.on = false;
      else { p2.on = true; if (list.indexOf(p2.knight) < 0 || p2.knight === p1k) { var pickIdx0 = -1; for (var i0 = 0; i0 < list.length; i0++) if (list[i0] !== p1k) { pickIdx0 = list[i0]; break; } if (pickIdx0 >= 0) p2.knight = pickIdx0; else if (list.length) p2.knight = list[0]; } }
    } else {
      /* Select screen: Off -> first other unlocked knight -> ... -> last other knight -> Off. */
      var cands = list.filter(function (k) { return k !== p1k; });
      if (!p2.on) {
        if (cands.length) { p2.on = true; p2.knight = cands[0]; } else p2.on = false;
      } else if (!cands.length) {
        p2.on = false;
      } else {
        var at = cands.indexOf(p2.knight);
        if (at < 0) p2.knight = cands[0];
        else if (at >= cands.length - 1) p2.on = false;
        else p2.knight = cands[at + 1];
      }
    }
    saveProfile(); syncP2UI();
    if (S.screen === "map") renderMap(); if (S.screen === "select") markSelect();
    return p2.on;
  }
  function applyStatsToPlayer() {
    if (!P) return; var cs = computeStats(knightIndex(P.heroId));
    P.maxHp = cs.hp; P.maxMana = cs.mana; P.dmg = cs.dmg; P.speed = cs.speed; P.reach = cs.reach; P.manaRegen = cs.manaRegen;
    P.crit = cs.crit; P.spellPower = cs.spellPower; P.defense = cs.defense; P.blockPct = cs.blockPct; P.goldMult = cs.goldMult; P.xpMult = cs.xpMult;
    P.regen = cs.regen; P.attackSpeed = cs.attackSpeed; P.level = cs.level; P.xp = cs.xp; P.xpNeed = cs.xpNeed; P.points = cs.points;
    P.wtype = cs.weaponType; P.shieldId = cs.shieldId; P.petId = cs.petId; P.revivePet = cs.revivePet;
    P.hp = Math.min(P.hp, P.maxHp); P.mana = Math.min(P.mana, P.maxMana);
  }
  function resetStageArrays() {
    enemies.length = 0; props.length = 0; pickups.length = 0; projectiles.length = 0; hazards.length = 0; particles.length = 0; popups.length = 0; slashes.length = 0;
    boss = null; touchMove.active = false; touchMove.x = 0; touchMove.y = 0; touchMove.id = null;
  }
  function beginIntro(idx, z) {
    var st = STAGES[idx];
    S.intro = 0.001; S.introDur = z === 3 ? 2.5 : 2.3; S.introOut = 0; S.introLanded = false;
    S.introCamFrom = S.zone * ZONE_W - 190;
    S.camX = S.introCamFrom; S.camTX = S.camX;
    tx(EL.introKicker, st.kicker + (z > 0 ? " · ZONE " + (z + 1) : ""));
    tx(EL.introTitle, st.name); tx(EL.introZone, st.zoneNames[z]); tx(EL.introGoal, st.goals[z]);
    if (EL.introStory) { if (z === 0) { EL.introStory.textContent = st.story || ""; EL.introStory.classList.remove("hidden"); } else { EL.introStory.textContent = ""; EL.introStory.classList.add("hidden"); } }
    EL.intro.className = "intro"; void EL.intro.offsetWidth; EL.intro.classList.add("show");
    document.body.classList.add("intro");
    if (P) { P.z = 240; P.vz = 0; P.state = "jump"; P.stateT = 0; P.x = z * ZONE_W + 200; P.y = 560; P.facing = 1; P.vx = 0; }
    if (P2) { P2.x = z * ZONE_W + 150; P2.y = 604; P2.z = 0; P2.vz = 0; P2.vx = 0; P2.facing = 1; P2.state = "idle"; P2.stateT = 0; }
    if (A) A.sfx("intro");
  }
  function endIntro() {
    if (S.introOut > 0) return;
    S.introOut = 0.26;
    if (EL.intro) EL.intro.classList.add("out");
  }
  function skipIntro() {
    if (S.intro <= 0 || S.introOut > 0 || S.intro < 0.18) return;
    S.intro = Math.max(S.intro, S.introDur - 0.02);
    endIntro();
  }
  function finishIntro() {
    S.intro = 0; S.introOut = 0;
    if (EL.intro) { EL.intro.classList.remove("show", "out"); EL.intro.classList.add("hidden"); }
    if (S.bossCardT <= 0) document.body.classList.remove("intro");
    var st = STAGES[S.stageIdx], z = S.zone;
    if (P && P.z > 0) { P.z = 0; P.vz = 0; P.state = "idle"; P.stateT = 0; burst(P.x, P.y, 6, "rgba(255,240,210,.65)", 8, "dust", 0.9); ring(P.x, P.y - 2, Art.KSTYLE[P.id].accent, 70); if (A) A.sfx("land"); }
    if (P2 && P2.z > 0) { P2.z = 0; P2.vz = 0; P2.state = "idle"; P2.stateT = 0; }
    if (z === 3) {
      if (boss && !S.bossCardSeen) showBossCard();
      else { setBanner(st.name, st.boss.title + " · " + st.boss.name, "boss", 2.4); if (A) { A.setMusic(st.boss.music || "boss"); A.resumeMusic(); A.sfx("bossRoar"); } }
    } else {
      setBanner(st.name, st.kicker + " · " + st.zoneNames[z], "gold", 2.2);
      if (A) A.sfx("stage");
    }
    updateHud(true);
  }
  function updateIntro(dt) {
    S.intro += dt;
    var u = clamp(S.intro / S.introDur, 0, 1), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    var zs = S.zone * ZONE_W;
    var target = P ? clamp(P.x - VW * 0.5 + P.facing * Math.min(70, VW * 0.07), zs, Math.max(zs, zs + ZONE_W - VW)) : zs;
    S.camX = lerp(S.introCamFrom, target, e); S.camTX = S.camX;
    if (P) {
      var wasAir = P.z > 1;
      var drop = 1 - clamp((S.intro - 0.3) / (S.introDur * 0.5), 0, 1), de = drop * drop;
      P.z = de * 240; P.state = P.z > 1 ? "jump" : "idle"; P.stateT += dt;
      if (wasAir && P.z <= 0.01 && !S.introLanded) {
        S.introLanded = true; burst(P.x, P.y, 8, "rgba(255,240,210,.7)", 10, "dust", 1.1); ring(P.x, P.y - 2, Art.KSTYLE[P.id].accent, 80); shake(0.18); if (A) A.sfx("land");
      }
    }
    for (var i = 0; i < enemies.length; i++) { var en = enemies[i]; if (en.state === "spawn") en.stateT = Math.min(en.stateT + dt, 0.34); }
    updateFx(dt);
    if (S.introOut > 0) { S.introOut -= dt; if (S.introOut <= 0) finishIntro(); }
    else if (S.intro >= S.introDur) endIntro();
  }
  function showBossCard() {
    if (!boss) return;
    S.bossCardT = 0.001; S.bossCardDur = 1.95; S.bossCardOut = 0;
    tx(EL.bossCardTitle, boss.title); tx(EL.bossCardName, boss.name); tx(EL.bossCardSub, boss.banter || STAGES[S.stageIdx].goals[3]);
    EL.bossCard.className = "boss-card"; void EL.bossCard.offsetWidth; EL.bossCard.classList.add("show");
    document.body.classList.add("intro");
    S.bannerT = 0; hideBanner();
    flash(0.45); shake(0.6);
    if (A) { A.setMusic(boss.spec && boss.spec.music ? boss.spec.music : "boss"); A.resumeMusic(); A.sfx("bossCard"); }
    if (P) { P.state = "idle"; P.stateT = 0; P.vx = 0; P.comboBuf = false; }
  }
  function endBossCard() {
    if (S.bossCardT <= 0 || S.bossCardOut > 0 || S.bossCardT < 0.25) return;
    S.bossCardOut = 0.24; S.bossCardT = Math.max(S.bossCardT, S.bossCardDur - 0.01);
    if (EL.bossCard) EL.bossCard.classList.add("out");
  }
  function finishBossCard() {
    S.bossCardT = 0; S.bossCardOut = 0; S.bossCardSeen = true;
    if (EL.bossCard) { EL.bossCard.classList.remove("show", "out"); EL.bossCard.classList.add("hidden"); }
    if (S.intro <= 0) document.body.classList.remove("intro");
    if (boss) { boss.state = "idle"; boss.stateT = 0; boss.cd = 1.15; }
    updateHud(true);
  }
  function updateBossCard(dt) {
    S.bossCardT += dt;
    var zs = S.zone * ZONE_W;
    if (boss) {
      var tc = clamp(boss.x - VW * 0.52, zs, Math.max(zs, zs + ZONE_W - VW));
      S.camX = lerp(S.camX, tc, 1 - Math.exp(-4 * dt)); S.camTX = S.camX;
      if (P) boss.facing = sign(P.x - boss.x) || boss.facing;
    }
    if (P) { P.stateT += dt; P.flash = Math.max(0, P.flash - dt); P.invuln = Math.max(P.invuln, 0.2); }
    updateFx(dt);
    if (S.bossCardOut > 0) { S.bossCardOut -= dt; if (S.bossCardOut <= 0) finishBossCard(); }
    else if (S.bossCardT >= S.bossCardDur) endBossCard();
  }
  function startStage(idx, startZone, opts) {
    idx = clamp(parseInt(idx, 10) || 0, 0, LAST_STAGE);
    if (idx > (profile.unlockedStage || 0) && !S.debugUnlock) idx = clamp(profile.unlockedStage || 0, 0, LAST_STAGE);
    if (!profile.heroes[KNIGHTS[profile.knight].id]) profile.knight = unlockedKnightList()[0] || 0;
    resetStageArrays(); clearInput(); S.arena = false; S.rush = false; S.horde = false;
    S.stageIdx = idx; profile.currentStage = idx;
    S.zone = 0; S.zonePhase = "idle"; S.stageTime = 0; S.camX = 0; S.camTX = 0; S.runGold = 0; S.score = 0; S.combo = 0; S.comboT = 0;
    S.maxCombo = 0; S.kos = 0; S.hits = 0; S.dealt = 0; S.shake = 0; S.hitStop = 0; S.slowmo = 1; S.slowmoT = 0; S.finishT = 0; S.deadT = 0;
    S.stageCleared = false; S.goT = 0; S.bannerT = 0; S.hintT = 0; S.flashA = 0; S.bossIntro = 0; S.transitionT = 0; S.paused = false; S.results = null;
    S.intro = 0; S.introOut = 0; S.bossCardT = 0; S.bossCardOut = 0; S.bossCardSeen = false; S.comboRankIdx = 0; S.introLanded = false;
    S.reviveT = 0; S.reviveNeedAlly = false; S.ult = null; S.ultAcc = 0; S.stageXp = 0; S.stageLvlBefore = 1; S.stageLevelUps = 0; S.newUnlocks = []; S.troveFound = []; S.gateT = 0;
    document.body.classList.remove("intro");
    if (EL.intro) { EL.intro.classList.remove("show", "out"); EL.intro.classList.add("hidden"); }
    if (EL.bossCard) { EL.bossCard.classList.remove("show", "out"); EL.bossCard.classList.add("hidden"); }
    P2 = null; ACT2 = null; makePlayer(); makePlayer2(); BOT = null; makeBot();
    showScreen("playing"); resize();
    EL.hintBar.classList.remove("fade"); toggle(EL.bossBar, false); toggle(EL.goPrompt, false); hideBanner();
    try { Art.drawKnightPortrait(EL.hudEmblem, knightArt(profile.knight), 0.2); } catch (e) {}
    tx(EL.hudKnightName, P.k.name); tx(EL.stageName, STAGES[idx].name);
    if (A) { A.init(); A.resume(); A.setMusic(STAGES[idx].music); A.resumeMusic(); }
    var z0 = clamp(parseInt(startZone, 10) || 0, 0, 3);
    enterZone(z0, true, { quiet: true, noCard: true });
    if (opts && opts.skipIntro) { S.intro = 0; S.bossCardSeen = true; finishIntro(); }
    else beginIntro(idx, z0);
    updateHud(true);
  }
  function buildProps(z) {
    var zs = z * ZONE_W, seed = S.stageIdx * 131 + z * 47 + 9;
    function rr() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    var n = 3 + Math.floor(rr() * 2), names = S.stageIdx === 3 ? ["barrel", "barrel", "bush"] : ["crate", "barrel", "bush", "crate"];
    for (var i = 0; i < n; i++) {
      var type = names[Math.floor(rr() * names.length)];
      var x = zs + 410 + i * 190 + rr() * 80, y = GROUND_TOP + 44 + Math.floor(rr() * 3) * 44;
      if (Math.abs(x - (zs + 170)) < 70) x += 160;
      props.push({ x: x, y: y, type: type, hp: type === "bush" ? 1 : 2, dead: false, hitFlash: 0, seed: rr() * 10 });
    }
  }
  function spawnEnemy(type, x, y, quiet) {
    var def = ENEMY[type] || ENEMY.grunt, diff = DIFFICULTY[profile.insane ? "insane" : "normal"];
    if (!x) x = S.zone * ZONE_W + 850; if (y == null) y = 560;
    var zs = S.zone * ZONE_W, hp = Math.round(def.hp * diff.hp);
    var e = { type: type in ENEMY ? type : "grunt", def: def, x: clamp(x, zs + 50, zs + ZONE_W - 50), y: clamp(y, GROUND_TOP + 24, GROUND_BOT - 4),
      z: 0, vz: 0, vx: 0, facing: x > (P ? P.x : 0) ? -1 : 1, state: quiet ? "chase" : "spawn", stateT: 0,
      hp: hp, maxHp: hp, hitFlash: 0, seed: Math.random() * 9, scale: def.scale, dead: false, deadT: 0, hurtT: 0, launched: false,
      cd: Math.random() * 0.6 + 0.25, windupDur: def.windup, actDur: def.attackDur, hitDone: false, guardBreak: 0, stagger: 0, tpCd: 1 + Math.random() * 1.5, action: "",
      xpVal: Math.round(def.xp * diff.xp), slowT: 0, burnT: 0, poisonT: 0, stunT: 0, burnTick: 0, poisonTick: 0 };
    enemies.push(e);
    if (!quiet) burst(e.x, e.y, 20, "#d9c6a2", 4, "dust", 0.6);
    return e;
  }
  function spawnWave(types) {
    var zs = S.zone * ZONE_W, n = types.length;
    for (var i = 0; i < n; i++) {
      var type = types[i], tkind = (ENEMY[type] || {}).kind, ranged = tkind === "archer" || tkind === "caster";
      var x = zs + 720 + ((i * 137 + S.stageIdx * 53 + S.zone * 71) % 420) + (ranged ? 70 : 0);
      var y = GROUND_TOP + 38 + ((i * 67 + S.zone * 43 + S.stageIdx * 29) % 170);
      spawnEnemy(type, x, y, i % 2 === 0);
    }
    /* Later chapters throw bigger crowds at you: one extra foe from chapter 5, two from chapter 10. */
    var extra = S.stageIdx >= 9 ? 2 : S.stageIdx >= 4 ? 1 : 0;
    for (var ex = 0; ex < extra; ex++) {
      var xt = types[(ex + 1) % n], xk = (ENEMY[xt] || {}).kind, xr = xk === "archer" || xk === "caster";
      var xx = zs + 760 + ((ex * 211 + S.stageIdx * 61 + S.zone * 97) % 300) + (xr ? 70 : 0);
      var xy = GROUND_TOP + 54 + ((ex * 83 + S.zone * 37 + S.stageIdx * 17) % 140);
      spawnEnemy(xt, xx, xy, true);
    }
  }
  function spawnBoss() {
    var st = STAGES[S.stageIdx], b = st.boss, zs = S.zone * ZONE_W, diff = DIFFICULTY[profile.insane ? "insane" : "normal"], hp = Math.round(b.hp * diff.hp);
    boss = { type: "boss", isBoss: true, bossKind: b.kind, name: b.name, title: b.title, x: zs + 910, y: 560, z: 0, vz: 0, vx: 0, facing: -1,
      state: "idle", stateT: 0, actKind: "", actDur: 0.8, phase: 1, hp: hp, maxHp: hp, hitFlash: 0, seed: 4.3, scale: b.scale,
      dead: false, deadT: 0, cd: 1.5, cycle: 0, hitDone: false, lockX: 0, lockY: 560, chargeDir: -1, teleT: 0, skipTurn: false,
      acts: b.acts || null, phases: b.phases || 2, spec: b, adds: b.adds || ["grunt"], banter: b.banter || "", slowT: 0, burnT: 0, poisonT: 0, stunT: 0, burnTick: 0, poisonTick: 0, xpVal: Math.round(110 * diff.xp) };
    tx(EL.bossTitle, b.title); tx(EL.bossName, b.name); wid(EL.bossFill, 100); toggle(EL.bossBar, true);
    S.bossCardSeen = false; S.bossIntro = 0.9;
    burst(boss.x, boss.y, 30, "#ffcf7a", 14, "dust", 1.2); ring(boss.x, boss.y - 2, "#ff8a5c", 130);
  }
  function enterZone(z, initial, opts) {
    opts = opts || {};
    z = clamp(z, 0, 3); S.zone = z; S.zonePhase = "fighting"; S.goT = 0; S.gateT = 0;
    var zs = z * ZONE_W, st = STAGES[S.stageIdx];
    if (!initial) {
      projectiles.length = 0; hazards.length = 0;
      P.x = zs + 115; P.y = 560; P.z = 0; P.vz = 0; P.vx = 0; P.facing = 1; P.state = "idle"; P.stateT = 0; P.invuln = Math.max(P.invuln, 0.6);
      S.camX = zs; S.camTX = zs; flash(0.16);
    }
    if (initial && z > 0) { P.x = zs + 115; P.y = 560; S.camX = zs; S.camTX = zs; }
    if (P2) { P2.x = zs + 150; P2.y = 604; P2.z = 0; P2.vz = 0; P2.vx = 0; P2.facing = 1; P2.state = "idle"; P2.stateT = 0; P2.invuln = Math.max(P2.invuln || 0, 0.6); if (P2.dead || P2.reviveT > 0) { P2.dead = false; P2.reviveT = 0; P2.reviveNeedAlly = false; P2.coopIdle = 0; P2.hp = Math.max(1, Math.round(P2.maxHp * 0.6)); } }
    S.camTX = zs;
    buildProps(z);
    if (z === 3) {
      spawnBoss();
      if (!opts.quiet) {
        if (opts.noCard) {
          setBanner(st.name, st.boss.title + " · " + st.boss.name, "boss", 2.4);
          if (A) { A.setMusic(st.boss.music || "boss"); A.resumeMusic(); A.sfx("bossRoar"); }
        } else showBossCard();
      }
    } else {
      spawnWave(st.waves[z]);
      if (!opts.quiet) {
        if (initial) setBanner(st.name, st.kicker + " · " + st.zoneNames[z], "gold", 2.4);
        else setBanner(st.zoneNames[z], "ZONE " + (z + 1) + " · " + st.goals[z], "", 2.0);
        if (A) A.sfx("stage");
      }
    }
    toggle(EL.goPrompt, false);
    updateHud(true);
  }
  function zoneCleared() {
    S.zonePhase = "cleared"; S.goT = 0.35; S.gateT = 1.25;
    if (S.zone < 3) {
      toggle(EL.goPrompt, true);
      spawnZoneChest();
      if (A) A.sfx("confirm");
      setBanner("AREA CLEAR", S.zone < 2 ? "Smash the chest, then head right →" : "The champion's lair lies ahead →", "gold", 1.6);
    }
  }
  function advanceZone() {
    if (S.zone >= 3) return;
    enterZone(S.zone + 1, false);
  }
  function pauseGame() {
    if (S.screen !== "playing") return;
    clearInput(); showScreen("pause");
    tx(EL.pauseSub, S.rush ? RUSH.name + " · Champion " + Math.min(RUSH.order.length, (S.rushIdx || 0) + 1) + " / " + RUSH.order.length : S.arena ? ARENA.name + " · Wave " + Math.max(1, S.arenaWave || 1) : S.horde ? HORDE.name + " · Wave " + Math.max(1, S.hordeWave || 1) : STAGES[S.stageIdx].name + " · " + STAGES[S.stageIdx].zoneNames[S.zone]);
    if (EL.restartBtn) tx(EL.restartBtn, S.rush ? "Restart Rush" : S.arena ? "Restart Arena" : S.horde ? "Restart Horde" : "Restart Stage");
    if (A) A.pauseMusic();
  }
  function resumeGame() {
    if (S.screen !== "pause") return;
    showScreen("playing"); lastT = performance.now();
    if (A) { A.resumeMusic(); A.resume(); }
  }
  function restartStage() { if (A) A.resumeMusic(); if (S.rush) { saveProfile(); startRush(); return; } if (S.arena) { saveProfile(); startArena(); return; } if (S.horde) { saveProfile(); startHorde(); return; } startStage(S.stageIdx); }
  function quitToTitle() {
    clearInput(); resetStageArrays(); BOT = null; P2 = null; ACT2 = null; S.rush = false; S.paused = false; S.slowmo = 1; S.slowmoT = 0; S.deadT = 0; S.finishT = 0; S.arena = false; S.horde = false; S.reviveT = 0; S.ult = null;
    S.intro = 0; S.introOut = 0; S.bossCardT = 0; S.bossCardOut = 0;
    profile = loadProfile() || profile; saveProfile();
    showScreen("title"); refreshTitle(); music("title"); if (A) A.resume();
  }
  function showVictory() {
    profile = loadProfile() || profile;
    if (EL.vicStats) {
      var doneCount = 0; for (var ci = 0; ci < NSTAGES; ci++) if (profile.cleared[ci]) doneCount++;
      var pr = 0; for (var pv = 0; pv < 4; pv++) if (profile.princesses[pv]) pr++;
      EL.vicStats.innerHTML = '<div><span>Stages cleared</span><b>' + doneCount + ' / ' + NSTAGES + '</b></div><div><span>Princesses rescued</span><b>' + pr + ' / 4</b></div>' +
        '<div><span>Total knockouts</span><b>' + profile.totalKos + '</b></div><div><span>Knights unlocked</span><b>' + unlockedKnightList().length + ' / ' + KNIGHTS.length + '</b></div>';
    }
    showScreen("victory"); if (A) { A.setMusic("victory"); A.resumeMusic(); A.sfx("fanfare"); }
  }
  function stageClear() {
    if (S.stageCleared || S.screen !== "playing") return;
    if (S.arena) { arenaEnd(); return; }
    if (S.rush) { rushNext(); return; }
    if (S.horde) { hordeEnd(); return; }
    S.stageCleared = true; S.zonePhase = "cleared"; S.finishT = 0; S.slowmo = 1; S.slowmoT = 0; clearInput();
    toggle(EL.goPrompt, false); toggle(EL.bossBar, false); hazards.length = 0; projectiles.length = 0;
    var st = STAGES[S.stageIdx], diff = DIFFICULTY[profile.insane ? "insane" : "normal"], bonus = Math.round((40 + S.stageIdx * 14) * diff.gold);
    S.runGold += bonus;
    profile.cleared[S.stageIdx] = true;
    if (S.stageIdx >= (profile.unlockedStage || 0)) profile.unlockedStage = Math.min(LAST_STAGE, S.stageIdx + 1);
    profile.gold = (profile.gold || 0) + S.runGold;
    profile.bestScore = Math.max(profile.bestScore || 0, S.score);
    profile.bestCombo = Math.max(profile.bestCombo || 0, S.maxCombo);
    profile.totalKos = (profile.totalKos || 0) + S.kos;
    if (S.stageIdx === LAST_STAGE) { profile.wins = (profile.wins || 0) + 1; profile.completed = true; }
    var rescued = null;
    if (st.princess) { var pidx = PRINCESS_IDS.indexOf(st.princess.id); if (pidx >= 0 && !profile.princesses[pidx]) { profile.princesses[pidx] = true; rescued = st.princess; } }
    profile.currentStage = S.stageIdx < LAST_STAGE ? S.stageIdx + 1 : LAST_STAGE;
    var xpGain = Math.round((70 + S.stageIdx * 26 + S.kos * 2) * diff.xp * ((P && P.xpMult) || 1));
    S.stageXp = xpGain; S.stageLvlBefore = P ? P.level : 1; S.stageLevelUps = 0;
    gainXP(xpGain, true);
    if (ACT2 && ACT2 !== ACT1) gainXP(xpGain, true, ACT2);
    var unlocked = checkUnlocks();
    saveProfile();
    var pts = S.maxCombo * 2 + S.kos * 3 + (P && P.maxHp ? (P.hp / P.maxHp) * 40 : 0) + Math.max(0, 250 - S.stageTime) / 8;
    var rank = pts >= 130 ? "S" : pts >= 85 ? "A" : "B";
    var quips = { S: "A flawless ballad! The bards are already sprinting for the tavern.", A: "A fine day's brawling. The road is safer and your boots are heavier.", B: "Not pretty, but the crownbreakers won. The campfire will mend what hurts." };
    S.lastRank = rank;
    S.results = { arena: false, stage: st, stageIdx: S.stageIdx, time: S.stageTime, kos: S.kos, combo: S.maxCombo, gold: S.runGold, score: S.score, rank: rank, bonus: bonus,
      xp: xpGain, levelUps: S.stageLevelUps, points: P ? P.points : 0, p2points: P2 ? P2.points : 0, p2name: P2 ? P2.k.name : "", unlocked: unlocked.map(function (k) { return k.name; }), rescued: rescued, quip: quips[rank], trove: (S.troveFound || []).slice() };
    fillResults(S.results);
    showScreen("results"); if (A) { A.sfx("fanfare"); A.setMusic("map"); A.resumeMusic(); }
    updateHud(true);
  }
  function fillResults(r) {
    var st = r.stage || STAGES[0];
    tx(EL.resKicker, r.rush ? (r.rank === "S" ? "BOSS RUSH · ALL CHAMPIONS" : "BOSS RUSH · GAUNTLET") : r.arena ? "TRIAL ARENA" : r.horde ? "ENDLESS HORDE" : (r.rank === "S" ? "STAGE CLEAR · PERFECT" : "STAGE CLEAR"));
    tx(EL.resTitle, r.rush ? RUSH.name : r.arena ? ARENA.name : r.horde ? HORDE.name : st.name); tx(EL.resRank, r.rush ? (r.rank === "S" ? "S" : "★") : (r.arena || r.horde) ? "★" : r.rank);
    EL.resRank.className = "rank-badge" + (!r.arena && !r.rush && r.rank === "A" ? " rank-a" : !r.arena && !r.rush && r.rank === "B" ? " rank-b" : "");
    tx(EL.resQuip, r.quip || ""); tx(EL.resTime, fmtTime(r.time || 0)); tx(EL.resKos, String(r.kos || 0)); tx(EL.resCombo, String(r.combo || 0));
    tx(EL.resGold, "+" + (r.gold || 0)); tx(EL.resScore, (r.score || 0).toLocaleString());
    if (EL.resXp) tx(EL.resXp, r.rush ? "+" + (r.xp || 0) + " XP · " + (r.wave || 0) + " / " + RUSH.order.length + " champions" : r.arena ? "+" + (r.xp || 0) + " XP · wave " + r.wave : r.horde ? "+" + (r.xp || 0) + " XP · horde wave " + r.wave : "+" + (r.xp || 0) + " XP" + (r.levelUps > 0 ? " · LEVEL UP ×" + r.levelUps : ""));
    if (EL.resXpFill) wid(EL.resXpFill, P ? clamp(P.xp / P.xpNeed * 100, 0, 100) : 0);
    var notes = [];
    if (r.unlocked && r.unlocked.length) notes.push("New knight unlocked: " + r.unlocked.join(", ") + "!");
    if (r.rescued) notes.push(r.rescued.name + " is safe!");
    if (r.trove && r.trove.length) notes.push("Treasure found: " + r.trove.join(", ") + " — equip it at camp.");
    if (r.arena && r.wave >= ARENA.unlockWave) notes.push("Trial Arena best: wave " + r.wave + "!");
    if (r.horde) notes.push("Endless Horde best: wave " + r.wave + "!");
    if (r.points > 0) notes.push(r.points + " stat point" + (r.points > 1 ? "s" : "") + " to spend — open Hero to level up.");
    if (r.p2points > 0) notes.push(r.p2name + " has " + r.p2points + " stat point" + (r.p2points > 1 ? "s" : "") + " to spend in Hero too.");
    if (EL.resNew) { EL.resNew.textContent = notes.join(" "); EL.resNew.classList.toggle("hidden", notes.length === 0); }
    if (EL.resLevelBtn) EL.resLevelBtn.classList.toggle("hidden", !(r.points > 0) || r.arena);
    tx(EL.resNextBtn, (r.arena || r.rush || r.horde) ? "Back to Map →" : (r.stageIdx === LAST_STAGE ? "See the Ending →" : "Continue Journey →"));
    tx(EL.resReplayBtn, (r.arena || r.rush || r.horde) ? "Try Again" : "Replay Stage");
  }
  function resultsNext() {
    if (!S.results) return;
    if (S.results.arena || S.results.rush || S.results.horde) { S.rush = false; S.horde = false; openMap(); return; }
    if (S.stageIdx === LAST_STAGE) { openCutscene("ending", function () { showVictory(); }); return; }
    var rescued = S.results.rescued;
    if (rescued) {
      var pm = PRINCESS_META[rescued.id] || {};
      openStoryCard({ kicker: "PRINCESS RESCUED", title: rescued.name, tag: rescued.title, text: "\u201C" + rescued.line + "\u201D", art: "princess", id: rescued.id,
        color: pm.color || "#ff8ab0", dark: pm.dark || "#3a1a2a", sound: "princess", button: "Continue Journey →" }, function () { openMap(); });
    } else openMap();
  }
  function playerDown(actor) {
    var P = actor || actor1();
    if (!P || P.dead) return;
    P.hp = 0; P.state = "downed"; P.stateT = 0; P.vx = 0; P.vz = 0; P.z = 0; S.combo = 0; S.comboT = 0; S.comboRankIdx = 0; S.shake = Math.max(S.shake, 0.7); S.hitStop = Math.max(S.hitStop, 0.09);
    burst(P.x, P.y - 40, 40, "#ffd6c4", 12, "star", 1.1); if (A) A.sfx("enemyDie");
    toggle(EL.goPrompt, false);
    var mate = P === ACT2 ? ACT1 : ACT2;
    if (P.revives > 0) {
      P.revives--;
      if (P.revivePet && !P.revivePetUsed) P.revivePetUsed = true; else profile.inventory.feather = Math.max(0, (profile.inventory.feather || 0) - 1);
      saveProfile(); P.dead = true; P.reviveT = 1.1; P.reviveNeedAlly = false; P.coopIdle = 0;
      setBanner("SECOND WIND!", P.revivePet && P.revivePetUsed ? "Your phoenix chick fans the flames!" : "A revive feather pulls you back up!", "gold", 1.7);
      return;
    }
    if (mate && !mate.dead) {
      /* Co-op: the partner can walk over and pull the fallen knight back up. */
      P.allyReviveUsed = true; P.dead = true; P.reviveT = 2.6; P.reviveNeedAlly = true; P.coopIdle = 0;
      setBanner("KNOCKED DOWN!", P.k.name + " is down — " + mate.k.name + ", stand close to revive!", "red", 2.1);
      return;
    }
    if (BOT && allyOn && !P.allyReviveUsed && !S.arena && !S.rush && !S.horde && P === ACT1) {
      P.allyReviveUsed = true; P.dead = true; P.reviveT = 0; P.reviveNeedAlly = false; S.reviveT = 2.4; S.reviveNeedAlly = true;
      setBanner("KNOCKED DOWN!", BOT.k.name + " is running to help!", "red", 1.9);
      return;
    }
    P.dead = true; P.reviveT = 0; P.reviveNeedAlly = false;
    S.deadT = 1.25; S.slowmo = 0.5; S.slowmoT = 1.25;
  }
  function revivePlayer(actor) {
    var P = actor || actor1();
    if (!P) return;
    P.dead = false; P.hp = Math.max(1, Math.round(P.maxHp * 0.5)); P.mana = Math.min(P.maxMana, P.mana + P.maxMana * 0.3); P.invuln = 2.2; P.flash = 0; P.state = "idle"; P.stateT = 0; P.vx = 0; P.vz = 0; P.z = 0;
    P.reviveT = 0; P.reviveNeedAlly = false; P.coopIdle = 0;
    if (P === ACT1) { S.reviveT = 0; S.reviveNeedAlly = false; }
    if (S.deadT > 0 && aliveActorList().length > 0) { S.deadT = 0; S.slowmo = 1; S.slowmoT = 0; }
    popup(P.x, P.y - 160, "BACK UP!", "#ffe08a", 30); ring(P.x, P.y - 2, "#ffe08a", 120); burst(P.x, P.y - 50, 50, "#ffe08a", 16, "star", 1.2); shake(0.25);
    if (A) A.sfx("revive");
  }
  function reviveActor(a) { withActor(a, function () { revivePlayer(a); }); }
  /* Feathers, partner revives and the ally bot all run on their own clocks. */
  function tickRevives(dt) {
    var list = [ACT1, ACT2];
    for (var i = 0; i < list.length; i++) {
      var a = list[i]; if (!a || !a.dead || !(a.reviveT > 0)) continue;
      if (a.reviveNeedAlly) {
        var mate = a === ACT2 ? ACT1 : ACT2;
        if (mate && !mate.dead) {
          if (Math.hypot(mate.x - a.x, mate.y - a.y) < 98) { a.reviveT -= dt; if (Math.random() < dt * 8) burst(a.x, a.y - 40, 40, Art.KSTYLE[mate.id].accent, 2, "star", 0.6); }
          else { /* partner is busy: after 9 seconds the fallen knight gets up alone so a stage can never soft-lock */ a.coopIdle = (a.coopIdle || 0) + dt; if (a.coopIdle > 9) a.reviveT = 0; }
          if (a.reviveT <= 0) reviveActor(a);
        } else if (mate && mate.dead && (mate.reviveT || 0) <= 0) {
          a.reviveT = 0; a.reviveNeedAlly = false;
          if (S.deadT <= 0) { S.deadT = 1.0; S.slowmo = 0.5; S.slowmoT = 1.0; }
        }
      } else {
        a.reviveT -= dt;
        if (a.reviveT <= 0) reviveActor(a);
      }
    }
  }
  function showGameOver() {
    if (S.screen !== "playing") return;
    if (S.arena) { arenaEnd(); return; }
    if (S.rush) { rushEnd(); return; }
    if (S.horde) { hordeEnd(); return; }
    S.slowmo = 1; S.slowmoT = 0; S.deadT = 0; clearInput();
    profile.currentStage = Math.min(S.stageIdx, profile.unlockedStage || 0); saveProfile();
    tx(EL.overSub, STAGES[S.stageIdx].zoneNames[S.zone] + " got the better of " + (P ? P.k.name : "your knight") + ". The campfire is still warm — retry when ready.");
    showScreen("gameover"); if (A) A.pauseMusic();
  }

  /* ------------------------------------------------------------ boss rush */
  function rushSpec(kind) { for (var i = 0; i < STAGES.length; i++) if (STAGES[i].boss.kind === kind) return STAGES[i].boss; return STAGES[0].boss; }
  function startRush() {
    profile = loadProfile() || profile;
    if (!profile.heroes[KNIGHTS[profile.knight].id]) profile.knight = unlockedKnightList()[0] || 0;
    resetStageArrays(); clearInput(); BOT = null;
    S.arena = false; S.rush = true; S.horde = false; S.rushIdx = 0; S.rushDefeated = 0; S.rushXp = 0; S.stageIdx = 0; S.zone = 0; S.zonePhase = "fighting"; S.arenaWave = 0;
    S.stageTime = 0; S.camX = 0; S.camTX = 0; S.runGold = 0; S.score = 0; S.combo = 0; S.comboT = 0; S.maxCombo = 0; S.kos = 0; S.hits = 0; S.dealt = 0;
    S.shake = 0; S.hitStop = 0; S.slowmo = 1; S.slowmoT = 0; S.finishT = 0; S.deadT = 0; S.reviveT = 0; S.ult = null; S.stageCleared = false;
    S.goT = 0; S.bannerT = 0; S.flashA = 0; S.results = null; S.intro = 0; S.introOut = 0; S.bossCardT = 0; S.bossCardOut = 0; S.bossCardSeen = true; S.comboRankIdx = 0; S.paused = false; S.stageLevelUps = 0;
    document.body.classList.remove("intro"); toggle(EL.bossBar, false); toggle(EL.goPrompt, false); hideBanner();
    if (EL.intro) { EL.intro.classList.remove("show", "out"); EL.intro.classList.add("hidden"); }
    if (EL.bossCard) { EL.bossCard.classList.remove("show", "out"); EL.bossCard.classList.add("hidden"); }
    P2 = null; ACT2 = null; makePlayer(); P.x = 230; P.y = 560; makePlayer2(); if (P2) { P2.x = 160; P2.y = 612; } makeBot();
    showScreen("playing"); resize();
    if (EL.hintBar) EL.hintBar.classList.remove("fade");
    try { Art.drawKnightPortrait(EL.hudEmblem, knightArt(profile.knight), 0.2); } catch (e) {}
    tx(EL.hudKnightName, P.k.name); tx(EL.stageName, RUSH.name);
    if (A) { A.init(); A.resume(); A.setMusic(RUSH.music); A.resumeMusic(); A.sfx("bossCard"); }
    spawnRushBoss();
    updateHud(true);
  }
  function spawnRushBoss() {
    var kind = RUSH.order[S.rushIdx], spec = rushSpec(kind), total = RUSH.order.length, diff = DIFFICULTY[profile.insane ? "insane" : "normal"];
    S.zone = 0; S.zonePhase = "fighting"; S.goT = 0; projectiles.length = 0; hazards.length = 0; enemies.length = 0; pickups.length = 0; props.length = 0;
    S.camX = 0; S.camTX = 0; S.finishT = 0; S.stageCleared = false;
    var hp = Math.round(spec.hp * (0.62 + S.rushIdx * 0.05) * diff.hp);
    boss = { type: "boss", isBoss: true, bossKind: spec.kind, name: spec.name, title: spec.title, x: 930, y: 560, z: 0, vz: 0, vx: 0, facing: -1,
      state: "idle", stateT: 0, actKind: "", actDur: 0.8, phase: 1, hp: hp, maxHp: hp, hitFlash: 0, seed: 4.3, scale: spec.scale,
      dead: false, deadT: 0, cd: 1.6, cycle: 0, hitDone: false, lockX: 0, lockY: 560, chargeDir: -1, teleT: 0, skipTurn: false,
      acts: spec.acts || null, phases: spec.phases || 2, spec: spec, adds: spec.adds || ["grunt"], banter: "", rush: true, slowT: 0, burnT: 0, poisonT: 0, stunT: 0, burnTick: 0, poisonTick: 0,
      xpVal: Math.round((RUSH.xpBase + S.rushIdx * RUSH.xpStep) * diff.xp * 0.25) };
    tx(EL.bossTitle, spec.title); tx(EL.bossName, spec.name); wid(EL.bossFill, 100); toggle(EL.bossBar, true);
    burst(boss.x, boss.y, 30, "#ffcf7a", 14, "dust", 1.2); ring(boss.x, boss.y - 2, "#ff8a5c", 130);
    setBanner("CHAMPION " + (S.rushIdx + 1) + " / " + total, spec.title + " · " + spec.name, "boss", 1.9); if (A) A.sfx("bossRoar");
    updateHud(true);
  }
  function rushNext() {
    if (!S.rush) return;
    var total = RUSH.order.length, diff = DIFFICULTY[profile.insane ? "insane" : "normal"], idx = S.rushIdx;
    S.rushDefeated = Math.max(S.rushDefeated || 0, idx + 1);
    profile.rushBest = Math.max(profile.rushBest || 0, S.rushDefeated);
    var gold = Math.round((RUSH.goldBase + idx * RUSH.goldStep) * diff.gold * ((P && P.goldMult) || 1));
    var xp = Math.round((RUSH.xpBase + idx * RUSH.xpStep) * diff.xp);
    S.runGold += gold; S.rushXp = (S.rushXp || 0) + xp; S.score += 400 + idx * 120;
    gainXP(xp, true);
    if (ACT2 && ACT2 !== ACT1) gainXP(xp, true, ACT2);
    if (idx >= total - 1) { saveProfile(); rushEnd(); return; }
    S.rushIdx++; S.finishT = 0; S.slowmo = 1; S.slowmoT = 0; S.stageCleared = false; S.ult = null; S.deadT = 0; S.reviveT = 0;
    for (var a2 = 0; a2 < 2; a2++) {
      var act = a2 === 0 ? ACT1 : ACT2; if (!act) continue;
      act.dead = false; act.reviveT = 0; act.reviveNeedAlly = false; act.coopIdle = 0; act.state = "idle"; act.stateT = 0; act.vx = 0; act.vz = 0; act.z = 0;
      act.hp = act.hp <= 0 || act.hp == null ? Math.max(1, Math.round(act.maxHp * 0.45)) : Math.min(act.maxHp, act.hp + Math.round(act.maxHp * RUSH.heal));
      act.mana = Math.min(act.maxMana, act.mana + Math.round(act.maxMana * 0.45)); act.invuln = Math.max(act.invuln || 0, 1.1);
      act.x = 230 - a2 * 74; act.y = 560 + a2 * 52; act.facing = 1;
    }
    S.reviveT = 0; S.reviveNeedAlly = false;
    popup(P.x, P.y - 160, "CHAMPION DOWN! +" + gold + " gold", "#ffe08a", 26); ring(P.x, P.y - 2, "#ffe08a", 110);
    saveProfile(); spawnRushBoss();
  }
  function rushEnd() {
    if (!S.rush) return;
    S.rush = false; S.zonePhase = "cleared"; S.finishT = 0; S.deadT = 0; S.slowmo = 1; S.slowmoT = 0; S.reviveT = 0; S.ult = null; clearInput();
    toggle(EL.goPrompt, false); toggle(EL.bossBar, false); hazards.length = 0; projectiles.length = 0; boss = null; enemies.length = 0;
    var diff = DIFFICULTY[profile.insane ? "insane" : "normal"];
    profile.gold = (profile.gold || 0) + S.runGold;
    profile.rushBest = Math.max(profile.rushBest || 0, S.rushDefeated || 0);
    profile.bestScore = Math.max(profile.bestScore || 0, S.score);
    var cleared = (S.rushDefeated || 0) >= RUSH.order.length;
    if (cleared) { var bonus = Math.round(300 * diff.gold); profile.gold += bonus; S.runGold += bonus; }
    var unlocked = checkUnlocks(); saveProfile();
    S.results = { arena: false, rush: true, stage: { name: RUSH.name }, wave: S.rushDefeated || 0, time: S.stageTime, kos: S.kos, combo: S.maxCombo, gold: S.runGold, score: S.score, rank: cleared ? "S" : "★", xp: S.rushXp || 0, levelUps: S.stageLevelUps || 0,
      points: 0, unlocked: unlocked.map(function (k) { return k.name; }), quip: cleared ? "All sixteen champions toppled in one breath! The bards will need a bigger lute." : (S.rushDefeated || 0) + " of " + RUSH.order.length + " champions beaten. Best rush: " + profile.rushBest + ".", rescued: null };
    fillResults(S.results); showScreen("results"); if (A) { A.sfx("fanfare"); A.setMusic("map"); A.resumeMusic(); }
  }


  /* ------------------------------------------------------------ trial arena */
  function startArena() {
    profile = loadProfile() || profile;
    if (!profile.heroes[KNIGHTS[profile.knight].id]) profile.knight = unlockedKnightList()[0] || 0;
    resetStageArrays(); clearInput(); BOT = null;
    S.arena = true; S.rush = false; S.horde = false; S.arenaWave = 0; S.arenaXp = 0; S.stageIdx = 0; S.zone = 0; S.zonePhase = "fighting";
    S.stageTime = 0; S.camX = 0; S.camTX = 0; S.runGold = 0; S.score = 0; S.combo = 0; S.comboT = 0; S.maxCombo = 0; S.kos = 0; S.hits = 0; S.dealt = 0;
    S.shake = 0; S.hitStop = 0; S.slowmo = 1; S.slowmoT = 0; S.finishT = 0; S.deadT = 0; S.reviveT = 0; S.ult = null; S.stageCleared = false;
    S.goT = 0; S.bannerT = 0; S.flashA = 0; S.results = null; S.intro = 0; S.introOut = 0; S.bossCardT = 0; S.bossCardOut = 0; S.bossCardSeen = true; S.comboRankIdx = 0; S.paused = false;
    S.stageLevelUps = 0;
    document.body.classList.remove("intro"); toggle(EL.bossBar, false); toggle(EL.goPrompt, false); hideBanner();
    if (EL.intro) { EL.intro.classList.remove("show", "out"); EL.intro.classList.add("hidden"); }
    if (EL.bossCard) { EL.bossCard.classList.remove("show", "out"); EL.bossCard.classList.add("hidden"); }
    P2 = null; ACT2 = null; makePlayer(); P.x = 260; P.y = 560; makePlayer2(); if (P2) { P2.x = 175; P2.y = 612; } makeBot();
    showScreen("playing"); resize();
    if (EL.hintBar) EL.hintBar.classList.remove("fade");
    try { Art.drawKnightPortrait(EL.hudEmblem, knightArt(profile.knight), 0.2); } catch (e) {}
    tx(EL.hudKnightName, P.k.name); tx(EL.stageName, ARENA.name);
    if (A) { A.init(); A.resume(); A.setMusic(ARENA.music); A.resumeMusic(); A.sfx("intro"); }
    setBanner(ARENA.name, "Endless waves · best wave " + (profile.arenaBest || 0), "gold", 2.0);
    S.zonePhase = "cleared"; S.goT = 0.7;
    updateHud(true);
  }
  function startArenaWave() {
    S.arenaWave++; if (S.arenaWave > 1) S.score += 120 * S.arenaWave;
    profile.arenaBest = Math.max(profile.arenaBest || 0, S.arenaWave);
    var wave = S.arenaWave, pool = ARENA.pools[Math.min(ARENA.pools.length - 1, Math.floor((wave - 1) / 2))];
    var count = Math.min(8, 2 + Math.floor(wave / 2) + (wave >= 6 ? 1 : 0));
    if (wave % ARENA.miniBossWave === 0) {
      var kinds = ARENA.miniBosses, mk = kinds[(Math.floor(wave / ARENA.miniBossWave) - 1) % kinds.length];
      spawnArenaBoss(mk, wave);
      setBanner("WAVE " + wave, "Champion: " + mk.toUpperCase(), "boss", 1.9); if (A) A.sfx("bossRoar");
    } else {
      for (var i = 0; i < count; i++) {
        var type = pool[(i + wave) % pool.length];
        var x = 760 + ((i * 137 + wave * 71) % 420), y = GROUND_TOP + 38 + ((i * 67 + wave * 43) % 170);
        var e = spawnEnemy(type, x, y, i % 2 === 0);
        var hpk = 1 + (wave - 1) * 0.12; e.hp = Math.round(e.hp * hpk); e.maxHp = e.hp; e.xpVal = Math.round(e.xpVal * (1 + wave * 0.06));
      }
      setBanner("WAVE " + wave, "Foes: " + count, "gold", 1.5); if (A) A.sfx("stage");
    }
    for (var wa = 0; wa < 2; wa++) { var wact = wa === 0 ? ACT1 : ACT2; if (wact && wact.state === "victory") { wact.state = "idle"; wact.stateT = 0; } }
    var gained = checkUnlocks();
    if (gained.length) { saveProfile(); setBanner("KNIGHT UNLOCKED!", gained[0].name + " joins the roster!", "gold", 2.8); if (A) A.sfx("fanfare"); }
  }
  function spawnArenaBoss(kind, wave) {
    var spec = null;
    for (var i = 0; i < STAGES.length; i++) if (STAGES[i].boss.kind === kind) { spec = STAGES[i].boss; break; }
    if (!spec) spec = STAGES[0].boss;
    var hpScale = 0.7 + wave * 0.085, hp = Math.round(spec.hp * hpScale);
    boss = { type: "boss", isBoss: true, bossKind: spec.kind, name: spec.name, title: spec.title, x: 900, y: 560, z: 0, vz: 0, vx: 0, facing: -1, state: "idle", stateT: 0, actKind: "", actDur: 0.8, phase: 1,
      hp: hp, maxHp: hp, hitFlash: 0, seed: 4.3, scale: spec.scale * 0.92, dead: false, deadT: 0, cd: 1.4, cycle: 0, hitDone: false, lockX: 0, lockY: 560, chargeDir: -1, teleT: 0, skipTurn: false,
      acts: spec.acts || null, phases: spec.phases || 2, spec: spec, adds: spec.adds || ["grunt"], banter: "", arena: true, slowT: 0, burnT: 0, poisonT: 0, stunT: 0, burnTick: 0, poisonTick: 0, xpVal: 60 + wave * 8 };
    tx(EL.bossTitle, spec.title); tx(EL.bossName, spec.name); wid(EL.bossFill, 100); toggle(EL.bossBar, true);
    burst(boss.x, boss.y, 30, "#ffcf7a", 14, "dust", 1.2); ring(boss.x, boss.y - 2, "#ff8a5c", 130);
  }
  function arenaWaveClear() {
    S.zonePhase = "cleared"; S.goT = 1.5;
    var diff = DIFFICULTY[profile.insane ? "insane" : "normal"], wave = S.arenaWave;
    var gold = Math.round((ARENA.goldPerWave + wave * 2) * diff.gold * ((P && P.goldMult) || 1));
    S.runGold += gold; S.score += 200 + wave * 40;
    S.arenaXp = Math.round((ARENA.xpPerWave + wave * 5) * diff.xp);
    gainXP(S.arenaXp, false);
    if (ACT2 && ACT2 !== ACT1) gainXP(S.arenaXp, true, ACT2);
    popup(P.x, P.y - 150, "WAVE " + wave + " CLEAR!", "#ffe08a", 26); ring(P.x, P.y - 2, "#ffe08a", 100);
    saveProfile();
  }
  function arenaEnd() {
    if (!S.arena) return;
    S.arena = false; S.zonePhase = "cleared"; S.finishT = 0; S.deadT = 0; S.slowmo = 1; S.slowmoT = 0; S.reviveT = 0; S.ult = null; clearInput();
    toggle(EL.goPrompt, false); toggle(EL.bossBar, false); hazards.length = 0; projectiles.length = 0; boss = null;
    profile.gold = (profile.gold || 0) + S.runGold;
    profile.arenaBest = Math.max(profile.arenaBest || 0, S.arenaWave);
    profile.bestScore = Math.max(profile.bestScore || 0, S.score);
    var unlocked = checkUnlocks(); saveProfile();
    var wave = S.arenaWave, quip = wave >= 15 ? "The arena crowd roars your name!" : wave >= 10 ? "A grand showing. The crowd wants more!" : wave >= 5 ? "A brave run through the trials." : "The arena is tough. Shop, level up and try again.";
    S.results = { arena: true, stage: { name: ARENA.name }, wave: wave, time: S.stageTime, kos: S.kos, combo: S.maxCombo, gold: S.runGold, score: S.score, rank: "★", xp: S.arenaXp || 0, levelUps: S.stageLevelUps || 0,
      points: 0, unlocked: unlocked.map(function (k) { return k.name; }), quip: quip + " Best wave: " + profile.arenaBest + ".", rescued: null };
    fillResults(S.results); showScreen("results"); if (A) { A.sfx("fanfare"); A.setMusic("map"); A.resumeMusic(); }
  }

  /* ------------------------------------------------------------ endless horde */
  function startHorde() {
    profile = loadProfile() || profile;
    if (!profile.heroes[KNIGHTS[profile.knight].id]) profile.knight = unlockedKnightList()[0] || 0;
    resetStageArrays(); clearInput(); BOT = null;
    S.horde = true; S.arena = false; S.rush = false; S.hordeWave = 0; S.hordeXp = 0; S.stageIdx = 0; S.zone = 0; S.zonePhase = "fighting";
    S.stageTime = 0; S.camX = 0; S.camTX = 0; S.runGold = 0; S.score = 0; S.combo = 0; S.comboT = 0; S.maxCombo = 0; S.kos = 0; S.hits = 0; S.dealt = 0;
    S.shake = 0; S.hitStop = 0; S.slowmo = 1; S.slowmoT = 0; S.finishT = 0; S.deadT = 0; S.reviveT = 0; S.ult = null; S.stageCleared = false;
    S.goT = 0; S.bannerT = 0; S.flashA = 0; S.results = null; S.intro = 0; S.introOut = 0; S.bossCardT = 0; S.bossCardOut = 0; S.bossCardSeen = true; S.comboRankIdx = 0; S.paused = false;
    S.stageLevelUps = 0;
    document.body.classList.remove("intro"); toggle(EL.bossBar, false); toggle(EL.goPrompt, false); hideBanner();
    if (EL.intro) { EL.intro.classList.remove("show", "out"); EL.intro.classList.add("hidden"); }
    if (EL.bossCard) { EL.bossCard.classList.remove("show", "out"); EL.bossCard.classList.add("hidden"); }
    P2 = null; ACT2 = null; makePlayer(); P.x = 230; P.y = 560; makePlayer2(); if (P2) { P2.x = 165; P2.y = 612; } makeBot();
    showScreen("playing"); resize();
    if (EL.hintBar) EL.hintBar.classList.remove("fade");
    try { Art.drawKnightPortrait(EL.hudEmblem, knightArt(profile.knight), 0.2); } catch (e) {}
    tx(EL.hudKnightName, P.k.name); tx(EL.stageName, HORDE.name);
    if (A) { A.init(); A.resume(); A.setMusic(HORDE.music); A.resumeMusic(); A.sfx("intro"); }
    setBanner(HORDE.name, "Endless waves · best wave " + (profile.hordeBest || 0), "gold", 2.0);
    S.zonePhase = "cleared"; S.goT = 0.7;
    updateHud(true);
  }
  function startHordeWave() {
    S.hordeWave++; if (S.hordeWave > 1) S.score += 140 * S.hordeWave;
    profile.hordeBest = Math.max(profile.hordeBest || 0, S.hordeWave);
    var wave = S.hordeWave, pools = HORDE.pools, pool = pools[Math.min(pools.length - 1, Math.floor((wave - 1) / 3))];
    var count = Math.min(9, (HORDE.startFoes || 3) + Math.floor(wave / 2) + (wave >= 6 ? 1 : 0));
    if (wave % HORDE.miniBossWave === 0) {
      var kinds = HORDE.miniBosses, mk = kinds[(Math.floor(wave / HORDE.miniBossWave) - 1) % kinds.length];
      spawnHordeBoss(mk, wave);
      setBanner("HORDE WAVE " + wave, "Champion: " + mk.toUpperCase(), "boss", 1.9); if (A) A.sfx("bossRoar");
    } else {
      var elite = wave >= (HORDE.eliteWave || 4), hpk = 1 + (wave - 1) * 0.14 + (elite ? 0.18 : 0);
      for (var i = 0; i < count; i++) {
        var type = pool[(i + wave) % pool.length];
        var x = 760 + ((i * 137 + wave * 71) % 420), y = GROUND_TOP + 38 + ((i * 67 + wave * 43) % 170);
        var e = spawnEnemy(type, x, y, i % 2 === 0);
        e.hp = Math.round(e.hp * hpk); e.maxHp = e.hp; e.xpVal = Math.round(e.xpVal * (1 + wave * 0.07)); e.elite = elite;
        if (elite) e.scale = e.scale * 1.06;
      }
      setBanner(elite ? "HORDE WAVE " + wave + " · ELITE" : "HORDE WAVE " + wave, "Foes: " + count + (elite ? " · they hit harder and move faster" : ""), "gold", 1.5); if (A) A.sfx("stage");
    }
    for (var wa = 0; wa < 2; wa++) { var wact = wa === 0 ? ACT1 : ACT2; if (wact && wact.state === "victory") { wact.state = "idle"; wact.stateT = 0; } }
    var gained = checkUnlocks();
    if (gained.length) { saveProfile(); setBanner("KNIGHT UNLOCKED!", gained[0].name + " joins the roster!", "gold", 2.8); if (A) A.sfx("fanfare"); }
  }
  function spawnHordeBoss(kind, wave) {
    var spec = rushSpec(kind), hpScale = 0.66 + wave * 0.05, hp = Math.round(spec.hp * hpScale);
    boss = { type: "boss", isBoss: true, bossKind: spec.kind, name: spec.name, title: spec.title, x: 900, y: 560, z: 0, vz: 0, vx: 0, facing: -1, state: "idle", stateT: 0, actKind: "", actDur: 0.8, phase: 1,
      hp: hp, maxHp: hp, hitFlash: 0, seed: 4.3, scale: spec.scale * 0.9, dead: false, deadT: 0, cd: 1.4, cycle: 0, hitDone: false, lockX: 0, lockY: 560, chargeDir: -1, teleT: 0, skipTurn: false,
      acts: spec.acts || null, phases: spec.phases || 2, spec: spec, adds: spec.adds || ["grunt"], banter: "", horde: true, slowT: 0, burnT: 0, poisonT: 0, stunT: 0, burnTick: 0, poisonTick: 0, xpVal: 64 + wave * 8 };
    tx(EL.bossTitle, spec.title); tx(EL.bossName, spec.name); wid(EL.bossFill, 100); toggle(EL.bossBar, true);
    burst(boss.x, boss.y, 30, "#ffcf7a", 14, "dust", 1.2); ring(boss.x, boss.y - 2, "#ff8a5c", 130);
  }
  function hordeWaveClear() {
    S.zonePhase = "cleared"; S.goT = 1.5;
    var diff = DIFFICULTY[profile.insane ? "insane" : "normal"], wave = S.hordeWave;
    var gold = Math.round((HORDE.goldPerWave + wave * 2) * diff.gold * ((P && P.goldMult) || 1));
    S.runGold += gold; S.score += 220 + wave * 45;
    S.hordeXp = Math.round((HORDE.xpPerWave + wave * 5) * diff.xp);
    gainXP(S.hordeXp, false);
    if (ACT2 && ACT2 !== ACT1) gainXP(S.hordeXp, true, ACT2);
    var hlist = [ACT1, ACT2];
    for (var h = 0; h < hlist.length; h++) { var ha = hlist[h]; if (ha && !ha.dead) ha.hp = Math.min(ha.maxHp, ha.hp + Math.round(ha.maxHp * 0.10)); }
    popup(P.x, P.y - 150, "HORDE WAVE " + wave + " CLEAR!", "#ffe08a", 26); ring(P.x, P.y - 2, "#ffe08a", 100);
    saveProfile();
  }
  function hordeEnd() {
    if (!S.horde) return;
    S.horde = false; S.zonePhase = "cleared"; S.finishT = 0; S.deadT = 0; S.slowmo = 1; S.slowmoT = 0; S.reviveT = 0; S.ult = null; clearInput();
    toggle(EL.goPrompt, false); toggle(EL.bossBar, false); hazards.length = 0; projectiles.length = 0; boss = null; enemies.length = 0;
    profile.gold = (profile.gold || 0) + S.runGold;
    profile.hordeBest = Math.max(profile.hordeBest || 0, S.hordeWave);
    profile.bestScore = Math.max(profile.bestScore || 0, S.score);
    var unlocked = checkUnlocks(); saveProfile();
    var wave = S.hordeWave, quip = wave >= 16 ? "The horde will sing of you for a hundred winters!" : wave >= 10 ? "The horde broke on your blades like waves on a cliff!" : wave >= 5 ? "A mighty stand. The horde keeps coming!" : "The horde is merciless. Level up and try again.";
    S.results = { arena: false, rush: false, horde: true, stage: { name: HORDE.name }, wave: wave, time: S.stageTime, kos: S.kos, combo: S.maxCombo, gold: S.runGold, score: S.score, rank: "★", xp: S.hordeXp || 0, levelUps: S.stageLevelUps || 0,
      points: 0, unlocked: unlocked.map(function (k) { return k.name; }), quip: quip + " Best horde: wave " + profile.hordeBest + ".", rescued: null };
    fillResults(S.results); showScreen("results"); if (A) { A.sfx("fanfare"); A.setMusic("map"); A.resumeMusic(); }
  }

  /* ------------------------------------------------------------ combat helpers */
  var COMBO_RANKS = [[5, "NICE!"], [10, "GREAT!"], [15, "BRUTAL!"], [20, "SAVAGE!"], [30, "UNSTOPPABLE!"], [40, "LEGENDARY!"]];
  function comboAdd(n) {
    S.combo += n || 1; S.comboT = 2.4; if (S.combo > S.maxCombo) S.maxCombo = S.combo;
    S.score += 5 * Math.min(24, S.combo);
    while (S.comboRankIdx < COMBO_RANKS.length && S.combo >= COMBO_RANKS[S.comboRankIdx][0]) {
      var cr = COMBO_RANKS[S.comboRankIdx++];
      if (P) { popup(P.x, P.y - 182, cr[1], "#ffe08a", 30); ring(P.x, P.y - 2, "#ffe08a", 90); }
      if (EL.comboWrap) { EL.comboWrap.classList.remove("pop"); void EL.comboWrap.offsetWidth; EL.comboWrap.classList.add("pop"); }
      if (A) A.sfx("combo", { pitch: 1 + S.comboRankIdx * 0.05 });
      shake(0.16);
    }
  }
  /* Every knight in the party earns experience. T is the actor that gets the XP (Player 1, Player 2 or the bot). */
  function gainXP(n, quiet, actor) {
    var T = actor || P; if (!T) return 0;
    n = Math.max(0, Math.round(n || 0)); if (n <= 0) return 0;
    var h = heroRec(T.heroId), before = T.level, live = S.screen === "playing" && !S.stageCleared, primary = !ACT1 || T === ACT1;
    if (h.lvl < MAX_LEVEL) {
      h.xp = (h.xp || 0) + n;
      while (h.lvl < MAX_LEVEL && h.xp >= xpNeedFor(h.lvl)) {
        h.xp -= xpNeedFor(h.lvl); h.lvl++; h.points = (h.points || 0) + 1; if (primary) S.stageLevelUps = (S.stageLevelUps || 0) + 1;
        if (!quiet) { popup(T.x, T.y - 168, "LEVEL UP!", "#ffe08a", 26); ring(T.x, T.y - 2, "#ffe08a", 96); burst(T.x, T.y - 60, 44, "#ffe08a", 10, "star", 1); shake(0.22); if (A) A.sfx("levelup"); }
      }
      if (h.lvl >= MAX_LEVEL) h.xp = 0;
    }
    var ratio = T.maxHp ? T.hp / T.maxHp : 1;
    T.level = h.lvl; T.xp = h.xp; T.xpNeed = xpNeedFor(h.lvl); T.points = h.points;
    if (T.level > before) {
      withActor(T, applyStatsToPlayer); T.hp = Math.min(T.maxHp, Math.max(T.hp, Math.round(T.maxHp * ratio)));
      if (!quiet && primary) setBanner("LEVEL UP!", "Lv " + T.level + " · +1 stat point · open Hero after the fight", "gold", 2.0);
      else if (live) {
        popup(T.x, T.y - 168, "LEVEL UP!", "#ffe08a", 26); popup(T.x, T.y - 136, "+1 stat point", "#fff3c4", 20);
        ring(T.x, T.y - 2, "#ffe08a", 100); burst(T.x, T.y - 60, 44, "#ffe08a", 12, "star", 1.1);
        if (primary) setBanner("LEVEL UP!", "Lv " + T.level + " · +1 stat point — spend it in Hero", "gold", 1.9);
        if (A) A.sfx("levelup");
      }
    }
    return n;
  }
  /* Kills share XP with the whole party, whichever knight landed the blow. */
  function addXP(n) {
    var out = 0;
    if (ACT1) out = gainXP(n, true, ACT1);
    if (ACT2 && ACT2 !== ACT1) gainXP(n, true, ACT2);
    return out;
  }
  function spawnPickup(type, x, y, value) {
    pickups.push({ type: type, x: x, y: clamp(y, GROUND_TOP + 22, GROUND_BOT - 4), z: rnd(28, 70), vx: rnd(-100, 100), vy: rnd(-30, 30), vz: rnd(190, 340),
      value: value || 1, age: 0, life: 20, seed: rnd(0, 7), hitFlash: 0 });
    if (pickups.length > 80) pickups.shift();
  }
  function goldValue(base) { return Math.max(1, Math.round(base * ((P && P.goldMult) || 1))); }
  function rollDrops(e) {
    var n = e.type === "bulwark" ? 3 : e.type === "hound" ? 1 : 2;
    for (var i = 0; i < n; i++) spawnPickup("coin", e.x + rnd(-22, 22), e.y + rnd(-14, 14), 1);
    if (Math.random() < 0.2) spawnPickup("gem", e.x + rnd(-22, 22), e.y, 8);
    if (Math.random() < (P && P.hp < P.maxHp * 0.62 ? 0.26 : 0.08)) spawnPickup("food", e.x + rnd(-20, 20), e.y);
    if (Math.random() < (e.type === "bulwark" ? 0.4 : 0.1)) spawnPickup("potion", e.x + rnd(-20, 20), e.y);
    if (Math.random() < 0.16) spawnPickup("mana", e.x + rnd(-20, 20), e.y);
  }
  function eachTarget(fn) {
    for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) fn(enemies[i]);
    if (boss && !boss.dead) fn(boss);
  }
  function bossPhaseFor(b) {
    var f = b.hp / b.maxHp, n = b.phases || 2;
    if (b.bossKind === "regent") return f > 0.6 ? 1 : f > 0.4 ? 2 : 3;
    if (n >= 3) return f > 0.66 ? 1 : f > 0.33 ? 2 : 3;
    return f > 0.5 ? 1 : 2;
  }
  function applyStatus(e, st) {
    if (!e || e.dead || !st) return;
    if (st.burn) e.burnT = Math.max(e.burnT || 0, st.burn);
    if (st.poison) e.poisonT = Math.max(e.poisonT || 0, st.poison);
    if (st.slow) e.slowT = Math.max(e.slowT || 0, st.slow);
    if (st.stun) {
      if (e.isBoss) e.stunT = Math.max(e.stunT || 0, st.stun * 0.35);
      else { e.stunT = Math.max(e.stunT || 0, st.stun); if (e.state !== "down" && e.state !== "thrown") { e.state = "stunned"; e.stateT = 0; e.action = ""; } }
    }
  }
  function damageEnemy(e, dmg, opts) {
    opts = opts || {}; if (!e || e.dead) return 0;
    var kind = opts.kind || "light";
    if (!e.isBoss && (e.type === "bulwark" || e.type === "knight")) {
      if (e.guardBreak <= 0 && kind === "light" && opts.fromFront !== false) {
        e.hitFlash = 0.12; popup(e.x, e.y - 118, "BLOCK", "#cfd8ee", 20); ring(e.x + (P.x > e.x ? 24 : -24), e.y - 58, "#cfd8ee", 44);
        shake(0.08); if (A) A.sfx("guard"); return 0;
      }
      if (kind !== "light" && e.guardBreak <= 0) { e.guardBreak = 3.2; popup(e.x, e.y - 130, "GUARD BROKEN!", "#ffe08a", 22); burst(e.x, e.y - 60, 40, "#cfd8ee", 8, "star", 1); if (A) A.sfx("clang"); }
    }
    dmg = Math.max(1, Math.round(dmg)); e.hp -= dmg; e.hitFlash = 0.16;
    if (opts.crit) popup(e.x + rnd(-12, 12), e.y - (e.isBoss ? 190 : 136) - (e.z || 0), "CRIT!", "#ffd166", 20);
    if (opts.juggle) popup(e.x + rnd(-10, 10), e.y - 148 - (e.z || 0), "JUGGLE!", "#ffd166", 21);
    if (P && P.leech && !P.dead && P.hp > 0) P.hp = Math.min(P.maxHp, P.hp + dmg * P.leech);
    comboAdd(1); S.hits++; S.dealt += dmg;
    S.score += Math.round(dmg * (1 + Math.min(30, S.combo) * 0.03));
    var col = kind === "heavy" ? "#ffcf7a" : kind === "magic" ? "#9fe8ff" : "#fff3d6";
    popup(e.x + rnd(-10, 10), e.y - (e.isBoss ? 166 : 112) - (e.z || 0), String(dmg), col, kind === "heavy" ? 28 : kind === "magic" ? 27 : 22);
    burst(e.x + (opts.dir || 1) * 10, e.y - 56, 44, col, kind === "heavy" ? 10 : kind === "magic" ? 8 : 5, "star", kind === "heavy" ? 1.15 : 0.85);
    if (e.isBoss) {
      var old = e.phase, np = bossPhaseFor(e);
      if (np > old) { e.phase = np; e.state = "idle"; e.stateT = 0; e.cd = Math.max(e.cd, 0.6); e.hitFlash = 0.22; ring(e.x, e.y - 2, "#ff8a5c", 150); burst(e.x, e.y - 70, 60, "#ff8a5c", 16, "star", 1.3); shake(0.5); setBanner(e.name + " ENRAGED", "Phase " + np + " · watch the ground!", "red", 1.6); if (A) A.sfx("bossRoar"); }
      if (A) A.sfx("bossHurt", { pitch: rnd(0.9, 1.08) });
    } else {
      e.state = "hurt"; e.stateT = 0; e.hurtT = opts.launch ? 0.52 : 0.3; e.action = "";
      e.vx = (opts.dir || 1) * (opts.launch ? 245 : kind === "heavy" ? 260 : 130);
      if (opts.launch) { e.launched = true; e.z = Math.max(e.z, 2); e.vz = 430; }
      if (A) A.sfx(kind === "heavy" ? "heavy" : "hit", { pitch: rnd(0.92, 1.12) });
    }
    if (kind === "heavy" || kind === "magic") shake(0.28); else if (S.combo % 3 === 0) shake(0.1);
    if (kind === "heavy") S.hitStop = Math.max(S.hitStop, 0.06); else if (kind === "magic") S.hitStop = Math.max(S.hitStop, 0.035); else S.hitStop = Math.max(S.hitStop, 0.018);
    if (e.hp <= 0) { e.hp = 0; if (e.isBoss) bossDown(e); else killEnemy(e); }
    return dmg;
  }
  function killEnemy(e) {
    if (e.dead) return; e.dead = true; e.state = "dead"; e.stateT = 0; e.deadT = 0.55; e.hp = 0; e.vx = 0; e.vz = 0; e.z = Math.min(e.z || 0, 14);
    S.kos++; S.score += Math.round((e.def ? e.def.score : 100) * (1 + Math.min(1.5, S.combo * 0.02)));
    addXP(e.xpVal != null ? e.xpVal : (e.def ? e.def.xp : 20));
    popup(e.x, e.y - 132, pick(["KO!", "POW!", "WHAM!", "BOP!", "BONK!"]), "#ffe08a", 28);
    burst(e.x, e.y - 56, 46, function () { return pick(["#fff3d6", "#ffd166", "#ff8a6a", "#8fe3ff"]); }, 12, "star", 1.1);
    ring(e.x, e.y - 2, "#ffe08a", 70); shake(0.2); if (A) A.sfx("enemyDie"); rollDrops(e);
  }
  function bossDown(b) {
    if (!b || b.dead) return; b.dead = true; b.hp = 0; b.state = "dead"; b.stateT = 0; b.deadT = 1.25; S.kos++;
    S.score += 1500 + S.stageIdx * 500 + Math.round(S.maxCombo * 20); comboAdd(4); addXP(90);
    popup(b.x, b.y - 176, "CROWN SHATTERED!", "#ffe08a", 34);
    for (var i = 0; i < 4; i++) { burst(b.x + rnd(-40, 40), b.y - 60, 60, i % 2 ? "#ffe08a" : "#ff8a6a", 14, "star", 1.5); ring(b.x, b.y - 2, i % 2 ? "#ffe08a" : "#ff8a6a", 120 + i * 30); }
    shake(0.9); S.hitStop = Math.max(S.hitStop, 0.12); S.slowmo = 0.32; S.slowmoT = 1.05;
    if (S.arena || S.horde) { S.finishT = 0; S.zonePhase = "cleared"; S.goT = 1.1; } else { S.finishT = 1.25; S.zonePhase = "cleared"; }
    S.bannerT = 0; hideBanner();
    if (P && !P.dead) { P.state = "victory"; P.stateT = 0; P.vx = 0; P.facing = sign(b.x - P.x) || P.facing; }
    for (var dr = 0; dr < 2; dr++) spawnPickup("potion", b.x + rnd(-44, 44), b.y + rnd(-12, 12));
    for (var dg = 0; dg < 3; dg++) spawnPickup("gem", b.x + rnd(-54, 54), b.y + rnd(-16, 16), 8);
    hazards.length = 0;
    for (var j = projectiles.length - 1; j >= 0; j--) if (projectiles[j].owner === "enemy") projectiles.splice(j, 1);
    for (var k = 0; k < enemies.length; k++) if (!enemies[k].dead) killEnemy(enemies[k]);
    if (A) A.sfx("explode");
    if (!S.arena && !S.rush && !S.horde) grantTrove(b.x, b.y - 34, 1);
  }
  function propHit(pr, n) {
    if (pr.dead) return; pr.hp -= n; pr.hitFlash = 0.15;
    burst(pr.x, pr.y - 26, 26, pr.type === "bush" ? "#7fbf6a" : "#c9955c", 5, "dust", 0.8);
    if (A) A.sfx("hit", { pitch: 1.25 });
    if (pr.hp > 0) return; pr.dead = true; S.score += 20;
    burst(pr.x, pr.y - 30, 30, pr.type === "bush" ? "#7fbf6a" : "#d9a868", 12, "star", 1);
    if (pr.type === "chest") {
      S.score += 100; burst(pr.x, pr.y - 36, 34, "#ffe08a", 18, "star", 1.3); burst(pr.x, pr.y - 30, 30, "#f6c453", 10, "dust", 1.1);
      ring(pr.x, pr.y - 2, "#ffe08a", 120); ring(pr.x, pr.y - 2, "#fff3c4", 76); shake(0.24); S.hitStop = Math.max(S.hitStop, 0.03);
      if (A) { A.sfx("explode", { pitch: 1.35 }); A.sfx("cheer"); }
      for (var cc = 0; cc < 6; cc++) spawnPickup("coin", pr.x + rnd(-26, 26), pr.y + rnd(-12, 12), 2);
      spawnPickup("gem", pr.x, pr.y, 8); if (Math.random() < 0.5) spawnPickup("gem", pr.x + rnd(-22, 22), pr.y, 8);
      if (P && P.hp < P.maxHp * 0.82) spawnPickup("food", pr.x + rnd(-18, 18), pr.y);
      if (Math.random() < 0.45) spawnPickup("potion", pr.x + rnd(-18, 18), pr.y);
      spawnPickup("mana", pr.x + rnd(-14, 14), pr.y);
      if (!S.arena && !S.horde && !S.rush) grantTrove(pr.x, pr.y, 0.24);
      return;
    }
    if (pr.type === "bush") {
      if (Math.random() < 0.45) spawnPickup("food", pr.x, pr.y); else pickupsSpawnAt(pr.x, pr.y, "mana", 2);
    } else {
      pickupsSpawnAt(pr.x, pr.y, "coin", 2); pickupsSpawnAt(pr.x, pr.y, Math.random() < 0.22 ? "gem" : Math.random() < 0.5 ? "food" : "mana", 1);
      if (Math.random() < 0.16) spawnPickup("potion", pr.x, pr.y);
    }
  }
  /* Smashing a chest can hand over a companion or weapon the camp shop has not sold you yet. */
  function grantTrove(x, y, itemChance) {
    if (!profile || !P) return null;
    S.troveFound = S.troveFound || [];
    var pets = [], weapons = [], cap = 125 + (S.stageIdx || 0) * 55;
    for (var i = 0; i < PETS.length; i++) if (profile.ownedPets.indexOf(PETS[i].id) < 0 && PETS[i].cost <= 105 + (S.stageIdx || 0) * 30) pets.push(PETS[i]);
    for (var j = 0; j < WEAPONS.length; j++) if (profile.ownedWeapons.indexOf(WEAPONS[j].id) < 0 && WEAPONS[j].cost <= cap) weapons.push(WEAPONS[j]);
    var roll = Math.random(), got = null, kind = "";
    if (pets.length && roll < itemChance * 0.5) { got = pick(pets); profile.ownedPets.push(got.id); kind = "companion"; }
    else if (weapons.length && roll < itemChance) { got = pick(weapons); profile.ownedWeapons.push(got.id); kind = "weapon"; }
    if (got) {
      S.troveFound.push(got.name + " (" + kind + ")");
      popup(x, y - 128, kind === "companion" ? "NEW COMPANION!" : "NEW WEAPON!", "#8fe8ff", 26);
      popup(x, y - 98, got.name, "#ffe08a", 23);
      setBanner("TREASURE!", "Found " + got.name + " — equip it at camp.", "gold", 2.6);
      burst(x, y - 56, 54, "#8fe8ff", 14, "star", 1.25); ring(x, y - 2, "#8fe8ff", 128);
      if (A) A.sfx(kind === "companion" ? "pet" : "fanfare");
      saveProfile(); return got;
    }
    var bonus = goldValue(16 + (S.stageIdx || 0) * 3 + (S.zone || 0) * 4);
    S.runGold += bonus; S.score += 80;
    popup(x, y - 118, "+" + bonus + " gold", "#ffe08a", 25);
    return null;
  }
  function spawnZoneChest() {
    if (!P) return;
    var zs = S.zone * ZONE_W;
    for (var i = 0; i < props.length; i++) if (!props[i].dead && props[i].type === "chest") return;
    var y = clamp(P.y || 560, GROUND_TOP + 56, GROUND_BOT - 26);
    var x = clamp(P.x + (P.facing || 1) * 132, zs + 160, zs + ZONE_W - 120);
    for (var k = 0; k < props.length; k++) { var pr = props[k]; if (!pr.dead && Math.abs(pr.x - x) < 66 && Math.abs(pr.y - y) < 54) x = clamp(x - 96, zs + 160, zs + ZONE_W - 120); }
    props.push({ type: "chest", x: x, y: y, hp: 2, dead: false, hitFlash: 0, seed: 7.3 });
    burst(x, y - 34, 34, "#ffe08a", 10, "star", 0.9); ring(x, y - 2, "#ffe08a", 70);
    popup(x, y - 84, "TREASURE CHEST!", "#ffe08a", 22);
    if (A) A.sfx("coin", { pitch: 0.75 });
  }
  function pickupsSpawnAt(x, y, type, n) { for (var i = 0; i < (n || 1); i++) spawnPickup(type, x + rnd(-18, 18), y + rnd(-10, 10), type === "gem" ? 8 : 1); }
  function aoeHit(x, y, rx, ry, mult, opts) {
    opts = opts || {};
    eachTarget(function (e) {
      var dx = e.x - x, dy = e.y - y, er = e.isBoss ? 70 : 40;
      if ((dx * dx) / ((rx + er) * (rx + er)) + (dy * dy) / ((ry + er * 0.5) * (ry + er * 0.5)) <= 1) {
        damageEnemy(e, P.dmg * mult, { kind: opts.kind || "magic", dir: sign(dx) || P.facing, launch: !!opts.launch });
        if (opts.status) applyStatus(e, opts.status);
      }
    });
    for (var i = 0; i < props.length; i++) {
      var pr = props[i]; if (pr.dead) continue;
      var px = pr.x - x, py = pr.y - y;
      if ((px * px) / ((rx + 34) * (rx + 34)) + (py * py) / ((ry + 20) * (ry + 20)) <= 1) propHit(pr, 2);
    }
  }
  /* Weapon swings knock enemy arrows, coins and orbs back down the lane. */
  function reflectShot(pr, facing, power) {
    var best = null, bd = 1e9;
    eachTarget(function (e) { var d = Math.abs(e.x - pr.x) + Math.abs(e.y - pr.y) * 0.5; if (d < bd) { bd = d; best = e; } });
    var f = best ? (sign(best.x - pr.x) || facing) : facing;
    var sp = Math.max(560, Math.hypot(pr.vx || 0, pr.vy || 0) * 1.85) * (power || 1);
    var ang = best ? Math.atan2((best.y - pr.y) * 0.5, Math.max(70, Math.abs(best.x - pr.x))) : 0;
    pr.owner = "player"; pr.deflected = true; pr.hitList = []; pr.homing = 0; pr.kb = 0;
    pr.vx = f * sp * Math.cos(ang); pr.vy = sp * Math.sin(ang); pr.dir = f; pr.life = 2.4; pr.radius = pr.radius || 11; pr.z = Math.max(pr.z || 0, 24);
    pr.dmg = Math.round((P ? P.dmg : 18) * 1.5 + (pr.dmg || 10) * 0.7);
    if (pr.type === "fire") pr.status = { burn: 1.8 };
    return f;
  }
  function deflectShots(x, y, facing, range, lane, power, radial) {
    var any = false;
    for (var i = 0; i < projectiles.length; i++) {
      var pr = projectiles[i]; if (!pr || pr.owner !== "enemy" || pr.deflected) continue;
      if (radial) { if (Math.abs(pr.x - x) > range || Math.abs(pr.y - y) > lane) continue; }
      else { var dx = (pr.x - x) * facing; if (dx < -26 || dx > range + 36 || Math.abs(pr.y - y) > lane + 18) continue; }
      reflectShot(pr, facing, power);
      popup(x + facing * 30, y - 150, "DEFLECT!", "#ffe08a", 25);
      ring(pr.x, pr.y - (pr.z || 26), "#fff3c4", 64); burst(pr.x, pr.y - (pr.z || 26), 40, "#ffe08a", 8, "star", 1);
      S.score += 45; comboAdd(1); S.hitStop = Math.max(S.hitStop, 0.035); shake(0.16);
      if (A) A.sfx("clang", { pitch: 1.35 });
      any = true;
    }
    return any;
  }
  function meleeHit(kind, step) {
    if (!P) return;
    var range = P.reach + (kind === "heavy" ? 28 : 0) + (step === 2 ? 10 : 0), lane = kind === "heavy" ? 62 : 52;
    deflectShots(P.x, P.y, P.facing, range, lane, kind === "heavy" ? 1.15 : 1.0, false);
    var mult = kind === "heavy" ? 1.78 : step === 2 ? 1.36 : 1.0, hitAny = false;
    eachTarget(function (e) {
      var dx = (e.x - P.x) * P.facing, dy = e.y - P.y, er = e.isBoss ? 66 : 34, laneE = lane + (e.isBoss ? 28 : 0);
      if (dx >= -22 && dx <= range + er && Math.abs(dy) <= laneE) {
        var front = e.facing === sign(P.x - e.x);
        var crit = Math.random() * 100 < (P.crit || 0);
        var jug = !e.isBoss && (e.z || 0) > 16 && e.state !== "thrown";
        var sb = !e.isBoss && !!P.spellbladeKind && P.lastMagicT != null && (S.gameTime - P.lastMagicT) < 1.15;
        var d = damageEnemy(e, P.dmg * mult * (crit ? 1.6 : 1) * (jug ? 1.15 : 1) * (sb ? 1.22 : 1), { kind: kind, dir: P.facing, step: step, launch: kind === "heavy" || step === 2, fromFront: front, crit: crit, juggle: jug });
        if (d > 0) {
          hitAny = true;
          if (jug && !e.dead) { e.z = Math.max(e.z || 16, 16); e.vz = Math.max(e.vz || 0, 255); e.state = "hurt"; e.stateT = 0; e.hurtT = 0.34; e.launched = true; }
          if (sb && !e.dead) {
            var sk2 = P.spellbladeKind;
            applyStatus(e, sk2 === "fire" ? { burn: 2.6 } : sk2 === "ice" ? { slow: 2.8 } : sk2 === "storm" ? { stun: 0.7 } : { poison: 4.2 });
            popup(e.x + rnd(-6, 6), e.y - 150 - (e.z || 0), "SPELLBLADE!", "#9fe8ff", 21);
            ring(e.x, e.y - 2, ELEMENTS[sk2] ? ELEMENTS[sk2].color : "#9fe8ff", 56);
            P.spellbladeKind = ""; P.lastMagicT = -9;
          }
        }
      }
    });
    for (var i = 0; i < props.length; i++) {
      var pr = props[i]; if (pr.dead) continue;
      var pdx = (pr.x - P.x) * P.facing, pdy = pr.y - P.y;
      if (pdx >= -18 && pdx <= range + 30 && Math.abs(pdy) <= lane + 8) propHit(pr, kind === "heavy" || step === 2 ? 2 : 1);
    }
    var col = kind === "heavy" ? "#ffcf7a" : step === 2 ? Art.KSTYLE[P.id].accent : Art.KSTYLE[P.id].light;
    slashFx(P.x + P.facing * 16, P.y, P.facing, range * 0.82, col, kind === "heavy" ? 21 : step === 2 ? 17 : 13);
    if (hitAny) { S.comboT = Math.max(S.comboT, 2.4); if (P.spellbladeKind) { P.spellbladeKind = ""; P.lastMagicT = -9; } }
  }
  function hurtPlayer(dmg, dir, launch, src, actor) {
    var P = actor || actor1();
    if (!P || P.dead || S.god || S.screen !== "playing" || S.stageCleared || S.intro > 0 || S.bossCardT > 0) return false;
    if (P.invuln > 0) return false;
    var diff = DIFFICULTY[profile.insane ? "insane" : "normal"];
    dmg = dmg * diff.dmg * (P.defense || 1);
    var atkDir = dir || 1, blocked = false, parried = false;
    if (P.state === "block") {
      var facingHit = (atkDir * P.facing) < 0 || atkDir === 0;
      if (facingHit) { parried = (P.blockT !== undefined ? P.blockT : 9) < 0.24; blocked = true; }
    }
    if (parried) {
      P.invuln = Math.max(P.invuln, 0.25); P.mana = Math.min(P.maxMana, P.mana + 12); P.blockT = 9;
      popup(P.x, P.y - 140, "PARRY!", "#ffe08a", 30); ring(P.x + P.facing * 34, P.y - 62, "#ffe08a", 76);
      burst(P.x + P.facing * 34, P.y - 60, 50, "#fff3c4", 10, "star", 1.1); S.hitStop = Math.max(S.hitStop, 0.07); shake(0.2);
      eachTarget(function (e) { if (!e.isBoss && !e.dead && Math.abs(e.x - P.x) < 150 && Math.abs(e.y - P.y) < 80) { e.state = "stunned"; e.stateT = 0; e.stunT = Math.max(e.stunT || 0, 1.4); e.action = ""; } });
      comboAdd(1); if (A) A.sfx("parry"); return false;
    }
    if (blocked) {
      var pct = P.blockPct != null ? P.blockPct : 40;
      dmg = dmg * (1 - pct / 100);
      var bdmg = Math.max(1, Math.round(dmg));
      P.hp -= bdmg; P.invuln = 0.32; P.flash = 0.12; P.vx = atkDir * 90; P.comboBuf = false; P.blockT = 9;
      popup(P.x, P.y - 132, "BLOCK -" + bdmg, "#cfd8ee", 20); ring(P.x + P.facing * 30, P.y - 60, "#cfd8ee", 54); shake(0.15);
      if (A) A.sfx("block");
      if (P.hp <= 0) playerDown(P);
      return true;
    }
    dmg = Math.max(1, Math.round(dmg));
    P.hp -= dmg; P.invuln = 0.72; P.flash = 0.2; P.state = "hurt"; P.stateT = 0; P.vx = atkDir * 230; P.comboBuf = false;
    if (launch) { P.vz = 190; P.z = Math.max(P.z, 1); }
    S.combo = 0; S.comboT = 0; S.comboRankIdx = 0; shake(0.45); S.hitStop = Math.max(S.hitStop, 0.055); flash(0.7);
    popup(P.x, P.y - 132, "-" + dmg, "#ff8a7a", 25); burst(P.x, P.y - 56, 44, "#ff8a7a", 7, "star", 0.9);
    if (A) A.sfx("hurt");
    if (P.hp <= 0) playerDown(P);
    return true;
  }

  /* ------------------------------------------------------------ player actions */
  function canAct() { return !!(P && !P.dead && S.screen === "playing" && !S.stageCleared && !(S.intro > 0) && !(S.bossCardT > 0) && !(S.finishT > 0)); }
  function nearestEnemy(maxDist, laneW) {
    var best = null, bd = maxDist || 200;
    eachTarget(function (e) { var dx = Math.abs(e.x - P.x), dy = Math.abs(e.y - P.y); if (dx < bd && dy <= (laneW || 80)) { bd = dx; best = e; } });
    return best;
  }
  function faceNearest(range) {
    var e = nearestEnemy(range || 190, 90); if (e) { var s = sign(e.x - P.x); if (e.x !== P.x) P.facing = s; }
  }
  function startLight(step) {
    P.state = "attack"; P.stateT = 0; P.attackKind = "light"; P.attackStep = step; P.hitDone = false; P.comboBuf = false;
    P.vx = P.facing * (step === 2 ? 170 : 75);
    if (A) A.sfx(step === 2 ? "swing2" : "swing");
  }
  function startHeavy() {
    P.state = "attack"; P.stateT = 0; P.attackKind = "heavy"; P.attackStep = 0; P.hitDone = false; P.comboBuf = false; P.heavyBuf = false;
    P.vx = P.facing * 140;
    if (A) A.sfx("swing2", { pitch: 0.8 });
  }
  function doLight() {
    if (!canAct()) return false;
    if (P.state === "jump" && P.z > 4) { startJumpAttack(false); return true; }
    if (P.state === "attack") {
      if (P.attackKind === "light" && P.stateT > 0.06) P.comboBuf = true;
      else if (P.attackKind === "heavy" && P.stateT > 0.38) P.heavyBuf = "light";
      return true;
    }
    if (P.state === "hurt" || P.state === "dodge" || P.state === "magic" || P.state === "dead" || P.state === "block" || P.state === "jumpAttack" || P.state === "throwGrab" || P.state === "downed") return false;
    faceNearest(180);
    var step = P.chainT > 0 ? P.nextStep : 0; if (step > 2) step = 0;
    startLight(step); return true;
  }
  function doHeavy() {
    if (!canAct()) return false;
    if (P.state === "jump" && P.z > 4) { startJumpAttack(true); return true; }
    if (P.state === "attack") { if (P.attackKind === "heavy" && P.stateT > 0.3) P.comboBuf = true; else if (P.attackKind === "light" && P.stateT > 0.16) P.heavyBuf = true; return true; }
    if (P.state === "hurt" || P.state === "dodge" || P.state === "magic" || P.state === "dead" || P.state === "block" || P.state === "jumpAttack" || P.state === "throwGrab" || P.state === "downed") return false;
    faceNearest(200); startHeavy(); return true;
  }
  function startJumpAttack(heavy) {
    P.state = "jumpAttack"; P.stateT = 0; P.attackKind = heavy ? "jumpHeavy" : "jumpLight"; P.hitDone = false;
    P.vz = -600; P.z = Math.max(P.z, 30); P.vx = P.facing * 250; P.comboBuf = false; P.heavyBuf = false;
    if (A) A.sfx(heavy ? "swing2" : "swing", { pitch: 1.2 });
    slashFx(P.x + P.facing * 20, P.y - P.z * 0.4, P.facing, heavy ? 106 : 86, Art.KSTYLE[P.id].accent, heavy ? 18 : 13);
  }
  function jumpSlam() {
    var heavy = P.attackKind === "jumpHeavy", rad = heavy ? 130 : 100, mult = heavy ? 1.6 : 1.25;
    deflectShots(P.x, P.y, P.facing, rad + 26, rad * 0.6 + 20, heavy ? 1.2 : 1.05, true);
    aoeHit(P.x, P.y, rad, rad * 0.66, mult, { launch: heavy, kind: heavy ? "heavy" : "light" });
    ring(P.x, P.y - 2, Art.KSTYLE[P.id].accent, rad * 0.95); burst(P.x, P.y - 6, 12, "rgba(255,240,210,.7)", 12, "dust", 1.1);
    burst(P.x, P.y - 40, 40, Art.KSTYLE[P.id].accent, heavy ? 12 : 8, "star", 1.1);
    shake(heavy ? 0.45 : 0.28); S.hitStop = Math.max(S.hitStop, 0.04); if (A) A.sfx(heavy ? "heavy" : "land");
  }
  function spellCost(kind) { var el = ELEMENTS[P.element] || ELEMENTS.fire; return el.spells[kind].cost; }
  function doMagic() { return castSpell("bolt"); }
  function doBurst() { return castSpell("burst"); }
  function doUlt() { return castSpell("ult"); }
  function castSpell(kind) {
    if (!canAct() || !P) return false;
    if (P.z > 4) kind = "jump";
    if (P.state === "hurt" || P.state === "dodge" || P.state === "magic" || P.state === "dead" || P.state === "attack" || P.state === "block" || P.state === "jumpAttack" || P.state === "throwGrab" || P.state === "downed") return false;
    if (kind === "ult" && S.ult) return false;
    var cost = spellCost(kind), el = ELEMENTS[P.element] || ELEMENTS.fire;
    if (P.mana < cost) { popup(P.x, P.y - 132, "NOT ENOUGH MANA", "#9fe8ff", 20); if (A) A.sfx("deny"); return false; }
    faceNearest(300);
    P.mana -= cost; P.state = "magic"; P.stateT = 0; P.magicDone = false; P.magicKind = kind; P.magicHit = []; P.vx = 0; P.comboBuf = false;
    P.lastMagicT = S.gameTime; P.spellbladeKind = P.element; if (kind === "ult") P.lastMagicT = S.gameTime + 0.5;
    var accent = Art.KSTYLE[P.id].accent || el.accent;
    ring(P.x, P.y - 2, accent, kind === "ult" ? 90 : 54); burst(P.x, P.y - 60, 50, accent, kind === "ult" ? 14 : 8, "star", kind === "ult" ? 1.2 : 0.8);
    if (A) A.sfx(kind === "ult" ? "ult" : (P.element === "fire" ? "fire" : P.element === "ice" ? "ice" : P.element === "storm" ? "zap" : "poison"));
    return true;
  }
  function doBlock(on) {
    if (!P) return;
    if (on) {
      if (!canAct() || P.z > 4 || P.state === "hurt" || P.state === "dodge" || P.state === "magic" || P.state === "dead" || P.state === "jumpAttack" || P.state === "throwGrab" || P.state === "downed") return;
      if (P.state === "attack" && P.stateT < 0.16) return;
      P.state = "block"; P.stateT = 0; P.blockT = 0; P.vx = 0; P.comboBuf = false; P.heavyBuf = false;
      if (A) A.sfx("block", { pitch: 1.3 });
    } else if (P.state === "block") { P.state = "idle"; P.stateT = 0; }
  }
  function doInteract() {
    if (!canAct() || !P) return false;
    if (P.state === "attack" || P.state === "magic" || P.state === "dodge" || P.state === "hurt" || P.state === "block" || P.state === "jumpAttack" || P.state === "throwGrab") return false;
    var grabbed = null, bd = 100;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i]; if (e.dead || e.isBoss) continue;
      if (e.state !== "down" && e.state !== "stunned") continue;
      var d = Math.abs(e.x - P.x) + Math.abs(e.y - P.y) * 0.6;
      if (d < bd && Math.abs(e.y - P.y) < 66) { bd = d; grabbed = e; }
    }
    if (!grabbed) return false;
    if (Math.abs(grabbed.x - P.x) > 20) P.facing = grabbed.x >= P.x ? 1 : -1;
    grabbed.state = "thrown"; grabbed.stateT = 0; grabbed.vx = P.facing * 820; grabbed.vy = 0; grabbed.vz = 150; grabbed.z = Math.max(grabbed.z || 0, 24);
    grabbed.throwHits = []; grabbed.stunT = 0; grabbed.launched = false;
    P.state = "throwGrab"; P.stateT = 0; P.vx = P.facing * 60;
    popup(P.x, P.y - 150, "GRAB!", "#ffe08a", 24); ring(P.x + P.facing * 30, P.y - 2, "#ffe08a", 56);
    if (A) A.sfx("throw");
    return true;
  }
  function doDodge() {
    if (!canAct() || P.state === "hurt" || P.state === "dodge" || P.state === "magic" || P.state === "dead" || P.state === "block" || P.state === "downed") return false;
    if (P.state === "attack" && P.stateT < 0.1) return false;
    var iv = inputVec(), dx = iv.x, dy = iv.y;
    if (Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1) { dx = P.facing; dy = 0; }
    var len = Math.hypot(dx, dy) || 1; P.dodgeDx = dx / len; P.dodgeDy = dy / len; if (Math.abs(P.dodgeDx) > 0.25) P.facing = sign(P.dodgeDx);
    P.state = "dodge"; P.stateT = 0; P.vx = 0; P.invuln = Math.max(P.invuln, 0.32); P.comboBuf = false;
    burst(P.x, P.y, 14, "rgba(255,240,210,.7)", 5, "dust", 0.7); if (A) A.sfx("dodge"); return true;
  }
  function doJump() {
    if (!canAct() || P.z > 0.5 || (P.state !== "idle" && P.state !== "run")) return false;
    P.vz = 570; P.z = 0.01; P.state = "jump"; P.stateT = 0; if (A) A.sfx("jump");
    burst(P.x, P.y - 4, 4, "rgba(255,240,210,.6)", 4, "dust", 0.6); return true;
  }
  function inputVec() {
    var x, y;
    if (P && P.isP2) {
      x = (keys2.ArrowRight || keys2.KeyL ? 1 : 0) - (keys2.ArrowLeft || keys2.KeyJ ? 1 : 0);
      y = (keys2.ArrowDown ? 1 : 0) - (keys2.ArrowUp ? 1 : 0);
    } else {
      x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
      if (touchMove.active) { x += touchMove.x; y += touchMove.y; }
    }
    var len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
    return { x: x, y: y };
  }
  function updateAttack(dt) {
    P.stateT += dt; P.x += P.vx * dt; P.vx *= Math.exp(-7 * dt);
    var kind = P.attackKind, step = P.attackStep, aspd = P.attackSpeed || 1;
    var hitAt = (kind === "heavy" ? 0.33 : 0.115 + step * 0.012) / aspd, dur = (kind === "heavy" ? 0.62 : 0.36) / aspd;
    if (!P.hitDone && P.stateT >= hitAt) { P.hitDone = true; meleeHit(kind, step); }
    if (P.stateT >= dur) {
      if (kind === "light" && P.comboBuf && step < 2) { startLight(step + 1); return; }
      if (kind === "light" && P.heavyBuf) { startHeavy(); return; }
      if (kind === "heavy" && P.heavyBuf === "light") { P.heavyBuf = false; P.comboBuf = false; P.chainT = 0; P.nextStep = 0; startLight(0); return; }
      if (kind === "heavy" && P.comboBuf) { P.comboBuf = false; P.heavyBuf = false; startHeavy(); return; }
      if (kind === "light") { P.nextStep = step >= 2 ? 0 : step + 1; P.chainT = step >= 2 ? 0 : 0.36; }
      else { P.chainT = 0; P.nextStep = 0; }
      P.state = "idle"; P.stateT = 0; P.comboBuf = false; P.heavyBuf = false;
    }
  }
  function atkArea(x, y, rx, ry, mult, opts) { aoeHit(x, y, rx, ry, mult, opts); }
  function nearestTargetFrom(x, y, maxDist, exclude) {
    var best = null, bd = maxDist || 400;
    eachTarget(function (e) { if (exclude && exclude.indexOf(e) >= 0) return; var d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } });
    return best;
  }
  function castJumpSpell(elName, sp) {
    var accent = Art.KSTYLE[P.id].accent;
    if (elName === "fire") {
      var tx0 = clamp(P.x + P.facing * 60, S.zone * ZONE_W + 40, S.zone * ZONE_W + ZONE_W - 40);
      ring(tx0, P.y - 2, "#ff8a3c", 150); ring(tx0, P.y - 2, "#ffe08a", 100);
      for (var i = 0; i < 10; i++) burst(tx0 + rnd(-60, 60), P.y - 10, 20, i % 2 ? "#ffb347" : "#ff7a3c", 2, "star", 1.2);
      aoeHit(tx0, P.y, 160, 106, 2.2 * sp, { launch: true, status: { burn: 2.4 } });
      P.vz = -420; P.z = Math.min(P.z, 40); shake(0.55); S.hitStop = Math.max(S.hitStop, 0.05); if (A) A.sfx("explode", { pitch: 1.2 });
    } else if (elName === "ice") {
      ring(P.x, P.y - 2, "#bff4ff", 165); ring(P.x, P.y - 2, "#ffffff", 110);
      for (var j = 0; j < 12; j++) burst(P.x + rnd(-70, 70), P.y - 6, 20, j % 2 ? "#d6f4ff" : "#8fd8ff", 2, "star", 1.1);
      aoeHit(P.x, P.y, 172, 108, 1.75 * sp, { launch: true, status: { slow: 3.2 } });
      P.vz = -500; P.z = Math.min(P.z, 40); shake(0.45); if (A) A.sfx("ice");
    } else if (elName === "storm") {
      var tg = nearestTargetFrom(P.x, P.y, 330, P.magicHit);
      var tx1 = tg ? tg.x : clamp(P.x + P.facing * 170, S.zone * ZONE_W + 50, S.zone * ZONE_W + ZONE_W - 50), ty1 = tg ? tg.y : P.y;
      burst(P.x, P.y - 50, 50, "#ffe08a", 10, "star", 1.0); P.x = tx1; P.y = clamp(ty1, GROUND_TOP + 22, GROUND_BOT - 6); P.z = 0; P.vz = 0; P.invuln = Math.max(P.invuln, 0.25);
      ring(P.x, P.y - 2, "#ffe08a", 140); ring(P.x, P.y - 2, "#fff3c4", 96); burst(P.x, P.y - 40, 40, "#ffe08a", 14, "star", 1.2);
      slashFx(P.x, P.y, 1, 100, "#ffe08a", 16); slashFx(P.x, P.y, -1, 100, "#ffe08a", 16);
      aoeHit(P.x, P.y, 145, 100, 2.0 * sp, { launch: true, status: { stun: 0.9 } });
      shake(0.6); S.hitStop = Math.max(S.hitStop, 0.05); if (A) A.sfx("zap", { pitch: 0.8 });
    } else {
      var wx = clamp(P.x + P.facing * 100, S.zone * ZONE_W + 80, S.zone * ZONE_W + ZONE_W - 80);
      ring(wx, P.y - 2, "#b7f06a", 170); burst(wx, P.y - 20, 20, "#8fd06a", 16, "star", 1.2);
      aoeHit(wx, P.y, 190, 104, 1.8 * sp, { launch: true, status: { poison: 4.5 } });
      eachTarget(function (e) { if (!e.isBoss && !e.dead && Math.abs(e.y - P.y) < 70 && Math.abs(e.x - wx) < 210) e.x += -sign(wx - e.x) * 46; });
      shake(0.4); if (A) A.sfx("poison");
    }
  }
  function updateMagic(dt) {
    P.stateT += dt;
    var kind = P.magicKind || "bolt", el = P.element || "fire", sp = P.spellPower || 1, accent = Art.KSTYLE[P.id].accent || "#fff3d6";
    if (kind === "bolt") {
      if (!P.magicDone && P.stateT >= 0.11) {
        P.magicDone = true; var dmg = P.dmg * sp;
        if (el === "storm") {
          var hit = [], count = 0;
          while (count < 3) {
            var ex = []; for (var h = 0; h < hit.length; h++) ex.push(hit[h]);
            eachTarget(function (e) { ex.push(e); });
            var last = hit.length ? hit[hit.length - 1] : null;
            var tgt = nearestTargetFrom(count === 0 ? P.x + P.facing * 60 : last.x, count === 0 ? P.y : last.y, count === 0 ? 430 : 190, ex);
            if (!tgt) break;
            hit.push(tgt); damageEnemy(tgt, dmg * (count === 0 ? 1.0 : 0.78), { kind: "magic", dir: sign(tgt.x - P.x) || P.facing }); applyStatus(tgt, { stun: 0.65 });
            ring(tgt.x, tgt.y - 2, "#ffe08a", 54); burst(tgt.x, tgt.y - 50, 40, "#ffe08a", 6, "star", 0.9); slashFx(tgt.x, tgt.y, 1, 42, "#ffe08a", 10);
            count++;
          }
          if (A) A.sfx("zap");
        } else {
          var proj = { x: P.x + P.facing * 66, y: P.y, z: 36, vx: P.facing * (el === "ice" ? 640 : 560), vy: 0, owner: "player", hitList: [], life: 1.4, maxLife: 1.4, dir: P.facing, blastMult: 0.8 * sp };
          if (el === "fire") { proj.type = "fire"; proj.dmg = dmg * 1.35; proj.radius = 16; proj.status = { burn: 2.2 }; proj.explode = 68; }
          else if (el === "ice") { proj.type = "orb"; proj.color = "rgba(170,235,255,.95)"; proj.radius = 13; proj.dmg = dmg * 1.1; proj.pierce = true; proj.status = { slow: 2.2 }; }
          else { proj.type = "orb"; proj.color = "rgba(150,230,120,.95)"; proj.radius = 13; proj.dmg = dmg * 1.0; proj.pierce = true; proj.status = { poison: 4.0 }; }
          projectiles.push(proj);
          burst(P.x + P.facing * 50, P.y - 50, 40, accent, 6, "star", 0.8);
        }
      }
      if (P.stateT >= 0.34) { P.state = P.z > 4 ? "jump" : "idle"; P.stateT = 0; }
      return;
    }
    if (kind === "burst") {
      if (!P.magicDone && P.stateT >= 0.2) {
        P.magicDone = true; var acc = el === "fire" ? "#ffb347" : el === "ice" ? "#bff4ff" : el === "storm" ? "#ffe08a" : "#b7f06a";
        if (el === "fire") { atkArea(P.x, P.y, 178, 112, 1.9 * sp, { launch: true, status: { burn: 2.6 } }); ring(P.x, P.y - 2, "#ffb347", 160); if (A) A.sfx("fire"); }
        else if (el === "ice") { atkArea(P.x, P.y, 172, 108, 1.55 * sp, { launch: true, status: { slow: 3.0 } }); ring(P.x, P.y - 2, "#bff4ff", 156); if (A) A.sfx("ice"); }
        else if (el === "storm") { atkArea(P.x, P.y, 188, 114, 1.6 * sp, { status: { stun: 1.3 } }); ring(P.x, P.y - 2, "#ffe08a", 168); ring(P.x, P.y - 2, "#fff3c4", 118); if (A) A.sfx("zap"); }
        else { atkArea(P.x, P.y, 176, 110, 1.45 * sp, { launch: true, status: { poison: 5.0 } }); ring(P.x, P.y - 2, "#b7f06a", 160); if (A) A.sfx("poison"); }
        burst(P.x, P.y - 50, 40, acc, 14, "star", 1.2); slashFx(P.x + 12, P.y, 1, 140, acc, 18); slashFx(P.x - 12, P.y, -1, 140, acc, 18);
        shake(0.42); S.hitStop = Math.max(S.hitStop, 0.04); P.invuln = Math.max(P.invuln, 0.15);
      }
      if (P.stateT >= 0.48) { P.state = "idle"; P.stateT = 0; }
      return;
    }
    if (kind === "jump") {
      if (!P.magicDone && P.stateT >= 0.07) { P.magicDone = true; castJumpSpell(el, sp); }
      if (P.stateT >= 0.4) { P.state = P.z > 2 ? "jump" : "idle"; P.stateT = 0; }
      return;
    }
    if (kind === "ult") {
      if (!P.magicDone && P.stateT >= 0.12) {
        P.magicDone = true; S.ult = { el: el, t: 0, pulse: 0, sp: sp, owner: P }; P.invuln = Math.max(P.invuln, 0.9);
        P.state = "idle"; P.stateT = 0; if (A) A.sfx("ult");
      }
      return;
    }
    if (P.stateT >= 0.4) { P.state = "idle"; P.stateT = 0; }
  }
  function updateUlt(dt) {
    if (!S.ult) return;
    if (S.ult.owner && S.ult.owner !== P) { withActor(S.ult.owner, function () { updateUltInner(dt); }); return; }
    updateUltInner(dt);
  }
  function updateUltInner(dt) {
    if (!S.ult) return;
    var u = S.ult; u.t += dt; var el = u.el, sp = u.sp, zs = S.zone * ZONE_W;
    if (el === "fire") {
      if (u.pulse < 3 && u.t >= 0.18 + u.pulse * 0.34) {
        var px = clamp(P.x + P.facing * (90 + u.pulse * 140), zs + 60, zs + ZONE_W - 60);
        ring(px, P.y - 2, "#ff8a3c", 140); burst(px, P.y - 20, 20, "#ffb347", 12, "star", 1.25);
        for (var f = 0; f < 4; f++) burst(px + (f - 1.5) * 46, P.y - 8, 20, "#ff7a3c", 2, "star", 1.1);
        aoeHit(px, P.y, 150, 106, 1.5 * sp, { launch: true, status: { burn: 1.5 } });
        shake(0.35); if (A) A.sfx("fire", { pitch: 0.8 + u.pulse * 0.1 }); u.pulse++;
      }
    } else if (el === "ice") {
      if (u.pulse < 1 && u.t >= 0.2) {
        u.pulse = 1; ring(P.x, P.y - 2, "#bff4ff", 220); burst(P.x, P.y - 40, 40, "#d6f4ff", 22, "star", 1.3);
        eachTarget(function (e) { damageEnemy(e, P.dmg * 0.9 * sp, { kind: "magic", dir: sign(e.x - P.x) || P.facing }); applyStatus(e, { slow: 3.6, stun: 1.5 }); ring(e.x, e.y - 2, "#bff4ff", 64); });
        shake(0.5); if (A) A.sfx("ice", { pitch: 0.7 });
      }
    } else if (el === "storm") {
      if (u.pulse < 6 && u.t >= 0.15 + u.pulse * 0.14) {
        var t = nearestTargetFrom(P.x, P.y, 900, []);
        var sx = t ? t.x : clamp(P.x + rnd(-180, 180), zs + 70, zs + ZONE_W - 70), sy = t ? t.y : clamp(P.y + rnd(-60, 60), GROUND_TOP + 40, GROUND_BOT - 10);
        ring(sx, sy - 2, "#ffe08a", 96); burst(sx, sy - 40, 40, "#ffe08a", 10, "star", 1.1); slashFx(sx, sy, 1, 60, "#fff3c4", 12); slashFx(sx, sy, -1, 60, "#fff3c4", 12);
        aoeHit(sx, sy, 105, 82, 1.25 * sp, { status: { stun: 0.8 } });
        shake(0.25); if (A) A.sfx("zap", { pitch: 0.9 + u.pulse * 0.06 }); u.pulse++;
      }
    } else {
      if (u.pulse < 1 && u.t >= 0.2) {
        u.pulse = 1; ring(P.x, P.y - 2, "#b7f06a", 220); burst(P.x, P.y - 40, 40, "#8fd06a", 22, "star", 1.3);
        eachTarget(function (e) { damageEnemy(e, P.dmg * 0.8 * sp, { kind: "magic", dir: sign(e.x - P.x) || P.facing }); applyStatus(e, { poison: 6.0 }); ring(e.x, e.y - 2, "#b7f06a", 60); });
        for (var s = 0; s < 3; s++) spawnPickup("food", clamp(P.x + rnd(-90, 90), zs + 60, zs + ZONE_W - 60), clamp(P.y + rnd(-30, 30), GROUND_TOP + 30, GROUND_BOT - 10));
        shake(0.45); if (A) A.sfx("poison", { pitch: 0.7 });
      }
    }
    if (u.t >= 1.3) S.ult = null;
  }
  function updatePlayer(dt) {
    if (!P) return;
    P.stateT += dt; P.flash = Math.max(0, P.flash - dt); P.invuln = Math.max(0, P.invuln - dt);
    if (P.state === "victory") {
      if (P.z > 0 || P.vz !== 0) { P.z += P.vz * dt; P.vz -= 1500 * dt; if (P.z <= 0) { P.z = 0; P.vz = 0; } }
      return;
    }
    P.mana = Math.min(P.maxMana, P.mana + P.manaRegen * dt);
    if (P.regen && P.hp > 0 && !P.dead) P.hp = Math.min(P.maxHp, P.hp + P.regen * dt);
    if (P.chainT > 0 && P.state !== "attack") { P.chainT -= dt; if (P.chainT <= 0) P.nextStep = 0; }
    if (P.dead) { if (P.z > 0) { P.z += P.vz * dt; P.vz -= 1500 * dt; if (P.z < 0) { P.z = 0; P.vz = 0; } } return; }
    var zs = S.zone * ZONE_W, left = zs + 36, right = zs + ZONE_W - 36;
    if ((S.zonePhase === "cleared" || S.finishT > 0) && S.zone < 3 && !S.arena && !S.rush && !S.horde) right = zs + ZONE_W + 40;
    if (P.state === "attack") updateAttack(dt);
    else if (P.state === "magic") updateMagic(dt);
    else if (P.state === "block") {
      P.stateT += dt; P.blockT = (P.blockT || 0) + dt;
      var holding = P.isP2 ? (keys2.ShiftRight || keys2.NumpadAdd || p2Block) : (keys.KeyB || blockHeld);
      if (!holding) { P.state = "idle"; P.stateT = 0; }
    } else if (P.state === "jumpAttack") {
      P.stateT += dt; P.x += P.vx * dt; P.vx *= Math.exp(-4 * dt); P.z += P.vz * dt; P.vz -= 1700 * dt;
      if (P.z <= 0) { P.z = 0; P.vz = 0; if (!P.hitDone) { P.hitDone = true; jumpSlam(); } P.state = "idle"; P.stateT = 0; P.vx = 0; }
    } else if (P.state === "throwGrab") {
      P.stateT += dt; P.x += P.vx * dt; P.vx *= Math.exp(-8 * dt);
      if (P.stateT >= 0.2) { P.state = "idle"; P.stateT = 0; }
    } else if (P.state === "dodge") {
      P.x += P.dodgeDx * 450 * dt; P.y += P.dodgeDy * 165 * dt;
      if (Math.floor(P.stateT / 0.055) !== Math.floor((P.stateT - dt) / 0.055)) particles.push({ type: "afterimage", x: P.x, y: P.y, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, size: 1, color: Art.KSTYLE[P.id].light, life: 0.22, maxLife: 0.22 });
      if (P.stateT >= 0.32) { P.state = "idle"; P.stateT = 0; burst(P.x, P.y, 10, "rgba(255,240,210,.7)", 4, "dust", 0.6); }
    } else if (P.state === "hurt") {
      P.x += P.vx * dt; P.vx *= Math.exp(-6 * dt);
      if (P.stateT >= 0.3 && P.z <= 0.01) { P.state = "idle"; P.stateT = 0; }
    } else {
      var iv = inputVec(), mx = iv.x, my = iv.y, moving = Math.hypot(mx, my) > 0.08;
      if (mx > 0.12) P.facing = 1; else if (mx < -0.12) P.facing = -1;
      var air = P.z > 0.2, sp = P.speed * (air ? 0.82 : 1);
      if (moving) { P.x += mx * sp * dt; P.y += my * sp * 0.64 * dt; P.runPhase = (P.runPhase || 0) + dt * (9 + sp / 65); }
      if (P.z > 0 || P.vz !== 0) {
        P.z += P.vz * dt; P.vz -= 1500 * dt; P.state = "jump";
        if (P.z <= 0) { P.z = 0; P.vz = 0; P.state = moving ? "run" : "idle"; if (A) A.sfx("land"); burst(P.x, P.y, 4, "rgba(255,240,210,.55)", 4, "dust", 0.5); }
      } else if (moving) P.state = "run"; else P.state = "idle";
      if (P.state === "run" && Math.random() < dt * 5) particles.push({ type: "dust", x: P.x - P.facing * 12, y: P.y - 2, z: 2, vx: -P.facing * 20, vy: 0, vz: 14, gravity: 0, size: rnd(4, 7), color: "rgba(255,240,210,.5)", life: 0.3, maxLife: 0.3 });
    }
    P.x = clamp(P.x, left, right); P.y = clamp(P.y, GROUND_TOP + 18, GROUND_BOT - 4);
    if (P.isP2) { P.x = clamp(P.x, Math.max(left, S.camX + 26), Math.min(right, S.camX + VW - 26)); }
    if (P.z > 0 && (P.state === "hurt" || P.state === "attack" || P.state === "dodge" || P.state === "magic")) { P.z += P.vz * dt; P.vz -= 1500 * dt; if (P.z <= 0) { P.z = 0; P.vz = 0; } }
    if ((S.zonePhase === "cleared") && S.zone < 3 && !S.arena && !S.rush && !S.horde && (S.gateT || 0) <= 0 && P.x > zs + ZONE_W - 20 && P.state !== "attack" && P.state !== "magic" && P.state !== "hurt" && P.state !== "dodge") advanceZone();
  }
  /* ------------------------------------------------------------ enemy AI */
  function aliveAdds() { var n = 0; for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) n++; return n; }
  function enemyClamp(e) {
    var zs = S.zone * ZONE_W; e.x = clamp(e.x, zs + 40, zs + ZONE_W - 40); e.y = clamp(e.y, GROUND_TOP + 24, GROUND_BOT - 4);
  }
  function recoverState(e) { return (e.stunT > 0) ? "stunned" : "chase"; }
  function dotTick(e, dmg, color) {
    if (!e || e.dead) return;
    var d = Math.max(1, Math.round(dmg)); e.hp -= d; e.hitFlash = Math.max(e.hitFlash, 0.09);
    popup(e.x + rnd(-8, 8), e.y - (e.isBoss ? 156 : 106) - (e.z || 0), String(d), color, 16);
    if (e.hp <= 0) { e.hp = 0; if (e.isBoss) bossDown(e); else killEnemy(e); }
  }
  function enemyWindup(e, action) {
    var P = e.tgt || actor1();
    e.state = "windup"; e.stateT = 0; e.action = action || ""; e.hitDone = false; e.vx = 0; e.facing = sign(P.x - e.x) || e.facing;
    if (action === "lunge") { e.windupDur = e.def.windup; if (A) A.sfx("swing", { pitch: 1.3 }); }
    else if (action === "shoot") { if (A) A.sfx("click", { pitch: e.def.bolt ? 0.8 : 1.4 }); }
    else if (action === "cast") { if (A) A.sfx("warp", { pitch: 1.25 }); }
    else if (action === "bomb") { if (A) A.sfx("click", { pitch: 0.7 }); }
    else if (action === "spit") { if (A) A.sfx("poison", { pitch: 1.4 }); }
    else if (A) A.sfx("swing", { pitch: 1.1 });
  }
  function enemyStrike(e) {
    var P = e.tgt || actor1();
    var def = e.def, half = e.type === "bulwark" ? 104 : e.type === "brute" ? 112 : 88, lane = e.type === "bulwark" || e.type === "brute" ? 48 : 44;
    if (P && !P.dead && Math.abs(P.x - e.x) < half && Math.abs(P.y - e.y) < lane && P.z < 60) {
      hurtPlayer(def.dmg, sign(P.x - e.x) || e.facing, e.type === "bulwark" || e.type === "brute", null, P);
      if (e.type === "bulwark" || e.type === "brute") { shake(0.3); S.hitStop = Math.max(S.hitStop, 0.04); }
    }
    burst(e.x + e.facing * 38, e.y - 46, 34, "#ffe0b0", 4, "star", 0.6);
  }
  function enemyRelease(e) {
    var P = e.tgt || actor1();
    var def = e.def, kind = def.kind || "melee";
    if (kind === "archer") {
      projectiles.push({ x: e.x + e.facing * 38, y: e.y, z: 40, vx: e.facing * (def.bolt ? 520 : 470), vy: 0, type: "arrow", radius: def.bolt ? 13 : 10, dmg: def.bolt ? def.dmg * 1.15 : def.dmg, owner: "enemy", life: 3.2, kb: def.bolt ? 1 : 0 });
      if (A) A.sfx("arrow", { pitch: def.bolt ? 0.8 : 1 });
    } else if (kind === "caster") {
      var base = Math.atan2((P.y - e.y) * 0.35, P.x - e.x), shot = def.shot || "orb", n = shot === "dark" ? 1 : 2;
      for (var h = 0; h < n; h++) {
        var ang = base + (n === 2 ? (h === 0 ? -0.09 : 0.09) : 0);
        var pr = { x: e.x + e.facing * 26, y: e.y, z: 44, vx: Math.cos(ang) * (shot === "dark" ? 330 : 270), vy: Math.sin(ang) * 190, radius: 11, dmg: def.dmg, owner: "enemy", life: 3.8 };
        if (shot === "fire") { pr.type = "fire"; pr.radius = 13; }
        else if (shot === "dark") { pr.type = "orb"; pr.color = "rgba(255,120,170,.92)"; pr.radius = 13; pr.homing = 0.55; }
        else if (shot === "ice") { pr.type = "orb"; pr.color = "rgba(150,230,255,.95)"; pr.radius = 12; pr.kb = 0; }
        else { pr.type = "orb"; pr.color = "rgba(170,130,255,.9)"; }
        projectiles.push(pr);
      }
      if (A) A.sfx(shot === "fire" ? "fire" : "magic", { pitch: 1.35 });
    } else if (kind === "bomber") {
      var zs = S.zone * ZONE_W;
      hazards.push({ x: clamp(P.x + rnd(-20, 20), zs + 60, zs + ZONE_W - 60), y: clamp(P.y + rnd(-12, 12), GROUND_TOP + 44, GROUND_BOT - 8), kind: "bomb", radius: 86, delay: 0.85, t: 0.85, dmg: def.dmg, fired: false });
      if (A) A.sfx("click", { pitch: 0.6 });
    } else if (kind === "spider") {
      var b2 = Math.atan2((P.y - e.y) * 0.35, P.x - e.x);
      projectiles.push({ x: e.x + e.facing * 26, y: e.y, z: 36, vx: Math.cos(b2) * 330, vy: Math.sin(b2) * 180, type: "orb", color: "rgba(150,230,120,.95)", radius: 10, dmg: def.dmg * 0.8, owner: "enemy", life: 2.8 });
      if (A) A.sfx("poison", { pitch: 1.4 });
    }
  }
  function updateEnemy(e, dt) {
    var def = e.def, kind = def.kind || "melee";
    var P = pickTarget(e.x, e.y); e.tgt = P;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.guardBreak > 0) e.guardBreak = Math.max(0, e.guardBreak - dt);
    if (e.slowT > 0) { e.slowT -= dt; if (Math.random() < dt * 6) burst(e.x + rnd(-14, 14), e.y - 50, 40, "#bfe8ff", 1, "star", 0.3); }
    if (e.burnT > 0 && !e.dead) { e.burnT -= dt; e.burnTick = (e.burnTick || 0) - dt; if (e.burnTick <= 0) { e.burnTick = 0.5; dotTick(e, (P ? P.dmg : 18) * 0.16, "#ff8a3c"); if (e.dead) return; } }
    if (e.poisonT > 0 && !e.dead) { e.poisonT -= dt; e.poisonTick = (e.poisonTick || 0) - dt; if (e.poisonTick <= 0) { e.poisonTick = 0.55; dotTick(e, (P ? P.dmg : 18) * 0.13, "#8fd06a"); if (e.dead) return; } }
    if (e.stunT > 0) e.stunT -= dt;
    if (e.dead) { e.deadT -= dt; if (e.z > 0) { e.z = Math.max(0, e.z + e.vz * dt); e.vz -= 1300 * dt; } return; }
    if (e.cd > 0) e.cd -= dt; if (e.tpCd > 0) e.tpCd -= dt;
    if (e.z > 0 || e.vz > 0) {
      e.z += e.vz * dt; e.vz -= 1500 * dt;
      if (e.z <= 0) {
        e.z = 0; e.vz = 0;
        if (e.launched) {
          e.launched = false; e.state = "down"; e.stateT = 0; e.downT = 0.5; e.vx = 0;
          burst(e.x, e.y, 8, "rgba(255,240,210,.65)", 7, "dust", 0.9); ring(e.x, e.y - 2, "#ffe08a", 46); shake(0.12); if (A) A.sfx("land");
        }
      }
    }
    e.stateT += dt;
    if (e.state === "thrown") {
      e.x += e.vx * dt; e.y += e.vy * dt; e.z = Math.max(0, e.z + e.vz * dt); e.vz -= 900 * dt; e.facing = sign(e.vx) || e.facing;
      if (Math.random() < dt * 30) burst(e.x, e.y - 40, 40, "#ffe0a0", 1, "star", 0.5);
      var hitSomething = false;
      for (var oi = 0; oi < enemies.length; oi++) {
        var other = enemies[oi]; if (other === e || other.dead) continue;
        if (Math.abs(other.x - e.x) < 66 && Math.abs(other.y - e.y) < 52) {
          if (e.throwHits.indexOf(other) < 0) { e.throwHits.push(other); hitSomething = true; damageEnemy(other, (P ? P.dmg : 18) * 1.7, { kind: "heavy", dir: sign(e.vx) || 1, launch: true }); }
        }
      }
      if (boss && !boss.dead && Math.abs(boss.x - e.x) < 96 && Math.abs(boss.y - e.y) < 74) {
        if (e.throwHits.indexOf(boss) < 0) { e.throwHits.push(boss); hitSomething = true; damageEnemy(boss, (P ? P.dmg : 18) * 1.7, { kind: "heavy", dir: sign(e.vx) || 1, launch: false }); }
      }
      var zsT = S.zone * ZONE_W;
      if (hitSomething || e.x < zsT + 44 || e.x > zsT + ZONE_W - 44 || e.stateT > 0.6) {
        if (hitSomething) { ring(e.x, e.y - 2, "#ffe08a", 90); burst(e.x, e.y - 40, 40, "#ffe08a", 12, "star", 1.2); shake(0.35); S.hitStop = Math.max(S.hitStop, 0.05); }
        e.x = clamp(e.x, zsT + 44, zsT + ZONE_W - 44); e.reviveThrown = true; e.hp = 0; e.dead = false; killEnemy(e);
      }
      return;
    }
    if (e.state === "stunned") {
      e.x += e.vx * dt; e.vx *= Math.exp(-6 * dt); enemyClamp(e);
      if (e.stunT <= 0) { e.state = "chase"; e.stateT = 0; e.cd = Math.max(e.cd, 0.35); }
      return;
    }
    if (e.state === "down") {
      e.x += e.vx * dt; e.vx *= Math.exp(-6 * dt); enemyClamp(e);
      if (e.stateT >= (e.downT || 0.48)) { e.state = recoverState(e); e.stateT = 0; e.cd = Math.max(e.cd, 0.35); }
      return;
    }
    if (e.state === "spawn") { if (e.stateT > 0.35) { e.state = e.stunT > 0 ? "stunned" : "chase"; e.stateT = 0; } return; }
    if (e.state === "hurt") {
      e.x += e.vx * dt; e.vx *= Math.exp(-5 * dt); enemyClamp(e);
      if (e.stateT >= e.hurtT && e.z <= 0.01) { e.state = recoverState(e); e.stateT = 0; e.cd = Math.max(e.cd, 0.28); }
      return;
    }
    if (e.state === "windup") {
      if (e.stateT >= e.windupDur) {
        e.stateT = 0; e.state = "attack"; e.hitDone = false; e.actDur = def.attackDur;
        if (kind === "melee" || kind === "guard" || kind === "lunge" || kind === "flyer") {
          if (kind === "lunge" || kind === "flyer") { e.state = "lunge"; e.stateT = 0; e.lungeHit = false; e.facing = sign(P.x - e.x) || e.facing; }
          else enemyStrike(e);
        } else enemyRelease(e);
      }
      return;
    }
    if (e.state === "attack") {
      if (e.stateT >= e.actDur) { e.state = "recover"; e.stateT = 0; e.cd = def.cd * rnd(0.86, 1.16); }
      return;
    }
    if (e.state === "recover") { if (e.stateT >= 0.38) { e.state = recoverState(e); e.stateT = 0; } return; }
    if (e.state === "lunge") {
      e.x += e.facing * (e.type === "imp" ? 470 : 430) * dt; enemyClamp(e);
      if (!e.lungeHit && P && !P.dead && Math.abs(P.x - e.x) < 52 && Math.abs(P.y - e.y) < 38 && P.z < (e.type === "imp" ? 110 : 60)) { if (hurtPlayer(def.dmg, e.facing, false, null, P)) e.lungeHit = true; else if (P.invuln > 0) e.lungeHit = true; }
      if (Math.random() < dt * 24) burst(e.x, e.y - 10, 6, "rgba(255,220,180,.5)", 1, "dust", 0.4);
      if (e.stateT >= e.actDur || e.x <= S.zone * ZONE_W + 50 || e.x >= S.zone * ZONE_W + ZONE_W - 50) { e.state = "recover"; e.stateT = 0; e.cd = def.cd * rnd(0.86, 1.16); }
      return;
    }
    /* chase */
    var dx = P.x - e.x, dy = P.y - e.y, adx = Math.abs(dx), ady = Math.abs(dy), side = sign(e.x - P.x) || 1, step = def.speed * (e.slowT > 0 ? 0.45 : 1) * dt;
    if (kind === "archer" || kind === "caster" || kind === "bomber" || kind === "spider") {
      var tpDist = def.tp || 0;
      if (tpDist && adx < tpDist && e.tpCd <= 0) {
        burst(e.x, e.y - 50, 40, "#b99cff", 9, "star", 0.9);
        var nx = P.x + (P.x < S.zone * ZONE_W + ZONE_W / 2 ? 1 : -1) * rnd(285, 350);
        e.x = clamp(nx, S.zone * ZONE_W + 70, S.zone * ZONE_W + ZONE_W - 70); e.y = clamp(P.y + rnd(-80, 80), GROUND_TOP + 36, GROUND_BOT - 6);
        e.tpCd = 2.6; e.cd = Math.max(e.cd, 0.55); e.facing = sign(P.x - e.x) || e.facing; burst(e.x, e.y - 50, 40, "#b99cff", 9, "star", 0.9); if (A) A.sfx("warp"); return;
      }
      var want = def.want || 330;
      if (adx < want - 70) { var away = sign(e.x - P.x) || -1, nx2 = e.x + away * step * 1.25; if (nx2 > S.zone * ZONE_W + 70 && nx2 < S.zone * ZONE_W + ZONE_W - 70) e.x = nx2; }
      else if (adx > want + 110) e.x += side * step;
      else e.y += Math.sin(S.gameTime * 0.8 + e.seed) * 18 * dt;
      if (ady > 24) e.y += sign(dy) * Math.min(ady, step * 0.7);
      enemyClamp(e); e.facing = sign(dx) || e.facing;
      if (P && !P.dead && adx < (kind === "bomber" ? 400 : 560) && ady < 78 && e.cd <= 0) enemyWindup(e, kind === "archer" ? "shoot" : kind === "bomber" ? "bomb" : kind === "spider" ? "spit" : "cast");
      return;
    }
    var isLunge = kind === "lunge", isFly = kind === "flyer";
    var stand = isLunge ? 165 : (e.type === "bulwark" || e.type === "brute") ? 78 : 62, offY = (((e.seed * 10) % 3) - 1) * 24;
    var targetX = P.x + side * stand, ddy = (P.y + offY) - e.y, ddx = targetX - e.x;
    if (Math.abs(ddy) > 110) { e.y += sign(ddy) * step * 0.9; e.x += sign(ddx) * Math.min(Math.abs(ddx), step * 0.35); }
    else {
      if (Math.abs(ddx) > 8) e.x += sign(ddx) * Math.min(Math.abs(ddx), step);
      if (Math.abs(ddy) > 6) e.y += sign(ddy) * Math.min(Math.abs(ddy), step * 0.78);
    }
    for (var o = 0; o < enemies.length; o++) {
      var q = enemies[o]; if (q === e || q.dead) continue;
      var sx = e.x - q.x, sy = e.y - q.y;
      if (Math.abs(sx) < 46 && Math.abs(sy) < 24) { e.x += (sx >= 0 ? 1 : -1) * 22 * dt; e.y += (sy >= 0 ? 1 : -1) * 14 * dt; }
    }
    enemyClamp(e); e.facing = sign(P.x - e.x) || e.facing;
    if (P && !P.dead) {
      adx = Math.abs(P.x - e.x); ady = Math.abs(P.y - e.y);
      if (isLunge && adx < 235 && ady < 44 && e.cd <= 0) enemyWindup(e, "lunge");
      else if (isFly && adx < 250 && ady < 54 && e.cd <= 0) enemyWindup(e, "lunge");
      else if (e.type === "grunt" || e.type === "thief") { if (adx < 86 && ady < 44 && e.cd <= 0) enemyWindup(e, "claw"); }
      else if (e.type === "brute") { if (adx < 112 && ady < 48 && e.cd <= 0) enemyWindup(e, "claw"); }
      else if (e.type === "bulwark" || e.type === "knight") { if (adx < 102 && ady < 46 && e.cd <= 0) enemyWindup(e, "bash"); }
    }
  }

  /* ------------------------------------------------------------ boss AI */
  function addsCount() { var n = 0; for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) n++; return n; }
  function summonAdds(b, n) {
    var P = pickTarget(b.x, b.y) || actor1();
    if (addsCount() >= 5) return;
    var zs = S.zone * ZONE_W, list = (b.adds || STAGES[S.stageIdx].adds || ["grunt"]);
    for (var i = 0; i < n && addsCount() < 6; i++) {
      var type = list[i % list.length];
      var ex = clamp(P.x + (i % 2 ? 1 : -1) * rnd(230, 360), zs + 80, zs + ZONE_W - 80);
      var ey = clamp(P.y + rnd(-85, 85), GROUND_TOP + 34, GROUND_BOT - 8);
      var e = spawnEnemy(type, ex, ey, true); e.state = "chase"; e.cd = 0.75 + i * 0.2; e.stateT = 0;
      burst(ex, ey - 40, 36, "#ffcf7a", 6, "star", 0.9); ring(ex, ey - 2, "#ffcf7a", 46);
    }
    if (A) A.sfx("warp", { pitch: 0.8 });
  }
  function bossFace(b) { var P = pickTarget(b.x, b.y); if (P) b.facing = sign(P.x - b.x) || b.facing; }
  function bossBeginGeneric(b) {
    var P = pickTarget(b.x, b.y) || actor1();
    var zs = S.zone * ZONE_W, sp = b.actSpec || {}, kind = sp.k, i, j, m;
    if (kind === "slam") {
      hazards.push({ x: clamp(P.x, zs + 110, zs + ZONE_W - 110), y: clamp(P.y, GROUND_TOP + 54, GROUND_BOT - 10), kind: "slam", radius: sp.radius || 150, delay: sp.delay || 0.5, t: sp.delay || 0.5, dmg: sp.dmg || 18, fired: false });
      if (A) A.sfx("heavy", { pitch: 0.75 });
    } else if (kind === "fan") {
      var n = sp.n || 5, base = Math.atan2((P.y - b.y) * 0.5, P.x - (b.x + b.facing * 30));
      for (i = 0; i < n; i++) {
        var ang = base + (i - (n - 1) / 2) * (sp.spread || 0.18);
        var pr = { x: b.x + b.facing * 40, y: b.y, z: 48, vx: Math.cos(ang) * (sp.speed || 320), vy: Math.sin(ang) * (sp.speed || 320) * 0.5, type: sp.type || "orb", radius: sp.radius || 12, dmg: sp.dmg || 12, owner: "enemy", life: 3.6 };
        if (sp.color) pr.color = sp.color;
        projectiles.push(pr);
      }
      if (A) A.sfx(sp.type === "fire" ? "fire" : "magic", { pitch: 1.1 });
    } else if (kind === "ring") {
      var n2 = sp.n || 8;
      for (j = 0; j < n2; j++) {
        var a2 = (j / n2) * Math.PI * 2 + 0.2;
        var pr2 = { x: b.x, y: b.y, z: 40, vx: Math.cos(a2) * (sp.speed || 250), vy: Math.sin(a2) * (sp.speed || 250) * 0.55, type: sp.type || "orb", radius: sp.radius || 12, dmg: sp.dmg || 12, owner: "enemy", life: 3.8 };
        if (sp.color) pr2.color = sp.color;
        projectiles.push(pr2);
      }
      if (A) A.sfx("magic", { pitch: 0.9 });
    } else if (kind === "volley") {
      var rows = sp.rows || 3;
      for (var r = 0; r < rows; r++) {
        var wy = clamp(b.y + (r - (rows - 1) / 2) * 44, GROUND_TOP + 30, GROUND_BOT - 4);
        var pr3 = { x: b.x + b.facing * 60, y: wy, z: 30, vx: b.facing * (sp.speed || 360), vy: 0, type: sp.type || "fire", radius: 24, dmg: sp.dmg || 13, owner: "enemy", life: 2.6 };
        if (sp.color) pr3.color = sp.color;
        projectiles.push(pr3);
      }
      if (A) A.sfx(sp.type === "fire" ? "explode" : "fire", { pitch: 1.25 });
    } else if (kind === "rain") {
      var n3 = sp.n || 5;
      for (m = 0; m < n3; m++) {
        var tx = m === 0 ? P.x : rnd(zs + 100, zs + ZONE_W - 100), ty = m === 0 ? P.y : rnd(GROUND_TOP + 56, GROUND_BOT - 12);
        var dly = (sp.delay || 0.62) + m * 0.08;
        hazards.push({ x: clamp(tx, zs + 80, zs + ZONE_W - 80), y: clamp(ty, GROUND_TOP + 48, GROUND_BOT - 8), kind: sp.hkind || "meteor", radius: sp.radius || 72, delay: dly, t: dly, dmg: sp.dmg || 16, fired: false });
      }
      if (A) A.sfx("magic", { pitch: 0.65 });
    } else if (kind === "summon") {
      summonAdds(b, sp.n || 2);
    } else if (kind === "charge") {
      if (sp.tp) {
        burst(b.x, b.y - 50, 50, "#ffb347", 10, "star", 1.1); ring(b.x, b.y - 2, "#ff8a4a", 100);
        b.x = clamp(P.x - b.chargeDir * 175, zs + 130, zs + ZONE_W - 130); b.y = clamp(b.lockY, GROUND_TOP + 44, GROUND_BOT - 12); b.z = 0;
        burst(b.x, b.y - 50, 50, "#ff8a4a", 10, "star", 1.1); ring(b.x, b.y - 2, "#ff8a4a", 100); if (A) A.sfx("warp", { pitch: 0.7 });
      } else if (A) A.sfx("bossRoar", { pitch: 0.85 });
    } else if (kind === "leap") {
      b.startX = b.x; b.startY = b.y;
      hazards.push({ x: b.lockX, y: b.lockY, kind: "slam", radius: sp.radius || 160, delay: b.actDur + 0.03, t: b.actDur + 0.03, dmg: sp.dmg || 18, fired: false });
      if (A) A.sfx("swing2", { pitch: 0.65 });
    }
  }
  function bossChoose(b) {
    var P = pickTarget(b.x, b.y) || actor1();
    var zs = S.zone * ZONE_W, adds = addsCount(), ph = b.phase, cyc = b.cycle, act = "slam", dur = 0.55;
    bossFace(b);
    if (b.acts) {
      var list = b.acts[Math.min(b.acts.length, Math.max(1, ph)) - 1] || b.acts[0], spec = list[cyc % list.length];
      b.actKind = spec.k; b.actSpec = spec; b.actDur = spec.dur || 0.56; b.state = "windup"; b.stateT = 0; b.hitDone = false;
      if (spec.k === "charge") { b.chargeDir = sign(P.x - b.x) || b.facing; b.facing = b.chargeDir; b.lockY = clamp(P.y, GROUND_TOP + 44, GROUND_BOT - 12); }
      else if (spec.k === "leap") { b.lockX = clamp(P.x, zs + 150, zs + ZONE_W - 150); b.lockY = clamp(P.y, GROUND_TOP + 44, GROUND_BOT - 12); }
      if (A) A.sfx(spec.k === "charge" || spec.k === "leap" ? "bossRoar" : "swing2", { pitch: 0.7 });
      return;
    }
    if (b.bossKind === "taxman") {
      if (cyc % 4 === 0) act = "slam";
      else if (cyc % 4 === 2 && adds < 2) act = "summon";
      else act = "cannon";
      dur = act === "slam" ? 0.68 : act === "summon" ? 0.55 : 0.52;
      if (ph >= 2) dur *= 0.84;
    } else if (b.bossKind === "mirewitch") {
      act = cyc % 2 === 0 ? "bubbles" : "whirl";
      if (Math.abs(P.x - b.x) < 150) act = "whirl";
      dur = act === "bubbles" ? 0.54 : 0.6;
      if (ph >= 2) dur *= 0.84;
    } else if (b.bossKind === "boarbaron") {
      if (cyc % 3 === 0) { act = "charge"; b.chargeDir = sign(P.x - b.x) || b.facing; b.facing = b.chargeDir; b.lockY = clamp(P.y, GROUND_TOP + 44, GROUND_BOT - 12); }
      else if (cyc % 3 === 1) { act = "leap"; b.lockX = clamp(P.x, zs + 150, zs + ZONE_W - 150); b.lockY = clamp(P.y, GROUND_TOP + 44, GROUND_BOT - 12); }
      else if (adds < 2) act = "summon";
      else act = "slam";
      dur = act === "charge" ? 0.56 : act === "leap" ? 0.5 : act === "summon" ? 0.5 : 0.58;
      if (ph >= 2) dur *= 0.86;
    } else {
      if (ph === 1) { act = ["slam", "dash", "slam", "dash"][cyc % 4]; dur = act === "dash" ? 0.42 : 0.55; }
      else if (ph === 2) { act = ["meteor", "dash", "slam", "dash"][cyc % 4]; dur = act === "meteor" ? 0.62 : act === "dash" ? 0.38 : 0.52; }
      else { act = ["dash", "meteor", "slam", "meteor"][cyc % 4]; dur = act === "meteor" ? 0.55 : act === "dash" ? 0.34 : 0.48; }
      if (act === "dash") { b.chargeDir = sign(P.x - b.x) || b.facing; b.facing = b.chargeDir; b.lockY = clamp(P.y, GROUND_TOP + 44, GROUND_BOT - 12); b.lockX = clamp(P.x - b.chargeDir * 175, zs + 130, zs + ZONE_W - 130); }
    }
    b.actKind = act; b.actDur = dur; b.state = "windup"; b.stateT = 0; b.hitDone = false;
    if (A) A.sfx(act === "charge" || act === "dash" ? "bossRoar" : "swing2", { pitch: 0.7 });
  }
  function bossBeginAct(b) {
    var P = pickTarget(b.x, b.y) || actor1();
    var zs = S.zone * ZONE_W, kind = b.actKind, I = b.bossKind, ph = b.phase;
    if (b.acts) { bossBeginGeneric(b); return; }
    if (I === "taxman") {
      if (kind === "cannon") {
        var n = ph >= 2 ? 5 : 3, base = Math.atan2((P.y - b.y) * 0.55, P.x - (b.x + b.facing * 40));
        for (var i = 0; i < n; i++) {
          var ang = base + (i - (n - 1) / 2) * 0.17;
          projectiles.push({ x: b.x + b.facing * 46, y: b.y, z: 48, vx: Math.cos(ang) * 345, vy: Math.sin(ang) * 150, type: "coin", radius: 12, dmg: 11, owner: "enemy", life: 3.4 });
        }
        if (A) A.sfx("coin", { pitch: 0.7 });
      } else if (kind === "slam") {
        var hx = clamp(P.x, zs + 130, zs + ZONE_W - 130), hy = clamp(P.y, GROUND_TOP + 54, GROUND_BOT - 10);
        hazards.push({ x: hx, y: hy, kind: "slam", radius: 152, delay: 0.56, t: 0.56, dmg: 18, fired: false });
        if (A) A.sfx("heavy", { pitch: 0.75 });
      } else if (kind === "summon") { summonAdds(b, 2); }
    } else if (I === "mirewitch") {
      if (kind === "bubbles") {
        var bn = ph >= 2 ? 6 : 4, bb = Math.atan2((P.y - b.y) * 0.5, P.x - (b.x + b.facing * 30));
        for (var j = 0; j < bn; j++) {
          var ba = bb + (j - (bn - 1) / 2) * 0.21;
          projectiles.push({ x: b.x + b.facing * 32, y: b.y - 18 + (j % 2) * 20, z: 40, vx: Math.cos(ba) * 255, vy: Math.sin(ba) * 185, type: "bubble", radius: 13, dmg: 11, owner: "enemy", life: 3.8 });
        }
        if (A) A.sfx("magic", { pitch: 1.2 });
      } else if (kind === "whirl") {
        hazards.push({ x: clamp(P.x + rnd(-30, 30), zs + 130, zs + ZONE_W - 130), y: clamp(P.y, GROUND_TOP + 52, GROUND_BOT - 10), kind: "whirl", radius: 158, delay: 0.86, t: 0.86, dmg: 14, fired: false });
        if (A) A.sfx("magic", { pitch: 0.8 });
      }
    } else if (I === "boarbaron") {
      if (kind === "charge") { b.startX = b.x; b.lockY = clamp(b.lockY, GROUND_TOP + 44, GROUND_BOT - 12); if (A) A.sfx("bossRoar", { pitch: 0.85 }); }
      else if (kind === "leap") {
        b.startX = b.x; b.startY = b.y;
        hazards.push({ x: b.lockX, y: b.lockY, kind: "slam", radius: 156, delay: b.actDur + 0.03, t: b.actDur + 0.03, dmg: 18, fired: false });
        if (A) A.sfx("swing2", { pitch: 0.65 });
      } else if (kind === "slam") {
        hazards.push({ x: clamp(b.x + b.facing * 105, zs + 100, zs + ZONE_W - 100), y: clamp(P.y, GROUND_TOP + 52, GROUND_BOT - 10), kind: "slam", radius: 142, delay: 0.42, t: 0.42, dmg: 17, fired: false });
      } else if (kind === "summon") { summonAdds(b, 2); }
    } else {
      if (kind === "slam") {
        var wn = ph >= 3 ? 5 : 3;
        for (var w = 0; w < wn; w++) {
          var wy = clamp(b.y + (w - (wn - 1) / 2) * 42, GROUND_TOP + 30, GROUND_BOT - 4);
          projectiles.push({ x: b.x + b.facing * 60, y: wy, z: 30, vx: b.facing * 365, vy: 0, type: "fire", radius: 25, dmg: 13, owner: "enemy", life: 2.5 });
        }
        if (A) A.sfx("explode", { pitch: 1.25 });
      } else if (kind === "dash") {
        burst(b.x, b.y - 50, 50, "#ffb347", 12, "star", 1.1); ring(b.x, b.y - 2, "#ff8a4a", 100);
        b.x = b.lockX; b.y = b.lockY; b.facing = b.chargeDir; b.hitDone = false;
        burst(b.x, b.y - 50, 50, "#ff8a4a", 12, "star", 1.2); ring(b.x, b.y - 2, "#ff8a4a", 110);
        if (A) A.sfx("warp", { pitch: 0.7 });
      } else if (kind === "meteor") {
        var mn = ph >= 3 ? 8 : ph === 2 ? 6 : 5;
        for (var m = 0; m < mn; m++) {
          var tx2 = m === 0 ? P.x : rnd(zs + 110, zs + ZONE_W - 110), ty2 = m === 0 ? P.y : rnd(GROUND_TOP + 56, GROUND_BOT - 12);
          var dly = 0.74 + m * 0.07 + (ph >= 3 ? 0 : 0.12);
          hazards.push({ x: clamp(tx2, zs + 80, zs + ZONE_W - 80), y: clamp(ty2, GROUND_TOP + 48, GROUND_BOT - 8), kind: "meteor", radius: 70, delay: dly, t: dly, dmg: 16, fired: false });
        }
        if (A) A.sfx("magic", { pitch: 0.65 });
      }
    }
  }
  function bossTouch(b, dmg, halfW, lane, actor) {
    var P = actor || pickTarget(b.x, b.y);
    if (b.hitDone || !P || P.dead || P.z > 80) return;
    if (Math.abs(P.x - b.x) < halfW && Math.abs(P.y - b.y) < lane) {
      hurtPlayer(dmg, b.chargeDir || b.facing, false, null, P); b.hitDone = true;
      burst(P.x, P.y - 45, 40, "#ffcf7a", 8, "star", 1.1); shake(0.35);
    }
  }
  function bossActTick(b, dt) {
    var P = pickTarget(b.x, b.y) || actor1();
    var zs = S.zone * ZONE_W, kind = b.actKind, I = b.bossKind, u = clamp(b.stateT / b.actDur, 0, 1);
    if (b.acts) {
      var spA = b.actSpec || {};
      if (kind === "charge") {
        b.x += b.chargeDir * (spA.speed || 720) * dt; b.y = lerp(b.y, b.lockY, 1 - Math.exp(-8 * dt));
        bossTouch(b, spA.dmg || 18, 92, 52, P);
        if (Math.random() < dt * 30) burst(b.x - b.chargeDir * 40, b.y - 2, 6, "rgba(255,220,170,.55)", 2, "dust", 0.7);
        if (b.x <= zs + 95 || b.x >= zs + ZONE_W - 95) { b.x = clamp(b.x, zs + 95, zs + ZONE_W - 95); b.stateT = b.actDur - 0.04; }
      } else if (kind === "leap") {
        b.x = lerp(b.startX, b.lockX, u); b.y = lerp(b.startY, b.lockY, u); b.z = Math.sin(u * Math.PI) * (spA.jump || 150);
      }
      return;
    }
    if (I === "boarbaron") {
      if (kind === "charge") {
        b.x += b.chargeDir * 720 * dt; b.y = lerp(b.y, b.lockY, 1 - Math.exp(-8 * dt));
        bossTouch(b, 18, 92, 50, P);
        if (Math.random() < dt * 30) burst(b.x - b.chargeDir * 40, b.y - 2, 6, "rgba(255,220,170,.55)", 2, "dust", 0.7);
        if (b.x <= zs + 95 || b.x >= zs + ZONE_W - 95) { b.x = clamp(b.x, zs + 95, zs + ZONE_W - 95); b.stateT = b.actDur - 0.04; }
      } else if (kind === "leap") {
        b.x = lerp(b.startX, b.lockX, u); b.y = lerp(b.startY, b.lockY, u); b.z = Math.sin(u * Math.PI) * 155;
      }
    } else if (I === "regent" && kind === "dash") {
      b.x += b.chargeDir * 1280 * dt; bossTouch(b, 18, 92, 54, P);
      if (Math.random() < dt * 40) particles.push({ type: "afterimage", x: b.x - b.chargeDir * 28, y: b.y, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, size: 1, color: "#ff8a4a", life: 0.24, maxLife: 0.24 });
      if (b.x <= zs + 90 || b.x >= zs + ZONE_W - 90) { b.x = clamp(b.x, zs + 90, zs + ZONE_W - 90); b.stateT = b.actDur - 0.03; }
    }
  }
  function bossEndAct(b) {
    var P = pickTarget(b.x, b.y) || actor1();
    var zs = S.zone * ZONE_W, kind = b.actKind, I = b.bossKind;
    if (b.acts) {
      if (kind === "leap") { b.z = 0; b.x = b.lockX; b.y = b.lockY; burst(b.x, b.y, 10, "rgba(255,220,170,.7)", 10, "dust", 1.3); shake(0.4); }
      else if (kind === "charge") { burst(b.x, b.y, 8, "rgba(255,220,170,.6)", 6, "dust", 0.9); shake(0.16); b.z = 0; }
      return;
    }
    if (I === "mirewitch" && kind === "whirl") {
      burst(b.x, b.y - 50, 40, "#8fe8ff", 10, "star", 1); ring(b.x, b.y - 2, "#8fe8ff", 80);
      var side = P.x < zs + ZONE_W / 2 ? 1 : -1;
      b.x = clamp(P.x + side * rnd(300, 400), zs + 120, zs + ZONE_W - 120); b.y = clamp(P.y + rnd(-80, 80), GROUND_TOP + 54, GROUND_BOT - 12);
      burst(b.x, b.y - 50, 40, "#8fe8ff", 10, "star", 1); ring(b.x, b.y - 2, "#8fe8ff", 80); if (A) A.sfx("warp");
    } else if (I === "boarbaron" && kind === "leap") {
      b.z = 0; b.x = b.lockX; b.y = b.lockY; burst(b.x, b.y, 10, "rgba(255,220,170,.7)", 10, "dust", 1.3); shake(0.4);
    } else if ((I === "boarbaron" || I === "regent") && (kind === "charge" || kind === "dash")) {
      burst(b.x, b.y, 8, "rgba(255,220,170,.6)", 6, "dust", 0.9); shake(0.16); b.z = 0;
    }
  }
  function updateBoss(dt) {
    if (!boss) return;
    var P = pickTarget(boss.x, boss.y) || actor1();
    var b = boss; b.hitFlash = Math.max(0, b.hitFlash - dt); b.stateT += dt;
    if (!b.dead) {
      if (b.slowT > 0) b.slowT -= dt;
      if (b.burnT > 0) { b.burnT -= dt; b.burnTick = (b.burnTick || 0) - dt; if (b.burnTick <= 0) { b.burnTick = 0.5; dotTick(b, (P ? P.dmg : 18) * 0.14, "#ff8a3c"); } }
      if (b.poisonT > 0) { b.poisonT -= dt; b.poisonTick = (b.poisonTick || 0) - dt; if (b.poisonTick <= 0) { b.poisonTick = 0.55; dotTick(b, (P ? P.dmg : 18) * 0.12, "#8fd06a"); } }
    }
    if (b.dead) { b.deadT -= dt; return; }
    if (b.z > 0 && b.state !== "act") { b.z = Math.max(0, b.z - 800 * dt); }
    if (b.state === "idle") {
      bossFace(b); b.cd -= dt;
      if (P && !P.dead && b.cd <= 0) bossChoose(b);
    } else if (b.state === "windup") {
      if (b.stateT >= b.actDur) { b.state = "act"; b.stateT = 0; bossBeginAct(b); }
    } else if (b.state === "act") {
      bossActTick(b, dt);
      if (b.stateT >= b.actDur) { bossEndAct(b); b.state = "idle"; b.stateT = 0; b.cycle++; b.cd = Math.max(0.26, (b.phase >= 2 ? 0.5 : 0.8) - (b.bossKind === "regent" && b.phase >= 3 ? 0.16 : 0)); b.z = 0; }
    }
  }

  /* ------------------------------------------------------------ projectiles, hazards, pickups, particles */
  function updateProjectiles(dt) {
    var zs = S.zone * ZONE_W;
    for (var i = projectiles.length - 1; i >= 0; i--) {
      var pr = projectiles[i]; if (!pr) continue; pr.life -= dt;
      if (pr.homing) {
        var hmT = pickTarget(pr.x, pr.y);
        if (hmT && !hmT.dead) {
          var ha = Math.atan2((hmT.y - 24) - pr.y, hmT.x - pr.x), hs = Math.hypot(pr.vx, pr.vy) || 1, ang = Math.atan2(pr.vy, pr.vx);
          var na = ang + Math.atan2(Math.sin(ha - ang), Math.cos(ha - ang)) * Math.min(1, pr.homing * dt * 3);
          pr.vx = Math.cos(na) * hs; pr.vy = Math.sin(na) * hs * 0.6;
        }
      }
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (pr.type === "fire" && Math.random() < dt * 42) particles.push({ type: "star", x: pr.x - sign(pr.vx) * 16, y: pr.y + rnd(-10, 10), z: rnd(10, 34), vx: 0, vy: 0, vz: rnd(22, 70), gravity: 0, size: rnd(6, 12), color: pick(["#ffcf7a", "#ff8a3c"]), rot: rnd(0, 6), vr: -4, life: 0.32, maxLife: 0.32 });
      if (pr.owner === "player" && Math.random() < dt * 30) particles.push({ type: "dot", x: pr.x - sign(pr.vx) * 14, y: pr.y + rnd(-8, 8), z: rnd(16, 44), vx: 0, vy: 0, vz: rnd(10, 50), gravity: 0, size: rnd(4, 8), color: pr.color || (pr.type === "fire" ? "#ffb347" : "#9fe8ff"), life: 0.28, maxLife: 0.28 });
      var dead = pr.life <= 0 || pr.x < zs - 80 || pr.x > zs + ZONE_W + 80 || pr.y < GROUND_TOP - 30 || pr.y > GROUND_BOT + 26;
      if (!dead && pr.owner === "enemy") {
        var hlist = aliveActorList();
        for (var hi = 0; hi < hlist.length && !dead; hi++) {
          (function (a) {
            if (dead) return;
            withActor(a, function () {
              if (!P || P.dead || P.z >= 68 || Math.abs(P.x - pr.x) >= 22 + (pr.radius || 10) * 0.7 || Math.abs(P.y - pr.y) >= 36) return;
              if (P.state === "block" && (pr.vx * P.facing) < 0) {
                var parryP = (P.blockT || 9) < 0.24;
                ring(P.x + P.facing * 30, P.y - 56, parryP ? "#ffe08a" : "#cfd8ee", 56); burst(pr.x, pr.y - 36, 36, parryP ? "#fff3c4" : "#cfd8ee", 7, "star", 0.9);
                if (A) A.sfx(parryP ? "parry" : "block");
                if (parryP) {
                  P.mana = Math.min(P.maxMana, P.mana + 8); comboAdd(1); P.blockT = 9; S.hitStop = Math.max(S.hitStop, 0.04);
                  reflectShot(pr, P.facing, 1.0);
                  popup(P.x, P.y - 150, "DEFLECT!", "#ffe08a", 25); burst(pr.x, pr.y - 36, 36, "#fff3c4", 10, "star", 1.1); S.score += 45;
                  dead = false;
                } else {
                  var bd = Math.max(1, Math.round(pr.dmg * (1 - (P.blockPct != null ? P.blockPct : 40) / 100) * (P.defense || 1) * DIFFICULTY[profile.insane ? "insane" : "normal"].dmg));
                  P.hp -= bd; P.invuln = Math.max(P.invuln, 0.2); popup(P.x, P.y - 130, "BLOCK -" + bd, "#cfd8ee", 18); if (P.hp <= 0) playerDown(P);
                  dead = true;
                }
              } else if (hurtPlayer(pr.dmg, sign(pr.vx) || 1, !!pr.kb)) { dead = true; burst(pr.x, pr.y - 36, 36, "#ffcf7a", 6, "star", 0.8); }
              else if (P.invuln > 0) { /* roll through it */ }
              else dead = true;
            });
          })(hlist[hi]);
        }
      } else if (!dead && pr.owner === "player") {
        eachTarget(function (e) {
          if (dead || (pr.hitList && pr.hitList.indexOf(e) >= 0)) return;
          if (Math.abs(e.x - pr.x) < 58 && Math.abs(e.y - pr.y) < 62) {
            if (pr.hitList) pr.hitList.push(e);
            damageEnemy(e, pr.dmg, { kind: "magic", dir: pr.dir || sign(pr.vx), launch: false });
            if (pr.status) applyStatus(e, pr.status);
            burst(e.x, e.y - 50, 40, pr.color || "#9fe8ff", 8, "star", 1);
            if (pr.explode) {
              var er = pr.explode; pr.explode = 0; aoeHit(pr.x, pr.y, er, er * 0.62, pr.blastMult || 0.8, {});
              burst(pr.x, pr.y - 30, 30, "#ffb347", 10, "star", 1.1); ring(pr.x, pr.y - 2, "#ffb347", er * 0.9); if (A) A.sfx("fire", { pitch: 1.3 });
            }
            if (!pr.pierce) dead = true;
          }
        });
        if (!dead) for (var q = 0; q < props.length; q++) {
          var pp = props[q];
          if (!pp.dead && Math.abs(pp.x - pr.x) < 52 && Math.abs(pp.y - pr.y) < 50) {
            propHit(pp, 2);
            if (pr.explode) { var er2 = pr.explode; pr.explode = 0; aoeHit(pr.x, pr.y, er2, er2 * 0.62, pr.blastMult || 0.8, {}); }
            if (!pr.pierce) dead = true;
          }
        }
      }
      if (dead) { var pix = projectiles.indexOf(pr); if (pix >= 0) projectiles.splice(pix, 1); }
    }
  }
  function updateHazards(dt) {
    for (var i = hazards.length - 1; i >= 0; i--) {
      var h = hazards[i]; h.t -= dt;
      if (h.t > 0) continue;
      if (!h.fired) {
        h.fired = true; var rx = h.radius * 0.9, ry = h.radius * 0.42, hlist2 = aliveActorList();
        for (var hi2 = 0; hi2 < hlist2.length; hi2++) { var ha2 = hlist2[hi2]; if (ha2.dead || ha2.z >= 46) continue; var dx = ha2.x - h.x, dy = ha2.y - h.y; if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) hurtPlayer(h.dmg, sign(dx) || 1, false, null, ha2); }
        var col = h.kind === "whirl" ? "#8fe8ff" : h.kind === "meteor" ? "#ff9a5c" : h.kind === "bomb" ? "#ff7a4a" : "#ffcf7a";
        ring(h.x, h.y - 2, col, Math.min(170, h.radius * 1.05)); burst(h.x, h.y, 14, col, h.kind === "whirl" ? 12 : 16, "star", 1.2);
        burst(h.x, h.y, 10, "rgba(255,235,210,.6)", 8, "dust", 1.2);
        shake(h.kind === "whirl" ? 0.25 : 0.42); if (A) A.sfx(h.kind === "whirl" ? "magic" : "explode", { pitch: h.kind === "whirl" ? 0.9 : 1.15 });
      }
      hazards.splice(i, 1);
    }
  }
  function collectPickup(p) {
    if (p.type === "coin") { var v = goldValue(p.value); S.runGold += v; S.score += 6; if (v >= 3) popup(P.x, P.y - 128, "+" + v + " gold", "#ffe08a", 20); if (A) A.sfx("coin", { pitch: rnd(0.95, 1.2) }); burst(p.x, p.y - 26, 26, "#ffe08a", 3, "star", 0.5); }
    else if (p.type === "gem") { var gv = goldValue(p.value); S.runGold += gv; S.score += 45; popup(P.x, P.y - 132, "+" + gv + " gold", "#8fe8ff", 22); if (A) A.sfx("gem"); burst(p.x, p.y - 26, 26, "#8fe8ff", 7, "star", 0.8); }
    else if (p.type === "food") { var before = P.hp; P.hp = Math.min(P.maxHp, P.hp + Math.round(P.maxHp * 0.22)); S.score += 10; popup(P.x, P.y - 132, "+" + Math.round(P.hp - before) + " HP", "#9df0a0", 22); if (A) A.sfx("heal"); }
    else if (p.type === "potion") { var pb = P.hp; P.hp = Math.min(P.maxHp, P.hp + Math.round(P.maxHp * 0.4)); P.mana = Math.min(P.maxMana, P.mana + 25); S.score += 25; popup(P.x, P.y - 134, "+" + Math.round(P.hp - pb) + " HP", "#ff9aa8", 25); ring(P.x, P.y - 2, "#ff9aa8", 74); burst(p.x, p.y - 26, 26, "#ff9aa8", 8, "star", 0.9); if (A) A.sfx("potion"); }
    else if (p.type === "mana") { P.mana = Math.min(P.maxMana, P.mana + 30); S.score += 10; popup(P.x, P.y - 132, "+30 MANA", "#9fe8ff", 22); if (A) A.sfx("mana"); }
  }
  function updatePickups(dt) {
    var zs = S.zone * ZONE_W;
    for (var i = pickups.length - 1; i >= 0; i--) {
      var p = pickups[i]; p.age += dt; p.life -= dt; p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.life <= 0) { pickups.splice(i, 1); continue; }
      var near = pickTarget(p.x, p.y - 30);
      var canCollect = near && !near.dead && S.screen === "playing";
      if (canCollect && p.age > 0.3) {
        if (!p.magnet && Math.hypot(p.x - near.x, p.y - (near.y - 30)) < 185) p.magnet = true;
        if (p.magnet) {
          var dx = near.x - p.x, dy = (near.y - 34) - p.y, dist = Math.hypot(dx, dy, p.z - 36) || 1, sp = 660 * dt;
          p.x += dx / Math.max(dist, 1) * Math.min(dist, sp) * 1.2; p.y += dy / Math.max(dist, 1) * Math.min(dist, sp) * 1.2; p.z = lerp(p.z, near.z + 36, Math.min(1, dt * 10));
          if (Math.hypot(p.x - near.x, p.y - near.y) < 40) { withActor(near, (function (pk) { return function () { collectPickup(pk); }; })(p)); pickups.splice(i, 1); continue; }
          continue;
        }
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-2.4 * dt); p.vy *= Math.exp(-2.4 * dt);
      if (p.z > 0 || p.vz > 0) {
        p.z += p.vz * dt; p.vz -= 1150 * dt;
        if (p.z <= 0) { p.z = 0; if (p.vz < -140) { p.vz = -p.vz * 0.36; p.vx *= 0.6; p.vy *= 0.6; } else p.vz = 0; }
      }
      p.x = clamp(p.x, zs + 40, zs + ZONE_W - 40); p.y = clamp(p.y, GROUND_TOP + 24, GROUND_BOT - 4);
    }
  }
  function updateFx(dt) {
    var i;
    for (i = particles.length - 1; i >= 0; i--) {
      var p = particles[i]; p.life -= dt; if (p.life <= 0) { particles.splice(i, 1); continue; }
      if (p.vx) { p.x += p.vx * dt; p.vx *= Math.exp(-2 * dt); }
      if (p.vy) { p.y += p.vy * dt; p.vy *= Math.exp(-2 * dt); }
      if (p.vz || p.z) { p.vz -= (p.gravity || 0) * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.25; } }
      if (p.vr) p.rot = (p.rot || 0) + p.vr * dt;
    }
    for (i = popups.length - 1; i >= 0; i--) { var q = popups[i]; q.life -= dt; q.y -= 48 * dt; if (q.life <= 0) popups.splice(i, 1); }
    for (i = slashes.length - 1; i >= 0; i--) { slashes[i].life -= dt; if (slashes[i].life <= 0) slashes.splice(i, 1); }
    S.shake = Math.max(0, S.shake - dt * 2.6); S.flashA = Math.max(0, S.flashA - dt * 2.8);
    for (i = 0; i < props.length; i++) props[i].hitFlash = Math.max(0, props[i].hitFlash - dt);
  }

  /* ------------------------------------------------------------ game loop + render */
  var KNIGHT_ART = [{ id: "cinder", weapon: "sword" }, { id: "marigold", weapon: "axe" }, { id: "tide", weapon: "spear" }, { id: "bramble", weapon: "twin" }];
  function updateGame(dt) {
    S.gameTime += dt;
    if (S.intro > 0) { updateIntro(dt); return; }
    if (S.bossCardT > 0) { updateBossCard(dt); return; }
    S.stageTime += dt;
    if (S.bannerT > 0) { S.bannerT -= dt; if (S.bannerT <= 0) hideBanner(); }
    if (S.bossIntro > 0) S.bossIntro -= dt;
    if (S.gateT > 0) S.gateT -= dt;
    if (S.stageTime > 11 && EL.hintBar && !EL.hintBar.classList.contains("fade")) EL.hintBar.classList.add("fade");
    if (P) updatePlayer(dt);
    if (P2) withActor(P2, function () { updatePlayer(dt); });
    updateBot(dt);
    for (var i = 0; i < enemies.length; i++) updateEnemy(enemies[i], dt);
    for (var j = enemies.length - 1; j >= 0; j--) if (enemies[j].dead && enemies[j].deadT <= 0) enemies.splice(j, 1);
    updateBoss(dt);
    updateUlt(dt);
    updateProjectiles(dt); updateHazards(dt); updatePickups(dt); updateFx(dt);
    if (S.combo > 0) { S.comboT -= dt; if (S.comboT <= 0) { S.combo = 0; S.comboT = 0; S.comboRankIdx = 0; } }
    if (S.arena) {
      if (S.zonePhase === "fighting" && !S.stageCleared && aliveAdds() === 0 && !(boss && !boss.dead)) arenaWaveClear();
      else if (S.zonePhase === "cleared") { S.goT -= dt; if (S.goT <= 0 && !(boss && !boss.dead)) { if (boss) { boss = null; toggle(EL.bossBar, false); } S.zonePhase = "fighting"; startArenaWave(); } }
    } else if (S.horde) {
      if (S.zonePhase === "fighting" && !S.stageCleared && aliveAdds() === 0 && !(boss && !boss.dead)) hordeWaveClear();
      else if (S.zonePhase === "cleared") { S.goT -= dt; if (S.goT <= 0 && !(boss && !boss.dead)) { if (boss) { boss = null; toggle(EL.bossBar, false); } S.zonePhase = "fighting"; startHordeWave(); } }
    } else if (!S.rush && S.zone < 3 && S.zonePhase === "fighting" && !S.stageCleared && aliveAdds() === 0 && (!boss || boss.dead)) zoneCleared();
    var zs = S.zone * ZONE_W, maxCam = Math.max(zs, zs + ZONE_W - VW), tcam;
    if (P && !P.dead) {
      tcam = clamp(P.x - VW * 0.5 + P.facing * Math.min(70, VW * 0.07), zs, maxCam);
      if (!S.arena && !S.rush && !S.horde && S.zonePhase === "cleared" && S.zone < 3) tcam = clamp(P.x - VW * 0.5, zs, Math.max(zs, zs + ZONE_W - VW + 60));
    } else tcam = S.camX;
    S.camX = lerp(S.camX, tcam, 1 - Math.exp(-6 * dt));
    if (P) P.y = clamp(P.y, GROUND_TOP + 18, GROUND_BOT - 4);
    updateHud();
  }
  function updateHud(force) {
    if (!P) return;
    if (EL.p1Tag) EL.p1Tag.classList.toggle("hidden", !P2);
    if (EL.hudP2) {
      if (P2) {
        EL.hudP2.classList.remove("hidden"); EL.hudP2.classList.toggle("down", !!P2.dead);
        wid(EL.p2HpFill, clamp(P2.hp / P2.maxHp * 100, 0, 100)); tx(EL.p2HpText, Math.ceil(P2.hp) + " / " + P2.maxHp);
        wid(EL.p2ManaFill, clamp(P2.mana / P2.maxMana * 100, 0, 100)); tx(EL.p2ManaText, Math.floor(P2.mana) + " / " + P2.maxMana);
        if (EL.p2Name && EL.p2Name.__n !== P2.k.name) { EL.p2Name.__n = P2.k.name; tx(EL.p2Name, P2.k.name); }
        tx(EL.p2State, P2.dead ? "DOWN" : (P2.reviveT > 0 && P2.reviveNeedAlly ? "REVIVING" : "Lv " + P2.level));
      } else if (!EL.hudP2.classList.contains("hidden")) EL.hudP2.classList.add("hidden");
    }
    wid(EL.hpFill, clamp(P.hp / P.maxHp * 100, 0, 100)); tx(EL.hpText, Math.ceil(P.hp) + " / " + P.maxHp);
    wid(EL.manaFill, clamp(P.mana / P.maxMana * 100, 0, 100)); tx(EL.manaText, Math.floor(P.mana) + " / " + P.maxMana);
    wid(EL.xpFill, clamp(P.xp / P.xpNeed * 100, 0, 100)); tx(EL.hudLevel, "Lv " + P.level + (P.points > 0 ? " · +" + P.points : ""));
    tx(EL.goldText, String((profile.gold || 0) + S.runGold)); tx(EL.scoreText, S.score.toLocaleString());
    var showCombo = S.combo >= 2; if (EL.comboWrap) { if (EL.comboWrap.classList.contains("on") !== showCombo) EL.comboWrap.classList.toggle("on", showCombo); }
    tx(EL.comboNum, String(S.combo)); wid(EL.comboFill, clamp(S.comboT / 2.4 * 100, 0, 100));
    var st = STAGES[S.stageIdx];
    tx(EL.stageName, S.rush ? RUSH.name : S.arena ? ARENA.name : S.horde ? HORDE.name : st.name);
    var deadBoss = boss && boss.dead;
    if (S.rush) {
      var rbossOn = boss && !boss.dead;
      tx(EL.objectiveText, "Champion " + Math.min(RUSH.order.length, (S.rushIdx || 0) + 1) + " / " + RUSH.order.length + (rbossOn ? " · " + boss.name : ""));
      var rpk2 = "rush:" + (S.rushIdx || 0);
      if (ui.pipKey !== rpk2 && EL.zonePips) { ui.pipKey = rpk2; var rph = ""; for (var ri2 = 0; ri2 < RUSH.order.length; ri2++) rph += '<i class="' + (ri2 < (S.rushIdx || 0) ? "done" : ri2 === (S.rushIdx || 0) ? "now" : "") + '"></i>'; EL.zonePips.innerHTML = rph; EL.zonePips.classList.add("long"); }
    } else if (S.arena) {
      if (EL.zonePips) EL.zonePips.classList.remove("long");
      tx(EL.objectiveText, S.zonePhase === "cleared" ? "Wave clear! Next wave coming…" : "Wave " + S.arenaWave + " · " + (aliveAdds() + (boss && !boss.dead ? 1 : 0)) + " foes left");
      var apk = "arena:" + S.arenaWave + ":" + S.zonePhase;
      if (ui.pipKey !== apk && EL.zonePips) { ui.pipKey = apk; var aph = ""; var aw = (S.arenaWave % 4 || 4) - (S.zonePhase === "fighting" ? 1 : 0); for (var ai = 0; ai < 4; ai++) aph += '<i class="' + (ai < aw ? "done" : ai === aw ? "now" : "") + '"></i>'; EL.zonePips.innerHTML = aph; }
    } else if (S.horde) {
      if (EL.zonePips) EL.zonePips.classList.remove("long");
      tx(EL.objectiveText, S.zonePhase === "cleared" ? "Wave clear! Next wave coming…" : (boss && !boss.dead ? "Champion: " + boss.name : "Horde wave " + S.hordeWave + " · " + aliveAdds() + " foes left"));
      var hpk = "horde:" + S.hordeWave + ":" + S.zonePhase;
      if (ui.pipKey !== hpk && EL.zonePips) { ui.pipKey = hpk; var hph = ""; var hw = (S.hordeWave % 4 || 4) - (S.zonePhase === "fighting" ? 1 : 0); for (var hi = 0; hi < 4; hi++) hph += '<i class="' + (hi < hw ? "done" : hi === hw ? "now" : "") + '"></i>'; EL.zonePips.innerHTML = hph; }
    } else {
      if (EL.zonePips) EL.zonePips.classList.remove("long");
      var chestUp = false; if (S.zonePhase === "cleared" && S.zone < 3) for (var cp = 0; cp < props.length; cp++) if (props[cp].type === "chest" && !props[cp].dead) { chestUp = true; break; }
      tx(EL.objectiveText, S.zone === 3 ? (deadBoss ? "The champion is beaten" : st.goals[3]) : (S.zonePhase === "cleared" ? (chestUp ? "Area clear — smash the chest for loot →" : "Area clear — head right →") : st.goals[S.zone]));
      var pipKey = S.stageIdx + ":" + S.zone + ":" + (deadBoss ? "d" : "a");
      if (ui.pipKey !== pipKey && EL.zonePips) {
        ui.pipKey = pipKey; var ph = "";
        for (var i = 0; i < 4; i++) ph += '<i class="' + (i < S.zone || deadBoss ? "done" : i === S.zone ? "now" : "") + '"></i>';
        EL.zonePips.innerHTML = ph;
      }
    }
    var bOn = !!(boss && !boss.gone && !boss.dead && !(S.arena && S.zonePhase === "cleared") && !(S.horde && S.zonePhase === "cleared") && !S.rush);
    if (EL.bossBar && EL.bossBar.classList.contains("hidden") === bOn) EL.bossBar.classList.toggle("hidden", !bOn);
    if (bOn) wid(EL.bossFill, clamp(boss.hp / boss.maxHp * 100, 0, 100));
    var goOn = !S.arena && !S.rush && !S.horde && S.zonePhase === "cleared" && S.zone < 3 && !S.stageCleared && S.screen === "playing";
    if (EL.goPrompt && EL.goPrompt.classList.contains("hidden") === goOn) EL.goPrompt.classList.toggle("hidden", !goOn);
  }
  function render() {
    ctx.setTransform(sx, 0, 0, sy, 0, 0); ctx.clearRect(0, 0, VW, VH);
    var titleLike = S.screen === "title" || S.screen === "select" || S.screen === "map" || (S.screen === "how" && S.howReturn !== "pause") || (S.screen === "pause" && !P);
    if (titleLike || !P) { Art.drawTitleScene(ctx, VW, S.time, KNIGHT_ART); return; }
    var st = STAGES[S.stageIdx], cam = S.camX, shx = 0, shy = 0;
    var theme = S.arena ? ARENA.theme : S.horde ? HORDE.theme : (st.theme != null ? st.theme : 0);
    if (S.shake > 0.01 && profile.options.shake !== false) { shx = (Math.random() - 0.5) * S.shake * 18; shy = (Math.random() - 0.5) * S.shake * 9; }
    var zoom = 1;
    if (S.intro > 0) { var zu = clamp(S.intro / S.introDur, 0, 1); zoom = 1 + 0.14 * (1 - zu) * (1 - zu); }
    else if (S.bossCardT > 0) { var bo = S.bossCardOut > 0 ? Math.max(0, S.bossCardOut / 0.24) : 1; zoom = 1 + 0.07 * Math.min(1, S.bossCardT / 0.4) * bo; }
    ctx.save();
    if (zoom !== 1) { ctx.translate(VW / 2, VH / 2); ctx.scale(zoom, zoom); ctx.translate(-VW / 2, -VH / 2); }
    ctx.save(); ctx.translate(shx, shy);
    Art.drawBackground(ctx, theme, cam, VW, S.time);
    Art.drawGround(ctx, theme, cam, VW, S.time);
    ctx.save(); ctx.translate(-cam, 0);
    for (var h = 0; h < hazards.length; h++) Art.drawHazard(ctx, hazards[h], S.time);
    var list = [];
    for (var i = 0; i < props.length; i++) { var pr = props[i]; if (!pr.dead) list.push({ y: pr.y, k: 0, o: pr }); }
    for (var j = 0; j < pickups.length; j++) { var pk = pickups[j]; if (pk.life > 2 || Math.floor(S.time * 8) % 2 === 0) list.push({ y: pk.y, k: 1, o: pk }); }
    for (var e = 0; e < enemies.length; e++) list.push({ y: enemies[e].y, k: 2, o: enemies[e] });
    if (boss && !boss.gone) list.push({ y: boss.y, k: 2, o: boss });
    if (BOT && allyOn) list.push({ y: BOT.y + 0.04, k: 3, o: BOT });
    if (P) list.push({ y: P.y + (P.state === "dodge" ? 0.1 : 0), k: 3, o: P });
    if (P2) list.push({ y: P2.y + 0.02 + (P2.state === "dodge" ? 0.1 : 0), k: 3, o: P2 });
    list.sort(function (a, b) { return a.y - b.y; });
    for (var n = 0; n < list.length; n++) {
      var it = list[n], o = it.o;
      if (it.k === 0) { Art.drawShadow(ctx, o.x, o.y - 2, 28, 8, 0.28); Art.drawProp(ctx, o, S.time); }
      else if (it.k === 1) Art.drawPickup(ctx, o, S.time);
      else if (it.k === 2) {
        var sc = (o.scale || 1) * (0.92 + (o.y - 438) / 222 * 0.14), sh = 1 - Math.min(0.45, (o.z || 0) / 360);
        Art.drawShadow(ctx, o.x, o.y - 2, (o.isBoss ? 58 : 30) * sc * sh, (o.isBoss ? 15 : 9) * sc * sh, 0.32);
        var drawE = o;
        if (!o.isBoss && o.state === "windup") {
          if (o.type === "archer" || o.type === "crossbow" || o.type === "clockwork") drawE = { x: o.x, y: o.y, z: o.z, facing: o.facing, state: "aim", stateT: o.stateT, type: o.type, hitFlash: o.hitFlash, seed: o.seed, scale: o.scale };
          else if (o.type === "hexer" || o.type === "mage" || o.type === "cultist" || o.type === "shardling") drawE = { x: o.x, y: o.y, z: o.z, facing: o.facing, state: "cast", stateT: o.stateT, type: o.type, hitFlash: o.hitFlash, seed: o.seed, scale: o.scale };
        }
        if (o.dead) { ctx.save(); ctx.globalAlpha = clamp(o.deadT / 0.6, 0, 1); Art.drawEnemy(ctx, drawE, S.time); ctx.restore(); }
        else Art.drawEnemy(ctx, drawE, S.time);
      } else if (it.k === 3) {
        var psc = 0.97, psh = 1 - Math.min(0.5, (o.z || 0) / 360), blink = o.invuln > 0 && o.flash <= 0 && Math.floor(S.time * 22) % 2 === 0;
        Art.drawShadow(ctx, o.x, o.y - 2, 34 * psc * psh, 10 * psc * psh, 0.34);
        if (!blink) {
          if (o.petId) { try { Art.drawPet(ctx, o.petId, o.x - o.facing * 46, o.y - 136, o.facing, S.time, Art.KSTYLE[o.id].accent); } catch (e) {} }
          Art.drawKnight(ctx, o.k, o, S.time);
        }
        if (o.isAlly) {
          ctx.save();
          ctx.fillStyle = Art.KSTYLE[o.id].accent || "#9fe8ff";
          ctx.strokeStyle = "rgba(20,12,8,.7)"; ctx.lineWidth = 2;
          var my = o.y - 152 + Math.sin(S.time * 5) * 3;
          ctx.beginPath(); ctx.moveTo(o.x - 8, my - 7); ctx.lineTo(o.x + 8, my - 7); ctx.lineTo(o.x, my + 5); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        if (P2 && !o.isAlly) {
          ctx.save();
          ctx.font = "900 15px Georgia"; ctx.textAlign = "center"; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(20,12,8,.85)";
          var tag = o.isP2 ? "P2" : "P1", ty = o.y - 168 + Math.sin(S.time * 5 + (o.isP2 ? 1.5 : 0)) * 3;
          ctx.fillStyle = o.isP2 ? "#8fd8ff" : "#ffe08a"; ctx.strokeText(tag, o.x, ty); ctx.fillText(tag, o.x, ty);
          ctx.restore();
          if (o.dead) { ctx.save(); ctx.font = "900 13px Georgia"; ctx.textAlign = "center"; ctx.fillStyle = "#ff9a8a"; ctx.strokeStyle = "rgba(20,12,8,.85)"; ctx.lineWidth = 3; var dtxt = "DOWN"; ctx.strokeText(dtxt, o.x, o.y - 132); ctx.fillText(dtxt, o.x, o.y - 132); ctx.restore(); }
        }
      }
    }
    for (var q = 0; q < projectiles.length; q++) Art.drawProjectile(ctx, projectiles[q], S.time);
    for (var s = 0; s < slashes.length; s++) Art.drawSlash(ctx, slashes[s]);
    Art.drawParticles(ctx, particles, popups);
    ctx.restore();
    Art.drawForeground(ctx, theme, cam, VW, S.time);
    ctx.restore();
    ctx.restore();
  }
  /* ------------------------------------------------------------ main loop */
  var lastT = 0, portraitT = 0, portraitClock = 0, storyT = 0;
  function animatePortraits() {
    if (S.screen === "select") drawSelectPortraits();
    else if (S.screen === "map" && EL.campPortrait) { try { Art.drawKnightPortrait(EL.campPortrait, knightArt(profile.knight), 0.7 + portraitClock * 1.3); } catch (e) {} }
    else if (S.screen === "hero" && EL.heroPortrait) { try { Art.drawKnightPortrait(EL.heroPortrait, knightArt(S.heroSel), 0.6 + portraitClock * 1.3); } catch (e) {} }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    var real = Math.min(0.045, Math.max(0.001, (now - lastT) / 1000)); lastT = now; S.time += real;
    portraitT += real; portraitClock += real;
    if (portraitT > 0.07) { portraitT = 0; animatePortraits(); }
    if (S.screen === "playing") {
      if (S.hitStop > 0) S.hitStop = Math.max(0, S.hitStop - real);
      else { var dt = Math.min(0.034, real) * S.slowmo; updateGame(dt); }
      if (S.slowmoT > 0) { S.slowmoT -= real; if (S.slowmoT <= 0) S.slowmo = 1; }
      tickRevives(real);
      if (S.finishT > 0) { S.finishT -= real; if (S.finishT <= 0) { S.finishT = 0; S.slowmo = 1; stageClear(); } }
      if (S.deadT > 0) { S.deadT -= real; if (S.deadT <= 0) { S.deadT = 0; S.slowmo = 1; if (S.arena) arenaEnd(); else if (S.horde) hordeEnd(); else showGameOver(); } }
    }
    if (S.screen === "cutscene" && S.cut && EL.cutCanvas) {
      var sl = S.cut.slides[S.cut.index];
      if (sl) { try { Art.drawStory(EL.cutCanvas.getContext("2d"), sl.art, S.time, EL.cutCanvas.width, EL.cutCanvas.height); } catch (e) {} }
    }
    if (S.screen === "storyCard") { storyT += real; if (storyT > 0.08) { storyT = 0; drawStoryCardArt(S.storyCard || {}); } }
    if (EL.flash) { var op = (S.flashA * 0.42).toFixed(2); if (EL.flash.__o !== op) { EL.flash.__o = op; EL.flash.style.opacity = op; } }
    render();
  }

  /* ------------------------------------------------------------ input */
  var blockHeld = false;
  var GAME_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyJ", "KeyZ", "KeyK", "KeyX", "KeyL", "KeyC", "KeyU", "KeyV", "KeyI", "KeyB", "KeyE", "ShiftLeft", "ShiftRight", "KeyQ", "Escape", "KeyP",
    "Comma", "Period", "Slash", "Semicolon", "Quote", "Enter", "NumpadEnter", "ControlRight", "Numpad0", "Numpad1", "Numpad2", "Numpad3", "Numpad4", "Numpad5", "NumpadDecimal", "NumpadAdd"];
  var P2_KEYS = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Comma: 1, Period: 1, Slash: 1, Semicolon: 1, Quote: 1, Enter: 1, NumpadEnter: 1, ControlRight: 1, ShiftRight: 1, Numpad0: 1, Numpad1: 1, Numpad2: 1, Numpad3: 1, Numpad4: 1, Numpad5: 1, NumpadDecimal: 1, NumpadAdd: 1 };
  var P2_ACTION = { Comma: doLight, Period: doHeavy, Slash: doMagic, Semicolon: doBurst, Quote: doUlt, Enter: doJump, NumpadEnter: doJump, ControlRight: doDodge, Numpad0: doJump, Numpad1: doLight, Numpad2: doHeavy, Numpad3: doMagic, Numpad4: doBurst, Numpad5: doUlt, NumpadDecimal: doDodge };
  function isButton(el) { return !!(el && el.tagName === "BUTTON"); }
  function onKeyDown(e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    var c = e.code || e.key; initAudio();
    if (S.screen === "cutscene") {
      if (!e.repeat && (c === "Space" || c === "Enter" || c === "ArrowRight" || c === "KeyJ" || c === "KeyK")) { e.preventDefault(); cutAdvance(); }
      else if (!e.repeat && c === "Escape") { e.preventDefault(); cutSkip(); }
      return;
    }
    if (S.screen === "storyCard") { if (!e.repeat && (c === "Space" || c === "Enter" || c === "Escape")) { e.preventDefault(); closeStoryCard(); } return; }
    if (S.screen === "hero") { if (!e.repeat && (c === "Escape" || c === "KeyH")) { e.preventDefault(); closeHero(); } return; }
    if (S.screen === "shop") { if (!e.repeat && (c === "Escape" || c === "KeyB")) { e.preventDefault(); closeShop(); } return; }
    if (S.screen === "options") { if (!e.repeat && (c === "Escape" || c === "Enter")) { e.preventDefault(); closeOptions(); } return; }
    if (S.screen === "playing") {
      if (GAME_KEYS.indexOf(c) >= 0) e.preventDefault();
      if (S.intro > 0) { if (!e.repeat && (c === "Space" || c === "Enter" || c === "Escape" || c === "KeyJ" || c === "KeyK" || (P2 && P2_KEYS[c]))) skipIntro(); return; }
      if (S.bossCardT > 0) { if (!e.repeat && (c === "Space" || c === "Enter" || c === "Escape" || c === "KeyJ" || c === "KeyK" || (P2 && P2_KEYS[c]))) endBossCard(); return; }
      if (c === "Escape" || c === "KeyP") { if (!e.repeat) pauseGame(); return; }
      if (P2 && P2_KEYS[c]) {
        keys2[c] = true;
        if (!e.repeat) {
          if (c === "ShiftRight" || c === "NumpadAdd") { p2Block = true; withActor(P2, function () { doBlock(true); }); }
          else { var act2 = P2_ACTION[c]; if (act2) withActor(P2, function () { act2(); }); }
        }
        return;
      }
      keys[c] = true;
      if (!e.repeat) {
        if (c === "KeyJ" || c === "KeyZ") doLight();
        else if (c === "KeyK" || c === "KeyX") doHeavy();
        else if (c === "KeyL" || c === "KeyC") doMagic();
        else if (c === "KeyU" || c === "KeyV") doBurst();
        else if (c === "KeyI") doUlt();
        else if (c === "KeyB") doBlock(true);
        else if (c === "KeyE") doInteract();
        else if (c === "Space") doJump();
        else if (c === "ShiftLeft" || c === "KeyQ" || (c === "ShiftRight" && !P2)) doDodge();
      }
      return;
    }
    if (S.screen === "how") { if (c === "Escape" || c === "Enter") { if (!e.repeat) { e.preventDefault(); closeHow(); } } return; }
    if (S.screen === "pause") { if (c === "Escape" || c === "KeyP") { if (!e.repeat) { e.preventDefault(); resumeGame(); } } return; }
    if (S.screen === "select") {
      if (e.repeat) return;
      if (c === "Escape") { e.preventDefault(); if (S.selectKeep) { showScreen("map"); renderMap(); music("map"); } else { showScreen("title"); refreshTitle(); music("title"); } }
      else if (c === "Enter" && !isButton(document.activeElement)) { e.preventDefault(); confirmKnight(); }
      else if (c === "ArrowRight" || c === "ArrowLeft") { e.preventDefault(); S.selKnight = (S.selKnight + (c === "ArrowRight" ? 1 : KNIGHTS.length - 1)) % KNIGHTS.length; markSelect(); if (A) A.sfx("click"); }
      return;
    }
    if (S.screen === "map") {
      if (e.repeat) return;
      if (c === "Escape") { e.preventDefault(); quitToTitle(); }
      else if (c === "KeyH") { e.preventDefault(); openHero("map"); }
      else if (c === "Enter" && !isButton(document.activeElement)) { e.preventDefault(); startStage(S.mapSel); }
      return;
    }
    if (S.screen === "title") {
      if (c === "Enter" && !isButton(document.activeElement)) { e.preventDefault(); openSelect(true); }
    }
  }
  function onKeyUp(e) {
    var c = e.code || e.key; keys[c] = false;
    if (keys2[c]) {
      keys2[c] = false;
      if (P2 && (c === "ShiftRight" || c === "NumpadAdd")) { p2Block = false; if (P2.state === "block") withActor(P2, function () { doBlock(false); }); }
    }
    if (c === "KeyB") { blockHeld = false; doBlock(false); }
    if (S.screen === "playing" && GAME_KEYS.indexOf(c) >= 0) e.preventDefault();
  }
  function bindStick() {
    var el = EL.stick; if (!el) return;
    function setFrom(e) {
      var r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = (e.clientX - cx) / (r.width * 0.34), dy = (e.clientY - cy) / (r.height * 0.34), len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      touchMove.x = Math.abs(dx) < 0.14 ? 0 : dx; touchMove.y = Math.abs(dy) < 0.14 ? 0 : dy; touchMove.active = true;
      if (EL.stickKnob) EL.stickKnob.style.transform = "translate(-50%,-50%) translate(" + (dx * 28) + "px," + (dy * 28) + "px)";
    }
    function end(e) {
      if (touchMove.id !== null && e.pointerId !== touchMove.id) return;
      touchMove.active = false; touchMove.x = 0; touchMove.y = 0; touchMove.id = null;
      if (EL.stickKnob) EL.stickKnob.style.transform = "translate(-50%,-50%)";
    }
    el.addEventListener("pointerdown", function (e) { e.preventDefault(); initAudio(); touchMove.id = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (x) {} setFrom(e); });
    el.addEventListener("pointermove", function (e) { if (touchMove.id === e.pointerId && touchMove.active) { e.preventDefault(); setFrom(e); } });
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("lostpointercapture", end);
  }
  function bindTouchBtn(el, fn) {
    if (!el) return; var last = 0;
    el.addEventListener("pointerdown", function (e) { e.preventDefault(); initAudio(); el.classList.add("down"); last = performance.now(); fn(); });
    function up() { el.classList.remove("down"); }
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("pointerleave", up);
    el.addEventListener("click", function (e) { e.preventDefault(); if (performance.now() - last < 650) return; initAudio(); fn(); });
  }
  function setAlly(on) {
    allyOn = !!on;
    try { localStorage.setItem(ALLY_KEY, allyOn ? "1" : "0"); } catch (e) {}
    if (!allyOn) BOT = null;
    else if (P && S.screen === "playing") makeBot();
    syncAllyBtn();
  }
  function bindEvents() {
    syncAllyBtn(); syncDiffToggle(); syncP2UI();
    var allyBtn = document.getElementById("allyToggle");
    if (EL.p2Toggle) EL.p2Toggle.addEventListener("click", function () { initAudio(); p2Cycle(true); if (A) A.sfx("click"); });
    if (EL.p2MapBtn) EL.p2MapBtn.addEventListener("click", function () { initAudio(); p2Cycle(false); if (A) A.sfx("click"); });
    if (EL.rushBtn) EL.rushBtn.addEventListener("click", function () { initAudio(); if (A) A.sfx("confirm"); profile = loadProfile() || profile; if (!profile.heroes[KNIGHTS[profile.knight].id]) profile = defaultProfile(); saveProfile(); startRush(); lastT = performance.now(); });
    if (EL.hordeBtn) EL.hordeBtn.addEventListener("click", function () { initAudio(); if (A) A.sfx("confirm"); profile = loadProfile() || profile; if (!profile.heroes[KNIGHTS[profile.knight].id]) profile = defaultProfile(); saveProfile(); startHorde(); lastT = performance.now(); });
    if (allyBtn) allyBtn.addEventListener("click", function () { initAudio(); setAlly(!allyOn); if (A) A.sfx("click"); });
    window.addEventListener("keydown", onKeyDown); window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearInput);
    window.addEventListener("pointerdown", function () { initAudio(); if (S.screen === "playing") { if (S.intro > 0) skipIntro(); else if (S.bossCardT > 0) endBossCard(); } }, true);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", function () { if (document.hidden && S.screen === "playing") pauseGame(); lastT = performance.now(); });
    window.addEventListener("storage", function (e) { if (e.key === "ug.mute" && A) { A.setMuted(e.newValue === "true", false); refreshMute(); renderOptions(); } });
    window.addEventListener("message", function (e) { if (e.data && typeof e.data.arcadeMute === "boolean" && A) { A.setMuted(e.data.arcadeMute, false); refreshMute(); } });
    canvas.addEventListener("mousedown", function (e) { if (S.screen !== "playing") return; initAudio(); if (S.intro > 0) { skipIntro(); return; } if (S.bossCardT > 0) { endBossCard(); return; } if (e.button === 0) doLight(); else if (e.button === 2) doHeavy(); });
    canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    if (EL.startBtn) EL.startBtn.addEventListener("click", function () { initAudio(); if (A) A.sfx("click"); openCutscene("intro", function () { openSelect(true); }); });
    if (EL.continueBtn) EL.continueBtn.addEventListener("click", function () { initAudio(); profile = loadProfile(); if (!profile) { refreshTitle(); return; } S.selKnight = profile.knight; openMap(); });
    if (EL.arenaBtn) EL.arenaBtn.addEventListener("click", function () { initAudio(); if (A) A.sfx("confirm"); profile = loadProfile() || profile; if (!profile.heroes[KNIGHTS[profile.knight].id]) profile = defaultProfile(); saveProfile(); startArena(); lastT = performance.now(); });
    if (EL.optBtn) EL.optBtn.addEventListener("click", function () { initAudio(); openOptions("title"); });
    if (EL.diffToggle) EL.diffToggle.addEventListener("click", function () { initAudio(); profile.insane = !profile.insane; saveProfile(); syncDiffToggle(); renderOptions(); if (A) A.sfx("click"); });
    if (EL.howBtn) EL.howBtn.addEventListener("click", function () { initAudio(); openHow(false); });
    if (EL.howClose) EL.howClose.addEventListener("click", function () { if (A) A.sfx("click"); closeHow(); });
    if (EL.selectBack) EL.selectBack.addEventListener("click", function () { if (A) A.sfx("click"); if (S.selectKeep) { showScreen("map"); renderMap(); music("map"); } else { showScreen("title"); refreshTitle(); music("title"); } });
    if (EL.confirmKnight) EL.confirmKnight.addEventListener("click", function () { confirmKnight(); });
    if (EL.knightCards) EL.knightCards.addEventListener("click", function (e) {
      var t = e.target; while (t && t !== EL.knightCards && !(t.classList && t.classList.contains("kcard"))) t = t.parentNode;
      if (!t || t === EL.knightCards) return; initAudio(); S.selKnight = clamp(parseInt(t.getAttribute("data-knight"), 10) || 0, 0, KNIGHTS.length - 1); markSelect(); if (A) A.sfx("click");
    });
    if (EL.mapBackBtn) EL.mapBackBtn.addEventListener("click", function () { if (A) A.sfx("click"); quitToTitle(); });
    if (EL.mapNodes) EL.mapNodes.addEventListener("click", function (e) {
      var t = e.target; while (t && t !== EL.mapNodes && !(t.classList && t.classList.contains("map-node"))) t = t.parentNode;
      if (!t || t === EL.mapNodes || t.disabled) return; initAudio();
      if (t.getAttribute("data-shop") != null) { S.shopTab = "weapons"; openShop("map"); return; }
      if (t.getAttribute("data-arena") != null) { if (A) A.sfx("confirm"); startArena(); lastT = performance.now(); return; }
      if (t.getAttribute("data-rush") != null) { if (A) A.sfx("confirm"); startRush(); lastT = performance.now(); return; }
      if (t.getAttribute("data-horde") != null) { if (A) A.sfx("confirm"); startHorde(); lastT = performance.now(); return; }
      selectMapStage(parseInt(t.getAttribute("data-stage"), 10) || 0);
    });
    if (EL.upgradeList) EL.upgradeList.addEventListener("click", function (e) {
      var t = e.target; while (t && t !== EL.upgradeList && !(t.getAttribute && t.getAttribute("data-buy"))) t = t.parentNode;
      if (!t || t === EL.upgradeList) return; initAudio(); buyUpgrade(t.getAttribute("data-buy"));
    });
    if (EL.toBattleBtn) EL.toBattleBtn.addEventListener("click", function () { if (EL.toBattleBtn.disabled) return; initAudio(); if (A) A.sfx("confirm"); startStage(S.mapSel); });
    if (EL.campKnight) EL.campKnight.addEventListener("click", function () { initAudio(); if (A) A.sfx("click"); openSelect(false); });
    if (EL.heroBtn) EL.heroBtn.addEventListener("click", function () { initAudio(); openHero("map"); });
    if (EL.shopBtn) EL.shopBtn.addEventListener("click", function () { initAudio(); S.shopTab = "weapons"; openShop("map"); });
    if (EL.heroClose) EL.heroClose.addEventListener("click", closeHero);
    if (EL.heroTabs) EL.heroTabs.addEventListener("click", function (e) {
      var t = e.target; while (t && t !== EL.heroTabs && !(t.getAttribute && t.getAttribute("data-hk") != null)) t = t.parentNode;
      if (!t || t === EL.heroTabs) return; S.heroSel = clamp(parseInt(t.getAttribute("data-hk"), 10) || 0, 0, KNIGHTS.length - 1); if (A) A.sfx("click"); renderHero();
    });
    if (EL.heroStats) EL.heroStats.addEventListener("click", function (e) {
      var t = e.target; while (t && t !== EL.heroStats && !(t.getAttribute && t.getAttribute("data-stat"))) t = t.parentNode;
      if (!t || t === EL.heroStats) return; initAudio(); spendStat(t.getAttribute("data-stat"));
    });
    if (EL.shopClose) EL.shopClose.addEventListener("click", closeShop);
    if (EL.shopTabs) EL.shopTabs.addEventListener("click", function (e) {
      var t = e.target; while (t && t !== EL.shopTabs && !(t.getAttribute && t.getAttribute("data-tab"))) t = t.parentNode;
      if (!t || t === EL.shopTabs) return; initAudio(); S.shopTab = t.getAttribute("data-tab"); if (A) A.sfx("click"); renderShop();
    });
    if (EL.shopList) EL.shopList.addEventListener("click", function (e) {
      var t = e.target; while (t && t !== EL.shopList && !(t.getAttribute && t.getAttribute("data-shop-kind"))) t = t.parentNode;
      if (!t || t === EL.shopList || t.disabled) return; initAudio(); shopAction(t.getAttribute("data-shop-kind"), t.getAttribute("data-shop-id") || "", t.getAttribute("data-shop-act"));
    });
    if (EL.optShake) EL.optShake.addEventListener("click", function () { profile.options.shake = !profile.options.shake; saveProfile(); renderOptions(); if (A) A.sfx("click"); });
    if (EL.optInsane) EL.optInsane.addEventListener("click", function () { profile.insane = !profile.insane; saveProfile(); renderOptions(); syncDiffToggle(); if (A) A.sfx("click"); });
    if (EL.optSound) EL.optSound.addEventListener("click", function () { initAudio(); toggleMute(); renderOptions(); });
    if (EL.optClose) EL.optClose.addEventListener("click", closeOptions);
    if (EL.cutNext) EL.cutNext.addEventListener("click", cutAdvance);
    if (EL.cutSkip) EL.cutSkip.addEventListener("click", cutSkip);
    if (EL.cutCanvas) EL.cutCanvas.addEventListener("click", function () { if (S.screen === "cutscene") cutAdvance(); });
    if (EL.storyNext) EL.storyNext.addEventListener("click", closeStoryCard);
    if (EL.resumeBtn) EL.resumeBtn.addEventListener("click", function () { if (A) A.sfx("click"); resumeGame(); });
    if (EL.pauseHowBtn) EL.pauseHowBtn.addEventListener("click", function () { if (A) A.sfx("click"); openHow(true); });
    if (EL.restartBtn) EL.restartBtn.addEventListener("click", function () { if (A) A.sfx("click"); restartStage(); });
    if (EL.quitBtn) EL.quitBtn.addEventListener("click", function () { if (A) A.sfx("click"); quitToTitle(); });
    if (EL.resNextBtn) EL.resNextBtn.addEventListener("click", function () { if (A) A.sfx("confirm"); resultsNext(); });
    if (EL.resReplayBtn) EL.resReplayBtn.addEventListener("click", function () { if (A) A.sfx("click"); if (S.results && S.results.arena) { startArena(); lastT = performance.now(); } else if (S.results && S.results.rush) { startRush(); lastT = performance.now(); } else if (S.results && S.results.horde) { startHorde(); lastT = performance.now(); } else restartStage(); });
    if (EL.resLevelBtn) EL.resLevelBtn.addEventListener("click", function () { initAudio(); openHero("results"); });
    if (EL.retryBtn) EL.retryBtn.addEventListener("click", function () { if (A) A.sfx("click"); restartStage(); });
    if (EL.goQuitBtn) EL.goQuitBtn.addEventListener("click", function () { if (A) A.sfx("click"); quitToTitle(); });
    if (EL.vicCampBtn) EL.vicCampBtn.addEventListener("click", function () { if (A) A.sfx("click"); openMap(); });
    if (EL.vicTitleBtn) EL.vicTitleBtn.addEventListener("click", function () { if (A) A.sfx("click"); quitToTitle(); });
    if (EL.muteBtn) EL.muteBtn.addEventListener("click", function () { initAudio(); toggleMute(); renderOptions(); });
    bindStick();
    bindTouchBtn(EL.tLight, doLight); bindTouchBtn(EL.tHeavy, doHeavy); bindTouchBtn(EL.tMagic, doMagic); bindTouchBtn(EL.tBurst, doBurst); bindTouchBtn(EL.tUlt, doUlt); bindTouchBtn(EL.tDodge, doDodge); bindTouchBtn(EL.tJump, doJump);
    var tb = EL.tBlock;
    if (tb) {
      tb.addEventListener("pointerdown", function (e) { e.preventDefault(); initAudio(); tb.classList.add("down"); blockHeld = true; if (S.screen === "playing") doBlock(true); });
      var tbUp = function () { tb.classList.remove("down"); if (blockHeld) { blockHeld = false; if (S.screen === "playing") doBlock(false); } };
      tb.addEventListener("pointerup", tbUp); tb.addEventListener("pointercancel", tbUp); tb.addEventListener("pointerleave", tbUp);
    }
  }
  /* ------------------------------------------------------------ debug + boot */
  function exposeDebug() {
    window.__crownbreakers = {
      get ready() { return S.ready; },
      get screen() { return S.screen; },
      get mode() { return S.screen === "pause" ? "paused" : S.screen; },
      get state() {
        var h = P ? heroRec(P.heroId) : null;
        return { screen: S.screen, stage: S.stageIdx, zone: S.zone, zonePhase: S.zonePhase, knight: profile.knight, heroId: P ? P.heroId : KNIGHTS[profile.knight].id, element: P ? P.element : null, gold: profile.gold, runGold: S.runGold,
          score: S.score, combo: S.combo, maxCombo: S.maxCombo, kos: S.kos, enemies: aliveAdds(), hazards: hazards.length, projectiles: projectiles.length, popups: popups.map(function (pp) { return pp.text; }),
          enemyList: enemies.filter(function (e) { return !e.dead; }).map(function (e) { return { type: e.type, x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp, state: e.state, slowT: e.slowT || 0, burnT: e.burnT || 0, poisonT: e.poisonT || 0, stunT: e.stunT || 0 }; }),
          boss: boss ? { hp: boss.hp, maxHp: boss.maxHp, dead: boss.dead, phase: boss.phase, kind: boss.bossKind, x: boss.x, y: boss.y, actKind: boss.actKind, actSpec: boss.actSpec || null } : null,
          chest: (function () { for (var ci = 0; ci < props.length; ci++) if (props[ci].type === "chest" && !props[ci].dead) return { x: Math.round(props[ci].x), y: Math.round(props[ci].y), hp: props[ci].hp }; return null; })(), trove: (S.troveFound || []).slice(), gateT: Math.round((S.gateT || 0) * 100) / 100,
          shots: projectiles.map(function (p) { return { owner: p.owner, type: p.type || "", x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx || 0), vy: Math.round(p.vy || 0), dmg: p.dmg || 0, deflected: !!p.deflected, hit: !!(p.hitList && p.hitList.length) }; }),
          player: P ? { x: P.x, y: P.y, z: P.z, hp: P.hp, maxHp: P.maxHp, mana: P.mana, maxMana: P.maxMana, state: P.state, facing: P.facing, dead: P.dead, level: P.level, xp: P.xp, xpNeed: P.xpNeed, points: P.points, dmg: P.dmg, speed: P.speed, crit: P.crit, blockPct: P.blockPct, wtype: P.wtype, shieldId: P.shieldId, petId: P.petId, magicKind: P.magicKind, revives: P.revives, allyReviveUsed: P.allyReviveUsed } : null,
          allyOn: allyOn, ally: BOT ? { x: BOT.x, y: BOT.y, state: BOT.state, knight: BOT.id, facing: BOT.facing, combo: BOT.combo } : null,
          intro: S.intro > 0, introOut: S.introOut > 0, bossCard: S.bossCardT > 0, comboRank: S.comboRankIdx, arena: S.arena, arenaWave: S.arenaWave, reviveT: S.reviveT, reviveNeedAlly: S.reviveNeedAlly, ult: S.ult ? S.ult.t : null,
          rush: !!S.rush, rushIdx: S.rushIdx || 0, rushDefeated: S.rushDefeated || 0, rushBest: profile.rushBest || 0, horde: !!S.horde, hordeWave: S.hordeWave || 0, hordeBest: profile.hordeBest || 0, coop: !!(profile.p2 && profile.p2.on), p2Knight: profile.p2 ? profile.p2.knight : 1, spellblade: P ? (P.spellbladeKind || "") : "",
          p2: P2 ? { x: P2.x, y: P2.y, z: P2.z, hp: P2.hp, maxHp: P2.maxHp, mana: P2.mana, state: P2.state, facing: P2.facing, dead: P2.dead, knight: P2.id, reviveT: P2.reviveT, reviveNeedAlly: P2.reviveNeedAlly, invuln: P2.invuln, dmg: P2.dmg } : null, p2HudVisible: !!(EL.hudP2 && !EL.hudP2.classList.contains("hidden")),
          camX: S.camX, unlocked: profile.unlockedStage, cleared: profile.cleared.slice(), princesses: profile.princesses.slice(), completed: !!profile.completed, insane: !!profile.insane,
          upgrades: { damage: profile.upgrades.damage, vitality: profile.upgrades.vitality, focus: profile.upgrades.focus, fortune: profile.upgrades.fortune },
          heroes: JSON.parse(JSON.stringify(profile.heroes)), ownedWeapons: profile.ownedWeapons.slice(), ownedShields: profile.ownedShields.slice(), ownedPets: profile.ownedPets.slice(), inventory: { feather: profile.inventory.feather || 0 },
          heroLevel: h ? h.lvl : null, arenaBest: profile.arenaBest || 0, unlocks: Object.keys(profile.heroes),
          results: S.results ? { arena: !!S.results.arena, rush: !!S.results.rush, horde: !!S.results.horde, rank: S.results.rank, time: S.results.time, kos: S.results.kos, combo: S.results.combo, gold: S.results.gold, score: S.results.score, xp: S.results.xp, wave: S.results.wave || 0, unlocked: S.results.unlocked || [], rescued: S.results.rescued ? S.results.rescued.id : null, levelUps: S.results.levelUps || 0, trove: S.results.trove || [] } : null };
      },
      startAdventure: function (knightIdx) { initAudio(); profile = defaultProfile(); S.selKnight = clamp(parseInt(knightIdx, 10) || 0, 0, KNIGHTS.length - 1); S.selectKeep = false; confirmKnight(); return S.screen; },
      startCutscene: function (kind, openSelectAfter) { openCutscene(kind || "intro", function () { if (openSelectAfter !== false) openSelect(true); }); return S.screen; },
      cutAdvance: function () { if (S.screen === "cutscene") { cutAdvance(); return true; } return false; },
      cutSkip: function () { if (S.screen === "cutscene") { cutSkip(); return true; } return false; },
      closeStory: function () { if (S.screen === "storyCard") { closeStoryCard(); return true; } return false; },
      openSelect: function (reset) { openSelect(reset !== false); return S.screen; },
      startStage: function (n, z) { S.debugUnlock = true; startStage(n, z || 0, { skipIntro: true }); S.debugUnlock = false; lastT = performance.now(); return S.screen; },
      startStageWithIntro: function (n, z) { S.debugUnlock = true; startStage(n, z || 0); S.debugUnlock = false; lastT = performance.now(); return S.screen; },
      skipIntro: function () { if (S.intro > 0) { skipIntro(); return true; } if (S.bossCardT > 0) { endBossCard(); return true; } return false; },
      startArena: function () { startArena(); lastT = performance.now(); return S.screen; },
      endArena: function () { if (S.arena) { arenaEnd(); return S.screen; } return false; },
      startHorde: function () { startHorde(); lastT = performance.now(); return S.screen; },
      endHorde: function () { if (S.horde) { hordeEnd(); return S.screen; } return false; },
      jumpToZone: function (z) {
        if (S.screen !== "playing") return false;
        enemies.length = 0; props.length = 0; pickups.length = 0; projectiles.length = 0; hazards.length = 0; particles.length = 0; popups.length = 0; slashes.length = 0; boss = null;
        toggle(EL.bossBar, false); S.stageCleared = false; S.finishT = 0; S.slowmo = 1; S.slowmoT = 0; S.deadT = 0; S.intro = 0; S.bossCardT = 0; S.introOut = 0; S.bossCardOut = 0;
        document.body.classList.remove("intro"); if (EL.intro) { EL.intro.classList.remove("show", "out"); EL.intro.classList.add("hidden"); } if (EL.bossCard) { EL.bossCard.classList.remove("show", "out"); EL.bossCard.classList.add("hidden"); }
        enterZone(clamp(parseInt(z, 10) || 0, 0, 3), false, { noCard: true }); return true;
      },
      spawnEnemy: function (type, x, y) {
        if (S.screen !== "playing" || !P) return false;
        if (S.zonePhase === "cleared") { S.zonePhase = "fighting"; toggle(EL.goPrompt, false); }
        var e = spawnEnemy(type, x == null ? P.x + P.facing * 95 : x, y == null ? P.y : y, true); e.state = "chase"; e.stateT = 0; return true;
      },
      damageAll: function (n) { if (S.screen !== "playing") return false; var amt = n || 9999; eachTarget(function (e) { damageEnemy(e, Math.min(amt, e.hp), { kind: "heavy", dir: P.facing, launch: true }); }); return true; },
      killBoss: function () { if (!boss || boss.dead) return false; damageEnemy(boss, boss.hp, { kind: "heavy", dir: P.facing }); if (!boss.dead) bossDown(boss); return true; },
      addGold: function (n) { profile.gold = Math.max(0, (profile.gold || 0) + (parseInt(n, 10) || 0)); saveProfile(); if (S.screen === "map") renderMap(); if (S.screen === "shop") renderShop(); return profile.gold; },
      unlockAll: function () { for (var i = 0; i < KNIGHTS.length; i++) if (!profile.heroes[KNIGHTS[i].id]) profile.heroes[KNIGHTS[i].id] = starterHero(); saveProfile(); refreshTitle(); return unlockedKnightList().length; },
      addXp: function (n) { var before = P ? P.level : 0; gainXP(n == null ? 100 : n, true); var ups = (P ? P.level : 0) - before; if (S.screen === "results" && S.results) fillResults(S.results); return { level: P ? P.level : 0, points: P ? P.points : 0, ups: ups }; },
      addPoint: function (kIdx) { var idx = clamp(kIdx == null ? KNIGHTS.indexOf(P ? P.k : KNIGHTS[profile.knight]) : kIdx, 0, KNIGHTS.length - 1); heroRec(KNIGHTS[idx].id).points = (heroRec(KNIGHTS[idx].id).points || 0) + 1; saveProfile(); if (S.screen === "hero") renderHero(); return heroRec(KNIGHTS[idx].id).points; },
      addStat: function (stat) { var idx = KNIGHTS.indexOf(P ? P.k : KNIGHTS[profile.knight]); heroRec(KNIGHTS[idx].id).points = (heroRec(KNIGHTS[idx].id).points || 0) + 1; S.heroSel = idx; return spendStat(stat, idx); },
      giveGold: function (n) { return window.__crownbreakers.addGold(n); },
      buy: function (kind, id) { return shopAction(kind, id, "buy"); },
      equip: function (kind, id) { return shopAction(kind, id, "equip"); },
      openShop: function (tab) { if (tab) S.shopTab = tab; openShop("map"); return S.screen; },
      closeShop: function () { if (S.screen === "shop") { closeShop(); return true; } return false; },
      openHero: function (ret) { openHero(ret || (S.screen === "results" ? "results" : "map")); return S.screen; },
      closeHero: function () { if (S.screen === "hero") { closeHero(); return true; } return false; },
      openOptions: function (ret) { openOptions(ret || "title"); return S.screen; },
      closeOptions: function () { if (S.screen === "options") { closeOptions(); return true; } return false; },
      cast: function (kind) { if (S.screen !== "playing" || !P) return false; if ((kind || "bolt") === "jump" && P.z <= 4) { P.state = "idle"; P.stateT = 0; P.z = 90; P.vz = 120; P.state = "jump"; } return castSpell(kind || "bolt"); },
      block: function (on) { doBlock(on !== false); return P ? P.state : null; },
      grab: function () { return doInteract(); },
      jump: function () { return doJump(); },
      setMana: function (n) { if (P) P.mana = clamp(n, 0, P.maxMana); return P ? P.mana : 0; },
      setEnemyState: function (i, state) { var e = enemies[i]; if (!e || e.dead) return false; e.state = state; e.stateT = 0; if (state === "stunned") e.stunT = 3; if (state === "down") { e.downT = 4; e.launched = false; } if (state === "chase") e.cd = 0; return true; },
      setInsane: function (on) { profile.insane = !!on; saveProfile(); syncDiffToggle(); renderOptions(); return profile.insane; },
      setScreen: function (name) { showScreen(name); return S.screen; },
      forceResult: function (arena, wave) { S.arena = !!arena; S.arenaWave = wave || 0; arenaEnd(); return S.screen; },
      selectKnight: function (i) { S.selKnight = clamp(parseInt(i, 10) || 0, 0, KNIGHTS.length - 1); markSelect(); return S.selKnight; },
      setHero: function (i) { var idx = clamp(parseInt(i, 10) || 0, 0, KNIGHTS.length - 1); if (!profile.heroes[KNIGHTS[idx].id]) profile.heroes[KNIGHTS[idx].id] = starterHero(); profile.knight = idx; saveProfile(); if (S.screen === "map") renderMap(); return idx; },
      clearStage: function () {
        if (S.screen !== "playing") return false;
        for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (!e.dead) { e.dead = true; e.hp = 0; e.state = "dead"; e.stateT = 0; e.deadT = 0.5; } }
        if (boss && !boss.dead) { boss.dead = true; boss.hp = 0; boss.state = "dead"; }
        S.slowmo = 1; S.slowmoT = 0; S.finishT = 0; S.deadT = 0; stageClear(); return S.screen;
      },
      openMap: function () { openMap(); return S.screen; }, showVictory: function () { showVictory(); return S.screen; },
      startRush: function () { startRush(); lastT = performance.now(); return S.screen; },
      p2Cycle: function () { return p2Cycle(); }, setCoop: function (on, k) { profile.p2 = profile.p2 || { on: false, knight: 1 }; profile.p2.on = !!on; if (k != null) profile.p2.knight = clamp(parseInt(k, 10) || 0, 0, KNIGHTS.length - 1); saveProfile(); syncP2UI(); if (S.screen === "map") renderMap(); return JSON.parse(JSON.stringify(profile.p2)); },
      setPos: function (who, x, y) { var a = who === 2 ? P2 : P; if (!a) return false; a.x = x; a.y = y == null ? a.y : y; a.vx = 0; a.vz = 0; a.z = 0; return true; },
      damageP2: function (n) { if (!P2 || S.screen !== "playing") return false; P2.invuln = 0; return hurtPlayer(parseInt(n, 10) || 10, 1, false, null, P2); },
      setLevel: function (n) { var lv = clamp(parseInt(n, 10) || 1, 1, MAX_LEVEL); for (var i = 0; i < KNIGHTS.length; i++) { var h = profile.heroes[KNIGHTS[i].id]; if (!h) continue; h.lvl = lv; h.xp = 0; h.str = 18; h.mag = 18; h.def = 18; h.agi = 12; h.points = 0; } saveProfile(); if (P) applyStatsToPlayer(); if (P2) withActor(P2, applyStatsToPlayer); return lv; },
      buyUpgrade: function (id) { return buyUpgrade(id); }, setGod: function (on) { S.god = !!on; return S.god; },
      hurt: function (n, dir) { if (!P || S.screen !== "playing") return false; P.invuln = 0; return hurtPlayer(parseInt(n, 10) || 10, dir || 1, false); },
      setAlly: function (on) { setAlly(on); return allyOn; },
      confirmKnight: function () { confirmKnight(); return S.screen; }
    };
  }
  function boot() {
    detectTouch(); resize(); syncDiffToggle(); refreshMute(); refreshTitle(); buildSelect(); showScreen("title");
    if (A) A.setMusic("title");
    bindEvents();
    try { Art.build(); } catch (e) {}
    render();
    lastT = performance.now(); requestAnimationFrame(frame);
    S.ready = true; exposeDebug();
  }
  boot();
})();
