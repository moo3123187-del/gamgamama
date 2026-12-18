/* Driftdeep — game loop, input, HUD, saving, interactions and Duskjaw AI. */
(function () {
  "use strict";
  var DW = window.DDWorld, T = window.THREE, A = window.DDAudio;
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
   "victory", "vicTag", "vicTime", "vicScans", "vicGear", "vicCells", "vicBest", "againBtn", "titleBtn"].forEach(function (id) { D[id] = $(id); });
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
    duskjaw: '<svg viewBox="0 0 24 24"><path d="M3 12c5-5 11-6 17-2l-2 2c-2 4-7 6-13 4 3-1 5-2 6-4-3 2-6 2-8 0z"/><path d="M16 10l2-4 1 5M16 14l2 4 1-5"/></svg>'
  };
  var RES_KEYS = ["scrap", "quartz", "kelp", "bio"];
  var RES_LABEL = { scrap: "Scrap", quartz: "Quartz", kelp: "Kelp Fiber", bio: "Bio-Gel" };
  var RECIPES = [
    { id: "tank", kind: "gear", name: "High-Capacity Tank", tag: "O2 60s → 110s", cost: { quartz: 2, kelp: 2 }, needCells: 0,
      desc: "A twin-cell rebreather strapped beside your tank. Raises your air supply to 110 seconds." },
    { id: "fins", kind: "gear", name: "Fins", tag: "+30% swim speed", cost: { kelp: 2, scrap: 1 }, needCells: 0,
      desc: "Flexible kelp-weave fins. Swim faster and turn wide getaways into easy escapes." },
    { id: "seaglide", kind: "gear", name: "Seaglide", tag: "Faster cruise · stronger boost", cost: { scrap: 3, quartz: 2, kelp: 2 }, needCells: 0,
      desc: "A hand thruster that pulls you through open water. Faster cruise, a stronger boost and a trail of bubbles." },
    { id: "lance", kind: "gear", name: "Stun Lance", tag: "Heavier slash · Q stuns", cost: { scrap: 2, quartz: 2, bio: 1 }, needCells: 0,
      desc: "A shock lance for close work. Replaces your knife with heavier hits, and Q releases a stun burst around you." },
    { id: "battery", kind: "battery", name: "Beacon Battery", tag: "Calls rescue when installed", cost: { scrap: 3, quartz: 3, bio: 2 }, needCells: 2,
      desc: "The last piece of the puzzle. Takes both Energy Cells and a full charge from the fabricator. Install it at the lifepod antenna." }
  ];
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
  ];

  /* ------------------------------------------------------------ runtime state */
  var renderer, scene, camera, env, world, worldNodes, creatures, spot, viewRoot, viewKnife, viewLance;
  var S = {
    ready: false, mode: "loading", started: false, vt: 0, playTime: 0,
    resources: { scrap: 0, quartz: 0, kelp: 0, bio: 0 }, gear: { tank: false, fins: false, seaglide: false, lance: false },
    cells: 0, cellTaken: { cargo: false, trench: false }, batteryCrafted: false, installed: false, rescuing: false, rescueT: 0,
    scans: {}, takenNodes: {}, best: null, settings: { sensitivity: 1, invert: false, quality: "high" },
    zone: "", zoneId: "", zoneCheck: 0, visited: {}, target: null, scan: { id: "", progress: 0, doneT: 0, doneSpecies: null },
    scanCand: null, scanTickT: 0, airSource: "", objDirty: true, gearDirty: true, autosaveT: 0, hintFadeT: 0,
    dead: false, deadT: 0, deadCause: "bitten", rescueShown: false, tipsShown: false, tipT: 0, tipsDone: 0,
    stamina: 100, boosting: false, wasBoosting: false, boostLockT: 0, boostRegenDelay: 0, warnT: 0, heartT: 0, bubbleT: 0,
    attackT: 0, attackCd: 0, attackDur: 0.28, stunCd: 0, hurtPulse: 0, flagDusk: false, howFrom: "title",
    fps: 60, fpsLow: 0, autoDropped: false, resolvedQuality: "high", softwareGL: false, autoLow: false, qualityChosen: false, renderScaleOverride: null, bannerTimer: null, toastN: 0, floatingT: 0,
    nowMs: 0, expectingUnlock: false, locked: false, stunFlash: 0, ventT: 0.3,
    intro: { active: false, t: 0, dur: 3.1 }, introBub: 0, viewScan: 0, dossierTimer: null
  };
  var player = {
    x: DW.SPAWN.x, y: DW.SPAWN.y, z: DW.SPAWN.z, vx: 0, vy: 0, vz: 0, yaw: DW.SPAWN.yaw, pitch: DW.SPAWN.pitch,
    hp: 100, maxHp: 100, o2: 60, maxO2: 60, stamina: 100, lampOn: true, camBob: 0, trauma: 0, invuln: 0, hurtT: 0,
    moveAmt: 0, strafe: 0, fov: 68
  };
  var keys = {}, mouseScanHeld = false, dragMouse = null, dragTouch = null;
  var touchMove = { x: 0, y: 0, id: null };
  var touchAct = { rise: false, dive: false, boost: false, scan: false };
  var dusk = [], duskDefs = [];
  var compassTicks = [], compassPins = {}, markers = {}, markerCache = {};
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
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
  function scanCount() { var n = 0; for (var i = 0; i < SPECIES.length; i++) if (S.scans[SPECIES[i].id]) n++; return n; }
  function gearCount() { var n = 0; for (var k in S.gear) if (S.gear[k]) n++; return n; }
  function cellCountFrom(obj) { return (obj && obj.cargo ? 1 : 0) + (obj && obj.trench ? 1 : 0); }
  function maxO2() { return S.gear.tank ? 110 : 60; }

  function loadBest() {
    var b = readLS(BEST_KEY, null);
    if (b && typeof b.time === "number" && b.time > 0 && isFinite(b.time)) return { time: b.time, scans: clamp(Number(b.scans) || 0, 0, 5) };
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
      D.continueBtn.textContent = "Continue dive · " + fmtTime(sv.time) + " · " + cellCountFrom(sv.cellTaken) + "/2 cells";
    } else D.continueBtn.classList.add("hidden");
    if (S.best) D.bestLine.textContent = "Best rescue " + fmtTime(S.best.time) + " · " + S.best.scans + "/5 species logged";
    else D.bestLine.textContent = "No rescue logged yet. The reef is waiting.";
  }

  function snapshotSave() {
    var taken = [];
    for (var id in S.takenNodes) if (S.takenNodes[id]) taken.push(id);
    return {
      v: 1, savedAt: Date.now(), time: Math.round(S.playTime * 10) / 10,
      player: { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch, hp: player.hp, o2: player.o2, stamina: S.stamina, lampOn: player.lampOn },
      resources: { scrap: S.resources.scrap, quartz: S.resources.quartz, kelp: S.resources.kelp, bio: S.resources.bio },
      gear: { tank: !!S.gear.tank, fins: !!S.gear.fins, seaglide: !!S.gear.seaglide, lance: !!S.gear.lance },
      scans: JSON.parse(JSON.stringify(S.scans)), cells: S.cells, cellTaken: { cargo: !!S.cellTaken.cargo, trench: !!S.cellTaken.trench },
      nodes: taken, batteryCrafted: !!S.batteryCrafted, visited: JSON.parse(JSON.stringify(S.visited))
    };
  }
  function saveGame(silent) {
    if (!S.started || S.dead || S.rescuing || S.installed || S.victoryShown) return false;
    if (S.mode === "title" || S.mode === "loading" || S.mode === "victory") return false;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshotSave())); return true; } catch (e) { return false; }
  }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
  function loadGame() {
    var sv = readLS(SAVE_KEY, null);
    if (!sv || sv.v !== 1 || !sv.player) return null;
    if (typeof sv.player.x !== "number" || typeof sv.player.z !== "number" || !isFinite(sv.player.x) || !isFinite(sv.player.z)) return null;
    var clean = {
      time: Math.max(0, Number(sv.time) || 0),
      player: {
        x: clamp(Number(sv.player.x) || 0, -70, 70), y: clamp(Number(sv.player.y) || -4.2, -35, -0.6), z: clamp(Number(sv.player.z) || 18, -70, 70),
        yaw: Number(sv.player.yaw) || 0, pitch: clamp(Number(sv.player.pitch) || 0, -1.25, 1.25),
        hp: clamp(Number(sv.player.hp) || 100, 1, 100), o2: Math.max(0, Number(sv.player.o2) || 0), stamina: clamp(Number(sv.player.stamina) || 100, 0, 100), lampOn: sv.player.lampOn !== false
      },
      resources: { scrap: 0, quartz: 0, kelp: 0, bio: 0 }, gear: { tank: false, fins: false, seaglide: false, lance: false },
      scans: {}, cellTaken: { cargo: !!(sv.cellTaken && sv.cellTaken.cargo), trench: !!(sv.cellTaken && sv.cellTaken.trench) },
      nodes: Array.isArray(sv.nodes) ? sv.nodes.filter(function (x) { return typeof x === "string"; }) : [],
      batteryCrafted: !!sv.batteryCrafted, visited: (sv.visited && typeof sv.visited === "object") ? sv.visited : {}
    };
    RES_KEYS.forEach(function (k) { clean.resources[k] = clamp(Number(sv.resources && sv.resources[k]) || 0, 0, 99); });
    ["tank", "fins", "seaglide", "lance"].forEach(function (k) { clean.gear[k] = !!(sv.gear && sv.gear[k]); });
    SPECIES.forEach(function (sp) { clean.scans[sp.id] = !!(sv.scans && sv.scans[sp.id]); });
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
    var cellsDone = S.cells >= 2, craftDone = S.batteryCrafted, installDone = S.installed;
    function state(el, mode) { if (!el) return; setCls(el, "done", mode === "done"); setCls(el, "active", mode === "active"); setCls(el, "semi", mode === "semi"); }
    state(D.stepCells, cellsDone ? "done" : "active");
    state(D.stepCraft, craftDone ? "done" : (cellsDone ? "active" : "semi"));
    state(D.stepInstall, installDone ? "done" : (craftDone ? "active" : "semi"));
    setTxt(D.stepCellsN, S.cells + "/2");
    setTxt(D.stepCraftN, craftDone ? "Ready" : "—");
    setTxt(D.stepInstallN, installDone ? "Done" : (craftDone ? "Go" : "—"));
    var now;
    if (installDone) now = "Rescue is on its way. Hold your position.";
    else if (craftDone) now = "Install the Beacon Battery at the lifepod antenna console.";
    else if (cellsDone) now = "Craft the Beacon Battery at the lifepod fabricator.";
    else if (S.cells === 1) now = "One Energy Cell secured. The other sits in the trench wreck.";
    else now = "Find the two Energy Cells: cargo wreck and trench wreck.";
    setTxt(D.objectiveNow, now);
    setTxt(D.scanMini, "SCANS " + scanCount() + "/5");
  }
  function refreshGearRow() {
    if (!D.gearRow) return;
    var html = "";
    if (S.gear.tank) html += '<span class="gear-chip">TANK</span>';
    if (S.gear.fins) html += '<span class="gear-chip">FINS</span>';
    if (S.gear.seaglide) html += '<span class="gear-chip">GLIDE</span>';
    if (S.gear.lance) html += '<span class="gear-chip lance ready" id="gearLanceChip">STUN READY</span>';
    D.gearRow.innerHTML = html;
    D.gearLanceChip = $("gearLanceChip");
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
    ["cargo", "trench", "pod"].forEach(function (id) {
      var p = document.createElement("div");
      p.className = "c-pin " + (id === "pod" ? "pod" : "");
      p.style.display = "none";
      D.compassPins.appendChild(p);
      compassPins[id] = p;
    });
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
      placePin(compassPins.pod, DW.POD.x, DW.POD.z, podFar, "pod");
    }
  }

  function buildMarkers() {
    if (!D.markers) return;
    D.markers.innerHTML = "";
    markers = {};
    ["cargo", "trench", "pod"].forEach(function (id) {
      var el = document.createElement("div");
      el.className = "wm " + (id === "pod" ? "pod" : "cell");
      el.innerHTML = '<i class="wm-ic"></i><div class="wm-txt"><b></b><small></small></div>';
      el.style.display = "none";
      D.markers.appendChild(el);
      markers[id] = { el: el, title: el.querySelector("b"), dist: el.querySelector("small"), shown: false };
    });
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
    var on = S.mode === "playing" && !S.dead && !S.victoryShown;
    if (!on) {
      ["cargo", "trench", "pod"].forEach(function (id) { placeMarker(markers[id], { x: 0, y: -999, z: 0 }, "", 0, false); });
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
    d.hp = 100; d.stunT = 0; d.respawnT = 0; d.state = "patrol"; d.t = 0; d.angle = d.phase; d.orbitDir = 1;
    d.hitDone = false; d.jaw = 0.12; d.jawCur = 0.12; d.uSwim = 0.9; d.growlSaid = false; d.yaw = 0; d.pitch = 0; d.first = true;
    d.pos.set(d.home.x + Math.cos(d.angle) * d.radius * 0.5, 0, d.home.z + Math.sin(d.angle) * d.radius * 0.5);
    d.pos.y = Math.max(d.home.y, DW.floorY(d.pos.x, d.pos.z) + 1.6);
    d.faceX = -Math.sin(d.angle); d.faceY = 0; d.faceZ = Math.cos(d.angle);
    if (d.model && d.model.group) { d.model.group.visible = true; d.model.group.position.copy(d.pos); }
  }
  function resetDuskjaws() { for (var i = 0; i < dusk.length; i++) resetOneDusk(dusk[i]); }
  function initDuskjaws() {
    dusk = [];
    var cc = DW.CELL_POS.cargo, tc = DW.CELL_POS.trench;
    duskDefs = [
      { hx: cc.x + 4.8, hz: cc.z + 4.6, radius: 10.5, phase: 0.5, name: "cargo" },
      { hx: tc.x + 4.8, hz: tc.z + 5.8, radius: 14.0, phase: 2.3, name: "trench" },
      { hx: 18, hz: -30, radius: 11.5, phase: 4.4, name: "rim" }
    ];
    for (var i = 0; i < 3; i++) {
      var def = duskDefs[i], hx = def.hx, hz = def.hz;
      var home = new T.Vector3(clamp(hx, -68, 68), DW.floorY(hx, hz) + 3.4, clamp(hz, -68, 68));
      var d = {
        model: creatures.duskjaws.list[i], index: i, name: def.name, home: home, radius: def.radius, phase: def.phase,
        pos: new T.Vector3(), faceX: 1, faceY: 0, faceZ: 0, state: "patrol", t: 0, angle: def.phase,
        hp: 100, maxHp: 100, stunT: 0, respawnT: 0, orbitDir: 1, jaw: 0.12, jawCur: 0.12, uSwim: 0.9,
        hitDone: false, yaw: 0, pitch: 0, growlSaid: false, first: true
      };
      dusk.push(d); resetOneDusk(d);
    }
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
    S.resources = { scrap: 0, quartz: 0, kelp: 0, bio: 0 };
    S.gear = { tank: false, fins: false, seaglide: false, lance: false };
    S.scans = {}; S.cells = 0; S.cellTaken = { cargo: false, trench: false };
    S.batteryCrafted = false; S.installed = false; S.rescuing = false; S.rescueT = 0; S.rescueShown = false; S.victoryShown = false;
    S.dead = false; S.deadT = 0; S.deadCause = "bitten"; S.playTime = 0; S.zone = ""; S.zoneId = ""; S.zoneCheck = 0.08; S.visited = {};
    S.tipsShown = false; S.tipT = 0; S.tipsDone = 0; S.takenNodes = {};
    S.scan = { id: "", progress: 0, doneT: 0, doneSpecies: null }; S.scanCand = null; S.scanTickT = 0; S.target = null;
    S.attackT = 0; S.attackCd = 0; S.attackDur = 0.28; S.stunCd = 0; S.stamina = 100; S.boosting = false; S.wasBoosting = false;
    S.boostLockT = 0; S.boostRegenDelay = 0; S.warnT = 0; S.heartT = 0; S.bubbleT = 0; S.hurtPulse = 0; S.flagDusk = false;
    S.airSource = ""; S.objDirty = true; S.gearDirty = true; S.autosaveT = 0; S.hintFadeT = 0; S.floatingT = 0; S.stunFlash = 0;
    S.autoDropped = false; S.fpsLow = 0; S.howFrom = "title";
    player.x = DW.SPAWN.x; player.y = DW.SPAWN.y; player.z = DW.SPAWN.z; player.vx = 0; player.vy = 0; player.vz = 0;
    player.yaw = DW.SPAWN.yaw; player.pitch = DW.SPAWN.pitch; player.hp = 100; player.maxHp = 100; player.maxO2 = 60; player.o2 = 60;
    player.stamina = 100; player.lampOn = true; player.camBob = 0; player.trauma = 0; player.invuln = 0; player.hurtT = 0; player.moveAmt = 0; player.strafe = 0;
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
    updateMuteUI(); refreshGearRow(); refreshObjective();
    updateHud(0); updateScanUI();
  }

  function applySave() {
    var sv = loadGame();
    if (!sv) return false;
    resetRun(false, true);
    player.x = clamp(sv.player.x, -70, 70); player.z = clamp(sv.player.z, -70, 70);
    player.y = clamp(sv.player.y, DW.floorY(player.x, player.z) + 1.08, -0.55);
    player.yaw = sv.player.yaw; player.pitch = sv.player.pitch;
    S.resources = sv.resources; S.gear = sv.gear; S.scans = sv.scans;
    S.cellTaken = sv.cellTaken; S.cells = cellCountFrom(sv.cellTaken);
    S.batteryCrafted = sv.batteryCrafted; S.visited = sv.visited || {};
    S.playTime = sv.time; S.takenNodes = {};
    sv.nodes.forEach(function (id) { S.takenNodes[id] = true; });
    if (worldNodes) worldNodes.reset(sv.nodes);
    if (world && world.cells) {
      for (var i = 0; i < world.cells.length; i++) {
        var c = world.cells[i]; c.taken = !!S.cellTaken[c.id]; c.group.visible = !c.taken;
        if (c.taken) c.group.position.set(c.x, c.y, c.z);
      }
    }
    player.maxO2 = maxO2(); player.o2 = clamp(sv.player.o2 > 0 ? sv.player.o2 : player.maxO2, 0, player.maxO2);
    player.hp = clamp(sv.player.hp, 1, 100); S.stamina = player.stamina = clamp(sv.player.stamina, 0, 100);
    player.lampOn = sv.player.lampOn !== false;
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
    D.fadeTitle.textContent = cause === "drowned" ? "The deep took you" : "Lost to the deep";
    D.fadeSub.textContent = "The lifepod tether pulls you back…";
    D.fade.classList.add("show");
    A.sfx("die"); A.setPaused(true);
  }
  function respawn() {
    S.dead = false; S.deadT = 0; S.deadCause = "bitten";
    player.hp = 100; player.maxO2 = maxO2(); player.o2 = player.maxO2; S.stamina = 100; player.stamina = 100;
    player.vx = player.vy = player.vz = 0; player.x = 0.9; player.y = -4.2; player.z = 15.0; player.yaw = 0.02; player.pitch = 0.0;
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
    S.installed = true; S.rescuing = true; S.rescueT = 0; S.rescueShown = false;
    player.vx = player.vy = player.vz = 0; clearInputs(); releasePointerLock();
    D.touch.classList.add("hidden"); document.body.classList.add("rescuing");
    D.prompt.classList.add("hidden"); D.scanLabel.classList.add("hidden"); D.scanRing.classList.add("hidden");
    S.target = null; S.scanCand = null; S.scan.progress = 0; S.scan.id = ""; S.scan.doneT = 0;
    if (world.pod.beamGroup) world.pod.beamGroup.visible = true;
    env.bubbles.burst(DW.POD.x, DW.POD.y - 1.2, DW.POD.z + 1.2, 26, { spread: 3.2, size: 0.2, life: 2.2, color: [0.7, 0.98, 1.0] });
    S.objDirty = true; refreshObjective(); updateHud(0); updateScanUI();
    A.sfx("install");
    setTimeout(function () { A.sfx("beacon"); }, 650);
    showBanner("BEACON ONLINE", "RESCUE SIGNAL LOCKED", "A carrier is turning toward Kestrel Reef. Hold your position.", "mint", 4300);
    return true;
  }
  function updateRescue(dt) {
    S.rescueT += dt;
    player.vx = damp(player.vx, 0, 4, dt); player.vy = damp(player.vy, 0.45, 1.6, dt); player.vz = damp(player.vz, 0, 4, dt);
    player.x = damp(player.x, 0.9, 0.55, dt); player.z = damp(player.z, 12.4, 0.55, dt);
    player.y = clamp(player.y + player.vy * dt, -4.6, -2.5);
    player.moveAmt = damp(player.moveAmt, 0.12, 3, dt);
    if (S.rescueT >= 3.3 && !S.victoryShown) showVictory();
  }
  function showVictory() {
    if (S.victoryShown) return;
    S.victoryShown = true; S.rescuing = false; S.installed = true;
    var scans = scanCount(), gc = gearCount();
    A.sfx("rescue");
    var newBest = recordBest();
    var bestTime = S.best ? fmtTime(S.best.time) : fmtTime(S.playTime);
    clearSave();
    D.vicTime.textContent = fmtTime(S.playTime);
    D.vicScans.textContent = scans + " / 5";
    D.vicGear.textContent = gc + " / 4";
    D.vicCells.textContent = "2 / 2";
    D.vicBest.textContent = newBest ? "New best rescue! " + fmtTime(S.playTime) + (scans === 5 ? " · full field log" : "") : "Best rescue: " + bestTime;
    D.vicTag.textContent = scans >= 5
      ? "Every species logged, both cells secured and the beacon burning. A carrier turns toward Kestrel Reef — and the whole reef is still down there."
      : "Your beacon cuts through the static. A carrier turns toward Kestrel Reef. You have time for one last look at the reef.";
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
  function renderFab() {
    if (!D.fabGrid) return;
    D.fabWallet.innerHTML = RES_KEYS.map(function (k) {
      return '<span class="wallet-chip" data-res="' + k + '">' + ICONS[k] + '<span>' + S.resources[k] + '</span></span>';
    }).join("");
    D.fabGrid.innerHTML = RECIPES.map(function (rec) {
      var built = rec.kind === "battery" ? S.batteryCrafted : !!S.gear[rec.id];
      var cellsOk = S.cells >= (rec.needCells || 0);
      var can = !built && cellsOk, costs = "";
      RES_KEYS.forEach(function (k) {
        if (rec.cost[k] == null) return;
        var ok = S.resources[k] >= rec.cost[k];
        if (!ok) can = false;
        costs += '<span class="cost-chip ' + (ok ? "ok" : "no") + '">' + ICONS[k] + '<b>' + S.resources[k] + '/' + rec.cost[k] + '</b>' + RES_LABEL[k] + '</span>';
      });
      var label = built ? (rec.kind === "battery" ? "Battery built" : "Built") : (!cellsOk ? "Need " + rec.needCells + " cells" : (can ? (rec.kind === "battery" ? "Build battery" : "Craft") : "Need materials"));
      return '<article class="fab-card ' + (built ? "built" : "") + ' ' + (rec.kind === "battery" ? "battery" : "") + '">' +
        '<div class="fab-ic">' + ICONS[rec.id] + '</div><h3>' + rec.name + '</h3><p class="fab-tag">' + rec.tag + '</p>' +
        '<p class="fab-desc">' + rec.desc + '</p>' +
        '<div class="fab-bottom"><div class="cost-row">' + costs + '</div>' +
        '<button class="craft-btn ' + (built ? "done" : (can ? "" : "off")) + '" type="button" data-craft="' + rec.id + '" ' + (built || !can ? "disabled" : "") + '>' + label + '</button></div></article>';
    }).join("");
    D.fabCellsLine.textContent = "Energy Cells " + S.cells + " / 2";
    D.fabCellsLine.classList.toggle("full", S.cells >= 2);
  }

  function renderLog() {
    if (!D.logScans) return;
    D.logScanCount.textContent = scanCount() + " / 5";
    D.logScans.innerHTML = SPECIES.map(function (sp) {
      var sc = !!S.scans[sp.id];
      return '<article class="spec-card ' + (sc ? "" : "locked") + '"><div class="spec-ic">' + ICONS[sp.id] + '</div><h3>' + sp.name + '</h3>' +
        '<span class="spec-zone">' + (sc ? sp.zone : "Habitat unknown") + '</span>' +
        '<span class="spec-trait">' + (sc ? sp.trait : "Unscanned") + '</span>' +
        '<p class="spec-note">' + (sc ? sp.note : "No dossier yet. Aim at this creature on the reef and hold K or right click until the ring fills.") + '</p></article>';
    }).join("");
    var gearNames = [];
    if (S.gear.tank) gearNames.push("tank"); if (S.gear.fins) gearNames.push("fins"); if (S.gear.seaglide) gearNames.push("seaglide"); if (S.gear.lance) gearNames.push("stun lance");
    var notes = [
      "Energy Cells secured: " + S.cells + " / 2.",
      S.installed ? "Beacon Battery: installed. Rescue is inbound." : (S.batteryCrafted ? "Beacon Battery: built. Install it at the lifepod antenna." : "Beacon Battery: not built yet."),
      "Gear built: " + (gearNames.length ? gearNames.join(", ") : "nothing yet") + ".",
      "Duskjaw bite: " + (S.scans.duskjaw ? "11 damage (dossier logged)" : "15 damage (scan it to learn where it strikes)") + ".",
      "Rescue time so far: " + fmtTime(S.playTime) + "."
    ];
    D.logNotes.innerHTML = notes.map(function (n) { return "<li>" + n + "</li>"; }).join("");
  }

  function craftRecipe(id) {
    var rec = null;
    for (var i = 0; i < RECIPES.length; i++) if (RECIPES[i].id === id) rec = RECIPES[i];
    if (!rec) return false;
    var already = rec.kind === "battery" ? S.batteryCrafted : !!S.gear[rec.id];
    if (already) return false;
    if (rec.needCells && S.cells < rec.needCells) {
      A.sfx("deny"); toast("The Beacon Battery needs both Energy Cells (" + S.cells + "/2).", "amber"); return false;
    }
    for (var k in rec.cost) if (S.resources[k] < rec.cost[k]) {
      A.sfx("deny"); toast("Not enough materials for " + rec.name + ".", "amber"); return false;
    }
    for (var k2 in rec.cost) S.resources[k2] -= rec.cost[k2];
    if (rec.kind === "battery") S.batteryCrafted = true;
    else {
      S.gear[rec.id] = true;
      if (rec.id === "tank") { player.maxO2 = 110; player.o2 = clamp(player.o2 + 50, 0, 110); popup("+50 O2", "amber"); }
    }
    S.objDirty = true; S.gearDirty = true;
    A.sfx("craft");
    popup("CRAFTED", "amber big");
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
  function findInteraction() {
    if (!activePlay()) return null;
    var f = camForward(), i;
    /* energy cells first when aimed at */
    var order = ["cargo", "trench"], bestCell = null, bestCellScore = 1e9;
    for (i = 0; i < order.length; i++) {
      var id = order[i]; if (S.cellTaken[id]) continue;
      var c = DW.CELL_POS[id]; var a = aimScore(c.x, c.y + 0.05, c.z, f);
      if (a.dist < 5.6 && (a.dot > 0.7 || a.dist < 2.4)) {
        var s = a.dist - a.dot * 2.2; if (s < bestCellScore) { bestCellScore = s; bestCell = { type: "cell", id: id, label: "Take Energy Cell" }; }
      }
    }
    if (bestCell) return bestCell;
    /* salvage nodes */
    var bestNode = null, bestNodeScore = 1e9;
    for (i = 0; i < worldNodes.list.length; i++) {
      var n = worldNodes.list[i]; if (n.taken) continue;
      var an = aimScore(n.x, n.y, n.z, f);
      if (an.dist < 4.8 && (an.dot > 0.42 || an.dist < 2.15)) {
        var sn = an.dist - an.dot * 1.6; if (sn < bestNodeScore) { bestNodeScore = sn; bestNode = { type: "node", id: n.id, label: "Collect " + n.label }; }
      }
    }
    if (bestNode) return bestNode;
    /* consoles on the lifepod */
    var fab = DW.STATIONS.fab, ant = DW.STATIONS.antenna;
    var df = dist3(player.x, player.y, player.z, fab.x, fab.y, fab.z);
    var da = dist3(player.x, player.y, player.z, ant.x, ant.y, ant.z);
    if (df < 4.1 || da < 4.1) {
      if (df <= da) return { type: "fab", label: "Use Fabricator" };
      if (S.batteryCrafted && !S.installed) return { type: "antenna", label: "Install Beacon Battery" };
      return { type: "antenna", label: "Inspect Antenna Console" };
    }
    return null;
  }
  function updateInteractions() {
    if (!activePlay()) {
      if (S.target) { S.target = null; if (D.prompt) D.prompt.classList.add("hidden"); }
      return;
    }
    var t = findInteraction();
    S.target = t;
    if (t) { setCls(D.prompt, "hidden", false); setTxt(D.promptTxt, t.label); }
    else setCls(D.prompt, "hidden", true);
  }
  function doInteract() {
    if (!activePlay()) return false;
    updateInteractions();
    var t = S.target;
    if (!t) {
      /* forgiving fallback: nearest station if the player is right beside it */
      var fab = DW.STATIONS.fab, ant = DW.STATIONS.antenna;
      var df = dist3(player.x, player.y, player.z, fab.x, fab.y, fab.z), da = dist3(player.x, player.y, player.z, ant.x, ant.y, ant.z);
      if (df < 3.9) t = { type: "fab" }; else if (da < 3.9) t = { type: "antenna" }; else return false;
    }
    if (t.type === "node") return collectNode(t.id);
    if (t.type === "cell") return collectCell(t.id);
    if (t.type === "fab") { openFabricator(); return true; }
    if (t.type === "antenna") {
      if (S.batteryCrafted && !S.installed) return installBattery();
      toast("The antenna is dead. Build a Beacon Battery at the Fabricator.", "amber");
      A.sfx("deny"); return false;
    }
    return false;
  }

  /* ------------------------------------------------------------ scanning */
  function findScanCandidate() {
    if (!activePlay()) return null;
    var f = camForward(), best = null, bestScore = 1e9;
    function test(species, px, py, pz, radius) {
      var dx = px - player.x, dy = py - player.y, dz = pz - player.z;
      var dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > 15.5 || dist < 0.02) return;
      var dot = (dx * f.x + dy * f.y + dz * f.z) / dist;
      if (dot <= 0.05) return;
      var ang = Math.acos(clamp(dot, -1, 1));
      var tol = Math.atan2(radius * 1.08, dist) + 0.06;
      if (ang < tol || dist < radius * 1.25) {
        var score = ang / tol + dist * 0.012;
        if (score < bestScore) { bestScore = score; best = { species: species, x: px, y: py, z: pz, dist: dist }; }
      }
    }
    var i;
    for (i = 0; i < creatures.sunfins.list.length; i++) { var s = creatures.sunfins.list[i]; if (s.mesh.visible) test("sunfin", s.pos.x, s.pos.y, s.pos.z, 2.6); }
    for (i = 0; i < creatures.rays.list.length; i++) { var r = creatures.rays.list[i]; if (r.group.visible) test("ray", r.pos.x, r.pos.y, r.pos.z, 2.9); }
    for (i = 0; i < creatures.jellies.list.length; i++) { var j = creatures.jellies.list[i]; if (j.group.visible) test("jelly", j.pos.x, j.pos.y, j.pos.z, 1.7); }
    for (i = 0; i < creatures.skitters.list.length; i++) { var k = creatures.skitters.list[i]; if (k.group.visible) test("skitter", k.pos.x, k.pos.y, k.pos.z, 1.3); }
    for (i = 0; i < dusk.length; i++) { var d = dusk[i]; if (d.model.group.visible && d.respawnT <= 0) test("duskjaw", d.pos.x, d.pos.y, d.pos.z, 2.6); }
    return best;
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
    if (scanCount() === SPECIES.length) setTimeout(function () { toast("Field log complete — all five reef species logged.", "amber"); }, 900);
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
    if (cand && !S.scans[cand.species] && held) {
      if (S.scan.id !== cand.species) { S.scan.id = cand.species; S.scan.progress = 0; S.scanTickT = 0; }
      S.scan.progress += dt / 2.05;
      S.scanTickT -= dt;
      if (S.scanTickT <= 0) { S.scanTickT = 0.27; A.sfx("scanTick"); }
      if (S.scan.progress >= 1) {
        var done = cand.species;
        completeScan(done);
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
    if (S.scan.doneT > 0 && S.scan.doneSpecies) {
      var spd = null; for (var a = 0; a < SPECIES.length; a++) if (SPECIES[a].id === S.scan.doneSpecies) spd = SPECIES[a];
      show = true; logged = true; name = spd ? spd.name : ""; hint = "Dossier logged"; ringOn = true; prog = 1; doneShow = true;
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
    if (IS_TOUCH || e.pointerType === "touch") {
      dragMouse = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: true };
      try { D.game.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
      return;
    }
    if (e.button === 2) { mouseScanHeld = true; e.preventDefault(); return; }
    if (e.button === 0) {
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
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].indexOf(e.code) >= 0) e.preventDefault();
      var holdKeys = ["KeyW", "KeyA", "KeyS", "KeyD", "KeyC", "ShiftLeft", "ShiftRight", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyK", "Space"];
      if (e.repeat) { if (holdKeys.indexOf(e.code) >= 0) keys[e.code] = true; return; }
      keys[e.code] = true;
      if (e.code === "Escape" || e.code === "KeyP") { keys[e.code] = false; pauseGame(); return; }
      if (e.code === "Tab") { keys[e.code] = false; openLog(); return; }
      if (e.code === "KeyE") { doInteract(); return; }
      if (e.code === "KeyJ") { attack(); return; }
      if (e.code === "KeyQ") { useStun(); return; }
      if (e.code === "KeyF") { toggleLamp(); return; }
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
    tap(D.tUse, doInteract); tap(D.tSlash, function () { attack(); }); tap(D.tStun, useStun); tap(D.tLamp, toggleLamp);
    [D.tRise, D.tDive, D.tLamp, D.tBoost, D.tStun, D.tScan, D.tUse, D.tSlash].forEach(function (b) { if (b) b.addEventListener("contextmenu", function (e) { e.preventDefault(); }); });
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
    click(D.fabCloseX, closeFabricator);
    click(D.againBtn, function () { A.init(); A.startAmbient(); diveAgain(); });
    click(D.titleBtn, victoryToTitle);
    if (D.fabGrid) D.fabGrid.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-craft]") : null;
      if (!b || b.disabled) return;
      A.init(); A.startAmbient();
      craftRecipe(b.getAttribute("data-craft"));
    });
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
    window.addEventListener("pointerdown", onFirstGesture, true);
    window.addEventListener("storage", function (e) {
      if (e.key === "ug.mute") { A.setMuted(e.newValue === "true"); updateMuteUI(); }
    });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", function () { if (S.mode === "playing" && !S.dead && !S.rescuing) saveGame(); });
  }

  /* ------------------------------------------------------------ player actions */
  function attack() {
    if (!activePlay() || S.attackCd > 0) return false;
    var dur = S.gear.lance ? 0.34 : 0.28, cd = S.gear.lance ? 0.62 : 0.48;
    S.attackDur = dur; S.attackT = dur; S.attackCd = cd;
    A.sfx("slash"); player.trauma = Math.max(player.trauma, 0.1);
    var f = camForward(), best = null, bestScore = 1e9;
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
    var dmg = S.gear.lance ? 42 : 24;
    best.hp -= dmg; A.sfx("hit"); player.trauma = Math.max(player.trauma, 0.36);
    env.bubbles.burst(best.pos.x, best.pos.y, best.pos.z, 12, { spread: 2.2, size: 0.2, life: 1.2, color: [1.0, 0.74, 0.82] });
    popup("-" + dmg, "amber");
    if (best.hp <= 0) defeatDusk(best);
    else {
      best.stunT = Math.max(best.stunT, 0.4); best.state = "recover"; best.t = 0; best.jaw = 0.85;
      var nx = best.pos.x - player.x, nz = best.pos.z - player.z, nl = Math.hypot(nx, nz) || 1;
      best.pos.x += nx / nl * 1.9; best.pos.z += nz / nl * 1.9; best.pos.y += 0.3;
    }
    return true;
  }
  function defeatDusk(d) {
    d.respawnT = 38; d.stunT = 0; d.state = "patrol"; d.model.group.visible = false;
    A.sfx("kill"); popup("DUSKJAW REPELLED", "amber big"); player.trauma = Math.max(player.trauma, 0.55);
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
      d.hp -= 8; d.stunT = 3.2; d.jaw = 0.25; d.uSwim = 0.15;
      var nl = dist || 1; d.pos.x += dx / nl * 2.2; d.pos.y += dy / nl * 1.0 + 0.5; d.pos.z += dz / nl * 2.2;
      if (d.hp <= 0) defeatDusk(d);
    }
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
    player.hp = Math.max(0, player.hp - amount); player.hurtT = 1; player.invuln = 0.35; player.trauma = Math.max(player.trauma, 0.55);
    if (nx || nz) { player.vx += nx * 6.5; player.vz += nz * 6.5; player.vy += 1.6; }
    A.sfx("hurt"); popup("-" + Math.round(amount) + " HP", "red big");
    if (player.hp <= 0) triggerDeath(cause || "bitten");
  }

  /* ------------------------------------------------------------ swimming & camera */
  function updatePlayer(dt) {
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

    var speedMul = (S.gear.fins ? 1.3 : 1) * (S.gear.seaglide ? 1.12 : 1);
    var maxSp = 5.2 * speedMul * (wantBoost ? (S.gear.seaglide ? 1.82 : 1.6) : 1);
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    var wx = fx * f + rx * r, wz = fz * f + rz * r, wy = up;
    var wl = Math.hypot(wx, wy, wz); if (wl > 1) { wx /= wl; wy /= wl; wz /= wl; }
    var rate = wantBoost ? 4.4 : 3.3;
    player.vx = damp(player.vx, wx * maxSp, rate, dt); player.vy = damp(player.vy, wy * maxSp, rate, dt); player.vz = damp(player.vz, wz * maxSp, rate, dt);
    player.x += player.vx * dt; player.y += player.vy * dt; player.z += player.vz * dt;

    player.x = clamp(player.x, -71, 71); player.z = clamp(player.z, -71, 71);
    var fy = DW.floorY(player.x, player.z) + 1.08;
    if (player.y < fy) { player.y = fy; if (player.vy < 0) player.vy = 0; }
    if (player.y > -0.55) { player.y = -0.55; if (player.vy > 0) player.vy = 0; }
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
    if (player.invuln > 0) player.invuln -= dt;
    if (S.attackT > 0) S.attackT = Math.max(0, S.attackT - dt);
    if (S.attackCd > 0) S.attackCd -= dt;
    if (S.stunCd > 0) S.stunCd -= dt;
    if (S.stunFlash > 0) S.stunFlash -= dt;
    S.bubbleT -= dt;
    if (S.bubbleT <= 0 && (player.moveAmt > 0.25 || wantBoost)) {
      S.bubbleT = wantBoost ? 0.07 : 0.46 + Math.random() * 0.2;
      var bx = player.x - Math.sin(player.yaw) * 0.5 + Math.cos(player.yaw) * 0.18;
      var bz = player.z - Math.cos(player.yaw) * 0.5 - Math.sin(player.yaw) * 0.18;
      env.bubbles.emit(bx, player.y - 0.25, bz, { vx: player.vx * 0.35, vz: player.vz * 0.35, vy: 0.5, size: wantBoost ? 0.14 : 0.1, life: 1.1, alpha: 0.6, rise: 1.2 });
    }
  }

  function updateCamera(dt, vt) {
    if (S.mode === "title") { updateTitleCamera(dt, vt); return; }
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
    camera.position.set(player.x + rx * sway + sx, player.y + bob + sy, player.z + rz * sway - sx * 0.5);
    camera.rotation.set(player.pitch + (Math.random() - 0.5) * 0.04 * sh, player.yaw + (Math.random() - 0.5) * 0.04 * sh, player.strafe * 0.02 + Math.sin(player.camBob * 0.5) * 0.012 + sr, "YXZ");
    var wantFov = 72 + (S.boosting ? 8.5 : 0) + (S.gear.seaglide ? 1.5 : 0);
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
    var nearPod = Math.hypot(player.x - DW.POD.x, player.z - DW.POD.z) < 7.8 && player.y > -7.2;
    var nearSurface = player.y > -1.45;
    var nearVent = false;
    for (var i = 0; i < DW.VENTS.length; i++) { var v = DW.VENTS[i]; if (dist3(player.x, player.y, player.z, v.x, v.ey, v.z) < 3.9) { nearVent = true; break; } }
    var src = nearSurface ? "SURFACE AIR" : nearVent ? "BUBBLE VENT" : nearPod ? "LIFEPOD AIR" : "";
    S.airSource = src;
    if (nearPod) {
      player.o2 = Math.min(player.maxO2, player.o2 + 30 * dt);
      if (player.hp < 100) player.hp = Math.min(100, player.hp + 5 * dt);
    } else if (nearSurface) player.o2 = Math.min(player.maxO2, player.o2 + 35 * dt);
    else if (nearVent) player.o2 = Math.min(player.maxO2, player.o2 + 22 * dt);
    else {
      player.o2 -= dt;
      if (player.o2 <= 0) {
        player.o2 = 0; player.hp -= 9 * dt; S.hurtPulse = 0.5; player.hurtT = Math.max(player.hurtT, 0.22);
        if (player.hp <= 0) { player.hp = 0; triggerDeath("drowned"); return; }
      }
    }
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
    S.zoneCheck -= dt;
    if (S.zoneCheck <= 0) {
      S.zoneCheck = 0.35;
      var z = DW.zoneAt(player.x, player.y, player.z);
      if (z.id !== S.zoneId) {
        S.zoneId = z.id; S.zone = z.id;
        if (!S.visited[z.id]) { S.visited[z.id] = true; showBanner("NOW ENTERING", z.name, z.sub, "", 4600); }
      }
    }
    if (!S.tipsShown) {
      S.tipT += dt;
      if (S.tipsDone === 0 && S.tipT > 1.0) { S.tipsDone = 1; toast("Gather glowing salvage with E. The fabricator sits on the pod.", "mint"); }
      else if (S.tipsDone === 1 && S.tipT > 5.0) { S.tipsDone = 2; toast("Aim at reef life and hold K to scan its dossier.", "mint"); }
      else if (S.tipsDone === 2 && S.tipT > 9.4) { S.tipsDone = 3; S.tipsShown = true; }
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
    m.uniforms.uSwim.value = damp(m.uniforms.uSwim.value, d.uSwim, 4, dt);
    var lunge = d.state === "lunge" && d.stunT <= 0;
    var em = lunge ? 0x4a102e : ((d.state === "circle" || d.state === "notice" || d.state === "recover") ? 0x281238 : 0x160c3a);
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
        var sp = Math.min(3.0, ml * 1.6);
        if (ml > 0.25) { d.pos.x += mx / ml * sp * dt; d.pos.y += my / ml * sp * dt; d.pos.z += mz / ml * sp * dt; d.faceX = mx; d.faceY = my * 0.5; d.faceZ = mz; d.uSwim = 1.0; }
        else { d.faceX = -Math.sin(d.angle); d.faceY = 0; d.faceZ = Math.cos(d.angle); d.uSwim = 0.65; }
        d.jaw = 0.1 + 0.08 * Math.sin(vt * 2.2 + d.phase);
        if (!safe && distP < 18.5 && homeLen < d.radius * 2.3) {
          d.state = "notice"; d.t = 0; d.jaw = 0.3;
          if (!d.growlSaid) { d.growlSaid = true; A.sfx("growl"); }
          if (!S.flagDusk) { S.flagDusk = true; toast("A Duskjaw has noticed you. Face it and slash with J, or stun it with Q.", "amber"); }
        }
      } else if (d.state === "notice") {
        d.t += dt;
        d.faceX = pdx; d.faceY = pdy * 0.4; d.faceZ = pdz;
        var strafe = d.orbitDir * 1.15 * dt * (hDist > 6.5 ? 1 : -0.5);
        d.pos.x += (-pdz / hDist) * strafe; d.pos.z += (pdx / hDist) * strafe;
        d.pos.y += clamp(pdy * 0.3, -0.6, 0.6) * dt;
        d.uSwim = 0.7; d.jaw = 0.3 + 0.2 * Math.sin(d.t * 16);
        if (d.t > 0.72) { d.state = "circle"; d.t = 0; A.sfx("lunge"); }
      } else if (d.state === "circle") {
        d.t += dt;
        var ox = -pdx / hDist, oz = -pdz / hDist;
        var radialErr = hDist - 7.2;
        var vx = -oz * d.orbitDir * 4.2 - ox * radialErr * 1.6, vz = ox * d.orbitDir * 4.2 - oz * radialErr * 1.6;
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
        d.pos.x += d.dirX * 12.4 * dt; d.pos.y += d.dirY * 12.4 * dt; d.pos.z += d.dirZ * 12.4 * dt;
        d.faceX = d.dirX; d.faceY = d.dirY; d.faceZ = d.dirZ; d.jaw = 1; d.uSwim = 2.4;
        /* Keep the jaws a readable arm's length from the mask instead of letting the
           body model pass through the camera on a lunge. */
        var spx = d.pos.x - player.x, spy = d.pos.y - player.y, spz = d.pos.z - player.z;
        var spd = Math.sqrt(spx * spx + spy * spy + spz * spz) || 1;
        if (spd < 3.8) {
          var push = 3.8 - spd; d.pos.x += spx / spd * push; d.pos.y += spy / spd * push; d.pos.z += spz / spd * push;
        }
        var lfy = DW.floorY(d.pos.x, d.pos.z) + 1.15;
        if (d.pos.y < lfy) { d.pos.y = lfy; if (d.t > 0.25) { d.state = "recover"; d.t = 0; d.jaw = 0.2; } }
        var ddx = player.x - d.pos.x, ddy = player.y - d.pos.y, ddz = player.z - d.pos.z, hd2 = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);
        if (!d.hitDone && hd2 < 4.6) {
          d.hitDone = true;
          var dmg = S.scans.duskjaw ? 11 : 15;
          hurtPlayer(dmg, ddx / (hd2 || 1), ddz / (hd2 || 1), "bitten");
          d.state = "recover"; d.t = 0; d.jaw = 0.18;
          env.bubbles.burst(player.x, player.y, player.z, 10, { spread: 2.2, size: 0.2, life: 1.1, color: [1.0, 0.8, 0.8] });
        } else if (d.t > 0.8) { d.state = "recover"; d.t = 0; d.jaw = 0.18; }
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
        d.pos.x += hdx / homeLen * 4.6 * dt; d.pos.y += hdy / homeLen * 4.6 * dt; d.pos.z += hdz / homeLen * 4.6 * dt;
        d.faceX = hdx; d.faceY = hdy * 0.5; d.faceZ = hdz; d.uSwim = 1.25; d.jaw = 0.2;
        if (homeLen < 2.3) { d.state = "patrol"; d.t = 0; d.angle = Math.atan2(d.pos.z - d.home.z, d.pos.x - d.home.x); d.growlSaid = false; }
        else if (!safe && distP < 11.5 && d.t > 0.7) { d.state = "notice"; d.t = 0; }
      }

      var mfy = DW.floorY(d.pos.x, d.pos.z) + 1.15;
      if (d.pos.y < mfy) d.pos.y = mfy;
      d.pos.x = clamp(d.pos.x, -70, 70); d.pos.z = clamp(d.pos.z, -70, 70); d.pos.y = clamp(d.pos.y, -36, -0.9);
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
    setTxt(D.depthTxt, "DEPTH " + Math.max(0, Math.round(-player.y)) + " m");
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
    if (S.objDirty) { refreshObjective(); S.objDirty = false; }
    if (S.gearDirty) { refreshGearRow(); S.gearDirty = false; }
    if (D.gearLanceChip) {
      if (S.stunCd > 0) { setTxt(D.gearLanceChip, "STUN " + Math.ceil(S.stunCd) + "s"); setCls(D.gearLanceChip, "cool", true); setCls(D.gearLanceChip, "ready", false); }
      else { setTxt(D.gearLanceChip, "STUN READY"); setCls(D.gearLanceChip, "cool", false); setCls(D.gearLanceChip, "ready", true); }
    }
    var threat = null;
    if (S.mode === "playing" && !S.dead && !S.rescuing) {
      for (var i = 0; i < dusk.length; i++) {
        var d = dusk[i]; if (!d.model.group.visible || d.respawnT > 0) continue;
        if (dist3(player.x, player.y, player.z, d.pos.x, d.pos.y, d.pos.z) > 28) continue;
        if (d.state === "lunge" && d.stunT <= 0) { threat = "DUSKJAW LUNGING"; break; }
        if ((d.state === "circle" || d.state === "notice" || d.state === "recover") && !threat) threat = "DUSKJAW CIRCLING";
      }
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
      else {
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
    if (worldNodes) worldNodes.update(vt, camera);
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
    renderer.render(scene, camera);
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
    if (species === "duskjaw") { var d = dusk[Math.min(idx, dusk.length - 1)]; return d ? d.pos : null; }
    return null;
  }
  function debugTeleport(x, y, z, opts) {
    opts = opts || {};
    player.x = clamp(Number(x) || 0, -70, 70); player.z = clamp(Number(z) || 0, -70, 70);
    player.y = clamp(Number(y) || -4, DW.floorY(player.x, player.z) + 1.08, -0.55);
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
  function debugState() {
    var t = S.target;
    return {
      mode: S.mode, ready: S.ready, time: S.playTime, vt: S.vt, hp: player.hp, o2: player.o2, maxO2: player.maxO2, stamina: S.stamina,
      pos: { x: player.x, y: player.y, z: player.z }, yaw: player.yaw, pitch: player.pitch,
      resources: { scrap: S.resources.scrap, quartz: S.resources.quartz, kelp: S.resources.kelp, bio: S.resources.bio },
      gear: { tank: !!S.gear.tank, fins: !!S.gear.fins, seaglide: !!S.gear.seaglide, lance: !!S.gear.lance },
      scans: JSON.parse(JSON.stringify(S.scans)), scanCount: scanCount(), cells: S.cells,
      cellTaken: { cargo: !!S.cellTaken.cargo, trench: !!S.cellTaken.trench }, batteryCrafted: S.batteryCrafted, installed: S.installed,
      rescuing: S.rescuing, dead: S.dead, deadT: S.deadT, victory: S.victoryShown, victoryShown: S.victoryShown,
      target: t ? (t.type + (t.id ? ":" + t.id : "")) : null, targetLabel: t ? t.label : "",
      promptText: (D.prompt && !D.prompt.classList.contains("hidden")) ? D.promptTxt.textContent : "",
      scanCand: S.scanCand ? S.scanCand.species : null, scanProgress: S.scan.progress, scanId: S.scan.id, scanDoneT: S.scan.doneT,
      zone: S.zoneId, zoneName: DW.zoneAt(player.x, player.y, player.z).name, airSource: S.airSource, lampOn: player.lampOn,
      saved: hasSave(), best: S.best, quality: S.resolvedQuality, settingQuality: S.settings.quality, softwareGL: S.softwareGL, touch: IS_TOUCH,
      overlay: { how: !D.how.classList.contains("hidden"), title: S.mode === "title", pause: S.mode === "paused", fab: S.mode === "fabricator", log: S.mode === "log", victory: S.mode === "victory" },
      fabOpen: S.mode === "fabricator", logOpen: S.mode === "log",
      fps: S.fps, calls: renderer ? renderer.info.render.calls : 0, tris: renderer ? renderer.info.render.triangles : 0,
      programs: renderer && renderer.info.programs ? renderer.info.programs.length : 0, geometries: renderer ? renderer.info.memory.geometries : 0, textures: renderer ? renderer.info.memory.textures : 0,
      markers: Object.keys(markers).map(function (k) { return { id: k, shown: !!markers[k].shown }; }),
      cellsPos: { cargo: DW.CELL_POS.cargo, trench: DW.CELL_POS.trench }, stations: DW.STATIONS, vents: DW.VENTS,
      dusk: dusk.map(function (d) { return { name: d.name, state: d.state, hp: d.hp, stunT: d.stunT, respawnT: d.respawnT, visible: d.model.group.visible, dist: dist3(player.x, player.y, player.z, d.pos.x, d.pos.y, d.pos.z), pos: { x: d.pos.x, y: d.pos.y, z: d.pos.z } }; }),
      ray: (function () { var r = creatures.rays.list[0]; return { x: r.pos.x, y: r.pos.y, z: r.pos.z, dist: dist3(player.x, player.y, player.z, r.pos.x, r.pos.y, r.pos.z) }; })(),
      scansDone: scanCount(), attacks: S.attackT, stunCd: S.stunCd, battle: S.flagDusk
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
      setRenderScale: function (s) { S.renderScaleOverride = clamp(Number(s) || 1, 0.35, 2); applyQuality(S.settings.quality); return S.renderScaleOverride; },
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
