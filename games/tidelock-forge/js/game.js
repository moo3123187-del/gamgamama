/* Tidelock Forge — deep-sea survival game logic.
   First-person diving, oxygen, salvage, fabricator gear, creature scanning,
   predators, three wreck cores and the rescue beacon. Built on models.js,
   fx.js, world.js and fauna.js. */
(function () {
  "use strict";
  var THREE = window.THREE, ML = window.TLModels, FX = window.TLFX, WD = window.TLWorld;
  var ST = window.TLStory, FA = window.TLFauna;
  var TAU = Math.PI * 2;
  var SAVE_KEY = "tidelock.survival.run", BEST_KEY = "tidelock.survival.best";
  var COOKIE_RUN = "tidelock_run", COOKIE_BEST = "tidelock_best", COOKIE_FPS = "tidelock_fps";

  /* ---------------------------------------------------------------- helpers */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function damp(a, b, l, dt) { return a + (b - a) * (1 - Math.exp(-l * dt)); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function dist3(ax, ay, az, bx, by, bz) { var dx = ax - bx, dy = ay - by, dz = az - bz; return Math.sqrt(dx * dx + dy * dy + dz * dz); }
  function dist2(ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); }
  function angDiff(a, b) { var d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
  function dampAngle(a, b, l, dt) { return a + angDiff(a, b) * (1 - Math.exp(-l * dt)); }
  function fmtTime(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); }
  function $(id) { return document.getElementById(id); }
  function txt(el, v) { if (el && el.__t !== v) { el.__t = v; el.textContent = v; } }
  function cls(el, name, on) { if (!el) return; on = !!on; var k = "__c_" + name; if (el[k] !== on) { el[k] = on; el.classList.toggle(name, on); } }
  function rng(seed) { var s = (seed >>> 0) || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function rgb(hex) { var c = new THREE.Color(hex); return [c.r, c.g, c.b]; }
  function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  var QS = new URLSearchParams(location.search);
  var touchQ = QS.get("touch");
  var IS_TOUCH = touchQ === "1" ? true : touchQ === "0" ? false :
    !!((window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || (("ontouchstart" in window) && navigator.maxTouchPoints > 0));

  /* ---------------------------------------------------------------- DOM */
  var D = {
    canvas: $("game"), hud: $("hud"), touch: $("touch"),
    hudTL: $("hudTL"), zoneTxt: $("zoneTxt"), depthTxt: $("depthTxt"), coreCount: $("coreCount"), corePips: $("corePips"), objTxt: $("objTxt"),
    gearTank: $("gearTank"), gearFins: $("gearFins"), gearSeaglide: $("gearSeaglide"), gearProd: $("gearProd"),
    o2Wrap: $("o2Wrap"), o2Fill: $("o2Fill"), o2Txt: $("o2Txt"), airState: $("airState"),
    compass: $("compass"), compassTrack: $("compassTrack"), compassPins: $("compassPins"),
    scrapTxt: $("scrapTxt"), quartzTxt: $("quartzTxt"), kelpTxt: $("kelpTxt"),
    resScrap: $("scrapTxt").parentNode, resQuartz: $("quartzTxt").parentNode, resKelp: $("kelpTxt").parentNode,
    logBtn: $("logBtn"), muteBtn: $("muteBtn"), pauseBtn: $("pauseBtn"),
    hpFill: $("hpFill"), hpTxt: $("hpTxt"), hpBar: document.querySelector(".bar.hp"),
    stFill: $("stFill"), stTxt: $("stTxt"), barStamina: document.querySelector(".bar.stamina"),
    chipBoost: $("chipBoost"), chipProd: $("chipProd"), prodFill: $("prodFill"),
    crosshair: $("crosshair"), scanArc: $("scanArc"), scanLabel: $("scanLabel"),
    prompt: $("prompt"), promptTxt: $("promptTxt"), promptKbd: document.querySelector("#prompt kbd"),
    waypoint: $("waypoint"), wpTxt: $("wpTxt"), wpDist: $("wpDist"),
    banner: $("banner"), bannerTop: $("bannerTop"), bannerMain: $("bannerMain"), bannerSub: $("bannerSub"),
    radio: $("radio"), radioTxt: $("radioTxt"), toast: $("toast"), dmgLayer: $("dmgLayer"), hurt: $("hurt"), o2vig: $("o2vig"), hintBar: $("hintBar"),
    dossierPop: $("dossierPop"), dpIcon: $("dpIcon"), dpName: $("dpName"), dpRole: $("dpRole"), dpNote: $("dpNote"), descent: $("descent"),
    stickZone: $("stickZone"), stickBase: $("stickBase"), stickKnob: $("stickKnob"),
    tUp: $("tUp"), tDown: $("tDown"), tBoost: $("tBoost"), tProd: $("tProd"), tUse: $("tUse"), tScan: $("tScan"), tKnife: $("tKnife"),
    loader: $("loader"), loadBar: $("loadBar"), loadTxt: $("loadTxt"),
    title: $("title"), startBtn: $("startBtn"), continueBtn: $("continueBtn"), howBtn: $("howBtn"), bestLine: $("bestLine"), titleMute: $("titleMute"),
    how: $("how"), howClose: $("howClose"),
    intro: $("intro"), introKicker: $("introKicker"), introTitle: $("introTitle"), introText: $("introText"),
    introStep: $("introStep"), introDots: $("introDots"), introNext: $("introNext"), introSkip: $("introSkip"),
    ending: $("ending"), endingKicker: $("endingKicker"), endingTitle: $("endingTitle"), endingText: $("endingText"),
    endingStep: $("endingStep"), endingDots: $("endingDots"), endingNext: $("endingNext"), endingSkip: $("endingSkip"),
    pause: $("pause"), resumeBtn: $("resumeBtn"), pauseHowBtn: $("pauseHowBtn"), pauseRestartBtn: $("pauseRestartBtn"), pauseQuitBtn: $("pauseQuitBtn"),
    pausePerfLine: $("pausePerfLine"), pausePerfBtn: $("pausePerfBtn"), perfBadge: $("perfBadge"),
    fab: $("fab"), fabScrap: $("fabScrap"), fabQuartz: $("fabQuartz"), fabKelp: $("fabKelp"), fabGrid: $("fabGrid"), fabClose: $("fabClose"),
    log: $("log"), logTabObj: $("logTabObj"), logTabDossier: $("logTabDossier"), logTabNotes: $("logTabNotes"), logBody: $("logBody"), logClose: $("logClose"),
    results: $("results"), resKicker: $("resKicker"), resTitle: $("resTitle"), resTag: $("resTag"),
    resTime: $("resTime"), resCores: $("resCores"), resScans: $("resScans"), resRepelled: $("resRepelled"), resBest: $("resBest"),
    resAgain: $("resAgain"), resTitleBtn: $("resTitleBtn")
  };

  /* ---------------------------------------------------------------- data */
  var ICONS = {
    tank: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="15" y="12" width="18" height="28" rx="8"/><path d="M24 12V7M20 7h8M15 21h18M27 27c2 2 2 5 0 7"/></svg>',
    fins: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13 9c5 5 7 13 6 29-7-4-11-12-12-21 2-3 4-6 6-8z"/><path d="M31 9c6 3 9 7 11 12-1 8-4 14-10 17 0-12 1-21-1-29z"/><path d="M18 25l-4-1M30 25l5-1"/></svg>',
    seaglide: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 27c0-6 5-10 12-10h8c7 0 11 4 11 8 0 5-5 8-12 8h-7c-7 0-12-2-12-6z"/><path d="M18 17V9h8M22 9h8M12 33c5 3 12 4 20 2M7 23h7"/><circle cx="34" cy="24" r="3"/></svg>',
    prod: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M30 6L15 26h9l-5 16 16-22h-9z"/><path d="M9 17l4 2M39 33l-4-2M11 34l4-3"/></svg>'
  };
  var GEAR = [
    { id: "tank", name: "O2 Tank", stat: "+45s AIR", cost: { quartz: 2, scrap: 1 }, desc: "A second tank strapped to your back. Adds 45 seconds of air to every dive." },
    { id: "fins", name: "Swim Fins", stat: "+28% SPEED", cost: { kelp: 2, scrap: 1 }, desc: "Light carbon fins. Swim 28% faster and turn wider arcs into quick escapes." },
    { id: "seaglide", name: "Seaglide", stat: "FAST BOOST", cost: { scrap: 3, quartz: 2, kelp: 2 }, desc: "A hand-held thruster. Faster cruising and a much stronger boost with a bubble trail." },
    { id: "prod", name: "Stun Prod", stat: "STUN BURST", cost: { scrap: 2, quartz: 2 }, desc: "A short electric prod. Press Q to hurt and stun every predator within 15 metres for 4 seconds." }
  ];
  var RES_LABEL = { scrap: "Scrap", quartz: "Quartz", kelp: "Kelp" };
  var RES_ICON = { scrap: "⬢", quartz: "◈", kelp: "❧" };
  var SPECIES = ["glowmoth", "tideray", "bloom_drifter", "gulp_eel", "reef_stalker", "brinejaw"];
  var SPECIES_ICON = { glowmoth: "✦", tideray: "⌁", bloom_drifter: "❋", gulp_eel: "∿", reef_stalker: "◣", brinejaw: "◥" };
  var PRED_SPECIES = { gulp_eel: true, reef_stalker: true, brinejaw: true };
  var PROD_COOL = 4.6, KNIFE_COOL = 0.46, KNIFE_DMG = 16;
  var ENDING_BEATS = 3;
  var NB_INSTS = [
    { id: "harp", name: "Harp" }, { id: "bass", name: "Bass" }, { id: "snare", name: "Snare" }, { id: "hat", name: "Hat" },
    { id: "bell", name: "Bell" }, { id: "flute", name: "Flute" }, { id: "chime", name: "Chime" }, { id: "guitar", name: "Guitar" },
    { id: "xylophone", name: "Xylophone" }, { id: "iron_xylophone", name: "Iron Xylophone" }, { id: "cow_bell", name: "Cow Bell" }, { id: "didgeridoo", name: "Didgeridoo" },
    { id: "bit", name: "Bit" }, { id: "banjo", name: "Banjo" }, { id: "pling", name: "Pling" }, { id: "skeleton", name: "Skeleton" }
  ];
  var NB_NOTES = ["F#3", "G3", "G#3", "A3", "A#3", "B3", "C4", "C#4", "D4", "D#4", "E4", "F4", "F#4", "G4", "G#4", "A4", "A#4", "B4", "C5", "C#5", "D5", "D#5", "E5", "F5", "F#5"];
  var NB_TUNE_STEPS = 32;
  var NB_TUNE = (function () {
    var out = [], lead = [12, 16, 19, 16, 14, 12, 14, 16, 17, 14, 19, 17, 14, 11, 12, 14, 19, 16, 21, 19, 16, 12, 14, 16, 12, 16, 19, 24, 21, 19, 16, 12];
    var i, s, roots = [[0, 0], [4, 7], [8, 5], [12, 12], [16, 7], [20, 12], [24, 0], [28, 7]];
    for (i = 0; i < lead.length; i++) out.push([i, "harp", lead[i], 0.82]);
    for (i = 0; i < roots.length; i++) out.push([roots[i][0], "bass", roots[i][1], 0.95]);
    for (s = 0; s < NB_TUNE_STEPS; s++) {
      out.push([s, "hat", 4 + (s % 4) * 2, 0.24]);
      if (s % 4 === 2) out.push([s, "snare", 0, 0.58]);
    }
    out.push([24, "bell", 24, 0.38], [28, "bell", 19, 0.3], [30, "bell", 24, 0.26]);
    return out;
  })();

  /* ---------------------------------------------------------------- runtime */
  var renderer, scene, camera, post, world, audio, fx, glows;
  var viewGroup, knifeTool, scannerTool, knifeArm, scanArm, scannerGlow, scanBeam, scanBeamMat, scanHitSprite, spotLight, cameraRig;
  var nodes = [], creatures = [], ambient = [], leviathan = null, nodeAssets = null;
  var time = 0, lastT = 0;
  var keys = {}, scanHeldMouse = false, mouseDrag = null, lookDrag = null;
  var stick = { id: null, x: 0, y: 0 };
  var touch = { up: false, down: false, boost: false, scan: false };
  var wasLocked = false, skipLockPause = false;
  var radioState = { q: [], cur: null, t: 0, hideTimer: 0 };
  var tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion();

  var state = {
    mode: "loading", overlay: null, time: 0, runTime: 0, cores: 0, coreTaken: [false, false, false],
    resources: { scrap: 0, quartz: 0, kelp: 0 }, upgrades: { tank: false, fins: false, seaglide: false, prod: false },
    scans: {}, repelled: 0, zone: "shelf", visited: { shelf: true }, near: null, nearKey: "",
    scanCandidate: null, scanProgress: 0, scanId: "", scanSoundT: 0, scanHitT: 0,
    best: null, introSlide: 0, descentT: 0, descentSfx: false, dossierTimer: 0, endingBeat: 0, endingT: 0, storyAuto: 0, resultsWin: false, deathCause: "drowned",
    howReturn: "title", logTab: "obj", nbInst: "harp", beaconLit: false, flagFirstRes: false, flagFirstCraft: false,
    flagPred: false, lowO2Warned: false, danger: false, hintT: 22, prodHintT: 0, autoSaveT: 0, snowT: 0, ventT: 0, bubbleT: 0,
    locked: false, lastRadioCore: -1, combatT: 0,
    fps: 0, frameMs: 0, qualityTier: 0, qualityName: "HIGH", qualityKey: "high", qualityManual: "auto", qualityBase: 0, adaptive: true, lastDrop: null
  };
  var player = {
    x: 0, y: -13.5, z: 16, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: -0.04,
    hp: 100, maxHp: 100, o2: 60, maxO2: 60, stamina: 100, inAir: false, airLabel: "",
    lastHurt: -99, hurtT: 0, iframe: 0, attackT: 0, attackCd: 0, prodCd: 0,
    bob: 0, moving: 0, speed: 0, fovKick: 0, trauma: 0, kickPitch: 0, kickYaw: 0, toolRaise: 0,
    lampOn: true, scanning: false, boostT: 0, dead: false
  };

  /* ---------------------------------------------------------------- quality tiers and frame budget */
  /* Each tier trades only rendering cost, never gameplay: pixel ratio ceiling,
     shadow map size and distance, bloom passes, particle caps, decorative glow/
     shaft draw calls, fog density and far clip distance. */
  var TIERS = [
    { key: "high", label: "HIGH", pixel: 1.5, shadows: true, shadowMap: 1024, shadowExtent: 46, shadowFar: 160, postLevel: 3, pCapA: 1100, pCapN: 900, pMul: 1.0, snowEvery: 0.12, ventMul: 1.0 },
    { key: "balanced", label: "BALANCED", pixel: 0.9, shadows: true, shadowMap: 512, shadowExtent: 34, shadowFar: 130, postLevel: 2, pCapA: 700, pCapN: 560, pMul: 0.75, snowEvery: 0.17, ventMul: 0.75 },
    { key: "low", label: "LOW", pixel: 0.75, shadows: true, shadowMap: 256, shadowExtent: 24, shadowFar: 100, postLevel: 1, pCapA: 400, pCapN: 320, pMul: 0.48, snowEvery: 0.25, ventMul: 0.48 },
    { key: "minimal", label: "MINIMAL", pixel: 0.6, shadows: false, shadowMap: 256, shadowExtent: 18, shadowFar: 80, postLevel: 0, pCapA: 180, pCapN: 140, pMul: 0.28, snowEvery: 0.36, ventMul: 0.28 }
  ];
  /* Software WebGL (SwiftShader / llvmpipe) renders PBR shading, the multi-pass
     bloom chain and 4x MSAA on the CPU, so the default tier switches to baked
     vertex-lit materials, a lite composite (ACES + vignette + hurt/flash/fade)
     with no bloom chain, no shadow pass, and a bounded internal resolution
     upscaled by the browser. Real GPUs keep the full PBR + bloom + shadow path. */
  var SOFT_GL = false;
  var SOFT_TIERS = [
    { postLevel: 1, shadows: false },
    { postLevel: 1, shadows: false },
    { postLevel: 1, shadows: false },
    { postLevel: 0, shadows: false }
  ];
  /* Software-GL tier: bounded internal pixel budget (~461x259 on a 1280x720
     viewport), CSS-upscaled by the browser; portrait viewports get a taller
     buffer for the same pixel budget. */
  var SOFT_PIXELS = [120000, 92000, 74000, 60000];
  function calcPixelRatio(t, w, h) {
    t = Math.max(0, Math.min(TIERS.length - 1, t | 0));
    if (SOFT_GL) return Math.max(0.15, Math.min(window.devicePixelRatio || 1, 0.85, Math.sqrt(SOFT_PIXELS[t] / Math.max(1, w * h))));
    return Math.min(window.devicePixelRatio || 1, TIERS[t].pixel);
  }
  var qTier = 0, manualQuality = "auto", manualTier = null;
  var perf = {
    floorFps: 30, windowMs: 2500, requiredBad: 2, warmupMs: 1100, cooldownMs: 8000,
    windowStart: 0, windowFrames: 0, badWindows: 0, goodWindows: 0,
    cooldownUntil: 0, lastDropAt: 0, baseTier: 0,
    fps: 0, frameMs: 0, emaMs: 16.7, lastRawMs: 0, maxFrameMs: 0,
    dispStart: 0, dispFrames: 0, dispMs: 0,
    windows: [], drops: [], dropCount: 0, upgrades: 0, windowsMeasured: 0,
    lastWindowFps: 0, lastWindowMs: 0, lastWindowAt: 0, lastDrop: null,
    adaptiveEnabled: true, readoutOn: false, simSlowMs: 0, pixelRatio: 1,
    windowActive: false, warmupUntil: 0,
    cost: { sceneCalls: 0, sceneTris: 0, frameCalls: 0, frameTris: 0, shadowCalls: 0, shadowTris: 0, totalCalls: 0, totalTris: 0 },
    resourceTotals: { nodesBuilt: 0, nodesDisposed: 0, creaturesBuilt: 0, creaturesDisposed: 0, geosDisposed: 0, matsDisposed: 0, texDisposed: 0 }
  };
  (function initQualityChoice() {
    var q = (QS.get("quality") || "").toLowerCase();
    if (q === "high" || q === "full") { manualQuality = "high"; manualTier = 0; }
    else if (q === "medium" || q === "med" || q === "balanced") { manualQuality = "medium"; manualTier = 1; }
    else if (q === "low") { manualQuality = "low"; manualTier = 2; }
    else if (q === "min" || q === "minimal") { manualQuality = "minimal"; manualTier = 3; }
    else { manualQuality = "auto"; manualTier = null; }
    perf.baseTier = manualTier == null ? 0 : manualTier;
    qTier = perf.baseTier;
    if (QS.get("adaptive") === "0") perf.adaptiveEnabled = false;
    var fpsQ = QS.get("fps");
    if (fpsQ === "1") perf.readoutOn = true;
    else if (fpsQ === "0") perf.readoutOn = false;
    else {
      var fck = readCookie(COOKIE_FPS);
      if (fck === "1") perf.readoutOn = true;
      else if (fck === "0") perf.readoutOn = false;
      else { try { perf.readoutOn = localStorage.getItem("tidelock.perf.readout") === "1"; } catch (e) {} }
    }
  })();

  /* ---------------------------------------------------------------- persistence (cookies, mirrored to localStorage) */
  function b64enc(str) {
    try {
      var bytes = new TextEncoder().encode(str), bin = "";
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    } catch (e) { return ""; }
  }
  function b64dec(str) {
    try {
      var bin = atob(str), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    } catch (e) { return null; }
  }
  function readCookie(name) {
    try {
      var parts = document.cookie ? document.cookie.split("; ") : [];
      for (var i = 0; i < parts.length; i++) {
        var eq = parts[i].indexOf("="); if (eq < 0) continue;
        if (parts[i].slice(0, eq) === name) return b64dec(parts[i].slice(eq + 1));
      }
    } catch (e) {}
    return null;
  }
  function writeCookie(name, value, days) {
    try {
      var enc = b64enc(String(value));
      if (!enc) return;
      document.cookie = name + "=" + enc + "; max-age=" + Math.round((days || 180) * 86400) + "; path=/; SameSite=Lax";
    } catch (e) {}
  }
  function removeCookie(name) {
    try { document.cookie = name + "=; max-age=0; path=/; SameSite=Lax"; } catch (e) {}
  }
  function loadBest() {
    return readStored(BEST_KEY, COOKIE_BEST, function (b) { return b && typeof b === "object" && b.time > 0; });
  }
  function loadSave() {
    return readStored(SAVE_KEY, COOKIE_RUN, function (s) { return s && s.v === 2 && Array.isArray(s.coreTaken) && s.coreTaken.length === 3; });
  }
  function readStored(key, cookieName, ok) {
    var raw = readCookie(cookieName), val = null;
    if (raw != null) { try { val = JSON.parse(raw); } catch (e) { val = null; } }
    if (val != null && (!ok || ok(val))) return val;
    try {
      var ls = localStorage.getItem(key);
      if (ls) {
        val = JSON.parse(ls);
        if (val != null && (!ok || ok(val))) { writeCookie(cookieName, JSON.stringify(val), 180); return val; }
      }
    } catch (e) {}
    return null;
  }
  function writeStored(key, cookieName, val) {
    var raw = JSON.stringify(val);
    writeCookie(cookieName, raw, 180);
    try { localStorage.setItem(key, raw); } catch (e) {}
  }
  function removeStored(key, cookieName) {
    removeCookie(cookieName);
    try { localStorage.removeItem(key); } catch (e) {}
  }
  function saveRun() {
    if (state.mode !== "playing" && state.mode !== "paused") return;
    var sv = {
      v: 2, coreTaken: state.coreTaken.slice(), resources: { scrap: state.resources.scrap, quartz: state.resources.quartz, kelp: state.resources.kelp },
      upgrades: { tank: !!state.upgrades.tank, fins: !!state.upgrades.fins, seaglide: !!state.upgrades.seaglide, prod: !!state.upgrades.prod },
      scans: JSON.parse(JSON.stringify(state.scans)), runTime: state.runTime, repelled: state.repelled,
      nodeTaken: nodes.map(function (n) { return !!n.taken; }), visited: JSON.parse(JSON.stringify(state.visited))
    };
    writeStored(SAVE_KEY, COOKIE_RUN, sv);
  }
  function clearSave() { removeStored(SAVE_KEY, COOKIE_RUN); }
  function scanCount() { var n = 0; for (var i = 0; i < SPECIES.length; i++) if (state.scans[SPECIES[i]]) n++; return n; }
  function saveBestIfBetter() {
    var cur = state.best, cand = { time: Math.round(state.runTime * 10) / 10, scans: scanCount(), repelled: state.repelled };
    if (!cur || cand.time < cur.time) {
      state.best = cand;
      writeStored(BEST_KEY, COOKIE_BEST, cand);
      return { improved: true, best: cand };
    }
    return { improved: false, best: cur };
  }
  function refreshTitle() {
    var b = state.best;
    txt(D.bestLine, b ? "Best rescue: " + fmtTime(b.time) + " · " + (b.scans || 0) + " / 6 species logged" : "No rescue signal yet.");
    var sv = loadSave();
    if (sv) {
      var c = 0; for (var i = 0; i < 3; i++) if (sv.coreTaken[i]) c++;
      txt(D.continueBtn, "Continue dive · " + fmtTime(sv.runTime || 0) + " · " + c + " / 3 cores");
      D.continueBtn.classList.remove("hidden");
    } else {
      D.continueBtn.classList.add("hidden");
    }
  }

  /* ---------------------------------------------------------------- messages */
  function banner(top, main, sub, kind) {
    txt(D.bannerTop, top || ""); txt(D.bannerMain, main || ""); txt(D.bannerSub, sub || "");
    D.banner.classList.remove("show", "red", "gold");
    if (kind === "red") D.banner.classList.add("red");
    if (kind === "gold") D.banner.classList.add("gold");
    void D.banner.offsetWidth;
    D.banner.classList.add("show");
  }
  function toast(msg, kind) {
    var el = document.createElement("div");
    el.className = "toastItem" + (kind ? " " + kind : "");
    el.textContent = msg;
    D.toast.appendChild(el);
    while (D.toast.children.length > 3) D.toast.removeChild(D.toast.firstChild);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2750);
  }
  function radio(text, priority) {
    if (!text) return;
    if (radioState.cur && radioState.cur.text === text) return;
    for (var i = 0; i < radioState.q.length; i++) if (radioState.q[i].text === text) return;
    var item = { text: text, chars: 0, dur: clamp(3.4 + text.length * 0.03, 4.2, 7.8) };
    if (priority) radioState.q.unshift(item); else radioState.q.push(item);
    while (radioState.q.length > 4) radioState.q.pop();
  }
  function clearRadio() {
    radioState.q.length = 0; radioState.cur = null; radioState.t = 0;
    if (radioState.hideTimer) { clearTimeout(radioState.hideTimer); radioState.hideTimer = 0; }
    D.radio.classList.remove("show"); D.radio.classList.add("hidden");
    txt(D.radioTxt, "");
  }
  function updateRadio(dt) {
    if (!radioState.cur && radioState.q.length) {
      radioState.cur = radioState.q.shift(); radioState.t = 0;
      if (radioState.hideTimer) { clearTimeout(radioState.hideTimer); radioState.hideTimer = 0; }
      D.radio.classList.remove("hidden");
      txt(D.radioTxt, "");
      void D.radio.offsetWidth;
      D.radio.classList.add("show");
      sfx("radio", 0.55);
    }
    if (!radioState.cur) return;
    var cur = radioState.cur; radioState.t += dt;
    var n = Math.min(cur.text.length, Math.floor(radioState.t * 48) + 1);
    if (cur.chars !== n) { cur.chars = n; D.radioTxt.textContent = cur.text.slice(0, n); }
    if (radioState.t > cur.dur + cur.text.length / 48 + 0.35) {
      radioState.cur = null; D.radio.classList.remove("show");
      radioState.hideTimer = setTimeout(function () { radioState.hideTimer = 0; if (!radioState.cur) D.radio.classList.add("hidden"); }, 280);
    }
  }
  function sfx(name, vol, pitch) { if (audio && audio.ok) audio.play(name, vol == null ? 1 : vol, pitch || 1); }
  function bumpChip(el) { if (!el) return; el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
  function spark(x, y, z, col, n, fast) {
    fx.pA.burst(x, y, z, n || 7, { color: col || 0xffd27a, color2: 0xffffff, size: 0.5, speed: fast ? 13 : 8, life: 0.36, gravity: 0, up: 0.2, drag: 2.6 });
  }
  function popText(x, y, z, text, clsName, o) { fx.popups.spawn({ x: x, y: y, z: z }, text, clsName, o || {}); }
  function bubbles(x, y, z, n, o) {
    o = o || {};
    for (var i = 0; i < n; i++) {
      fx.pN.emit(x + (Math.random() - 0.5) * (o.jit || 0.35), y + (Math.random() - 0.5) * 0.2, z + (Math.random() - 0.5) * (o.jit || 0.35), {
        n: 1, color: o.color || 0xc9f5ff, size: o.size || 0.16, life: (o.life || 1.1) * (0.75 + Math.random() * 0.5), spread: 0.22,
        up: o.up == null ? 1.8 : o.up, gravity: -2.2, drag: 1.1, alpha: o.alpha == null ? 0.62 : o.alpha, jitter: 0.08
      });
    }
  }
  /* ---------------------------------------------------------------- salvage node meshes */
  function GBatch() { this.p = []; this.c = []; this.g = []; this.u = []; }
  GBatch.prototype.tri = function (a, b, c, col, glow) {
    var pts = [a, b, c], g = glow || 0;
    for (var i = 0; i < 3; i++) {
      var v = pts[i];
      this.p.push(v[0], v[1], v[2]); this.c.push(col[0], col[1], col[2]); this.g.push(g); this.u.push(0, 0);
    }
  };
  GBatch.prototype.quad = function (a, b, c, d, col, glow) { this.tri(a, b, c, col, glow); this.tri(a, c, d, col, glow); };
  GBatch.prototype.geo = function () {
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute("aGlow", new THREE.BufferAttribute(new Float32Array(this.g), 1));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  };

  function plateGeo(b, pts, th, cTop, cSide) {
    var top = pts, bot = pts.map(function (p) { return [p[0], p[1] - th, p[2]]; });
    b.quad(top[0], top[1], top[2], top[3], cTop, 0);
    b.quad(bot[3], bot[2], bot[1], bot[0], cSide, 0);
    for (var i = 0; i < 4; i++) {
      var j = (i + 1) % 4;
      b.quad(top[j], top[i], bot[i], bot[j], cSide, 0);
    }
  }
  function rodGeo(b, p0, p1, r, col, col2) {
    var dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    var ax = [dx / len, dy / len, dz / len];
    var ux = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    var t1 = [ax[1] * ux[2] - ax[2] * ux[1], ax[2] * ux[0] - ax[0] * ux[2], ax[0] * ux[1] - ax[1] * ux[0]];
    var l1 = Math.sqrt(t1[0] * t1[0] + t1[1] * t1[1] + t1[2] * t1[2]) || 1; t1 = [t1[0] / l1, t1[1] / l1, t1[2] / l1];
    var t2 = [ax[1] * t1[2] - ax[2] * t1[1], ax[2] * t1[0] - ax[0] * t1[2], ax[0] * t1[1] - ax[1] * t1[0]];
    var sides = 5, r0 = [], r1 = [];
    for (var i = 0; i < sides; i++) {
      var a = i / sides * TAU, cs = Math.cos(a) * r, sn = Math.sin(a) * r;
      r0.push([p0[0] + t1[0] * cs + t2[0] * sn, p0[1] + t1[1] * cs + t2[1] * sn, p0[2] + t1[2] * cs + t2[2] * sn]);
      r1.push([p1[0] + t1[0] * cs + t2[0] * sn, p1[1] + t1[1] * cs + t2[1] * sn, p1[2] + t1[2] * cs + t2[2] * sn]);
    }
    for (var k = 0; k < sides; k++) {
      var n = (k + 1) % sides;
      b.quad(r0[k], r0[n], r1[n], r1[k], k % 2 ? col : (col2 || col), 0);
    }
  }
  function addBoxGeo(b, x0, y0, z0, x1, y1, z1, cTop, cSide) {
    var p000 = [x0, y0, z0], p001 = [x0, y0, z1], p010 = [x0, y1, z0], p011 = [x0, y1, z1];
    var p100 = [x1, y0, z0], p101 = [x1, y0, z1], p110 = [x1, y1, z0], p111 = [x1, y1, z1];
    b.quad(p010, p110, p111, p011, cTop, 0);
    b.quad(p000, p001, p101, p100, cSide, 0);
    b.quad(p001, p011, p111, p101, cSide, 0);
    b.quad(p000, p100, p110, p010, cSide, 0);
    b.quad(p000, p010, p011, p001, cSide, 0);
    b.quad(p100, p101, p111, p110, cSide, 0);
  }
  function makeScrapGeo() {
    var b = new GBatch();
    var hull = rgb(0x7f8fa0), dark = rgb(0x334250), rust = rgb(0xb4603a), gold = rgb(0xd8a04a);
    plateGeo(b, [[-0.72, 0.26, -0.42], [0.46, 0.48, -0.56], [0.74, 0.34, 0.34], [-0.30, 0.10, 0.56]], 0.09, hull, dark);
    plateGeo(b, [[-0.34, 0.62, -0.22], [0.42, 0.74, -0.10], [0.26, 0.58, 0.42], [-0.42, 0.46, 0.22]], 0.07, rust, dark);
    plateGeo(b, [[0.42, 0.16, 0.18], [0.88, 0.34, 0.06], [0.72, 0.10, 0.52], [0.36, 0.02, 0.44]], 0.08, gold, rust);
    rodGeo(b, [-0.62, 0.16, -0.30], [0.52, 0.96, -0.44], 0.055, hull, dark);
    rodGeo(b, [-0.50, 0.08, 0.36], [0.34, 0.26, 0.78], 0.045, rust, dark);
    rodGeo(b, [0.08, 0.2, -0.66], [0.24, 0.82, 0.12], 0.042, hull, dark);
    var g = b.geo(); return g;
  }
  function addCrystalGeo(b, ox, oz, h, rad, tiltX, tiltZ, yaw, cBase, cMid, cTop) {
    var seg = 6, i, s;
    function P(px, py, pz) { return [ox + px, py, oz + pz]; }
    var base = P(Math.sin(tiltZ) * 0.1, 0, Math.sin(tiltX) * 0.1);
    var top = P(Math.sin(tiltZ) * h, h, Math.sin(tiltX) * h);
    var rings = [[0.38, 0.80, cBase], [0.70, 1.0, cMid], [0.86, 0.46, cMid]];
    var prev = null;
    for (var r = 0; r < rings.length; r++) {
      var ring = [];
      for (s = 0; s < seg; s++) {
        var a = s / seg * TAU + yaw;
        ring.push([ox + Math.cos(a) * rad * rings[r][1] + Math.sin(tiltZ) * h * rings[r][0], h * rings[r][0], oz + Math.sin(a) * rad * rings[r][1] + Math.sin(tiltX) * h * rings[r][0]]);
      }
      if (!prev) {
        for (s = 0; s < seg; s++) b.tri(base, ring[(s + 1) % seg], ring[s], rings[r][2], 0.55);
      } else {
        for (s = 0; s < seg; s++) {
          var a0 = prev[s], a1 = prev[(s + 1) % seg], b0 = ring[s], b1 = ring[(s + 1) % seg];
          b.tri(a0, a1, b1, rings[r][2], 0.95); b.tri(a0, b1, b0, rings[r][2], 0.95);
        }
      }
      prev = ring;
    }
    for (s = 0; s < seg; s++) b.tri(top, prev[s], prev[(s + 1) % seg], cTop, 1);
  }
  function makeQuartzGeo() {
    var b = new GBatch();
    var cb = rgb(0x2a9fc0), cm = rgb(0x86e8f8), ct = rgb(0xe8fdff);
    addCrystalGeo(b, 0, 0, 2.0, 0.36, 0.04, 0.03, 0.2, cb, cm, ct);
    addCrystalGeo(b, 0.46, 0.18, 1.2, 0.22, 0.28, 0.30, 1.0, cb, cm, ct);
    addCrystalGeo(b, -0.40, 0.24, 1.05, 0.20, -0.25, -0.3, 2.0, cb, cm, ct);
    addCrystalGeo(b, -0.10, -0.42, 0.95, 0.18, 0.3, -0.2, 0.7, cb, cm, ct);
    addCrystalGeo(b, 0.24, -0.34, 0.8, 0.15, -0.28, 0.24, 1.6, cb, cm, ct);
    return b.geo();
  }
  function addPodGeo(b, ox, oz, h, rad, cA, cB, seed) {
    var seg = 7, rings = 5, prev = null;
    for (var j = 0; j <= rings; j++) {
      var t = j / rings, ring = [];
      var rr = rad * Math.pow(Math.sin(Math.max(0.02, t) * Math.PI), 0.72) * (0.78 + 0.22 * Math.sin(t * 3 + seed));
      var cx = ox + Math.sin(seed + t * 2.2) * 0.16 * h * t, cy = h * t, cz = oz + Math.cos(seed * 1.4 + t * 2.0) * 0.16 * h * t;
      for (var s = 0; s < seg; s++) {
        var a = s / seg * TAU;
        ring.push([cx + Math.cos(a) * rr, cy, cz + Math.sin(a) * rr]);
      }
      if (prev) {
        var c0 = mixc(cA, cB, (j - 1) / rings), c1 = mixc(cA, cB, j / rings);
        for (var q = 0; q < seg; q++) {
          var n = (q + 1) % seg;
          b.tri(prev[q], prev[n], ring[n], c0, 0.55); b.tri(prev[q], ring[n], ring[q], c1, 0.85);
        }
      }
      prev = ring;
    }
  }
  function makeKelpGeo() {
    var b = new GBatch();
    var cA = rgb(0x4f6426), cB = rgb(0xd9b54e), cL = rgb(0x7e9a3e), cT = rgb(0xf2d37a);
    addPodGeo(b, 0, 0, 1.45, 0.34, cA, cB, 0.5);
    addPodGeo(b, 0.42, 0.22, 1.1, 0.25, cA, cB, 2.1);
    addPodGeo(b, -0.38, 0.26, 0.95, 0.22, cA, cB, 4.0);
    for (var l = 0; l < 3; l++) {
      var a = l * 2.2 + 0.4, len = 1.15, ox = Math.cos(a) * 0.15, oz = Math.sin(a) * 0.15;
      var dx = Math.cos(a) * len, dz = Math.sin(a) * len, wx = -Math.sin(a) * 0.14, wz = Math.cos(a) * 0.14;
      b.quad([ox - wx, 0.12, oz - wz], [ox + wx, 0.12, oz + wz], [ox + dx + wx * 0.2, 0.46 + len * 0.34, oz + dz + wz * 0.2], [ox + dx - wx * 0.2, 0.46 + len * 0.34, oz + dz - wz * 0.2], cL, 0.25);
      b.quad([ox + dx - wx * 0.2, 0.46 + len * 0.34, oz + dz - wz * 0.2], [ox + dx + wx * 0.2, 0.46 + len * 0.34, oz + dz + wz * 0.2], [ox + dx * 1.2 + wx * 0.1, 0.52 + len * 0.52, oz + dz * 1.2 + wz * 0.1], [ox + dx * 1.2 - wx * 0.1, 0.52 + len * 0.52, oz + dz * 1.2 - wz * 0.1], cT, 0.5);
    }
    return b.geo();
  }

  function initNodes() {
    var geos = { scrap: makeScrapGeo(), quartz: makeQuartzGeo(), kelp: makeKelpGeo() };
    var mats = {
      scrap: ML.makeMaterial({ glow: 1.5, roughness: 0.46, metalness: 0.66, flatShading: true }),
      quartz: ML.makeMaterial({ glow: 2.6, roughness: 0.26, metalness: 0.08, flatShading: true }),
      kelp: ML.makeMaterial({ glow: 1.7, roughness: 0.72, metalness: 0.02, flatShading: true })
    };
    for (var k in mats) mats[k].side = THREE.DoubleSide;
    var tex = FX.glowTexture("rgba(255,255,255,0.9)", "rgba(255,255,255,0.12)");
    var smats = {
      scrap: new THREE.SpriteMaterial({ map: tex, color: 0xffc27a, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
      quartz: new THREE.SpriteMaterial({ map: tex, color: 0x8fefff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
      kelp: new THREE.SpriteMaterial({ map: tex, color: 0xa9ef7d, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    };
    nodeAssets = { geos: geos, mats: mats, tex: tex, smats: smats };
    var scales = { scrap: 1.25, quartz: 1.1, kelp: 1.35 };
    var labels = { scrap: "Metal Salvage", quartz: "Quartz Cluster", kelp: "Kelp Pod" };
    var r = rng(8841), used = [];
    nodes.length = 0;
    function nearSite(x, z) {
      if (Math.hypot(x, z) < 11) return true;
      if (Math.hypot(x - world.fab.x, z - world.fab.z) < 8) return true;
      if (Math.hypot(x - world.beacon.x, z - world.beacon.z) < 8) return true;
      for (var i = 0; i < world.cores.length; i++) if (Math.hypot(x - world.cores[i].x, z - world.cores[i].z) < 8.5) return true;
      return false;
    }
    function addNode(res, x, z) {
      var y = WD.floorY(x, z) + (res === "kelp" ? 0.32 : 0.42);
      var g = new THREE.Group();
      var mesh = new THREE.Mesh(geos[res], mats[res]);
      mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.scale.setScalar(scales[res] * (0.9 + r() * 0.22));
      mesh.rotation.y = r() * TAU;
      g.add(mesh);
      var sp = new THREE.Sprite(smats[res]); sp.scale.setScalar(res === "quartz" ? 4.2 : 3.2); sp.position.y = 0.7; g.add(sp);
      g.position.set(x, y, z); scene.add(g);
      var node = { res: res, label: labels[res], amount: res === "kelp" ? 2 : (r() < 0.5 ? 2 : 1), x: x, z: z, baseY: y, group: g, mesh: mesh, sprite: sp, taken: false, phase: r() * TAU, spin: (r() - 0.5) * 0.4 };
      nodes.push(node); used.push([x, z]); return node;
    }
    function place(res, cx, cz, rMin, rMax, zoneReq, count) {
      var made = 0, guard = 0;
      while (made < count && guard++ < 260) {
        var a = r() * TAU, rad = rMin + Math.sqrt(r()) * (rMax - rMin);
        var x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
        if (Math.hypot(x, z) > 180) continue;
        if (nearSite(x, z)) continue;
        if (zoneReq && WD.biomeAt(x, z) !== zoneReq && guard < 200) continue;
        var ok = true;
        for (var i = 0; i < used.length; i++) if (Math.hypot(x - used[i][0], z - used[i][1]) < 6.5) { ok = false; break; }
        if (!ok) continue;
        addNode(res, x, z); made++;
      }
    }
    // shelf around the pod
    place("scrap", 0, 0, 12, 58, "shelf", 4);
    place("quartz", 0, 0, 15, 56, "shelf", 3);
    place("kelp", 0, 0, 12, 54, "shelf", 3);
    // Kelp Cradle
    place("kelp", -80, 8, 10, 40, "kelp", 5);
    place("scrap", -80, 8, 10, 38, "kelp", 2);
    place("quartz", -80, 8, 12, 38, "kelp", 2);
    // Coral Reach
    place("quartz", 88, 16, 10, 38, "coral", 4);
    place("scrap", 88, 16, 10, 38, "coral", 4);
    place("kelp", 88, 16, 12, 36, "coral", 1);
    // Abyssal Rift
    place("scrap", -6, -106, 8, 34, "rift", 3);
    place("quartz", -6, -106, 8, 34, "rift", 3);
    place("kelp", -6, -106, 10, 32, "rift", 1);
    // Drowned Basin
    place("scrap", 48, 96, 10, 34, "deep", 1);
    place("quartz", 48, 96, 10, 34, "deep", 1);
  }
  function resetNodes(save) {
    var taken = save && save.nodeTaken ? save.nodeTaken : [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      n.taken = !!taken[i];
      n.group.visible = !n.taken;
      n.group.position.y = n.baseY;
    }
  }
  /* Gameplay-only meshes (salvage nodes, predators) are rebuilt when a dive
     starts and disposed when the player returns to the title, so the menu
     keeps none of their geometry, materials or textures alive. */
  function ensureGameplay() {
    if (!nodes.length) { initNodes(); perf.resourceTotals.nodesBuilt += nodes.length; }
    if (!creatures.length) { initCreatures(); perf.resourceTotals.creaturesBuilt += creatures.length; }
  }
  function disposeGameplay() {
    var i, n = nodes.length, cN = creatures.length;
    for (i = 0; i < nodes.length; i++) {
      var ng = nodes[i].group;
      if (ng && ng.parent) ng.parent.remove(ng);
    }
    nodes.length = 0;
    if (nodeAssets) {
      var k;
      for (k in nodeAssets.geos) { nodeAssets.geos[k].dispose(); perf.resourceTotals.geosDisposed++; }
      for (k in nodeAssets.mats) { nodeAssets.mats[k].dispose(); perf.resourceTotals.matsDisposed++; }
      for (k in nodeAssets.smats) { nodeAssets.smats[k].dispose(); perf.resourceTotals.matsDisposed++; }
      if (nodeAssets.tex) { nodeAssets.tex.dispose(); perf.resourceTotals.texDisposed++; }
      nodeAssets = null;
    }
    for (i = 0; i < creatures.length; i++) {
      var cr = creatures[i];
      if (cr.outer && cr.outer.parent) cr.outer.parent.remove(cr.outer);
      if (cr.mat) { cr.mat.dispose(); perf.resourceTotals.matsDisposed++; }
      /* species geometries are cached once in TLFauna and shared; keep them */
    }
    creatures.length = 0;
    perf.resourceTotals.nodesDisposed += n;
    perf.resourceTotals.creaturesDisposed += cN;
    if (fx) {
      fx.pA.clear(); fx.pN.clear();
      if (fx.bolts) for (var b = 0; b < fx.bolts.pool.length; b++) { fx.bolts.pool[b].on = false; fx.bolts.pool[b].line.visible = false; }
      if (fx.popups && fx.popups.clear) fx.popups.clear();
    }
    state.scanCandidate = null; state.scanProgress = 0; state.scanId = "";
    return { nodes: n, creatures: cN };
  }
  function updateNodes(dt) {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i]; if (n.taken) continue;
      n.mesh.rotation.y += dt * n.spin;
      n.group.position.y = n.baseY + Math.sin(time * 1.6 + n.phase) * 0.1;
      var sc = 1 + 0.1 * Math.sin(time * 2.2 + n.phase);
      n.sprite.scale.set((n.res === "quartz" ? 4.2 : 3.2) * sc, (n.res === "quartz" ? 4.2 : 3.2) * sc, 1);
    }
  }
  /* ---------------------------------------------------------------- ambient reef life */
  function centeredMesh(name, mat, scale, shadow) {
    var def = ML.defs[name], geo = ML.geoms[name];
    if (!geo) return null;
    var m = new THREE.Mesh(geo, mat);
    var cx = (def.min[0] + def.max[0]) * 0.5, cy = (def.min[1] + def.max[1]) * 0.5, cz = (def.min[2] + def.max[2]) * 0.5;
    m.scale.setScalar(scale);
    m.position.set(-cx * scale, -cy * scale, -cz * scale);
    m.castShadow = !!shadow; m.receiveShadow = false;
    return m;
  }
  function initAmbient() {
    ambient.length = 0;
    var softTex = FX.glowTexture("rgba(210,252,255,0.9)", "rgba(110,190,255,0.12)");
    function addGlowSprite(group, color, scale, opacity) {
      var mat = new THREE.SpriteMaterial({ map: softTex, color: color, transparent: true, opacity: opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      var sp = new THREE.Sprite(mat); sp.scale.set(scale, scale, 1); sp.renderOrder = 4; group.add(sp); return sp;
    }
    // Glowmoth swarms over the kelp beds and one near the shelf
    var swarms = [
      { x: -67, z: 12, lift: 5.2, col: 0x9effc9, ph: 0.4, tint: 0xffffff },
      { x: -91, z: 15, lift: 6.0, col: 0xffd98a, ph: 2.2, tint: 0xffe8b8 },
      { x: 24, z: 14, lift: 4.8, col: 0x9effc9, ph: 4.1, tint: 0xc0ffe8 }
    ];
    for (var s = 0; s < swarms.length; s++) {
      var sw = swarms[s], mrig = FA.creature("glowmoth_swarm", { tint: sw.tint, seed: sw.ph });
      if (!mrig) continue;
      var g = mrig.root;
      var mg = addGlowSprite(g, sw.col, 4.6, 0.30); mg.position.y = 0.1;
      var cy = WD.floorY(sw.x, sw.z) + sw.lift;
      g.position.set(sw.x, cy, sw.z); scene.add(g);
      ambient.push({ species: "glowmoth", kind: "moth", group: g, rig: mrig, glow: mg, cx: sw.x, cy: cy, cz: sw.z, phase: sw.ph, x: sw.x, y: cy, z: sw.z, col: sw.col, gl: 4.6 });
    }
    // Tiderays gliding over the shelf, the coral gardens and the edge
    var rays = [
      { cx: 10, cy: -11.8, cz: 24, rx: 18, rz: 11, spd: 0.23, ph: 0.8, scale: 0.42 },
      { cx: 84, cy: -15.5, cz: 22, rx: 22, rz: 16, spd: 0.25, ph: 2.4, scale: 0.46 },
      { cx: 97, cy: -17.0, cz: -6, rx: 16, rz: 22, spd: -0.22, ph: 3.1, scale: 0.40 },
      { cx: -30, cy: -12.0, cz: -18, rx: 24, rz: 18, spd: 0.20, ph: 4.0, scale: 0.42 },
      { cx: 22, cy: -21.0, cz: 58, rx: 20, rz: 16, spd: -0.18, ph: 1.2, scale: 0.50 }
    ];
    for (var r = 0; r < rays.length; r++) {
      var rd = rays[r], rrig = FA.creature("tideray", { seed: rd.ph });
      if (!rrig) continue;
      var grp = rrig.root; grp.rotation.order = "YXZ"; grp.scale.setScalar(rd.scale);
      grp.position.set(rd.cx, rd.cy, rd.cz); scene.add(grp);
      ambient.push({ species: "tideray", kind: "ray", group: grp, rig: rrig, cx: rd.cx, cy: rd.cy, cz: rd.cz, rx: rd.rx, rz: rd.rz, spd: rd.spd, phase: rd.ph, x: rd.cx, y: rd.cy, z: rd.cz });
    }
    // Bloom Drifters hanging in the cold water
    var jellies = [
      { x: -104, z: -22, lift: 11, scale: 0.30, ph: 0.6, col: 0x8fc8ff },
      { x: -20, z: -92, lift: 12, scale: 0.34, ph: 2.8, col: 0xb59cff }
    ];
    for (var j = 0; j < jellies.length; j++) {
      var jd = jellies[j], jrig = FA.creature("bloom_drifter", { seed: jd.ph });
      if (!jrig) continue;
      var jg = jrig.root; jg.scale.setScalar(jd.scale);
      var gj = addGlowSprite(jg, jd.col, 9.5, 0.24); gj.position.y = 0.8;
      var jy = WD.floorY(jd.x, jd.z) + jd.lift;
      jg.position.set(jd.x, jy, jd.z); scene.add(jg);
      ambient.push({ species: "bloom_drifter", kind: "jelly", group: jg, rig: jrig, glow: gj, cx: jd.x, cy: jy, cz: jd.z, phase: jd.ph, x: jd.x, y: jy, z: jd.z, gl: 9.5 });
    }
    // The old Warden of the basin: a distant silhouette, not a target
    var wRig = FA.creature("warden", { seed: 0.7 });
    if (wRig) {
      var wg = wRig.root; wg.rotation.order = "YXZ"; wg.scale.setScalar(0.56); scene.add(wg);
      leviathan = { group: wg, rig: wRig, mat: wRig.mat, cx: 46, cy: -25, cz: 116, rx: 46, rz: 34, spd: 0.03, phase: 1.0 };
    }
    // Small reef fish schools (decorative, not scan targets)
    var schools = [
      { x: 10, y: -12.4, z: 25, col: 0xc8ecff, ph: 0.4 },
      { x: 82, y: -15.4, z: 22, col: 0xffe0b0, ph: 2.3 },
      { x: 4, y: -11.0, z: 20, col: 0xffe0b0, ph: 1.2 },
      { x: -70, y: -5.6, z: 16, col: 0xc8ecff, ph: 3.4 }
    ];
    for (var sc = 0; sc < schools.length; sc++) {
      var sd = schools[sc], srig = FA.creature("school", { seed: sd.ph, tint: sd.col });
      if (!srig) continue;
      var sg = srig.root; sg.position.set(sd.x, sd.y, sd.z); sg.scale.setScalar(1.22); scene.add(sg);
      ambient.push({ species: "school", kind: "school", noScan: true, group: sg, rig: srig, cx: sd.x, cy: sd.y, cz: sd.z, phase: sd.ph, x: sd.x, y: sd.y, z: sd.z });
    }
  }
  function updateAmbient(dt) {
    for (var i = 0; i < ambient.length; i++) {
      var e = ambient[i], g = e.group;
      if (e.kind === "moth") {
        var gx = e.cx + Math.sin(time * 0.24 + e.phase) * 2.2, gy = e.cy + Math.sin(time * 0.5 + e.phase) * 0.9, gz = e.cz + Math.cos(time * 0.2 + e.phase) * 2.4;
        g.position.set(gx, gy, gz); e.x = gx; e.y = gy; e.z = gz;
        if (e.rig) { e.rig.u.uTime.value = time; e.rig.u.uSeed.value = e.phase; }
        if (e.glow) e.glow.material.opacity = 0.22 + 0.09 * Math.sin(time * 1.8 + e.phase);
      } else if (e.kind === "ray") {
        var a2 = time * e.spd + e.phase;
        var px = e.cx + Math.cos(a2) * e.rx, pz = e.cz + Math.sin(a2) * e.rz, py = e.cy + Math.sin(time * 0.45 + e.phase) * 1.5;
        var sgn = e.spd >= 0 ? 1 : -1;
        var tx = -Math.sin(a2) * e.rx * sgn, tz = Math.cos(a2) * e.rz * sgn;
        var yaw = Math.atan2(-tx, -tz);
        g.position.set(px, py, pz);
        g.rotation.x = Math.sin(time * 0.6 + e.phase) * 0.07 - 0.03;
        g.rotation.y = yaw;
        g.rotation.z = -0.34 * Math.sin(a2) * sgn;
        if (e.rig) { e.rig.u.uTime.value = time; e.rig.u.uSeed.value = e.phase; e.rig.u.uWalk.value = 0.35 + 0.35 * Math.sin(a2 * 2.0 + e.phase); }
        if (dt > 0 && Math.random() < dt * 2.4 && dist3(player.x, player.y, player.z, px, py, pz) < 46) {
          bubbles(px + tx / (Math.hypot(tx, tz) || 1) * 2.4 + rand(-0.5, 0.5), py - 0.3 + rand(-0.3, 0.3), pz + tz / (Math.hypot(tx, tz) || 1) * 2.4 + rand(-0.5, 0.5), 1, { size: 0.10, life: 1.6, up: 0.9, jitter: 0.15, alpha: 0.45 });
        }
        e.x = px; e.y = py; e.z = pz;
      } else if (e.kind === "jelly") {
        var pulse = Math.sin(time * 1.55 + e.phase);
        var jx = e.cx + Math.sin(time * 0.09 + e.phase) * 3, jy = e.cy + Math.sin(time * 0.17 + e.phase) * 1.9 + pulse * 0.38, jz = e.cz + Math.cos(time * 0.08 + e.phase) * 3;
        g.position.set(jx, jy, jz);
        g.rotation.y = time * 0.06 + e.phase; g.rotation.z = Math.sin(time * 0.3 + e.phase) * 0.07; g.rotation.x = Math.sin(time * 0.22 + e.phase) * 0.05;
        if (e.rig) { e.rig.u.uTime.value = time; e.rig.u.uSeed.value = e.phase; }
        e.x = jx; e.y = jy; e.z = jz;
        if (e.glow) e.glow.material.opacity = 0.17 + 0.09 * Math.sin(time * 1.55 + e.phase * 1.4);
      } else if (e.kind === "school") {
        var sw = time * 0.085 + e.phase;
        var sx = e.cx + Math.sin(sw) * 6.0, sz = e.cz + Math.cos(sw * 0.92) * 5.2, sy = e.cy + Math.sin(time * 0.21 + e.phase) * 0.7;
        var svx = Math.cos(sw) * 6.0 * 0.085, svz = -Math.sin(sw * 0.92) * 5.2 * 0.085 * 0.92;
        g.position.set(sx, sy, sz); e.x = sx; e.y = sy; e.z = sz;
        g.rotation.y = Math.atan2(-svx, -svz);
        if (e.rig) { e.rig.u.uTime.value = time; e.rig.u.uSeed.value = e.phase; }
      }
    }
    if (leviathan) {
      var la = time * leviathan.spd + leviathan.phase;
      var lx = leviathan.cx + Math.cos(la) * leviathan.rx, lz = leviathan.cz + Math.sin(la) * leviathan.rz, ly = leviathan.cy + Math.sin(time * 0.11) * 2.5;
      var ltx = -Math.sin(la) * leviathan.rx, ltz = Math.cos(la) * leviathan.rz;
      leviathan.group.position.set(lx, ly, lz);
      leviathan.group.rotation.x = Math.sin(time * 0.2) * 0.04;
      leviathan.group.rotation.y = Math.atan2(-ltx, -ltz);
      leviathan.group.rotation.z = Math.sin(la) * 0.05;
      /* software-GL tier: the warden is fully fogged out past this range */
      if (SOFT_GL) leviathan.group.visible = dist3(camera.position.x, camera.position.y, camera.position.z, lx, ly, lz) < 130;
      if (leviathan.rig) {
        var wu = leviathan.rig.u;
        wu.uTime.value = time; wu.uSeed.value = 0.7; wu.uWalk.value = 0.35;
        wu.uJaw.value = 0.12 + 0.08 * Math.sin(time * 0.65) + (state.beaconLit ? 0.18 : 0);
        wu.uState.value = 0;
      }
    }
  }
  function getScanTargets() {
    var list = [];
    for (var i = 0; i < ambient.length; i++) if (!ambient[i].noScan) list.push(ambient[i]);
    for (var c = 0; c < creatures.length; c++) if (creatures[c] && !creatures[c].dead) list.push(creatures[c]);
    return list;
  }
  /* ---------------------------------------------------------------- predators */
  var PRED_DEFS = [
    { species: "gulp_eel", rig: "gulp_eel", scale: 0.5, centerLocal: 0, floorOff: 2.0, lift: 0.4, glow: 3.0, hp: 42, speed: 4.4, aggro: 15, attackRange: 6.4, r: 2.5, dmg: 8, windup: 0.55, lungeSpeed: 12.0, lungeT: 0.42, recover: 1.0, attackCd: 2.0, pitchLimit: 0.42, home: { x: -72, z: 12, r: 12 } },
    { species: "gulp_eel", rig: "gulp_eel", scale: 0.52, centerLocal: 0, floorOff: 2.0, lift: 0.4, glow: 3.0, hp: 42, speed: 4.4, aggro: 15, attackRange: 6.4, r: 2.5, dmg: 8, windup: 0.55, lungeSpeed: 12.0, lungeT: 0.42, recover: 1.0, attackCd: 2.0, pitchLimit: 0.42, home: { x: -90, z: -5, r: 11 } },
    { species: "reef_stalker", rig: "ridge_stalker", scale: 0.78, centerLocal: 0, floorOff: 1.76, lift: 0, glow: 3.1, hp: 56, speed: 5.4, aggro: 17, attackRange: 6.2, r: 2.2, dmg: 12, windup: 0.55, lungeSpeed: 15.5, lungeT: 0.42, recover: 0.95, attackCd: 1.8, pitchLimit: 0.2, floorHug: true, home: { x: 80, z: 10, r: 14 } },
    { species: "reef_stalker", rig: "ridge_stalker", scale: 0.8, centerLocal: 0, floorOff: 1.80, lift: 0, glow: 3.1, hp: 56, speed: 5.4, aggro: 17, attackRange: 6.2, r: 2.2, dmg: 12, windup: 0.55, lungeSpeed: 15.5, lungeT: 0.42, recover: 0.95, attackCd: 1.8, pitchLimit: 0.2, floorHug: true, home: { x: 97, z: 28, r: 12 } },
    { species: "brinejaw", rig: "brinejaw", scale: 0.55, centerLocal: 0, floorOff: 1.90, lift: 0.3, glow: 3.0, hp: 90, speed: 4.2, aggro: 19, attackRange: 7.4, r: 3.2, dmg: 18, windup: 0.8, lungeSpeed: 14.0, lungeT: 0.55, recover: 1.25, attackCd: 2.4, pitchLimit: 0.38, home: { x: -12, z: -97, r: 15 } },
    { species: "brinejaw", rig: "brinejaw", scale: 0.58, centerLocal: 0, floorOff: 1.95, lift: 0.3, glow: 3.0, hp: 90, speed: 4.2, aggro: 19, attackRange: 7.4, r: 3.2, dmg: 18, windup: 0.8, lungeSpeed: 14.0, lungeT: 0.55, recover: 1.25, attackCd: 2.4, pitchLimit: 0.38, home: { x: 44, z: 94, r: 16 } }
  ];
  function initCreatures() {
    creatures.length = 0;
    for (var i = 0; i < PRED_DEFS.length; i++) {
      var def = PRED_DEFS[i];
      var rig = FA.creature(def.rig, { seed: i * 1.73 + 0.4 });
      if (!rig) continue;
      var mat = rig.mat;
      var outer = new THREE.Group(); outer.rotation.order = "YXZ";
      var inner = new THREE.Group(); inner.scale.setScalar(def.scale);
      inner.add(rig.root);
      outer.add(inner); scene.add(outer);
      var c = {
        idx: i, def: Object.assign({}, def), species: def.species, mat: mat, rig: rig, outer: outer, inner: inner,
        x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vy: 0, vz: 0, state: "patrol", stateT: 0, hp: def.hp, maxHp: def.hp,
        dead: false, stunT: 0, flash: 0, atkCd: 1, t: Math.random() * 9, seed: Math.random() * 10, walk: 0, biteT: 0,
        alertCd: 0, px: 0, py: 0, pz: 0, homeT: 0, ldx: 0, ldy: 0, ldz: 0, lungeDist: 0, hit: false,
        e: { t: 0, seed: 0, def: null, walk: 0, atkT: 0, atkCd: 0, state: "move", stateT: 0, x: 0, y: 0, z: 0 }, fireT: 0
      };
      c.def.charge = { windup: def.windup, lunge: def.lungeT };
      c.e.def = c.def;
      creatures.push(c);
      resetCreature(c);
    }
  }
  function choosePatrol(c) {
    var a = Math.random() * TAU, rad = Math.sqrt(Math.random()) * c.def.home.r;
    c.px = c.def.home.x + Math.cos(a) * rad; c.pz = c.def.home.z + Math.sin(a) * rad;
    c.py = WD.floorY(c.px, c.pz) + c.def.centerLocal * c.def.scale + c.def.floorOff + c.def.lift + (c.def.floorHug ? 0.15 : rand(0.5, 2.4));
    c.homeT = rand(4.5, 9);
  }
  function resetCreature(c, keepPos) {
    var d = c.def;
    if (!keepPos) {
      var a = c.seed * 2.2, rad = d.home.r * 0.35;
      c.x = d.home.x + Math.cos(a) * rad; c.z = d.home.z + Math.sin(a) * rad;
      c.y = WD.floorY(c.x, c.z) + d.centerLocal * d.scale + d.floorOff + d.lift;
      c.yaw = c.seed; c.pitch = 0;
    }
    c.vx = c.vy = c.vz = 0; c.state = "patrol"; c.stateT = 0; c.hp = c.maxHp; c.dead = false; c.stunT = 0; c.flash = 0;
    c.atkCd = rand(0.6, 1.6); c.walk = 0; c.biteT = 0; c.alertCd = 0; c.hit = false; c.lungeDist = 0; c.fireT = 0;
    c.seed = Math.random() * 10; c.t = Math.random() * 9;
    c.outer.visible = true; c.outer.position.set(c.x, c.y, c.z); c.outer.rotation.set(0, c.yaw, 0);
    c.inner.position.set(0, -(c.rig && c.rig.centered ? 0 : d.centerLocal * d.scale), 0);
    if (c.rig && c.rig.reset) c.rig.reset();
    if (c.rig && c.rig.u) { c.rig.u.uFlash.value = 0; c.rig.u.uJaw.value = 0.1; c.rig.u.uState.value = 0; }
    choosePatrol(c);
  }
  function resetCreatures() {
    for (var i = 0; i < creatures.length; i++) resetCreature(creatures[i]);
  }
  function updateCreatures(dt) {
    var anyDanger = false;
    for (var i = 0; i < creatures.length; i++) {
      var c = creatures[i], d = c.def;
      if (c.dead) continue;
      c.t += dt; c.atkCd = Math.max(0, c.atkCd - dt); c.flash = Math.max(0, c.flash - dt * 6); c.alertCd = Math.max(0, c.alertCd - dt);
      var dx = player.x - c.x, dy = (player.y + 0.15) - c.y, dz = player.z - c.z;
      var dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
      if (c.stunT > 0) {
        c.stunT -= dt; c.walk = damp(c.walk, 0, 4, dt); c.biteT = 0;
        if (Math.random() < dt * 12) spark(c.x + rand(-1, 1), c.y + rand(-0.8, 0.8), c.z + rand(-1, 1), 0x9fe8ff, 1, true);
        if (c.stunT <= 0) { c.state = "chase"; c.stateT = 0; c.atkCd = Math.max(c.atkCd, 0.8); }
        poseCreature(c, dt, dist);
        continue;
      }
      if (c.state === "patrol") {
        c.homeT -= dt;
        var dpx = c.px - c.x, dpy = c.py - c.y, dpz = c.pz - c.z;
        if (c.homeT <= 0 || dpx * dpx + dpy * dpy + dpz * dpz < 2.2) choosePatrol(c);
        swimToward(c, c.px, c.py, c.pz, d.speed * 0.42, dt, 3.0);
        if (dist < d.aggro) {
          c.state = "chase"; c.stateT = 0;
          if (c.alertCd <= 0) {
            c.alertCd = 8; sfx("alert", 0.5, d.species === "gulp_eel" ? 1.25 : d.species === "brinejaw" ? 0.68 : 0.95);
            if (!state.flagPred) { state.flagPred = true; state.predRadioAt = time; radio(ST.sextant.predator); }
            else if (time - (state.predRadioAt || -99) > 30) { state.predRadioAt = time; radio(ST.sextant.predator); }
          }
        }
      } else if (c.state === "chase") {
        if (dist > d.aggro * 1.85) { c.state = "patrol"; c.stateT = 0; choosePatrol(c); }
        else if (c.atkCd <= 0 && dist < d.attackRange) { c.state = "windup"; c.stateT = 0; c.biteT = 0.02; }
        else if (dist > d.r + 1.9) {
          swimToward(c, player.x, player.y + 0.1, player.z, d.speed, dt, 4.2);
        } else { faceTarget(c, dx, dy, dz, dt, 5.0); c.walk = damp(c.walk, 0.35, 4, dt); }
      } else if (c.state === "windup") {
        c.stateT += dt;
        faceTarget(c, dx, dy, dz, dt, 7.0);
        c.walk = damp(c.walk, 0.12, 6, dt);
        c.biteT = Math.min(0.34, c.stateT + 0.02);
        if (c.stateT >= d.windup) {
          c.state = "lunge"; c.stateT = 0; c.hit = false; c.lungeDist = 0;
          c.ldx = dx / dist; c.ldy = dy / dist; c.ldz = dz / dist;
          sfx("dash", 0.55, d.species === "brinejaw" ? 0.55 : 0.85);
        }
      } else if (c.state === "lunge") {
        c.stateT += dt;
        var sp = d.lungeSpeed * Math.max(0.45, 1 - 0.5 * c.stateT / d.lungeT);
        c.x += c.ldx * sp * dt; c.y += c.ldy * sp * dt; c.z += c.ldz * sp * dt; c.lungeDist += sp * dt;
        faceDir(c, c.ldx, c.ldy, c.ldz, dt, 9.0);
        c.walk = 1; c.biteT = 0.34;
        dx = player.x - c.x; dy = (player.y + 0.15) - c.y; dz = player.z - c.z;
        var hitDist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (!c.hit && hitDist < d.r + 1.55) {
          c.hit = true;
          hurtPlayer(d.dmg, c.x, c.z, c.species);
        }
        if (c.stateT >= d.lungeT || c.lungeDist > d.lungeSpeed * d.lungeT + 2) { c.state = "recover"; c.stateT = 0; c.atkCd = d.attackCd; c.biteT = 0; }
      } else if (c.state === "recover") {
        c.stateT += dt;
        faceTarget(c, dx, dy, dz, dt, 3.0);
        c.walk = damp(c.walk, 0.2, 5, dt); c.biteT = Math.max(0, c.biteT - dt * 2.5);
        if (c.stateT >= d.recover) { c.state = dist < d.aggro * 1.35 ? "chase" : "patrol"; c.stateT = 0; if (c.state === "patrol") choosePatrol(c); }
      }
      if (c.state !== "windup" && c.state !== "lunge") c.biteT = Math.max(0, c.biteT - dt * 3);
      // bounds and floor
      var radXZ = Math.hypot(c.x, c.z);
      if (radXZ > 186) { c.x *= 186 / radXZ; c.z *= 186 / radXZ; }
      var minY = WD.floorY(c.x, c.z) + d.centerLocal * d.scale + d.floorOff;
      if (c.y < minY) { c.y = minY; if (c.ldy < 0) c.ldy = 0; }
      if (c.y > -2.6) c.y = -2.6;
      var active = (c.state === "chase" || c.state === "windup" || c.state === "lunge") && Math.hypot(player.x - c.x, player.z - c.z) < 26;
      if (active) anyDanger = true;
      poseCreature(c, dt, dist);
    }
    state.danger = anyDanger && state.mode === "playing";
  }
  function swimToward(c, tx, ty, tz, speed, dt, turn) {
    var dx = tx - c.x, dy = ty - c.y, dz = tz - c.z, len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
    c.x += dx / len * speed * dt; c.y += dy / len * speed * dt; c.z += dz / len * speed * dt;
    faceDir(c, dx / len, dy / len, dz / len, dt, turn);
    c.walk = damp(c.walk, 0.9, 4, dt);
  }
  function faceDir(c, ux, uy, uz, dt, rate) {
    var yaw = Math.atan2(-ux, -uz), horiz = Math.sqrt(ux * ux + uz * uz) || 0.0001;
    var pitch = clamp(Math.atan2(uy, horiz), -c.def.pitchLimit, c.def.pitchLimit);
    c.yaw = dampAngle(c.yaw, yaw, rate, dt);
    c.pitch = damp(c.pitch, pitch, rate, dt);
  }
  function faceTarget(c, dx, dy, dz, dt, rate) {
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
    faceDir(c, dx / len, dy / len, dz / len, dt, rate);
  }
  function poseCreature(c, dt, dist) {
    var d = c.def, e = c.e;
    e.t = c.t; e.seed = c.seed; e.walk = c.walk; e.atkCd = c.atkCd; e.x = c.x; e.y = c.y; e.z = c.z;
    if (c.state === "windup") { e.state = "windup"; e.stateT = Math.max(0.001, c.stateT); }
    else if (c.state === "lunge") { e.state = "charge"; e.stateT = c.stateT; }
    else if (c.state === "recover") { e.state = "recover"; e.stateT = c.stateT; }
    else if (c.stunT > 0) { e.state = "stun"; e.stateT = 0; }
    else { e.state = "move"; e.stateT = c.stateT; }
    e.atkT = c.biteT; e.flash = c.flash;
    e.alert = (c.state === "chase" || c.state === "windup" || c.state === "lunge") ? 1 : 0;
    var jaw = 0.10 + 0.05 * Math.sin(c.t * 1.7 + c.seed * 5);
    if (c.state === "windup") jaw = 0.22 + 0.70 * clamp(c.stateT / d.windup, 0, 1);
    else if (c.state === "lunge") {
      var lk = clamp(c.stateT / d.lungeT, 0, 1);
      jaw = lk < 0.42 ? 1.0 : 1.0 - ((lk - 0.42) / 0.58) * 0.88;
    } else if (c.state === "recover") jaw = clamp(1 - c.stateT / 0.34, 0, 1) * 0.88 + 0.10;
    else if (c.stunT > 0) jaw = 0.44 + 0.08 * Math.sin(c.t * 20);
    e.jaw = jaw;
    if (c.rig && c.rig.pose) c.rig.pose(e, dt, time, player);
    var rigOffY = c.rig && c.rig.centered ? 0 : d.centerLocal * d.scale;
    c.inner.position.set(0, -rigOffY, 0);
    c.inner.rotation.x = 0;
    c.outer.position.set(c.x, c.y, c.z);
    var wig = d.rig === "gulp_eel" ? Math.sin(c.t * 2.2 + c.seed) * 0.06 : Math.sin(c.t * 1.4 + c.seed) * 0.025;
    c.outer.rotation.x = c.pitch + Math.sin(c.t * 1.7 + c.seed) * 0.03 + (c.stunT > 0 ? Math.sin(c.t * 18) * 0.05 : 0);
    c.outer.rotation.y = c.yaw + wig;
    c.outer.rotation.z = Math.sin(c.t * 2.9 + c.seed) * (c.state === "lunge" ? 0.10 : 0.05);
    // wake bubbles while moving fast
    if (dt > 0 && c.walk > 0.55 && dist < 48 && Math.random() < dt * (c.state === "lunge" ? 16 : 2.2)) {
      bubbles(c.x - Math.sin(c.yaw) * 2.0 + rand(-0.6, 0.6), c.y - Math.sin(c.pitch) * 1.4 + rand(-0.5, 0.5), c.z - Math.cos(c.yaw) * 2.0 + rand(-0.6, 0.6), 1, { size: c.state === "lunge" ? 0.20 : 0.12, life: 1.5, up: 1.3, jitter: 0.2, alpha: 0.5 });
    }
    if (c.flash > 0.02) {
      spark(c.x + rand(-0.9, 0.9), c.y + rand(-0.6, 0.6), c.z + rand(-0.9, 0.9), 0xfff0c8, 1, true);
      c.flash = Math.max(0, c.flash - dt * 5);
    }
  }
  function damageCreature(c, amt, o) {
    if (!c || c.dead) return;
    o = o || {};
    amt = Math.round(amt);
    c.hp -= amt; c.flash = 1;
    popText(c.x, c.y + 1.4, c.z, "-" + amt, "dmg", { life: 0.7, rise: 1.3 });
    spark(c.x, c.y, c.z, 0xffd9a0, 10, true);
    sfx("hit", 0.7, 0.9 + Math.random() * 0.2);
    if (c.hp <= 0) { killCreature(c); return; }
    if (o.stun) {
      c.stunT = Math.max(c.stunT, o.stun); c.state = "stun"; c.stateT = 0; c.biteT = 0; c.atkCd = Math.max(c.atkCd, 1.4);
      c.hit = true;
    }
  }
  function killCreature(c) {
    if (c.dead) return;
    c.dead = true; c.outer.visible = false; c.hp = 0;
    state.repelled++;
    var col = c.species === "gulp_eel" ? 0x9fffd0 : c.species === "reef_stalker" ? 0xffb070 : 0xff7a6a;
    fx.pA.burst(c.x, c.y, c.z, 26, { color: col, color2: 0xffffff, size: 0.8, speed: 11, life: 0.65, gravity: 0, up: 0.3, drag: 2.0 });
    fx.pN.burst(c.x, c.y, c.z, 18, { color: 0xdff6ff, color2: 0xffffff, size: 0.24, speed: 5, life: 1.2, gravity: -3.2, up: 1.5, drag: 1.2, alpha: 0.6 });
    sfx("kill", 0.7, 0.9);
    toast("Repelled: " + ST.creatures[c.species].name, "gold");
    if (state.mode === "playing") saveRun();
  }
  /* ---------------------------------------------------------------- camera, tools, input */
  function kitGroup(name, scale) {
    var g = new THREE.Group(), m = centeredMesh(name, ML.mat, scale, false);
    if (m) g.add(m);
    return g;
  }
  function makeArmMat() {
    var m = ML.makeMaterial({ glow: 0.6, roughness: 0.62, metalness: 0.22, flatShading: true });
    m.side = THREE.DoubleSide; return m;
  }
  function armMesh(hand, elbow, colA, colB, mat) {
    var b = new GBatch();
    rodGeo(b, elbow, hand, 0.07, colA, colB);
    var mid = [(hand[0] * 0.72 + elbow[0] * 0.28), (hand[1] * 0.72 + elbow[1] * 0.28), (hand[2] * 0.72 + elbow[2] * 0.28)];
    rodGeo(b, mid, hand, 0.085, colB, colA);
    var m = new THREE.Mesh(b.geo(), mat); m.frustumCulled = false; return m;
  }
  function buildTools() {
    viewGroup = new THREE.Group(); camera.add(viewGroup);
    var armMat = makeArmMat();
    var suitA = rgb(0x2c4c5c), suitB = rgb(0x718c94), cuff = rgb(0xf0a03c), cuffB = rgb(0x8a4c1e);
    function addArm(hand, elbow) {
      var g = new THREE.Group();
      g.add(armMesh(hand, elbow, suitA, suitB, armMat));
      var dx = hand[0] - elbow[0], dy = hand[1] - elbow[1], dz = hand[2] - elbow[2], len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      var ux = dx / len, uy = dy / len, uz = dz / len;
      var ch = [hand[0] - ux * 0.06, hand[1] - uy * 0.06, hand[2] - uz * 0.06];
      var ce = [ch[0] - ux * 0.14, ch[1] - uy * 0.14, ch[2] - uz * 0.14];
      g.add(armMesh(ch, ce, cuff, cuffB, armMat));
      viewGroup.add(g); return g;
    }
    var toolMat = ML.makeMaterial({ glow: 0.24, roughness: 0.48, metalness: 0.34, flatShading: true });
    function toolFromKit(name, scale) {
      var g = new THREE.Group(), w = new THREE.Group();
      var m = centeredMesh(name, toolMat, scale, false); if (m) w.add(m);
      g.add(w); return g;
    }
    // dive knife: custom multi-part blade (grip, guard, beveled steel, glowing edge, wrist pod)
    (function () {
      var kb = new GBatch();
      var steel = rgb(0xdde8f0), steelD = rgb(0x98adbd), dark = rgb(0x17232c), mid = rgb(0x2f4350), amber = rgb(0xe8a13c), cyan = rgb(0x8fefff);
      var t = 0.012, tE = 0.003;
      /* grip, ribs and pommel */
      addBoxGeo(kb, -0.03, -0.038, 0.0, 0.03, 0.038, 0.17, mid, dark);
      for (var gi = 0; gi < 4; gi++) addBoxGeo(kb, -0.033, -0.041, 0.014 + gi * 0.034, 0.033, 0.041, 0.024 + gi * 0.034, dark, dark);
      addBoxGeo(kb, -0.038, -0.045, 0.17, 0.038, 0.045, 0.208, amber, dark);
      /* guard */
      addBoxGeo(kb, -0.078, -0.054, -0.062, 0.078, 0.054, -0.032, amber, dark);
      /* blade: flat steel with bevel, shoulder at z=-0.36, tip at z=-0.52 */
      var Z0 = -0.062, Z1 = -0.36, ZT = -0.52, SP = 0.038, RD = 0.004, ED = -0.036;
      function side(sx, col) {
        var x1 = t * sx, x2 = tE * sx;
        kb.quad([x1, SP, Z0], [x1, SP, Z1], [x1, RD, Z1], [x1, RD, Z0], col, 0);
        kb.quad([x2, RD, Z0], [x2, RD, Z1], [x2, ED, Z1], [x2, ED, Z0], col, 0);
        kb.tri([x1, SP, Z1], [0, 0.002, ZT], [x2, RD, Z1], col, 0);
        kb.tri([x2, RD, Z1], [0, 0.002, ZT], [x2, ED, Z1], col, 0);
      }
      side(1, steel); side(-1, steelD);
      /* spine and glowing cutting edge */
      kb.quad([t, SP, Z0], [-t, SP, Z0], [-t, SP, Z1], [t, SP, Z1], steel, 0);
      kb.tri([t, SP, Z1], [-t, SP, Z1], [0, 0.002, ZT], steel, 0);
      kb.quad([tE + 0.0008, ED, Z0], [tE + 0.0008, ED, Z1], [tE + 0.0008, ED + 0.008, Z1], [tE + 0.0008, ED + 0.008, Z0], cyan, 0.95);
      kb.quad([-tE - 0.0008, ED, Z0], [-tE - 0.0008, ED + 0.008, Z0], [-tE - 0.0008, ED + 0.008, Z1], [-tE - 0.0008, ED, Z1], cyan, 0.95);
      kb.tri([tE + 0.0008, ED, Z1], [0, -0.004, ZT], [tE + 0.0008, ED + 0.008, Z1], cyan, 0.95);
      kb.tri([-tE - 0.0008, ED, Z1], [-tE - 0.0008, ED + 0.008, Z1], [0, -0.004, ZT], cyan, 0.95);
      /* fuller grooves */
      kb.quad([t + 0.001, 0.03, -0.12], [t + 0.001, 0.03, -0.32], [t + 0.001, 0.016, -0.32], [t + 0.001, 0.016, -0.12], dark, 0);
      kb.quad([-t - 0.001, 0.03, -0.12], [-t - 0.001, 0.016, -0.12], [-t - 0.001, 0.016, -0.32], [-t - 0.001, 0.03, -0.32], dark, 0);
      /* wrist readout pod */
      addBoxGeo(kb, 0.03, -0.026, 0.035, 0.058, 0.036, 0.125, mid, dark);
      kb.quad([0.059, 0.028, 0.048], [0.059, 0.028, 0.115], [0.059, -0.014, 0.115], [0.059, -0.014, 0.048], cyan, 0.9);
      var kMat = ML.makeMaterial({ glow: 0.5, roughness: 0.4, metalness: 0.42, flatShading: true });
      kMat.side = THREE.DoubleSide;
      knifeTool = new THREE.Group();
      knifeTool.add(new THREE.Mesh(kb.geo(), kMat));
    })();
    viewGroup.add(knifeTool);
    // hand-held scanner unit (custom mesh: body, screen, grip, lens and antenna)
    var scMat = ML.makeMaterial({ glow: 1.15, roughness: 0.42, metalness: 0.38, flatShading: true });
    scMat.side = THREE.DoubleSide;
    var sb = new GBatch();
    var sd = rgb(0x22303c), ss = rgb(0x8194a2), st = rgb(0xe8a13c), sgr = rgb(0x63e4ff), sl = rgb(0xd6fcff);
    addBoxGeo(sb, -0.085, -0.025, -0.19, 0.085, 0.065, 0.06, ss, sd);
    addBoxGeo(sb, -0.092, 0.062, -0.13, 0.092, 0.08, 0.05, sd, sd);
    addBoxGeo(sb, -0.062, 0.081, -0.1, 0.062, 0.088, 0.025, sgr, sgr);
    addBoxGeo(sb, -0.03, -0.15, 0.0, 0.03, -0.02, 0.078, sd, sd);
    addBoxGeo(sb, -0.034, -0.168, -0.008, 0.034, -0.148, 0.086, st, st);
    addBoxGeo(sb, -0.096, -0.012, -0.205, 0.096, 0.048, -0.188, st, st);
    addBoxGeo(sb, -0.048, -0.002, -0.212, 0.048, 0.038, -0.196, sl, sl);
    rodGeo(sb, [0.082, 0.05, -0.03], [0.128, 0.135, 0.015], 0.012, ss, sd);
    scannerTool = new THREE.Group(); scannerTool.add(new THREE.Mesh(sb.geo(), scMat));
    var tex = FX.glowTexture("rgba(200,250,255,1)", "rgba(90,210,255,0.1)");
    scannerGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x7be9ff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    scannerGlow.scale.setScalar(0.11); scannerGlow.position.set(0.0, 0.02, -0.235); scannerTool.add(scannerGlow);
    viewGroup.add(scannerTool);
    knifeArm = addArm([0.3, -0.34, -0.42], [0.56, -0.66, -0.16]);
    scanArm = addArm([0.34, -0.37, -0.42], [0.6, -0.68, -0.18]);
    viewGroup.traverse(function (o) { o.frustumCulled = false; if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    // scan beam in world space
    var bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    scanBeamMat = new THREE.LineBasicMaterial({ color: 0x7be9ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    scanBeam = new THREE.Line(bg, scanBeamMat); scanBeam.frustumCulled = false; scanBeam.visible = false; scene.add(scanBeam);
    scanHitSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x9ff2ff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    scanHitSprite.scale.setScalar(1.2); scanHitSprite.visible = false; scene.add(scanHitSprite);
    // headlamp
    spotLight = new THREE.SpotLight(0xcdeeff, 16, 50, 0.58, 0.72, 1.2);
    spotLight.position.set(0.12, 0.06, 0.1);
    spotLight.target.position.set(0, -0.3, -9);
    camera.add(spotLight); camera.add(spotLight.target);
    scene.add(camera);
    viewGroup.visible = false; spotLight.visible = false;
  }
  function lockPointer() {
    if (IS_TOUCH || !D.canvas.requestPointerLock) return;
    try {
      var pr = D.canvas.requestPointerLock();
      if (pr && pr.catch) pr.catch(function () { state.lockFailed = true; });
    } catch (e) { state.lockFailed = true; }
  }
  function exitLock() {
    if (document.pointerLockElement === D.canvas) { skipLockPause = true; try { document.exitPointerLock(); } catch (e) {} }
  }
  function clearInputs() {
    keys = {}; scanHeldMouse = false; scanKey = false; mouseButtons = 0; touch.up = touch.down = touch.boost = touch.scan = false;
    stick.id = null; stick.x = 0; stick.y = 0; lookDrag = null;
    if (D.stickKnob) D.stickKnob.style.transform = "translate(0px, 0px)";
  }
  var scanKey = false, mouseButtons = 0;
  function initInput() {
    var c = D.canvas;
    window.addEventListener("keydown", function (e) {
      var tgt = e.target;
      if (tgt && (tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA")) return;
      if (e.code === "Tab") { e.preventDefault(); if (state.mode === "playing") toggleLog(); return; }
      if (state.mode === "descent") {
        if (e.code === "Space" || e.code === "Enter" || e.code === "Escape") { e.preventDefault(); endDescent(); }
        return;
      }
      if (e.code === "Escape") {
        if (state.mode === "playing") { if (state.overlay) closeOverlay(); else pauseGame(); }
        else if (state.mode === "paused" && !D.how.classList.contains("show")) { /* let pause menu hold */ }
        return;
      }
      if (state.mode !== "playing") return;
      keys[e.code] = true;
      if (e.repeat) return;
      if (state.overlay) {
        if (state.overlay === "fab" || state.overlay === "log") {
          if (e.code === "KeyE" || e.code === "KeyF" || e.code === "Backquote") closeOverlay();
        }
        return;
      }
      if (e.code === "KeyE") interact();
      else if (e.code === "KeyQ") doProd();
      else if (e.code === "KeyF") toggleLamp();
      else if (e.code === "KeyJ") doKnife();
      else if (e.code === "KeyK") scanKey = true;
      else if (e.code === "Space" || e.code.indexOf("Arrow") === 0) e.preventDefault();
    });
    window.addEventListener("keyup", function (e) {
      keys[e.code] = false;
      if (e.code === "KeyK") scanKey = false;
    });
    c.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    c.addEventListener("mousedown", function (e) {
      if (state.mode === "descent") { endDescent(); return; }
      if (state.mode !== "playing") return;
      if (IS_TOUCH) return;
      if (state.overlay) { closeOverlay(); return; }
      if (!state.locked && !state.lockFailed && c.requestPointerLock) { lockPointer(); return; }
      mouseButtons |= (1 << e.button);
      if (e.button === 0) doKnife();
      if (e.button === 2) scanHeldMouse = true;
      e.preventDefault();
    });
    window.addEventListener("mouseup", function (e) {
      mouseButtons &= ~(1 << e.button);
      if (e.button === 2) scanHeldMouse = false;
    });
    window.addEventListener("mousemove", function (e) {
      if (state.mode !== "playing" || state.overlay) return;
      var dx = e.movementX || 0, dy = e.movementY || 0;
      if (state.locked) look(dx, dy);
      else if (mouseButtons && !IS_TOUCH) look(dx * 1.5, dy * 1.5);
    });
    document.addEventListener("pointerlockchange", function () {
      var was = state.locked;
      state.locked = document.pointerLockElement === c;
      if (state.locked) { state.lockFailed = false; wasLocked = true; }
      else if (was && state.mode === "playing" && !skipLockPause && !IS_TOUCH) {
        if (!state.overlay) pauseGame();
      } else if (!state.locked) { scanHeldMouse = false; mouseButtons = 0; }
      if (!state.locked) skipLockPause = false;
    });
    document.addEventListener("pointerlockerror", function () { state.lockFailed = true; state.locked = false; });
    window.addEventListener("blur", function () { clearInputs(); });
    // touch controls
    if (D.touch) {
      D.touch.addEventListener("contextmenu", function (e) { e.preventDefault(); });
      D.stickZone.addEventListener("pointerdown", function (e) {
        if (state.mode !== "playing") return;
        stick.id = e.pointerId;
        var r = D.stickZone.getBoundingClientRect();
        var cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.5;
        stick.baseX = cx; stick.baseY = cy;
        D.stickBase.style.left = "50%"; D.stickBase.style.top = "50%"; D.stickBase.classList.add("active");
        stickMove(e); e.preventDefault();
      });
      D.stickZone.addEventListener("pointermove", function (e) { if (e.pointerId === stick.id) { stickMove(e); e.preventDefault(); } });
      var stickEnd = function (e) { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = 0; stick.y = 0; D.stickKnob.style.transform = "translate(0px, 0px)"; D.stickBase.classList.remove("active"); };
      D.stickZone.addEventListener("pointerup", stickEnd); D.stickZone.addEventListener("pointercancel", stickEnd);
      c.addEventListener("pointerdown", function (e) {
        if (state.mode !== "playing" || e.pointerType === "mouse") return;
        if (state.overlay) return;
        if (lookDrag) return;
        lookDrag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { c.setPointerCapture(e.pointerId); } catch (er) {}
      });
      c.addEventListener("pointermove", function (e) {
        if (!lookDrag || e.pointerId !== lookDrag.id) return;
        var dx = e.clientX - lookDrag.x, dy = e.clientY - lookDrag.y; lookDrag.x = e.clientX; lookDrag.y = e.clientY;
        look(dx * 1.9, dy * 1.9);
      });
      var lookEnd = function (e) { if (lookDrag && e.pointerId === lookDrag.id) lookDrag = null; };
      c.addEventListener("pointerup", lookEnd); c.addEventListener("pointercancel", lookEnd);
      function hold(el, down, up) {
        el.addEventListener("pointerdown", function (e) { if (state.mode !== "playing" || state.overlay) return; down(e); e.preventDefault(); });
        el.addEventListener("pointerup", function (e) { up(e); e.preventDefault(); });
        el.addEventListener("pointercancel", function (e) { up(e); }); el.addEventListener("pointerleave", function (e) { up(e); });
      }
      hold(D.tUp, function () { touch.up = true; }, function () { touch.up = false; });
      hold(D.tDown, function () { touch.down = true; }, function () { touch.down = false; });
      hold(D.tBoost, function () { touch.boost = true; }, function () { touch.boost = false; });
      hold(D.tScan, function () { touch.scan = true; }, function () { touch.scan = false; });
      hold(D.tProd, function () { doProd(); }, function () {});
      hold(D.tUse, function () { interact(); }, function () {});
      hold(D.tKnife, function () { doKnife(); }, function () {});
    }
  }
  function stickMove(e) {
    var dx = e.clientX - stick.baseX, dy = e.clientY - stick.baseY, len = Math.hypot(dx, dy), max = 46;
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    stick.x = dx / max; stick.y = dy / max;
    D.stickKnob.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)";
  }
  function look(dx, dy) {
    var s = 0.0023;
    player.yaw -= dx * s;
    player.pitch = clamp(player.pitch - dy * s, -1.25, 1.25);
  }
  function toggleLamp() {
    player.lampOn = !player.lampOn; sfx("click", 0.5, player.lampOn ? 1.25 : 0.85);
    toast(player.lampOn ? "Headlamp on" : "Headlamp off");
  }
  function addTrauma(a) { player.trauma = clamp(player.trauma + a, 0, 1); }
  function shakeVec(t, k) { return Math.sin(t * 43.7 + k) * 0.6 + Math.sin(t * 31.3 + k * 2.1) * 0.4; }

  /* ---------------------------------------------------------------- player */
  function hurtPlayer(dmg, fromX, fromZ, species) {
    var p = player;
    if (state.mode !== "playing" || state.overlay || p.dead || p.iframe > 0) return;
    if (PRED_SPECIES[species] && state.scans[species]) dmg *= 0.75;
    dmg = Math.max(1, Math.round(dmg));
    p.hp -= dmg; p.lastHurt = time; p.iframe = 0.45; p.hurtT = 0.5; addTrauma(0.85); p.kickPitch += (Math.random() - 0.5) * 0.08;
    var dx = p.x - fromX, dz = p.z - fromZ, len = Math.hypot(dx, dz) || 1;
    p.vx += dx / len * 5; p.vz += dz / len * 5;
    sfx("bite", 0.85, species === "brinejaw" ? 0.78 : species === "gulp_eel" ? 1.15 : 1);
    sfx("hurt", 0.55, 1);
    bubbles(p.x, p.y, p.z, 5, { jit: 0.6 });
    if (p.hp <= 0) { p.hp = 0; die("predator"); }
  }
  function die(cause) {
    var p = player;
    if (p.dead || state.mode !== "playing") return;
    p.dead = true; state.deathCause = cause || "predator";
    finishRun(false, state.deathCause);
  }
  function damageO2(dt) {
    var p = player;
    p.hp -= 16 * dt; p.hurtT = Math.max(p.hurtT, 0.3); p.trauma = Math.max(p.trauma, 0.25);
    if (Math.random() < dt * 9) bubbles(p.x + rand(-0.4, 0.4), p.y + 0.3, p.z + rand(-0.4, 0.4), 1, { size: 0.12, life: 0.9 });
    if (p.hp <= 0) { p.hp = 0; die("drowned"); }
  }
  function updatePlayer(dt) {
    var p = player;
    p.iframe = Math.max(0, p.iframe - dt); p.attackCd = Math.max(0, p.attackCd - dt); p.attackT = Math.max(0, p.attackT - dt);
    p.prodCd = Math.max(0, p.prodCd - dt); p.hurtT = Math.max(0, p.hurtT - dt); p.trauma = Math.max(0, p.trauma - dt * 1.7);
    p.kickPitch = damp(p.kickPitch, 0, 9, dt); p.kickYaw = damp(p.kickYaw, 0, 9, dt); p.fovKick = damp(p.fovKick, 0, 6, dt);
    if (state.overlay) { p.vx = damp(p.vx, 0, 6, dt); p.vy = damp(p.vy, 0, 6, dt); p.vz = damp(p.vz, 0, 6, dt); updateTools(dt); updateCamera(dt); return; }
    var f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y;
    var s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x;
    var u = (keys.Space || touch.up ? 1 : 0) - (keys.KeyC || keys.ControlLeft || keys.ControlRight || touch.down ? 1 : 0);
    if (IS_TOUCH) { f = -stick.y; s = stick.x; }
    var mlen = Math.hypot(f, s); if (mlen > 1) { f /= mlen; s /= mlen; }
    var sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    var wx = (-sy * f + cy * s), wz = (-cy * f - sy * s);
    var moving = Math.abs(f) + Math.abs(s) + Math.abs(u) > 0.12;
    var wantBoost = (keys.ShiftLeft || keys.ShiftRight || touch.boost) && p.stamina > 0.5 && moving;
    var gearSpeed = (state.upgrades.fins ? 1.28 : 1) * (state.upgrades.seaglide ? 1.16 : 1);
    var boostMul = wantBoost ? (state.upgrades.seaglide ? 1.62 : 1.38) : 1;
    var sp = 6.6 * gearSpeed * boostMul;
    p.boostT = damp(p.boostT, wantBoost ? 1 : 0, 8, dt);
    if (wantBoost) p.stamina = Math.max(0, p.stamina - (state.upgrades.seaglide ? 18 : 22) * dt);
    else p.stamina = Math.min(100, p.stamina + 14 * dt);
    var tx = wx * sp, ty = u * sp * 0.9, tz = wz * sp;
    var acc = 1 - Math.exp(-(moving ? 7.5 : 5.5) * dt);
    p.vx += (tx - p.vx) * acc; p.vy += (ty - p.vy) * acc; p.vz += (tz - p.vz) * acc;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    // world bounds
    var r = Math.hypot(p.x, p.z);
    if (r > 187) { p.x *= 187 / r; p.z *= 187 / r; }
    // colliders
    var cols = world.colliders;
    for (var i = 0; i < cols.length; i++) {
      var co = cols[i];
      if (p.y > co.y + 7.5) continue;
      var dx = p.x - co.x, dz = p.z - co.z, d = Math.hypot(dx, dz), minD = co.r + 0.7;
      if (d < minD && d > 0.0001) { p.x = co.x + dx / d * minD; p.z = co.z + dz / d * minD; }
    }
    var fy = WD.floorY(p.x, p.z) + 1.4;
    if (p.y < fy) { p.y = fy; if (p.vy < 0) p.vy = 0; }
    if (p.y > -0.62) { p.y = -0.62; if (p.vy > 0) p.vy = 0; }
    // zone discovery
    var z = WD.biomeAt(p.x, p.z);
    if (z !== state.zone) {
      state.zone = z; state.visited[z] = true;
      var zd = ST.zones[z] || ST.zones.shelf;
      banner("NOW ENTERING", zd.name, zd.tag || "", z === "rift" ? "red" : "");
      radio(zd.line);
    }
    // oxygen
    p.inAir = false; p.airLabel = "";
    var depth = -p.y;
    if (p.y > -2.2) { p.inAir = true; p.airLabel = "SURFACE"; }
    else {
      for (var a = 0; a < world.airZones.length; a++) {
        var az = world.airZones[a];
        if (dist3(p.x, p.y, p.z, az.x, az.y, az.z) < az.r) { p.inAir = true; p.airLabel = az.label; break; }
      }
    }
    if (p.inAir) {
      if (p.o2 < p.maxO2) {
        p.o2 = Math.min(p.maxO2, p.o2 + 28 * dt);
        if (Math.random() < dt * 3) bubbles(p.x + rand(-0.5, 0.5), p.y + 0.5, p.z + rand(-0.5, 0.5), 1, { size: 0.1, alpha: 0.45 });
      }
      state.lowO2Warned = false;
    } else {
      p.o2 -= dt;
      if (p.o2 <= 0) { p.o2 = 0; damageO2(dt); }
    }
    // warnings
    var thresh = Math.min(12, p.maxO2 * 0.2);
    if (!p.inAir && p.o2 < thresh && p.o2 > 0) {
      if (!state.lowO2Warned) { state.lowO2Warned = true; radio(ST.sextant.lowO2, true); }
      state.o2WarnSnd = (state.o2WarnSnd || 0) - dt;
      if (state.o2WarnSnd <= 0) { state.o2WarnSnd = p.o2 < 5 ? 0.7 : 1.25; sfx("o2warn", 0.42); }
    } else if (p.inAir || p.o2 > thresh + 4) { state.lowO2Warned = false; state.o2WarnSnd = 0; }
    // death by drowning while already below 0 handled
    if (p.hp <= 0 && !p.dead) { die("drowned"); return; }
    // slow health regen
    if (time - p.lastHurt > 9 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 1.6 * dt);
    // motion fx
    p.moving = damp(p.moving, moving ? 1 : 0, 6, dt);
    p.bob += dt * (1.5 + p.moving * 2.6 + p.boostT * 2.2);
    if (wantBoost && Math.random() < dt * (state.upgrades.seaglide ? 22 : 10)) {
      bubbles(p.x - wx * 0.6, p.y - 0.45, p.z - wz * 0.6, 1, { size: state.upgrades.seaglide ? 0.14 : 0.11, life: 0.8, alpha: 0.55, jit: 0.3 });
    }
    // survival toasts on first actions
    state.autoSaveT -= dt; if (state.autoSaveT <= 0) { state.autoSaveT = 8; saveRun(); }
    updateTools(dt); updateCamera(dt);
  }
  function updateCamera(dt) {
    var p = player;
    var sprint = p.boostT;
    var targetFov = 72 + sprint * (state.upgrades.seaglide ? 9 : 6) + p.fovKick;
    camera.fov = damp(camera.fov, targetFov, 7, dt); camera.updateProjectionMatrix();
    if (state.mode === "title" || state.mode === "ending") return;
    var amp = p.moving * (0.028 + 0.02 * p.boostT);
    var tr = p.trauma * p.trauma;
    camera.position.set(p.x, p.y + Math.sin(p.bob * 2) * amp - 0.02, p.z);
    camera.rotation.x = p.pitch + p.kickPitch + shakeVec(time * 1.0, 1.3) * tr * 0.075;
    camera.rotation.y = p.yaw + p.kickYaw + shakeVec(time * 1.0, 4.7) * tr * 0.06;
    camera.rotation.z = Math.sin(p.bob) * amp * 0.22 + shakeVec(time * 1.0, 8.1) * tr * 0.06;
  }
  function hideTools() {
    if (viewGroup) { viewGroup.visible = false; spotLight.visible = false; }
    if (scanBeam) scanBeam.visible = false;
    if (scanHitSprite) scanHitSprite.visible = false;
  }
  function updateTools(dt) {
    if (!viewGroup) return;
    var p = player, show = state.mode === "playing" && !state.overlay && !p.dead;
    viewGroup.visible = show;
    spotLight.visible = show && p.lampOn;
    if (!show) { scanBeam.visible = false; scanHitSprite.visible = false; return; }
    var busy = p.scanning;
    if (busy) p.toolMode = "scan";
    var wantScan = p.toolMode === "scan";
    p.toolRaise = damp(p.toolRaise, wantScan ? 1 : 0, 10, dt);
    knifeTool.visible = p.toolRaise < 0.72;
    scannerTool.visible = p.toolRaise > 0.28;
    knifeArm.visible = knifeTool.visible; scanArm.visible = scannerTool.visible;
    var mv = p.moving, bobX = Math.sin(p.bob) * 0.012 * (0.4 + mv), bobY = Math.abs(Math.cos(p.bob)) * 0.014 * (0.4 + mv);
    var atk = p.attackT > 0 ? Math.sin(clamp(1 - p.attackT / 0.28, 0, 1) * Math.PI) : 0;
    // knife rest pose and slash
    var kr = p.toolRaise;
    knifeTool.position.set(lerp(0.3, 0.16, atk) + bobX, lerp(-0.32, -0.16, atk) - bobY + kr * 0.3, lerp(-0.5, -0.32, atk));
    knifeTool.rotation.set(lerp(0.1, -0.55, atk), lerp(-0.15, 0.55, atk), lerp(-0.1, 0.55, atk));
    knifeTool.scale.setScalar(1);
    knifeArm.position.set(bobX * 0.6 + lerp(0, 0.06, atk), -bobY * 0.6 + lerp(0, 0.05, atk) + kr * 0.22, 0);
    // scanner pose
    var sc = p.toolRaise, sWob = Math.sin(time * 2.2) * 0.006;
    scannerTool.position.set(lerp(0.34, 0.23, sc) + bobX + sWob, lerp(-0.36, -0.24, sc) - bobY * 0.7 + Math.sin(time * 1.7) * 0.008 * sc, lerp(-0.46, -0.46, sc));
    scannerTool.rotation.set(lerp(0.28, 0.05, sc), lerp(-0.38, -0.06, sc), lerp(0.18, 0.02, sc));
    scannerTool.scale.setScalar(0.82);
    scanArm.position.set(bobX * 0.6 + sc * 0.02, -bobY * 0.7 + sc * 0.05, 0);
    if (scannerGlow) {
      var on = busy || touch.scan || scanHeldMouse || scanKey;
      scannerGlow.material.opacity = damp(scannerGlow.material.opacity, on ? 0.85 : 0.35, 10, dt);
      scannerGlow.scale.setScalar((on ? 0.36 : 0.2) + Math.sin(time * 8) * 0.03);
    }
  }
  /* ---------------------------------------------------------------- scanning */
  var uidCounter = 0;
  function getScanInfo() {
    var targets = getScanTargets();
    camera.getWorldDirection(tmpV);
    var ax = tmpV.x, ay = tmpV.y, az = tmpV.z;
    var best = null, bestDot = 0.93, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      var dx = t.x - cx, dy = t.y - cy, dz = t.z - cz;
      var d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
      if (d > 38) continue;
      var dot = (dx * ax + dy * ay + dz * az) / d;
      if (dot > bestDot) {
        bestDot = dot;
        if (t.uid == null) t.uid = ++uidCounter;
        best = { target: t, species: t.species, dist: d, dot: dot, key: t.species + "#" + t.uid };
      }
    }
    return best;
  }
  function completeScan(sp, target) {
    if (state.scans[sp]) return;
    state.scans[sp] = true; state.scanProgress = 0; state.scanSoundT = 0;
    var c = ST.creatures[sp], known = scanCount();
    sfx("scandone", 0.8);
    if (target) {
      spark(target.x, target.y, target.z, 0x9ff2ff, 16, false);
      popText(target.x, target.y + 1.3, target.z, "LOGGED", "info", { life: 1.0, rise: 1.2 });
    }
    toast("Dossier logged: " + c.name + " (" + known + " / 6)", "gold");
    radio(ST.sextant.scannedNew, true);
    if (PRED_SPECIES[sp]) { toast(c.name + " bites now deal 25% less damage", "gold"); radio(ST.sextant.scannedPred); }
    if (D.dossierPop) {
      txt(D.dpIcon, SPECIES_ICON[sp] || "✦"); txt(D.dpName, c.name);
      txt(D.dpRole, c.role + " · " + c.danger); txt(D.dpNote, c.note);
      D.dossierPop.classList.remove("hidden", "show"); void D.dossierPop.offsetWidth; D.dossierPop.classList.add("show");
      clearTimeout(state.dossierTimer);
      state.dossierTimer = setTimeout(function () { D.dossierPop.classList.add("hidden"); }, 3800);
    }
    saveRun();
  }
  function updateScan(dt) {
    var p = player;
    var held = (scanHeldMouse || scanKey || touch.scan) && state.mode === "playing" && !state.overlay && !p.dead;
    var info = held ? getScanInfo() : null;
    var arc = D.scanArc;
    if (!held || !info) {
      p.scanning = false; p.scanProgress = Math.max(0, p.scanProgress - dt * 3.5);
      if (held) p.toolMode = "scan";
      cls(D.crosshair, "scanning", false); cls(D.scanLabel, "on", false); cls(D.scanLabel, "done", false);
      scanBeam.visible = false; scanHitSprite.visible = false;
      return;
    }
    var sp = info.species, known = !!state.scans[sp], name = ST.creatures[sp].name;
    p.toolMode = "scan"; state.scanCandidate = info;
    cls(D.crosshair, "scanning", !known); cls(D.scanLabel, "on", true); cls(D.scanLabel, "done", known);
    var labelHtml = known ? "<b>" + name + "</b> · dossier logged" : "Scanning <b>" + name + "</b> · " + Math.round(clamp(p.scanProgress, 0, 1) * 100) + "%";
    if (D.scanLabel.__h !== labelHtml) { D.scanLabel.__h = labelHtml; D.scanLabel.innerHTML = labelHtml; }
    if (known) {
      p.scanning = false; p.scanProgress = 0;
    } else {
      p.scanning = true;
      if (state.scanId !== info.key) { state.scanId = info.key; p.scanProgress = 0; }
      p.scanProgress += dt / 1.45;
      state.scanSoundT -= dt;
      if (state.scanSoundT <= 0) { state.scanSoundT = 0.16; sfx("scantick", 0.32, 1 + p.scanProgress * 0.45); }
      if (Math.random() < dt * 16) spark(info.target.x + rand(-0.6, 0.6), info.target.y + rand(-0.6, 0.6), info.target.z + rand(-0.6, 0.6), 0x9ff2ff, 1, true);
      if (p.scanProgress >= 1) { p.scanProgress = 0; state.scanId = ""; completeScan(sp, info.target); }
    }
    if (arc) arc.style.strokeDashoffset = (119.38 * (1 - clamp(p.scanProgress, 0, 1))).toFixed(1);
    // beam from tool to target
    camera.getWorldDirection(tmpV);
    var bx = tmpV.x, by = tmpV.y, bz = tmpV.z, tx = info.target.x, ty = info.target.y, tz = info.target.z;
    var bp = scanBeam.geometry.attributes.position.array;
    bp[0] = camera.position.x + bx * 0.75 + by * 0.18; bp[1] = camera.position.y + by * 0.75 - 0.2; bp[2] = camera.position.z + bz * 0.75;
    bp[3] = tx; bp[4] = ty; bp[5] = tz;
    scanBeam.geometry.attributes.position.needsUpdate = true;
    scanBeam.visible = true; scanBeamMat.opacity = 0.34 + 0.26 * Math.sin(time * 15);
    scanHitSprite.visible = true; scanHitSprite.position.set(tx, ty, tz);
    scanHitSprite.scale.setScalar((known ? 0.7 : 1.1) + Math.sin(time * 11) * 0.22);
  }

  /* ---------------------------------------------------------------- interaction, gather, craft */
  function siteDist2(s) { return Math.hypot(player.x - s.x, player.z - s.z); }
  function findInteract() {
    if (state.mode !== "playing" || state.overlay || player.dead) return null;
    camera.getWorldDirection(tmpV);
    var ax = tmpV.x, ay = tmpV.y, az = tmpV.z, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    var best = null, bestScore = 0;
    function aim(tx, ty, tz) {
      var dx = tx - cx, dy = ty - cy, dz = tz - cz, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
      return { d: d, dot: (dx * ax + dy * ay + dz * az) / d };
    }
    function consider(type, label, tx, ty, tz, range, minDot, locked, ref) {
      var a = aim(tx, ty, tz); if (a.d > range) return;
      var need = a.d < 3.4 ? Math.min(minDot, 0.12) : minDot;
      if (a.dot < need) return;
      var score = a.dot * 1.5 - a.d * 0.12;
      if (score > bestScore) { bestScore = score; best = { type: type, label: label, locked: locked, node: ref, core: ref, dist: a.d }; }
    }
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i]; if (n.taken) continue;
      consider("node", "Collect " + n.label + " (+2 max)", n.x, n.baseY + 0.8, n.z, 6.4, 0.62, false, n);
    }
    for (var w = 0; w < world.cores.length; w++) {
      var co = world.cores[w]; if (state.coreTaken[co.i] || co.taken) continue;
      consider("core", "Take Drive Core · " + co.short, co.x, co.y, co.z, 7.2, 0.5, false, co);
    }
    if (world.fab) consider("fab", "Use Fabricator", world.fab.x, world.fab.y, world.fab.z, 6.0, 0.45, false, world.fab);
    if (world.beacon) {
      var ready = state.cores >= 3;
      consider("beacon", ready ? "Light the Rescue Beacon" : "Forge Pedestal · " + state.cores + " / 3 cores fitted", world.beacon.x, world.beacon.y, world.beacon.z, 6.6, 0.38, !ready, world.beacon);
    }
    return best;
  }
  function updateInteract(dt) {
    var near = findInteract();
    state.near = near;
    if (near) {
      txt(D.promptTxt, near.label); cls(D.prompt, "hidden", false); cls(D.prompt, "locked", near.locked);
    } else { cls(D.prompt, "hidden", true); }
    // core proximity radio cue
    if (!player.inAir) {
      for (var w = 0; w < world.cores.length; w++) {
        var co = world.cores[w]; if (state.coreTaken[co.i]) continue;
        if (dist3(player.x, player.y, player.z, co.x, co.y, co.z) < 20 && state.lastNearCore !== w) {
          state.lastNearCore = w; radio(ST.sextant.coreNear); break;
        }
      }
    }
  }
  function interact() {
    if (state.mode !== "playing" || state.overlay || player.dead) return;
    var near = state.near || findInteract();
    if (!near) return;
    if (near.type === "node") collectNode(near.node);
    else if (near.type === "fab") openFab();
    else if (near.type === "core") takeCore(near.core);
    else if (near.type === "beacon") {
      if (near.locked) { sfx("deny", 0.55); toast("The pedestal needs all three drive cores."); radio(ST.sextant.beaconNeed); }
      else startWinSequence();
    }
  }
  function collectNode(node) {
    if (!node || node.taken) return;
    node.taken = true; node.group.visible = false;
    var res = node.res, amt = node.amount;
    state.resources[res] = (state.resources[res] || 0) + amt;
    bumpChip(D.resScrap ? ({ scrap: D.resScrap, quartz: D.resQuartz, kelp: D.resKelp })[res] : null);
    var cols = { scrap: 0xffc27a, quartz: 0x8fefff, kelp: 0xb8ef7c };
    var pitches = { scrap: 0.9, quartz: 1.12, kelp: 1.0 };
    spark(node.x, node.baseY + 0.6, node.z, cols[res], 12, false);
    popText(node.x, node.baseY + 1.3, node.z, "+" + amt + " " + RES_LABEL[res], "loot", { life: 0.95, rise: 1.2 });
    sfx("collect", 0.7, pitches[res]);
    toast("+" + amt + " " + RES_LABEL[res]);
    if (!state.flagFirstRes) { state.flagFirstRes = true; radio(ST.sextant.firstResource); }
    state.near = null; saveRun();
  }
  function takeCore(core) {
    if (!core || state.coreTaken[core.i] || core.taken) return;
    state.coreTaken[core.i] = true; state.cores = state.coreTaken.filter(Boolean).length;
    core.taken = true; world.coreTaken(core.i); world.setBeacon(state.cores);
    var col = core.color || 0x8ff3ff;
    fx.pA.burst(core.x, core.y, core.z, 30, { color: col, color2: 0xffffff, size: 0.8, speed: 12, life: 0.7, gravity: 0, up: 0.25, drag: 2.0 });
    bubbles(core.x, core.y, core.z, 12, { jit: 1.0, life: 1.4 });
    sfx("pickup", 0.85); sfx("beacon", 0.35, 1.25);
    addTrauma(0.32); popText(core.x, core.y + 1.5, core.z, "CORE RECOVERED", "crit", { life: 1.2, rise: 1.4 });
    banner("DRIVE CORE RECOVERED", core.short + " CORE", "Fitted " + state.cores + " / 3", "gold");
    radio(ST.sextant.coreTaken[clamp(state.cores - 1, 0, 2)], true);
    if (state.cores >= 3) { state.beaconNeedT = 5.5; }
    state.near = null; saveRun();
  }
  function canCraft(g) { for (var k in g.cost) if ((state.resources[k] || 0) < g.cost[k]) return false; return true; }
  function craft(id) {
    var g = null; for (var i = 0; i < GEAR.length; i++) if (GEAR[i].id === id) g = GEAR[i];
    if (!g || state.upgrades[id]) return;
    if (!canCraft(g)) { sfx("deny", 0.55); toast("Not enough materials for " + g.name); return; }
    for (var k in g.cost) state.resources[k] -= g.cost[k];
    state.upgrades[id] = true;
    if (id === "tank") { player.maxO2 = 105; player.o2 = Math.min(player.maxO2, player.o2 + 45); }
    sfx("craft", 0.9); sfx("build", 0.6);
    toast("Built: " + g.name, "gold");
    bumpChip(D.gearTank);
    if (!state.flagFirstCraft) { state.flagFirstCraft = true; radio(ST.sextant.firstCraft); }
    else toast(g.name + " ready", "gold");
    renderFab(); saveRun();
  }
  function renderFab() {
    if (!D.fabGrid) return;
    txt(D.fabScrap, String(state.resources.scrap)); txt(D.fabQuartz, String(state.resources.quartz)); txt(D.fabKelp, String(state.resources.kelp));
    var html = "";
    for (var i = 0; i < GEAR.length; i++) {
      var g = GEAR[i], built = !!state.upgrades[g.id], can = canCraft(g);
      var costs = "";
      for (var k in g.cost) costs += "<span class=\"" + ((state.resources[k] || 0) < g.cost[k] ? "lack" : "") + "\"><i class=\"" + k + "\">" + RES_ICON[k] + "</i>" + g.cost[k] + " " + RES_LABEL[k] + "</span>";
      html += "<div class=\"gcard" + (built ? " done" : "") + "\"><div class=\"gicon\">" + ICONS[g.id] + "</div><div class=\"gbody\">" +
        "<div class=\"gname\">" + g.name + "<span class=\"gstat" + (built ? " built" : "") + "\">" + (built ? "BUILT" : g.stat) + "</span></div>" +
        "<p class=\"gdesc\">" + g.desc + "</p><div class=\"gfoot\"><div class=\"gcost\">" + costs + "</div>" +
        "<button class=\"gbtn" + (built ? " built" : "") + "\" type=\"button\" data-craft=\"" + g.id + "\"" + (built || !can ? " disabled" : "") + ">" + (built ? "Equipped" : "Build") + "</button></div></div></div>";
    }
    D.fabGrid.innerHTML = html;
  }
  function openFab() {
    if (state.mode !== "playing" || state.overlay) return;
    state.overlay = "fab"; clearInputs(); exitLock(); renderFab();
    D.fab.classList.remove("hidden"); updatePerfBadge(); sfx("click", 0.5);
  }
  /* ---------------------------------------------------------------- note blocks tab */
  var nbPlay = { playing: false, timer: 0, step: 0, nextT: 0, endT: 0 };
  function playNbNote(inst, pitch, vol) {
    if (!audio) return;
    if (!audio.ok) audio.unlock();
    if (audio.ok && audio.noteBlock) audio.noteBlock(inst || state.nbInst, pitch, vol == null ? 0.95 : vol);
  }
  function flashNbPad(pitch) {
    if (!D.logBody || state.overlay !== "log" || state.logTab !== "notes") return;
    var el = D.logBody.querySelector('.nbPad[data-nb-pitch="' + pitch + '"]');
    if (!el) return;
    el.classList.remove("hit");
    void el.offsetWidth;
    el.classList.add("hit");
    clearTimeout(el.__hitT);
    el.__hitT = setTimeout(function () { el.classList.remove("hit"); }, 180);
  }
  function stopNbTune(keepVoices) {
    if (nbPlay.timer) { clearInterval(nbPlay.timer); nbPlay.timer = 0; }
    nbPlay.playing = false;
    if (!keepVoices && audio && audio.stopNoteBlocks) audio.stopNoteBlocks();
    var pb = $("nbPlay"), sb = $("nbStop");
    if (pb) pb.disabled = false;
    if (sb) sb.disabled = true;
    if (D.logBody) {
      var hs = D.logBody.querySelectorAll(".nbPad.hit");
      for (var i = 0; i < hs.length; i++) hs[i].classList.remove("hit");
    }
  }
  function startNbTune() {
    if (!audio) return;
    if (!audio.ok) audio.unlock();
    if (!audio.ok || !audio.ctx) { sfx("deny", 0.5); return; }
    stopNbTune();
    var ctx = audio.ctx, stepDur = 0.125;
    nbPlay.playing = true; nbPlay.step = 0;
    nbPlay.nextT = ctx.currentTime + 0.14;
    nbPlay.endT = nbPlay.nextT + NB_TUNE_STEPS * stepDur;
    var pb = $("nbPlay"), sb = $("nbStop");
    if (pb) pb.disabled = true;
    if (sb) sb.disabled = false;
    nbPlay.timer = setInterval(function () {
      if (!nbPlay.playing) return;
      var now = ctx.currentTime;
      if (nbPlay.nextT < now - 0.3) nbPlay.nextT = now + 0.05;
      while (nbPlay.step < NB_TUNE_STEPS && nbPlay.nextT < now + 0.22) {
        var st = nbPlay.step, when = nbPlay.nextT - now, delay = Math.max(0, when * 1000);
        for (var i = 0; i < NB_TUNE.length; i++) {
          var ev = NB_TUNE[i];
          if (ev[0] !== st) continue;
          audio.noteBlock(ev[1], ev[2], ev[3], when);
          (function (pitch, ms) {
            setTimeout(function () { if (nbPlay.playing) flashNbPad(pitch); }, ms);
          })(ev[2], delay);
        }
        nbPlay.nextT += stepDur; nbPlay.step++;
      }
      if (nbPlay.step >= NB_TUNE_STEPS && now > nbPlay.endT + 0.55) stopNbTune(true);
    }, 25);
  }
  function renderLog() {
    if (!D.logBody) return;
    if (state.logTab !== "notes" && nbPlay.playing) stopNbTune();
    cls(D.logTabObj, "on", state.logTab === "obj"); cls(D.logTabDossier, "on", state.logTab === "dossier"); cls(D.logTabNotes, "on", state.logTab === "notes");
    var html = "";
    if (state.logTab === "obj") {
      var sc = scanCount(), built = 0; for (var k in state.upgrades) if (state.upgrades[k]) built++;
      var res = [];
      if (state.resources.scrap) res.push(state.resources.scrap + " scrap");
      if (state.resources.quartz) res.push(state.resources.quartz + " quartz");
      if (state.resources.kelp) res.push(state.resources.kelp + " kelp");
      var items = [
        { done: state.cores >= 3, t: "Recover three drive cores", d: "Kelp Cradle (west), Coral Reach (east) and the Abyssal Rift (north). Cores fitted: " + state.cores + " / 3." },
        { done: state.cores >= 3, t: "Light the rescue beacon", d: "Carry the cores to the forge pedestal beside your drop pod and press E. The pedestal shows one gem for each core fitted." },
        { done: built >= 4, t: "Build gear at the fabricator", d: "Built " + built + " / 4. The fabricator sits beside the pod. Each item makes the next wreck easier." },
        { done: sc >= 6, t: "Complete the creature dossiers", d: "Species logged: " + sc + " / 6. Scanned predators deal 25% less bite damage." }
      ];
      html = "<ul class=\"objList\">";
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        html += "<li class=\"" + (it.done ? "done" : "") + "\"><span class=\"obIcon\">" + (it.done ? "✓" : (i + 1)) + "</span><div><b>" + it.t + "</b>" + it.d + "</div></li>";
      }
      html += "</ul><p class=\"logFoot\">Dive time " + fmtTime(state.runTime) + " · Zone: " + (ST.zones[state.zone] ? ST.zones[state.zone].name : "Sunlit Shelf") + (res.length ? " · Carrying: " + res.join(", ") : " · Cargo empty") + "</p>";
    } else if (state.logTab === "notes") {
      var sel = NB_INSTS[0];
      for (var a = 0; a < NB_INSTS.length; a++) if (NB_INSTS[a].id === state.nbInst) sel = NB_INSTS[a];
      html = '<div class="nbWrap"><div class="nbTop"><p class="nbHint">Pick a sound, then tap a pad. Pitch runs from F#3 to F#5. <b id="nbNow">' + sel.name + '</b></p>' +
        '<div class="nbBtns"><button id="nbPlay" class="nbBtn" type="button">▶ Play a tune</button><button id="nbStop" class="nbBtn ghost" type="button" disabled>■ Stop</button></div></div>' +
        '<div class="nbInst" role="group" aria-label="Note block sound">';
      for (a = 0; a < NB_INSTS.length; a++) {
        var on = NB_INSTS[a].id === sel.id;
        html += '<button type="button" class="nbInstBtn' + (on ? ' on' : '') + '" data-nb-inst="' + NB_INSTS[a].id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + NB_INSTS[a].name + '</button>';
      }
      html += '</div><div class="nbKeys" role="group" aria-label="Note pads">';
      for (var n = 0; n < NB_NOTES.length; n++) {
        html += '<button type="button" class="nbPad" data-nb-pitch="' + n + '" style="--h:' + (195 - n * 6.4).toFixed(0) + '" aria-label="Play ' + NB_NOTES[n] + '"><span>' + NB_NOTES[n] + '</span><small>' + n + '</small></button>';
      }
      html += '</div><p class="logFoot">16 note block sounds · 25 pitches · Made live in your browser, no audio files.</p></div>';
    } else {
      html = "<div class=\"dossierGrid\">";
      for (var s = 0; s < SPECIES.length; s++) {
        var sp = SPECIES[s], c = ST.creatures[sp], known = !!state.scans[sp], pred = !!PRED_SPECIES[sp];
        html += "<div class=\"dcard" + (known ? " known" : "") + (pred ? " pred" : "") + "\"><div class=\"dbadge\">" + (known ? SPECIES_ICON[sp] : "?") + "</div><div class=\"dbody\">" +
          "<h4>" + (known ? c.name : "Unlogged species") + "<span class=\"dtag\">" + (known ? (pred ? "PREDATOR · " + c.danger : "DOCILE") : "NO DATA") + "</span></h4>" +
          "<p>" + (known ? c.desc : (pred ? "A predator lives in this zone. Hold Right click (or K) on it to complete the dossier." : "A gentle species lives in this zone. Hold Right click (or K) on it to complete the dossier.")) + "</p>" +
          "<small>" + (known ? c.note : "Not scanned yet") + "</small></div></div>";
      }
      html += "</div><p class=\"logFoot\">Scanned " + scanCount() + " / 6 · A complete predator dossier lowers its bite damage by 25%.</p>";
    }
    D.logBody.innerHTML = html;
  }
  function openLog(tab) {
    if (state.mode !== "playing" || (state.overlay && state.overlay !== "log")) return;
    if (state.overlay === "log" && (!tab || tab === state.logTab)) { closeOverlay(); return; }
    state.overlay = "log"; state.logTab = tab || "obj"; clearInputs(); exitLock(); renderLog();
    D.log.classList.remove("hidden"); updatePerfBadge(); sfx("click", 0.5);
  }
  function toggleLog() {
    if (state.overlay === "log") closeOverlay();
    else if (state.mode === "playing" && !state.overlay) openLog("obj");
  }
  function closeOverlay() {
    if (!state.overlay) return;
    stopNbTune();
    state.overlay = null; D.fab.classList.add("hidden"); D.log.classList.add("hidden");
    updatePerfBadge(); sfx("click", 0.45);
    if (state.mode === "playing" && !IS_TOUCH && !state.lockFailed) lockPointer();
  }
  function doKnife() {
    var p = player;
    if (state.mode !== "playing" || state.overlay || p.dead || p.attackCd > 0) return;
    p.attackCd = KNIFE_COOL; p.attackT = 0.28; p.toolMode = "knife";
    sfx("slash", 0.45, 0.94 + Math.random() * 0.14);
    camera.getWorldDirection(tmpV);
    var ex = camera.position.x, ey = camera.position.y, ez = camera.position.z;
    var hit = null, hitD = 1e9;
    for (var i = 0; i < creatures.length; i++) {
      var c = creatures[i]; if (c.dead) continue;
      var dx = c.x - ex, dy = c.y - ey, dz = c.z - ez, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
      if (d > 3.8 + c.def.r) continue;
      var dot = (dx * tmpV.x + dy * tmpV.y + dz * tmpV.z) / d;
      if (dot < 0.32) continue;
      if (d < hitD) { hitD = d; hit = c; }
    }
    if (hit) {
      var bonus = hit.stunT > 0 ? 1.5 : 1;
      damageCreature(hit, KNIFE_DMG * bonus, {});
      addTrauma(0.18); p.fovKick = 2.2;
      fx.pN.burst(hit.x, hit.y, hit.z, 6, { color: 0xa8e8ff, color2: 0xffffff, size: 0.2, speed: 3.5, life: 0.8, gravity: -2.5, up: 1.4, drag: 1.3, alpha: 0.6 });
      state.combatT = time;
    }
  }
  function doProd() {
    var p = player;
    if (state.mode !== "playing" || state.overlay || p.dead) return;
    if (!state.upgrades.prod) { sfx("deny", 0.5); toast("Stun Prod not built. Use the fabricator at the pod."); bumpChip(D.chipProd); return; }
    if (p.prodCd > 0) return;
    p.prodCd = PROD_COOL; p.toolMode = "knife";
    sfx("zap", 0.8); addTrauma(0.28); p.fovKick = 5;
    fx.pA.burst(p.x, p.y, p.z, 26, { color: 0x9fe8ff, color2: 0xffffff, size: 0.5, speed: 15, life: 0.35, gravity: 0, up: 0.1, drag: 3.2 });
    var hits = 0;
    for (var i = 0; i < creatures.length; i++) {
      var c = creatures[i]; if (c.dead) continue;
      var d = dist3(p.x, p.y, p.z, c.x, c.y, c.z);
      if (d <= 15) {
        fx.bolts.zap(p.x, p.y, p.z, c.x, c.y, c.z, 0x9fe8ff, 0.3);
        damageCreature(c, 22, { stun: 4.2 }); hits++;
      }
    }
    if (hits > 0) { toast(hits === 1 ? "Predator stunned" : hits + " predators stunned", "gold"); state.combatT = time; }
    else toast("Stun burst · no target in range");
  }
  /* ---------------------------------------------------------------- HUD: compass, waypoint, bars */
  var compassTicks = [], compassPins = [];
  function initHudDom() {
    var html = "", dirs = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
    compassTicks.length = 0;
    for (var i = 0; i < 24; i++) {
      var d = i * 15, label = dirs[d] || "", major = d % 90 === 0;
      var el = document.createElement("div");
      el.className = "ctick" + (major ? " major" : "");
      el.textContent = label || "·";
      el.style.display = "none";
      D.compassTrack.appendChild(el);
      compassTicks.push({ el: el, rad: d * Math.PI / 180, label: label });
    }
    compassPins.length = 0;
    function addPin(text, clsName, getPos, doneFn) {
      var el = document.createElement("span"); el.className = "cpin " + clsName; el.textContent = text; el.style.display = "none";
      D.compassPins.appendChild(el); compassPins.push({ el: el, getPos: getPos, doneFn: doneFn });
    }
    addPin("⌂", "pod", function () { return world.sites.pod || { x: 0, z: 0 }; }, null);
    for (var c = 0; c < world.cores.length; c++) {
      (function (core) {
        addPin("◆", "core", function () { return core; }, function () { return state.coreTaken[core.i] || core.taken; });
      })(world.cores[c]);
    }
  }
  function updateCompass() {
    var camB = -player.yaw, half = 1.12;
    for (var i = 0; i < compassTicks.length; i++) {
      var t = compassTicks[i], diff = angDiff(camB, t.rad);
      if (Math.abs(diff) > half * 1.04) { if (t.el.style.display !== "none") t.el.style.display = "none"; continue; }
      t.el.style.display = "flex";
      t.el.style.left = (50 + diff / half * 50).toFixed(2) + "%";
    }
    for (var p = 0; p < compassPins.length; p++) {
      var pin = compassPins[p], pos = pin.getPos();
      var dx = pos.x - player.x, dz = pos.z - player.z, b = Math.atan2(dx, -dz), df = angDiff(camB, b);
      if (Math.abs(df) > half * 0.98) { if (pin.el.style.display !== "none") pin.el.style.display = "none"; continue; }
      pin.el.style.display = "block";
      pin.el.style.left = (50 + df / half * 50).toFixed(2) + "%";
      var done = pin.doneFn ? pin.doneFn() : false;
      cls(pin.el, "done", done);
    }
  }
  function nearestCore() {
    var best = null, bd = 1e9;
    for (var i = 0; i < world.cores.length; i++) {
      var c = world.cores[i]; if (state.coreTaken[c.i] || c.taken) continue;
      var d = dist3(player.x, player.y, player.z, c.x, c.y, c.z);
      if (d < bd) { bd = d; best = c; }
    }
    return best ? { core: best, dist: bd } : null;
  }
  function updateWaypoint() {
    var show = state.mode === "playing" && !state.overlay && !player.dead;
    if (!show) { cls(D.waypoint, "hidden", true); return; }
    var nc = nearestCore(), tx, ty, tz, label, gold = false;
    if (nc) { tx = nc.core.x; ty = nc.core.y; tz = nc.core.z; label = String(nc.core.short || "WRECK").toUpperCase(); }
    else { var bcn = world.beacon; tx = bcn.x; ty = bcn.y + 1.5; tz = bcn.z; label = "FORGE PEDESTAL"; gold = true; }
    var dx = tx - player.x, dz = tz - player.z, dist = dist3(player.x, player.y, player.z, tx, ty, tz);
    var camB = -player.yaw, tb = Math.atan2(dx, -dz), diff = angDiff(camB, tb);
    var w = window.innerWidth, h = window.innerHeight, marginX = w < 700 ? 64 : 88, top = 88, bot = h - (IS_TOUCH ? 150 : 104);
    tmpV.set(tx, ty, tz).project(camera);
    var sx = (tmpV.x * 0.5 + 0.5) * w, sy = (-tmpV.y * 0.5 + 0.5) * h;
    var behind = tmpV.z > 1 || tmpV.z < -1;
    if (behind || !isFinite(sx) || !isFinite(sy)) { sx = w * 0.5 + (diff / 0.9) * w * 0.4; sy = h * 0.42; }
    // if the marker is far off the horizontal view, pin it to the edge on the correct side
    if (Math.abs(diff) > 1.1) { sx = diff > 0 ? w - marginX : marginX; sy = clamp(sy, top + 60, h * 0.5); }
    sx = clamp(sx, marginX, w - marginX); sy = clamp(sy, top, bot);
    D.waypoint.style.transform = "translate3d(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px,0) translate(-50%,-50%)";
    txt(D.wpTxt, label); txt(D.wpDist, Math.round(dist) + " m"); cls(D.waypoint, "gold", gold); cls(D.waypoint, "hidden", false);
  }
  function updateHUD(dt) {
    var p = player;
    txt(D.zoneTxt, ST.zones[state.zone] ? ST.zones[state.zone].name : "SUNLIT SHELF");
    txt(D.depthTxt, "DEPTH " + Math.max(0, Math.round(-p.y)) + " m");
    txt(D.coreCount, state.cores + " / 3");
    for (var pi = 0; pi < D.corePips.children.length; pi++) cls(D.corePips.children[pi], "on", pi < state.cores);
    cls(D.gearTank, "hidden", !state.upgrades.tank); cls(D.gearFins, "hidden", !state.upgrades.fins);
    cls(D.gearSeaglide, "hidden", !state.upgrades.seaglide); cls(D.gearProd, "hidden", !state.upgrades.prod);
    var nc = nearestCore(), ot;
    if (state.cores >= 3) ot = "All three cores are fitted. Light the forge pedestal beside the pod.";
    else if (nc) ot = "Find the next drive core. Nearest signal: " + String(nc.core.short || "wreck").toUpperCase() + " · " + Math.round(nc.dist) + " m.";
    else ot = "Recover the drive cores from the three wrecks.";
    txt(D.objTxt, ot);
    // resources
    txt(D.scrapTxt, String(state.resources.scrap)); txt(D.quartzTxt, String(state.resources.quartz)); txt(D.kelpTxt, String(state.resources.kelp));
    // oxygen
    var ratio = clamp(p.o2 / p.maxO2, 0, 1), o2s = Math.max(0, Math.ceil(p.o2));
    txt(D.o2Txt, o2s + "s");
    D.o2Fill.style.transform = "scaleX(" + ratio.toFixed(3) + ")";
    var crit = !p.inAir && p.o2 <= 12, low = !p.inAir && p.o2 < p.maxO2 * 0.32;
    cls(D.o2Wrap, "crit", crit); cls(D.o2Wrap, "low", low && !crit);
    txt(D.airState, p.inAir ? (p.airLabel || "AIR") : (crit ? "CRITICAL" : "DIVING"));
    cls(D.airState, "bad", crit); cls(D.airState, "warn", low && !crit && !p.inAir);
    cls(D.o2vig, "crit", !p.inAir && p.o2 < 5); cls(D.o2vig, "show", !p.inAir && p.o2 < Math.min(14, p.maxO2 * 0.22));
    // vitals
    var hpR = clamp(p.hp / p.maxHp, 0, 1);
    D.hpFill.style.transform = "scaleX(" + hpR.toFixed(3) + ")"; txt(D.hpTxt, String(Math.max(0, Math.round(p.hp))));
    cls(D.hpBar, "low", hpR < 0.3);
    D.stFill.style.transform = "scaleX(" + clamp(p.stamina / 100, 0, 1).toFixed(3) + ")"; txt(D.stTxt, String(Math.round(p.stamina)));
    cls(D.barStamina, "empty", p.stamina < 6);
    cls(D.chipBoost, "ready", p.stamina > 8);
    cls(D.chipProd, "off", !state.upgrades.prod); cls(D.chipProd, "charged", !!state.upgrades.prod && p.prodCd <= 0);
    D.prodFill.style.transform = "scaleX(" + clamp(1 - p.prodCd / PROD_COOL, 0, 1).toFixed(3) + ")";
    // damage feedback
    cls(D.hurt, "show", p.hurtT > 0.05 && state.mode === "playing");
    cls(D.hurt, "low", hpR < 0.28 && p.hurtT <= 0.05 && state.mode === "playing");
    if (post && post.u && post.u.uHurt) {
      var ht = state.mode === "playing" ? clamp(p.hurtT * 1.7 + (hpR < 0.3 ? 0.18 + 0.08 * Math.sin(time * 5) : 0), 0, 1) : 0;
      post.u.uHurt.value = damp(post.u.uHurt.value, ht, 12, dt || 0.016);
    }
    // hint fade
    if (state.mode === "playing") {
      if (state.hintT > 0) { state.hintT -= dt; cls(D.hintBar, "fade", state.hintT < 2.6); }
    }
    updateCompass(); updateWaypoint();
  }
  function updatePlayFx(dt) {
    var tcfg = TIERS[qTier];
    // bubble vents send up steady streams (thinned at lower tiers)
    for (var i = 0; i < world.vents.length; i++) {
      var v = world.vents[i];
      var d = dist3(player.x, player.y, player.z, v.x, v.y, v.z);
      if (d < 55 && Math.random() < dt * 7.5 * tcfg.ventMul) bubbles(v.x + rand(-0.3, 0.3), v.y, v.z + rand(-0.3, 0.3), 1, { size: 0.22, life: 2.4, up: 2.7, jitter: 0.1, alpha: 0.5 });
    }
    // ambient marine snow near the camera
    state.snowT -= dt;
    if (state.snowT <= 0) {
      state.snowT = tcfg.snowEvery;
      var fwd = tmpV.set(0, 0, -1).applyQuaternion(camera.quaternion);
      fx.pN.emit(player.x + fwd.x * rand(3, 10) + rand(-6, 6), player.y + rand(-4, 4), player.z + fwd.z * rand(3, 10) + rand(-6, 6), { n: 1, color: 0xbfe4ff, size: 0.07, life: 4.5, spread: 0.1, up: -0.15, gravity: 0, drag: 0.2, alpha: 0.32, jitter: 0.2 });
    }
  }
  /* ---------------------------------------------------------------- run state and screens */
  function addTimer(sec, fn) { state.timers.push({ t: sec, fn: fn }); }
  function updateTimers(dt) {
    for (var i = state.timers.length - 1; i >= 0; i--) {
      var tm = state.timers[i]; tm.t -= dt;
      if (tm.t <= 0) { state.timers.splice(i, 1); try { tm.fn(); } catch (e) {} }
    }
  }
  function resetRunState() {
    state.coreTaken = [false, false, false]; state.cores = 0;
    state.resources = { scrap: 0, quartz: 0, kelp: 0 };
    state.upgrades = { tank: false, fins: false, seaglide: false, prod: false };
    state.scans = {}; state.repelled = 0; state.zone = "shelf"; state.visited = { shelf: true };
    state.near = null; state.nearKey = ""; state.scanCandidate = null; state.scanProgress = 0; state.scanId = ""; state.scanSoundT = 0;
    state.runTime = 0; state.overlay = null; state.logTab = "obj"; state.beaconLit = false;
    state.flagFirstRes = false; state.flagFirstCraft = false; state.flagPred = false; state.lowO2Warned = false; state.danger = false;
    state.hintT = 26; state.autoSaveT = 8; state.snowT = 0; state.combatT = 0; state.lastNearCore = -1; state.predRadioAt = -99; state.o2WarnSnd = 0;
    state.endingBeat = 0; state.endingT = 0; state.endingPanelShown = false; state.resultsWin = false; state.deathCause = "predator";
    state.timers = []; state.beaconNeedT = 0;
    var p = player;
    p.x = 0; p.z = 16; p.y = WD.floorY(0, 16) + 1.45; p.vx = p.vy = p.vz = 0; p.yaw = 0; p.pitch = -0.04;
    p.hp = 100; p.maxHp = 100; p.o2 = 60; p.maxO2 = 60; p.stamina = 100; p.inAir = false; p.airLabel = "";
    p.lastHurt = -99; p.hurtT = 0; p.iframe = 0; p.attackT = 0; p.attackCd = 0; p.prodCd = 0;
    p.bob = 0; p.moving = 0; p.speed = 0; p.fovKick = 0; p.trauma = 0; p.kickPitch = 0; p.kickYaw = 0; p.toolRaise = 0;
    p.lampOn = true; p.scanning = false; p.boostT = 0; p.dead = false; p.toolMode = "knife";
    if (post && post.u && post.u.uHurt) post.u.uHurt.value = 0;
    world.resetCores(); world.setBeacon(0); world.setLit(false);
    resetNodes(null); resetCreatures();
    fx.pA.clear(); fx.pN.clear(); fx.popups.clear(); clearRadio();
  }
  function applySave(sv) {
    state.coreTaken = [!!sv.coreTaken[0], !!sv.coreTaken[1], !!sv.coreTaken[2]];
    state.cores = state.coreTaken.filter(Boolean).length;
    state.resources = { scrap: (sv.resources && sv.resources.scrap) || 0, quartz: (sv.resources && sv.resources.quartz) || 0, kelp: (sv.resources && sv.resources.kelp) || 0 };
    var up = sv.upgrades || {};
    state.upgrades = { tank: !!up.tank, fins: !!up.fins, seaglide: !!up.seaglide, prod: !!up.prod };
    state.scans = sv.scans ? JSON.parse(JSON.stringify(sv.scans)) : {};
    state.repelled = sv.repelled || 0; state.runTime = sv.runTime || 0; state.visited = sv.visited || { shelf: true };
    state.flagFirstRes = (state.resources.scrap + state.resources.quartz + state.resources.kelp) > 0;
    state.flagFirstCraft = state.upgrades.tank || state.upgrades.fins || state.upgrades.seaglide || state.upgrades.prod;
    if (state.upgrades.tank) { player.maxO2 = 105; }
    player.x = 0; player.z = 8; player.y = WD.floorY(0, 8) + 1.5; player.vx = player.vy = player.vz = 0; player.yaw = 0; player.pitch = -0.04;
    player.hp = 100; player.o2 = player.maxO2; player.stamina = 100; player.lastHurt = -99;
    for (var i = 0; i < 3; i++) if (state.coreTaken[i]) world.coreTaken(i);
    world.setBeacon(state.cores);
    resetNodes(sv); resetCreatures();
    state.zone = WD.biomeAt(player.x, player.z); state.visited[state.zone] = true;
    for (var key in state.scans) if (state.scans[key]) state.flagSk = true;
  }
  function hideScreens() {
    [D.title, D.how, D.intro, D.ending, D.pause, D.fab, D.log, D.results, D.descent].forEach(function (el) { if (el) el.classList.add("hidden"); });
  }
  function enterPlaying() {
    state.mode = "playing"; state.overlay = null;
    hideScreens(); D.hud.classList.remove("hidden");
    updatePerfBadge();
    if (IS_TOUCH) D.touch.classList.remove("hidden");
    document.body.classList.add("playing"); document.body.classList.remove("locked");
    lastT = performance.now(); audio.setMusic("explore"); state.hintT = 26; cls(D.hintBar, "fade", false);
    cls(D.prompt, "hidden", true); cls(D.crosshair, "scanning", false); cls(D.scanLabel, "on", false);
    saveRun();
  }
  function unlockAudio() { if (audio && audio.unlock) audio.unlock(); }
  function renderIntro() {
    var slides = ST.intro.slides, s = slides[state.introSlide];
    txt(D.introKicker, s.kicker); txt(D.introTitle, s.title); txt(D.introText, s.text);
    txt(D.introStep, (state.introSlide + 1) + " / " + slides.length);
    txt(D.introNext, state.introSlide === slides.length - 1 ? "Begin dive" : "Next");
    D.introDots.innerHTML = "";
    for (var i = 0; i < slides.length; i++) { var d = document.createElement("i"); if (i === state.introSlide) d.className = "on"; D.introDots.appendChild(d); }
  }
  function startNewFromTitle() {
    unlockAudio(); ensureGameplay(); resetRunState();     state.mode = "intro"; state.introSlide = 0; hideTools();
    updatePerfBadge();
    D.title.classList.add("hidden"); D.results.classList.add("hidden"); D.hud.classList.add("hidden"); D.touch.classList.add("hidden");
    document.body.classList.remove("playing", "locked"); D.intro.classList.remove("hidden"); renderIntro();
    audio.setMusic("title"); sfx("story", 0.5);
  }
  function advanceIntro() {
    var slides = ST.intro.slides;
    if (state.introSlide < slides.length - 1) { state.introSlide++; renderIntro(); sfx("click", 0.5); }
    else beginDescent();
  }
  function finishIntro() {
    if (state.mode === "descent") { endDescent(); return; }
    if (state.mode !== "intro") return;
    D.intro.classList.add("hidden");
    enterPlaying();
    banner("DAY 01 · DROP POD 7", ST.zones.shelf.name, "Find the three drive cores", "");
    addTimer(1.3, function () { radio(ST.sextant.start, true); });
  }
  /* Short skippable descent from above the surface down to the drop pod. */
  function beginDescent() {
    unlockAudio(); hideScreens(); hideTools(); clearInputs(); exitLock();
    D.hud.classList.add("hidden"); D.touch.classList.add("hidden");
    document.body.classList.remove("playing", "locked");
    state.mode = "descent"; state.overlay = null; state.descentT = 0; state.descentSfx = false;
    D.descent.classList.remove("hidden");
    var pf = world.pf;
    camera.position.set(0, pf + 34, 34);
    camera.lookAt(0, pf + 4, 0);
    camera.fov = 64; camera.updateProjectionMatrix();
    audio.setMusic("explore");
    sfx("splash", 0.75);
  }
  function updateDescent(dt) {
    state.descentT += dt;
    var dur = 2.4, k = clamp(state.descentT / dur, 0, 1);
    var e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    var pf = world.pf;
    var ex = player.x, ey = player.y, ez = player.z;
    var x = lerp(0, ex, e) + Math.sin(e * Math.PI) * 7;
    var y = lerp(pf + 34, ey, e) - Math.sin(e * Math.PI) * 2;
    var z = lerp(34, ez, e);
    camera.position.set(x, y, z);
    camera.lookAt(lerp(0, ex, e), lerp(pf + 4, ey - 0.55, e), lerp(0, ez - 10, e));
    camera.rotation.z += Math.sin(e * Math.PI) * 0.1;
    camera.fov = lerp(64, 72, e); camera.updateProjectionMatrix();
    if (Math.random() < dt * 26) bubbles(x + rand(-2.6, 2.6), y + rand(-2, 1.4), z + rand(-2.6, 2.6), 1, { size: rand(0.1, 0.2), life: 1.5, up: 3.2, alpha: 0.5 });
    if (state.descentT >= 1.15 && !state.descentSfx) { state.descentSfx = true; sfx("bubble", 0.7, 0.65); }
    if (state.descentT >= dur) endDescent();
  }
  function endDescent() {
    if (state.mode !== "descent") return;
    D.descent.classList.add("hidden");
    state.descentSfx = false;
    enterPlaying();
    banner("DAY 01 · DROP POD 7", ST.zones.shelf.name, "Find the three drive cores", "");
    addTimer(1.3, function () { radio(ST.sextant.start, true); });
  }
  function continueFromTitle() {
    unlockAudio(); var sv = loadSave();
    if (!sv) { startNewFromTitle(); return; }
    ensureGameplay(); resetRunState(); applySave(sv);
    D.title.classList.add("hidden"); D.results.classList.add("hidden");
    enterPlaying();
    banner("DIVE RESUMED", ST.zones[state.zone].name, "Dive time " + fmtTime(state.runTime), "gold");
    addTimer(1.0, function () { radio(ST.sextant.start, true); });
  }
  function freshFromResults() {
    unlockAudio(); ensureGameplay(); resetRunState(); beginDescent();
  }
  function goTitle() {
    unlockAudio(); clearInputs(); exitLock();
    state.mode = "title"; state.overlay = null; hideTools();
    resetRunState(); disposeGameplay(); hideScreens(); D.hud.classList.add("hidden"); D.touch.classList.add("hidden");
    updatePerfBadge();
    document.body.classList.remove("playing", "locked");
    D.title.classList.remove("hidden"); refreshTitle(); audio.setMusic("title");
    updateMuteUI();
  }
  function updateTitleCamera(dt) {
    var a = time * 0.055 + 0.9, r = 29.5 + Math.sin(time * 0.09) * 4.5;
    camera.position.set(Math.cos(a) * r, world.pf + 6.0 + Math.sin(time * 0.13) * 1.35, Math.sin(a) * r);
    camera.lookAt(Math.sin(time * 0.07) * 1.4, world.pf + 5.0 + Math.sin(time * 0.11) * 0.45, Math.cos(time * 0.05) * 1.0);
    camera.fov = damp(camera.fov, 55.5 + Math.sin(time * 0.08) * 1.4, 2.5, dt || 0.016); camera.updateProjectionMatrix();
  }
  function updateEndingCamera(dt) {
    var b = world.beacon || { x: -5.8, z: 4.4 }, pf = world.pf;
    var k = clamp(state.endingT / 17, 0, 1), a = time * 0.15 + 0.7, r = lerp(20, 31, k);
    camera.position.set(b.x + Math.cos(a) * r, pf + lerp(3.4, 18.5, k), b.z + Math.sin(a) * r);
    camera.lookAt(b.x, pf + 4.6 + k * 8.5, b.z);
    camera.fov = damp(camera.fov, 60, 2.5, dt || 0.016); camera.updateProjectionMatrix();
  }
  function startWinSequence() {
    if (state.mode !== "playing" || state.overlay) return;
    if (state.cores < 3) return;
    state.mode = "ending"; state.overlay = null; state.beaconLit = true;
    state.endingBeat = 0; state.endingT = 0; state.endingPanelShown = false;
    hideTools(); clearInputs(); exitLock(); D.fab.classList.add("hidden"); D.log.classList.add("hidden");
    D.hud.classList.add("hidden"); D.touch.classList.add("hidden"); document.body.classList.remove("playing", "locked");
    world.setBeacon(3); world.setLit(true);
    var b = world.beacon;
    fx.pA.burst(b.x, b.y + 1.5, b.z, 46, { color: 0xffd27a, color2: 0x9ff2ff, size: 0.9, speed: 14, life: 1.1, gravity: -1, up: 1.6, drag: 1.4 });
    bubbles(b.x, b.y + 1, b.z, 26, { jit: 2.0, life: 2.2, up: 3.0 });
    addTrauma(0.55); sfx("beacon", 0.9); sfx("victory", 0.55);
    audio.setMusic("won"); radio(ST.sextant.beaconLit, true);
    banner("BEACON LIT", "THE FORGE WAKES", "Rescue signal climbing", "gold");
    clearSave();
  }
  function renderEnding() {
    var beats = ST.ending.beats, b = beats[state.endingBeat];
    txt(D.endingKicker, b.kicker); txt(D.endingTitle, b.title); txt(D.endingText, b.text);
    txt(D.endingStep, (state.endingBeat + 1) + " / " + beats.length);
    txt(D.endingNext, state.endingBeat === beats.length - 1 ? "See results" : "Continue");
    D.endingDots.innerHTML = "";
    for (var i = 0; i < beats.length; i++) { var d = document.createElement("i"); if (i === state.endingBeat) d.className = "on"; D.endingDots.appendChild(d); }
  }
  function updateEnding(dt) {
    state.endingT += dt; updateEndingCamera(dt);
    if (!state.endingPanelShown && state.endingT > 1.65) { state.endingPanelShown = true; D.ending.classList.remove("hidden"); renderEnding(); sfx("story", 0.5); }
  }
  function advanceEnding() {
    if (state.mode !== "ending") return;
    if (state.endingBeat < ST.ending.beats.length - 1) { state.endingBeat++; renderEnding(); sfx("click", 0.5); }
    else finishRun(true, null);
  }
  function skipEnding() { if (state.mode === "ending") finishRun(true, null); }
  function fillResults(win, cause) {
    var s = win ? ST.win : (ST.lose[cause] || ST.lose.predator);
    txt(D.resKicker, s.kicker); txt(D.resTitle, s.title); txt(D.resTag, s.tag);
    cls(D.results, "lost", !win);
    txt(D.resTime, fmtTime(state.runTime)); txt(D.resCores, state.cores + " / 3"); txt(D.resScans, scanCount() + " / 6"); txt(D.resRepelled, String(state.repelled));
    var b = state.best;
    if (win) {
      var bt = b ? "Best rescue: " + fmtTime(b.time) + " · " + (b.scans || 0) + " / 6 species" : "";
      txt(D.resBest, bt); cls(D.resBest, "hidden", !bt);
    } else {
      txt(D.resBest, b ? "Best rescue: " + fmtTime(b.time) + " · " + (b.scans || 0) + " / 6 species" : ""); cls(D.resBest, "hidden", !b);
    }
  }
  function finishRun(win, cause) {
    if (state.mode === "results") return;
    state.mode = "results"; state.resultsWin = !!win; state.overlay = null;
    updatePerfBadge();
    if (cause) state.deathCause = cause;
    hideTools(); clearInputs(); exitLock(); clearSave();
    if (win) saveBestIfBetter();
    D.ending.classList.add("hidden"); D.pause.classList.add("hidden"); D.intro.classList.add("hidden");
    D.fab.classList.add("hidden"); D.log.classList.add("hidden"); D.how.classList.add("hidden"); D.hud.classList.add("hidden"); D.touch.classList.add("hidden");
    document.body.classList.remove("playing", "locked");
    fillResults(win, state.deathCause);
    if (!win) { audio.setMusic("lost"); sfx("defeat", 0.65); }
    D.results.classList.remove("hidden");
  }
  function pauseGame() {
    if (state.mode !== "playing") return;
    state.mode = "paused"; state.overlay = null; hideTools(); clearInputs(); exitLock(); saveRun();
    updatePerfBadge(); updatePausePerfUI();
    D.fab.classList.add("hidden"); D.log.classList.add("hidden"); D.how.classList.add("hidden"); D.pause.classList.remove("hidden");
    document.body.classList.remove("playing", "locked"); sfx("click", 0.5); audio.setMusic("off");
  }
  function resumeGame() {
    if (state.mode !== "paused") return;
    D.pause.classList.add("hidden"); D.how.classList.add("hidden"); state.mode = "playing"; lastT = performance.now();
    document.body.classList.add("playing"); updatePerfBadge(); audio.setMusic(state.danger ? "danger" : "explore");
    if (!IS_TOUCH && !state.lockFailed) lockPointer();
  }
  function restartFromPause() {
    unlockAudio(); ensureGameplay(); resetRunState(); enterPlaying();
    banner("DAY 01 · DROP POD 7", ST.zones.shelf.name, "Find the three drive cores", "");
    addTimer(1.3, function () { radio(ST.sextant.start, true); });
  }
  function quitToTitle() { if (state.mode === "paused" || state.mode === "playing") saveRun(); goTitle(); }
  function showHow(ret) {
    state.howReturn = ret || "title";
    if (ret === "pause") D.pause.classList.add("hidden");
    D.how.classList.remove("hidden"); sfx("click", 0.5);
  }
  function closeHow() {
    D.how.classList.add("hidden"); sfx("click", 0.45);
    if (state.howReturn === "pause" && state.mode === "paused") D.pause.classList.remove("hidden");
  }
  function updateMuteUI() {
    var m = audio ? audio.isMuted() : false, ic = m ? "🔇" : "🔊";
    txt(D.muteBtn, ic); txt(D.titleMute, ic);
  }
  function toggleMute() {
    var m = !audio.isMuted(); audio.setMuted(m); updateMuteUI();
    if (!m) { unlockAudio(); sfx("click", 0.5); }
  }
  function updatePerfBadge() {
    if (!D.perfBadge) return;
    var on = !!perf.readoutOn && state.mode === "playing" && !state.overlay;
    cls(D.perfBadge, "hidden", !on);
    if (on) {
      var fpsTxt = perf.fps > 0 ? Math.round(perf.fps) + " FPS" : "-- FPS";
      txt(D.perfBadge, fpsTxt + " · Q" + qTier + " " + TIERS[qTier].label);
    }
  }
  function updatePausePerfUI() {
    if (D.pausePerfLine) {
      var fpsTxt = perf.fps > 0 ? Math.round(perf.fps) + " fps measured" : "measuring frame rate";
      txt(D.pausePerfLine, "Quality " + TIERS[qTier].label + " (tier " + qTier + " / " + (TIERS.length - 1) + ") · " + fpsTxt + (perf.adaptiveEnabled ? " · frame guard on" : " · frame guard off"));
    }
    if (D.pausePerfBtn) txt(D.pausePerfBtn, "FPS readout: " + (perf.readoutOn ? "On" : "Off"));
  }
  function togglePerfReadout() {
    perf.readoutOn = !perf.readoutOn;
    writeCookie(COOKIE_FPS, perf.readoutOn ? "1" : "0", 365);
    try { localStorage.setItem("tidelock.perf.readout", perf.readoutOn ? "1" : "0"); } catch (e) {}
    updatePerfBadge(); updatePausePerfUI();
    if (audio && audio.ok) sfx("click", 0.5);
  }
  function initScreens() {
    D.startBtn.addEventListener("click", startNewFromTitle);
    D.continueBtn.addEventListener("click", continueFromTitle);
    D.howBtn.addEventListener("click", function () { showHow("title"); });
    D.howClose.addEventListener("click", closeHow);
    D.titleMute.addEventListener("click", toggleMute); D.muteBtn.addEventListener("click", toggleMute);
    D.logBtn.addEventListener("click", function () { openLog("obj"); });
    D.pauseBtn.addEventListener("click", pauseGame);
    D.logClose.addEventListener("click", closeOverlay); D.fabClose.addEventListener("click", closeOverlay);
    D.fabGrid.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-craft]") : null;
      if (b && !b.disabled) craft(b.getAttribute("data-craft"));
    });
    D.logTabObj.addEventListener("click", function () { state.logTab = "obj"; renderLog(); sfx("click", 0.4); });
    D.logTabDossier.addEventListener("click", function () { state.logTab = "dossier"; renderLog(); sfx("click", 0.4); });
    D.logTabNotes.addEventListener("click", function () { state.logTab = "notes"; renderLog(); sfx("click", 0.4); });
    D.logBody.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("button") : null;
      if (!t || !D.logBody.contains(t)) return;
      if (t.hasAttribute("data-nb-inst")) {
        state.nbInst = t.getAttribute("data-nb-inst");
        var all = D.logBody.querySelectorAll("[data-nb-inst]"), nm = state.nbInst;
        for (var i = 0; i < all.length; i++) {
          var on = all[i] === t;
          all[i].classList.toggle("on", on); all[i].setAttribute("aria-pressed", on ? "true" : "false");
          if (on) nm = all[i].textContent;
        }
        txt($("nbNow"), nm);
        sfx("click", 0.3);
        playNbNote(state.nbInst, 12, 0.8);
      } else if (t.hasAttribute("data-nb-pitch")) {
        var pt = +t.getAttribute("data-nb-pitch");
        playNbNote(state.nbInst, pt, 0.95);
        flashNbPad(pt);
      } else if (t.id === "nbPlay") {
        startNbTune();
      } else if (t.id === "nbStop") {
        stopNbTune();
        sfx("click", 0.35);
      }
    });
    D.introNext.addEventListener("click", advanceIntro); D.introSkip.addEventListener("click", finishIntro);
    window.addEventListener("pointerdown", function () { if (state.mode === "descent" && state.descentT > 0.2) endDescent(); });
    D.endingNext.addEventListener("click", advanceEnding); D.endingSkip.addEventListener("click", skipEnding);
    D.resumeBtn.addEventListener("click", resumeGame);
    D.pauseHowBtn.addEventListener("click", function () { showHow("pause"); });
    D.pausePerfBtn.addEventListener("click", togglePerfReadout);
    D.pauseRestartBtn.addEventListener("click", restartFromPause);
    D.pauseQuitBtn.addEventListener("click", quitToTitle);
    D.resAgain.addEventListener("click", freshFromResults); D.resTitleBtn.addEventListener("click", goTitle);
    window.addEventListener("keydown", function (e) {
      if (e.code !== "Escape") return;
      if (D.how && !D.how.classList.contains("hidden")) { closeHow(); return; }
      if (state.mode === "intro") finishIntro();
      else if (state.mode === "descent") endDescent();
      else if (state.mode === "ending" && state.endingPanelShown) skipEnding();
    });
    var hoverable = document.querySelectorAll("button");
    for (var i = 0; i < hoverable.length; i++) hoverable[i].addEventListener("pointerenter", function () { if (audio && audio.ok) sfx("hover", 0.16); });
  }
  /* ---------------------------------------------------------------- boot, loop, resize */
  function updateLoader(p) {
    if (D.loadBar) D.loadBar.style.width = Math.round(clamp(p, 0, 1) * 100) + "%";
    if (D.loadTxt) txt(D.loadTxt, p < 0.14 ? "Charting the atoll…" : p < 0.55 ? "Raising the drop pod…" : p < 0.9 ? "Waking the reef life…" : "Flooding the atoll…");
  }
  function loadFail(err) {
    window.__tlErr = err && (err.stack || err.message || String(err));
    if (D.loadTxt) { D.loadTxt.classList.add("err"); D.loadTxt.textContent = "Could not load the dive pack. Check your connection and reload."; }
    if (window.console && console.error) console.error("[tidelock] load failed", err);
  }
  function currentPixelRatio() {
    return calcPixelRatio(qTier, Math.max(320, window.innerWidth), Math.max(240, window.innerHeight));
  }
  function resize() {
    var w = Math.max(320, window.innerWidth), h = Math.max(240, window.innerHeight);
    var ratio = currentPixelRatio();
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
    if (post) post.setSize(Math.floor(w * ratio), Math.floor(h * ratio));
    perf.pixelRatio = ratio;
  }
  /* Apply one of the four rendering tiers. Gameplay values (damage, oxygen,
     speeds, resources, loot) never read this, so difficulty is unchanged. */
  function applyQualityTier(t, opts) {
    opts = opts || {};
    if (!world || !renderer) return qTier;
    t = Math.max(0, Math.min(TIERS.length - 1, t | 0));
    qTier = t;
    var cfg = TIERS[t];
    var scfg = SOFT_GL ? SOFT_TIERS[t] : null;
    var w = Math.max(320, window.innerWidth), h = Math.max(240, window.innerHeight);
    var ratio = calcPixelRatio(t, w, h);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    perf.pixelRatio = ratio;
    if (camera) {
      camera.aspect = w / h;
      camera.far = WD.PERF_TIERS[t].far;
      camera.updateProjectionMatrix();
    }
    if (world.sun && world.sun.shadow) {
      var sun = world.sun, sh = sun.shadow;
      sun.castShadow = scfg ? scfg.shadows : !!cfg.shadows;
      if (!SOFT_GL) {
        if (sh.mapSize.x !== cfg.shadowMap || sh.mapSize.y !== cfg.shadowMap) sh.mapSize.set(cfg.shadowMap, cfg.shadowMap);
        sh.camera.left = -cfg.shadowExtent; sh.camera.right = cfg.shadowExtent;
        sh.camera.top = cfg.shadowExtent; sh.camera.bottom = -cfg.shadowExtent;
        sh.camera.far = cfg.shadowFar; sh.camera.updateProjectionMatrix();
        if (sh.map) { sh.map.dispose(); sh.map = null; world._disposedMaps = (world._disposedMaps || 0) + 1; }
        sh.needsUpdate = true;
      }
    }
    if (post) { post.lite = SOFT_GL; post.setLevel(scfg ? scfg.postLevel : cfg.postLevel, Math.floor(w * ratio), Math.floor(h * ratio)); }
    if (fx && fx.pA) { fx.pA.setBudget(cfg.pCapA, cfg.pMul); fx.pN.setBudget(cfg.pCapN, cfg.pMul); }
    if (world.setPerfTier) world.setPerfTier(t);
    state.qualityTier = t; state.qualityName = cfg.label; state.qualityKey = cfg.key;
    state.qualityManual = manualQuality; state.qualityBase = perf.baseTier; state.adaptive = perf.adaptiveEnabled;
    var settle = Math.max(250, Math.min(1100, perf.windowMs * 0.5));
    var now = opts.now != null ? opts.now : performance.now();
    perf.windowStart = now + settle; perf.warmupUntil = perf.windowStart; perf.windowFrames = 0; perf.badWindows = 0;
    updatePerfBadge(); updatePausePerfUI();
    return qTier;
  }
  function stepDownTier(reason, now, fps, ms) {
    if (qTier >= TIERS.length - 1) return false;
    var from = qTier, to = from + 1;
    applyQualityTier(to, { now: now });
    var rec = { t: Math.round(now), from: from, to: to, reason: reason, fps: fps, ms: ms };
    perf.drops.push(rec); if (perf.drops.length > 20) perf.drops.shift();
    perf.dropCount++; perf.lastDrop = rec; perf.lastDropAt = now;
    perf.cooldownUntil = now + perf.cooldownMs;
    state.lastDrop = rec;
    return true;
  }
  function perfSyncWindow(now) {
    var eligible = state.mode === "playing" && !state.overlay && perf.adaptiveEnabled && qTier < TIERS.length - 1;
    if (eligible) {
      if (!perf.windowActive) {
        perf.windowActive = true;
        perf.windowStart = now + Math.max(0, perf.warmupMs); perf.windowFrames = 0; perf.badWindows = 0;
      }
    } else if (perf.windowActive) {
      perf.windowActive = false; perf.windowFrames = 0; perf.badWindows = 0;
    }
  }
  /* Called once per animation frame with the real elapsed time between frames. */
  function perfMeasureFrame(now, rawMs) {
    if (!(rawMs > 0)) return;
    perf.lastRawMs = rawMs;
    if (rawMs > perf.maxFrameMs) perf.maxFrameMs = rawMs;
    perf.emaMs = perf.emaMs * 0.9 + Math.min(rawMs, 250) * 0.1;
    // readout bucket: report the measured rate twice a second
    if (!perf.dispStart) { perf.dispStart = now; perf.dispFrames = 0; perf.dispMs = 0; }
    perf.dispFrames++; perf.dispMs += rawMs;
    var del = now - perf.dispStart;
    if (del >= 500) {
      var inst = perf.dispFrames * 1000 / del;
      perf.fps = Math.round(inst * 10) / 10;
      perf.frameMs = Math.round((perf.dispMs / perf.dispFrames) * 10) / 10;
      state.fps = Math.round(inst); state.frameMs = perf.frameMs;
      perf.dispStart = now; perf.dispFrames = 0; perf.dispMs = 0;
      updatePerfBadge();
      if (state.mode === "paused") updatePausePerfUI();
    }
    // gameplay guard: sustained windows below the floor, sticky steps, cooldown between steps
    perfSyncWindow(now);
    if (!perf.windowActive) return;
    if (now < perf.windowStart) return;
    perf.windowFrames++;
    if (now - perf.windowStart < perf.windowMs) return;
    var el = now - perf.windowStart, frames = perf.windowFrames;
    var fps = frames * 1000 / el, ms = el / frames;
    perf.lastWindowFps = Math.round(fps * 10) / 10;
    perf.lastWindowMs = Math.round(ms * 10) / 10;
    perf.lastWindowAt = now; perf.windowsMeasured++;
    var bad = fps < perf.floorFps;
    perf.windows.push({ t: Math.round(now), fps: perf.lastWindowFps, ms: perf.lastWindowMs, tier: qTier, bad: bad });
    if (perf.windows.length > 40) perf.windows.shift();
    if (bad) perf.badWindows++; else { perf.badWindows = 0; perf.goodWindows++; }
    perf.windowStart = now; perf.windowFrames = 0;
    if (perf.badWindows >= perf.requiredBad) {
      if (qTier < TIERS.length - 1) {
        if (now >= perf.cooldownUntil) {
          var wfps = perf.lastWindowFps, wms = perf.lastWindowMs;
          stepDownTier("sustained-low-fps", now, wfps, wms);
          perf.badWindows = 0;
        }
      } else perf.badWindows = 0;
    }
  }
  function perfSnapshot() {
    var cfg = TIERS[qTier];
    var activeTargets = 0;
    if (post) { if (post.sceneRT) activeTargets++; if (post.b0a) activeTargets += 2; if (post.b1a) activeTargets += 2; if (post.b2a) activeTargets += 2; }
    var glowsVisible = 0, i;
    if (world && world.decorGlows) for (i = 0; i < world.decorGlows.length; i++) if (world.decorGlows[i].sp.visible) glowsVisible++;
    var shaftsVisible = 0;
    if (world && world.shafts) for (i = 0; i < world.shafts.length; i++) if (world.shafts[i].visible) shaftsVisible++;
    var sh = world && world.sun ? world.sun.shadow : null;
    return {
      fps: perf.fps, frameMs: perf.frameMs, emaFrameMs: Math.round(perf.emaMs * 100) / 100, lastRawMs: Math.round(perf.lastRawMs * 100) / 100, maxFrameMs: Math.round(perf.maxFrameMs * 10) / 10,
      tier: qTier, tierName: cfg.label, tierKey: cfg.key, manualQuality: manualQuality, baseTier: perf.baseTier, adaptive: perf.adaptiveEnabled,
      thresholds: { floorFps: perf.floorFps, windowMs: perf.windowMs, requiredBad: perf.requiredBad, warmupMs: perf.warmupMs, cooldownMs: perf.cooldownMs },
      badWindows: perf.badWindows, lastWindowFps: perf.lastWindowFps, lastWindowMs: perf.lastWindowMs, windowsMeasured: perf.windowsMeasured,
      cooldownRemainingMs: Math.max(0, Math.round(perf.cooldownUntil - performance.now())),
      drops: perf.drops.slice(), dropCount: perf.dropCount, autoUpgrades: perf.upgrades, readout: perf.readoutOn, simSlowMs: perf.simSlowMs,
      window: { active: perf.windowActive, start: Math.round(perf.windowStart), frames: perf.windowFrames },
      softGL: SOFT_GL,
      pixelRatio: Math.round((renderer.getPixelRatio ? renderer.getPixelRatio() : perf.pixelRatio) * 100) / 100,
      canvas: [renderer.domElement.width, renderer.domElement.height],
      post: post ? {
        enabled: post.enabled, level: post.level, passes: post.enabled ? (post.level === 0 ? 1 : post.passes) : 1,
        bypass: post.bypass, lite: !!post.lite, msaa: post.enabled && post.level >= 3 && !post.noMSAA, activeTargets: activeTargets,
        disposedTargets: post.disposedTargets, rtSize: post.sceneRT ? [post.sceneRT.width, post.sceneRT.height] : [0, 0]
      } : null,
      shadow: sh ? { enabled: !!world.sun.castShadow, mapSize: [sh.mapSize.x, sh.mapSize.y], extent: Math.round(sh.camera.right - sh.camera.left), far: sh.camera.far } : null,
      fogMul: world ? world.fogMul : 1, cameraFar: camera ? camera.far : 0,
      decor: { glowsVisible: glowsVisible, shaftsVisible: shaftsVisible, glowsTotal: world && world.decorGlows ? world.decorGlows.length : 0, shaftsTotal: world && world.shafts ? world.shafts.length : 0 },
      particles: fx ? { pA: { count: fx.pA.count, cap: fx.pA.cap, mul: fx.pA.mul }, pN: { count: fx.pN.count, cap: fx.pN.cap, mul: fx.pN.mul } } : null,
      cost: { sceneCalls: perf.cost.sceneCalls, sceneTris: perf.cost.sceneTris, frameCalls: perf.cost.frameCalls, frameTris: perf.cost.frameTris, shadowCalls: perf.cost.shadowCalls, shadowTris: perf.cost.shadowTris, totalCalls: perf.cost.totalCalls, totalTris: perf.cost.totalTris, postPasses: post ? (post.enabled ? (post.level === 0 ? 1 : post.passes) : 1) : 0 },
      resources: {
        nodes: nodes.length, creatures: creatures.length, ambient: ambient.length,
        nodesBuilt: perf.resourceTotals.nodesBuilt, nodesDisposed: perf.resourceTotals.nodesDisposed,
        creaturesBuilt: perf.resourceTotals.creaturesBuilt, creaturesDisposed: perf.resourceTotals.creaturesDisposed,
        geometriesDisposed: perf.resourceTotals.geosDisposed, materialsDisposed: perf.resourceTotals.matsDisposed, texturesDisposed: perf.resourceTotals.texDisposed,
        renderTargetsDisposed: post ? post.disposedTargets : 0, shadowMapsDisposed: world ? (world._disposedMaps || 0) : 0
      },
      history: perf.windows.slice()
    };
  }
  function tickFx(dt) {
    fx.pA.update(dt); fx.pN.update(dt); fx.bolts.update(dt);
    fx.popups.update(dt, camera, window.innerWidth, window.innerHeight);
  }
  function renderFrame(dt) {
    var ph = renderer.domElement.height || 720;
    var sc = ph / (2 * Math.tan(camera.fov * Math.PI / 360));
    fx.pA.setScale(sc); fx.pN.setScale(sc);
    if (world.decorGlowMat) world.decorGlowMat.uniforms.uScale.value = sc;
    renderer.info.reset();
    perf.cost.shadowCalls = 0; perf.cost.shadowTris = 0;
    post.render(dt);
    perf.cost.sceneCalls = post.lastSceneCalls || 0;
    perf.cost.sceneTris = post.lastSceneTris || 0;
    perf.cost.frameCalls = renderer.info.render.calls;
    perf.cost.frameTris = renderer.info.render.triangles;
    perf.cost.totalCalls = perf.cost.frameCalls + perf.cost.shadowCalls;
    perf.cost.totalTris = perf.cost.frameTris + perf.cost.shadowTris;
  }
  function simulatePlay(dt) {
    var p = player;
    state.runTime += dt;
    updateTimers(dt);
    updatePlayer(dt);
    camera.updateMatrixWorld(true);
    if (state.mode !== "playing") return;
    updateAmbient(dt);
    updateCreatures(dt);
    updateScan(dt);
    updateInteract(dt);
    updatePlayFx(dt);
    updateRadio(dt);
    if (state.cores >= 3 && state.beaconNeedT > 0) { state.beaconNeedT -= dt; if (state.beaconNeedT <= 0) { state.beaconNeedT = 0; radio(ST.sextant.beaconNeed, true); } }
    if (state.beaconLit) { /* sequence owns music */ }
    var want = state.danger ? "danger" : "explore";
    if (audio.mode !== want) audio.setMusic(want);
    tickFx(dt);
    world.update(dt, camera, post, time);
    updateHUD(dt);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    var raw = Math.max(0.0001, (now - lastT) / 1000); lastT = now;
    var rawMs = raw * 1000;
    var dt = Math.min(0.05, raw);
    var mode = state.mode;
    if (mode === "title" || mode === "intro") {
      time += dt; updateTitleCamera(dt); updateAmbient(dt); world.update(dt, camera, post, time); tickFx(dt);
      if (mode === "title") {
        state.bubbleT -= dt;
        if (state.bubbleT <= 0) {
          state.bubbleT = 0.11;
          bubbles(rand(-9, 9), world.pf + rand(0.2, 2.2), rand(-6, 9), 1, { size: rand(0.08, 0.2), life: rand(1.6, 3.0), up: rand(1.0, 2.0), alpha: 0.5, jit: 0.8 });
        }
      }
      post.u.uExposure.value = damp(post.u.uExposure.value, 1.08, 3, dt);
      renderFrame(dt);
    } else if (mode === "descent") {
      /* real elapsed time: the swoop is 2.4 s on any frame rate, even very slow software WebGL */
      time += dt; updateDescent(Math.min(0.5, raw)); updateAmbient(dt); tickFx(dt); world.update(dt, camera, post, time);
      post.u.uExposure.value = damp(post.u.uExposure.value, 1.08, 3, dt);
      renderFrame(dt);
    } else if (mode === "playing") {
      time += dt;
      if (state.overlay) {
        updateTools(0);
        world.update(dt, camera, post, time);
        updateHUD(0);
        renderFrame(dt);
      } else {
        simulatePlay(dt);
        if (state.mode === "playing") { renderFrame(dt); }
        else if (state.mode === "results") renderFrame(dt);
      }
    } else if (mode === "paused") {
      renderFrame(0);
    } else if (mode === "ending") {
      time += dt; updateEnding(dt); updateAmbient(dt); tickFx(dt); world.update(dt, camera, post, time); renderFrame(dt);
    } else if (mode === "results") {
      time += dt;
      if (state.resultsWin) { state.endingT += dt; updateEndingCamera(dt); updateAmbient(dt); tickFx(dt); world.update(dt, camera, post, time); }
      renderFrame(dt);
    }
    // real frame time is sampled every frame; the guard only acts during live, un-paused gameplay
    perfMeasureFrame(now, rawMs);
    // debug-only slow frame simulation (used to prove the guard; zero in normal play)
    if (perf.simSlowMs > 0) {
      var hold = performance.now() + perf.simSlowMs;
      while (performance.now() < hold) { /* busy wait */ }
    }
  }
  function bootWorld() {
    // Keep the main scene cost separate from the shadow pass: reset the render
    // counters after each real shadow pass so scene draw calls / triangles match
    // the pre-tier baseline, and report shadow cost as its own number.
    var shadowRender = renderer.shadowMap.render;
    renderer.shadowMap.render = function (shadows, sc, cam) {
      if (!shadows || !shadows.length) return shadowRender.call(this, shadows, sc, cam);
      var info = renderer.info, c0 = info.render.calls, t0 = info.render.triangles;
      var res = shadowRender.call(this, shadows, sc, cam);
      perf.cost.shadowCalls += info.render.calls - c0;
      perf.cost.shadowTris += info.render.triangles - t0;
      info.reset();
      return res;
    };
    world = WD.build(scene, renderer);
    post = new FX.PostFX(renderer, scene, camera);
    post.lite = SOFT_GL; post.setLevel(SOFT_GL ? 1 : 3, Math.floor(window.innerWidth * currentPixelRatio()), Math.floor(window.innerHeight * currentPixelRatio()));
    fx = { pA: new FX.Particles(1100, true), pN: new FX.Particles(1100, false), bolts: new FX.Bolts(scene), popups: new FX.Popups(D.dmgLayer) };
    scene.add(fx.pA.points); scene.add(fx.pN.points);
    buildTools(); initAmbient(); initHudDom(); initInput(); initScreens();
    state.best = loadBest();
    updateMuteUI();
    goTitle();
    applyQualityTier(perf.baseTier, { now: performance.now() });
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", function () { setTimeout(resize, 120); });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden" && state.mode === "playing") saveRun();
      lastT = performance.now();
      perf.dispStart = 0; perf.dispFrames = 0; perf.dispMs = 0;
      perf.windowActive = false; perf.windowFrames = 0; perf.badWindows = 0;
    });
    window.addEventListener("pagehide", function () { if (state.mode === "playing") saveRun(); });
    lastT = performance.now();
    D.loader.classList.add("gone");
    setTimeout(function () { if (D.loader && D.loader.parentNode) D.loader.style.display = "none"; }, 700);
    window.__tidelock = {
      state: state, player: player, world: world, camera: camera, renderer: renderer, fx: fx, post: post, audio: audio,
      creatures: creatures, nodes: nodes, ambient: ambient, gear: GEAR,
      get mode() { return state.mode; },
      start: startNewFromTitle, advanceIntro: advanceIntro, finishIntro: finishIntro, continueRun: continueFromTitle,
      beginDescent: beginDescent, skipDescent: endDescent, descentActive: function () { return state.mode === "descent"; },
      restart: function () { ensureGameplay(); resetRunState(); enterPlaying(); addTimer(1.2, function () { radio(ST.sextant.start, true); }); },
      goTitle: goTitle, pause: pauseGame, resume: resumeGame,
      openFab: function () { state.overlay = null; openFab(); }, closeOverlay: closeOverlay, renderFab: renderFab,
      openLog: function (t) { state.overlay = null; openLog(t || "obj"); }, renderLog: renderLog,
      craft: craft, collectNode: collectNode, takeCore: takeCore, interact: interact, doKnife: doKnife, doProd: doProd,
      findInteract: findInteract, updateInteract: updateInteract,
      startWin: startWinSequence, advanceEnding: advanceEnding, skipEnding: skipEnding, finishRun: finishRun,
      damageCreature: damageCreature, killCreature: killCreature, hurtPlayer: hurtPlayer, die: die,
      scanHeld: function (v) { scanKey = !!v; }, look: look, toggleMute: toggleMute,
      noteBlock: playNbNote, nbTune: function (on) { if (on) startNbTune(); else stopNbTune(); }, nbPlaying: function () { return nbPlay.playing; },
      give: function (res, n) { state.resources[res] = (state.resources[res] || 0) + n; saveRun(); },
      teleport: function (x, y, z, yaw, pitch) {
        player.x = x; player.y = y; player.z = z; player.vx = player.vy = player.vz = 0;
        if (yaw != null) player.yaw = yaw; if (pitch != null) player.pitch = pitch;
        camera.position.set(x, y, z); camera.updateMatrixWorld(true);
      },
      scanAll: function () { for (var i = 0; i < SPECIES.length; i++) state.scans[SPECIES[i]] = true; },
      forceCore: function (i) { if (world.cores[i] && !state.coreTaken[i]) takeCore(world.cores[i]); },
      quality: function (t) { return applyQualityTier(t); },
      adaptive: function (v) { perf.adaptiveEnabled = !!v; state.adaptive = perf.adaptiveEnabled; perf.windowActive = false; perf.badWindows = 0; return perf.adaptiveEnabled; },
      perf: perfSnapshot,
      perfTune: function (o) {
        o = o || {};
        if (o.floorFps != null) perf.floorFps = +o.floorFps;
        if (o.fpsFloor != null) perf.floorFps = +o.fpsFloor;
        if (o.windowMs != null) perf.windowMs = Math.max(80, +o.windowMs);
        if (o.requiredBad != null) perf.requiredBad = Math.max(1, o.requiredBad | 0);
        if (o.warmupMs != null) perf.warmupMs = Math.max(0, +o.warmupMs);
        if (o.cooldownMs != null) perf.cooldownMs = Math.max(0, +o.cooldownMs);
        if (o.simSlowMs != null) perf.simSlowMs = Math.max(0, +o.simSlowMs);
        perf.windowActive = false; perf.windowFrames = 0; perf.badWindows = 0;
        return perfSnapshot();
      },
      perfSlow: function (ms) { perf.simSlowMs = Math.max(0, +ms || 0); return perf.simSlowMs; },
      readout: function (v) {
        if (v == null) { togglePerfReadout(); return perf.readoutOn; }
        perf.readoutOn = !!v;
        writeCookie(COOKIE_FPS, perf.readoutOn ? "1" : "0", 365);
        try { localStorage.setItem("tidelock.perf.readout", perf.readoutOn ? "1" : "0"); } catch (e) {}
        updatePerfBadge(); updatePausePerfUI();
        return perf.readoutOn;
      },
      render: function () { world.update(0.016, camera, post, time); renderFrame(0.016); }
    };
    requestAnimationFrame(frame);
  }
  function boot() {
    if (IS_TOUCH) document.body.classList.add("touch");
    try {
      renderer = new THREE.WebGLRenderer({ canvas: D.canvas, antialias: false, powerPreference: "high-performance", alpha: false, stencil: false });
    } catch (e) { loadFail(e); return; }
    try {
      var glc = renderer.getContext(), dbg = glc.getExtension("WEBGL_debug_renderer_info");
      var glName = String(dbg ? glc.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : glc.getParameter(glc.RENDERER) || "");
      SOFT_GL = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(glName);
    } catch (e) { SOFT_GL = false; }
    var softQ = QS.get("soft");
    if (softQ === "1") SOFT_GL = true; else if (softQ === "0") SOFT_GL = false;
    window.TL_SOFT = SOFT_GL;
    if (SOFT_GL && document.documentElement) document.documentElement.className += " soft-render";
    renderer.setPixelRatio(calcPixelRatio(qTier, window.innerWidth, window.innerHeight));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.info.autoReset = false;
    renderer.shadowMap.enabled = !SOFT_GL; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.08, 620);
    camera.rotation.order = "YXZ";
    audio = new FX.Audio();
    updateLoader(0.02);
    ML.load("models/", updateLoader).then(function () { bootWorld(); }).catch(loadFail);
  }
  boot();
})();
