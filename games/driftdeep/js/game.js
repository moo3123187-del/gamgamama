/* Driftdeep — game loop, input, HUD, saving, interactions and Duskjaw AI. */
(function () {
  "use strict";
  var DW = window.DDWorld, T = window.THREE, A = window.DDAudio, X = window.DDExp;
  var QS = new URLSearchParams(location.search);
  var TAU = Math.PI * 2, PI = Math.PI;
  var SAVE_KEY = "arcade.driftdeep.v1", BEST_KEY = "arcade.driftdeep.best", SETTINGS_KEY = "arcade.driftdeep.settings";
  var SCAN_C = 2 * Math.PI * 25;
  var touchQ = QS.get("touch");
  var IS_TOUCH = touchQ === "1" ? true : touchQ === "0" ? false :
    !!((window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || (("ontouchstart" in window) && navigator.maxTouchPoints > 0));

  /* ------------------------------------------------------------ helpers */
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function damp(a, b, l, dt) { return a + (b - a) * (1 - Math.exp(-l * dt)); }
  function angDiff(a, b) { var d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; }
  function dampAngle(a, b, l, dt) { return a + angDiff(a, b) * (1 - Math.exp(-l * dt)); }
  function normDeg(d) { d = ((d + 180) % 360 + 360) % 360 - 180; return d; }
  function dist3(ax, ay, az, bx, by, bz) { var dx = ax - bx, dy = ay - by, dz = az - bz; return Math.sqrt(dx * dx + dy * dy + dz * dz); }
  /* Above-water helpers: the islands live in js/surface.js. */
  var EYE_LAND = (window.DDSurf && window.DDSurf.EYE_LAND) || 1.62;
  function surfOn() { return !!(window.DDSurf && window.DDSurf.groundY); }
  function groundH(x, z) { return surfOn() ? window.DDSurf.groundY(x, z) : DW.floorY(x, z); }
  function landH(x, z) { return surfOn() ? window.DDSurf.landY(x, z) : -999; }
  /* Open ocean: the diver floats with their eyes just above the waterline, so the sky and the islands are in view. */
  var SURF_Y = 0.26;
  function crushLimit() { return S.gear.suit3 ? 999 : S.gear.suit2 ? 128 : S.gear.suit ? 72 : 38; }
  function crushHint() {
    if (S.gear.suit3) return "Crush depth!";
    if (S.gear.suit2) return "Crush depth! The Aegis Warden Suit (Sunken City lab), or a Rig or Goliath, can take you deeper.";
    if (S.gear.suit) return "Crush depth! Craft the Abyssal Pressure Suit (blueprint from Tower Rock).";
    return "Crushing depth! Craft a Reinforced Dive Suit to dive below 38 m.";
  }
  function fmtTime(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); }
  function readLS(key, fb) { try { var r = localStorage.getItem(key); return r ? JSON.parse(r) : fb; } catch (e) { return fb; } }
  function writeLS(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function setTxt(el, s) { if (el && el.__t !== s) { el.__t = s; el.textContent = s; } }
  function setCls(el, cls, on) { if (!el) return; on = !!on; var k = "__c_" + cls; if (el[k] !== on) { el[k] = on; el.classList.toggle(cls, on); } }

  /* ------------------------------------------------------------ DOM */
  var D = {};
  ["game", "post", "vignette", "o2Vignette", "boostFx", "dmgFlash", "hud", "scanMini", "objSteps", "stepCells", "stepCellsN",
   "stepCraft", "stepCraftN", "stepInstall", "stepInstallN", "objectiveNow", "compass", "compassStrip", "compassPins", "threat",
   "threatTxt", "resRow", "resScrap", "resQuartz", "resKelp", "resBio", "logBtn", "muteHud", "pauseBtn", "hpFill", "hpTxt",
   "stFill", "stTxt", "o2Card", "o2State", "o2Txt", "o2Fill", "depthTxt", "airTxt", "lampState", "gearRow", "centerUI",
   "crosshair", "scanRing", "scanArc", "scanName", "scanHint", "scanLabel", "prompt", "promptTxt", "markers", "popupFeed",
   "toasts", "banner", "bannerKicker", "bannerTitle", "bannerSub", "hintBar", "touch", "stickZone", "stickBase", "stickKnob",
   "tRise", "tDive", "tLamp", "tBoost", "tStun", "tScan", "tUse", "tSlash", "fade", "fadeKicker", "fadeTitle", "fadeSub",
   "loader", "loadTxt", "title", "startBtn", "continueBtn", "howBtn", "bestLine", "muteTitle", "how", "howCloseX", "howClose",
   "pause", "resumeBtn", "pauseHowBtn", "quitBtn", "pauseMute", "sensRange", "sensVal", "invertChk", "qualitySel", "saveNote",
   "fab", "fabCloseX", "fabWallet", "fabGrid", "fabCellsLine", "log", "logCloseX", "logScanCount", "logScans", "logNotes", "logClose",
   "intro", "dossier", "dosName", "dosTrait", "dosNote",
   "victory", "vicTag", "vicTime", "vicScans", "vicGear", "vicCells", "vicBest", "againBtn", "titleBtn",
   "resCopper", "resLumen", "resSalt", "resCrystal", "huFill", "huTxt", "thFill", "thTxt", "chipFood", "chipFoodN",
   "chipWater", "chipWaterN", "chipMed", "chipMedN", "infectFx", "radioBox", "radioSpeaker", "radioTitle", "radioText",
   "radioNext", "objTitle", "buildPanel", "buildList", "buildHint", "vehCard", "vehName", "vehHull", "vehHullFill", "vehPower",
   "logTabs", "logStory", "logBp", "tBuild", "chipBeacon", "chipBeaconN", "habBadge", "tStasis", "vehFab",
   "habLocker", "habLockerGrid", "habLockerClose", "habLockerX", "habLockerName", "fabCloseBtn", "surfChip", "surfClock", "surfZone"].forEach(function (id) { D[id] = $(id); });
  D.lampTxt = D.lampState ? D.lampState.querySelector("span") : null;

  /* ------------------------------------------------------------ icons & static data */
  var ICONS = {
    scrap: '<svg viewBox="0 0 24 24"><path d="M12 2.8l7.4 4.3v8.6L12 21.2 4.6 15.7V7.1L12 2.8z"/><circle cx="12" cy="12" r="3.1"/></svg>',
    quartz: '<svg viewBox="0 0 24 24"><path d="M12 2.5l6.8 6.2-3 12.8h-7.6l-3-12.8L12 2.5z"/><path d="M5.2 8.7h13.6M12 2.5v19"/></svg>',
    kelp: '<svg viewBox="0 0 24 24"><path d="M12 21c0-6-5-7-4.5-13M12 21c0-5 4.5-6.2 4-11M12 21c0-3 .8-5.2 0-8"/><path d="M7.5 8C5 7 4.5 4.8 5.2 3.2 7.6 3.8 8.6 6 7.5 8zM16 10c2.4-.7 3.2-2.7 2.8-4.3-2.3.2-3.8 2.1-2.8 4.3z"/></svg>',
    bio: '<svg viewBox="0 0 24 24"><path d="M12 2.8c3.4 4.4 6 7.6 6 11a6 6 0 01-12 0c0-3.4 2.6-6.6 6-11z"/><path d="M9.2 14.2c.2 1.8 1.4 2.8 3 2.9"/></svg>',
    tank: '<svg viewBox="0 0 24 24"><rect x="7" y="5.5" width="10" height="14.5" rx="4.2"/><path d="M12 5.5V3h3M7.5 10.5h9M10 14h4"/></svg>',
    fins: '<svg viewBox="0 0 24 24"><path d="M6 20.5c0-8.5 3-13.5 8-17 0 7-1 12-5 17H6zM14.5 20.5c1-5.5 3-8.5 5-10.5-1 4.8-2 7.8-5 10.5z"/></svg>',
    seaglide: '<svg viewBox="0 0 24 24"><path d="M3 13c2-3 5-4 9-4h5c3 0 4 2 4 4s-2 4-5 4h-4c-4 0-7-1-9-4z"/><circle cx="17.5" cy="13" r="2"/><path d="M6 8l2 2M4 18l3-2"/></svg>',
    lance: '<svg viewBox="0 0 24 24"><path d="M13 2.5L6 13h5l-1 8.5L18 10h-5l0-7.5z"/></svg>',
    battery: '<svg viewBox="0 0 24 24"><rect x="5" y="7" width="14" height="12.5" rx="2.6"/><path d="M9 7V4.5h6V7M12 10l-2 4h3l-1.5 3.5"/></svg>',
    sunfin: '<svg viewBox="0 0 24 24"><path d="M3 12c3-4 8-5 13-2l4-3v10l-4-3c-5 3-10 2-13-2z"/><circle cx="8.5" cy="11" r=".8"/></svg>',
    ray: '<svg viewBox="0 0 24 24"><path d="M12 4l4 6 5 2-5 2-4 6-4-6-5-2 5-2 4-6zM12 18v3"/></svg>',
    jelly: '<svg viewBox="0 0 24 24"><path d="M5 11a7 7 0 0114 0c-2 1.5-4.5 1.5-7 0-2.5 1.5-5 1.5-7 0zM7 13c0 3-1 5-2 6M11 13c0 3 0 5 1 6M16 13c0 3 1 5 2 5"/></svg>',
    skitter: '<svg viewBox="0 0 24 24"><path d="M7 9a5 5 0 0110 0v4H7V9zM4 8l3 2M20 8l-3 2M4 14l3-1M20 14l-3-1M7 16l-3 3M17 16l3 3M9 16l-2 4M15 16l2 4"/><circle cx="10" cy="10" r=".7"/><circle cx="14" cy="10" r=".7"/></svg>',
    duskjaw: '<svg viewBox="0 0 24 24"><path d="M3 12c5-5 11-6 17-2l-2 2c-2 4-7 6-13 4 3-1 5-2 6-4-3 2-6 2-8 0z"/><path d="M16 10l2-4 1 5M16 14l2 4 1-5"/></svg>',
    copper: '<svg viewBox="0 0 24 24"><circle cx="9" cy="10" r="4.2"/><circle cx="15.5" cy="14" r="3.4"/><circle cx="7.5" cy="17" r="2.4"/><path d="M7 8.5a2 2 0 012-1.6"/></svg>',
    lumen: '<svg viewBox="0 0 24 24"><path d="M12 21V9M12 13c-3 0-5-2-5-4.5 3 0 5 1.6 5 4.5zM12 10c3 0 5-1.6 5-4-3 0-5 1.4-5 4z"/><circle cx="12" cy="6.4" r="3.2"/></svg>',
    salt: '<svg viewBox="0 0 24 24"><path d="M5 16l3.5-6 4 2 2.5-5 4 8-2.5 4h-8z"/><path d="M8.5 10l1.5 4M15 7l1.5 5"/></svg>',
    crystal: '<svg viewBox="0 0 24 24"><path d="M12 2.4L5 9l2.6 10.6h8.8L19 9l-7-6.6z"/><path d="M5 9h14M12 2.4V19.6M8 19.6L9.6 12M16 19.6L14.4 12"/></svg>',
    builder: '<svg viewBox="0 0 24 24"><path d="M4 19l6.5-6.5 2 2L6 21H4v-2zM13 5l6 6-2.4 2.4-6-6L13 5zM11 9l2-2 4 4-2 2-4-4z"/></svg>',
    suit: '<svg viewBox="0 0 24 24"><path d="M8 3l4 2 4-2 3 3-2 3v10H7V9L5 6l3-3z"/><path d="M9 12h6M9 16h6"/></svg>',
    rebreather: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.4"/><path d="M12 4v4.6M12 15.4V20M4 12h4.6M15.4 12H20"/></svg>',
    radio: '<svg viewBox="0 0 24 24"><rect x="3" y="9" width="18" height="11" rx="2.4"/><path d="M7 9l9-5M7 15h5M16.5 13.5v2.5"/><circle cx="16.6" cy="17" r=".8"/></svg>',
    skiff: '<svg viewBox="0 0 24 24"><path d="M2.5 13c2-3.4 6-5 10-5 4.4 0 7.6 2 9 5-1.8 2.4-5 3.6-9 3.6-4 0-7.8-1.2-10-3.6z"/><path d="M8 11.2c1.6-1.6 3.4-2.2 5.4-2" /><path d="M19 16l2.2 1.4M19 17.4l1.6 1.8"/></svg>',
    rig: '<svg viewBox="0 0 24 24"><rect x="8" y="4.5" width="8" height="7" rx="2.4"/><path d="M6.5 9l-2.5 2v5M17.5 9L20 11v5M10 11.5v5.5M14 11.5v5.5M8.5 20h3M12.5 20h3M4 13l3.5 1.5M20 13l-3.5 1.5"/></svg>',
    ration: '<svg viewBox="0 0 24 24"><rect x="5" y="6" width="14" height="13" rx="2.4"/><path d="M5 10.5h14M9.5 6V3.6M14.5 6V3.6M8.5 14.5h7"/></svg>',
    water: '<svg viewBox="0 0 24 24"><path d="M12 3c3.6 4.6 6 7.8 6 11.2A6 6 0 016 14.2C6 10.8 8.4 7.6 12 3z"/><path d="M9.2 14.6c.2 1.8 1.4 2.8 3 2.9"/></svg>',
    medkit: '<svg viewBox="0 0 24 24"><rect x="3.5" y="7" width="17" height="12.5" rx="2.6"/><path d="M9 7V4.8h6V7M12 10v6.5M8.8 13.2h6.4"/></svg>',
    panacea: '<svg viewBox="0 0 24 24"><path d="M9 3h6M10 3v6.5L5.4 18a2 2 0 001.8 3h9.6a2 2 0 001.8-3L14 9.5V3"/><path d="M7.6 15h8.8"/></svg>',
    rocketHull: '<svg viewBox="0 0 24 24"><path d="M12 2.5c3.4 2.2 5 5.6 5 10v5H7v-5c0-4.4 1.6-7.8 5-10z"/><circle cx="12" cy="10" r="1.7"/></svg>',
    rocketDrive: '<svg viewBox="0 0 24 24"><path d="M8 4h8v8l3 5-4-1-3 4-3-4-4 1 3-5V4z"/><path d="M9 8h6"/></svg>',
    rocketFuel: '<svg viewBox="0 0 24 24"><rect x="7" y="3" width="4.6" height="16" rx="2.3"/><rect x="12.6" y="5" width="4.6" height="14" rx="2.3"/><path d="M9.3 7h.2M14.9 9h.2M8 21l1.4-2M16 21l-1.4-2"/></svg>',
    rocketCore: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.2 5.6 5.6 2.2-5.6 2.2L12 18l-2.2-5.5L4.2 10.3l5.6-2.2L12 2.5z"/><path d="M12 18v3.5M9 19.5h6"/></svg>',
    stalker: '<svg viewBox="0 0 24 24"><path d="M3 13c4-4 9-5 14-2l4-2-1.5 4L21 17l-4-2c-5 3-10 2-14-2z"/><path d="M9 11l-3-3M14 10l3-3.5"/></svg>',
    leviathan: '<svg viewBox="0 0 24 24"><path d="M2 12c5-5 12-6 19-2l-2 2c-2 4-8 6-14 4 3-1 5-2 6-4-3 2-6 2-9 0z"/><path d="M15 8l2-4M17 16l3 3M12 7l-1-4"/></svg>',
    beacon: '<svg viewBox="0 0 24 24"><path d="M12 21V11M9 21h6"/><circle cx="12" cy="7.5" r="3.4"/><path d="M5.5 7.5a6.5 6.5 0 0113 0M3 7.5a9 9 0 0118 0"/></svg>',
    stasis: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/></svg>',
    thermals: '<svg viewBox="0 0 24 24"><path d="M13 2.5L6 13h5l-1 8.5L18 10h-5l0-7.5z"/><path d="M4.5 18c1.5 1.6 1.5 3 0 4.5M20.5 15c1 1.2 1 2.2 0 3.4"/></svg>',
    goliath: '<svg viewBox="0 0 24 24"><path d="M2.5 12.5c1.6-3.6 5-5.2 9.4-5.2 4 0 7.2 1.4 9.6 4.2l-1.2 3.4H5.5L2.5 12.5z"/><path d="M8 7.3V5.8h4.6v1.5M6 15.8l-1 2.6M18 15.8l1 2.6"/><circle cx="10.5" cy="11.2" r="1.6"/></svg>',
    nickel: '<svg viewBox="0 0 24 24"><path d="M4.5 17.5l4-5.5 4.5 2 3-4.5 3.5 5.5-2 4.5h-11z"/><circle cx="9" cy="14" r="1.2"/><circle cx="15.5" cy="14.5" r="1"/></svg>',
    sulfur: '<svg viewBox="0 0 24 24"><path d="M12 3.5l6.5 7-2.5 9h-8l-2.5-9L12 3.5z"/><path d="M8 12.5l8 0M12 3.5v16M9 16l6 0"/></svg>',
    ion: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="9.2" ry="4" transform="rotate(-28 12 12)"/><circle cx="19.2" cy="7.8" r="1.1"/></svg>',
    fiber: '<svg viewBox="0 0 24 24"><path d="M5 20c1-6 3-10 6-13M11 20c0-6 1-11 4-15M16 20c.4-5 1.6-8 3.6-10"/><path d="M5 20c3-1 6-1 9 0s5 1 8 0"/></svg>',
    tank2: '<svg viewBox="0 0 24 24"><rect x="3.6" y="6" width="7.2" height="14" rx="3.6"/><rect x="13.2" y="6" width="7.2" height="14" rx="3.6"/><path d="M7.2 6V3.6h1.6V6M15 6V3.6h1.6V6M4.5 11h14.6"/></svg>',
    seaglide2: '<svg viewBox="0 0 24 24"><path d="M2.5 12.5c2-3 5-4.2 9-4.2h4.2c3 0 5 1.6 5.4 4.2-.6 2.6-2.6 4-5.4 4H11c-4 0-6.6-1.2-8.5-4z"/><circle cx="15.5" cy="12.5" r="2"/><path d="M4 7.5l3 2M3 17.5l3.4-2M18.5 6.2l2.2-1.4M18.5 18.8l2.2 1.4"/></svg>',
    suit2: '<svg viewBox="0 0 24 24"><path d="M8 2.8l4 2.2 4-2.2 3.2 3-1.8 3.2v11H6.8V8.8L5 5.8 8 2.8z"/><path d="M9 10h6M9 13.2h6M9 16.4h6M12 2.8v6"/></svg>',
    suit3: '<svg viewBox="0 0 24 24"><path d="M12 2.2l7.2 2.8v6.2c0 4.6-3 7.6-7.2 10-4.2-2.4-7.2-5.4-7.2-10V5L12 2.2z"/><path d="M12 6.5l2.2 2.6-2.2 4.2-2.2-4.2L12 6.5zM8.5 15h7"/></svg>'
  };
  ICONS.med = ICONS.medkit;
  var RES_KEYS = X.RES_KEYS;
  var RES_LABEL = X.RES_LABEL;
  var RECIPES = X.RECIPES;
  var SPECIES = [
    { id: "sunfin", name: "Sunfin", zone: "Sunlit Shallows · kelp edge", trait: "Skittish schooler",
      note: "Sunfins turn together the moment a shadow crosses them. Hold still and the school sweeps around you like a ribbon of sparks." },
    { id: "ray", name: "Mantle Ray", zone: "Open blue · reef loop", trait: "Gentle glider",
      note: "Mantle rays ride the warm current on slow wingbeats. They loop the reef twice each tide and never rush." },
    { id: "jelly", name: "Lantern Jelly", zone: "Kelp Wilds · trench rim", trait: "Bioluminescent · stinging bell",
      note: "Lantern jellies pulse in a slow rhythm, lighting the stems around them. Their trailing threads carry a mild sting, so admire from a distance." },
    { id: "skitter", name: "Reef Skitter", zone: "Seabed · every zone", trait: "Scavenger",
      note: "Reef skitters pick through scraps beside vents and coral. One flick of a claw and they bolt sideways into the sand." },
    { id: "duskjaw", name: "Duskjaw", zone: "Wrecks · the trench", trait: "Ambush predator · 15 bite",
      note: "Duskjaws circle before they lunge. Break their line or meet them with steel. A complete dossier cuts their bite from 15 to 11." }
  ].concat(X.SPECIES_EXTRA);
  X.SPECIES = SPECIES;

  /* ------------------------------------------------------------ runtime state */
  var renderer, scene, camera, env, world, worldNodes, creatures, spot, viewRoot, viewKnife, viewLance, worldExp = null;
  var baseGroups = {}, vehGroups = { skiff: null, rig: null, goliath: null }, buildGhost = null, buildGhostType = "";
  var roomCam = null, habScene = null, nests = [], beaconMeshes = {}, beaconPins = {}, beaconMarkers = {}, scanPin = null, scanMarker = null;
  var VEH_KEYS = ["skiff", "rig", "goliath"];
  function vehicleMaxHull(kind) { return kind === "goliath" ? 520 : kind === "rig" ? 240 : 120; }
  var GEAR_KEYS = ["tank", "tank2", "fins", "seaglide", "seaglide2", "lance", "rebreather", "suit", "suit2", "suit3", "builder", "stasis", "thermals"];
  var ROCKET_KEYS = ["rocketHull", "rocketDrive", "rocketFuel", "rocketCore"];
  function emptyRes() {
    var r = {}; RES_KEYS.forEach(function (k) { r[k] = 0; }); return r;
  }
  function emptyGear() {
    var g = {}; GEAR_KEYS.forEach(function (k) { g[k] = false; }); return g;
  }
  function newVehicles() {
    return {
      skiff: { built: false, x: 0, y: 0, z: 0, yaw: 0, hull: 120, power: 100 },
      rig: { built: false, x: 0, y: 0, z: 0, yaw: 0, hull: 240, power: 100 },
      goliath: { built: false, x: 0, y: 0, z: 0, yaw: 0, hull: 520, power: 100 }
    };
  }
  function newItems() { return { food: 1, water: 1, med: 0, beacon: 0 }; }
  function newFlags() { return {}; }
  var S = {
    ready: false, mode: "loading", started: false, vt: 0, playTime: 0,
    resources: emptyRes(), gear: emptyGear(),
    story: 0, flags: {}, bp: {}, items: newItems(), hunger: 100, thirst: 100, infection: 0, infected: false,
    frags: {}, beacons: [], loose: {}, stasisCd: 0, hab: null, roarFlash: 0, seenNest: false, seenStalkerGrab: false, beaconSeq: 1,
    bases: [], vehicles: newVehicles(), riding: null, buildMode: false, buildSel: 0, gardenT: 0, rocketStage: 0,
    radioQueue: [], radioShow: null, radioT: 0, radioLog: [], seenRadio: {}, launching: false, launchT: 0, suitWarnT: 0, infectWarnT: 0, medCd: 0,
    cells: 0, cellTaken: { cargo: false, trench: false }, batteryCrafted: false, installed: false, rescuing: false, rescueT: 0,
    scans: {}, takenNodes: {}, best: null, settings: { sensitivity: 1, invert: false, quality: "high" },
    zone: "", zoneId: "", zoneCheck: 0, visited: {}, target: null, scan: { id: "", progress: 0, doneT: 0, doneSpecies: null },
    scanCand: null, scanTickT: 0, airSource: "", objDirty: true, gearDirty: true, autosaveT: 0, hintFadeT: 0,
    dead: false, deadT: 0, deadCause: "bitten", rescueShown: false, tipsShown: false, tipT: 0, tipsDone: 0,
    stamina: 100, boosting: false, wasBoosting: false, boostLockT: 0, boostRegenDelay: 0, warnT: 0, heartT: 0, bubbleT: 0,
    attackT: 0, attackCd: 0, attackDur: 0.28, stunCd: 0, hurtPulse: 0, flagDusk: false, howFrom: "title",
    fps: 60, fpsLow: 0, autoDropped: false, resolvedQuality: "high", softwareGL: false, autoLow: false, qualityChosen: false, renderScaleOverride: null, bannerTimer: null, toastN: 0, floatingT: 0,
    nowMs: 0, expectingUnlock: false, locked: false, stunFlash: 0, ventT: 0.3,
    intro: { active: false, t: 0, dur: 3.1 }, introBub: 0, viewScan: 0, dossierTimer: null,
    surfTaken: {}, isleSeen: {}, onLand: false, jumpHeld: false, sprinting: false, purifierT: 0, dockT: 0
  };
  var player = {
    x: DW.SPAWN.x, y: DW.SPAWN.y, z: DW.SPAWN.z, vx: 0, vy: 0, vz: 0, yaw: DW.SPAWN.yaw, pitch: DW.SPAWN.pitch,
    hp: 100, maxHp: 100, o2: 60, maxO2: 60, stamina: 100, lampOn: true, camBob: 0, trauma: 0, invuln: 0, hurtT: 0,
    moveAmt: 0, strafe: 0, fov: 68, onLand: false, airborne: false
  };
  var keys = {}, mouseScanHeld = false, dragMouse = null, dragTouch = null;
  var touchMove = { x: 0, y: 0, id: null };
  var touchAct = { rise: false, dive: false, boost: false, scan: false };
  var dusk = [], duskDefs = [];
  var compassTicks = [], compassPins = {}, markers = {}, markerCache = {}, isleMarkers = {};
  var _v = new T.Vector3(), _v2 = new T.Vector3(), _fwd = new T.Vector3(), _tmpM = new T.Matrix4();
  var KNIFE_BASE = { x: 0.355, y: -0.315, z: -0.5, rx: 0.06, ry: 0.24, rz: -0.14 };
  var LANCE_BASE = { x: 0.335, y: -0.31, z: -0.47, rx: 0.05, ry: 0.22, rz: -0.12 };

  /* ------------------------------------------------------------ settings, saves & title */
  function loadSettings() {
    var st = readLS(SETTINGS_KEY, {}) || {};
    S.settings.sensitivity = clamp(Number(st.sensitivity) || 1, 0.4, 2);
    S.settings.invert = !!st.invert;
    S.settings.quality = (st.quality === "low" || st.quality === "high" || st.quality === "auto") ? st.quality : "high";
    var fq = (QS.get("quality") || "").toLowerCase();
    if (fq === "low" || fq === "min" || fq === "minimal") S.settings.quality = "low";
    else if (fq === "high" || fq === "full") S.settings.quality = "high";
    applySettingsUI();
  }
  function applySettingsUI() {
    if (D.sensRange) D.sensRange.value = String(S.settings.sensitivity);
    if (D.sensVal) D.sensVal.textContent = Number(S.settings.sensitivity).toFixed(2);
    if (D.invertChk) D.invertChk.checked = !!S.settings.invert;
    if (D.qualitySel) D.qualitySel.value = S.settings.quality;
  }
  function saveSettings() { writeLS(SETTINGS_KEY, S.settings); }
  function resolveQuality(q) {
    if (S.autoLow && !S.qualityChosen) return "low";
    return q === "low" ? "low" : "high";
  }
  /* Low tier trims distant décor and secondary wildlife so weak GPUs keep a
     steady frame. Every species stays present, and the full reef returns on High. */
  function applyLowTrim(res) {
    var low = res === "low";
    if (world) {
      if (world.seagrass) world.seagrass.visible = !low;
    }
    if (worldNodes && worldNodes.batches) {
      for (var b in worldNodes.batches) worldNodes.batches[b].halo.visible = !low;
    }
    if (creatures) {
      var i, list;
      list = (creatures.sunfins && creatures.sunfins.list) || [];
      for (i = 0; i < list.length; i++) { list[i].mesh.visible = !low || i < 2; list[i].mesh.userData.cullOk = !low || i < 2; }
      list = (creatures.rays && creatures.rays.list) || [];
      for (i = 0; i < list.length; i++) { list[i].group.visible = !low || i < 1; list[i].group.userData.cullOk = !low || i < 1; }
      list = (creatures.jellies && creatures.jellies.list) || [];
      for (i = 0; i < list.length; i++) { list[i].group.visible = !low || i === 0 || i === 2; list[i].group.userData.cullOk = !low || i === 0 || i === 2; }
      list = (creatures.skitters && creatures.skitters.list) || [];
      for (i = 0; i < list.length; i++) { list[i].group.visible = !low || i === 0 || i === 2; list[i].group.userData.cullOk = !low || i === 0 || i === 2; }
    }
  }
  /* Hide whole objects that sit just short of the fog's far plane (they are
     already ~100% fog colour). This cuts vertex work without changing what
     the player can see. */
  function cullDistant() {
    if (!scene || !scene.fog || !camera) return;
    var cut = Math.max(20, scene.fog.far - 12), cut2 = cut * cut;
    var cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    camera.getWorldDirection(_fwd);
    function far(x, y, z) {
      var dx = x - cx, dy = y - cy, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > cut2) return true;
      return dx * _fwd.x + dy * _fwd.y + dz * _fwd.z < -0.12 * Math.sqrt(d2);
    }
    if (world) {
      if (world.cargo && world.cargo.group) { var cp = world.cargo.group.position; world.cargo.group.visible = !far(cp.x, cp.y, cp.z); }
      if (world.trench && world.trench.group) { var tp = world.trench.group.position; world.trench.group.visible = !far(tp.x, tp.y, tp.z); }
    }
    if (creatures) {
      var i, list;
      list = creatures.sunfins.list;
      for (i = 0; i < list.length; i++) { var s = list[i]; if (s.mesh.userData.cullOk === false) continue; s.mesh.visible = !far(s.pos.x, s.pos.y, s.pos.z); }
      list = creatures.rays.list;
      for (i = 0; i < list.length; i++) { var r = list[i]; if (r.group.userData.cullOk === false) continue; r.group.visible = !far(r.pos.x, r.pos.y, r.pos.z); }
      list = creatures.jellies.list;
      for (i = 0; i < list.length; i++) { var j = list[i]; if (j.group.userData.cullOk === false) continue; j.group.visible = !far(j.pos.x, j.pos.y, j.pos.z); }
      list = creatures.skitters.list;
      for (i = 0; i < list.length; i++) { var k = list[i]; if (k.group.userData.cullOk === false) continue; k.group.visible = !far(k.pos.x, k.pos.y, k.pos.z); }
      /* Duskjaws keep their group.visible flag for AI/HUD/tests; hide only their
         child meshes while they are lost in the fog or behind the camera. */
      for (i = 0; i < dusk.length; i++) {
        var d = dusk[i], m = d.model;
        if (!m || !m.group.visible) continue;
        var show = d.respawnT > 0 ? false : !far(d.pos.x, d.pos.y, d.pos.z);
        for (var ci = 0; ci < m.group.children.length; ci++) m.group.children[ci].visible = show;
      }
    }
  }
  function applyQuality(q, initial) {
    var res = resolveQuality(q);
    S.resolvedQuality = res;
    if (!renderer) return;
    var pr = S.renderScaleOverride != null ? S.renderScaleOverride : (res === "low" ? (S.softwareGL ? 0.36 : 0.72) : 1.5);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pr));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (env) { env.setRenderer(renderer); env.applyQuality(res); }
    applyLowTrim(res);
    renderer.shadowMap.needsUpdate = true;
  }
  function isSoftwareGL(r) {
    try {
      var gl = r.getContext();
      var ext = gl.getExtension("WEBGL_debug_renderer_info");
      var name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(name || ""));
    } catch (e) { return false; }
  }
  function onResize() {
    if (!renderer) return;
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    if (roomCam) { roomCam.aspect = window.innerWidth / Math.max(1, window.innerHeight); roomCam.updateProjectionMatrix(); }
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
  function scanCount() { var n = 0; for (var i = 0; i < SPECIES.length; i++) if (S.scans[SPECIES[i].id]) n++; return n; }
  function gearCount() { var n = 0; GEAR_KEYS.forEach(function (k) { if (S.gear[k]) n++; }); return n; }
  function cellCountFrom(obj) { return (obj && obj.cargo ? 1 : 0) + (obj && obj.trench ? 1 : 0); }
  function maxO2() { return S.gear.tank2 ? 300 : S.gear.tank ? 160 : 60; }
  function rocketCount() { var n = 0; ROCKET_KEYS.forEach(function (k) { if (S.flags[k]) n++; }); return n; }
  function boundLim() { return (DW.BOUND || 122) - 3; }
  function storyTitle() { var st = X.STAGES[clamp(S.story, 0, X.STAGES.length - 1)]; return st ? st.title : ""; }

  function loadBest() {
    var b = readLS(BEST_KEY, null);
    if (b && typeof b.time === "number" && b.time > 0 && isFinite(b.time)) return { time: b.time, scans: clamp(Number(b.scans) || 0, 0, SPECIES.length) };
    return null;
  }
  function recordBest() {
    var cand = { time: Math.round(S.playTime * 10) / 10, scans: scanCount(), date: Date.now() };
    if (!S.best || cand.time < S.best.time) { S.best = { time: cand.time, scans: cand.scans }; writeLS(BEST_KEY, cand); return true; }
    return false;
  }
  function refreshTitle() {
    var sv = loadGame();
    if (sv) {
      D.continueBtn.classList.remove("hidden");
      var stg = X.STAGES[clamp(sv.story, 0, X.STAGES.length - 1)];
      D.continueBtn.textContent = "Continue dive · " + fmtTime(sv.time) + " · " + (stg ? stg.title : "Dive 07");
    } else D.continueBtn.classList.add("hidden");
    if (S.best) D.bestLine.textContent = "Best escape " + fmtTime(S.best.time) + " · " + S.best.scans + "/" + SPECIES.length + " species logged";
    else D.bestLine.textContent = "No escape logged yet. The reef is waiting.";
  }

  function snapshotSave() {
    var taken = [];
    for (var id in S.takenNodes) if (S.takenNodes[id]) taken.push(id);
    /* keep the vehicle under the player in sync when saving mid-ride */
    if (S.riding && S.vehicles[S.riding]) { S.vehicles[S.riding].x = player.x; S.vehicles[S.riding].y = player.y; S.vehicles[S.riding].z = player.z; S.vehicles[S.riding].yaw = player.yaw; }
    return {
      v: 2, savedAt: Date.now(), time: Math.round(S.playTime * 10) / 10,
      story: S.story, flags: JSON.parse(JSON.stringify(S.flags)), bp: JSON.parse(JSON.stringify(S.bp)), items: JSON.parse(JSON.stringify(S.items)),
      hunger: S.hunger, thirst: S.thirst, infection: S.infection, infected: !!S.infected, rocketStage: S.rocketStage,
      radioLog: S.radioLog.slice(-24),
      player: { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch, hp: player.hp, o2: player.o2, stamina: S.stamina, lampOn: player.lampOn },
      resources: JSON.parse(JSON.stringify(S.resources)), gear: JSON.parse(JSON.stringify(S.gear)),
      scans: JSON.parse(JSON.stringify(S.scans)), cells: S.cells, cellTaken: { cargo: !!S.cellTaken.cargo, trench: !!S.cellTaken.trench },
      nodes: taken, batteryCrafted: !!S.batteryCrafted, installed: !!S.installed, visited: JSON.parse(JSON.stringify(S.visited)),
      bases: JSON.parse(JSON.stringify(S.bases)), vehicles: JSON.parse(JSON.stringify(S.vehicles)), riding: null,
      frags: JSON.parse(JSON.stringify(S.frags)), beacons: JSON.parse(JSON.stringify(S.beacons)),
      loose: Object.keys(S.loose).filter(function (k) { return S.loose[k] === "taken"; }),
      surfTaken: Object.keys(S.surfTaken).filter(function (k) { return S.surfTaken[k]; }),
      isleSeen: Object.keys(S.isleSeen).filter(function (k) { return S.isleSeen[k]; })
    };
  }
  function saveGame(silent) {
    if (!S.started || S.dead || S.rescuing || S.launching || S.victoryShown) return false;
    if (S.mode === "title" || S.mode === "loading" || S.mode === "victory") return false;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshotSave())); return true; } catch (e) { return false; }
  }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
  function loadGame() {
    var sv = readLS(SAVE_KEY, null);
    if (!sv || (sv.v !== 1 && sv.v !== 2) || !sv.player) return null;
    if (typeof sv.player.x !== "number" || typeof sv.player.z !== "number" || !isFinite(sv.player.x) || !isFinite(sv.player.z)) return null;
    var lim = boundLim();
    var clean = {
      time: Math.max(0, Number(sv.time) || 0), story: clamp(sv.v === 2 ? (Number(sv.story) || 0) : (sv.installed ? 2 : 0), 0, X.STAGES.length - 1),
      flags: {}, bp: {}, items: { food: 1, water: 1, med: 0 }, hunger: 100, thirst: 100, infection: 0, infected: false, rocketStage: 0,
      radioLog: [],
      player: {
        x: clamp(Number(sv.player.x) || 0, -lim, lim), y: clamp(Number(sv.player.y) || -4.2, -175, 26), z: clamp(Number(sv.player.z) || 18, -lim, lim),
        yaw: Number(sv.player.yaw) || 0, pitch: clamp(Number(sv.player.pitch) || 0, -1.25, 1.25),
        hp: clamp(Number(sv.player.hp) || 100, 1, 100), o2: Math.max(0, Number(sv.player.o2) || 0), stamina: clamp(Number(sv.player.stamina) || 100, 0, 100), lampOn: sv.player.lampOn !== false
      },
      resources: emptyRes(), gear: emptyGear(),
      scans: {}, cellTaken: { cargo: !!(sv.cellTaken && sv.cellTaken.cargo), trench: !!(sv.cellTaken && sv.cellTaken.trench) },
      nodes: Array.isArray(sv.nodes) ? sv.nodes.filter(function (x) { return typeof x === "string"; }) : [],
      batteryCrafted: !!sv.batteryCrafted, installed: !!sv.installed, visited: (sv.visited && typeof sv.visited === "object") ? sv.visited : {},
      frags: {}, beacons: [], loose: {}, bases: [], vehicles: newVehicles(), riding: null, surfTaken: [], isleSeen: []
    };
    if (sv.v === 2) {
      if (sv.flags && typeof sv.flags === "object") {
        var fkeys = Object.keys(sv.flags);
        for (var fi = 0; fi < fkeys.length && fi < 100; fi++) { var fk = fkeys[fi]; if (/^[a-z0-9_]+$/i.test(fk) && sv.flags[fk]) clean.flags[fk] = true; }
      }
      if (sv.bp && typeof sv.bp === "object") Object.keys(X.BLUEPRINTS).forEach(function (k) { if (sv.bp[k]) clean.bp[k] = true; });
      ["food", "water", "med", "beacon"].forEach(function (k) { clean.items[k] = clamp(Number(sv.items && sv.items[k]) || 0, 0, 99); });
      clean.hunger = clamp(Number(sv.hunger) || 0, 0, 100); clean.thirst = clamp(Number(sv.thirst) || 0, 0, 100);
      clean.hunger = sv.hunger == null ? 100 : clean.hunger; clean.thirst = sv.thirst == null ? 100 : clean.thirst;
      clean.infection = clamp(Number(sv.infection) || 0, 0, 100); clean.infected = !!sv.infected;
      clean.rocketStage = clamp(Number(sv.rocketStage) || 0, 0, 4);
      clean.radioLog = Array.isArray(sv.radioLog) ? sv.radioLog.filter(function (x) { return typeof x === "string" && X.RADIO[x]; }).slice(-24) : [];
      if (Array.isArray(sv.bases)) {
        sv.bases.forEach(function (b) {
          if (!b || typeof b.t !== "string" || !isFinite(b.x) || !isFinite(b.z)) return;
          var ok = false; for (var i = 0; i < X.BASE_TYPES.length; i++) if (X.BASE_TYPES[i].id === b.t) ok = true;
          if (!ok || clean.bases.length >= 60) return;
          var st = {};
          if (b.store && typeof b.store === "object") RES_KEYS.forEach(function (rk) { var qv = clamp(Math.floor(Number(b.store[rk]) || 0), 0, 999); if (qv > 0) st[rk] = qv; });
          clean.bases.push({ t: b.t, x: clamp(Number(b.x), -lim, lim), y: clamp(Number(b.y) || 0, -90, 0), z: clamp(Number(b.z), -lim, lim), rot: Number(b.rot) || 0, store: st, growT: clamp(Number(b.growT) || 0, 0, 25) });
        });
      }
      if (sv.vehicles && typeof sv.vehicles === "object") {
        VEH_KEYS.forEach(function (k) {
          var v = sv.vehicles[k]; if (!v || typeof v !== "object") return;
          var mh = vehicleMaxHull(k);
          clean.vehicles[k].built = !!v.built;
          clean.vehicles[k].hull = clamp(Number(v.hull) || mh, 0, mh);
          clean.vehicles[k].power = clamp(Number(v.power) || 100, 0, 100);
          clean.vehicles[k].x = clamp(Number(v.x) || 0, -lim, lim); clean.vehicles[k].z = clamp(Number(v.z) || 0, -lim, lim);
          clean.vehicles[k].y = clamp(Number(v.y) || -6, -86, -0.6); clean.vehicles[k].yaw = Number(v.yaw) || 0;
        });
      }
      if (sv.frags && typeof sv.frags === "object") X.FRAGMENTS.forEach(function (fr) { clean.frags[fr.id] = !!sv.frags[fr.id]; });
      if (Array.isArray(sv.beacons)) sv.beacons.slice(0, 8).forEach(function (b) {
        if (!b || !isFinite(b.x) || !isFinite(b.z)) return;
        clean.beacons.push({ id: "b" + (clean.beacons.length + 1), x: clamp(Number(b.x), -lim, lim), z: clamp(Number(b.z), -lim, lim) });
      });
      if (Array.isArray(sv.loose)) { var lset = {}; sv.loose.forEach(function (id) { lset[id] = true; }); X.LOOSE.forEach(function (lo) { if (lset[lo.id]) clean.loose[lo.id] = "taken"; }); }
    }
    RES_KEYS.forEach(function (k) { clean.resources[k] = clamp(Number(sv.resources && sv.resources[k]) || 0, 0, 99); });
    GEAR_KEYS.forEach(function (k) { clean.gear[k] = !!(sv.gear && sv.gear[k]); });
    SPECIES.forEach(function (sp) { clean.scans[sp.id] = !!(sv.scans && sv.scans[sp.id]); });
    /* Old saves stored shorter stage numbers: lift them to the right place in the longer story. */
    (function () {
      var fl = clean.flags, ms = 0;
      if (clean.installed) ms = Math.max(ms, 2);
      if (fl.radioBuilt) ms = Math.max(ms, 3);
      if (fl.camp_seabase1 && fl.camp_seabase2 && fl.camp_seabase3) ms = Math.max(ms, 4);
      if (fl.relay) ms = Math.max(ms, 5);
      if (fl.wreck) ms = Math.max(ms, 6);
      if (fl.survey) ms = Math.max(ms, 7);
      if (fl.vault) ms = Math.max(ms, 8);
      if (fl.lab) ms = Math.max(ms, 9);
      if (fl.lens) ms = Math.max(ms, 10);
      if (fl.core) ms = Math.max(ms, 11);
      if (fl.bloom && !fl.cured) ms = Math.max(ms, 11);
      if (fl.cured) ms = Math.max(ms, 12);
      if (fl.atlas) ms = Math.max(ms, 13);
      var savedStage = clamp(clean.story, 0, X.STAGES.length - 1);
      clean.story = savedStage > 6 ? savedStage : clamp(Math.max(savedStage, ms), 0, X.STAGES.length - 1);
    })();
    if (Array.isArray(sv.surfTaken)) clean.surfTaken = sv.surfTaken.filter(function (x) { return typeof x === "string"; }).slice(0, 80);
    if (Array.isArray(sv.isleSeen)) clean.isleSeen = sv.isleSeen.filter(function (x) { return x === "launch" || x === "signal" || x === "wreck" || x === "tower" || x === "gull" || x === "skerry"; }).slice(0, 6);
    return clean;
  }

  /* ------------------------------------------------------------ messages */
  function toast(text, kind) {
    if (!D.toasts) return;
    var el = document.createElement("div");
    el.className = "toastItem" + (kind ? " " + kind : "");
    el.textContent = text;
    D.toasts.appendChild(el);
    while (D.toasts.children.length > 4) D.toasts.removeChild(D.toasts.firstChild);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3400);
  }
  function popup(text, kind) {
    if (!D.popupFeed) return;
    var el = document.createElement("div");
    el.className = "popItem" + (kind ? " " + kind : "");
    el.textContent = text;
    D.popupFeed.appendChild(el);
    while (D.popupFeed.children.length > 4) D.popupFeed.removeChild(D.popupFeed.firstChild);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1450);
  }
  function showBanner(kicker, title, sub, kind, dur) {
    if (!D.banner) return;
    D.bannerKicker.textContent = kicker || "";
    D.bannerTitle.textContent = title || "";
    D.bannerSub.textContent = sub || "";
    D.banner.className = "banner " + (kind || "");
    void D.banner.offsetWidth;
    D.banner.classList.add("show");
    if (S.bannerTimer) clearTimeout(S.bannerTimer);
    S.bannerTimer = setTimeout(function () { D.banner.classList.remove("show"); S.bannerTimer = null; }, dur || 4200);
  }
  function hideBanner() {
    if (S.bannerTimer) { clearTimeout(S.bannerTimer); S.bannerTimer = null; }
    if (D.banner) D.banner.classList.remove("show");
  }

  /* ------------------------------------------------------------ objective & gear UI */
  function refreshObjective() {
    if (!D.objSteps) return;
    var st = S.story, steps = [], now = "", eyebrow = storyTitle();
    function row(label, val, mode) {
      steps.push('<li class="' + mode + '"><i class="step-dot"></i><span class="step-txt">' + label + '</span><b>' + val + '</b></li>');
    }
    var ST = X.STAGES[clamp(st, 0, X.STAGES.length - 1)];
    if (st === 0) {
      row("Recover Vantage power cells", S.cells + "/2", S.cells >= 2 ? "done" : "active");
      row("Craft Beacon Battery", S.batteryCrafted ? "Ready" : "—", S.batteryCrafted ? "done" : (S.cells >= 2 ? "active" : "semi"));
      row("Install at lifepod antenna", S.installed ? "Done" : (S.batteryCrafted ? "Go" : "—"), S.installed ? "done" : (S.batteryCrafted ? "active" : "semi"));
      if (S.installed) now = "Beacon burning. Hold your position and wait for an answer.";
      else if (S.batteryCrafted) now = "Install the Beacon Battery at the lifepod antenna console.";
      else if (S.cells >= 2) now = "Craft the Beacon Battery at the lifepod fabricator.";
      else if (S.cells === 1) now = "One Vantage power cell secured. The other lies in the trench wreck.";
      else now = "Find the two Vantage power cells: cargo wreck and trench wreck.";
    } else if (st === 1) {
      row("Kestrel inbound", "…", "active");
      now = "Hold your position. The survey ship Kestrel answers your beacon and is coming down.";
    } else if (st === 2) {
      row("Craft the Long-Range Radio", S.flags.radioBuilt ? "Ready" : "—", S.flags.radioBuilt ? "done" : "active");
      now = S.flags.radioBuilt ? "Listen to the emergency band." : "The beacon reached someone — and the sky fired back. Build the Long-Range Radio at the fabricator.";
    } else if (st === 3) {
      var ids = ["seabase1", "seabase2", "seabase3"], names = { seabase1: "Camp Alpha · Crimson Plateau", seabase2: "Camp Beta · Mushroom Groves", seabase3: "Camp Gamma · Grand Reef" };
      var nv = 0;
      ids.forEach(function (id) {
        var done = !!S.flags["camp_" + id]; if (done) nv++;
        row(names[id], done ? "Read" : "—", done ? "done" : "active");
      });
      now = nv === 0 ? "Three survivor camps are broadcasting. Their positions are marked on your compass." : (nv < 3 ? "Camps read: " + nv + "/3. Their positions stay on your compass." : "All three camps read. The jamming comes from a relay mast on Signal Isle, north-west. Swim up and climb it.");
    } else if (st === 4) {
      row("Climb Signal Isle (north-west)", S.flags.relay ? "Done" : "Go", S.flags.relay ? "done" : "active");
      row("Realign the relay mast", S.flags.relay ? "Done" : "—", S.flags.relay ? "done" : "semi");
      now = S.flags.relay ? "Listen to the relay channel." : "The jamming comes from a relay mast on Signal Isle, north-west of the lifepod. Swim out, climb the island and read the relay terminal.";
    } else if (st === 5) {
      row("Reach Wreck Beach (south-west)", S.flags.wreck ? "Done" : "Go", S.flags.wreck ? "done" : "active");
      row("Salvage the Vantage bow", S.flags.wreck ? "Done" : "—", S.flags.wreck ? "done" : "semi");
      now = S.flags.wreck ? "Climb Tower Rock next." : "Salvage the bow at Wreck Beach (south-west) for the Dart Seaglide plans and the flight recorder.";
    } else if (st === 6) {
      row("Climb Tower Rock (north-east)", S.flags.survey ? "Done" : "Go", S.flags.survey ? "done" : "active");
      row("Read the survey mast", S.flags.survey ? "Done" : "—", S.flags.survey ? "done" : "semi");
      now = S.flags.survey ? "Find the Precursor vault in the Lost River and bring a Reinforced Suit." : "Read the survey mast on Tower Rock (north-east) for the Abyssal Pressure Suit blueprint.";
    } else if (st === 7) {
      row("Craft a Reinforced Suit", S.gear.suit ? "Ready" : "—", S.gear.suit ? "done" : "semi");
      row("Enter the Precursor Vault", S.flags.vault ? "Done" : "—", S.flags.vault ? "done" : (S.gear.suit ? "active" : "semi"));
      now = S.flags.vault ? "Something is in your blood. Find the cure." : "A Precursor vault sits at the bottom of the Lost River. Below 38 m you need the Reinforced Suit.";
    } else if (st === 8) {
      row("Craft the Abyssal Pressure Suit", S.gear.suit2 ? "Ready" : "—", S.gear.suit2 ? "done" : "semi");
      row("Reach the Warden lab in Sunken City", S.flags.lab ? "Done" : "Go", S.flags.lab ? "done" : (S.gear.suit2 ? "active" : "semi"));
      now = S.flags.lab ? "The lab gave you the Aegis pattern." : "Dive to the Warden lab in Sunken City (far south-east, 150 m). The Abyssal Pressure Suit reaches 128 m.";
    } else if (st === 9) {
      row("Craft the Aegis Warden Suit", S.gear.suit3 ? "Ready" : "—", S.gear.suit3 ? "done" : "semi");
      row("Fetch the Warden Lens from Glass Reef", S.flags.lens ? "Done" : "Go", S.flags.lens ? "done" : "active");
      now = S.flags.lens ? "Take the lens to a fabricator when you have the core." : "Glass Reef hides a Warden observatory on a 100 m shelf, south-east. Bring the Aegis Warden Suit or a Rig.";
    } else if (st === 10) {
      row("Recover the Reactor Core in Whalefall Basin", S.flags.core ? "Done" : "Go", S.flags.core ? "done" : "active");
      now = S.flags.core ? "Ember Hollow holds the Bloom. Bring the lens and the core." : "Whalefall Basin holds a Warden reactor, far west and 69 m down. The Reinforced Suit reaches 72 m.";
    } else if (st === 11) {
      row("Collect the Bloom sample", S.flags.bloom ? "Done" : "Go", S.flags.bloom ? "done" : "active");
      row("Craft and take the Panacea", S.flags.cured ? "Cured" : "—", S.flags.cured ? "done" : (S.flags.bloom ? "active" : "semi"));
      now = S.flags.bloom ? "Craft the Panacea at a fabricator: Bloom sample, Warden Lens, Reactor Core, 2 Lumen Pods, 2 Deep Crystal, 1 Ion Cell." : "The Bloom grows in Ember Hollow, where the water burns.";
    } else if (st === 12) {
      row("Reach the Atlas in Abyss Gate", S.flags.atlas ? "Done" : "Go", S.flags.atlas ? "done" : "active");
      row("Unlock the rocket blueprint", S.bp.rocket ? "Unlocked" : "—", S.bp.rocket ? "done" : "semi");
      now = S.flags.atlas ? "Build the four Escape Rocket parts and launch from Launch Cay." : "The Atlas sleeps in Abyss Gate, the black trench in the south-west, over 160 m down. Bring the Aegis Warden Suit.";
    } else if (st >= 13) {
      var doneParts = rocketCount();
      row("Escape Rocket parts", doneParts + "/4", doneParts >= 4 ? "done" : "active");
      row("Launch from the pad on Launch Cay", "—", doneParts >= 4 ? "active" : "semi");
      now = doneParts >= 4 ? "The rocket is ready. Go to the pad on Launch Cay, south of the lifepod, and launch." : "Fabricate the four Escape Rocket parts. They need Nickel, Sulfur and Ion too.";
    }
    /* Early story stages still point at the islands above the waves: a nudge to surface and a tappable goal row. */
    var anyIsle = false; for (var ik in S.isleSeen) if (S.isleSeen[ik]) anyIsle = true;
    if (st < 4) {
      steps.push('<li class="isle-goal ' + (anyIsle ? "done" : "active") + '"><i class="step-dot"></i><span class="step-txt">Reach the islands above the waves</span><b>' + (anyIsle ? "Seen" : "Hold Space") + '</b></li>');
      if (!anyIsle) now += " Hold Space to surface: six islands sit above the waves, marked on your compass.";
    }
    D.objSteps.innerHTML = steps.join("");
    setTxt(D.objTitle, eyebrow);
    setTxt(D.objectiveNow, now || (ST ? ST.line : ""));
    setTxt(D.scanMini, "SCANS " + scanCount() + "/" + SPECIES.length);
  }
  function refreshGearRow() {
    if (!D.gearRow) return;
    var html = "";
    if (S.gear.suit3) html += '<span class="gear-chip">AEGIS SUIT</span>';
    else if (S.gear.suit2) html += '<span class="gear-chip">ABYSS SUIT</span>';
    else if (S.gear.suit) html += '<span class="gear-chip">SUIT</span>';
    if (S.gear.rebreather) html += '<span class="gear-chip">REBREATHER</span>';
    if (S.gear.builder) html += '<span class="gear-chip">BUILDER</span>';
    if (S.gear.tank2) html += '<span class="gear-chip">TWIN TANK</span>';
    else if (S.gear.tank) html += '<span class="gear-chip">TANK</span>';
    if (S.gear.fins) html += '<span class="gear-chip">FINS</span>';
    if (S.gear.seaglide2) html += '<span class="gear-chip">DART GLIDE</span>';
    else if (S.gear.seaglide) html += '<span class="gear-chip">GLIDE</span>';
    if (S.gear.thermals) html += '<span class="gear-chip thermal">THERMAL BLADE</span>';
    if (S.gear.stasis) html += '<span class="gear-chip stasis ready" id="gearStasisChip">STASIS READY</span>';
    if (S.gear.lance) html += '<span class="gear-chip lance ready" id="gearLanceChip">STUN READY</span>';
    D.gearRow.innerHTML = html;
    D.gearLanceChip = $("gearLanceChip");
    D.gearStasisChip = $("gearStasisChip");
    if (D.tStasis) D.tStasis.style.display = S.gear.stasis ? "" : "none";
  }

  /* ------------------------------------------------------------ story, radio & blueprints */
  function setStory(n, silent) {
    n = clamp(n, 0, X.STAGES.length - 1);
    if (n <= S.story && S.started) return false;
    S.story = n; S.objDirty = true;
    if (!silent && S.started) {
      var st = X.STAGES[n];
      if (st) showBanner("NEW OBJECTIVE", st.title, st.line, "amber", 4800);
    }
    refreshObjective();
    if (S.started && !S.dead && !S.rescuing && !S.launching) saveGame();
    return true;
  }
  function queueRadio(id, delay) {
    if (!X.RADIO[id] || S.seenRadio[id]) return false;
    if (S.radioQueue.some(function (q) { return q.id === id; })) return false;
    S.radioQueue.push({ id: id, at: S.vt + (delay == null ? 0.6 : delay) });
    return true;
  }
  function showRadio(id) {
    var r = X.RADIO[id]; if (!r) return false;
    S.radioShow = id; S.radioT = 13.5; S.seenRadio[id] = true;
    if (S.radioLog.indexOf(id) < 0) S.radioLog.push(id);
    if (S.radioLog.length > 24) S.radioLog.shift();
    if (D.radioBox) {
      setTxt(D.radioSpeaker, r.speaker); setTxt(D.radioTitle, r.title); setTxt(D.radioText, r.text);
      D.radioBox.classList.remove("hidden"); D.radioBox.classList.remove("show"); void D.radioBox.offsetWidth; D.radioBox.classList.add("show");
      document.body.classList.add("radio-open");
    }
    A.sfx("radio");
    return true;
  }
  function dismissRadio() {
    if (!S.radioShow) return false;
    S.radioShow = null; S.radioT = 0;
    document.body.classList.remove("radio-open");
    if (D.radioBox) { D.radioBox.classList.remove("show"); setTimeout(function () { if (!S.radioShow && D.radioBox) D.radioBox.classList.add("hidden"); }, 260); }
    A.sfx("radioOff");
    return true;
  }
  function nextRadio(delay) {
    /* skip the current message and let the queue advance quickly */
    dismissRadio(); S.radioNextAt = S.vt + (delay == null ? 0.35 : delay);
  }
  function updateRadio(dt) {
    if (S.radioShow) {
      S.radioT -= dt;
      if (S.radioT <= 0) dismissRadio();
    }
    if (!S.radioShow && S.radioQueue.length && S.vt >= Math.max(S.radioQueue[0].at, S.radioNextAt || 0)) {
      var q = S.radioQueue.shift();
      showRadio(q.id);
      finishRadioEffect(q.id);
    }
  }
  function finishRadioEffect(id) {
    /* story steps are applied directly where they happen; this only guards old saves */
    if (id === "radio_online" && S.story < 3) { S.story = 3; S.objDirty = true; refreshObjective(); }
    else if (id === "cured" && S.story < 12) { S.story = 12; S.objDirty = true; refreshObjective(); }
    else if (id === "atlas_found" && S.story < 13) { S.story = 13; S.objDirty = true; refreshObjective(); }
  }
  function unlockBlueprint(bp) {
    if (!bp || S.bp[bp]) return false;
    S.bp[bp] = true;
    var b = X.BLUEPRINTS[bp];
    A.sfx("unlock");
    showBanner("BLUEPRINT UNLOCKED", b ? b.name.toUpperCase() : bp.toUpperCase(), b ? "Check the fabricator · " + b.from : "", "amber", 4600);
    toast("Blueprint: " + (b ? b.name : bp), "mint");
    S.objDirty = true; refreshObjective();
    if (S.mode === "fabricator") renderFab();
    saveGame();
    return true;
  }

  /* ------------------------------------------------------------ audio mute UI */
  function updateMuteUI() {
    var m = A.isMuted();
    document.body.classList.toggle("is-muted", m);
    [D.muteTitle, D.muteHud, D.pauseMute].forEach(function (b) {
      if (!b) return;
      b.setAttribute("aria-pressed", m ? "true" : "false");
      b.setAttribute("aria-label", m ? "Unmute sound" : "Mute sound");
      if (b.title !== undefined) b.title = m ? "Unmute sound" : "Mute sound";
    });
  }
  function toggleMute() {
    A.init();
    A.startAmbient();
    A.toggleMute();
    updateMuteUI();
    if (!A.isMuted()) A.sfx("ui");
    syncAudioPause();
  }
  function syncAudioPause() {
    var ambientOn = (S.mode === "title" || S.mode === "victory") ? true : (S.mode === "playing" && !S.dead && !S.rescuing);
    A.setPaused(!ambientOn);
  }
  function onFirstGesture() {
    if (A.init()) { A.startAmbient(); syncAudioPause(); }
    window.removeEventListener("pointerdown", onFirstGesture, true);
  }

  /* ------------------------------------------------------------ compass & world markers */
  function buildCompass() {
    if (!D.compassStrip) return;
    var labels = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
    D.compassStrip.innerHTML = "";
    compassTicks = [];
    for (var d = 0; d < 360; d += 15) {
      var el = document.createElement("div");
      el.className = "c-tick" + (d % 45 === 0 ? " major" : "") + (d === 0 ? " north" : "");
      el.innerHTML = "<i></i>" + (labels[d] ? "<span>" + labels[d] + "</span>" : "");
      D.compassStrip.appendChild(el);
      compassTicks.push({ el: el, deg: d });
    }
    D.compassPins.innerHTML = "";
    compassPins = {};
    ["cargo", "trench", "pod", "signal"].forEach(function (id) {
      var p = document.createElement("div");
      p.className = "c-pin " + (id === "pod" ? "pod" : "") + (id === "signal" ? "signal" : "");
      p.style.display = "none";
      D.compassPins.appendChild(p);
      compassPins[id] = p;
    });
    scanPin = document.createElement("div");
    scanPin.className = "c-pin scan"; scanPin.style.display = "none";
    D.compassPins.appendChild(scanPin);
    /* the six islands above the waves are always marked, from the first minute of the dive */
    if (window.DDSurf && window.DDSurf.ISLANDS) {
      window.DDSurf.ISLANDS.forEach(function (isl) {
        var ip = document.createElement("div");
        ip.className = "c-pin isle"; ip.style.display = "none"; ip.title = isl.name;
        D.compassPins.appendChild(ip); compassPins["isle_" + isl.id] = ip;
      });
    }
    for (var bk in beaconPins) delete beaconPins[bk];
    syncBeaconUI();
  }
  /* the compass pin and world marker for the current story goal */
  function activeWaypoint() {
    var st = S.story;
    if (st === 0 && S.batteryCrafted && !S.installed) return { x: DW.POD.x, y: DW.POD.y, z: DW.POD.z, label: "LIFEPOD", cls: "pod" };
    if (st === 1 || st === 2) return { x: DW.POD.x, y: DW.POD.y, z: DW.POD.z, label: st === 2 ? "FABRICATOR" : "LIFEPOD", cls: "pod" };
    if (st === 3) {
      var ids = ["seabase1", "seabase2", "seabase3"];
      for (var i = 0; i < ids.length; i++) if (!S.flags["camp_" + ids[i]]) { var s = X.site(ids[i]); return { x: s.x, y: X.siteY(s), z: s.z, label: s.name, cls: "signal", site: ids[i] }; }
      return null;
    }
    var siteId = null, lab = "";
    if (st === 4) siteId = "islesignal";
    else if (st === 5) siteId = "islewreck";
    else if (st === 6) siteId = "isletower";
    else if (st === 7) siteId = "vault";
    else if (st === 8) siteId = "sunkenlab";
    else if (st === 9) siteId = "glassobs";
    else if (st === 10) siteId = "whalecore";
    else if (st === 11) {
      if (!S.flags.bloom) siteId = "bloom";
      else return { x: DW.POD.x, y: DW.POD.y, z: DW.POD.z, label: "FABRICATOR · PANACEA", cls: "pod" };
    } else if (st === 12) siteId = "abyssatlas";
    else if (st >= 13) siteId = "pad";
    if (!siteId) return null;
    var w = X.site(siteId); if (!w) return null;
    lab = w.name;
    if (siteId === "vault" && !S.gear.suit) lab = "VAULT · NEED SUIT";
    if (siteId === "pad") lab = rocketCount() >= 4 ? "LAUNCH PAD" : "ROCKET PAD";
    return { x: w.x, y: X.siteY(w), z: w.z, label: lab, cls: "signal", site: siteId };
  }
  function updateCompass(dt) {
    S.floatingT -= dt;
    if (S.floatingT > 0 || !D.compassStrip) return;
    S.floatingT = 0.06;
    var bearing = ((-player.yaw * 180 / PI) % 360 + 360) % 360;
    var FOVH = 94;
    for (var i = 0; i < compassTicks.length; i++) {
      var t = compassTicks[i], rel = normDeg(t.deg - bearing);
      if (Math.abs(rel) > FOVH + 3) { if (t.el.style.display !== "none") t.el.style.display = "none"; }
      else { if (t.el.style.display === "none") t.el.style.display = "flex"; t.el.style.left = (50 + rel / FOVH * 50).toFixed(2) + "%"; }
    }
    function placePin(pin, x, z, visible, extraClass) {
      if (!pin) return;
      if (extraClass) setCls(pin, extraClass, true);
      if (!visible) { if (pin.style.display !== "none") pin.style.display = "none"; return; }
      var tb = Math.atan2(x - player.x, -(z - player.z)) * 180 / PI;
      var rel = normDeg(tb - bearing);
      if (Math.abs(rel) > FOVH + 4) { pin.style.display = "none"; return; }
      pin.style.display = "block";
      pin.style.left = (50 + rel / FOVH * 50).toFixed(2) + "%";
    }
    var cc = DW.CELL_POS.cargo, tc = DW.CELL_POS.trench;
    placePin(compassPins.cargo, cc.x, cc.z, !S.cellTaken.cargo);
    placePin(compassPins.trench, tc.x, tc.z, !S.cellTaken.trench);
    var podPinOn = S.batteryCrafted && !S.installed;
    var podFar = Math.hypot(player.x - DW.POD.x, player.z - DW.POD.z) > 26;
    if (podPinOn) {
      setCls(compassPins.pod, "pod", false); setCls(compassPins.pod, "install", true);
      placePin(compassPins.pod, DW.STATIONS.antenna.x, DW.STATIONS.antenna.z, true, "install");
    } else {
      setCls(compassPins.pod, "install", false); setCls(compassPins.pod, "pod", true);
      var wp0 = activeWaypoint();
      placePin(compassPins.pod, DW.POD.x, DW.POD.z, podFar && !(wp0 && wp0.cls === "pod"), "pod");
    }
    var wp = activeWaypoint();
    if (compassPins.signal) placePin(compassPins.signal, wp ? wp.x : 0, wp ? wp.z : 0, !!wp && Math.hypot(player.x - wp.x, player.z - wp.z) > 7, "signal");
    for (var bid in beaconPins) {
      var bb = null; for (var bi2 = 0; bi2 < S.beacons.length; bi2++) if (S.beacons[bi2].id === bid) bb = S.beacons[bi2];
      placePin(beaconPins[bid], bb ? bb.x : 0, bb ? bb.z : 0, !!bb && !S.hab && Math.hypot(player.x - bb.x, player.z - bb.z) > 3.5, "beacon");
    }
    var ping = scannerPing();
    if (scanPin) placePin(scanPin, ping ? ping.x : 0, ping ? ping.z : 0, !!ping && !S.hab && Math.hypot(player.x - ping.x, player.z - ping.z) > 4, "scan");
    /* island pins: green diamonds that point the way to dry land at any stage of the story */
    if (window.DDSurf && window.DDSurf.ISLANDS) {
      var isleHere = window.DDSurf.islandAt(player.x, player.z);
      var onIsle = !!(S.onLand && isleHere && player.y > -1.4);
      for (var ii = 0; ii < window.DDSurf.ISLANDS.length; ii++) {
        var il = window.DDSurf.ISLANDS[ii], ipin = compassPins["isle_" + il.id]; if (!ipin) continue;
        var idist = Math.hypot(player.x - il.x, player.z - il.z);
        placePin(ipin, il.x, il.z, !(onIsle && isleHere.id === il.id) && idist < 640 && idist > il.r * 0.85, "isle");
      }
      /* First time above the waterline: the lifepod radio points out the islands and the compass pins. */
      var sinfo = window.DDSurf.info(S.vt, camera.position.y);
      if (sinfo.above && !S.flags.surfaced) { S.flags.surfaced = true; queueRadio("surface_isles", 0.15); S.objDirty = true; }
      if (onIsle && !S.isleSeen[isleHere.id]) {
        S.isleSeen[isleHere.id] = true; S.objDirty = true;
        toast(isleHere.name + " · " + isleHere.sub, "mint");
      }
    }
  }

  function buildMarkers() {
    if (!D.markers) return;
    D.markers.innerHTML = "";
    markers = {};
    ["cargo", "trench", "pod", "signal"].forEach(function (id) {
      var el = document.createElement("div");
      el.className = "wm " + (id === "pod" ? "pod" : (id === "signal" ? "signal" : "cell"));
      el.innerHTML = '<i class="wm-ic"></i><div class="wm-txt"><b></b><small></small></div>';
      el.style.display = "none";
      D.markers.appendChild(el);
      markers[id] = { el: el, title: el.querySelector("b"), dist: el.querySelector("small"), shown: false };
    });
    var sEl = document.createElement("div");
    sEl.className = "wm signal scan-frag";
    sEl.innerHTML = '<i class="wm-ic"></i><div class="wm-txt"><b></b><small></small></div>';
    sEl.style.display = "none";
    D.markers.appendChild(sEl);
    markers.scan = { el: sEl, title: sEl.querySelector("b"), dist: sEl.querySelector("small"), shown: false };
    /* name tags over the six islands, so a surfaced diver can pick a shore and swim to it */
    isleMarkers = {};
    if (window.DDSurf && window.DDSurf.ISLANDS) {
      window.DDSurf.ISLANDS.forEach(function (isl) {
        var el = document.createElement("div");
        el.className = "wm isle";
        el.innerHTML = '<i class="wm-ic"></i><div class="wm-txt"><b></b><small></small></div>';
        el.style.display = "none";
        D.markers.appendChild(el);
        isleMarkers[isl.id] = { el: el, title: el.querySelector("b"), dist: el.querySelector("small"), shown: false };
      });
    }
    beaconMarkers = {}; syncBeaconUI();
  }
  function projectPoint(x, y, z) {
    _v.set(x, y, z);
    var dx = x - camera.position.x, dy = y - camera.position.y, dz = z - camera.position.z;
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    var dot = (dx * _fwd.x + dy * _fwd.y + dz * _fwd.z) / len;
    _v.project(camera);
    return { x: (_v.x * 0.5 + 0.5) * window.innerWidth, y: (-_v.y * 0.5 + 0.5) * window.innerHeight, on: dot > 0.2 && _v.x > -1.06 && _v.x < 1.06 && _v.y > -1.08 && _v.y < 1.08 && _v.z < 1, dist: len };
  }
  function placeMarker(m, pos, title, dist, show, cls) {
    if (!show) { if (m.shown) { m.el.style.display = "none"; m.shown = false; } return; }
    var p = projectPoint(pos.x, pos.y, pos.z);
    if (!p.on) { if (m.shown) { m.el.style.display = "none"; m.shown = false; } return; }
    if (!m.shown) { m.el.style.display = "flex"; m.shown = true; }
    m.el.style.left = p.x.toFixed(1) + "px";
    m.el.style.top = p.y.toFixed(1) + "px";
    setTxt(m.title, title);
    setTxt(m.dist, Math.max(0, Math.round(dist)) + " m");
    if (cls) { setCls(m.el, "install", cls === "install"); setCls(m.el, "pod", cls === "pod"); }
  }
  function updateMarkers() {
    if (!markers.cargo) return;
    var on = S.mode === "playing" && !S.dead && !S.victoryShown && !S.hab && S.lockerBase < 0;
    if (!on) {
      ["cargo", "trench", "pod", "signal", "scan"].forEach(function (id) { if (markers[id]) placeMarker(markers[id], { x: 0, y: -999, z: 0 }, "", 0, false); });
      for (var bmk in beaconMarkers) placeMarker(beaconMarkers[bmk], { x: 0, y: -999, z: 0 }, "", 0, false);
      for (var imk in isleMarkers) placeMarker(isleMarkers[imk], { x: 0, y: -999, z: 0 }, "", 0, false);
      return;
    }
    var cc = DW.CELL_POS.cargo, tc = DW.CELL_POS.trench;
    var pC = projectPoint(cc.x, cc.y, cc.z);
    placeMarker(markers.cargo, { x: cc.x, y: cc.y + 1.0, z: cc.z }, "ENERGY CELL", pC.dist, !S.cellTaken.cargo && pC.dist > 4.6, "");
    var pT = projectPoint(tc.x, tc.y, tc.z);
    placeMarker(markers.trench, { x: tc.x, y: tc.y + 1.0, z: tc.z }, "ENERGY CELL", pT.dist, !S.cellTaken.trench && pT.dist > 4.6, "");
    var ant = DW.STATIONS.antenna;
    var distPod = Math.hypot(player.x - DW.POD.x, player.z - DW.POD.z);
    if (S.batteryCrafted && !S.installed) {
      var pA = projectPoint(ant.x, ant.y + 1.4, ant.z);
      placeMarker(markers.pod, { x: ant.x, y: ant.y + 1.4, z: ant.z }, "INSTALL BATTERY", pA.dist, pA.dist > 4.2, "install");
    } else {
      var pP = projectPoint(DW.POD.x, DW.POD.y + 1.4, DW.POD.z);
      placeMarker(markers.pod, { x: DW.POD.x, y: DW.POD.y + 1.4, z: DW.POD.z }, "LIFEPOD", pP.dist, distPod > 24, "pod");
    }
    var wp = activeWaypoint();
    if (markers.signal) {
      if (wp && wp.cls === "signal") {
        var pS = projectPoint(wp.x, wp.y + 1.6, wp.z);
        placeMarker(markers.signal, { x: wp.x, y: wp.y + 1.6, z: wp.z }, wp.label, pS.dist, pS.dist > 7, "signal");
      } else placeMarker(markers.signal, { x: 0, y: -999, z: 0 }, "", 0, false);
    }
    for (var bid2 in beaconMarkers) {
      var bb2 = null; for (var bi3 = 0; bi3 < S.beacons.length; bi3++) if (S.beacons[bi3].id === bid2) bb2 = S.beacons[bi3];
      if (bb2) { var by = groundH(bb2.x, bb2.z) + 1.3; var pB = projectPoint(bb2.x, by, bb2.z); placeMarker(beaconMarkers[bid2], { x: bb2.x, y: by, z: bb2.z }, "BEACON", pB.dist, pB.dist > 5.5, "beacon"); }
    }
    if (markers.scan) {
      var pingM = scannerPing();
      if (pingM) { var pF = projectPoint(pingM.x, pingM.y, pingM.z); placeMarker(markers.scan, { x: pingM.x, y: pingM.y, z: pingM.z }, "FRAGMENT", pF.dist, pF.dist > 4.5, "scan"); }
      else placeMarker(markers.scan, { x: 0, y: -999, z: 0 }, "", 0, false);
    }
    if (window.DDSurf && window.DDSurf.ISLANDS) {
      var isleHere2 = window.DDSurf.islandAt(player.x, player.z);
      var islesBy = window.DDSurf.ISLANDS.slice().sort(function (a, b) { return Math.hypot(player.x - a.x, player.z - a.z) - Math.hypot(player.x - b.x, player.z - b.z); });
      for (var iw = 0; iw < islesBy.length; iw++) {
        var isl2 = islesBy[iw], im2 = isleMarkers[isl2.id]; if (!im2) continue;
        var idist2 = Math.hypot(player.x - isl2.x, player.z - isl2.z);
        var onIt2 = !!(isleHere2 && isleHere2.id === isl2.id && player.y > -1.4 && S.onLand);
        var showIw = !onIt2 && idist2 < 640 && (iw < 2 || idist2 < isl2.r + 30);
        var iwy = isl2.peak + 2.0;
        placeMarker(im2, { x: isl2.x, y: iwy, z: isl2.z }, isl2.name, idist2, showIw, "isle");
      }
    }
  }

  /* ------------------------------------------------------------ first-person tool models */
  function viewMaterial() {
    /* Mid-tone base so the tool reads as blue-grey gear with cyan accents in both the
       PBR path and the software-GL basic-material path (no blown-out white). */
    return DW.smat({ vertexColors: true, roughness: 0.42, metalness: 0.32, side: T.DoubleSide, color: 0x93a9bb, emissive: new T.Color(0x07141f), emissiveIntensity: 0.5 });
  }
  function buildViewModels() {
    var G = DW.GEO, lin = DW.U.lin, clamp = DW.U.clamp, mixc = DW.U.mixc;
    viewRoot = new T.Group();
    camera.add(viewRoot);
    var armDark = lin(0x27455f), armMid = lin(0x3a6884), armTeal = lin(0x4d93ab), cuff = lin(0xff8a3c), cuffD = lin(0xc0621f);
    var glove = lin(0x3b5d7a), gloveD = lin(0x223a52), grip = lin(0x2a3440), guard = lin(0xffb85c);
    var steelD = lin(0x3f5a72), steel = lin(0x7d9bb2), edge = lin(0x3fe0f5), edgeHot = lin(0xb8fbff);
    var mat = viewMaterial();
    var lensMat = new T.MeshBasicMaterial({ color: 0x3fe0f5, toneMapped: false });
    function buildArm(b) {
      /* forearm sleeve coming in from the lower right, cuff ring, glove and wrist pod */
      b.addTube([[0.10, -0.14, 0.09], [0.06, -0.08, 0.035], [0.026, -0.03, -0.02], [0.006, -0.01, -0.05]], [0.062, 0.055, 0.046, 0.04], 8, armDark, armMid, armTeal, false);
      b.addBlob(0.078, -0.108, 0.055, 0.064, 0.058, 0.045, cuff, cuffD, 8, 4);
      b.addBlob(0.0, -0.008, -0.03, 0.052, 0.048, 0.06, glove, gloveD, 8, 5);
      /* wrist housing + cyan readout strip */
      b.addBlob(0.045, 0.032, 0.01, 0.04, 0.024, 0.058, steelD, armDark, 8, 4);
      b.addBlob(0.045, 0.05, 0.0, 0.02, 0.008, 0.034, edge, edge, 6, 3);
      /* knuckle guard */
      b.addBlob(0.0, 0.016, -0.064, 0.044, 0.018, 0.026, steelD, armDark, 7, 3);
    }

    /* ---- dive knife: compact wrist blade, steel with a cyan edge ---- */
    var kg = new T.Group();
    var kb = new G.GeoBuilder();
    buildArm(kb);
    kb.addTube([[0, 0.0, 0.04], [0, 0.0, -0.045]], [0.026, 0.023], 7, grip, grip, grip, false);
    kb.addBlob(0, 0.0, -0.05, 0.054, 0.017, 0.014, guard, guard, 8, 4);
    var stations = [[-0.064, 0.022, 0.007, 0.0], [-0.115, 0.028, 0.006, 0.005], [-0.19, 0.024, 0.004, 0.011], [-0.26, 0.003, 0.002, 0.018]];
    var rings = stations.map(function (s) {
      var z = s[0], w = s[1], th = s[2], yo = s[3];
      return [[0, yo + th, z], [w, yo, z], [0, yo - th, z], [-w * 0.6, yo, z]];
    });
    var bladeGeo = G.loftRings(rings, function (ri, ki, p) {
      var t = clamp((p[2] + 0.064) / -0.2, 0, 1);
      if (ki === 1) return mixc(edge, edgeHot, t * 0.75);
      if (ki === 0 || ki === 2) return mixc(steelD, steel, 0.35 + t * 0.65);
      return mixc(lin(0x2a4258), steelD, t);
    }, { closed: true, capStart: true, capEnd: true });
    var knifeMesh = new T.Mesh(G.mergeAll([kb.geo(), bladeGeo]), mat);
    kg.add(knifeMesh);
    var klens = new T.Mesh(G.blobGeo(0, 0, 0, 0.018, 0.008, 0.03, [1, 1, 1], [1, 1, 1], 6, 3), lensMat);
    klens.position.set(0.045, 0.056, -0.004);
    kg.add(klens);
    viewKnife = kg; viewRoot.add(kg);

    /* ---- stun lance: short shock lance with copper coils and twin prongs ---- */
    var lg = new T.Group();
    var lb = new G.GeoBuilder();
    buildArm(lb);
    lb.addTube([[0.0, -0.004, 0.045], [0.0, 0.004, -0.1], [0.0, 0.016, -0.36], [0.0, 0.022, -0.46]], [0.026, 0.024, 0.02, 0.016], 8, armDark, steelD, steel, false);
    lb.addBlob(0.0, 0.008, -0.12, 0.036, 0.034, 0.02, cuff, cuffD, 8, 4);
    lb.addBlob(0.0, 0.016, -0.27, 0.032, 0.03, 0.018, guard, cuffD, 8, 4);
    lb.addBlob(0.0, 0.02, -0.4, 0.04, 0.038, 0.024, steel, steelD, 8, 4);
    lb.addTube([[0.026, 0.022, -0.45], [0.044, 0.024, -0.52], [0.032, 0.026, -0.58]], [0.014, 0.011, 0.005], 6, steel, edge, edgeHot, true);
    lb.addTube([[-0.026, 0.022, -0.45], [-0.044, 0.024, -0.52], [-0.032, 0.026, -0.58]], [0.014, 0.011, 0.005], 6, steel, edge, edgeHot, true);
    var lanceMesh = new T.Mesh(lb.geo(), mat);
    lg.add(lanceMesh);
    var orbMat = new T.MeshBasicMaterial({ color: 0x5fe9ff, toneMapped: false });
    var orb = new T.Mesh(G.blobGeo(0, 0, 0, 0.042, 0.04, 0.062, [1, 1, 1], [1, 1, 1], 8, 5), orbMat);
    orb.position.set(0, 0.024, -0.5);
    lg.add(orb);
    lg.userData.orbMat = orbMat;
    var llens = new T.Mesh(G.blobGeo(0, 0, 0, 0.018, 0.008, 0.03, [1, 1, 1], [1, 1, 1], 6, 3), lensMat);
    llens.position.set(0.045, 0.056, -0.004);
    lg.add(llens);
    viewLance = lg; viewRoot.add(lg);
    viewLance.visible = false;
    viewRoot.visible = false;
    viewRoot.userData.lensMat = lensMat;
  }

  function updateViewmodel(dt, vt) {
    if (!viewRoot) return;
    var active = S.mode === "playing" && S.ready && !S.dead && !S.rescuing && !S.intro.active;
    if (viewRoot.visible !== active) viewRoot.visible = active;
    if (!active) return;
    var lance = !!S.gear.lance;
    if (viewLance.visible !== lance) viewLance.visible = lance;
    if (viewKnife.visible !== !lance) viewKnife.visible = !lance;
    var g = lance ? viewLance : viewKnife, b = lance ? LANCE_BASE : KNIFE_BASE;
    var mv = clamp(player.moveAmt || 0, 0, 1.5);
    var bobX = Math.sin(player.camBob * 0.5) * 0.008 * mv, bobY = Math.sin(player.camBob) * 0.012 * mv;
    var breath = Math.sin(vt * 1.35) * 0.004;
    var sw = 0;
    if (S.attackT > 0) { var pr = clamp(1 - S.attackT / S.attackDur, 0, 1); sw = Math.sin(pr * PI); }
    /* scanning raises the wrist pod toward the centre of the view */
    var scanning = !!(S.scan.id && S.scan.progress > 0.01);
    S.viewScan = damp(S.viewScan || 0, scanning ? 1 : 0, 9, dt);
    var sc = S.viewScan;
    g.position.set(b.x + bobX - sw * 0.12 - sc * 0.05, b.y + bobY + breath + sw * 0.045 + sc * 0.045, b.z + sw * 0.05 - sc * 0.02);
    g.rotation.set(b.rx - sw * 0.42 + bobY * 0.35 + sc * 0.12, b.ry - sw * 0.5 - sc * 0.1, b.rz + sw * 0.95 + bobX * 0.4 + sc * 0.16, "YXZ");
    var pulse = 0.72 + 0.28 * Math.sin(vt * (scanning ? 9 : 2.6));
    if (viewRoot.userData.lensMat) viewRoot.userData.lensMat.color.setRGB(0.06 + 0.1 * pulse + sc * 0.05, 0.68 + 0.22 * pulse, 0.92 + 0.08 * pulse);
    if (lance && g.userData.orbMat) {
      var op = 0.7 + 0.3 * Math.sin(vt * 7.5);
      g.userData.orbMat.color.setRGB(0.2 + 0.2 * op, 0.82 + 0.12 * op, 1.0);
    }
  }
  function updateSpot(dt) {
    if (!spot) return;
    _tmpM.extractRotation(camera.matrixWorld);
    _v.set(0, 0, -1).applyMatrix4(_tmpM).normalize();
    spot.position.copy(camera.position);
    spot.target.position.copy(camera.position).addScaledVector(_v, 20);
    spot.target.updateMatrixWorld();
    var want = (player.lampOn && S.mode === "playing" && S.ready) ? 3.4 : 0;
    spot.intensity = damp(spot.intensity, want, 7, dt);
  }

  /* ------------------------------------------------------------ Duskjaw entities */
  function resetOneDusk(d) {
    if (d.carry) dropStalkerCarry(d);
    d.hp = d.maxHp || 100; d.stunT = 0; d.respawnT = 0; d.state = "patrol"; d.t = 0; d.angle = d.phase; d.orbitDir = 1;
    d.hitDone = false; d.jaw = 0.12; d.jawCur = 0.12; d.uSwim = 0.9; d.growlSaid = false; d.yaw = 0; d.pitch = 0; d.first = true;
    d.pos.set(d.home.x + Math.cos(d.angle) * d.radius * 0.5, 0, d.home.z + Math.sin(d.angle) * d.radius * 0.5);
    d.pos.y = Math.max(d.home.y, DW.floorY(d.pos.x, d.pos.z) + 1.6);
    d.faceX = -Math.sin(d.angle); d.faceY = 0; d.faceZ = Math.cos(d.angle);
    if (d.model && d.model.group) { d.model.group.visible = true; d.model.group.position.copy(d.pos); }
  }
  function resetDuskjaws() { for (var i = 0; i < dusk.length; i++) resetOneDusk(dusk[i]); }
  function initDuskjaws() {
    dusk = [];
    var cc = DW.CELL_POS.cargo, tc = DW.CELL_POS.trench, lim = boundLim();
    duskDefs = [
      { kind: "duskjaw", hx: cc.x + 4.8, hz: cc.z + 4.6, radius: 10.5, phase: 0.5, name: "cargo" },
      { kind: "duskjaw", hx: tc.x + 4.8, hz: tc.z + 5.8, radius: 14.0, phase: 2.3, name: "trench" },
      { kind: "duskjaw", hx: 18, hz: -30, radius: 11.5, phase: 4.4, name: "rim" },
      { kind: "stalker", hx: -10, hz: 72, radius: 12.5, phase: 1.2, name: "bloodkelp west" },
      { kind: "stalker", hx: 30, hz: 86, radius: 12.5, phase: 3.4, name: "bloodkelp east" },
      { kind: "stalker", hx: -34, hz: -8, radius: 9.5, phase: 5.1, name: "kelp edge" },
      { kind: "stalker", hx: -20, hz: -160, radius: 12.5, phase: 1.8, name: "frost kelp" },
      { kind: "stalker", hx: 42, hz: 165, radius: 11.5, phase: 3.6, name: "glass reef" },
      { kind: "leviathan", hx: 14, hz: 84, radius: 22, phase: 0.9, name: "bloodkelp deep" },
      { kind: "leviathan", hx: -74, hz: -99, radius: 18, phase: 2.8, name: "ember hollow" },
      { kind: "leviathan", hx: -152, hz: 148, radius: 22, phase: 0.4, name: "abyss gate" }
    ];
    var counters = { duskjaw: 0, stalker: 0, leviathan: 0 };
    for (var i = 0; i < duskDefs.length; i++) {
      var def = duskDefs[i], hx = def.hx, hz = def.hz, kind = def.kind;
      var idx = counters[kind]++;
      var model = kind === "stalker" ? (creatures.stalkers && creatures.stalkers[idx]) : kind === "leviathan" ? (creatures.leviathans && creatures.leviathans[idx]) : creatures.duskjaws.list[idx];
      if (!model) continue;
      var home = new T.Vector3(clamp(hx, -lim, lim), DW.floorY(hx, hz) + (kind === "leviathan" ? 7.5 : 3.4), clamp(hz, -lim, lim));
      var d = {
        model: model, index: i, kind: kind, name: def.name, home: home, radius: def.radius, phase: def.phase,
        pos: new T.Vector3(), faceX: 1, faceY: 0, faceZ: 0, state: "patrol", t: 0, angle: def.phase,
        hp: kind === "stalker" ? 65 : kind === "leviathan" ? 340 : 100, maxHp: kind === "stalker" ? 65 : kind === "leviathan" ? 340 : 100,
        bite: kind === "stalker" ? 18 : kind === "leviathan" ? 34 : 15,
        stunT: 0, respawnT: 0, orbitDir: 1, jaw: 0.12, jawCur: 0.12, uSwim: 0.9,
        hitDone: false, yaw: 0, pitch: 0, growlSaid: false, first: true
      };
      dusk.push(d); resetOneDusk(d);
    }
  }
  function predatorLabel(kind) { return kind === "stalker" ? "CINDER STALKER" : kind === "leviathan" ? "MARROW LEVIATHAN" : "DUSKJAW"; }

  /* ------------------------------------------------------------ extras: fragments, loose salvage, burrows, beacons */
  function extras() { return worldExp && worldExp.extras ? worldExp.extras : null; }
  function fragById(id) { for (var i = 0; i < X.FRAGMENTS.length; i++) if (X.FRAGMENTS[i].id === id) return X.FRAGMENTS[i]; return null; }
  function looseById(id) { for (var i = 0; i < X.LOOSE.length; i++) if (X.LOOSE[i].id === id) return X.LOOSE[i]; return null; }
  function fragsFoundFor(bp) { var n = 0; for (var i = 0; i < X.FRAGMENTS.length; i++) if (X.FRAGMENTS[i].bp === bp && S.frags[X.FRAGMENTS[i].id]) n++; return n; }
  function syncExtras() {
    var ex = extras(); if (!ex) return;
    X.FRAGMENTS.forEach(function (fr) { var g = ex.frags[fr.id]; if (g) g.visible = !S.frags[fr.id]; });
    X.LOOSE.forEach(function (lo) {
      var g = ex.loose[lo.id]; if (!g) return;
      var st = S.loose[lo.id] || "";
      if (st === "carried") return;
      g.visible = !st; g.position.set(lo.x, lo.y, lo.z);
    });
    X.SURF_NODES.forEach(function (sn) {
      var g = ex.surf && ex.surf[sn.id]; if (g) g.visible = !S.surfTaken[sn.id];
    });
  }
  function resetNests() {
    var ex = extras(); if (!ex) { nests = []; return; }
    nests = X.NESTS.map(function (ne) {
      var m = ex.nests[ne.id];
      if (m && m.fish) { m.fish.visible = false; m.fish.position.set(ne.x, ne.y + 1.4, ne.z); }
      return { id: ne.id, x: ne.x, y: ne.y, z: ne.z, active: false, t: 0, cooldown: 0, dirX: 0, dirY: 0, dirZ: 0, mesh: m };
    });
  }
  function updateExtras() {
    var ex = extras(); if (!ex) return;
    var vt = S.vt;
    X.FRAGMENTS.forEach(function (fr, i) {
      if (S.frags[fr.id]) return;
      var g = ex.frags[fr.id]; if (!g || !g.visible) return;
      g.rotation.y = vt * 0.9 + i;
      g.position.y = fr.y + Math.sin(vt * 1.7 + i * 1.3) * 0.12;
    });
    X.LOOSE.forEach(function (lo, i) {
      var g = ex.loose[lo.id]; if (!g) return;
      var st = S.loose[lo.id] || "";
      if (st === "taken") { g.visible = false; return; }
      if (st === "carried") return;
      g.visible = true; g.rotation.y = vt * 0.5 + i * 0.8; g.position.set(lo.x, lo.y + Math.sin(vt * 1.5 + i) * 0.1, lo.z);
    });
    X.SURF_NODES.forEach(function (sn, i) {
      if (S.surfTaken[sn.id]) return;
      var g = ex.surf && ex.surf[sn.id]; if (!g) return;
      g.rotation.y = vt * 0.35 + i * 0.7;
      g.position.y = sn.y + Math.sin(vt * 1.6 + i * 0.8) * 0.05;
    });
  }
  function updateNests(dt) {
    if (!nests.length || !activePlay()) return;
    for (var i = 0; i < nests.length; i++) {
      var n = nests[i], m = n.mesh; if (!m || !m.fish) continue;
      if (n.cooldown > 0) n.cooldown -= dt;
      if (!n.active) {
        if (m.fish.visible) m.fish.visible = false;
        if (n.cooldown <= 0 && activePlay() && !S.hab && !S.riding) {
          var dx = player.x - n.x, dy = player.y - (n.y + 1.4), dz = player.z - n.z;
          if (dx * dx + dy * dy + dz * dz < 10.5) {
            n.active = true; n.t = 0;
            var l = Math.hypot(dx, dy, dz) || 1; n.dirX = dx / l; n.dirY = dy / l; n.dirZ = dz / l;
            m.fish.visible = true; m.fish.position.set(n.x, n.y + 1.45, n.z); m.fish.scale.setScalar(1);
            A.sfx("growl"); env.bubbles.burst(n.x, n.y + 1.4, n.z, 8, { spread: 1.2, size: 0.16, life: 0.9, color: [1.0, 0.78, 0.5] });
            if (!S.seenNest) { S.seenNest = true; toast("Snapfin burrow! It explodes when it reaches you. Swim clear or slash it.", "amber"); }
          }
        }
        continue;
      }
      n.t += dt;
      var fp = m.fish.position;
      var px = player.x - fp.x, py = (player.y + 0.1) - fp.y, pz = player.z - fp.z;
      var pd = Math.sqrt(px * px + py * py + pz * pz) || 0.001;
      n.dirX = damp(n.dirX, px / pd, 3.4, dt); n.dirY = damp(n.dirY, py / pd, 3.4, dt); n.dirZ = damp(n.dirZ, pz / pd, 3.4, dt);
      var dl = Math.sqrt(n.dirX * n.dirX + n.dirY * n.dirY + n.dirZ * n.dirZ) || 1; n.dirX /= dl; n.dirY /= dl; n.dirZ /= dl;
      var sp = 4.2 + Math.min(3.2, n.t * 2.2);
      fp.x += n.dirX * sp * dt; fp.y += n.dirY * sp * dt; fp.z += n.dirZ * sp * dt;
      m.fish.rotation.set(Math.atan2(n.dirY, Math.hypot(n.dirX, n.dirZ)) * 0.6, Math.atan2(-n.dirX, -n.dirZ), Math.sin(S.vt * 22) * 0.2, "YXZ");
      m.fish.scale.setScalar(1 + Math.sin(S.vt * 26) * 0.08);
      var boom = pd < 1.35 || n.t > 3.4 || !!S.hab || S.dead;
      if (boom) {
        var hit = pd < 3.1 && !S.hab && !S.dead && !S.rescuing && !S.launching;
        A.sfx("lunge"); A.sfx("hit");
        env.bubbles.burst(fp.x, fp.y, fp.z, 18, { spread: 2.6, size: 0.2, life: 1.2, color: [1.0, 0.72, 0.42], up: 0.5 });
        if (hit) {
          var hx = player.x - fp.x, hz = player.z - fp.z, hl = Math.hypot(hx, hz) || 1;
          hurtPlayer(S.scans.snapfin ? 10 : 14, hx / hl, hz / hl, "snapfin");
        }
        m.fish.visible = false; n.active = false;
        n.cooldown = (pd < 1.35 || n.t > 3.4) ? 28 : 10;
        fp.set(n.x, n.y + 1.4, n.z);
      }
    }
  }
  function slashNest() {
    var ex = extras(); if (!ex) return false;
    var f = camForward();
    for (var i = 0; i < nests.length; i++) {
      var n = nests[i]; if (!n.active || !n.mesh || !n.mesh.fish.visible) continue;
      var p = n.mesh.fish.position, dx = p.x - player.x, dy = p.y - player.y, dz = p.z - player.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.01;
      if (d > 4.8) continue;
      var dot = (dx * f.x + dy * f.y + dz * f.z) / d; if (dot < 0.2 && d > 2.4) continue;
      n.mesh.fish.visible = false; n.active = false; n.cooldown = 22; n.mesh.fish.position.set(n.x, n.y + 1.4, n.z);
      popup("SNAPFIN CUT DOWN", "amber"); env.bubbles.burst(p.x, p.y, p.z, 12, { spread: 1.8, size: 0.18, life: 1.1, color: [1.0, 0.76, 0.46] });
      return true;
    }
    return false;
  }

  /* ------------------------------------------------------------ signal beacons */
  function syncBeacons() {
    var lim = boundLim();
    var rootG = worldExp && worldExp.root ? worldExp.root : scene;
    for (var id in beaconMeshes) if (!S.beacons.some(function (b) { return b.id === id; })) { var gm = beaconMeshes[id]; if (gm && gm.parent) gm.parent.remove(gm); delete beaconMeshes[id]; }
    S.beacons.forEach(function (b) {
      b.x = clamp(b.x, -lim, lim); b.z = clamp(b.z, -lim, lim);
      if (!beaconMeshes[b.id] && rootG) { var g = X.buildBeaconMesh(); rootG.add(g); beaconMeshes[b.id] = g; }
      var gm = beaconMeshes[b.id];
      if (gm) gm.position.set(b.x, groundH(b.x, b.z) + 0.7, b.z);
    });
    syncBeaconUI();
  }
  function syncBeaconUI() {
    function hasBeacon(id) { for (var i = 0; i < S.beacons.length; i++) if (S.beacons[i].id === id) return true; return false; }
    if (D.compassPins) {
      for (var id in beaconPins) if (!hasBeacon(id)) { if (beaconPins[id].parentNode) beaconPins[id].parentNode.removeChild(beaconPins[id]); delete beaconPins[id]; }
      S.beacons.forEach(function (b) {
        if (beaconPins[b.id]) return;
        var p = document.createElement("div"); p.className = "c-pin beacon"; p.style.display = "none";
        D.compassPins.appendChild(p); beaconPins[b.id] = p;
      });
    }
    if (D.markers) {
      for (var mid in beaconMarkers) if (!hasBeacon(mid)) { var mm = beaconMarkers[mid]; if (mm && mm.el.parentNode) mm.el.parentNode.removeChild(mm.el); delete markers["beacon:" + mid]; delete beaconMarkers[mid]; }
      S.beacons.forEach(function (b) {
        if (beaconMarkers[b.id]) return;
        var el = document.createElement("div"); el.className = "wm beacon-signal"; el.style.display = "none";
        el.innerHTML = '<i class="wm-ic"></i><div class="wm-txt"><b></b><small></small></div>';
        D.markers.appendChild(el);
        var entry = { el: el, title: el.querySelector("b"), dist: el.querySelector("small"), shown: false };
        markers["beacon:" + b.id] = entry; beaconMarkers[b.id] = entry;
      });
    }
  }
  function dropBeacon() {
    if (!activePlay()) return false;
    if (S.hab) { A.sfx("deny"); toast("Drop beacons outside the habitat.", "amber"); return false; }
    if (S.riding) { A.sfx("deny"); toast("Leave the vehicle to drop a beacon.", "amber"); return false; }
    if ((S.items.beacon || 0) <= 0) { A.sfx("deny"); toast("No Signal Beacons. Scan 2 salvage fragments, then craft one at a fabricator.", "amber"); return false; }
    if (S.beacons.length >= 8) { A.sfx("deny"); toast("All 8 beacon slots are in use.", "amber"); return false; }
    S.items.beacon--; S.beaconSeq++;
    var b = { id: "b" + S.beaconSeq + "_" + Date.now().toString(36), x: clamp(player.x, -boundLim(), boundLim()), z: clamp(player.z, -boundLim(), boundLim()) };
    S.beacons.push(b);
    syncBeacons();
    A.sfx("install"); popup("BEACON " + S.beacons.length + " PLACED", "amber big");
    toast("Signal Beacon placed. It is pinned on your compass and HUD.", "mint");
    env.bubbles.burst(player.x, player.y - 0.3, player.z, 10, { spread: 1.2, size: 0.16, life: 1.3, color: [1.0, 0.86, 0.5] });
    updateHud(0); saveGame();
    return true;
  }
  function scannerPing() {
    if (S.hab) return null;
    var active = false;
    for (var i = 0; i < S.bases.length; i++) { var b = S.bases[i]; if (b.t === "scanner" && Math.hypot(b.x - player.x, b.z - player.z) < 44) { active = true; break; } }
    if (!active) return null;
    var best = null, bd = 46;
    for (var f = 0; f < X.FRAGMENTS.length; f++) {
      var fr = X.FRAGMENTS[f]; if (S.frags[fr.id]) continue;
      var d = Math.hypot(fr.x - player.x, fr.z - player.z);
      if (d < bd) { bd = d; best = fr; }
    }
    return best;
  }
  function collectLoose(id) {
    var lo = looseById(id); if (!lo || S.loose[id]) return false;
    var ex = extras(); if (ex && ex.loose[id] && ex.loose[id].visible === false) return false;
    S.loose[id] = "taken";
    if (ex && ex.loose[id]) ex.loose[id].visible = false;
    S.resources.scrap = clamp((S.resources.scrap || 0) + 2, 0, 99);
    S.resources.quartz = clamp((S.resources.quartz || 0) + 1, 0, 99);
    bumpChip("scrap"); bumpChip("quartz");
    A.sfx("pickup"); popup("+2 SCRAP · +1 QUARTZ", "amber big");
    env.bubbles.burst(lo.x, lo.y, lo.z, 8, { spread: 1.1, size: 0.15, life: 1.2, color: [1.0, 0.86, 0.5] });
    S.target = null; updateHud(0); saveGame();
    return true;
  }
  function surfNodeById(id) { for (var i = 0; i < X.SURF_NODES.length; i++) if (X.SURF_NODES[i].id === id) return X.SURF_NODES[i]; return null; }
  function collectSurf(id) {
    var n = surfNodeById(id); if (!n || S.surfTaken[id]) return false;
    S.surfTaken[id] = true;
    var ex = extras(); if (ex && ex.surf && ex.surf[id]) ex.surf[id].visible = false;
    S.resources[n.res] = clamp((S.resources[n.res] || 0) + 1, 0, 99);
    bumpChip(n.res); A.sfx("pickup"); popup("+1 " + (X.PICK_LABEL[n.res] || n.res).toUpperCase(), "amber");
    S.target = null; refreshObjective(); updateHud(0); saveGame();
    return true;
  }

  /* ------------------------------------------------------------ habitat interiors */
  function ensureHabScene() {
    if (!habScene) { habScene = X.buildHabitatInterior(); roomCam = habScene.camera; }
    return habScene;
  }
  function roomBase(i) { var b = S.bases[i]; return b && b.t === "room" ? b : null; }
  function enterHabitat(i) {
    var b = roomBase(i); if (!b || !activePlay() || S.hab) return false;
    ensureHabScene();
    if (S.buildMode) toggleBuild(false);
    S.hab = { i: i, x: 0, z: 0.55, yaw: 0, pitch: -0.06, savedYaw: player.yaw, savedPitch: player.pitch };
    if (!b.store) b.store = {};
    if (b.growT == null) b.growT = 25;
    S.scan.id = ""; S.scan.progress = 0; S.scanCand = null;
    if (D.habBadge) D.habBadge.classList.remove("hidden");
    document.body.classList.add("in-habitat");
    player.vx = player.vy = player.vz = 0; clearInputs(); releasePointerLock();
    if (D.habBadge) setTxt(D.habBadge, IS_TOUCH ? "HABITAT INTERIOR · aim at a station and tap USE" : "HABITAT INTERIOR · dry air · aim at a station and press E · the hatch behind you leads out");
    A.sfx("ui"); showBanner("HABITAT INTERIOR", "DRY AIR · STATIONS INSIDE", IS_TOUCH ? "Aim at a station and tap USE · the hatch behind you leads out." : "Aim at a station and press E · the hatch behind you leads out.", "mint", 3800);
    roomCam.aspect = window.innerWidth / Math.max(1, window.innerHeight); roomCam.updateProjectionMatrix();
    S.objDirty = true; refreshObjective(); updateHud(0); saveGame();
    return true;
  }
  function exitHabitat(silent) {
    if (!S.hab) return false;
    var b = roomBase(S.hab.i) || S.bases[S.hab.i];
    var yaw = S.hab.savedYaw, pitch = S.hab.savedPitch;
    S.hab = null;
    if (D.habBadge) D.habBadge.classList.add("hidden");
    document.body.classList.remove("in-habitat");
    if (D.habLocker) D.habLocker.classList.add("hidden");
    S.lockerBase = -1;
    if (b) {
      var fx = Math.sin(b.rot || 0), fz = Math.cos(b.rot || 0);
      var nx = clamp(b.x + fx * 3.5, -boundLim(), boundLim()), nz = clamp(b.z + fz * 3.5, -boundLim(), boundLim());
      player.x = nx; player.z = nz; player.y = clamp(Math.max(DW.floorY(nx, nz) + 1.1, b.y + 1.1), -84, -0.6);
    }
    player.yaw = yaw; player.pitch = pitch; player.vx = player.vy = player.vz = 0; player.invuln = Math.max(player.invuln, 0.8);
    if (!silent) { A.sfx("uiBack"); S.zoneCheck = 0.05; }
    clearInputs(); updateHud(0); if (!silent) saveGame();
    return true;
  }
  function habForward() {
    if (!S.hab) return { x: 0, y: 0, z: -1 };
    var cp = Math.cos(S.hab.pitch);
    return { x: -Math.sin(S.hab.yaw) * cp, y: Math.sin(S.hab.pitch), z: -Math.cos(S.hab.yaw) * cp };
  }
  function findHabTarget() {
    if (!S.hab || !habScene) return null;
    var f = habForward(), best = null, bestScore = 1e9, eyeY = habScene.eye;
    for (var i = 0; i < habScene.stations.length; i++) {
      var s = habScene.stations[i], dx = s.x - S.hab.x, dy = s.y - eyeY, dz = s.z - S.hab.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
      if (d > 4.4) continue;
      var dot = (dx * f.x + dy * f.y + dz * f.z) / d;
      if (dot < 0.42 && !(d <= 1.25 && dot > 0.1)) continue;
      /* aim matters most: the station under the crosshair wins over a closer one off to the side */
      var score = (1 - dot) * 3.0 + d * 0.35;
      if (score < bestScore) { bestScore = score; best = s; }
    }
    return best;
  }
  function updateHab(dt) {
    if (!S.hab || !habScene) return;
    if (S.lockerBase >= 0) return;
    var turn = 2.0 * dt, lookV = 1.45 * dt;
    if (keys.ArrowLeft) S.hab.yaw += turn;
    if (keys.ArrowRight) S.hab.yaw -= turn;
    if (keys.ArrowUp) S.hab.pitch += lookV;
    if (keys.ArrowDown) S.hab.pitch -= lookV;
    S.hab.pitch = clamp(S.hab.pitch, -1.1, 1.1);
    S.hab.yaw = ((S.hab.yaw + PI) % TAU + TAU) % TAU - PI;
    var f = 0, r = 0;
    if (keys.KeyW) f += 1; if (keys.KeyS) f -= 1; if (keys.KeyD) r += 1; if (keys.KeyA) r -= 1;
    f += touchMove.y; r += touchMove.x;
    var mag = Math.hypot(f, r); if (mag > 1) { f /= mag; r /= mag; }
    var fx = -Math.sin(S.hab.yaw), fz = -Math.cos(S.hab.yaw), rx = Math.cos(S.hab.yaw), rz = -Math.sin(S.hab.yaw);
    var sp = 1.9;
    S.hab.x += (fx * f + rx * r) * sp * dt; S.hab.z += (fz * f + rz * r) * sp * dt;
    var rad = Math.hypot(S.hab.x, S.hab.z), lim = habScene.radius;
    if (rad > lim) { S.hab.x = S.hab.x / rad * lim; S.hab.z = S.hab.z / rad * lim; }
    for (var i = 0; i < habScene.stations.length; i++) {
      var st = habScene.stations[i], dx = S.hab.x - st.x, dz = S.hab.z - st.z, d = Math.hypot(dx, dz), rr = 0.6;
      if (d < rr) { if (d < 0.001) { dx = 0; dz = 1; d = 1; } S.hab.x = st.x + dx / d * rr; S.hab.z = st.z + dz / d * rr; }
    }
    player.moveAmt = damp(player.moveAmt, mag, 6, dt);
    player.camBob += dt * (1.2 + mag * 4.2);
    roomCam.position.set(S.hab.x, habScene.eye + Math.sin(player.camBob) * 0.012 * mag, S.hab.z);
    roomCam.rotation.set(S.hab.pitch, S.hab.yaw, 0, "YXZ");
    roomCam.updateMatrixWorld(true);
  }
  function habInteract() {
    if (!S.hab) return false;
    var t = findHabTarget();
    var s = t, b = roomBase(S.hab.i);
    if (!b) return exitHabitat(false);
    if (!s) { A.sfx("deny"); toast(IS_TOUCH ? "Aim at a station, or at the hatch, then tap USE." : "Aim at a station, or at the hatch, then press E.", ""); return false; }
    if (s.id === "hatch") return exitHabitat(false);
    if (s.id === "fab") { openFabricator(); return true; }
    if (s.id === "bed") {
      player.hp = Math.min(100, player.hp + 50); player.o2 = player.maxO2; S.stamina = 100; S.infection = Math.max(0, S.infection - 4);
      A.sfx("heal"); popup("RESTED · +50 HEALTH", "mint big"); toast("You rest in the bunk. Game saved and air refilled.", "mint");
      showBanner("RESTED", "HABITAT SAVED", "Health restored. Your respawn point is this habitat.", "mint", 3200);
      env.bubbles.burst(S.hab.x, habScene.eye - 0.4, S.hab.z, 6, { spread: 0.8, size: 0.1, life: 1.0, color: [0.7, 1.0, 0.95] });
      updateHud(0); saveGame(); return true;
    }
    if (s.id === "grow") {
      if ((b.growT || 0) >= 25) {
        if (S.items.food >= 9) { toast("Your pack is full of Ration Packs.", ""); return false; }
        b.growT = 0; S.items.food = clamp(S.items.food + 1, 0, 9);
        A.sfx("pickup"); popup("GROW BED +1 RATION", "mint big"); toast("Harvested a Ration Pack from the grow bed.", "mint");
        updateHud(0); saveGame(); return true;
      }
      A.sfx("deny"); toast("The grow bed is still ripening (" + Math.max(1, Math.ceil(25 - (b.growT || 0))) + "s).", ""); return false;
    }
    if (s.id === "medfab") {
      if ((S.resources.bio || 0) < 1 || (S.resources.kelp || 0) < 1) { A.sfx("deny"); toast("Med Fabricator needs 1 Bio-Gel and 1 Kelp Fiber.", "amber"); return false; }
      if (S.items.med >= 9) { toast("You already carry 9 Med Kits.", ""); return false; }
      S.resources.bio--; S.resources.kelp--; S.items.med = clamp(S.items.med + 1, 0, 9);
      A.sfx("craft"); popup("+1 MED KIT", "mint big"); toast("Med Fabricator printed a Med Kit.", "mint");
      updateHud(0); saveGame(); return true;
    }
    if (s.id === "locker") { openLocker(S.hab.i); return true; }
    return false;
  }
  function openLocker(i) {
    if (!roomBase(i)) return false;
    S.lockerBase = i; clearInputs();
    renderLocker();
    if (D.habLocker) D.habLocker.classList.remove("hidden");
    A.sfx("ui");
    return true;
  }
  function closeLocker() {
    if (S.lockerBase < 0) return false;
    if (D.habLocker) D.habLocker.classList.add("hidden");
    S.lockerBase = -1; clearInputs(); saveGame(); A.sfx("uiBack");
    return true;
  }
  function renderLocker() {
    var b = roomBase(S.lockerBase); if (!b || !D.habLockerGrid) return;
    if (!b.store) b.store = {};
    if (D.habLockerName) D.habLockerName.textContent = "Habitat " + (S.lockerBase + 1) + " · Stored supplies";
    D.habLockerGrid.innerHTML = RES_KEYS.map(function (k) {
      var st = b.store[k] || 0, inv = S.resources[k] || 0;
      return '<div class="lk-row"><span class="lk-ic">' + ICONS[k] + '</span><b class="lk-name">' + RES_LABEL[k] + '</b>' +
        '<span class="lk-num">Pack <b>' + inv + '</b></span><span class="lk-num">Locker <b>' + st + '</b></span>' +
        '<span class="lk-btns"><button type="button" class="lk-btn" data-lk="store" data-res="' + k + '" ' + (inv <= 0 ? "disabled" : "") + '>Store</button>' +
        '<button type="button" class="lk-btn" data-lk="take" data-res="' + k + '" ' + (st <= 0 ? "disabled" : "") + '>Take</button>' +
        '<button type="button" class="lk-btn" data-lk="storeall" data-res="' + k + '" ' + (inv <= 0 ? "disabled" : "") + '>Store all</button></span></div>';
    }).join("");
  }
  function lockerAction(kind, res) {
    var b = roomBase(S.lockerBase); if (!b || !(res in S.resources)) return false;
    if (!b.store) b.store = {};
    if (kind === "store") { if ((S.resources[res] || 0) <= 0) return false; S.resources[res]--; b.store[res] = (b.store[res] || 0) + 1; }
    else if (kind === "take") { if ((b.store[res] || 0) <= 0) return false; b.store[res]--; S.resources[res] = clamp((S.resources[res] || 0) + 1, 0, 99); }
    else if (kind === "storeall") { var n = S.resources[res] || 0; if (n <= 0) return false; b.store[res] = (b.store[res] || 0) + n; S.resources[res] = 0; }
    else return false;
    A.sfx(kind === "take" ? "pickup" : "ui"); renderLocker(); updateHud(0); if (S.mode === "fabricator") renderFab();
    return true;
  }

  /* ------------------------------------------------------------ scene setup */
  function initScene() {
    try {
      renderer = new T.WebGLRenderer({ canvas: D.game, antialias: true, alpha: false, stencil: false, powerPreference: "high-performance" });
    } catch (e) {
      if (D.loadTxt) D.loadTxt.textContent = "WebGL is needed to dive. Please open this game in a recent browser.";
      return;
    }
    renderer.setClearColor(0x052238, 1);
    if ("outputColorSpace" in renderer && T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;
    else renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;

    scene = new T.Scene();
    camera = new T.PerspectiveCamera(68, window.innerWidth / Math.max(1, window.innerHeight), 0.08, 230);
    camera.rotation.order = "YXZ";
    scene.add(camera);

    S.softwareGL = isSoftwareGL(renderer);
    loadSettings();
    var fq = (QS.get("quality") || "").toLowerCase();
    S.autoLow = S.softwareGL && fq !== "high" && fq !== "low";
    DW.LOW_SPEC = !!(S.softwareGL && fq !== "high");
    DW.SOFT_MAT = !!(S.softwareGL && fq !== "high");
    if (S.softwareGL) document.documentElement.className += " soft-render";
    var q = resolveQuality(S.settings.quality);
    env = DW.createEnvironment(scene, q, renderer);
    world = DW.buildStatic(scene, env, q);
    worldNodes = DW.buildNodes(scene, env);
    world.nodes = worldNodes;
    creatures = DW.buildCreatures(scene, env);
    if (X && X.buildAll) { worldExp = X.buildAll(scene, env); world.exp = worldExp; }
    if (window.DDSurf && window.DDSurf.init) { try { window.DDSurf.init(scene, env, camera, world); } catch (e) { if (window.console && console.error) console.error(e); } }

    spot = new T.SpotLight(0xcdf5ff, 0, 44, 0.56, 0.7, 1.0);
    scene.add(spot); scene.add(spot.target);

    buildViewModels();
    buildCompass();
    buildMarkers();
    initDuskjaws();
    bindUI();
    bindInput();

    S.best = loadBest();
    resetRun(false, true);
    setMode("title");
    refreshTitle();
    updateMuteUI();
    applyQuality(S.settings.quality, true);
    window.addEventListener("resize", onResize);
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------ mode & overlay flow */
  function activePlay() { return S.mode === "playing" && !S.dead && !S.rescuing && S.ready && !S.intro.active; }
  function releasePointerLock() {
    dragMouse = null; mouseScanHeld = false;
    try { if (document.pointerLockElement === D.game) { S.expectingUnlock = true; document.exitPointerLock(); } } catch (e) {}
  }
  function clearInputs() {
    keys = {}; mouseScanHeld = false; dragMouse = null; dragTouch = null;
    touchMove.x = 0; touchMove.y = 0; touchMove.id = null;
    touchAct.rise = touchAct.dive = touchAct.boost = touchAct.scan = false;
    if (D.stickKnob) D.stickKnob.style.transform = "";
    if (D.tRise) D.tRise.classList.remove("on");
    if (D.tDive) D.tDive.classList.remove("on");
    if (D.tBoost) D.tBoost.classList.remove("on");
    if (D.tScan) D.tScan.classList.remove("on");
  }
  function setMode(mode) {
    if (S.mode === mode) return;
    var prev = S.mode;
    S.mode = mode;
    ["mode-loading", "mode-title", "mode-playing", "mode-paused", "mode-fabricator", "mode-log", "mode-victory"].forEach(function (c) { document.body.classList.remove(c); });
    document.body.classList.add("mode-" + mode);
    if (mode !== "playing" || prev !== "playing") clearInputs();
    if (mode !== "playing") releasePointerLock();
    if (mode === "playing") document.body.classList.remove("rescuing", "dead");
    D.title.classList.toggle("hidden", mode !== "title");
    D.pause.classList.toggle("hidden", mode !== "paused");
    D.fab.classList.toggle("hidden", mode !== "fabricator");
    D.log.classList.toggle("hidden", mode !== "log");
    D.victory.classList.toggle("hidden", mode !== "victory");
    D.how.classList.add("hidden");
    var hudOn = (mode === "playing" || mode === "paused" || mode === "fabricator" || mode === "log");
    D.hud.classList.toggle("hidden", !hudOn);
    if (D.buildPanel) D.buildPanel.classList.toggle("hidden", !(mode === "playing" && S.buildMode));
    D.touch.classList.toggle("hidden", !(mode === "playing" && IS_TOUCH));
    if (mode === "title") {
      hideBanner(); camera.fov = 68; camera.updateProjectionMatrix(); if (viewRoot) viewRoot.visible = false;
      S.intro.active = false; document.body.classList.remove("in-intro");
      if (D.intro) { D.intro.classList.add("hidden"); D.intro.classList.remove("show"); }
      if (D.dossier) { D.dossier.classList.add("hidden"); D.dossier.classList.remove("show"); }
    }
    if (mode === "victory") { S.intro.active = false; document.body.classList.remove("in-intro"); if (D.intro) D.intro.classList.add("hidden"); }
    if (mode === "playing") {
      try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
      try { D.game.focus({ preventScroll: true }); } catch (e) {}
      camera.fov = 72; camera.updateProjectionMatrix();
    }
    if (mode === "paused" && D.saveNote) D.saveNote.textContent = "Progress saved. You can close this tab safely.";
    syncAudioPause();
  }
  function pauseGame() {
    if (S.mode !== "playing" || S.dead || S.rescuing) return;
    setMode("paused");
    saveGame();
    A.sfx("uiBack");
  }
  function resumeGame() {
    if (S.mode !== "paused") return;
    setMode("playing");
    A.sfx("ui");
  }
  function quitToTitle() {
    if (S.mode !== "paused") return;
    saveGame();
    S.started = false;
    setMode("title");
    refreshTitle();
    A.sfx("uiBack");
  }
  function openHow(from) {
    S.howFrom = from || S.mode;
    if (D.howClose) D.howClose.textContent = S.howFrom === "pause" ? "Back to the pause menu" : "Back to the title";
    D.how.classList.remove("hidden");
    A.init(); A.startAmbient(); syncAudioPause();
    A.sfx("ui");
  }
  function closeHow() {
    D.how.classList.add("hidden");
    A.sfx("uiBack");
  }
  function openFabricator() {
    if (!activePlay()) return;
    releasePointerLock();
    renderFab();
    setMode("fabricator");
    saveGame();
    A.sfx("ui");
  }
  function closeFabricator() {
    if (S.mode !== "fabricator") return;
    setMode("playing");
    A.sfx("uiBack");
  }
  function openLog() {
    if (!activePlay()) return;
    releasePointerLock();
    renderLog();
    setMode("log");
    saveGame();
    A.sfx("ui");
  }
  function closeLog() {
    if (S.mode !== "log") return;
    setMode("playing");
    A.sfx("uiBack");
  }

  /* ------------------------------------------------------------ runs, saves & end states */
  function resetRun(newGame, forTitle) {
    S.resources = emptyRes();
    S.gear = emptyGear();
    S.story = 0; S.flags = {}; S.bp = {}; S.items = newItems(); S.hunger = 100; S.thirst = 100; S.infection = 0; S.infected = false;
    S.frags = {}; S.beacons = []; S.loose = {}; S.stasisCd = 0; S.roarFlash = 0; S.seenNest = false; S.seenStalkerGrab = false; S.beaconSeq = 1; S.lockerBase = -1;
    S.hab = null; document.body.classList.remove("in-habitat");
    if (D.habBadge) D.habBadge.classList.add("hidden");
    if (D.habLocker) D.habLocker.classList.add("hidden");
    S.bases = []; S.vehicles = newVehicles(); S.riding = null; S.buildMode = false; S.buildSel = 0; S.gardenT = 0; S.rocketStage = 0;
    S.radioQueue = []; S.radioShow = null; S.radioT = 0; S.radioLog = []; S.seenRadio = {}; S.launching = false; S.launchT = 0; S.suitWarnT = 0; S.infectWarnT = 0; S.medCd = 0; S.logTab = "life";
    S.seenLevi = false; S.seenStalker = false; S.starveSaid = false; S.thirstSaid = false; S.radioNextAt = 0;
    S.scans = {}; S.cells = 0; S.cellTaken = { cargo: false, trench: false };
    S.batteryCrafted = false; S.installed = false; S.rescuing = false; S.rescueT = 0; S.rescueShown = false; S.victoryShown = false;
    if (worldExp) {
      clearBaseGroups();
      VEH_KEYS.forEach(function (k) { if (vehGroups[k]) vehGroups[k].visible = false; });
      if (X.setRocketStage) X.setRocketStage(worldExp, 0);
      if (worldExp.rocketFlame) worldExp.rocketFlame.visible = false;
      if (worldExp.rocket) { var pd = X.site("pad"); worldExp.rocket.position.set(pd.x, X.siteY(pd), pd.z); }
    }
    if (buildGhost && buildGhost.parent) { buildGhost.parent.remove(buildGhost); buildGhost = null; }
    if (D.buildPanel) D.buildPanel.classList.add("hidden");
    document.body.classList.remove("radio-open");
    if (D.radioBox) { D.radioBox.classList.add("hidden"); D.radioBox.classList.remove("show"); }
    S.dead = false; S.deadT = 0; S.deadCause = "bitten"; S.playTime = 0; S.zone = ""; S.zoneId = ""; S.zoneCheck = 0.08; S.visited = {};
    S.surfTaken = {}; S.isleSeen = {}; S.onLand = false; S.sprinting = false; S.jumpHeld = false; S.purifierT = 0; S.dockT = 0;
    if (window.DDSurf) window.DDSurf.todOffset = 0;
    S.tipsShown = false; S.tipT = 0; S.tipsDone = 0; S.takenNodes = {};
    S.scan = { id: "", progress: 0, doneT: 0, doneSpecies: null }; S.scanCand = null; S.scanTickT = 0; S.target = null;
    S.attackT = 0; S.attackCd = 0; S.attackDur = 0.28; S.stunCd = 0; S.stamina = 100; S.boosting = false; S.wasBoosting = false;
    S.boostLockT = 0; S.boostRegenDelay = 0; S.warnT = 0; S.heartT = 0; S.bubbleT = 0; S.hurtPulse = 0; S.flagDusk = false;
    S.airSource = ""; S.objDirty = true; S.gearDirty = true; S.autosaveT = 0; S.hintFadeT = 0; S.floatingT = 0; S.stunFlash = 0;
    S.autoDropped = false; S.fpsLow = 0; S.howFrom = "title";
    player.x = DW.SPAWN.x; player.y = DW.SPAWN.y; player.z = DW.SPAWN.z; player.vx = 0; player.vy = 0; player.vz = 0;
    player.yaw = DW.SPAWN.yaw; player.pitch = DW.SPAWN.pitch; player.hp = 100; player.maxHp = 100; player.maxO2 = 60; player.o2 = 60;
    player.stamina = 100; player.lampOn = true; player.camBob = 0; player.trauma = 0; player.invuln = 0; player.hurtT = 0; player.moveAmt = 0; player.strafe = 0; player.onLand = false; player.airborne = false;
    if (worldNodes) worldNodes.reset([]);
    if (world && world.cells) {
      for (var i = 0; i < world.cells.length; i++) { var c = world.cells[i]; c.taken = false; c.group.visible = true; c.group.position.set(c.x, c.y, c.z); }
      if (world.pod && world.pod.beamGroup) world.pod.beamGroup.visible = false;
      if (world.pod && world.pod.lampMat) world.pod.lampMat.color.setHex(0xffb347);
      if (world.pod && world.pod.screenAnt && world.pod.screenAnt.material) world.pod.screenAnt.material.color.setHex(0xffffff);
    }
    if (dusk.length) resetDuskjaws();
    hideBanner(); D.fade.classList.remove("show"); document.body.classList.remove("dead", "rescuing", "boosting");
    if (!forTitle) { /* mode handled by the caller */ }
    if (D.hintBar) { D.hintBar.style.opacity = ""; D.hintBar.style.transition = ""; try { delete D.hintBar.dataset.faded; } catch (e) { D.hintBar.removeAttribute("data-faded"); } }
    if (D.toasts) D.toasts.innerHTML = "";
    if (D.popupFeed) D.popupFeed.innerHTML = "";
    if (newGame) clearSave();
    S.started = false;
    X.LOOSE.forEach(function (lo) { if (lo.ox != null) { lo.x = lo.ox; lo.z = lo.oz; lo.y = DW.floorY(lo.x, lo.z) + (lo.yOff == null ? 0.6 : lo.yOff); } });
    syncExtras(); syncBeacons(); resetNests();
    updateMuteUI(); refreshGearRow(); refreshObjective();
    updateHud(0); updateScanUI();
  }

  function applySave() {
    var sv = loadGame();
    if (!sv) return false;
    resetRun(false, true);
    var lim = boundLim();
    player.x = clamp(sv.player.x, -lim, lim); player.z = clamp(sv.player.z, -lim, lim);
    var lh0 = landH(player.x, player.z);
    if (lh0 > 0.05) { player.y = groundH(player.x, player.z) + EYE_LAND; player.onLand = true; S.onLand = true; }
    else { player.y = clamp(sv.player.y, DW.floorY(player.x, player.z) + 1.08, SURF_Y); player.onLand = false; S.onLand = false; }
    player.airborne = false; player.vy = 0;
    player.yaw = sv.player.yaw; player.pitch = sv.player.pitch;
    S.resources = sv.resources; S.gear = sv.gear; S.scans = sv.scans;
    S.story = sv.story; S.flags = sv.flags; S.bp = sv.bp; S.items = sv.items;
    S.hunger = sv.hunger; S.thirst = sv.thirst; S.infection = sv.infection; S.infected = sv.infected; S.rocketStage = sv.rocketStage;
    S.radioLog = sv.radioLog || [];
    (S.radioLog || []).forEach(function (id) { S.seenRadio[id] = true; });
    S.bases = sv.bases; S.vehicles = sv.vehicles; S.riding = null;
    S.frags = sv.frags || {}; S.beacons = sv.beacons || []; S.loose = sv.loose || {}; S.beaconSeq = S.beacons.length + 1;
    S.surfTaken = {}; (sv.surfTaken || []).forEach(function (id) { S.surfTaken[id] = true; });
    S.isleSeen = {}; (sv.isleSeen || []).forEach(function (id) { S.isleSeen[id] = true; });
    S.cellTaken = sv.cellTaken; S.cells = cellCountFrom(sv.cellTaken);
    S.batteryCrafted = sv.batteryCrafted; S.installed = sv.installed; S.visited = sv.visited || {};
    S.playTime = sv.time; S.takenNodes = {};
    sv.nodes.forEach(function (id) { S.takenNodes[id] = true; });
    if (worldNodes) worldNodes.reset(sv.nodes);
    if (world && world.cells) {
      for (var i = 0; i < world.cells.length; i++) {
        var c = world.cells[i]; c.taken = !!S.cellTaken[c.id]; c.group.visible = !c.taken;
        if (c.taken) c.group.position.set(c.x, c.y, c.z);
      }
      if (world.pod && world.pod.beamGroup) world.pod.beamGroup.visible = false;
      if (world.pod && world.pod.lampMat) world.pod.lampMat.color.setHex(S.installed ? 0x62efff : 0xffb347);
    }
    player.maxO2 = maxO2(); player.o2 = clamp(sv.player.o2 > 0 ? sv.player.o2 : player.maxO2, 0, player.maxO2);
    player.hp = clamp(sv.player.hp, 1, 100); S.stamina = player.stamina = clamp(sv.player.stamina, 0, 100);
    player.lampOn = sv.player.lampOn !== false;
    rebuildBases(); resetVehiclesVisual(); syncExtras(); syncBeacons(); resetNests();
    if (worldExp && X.setRocketStage) X.setRocketStage(worldExp, rocketCount());
    S.tipsShown = true; S.objDirty = true; S.gearDirty = true; S.zoneId = ""; S.zoneCheck = 0.08; S.dead = false;
    resetDuskjaws(); clearInputs();
    refreshGearRow(); refreshObjective(); updateHud(0); updateScanUI();
    return true;
  }

  function enterPlaying(newRun) {
    S.started = true; S.dead = false; S.rescuing = false; S.victoryShown = false;
    if (newRun) { S.tipsShown = false; S.tipT = 0; S.tipsDone = 0; }
    setMode("playing");
    A.init(); A.startAmbient(); syncAudioPause();
    S.autosaveT = 0; S.zoneId = ""; S.zoneCheck = 0.06;
    if (D.fade) D.fade.classList.remove("show");
    if (newRun) { S.playTime = 0; saveGame(); beginIntro(); }
    A.sfx("ui");
  }

  /* ------------------------------------------------------------ dive intro cinematic */
  var INTRO_DUR = 3.1;
  var INTRO_P0 = { x: 3.6, y: -1.05, z: 15.4 }, INTRO_L0 = { x: 0, y: -2.5, z: 8 };
  var INTRO_P1 = { x: 4.9, y: -2.75, z: 19.2 }, INTRO_L1 = { x: 0.2, y: -3.3, z: 9.6 };
  function beginIntro() {
    S.intro.active = true; S.intro.t = 0; S.introBub = 0;
    document.body.classList.add("in-intro");
    if (D.intro) { D.intro.classList.remove("hidden"); D.intro.classList.remove("show"); void D.intro.offsetWidth; D.intro.classList.add("show"); }
    if (D.touch) D.touch.classList.add("hidden");
    if (D.dossier) D.dossier.classList.add("hidden");
    if (viewRoot) viewRoot.visible = false;
    clearInputs();
    camera.position.set(INTRO_P0.x, INTRO_P0.y, INTRO_P0.z);
    camera.up.set(0, 1, 0);
    camera.lookAt(INTRO_L0.x, INTRO_L0.y, INTRO_L0.z);
    camera.fov = 64; camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.getWorldDirection(_fwd);
    A.sfx("splash");
  }
  function finishIntro() {
    if (!S.intro.active) return;
    S.intro.active = false;
    document.body.classList.remove("in-intro");
    if (D.intro) { D.intro.classList.add("hidden"); D.intro.classList.remove("show"); }
    if (IS_TOUCH && S.mode === "playing") D.touch.classList.remove("hidden");
    player.yaw = DW.SPAWN.yaw; player.pitch = DW.SPAWN.pitch;
    camera.fov = 72; camera.updateProjectionMatrix();
    S.zoneCheck = 0.06; S.zoneId = "";
    if (S.story < 4 && !S.isleSeen.launch) toast("New: six islands sit above the waves. Hold Space (or \u25B2) to surface and follow the green pins.", "mint");
    A.sfx("ui");
  }
  function updateIntro(dt) {
    S.intro.t += dt;
    var k = clamp(S.intro.t / INTRO_DUR, 0, 1);
    var e = k * k * (3 - 2 * k);
    var e2 = clamp((k - 0.5) / 0.5, 0, 1); e2 = e2 * e2 * (3 - 2 * e2);
    var sx = DW.SPAWN.x, sy = DW.SPAWN.y, sz = DW.SPAWN.z;
    var ax = lerp(INTRO_P0.x, INTRO_P1.x, e), ay = lerp(INTRO_P0.y, INTRO_P1.y, e), az = lerp(INTRO_P0.z, INTRO_P1.z, e);
    var px = lerp(ax, sx, e2), py = lerp(ay, sy, e2), pz = lerp(az, sz, e2);
    /* portrait screens pull the camera back so the pod fits the narrow frame */
    var pf = 1 + ((window.innerWidth / Math.max(1, window.innerHeight) < 0.82) ? 0.5 : 0) * (1 - e2);
    var cx = px * pf, cy = py + (pf - 1) * 0.5, cz = DW.POD.z + (pz - DW.POD.z) * pf;
    camera.position.set(cx, cy, cz);
    var lx = lerp(INTRO_L0.x, INTRO_L1.x, e), ly = lerp(INTRO_L0.y, INTRO_L1.y, e), lz = lerp(INTRO_L0.z, INTRO_L1.z, e);
    var cp = Math.cos(DW.SPAWN.pitch);
    var fx = sx - Math.sin(DW.SPAWN.yaw) * cp * 10, fy = sy + Math.sin(DW.SPAWN.pitch) * 10, fz = sz - Math.cos(DW.SPAWN.yaw) * cp * 10;
    _v.set(lerp(lx, fx, e2), lerp(ly, fy, e2), lerp(lz, fz, e2));
    camera.up.set(0, 1, 0);
    camera.lookAt(_v);
    camera.fov = lerp(64, 72, e2); camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.getWorldDirection(_fwd);
    /* rising bubbles around the camera as it sinks to the reef */
    S.introBub -= dt;
    if (S.introBub <= 0) {
      S.introBub = 0.075;
      env.bubbles.emit(cx + (Math.random() - 0.5) * 3.4, cy - 0.7 + Math.random() * 0.9, cz + (Math.random() - 0.5) * 3.4, {
        vy: 0.9 + Math.random() * 0.7, size: 0.07 + Math.random() * 0.13, life: 1.7, alpha: 0.72, rise: 1.2, wob: 0.26, color: [0.72, 0.95, 1.0]
      });
    }
    if (S.intro.t >= INTRO_DUR) finishIntro();
  }
  function startNewGame() {
    resetRun(true, false);
    enterPlaying(true);
    return true;
  }
  function continueGame() {
    if (!applySave()) return false;
    enterPlaying(false);
    toast("Dive resumed. Your pack and progress are intact.", "mint");
    return true;
  }

  function triggerDeath(cause) {
    if (S.dead || S.rescuing || S.victoryShown || S.mode !== "playing") return;
    S.dead = true; S.deadT = 0; S.deadCause = cause || "bitten"; player.hp = 0; player.trauma = 0.7;
    releasePointerLock(); clearInputs(); document.body.classList.add("dead");
    D.touch.classList.add("hidden");
    D.fadeKicker.textContent = "SIGNAL LOST";
    D.fadeTitle.textContent = cause === "drowned" ? "The deep took you" : cause === "starved" ? "Hunger took you" : cause === "parched" ? "Thirst took you" : cause === "bloom" ? "The Bloom took you" : cause === "crushed" ? "The pressure took you" : "Lost to the deep";
    D.fadeSub.textContent = S.bases.some(function (b) { return b.t === "room"; }) ? "Your habitat tether pulls you back…" : "The lifepod tether pulls you back…";
    D.fade.classList.add("show");
    A.sfx("die"); A.setPaused(true);
  }
  function respawn() {
    S.dead = false; S.deadT = 0; S.deadCause = "bitten";
    if (S.riding) { var rv = S.vehicles[S.riding]; if (rv) { rv.x = player.x; rv.y = player.y; rv.z = player.z; rv.yaw = player.yaw; } S.riding = null; }
    S.hunger = Math.max(S.hunger, 55); S.thirst = Math.max(S.thirst, 55);
    if (S.infected) S.infection = Math.min(S.infection, 55);
    player.hp = 100; player.maxO2 = maxO2(); player.o2 = player.maxO2; S.stamina = 100; player.stamina = 100;
    player.vx = player.vy = player.vz = 0; player.x = 0.9; player.y = -4.2; player.z = 15.0; player.yaw = 0.02; player.pitch = 0.0;
    player.onLand = false; S.onLand = false; player.airborne = false; S.jumpHeld = false; S.sprinting = false;
    /* a built habitat room becomes your respawn point */
    var room = null, bestD = 1e9;
    for (var bi = 0; bi < S.bases.length; bi++) {
      var b = S.bases[bi]; if (b.t !== "room") continue;
      var d = Math.hypot(b.x - player.x, b.z - player.z); if (d < bestD) { bestD = d; room = b; }
    }
    if (room) { player.x = room.x + 2.9; player.z = room.z + 1.2; player.y = Math.min(-0.7, room.y + 2.4); }
    player.invuln = 1.6; player.trauma = 0; player.hurtT = 0; S.warnT = 0; S.heartT = 0; S.hurtPulse = 0;
    S.scan = { id: "", progress: 0, doneT: 0, doneSpecies: null }; S.scanCand = null; S.attackT = 0;
    resetDuskjaws(); clearInputs();
    D.fade.classList.remove("show"); document.body.classList.remove("dead");
    if (IS_TOUCH) D.touch.classList.remove("hidden");
    A.setPaused(false); syncAudioPause();
    S.zoneId = ""; S.zoneCheck = 0.7;
    showBanner("TETHER RECOVERED", "Back at the pod", "Your pack is intact. Take a breath and try again.", "mint", 3800);
    saveGame(); A.sfx("splash");
  }
  function updateDead(dt) {
    S.deadT += dt;
    player.trauma = Math.max(0, player.trauma - dt * 1.4);
    player.y = Math.max(DW.floorY(player.x, player.z) + 1.08, player.y - dt * 0.5);
    player.vx = damp(player.vx, 0, 3, dt); player.vz = damp(player.vz, 0, 3, dt);
    if (S.deadT >= 2.6) respawn();
  }

  function installBattery() {
    if (!activePlay() || !S.batteryCrafted || S.installed) return false;
    S.installed = true; S.rescuing = true; S.rescueT = 0; S.rescueShown = false; S.story = 1; S.objDirty = true;
    dismissRadio(); queueRadio("rescue_answer", 0.9);
    player.vx = player.vy = player.vz = 0; clearInputs(); releasePointerLock();
    D.touch.classList.add("hidden"); document.body.classList.add("rescuing");
    D.prompt.classList.add("hidden"); D.scanLabel.classList.add("hidden"); D.scanRing.classList.add("hidden");
    S.target = null; S.scanCand = null; S.scan.progress = 0; S.scan.id = ""; S.scan.doneT = 0;
    if (world.pod.beamGroup) world.pod.beamGroup.visible = true;
    env.bubbles.burst(DW.POD.x, DW.POD.y - 1.2, DW.POD.z + 1.2, 26, { spread: 3.2, size: 0.2, life: 2.2, color: [0.7, 0.98, 1.0] });
    S.objDirty = true; refreshObjective(); updateHud(0); updateScanUI();
    A.sfx("install");
    setTimeout(function () { A.sfx("beacon"); }, 650);
    showBanner("BEACON ONLINE", "RESCUE SIGNAL LOCKED", "The relief ship Kestrel answers. Hold your position.", "mint", 4300);
    return true;
  }
  function updateRescue(dt) {
    S.rescueT += dt;
    updateRadio(dt);
    player.vx = damp(player.vx, 0, 4, dt); player.vy = damp(player.vy, 0.45, 1.6, dt); player.vz = damp(player.vz, 0, 4, dt);
    player.x = damp(player.x, 0.9, 0.55, dt); player.z = damp(player.z, 12.4, 0.55, dt);
    player.y = clamp(player.y + player.vy * dt, -4.6, -2.5);
    player.moveAmt = damp(player.moveAmt, 0.12, 3, dt);
    /* the Kestrel's descent streak crosses the sky just before the orbital beam fires */
    if (S.rescueT > 1.6 && S.rescueT < 2.6 && Math.random() < 0.5) {
      var px = (Math.random() - 0.5) * 16, pz = 14 + (Math.random() - 0.5) * 8;
      env.bubbles.emit(px, -2 + Math.random() * 8, pz, { vy: 1.2, size: 0.12, life: 1.4, alpha: 0.7, rise: 1.2, color: [1.0, 0.86, 0.6] });
    }
    if (S.rescueT >= 3.6 && S.rescuing) rescueTwist();
  }
  function rescueTwist() {
    S.rescuing = false; S.rescueT = 0; S.installed = true;
    document.body.classList.remove("rescuing");
    if (IS_TOUCH && S.mode === "playing") D.touch.classList.remove("hidden");
    camera.fov = 72; camera.updateProjectionMatrix();
    player.x = 0.9; player.y = -4.2; player.z = 15.0; player.yaw = 0.05; player.pitch = 0.12; player.vx = 0; player.vy = 0; player.vz = 0;
    player.invuln = 1.2;
    S.story = 2; S.objDirty = true; refreshObjective();
    hideBanner();
    dismissRadio();
    queueRadio("quarantine_fire", 0.7);
    A.sfx("alarm");
    showBanner("RESCUE LOST", "THE SKY FIRED BACK", "Something shot the relief ship out of orbit. Find out what is guarding this planet.", "amber", 5200);
    S.zoneId = ""; S.zoneCheck = 0.05;
    if (world.pod && world.pod.beamGroup) world.pod.beamGroup.visible = false;
    if (world.pod && world.pod.lampMat) world.pod.lampMat.color.setHex(0x62efff);
    A.setPaused(false); syncAudioPause(); saveGame(); updateHud(0);
  }
  function launchRocket() {
    if (!activePlay() || rocketCount() < 4 || !S.flags.cured || !S.flags.atlas || S.launching) return false;
    S.launching = true; S.launchT = 0;
    if (S.riding) { var rv = S.vehicles[S.riding]; if (rv) { rv.x = player.x; rv.y = player.y; rv.z = player.z; rv.yaw = player.yaw; } S.riding = null; }
    if (S.buildMode) toggleBuild(false);
    player.vx = player.vy = player.vz = 0; clearInputs(); releasePointerLock();
    D.touch.classList.add("hidden"); document.body.classList.add("rescuing");
    D.prompt.classList.add("hidden"); D.scanLabel.classList.add("hidden"); D.scanRing.classList.add("hidden");
    S.target = null; S.scanCand = null; S.scan.progress = 0; S.scan.id = ""; S.scan.doneT = 0;
    dismissRadio();
    var pad = X.site("pad");
    if (worldExp && X.setRocketStage) X.setRocketStage(worldExp, 4);
    env.bubbles.burst(pad.x, X.siteY(pad) + 2, pad.z, 30, { spread: 4, size: 0.24, life: 2.2, color: [0.8, 0.95, 1.0] });
    A.sfx("launch");
    showBanner("LIFTOFF", "ESCAPE ROCKET", "Hold on. The reef falls away below you.", "amber", 4200);
    S.objDirty = true; refreshObjective(); updateHud(0); updateScanUI();
    return true;
  }
  function updateLaunch(dt) {
    S.launchT += dt;
    if (S.launchT > 0.6 && worldExp && worldExp.rocketFlame) worldExp.rocketFlame.visible = true;
    if (S.launchT >= 6.0 && !S.victoryShown) showVictory();
  }
  function showVictory() {
    if (S.victoryShown) return;
    S.victoryShown = true; S.rescuing = false; S.launching = false; S.installed = true;
    var scans = scanCount(), bpN = Object.keys(X.BLUEPRINTS).filter(function (k) { return S.bp[k]; }).length;
    A.sfx("rescue");
    var newBest = recordBest();
    var bestTime = S.best ? fmtTime(S.best.time) : fmtTime(S.playTime);
    clearSave();
    D.vicTime.textContent = fmtTime(S.playTime);
    D.vicScans.textContent = scans + " / " + SPECIES.length;
    D.vicGear.textContent = bpN + " / " + Object.keys(X.BLUEPRINTS).length;
    D.vicCells.textContent = "4 / 4";
    D.vicBest.textContent = newBest ? "New best escape! " + fmtTime(S.playTime) + (scans === SPECIES.length ? " · full field log" : "") : "Best escape: " + bestTime;
    D.vicTag.textContent = "The Escape Rocket climbs out of the quarantine field and the stars come out. Kestrel Reef shrinks below: its camps, its trenches, its Bloom — and the whole living reef you are leaving behind. You found the cure. You got out. You beat Driftdeep.";
    if (worldExp && worldExp.rocketFlame) { worldExp.rocketFlame.visible = false; if (worldExp.rocket) { var vpd = X.site("pad"); worldExp.rocket.position.set(vpd.x, X.siteY(vpd), vpd.z); } }
    document.body.classList.remove("rescuing", "dead");
    hideBanner();
    setMode("victory");
    refreshTitle();
  }
  function diveAgain() {
    resetRun(true, false);
    enterPlaying(true);
    return true;
  }
  function victoryToTitle() {
    S.started = false;
    setMode("title");
    refreshTitle();
    A.sfx("uiBack");
  }

  /* ------------------------------------------------------------ fabricator, log, crafting */
  var ISLE_FLAGS = { islesignal: "relay", islewreck: "wreck", isletower: "survey", islegull: "gull", isleskerry: "skerry" };
  function recBuilt(rec) {
    if (rec.kind === "battery") return !!S.batteryCrafted;
    if (rec.kind === "radio") return !!S.flags.radioBuilt;
    if (rec.kind === "gear") return !!S.gear[rec.id];
    if (rec.kind === "vehicle") return !!(S.vehicles[rec.id] && S.vehicles[rec.id].built);
    if (rec.kind === "rocket") return !!S.flags[rec.id];
    if (rec.kind === "cure") return !!S.flags.cured;
    return false;
  }
  function recLocked(rec) {
    if (rec.bp && !S.bp[rec.bp]) return X.BLUEPRINTS[rec.bp] ? "Blueprint: " + X.BLUEPRINTS[rec.bp].name + " (" + X.BLUEPRINTS[rec.bp].from + ")" : "Blueprint needed";
    if (rec.needFlags) for (var fk in rec.needFlags) if (!S.flags[fk]) return rec.needFlags[fk];
    if (rec.kind === "cure" && !S.flags.bloom) return "Needs the Bloom sample from Ember Hollow";
    return "";
  }
  function renderFab() {
    if (!D.fabGrid) return;
    D.fabWallet.innerHTML = RES_KEYS.map(function (k) {
      return '<span class="wallet-chip" data-res="' + k + '">' + ICONS[k] + '<span>' + S.resources[k] + '</span></span>';
    }).join("");
    var html = "";
    X.RES_CAT.forEach(function (cat) {
      var list = RECIPES.filter(function (r) { return r.cat === cat; });
      if (!list.length) return;
      html += '<div class="fab-cat"><h3 class="fab-cat-title">' + cat + '</h3><div class="fab-cat-grid">';
      list.forEach(function (rec) {
        var built = recBuilt(rec), lock = built ? "" : recLocked(rec);
        var cellsOk = S.cells >= (rec.needCells || 0);
        var can = !built && !lock && cellsOk, costs = "";
        RES_KEYS.forEach(function (k) {
          if (rec.cost[k] == null) return;
          var ok = S.resources[k] >= rec.cost[k];
          if (!ok) can = false;
          costs += '<span class="cost-chip ' + (ok ? "ok" : "no") + '">' + ICONS[k] + '<b>' + S.resources[k] + '/' + rec.cost[k] + '</b>' + RES_LABEL[k] + '</span>';
        });
        var label = built ? (rec.kind === "battery" ? "Battery built" : (rec.kind === "item" ? "Crafted" : "Built")) : (lock ? "Locked" : (!cellsOk ? "Need " + rec.needCells + " cells" : (can ? (rec.kind === "battery" ? "Build battery" : (rec.kind === "item" ? "Craft +1" : "Craft")) : "Need materials")));
        html += '<article class="fab-card ' + (built ? "built" : "") + ' ' + (rec.kind === "battery" || rec.kind === "rocket" || rec.kind === "cure" ? "battery" : "") + (lock ? " blueprint-locked" : "") + '">' +
          '<div class="fab-ic">' + (ICONS[rec.id] || '') + '</div><h3>' + rec.name + '</h3><p class="fab-tag">' + rec.tag + '</p>' +
          '<p class="fab-desc">' + rec.desc + '</p>' +
          (lock ? '<p class="fab-lock">' + lock + '</p>' : '') +
          '<div class="fab-bottom"><div class="cost-row">' + costs + '</div>' +
          '<button class="craft-btn ' + (built ? "done" : (can ? "" : "off")) + '" type="button" data-craft="' + rec.id + '" ' + (built || !can ? "disabled" : "") + '>' + label + '</button></div></article>';
      });
      html += '</div></div>';
    });
    D.fabGrid.innerHTML = html;
    D.fabCellsLine.textContent = "Energy Cells " + S.cells + " / 2 · Rocket " + rocketCount() + " / 4";
    D.fabCellsLine.classList.toggle("full", S.cells >= 2);
  }

  function setLogTab(tab) {
    S.logTab = tab || "life";
    if (D.logTabs) Array.prototype.forEach.call(D.logTabs.querySelectorAll("[data-logtab]"), function (b) { b.classList.toggle("on", b.getAttribute("data-logtab") === S.logTab); });
    if (D.logScans) D.logScans.classList.toggle("hidden", S.logTab !== "life");
    if (D.logStory) D.logStory.classList.toggle("hidden", S.logTab !== "story");
    if (D.logBp) D.logBp.classList.toggle("hidden", S.logTab !== "bp");
  }
  function renderLog(tab) {
    if (!D.logScans) return;
    setLogTab(tab || S.logTab || "life");
    D.logScanCount.textContent = scanCount() + " / " + SPECIES.length;
    D.logScans.innerHTML = SPECIES.map(function (sp) {
      var sc = !!S.scans[sp.id];
      return '<article class="spec-card ' + (sc ? "" : "locked") + '"><div class="spec-ic">' + (ICONS[sp.id] || '') + '</div><h3>' + sp.name + '</h3>' +
        '<span class="spec-zone">' + (sc ? sp.zone : "Habitat unknown") + '</span>' +
        '<span class="spec-trait">' + (sc ? sp.trait : "Unscanned") + '</span>' +
        '<p class="spec-note">' + (sc ? sp.note : "No dossier yet. Aim at this creature on the reef and hold K or right click until the ring fills.") + '</p></article>';
    }).join("");
    if (D.logStory) {
      var st = X.STAGES[clamp(S.story, 0, X.STAGES.length - 1)];
      var sh = '<div class="log-stage"><span class="eyebrow">STAGE ' + (S.story + 1) + ' OF ' + X.STAGES.length + ' · ' + st.title + '</span><p>' + st.line + '</p></div><h3 class="log-sub">Radio &amp; data logs</h3>';
      if (!S.radioLog.length) sh += '<p class="small-note">No messages logged yet. Keep the lifepod beacon alive.</p>';
      S.radioLog.slice().reverse().forEach(function (id) {
        var r = X.RADIO[id]; if (!r) return;
        sh += '<article class="radio-entry"><span>' + r.speaker + '</span><b>' + r.title + '</b><p>' + r.text + '</p></article>';
      });
      D.logStory.innerHTML = sh;
    }
    if (D.logBp) {
      D.logBp.innerHTML = Object.keys(X.BLUEPRINTS).map(function (k) {
        var b = X.BLUEPRINTS[k], got = !!S.bp[k], prog = "";
        if (b.frags) prog = " · fragments " + fragsFoundFor(k) + "/" + b.frags;
        return '<article class="bp-card ' + (got ? "got" : "locked") + '"><span>' + (got ? "UNLOCKED" : "LOCKED") + '</span><h3>' + b.name + '</h3><p>' + b.desc + '</p><small>' + (got ? "Unlocked: " + b.from : (b.frags ? "Scan: " + b.from + " · " + fragsFoundFor(k) + "/" + b.frags + " found" : "Find: " + b.from)) + prog + '</small></article>';
      }).join("");
    }
    var gearNames = [];
    GEAR_KEYS.forEach(function (k) { if (S.gear[k]) gearNames.push(k); });
    if (S.flags.radioBuilt) gearNames.push("long-range radio");
    var notes = [
      "Stage: " + storyTitle() + ".",
      "Energy Cells secured: " + S.cells + " / 2.",
      S.flags.radioBuilt ? "Long-Range Radio: listening." : "Long-Range Radio: not built.",
      "Gear built: " + (gearNames.length ? gearNames.join(", ") : "nothing yet") + ".",
      "Rocket parts: " + rocketCount() + " / 4 · Blueprints: " + Object.keys(X.BLUEPRINTS).filter(function (k) { return S.bp[k]; }).length + " / " + Object.keys(X.BLUEPRINTS).length + ".",
      "Infection: " + (S.infected ? (S.flags.cured ? "cured" : Math.round(S.infection) + "% Bloom") : "none") + ".",
      "Blueprint fragments scanned: " + Object.keys(S.frags).filter(function (k) { return S.frags[k] && fragById(k); }).length + " / " + X.FRAGMENTS.length + ". Signal beacons placed: " + S.beacons.length + ".",
      "Caches read: " + X.SITES.filter(function (s) { return s.kind === "cache" && S.flags["read_" + s.id]; }).length + " / " + X.SITES.filter(function (s) { return s.kind === "cache"; }).length + " · Islands read: " + Object.keys(ISLE_FLAGS).filter(function (id) { return !!S.flags[ISLE_FLAGS[id]]; }).length + " / " + Object.keys(ISLE_FLAGS).length + " · Habitat rooms: " + S.bases.filter(function (b) { return b.t === "room"; }).length + ".",
      "Dive time so far: " + fmtTime(S.playTime) + "."
    ];
    D.logNotes.innerHTML = notes.map(function (n) { return "<li>" + n + "</li>"; }).join("");
  }

  function craftRecipe(id) {
    var rec = null;
    for (var i = 0; i < RECIPES.length; i++) if (RECIPES[i].id === id) rec = RECIPES[i];
    if (!rec) return false;
    if (recBuilt(rec)) return false;
    var lock = recLocked(rec);
    if (lock) { A.sfx("deny"); toast(lock, "amber"); return false; }
    if (rec.needCells && S.cells < rec.needCells) {
      A.sfx("deny"); toast("The Beacon Battery needs both Energy Cells (" + S.cells + "/2).", "amber"); return false;
    }
    for (var k in rec.cost) if (S.resources[k] < rec.cost[k]) {
      A.sfx("deny"); toast("Not enough materials for " + rec.name + ".", "amber"); return false;
    }
    for (var k2 in rec.cost) S.resources[k2] -= rec.cost[k2];
    if (rec.kind === "battery") S.batteryCrafted = true;
    else if (rec.kind === "gear") {
      S.gear[rec.id] = true;
      if (rec.id === "tank") { player.maxO2 = 160; player.o2 = clamp(player.o2 + 60, 0, 160); popup("+60 O2", "amber"); }
      else if (rec.id === "tank2") { player.maxO2 = 300; player.o2 = clamp(player.o2 + 140, 0, 300); popup("+140 O2", "amber"); }
    } else if (rec.kind === "radio") {
      S.flags.radioBuilt = true; S.gear.radio = true;
      queueRadio("radio_online", 0.7);
      if (S.story < 3) setStory(3);
    } else if (rec.kind === "vehicle") {
      var vx = rec.id === "skiff" ? 6.8 : rec.id === "rig" ? -7.4 : 0.4, vz = rec.id === "goliath" ? 27.5 : 16.2;
      spawnVehicle(rec.id, vx, vz, rec.id === "skiff" ? 0.4 : rec.id === "rig" ? -0.4 : 0.04);
      showBanner("VEHICLE READY", rec.id === "skiff" ? "SKIFF SUBMERSIBLE" : rec.id === "rig" ? "RIG EXOSUIT" : "GOLIATH MOBILE BASE", rec.id === "skiff" ? "It floats beside the lifepod. Swim to it and press E to pilot." : rec.id === "rig" ? "A heavy suit waits beside the lifepod. Press E to climb in." : "Wait south of the lifepod. Board it with E — press G inside to open the fabricator.", "amber", 4600);
    } else if (rec.kind === "rocket") {
      S.flags[rec.id] = true; S.rocketStage = rocketCount();
      if (worldExp && X.setRocketStage) X.setRocketStage(worldExp, S.rocketStage);
      if (S.rocketStage >= 4) { toast("All four rocket parts are built. Get to the pad on Launch Cay, south of the lifepod.", "mint"); }
    } else if (rec.kind === "cure") {
      S.infected = false; S.infection = 0; S.flags.cured = true;
      A.sfx("cure"); popup("BLOOM CURED", "mint big");
      queueRadio("cured", 0.5);
      if (S.story < 12) setStory(12, true);
    } else if (rec.kind === "item") {
      S.items[rec.item] = clamp((S.items[rec.item] || 0) + 1, 0, 9);
      popup("+1 " + rec.name.toUpperCase(), "amber");
    }
    S.objDirty = true; S.gearDirty = true;
    A.sfx("craft");
    if (rec.kind !== "item") popup("CRAFTED", "amber big");
    toast("Crafted: " + rec.name, "mint");
    env.bubbles.burst(player.x, player.y - 0.35, player.z - 0.5, 9, { spread: 1.2, size: 0.16, life: 1.3, color: [0.7, 0.98, 1.0] });
    if (rec.kind === "battery") showBanner("FABRICATOR COMPLETE", "BEACON BATTERY READY", "Carry it to the lifepod antenna console and install it.", "amber", 4300);
    refreshGearRow(); refreshObjective();
    if (S.mode === "fabricator") renderFab();
    updateHud(0);
    saveGame();
    return true;
  }

  /* ------------------------------------------------------------ collecting & interactions */
  function bumpChip(res) {
    var chip = D.resRow ? D.resRow.querySelector('.res-chip[data-res="' + res + '"]') : null;
    if (!chip) return;
    chip.classList.remove("bump"); void chip.offsetWidth; chip.classList.add("bump");
  }
  function collectNode(id) {
    var node = null;
    for (var i = 0; i < worldNodes.list.length; i++) if (worldNodes.list[i].id === id) node = worldNodes.list[i];
    if (!node || node.taken) return false;
    node.taken = true; S.takenNodes[node.id] = true;
    S.resources[node.res] = clamp(S.resources[node.res] + 1, 0, 99);
    worldNodes.hide(node.id); worldNodes.update(S.vt);
    bumpChip(node.res); popup("+1 " + node.label, node.res === "scrap" ? "amber" : "");
    A.sfx("pickup");
    env.bubbles.burst(node.x, node.y, node.z, 6, { spread: 1.1, size: 0.15, life: 1.2, color: node.res === "scrap" ? [1.0, 0.8, 0.5] : [0.6, 0.96, 1.0] });
    S.target = null; refreshObjective(); updateHud(0); saveGame();
    return true;
  }
  function collectCell(id) {
    if (S.cellTaken[id]) return false;
    var cell = null, c = DW.CELL_POS[id];
    for (var i = 0; i < world.cells.length; i++) if (world.cells[i].id === id) cell = world.cells[i];
    S.cellTaken[id] = true; S.cells = cellCountFrom(S.cellTaken);
    if (cell) { cell.taken = true; cell.group.visible = false; }
    A.sfx("cellGet");
    env.bubbles.burst(c.x, c.y, c.z, 18, { spread: 2.2, size: 0.22, life: 1.7, color: [0.62, 0.95, 1.0] });
    popup("ENERGY CELL SECURED", "amber big");
    if (S.cells >= 2) showBanner("CELL SECURED", "BOTH ENERGY CELLS", "You have what the beacon needs. Return to the lifepod and craft the Beacon Battery.", "amber", 4300);
    else showBanner("CELL SECURED", "ENERGY CELL " + S.cells + " OF 2", "One remains. Its signal is in the trench wreck, far to the north.", "amber", 4300);
    S.objDirty = true; refreshObjective(); updateHud(0); saveGame();
    return true;
  }

  function camForward() {
    var cp = Math.cos(player.pitch);
    return { x: -Math.sin(player.yaw) * cp, y: Math.sin(player.pitch), z: -Math.cos(player.yaw) * cp };
  }
  function aimScore(px, py, pz, f) {
    var dx = px - player.x, dy = py - player.y, dz = pz - player.z;
    var dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
    return { dist: dist, dot: (dx * f.x + dy * f.y + dz * f.z) / dist };
  }
  function sitePrompt(s) {
    if (s.kind === "seabase") return S.flags["camp_" + s.id] ? { label: "Read " + s.name + " terminal (read)", type: "site", id: s.id } : { label: "Read " + s.name + " terminal", type: "site", id: s.id };
    if (s.kind === "relay") return { label: S.flags.relay ? "Inspect Signal Isle relay (aligned)" : (S.flags.camp_seabase1 && S.flags.camp_seabase2 && S.flags.camp_seabase3 ? "Realign the Signal Isle relay" : "Signal Isle relay (dead)"), type: "site", id: s.id };
    if (s.kind === "wreck") return { label: S.flags.wreck ? "Inspect Vantage bow salvage (read)" : (S.flags.relay ? "Salvage the Vantage bow terminal" : "Vantage bow salvage (locked)"), type: "site", id: s.id };
    if (s.kind === "survey") return { label: S.flags.survey ? "Inspect survey mast (read)" : (S.flags.wreck ? "Read the Tower Rock survey mast" : "Survey mast (no power)"), type: "site", id: s.id };
    if (s.kind === "gull") return { label: S.flags.gull ? "Inspect Gull Atoll supply crate (empty)" : "Open Gull Atoll supply crate", type: "site", id: s.id };
    if (s.kind === "skerry") return { label: S.flags.skerry ? "Inspect Pale Skerry cairn (read)" : "Inspect Pale Skerry cairn", type: "site", id: s.id };
    if (s.kind === "lab") {
      var lf = s.flag || s.id;
      if (S.flags[lf]) return { label: "Inspect " + s.name.toLowerCase() + " (read)", type: "site", id: s.id };
      if (!S.flags.vault || (s.need && s.need !== "vault" && !S.flags[s.need])) return { label: s.name + " (sealed)", type: "site", id: s.id };
      return { label: "Read the " + s.name.toLowerCase() + " terminal", type: "site", id: s.id };
    }
    if (s.kind === "vault") {
      if (s.flag === "atlas") return { label: S.flags.atlas ? "Inspect the Atlas (read)" : (S.flags.cured ? "Read the Atlas terminal" : "The Atlas sleeps (cure the Bloom first)"), type: "site", id: s.id };
      return { label: S.flags.vault ? "Inspect the vault terminal" : (S.story >= 7 ? "Read the Precursor terminal" : "Sealed Precursor vault"), type: "site", id: s.id };
    }
    if (s.kind === "bloom") return { label: S.flags.bloom ? "Inspect the Bloom" : ((S.flags.core || S.story >= 11) ? "Collect the Bloom sample" : "The Bloom (dormant)"), type: "site", id: s.id };
    if (s.kind === "pad") return { label: rocketCount() >= 4 ? (S.flags.cured && S.flags.atlas ? "LAUNCH THE ESCAPE ROCKET" : "Rocket pad (launch locked)") : "Rocket pad (" + rocketCount() + "/4 parts)", type: "site", id: s.id };
    if (s.kind === "cache") return { label: S.flags["read_" + s.id] ? "Inspect the cache terminal (read)" : "Read the Precursor cache terminal", type: "site", id: s.id };
    return null;
  }
  function cellBlocked(cx, cy, cz) {
    /* a wreck collider between the diver and the cell hides it until you swim round to the open hold */
    var dx = cx - player.x, dz = cz - player.z, l2 = dx * dx + dz * dz || 0.0001;
    for (var i = 0; i < world.colliders.length; i++) {
      var c = world.colliders[i];
      if (!c.wreck) continue;
      if (cy < c.yMin - 0.3 || cy > c.yMax + 0.3) continue;
      var t = clamp(((c.x - player.x) * dx + (c.z - player.z) * dz) / l2, 0, 1);
      var px = player.x + dx * t, pz = player.z + dz * t;
      if (Math.hypot(px - c.x, pz - c.z) < c.r * 0.96) return true;
    }
    return false;
  }
  function findInteraction() {
    if (!activePlay() || S.riding || S.buildMode || S.hab) return null;
    var f = camForward(), i, best = null, bestScore = 1e9;
    function consider(t, px, py, pz, range, dotMin, close, weight, bonus) {
      var a = aimScore(px, py, pz, f);
      if (a.dist > range) return;
      if (!(a.dot >= dotMin || a.dist <= close)) return;
      var score = a.dist - a.dot * (weight || 2.0) + (bonus || 0);
      if (score < bestScore) { bestScore = score; best = t; }
    }
    /* energy cells first when aimed at — but not through a solid wreck hull */
    var order = ["cargo", "trench"];
    for (i = 0; i < order.length; i++) {
      var id = order[i]; if (S.cellTaken[id]) continue;
      var c = DW.CELL_POS[id];
      if (cellBlocked(c.x, c.y, c.z)) continue;
      consider({ type: "cell", id: id, label: "Take Energy Cell" }, c.x, c.y + 0.05, c.z, 5.6, 0.7, 2.4, 2.2, -0.4);
    }
    /* salvage nodes */
    for (i = 0; i < worldNodes.list.length; i++) {
      var n = worldNodes.list[i]; if (n.taken) continue;
      consider({ type: "node", id: n.id, label: "Collect " + n.label }, n.x, n.y, n.z, 4.8, 0.42, 2.15, 1.6, 0);
    }
    /* loose shiny salvage (Cinder Stalkers like to snatch it) */
    for (i = 0; i < X.LOOSE.length; i++) {
      var lo = X.LOOSE[i]; if (S.loose[lo.id]) continue;
      var ex = extras(); if (ex && ex.loose[lo.id] && ex.loose[lo.id].visible === false) continue;
      consider({ type: "loose", id: lo.id, label: "Collect Shiny Salvage" }, lo.x, lo.y, lo.z, 4.8, 0.4, 2.2, 1.9, 0.2);
    }
    /* island pickups: beach fibre, scrap and rich finds */
    for (i = 0; i < X.SURF_NODES.length; i++) {
      var sn = X.SURF_NODES[i]; if (S.surfTaken[sn.id]) continue;
      consider({ type: "surf", id: sn.id, label: "Collect " + (X.PICK_LABEL[sn.res] || sn.res) }, sn.x, sn.y + 0.15, sn.z, 4.2, 0.3, 1.9, 1.6, 0.15);
    }
    /* story sites: survivor camps, the vault, the Bloom, the caches and the rocket pad */
    for (i = 0; i < X.SITES.length; i++) {
      var s = X.SITES[i];
      var pr = sitePrompt(s); if (!pr) continue;
      var sy = X.siteY(s) + (s.kind === "bloom" ? 2.6 : s.kind === "vault" ? 3.2 : 1.4);
      consider(pr, s.x, sy, s.z, s.r + 2.6, 0.12, s.r * 0.62, 2.0, -0.9);
    }
    /* built base fabricators and med stations */
    for (i = 0; i < S.bases.length; i++) {
      var b = S.bases[i];
      if (b.t === "fab") consider({ type: "basefab", label: "Use Fabricator" }, b.x, b.y + 1.7, b.z, 4.4, 0.25, 2.8, 2.0, 0.2);
      else if (b.t === "med") consider({ type: "basemed", label: "Use Med Station" }, b.x, b.y + 1.3, b.z, 4.4, 0.25, 2.8, 2.0, 0.2);
      else if (b.t === "room") consider({ type: "habit", id: String(i), label: "Enter Habitat" }, b.x, b.y + 1.3, b.z, 5.2, 0.08, 3.8, 2.0, 0.0);
    }
    /* vehicles */
    VEH_KEYS.forEach(function (kind) {
      var v = S.vehicles[kind]; if (!v.built || S.riding) return;
      consider({ type: "veh", id: kind, label: (kind === "goliath" ? "Board " : "Pilot ") + (kind === "skiff" ? "Skiff" : kind === "rig" ? "Rig Exosuit" : "Goliath") }, v.x, v.y + 0.4, v.z, kind === "goliath" ? 8.2 : 5.6, 0.2, kind === "goliath" ? 5.4 : 3.6, 2.0, 0.1);
    });
    /* consoles on the lifepod */
    var fab = DW.STATIONS.fab, ant = DW.STATIONS.antenna;
    var df = dist3(player.x, player.y, player.z, fab.x, fab.y, fab.z);
    var da = dist3(player.x, player.y, player.z, ant.x, ant.y, ant.z);
    if (df < 4.1) consider({ type: "fab", label: "Use Fabricator" }, fab.x, fab.y, fab.z, 4.1, -2, 4.1, 0, 0.15);
    if (da < 4.1) {
      if (S.batteryCrafted && !S.installed) consider({ type: "antenna", label: "Install Beacon Battery" }, ant.x, ant.y, ant.z, 4.1, -2, 4.1, 0, 0.15);
      else consider({ type: "antenna", label: "Inspect Antenna Console" }, ant.x, ant.y, ant.z, 4.1, -2, 4.1, 0, 0.4);
    }
    return best;
  }
  function updateInteractions() {
    if (!activePlay()) {
      if (S.target) { S.target = null; if (D.prompt) D.prompt.classList.add("hidden"); }
      return;
    }
    var t = null;
    if (S.lockerBase >= 0) t = null;
    else if (S.hab) {
      var hs = findHabTarget();
      t = hs ? { type: "hab", id: hs.id, label: hs.label, station: hs } : null;
    }
    else if (S.riding) t = { type: "exitveh", label: "Leave the " + (S.riding === "skiff" ? "Skiff" : S.riding === "rig" ? "Rig" : "Goliath") + (S.riding === "goliath" ? " · G fabricator" : "") };
    else if (S.buildMode) t = { type: "build", label: "Place " + X.BASE_TYPES[S.buildSel].name };
    else t = findInteraction();
    S.target = t;
    if (t) { setCls(D.prompt, "hidden", false); setTxt(D.promptTxt, t.label); }
    else setCls(D.prompt, "hidden", true);
  }
  function grantRes(map) {
    for (var k in map) { S.resources[k] = clamp((S.resources[k] || 0) + map[k], 0, 99); bumpChip(k); }
  }
  function interactSite(id) {
    var s = X.site(id); if (!s) return false;
    if (s.kind === "seabase") {
      var fl = "camp_" + id;
      if (!S.flags[fl]) {
        S.flags[fl] = true;
        queueRadio(s.log, 0.25);
        if (s.bp) unlockBlueprint(s.bp);
        A.sfx("unlock");
        var n = 0; ["seabase1", "seabase2", "seabase3"].forEach(function (k) { if (S.flags["camp_" + k]) n++; });
        if (n >= 3) {
          queueRadio("camps_done", 13);
          setStory(4);
        } else toast(s.name + " terminal read (" + n + "/3). Blueprint saved.", "mint");
        S.objDirty = true; refreshObjective(); saveGame(); updateHud(0);
        return true;
      }
      toast(s.name + " terminal already read.", ""); return false;
    }
    if (s.kind === "relay" || s.kind === "wreck" || s.kind === "survey" || s.kind === "gull" || s.kind === "skerry") {
      var key = ISLE_FLAGS[id] || s.kind;
      if (S.flags[key]) { toast(s.name + " is already read.", ""); return false; }
      if (s.kind === "relay" && !(S.flags.camp_seabase1 && S.flags.camp_seabase2 && S.flags.camp_seabase3)) { A.sfx("deny"); toast("The relay is dead. Read the three survivor camps first.", "amber"); return false; }
      if (s.kind === "wreck" && !S.flags.relay) { A.sfx("deny"); toast("The salvage terminal is locked down. Realign the Signal Isle relay first.", "amber"); return false; }
      if (s.kind === "survey" && !S.flags.wreck) { A.sfx("deny"); toast("The survey mast has no power. Salvage the Vantage bow first.", "amber"); return false; }
      S.flags[key] = true;
      if (s.kind === "gull") grantRes({ fiber: 2, scrap: 2, quartz: 2 });
      if (s.kind === "skerry") grantRes({ ion: 1, fiber: 1 });
      if (s.bp) unlockBlueprint(s.bp);
      queueRadio(s.log, 0.25);
      A.sfx("unlock");
      popup(s.kind === "relay" ? "RELAY ALIGNED" : s.kind === "gull" ? "SUPPLY CRATE OPENED" : s.kind === "skerry" ? "CAIRN OPENED" : s.kind === "wreck" ? "FLIGHT RECORDER READ" : "SURVEY COMPLETE", "amber big");
      if (s.kind === "relay" && S.story < 5) setStory(5);
      else if (s.kind === "wreck" && S.story < 6) setStory(6);
      else if (s.kind === "survey" && S.story < 7) setStory(7);
      S.objDirty = true; refreshObjective(); saveGame(); updateHud(0);
      return true;
    }
    if (s.kind === "lab") {
      var lf = s.flag || s.id;
      if (!S.flags[lf]) {
        if (!S.flags.vault) { A.sfx("deny"); toast("This Warden site is sealed. Read the Precursor Vault first.", "amber"); return false; }
        if (s.need && s.need !== "vault" && !S.flags[s.need]) { A.sfx("deny"); toast(s.need === "lab" ? "A nearer Warden site is still sealed. Read the Sunken City lab first." : "A nearer Warden site is still sealed. Fetch the Warden Lens from Glass Reef first.", "amber"); return false; }
        S.flags[lf] = true;
        if (s.bp) unlockBlueprint(s.bp);
        if (s.grant) grantRes(s.grant);
        queueRadio(s.log, 0.25);
        A.sfx("unlock"); popup(s.name + " READ", "amber big");
        if (lf === "lab" && S.story < 9) setStory(9);
        else if (lf === "lens" && S.story < 10) setStory(10);
        else if (lf === "core" && S.story < 11) setStory(11);
        S.objDirty = true; refreshObjective(); saveGame(); updateHud(0);
        return true;
      }
      toast(s.name + " is already read.", ""); return false;
    }
    if (s.kind === "vault") {
      if (s.flag === "atlas") {
        if (!S.flags.atlas) {
          if (!S.flags.cured) { A.sfx("deny"); toast("The Atlas sleeps. Cure the Bloom before you wake it.", "amber"); return false; }
          S.flags.atlas = true;
          if (s.bp) unlockBlueprint(s.bp);
          queueRadio(s.log, 0.25);
          setStory(13);
          A.sfx("alarm"); popup("THE ATLAS WAKES", "amber big");
          env.bubbles.burst(player.x, player.y, player.z, 18, { spread: 2.4, size: 0.2, life: 1.6, color: [0.8, 0.7, 1.0] });
          S.objDirty = true; refreshObjective(); saveGame(); updateHud(0);
          return true;
        }
        toast("The Atlas hums softly. Its launch code is yours.", ""); return false;
      }
      if (S.story < 7 && !S.flags.vault) { A.sfx("deny"); toast("The vault is sealed. Follow the Tower Rock survey first.", "amber"); return false; }
      if (!S.flags.vault) {
        S.flags.vault = true; S.infected = true; S.infection = Math.max(S.infection, 12);
        queueRadio("vault_found", 0.3);
        setStory(8);
        A.sfx("alarm");
        env.bubbles.burst(player.x, player.y, player.z, 18, { spread: 2.4, size: 0.2, life: 1.6, color: [0.6, 0.98, 0.9] });
        S.objDirty = true; refreshObjective(); saveGame(); updateHud(0); return true;
      }
      toast("The vault hums softly. Its terminal shimmers.", ""); return false;
    }
    if (s.kind === "bloom") {
      if (!(S.flags.core || S.story >= 11)) { A.sfx("deny"); toast("The Bloom is not ready yet. Follow the Warden sites first.", "amber"); return false; }
      if (!S.flags.bloom) {
        S.flags.bloom = true;
        queueRadio("bloom_found", 0.25);
        A.sfx("unlock"); popup("BLOOM SAMPLE", "amber big");
        S.objDirty = true; refreshObjective(); saveGame(); updateHud(0);
        return true;
      }
      toast("The Bloom sample is already sealed.", ""); return false;
    }
    if (s.kind === "cache") {
      var cf = "read_" + s.id;
      if (!S.flags[cf]) {
        S.flags[cf] = true;
        if (s.grant) grantRes(s.grant);
        queueRadio(s.log, 0.25);
        if (s.bp) unlockBlueprint(s.bp);
        A.sfx("unlock"); popup(s.grant ? "CACHE OPENED · SUPPLIES" : "CACHE OPENED", "amber big");
        S.objDirty = true; refreshObjective(); saveGame(); updateHud(0);
        return true;
      }
      toast(s.name + " cache already read.", ""); return false;
    }
    if (s.kind === "pad") {
      if (rocketCount() >= 4 && S.flags.cured && S.flags.atlas) { launchRocket(); return true; }
      A.sfx("deny");
      toast(rocketCount() < 4 ? "Rocket parts built: " + rocketCount() + "/4. Fabricate them at any fabricator." : (!S.flags.cured ? "Take the Panacea before you leave." : "Read the Atlas in Abyss Gate to unlock the launch."), "amber");
      return false;
    }
    return false;
  }
  function doInteract() {
    if (!activePlay()) return false;
    if (S.lockerBase >= 0) return false;
    if (S.hab) return habInteract();
    if (S.riding) return exitVehicle(false);
    if (S.buildMode) return placeBase();
    updateInteractions();
    var t = S.target;
    if (!t) {
      /* forgiving fallback: nearest station if the player is right beside it */
      var fab = DW.STATIONS.fab, ant = DW.STATIONS.antenna;
      var df = dist3(player.x, player.y, player.z, fab.x, fab.y, fab.z), da = dist3(player.x, player.y, player.z, ant.x, ant.y, ant.z);
      if (df < 3.9) t = { type: "fab" }; else if (da < 3.9) t = { type: "antenna" }; else return false;
    }
    if (t.type === "node") return collectNode(t.id);
    if (t.type === "surf") return collectSurf(t.id);
    if (t.type === "cell") return collectCell(t.id);
    if (t.type === "site") return interactSite(t.id);
    if (t.type === "veh") return enterVehicle(t.id);
    if (t.type === "habit") return enterHabitat(parseInt(t.id, 10));
    if (t.type === "loose") return collectLoose(t.id);
    if (t.type === "basefab") { openFabricator(); return true; }
    if (t.type === "basemed") {
      if (player.hp >= 99.5) { toast("Health is already full.", ""); return false; }
      player.hp = 100; S.medCd = 12; A.sfx("heal"); popup("FULL HEAL", "mint");
      env.bubbles.burst(player.x, player.y, player.z, 8, { spread: 1.4, size: 0.15, life: 1.2, color: [0.6, 1.0, 0.9] });
      updateHud(0); saveGame(); return true;
    }
    if (t.type === "fab") { openFabricator(); return true; }
    if (t.type === "antenna") {
      if (S.batteryCrafted && !S.installed) return installBattery();
      if (S.rescuing) return false;
      if (!S.batteryCrafted) { toast("The antenna is dead. Build a Beacon Battery at the Fabricator.", "amber"); A.sfx("deny"); return false; }
      toast("The beacon is already burning on the antenna.", ""); return false;
    }
    return false;
  }

  /* ------------------------------------------------------------ scanning */
  function findScanCandidate() {
    if (!activePlay() || S.hab) return null;
    var f = camForward(), best = null, bestScore = 1e9;
    function test(species, px, py, pz, radius, maxDist, holdDur, extra) {
      var dx = px - player.x, dy = py - player.y, dz = pz - player.z;
      var dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      /* while a scan is already running, keep a wider tracking cone on that species */
      var tracking = S.scan.id === species && S.scan.progress > 0.01 && (keys.KeyK || mouseScanHeld || touchAct.scan);
      var limD = maxDist || 15.5;
      if (dist > (tracking ? limD + 2.5 : limD) || dist < 0.02) return;
      var dot = (dx * f.x + dy * f.y + dz * f.z) / dist;
      if (dot <= 0.05) return;
      var ang = Math.acos(clamp(dot, -1, 1));
      var tol = Math.atan2(radius * (tracking ? 1.75 : 1.08), dist) + (tracking ? 0.11 : 0.06);
      if (ang < tol || dist < radius * 1.25) {
        var score = ang / tol + dist * 0.012;
        if (score < bestScore) {
          bestScore = score; best = { species: species, x: px, y: py, z: pz, dist: dist, dur: holdDur || 0 };
          if (extra) for (var k in extra) best[k] = extra[k];
        }
      }
    }
    var i;
    for (i = 0; i < creatures.sunfins.list.length; i++) { var s = creatures.sunfins.list[i]; if (s.mesh.visible) test("sunfin", s.pos.x, s.pos.y, s.pos.z, 2.6); }
    for (i = 0; i < creatures.rays.list.length; i++) { var r = creatures.rays.list[i]; if (r.group.visible) test("ray", r.pos.x, r.pos.y, r.pos.z, 2.9); }
    for (i = 0; i < creatures.jellies.list.length; i++) { var j = creatures.jellies.list[i]; if (j.group.visible) test("jelly", j.pos.x, j.pos.y, j.pos.z, 1.7); }
    for (i = 0; i < creatures.skitters.list.length; i++) { var k = creatures.skitters.list[i]; if (k.group.visible) test("skitter", k.pos.x, k.pos.y, k.pos.z, 1.3); }
    for (i = 0; i < dusk.length; i++) { var d = dusk[i]; if (d.model.group.visible && d.respawnT <= 0) test(d.kind, d.pos.x, d.pos.y, d.pos.z, d.kind === "leviathan" ? 6.6 : (d.kind === "stalker" ? 2.6 : 2.6)); }
    var ex = extras();
    if (ex) {
      for (i = 0; i < X.FRAGMENTS.length; i++) {
        var fr = X.FRAGMENTS[i]; if (S.frags[fr.id]) continue;
        var fg = ex.frags[fr.id]; if (!fg || !fg.visible) continue;
        test("frag:" + fr.id, fg.position.x, fg.position.y, fg.position.z, 1.25, 11.5, 1.35, { kind: "frag", fragId: fr.id, bp: fr.bp });
      }
    }
    return best;
  }
  function completeFragment(cand) {
    var fr = fragById(cand.fragId), bp = cand.bp, info = X.BLUEPRINTS[bp];
    if (!fr || S.frags[fr.id]) return false;
    S.frags[fr.id] = true;
    var ex = extras(); if (ex && ex.frags[fr.id]) ex.frags[fr.id].visible = false;
    var need = (info && info.frags) || 2, have = fragsFoundFor(bp);
    A.sfx("scanDone"); popup("FRAGMENT SCANNED", "amber big");
    env.bubbles.burst(fr.x, fr.y, fr.z, 10, { spread: 1.4, size: 0.16, life: 1.2, color: [0.7, 1.0, 0.95] });
    if (have >= need) unlockBlueprint(bp);
    else {
      showBanner("FRAGMENT SCANNED", (fr.label || "BLUEPRINT FRAGMENT").toUpperCase(), have + " / " + need + " for " + (info ? info.name : bp) + " · scan the rest with K", "amber", 4200);
      toast("Fragment logged (" + have + "/" + need + "): " + (info ? info.name : bp), "mint");
    }
    S.objDirty = true; refreshObjective(); saveGame();
    return true;
  }
  function completeScan(species) {
    if (S.scans[species]) return;
    S.scans[species] = true;
    var sp = null; for (var i = 0; i < SPECIES.length; i++) if (SPECIES[i].id === species) sp = SPECIES[i];
    A.sfx("scanDone");
    popup("DOSSIER LOGGED", "amber big");
    toast("Dossier logged: " + (sp ? sp.name : species), "mint");
    if (D.dossier && sp) {
      setTxt(D.dosName, sp.name); setTxt(D.dosTrait, sp.trait); setTxt(D.dosNote, sp.note);
      D.dossier.classList.remove("hidden", "show"); void D.dossier.offsetWidth; D.dossier.classList.add("show");
      if (S.dossierTimer) clearTimeout(S.dossierTimer);
      S.dossierTimer = setTimeout(function () { if (D.dossier) { D.dossier.classList.add("hidden"); D.dossier.classList.remove("show"); } }, 4600);
    }
    env.bubbles.burst(player.x, player.y - 0.4, player.z - 0.4, 8, { spread: 1.1, size: 0.15, life: 1.2, color: [0.7, 1.0, 0.95] });
    S.objDirty = true; refreshObjective();
    if (scanCount() === SPECIES.length) setTimeout(function () { toast("Field log complete — every reef species logged.", "amber"); }, 900);
    if (S.started && !S.dead && !S.rescuing) saveGame();
  }
  function updateScan(dt, vt) {
    if (!activePlay()) { S.scanCand = null; return; }
    if (S.scan.doneT > 0) {
      S.scan.doneT -= dt;
      if (S.scan.doneT <= 0) { S.scan.doneSpecies = null; S.scan.progress = 0; S.scan.id = ""; }
      S.scanCand = null; return;
    }
    var cand = findScanCandidate(); S.scanCand = cand;
    var held = !!(keys.KeyK || mouseScanHeld || touchAct.scan);
    var already = cand ? (cand.kind === "frag" ? !!S.frags[cand.fragId] : !!S.scans[cand.species]) : false;
    if (cand && !already && held) {
      if (S.scan.id !== cand.species) { S.scan.id = cand.species; S.scan.progress = 0; S.scanTickT = 0; }
      S.scan.progress += dt / (cand.dur || (cand.species === "leviathan" ? 2.5 : (cand.species === "stalker" ? 1.6 : 2.05)));
      S.scanTickT -= dt;
      if (S.scanTickT <= 0) { S.scanTickT = 0.27; A.sfx("scanTick"); }
      if (S.scan.progress >= 1) {
        var done = cand.species;
        if (cand.kind === "frag") completeFragment(cand); else completeScan(done);
        S.scan.id = ""; S.scan.progress = 1; S.scan.doneT = 1.0; S.scan.doneSpecies = done; S.scanCand = null;
      }
    } else {
      S.scan.progress = Math.max(0, S.scan.progress - dt * 1.6);
      if (S.scan.progress <= 0) S.scan.id = "";
    }
  }
  function updateScanUI() {
    if (!D.scanRing) return;
    var live = S.mode === "playing" || S.mode === "paused" || S.mode === "fabricator" || S.mode === "log";
    if (!live) { D.scanRing.classList.add("hidden"); D.scanLabel.classList.add("hidden"); D.centerUI.classList.remove("hasScan"); return; }
    var show = false, name = "", hint = "", logged = false, ringOn = false, prog = 0, doneShow = false;
    var fragCand = S.scanCand && S.scanCand.kind === "frag" ? S.scanCand : null;
    if (S.scan.doneT > 0 && S.scan.doneSpecies) {
      if (String(S.scan.doneSpecies).indexOf("frag:") === 0) {
        var frd = fragById(String(S.scan.doneSpecies).slice(5)), bpd = frd ? X.BLUEPRINTS[frd.bp] : null;
        show = true; logged = true; name = (bpd ? bpd.name : "Blueprint") + " fragment"; hint = "Blueprint data logged"; ringOn = true; prog = 1; doneShow = true;
      } else {
        var spd = null; for (var a = 0; a < SPECIES.length; a++) if (SPECIES[a].id === S.scan.doneSpecies) spd = SPECIES[a];
        show = true; logged = true; name = spd ? spd.name : ""; hint = "Dossier logged"; ringOn = true; prog = 1; doneShow = true;
      }
    } else if (fragCand) {
      var bpf = X.BLUEPRINTS[fragCand.bp];
      if (!S.frags[fragCand.fragId]) {
        show = true; name = (bpf ? bpf.name : "Blueprint") + " fragment";
        var scanningF = S.scan.id === fragCand.species && S.scan.progress > 0.008;
        prog = scanningF ? clamp(S.scan.progress, 0, 1) : 0; ringOn = scanningF;
        hint = scanningF ? "Scanning fragment… keep it centred" : (IS_TOUCH ? "Hold SCAN to read the fragment" : "Hold K / RMB to scan the fragment");
      }
    } else if (S.scanCand) {
      var sp = null; for (var b = 0; b < SPECIES.length; b++) if (SPECIES[b].id === S.scanCand.species) sp = SPECIES[b];
      if (sp && !S.scans[sp.id]) {
        show = true; name = sp.name;
        var scanning = S.scan.id === sp.id && S.scan.progress > 0.008;
        prog = scanning ? clamp(S.scan.progress, 0, 1) : 0; ringOn = scanning;
        hint = scanning ? "Scanning… keep it centred" : (IS_TOUCH ? "Hold SCAN to log it" : "Hold K / RMB to scan");
      }
    }
    if (show) {
      setTxt(D.scanName, name); setTxt(D.scanHint, hint);
      setCls(D.scanLabel, "hidden", false); setCls(D.scanLabel, "logged", logged);
    } else setCls(D.scanLabel, "hidden", true);
    setCls(D.centerUI, "hasScan", show);
    if (ringOn) {
      setCls(D.scanRing, "hidden", false);
      D.scanArc.style.strokeDashoffset = String(SCAN_C * (1 - prog));
      D.scanArc.style.stroke = doneShow ? "#74ffd4" : "";
    } else {
      setCls(D.scanRing, "hidden", true);
      D.scanArc.style.stroke = "";
    }
  }

  /* ------------------------------------------------------------ input & UI bindings */
  function applyLook(dx, dy) {
    var s = 0.0022 * S.settings.sensitivity;
    if (S.hab) {
      S.hab.yaw -= dx * s; S.hab.pitch = clamp(S.hab.pitch - dy * s * (S.settings.invert ? -1 : 1), -1.1, 1.1);
      S.hab.yaw = ((S.hab.yaw + PI) % TAU + TAU) % TAU - PI;
      return;
    }
    player.yaw -= dx * s;
    player.pitch = clamp(player.pitch - dy * s * (S.settings.invert ? -1 : 1), -1.25, 1.25);
    player.yaw = ((player.yaw + PI) % TAU + TAU) % TAU - PI;
  }
  function requestLock() {
    try {
      if (!D.game.requestPointerLock) return;
      if (QS.get("lock") === "0" || navigator.webdriver) return;
      var p = D.game.requestPointerLock();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  function onLockChange() {
    var locked = document.pointerLockElement === D.game;
    if (locked) { S.locked = true; S.expectingUnlock = false; dragMouse = null; return; }
    var was = S.locked && !S.expectingUnlock;
    S.locked = false; S.expectingUnlock = false;
    if (was && S.mode === "playing" && !S.dead && !S.rescuing) pauseGame();
  }
  function onCanvasDown(e) {
    if (S.intro.active) { if (S.intro.t > 0.25) finishIntro(); return; }
    if (!activePlay()) return;
    if (S.lockerBase >= 0) return;
    if (S.hab) {
      if (document.pointerLockElement === D.game) { e.preventDefault(); return; }
      dragMouse = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: IS_TOUCH || e.pointerType === "touch" };
      try { D.game.setPointerCapture(e.pointerId); } catch (err) {}
      if (!IS_TOUCH && e.pointerType !== "touch") requestLock();
      e.preventDefault(); return;
    }
    if (IS_TOUCH || e.pointerType === "touch") {
      dragMouse = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: true };
      try { D.game.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
      return;
    }
    if (e.button === 2) { mouseScanHeld = true; e.preventDefault(); return; }
    if (e.button === 0) {
      if (S.buildMode) { placeBase(); e.preventDefault(); return; }
      if (document.pointerLockElement === D.game) attack();
      else {
        requestLock();
        dragMouse = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: false };
        try { D.game.setPointerCapture(e.pointerId); } catch (err) {}
      }
      e.preventDefault();
    }
  }
  function onPointerMove(e) {
    if (!dragMouse || e.pointerId !== dragMouse.id) return;
    if (document.pointerLockElement === D.game) { dragMouse = null; return; }
    var dx = e.clientX - dragMouse.x, dy = e.clientY - dragMouse.y;
    dragMouse.x = e.clientX; dragMouse.y = e.clientY;
    if (dx || dy) applyLook(dx * (dragMouse.touch ? 1.35 : 1), dy * (dragMouse.touch ? 1.35 : 1));
  }
  function onPointerUp(e) {
    if (dragMouse && e.pointerId === dragMouse.id) dragMouse = null;
    if (e.button === 2 || e.type === "pointercancel") mouseScanHeld = false;
  }
  function onMouseMove(e) {
    if (document.pointerLockElement !== D.game || !activePlay()) return;
    var mx = e.movementX || 0, my = e.movementY || 0;
    if (mx || my) applyLook(mx, my);
  }
  function onKeyDown(e) {
    if (S.intro.active) { if (S.intro.t > 0.25) { e.preventDefault(); finishIntro(); } return; }
    if (D.how && !D.how.classList.contains("hidden")) {
      if (e.code === "Escape") { e.preventDefault(); closeHow(); }
      return;
    }
    if (S.mode === "playing") {
      if (!activePlay()) return;
      if (S.lockerBase >= 0) { if (e.code === "Escape" || e.code === "KeyE" || e.code === "Tab") { e.preventDefault(); closeLocker(); } return; }
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].indexOf(e.code) >= 0) e.preventDefault();
      var holdKeys = ["KeyW", "KeyA", "KeyS", "KeyD", "KeyC", "ShiftLeft", "ShiftRight", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyK", "Space"];
      if (e.repeat) { if (holdKeys.indexOf(e.code) >= 0) keys[e.code] = true; return; }
      if (S.buildMode) {
        if (e.code === "KeyB" || e.code === "Escape") { e.preventDefault(); toggleBuild(false); return; }
        if (e.code === "KeyE") { placeBase(); return; }
        if (e.code === "Tab") { e.preventDefault(); openLog(); return; }
        var dn = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"].indexOf(e.code);
        if (dn >= 0 && dn < X.BASE_TYPES.length) { S.buildSel = dn; renderBuildPanel(); setBuildGhost(X.BASE_TYPES[S.buildSel].id); A.sfx("ui"); return; }
        if (e.code === "KeyQ" || e.code === "KeyR") {
          var step = e.code === "KeyQ" ? -1 : 1;
          S.buildSel = (S.buildSel + X.BASE_TYPES.length + step) % X.BASE_TYPES.length;
          renderBuildPanel(); setBuildGhost(X.BASE_TYPES[S.buildSel].id); A.sfx("ui"); return;
        }
        return;
      }
      keys[e.code] = true;
      if (e.code === "Escape" || e.code === "KeyP") { keys[e.code] = false; pauseGame(); return; }
      if (e.code === "Tab") { keys[e.code] = false; openLog(); return; }
      if (e.code === "KeyE") { doInteract(); return; }
      if (e.code === "KeyJ") { if (!S.hab) attack(); return; }
      if (e.code === "KeyQ") { if (!S.hab) useStun(); return; }
      if (e.code === "KeyR") { useStasis(); return; }
      if (e.code === "KeyV") { dropBeacon(); return; }
      if (e.code === "KeyG" && S.riding === "goliath") { openFabricator(); return; }
      if (e.code === "KeyF") { toggleLamp(); return; }
      if (e.code === "KeyB") { if (!S.hab) toggleBuild(); return; }
      if (e.code === "KeyZ") { useItem("food"); return; }
      if (e.code === "KeyX") { useItem("water"); return; }
      if (e.code === "KeyH") { useItem("med"); return; }
      return;
    }
    if (S.mode === "paused") { if (e.code === "Escape" || e.code === "KeyP") { e.preventDefault(); resumeGame(); } return; }
    if (S.mode === "fabricator") { if (e.code === "Escape") { e.preventDefault(); closeFabricator(); } return; }
    if (S.mode === "log") { if (e.code === "Escape" || e.code === "Tab") { e.preventDefault(); closeLog(); } return; }
    if (S.mode === "victory") { if (e.code === "Escape") { e.preventDefault(); victoryToTitle(); } return; }
  }
  function onKeyUp(e) { keys[e.code] = false; }
  function onVisibility() {
    var hidden = !!document.hidden;
    A.setHidden(hidden);
    if (hidden) {
      if (S.mode === "playing" && !S.dead && !S.rescuing) pauseGame();
    } else syncAudioPause();
    lastT = performance.now();
  }

  function bindTouchControls() {
    if (!IS_TOUCH) return;
    /* Touch buttons act on pointerdown. Cancel the follow-up click, or it lands on whatever panel button
       appears under the finger (for example USE opening the fabricator right above its Back button). */
    if (D.touch) D.touch.addEventListener("touchend", function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    var zone = D.stickZone, base = D.stickBase, knob = D.stickKnob;
    function setStick(e) {
      var r = base.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = e.clientX - cx, dy = e.clientY - cy, max = Math.max(24, r.width * 0.36), len = Math.hypot(dx, dy);
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      touchMove.x = dx / max; touchMove.y = -dy / max;
      knob.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)";
    }
    if (zone) {
      zone.addEventListener("pointerdown", function (e) { if (!activePlay()) return; e.preventDefault(); e.stopPropagation(); touchMove.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch (err) {} setStick(e); });
      zone.addEventListener("pointermove", function (e) { if (touchMove.id !== e.pointerId) return; e.preventDefault(); setStick(e); });
      function endStick(e) { if (touchMove.id !== e.pointerId) return; touchMove.id = null; touchMove.x = 0; touchMove.y = 0; knob.style.transform = ""; }
      zone.addEventListener("pointerup", endStick); zone.addEventListener("pointercancel", endStick); zone.addEventListener("lostpointercapture", endStick);
    }
    function holdBtn(el, key) {
      if (!el) return;
      el.addEventListener("pointerdown", function (e) { if (!activePlay()) return; e.preventDefault(); e.stopPropagation(); touchAct[key] = true; el.classList.add("on"); try { el.setPointerCapture(e.pointerId); } catch (err) {} });
      function up() { touchAct[key] = false; el.classList.remove("on"); }
      ["pointerup", "pointercancel", "lostpointercapture", "pointerleave"].forEach(function (ev) { el.addEventListener(ev, up); });
    }
    function tap(el, fn) {
      if (!el) return;
      el.addEventListener("pointerdown", function (e) { if (!activePlay()) return; e.preventDefault(); e.stopPropagation(); fn(); });
    }
    holdBtn(D.tRise, "rise"); holdBtn(D.tDive, "dive"); holdBtn(D.tBoost, "boost"); holdBtn(D.tScan, "scan");
    tap(D.tUse, doInteract); tap(D.tSlash, function () { attack(); }); tap(D.tStun, useStun); tap(D.tLamp, toggleLamp); tap(D.tStasis, useStasis);
    [D.tRise, D.tDive, D.tLamp, D.tBoost, D.tStun, D.tScan, D.tUse, D.tSlash, D.tStasis].forEach(function (b) { if (b) b.addEventListener("contextmenu", function (e) { e.preventDefault(); }); });
  }

  function bindInput() {
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    D.game.addEventListener("pointerdown", onCanvasDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("mousemove", onMouseMove);
    document.addEventListener("pointerlockchange", onLockChange);
    document.addEventListener("pointerlockerror", function () { S.locked = false; });
    window.addEventListener("contextmenu", function (e) { if (S.mode === "playing") e.preventDefault(); });
    window.addEventListener("blur", clearInputs);
    bindTouchControls();
  }

  function bindUI() {
    function click(el, fn) { if (el) el.addEventListener("click", function (e) { e.preventDefault(); fn(e); }); }
    click(D.startBtn, function () { A.init(); A.startAmbient(); startNewGame(); });
    click(D.continueBtn, function () { A.init(); A.startAmbient(); continueGame(); });
    click(D.howBtn, function () { openHow("title"); });
    click(D.muteTitle, toggleMute);
    click(D.muteHud, toggleMute);
    click(D.pauseMute, toggleMute);
    click(D.howClose, closeHow); click(D.howCloseX, closeHow);
    click(D.pauseBtn, pauseGame);
    click(D.resumeBtn, resumeGame);
    click(D.pauseHowBtn, function () { openHow("pause"); });
    click(D.quitBtn, quitToTitle);
    click(D.logBtn, openLog); click(D.logClose, closeLog); click(D.logCloseX, closeLog);
    click(D.fabCloseX, closeFabricator); click(D.fabCloseBtn, closeFabricator);
    click(D.againBtn, function () { A.init(); A.startAmbient(); diveAgain(); });
    click(D.titleBtn, victoryToTitle);
    if (D.fabGrid) D.fabGrid.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-craft]") : null;
      if (!b || b.disabled) return;
      A.init(); A.startAmbient();
      craftRecipe(b.getAttribute("data-craft"));
    });
    if (D.radioBox) D.radioBox.addEventListener("click", function (e) { e.preventDefault(); nextRadio(); });
    if (D.radioNext) D.radioNext.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); nextRadio(); });
    [[D.chipFood, "food"], [D.chipWater, "water"], [D.chipMed, "med"]].forEach(function (pair) {
      if (!pair[0]) return;
      pair[0].addEventListener("click", function (e) { e.preventDefault(); if (!S.riding) useItem(pair[1]); });
    });
    if (D.buildList) D.buildList.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-build]") : null;
      if (!b || !S.buildMode) return;
      S.buildSel = clamp(Number(b.getAttribute("data-build")) || 0, 0, X.BASE_TYPES.length - 1);
      renderBuildPanel(); setBuildGhost(X.BASE_TYPES[S.buildSel].id); A.sfx("ui");
    });
    if (D.logTabs) D.logTabs.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-logtab]") : null;
      if (!b) return;
      renderLog(b.getAttribute("data-logtab")); A.sfx("ui");
    });
    if (D.tBuild) D.tBuild.addEventListener("pointerdown", function (e) { if (!activePlay()) return; e.preventDefault(); e.stopPropagation(); toggleBuild(); });
    if (D.sensRange) D.sensRange.addEventListener("input", function () {
      S.settings.sensitivity = clamp(parseFloat(D.sensRange.value) || 1, 0.4, 2);
      D.sensVal.textContent = Number(S.settings.sensitivity).toFixed(2); saveSettings();
    });
    if (D.invertChk) D.invertChk.addEventListener("change", function () { S.settings.invert = !!D.invertChk.checked; saveSettings(); });
    if (D.qualitySel) D.qualitySel.addEventListener("change", function () {
      S.settings.quality = D.qualitySel.value; S.autoDropped = false; S.fpsLow = 0; S.qualityChosen = true; S.autoLow = false; saveSettings(); applyQuality(S.settings.quality);
      var txt = D.qualitySel.options[D.qualitySel.selectedIndex] ? D.qualitySel.options[D.qualitySel.selectedIndex].text : S.settings.quality;
      toast("Graphics quality: " + txt, "mint");
    });
    if (D.habLockerGrid) D.habLockerGrid.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-lk]") : null;
      if (!b || b.disabled) return;
      A.init(); A.startAmbient();
      lockerAction(b.getAttribute("data-lk"), b.getAttribute("data-res"));
    });
    click(D.habLockerClose, closeLocker); click(D.habLockerX, closeLocker);
    click(D.chipBeacon, function () { A.init(); A.startAmbient(); dropBeacon(); });
    click(D.vehFab, function () { A.init(); A.startAmbient(); openFabricator(); });
    window.addEventListener("pointerdown", onFirstGesture, true);
    window.addEventListener("storage", function (e) {
      if (e.key === "ug.mute") { A.setMuted(e.newValue === "true"); updateMuteUI(); }
    });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", function () { if (S.mode === "playing" && !S.dead && !S.rescuing) saveGame(); });
  }

  /* ------------------------------------------------------------ vehicles, base building & consumables */
  function vehicleRestY(kind, x, z) { return DW.floorY(x, z) + (kind === "skiff" ? 2.6 : kind === "goliath" ? 3.0 : 2.4); }
  function spawnVehicle(kind, x, z, yaw) {
    if (!worldExp) return false;
    if (!vehGroups[kind]) { vehGroups[kind] = X.buildVehicle(kind); worldExp.root.add(vehGroups[kind]); }
    var v = S.vehicles[kind];
    v.built = true; v.hull = vehicleMaxHull(kind); v.power = 100;
    v.x = x; v.z = z; v.y = Math.max(vehicleRestY(kind, x, z), -30); v.yaw = yaw || 0;
    vehGroups[kind].visible = true;
    syncVehiclesVisual(0, true);
    return true;
  }
  function syncVehiclesVisual(dt, snap) {
    VEH_KEYS.forEach(function (kind) {
      var g = vehGroups[kind], v = S.vehicles[kind]; if (!g) return;
      g.visible = !!v.built;
      if (!v.built) return;
      var lift = kind === "skiff" ? 0.45 : kind === "goliath" ? 1.0 : 1.05;
      var bob = S.riding === kind ? 0 : Math.sin(S.vt * 1.3 + (kind === "skiff" ? 0 : 2)) * 0.12;
      g.position.set(v.x, v.y - lift + bob, v.z);
      g.rotation.set(0, v.yaw, Math.sin(S.vt * 1.1 + (kind === "rig" ? 1.4 : 0)) * (S.riding === kind ? 0.03 : 0.06));
      g.rotation.order = "YXZ";
      if (g.userData.prop) g.userData.prop.rotation.z += dt * (S.riding === kind ? 26 : 3);
    });
  }
  function enterVehicle(kind) {
    var v = S.vehicles[kind];
    if (!v || !v.built || S.riding) return false;
    S.riding = kind; S.attackT = 0; S.scan.id = ""; S.scan.progress = 0;
    if (S.buildMode) toggleBuild(false);
    player.onLand = false; S.onLand = false; player.airborne = false; S.jumpHeld = false; S.sprinting = false;
    player.x = clamp(v.x, -boundLim(), boundLim()); player.z = clamp(v.z, -boundLim(), boundLim());
    player.y = clamp(v.y, DW.floorY(player.x, player.z) + 1.6, -1.3);
    player.yaw = v.yaw || 0; player.pitch = 0; player.vx = player.vy = player.vz = 0;
    A.sfx("vehicle");
    toast(kind === "skiff" ? "Skiff online. Space rises, C dives, E exits. Hull is taking hits for you." : kind === "rig" ? "Rig online. Crush-proof and armoured. Space rises, C dives, E exits." : "Goliath online. Slow, crush-proof mobile base. G opens the fabricator on board. Space rises, C dives, E exits.", "mint");
    S.objDirty = true; refreshGearRow(); updateHud(0);
    return true;
  }
  function exitVehicle(destroyed) {
    if (!S.riding) return false;
    var kind = S.riding, v = S.vehicles[kind];
    S.riding = null;
    if (!destroyed) {
      v.x = player.x; v.y = player.y; v.z = player.z; v.yaw = player.yaw;
      var rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
      var nx = clamp(player.x + rx * -2.1, -boundLim(), boundLim()), nz = clamp(player.z + rz * -2.1, -boundLim(), boundLim());
      player.x = nx; player.z = nz;
      if (landH(nx, nz) > 0.05) { player.y = groundH(nx, nz) + EYE_LAND; player.onLand = true; S.onLand = true; }
      else { player.y = clamp(Math.max(player.y + 0.4, DW.floorY(nx, nz) + 1.08), -172, SURF_Y); player.onLand = false; S.onLand = false; }
      player.airborne = false; player.vy = 0;
    } else {
      v.built = false; v.hull = vehicleMaxHull(kind); v.power = 100;
      if (vehGroups[kind]) vehGroups[kind].visible = false;
    }
    player.vx = player.vy = player.vz = 0; S.zoneCheck = 0.05; S.objDirty = true;
    refreshGearRow(); A.sfx("vehicle"); saveGame(); updateHud(0);
    return true;
  }
  function updateVehicleRide(dt) {
    var kind = S.riding, v = S.vehicles[kind];
    var turn = (kind === "goliath" ? 1.2 : 1.9) * dt, lookV = 1.35 * dt;
    if (keys.ArrowLeft) player.yaw += turn;
    if (keys.ArrowRight) player.yaw -= turn;
    if (keys.ArrowUp) player.pitch += lookV;
    if (keys.ArrowDown) player.pitch -= lookV;
    player.yaw = ((player.yaw + PI) % TAU + TAU) % TAU - PI;
    player.pitch = clamp(player.pitch, -1.25, 1.25);
    var f = 0, r = 0;
    if (keys.KeyW) f += 1; if (keys.KeyS) f -= 1; if (keys.KeyD) r += 1; if (keys.KeyA) r -= 1;
    f += touchMove.y; r += touchMove.x;
    var mag = Math.hypot(f, r); if (mag > 1) { f /= mag; r /= mag; }
    var up = 0; if (keys.Space || touchAct.rise) up += 1; if (keys.KeyC || keys.ControlLeft || touchAct.dive) up -= 1;
    var wantBoost = !!(keys.ShiftLeft || keys.ShiftRight || touchAct.boost) && (mag > 0.08 || up !== 0) && S.stamina > 0.5 && S.boostLockT <= 0 && v.power > 2;
    if (wantBoost && !S.wasBoosting) A.sfx("boost");
    S.boosting = wantBoost;
    if (wantBoost) { S.stamina = Math.max(0, S.stamina - 18 * dt); S.boostRegenDelay = 0.65; if (S.stamina <= 0) S.boostLockT = 1.1; }
    else { S.boostRegenDelay -= dt; if (S.boostRegenDelay <= 0) S.stamina = Math.min(100, S.stamina + 16 * dt); }
    if (S.boostLockT > 0) S.boostLockT -= dt;
    S.wasBoosting = wantBoost; player.stamina = S.stamina;
    var powerK = v.power > 0 ? 1 : 0.42;
    var maxSp = (kind === "skiff" ? 10.4 : kind === "rig" ? 6.4 : 6.8) * powerK * (wantBoost ? (kind === "goliath" ? 1.14 : 1.36) : 1);
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    /* submersibles steer in the direction you look, like the diver */
    var vFlat = f * Math.cos(player.pitch);
    var wx = fx * vFlat + rx * r, wz = fz * vFlat + rz * r, wy = up + f * Math.sin(player.pitch);
    var wl = Math.hypot(wx, wy, wz); if (wl > 1) { wx /= wl; wy /= wl; wz /= wl; }
    var rate = wantBoost ? 3.2 : 2.4;
    player.vx = damp(player.vx, wx * maxSp, rate, dt); player.vy = damp(player.vy, wy * maxSp, rate, dt); player.vz = damp(player.vz, wz * maxSp, rate, dt);
    player.x = clamp(player.x + player.vx * dt, -boundLim(), boundLim()); player.z = clamp(player.z + player.vz * dt, -boundLim(), boundLim());
    player.y += player.vy * dt;
    var fy = DW.floorY(player.x, player.z) + (kind === "rig" ? 1.75 : kind === "goliath" ? 2.9 : 1.3);
    if (player.y < fy) { player.y = fy; if (player.vy < 0) player.vy = 0; }
    if (player.y > -1.35) { player.y = -1.35; if (player.vy > 0) player.vy = 0; }
    for (var i = 0; i < world.colliders.length; i++) {
      var c = world.colliders[i];
      if (player.y < c.yMin - 0.5 || player.y > c.yMax + 1.6) continue;
      var dx = player.x - c.x, dz = player.z - c.z, dd = Math.hypot(dx, dz), cr = c.r + (kind === "skiff" ? 0.6 : kind === "goliath" ? 1.7 : 0.4);
      if (dd < cr) { if (dd < 0.001) { dx = 1; dz = 0; dd = 1; } player.x = c.x + dx / dd * cr; player.z = c.z + dz / dd * cr; }
    }
    v.x = player.x; v.y = player.y; v.z = player.z; v.yaw = player.yaw;
    v.power = Math.max(0, v.power - (wantBoost ? 0.75 : 0.2) * dt);
    var sp = Math.hypot(player.vx, player.vy, player.vz);
    player.moveAmt = damp(player.moveAmt, clamp(sp / 8.0, 0, 1.6), 6, dt);
    player.strafe = damp(player.strafe, r, 5, dt);
    player.camBob += dt * (0.9 + player.moveAmt * 2.2);
    if (player.invuln > 0) player.invuln -= dt;
    if (S.attackT > 0) S.attackT = Math.max(0, S.attackT - dt);
    if (S.attackCd > 0) S.attackCd -= dt;
    if (S.stunCd > 0) S.stunCd -= dt;
    if (S.stunFlash > 0) S.stunFlash -= dt;
    S.bubbleT -= dt;
    if (S.bubbleT <= 0 && (player.moveAmt > 0.25 || wantBoost)) {
      S.bubbleT = wantBoost ? 0.09 : 0.3;
      env.bubbles.emit(player.x + Math.sin(player.yaw) * 2.1, player.y - 0.3, player.z + Math.cos(player.yaw) * 2.1, { vx: player.vx * 0.2, vz: player.vz * 0.2, vy: 0.5, size: wantBoost ? 0.16 : 0.12, life: 1.1, alpha: 0.6, rise: 1.2 });
    }
  }

  function toggleBuild(force) {
    if (!S.gear.builder) { A.sfx("deny"); toast("Craft the Habitat Builder first (blueprint from Camp Alpha).", "amber"); return false; }
    if (S.riding) { A.sfx("deny"); toast("Exit the vehicle before building.", "amber"); return false; }
    if (S.hab) { return false; }
    S.buildMode = force == null ? !S.buildMode : !!force;
    if (S.buildMode) { S.scan.id = ""; S.scan.progress = 0; }
    if (D.buildPanel) D.buildPanel.classList.toggle("hidden", !S.buildMode);
    renderBuildPanel();
    setBuildGhost(S.buildMode ? X.BASE_TYPES[S.buildSel].id : null);
    A.sfx("ui");
    return S.buildMode;
  }
  function setBuildGhost(type) {
    if (buildGhost && buildGhost.parent) buildGhost.parent.remove(buildGhost);
    buildGhost = null; buildGhostType = "";
    if (!type || !worldExp) return;
    var g = X.buildBasePiece(type);
    g.traverse(function (o) { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.5; o.material.depthWrite = false; if (o.material.color) o.material.color.setHex(0x8fe0ff); } });
    buildGhost = g; buildGhostType = type;
    worldExp.root.add(g);
    positionGhost();
  }
  function ghostSpot() {
    var f = camForward(), dist = 4.4;
    var lim = boundLim() - 3;
    var x = clamp(player.x + f.x * dist, -lim, lim), z = clamp(player.z + f.z * dist, -lim, lim);
    return { x: x, y: groundH(x, z), z: z };
  }
  function positionGhost() {
    if (!buildGhost) return;
    var p = ghostSpot();
    buildGhost.position.set(p.x, p.y + 0.06, p.z);
    buildGhost.rotation.y = player.yaw;
  }
  function renderBuildPanel() {
    if (!D.buildList) return;
    D.buildList.innerHTML = X.BASE_TYPES.map(function (b, i) {
      var costs = "", can = true;
      var lock = b.bp && !S.bp[b.bp] ? (X.BLUEPRINTS[b.bp] ? X.BLUEPRINTS[b.bp].name : b.bp) + " blueprint needed" : "";
      for (var k in b.cost) { var ok = S.resources[k] >= b.cost[k]; if (!ok) can = false; costs += '<span class="bc ' + (ok ? "ok" : "no") + '">' + RES_LABEL[k] + " " + S.resources[k] + "/" + b.cost[k] + "</span>"; }
      if (lock) can = false;
      return '<button class="build-btn ' + (i === S.buildSel ? "sel" : "") + (can ? "" : " off") + (lock ? " locked" : "") + '" type="button" data-build="' + i + '"><b>' + (i + 1) + '. ' + b.name + '</b>' + (lock ? '<span class="bc no">' + lock + '</span>' : '<span class="bc-row">' + costs + '</span>') + '</button>';
    }).join("");
    if (D.buildHint) D.buildHint.textContent = X.BASE_TYPES[S.buildSel].name + " — " + X.BASE_TYPES[S.buildSel].desc + " · E places · B exits";
  }
  function placeBase() {
    if (!S.buildMode || S.riding) return false;
    var b = X.BASE_TYPES[S.buildSel]; if (!b) return false;
    if (b.bp && !S.bp[b.bp]) { A.sfx("deny"); toast((X.BLUEPRINTS[b.bp] ? X.BLUEPRINTS[b.bp].name : b.bp) + " blueprint needed. Scan fragments with K.", "amber"); return false; }
    for (var k in b.cost) if (S.resources[k] < b.cost[k]) { A.sfx("deny"); toast("Not enough materials for " + b.name + ".", "amber"); return false; }
    if (S.bases.length >= 60) { A.sfx("deny"); toast("Base limit reached.", "amber"); return false; }
    var p = ghostSpot();
    for (var bi = 0; bi < S.bases.length; bi++) {
      if (Math.hypot(S.bases[bi].x - p.x, S.bases[bi].z - p.z) < 3.2) {
        A.sfx("deny"); toast("Too close to another habitat module. Aim at open seabed.", "amber"); return false;
      }
    }
    for (var k2 in b.cost) S.resources[k2] -= b.cost[k2];
    S.bases.push({ t: b.id, x: p.x, y: p.y, z: p.z, rot: player.yaw, store: {}, growT: b.id === "room" ? 25 : 0 });
    buildBaseGroup(S.bases.length - 1);
    A.sfx("build"); popup("BUILT " + b.name.toUpperCase(), "amber big");
    toast("Built: " + b.name, "mint");
    env.bubbles.burst(p.x, p.y + 0.8, p.z, 12, { spread: 2.2, size: 0.18, life: 1.4, color: [0.7, 0.98, 1.0] });
    S.objDirty = true; refreshObjective();
    if (S.buildMode) { renderBuildPanel(); saveGame(); }
    updateHud(0);
    return true;
  }
  function buildBaseGroup(i) {
    var b = S.bases[i]; if (!b || !worldExp) return null;
    var g = X.buildBasePiece(b.t);
    g.position.set(b.x, b.y + 0.05, b.z); g.rotation.y = b.rot || 0;
    worldExp.root.add(g);
    baseGroups[i] = g;
    return g;
  }
  function clearBaseGroups() { for (var k in baseGroups) { var g = baseGroups[k]; if (g && g.parent) g.parent.remove(g); } baseGroups = {}; }
  function rebuildBases() { clearBaseGroups(); for (var i = 0; i < S.bases.length; i++) buildBaseGroup(i); }
  function resetVehiclesVisual() {
    VEH_KEYS.forEach(function (kind) {
      var v = S.vehicles[kind], g = vehGroups[kind];
      if (!v.built || !g) { if (g) g.visible = false; return; }
      if (!g.parent && worldExp) worldExp.root.add(g);
      g.visible = true;
    });
    syncVehiclesVisual(0, true);
  }

  function useItem(kind) {
    if (!activePlay()) return false;
    if (kind === "food") {
      if (S.items.food <= 0) { A.sfx("deny"); toast("No Ration Packs. Craft one at a fabricator (Bio-Gel + Kelp Fiber).", "amber"); return false; }
      if (S.hunger >= 99.5) { toast("You are not hungry.", ""); return false; }
      S.items.food--; S.hunger = clamp(S.hunger + 45, 0, 100); A.sfx("eat"); popup("+45 FOOD", "amber");
    } else if (kind === "water") {
      if (S.items.water <= 0) { A.sfx("deny"); toast("No Filtered Water. Craft some at a fabricator (2 Kelp Fiber).", "amber"); return false; }
      if (S.thirst >= 99.5) { toast("You are not thirsty.", ""); return false; }
      S.items.water--; S.thirst = clamp(S.thirst + 50, 0, 100); A.sfx("drink"); popup("+50 WATER", "");
    } else if (kind === "med") {
      if (S.items.med <= 0) { A.sfx("deny"); toast("No Med Kits. Craft one at a fabricator (2 Bio-Gel + Kelp Fiber).", "amber"); return false; }
      if (player.hp >= 99.5) { toast("Health is already full.", ""); return false; }
      S.items.med--; player.hp = clamp(player.hp + 45, 0, 100); A.sfx("heal"); popup("+45 HP", "mint");
    } else return false;
    updateHud(0); saveGame();
    return true;
  }

  /* ------------------------------------------------------------ player actions */
  function attack() {
    if (!activePlay() || S.attackCd > 0 || S.hab || S.lockerBase >= 0) return false;
    var dur = S.gear.lance ? 0.34 : 0.28, cd = S.gear.lance ? 0.62 : 0.48;
    S.attackDur = dur; S.attackT = dur; S.attackCd = cd;
    A.sfx("slash"); player.trauma = Math.max(player.trauma, 0.1);
    if (slashNest()) { player.trauma = Math.max(player.trauma, 0.2); return true; }
    var f = camForward(), best = null, bestScore = 1e9;
    /* Sunfin schools are skittish: a slash through one catches a meal and scatters the rest. */
    if (!S.riding && creatures.sunfins && creatures.sunfins.catchAt && creatures.sunfins.catchAt(player.x, player.z, f.x, f.z, 11.5) >= 0) {
      if (S.items.food < 9) { S.items.food++; popup("CAUGHT SUNFIN · +1 RATION", "amber big"); }
      else popup("CAUGHT SUNFIN", "amber");
      A.sfx("pickup"); updateHud(0); saveGame();
    }
    for (var i = 0; i < dusk.length; i++) {
      var d = dusk[i];
      if (!d.model.group.visible || d.respawnT > 0) continue;
      var dx = d.pos.x - player.x, dy = d.pos.y - player.y, dz = d.pos.z - player.z;
      var dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
      if (dist > 5.1) continue;
      var dot = (dx * f.x + dy * f.y + dz * f.z) / dist;
      if (dot < 0.12 && dist > 3.3) continue;
      var score = dist - dot * 1.8;
      if (score < bestScore) { bestScore = score; best = d; }
    }
    if (!best) return true;
    var dmg = S.gear.lance ? 42 : (S.gear.thermals ? 36 : 24);
    best.hp -= dmg; A.sfx("hit"); player.trauma = Math.max(player.trauma, 0.36);
    env.bubbles.burst(best.pos.x, best.pos.y, best.pos.z, 12, { spread: 2.2, size: 0.2, life: 1.2, color: [1.0, 0.74, 0.82] });
    popup("-" + dmg, "amber");
    if (best.hp <= 0) defeatDusk(best);
    else {
      best.stunT = Math.max(best.stunT, best.kind === "leviathan" ? 0.16 : 0.4); best.state = "recover"; best.t = 0; best.jaw = 0.85;
      var nx = best.pos.x - player.x, nz = best.pos.z - player.z, nl = Math.hypot(nx, nz) || 1;
      var kb = best.kind === "leviathan" ? 0.45 : best.kind === "stalker" ? 1.3 : 1.9;
      best.pos.x += nx / nl * kb; best.pos.z += nz / nl * kb; best.pos.y += 0.3 * kb;
    }
    return true;
  }
  function defeatDusk(d) {
    if (d.carry) dropStalkerCarry(d);
    d.respawnT = d.kind === "leviathan" ? 80 : (d.kind === "stalker" ? 30 : 38); d.stunT = 0; d.state = "patrol"; d.model.group.visible = false;
    A.sfx("kill"); popup(predatorLabel(d.kind) + " REPELLED", "amber big"); player.trauma = Math.max(player.trauma, 0.55);
    env.bubbles.burst(d.pos.x, d.pos.y, d.pos.z, 26, { spread: 2.8, size: 0.22, life: 1.8, color: [0.78, 0.9, 1.0], up: 0.4 });
  }
  function useStun() {
    if (!activePlay()) return false;
    if (!S.gear.lance) { A.sfx("deny"); toast("Craft the Stun Lance at the fabricator to use a stun burst.", "amber"); return false; }
    if (S.stunCd > 0) { A.sfx("deny"); toast("Stun Lance recharging — " + Math.ceil(S.stunCd) + "s.", "amber"); return false; }
    S.stunCd = 8; S.stunFlash = 0.5; player.trauma = Math.max(player.trauma, 0.3);
    var f = camForward(); A.sfx("stun"); popup("STUN BURST", "amber big");
    env.bubbles.burst(player.x + f.x * 2.5, player.y + f.y * 2.5, player.z + f.z * 2.5, 30, { spread: 5.2, size: 0.24, life: 1.3, color: [0.6, 0.95, 1.0], up: 0.2 });
    for (var i = 0; i < dusk.length; i++) {
      var d = dusk[i]; if (!d.model.group.visible || d.respawnT > 0) continue;
      var dx = d.pos.x - player.x, dy = d.pos.y - player.y, dz = d.pos.z - player.z, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > 14) continue;
      d.hp -= 8; d.stunT = d.kind === "leviathan" ? 1.5 : 3.2; d.jaw = 0.25; d.uSwim = 0.15;
      if (d.carry) dropStalkerCarry(d);
      var nl = dist || 1, kbz = d.kind === "leviathan" ? 0.4 : 2.2; d.pos.x += dx / nl * kbz; d.pos.y += dy / nl * 1.0 * kbz + 0.5 * kbz; d.pos.z += dz / nl * kbz;
      if (d.hp <= 0) defeatDusk(d);
    }
    return true;
  }
  function dropStalkerCarry(d) {
    if (!d || !d.carry) return false;
    var id = d.carry; d.carry = null;
    var lo = looseById(id); if (!lo) return false;
    if (S.loose[id] === "carried") S.loose[id] = "";
    var lx = clamp(d.pos.x, -boundLim(), boundLim()), lz = clamp(d.pos.z, -boundLim(), boundLim());
    lo.x = lx; lo.z = lz; lo.y = DW.floorY(lx, lz) + 0.6;
    var ex = extras();
    if (ex && ex.loose[id]) { ex.loose[id].visible = true; ex.loose[id].position.set(lo.x, lo.y, lo.z); }
    return true;
  }
  function useStasis() {
    if (!activePlay() || S.hab) return false;
    if (!S.gear.stasis) { A.sfx("deny"); toast("Scan a Precursor cache for the Stasis Emitter blueprint.", "amber"); return false; }
    if (S.stasisCd > 0) { A.sfx("deny"); toast("Stasis Emitter recharging — " + Math.ceil(S.stasisCd) + "s.", "amber"); return false; }
    S.stasisCd = 14; S.stunFlash = 0.45; player.trauma = Math.max(player.trauma, 0.25);
    A.sfx("stun"); popup("STASIS FIELD", "amber big");
    env.bubbles.burst(player.x, player.y, player.z, 34, { spread: 6.5, size: 0.22, life: 1.5, color: [0.6, 0.95, 1.0], up: 0.15 });
    var froze = 0;
    for (var i = 0; i < dusk.length; i++) {
      var d = dusk[i]; if (!d.model.group.visible || d.respawnT > 0) continue;
      var dx = d.pos.x - player.x, dy = d.pos.y - player.y, dz = d.pos.z - player.z, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > 13) continue;
      froze++;
      d.stunT = Math.max(d.stunT, d.kind === "leviathan" ? 2.8 : 4.5); d.jaw = 0.25; d.uSwim = 0.1;
      if (d.carry) dropStalkerCarry(d);
    }
    if (froze) popup(froze + " FROZEN", "amber");
    updateHud(0);
    return true;
  }
  function toggleLamp() {
    if (!activePlay()) return false;
    player.lampOn = !player.lampOn; A.sfx("lamp");
    setCls(D.lampState, "off", !player.lampOn); setTxt(D.lampTxt, player.lampOn ? "LAMP ON" : "LAMP OFF");
    return player.lampOn;
  }
  function hurtPlayer(amount, nx, nz, cause) {
    if (!activePlay() || player.invuln > 0) return;
    if (S.riding && S.vehicles[S.riding] && S.vehicles[S.riding].hull > 0) {
      /* the vehicle hull takes the hit first */
      var v = S.vehicles[S.riding], arm = S.riding === "rig" ? 0.5 : S.riding === "goliath" ? 0.3 : 1;
      v.hull = Math.max(0, v.hull - amount * arm); player.invuln = 0.35; player.trauma = Math.max(player.trauma, 0.35);
      A.sfx("hit"); popup("HULL -" + Math.round(amount * arm), "red");
      if (v.hull <= 0) {
        var broke = S.riding;
        exitVehicle(true);
        toast(broke === "rig" ? "The Rig seized up and sank back to the reef." : broke === "goliath" ? "The Goliath hull gave out. You are back in the water." : "The Skiff hull buckled. You are back in the water.", "amber");
      }
      return;
    }
    if (S.gear.suit) amount *= 0.85;
    player.hp = Math.max(0, player.hp - amount); player.hurtT = 1; player.invuln = 0.35; player.trauma = Math.max(player.trauma, 0.55);
    if (nx || nz) { player.vx += nx * 6.5; player.vz += nz * 6.5; player.vy += 1.6; }
    A.sfx("hurt"); popup("-" + Math.round(amount) + " HP", "red big");
    if (player.hp <= 0) triggerDeath(cause || "bitten");
  }

  /* ------------------------------------------------------------ swimming & camera */
  function updatePlayer(dt) {
    if (S.riding) { updateVehicleRide(dt); return; }
    var turn = 2.0 * dt, lookV = 1.45 * dt;
    if (keys.ArrowLeft) player.yaw += turn;
    if (keys.ArrowRight) player.yaw -= turn;
    if (keys.ArrowUp) player.pitch += lookV;
    if (keys.ArrowDown) player.pitch -= lookV;
    player.yaw = ((player.yaw + PI) % TAU + TAU) % TAU - PI;
    player.pitch = clamp(player.pitch, -1.25, 1.25);

    var f = 0, r = 0;
    if (keys.KeyW) f += 1; if (keys.KeyS) f -= 1; if (keys.KeyD) r += 1; if (keys.KeyA) r -= 1;
    f += touchMove.y; r += touchMove.x;
    var mag = Math.hypot(f, r); if (mag > 1) { f /= mag; r /= mag; }
    var up = 0; if (keys.Space || touchAct.rise) up += 1; if (keys.KeyC || keys.ControlLeft || touchAct.dive) up -= 1;
    var holdJump = up > 0;
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    var wx = fx * f + rx * r, wz = fz * f + rz * r;
    S.bubbleT -= dt;
    if (player.invuln > 0) player.invuln -= dt;
    if (S.attackT > 0) S.attackT = Math.max(0, S.attackT - dt);
    if (S.attackCd > 0) S.attackCd -= dt;
    if (S.stunCd > 0) S.stunCd -= dt;
    if (S.stunFlash > 0) S.stunFlash -= dt;

    if (player.onLand) {
      /* ---- dry land: walk, sprint, jump ---- */
      var wantSprint = !!(keys.ShiftLeft || keys.ShiftRight || touchAct.boost) && mag > 0.08 && S.stamina > 0.5;
      S.sprinting = wantSprint;
      if (wantSprint) { S.stamina = Math.max(0, S.stamina - 9 * dt); S.boostRegenDelay = 0.65; }
      else { S.boostRegenDelay -= dt; if (S.boostRegenDelay <= 0) S.stamina = Math.min(100, S.stamina + 15 * dt); }
      S.boosting = false; S.wasBoosting = false; S.boostLockT = 0; player.stamina = S.stamina;
      var lsp = (wantSprint ? 7.3 : 4.7) * (S.gear.fins ? 1.08 : 1) * (S.gear.seaglide2 ? 1.12 : S.gear.seaglide ? 1.06 : 1);
      var lrate = player.airborne ? 2.6 : 12;
      player.vx = damp(player.vx, wx * lsp, lrate, dt); player.vz = damp(player.vz, wz * lsp, lrate, dt);
      player.x += player.vx * dt; player.z += player.vz * dt;
      var bl = boundLim();
      player.x = clamp(player.x, -bl, bl); player.z = clamp(player.z, -bl, bl);
      var lNow = landH(player.x, player.z);
      if (lNow <= 0.05) {
        /* stepped off the island into the sea */
        player.onLand = false; S.onLand = false; player.airborne = false; S.jumpHeld = holdJump;
        player.vy = Math.min(player.vy, -0.5);
        if (player.y < 0.2) { A.sfx("splash"); env.bubbles.burst(player.x, 0.1, player.z, 10, { spread: 1.6, size: 0.18, life: 1.0, color: [0.78, 0.96, 1.0], up: 0.6 }); }
      } else {
        var gh = groundH(player.x, player.z), targetEye = gh + EYE_LAND;
        if (!player.airborne) {
          if (holdJump && !S.jumpHeld) { player.vy = 6.3; player.airborne = true; A.sfx("boost"); }
          else { player.vy = 0; player.y = damp(player.y, targetEye, 22, dt); if (Math.abs(player.y - targetEye) < 0.012) player.y = targetEye; }
        } else {
          player.vy -= 16.5 * dt; player.y += player.vy * dt;
          if (player.y <= targetEye) { player.y = targetEye; player.vy = 0; player.airborne = false; }
        }
      }
      S.jumpHeld = holdJump;
      /* the lifepod and rock colliders still block a walker */
      for (var li = 0; li < world.colliders.length; li++) {
        var lc = world.colliders[li];
        if (player.y < lc.yMin - EYE_LAND || player.y > lc.yMax + EYE_LAND) continue;
        var ldx = player.x - lc.x, ldz = player.z - lc.z, ldd = Math.hypot(ldx, ldz);
        if (ldd < lc.r) {
          if (ldd < 0.001) { ldx = 1; ldz = 0; ldd = 1; }
          player.x = lc.x + ldx / ldd * lc.r; player.z = lc.z + ldz / ldd * lc.r;
        }
      }
      player.moveAmt = damp(player.moveAmt, clamp(Math.hypot(player.vx, player.vz) / 4.5, 0, 1.4), 7, dt);
      player.strafe = damp(player.strafe, r, 5, dt);
      player.camBob += dt * (0.8 + player.moveAmt * (player.airborne ? 0.4 : 5.6));
      return;
    }

    /* ---- swimming ---- */
    S.sprinting = false;
    var wantBoost = !!(keys.ShiftLeft || keys.ShiftRight || touchAct.boost) && (mag > 0.08 || up !== 0) && S.stamina > 0.5 && S.boostLockT <= 0;
    if (wantBoost && !S.wasBoosting) A.sfx("boost");
    S.boosting = wantBoost;
    if (wantBoost) {
      S.stamina = Math.max(0, S.stamina - 24 * dt); S.boostRegenDelay = 0.65; if (S.stamina <= 0) S.boostLockT = 1.1;
    } else {
      S.boostRegenDelay -= dt; if (S.boostRegenDelay <= 0) S.stamina = Math.min(100, S.stamina + 16 * dt);
    }
    if (S.boostLockT > 0) S.boostLockT -= dt;
    S.wasBoosting = wantBoost; player.stamina = S.stamina;

    var speedMul = (S.gear.seaglide2 ? 1.24 : S.gear.seaglide ? 1.12 : 1) * (S.gear.fins ? 1.3 : 1);
    var boostMul = S.gear.seaglide2 ? 2.02 : S.gear.seaglide ? 1.82 : 1.6;
    var maxSp = 5.2 * speedMul * (wantBoost ? boostMul : 1);
    /* swim where you look: W and S follow the camera pitch, Space/C still rise and dive */
    var fFlat = f * Math.cos(player.pitch);
    var swx = fx * fFlat + rx * r, swz = fz * fFlat + rz * r, swy = up + f * Math.sin(player.pitch);
    var wl = Math.hypot(swx, swy, swz); if (wl > 1) { swx /= wl; swy /= wl; swz /= wl; }
    var rate = wantBoost ? 4.4 : 3.3;
    player.vx = damp(player.vx, swx * maxSp, rate, dt); player.vy = damp(player.vy, swy * maxSp, rate, dt); player.vz = damp(player.vz, swz * maxSp, rate, dt);
    player.x += player.vx * dt; player.y += player.vy * dt; player.z += player.vz * dt;

    var bl2 = boundLim();
    player.x = clamp(player.x, -bl2, bl2); player.z = clamp(player.z, -bl2, bl2);
    var lhere = landH(player.x, player.z), gh2 = groundH(player.x, player.z), fy = DW.floorY(player.x, player.z) + 1.08;
    if (lhere > 0.05 && player.y > -1.7) {
      /* waded into the shallows at an island: stand up on the sand */
      player.onLand = true; S.onLand = true; player.airborne = false; player.vy = 0; player.y = gh2 + EYE_LAND;
      if (player.y > 0.04) { A.sfx("splash"); env.bubbles.burst(player.x, 0.2, player.z, 8, { spread: 1.5, size: 0.15, life: 0.9, color: [0.8, 0.97, 1.0], up: 0.4 }); }
    } else {
      if (player.y < fy) { player.y = fy; if (player.vy < 0) player.vy = 0; }
      if (lhere > 0.05) {
        /* under an island: stay below the rock shelf until clear water */
        if (player.y > -1.9) { player.y = -1.9; if (player.vy > 0) player.vy = 0; }
      } else if (player.y > SURF_Y) { player.y = SURF_Y; if (player.vy > 0) player.vy = 0; }
      /* solid rocks, spires and the lifepod */
      for (var i = 0; i < world.colliders.length; i++) {
        var c = world.colliders[i];
        if (player.y < c.yMin || player.y > c.yMax) continue;
        var dx = player.x - c.x, dz = player.z - c.z, dd = Math.hypot(dx, dz);
        if (dd < c.r) {
          if (dd < 0.001) { dx = 1; dz = 0; dd = 1; }
          player.x = c.x + dx / dd * c.r; player.z = c.z + dz / dd * c.r;
          var vn = player.vx * dx / dd + player.vz * dz / dd; if (vn < 0) { player.vx -= dx / dd * vn; player.vz -= dz / dd * vn; }
        }
      }
      var pdx = player.x - DW.POD.x, pdz = player.z - DW.POD.z, pdd = Math.hypot(pdx, pdz), pr = 2.3;
      if (pdd < pr && player.y < 0.4 && player.y > -4.7) {
        if (pdd < 0.001) { pdx = 0; pdz = 1; pdd = 1; }
        player.x = DW.POD.x + pdx / pdd * pr; player.z = DW.POD.z + pdz / pdd * pr;
        var vn2 = player.vx * pdx / pdd + player.vz * pdz / pdd; if (vn2 < 0) { player.vx -= pdx / pdd * vn2; player.vz -= pdz / pdd * vn2; }
      }
      var sp = Math.hypot(player.vx, player.vy, player.vz);
      player.moveAmt = damp(player.moveAmt, clamp(sp / 5.0, 0, 1.7), 6, dt);
      player.strafe = damp(player.strafe, r, 5, dt);
      player.camBob += dt * (1.6 + player.moveAmt * 6.2 + (wantBoost ? 2.2 : 0));
      if (S.bubbleT <= 0 && (player.moveAmt > 0.25 || wantBoost)) {
        S.bubbleT = wantBoost ? 0.07 : 0.46 + Math.random() * 0.2;
        var bx = player.x - Math.sin(player.yaw) * 0.5 + Math.cos(player.yaw) * 0.18;
        var bz = player.z - Math.cos(player.yaw) * 0.5 - Math.sin(player.yaw) * 0.18;
        if (player.y < 0.2) env.bubbles.emit(bx, player.y - 0.25, bz, { vx: player.vx * 0.35, vz: player.vz * 0.35, vy: 0.5, size: wantBoost ? 0.14 : 0.1, life: 1.1, alpha: 0.6, rise: 1.2 });
      }
    }
  }

  function updateCamera(dt, vt) {
    if (S.mode === "title") { updateTitleCamera(dt, vt); return; }
    if (S.mode === "playing" && S.launching) {
      /* launch cinematic: the camera follows the rocket from the pad to the surface */
      var lt = S.launchT, pad = X.site("pad"), padY = X.siteY(pad);
      var rise = Math.max(0, lt - 0.9), climb = Math.max(0, rise * rise * 5.6 + rise * 3.4);
      var ry = padY + climb;
      if (worldExp && worldExp.rocket) {
        worldExp.rocket.position.y = padY + climb;
        worldExp.rocket.position.x = pad.x + Math.sin(lt * 0.8) * (lt > 2.4 ? 0.4 : 0);
        if (worldExp.rocketFlame) { worldExp.rocketFlame.visible = lt > 0.6; if (worldExp.rocketFlameMat) worldExp.rocketFlameMat.opacity = 0.7 + 0.25 * Math.sin(S.vt * 40); }
      }
      var oa = 0.9 + lt * 0.16, orad = 15.5 - Math.min(4, lt * 0.5);
      camera.position.set(pad.x + Math.cos(oa) * orad, Math.min(ry + 5.2, 52), pad.z + Math.sin(oa) * orad);
      _v.set(worldExp && worldExp.rocket ? worldExp.rocket.position.x : pad.x, worldExp && worldExp.rocket ? worldExp.rocket.position.y + 3.4 : ry + 3, worldExp && worldExp.rocket ? worldExp.rocket.position.z : pad.z);
      camera.up.set(0, 1, 0);
      camera.lookAt(_v);
      if (Math.abs(camera.fov - 64) > 0.02) { camera.fov = damp(camera.fov, 64, 4, dt); camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld(true);
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      camera.getWorldDirection(_fwd);
      player.trauma = 0;
      return;
    }
    if (S.mode === "playing" && S.rescuing) {
      /* rescue cinematic: slow orbit around the lifepod as the beacon beam climbs */
      var oa = 0.62 + S.rescueT * 0.42, orad = 10.6 - Math.min(2.2, S.rescueT * 0.45), oh = -2.2 + Math.min(1.25, S.rescueT * 0.36);
      camera.position.set(DW.POD.x + Math.cos(oa) * orad, oh, DW.POD.z + Math.sin(oa) * orad);
      _v.set(DW.POD.x, -2.15, DW.POD.z);
      camera.up.set(0, 1, 0);
      camera.lookAt(_v);
      if (Math.abs(camera.fov - 62) > 0.02) { camera.fov = damp(camera.fov, 62, 4, dt); camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld(true);
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      camera.getWorldDirection(_fwd);
      player.trauma = 0;
      return;
    }
    var bob = Math.sin(player.camBob) * 0.045 * Math.min(1.3, player.moveAmt);
    var sway = Math.sin(player.camBob * 0.5) * 0.028 * Math.min(1.3, player.moveAmt);
    var rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    player.trauma = Math.max(0, player.trauma - dt * 1.45);
    var sh = player.trauma * player.trauma;
    var sx = (Math.random() - 0.5) * 0.28 * sh, sy = (Math.random() - 0.5) * 0.28 * sh, sr = (Math.random() - 0.5) * 0.075 * sh;
    var seat = S.riding === "rig" ? 0.95 : S.riding === "skiff" ? 0.62 : S.riding === "goliath" ? 1.75 : 0;
    camera.position.set(player.x + rx * sway * (S.riding ? 0.3 : 1) + sx, player.y + bob + sy + seat + Math.sin(vt * 1.1) * 0.012, player.z + rz * sway * (S.riding ? 0.3 : 1) - sx * 0.5);
    camera.rotation.set(player.pitch + (Math.random() - 0.5) * 0.04 * sh, player.yaw + (Math.random() - 0.5) * 0.04 * sh, player.strafe * 0.02 + Math.sin(player.camBob * 0.5) * 0.012 + sr, "YXZ");
    var wantFov = (S.riding ? (S.riding === "goliath" ? 76 : 78) : 72) + (S.boosting ? 8.5 : 0) + (S.sprinting ? 4 : 0) + (!S.riding && (S.gear.seaglide || S.gear.seaglide2) ? 1.5 : 0);
    if (S.dead) wantFov = 68;
    if (Math.abs(camera.fov - wantFov) > 0.02) { camera.fov = damp(camera.fov, wantFov, 5.5, dt); camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.getWorldDirection(_fwd);
  }
  function updateTitleCamera(dt, vt) {
    var portrait = window.innerWidth / Math.max(1, window.innerHeight) < 0.82;
    if (portrait) {
      var pa = 1.25 + vt * 0.03, prad = 19;
      camera.position.set(-1 + Math.cos(pa) * prad, -5.2 + Math.sin(vt * 0.13) * 0.45, 4.5 + Math.sin(pa) * prad);
      _v.set(-3.4, -4.6 + Math.sin(vt * 0.09) * 0.25, 2.6);
    } else {
      var a = 1.05 + vt * 0.036;
      camera.position.set(-1 + Math.cos(a) * 15, -4.55 + Math.sin(vt * 0.13) * 0.55, 4.5 + Math.sin(a) * 15);
      _v.set(-4.2, -4.85 + Math.sin(vt * 0.09) * 0.25, 2.2);
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(_v);
    if (Math.abs(camera.fov - 68) > 0.02) { camera.fov = damp(camera.fov, 68, 3, dt); camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.getWorldDirection(_fwd);
    player.trauma = 0;
  }

  /* ------------------------------------------------------------ oxygen, air, zones, tips */
  function updateStats(dt) {
    if (!activePlay()) return;
    S.playTime += dt;
    updateRadio(dt);
    var inHab = !!S.hab;
    if (inHab) { var rb = roomBase(S.hab.i); if (rb) rb.growT = Math.min(25, (rb.growT || 0) + dt); }
    if (S.stasisCd > 0) S.stasisCd = Math.max(0, S.stasisCd - dt);
    if (S.roarFlash > 0) S.roarFlash = Math.max(0, S.roarFlash - dt);
    var nearPod = Math.hypot(player.x - DW.POD.x, player.z - DW.POD.z) < 7.8 && player.y > -7.2;
    var nearSurface = player.y > -1.45 && !S.riding;
    var nearVent = false;
    for (var i = 0; i < DW.VENTS.length; i++) { var v = DW.VENTS[i]; if (dist3(player.x, player.y, player.z, v.x, v.ey, v.z) < 3.9) { nearVent = true; break; } }
    var ridingVeh = S.riding ? S.vehicles[S.riding] : null;
    var src = S.riding ? (S.riding === "rig" ? "RIG AIR" : S.riding === "goliath" ? "GOLIATH AIR" : "SKIFF AIR") : (S.hab ? "HABITAT AIR" : (nearSurface ? "SURFACE AIR" : nearVent ? "BUBBLE VENT" : nearPod ? "LIFEPOD AIR" : ""));
    S.airSource = src;
    if (nearPod || inHab) {
      player.o2 = Math.min(player.maxO2, player.o2 + 30 * dt);
      if (player.hp < 100) player.hp = Math.min(100, player.hp + (inHab ? 2.5 : 5) * dt);
    } else if (src !== "") player.o2 = Math.min(player.maxO2, player.o2 + (S.riding ? 26 : nearSurface ? 35 : 22) * dt);
    else {
      var use = 1;
      if (S.gear.rebreather && player.y < -20) use = 0.5;
      player.o2 -= use * dt;
      if (player.o2 <= 0) {
        player.o2 = 0; player.hp -= 9 * dt; S.hurtPulse = 0.5; player.hurtT = Math.max(player.hurtT, 0.22);
        if (player.hp <= 0) { player.hp = 0; triggerDeath("drowned"); return; }
      }
    }
    /* ---- survival bars: hunger, thirst, pressure and the Bloom ---- */
    if (!S.riding) {
      S.hunger = Math.max(0, S.hunger - dt * 0.15);
      S.thirst = Math.max(0, S.thirst - dt * 0.2);
    } else S.hunger = Math.max(0, S.hunger - dt * 0.06);
    if (player.invuln <= 0) {
      if (S.hunger <= 0) { player.hp -= 1.4 * dt; S.hurtPulse = Math.max(S.hurtPulse, 0.15); if (!S.starveSaid) { S.starveSaid = true; toast("Starving! Craft a Ration Pack (Z to eat).", "amber"); } if (S.hunger > 6) S.starveSaid = false; }
      if (S.thirst <= 0) { player.hp -= 2.2 * dt; S.hurtPulse = Math.max(S.hurtPulse, 0.2); if (!S.thirstSaid) { S.thirstSaid = true; toast("Dehydrated! Craft Filtered Water (X to drink).", "amber"); } if (S.thirst > 6) S.thirstSaid = false; }
      if (player.y < -crushLimit() && !S.riding && !inHab) {
        player.hp -= 4 * dt; S.hurtPulse = Math.max(S.hurtPulse, 0.3); player.hurtT = Math.max(player.hurtT, 0.2);
        S.suitWarnT -= dt;
        if (S.suitWarnT <= 0) { S.suitWarnT = 7; A.sfx("alarm"); toast(crushHint(), "amber"); }
      }
      if (S.infected) {
        var deep = (S.zoneId === "lostriver" || S.zoneId === "lava" || S.zoneId === "bloodkelp" || S.zoneId === "jelly" || S.zoneId === "glassreef" || S.zoneId === "sunken" || S.zoneId === "abyssgate" || S.zoneId === "whalefall");
        S.infection = clamp(S.infection + (deep ? 0.42 : 0.11) * dt, 0, 100);
        if (S.infection >= 100) { player.hp -= 1.3 * dt; S.infectWarnT -= dt; if (S.infectWarnT <= 0) { S.infectWarnT = 9; toast("The Bloom is worsening. Find the cure in Ember Hollow.", "amber"); } }
      }
      if (player.hp <= 0) { player.hp = 0; triggerDeath(S.hunger <= 0 ? "starved" : S.thirst <= 0 ? "parched" : S.infected ? "bloom" : "crushed"); return; }
    }
    if (ridingVeh) {
      if (S.riding && S.riding === "skiff" && player.y < -80) { player.y = -80; if (player.vy < 0) player.vy = 0; }
    }
    /* aqua gardens produce a Ration Pack every 25 seconds */
    var gardens = 0;
    for (var b = 0; b < S.bases.length; b++) if (S.bases[b].t === "garden") gardens++;
    if (gardens > 0) {
      S.gardenT += dt;
      if (S.gardenT >= 25) { S.gardenT = 0; if (S.items.food < 9) { S.items.food++; popup("GARDEN +1 FOOD", "mint"); A.sfx("pickup"); } }
    }
    /* water purifiers and vehicle docks */
    var purifiers = 0, docks = 0;
    for (var pb = 0; pb < S.bases.length; pb++) { if (S.bases[pb].t === "purifier") purifiers++; else if (S.bases[pb].t === "dock") docks++; }
    if (purifiers > 0) {
      S.purifierT += dt * purifiers;
      if (S.purifierT >= 40) { S.purifierT = 0; if (S.items.water < 9) { S.items.water++; popup("PURIFIER +1 WATER", "mint"); A.sfx("pickup"); } }
    }
    if (docks > 0) {
      S.dockT += dt;
      if (S.dockT >= 1) {
        S.dockT = 0;
        for (var di = 0; di < S.bases.length; di++) {
          var db = S.bases[di]; if (db.t !== "dock") continue;
          VEH_KEYS.forEach(function (k) {
            var v = S.vehicles[k]; if (!v.built || S.riding === k) return;
            if (Math.hypot(v.x - db.x, v.z - db.z) > 8) return;
            var mh = vehicleMaxHull(k);
            if (v.hull < mh) v.hull = Math.min(mh, v.hull + 18);
            if (v.power < 100) v.power = Math.min(100, v.power + 6);
          });
        }
      }
    }
    if (S.story === 0 && !S.seenRadio.vantage_wake && S.playTime > 2.2) queueRadio("vantage_wake", 0.2);
    if (S.story >= 13 && rocketCount() >= 4 && !S.flags.launchOk) { S.flags.launchOk = true; queueRadio("launch_ok", 0.8); }
    if (player.invuln > 0) player.invuln -= dt;
    if (player.hurtT > 0) player.hurtT = Math.max(0, player.hurtT - dt * 1.15);
    S.hurtPulse = Math.max(0, S.hurtPulse - dt * 1.6);
    S.warnT -= dt; S.heartT -= dt;
    if (S.warnT <= 0) {
      if (player.o2 <= 0.02) { A.sfx("warning"); S.warnT = 1.25; }
      else if (src === "" && player.o2 < 14) { A.sfx("warning"); S.warnT = 2.2; }
    }
    if (S.heartT <= 0) {
      if ((src === "" && player.o2 < 14) || player.hp < 32) { A.sfx("heartbeat"); S.heartT = (player.o2 < 6 || player.hp < 18) ? 0.8 : 1.15; }
    }
    if (!inHab) {
      S.zoneCheck -= dt;
      if (S.zoneCheck <= 0) {
        S.zoneCheck = 0.35;
        var z = DW.zoneAt(player.x, player.y, player.z);
        if (z.id !== S.zoneId) {
          S.zoneId = z.id; S.zone = z.id;
          if (!S.visited[z.id]) { S.visited[z.id] = true; showBanner("NOW ENTERING", z.name, z.sub, "", 4600); }
        }
      }
    }
    if (!S.tipsShown) {
      S.tipT += dt;
      if (S.tipsDone === 0 && S.tipT > 1.0) { S.tipsDone = 1; toast("Gather glowing salvage with E. The fabricator sits on the pod.", "mint"); }
      else if (S.tipsDone === 1 && S.tipT > 5.0) { S.tipsDone = 2; toast(IS_TOUCH ? "Aim at reef life and hold SCAN to log its dossier." : "Aim at reef life and hold K to scan its dossier.", "mint"); }
      else if (S.tipsDone === 2 && S.tipT > 9.4) { S.tipsDone = 3; toast("Craft rations and water at the fabricator. Z eats, X drinks, H heals.", "mint"); S.tipsShown = true; }
    }
  }

  /* ------------------------------------------------------------ Duskjaw behaviour */
  function applyDuskModel(d, dt) {
    var m = d.model;
    if (!m || !m.group.visible) return;
    m.group.position.copy(d.pos);
    var fl = Math.hypot(d.faceX, d.faceZ) || 1;
    var ty = Math.atan2(-d.faceX, -d.faceZ), tp = clamp(Math.atan2(d.faceY, fl), -0.7, 0.7);
    if (d.first) { d.yaw = ty; d.pitch = tp; d.first = false; }
    else { d.yaw = dampAngle(d.yaw, ty, 7, dt); d.pitch = damp(d.pitch, tp, 5, dt); }
    m.group.rotation.set(d.pitch, d.yaw, Math.sin(S.vt * 1.7 + d.phase) * 0.05, "YXZ");
    d.jawCur = damp(d.jawCur, d.jaw, 12, dt);
    m.jaw.rotation.x = -0.45 * d.jawCur;
    if (d.carry) {
      var exC = extras();
      if (exC && exC.loose[d.carry]) {
        var gmC = exC.loose[d.carry];
        gmC.visible = true;
        gmC.position.set(d.pos.x - Math.sin(d.yaw) * 0.9, d.pos.y - 0.1, d.pos.z - Math.cos(d.yaw) * 0.9);
        gmC.rotation.y = d.yaw;
      }
    }
    m.uniforms.uSwim.value = damp(m.uniforms.uSwim.value, d.uSwim, 4, dt);
    var lunge = d.state === "lunge" && d.stunT <= 0;
    var em;
    if (d.kind === "leviathan") em = lunge ? 0x6a1014 : ((d.state === "circle" || d.state === "notice" || d.state === "recover") ? 0x360a0e : 0x22070a);
    else if (d.kind === "stalker") em = lunge ? 0x6a2a08 : ((d.state === "circle" || d.state === "notice" || d.state === "recover") ? 0x341608 : 0x200d06);
    else em = lunge ? 0x4a102e : ((d.state === "circle" || d.state === "notice" || d.state === "recover") ? 0x281238 : 0x160c3a);
    DW.setEmissive(m.bodyMat, em); DW.setEmissive(m.jawMat, em);
    var ei = lunge ? 1.8 : ((d.state === "circle" || d.state === "notice") ? 1.0 : 0.65);
    m.bodyMat.emissiveIntensity = ei; m.jawMat.emissiveIntensity = ei;
  }

  function updateDuskjaws(dt, vt, active) {
    for (var i = 0; i < dusk.length; i++) {
      var d = dusk[i], m = d.model;
      if (d.respawnT > 0) {
        d.respawnT -= dt;
        if (d.respawnT <= 0) resetOneDusk(d);
        else { if (m.group.visible) m.group.visible = false; continue; }
      }
      if (!active) { if (m.group.visible) applyDuskModel(d, dt); continue; }

      var pdx = player.x - d.pos.x, pdy = player.y - d.pos.y, pdz = player.z - d.pos.z;
      var distP = Math.sqrt(pdx * pdx + pdy * pdy + pdz * pdz) || 0.001;
      var hDist = Math.hypot(pdx, pdz) || 0.001;
      var hdx = d.home.x - d.pos.x, hdy = d.home.y - d.pos.y, hdz = d.home.z - d.pos.z;
      var homeLen = Math.sqrt(hdx * hdx + hdy * hdy + hdz * hdz) || 0.001;
      var safe = Math.hypot(player.x - DW.POD.x, player.z - DW.POD.z) < 11.5 || player.y > -2.4;
      var spd = d.kind === "leviathan" ? 1.24 : d.kind === "stalker" ? 1.18 : 1;
      var detect = d.kind === "leviathan" ? 26 : d.kind === "stalker" ? 20 : 18.5;
      var orbitR = d.kind === "leviathan" ? 10.2 : d.kind === "stalker" ? 6.4 : 7.2;

      if (d.stunT > 0) {
        d.stunT -= dt; d.uSwim = 0.15; d.jaw = 0.25 + 0.22 * Math.sin(vt * 34 + d.phase);
        d.pos.x += Math.sin(vt * 40 + d.phase) * 0.015; d.pos.y -= dt * 0.35;
        var sfy = DW.floorY(d.pos.x, d.pos.z) + 1.12; if (d.pos.y < sfy) d.pos.y = sfy;
        if (d.stunT <= 0) { d.stunT = 0; d.state = "recover"; d.t = 0.85; }
        applyDuskModel(d, dt); continue;
      }
      if (d.state !== "return" && (safe || homeLen > d.radius * 3.0 || distP > 34)) { d.state = "return"; d.t = 0; d.growlSaid = false; }

      if (d.state === "patrol") {
        d.angle += dt * (1.9 / Math.max(5, d.radius)) * 2.4;
        var tx = d.home.x + Math.cos(d.angle) * d.radius * 0.68, tz = d.home.z + Math.sin(d.angle) * d.radius * 0.68, ty2 = d.home.y + Math.sin(d.angle * 1.7 + d.phase) * 0.85;
        var mx = tx - d.pos.x, my = ty2 - d.pos.y, mz = tz - d.pos.z, ml = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
        var sp = Math.min(3.0, ml * 1.6) * spd;
        if (ml > 0.25) { d.pos.x += mx / ml * sp * dt; d.pos.y += my / ml * sp * dt; d.pos.z += mz / ml * sp * dt; d.faceX = mx; d.faceY = my * 0.5; d.faceZ = mz; d.uSwim = 1.0; }
        else { d.faceX = -Math.sin(d.angle); d.faceY = 0; d.faceZ = Math.cos(d.angle); d.uSwim = 0.65; }
        d.jaw = 0.1 + 0.08 * Math.sin(vt * 2.2 + d.phase);
        if (d.kind === "stalker" && !d.carry) {
          var exL = extras();
          for (var li = 0; li < X.LOOSE.length; li++) {
            var lo = X.LOOSE[li]; if (S.loose[lo.id]) continue;
            if (exL && exL.loose[lo.id] && exL.loose[lo.id].visible === false) continue;
            var ldx = lo.x - d.pos.x, ldy = lo.y - d.pos.y, ldz = lo.z - d.pos.z;
            if (ldx * ldx + ldy * ldy + ldz * ldz < 36 && distP > 6.5) {
              d.carry = lo.id; S.loose[lo.id] = "carried";
              if (exL && exL.loose[lo.id]) exL.loose[lo.id].visible = false;
              A.sfx("growl");
              if (!S.seenStalkerGrab) { S.seenStalkerGrab = true; toast("A Cinder Stalker snatched a shiny salvage! Slash or stun it to make it drop the loot.", "amber"); }
              break;
            }
          }
        }
        if (d.kind === "leviathan") {
          d.roarT = (d.roarT == null ? 7 : d.roarT) - dt;
          if (d.roarT <= 0 && distP < 46) {
            d.roarT = 15; S.roarFlash = 2.6; A.sfx("roar");
            env.bubbles.burst(d.pos.x, d.pos.y, d.pos.z, 12, { spread: 4.5, size: 0.3, life: 1.8, color: [0.8, 0.9, 1.0], up: 0.4 });
            if (!S.seenLeviRoar) { S.seenLeviRoar = true; toast("A Marrow Leviathan roars through the trench. Answer it with distance — it will grab anything that lingers.", "amber"); }
          }
        }
        if (!safe && distP < detect && homeLen < d.radius * 2.3) {
          d.state = "notice"; d.t = 0; d.jaw = 0.3;
          if (!d.growlSaid) { d.growlSaid = true; A.sfx(d.kind === "leviathan" ? "roar" : "growl"); }
          if (!S.flagDusk) { S.flagDusk = true; toast("A Duskjaw has noticed you. Face it and slash with J, or stun it with Q.", "amber"); }
          if (d.kind === "leviathan" && !S.seenLevi) { S.seenLevi = true; toast("A Marrow Leviathan! Break its line, use cover, or hide behind a vehicle hull.", "amber"); }
          if (d.kind === "stalker" && !S.seenStalker) { S.seenStalker = true; toast("Cinder Stalkers hunt in pairs. Watch for the second one.", "amber"); }
        }
      } else if (d.state === "notice") {
        d.t += dt;
        d.faceX = pdx; d.faceY = pdy * 0.4; d.faceZ = pdz;
        var strafe = d.orbitDir * 1.15 * dt * (hDist > 6.5 ? 1 : -0.5);
        d.pos.x += (-pdz / hDist) * strafe; d.pos.z += (pdx / hDist) * strafe;
        d.pos.y += clamp(pdy * 0.3, -0.6, 0.6) * dt;
        d.uSwim = 0.7; d.jaw = 0.3 + 0.2 * Math.sin(d.t * 16);
        if (d.t > 0.72) { d.state = "circle"; d.t = 0; A.sfx(d.kind === "leviathan" ? "roar" : "lunge"); }
      } else if (d.state === "circle") {
        d.t += dt;
        var ox = -pdx / hDist, oz = -pdz / hDist;
        var radialErr = hDist - orbitR;
        var vx = -oz * d.orbitDir * 4.2 * spd - ox * radialErr * 1.6, vz = ox * d.orbitDir * 4.2 * spd - oz * radialErr * 1.6;
        d.pos.x += vx * dt; d.pos.z += vz * dt;
        d.pos.y += clamp((player.y + 0.35 - d.pos.y) * 1.2, -2.2, 2.2) * dt;
        d.faceX = vx; d.faceY = 0; d.faceZ = vz; d.uSwim = 1.25; d.jaw = 0.22 + 0.1 * Math.sin(vt * 4 + d.phase);
        if (d.t > 2.55) {
          d.state = "lunge"; d.t = 0; d.hitDone = false;
          var lx = player.x + player.vx * 0.22 - d.pos.x, ly = player.y + player.vy * 0.08 - d.pos.y, lz = player.z + player.vz * 0.22 - d.pos.z;
          var ll = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
          d.dirX = lx / ll; d.dirY = ly / ll; d.dirZ = lz / ll; d.jaw = 1; d.uSwim = 2.3; A.sfx("lunge");
          env.bubbles.burst(d.pos.x, d.pos.y, d.pos.z, 5, { spread: 1.2, size: 0.15, life: 1.0, color: [0.75, 0.85, 1.0] });
        }
      } else if (d.state === "lunge") {
        d.t += dt;
        if (d.t < 0.16) {
          var hx = player.x - d.pos.x, hy = player.y - d.pos.y, hz = player.z - d.pos.z, hl = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1;
          d.dirX = damp(d.dirX, hx / hl, 6, dt); d.dirY = damp(d.dirY, hy / hl, 6, dt); d.dirZ = damp(d.dirZ, hz / hl, 6, dt);
          var dl = Math.sqrt(d.dirX * d.dirX + d.dirY * d.dirY + d.dirZ * d.dirZ) || 1; d.dirX /= dl; d.dirY /= dl; d.dirZ /= dl;
        }
        d.pos.x += d.dirX * 12.4 * spd * dt; d.pos.y += d.dirY * 12.4 * spd * dt; d.pos.z += d.dirZ * 12.4 * spd * dt;
        d.faceX = d.dirX; d.faceY = d.dirY; d.faceZ = d.dirZ; d.jaw = 1; d.uSwim = 2.4;
        /* Keep the jaws a readable arm's length from the mask instead of letting the
           body model pass through the camera on a lunge. */
        var spx = d.pos.x - player.x, spy = d.pos.y - player.y, spz = d.pos.z - player.z;
        var spdP = Math.sqrt(spx * spx + spy * spy + spz * spz) || 1;
        var keep = d.kind === "leviathan" ? 6.2 : 3.8;
        if (spdP < keep) {
          var push = keep - spdP; d.pos.x += spx / spdP * push; d.pos.y += spy / spdP * push; d.pos.z += spz / spdP * push;
        }
        var lfy = DW.floorY(d.pos.x, d.pos.z) + 1.15;
        if (d.pos.y < lfy) { d.pos.y = lfy; if (d.t > 0.25) { d.state = "recover"; d.t = 0; d.jaw = 0.2; } }
        var ddx = player.x - d.pos.x, ddy = player.y - d.pos.y, ddz = player.z - d.pos.z, hd2 = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);
        if (!d.hitDone && hd2 < (d.kind === "leviathan" ? 6.4 : 4.6)) {
          d.hitDone = true;
          var dmg = d.kind === "duskjaw" ? (S.scans.duskjaw ? 11 : 15) : d.kind === "stalker" ? (S.scans.stalker ? 13 : 18) : (S.scans.leviathan ? 26 : 34);
          hurtPlayer(dmg, ddx / (hd2 || 1), ddz / (hd2 || 1), d.kind === "duskjaw" ? "bitten" : d.kind === "stalker" ? "stalked" : "leviathan");
          env.bubbles.burst(player.x, player.y, player.z, 10, { spread: 2.2, size: 0.2, life: 1.1, color: [1.0, 0.8, 0.8] });
          if (d.kind === "leviathan" && !S.dead && !S.rescuing && hd2 > 0.01) {
            d.state = "grab"; d.t = 0; d.jaw = 1; player.trauma = 1; S.roarFlash = 1.4;
            if (S.riding) toast("The Leviathan has the " + (S.riding === "goliath" ? "Goliath" : S.riding === "skiff" ? "Skiff" : "Rig") + "! It is shaking you — hold on!", "amber");
            else toast("The Leviathan has you in its jaws! It will let go in a moment.", "amber");
          } else { d.state = "recover"; d.t = 0; d.jaw = 0.18; }
        } else if (d.t > 0.8) { d.state = "recover"; d.t = 0; d.jaw = 0.18; }
      } else if (d.state === "grab") {
        d.t += dt; d.uSwim = 1.8; d.jaw = 1;
        d.faceX = pdx; d.faceY = pdy; d.faceZ = pdz;
        var gx = player.x - d.pos.x, gy = player.y - d.pos.y, gz = player.z - d.pos.z, gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1, keepG = 6.3;
        if (gl > keepG + 0.5 || gl < keepG - 0.5) { d.pos.x += gx / gl * (gl - keepG); d.pos.y += gy / gl * (gl - keepG); d.pos.z += gz / gl * (gl - keepG); }
        player.trauma = Math.max(player.trauma, 0.72);
        if (S.riding) { player.vx += (Math.random() - 0.5) * 5 * dt; player.vz += (Math.random() - 0.5) * 5 * dt; }
        if (Math.random() < dt * 8) env.bubbles.burst(player.x, player.y, player.z, 2, { spread: 1.4, size: 0.16, life: 1.0, color: [1.0, 0.82, 0.8] });
        if (d.t >= 1.15 || S.dead || S.rescuing || S.launching || S.hab) {
          if (!S.dead && !S.rescuing && !S.launching && !S.hab) {
            var gfx = gx / gl, gfz = gz / gl;
            hurtPlayer(5, gfx, gfz, "leviathan");
            if (S.riding && S.vehicles[S.riding]) { player.vx += -gfx * 5; player.vz += -gfz * 5; }
            else if (!S.dead) { player.vx += -gfx * 6; player.vz += -gfz * 6; player.vy += 3.2; }
          }
          d.state = "recover"; d.t = 0; d.jaw = 0.18; d.orbitDir = -d.orbitDir; S.roarFlash = 0;
        }
      } else if (d.state === "recover") {
      } else if (d.state === "recover") {
        d.t += dt; d.uSwim = 0.55; d.jaw = 0.16;
        d.faceX = pdx; d.faceY = pdy * 0.4; d.faceZ = pdz;
        d.pos.x += (-pdx / hDist) * 1.0 * dt; d.pos.z += (-pdz / hDist) * 1.0 * dt;
        d.pos.y += clamp(pdy * 0.25, -0.5, 0.5) * dt;
        if (d.t > 1.05) {
          if (!safe && distP < 26) { d.state = "circle"; d.t = 0; d.orbitDir = -d.orbitDir; }
          else { d.state = "return"; d.t = 0; }
        }
      } else if (d.state === "return") {
        d.t += dt;
        d.pos.x += hdx / homeLen * 4.6 * spd * dt; d.pos.y += hdy / homeLen * 4.6 * spd * dt; d.pos.z += hdz / homeLen * 4.6 * spd * dt;
        d.faceX = hdx; d.faceY = hdy * 0.5; d.faceZ = hdz; d.uSwim = 1.25; d.jaw = 0.2;
        if (homeLen < 2.3) { d.state = "patrol"; d.t = 0; d.angle = Math.atan2(d.pos.z - d.home.z, d.pos.x - d.home.x); d.growlSaid = false; }
        else if (!safe && distP < 11.5 && d.t > 0.7) { d.state = "notice"; d.t = 0; }
      }

      var mfy = DW.floorY(d.pos.x, d.pos.z) + (d.kind === "leviathan" ? 2.6 : 1.15);
      if (d.pos.y < mfy) d.pos.y = mfy;
      var plim = boundLim();
      d.pos.x = clamp(d.pos.x, -plim, plim); d.pos.z = clamp(d.pos.z, -plim, plim); d.pos.y = clamp(d.pos.y, -175, -0.9);
      applyDuskModel(d, dt);
    }
  }

  /* ------------------------------------------------------------ HUD refresh */
  function updateHud(dt) {
    if (!player || !D.hpFill) return;
    var mO2 = player.maxO2 || 60;
    var pct = clamp(player.o2 / mO2 * 100, 0, 100);
    D.hpFill.style.width = clamp(player.hp, 0, 100).toFixed(1) + "%";
    D.stFill.style.width = clamp(S.stamina, 0, 100).toFixed(1) + "%";
    D.o2Fill.style.width = pct.toFixed(1) + "%";
    setTxt(D.hpTxt, String(Math.max(0, Math.round(player.hp))));
    setTxt(D.stTxt, String(Math.round(S.stamina)));
    setTxt(D.o2Txt, Math.ceil(Math.max(0, player.o2)) + "s");
    var aboveSurf = player.y > 0.05;
    setTxt(D.depthTxt, aboveSurf ? "ABOVE WATER" : "DEPTH " + Math.max(0, Math.round(-player.y)) + " m");
    if (D.surfChip && window.DDSurf) {
      var sinfo = window.DDSurf.info(S.vt, camera.position.y);
      setTxt(D.surfClock, sinfo.clock);
      setTxt(D.surfZone, DW.zoneAt(player.x, player.y, player.z).name);
      setCls(D.surfChip, "below", !sinfo.above);
    }
    var src = S.airSource || "";
    var refilling = src !== "" && player.o2 < mO2 - 0.4;
    var low = src === "" && player.o2 < 15.5;
    var drowning = src === "" && player.o2 <= 0.02;
    setCls(D.o2Card, "low", low || drowning);
    setCls(D.o2Card, "refill", refilling);
    setTxt(D.o2State, src ? src : (low ? "LOW OXYGEN" : ""));
    setTxt(D.airTxt, src ? (refilling ? "REFILLING" : "TANK FULL") : (low ? "FIND AIR" : "CONSUMING"));
    var o2v = 0;
    if (src === "") { if (drowning) o2v = 1; else if (player.o2 < 20) o2v = clamp((20 - player.o2) / 20, 0, 1); }
    D.o2Vignette.style.opacity = (o2v * 0.82).toFixed(2);
    var flash = clamp(player.hurtT * 0.7 + S.hurtPulse * 0.35 + S.stunFlash * 0.2, 0, 1);
    D.dmgFlash.style.opacity = flash.toFixed(2);
    setCls(document.body, "boosting", !!S.boosting);
    setCls(D.lampState, "off", !player.lampOn);
    setTxt(D.lampTxt, player.lampOn ? "LAMP ON" : "LAMP OFF");
    setTxt(D.resScrap, String(S.resources.scrap)); setTxt(D.resQuartz, String(S.resources.quartz));
    setTxt(D.resKelp, String(S.resources.kelp)); setTxt(D.resBio, String(S.resources.bio));
    if (D.resCopper) setTxt(D.resCopper, String(S.resources.copper || 0));
    if (D.resLumen) setTxt(D.resLumen, String(S.resources.lumen || 0));
    if (D.resSalt) setTxt(D.resSalt, String(S.resources.salt || 0));
    if (D.resCrystal) setTxt(D.resCrystal, String(S.resources.crystal || 0));
    if (D.huFill) { D.huFill.style.width = clamp(S.hunger, 0, 100).toFixed(1) + "%"; setTxt(D.huTxt, String(Math.round(S.hunger))); setCls(D.huFill.parentNode, "low", S.hunger < 20); }
    if (D.thFill) { D.thFill.style.width = clamp(S.thirst, 0, 100).toFixed(1) + "%"; setTxt(D.thTxt, String(Math.round(S.thirst))); setCls(D.thFill.parentNode, "low", S.thirst < 20); }
    if (D.chipFoodN) { setTxt(D.chipFoodN, String(S.items.food || 0)); setCls(D.chipFood, "empty", !S.items.food); }
    if (D.chipWaterN) { setTxt(D.chipWaterN, String(S.items.water || 0)); setCls(D.chipWater, "empty", !S.items.water); }
    if (D.chipMedN) { setTxt(D.chipMedN, String(S.items.med || 0)); setCls(D.chipMed, "empty", !S.items.med); }
    if (D.chipBeaconN) { setTxt(D.chipBeaconN, String(S.items.beacon || 0)); setCls(D.chipBeacon, "empty", !S.items.beacon); }
    if (D.infectFx) D.infectFx.style.opacity = S.infected ? clamp(0.14 + S.infection / 100 * 0.42, 0, 0.58).toFixed(2) : "0";
    if (D.vehCard) {
      var showVeh = !!S.riding;
      D.vehCard.classList.toggle("hidden", !showVeh);
      if (showVeh) {
        var vv = S.vehicles[S.riding];
        setTxt(D.vehName, S.riding === "skiff" ? "SKIFF SUBMERSIBLE" : S.riding === "rig" ? "RIG EXOSUIT" : "GOLIATH MOBILE BASE");
        if (D.vehHullFill) D.vehHullFill.style.width = clamp(vv.hull / vehicleMaxHull(S.riding) * 100, 0, 100).toFixed(1) + "%";
        setTxt(D.vehPower, "POWER " + Math.round(vv.power) + "%");
      }
    }
    if (S.objDirty) { refreshObjective(); S.objDirty = false; }
    if (S.gearDirty) { refreshGearRow(); S.gearDirty = false; }
    if (D.gearLanceChip) {
      if (S.stunCd > 0) { setTxt(D.gearLanceChip, "STUN " + Math.ceil(S.stunCd) + "s"); setCls(D.gearLanceChip, "cool", true); setCls(D.gearLanceChip, "ready", false); }
      else { setTxt(D.gearLanceChip, "STUN READY"); setCls(D.gearLanceChip, "cool", false); setCls(D.gearLanceChip, "ready", true); }
    }
    if (D.gearStasisChip) {
      if (S.stasisCd > 0) { setTxt(D.gearStasisChip, "STASIS " + Math.ceil(S.stasisCd) + "s"); setCls(D.gearStasisChip, "cool", true); setCls(D.gearStasisChip, "ready", false); }
      else { setTxt(D.gearStasisChip, "STASIS READY"); setCls(D.gearStasisChip, "cool", false); setCls(D.gearStasisChip, "ready", true); }
    }
    /* the gear chip row is hidden on touch screens, so the STUN / STASIS buttons show their own cooldown */
    if (D.tStun) {
      if (S.stunCd > 0) { setTxt(D.tStun, Math.ceil(S.stunCd) + "s"); setCls(D.tStun, "cool", true); }
      else { setTxt(D.tStun, "STUN"); setCls(D.tStun, "cool", false); }
    }
    if (D.tStasis) {
      if (S.stasisCd > 0) { setTxt(D.tStasis, Math.ceil(S.stasisCd) + "s"); setCls(D.tStasis, "cool", true); }
      else { setTxt(D.tStasis, "STASIS"); setCls(D.tStasis, "cool", false); }
    }
    if (D.vehFab) D.vehFab.style.display = (S.riding === "goliath") ? "" : "none";
    var threat = null;
    if (S.mode === "playing" && !S.dead && !S.rescuing) {
      for (var i = 0; i < dusk.length; i++) {
        var d = dusk[i]; if (!d.model.group.visible || d.respawnT > 0) continue;
        if (dist3(player.x, player.y, player.z, d.pos.x, d.pos.y, d.pos.z) > (d.kind === "leviathan" ? 38 : 28)) continue;
        if (d.state === "lunge" && d.stunT <= 0) { threat = predatorLabel(d.kind) + " LUNGING"; break; }
        if (d.state === "grab") { threat = predatorLabel(d.kind) + " HAS YOU"; break; }
        if ((d.state === "circle" || d.state === "notice" || d.state === "recover") && !threat) threat = predatorLabel(d.kind) + " CIRCLING";
      }
      if (!threat && S.roarFlash > 0) threat = "MARROW LEVIATHAN CALLING";
    }
    setCls(D.threat, "hidden", !threat);
    if (threat) setTxt(D.threatTxt, threat);
    if (D.hintBar) {
      if (S.playTime > 26 && !IS_TOUCH && !D.hintBar.dataset.faded) { D.hintBar.dataset.faded = "1"; D.hintBar.style.transition = "opacity 1.4s"; D.hintBar.style.opacity = "0"; }
    }
  }

  /* ------------------------------------------------------------ warm vents: rising bubble columns */
  function updateVentBubbles(dt) {
    S.ventT -= dt;
    if (S.ventT > 0) return;
    S.ventT = 0.13;
    for (var i = 0; i < DW.VENTS.length; i++) {
      var v = DW.VENTS[i];
      var dx = v.x - camera.position.x, dy = v.y - camera.position.y, dz = v.z - camera.position.z;
      if (dx * dx + dy * dy + dz * dz > 3600) continue;
      env.bubbles.emit(v.x + (Math.random() - 0.5) * 0.5, v.y + 0.22, v.z + (Math.random() - 0.5) * 0.5, {
        vx: (Math.random() - 0.5) * 0.25, vz: (Math.random() - 0.5) * 0.25, vy: 0.8 + Math.random() * 0.5,
        size: 0.1 + Math.random() * 0.17, life: 1.8 + Math.random() * 0.8, alpha: 0.8, rise: 1.5, wob: 0.28, color: [0.72, 0.95, 1.0], jitter: 0.12
      });
    }
  }

  /* ------------------------------------------------------------ main loop */
  var lastT = performance.now(), fpsAcc = 0, fpsFrames = 0;
  function hideLoader() {
    if (!D.loader) return;
    D.loader.classList.add("out");
    setTimeout(function () { D.loader.classList.add("hidden"); }, 480);
  }
  function loop(now) {
    requestAnimationFrame(loop);
    if (!renderer) return;
    var rawDt = (now - lastT) / 1000;
    lastT = now;
    if (!(rawDt > 0) || rawDt > 0.6) rawDt = 0.016;
    var dt = Math.min(0.1, rawDt);
    S.vt += dt;
    var vt = S.vt;
    fpsAcc += rawDt; fpsFrames++;
    if (fpsAcc >= 0.5) {
      var f = fpsFrames / fpsAcc; S.fps = Math.round(f); fpsAcc = 0; fpsFrames = 0;
      if (S.settings.quality === "auto" && S.mode === "playing" && !S.autoDropped && S.playTime > 4) {
        if (f < 26) { S.fpsLow++; if (S.fpsLow >= 3) { S.autoDropped = true; applyQuality("low"); toast("Graphics lowered to keep the dive smooth.", "amber"); } }
        else S.fpsLow = 0;
      }
    }
    if (window.__arcadeAudio && typeof window.__arcadeAudio.muted === "boolean" && window.__arcadeAudio.muted !== A.isMuted()) { A.setMuted(window.__arcadeAudio.muted); updateMuteUI(); }

    if (S.mode === "playing") {
      if (S.intro.active) { updateIntro(dt); updateDuskjaws(dt, vt, false); }
      else if (S.dead) { updateDead(dt); updateCamera(dt, vt); }
      else if (S.rescuing) { updateRescue(dt); updateCamera(dt, vt); }
      else if (S.launching) { updateLaunch(dt); updateCamera(dt, vt); }
      else if (S.hab) {
        updateHab(dt); updateStats(dt); updateDuskjaws(dt, vt, false); updateInteractions(); updateScan(dt, vt);
      } else {
        updatePlayer(dt); updateStats(dt);
        if (S.mode === "playing" && !S.dead) { updateDuskjaws(dt, vt, true); updateCamera(dt, vt); updateInteractions(); updateScan(dt, vt); }
      }
    } else if (S.mode === "title") {
      updateTitleCamera(dt, vt); updateDuskjaws(dt, vt, false);
    } else {
      updateDuskjaws(dt, vt, false);
    }

    creatures.update(dt, vt);
    world.update(dt, vt, camera);
    if (S.mode === "playing" && !S.launching && S.ready) { syncVehiclesVisual(dt); positionGhost(); }
    if (worldNodes) worldNodes.update(vt, camera);
    updateExtras();
    updateNests(dt);
    updateVentBubbles(dt);
    env.update(dt, vt, camera);
    cullDistant();

    if (S.mode === "playing" || S.mode === "paused" || S.mode === "fabricator" || S.mode === "log") {
      updateHud(dt); updateMarkers(); updateScanUI(); updateCompass(dt);
    }
    updateViewmodel(dt, vt);
    camera.getWorldDirection(_fwd);
    updateSpot(dt);
    A.update(dt, { depth: Math.max(0, -player.y) });
    if (S.mode === "playing" && !S.dead && !S.rescuing) {
      S.autosaveT += dt; if (S.autosaveT >= 8) { S.autosaveT = 0; saveGame(true); }
    }
    if (S.hab && habScene && roomCam) {
      var ra = window.innerWidth / Math.max(1, window.innerHeight);
      if (Math.abs(roomCam.aspect - ra) > 0.001) { roomCam.aspect = ra; roomCam.updateProjectionMatrix(); }
      renderer.render(habScene.scene, roomCam);
    } else renderer.render(scene, camera);
    if (!S.ready && S.mode === "title") { S.ready = true; hideLoader(); }
  }

  /* ------------------------------------------------------------ debug hooks */
  function hasSave() { return !!loadGame(); }
  function findCreatureCenter(species, idx) {
    idx = idx || 0;
    if (species === "sunfin") { var s = creatures.sunfins.list[Math.min(idx, creatures.sunfins.list.length - 1)]; return s ? s.pos : null; }
    if (species === "ray") { var r = creatures.rays.list[Math.min(idx, creatures.rays.list.length - 1)]; return r ? r.pos : null; }
    if (species === "jelly") { var j = creatures.jellies.list[Math.min(idx, creatures.jellies.list.length - 1)]; return j ? j.pos : null; }
    if (species === "skitter") { var k = creatures.skitters.list[Math.min(idx, creatures.skitters.list.length - 1)]; return k ? k.pos : null; }
    if (species === "duskjaw" || species === "stalker" || species === "leviathan") {
      var n = 0;
      for (var i = 0; i < dusk.length; i++) { if (dusk[i].kind !== species) continue; if (n === idx) return dusk[i].pos; n++; }
      return null;
    }
    return null;
  }
  function debugTeleport(x, y, z, opts) {
    opts = opts || {};
    var lim = boundLim();
    player.x = clamp(Number(x) || 0, -lim, lim); player.z = clamp(Number(z) || 0, -lim, lim);
    var ty = Number(y); if (!(ty > -9999)) ty = -4;
    var lh = landH(player.x, player.z);
    if (lh > 0.05) {
      var lg = groundH(player.x, player.z);
      player.y = clamp(ty, lg + EYE_LAND, lg + EYE_LAND + 0.25);
      player.onLand = true; S.onLand = true;
    } else {
      player.y = clamp(ty, DW.floorY(player.x, player.z) + 1.08, SURF_Y);
      player.onLand = false; S.onLand = false;
    }
    player.airborne = false; S.jumpHeld = false;
    player.vx = player.vy = player.vz = 0; player.camBob = 0; player.trauma = 0;
    if (typeof opts.yaw === "number") player.yaw = opts.yaw;
    if (typeof opts.pitch === "number") player.pitch = clamp(opts.pitch, -1.25, 1.25);
    S.scan.id = ""; S.scan.progress = 0; S.attackT = 0;
    return { x: player.x, y: player.y, z: player.z };
  }
  function debugLookAt(x, y, z) {
    var dx = x - player.x, dy = y - player.y, dz = z - player.z;
    player.yaw = Math.atan2(-dx, -dz);
    player.pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.25, 1.25);
    return { yaw: player.yaw, pitch: player.pitch };
  }
  function debugGotoNode(id) {
    var n = null; for (var i = 0; i < worldNodes.list.length; i++) if (worldNodes.list[i].id === id) n = worldNodes.list[i];
    if (!n) return false;
    var dx = DW.POD.x - n.x, dz = DW.POD.z - n.z, dl = Math.hypot(dx, dz) || 1;
    var px = n.x + dx / dl * 2.6, pz = n.z + dz / dl * 2.6;
    var py = clamp(Math.max(DW.floorY(px, pz) + 1.2, n.y + 0.25), DW.floorY(px, pz) + 1.08, -0.7);
    debugTeleport(px, py, pz); debugLookAt(n.x, n.y + 0.05, n.z); S.zoneCheck = 0.01;
    return true;
  }
  function debugGotoCell(id) {
    var c = DW.CELL_POS[id]; if (!c) return false;
    var ap = DW.CELL_APPROACH && DW.CELL_APPROACH[id];
    var dx, dz, dl;
    if (ap) { dx = ap.x; dz = ap.z; dl = 1; } else { dx = DW.POD.x - c.x; dz = DW.POD.z - c.z; dl = Math.hypot(dx, dz) || 1; }
    var px = c.x + dx / dl * 4.35, pz = c.z + dz / dl * 4.35;
    var py = clamp(Math.max(DW.floorY(px, pz) + 1.2, c.y + 0.6), DW.floorY(px, pz) + 1.08, -0.7);
    debugTeleport(px, py, pz); debugLookAt(c.x, c.y + 0.05, c.z); S.zoneCheck = 0.01;
    return true;
  }
  function debugGotoStation(name) {
    var st = DW.STATIONS[name]; if (!st) return false;
    var px = st.x * 0.32, pz = st.z + 2.95;
    var py = clamp(Math.max(DW.floorY(px, pz) + 1.2, st.y - 0.5), DW.floorY(px, pz) + 1.08, -0.7);
    debugTeleport(px, py, pz); debugLookAt(st.x, st.y + 0.05, st.z); S.zoneCheck = 0.01;
    return true;
  }
  function debugGotoCreature(species, idx) {
    var c = findCreatureCenter(species, idx); if (!c) return false;
    var dx = DW.POD.x - c.x, dz = DW.POD.z - c.z, dl = Math.hypot(dx, dz) || 1;
    var dist = species === "duskjaw" ? 7.4 : 6.6;
    var px = c.x + dx / dl * dist, pz = c.z + dz / dl * dist;
    var py = clamp(Math.max(DW.floorY(px, pz) + 1.2, c.y + 0.25), DW.floorY(px, pz) + 1.08, -0.7);
    debugTeleport(px, py, pz); debugLookAt(c.x, c.y, c.z); S.zoneCheck = 0.01;
    return true;
  }
  function debugAimAt(species, idx) {
    var c = findCreatureCenter(species, idx); if (!c) return false;
    debugLookAt(c.x, c.y, c.z); return true;
  }
  function debugGotoSite(id) {
    var s = X.site(id); if (!s) return false;
    var dx = DW.POD.x - s.x, dz = DW.POD.z - s.z, dl = Math.hypot(dx, dz) || 1;
    var back = s.kind === "seabase" ? s.r * 0.62 + 0.5 : s.r * 0.5;
    var px = s.x + dx / dl * back, pz = s.z + dz / dl * back;
    var aimY = X.siteY(s) + (s.kind === "bloom" ? 2.6 : s.kind === "vault" ? 3.2 : 1.4);
    if (S.riding) exitVehicle(false);
    if (S.hab) exitHabitat(false);
    var py;
    if (s.surface) {
      if (!(landH(px, pz) > 0.05)) { px = s.x; pz = s.z; }
      py = groundH(px, pz) + EYE_LAND;
    } else {
      py = clamp(Math.max(DW.floorY(px, pz) + 1.3, aimY - 1.0), DW.floorY(px, pz) + 1.08, -0.7);
    }
    debugTeleport(px, py, pz);
    debugLookAt(s.x, aimY, s.z);
    S.zoneCheck = 0.01;
    return { x: px, y: player.y, z: pz, dist: dist3(px, player.y, pz, s.x, aimY, s.z) };
  }
  function debugState() {
    var t = S.target;
    return {
      mode: S.mode, ready: S.ready, time: S.playTime, vt: S.vt, hp: player.hp, o2: player.o2, maxO2: player.maxO2, stamina: S.stamina,
      pos: { x: player.x, y: player.y, z: player.z }, yaw: player.yaw, pitch: player.pitch,
      resources: JSON.parse(JSON.stringify(S.resources)),
      gear: JSON.parse(JSON.stringify(S.gear)),
      scans: JSON.parse(JSON.stringify(S.scans)), scanCount: scanCount(), cells: S.cells,
      cellTaken: { cargo: !!S.cellTaken.cargo, trench: !!S.cellTaken.trench }, batteryCrafted: S.batteryCrafted, installed: S.installed,
      rescuing: S.rescuing, dead: S.dead, deadT: S.deadT, victory: S.victoryShown, victoryShown: S.victoryShown,
      target: t ? (t.type + (t.id ? ":" + t.id : "")) : null, targetLabel: t ? t.label : "",
      promptText: (D.prompt && !D.prompt.classList.contains("hidden")) ? D.promptTxt.textContent : "",
      scanCand: S.scanCand ? S.scanCand.species : null, scanProgress: S.scan.progress, scanId: S.scan.id, scanDoneT: S.scan.doneT,
      zone: S.zoneId, zoneName: DW.zoneAt(player.x, player.y, player.z).name, airSource: S.airSource, lampOn: player.lampOn,
      onLand: !!player.onLand, crush: crushLimit(), stages: X.STAGES.length,
      surf: (function () {
        if (!window.DDSurf) return null;
        var si = window.DDSurf.info(S.vt, camera.position.y);
        var isl = window.DDSurf.islandAt(player.x, player.z);
        return { above: si.above, clock: si.clock, dayNum: si.dayNum, night: si.night, island: isl ? isl.name : "OPEN OCEAN", ground: groundH(player.x, player.z) };
      })(),
      saved: hasSave(), best: S.best, quality: S.resolvedQuality, settingQuality: S.settings.quality, softwareGL: S.softwareGL, touch: IS_TOUCH,
      overlay: { how: !D.how.classList.contains("hidden"), title: S.mode === "title", pause: S.mode === "paused", fab: S.mode === "fabricator", log: S.mode === "log", victory: S.mode === "victory" },
      fabOpen: S.mode === "fabricator", logOpen: S.mode === "log",
      fps: S.fps, calls: renderer ? renderer.info.render.calls : 0, tris: renderer ? renderer.info.render.triangles : 0,
      programs: renderer && renderer.info.programs ? renderer.info.programs.length : 0, geometries: renderer ? renderer.info.memory.geometries : 0, textures: renderer ? renderer.info.memory.textures : 0,
      markers: Object.keys(markers).map(function (k) { return { id: k, shown: !!markers[k].shown }; }),
      cellsPos: { cargo: DW.CELL_POS.cargo, trench: DW.CELL_POS.trench }, stations: DW.STATIONS, vents: DW.VENTS,
      dusk: dusk.map(function (d) { return { kind: d.kind, name: d.name, state: d.state, hp: d.hp, stunT: d.stunT, respawnT: d.respawnT, visible: d.model.group.visible, dist: dist3(player.x, player.y, player.z, d.pos.x, d.pos.y, d.pos.z), pos: { x: d.pos.x, y: d.pos.y, z: d.pos.z } }; }),
      ray: (function () { var r = creatures.rays.list[0]; return { x: r.pos.x, y: r.pos.y, z: r.pos.z, dist: dist3(player.x, player.y, player.z, r.pos.x, r.pos.y, r.pos.z) }; })(),
      scansDone: scanCount(), attacks: S.attackT, stunCd: S.stunCd, battle: S.flagDusk, stasisCd: S.stasisCd,
      hab: S.hab ? { i: S.hab.i, x: S.hab.x, z: S.hab.z, yaw: S.hab.yaw, pitch: S.hab.pitch } : null, lockerBase: S.lockerBase,
      items: JSON.parse(JSON.stringify(S.items)), beacons: JSON.parse(JSON.stringify(S.beacons)), frags: JSON.parse(JSON.stringify(S.frags)),
      bps: Object.keys(S.bp).filter(function (k) { return S.bp[k]; }), roarFlash: S.roarFlash
    };
  }
  function installDebug() {
    window.__driftdeep = {
      get ready() { return S.ready; },
      get mode() { return S.mode; },
      getState: debugState,
      getNodes: function () { return worldNodes.list.map(function (n) { return { id: n.id, res: n.res, x: n.x, y: n.y, z: n.z, taken: n.taken }; }); },
      getCells: function () { return world.cells.map(function (c) { return { id: c.id, x: c.x, y: c.y, z: c.z, taken: c.taken }; }); },
      getSpecies: function () { return SPECIES.map(function (s) { return { id: s.id, name: s.name }; }); },
      startNew: function () { var r = startNewGame(); finishIntro(); return r; },
      startNewWithIntro: function () { return startNewGame(); },
      skipIntro: finishIntro,
      introActive: function () { return S.intro.active; },
      continueGame: function () { return continueGame(); },
      pause: pauseGame, resume: resumeGame, quitToTitle: quitToTitle,
      openLog: openLog, closeLog: closeLog, openFab: openFabricator, closeFab: closeFabricator,
      closeOverlay: function () { if (S.mode === "fabricator") closeFabricator(); else if (S.mode === "log") closeLog(); else if (S.mode === "paused") resumeGame(); return S.mode; },
      openHow: openHow, closeHow: closeHow, toggleMute: toggleMute,
      teleport: debugTeleport, lookAtPoint: debugLookAt, gotoPod: function () { return debugGotoStation("fab"); },
      gotoNode: debugGotoNode, gotoCell: debugGotoCell, gotoStation: debugGotoStation, gotoCreature: debugGotoCreature, aimAt: debugAimAt,
      interact: doInteract, attack: attack, useStun: useStun, toggleLamp: toggleLamp,
      grant: function (res, n) { if (!(res in S.resources)) return false; S.resources[res] = clamp(S.resources[res] + (Number(n) || 1), 0, 99); updateHud(0); if (S.mode === "fabricator") renderFab(); return S.resources[res]; },
      setO2: function (n) { player.o2 = clamp(Number(n) || 0, 0, player.maxO2); updateHud(0); return player.o2; },
      damage: function (n) { if (!activePlay()) return false; player.invuln = 0; player.hp = Math.max(0, player.hp - (Number(n) || 10)); player.hurtT = 1; player.trauma = 0.5; A.sfx("hurt"); if (player.hp <= 0) triggerDeath("test"); updateHud(0); return player.hp; },
      heal: function () { player.hp = 100; updateHud(0); return player.hp; },
      craft: function (id) { return craftRecipe(id); },
      installBattery: function () { return installBattery(); },
      scanAllForTest: function () { SPECIES.forEach(function (s) { S.scans[s.id] = true; }); S.objDirty = true; refreshObjective(); updateHud(0); return scanCount(); },
      setQuality: function (q) { S.settings.quality = q; S.autoDropped = false; S.fpsLow = 0; S.qualityChosen = true; S.autoLow = false; applyQuality(q); return S.resolvedQuality; },
      storyState: function () { return { stage: S.story, title: storyTitle(), flags: JSON.parse(JSON.stringify(S.flags)), bp: JSON.parse(JSON.stringify(S.bp)), infected: !!S.infected, infection: Math.round(S.infection), rocket: rocketCount(), bases: S.bases.length, radioQueue: S.radioQueue.map(function (q) { return q.id; }), radioShow: S.radioShow, riding: S.riding, buildMode: !!S.buildMode, hunger: Math.round(S.hunger), thirst: Math.round(S.thirst), items: JSON.parse(JSON.stringify(S.items)) }; },
      setStory: function (n, silent) { S.story = clamp(Number(n) || 0, 0, X.STAGES.length - 1); S.objDirty = true; refreshObjective(); return S.story; },
      unlockBp: function (k) { if (k) { S.bp[k] = true; S.objDirty = true; refreshObjective(); if (S.mode === "fabricator") renderFab(); } return !!S.bp[k]; },
      setVitals: function (o) { o = o || {}; if (o.hunger != null) S.hunger = clamp(Number(o.hunger), 0, 100); if (o.thirst != null) S.thirst = clamp(Number(o.thirst), 0, 100); if (o.infection != null) S.infection = clamp(Number(o.infection), 0, 100); if (o.infected != null) S.infected = !!o.infected; if (o.hp != null) player.hp = clamp(Number(o.hp), 0, 100); updateHud(0); return { hunger: S.hunger, thirst: S.thirst, infection: S.infection, infected: !!S.infected, hp: player.hp }; },
      item: function (k, n) { if (!(k in S.items)) return false; S.items[k] = clamp((S.items[k] || 0) + (n == null ? 1 : Number(n)), 0, 99); updateHud(0); return S.items[k]; },
      useItem: useItem,
      goto: debugGotoSite,
      interactSite: interactSite,
      gotoSurf: function (id) {
        var sn = null; for (var i = 0; i < X.SURF_NODES.length; i++) if (X.SURF_NODES[i].id === id) sn = X.SURF_NODES[i];
        if (!sn) return false;
        var dx = sn.x - DW.POD.x, dz = sn.z - DW.POD.z, dl = Math.hypot(dx, dz) || 1;
        var px = sn.x - dx / dl * 1.7, pz = sn.z - dz / dl * 1.7;
        if (!(landH(px, pz) > 0.05)) { px = sn.x; pz = sn.z; }
        if (S.riding) exitVehicle(false); if (S.hab) exitHabitat(false);
        debugTeleport(px, groundH(px, pz) + EYE_LAND, pz); debugLookAt(sn.x, sn.y, sn.z); S.zoneCheck = 0.01;
        return { x: px, y: player.y, z: pz };
      },
      getSurf: function () { return X.SURF_NODES.map(function (n) { return { id: n.id, res: n.res, x: n.x, y: n.y, z: n.z, taken: !!S.surfTaken[n.id] }; }); },
      surfInfo: function () {
        if (!window.DDSurf) return null;
        var si = window.DDSurf.info(S.vt, camera.position.y), isl = window.DDSurf.islandAt(player.x, player.z);
        return { onLand: !!player.onLand, y: player.y, ground: groundH(player.x, player.z), island: isl ? isl.name : "", above: si.above, clock: si.clock, dayNum: si.dayNum, night: si.night, zone: DW.zoneAt(player.x, player.y, player.z).name };
      },
      setClock: function (tod) { return (window.DDSurf && window.DDSurf.setClock) ? window.DDSurf.setClock(tod) : ""; },
      getStages: function () { return X.STAGES.map(function (s) { return { id: s.id, title: s.title }; }); },
      triggerRadio: function (id) { S.seenRadio[id] = false; queueRadio(id, 0.05); return true; },
      nextRadio: nextRadio,
      skipRadio: function () { while (S.radioQueue.length) { var q = S.radioQueue.shift(); S.seenRadio[q.id] = true; if (S.radioLog.indexOf(q.id) < 0) S.radioLog.push(q.id); } dismissRadio(); S.radioNextAt = 0; return true; },
      finishRescue: function () { if (S.rescuing) { S.rescueT = 3.7; } return true; },
      toggleBuild: toggleBuild, placeBase: placeBase, selectBase: function (i) { S.buildSel = clamp(Number(i) || 0, 0, X.BASE_TYPES.length - 1); if (S.buildMode) { renderBuildPanel(); setBuildGhost(X.BASE_TYPES[S.buildSel].id); } return S.buildSel; },
      enterVehicle: enterVehicle, exitVehicle: function () { return exitVehicle(false); },
      launch: launchRocket, launchState: function () { return { launching: !!S.launching, t: S.launchT, victory: !!S.victoryShown }; },
      getBases: function () { return JSON.parse(JSON.stringify(S.bases)); },
      getVehicles: function () { return JSON.parse(JSON.stringify(S.vehicles)); },
      spawnAt: function (kind, x, z, yaw) { return spawnVehicle(kind, x, z, yaw); },
      getSites: function () { return X.SITES.map(function (s) { return { id: s.id, name: s.name, x: s.x, y: X.siteY(s), z: s.z, r: s.r }; }); },
      setRenderScale: function (s) { S.renderScaleOverride = clamp(Number(s) || 1, 0.35, 2); applyQuality(S.settings.quality); return S.renderScaleOverride; },
      gotoFrag: function (id) {
        var f = fragById(id); if (!f) return false;
        var dx = DW.POD.x - f.x, dz = DW.POD.z - f.z, dl = Math.hypot(dx, dz) || 1;
        var px = f.x + dx / dl * 4.2, pz = f.z + dz / dl * 4.2, py = clamp(Math.max(DW.floorY(px, pz) + 1.2, f.y), DW.floorY(px, pz) + 1.08, -0.7);
        if (S.riding) exitVehicle(false); if (S.hab) exitHabitat(false);
        debugTeleport(px, py, pz); debugLookAt(f.x, f.y, f.z); S.zoneCheck = 0.01; return { x: px, y: py, z: pz };
      },
      gotoLoose: function (id) {
        var lo = looseById(id); if (!lo) return false;
        var dx = DW.POD.x - lo.x, dz = DW.POD.z - lo.z, dl = Math.hypot(dx, dz) || 1;
        var px = lo.x + dx / dl * 2.6, pz = lo.z + dz / dl * 2.6, py = clamp(Math.max(DW.floorY(px, pz) + 1.2, lo.y), DW.floorY(px, pz) + 1.08, -0.7);
        if (S.riding) exitVehicle(false); if (S.hab) exitHabitat(false);
        debugTeleport(px, py, pz); debugLookAt(lo.x, lo.y, lo.z); return { x: px, y: py, z: pz };
      },
      gotoNest: function (id) {
        for (var i = 0; i < X.NESTS.length; i++) if (X.NESTS[i].id === id) {
          var ne = X.NESTS[i], px = ne.x + 2.95, pz = ne.z, py = clamp(DW.floorY(px, pz) + 1.3, DW.floorY(px, pz) + 1.08, -0.7);
          if (S.riding) exitVehicle(false); if (S.hab) exitHabitat(false);
          debugTeleport(px, py, pz); debugLookAt(ne.x, ne.y + 1.4, ne.z); return true;
        }
        return false;
      },
      dropBeacon: dropBeacon, useStasis: useStasis,
      enterHab: enterHabitat, exitHab: function () { return exitHabitat(false); },
      habInteract: habInteract,
      getHabStations: function () { return habScene ? habScene.stations.map(function (s) { return { id: s.id, label: s.label, x: s.x, y: s.y, z: s.z }; }) : []; },
      aimHab: function (id) {
        if (!S.hab || !habScene) return false;
        for (var i = 0; i < habScene.stations.length; i++) if (habScene.stations[i].id === id) {
          var s = habScene.stations[i], dx = s.x - S.hab.x, dy = s.y - habScene.eye, dz = s.z - S.hab.z;
          S.hab.yaw = Math.atan2(-dx, -dz); S.hab.pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.1, 1.1); return true;
        }
        return false;
      },
      lockerAction: lockerAction, closeLocker: closeLocker, getLockerBase: function () { return S.lockerBase; },
      getExtras: function () {
        return {
          frags: X.FRAGMENTS.map(function (f) { return { id: f.id, bp: f.bp, x: f.x, y: f.y, z: f.z, found: !!S.frags[f.id] }; }),
          loose: X.LOOSE.map(function (l) { return { id: l.id, x: l.x, z: l.z, state: S.loose[l.id] || "" }; }),
          nests: nests.map(function (n) { return { id: n.id, x: n.x, z: n.z, active: n.active, cooldown: Math.round(n.cooldown * 10) / 10 }; }),
          beacons: JSON.parse(JSON.stringify(S.beacons)), bp: JSON.parse(JSON.stringify(S.bp)), items: JSON.parse(JSON.stringify(S.items))
        };
      },
      getPredators: function () { return dusk.map(function (d) { return { kind: d.kind, name: d.name, state: d.state, hp: d.hp, stunT: d.stunT, carry: d.carry || null, respawnT: d.respawnT, x: d.pos.x, y: d.pos.y, z: d.pos.z }; }); },
      gotoPredator: function (kind, idx) { return debugGotoCreature(kind, idx || 0); },
      forceNest: function (id) { for (var i = 0; i < nests.length; i++) if (nests[i].id === id) { nests[i].cooldown = 0; return true; } return false; },
      getRecipes: function () { return X.RECIPES.map(function (r) { return { id: r.id, kind: r.kind, cat: r.cat, bp: r.bp || "", item: r.item || "" }; }); },
      getBlueprints: function () { return JSON.parse(JSON.stringify(X.BLUEPRINTS)); },
      title: function () { victoryToTitle(); return S.mode; }
    };
  }

  /* ------------------------------------------------------------ boot */
  installDebug();
  if (IS_TOUCH) document.body.classList.add("touch-mode");
  try { initScene(); }
  catch (err) {
    if (window.console && console.error) console.error(err);
    if (D.loadTxt) D.loadTxt.textContent = "The dive could not start. Reload the page to try again.";
  }
})();
