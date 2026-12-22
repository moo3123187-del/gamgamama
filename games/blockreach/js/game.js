/* Blockreach — main game. First-person voxel sandbox: world, building, crafting,
   survival and UI. Uses js/world.js, js/audio.js and the local three.js engine. */
(function () {
  "use strict";
  var T = window.THREE, WD = window.BRWorld;
  if (!T || !WD) { var lt = document.getElementById("loaderTxt"); if (lt) lt.textContent = "Could not load the game engine."; return; }
  var B = WD.B, DEFS = WD.DEFS, ITEMS = WD.ITEM_DEFS, RECIPES = WD.RECIPES, ITEM_ORDER = WD.ITEM_ORDER;
  var SMELT = WD.SMELT, TIER_DEFS = WD.TIER_DEFS, ARMOR_DEFS = WD.ARMOR_DEFS, ARMOR_PIECES = WD.ARMOR_PIECES, ARMOR_ORDER = WD.ARMOR_ORDER;
  var TAU = Math.PI * 2;
  var $ = function (id) { return document.getElementById(id); };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function damp(a, b, l, dt) { return a + (b - a) * (1 - Math.exp(-l * dt)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function nowMs() { return performance.now(); }
  function mk(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  var D = {
    app: $("app"), canvas: $("game"), hud: $("hud"), waterTint: $("waterTint"), hurtFlash: $("hurtFlash"), sunWash: $("sunWash"),
    dayCard: document.querySelector(".dayCard"), dayBadge: $("dayBadge"), clockTime: $("clockTime"), phaseTxt: $("phaseTxt"),
    guideCount: $("guideCount"), guideList: $("guideList"), hearts: $("hearts"), muteBtn: $("muteBtn"), pauseBtn: $("pauseBtn"),
    breakRing: $("breakRing"), targetLabel: $("targetLabel"), mouseHint: $("mouseHint"), banner: $("banner"), bannerSmall: $("bannerSmall"), bannerBig: $("bannerBig"),
    pickupFeed: $("pickupFeed"), hotbar: $("hotbar"), itemName: $("itemName"),
    touchUI: $("touchUI"), stickBase: $("stickBase"), stickKnob: $("stickKnob"), tMine: $("tMine"), tPlace: $("tPlace"), tJump: $("tJump"), tInv: $("tInv"),
    titleScreen: $("titleScreen"), titleMute: $("titleMute"), btnNew: $("btnNew"), btnContinue: $("btnContinue"), btnContinueTxt: $("btnContinueTxt"), btnHow: $("btnHow"), titleSaveLine: $("titleSaveLine"), titleSeed: $("titleSeed"),
    introCard: $("introCard"), introKicker: $("introKicker"), introTitle: $("introTitle"), introSub: $("introSub"), introSkip: $("introSkip"),
    howScreen: $("howScreen"), howClose: $("howClose"), howDone: $("howDone"),
    pauseScreen: $("pauseScreen"), pauseTag: $("pauseTag"), pauseDay: $("pauseDay"), pauseMined: $("pauseMined"), pausePlaced: $("pausePlaced"),
    resumeBtn: $("resumeBtn"), pauseHowBtn: $("pauseHowBtn"), qualityBtn: $("qualityBtn"), newFromPause: $("newFromPause"), quitBtn: $("quitBtn"),
    invScreen: $("invScreen"), invSlotNum: $("invSlotNum"), invClose: $("invClose"), packGrid: $("packGrid"), packEmpty: $("packEmpty"), craftList: $("craftList"),
    deadScreen: $("deadScreen"), deadDays: $("deadDays"), deadMined: $("deadMined"), deadKills: $("deadKills"), respawnBtn: $("respawnBtn"), deadQuitBtn: $("deadQuitBtn"),
    loader: $("loader"), loaderTxt: $("loaderTxt"),
    armor: $("armor"), hunger: $("hunger"), breath: $("breath"), xpFill: $("xpFill"), xpLevel: $("xpLevel"), modeChip: $("modeChip"),
    bossBar: $("bossBar"), bossName: $("bossName"), bossFill: $("bossFill"), toastWrap: $("toastWrap"),
    newScreen: $("newScreen"), newClose: $("newClose"), newCancel: $("newCancel"), newStart: $("newStart"), modeSurvival: $("modeSurvival"), modeCreative: $("modeCreative"), seedInput: $("seedInput"),
    advScreen: $("advScreen"), advList: $("advList"), advCount: $("advCount"), advClose: $("advClose"), advDone: $("advDone"), pauseAdvBtn: $("pauseAdvBtn"), pauseModeBtn: $("pauseModeBtn"),
    winScreen: $("winScreen"), winDays: $("winDays"), winMined: $("winMined"), winKills: $("winKills"), winAdv: $("winAdv"), winKeep: $("winKeep"), winTitle: $("winTitle"),
    deadKicker: $("deadKicker"), deadTag: $("deadTag"), tFly: $("tFly"),
    armorRow: $("armorRow"), armorHint: $("armorHint"), chestPanel: $("chestPanel"), chestGrid: $("chestGrid"), craftTabs: $("craftTabs"), smeltStatus: $("smeltStatus"), creativeGrid: $("creativeGrid"),
    effects: $("effects"), tradeScreen: $("tradeScreen"), tradeKicker: $("tradeKicker"), tradeTitle: $("tradeTitle"), tradeTag: $("tradeTag"), tradeEmeralds: $("tradeEmeralds"), tradeList: $("tradeList"), tradeClose: $("tradeClose"), tradeDone: $("tradeDone")
  };
  var floatLayer = mk("div"); floatLayer.id = "floatLayer"; D.app.appendChild(floatLayer);

  var QS = new URLSearchParams(location.search);
  var IS_TOUCH = QS.get("touch") === "1" ? true : QS.get("touch") === "0" ? false :
    !!((window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || (("ontouchstart" in window) && navigator.maxTouchPoints > 0));
  var SAVE_KEY = "arcade.blockreach.v1", BEST_KEY = "arcade.blockreach.best.v1", QUALITY_KEY = "arcade.blockreach.quality", MUTE_KEY = "ug.mute";
  var TITLE_SEED = 0x5EEDB10C;
  var DAY_LENGTH = 360, MAX_HP = 20, MAX_HUNGER = 20, MAX_BREATH = 15, REACH = 6.0, EYE = 1.62, HALF_W = 0.3, P_HEIGHT = 1.8;
  var P_MAX = 170;

  /* ---------------------------------------------------------------- state */
  var mode = "loading", ready = false, howReturn = "title", loaderTimer = 0, titleAngle = 1.12;
  var intro = { active: false, t: 0, dur: 2.8, isNew: true };
  var TITLE_TIME = 0.30, INTRO_TIME = 0.30;
  var world = null, atlas = null, icons = null;
  var inv = {}, hotbar = [null, null, null, null, null, null, null, null, null], sel = 0;
  var stats = { mined: 0, placed: 0, kills: 0 };
  var flags = { wood: false, craftedBench: false, craftedPick: false, torched: false, survivedNight: false, iron: false, ember: false, void: false, dragon: false, bench: false, night: false, bronze: false, steel: false, hydraDead: false };
  var day = 1, dayTime = 0.08, worldTime = 0, lastNightFlag = false, lastClockStr = "", lastDayBadge = "";
  var dims = { overworld: null, ember: null, void: null }, dimName = "overworld", worldMode = "survival";
  var armor = { head: null, chest: null, legs: null, feet: null }, armorDur = { head: 0, chest: 0, legs: 0, feet: 0 }, toolUse = {};
  var chests = {}, openChest = null, adv = {}, smelts = [], dragon = null, projectiles = [], portalT = 0, portalCd = 0, lastOverworld = null, deathCause = "", victoryT = -1;
  var newMode = "survival", invTab = "craft", craftFilter = "all", lastSpaceTap = 0, hungerDrain = 0, starveT = 0, drownT = 0, lavaT = 0, cropCoords = [];
  var kegs = [], saplings = [];
  var quality = "high", pDirty = false, skyPaintKey = "", mobGeoCache = {}, prewarmed = false;
  var keys = {}, lmb = false, mouseDown = false, dragButton = -1, drag = null, isLocked = false, ignoreLockLoss = false;
  var touch = { moveX: 0, moveY: 0, stickId: null, lookId: null, lookX: 0, lookY: 0, jump: false, mine: false };
  var target = null, mining = { key: "", progress: 0, time: 1, block: 0 }, swing = 0, equipDip = 0, attackCd = 0, placeCd = 0, warnT = 0, warnKey = "";
  var bannerT = 0, saveTimer = 0, mouseHintOn = false, downT = 0, pendMine = false;
  var player = { x: 48.5, y: 26, z: 49.5, vx: 0, vy: 0, vz: 0, yaw: -0.85, pitch: -0.06, onGround: false, inWater: false, eyeInWater: false, inLava: false,
    hp: MAX_HP, hunger: MAX_HUNGER, breath: MAX_BREATH, xp: 0, level: 0, burnT: 0, flying: false, entitle: 0, fx: { strength: 0, swift: 0, fireres: 0, breath: 0, regen: 0, haste: 0, nightsight: 0 },
    hurtT: 0, iframe: 0, regenAcc: 0, stepDist: 0, bobT: 0, moving: 0, coyote: 0, jumpQ: 0, flash: 0, shake: 0, fallStart: null,
    spawn: null };
  var audio = window.BRAudio.create();
  var mobs = [], spawnTimer = 2.0, mobSeq = 0;
  /* village, enchanting, brewing, fishing, contraptions and weather state */
  var npcList = [], npcAim = null, tradeOpen = null, stationMode = "craft", enchOffers = { key: "", list: [] }, brews = [], enchants = {};
  var mech = { pistons: {}, powerDoors: {}, extended: {} }, activePlate = null, plateClock = 0;
  var fishing = { active: false, state: "idle", x: 0, y: 0, z: 0, t: 0, bite: 0, bob: null, line: null, bx: 0, by: 0, bz: 0 };
  var rainOn = false, rainMesh = null, rainDrops = [], rainT = 0, rainDay = -1, thunderT = 10;
  var npcGeo = {};

  /* ---------------------------------------------------------------- three.js stage */
  var renderer, scene, camera, viewScene, viewCamera, viewRoot, viewItem = null, viewKey = "", viewPoseCur = { x: .5, y: -.42, z: -.82, rx: .1, ry: .4, rz: 0, s: 1 }, viewPoseTgt = { x: .5, y: -.42, z: -.82, rx: .1, ry: .4, rz: 0, s: 1 };
  var viewCache = {}, viewMatCache = {};
  var chunkGroup, matOpaque, matTrans, matTorch, matWater, matLava, chunks = [];
  var hemi, sunLight, ambLight, sky, skyTexCv, skyTex, stars, sunSprite, moonSprite, clouds, cloudSeeds = [], cloudDummy;
  var selBox, ghostBox, crackMesh, crackTextures = [], crackStage = 0;
  var pMesh, pDummy, ps = [], pCursor = 0, pColorDirty = false;
  var floatTexts = [], tmpV = new T.Vector3(), tmpV2 = new T.Vector3(), tmpColor = new T.Color(), tmpColor2 = new T.Color(), tmpColor3 = new T.Color();
  var skyDir = new T.Vector3(), skyInfo = { dayF: 1, tw: 0, night: false, sunY: 1 };
  var torchList = [], torchLights = [];
  var COL = {
    dayTop: new T.Color(0x2f70d0), dayHor: new T.Color(0xa7d8f5), dayBot: new T.Color(0x5a94bd),
    nightTop: new T.Color(0x060b20), nightHor: new T.Color(0x1b2c55), nightBot: new T.Color(0x0a1428),
    setHor: new T.Color(0xff9558), setTop: new T.Color(0x6d5ea6),
    dHemiSky: new T.Color(0xd9eeff), dHemiGnd: new T.Color(0x7a6d4b), nHemiSky: new T.Color(0x627bb2), nHemiGnd: new T.Color(0x30384c),
    dCloud: new T.Color(0xffffff), nCloud: new T.Color(0x3a4a78), sunDay: new T.Color(0xfff3dc), sunSet: new T.Color(0xffb06a), waterFog: new T.Color(0x195a82)
  };

  function makeGlowTexture(inner, outer, size) {
    var c = document.createElement("canvas"); c.width = c.height = size || 128; var g = c.getContext("2d");
    var gr = g.createRadialGradient(c.width / 2, c.height / 2, 0, c.width / 2, c.height / 2, c.width / 2);
    gr.addColorStop(0, inner); gr.addColorStop(0.45, outer); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    var t = new T.CanvasTexture(c); t.needsUpdate = true; return t;
  }
  function makeWaterTexture() {
    var c = document.createElement("canvas"); c.width = c.height = 64; var g = c.getContext("2d");
    g.fillStyle = "#2f7cc0"; g.fillRect(0, 0, 64, 64);
    for (var y = 0; y < 64; y++) for (var x = 0; x < 64; x++) {
      var wv = Math.sin((x + y * 2.2) * 0.26) + Math.sin(x * 0.17 - y * 0.31) + Math.sin((x - y) * 0.14);
      if (wv > 1.25) g.fillStyle = "rgba(168,226,250,0.72)";
      else if (wv > 0.85) g.fillStyle = "rgba(110,190,236,0.55)";
      else if (wv < -1.35) g.fillStyle = "rgba(22,78,142,0.55)";
      else continue;
      g.fillRect(x, y, 1, 1);
    }
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 1); t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; t.generateMipmaps = false;
    t.colorSpace = T.SRGBColorSpace || undefined; t.needsUpdate = true; return t;
  }
  function makeMoonTexture() {
    var c = document.createElement("canvas"); c.width = c.height = 96; var g = c.getContext("2d");
    g.clearRect(0, 0, 96, 96);
    var halo = g.createRadialGradient(48, 48, 18, 48, 48, 48); halo.addColorStop(0, "rgba(190,215,255,.35)"); halo.addColorStop(1, "rgba(190,215,255,0)");
    g.fillStyle = halo; g.fillRect(0, 0, 96, 96);
    g.fillStyle = "#e8f0ff"; g.beginPath(); g.arc(48, 48, 25, 0, TAU); g.fill();
    g.fillStyle = "#c7d4ef"; [[40, 41, 6], [56, 53, 4], [50, 34, 3], [38, 56, 3]].forEach(function (c2) { g.beginPath(); g.arc(c2[0], c2[1], c2[2], 0, TAU); g.fill(); });
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace || undefined; t.needsUpdate = true; return t;
  }

  function makeSunTexture() {
    var c = document.createElement("canvas"); c.width = c.height = 256; var g = c.getContext("2d");
    var gr = g.createRadialGradient(128, 128, 8, 128, 128, 126);
    gr.addColorStop(0, "rgba(255,254,244,1)"); gr.addColorStop(0.18, "rgba(255,247,214,1)");
    gr.addColorStop(0.27, "rgba(255,226,164,0.95)"); gr.addColorStop(0.4, "rgba(255,170,104,0.28)");
    gr.addColorStop(0.62, "rgba(255,130,86,0.07)"); gr.addColorStop(1, "rgba(255,110,70,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace || undefined; t.needsUpdate = true; return t;
  }
  function makeButterflyTexture() {
    var c = document.createElement("canvas"); c.width = c.height = 32; var g = c.getContext("2d");
    g.clearRect(0, 0, 32, 32);
    function wing(flip) {
      g.save(); if (flip) { g.translate(32, 0); g.scale(-1, 1); }
      g.fillStyle = "#ffffff";
      g.beginPath(); g.moveTo(15, 16); g.bezierCurveTo(11, 5, 1, 3, 2, 11); g.bezierCurveTo(2, 15, 8, 17, 15, 17); g.fill();
      g.beginPath(); g.moveTo(15, 17); g.bezierCurveTo(9, 19, 4, 24, 8, 28); g.bezierCurveTo(12, 30, 15, 23, 15, 18); g.fill();
      g.fillStyle = "rgba(30,30,40,.55)"; g.beginPath(); g.arc(7, 10, 1.6, 0, TAU); g.arc(9, 23, 1.4, 0, TAU); g.fill();
      g.restore();
    }
    wing(false); wing(true);
    g.fillStyle = "#2a2230"; g.fillRect(15, 11, 2, 12);
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace || undefined; t.needsUpdate = true; return t;
  }
  function makeBirdTexture() {
    var c = document.createElement("canvas"); c.width = 32; c.height = 16; var g = c.getContext("2d");
    g.clearRect(0, 0, 32, 16);
    g.strokeStyle = "#1b2433"; g.lineWidth = 2.2; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(2, 8); g.quadraticCurveTo(9, 2, 16, 8); g.quadraticCurveTo(23, 2, 30, 8); g.stroke();
    g.lineWidth = 2.6; g.beginPath(); g.moveTo(14, 8); g.lineTo(16, 9); g.lineTo(18, 8); g.stroke();
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace || undefined; t.needsUpdate = true; return t;
  }
  var fireflies = null, fireSeeds = [], butterflies = null, flySeeds = [], birds = null, birdSeeds = [];
  var CLOUD_PUFFS = 3, CLOUD_N = 24;
  function buildSky() {
    /* gradient dome from a tiny canvas texture (no custom shader) */
    skyTexCv = document.createElement("canvas"); skyTexCv.width = 4; skyTexCv.height = 256;
    skyTex = new T.CanvasTexture(skyTexCv); skyTex.colorSpace = T.SRGBColorSpace || undefined; skyTex.needsUpdate = true;
    sky = new T.Mesh(new T.SphereGeometry(340, 24, 14), new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, depthWrite: false, fog: false }));
    sky.renderOrder = -100; sky.frustumCulled = false; scene.add(sky);

    var sg = new T.BufferGeometry(), sp = [];
    var rs = WD.mulberry32(99173);
    for (var i = 0; i < 420; i++) {
      var a = rs() * TAU, e = 0.06 + rs() * 1.45, r = 300;
      sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
    }
    sg.setAttribute("position", new T.Float32BufferAttribute(sp, 3));
    stars = new T.Points(sg, new T.PointsMaterial({ color: 0xe8f1ff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    stars.frustumCulled = false; stars.renderOrder = -90; scene.add(stars);

    sunSprite = new T.Sprite(new T.SpriteMaterial({ map: makeSunTexture(), transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
    sunSprite.scale.set(46, 46, 1); sunSprite.renderOrder = -80; scene.add(sunSprite);
    moonSprite = new T.Sprite(new T.SpriteMaterial({ map: makeMoonTexture(), transparent: true, depthWrite: false, fog: false }));
    moonSprite.scale.set(44, 44, 1); moonSprite.renderOrder = -80; scene.add(moonSprite);

    /* soft puffy clouds: a few low-poly blobs per cloud in one instanced draw */
    var cloudMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.86, depthWrite: false, fog: false });
    clouds = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), cloudMat, CLOUD_N * CLOUD_PUFFS);
    clouds.frustumCulled = false; cloudDummy = new T.Object3D();
    var rc = WD.mulberry32(77123);
    for (var k = 0; k < CLOUD_N; k++) cloudSeeds.push({ x: (rc() - 0.5) * 230, z: (rc() - 0.5) * 230, y: 46 + rc() * 15, sx: 9 + rc() * 15, sy: 1.9 + rc() * 2.2, sz: 6 + rc() * 8, lamp: rc() });
    for (var ci = 0; ci < CLOUD_N * CLOUD_PUFFS; ci++) { cloudDummy.position.set(0, -100, 0); cloudDummy.scale.set(0.001, 0.001, 0.001); cloudDummy.updateMatrix(); clouds.setMatrixAt(ci, cloudDummy.matrix); }
    clouds.instanceMatrix.needsUpdate = true; scene.add(clouds);

    /* fireflies: soft glowing points that drift around the camera at dusk and night */
    var ffGeo = new T.BufferGeometry(), ffPos = new Float32Array(54 * 3);
    var rf = WD.mulberry32(4411);
    for (var f = 0; f < 54; f++) fireSeeds.push({ a: rf() * TAU, r: 3 + rf() * 13, h: rf() * 4.2 - 0.8, sp: 0.25 + rf() * 0.5, ph: rf() * TAU, bob: 0.3 + rf() * 0.5 });
    ffGeo.setAttribute("position", new T.BufferAttribute(ffPos, 3));
    fireflies = new T.Points(ffGeo, new T.PointsMaterial({ map: makeGlowTexture("rgba(240,255,180,1)", "rgba(180,255,110,.5)", 64), size: 0.17, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, color: 0xd8ff8a, fog: false }));
    fireflies.frustumCulled = false; fireflies.renderOrder = 5; scene.add(fireflies);

    /* daytime butterflies around the player and a few high circling birds */
    butterflies = new T.InstancedMesh(new T.PlaneGeometry(0.34, 0.24), new T.MeshBasicMaterial({ map: makeButterflyTexture(), transparent: true, alphaTest: 0.25, side: T.DoubleSide, depthWrite: false }), 20);
    butterflies.frustumCulled = false; var rb = WD.mulberry32(8812);
    for (var bi2 = 0; bi2 < 20; bi2++) { flySeeds.push({ x: (rb() - 0.5) * 26, z: (rb() - 0.5) * 26, y: 0.7 + rb() * 1.4, ph: rb() * TAU, sp: 0.5 + rb() * 0.7, r: 1 + rb() * 2.6, col: [0xffd166, 0xff8fb1, 0x8fd3ff, 0xffffff, 0xc6f28a][bi2 % 5] }); butterflies.setColorAt(bi2, tmpColor.setHex(flySeeds[bi2].col)); }
    if (butterflies.instanceColor) butterflies.instanceColor.needsUpdate = true;
    butterflies.visible = false; scene.add(butterflies);
    birds = new T.InstancedMesh(new T.PlaneGeometry(1.7, 0.8), new T.MeshBasicMaterial({ map: makeBirdTexture(), transparent: true, alphaTest: 0.2, side: T.DoubleSide, depthWrite: false, fog: false }), 8);
    birds.frustumCulled = false; var rbd = WD.mulberry32(3319);
    for (var bj = 0; bj < 8; bj++) birdSeeds.push({ a: rbd() * TAU, r: 26 + rbd() * 26, y: 34 + rbd() * 12, sp: 0.05 + rbd() * 0.05, ph: rbd() * TAU, flap: 3 + rbd() * 2 });
    birds.visible = false; scene.add(birds);
  }

  function paintSkyGradient() {
    var k = skyInfo.top.getHexString() + skyInfo.hor.getHexString() + skyInfo.bot.getHexString();
    if (k === skyPaintKey) return;
    skyPaintKey = k;
    var g = skyTexCv.getContext("2d");
    var gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#" + tmpColor.copy(skyInfo.top).getHexString());
    gr.addColorStop(0.46, "#" + tmpColor.copy(skyInfo.hor).getHexString());
    gr.addColorStop(0.54, "#" + tmpColor.copy(skyInfo.hor).getHexString());
    gr.addColorStop(1, "#" + tmpColor.copy(skyInfo.bot).getHexString());
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256); skyTex.needsUpdate = true;
  }

  function updateSky(cx, cy, cz, timeOverride) {
    var special = (mode === "title" || mode === "loading") ? null : (dimName === "ember" ? "ember" : dimName === "void" ? "void" : null);
    if (special) {
      var spEyeWet = mode === "playing" && player.eyeInWater;
      var spEmber = special === "ember";
      var spTop = skyInfo.top = (skyInfo.top || new T.Color()).setHex(spEmber ? 0x280a08 : 0x07051a);
      var spHor = skyInfo.hor = (skyInfo.hor || new T.Color()).setHex(spEmber ? 0x7a2412 : 0x231347);
      var spBot = skyInfo.bot = (skyInfo.bot || new T.Color()).setHex(spEmber ? 0x1a0605 : 0x04030c);
      skyInfo.dayF = spEmber ? 0.1 : 0.04; skyInfo.tw = 0; skyInfo.night = true; skyInfo.sunY = -1;
      paintSkyGradient();
      sky.position.set(cx, cy, cz); stars.position.set(cx, cy, cz);
      if (spEyeWet) {
        sky.visible = false; stars.visible = false; sunSprite.visible = false; moonSprite.visible = false; clouds.visible = false;
        scene.fog.color.setHex(spEmber ? 0x5a1a0a : 0x1a1038); scene.fog.near = 0.4; scene.fog.far = quality === "low" ? 18 : 26;
        renderer.setClearColor(scene.fog.color);
      } else {
        sky.visible = true; clouds.visible = false; stars.visible = !spEmber; stars.material.opacity = spEmber ? 0 : 0.85;
        sunSprite.visible = false; moonSprite.visible = false;
        scene.fog.color.copy(spHor); scene.fog.near = spEmber ? 5 : 9; scene.fog.far = quality === "low" ? 34 : (spEmber ? 56 : 68);
        renderer.setClearColor(spHor);
      }
      hemi.color.setHex(spEmber ? 0xffb08a : 0xc4b6ff); hemi.groundColor.setHex(spEmber ? 0x5a1c10 : 0x241848); hemi.intensity = spEmber ? 0.88 : 0.95;
      ambLight.intensity = spEmber ? 0.44 : 0.44;
      sunLight.intensity = 0; sunLight.castShadow = false;
      for (var stl = 0; stl < torchLights.length; stl++) torchLights[stl].intensity = 0;
      fireflies.visible = false; butterflies.visible = false; birds.visible = false;
      D.sunWash.style.opacity = spEyeWet ? "0" : (spEmber ? "0.34" : "0.2");
      return;
    }
    var tt = timeOverride != null ? timeOverride : (mode === "title" || mode === "loading" ? TITLE_TIME : dayTime);
    var a = tt * TAU, sx = Math.cos(a) * 0.86, sy = Math.sin(a), sz = 0.36, sl = Math.sqrt(sx * sx + sy * sy + sz * sz);
    skyDir.set(sx / sl, sy / sl, sz / sl);
    var dayF = smoothstep(-0.08, 0.22, skyDir.y);
    var tw = (1 - smoothstep(0.02, 0.36, Math.abs(skyDir.y))) * (skyDir.y > -0.32 ? 1 : 0);
    var night = dayTime >= 0.5 || dayTime < 0;
    skyInfo.dayF = dayF; skyInfo.tw = tw; skyInfo.night = night; skyInfo.sunY = skyDir.y;
    var top = skyInfo.top = (skyInfo.top || new T.Color()).copy(COL.nightTop).lerp(COL.dayTop, dayF).lerp(COL.setTop, tw * 0.3);
    var hor = skyInfo.hor = (skyInfo.hor || new T.Color()).copy(COL.nightHor).lerp(COL.dayHor, dayF).lerp(COL.setHor, tw * 0.8);
    var bot = skyInfo.bot = (skyInfo.bot || new T.Color()).copy(COL.nightBot).lerp(COL.dayBot, dayF).lerp(COL.setHor, tw * 0.3);
    paintSkyGradient();

    sky.position.set(cx, cy, cz); stars.position.set(cx, cy, cz);
    var eyeWet = mode === "playing" && player.eyeInWater;
    if (eyeWet) {
      sky.visible = false; stars.visible = false; sunSprite.visible = false; moonSprite.visible = false; clouds.visible = false;
      scene.fog.color.copy(COL.waterFog); scene.fog.near = 0.4; scene.fog.far = quality === "low" ? 18 : 27;
      renderer.setClearColor(COL.waterFog);
    } else {
      sky.visible = true; clouds.visible = true; stars.visible = true;
      var wide = mode === "title" || mode === "loading" || mode === "intro";
      scene.fog.color.copy(hor); scene.fog.near = wide ? 34 : (quality === "low" ? 16 : 30); scene.fog.far = wide ? 165 : (quality === "low" ? 48 : 80);
      renderer.setClearColor(hor);
      stars.material.opacity = clamp((1 - dayF * 1.7) * 0.95, 0, 0.95);
      sunSprite.position.set(cx + skyDir.x * 290, cy + skyDir.y * 290, cz + skyDir.z * 290);
      sunSprite.material.opacity = clamp(dayF + tw * 0.6, 0, 1);
      sunSprite.visible = !wide && sunSprite.material.opacity > 0.02 && skyDir.y > -0.2;
      sunSprite.scale.setScalar(34 + tw * 16);
      moonSprite.position.set(cx - skyDir.x * 290, cy - skyDir.y * 290, cz - skyDir.z * 290);
      moonSprite.material.opacity = clamp(1 - dayF * 1.35, 0, 1) * (skyDir.y < 0.2 ? 1 : 0.4);
      moonSprite.visible = moonSprite.material.opacity > 0.02;
    }
    /* lights */
    hemi.color.copy(COL.nHemiSky).lerp(COL.dHemiSky, dayF);
    hemi.groundColor.copy(COL.nHemiGnd).lerp(COL.dHemiGnd, dayF);
    hemi.intensity = 0.6 + 0.15 * dayF;
    ambLight.intensity = 0.15 + 0.03 * dayF;
    sunLight.color.copy(COL.sunSet).lerp(COL.sunDay, smoothstep(0.06, 0.42, skyDir.y));
    sunLight.intensity = 0.06 + 0.66 * dayF;
    sunLight.castShadow = quality === "high" && dayF > 0.12;
    if (mode === "playing" && player.fx && player.fx.nightsight > 0 && !eyeWet) { hemi.intensity = Math.max(hemi.intensity, 0.92); ambLight.intensity = Math.max(ambLight.intensity, 0.36); sunLight.intensity = Math.max(sunLight.intensity, 0.34); }
    sunLight.target.position.set(cx, cy - 1.0, cz);
    sunLight.position.set(cx + skyDir.x * 80, cy + Math.max(0.16, skyDir.y) * 80, cz + skyDir.z * 80);
    sunLight.target.updateMatrixWorld();
    /* clouds */
    clouds.material.color.copy(COL.nCloud).lerp(COL.dCloud, dayF).lerp(COL.setHor, tw * 0.38);
    clouds.material.opacity = eyeWet ? 0 : (quality === "low" ? 0.42 : 0.72);
    for (var i = 0; i < cloudSeeds.length; i++) {
      var c = cloudSeeds[i], wrap = 230;
      var wx = c.x + worldTime * (1.1 + c.lamp * 0.6);
      wx = ((wx - cx + wrap * 0.5) % wrap + wrap) % wrap - wrap * 0.5 + cx;
      var bobC = Math.sin(worldTime * 0.08 + c.lamp * 6) * 0.7;
      for (var pf = 0; pf < CLOUD_PUFFS; pf++) {
        var px2 = wx + (pf - (CLOUD_PUFFS - 1) / 2) * c.sx * 0.5;
        cloudDummy.position.set(px2, c.y + bobC + (pf % 2 ? c.sy * 0.34 : 0) + (pf === 1 ? c.sy * 0.22 : 0), cz + c.z + ((pf * 37) % 3 - 1) * c.sz * 0.32);
        cloudDummy.rotation.set(0, c.lamp * 3 + pf, 0);
        cloudDummy.scale.set(c.sx * 0.56, c.sy * (pf % 2 ? 0.92 : 1.12), c.sz * 0.62);
        cloudDummy.updateMatrix(); clouds.setMatrixAt(i * CLOUD_PUFFS + pf, cloudDummy.matrix);
      }
    }
    clouds.instanceMatrix.needsUpdate = true;
    /* torch light pool */
    for (var tl = 0; tl < torchLights.length; tl++) {
      var light = torchLights[tl]; light.intensity = 0;
      if (quality === "low" || eyeWet) continue;
      var p = findTorch(tl === 0 ? 0 : 1, light.userData.skip || null);
      if (!p) continue;
      light.userData.skip = p;
      light.position.set(p.x + 0.5, p.y + (p.f ? 1.0 : 0.72), p.z + 0.5);
      var dd = Math.hypot(p.x + 0.5 - cx, p.z + 0.5 - cz);
      light.intensity = (0.32 + (1 - dayF) * 1.35) * clamp(1 - dd / 13, 0, 1) * (0.93 + 0.07 * Math.sin(worldTime * 9 + p.x));
    }
    D.sunWash.style.opacity = ((mode === "playing" || mode === "intro") && !eyeWet) ? (tw * 0.55).toFixed(2) : "0";
    if (rainOn && mode !== "title" && mode !== "loading" && !eyeWet) {
      hemi.intensity *= 0.72; ambLight.intensity *= 0.9; sunLight.intensity *= 0.45;
      scene.fog.color.multiplyScalar(0.78); renderer.setClearColor(scene.fog.color);
      scene.fog.far = Math.min(scene.fog.far, 62);
      clouds.material.opacity = 0.92;
      D.sunWash.style.opacity = "0";
    }

    /* fireflies at dusk/night and around the golden-hour title, butterflies by day, birds above */
    var nightF = clamp(1 - dayF * 1.7, 0, 1);
          var titleF = (mode === "title" || mode === "loading") ? 0.6 : 0;
    var ffA = Math.max(nightF, titleF) * (eyeWet ? 0 : 1);
    fireflies.material.opacity = ffA * 0.95;
    fireflies.visible = ffA > 0.03;
    if (fireflies.visible) {
      var fa = fireflies.geometry.attributes.position.array;
      for (var fi = 0; fi < fireSeeds.length; fi++) {
        var fs = fireSeeds[fi], an = fs.a + worldTime * fs.sp;
        fa[fi * 3] = cx + Math.cos(an) * fs.r * 0.72 - Math.sin(an * 0.6) * 2.2;
        fa[fi * 3 + 1] = cy + fs.h * 0.7 + Math.sin(worldTime * 0.9 + fs.ph) * fs.bob;
        fa[fi * 3 + 2] = cz + Math.sin(an) * fs.r * 0.72 + Math.cos(an * 0.5) * 2.2;
      }
      fireflies.geometry.attributes.position.needsUpdate = true;
    }
    var showBugs = !eyeWet && dayF > 0.5;
    butterflies.visible = showBugs;
    if (showBugs) {
      for (var fb = 0; fb < flySeeds.length; fb++) {
        var fl = flySeeds[fb], ft = worldTime * fl.sp + fl.ph;
        cloudDummy.position.set(cx + fl.x * 0.6 + Math.cos(ft) * fl.r, cy - 1.05 + Math.sin(ft * 2.3) * 0.45 + fl.y * 0.32, cz + fl.z * 0.6 + Math.sin(ft * 1.3) * fl.r);
        cloudDummy.rotation.set(0.15 * Math.sin(ft * 3), -ft * 0.45 + 1.57, 0.2 * Math.cos(ft * 2));
        cloudDummy.scale.set(0.3 + Math.abs(Math.sin(worldTime * 15 + fl.ph)) * 0.9, 1, 1);
        cloudDummy.updateMatrix(); butterflies.setMatrixAt(fb, cloudDummy.matrix);
      }
      butterflies.instanceMatrix.needsUpdate = true;
    }
    birds.visible = !eyeWet;
    if (birds.visible) {
      for (var bk = 0; bk < birdSeeds.length; bk++) {
        var bd2 = birdSeeds[bk], ba = bd2.a + worldTime * bd2.sp;
        cloudDummy.position.set(48 + Math.cos(ba) * bd2.r, bd2.y + Math.sin(worldTime * 0.5 + bd2.ph) * 1.6, 49 + Math.sin(ba) * bd2.r);
        cloudDummy.rotation.set(0, -ba, 0);
        cloudDummy.scale.set(1.1, 0.35 + Math.abs(Math.sin(worldTime * bd2.flap + bd2.ph)) * 0.8, 1);
        cloudDummy.updateMatrix(); birds.setMatrixAt(bk, cloudDummy.matrix);
      }
      birds.instanceMatrix.needsUpdate = true;
    }
  }
  function findTorch(slot, skip) {
    var best = null, bd = 1e9, px = player.x, pz = player.z;
    for (var i = 0; i < torchList.length; i++) {
      var t = torchList[i];
      if (t === skip) continue;
      var d = (t.x - px) * (t.x - px) + (t.z - pz) * (t.z - pz);
      if (d < 196 && d < bd) { bd = d; best = t; }
    }
    return best;
  }

  function initThree() {
    /* Probe for a software rasterizer first: MSAA (antialias) is very costly there. */
    var softGL = false;
    try {
      var pc = document.createElement("canvas"), pgl = pc.getContext("webgl") || pc.getContext("experimental-webgl");
      if (pgl) { var pext = pgl.getExtension("WEBGL_debug_renderer_info"), prn = pext ? pgl.getParameter(pext.UNMASKED_RENDERER_WEBGL) : ""; softGL = /swiftshader|llvmpipe|softpipe|software/i.test(String(prn)); var plose = pgl.getExtension("WEBGL_lose_context"); if (plose) plose.loseContext(); }
    } catch (e) {}
    renderer = new T.WebGLRenderer({ canvas: D.canvas, antialias: !softGL, powerPreference: "high-performance" });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
    scene = new T.Scene(); scene.fog = new T.Fog(0x9fd3f2, 30, 80);
    camera = new T.PerspectiveCamera(74, 1, 0.08, 500); camera.rotation.order = "YXZ"; scene.add(camera);
    hemi = new T.HemisphereLight(0xd9eeff, 0x7a6d4b, 0.72); scene.add(hemi);
    ambLight = new T.AmbientLight(0xffffff, 0.13); scene.add(ambLight);
    sunLight = new T.DirectionalLight(0xfff3dc, 0.7); sunLight.castShadow = quality === "high";
    sunLight.shadow.mapSize.set(1024, 1024); sunLight.shadow.camera.left = -36; sunLight.shadow.camera.right = 36;
    sunLight.shadow.camera.top = 36; sunLight.shadow.camera.bottom = -36; sunLight.shadow.camera.near = 1; sunLight.shadow.camera.far = 180;
    sunLight.shadow.bias = -0.0005; sunLight.shadow.normalBias = 0.035; scene.add(sunLight); scene.add(sunLight.target);
    buildSky(); buildDeco();
    for (var i = 0; i < 2; i++) { var pl = new T.PointLight(0xffb45c, 0, 9, 1.7); pl.userData.skip = null; if (quality === "high") scene.add(pl); torchLights.push(pl); }

    /* chunk materials */
    matOpaque = new T.MeshLambertMaterial({ map: atlas.texture, vertexColors: true, alphaTest: 0.45 });
    matTrans = new T.MeshLambertMaterial({ map: atlas.texture, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, alphaTest: 0.02, side: T.DoubleSide });
    matTorch = new T.MeshBasicMaterial({ map: atlas.texture, vertexColors: true, transparent: true, alphaTest: 0.3, side: T.DoubleSide, fog: true });
    matWater = new T.MeshLambertMaterial({ map: makeWaterTexture(), vertexColors: true, transparent: true, opacity: 0.84, depthWrite: false });
    matLava = new T.MeshBasicMaterial({ map: atlas.texture, vertexColors: true, fog: true });
    chunkGroup = new T.Group(); scene.add(chunkGroup);

    /* selection helpers */
    crackTextures = WD.makeCrackTextures();
    selBox = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.006, 1.006, 1.006)), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 }));
    selBox.visible = false; scene.add(selBox);
    ghostBox = new T.Mesh(new T.BoxGeometry(0.985, 0.985, 0.985), new T.MeshBasicMaterial({ color: 0x9ff2ff, transparent: true, opacity: 0.16, depthWrite: false }));
    ghostBox.visible = false; scene.add(ghostBox);
    crackMesh = new T.Mesh(new T.BoxGeometry(1.008, 1.008, 1.008), new T.MeshBasicMaterial({ map: crackTextures[0], transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    crackMesh.visible = false; scene.add(crackMesh);

    /* particles (one instanced mesh, computed on the CPU) */
    var pMat = new T.MeshBasicMaterial({ color: 0xffffff });
    pMesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), pMat, P_MAX);
    pMesh.frustumCulled = false; pDummy = new T.Object3D();
    for (var k = 0; k < P_MAX; k++) {
      ps.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: .1, grav: 16, drag: 0.5, home: false, rot: 0, spin: 0, r: 1, g: 1, b: 1 });
      pMesh.setColorAt(k, tmpColor.setHex(0xffffff)); pDummy.position.set(0, -100, 0); pDummy.scale.setScalar(0.0001); pDummy.updateMatrix(); pMesh.setMatrixAt(k, pDummy.matrix);
    }
    if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true; pMesh.instanceMatrix.needsUpdate = true; scene.add(pMesh);

    /* first person view-model scene */
    viewScene = new T.Scene(); viewCamera = new T.PerspectiveCamera(58, 1, 0.01, 10);
    viewScene.add(new T.HemisphereLight(0xffffff, 0x5a5748, 0.95));
    var vd = new T.DirectionalLight(0xffffff, 0.85); vd.position.set(-0.6, 1, 1.2); viewScene.add(vd);
    viewRoot = new T.Group(); viewRoot.visible = false; viewScene.add(viewRoot);

    /* quality preference */
    var storedQ = null; try { storedQ = localStorage.getItem(QUALITY_KEY); if (storedQ === "low" || storedQ === "high") quality = storedQ; } catch (e) {}
    var qq = QS.get("quality"); if (qq === "low" || qq === "high") quality = qq;
    /* software rasterizers get the fast path straight away; real GPUs start on High */
    if (!storedQ && !qq && softGL) { quality = "low"; perfDropped = true; }
    if (quality === "low") sunLight.castShadow = false;
    onResize(); window.addEventListener("resize", onResize);
    if (window.ResizeObserver) { try { new ResizeObserver(onResize).observe(D.app); } catch (e) {} }
  }

  function lowPixelRatio(w, h) {
    /* Low quality draws about 150k canvas pixels (about 0.41x on a 1180x760 desktop, 0.67x on a phone). */
    var dpr = window.devicePixelRatio || 1;
    return Math.min(dpr, Math.sqrt(150000 / Math.max(1, w * h)));
  }
  function onResize() {
    if (!renderer) return;
    var w = D.app.clientWidth || window.innerWidth || 1, h = D.app.clientHeight || window.innerHeight || 1;
    renderer.setPixelRatio(quality === "high" ? Math.min(window.devicePixelRatio || 1, 1.5) : lowPixelRatio(w, h));
    renderer.setSize(w, h, false);
    if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
    if (viewCamera) { viewCamera.aspect = w / h; viewCamera.updateProjectionMatrix(); }
  }
  function applyQuality(q) {
    quality = q === "low" ? "low" : "high";
    document.body.classList.toggle("q-low", quality === "low");
    document.body.classList.toggle("q-high", quality === "high");
    try { localStorage.setItem(QUALITY_KEY, quality); } catch (e) {}
    sunLight.castShadow = quality === "high" && skyInfo.dayF > 0.12;
    for (var i = 0; i < chunks.length; i++) { var ch = chunks[i]; if (ch.opaque) ch.opaque.castShadow = quality === "high"; }
    /* torch point lights only exist on High, so Low compiles a cheaper shader without point lights */
    for (var l = 0; l < torchLights.length; l++) {
      var pl = torchLights[l];
      if (quality === "high") { if (!pl.parent) scene.add(pl); } else if (pl.parent) scene.remove(pl);
    }
    if (matOpaque) { matOpaque.needsUpdate = true; if (matTrans) matTrans.needsUpdate = true; }
    for (var m = 0; m < mobs.length; m++) for (var k = 0; k < mobs[m].mats.length; k++) mobs[m].mats[k].needsUpdate = true;
    if (D.qualityBtn) D.qualityBtn.textContent = "Quality: " + (quality === "high" ? "High" : "Low");
    onResize();
  }
  function toggleQuality() { applyQuality(quality === "high" ? "low" : "high"); audio.sfx("click"); }

  /* ---------------------------------------------------------------- float texts, particles */
  function floatText(text, x, y, z, cls) {
    var el = mk("div", "floatTxt " + (cls || "")); el.textContent = text; floatLayer.appendChild(el);
    floatTexts.push({ el: el, x: x, y: y, z: z, life: 1.05, max: 1.05, rise: 0 });
    while (floatTexts.length > 16) { var old = floatTexts.shift(); if (old.el.parentNode) old.el.parentNode.removeChild(old.el); }
  }
  function updateFloatTexts(dt) {
    var w = D.app.clientWidth || innerWidth, h = D.app.clientHeight || innerHeight;
    for (var i = floatTexts.length - 1; i >= 0; i--) {
      var f = floatTexts[i]; f.life -= dt; f.rise += dt * 0.9;
      if (f.life <= 0) { if (f.el.parentNode) f.el.parentNode.removeChild(f.el); floatTexts.splice(i, 1); continue; }
      tmpV.set(f.x, f.y, f.z).project(camera);
      if (tmpV.z > 1 || tmpV.z < -1) { f.el.style.opacity = "0"; continue; }
      var sx = (tmpV.x * 0.5 + 0.5) * w, sy = (-tmpV.y * 0.5 + 0.5) * h - f.rise * 42;
      f.el.style.opacity = String(clamp(f.life / f.max * 1.7, 0, 1));
      f.el.style.transform = "translate(-50%,-50%) translate(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px)";
    }
  }
  function clearFloatTexts() { for (var i = 0; i < floatTexts.length; i++) if (floatTexts[i].el.parentNode) floatTexts[i].el.parentNode.removeChild(floatTexts[i].el); floatTexts.length = 0; }

  function spawnParticle(o) {
    var idx = -1;
    for (var i = 0; i < P_MAX; i++) { var j = (pCursor + i) % P_MAX; if (ps[j].life <= 0) { idx = j; pCursor = (j + 1) % P_MAX; break; } }
    if (idx < 0) { idx = pCursor % P_MAX; pCursor = (idx + 1) % P_MAX; }
    var p = ps[idx], col = tmpColor.setHex(o.color == null ? 0xffffff : o.color);
    p.life = p.max = o.life || 0.6; p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
    p.size = o.size || 0.09; p.grav = o.grav == null ? 16 : o.grav; p.drag = o.drag == null ? 0.6 : o.drag;
    p.home = !!o.home; p.rot = Math.random() * 6; p.spin = (Math.random() - 0.5) * 8; p.r = col.r; p.g = col.g; p.b = col.b;
    pMesh.setColorAt(idx, col); pColorDirty = true; pDirty = true;
  }
  var BLOCK_COLORS = {};
  BLOCK_COLORS[B.GRASS] = [0x79b649, 0x845535, 0x5f9c34]; BLOCK_COLORS[B.DIRT] = [0x845535, 0x966744, 0x6f472c];
  BLOCK_COLORS[B.STONE] = [0x878e94, 0x6f757c, 0x9aa1a7]; BLOCK_COLORS[B.COBBLE] = [0x7c838a, 0x5e646b, 0x98a0a6];
  BLOCK_COLORS[B.SAND] = [0xdfcc8e, 0xceb877, 0xe8d79d]; BLOCK_COLORS[B.LOG] = [0x6f4d2f, 0x9a6f45, 0x56391f];
  BLOCK_COLORS[B.LEAVES] = [0x3d7f33, 0x56a045, 0x2c6427]; BLOCK_COLORS[B.PLANKS] = [0xb8834b, 0xa2703f, 0xd0a06a];
  BLOCK_COLORS[B.COAL] = [0x1f252b, 0x37414a, 0x838a90]; BLOCK_COLORS[B.IRON] = [0xd59a6f, 0xf0c39d, 0x9198a0];
  BLOCK_COLORS[B.SNOW] = [0xf2f7fd, 0xd7e5f2, 0xffffff]; BLOCK_COLORS[B.GLASS] = [0xc5edf8, 0x8fd4ea, 0xffffff];
  BLOCK_COLORS[B.TORCH] = [0xffc25c, 0xffe9a6, 0x8a5a2f]; BLOCK_COLORS[B.BRICKS] = [0xad5a40, 0x8e422c, 0xc47457];
  BLOCK_COLORS[B.WORKBENCH] = [0xa97745, 0x6c4827, 0xc09158]; BLOCK_COLORS[B.BEDROCK] = [0x2c3037, 0x3e444c];
  BLOCK_COLORS[B.FURNACE] = [0x7b8289, 0x4a5057, 0xff8a24, 0x5a6067];
  BLOCK_COLORS[B.GOLD_ORE] = [0xe2b23c, 0xffe27a, 0x7f858b]; BLOCK_COLORS[B.DIAMOND_ORE] = [0x3fd4dc, 0xc4fcff, 0x7f858b];
  BLOCK_COLORS[B.CHEST] = [0x7a4f28, 0x8c5d33, 0xd9b356]; BLOCK_COLORS[B.BED] = [0xb8323a, 0xf1ead8, 0x6e4926];
  BLOCK_COLORS[B.VOIDSTONE] = [0x13101d, 0x241b36, 0x6a4fb0]; BLOCK_COLORS[B.EMBERSTONE] = [0x4c2020, 0x632d28, 0x2a1010];
  BLOCK_COLORS[B.CINDERSOIL] = [0x3b2620, 0x52362b, 0xff8a3a]; BLOCK_COLORS[B.EMBER_BRICKS] = [0x7a3527, 0x692b20, 0x2a1010];
  BLOCK_COLORS[B.EMBERLIGHT] = [0xffd66a, 0xffb43a, 0xfff5c4]; BLOCK_COLORS[B.EMBERQUARTZ] = [0xead9ce, 0x4c2020, 0xb99d90];
  BLOCK_COLORS[B.LAVA] = [0xff7a1c, 0xffb23a, 0xe0501a]; BLOCK_COLORS[B.PALE_STONE] = [0xd8d2a8, 0xbfb488, 0xf0ecc8];
  BLOCK_COLORS[B.VOID_CRYSTAL] = [0xff7ae6, 0xc04bff, 0xffd0ff]; BLOCK_COLORS[B.PALE_ALTAR] = [0x22182e, 0xc46bff, 0xffd6ff];
  BLOCK_COLORS[B.FARMLAND] = [0x4a3120, 0x6b4b30, 0x2e1d12]; BLOCK_COLORS[B.WOOL] = [0xf2efe6, 0xded9cb, 0xffffff];
  BLOCK_COLORS[B.GEM_BLOCK] = [0x3fd4dc, 0xb8fbff, 0x1b8e99]; BLOCK_COLORS[B.GOLD_BLOCK] = [0xf0c94a, 0xfff0a0, 0xb58a1f];
  BLOCK_COLORS[B.EMBERBLOOM] = [0xe2452a, 0xff7a3a, 0xffe07a]; BLOCK_COLORS[B.PALE_BRICKS] = [0xcfc79a, 0xc2b98c, 0xe8e2b8];
  BLOCK_COLORS[B.EMBER_PORTAL] = [0xff9a2e, 0xffe07a, 0xd95a1e]; BLOCK_COLORS[B.VOID_PORTAL] = [0xc46bff, 0xffd6ff, 0x6a2bc4];
  function burstBlock(x, y, z, block, n, homing) {
    var pal = BLOCK_COLORS[block] || [0x999999];
    for (var i = 0; i < (n || 10); i++) {
      var c = pal[Math.floor(Math.random() * pal.length)];
      spawnParticle({ x: x + rnd(-0.36, 0.36), y: y + rnd(-0.36, 0.36), z: z + rnd(-0.36, 0.36), vx: rnd(-3.4, 3.4), vy: rnd(1.2, 4.8), vz: rnd(-3.4, 3.4), size: rnd(0.07, 0.15), life: rnd(0.4, 0.85), color: c, grav: 19, drag: 0.5 });
    }
    if (homing) {
      for (var k = 0; k < 4; k++) spawnParticle({ x: x + rnd(-0.25, 0.25), y: y + rnd(-0.25, 0.25), z: z + rnd(-0.25, 0.25), vx: rnd(-0.8, 0.8), vy: rnd(1.5, 2.6), vz: rnd(-0.8, 0.8), size: rnd(0.08, 0.12), life: rnd(0.55, 0.9), color: pal[0], grav: 0, drag: 2.2, home: true });
    }
  }
  function burstPuff(x, y, z, color, n, power) {
    for (var i = 0; i < (n || 8); i++) spawnParticle({ x: x + rnd(-0.25, 0.25), y: y + rnd(-0.1, 0.5), z: z + rnd(-0.25, 0.25), vx: rnd(-1, 1) * (power || 1.4), vy: rnd(0.6, 2.2) * (power || 1.4), vz: rnd(-1, 1) * (power || 1.4), size: rnd(0.08, 0.2), life: rnd(0.35, 0.75), color: color == null ? 0xffffff : color, grav: -1.5, drag: 1.8 });
  }
  function updateParticles(dt) {
    if (!pMesh) return;
    var tx = player.x, ty = player.y + EYE, tz = player.z, any = false;
    for (var i = 0; i < P_MAX; i++) {
      var p = ps[i]; if (p.life <= 0) continue; any = true;
      p.life -= dt;
      if (p.home) {
        var dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        p.vx += dx / d * 34 * dt; p.vy += dy / d * 34 * dt; p.vz += dz / d * 34 * dt;
        if (d < 0.65) p.life = 0;
      } else { p.vy -= p.grav * dt; }
      var dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy *= p.home ? Math.exp(-1.5 * dt) : 1; p.vz *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      if (p.life <= 0) { pDummy.position.set(0, -100, 0); pDummy.scale.setScalar(0.0001); pDummy.rotation.set(0, 0, 0); pDummy.updateMatrix(); pMesh.setMatrixAt(i, pDummy.matrix); continue; }
      var k = clamp(p.life / (p.max * 0.35), 0, 1);
      pDummy.position.set(p.x, p.y, p.z); pDummy.rotation.set(p.rot, p.rot * 0.7, p.rot * 0.35); pDummy.scale.setScalar(p.size * k); pDummy.updateMatrix(); pMesh.setMatrixAt(i, pDummy.matrix);
    }
    if (!any && !pDirty) return;
    pMesh.instanceMatrix.needsUpdate = true;
    if (pColorDirty && pMesh.instanceColor) { pMesh.instanceColor.needsUpdate = true; pColorDirty = false; }
    pDirty = false;
  }
  function clearParticles() {
    for (var i = 0; i < P_MAX; i++) { ps[i].life = 0; pDummy.position.set(0, -100, 0); pDummy.scale.setScalar(0.0001); pDummy.rotation.set(0, 0, 0); pDummy.updateMatrix(); pMesh.setMatrixAt(i, pDummy.matrix); }
    pMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------------- ambient effects: torch smoke, embers, drifting leaves ---------------- */
  var smokeT = 0, leafT = 0;
  function updateAmbientFx(dt) {
    smokeT -= dt; leafT -= dt;
    if (smokeT <= 0) {
      smokeT = 0.12;
      for (var i = 0; i < torchList.length; i++) {
        var t = torchList[i];
        var dx = t.x + 0.5 - camera.position.x, dz = t.z + 0.5 - camera.position.z;
        if (dx * dx + dz * dz > 420) continue;
        if (Math.random() < 0.6) spawnParticle({ x: t.x + 0.5 + rnd(-0.12, 0.12), y: t.y + (t.f ? 1.08 : 1.0), z: t.z + 0.5 + rnd(-0.12, 0.12), vx: rnd(-0.2, 0.2) + 0.22, vy: rnd(0.7, 1.3), vz: rnd(-0.2, 0.2), size: rnd(0.05, 0.1), life: rnd(0.8, 1.5), color: t.f ? 0x9a9fa6 : 0x8a8f96, grav: -0.25, drag: 0.4 });
        if (Math.random() < 0.24) spawnParticle({ x: t.x + 0.5 + rnd(-0.08, 0.08), y: t.y + 0.96, z: t.z + 0.5 + rnd(-0.08, 0.08), vx: rnd(-0.4, 0.4), vy: rnd(0.9, 1.9), vz: rnd(-0.4, 0.4), size: rnd(0.035, 0.06), life: rnd(0.3, 0.65), color: 0xffb347, grav: -1.6, drag: 0.8 });
      }
    }
    if (leafT <= 0) {
      leafT = 0.5;
      if (skyInfo.dayF > 0.2) {
        var la = Math.random() * TAU, lr = rnd(4, 11);
        spawnParticle({ x: player.x + Math.cos(la) * lr, y: player.y + rnd(3.2, 6.2), z: player.z + Math.sin(la) * lr, vx: rnd(0.6, 1.6), vy: rnd(-0.5, -0.1), vz: rnd(-0.4, 0.6), size: rnd(0.05, 0.09), life: rnd(2.2, 3.4), color: Math.random() < 0.3 ? 0xc9a44a : 0x6fae4a, grav: 0.6, drag: 1.1 });
      }
    }
  }

  /* ---------------- ground decor: grass tufts, flowers and rocks (instanced, no collision) ---------------- */
  var tuftMesh, flowerMesh, rockMesh, TUFT_MAX = 300, FLOWER_MAX = 80, ROCK_MAX = 28, decoX = 1e9, decoZ = 1e9, decoDummy = null;
  var FLOWER_COLS = [0xffffff, 0xffd9e2, 0xf7f0a8, 0xd8e6ff, 0xffe0c2, 0xe8d4ff];
  function crossQuadGeo(w, h) {
    var p = [], u = [], n = [], ix = [];
    function quad(ax) {
      var b = p.length / 3, dx = Math.cos(ax) * w, dz = Math.sin(ax) * w;
      p.push(-dx, 0, -dz, dx, 0, dz, dx, h, dz, -dx, h, -dz);
      u.push(0, 0, 1, 0, 1, 1, 0, 1);
      n.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    quad(0); quad(Math.PI / 2);
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(u, 2)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); g.setIndex(ix);
    return g;
  }
  function makeBladeTexture() {
    var c = document.createElement("canvas"); c.width = c.height = 32; var g = c.getContext("2d");
    g.clearRect(0, 0, 32, 32);
    var cols = ["#4f8f35", "#63a844", "#77bd52", "#568f37", "#6fae4a"];
    for (var i = 0; i < 13; i++) {
      var x = 2 + i * 2 + (i % 3), hgt = 14 + ((i * 7) % 13), bend = ((i % 5) - 2) * 2.2;
      g.strokeStyle = cols[i % 5]; g.lineWidth = 2; g.lineCap = "round";
      g.beginPath(); g.moveTo(x, 32); g.quadraticCurveTo(x + bend, 32 - hgt * 0.55, x + bend * 1.8, 32 - hgt); g.stroke();
    }
    var t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace || undefined; return t;
  }
  function makeFlowerTexture() {
    var c = document.createElement("canvas"); c.width = c.height = 32; var g = c.getContext("2d");
    g.clearRect(0, 0, 32, 32);
    g.strokeStyle = "#3f7a2f"; g.lineWidth = 2; g.beginPath(); g.moveTo(16, 32); g.lineTo(16, 16); g.stroke();
    g.fillStyle = "#4f8f35"; g.beginPath(); g.ellipse(10, 24, 6, 2.4, -0.5, 0, TAU); g.fill(); g.beginPath(); g.ellipse(22, 21, 6, 2.4, 0.5, 0, TAU); g.fill();
    g.fillStyle = "#ffffff";
    for (var p = 0; p < 5; p++) { var a = p / 5 * TAU - Math.PI / 2; g.beginPath(); g.ellipse(16 + Math.cos(a) * 6, 13 + Math.sin(a) * 6, 4.2, 4.2, 0, 0, TAU); g.fill(); }
    g.fillStyle = "#ffd24a"; g.beginPath(); g.arc(16, 13, 3.2, 0, TAU); g.fill();
    var t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace || undefined; return t;
  }
  function buildDeco() {
    tuftMesh = new T.InstancedMesh(crossQuadGeo(0.32, 0.42), new T.MeshLambertMaterial({ map: makeBladeTexture(), alphaTest: 0.35, side: T.DoubleSide }), TUFT_MAX); tuftMesh.frustumCulled = false;
    flowerMesh = new T.InstancedMesh(crossQuadGeo(0.3, 0.42), new T.MeshLambertMaterial({ map: makeFlowerTexture(), alphaTest: 0.35, side: T.DoubleSide }), FLOWER_MAX); flowerMesh.frustumCulled = false;
    rockMesh = new T.InstancedMesh(new T.DodecahedronGeometry(0.5, 0), new T.MeshLambertMaterial({ color: 0x9aa1a8, flatShading: true }), ROCK_MAX); rockMesh.frustumCulled = false;
    decoDummy = new T.Object3D();
    for (var i = 0; i < TUFT_MAX; i++) { decoDummy.position.set(0, -999, 0); decoDummy.scale.setScalar(0.0001); decoDummy.updateMatrix(); tuftMesh.setMatrixAt(i, decoDummy.matrix); tuftMesh.setColorAt(i, tmpColor.setHex(0xffffff)); }
    for (var f = 0; f < FLOWER_MAX; f++) { decoDummy.position.set(0, -999, 0); decoDummy.scale.setScalar(0.0001); decoDummy.updateMatrix(); flowerMesh.setMatrixAt(f, decoDummy.matrix); flowerMesh.setColorAt(f, tmpColor.setHex(0xffffff)); }
    for (var r = 0; r < ROCK_MAX; r++) { decoDummy.position.set(0, -999, 0); decoDummy.scale.setScalar(0.0001); decoDummy.updateMatrix(); rockMesh.setMatrixAt(r, decoDummy.matrix); }
    if (tuftMesh.instanceColor) tuftMesh.instanceColor.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    rockMesh.instanceMatrix.needsUpdate = true; tuftMesh.instanceMatrix.needsUpdate = true; flowerMesh.instanceMatrix.needsUpdate = true;
    scene.add(tuftMesh); scene.add(flowerMesh); scene.add(rockMesh);
  }
  function refreshDeco(px, pz, force) {
    if (!tuftMesh || !world) return;
    if (!force && Math.abs(px - decoX) < 2.2 && Math.abs(pz - decoZ) < 2.2) return;
    decoX = px; decoZ = pz;
    var nt = 0, nf = 0, nr = 0, R = 15, cx0 = Math.floor(px), cz0 = Math.floor(pz);
    for (var dz = -R; dz <= R && nt < TUFT_MAX; dz++) for (var dx = -R; dx <= R; dx++) {
      var x = cx0 + dx, z = cz0 + dz;
      if (x < 1 || z < 1 || x >= WD.WX - 1 || z >= WD.WZ - 1) continue;
      if (dx * dx + dz * dz > R * R) continue;
      var hh = (Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ 0x51ed270b) >>> 0;
      var r1 = ((hh >>> 8) & 1023) / 1023;
      var y = WD.topSolidY(world, x, z);
      if (y < 0 || WD.get(world, x, y + 1, z) !== B.AIR) continue;
      var top = WD.get(world, x, y, z);
      if (top === B.GRASS) {
        if (r1 < 0.34 && nt < TUFT_MAX) {
          decoDummy.position.set(x + 0.5 + (((hh & 255) / 255) - 0.5) * 0.8, y + 1, z + 0.5 + ((((hh >>> 4) & 255) / 255) - 0.5) * 0.8);
          decoDummy.rotation.set(0, ((hh >>> 12) & 255) / 255 * TAU, 0);
          var ts = 0.75 + (((hh >>> 16) & 255) / 255) * 0.65;
          decoDummy.scale.set(ts, ts * (0.8 + (((hh >>> 20) & 127) / 127) * 0.55), ts);
          decoDummy.updateMatrix(); tuftMesh.setMatrixAt(nt, decoDummy.matrix);
          var gc = 0.78 + (((hh >>> 18) & 255) / 255) * 0.34;
          tuftMesh.setColorAt(nt, tmpColor.setRGB(gc, 0.94 + (((hh >>> 22) & 31) / 200), gc * 0.82));
          nt++;
        } else if (r1 > 0.9 && nf < FLOWER_MAX) {
          decoDummy.position.set(x + 0.5 + ((((hh >>> 16) & 63) / 63) - 0.5) * 0.5, y + 1, z + 0.5 + ((((hh >>> 22) & 63) / 63) - 0.5) * 0.5);
          decoDummy.rotation.set(0, ((hh >>> 12) & 255) / 255 * TAU, 0);
          var fs = 0.8 + (((hh >>> 20) & 127) / 127) * 0.45;
          decoDummy.scale.set(fs, fs, fs); decoDummy.updateMatrix(); flowerMesh.setMatrixAt(nf, decoDummy.matrix);
          flowerMesh.setColorAt(nf, tmpColor.setHex(FLOWER_COLS[(hh >>> 3) % FLOWER_COLS.length]));
          nf++;
        }
      } else if ((top === B.SAND || top === B.STONE) && r1 > 0.962 && nr < ROCK_MAX) {
        decoDummy.position.set(x + 0.5, y + 1.02, z + 0.5);
        decoDummy.rotation.set(0, ((hh >>> 12) & 255) / 255 * TAU, 0.2 * ((((hh >>> 7) & 31) / 31) - 0.5));
        var rs = 0.32 + (((hh >>> 20) & 63) / 63) * 0.48;
        decoDummy.scale.set(rs * 1.2, rs * 0.8, rs); decoDummy.updateMatrix(); rockMesh.setMatrixAt(nr, decoDummy.matrix);
        nr++;
      }
    }
    function hideFrom(mesh, from, max) { for (var i = from; i < max; i++) { decoDummy.position.set(0, -999, 0); decoDummy.scale.setScalar(0.0001); decoDummy.rotation.set(0, 0, 0); decoDummy.updateMatrix(); mesh.setMatrixAt(i, decoDummy.matrix); } }
    hideFrom(tuftMesh, nt, TUFT_MAX); hideFrom(flowerMesh, nf, FLOWER_MAX); hideFrom(rockMesh, nr, ROCK_MAX);
    tuftMesh.instanceMatrix.needsUpdate = true; flowerMesh.instanceMatrix.needsUpdate = true; rockMesh.instanceMatrix.needsUpdate = true;
    if (tuftMesh.instanceColor) tuftMesh.instanceColor.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
  }

  /* ---------------------------------------------------------------- chunks and world changes */
  function scanTorches(w) {
    var out = []; for (var y = 0; y < WD.WY; y++) for (var z = 0; z < WD.WZ; z++) for (var x = 0; x < WD.WX; x++) { var b = w.data[x + WD.WX * (z + WD.WZ * y)]; if (b === B.TORCH) out.push({ x: x, y: y, z: z, f: 0 }); else if (b === B.FURNACE) out.push({ x: x, y: y, z: z, f: 1 }); else if (b === B.EMBERLIGHT) out.push({ x: x, y: y, z: z, f: 2 }); }
    return out;
  }
  function clearChunkMeshes() {
    if (!chunkGroup) { chunks = []; return; }
    while (chunkGroup.children.length) { var m = chunkGroup.children.pop(); if (m.geometry) m.geometry.dispose(); }
    chunks = [];
  }
  function applyChunkMesh(ch, kind, geo, mat, shadows, order) {
    var old = ch[kind];
    if (old) { chunkGroup.remove(old); if (old.geometry) old.geometry.dispose(); ch[kind] = null; }
    if (!geo) return;
    var m = new T.Mesh(geo, mat);
    m.castShadow = !!(shadows && quality === "high"); m.receiveShadow = !!shadows; m.matrixAutoUpdate = false; m.updateMatrix(); m.renderOrder = order;
    chunkGroup.add(m); ch[kind] = m;
  }
  function rebuildChunk(ch) {
    var g = WD.buildChunkGeometry(world, ch.cx, ch.cz);
    applyChunkMesh(ch, "opaque", g.opaque, matOpaque, true, 0);
    applyChunkMesh(ch, "trans", g.trans, matTrans, false, 3);
    applyChunkMesh(ch, "torch", g.torch, matTorch, false, 2);
    applyChunkMesh(ch, "water", g.water, matWater, false, 1);
    applyChunkMesh(ch, "lava", g.lava, matLava, false, 1);
  }
  function refreshChunksAt(x, z) {
    var cx = Math.floor(x / WD.CH), cz = Math.floor(z / WD.CH), seen = {};
    function add(ax, az) { if (ax < 0 || az < 0 || ax >= WD.NCX || az >= WD.NCZ) return; var k = az * WD.NCX + ax; if (seen[k]) return; seen[k] = 1; if (chunks[k]) rebuildChunk(chunks[k]); }
    add(cx, cz);
    if (x % WD.CH === 0) add(cx - 1, cz); if (x % WD.CH === WD.CH - 1) add(cx + 1, cz);
    if (z % WD.CH === 0) add(cx, cz - 1); if (z % WD.CH === WD.CH - 1) add(cx, cz + 1);
  }
  function setWorldBlock(x, y, z, block) {
    var old = WD.get(world, x, y, z);
    if (!WD.setEdit(world, x, y, z, block)) return false;
    if (old === B.TORCH || old === B.FURNACE || old === B.EMBERLIGHT) for (var i = torchList.length - 1; i >= 0; i--) if (torchList[i].x === x && torchList[i].y === y && torchList[i].z === z) torchList.splice(i, 1);
    if (block === B.TORCH) torchList.push({ x: x, y: y, z: z, f: 0 });
    else if (block === B.FURNACE) torchList.push({ x: x, y: y, z: z, f: 1 });
    else if (block === B.EMBERLIGHT) torchList.push({ x: x, y: y, z: z, f: 2 });
    refreshChunksAt(x, z);
    return true;
  }
  function mountWorld(w) {
    world = w; dimName = (w && w.kind) || "overworld";
    torchList = scanTorches(world);
    cropCoords = [];
    for (var ci0 = 0; ci0 < w.data.length; ci0++) { var c0t = w.data[ci0]; if (c0t === B.CROP || c0t === B.CORN_CROP || c0t === B.TOMATO_CROP || c0t === B.PUMPKIN_CROP) { var cy0 = Math.floor(ci0 / (WD.WX * WD.WZ)), rem0 = ci0 % (WD.WX * WD.WZ); cropCoords.push([rem0 % WD.WX, cy0, Math.floor(rem0 / WD.WX)]); } }
    saplings = []; kegs = [];
    if (w.edits) for (var se0 = 0; se0 < w.edits.length; se0++) { var ed0 = w.edits[se0]; if (ed0[3] === B.SAPLING) saplings.push({ x: ed0[0], y: ed0[1], z: ed0[2], age: 0, need: rnd(5, 10) }); }
    clearChunkMeshes(); chunks = []; clearNpcs();
    for (var cz = 0; cz < WD.NCZ; cz++) for (var cx = 0; cx < WD.NCX; cx++) {
      var ch = { cx: cx, cz: cz, opaque: null, trans: null, torch: null, water: null, lava: null };
      chunks[cz * WD.NCX + cx] = ch; rebuildChunk(ch);
    }
    target = null; mining.key = ""; mining.progress = 0; crackStage = 0;
    if (world.kind === "overworld" && world.npcs) spawnNpcs(world.npcs);
    if (selBox) { selBox.visible = false; ghostBox.visible = false; crackMesh.visible = false; }
    document.body.classList.toggle("dim-ember", dimName === "ember");
    document.body.classList.toggle("dim-void", dimName === "void");
  }
  function ensureDim(name) {
    if (!dims[name]) dims[name] = WD.generate(world.seed >>> 0, name === "overworld" ? undefined : name);
    return dims[name];
  }
  function savedEdits(v) { return Array.isArray(v) ? v : (v && Array.isArray(v.edits) ? v.edits : null); }
  function buildWorld(seed, editsByDim) {
    clearMobs(true); clearParticles(); clearFloatTexts(); clearProjectiles();
    var sd = (seed >>> 0) || 1;
    dims = { overworld: null, ember: null, void: null };
    if (Array.isArray(editsByDim)) {
      dims.overworld = WD.load(sd, editsByDim, undefined);
    } else {
      var ed = editsByDim || {};
      /* v2 saves wrap each dimension's edit list as { edits: [...] }; older saves pass the list directly. */
      var ovE = savedEdits(ed.overworld), emE = savedEdits(ed.ember), voE = savedEdits(ed.void);
      dims.overworld = (ovE && ovE.length) ? WD.load(sd, ovE, undefined) : WD.generate(sd);
      if (emE && emE.length) dims.ember = WD.load(sd, emE, "ember");
      if (voE && voE.length) dims.void = WD.load(sd, voE, "void");
    }
    mountWorld(dims.overworld);
  }

  /* ---------------------------------------------------------------- held item view-model */
  function viewMat(color) { if (!viewMatCache[color]) viewMatCache[color] = new T.MeshLambertMaterial({ color: color }); return viewMatCache[color]; }
  function addBoxPart(g, w, h, d, color, x, y, z, rx, ry, rz) {
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), viewMat(color));
    m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m;
  }
  /* First-person arm: a blocky hand wrapped around the grip, with a rolled green sleeve
     that runs down-right toward the camera. */
  function addArm(g, ax, ay, az, tilt) {
    var arm = new T.Group(); arm.position.set(ax, ay, az);
    addBoxPart(arm, 0.155, 0.175, 0.175, 0xd8a477, 0, 0, 0);
    addBoxPart(arm, 0.165, 0.07, 0.08, 0xd09a6c, 0, 0.075, -0.095, 0.12, 0, 0);
    addBoxPart(arm, 0.06, 0.075, 0.11, 0xc99364, 0.093, 0.015, -0.035, 0, 0, 0);
    addBoxPart(arm, 0.145, 0.055, 0.145, 0xc99364, 0, -0.09, 0.005);
    var limb = new T.Group(); limb.position.set(0.01, -0.07, 0.025); limb.rotation.set(-0.52, 0.12, 0.52 + (tilt || 0)); arm.add(limb);
    addBoxPart(limb, 0.125, 0.11, 0.125, 0xc99364, 0, -0.02, 0);
    addBoxPart(limb, 0.145, 0.34, 0.145, 0xd8a477, 0, -0.215, 0);
    addBoxPart(limb, 0.17, 0.075, 0.17, 0x385d2b, 0, -0.405, 0);
    addBoxPart(limb, 0.195, 0.48, 0.195, 0x4f7f3d, 0, -0.68, 0);
    addBoxPart(limb, 0.045, 0.4, 0.045, 0x6e9f54, 0.02, -0.68, -0.1);
    addBoxPart(limb, 0.05, 0.3, 0.05, 0x3f6a31, -0.06, -0.62, 0.09);
    g.add(arm);
    return arm;
  }
  function blockCubeGeo(tiles) {
    var p = [], n = [], uv = [], order = [0, 1, 2, 0, 2, 3];
    for (var f = 0; f < WD.FACES.length; f++) {
      var face = WD.FACES[f], tile = face.n[1] === 1 ? tiles[0] : face.n[1] === -1 ? tiles[1] : tiles[2];
      var v = [];
      for (var c = 0; c < 4; c++) { var cc = face.corners[c], u = WD.uvFor(tile, cc[3], cc[4]); v.push([cc[0] - 0.5, cc[1] - 0.5, cc[2] - 0.5, u[0], u[1]]); }
      for (var q = 0; q < 6; q++) { var vv = v[order[q]]; p.push(vv[0], vv[1], vv[2]); n.push(face.n[0], face.n[1], face.n[2]); uv.push(vv[3], vv[4]); }
    }
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    return g;
  }
  function viewBlockMesh(blockId) {
    var def = DEFS[blockId], tiles = def.tiles;
    var mat = new T.MeshLambertMaterial({ map: atlas.texture, alphaTest: def.cutout ? 0.45 : 0, transparent: !!def.glass, opacity: def.glass ? 0.72 : 1, depthWrite: !def.glass });
    var m = new T.Mesh(blockCubeGeo(tiles), mat); m.scale.setScalar(0.34); return m;
  }
  function buildViewItem(id) {
    var g = new T.Group(), it = id ? ITEMS[id] : null;
    var pose = itemPose(id || null);
    /* The arm cancels the item pose rotation so it always reaches in from the lower right. */
    function armAt(ax, ay, az, tilt) { var a = addArm(g, ax, ay, az, tilt); a.rotation.set(-pose.rx, -pose.ry, -pose.rz); return a; }
    if (it && it.block === B.TORCH) {
      armAt(0, -0.2, 0.03, 0.05);
      addBoxPart(g, 0.06, 0.5, 0.06, 0x7b532d, 0, 0.02, 0, 0, 0, 0.08);
      addBoxPart(g, 0.075, 0.06, 0.075, 0x4f321b, 0, 0.24, 0, 0, 0, 0.08);
      addBoxPart(g, 0.11, 0.1, 0.11, 0xff8a1f, 0, 0.33, 0, 0.2, 0.4, 0.1);
      addBoxPart(g, 0.075, 0.09, 0.075, 0xffc44f, 0, 0.38, 0, 0.3, 0.2, -0.1);
      addBoxPart(g, 0.045, 0.07, 0.045, 0xfff2a6, 0, 0.43, 0, 0.1, 0.5, 0.2);
      return g;
    }
    if (it && it.block) {
      armAt(0.16, -0.2, 0.1, -0.05);
      var blk = viewBlockMesh(it.block); g.add(blk); return g;
    }
    if (!it) {
      armAt(0, 0.02, 0, 0.12);
      return g;
    }
    var c = it.custom;
    if (c === "pick_wood" || c === "pick_stone" || c === "pick_iron") {
      var wood = c === "pick_wood" ? 0xb9834b : c === "pick_iron" ? 0x9fb2c2 : 0x8d969e, hi = c === "pick_wood" ? 0xd9a973 : c === "pick_iron" ? 0xe6f1fa : 0xc9d1d8, dk = c === "pick_wood" ? 0x93622f : c === "pick_iron" ? 0x5e6f7c : 0x6c757d;
      var handle = c === "pick_iron" ? 0x7a4c2a : 0x8a5a33;
      armAt(0, -0.27, 0.03, 0);
      addBoxPart(g, 0.058, 0.66, 0.058, handle, 0, -0.02, 0);
      addBoxPart(g, 0.066, 0.12, 0.066, c === "pick_iron" ? 0x9a6a3f : 0xb98750, 0, -0.26, 0); addBoxPart(g, 0.066, 0.05, 0.066, c === "pick_iron" ? 0x9a6a3f : 0xb98750, 0, -0.09, 0);
      if (c === "pick_iron") {
        addBoxPart(g, 0.06, 0.2, 0.06, 0x2c333a, 0, 0.27, 0);
        addBoxPart(g, 0.46, 0.105, 0.09, wood, 0, 0.34, 0);
        addBoxPart(g, 0.42, 0.032, 0.032, hi, 0, 0.375, 0.05);
        addBoxPart(g, 0.09, 0.22, 0.095, wood, -0.235, 0.27, 0, 0, 0, 0.44);
        addBoxPart(g, 0.09, 0.22, 0.095, wood, 0.235, 0.27, 0, 0, 0, -0.44);
        addBoxPart(g, 0.055, 0.09, 0.055, dk, -0.285, 0.18, 0, 0, 0, 0.44); addBoxPart(g, 0.055, 0.09, 0.055, dk, 0.285, 0.18, 0, 0, 0, -0.44);
      } else {
        addBoxPart(g, 0.4, 0.095, 0.085, wood, 0, 0.325, 0);
        addBoxPart(g, 0.38, 0.03, 0.03, hi, 0, 0.352, 0.05);
        addBoxPart(g, 0.085, 0.19, 0.09, wood, -0.205, 0.265, 0, 0, 0, 0.42);
        addBoxPart(g, 0.085, 0.19, 0.09, wood, 0.205, 0.265, 0, 0, 0, -0.42);
        addBoxPart(g, 0.055, 0.07, 0.055, dk, -0.247, 0.19, 0, 0, 0, 0.42); addBoxPart(g, 0.055, 0.07, 0.055, dk, 0.247, 0.19, 0, 0, 0, -0.42);
      }
      return g;
    }
    if (c === "sword_stone") {
      addBoxPart(g, 0.058, 0.66, 0.058, 0x8a5a33, 0, -0.02, 0);
      addBoxPart(g, 0.066, 0.12, 0.066, 0xb98750, 0, -0.26, 0); addBoxPart(g, 0.066, 0.05, 0.066, 0xb98750, 0, -0.09, 0);
      addBoxPart(g, 0.4, 0.095, 0.085, wood, 0, 0.325, 0);
      addBoxPart(g, 0.38, 0.03, 0.03, hi, 0, 0.352, 0.05);
      addBoxPart(g, 0.085, 0.19, 0.09, wood, -0.205, 0.265, 0, 0, 0, 0.42);
      addBoxPart(g, 0.085, 0.19, 0.09, wood, 0.205, 0.265, 0, 0, 0, -0.42);
      addBoxPart(g, 0.055, 0.07, 0.055, dk, -0.247, 0.19, 0, 0, 0, 0.42); addBoxPart(g, 0.055, 0.07, 0.055, dk, 0.247, 0.19, 0, 0, 0, -0.42);
      return g;
    }
    if (c === "sword_stone" || c === "sword_iron") {
      var iron = c === "sword_iron";
      var blade = iron ? 0xc3d4e2 : 0xaeb7bf, edge = iron ? 0xf4fbff : 0xe8eef2, side = iron ? 0x8a9db0 : 0x7d858d, side2 = iron ? 0x95a9bc : 0x88929a;
      armAt(0, -0.32, 0.025, 0);
      addBoxPart(g, 0.062, 0.17, 0.062, iron ? 0x6d4526 : 0x7d5632, 0, -0.28, 0);
      addBoxPart(g, 0.1, 0.055, 0.1, 0xb9854c, 0, -0.375, 0);
      addBoxPart(g, 0.3, 0.06, 0.085, iron ? 0x8fd0d6 : 0xb9854c, 0, -0.175, 0);
      addBoxPart(g, 0.05, 0.045, 0.09, iron ? 0xd9b04a : 0x9a6f3c, -0.13, -0.175, 0); addBoxPart(g, 0.05, 0.045, 0.09, iron ? 0xd9b04a : 0x9a6f3c, 0.13, -0.175, 0);
      addBoxPart(g, iron ? 0.105 : 0.095, iron ? 0.46 : 0.4, 0.04, blade, 0, iron ? 0.1 : 0.07, 0);
      addBoxPart(g, 0.025, iron ? 0.42 : 0.36, 0.014, edge, 0, iron ? 0.105 : 0.075, 0.026);
      addBoxPart(g, 0.02, iron ? 0.44 : 0.38, 0.03, side, -0.046, 0.07, 0); addBoxPart(g, 0.02, iron ? 0.44 : 0.38, 0.03, side2, 0.046, 0.07, 0);
      addBoxPart(g, 0.068, 0.085, 0.04, iron ? 0xd8e4ee : 0xc3ccd3, 0, iron ? 0.345 : 0.305, 0);
      addBoxPart(g, 0.036, 0.07, 0.035, iron ? 0xf6fbff : 0xdce4ea, 0, iron ? 0.425 : 0.375, 0);
      return g;
    }
    if (c === "apple" || c === "roasted_apple") {
      var roast = c === "roasted_apple";
      armAt(0.015, -0.11, 0.03, 0.05);
      var apple = new T.Mesh(new T.IcosahedronGeometry(0.15, 1), new T.MeshLambertMaterial({ color: roast ? 0xb96b2e : 0xd83d35, flatShading: true })); apple.scale.set(1.04, 0.96, 1.0); g.add(apple);
      var hl = new T.Mesh(new T.IcosahedronGeometry(0.045, 0), new T.MeshLambertMaterial({ color: roast ? 0xf2b55a : 0xff8a72, flatShading: true })); hl.position.set(-0.075, 0.06, 0.105); g.add(hl);
      if (roast) {
        var spot = new T.Mesh(new T.IcosahedronGeometry(0.05, 0), new T.MeshLambertMaterial({ color: 0x6b3a18, flatShading: true })); spot.position.set(0.09, -0.03, 0.08); g.add(spot);
        var spot2 = new T.Mesh(new T.IcosahedronGeometry(0.035, 0), new T.MeshLambertMaterial({ color: 0xd98a3e, flatShading: true })); spot2.position.set(-0.02, -0.1, 0.1); g.add(spot2);
      }
      addBoxPart(g, 0.03, 0.095, 0.03, roast ? 0x4f321b : 0x6f4a2c, 0.01, 0.175, 0, 0, 0, -0.18);
      addBoxPart(g, 0.115, 0.025, 0.06, roast ? 0x9c7a36 : 0x7fc54b, 0.07, 0.2, 0, 0.15, 0.2, -0.35);
      return g;
    }
    if (c === "stick") {
      armAt(0, -0.17, 0.025, 0.05);
      addBoxPart(g, 0.052, 0.52, 0.052, 0x8f6038, 0, 0, 0, 0, 0, 0.1);
      addBoxPart(g, 0.058, 0.06, 0.058, 0xc18a55, -0.014, 0.22, 0, 0, 0, 0.1); addBoxPart(g, 0.058, 0.045, 0.058, 0xb07b48, 0.02, -0.14, 0, 0, 0, 0.1);
      addBoxPart(g, 0.035, 0.06, 0.055, 0x7e9a48, -0.05, 0.17, 0.01, 0.3, 0.2, 0.7);
      return g;
    }
    if (c === "coal") {
      armAt(0.06, -0.11, 0.06, -0.05);
      addBoxPart(g, 0.24, 0.2, 0.2, 0x23292e, 0, 0, 0, 0.2, 0.4, 0.1);
      addBoxPart(g, 0.16, 0.13, 0.16, 0x333c44, 0.11, 0.09, 0.04, 0.5, 0.2, 0.3);
      addBoxPart(g, 0.13, 0.13, 0.12, 0x1a1e22, -0.11, -0.06, 0.09, 0.1, 0.7, 0.2);
      addBoxPart(g, 0.06, 0.045, 0.02, 0x5e6a74, -0.035, 0.04, 0.115, 0, 0, 0.3);
      return g;
    }
    if (c === "iron") {
      armAt(0.06, -0.1, 0.06, -0.05);
      addBoxPart(g, 0.24, 0.11, 0.16, 0xd49a70, 0, -0.04, 0, 0.05, 0.3, 0.04);
      addBoxPart(g, 0.2, 0.1, 0.14, 0xf0c29b, 0.015, 0.06, 0.015, -0.05, 0.55, -0.06);
      addBoxPart(g, 0.17, 0.025, 0.02, 0xffe0c4, 0, 0.045, 0.095, 0, 0.55, 0);
      addBoxPart(g, 0.18, 0.03, 0.12, 0xa16e4b, 0, -0.1, 0, 0, 0.3, 0);
      return g;
    }
    if (it.rod) {
      armAt(0.02, -0.2, 0.03, 0.05);
      addBoxPart(g, 0.036, 0.84, 0.036, 0x8a5a33, 0.05, 0.12, 0, 0, 0, -0.3);
      addBoxPart(g, 0.042, 0.07, 0.042, 0xb98750, 0.05, -0.28, 0);
      addBoxPart(g, 0.06, 0.035, 0.06, 0xe2b23c, 0.12, -0.05, 0.03, 0, 0, -0.3);
      addBoxPart(g, 0.012, 0.36, 0.012, 0xe8e4d8, 0.24, 0.3, 0, 0, 0, -0.55);
      return g;
    }
    return g;
  }
  function itemPose(id) {
    var it = id ? ITEMS[id] : null;
    if (!it) return { x: 0.5, y: -0.3, z: -0.96, rx: -0.1, ry: -0.3, rz: -0.25, s: 0.46 };
    if (it.block) return { x: 0.42, y: -0.25, z: -0.92, rx: 0.12, ry: -0.62, rz: -0.12, s: 0.62 };
    if (it.tool) return { x: 0.4, y: -0.25, z: -0.9, rx: 0.05, ry: 0.62, rz: -0.42, s: 0.48 };
    return { x: 0.46, y: -0.3, z: -0.9, rx: 0.12, ry: 0.4, rz: -0.2, s: 0.64 };
  }
  function refreshViewItem(instant) {
    var id = selectedItem() || ""; var key = id || "hand";
    if (key !== viewKey) {
      if (!viewCache[key]) viewCache[key] = buildViewItem(id || null);
      if (viewItem) viewRoot.remove(viewItem);
      viewItem = viewCache[key]; viewRoot.add(viewItem); viewKey = key;
      viewPoseTgt = itemPose(id || null);
      if (instant) { viewPoseCur = { x: viewPoseTgt.x, y: viewPoseTgt.y, z: viewPoseTgt.z, rx: viewPoseTgt.rx, ry: viewPoseTgt.ry, rz: viewPoseTgt.rz, s: viewPoseTgt.s }; equipDip = 0; }
      else equipDip = 1;
    }
  }
  function updateViewmodel(dt) {
    if (!viewRoot) return;
    viewRoot.visible = mode === "playing";
    if (!viewRoot.visible) return;
    equipDip = damp(equipDip, 0, 10, dt);
    var miningNow = mining.progress > 0.001 && (lmb || touch.mine);
    swing = Math.max(0, swing - dt * (miningNow ? 2.9 : 4.4));
    if (miningNow && swing <= 0.02) swing = 0.85;
    var p = viewPoseCur, t = viewPoseTgt;
    p.x = damp(p.x, t.x, 14, dt); p.y = damp(p.y, t.y, 14, dt); p.z = damp(p.z, t.z, 14, dt); p.rx = damp(p.rx, t.rx, 14, dt); p.ry = damp(p.ry, t.ry, 14, dt); p.rz = damp(p.rz, t.rz, 14, dt); p.s = damp(p.s, t.s, 14, dt);
    var sw = Math.sin(clamp(swing, 0, 1) * Math.PI);
    var strike = miningNow ? Math.abs(Math.sin(worldTime * 13)) * 0.35 : 0;
    var sprint = player.sprinting ? 1 : 0;
    var bobX = Math.cos(player.bobT) * 0.013 * player.moving * (1 + sprint * 0.5), bobY = -Math.abs(Math.sin(player.bobT)) * 0.019 * player.moving * (1 + sprint * 0.45);
    var swayX = Math.sin(worldTime * 1.3) * 0.006 + Math.sin(player.bobT * 0.5) * 0.012 * player.moving;
    viewRoot.position.set(p.x + bobX - sw * 0.11 + swayX, p.y + bobY - sw * 0.07 - strike * 0.055 - equipDip * 0.3 - sprint * 0.045, p.z + sw * 0.06);
    viewRoot.rotation.set(p.rx - sw * 0.92 - strike * 0.25, p.ry + sw * 0.18 + swayX * 1.6, p.rz + sw * 0.42 - sprint * 0.1);
    viewRoot.scale.setScalar(p.s);
  }

  /* ---------------------------------------------------------------- player physics and camera */
  function liquidAt(x, y, z) { return WD.get(world, Math.floor(x), Math.floor(y), Math.floor(z)) === B.WATER; }
  function portalBlock(b) { return b === B.EMBER_PORTAL || b === B.VOID_PORTAL; }
  function lavaAt(x, y, z) { return WD.get(world, Math.floor(x), Math.floor(y), Math.floor(z)) === B.LAVA; }
  function collidesAt(px, py, pz) {
    var x0 = Math.floor(px - HALF_W), x1 = Math.floor(px + HALF_W - 0.0001), y0 = Math.floor(py), y1 = Math.floor(py + P_HEIGHT - 0.0001), z0 = Math.floor(pz - HALF_W), z1 = Math.floor(pz + HALF_W - 0.0001);
    var pxa = px - HALF_W, pxb = px + HALF_W, pya = py, pyb = py + P_HEIGHT, pza = pz - HALF_W, pzb = pz + HALF_W;
    for (var y = y0; y <= y1; y++) for (var z = z0; z <= z1; z++) for (var x = x0; x <= x1; x++) {
      var boxes = WD.solidBoxes(WD.get(world, x, y, z)); if (!boxes) continue;
      for (var i = 0; i < boxes.length; i++) {
        var b = boxes[i];
        if (pxa < x + b.x1 && pxb > x + b.x0 && pya < y + b.y1 && pyb > y + b.y0 && pza < z + b.z1 && pzb > z + b.z0) return true;
      }
    }
    return false;
  }
  /* Highest supporting surface between yLow and yHigh under the player's footprint (handles slabs and stairs). */
  function landTopAt(px, pz, yHigh, yLow) {
    var x0 = Math.floor(px - HALF_W), x1 = Math.floor(px + HALF_W - 0.0001), z0 = Math.floor(pz - HALF_W), z1 = Math.floor(pz + HALF_W - 0.0001);
    var pxa = px - HALF_W, pxb = px + HALF_W, pza = pz - HALF_W, pzb = pz + HALF_W, best = null;
    for (var y = Math.floor(yLow) - 1; y <= Math.floor(yHigh); y++) for (var z = z0; z <= z1; z++) for (var x = x0; x <= x1; x++) {
      var boxes = WD.solidBoxes(WD.get(world, x, y, z)); if (!boxes) continue;
      for (var i = 0; i < boxes.length; i++) {
        var b = boxes[i], top = y + b.y1;
        if (top > yHigh + 0.001 || top < yLow - 0.001) continue;
        if (pxa < x + b.x1 && pxb > x + b.x0 && pza < z + b.z1 && pzb > z + b.z0) { if (best == null || top > best) best = top; }
      }
    }
    return best;
  }
  function applyLook(dx, dy, mul) { if (mode !== "playing") return; var s = 0.0022 * (mul || 1); player.yaw -= dx * s; player.pitch = clamp(player.pitch - dy * s, -1.52, 1.52); }
  function updateLookKeys(dt) {
    if (keys.ArrowLeft) player.yaw += 2.0 * dt; if (keys.ArrowRight) player.yaw -= 2.0 * dt;
    if (keys.ArrowUp) player.pitch = clamp(player.pitch + 1.3 * dt, -1.52, 1.52); if (keys.ArrowDown) player.pitch = clamp(player.pitch - 1.3 * dt, -1.52, 1.52);
  }
  function stepPlayer(h) {
    var f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + touch.moveY;
    var s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + touch.moveX;
    var len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
    /* a portal's glow catches you: walking stops while your body is inside a portal block */
    if (portalCd <= 0 && mode === "playing" && world) {
      var pxx = Math.floor(player.x), pzz = Math.floor(player.z);
      var pbA = WD.get(world, pxx, Math.floor(player.y + 0.2), pzz), pbB = WD.get(world, pxx, Math.floor(player.y + 1.3), pzz);
      if (pbA === B.EMBER_PORTAL || pbB === B.EMBER_PORTAL || pbA === B.VOID_PORTAL || pbB === B.VOID_PORTAL) { f = 0; s = 0; }
    }
    var fwdX = -Math.sin(player.yaw), fwdZ = -Math.cos(player.yaw), rightX = Math.cos(player.yaw), rightZ = -Math.sin(player.yaw);
    var creative = worldMode === "creative";
    if (player.flying && !creative) player.flying = false;
    player.inWater = liquidAt(player.x, player.y + 0.35, player.z) || liquidAt(player.x, player.y + 0.95, player.z);
    player.inLava = lavaAt(player.x, player.y + 0.35, player.z) || lavaAt(player.x, player.y + 0.95, player.z);
    var sprint = (keys.ShiftLeft || keys.ShiftRight) && f > 0.1 && !player.inWater && !player.inLava && !player.flying;
    player.sprinting = sprint;
    var jumpHeld = !!(keys.Space || touch.jump);
    if (player.flying) {
      var fspeed = sprint ? 13.5 : 9.5;
      player.vx = damp(player.vx, (fwdX * f + rightX * s) * fspeed, 9, h);
      player.vz = damp(player.vz, (fwdZ * f + rightZ * s) * fspeed, 9, h);
      var wantDown = creative && (keys.ShiftLeft || keys.ShiftRight) && !(touch.jump);
      var vyT = wantDown ? -7.0 : jumpHeld ? 7.2 : -0.85;
      player.vy = damp(player.vy, vyT, 8, h);
      player.fallStart = null;
    } else {
      var speed = player.inLava ? 1.7 : player.inWater ? 3.15 : (sprint ? 6.35 : 4.45);
      if (player.fx && player.fx.swift > 0) speed *= 1.35;
      var fleetL = armorEnchantSum("fleet"); if (fleetL) speed *= 1 + fleetL * 0.08;
      if (player.iframe > 0.28) speed *= 0.65;
      var accel = player.onGround ? 15 : (player.inWater ? 5 : 5.5);
      player.vx = damp(player.vx, (fwdX * f + rightX * s) * speed, accel, h);
      player.vz = damp(player.vz, (fwdZ * f + rightZ * s) * speed, accel, h);
      if (player.inWater) {
        player.vy -= 4.4 * h; player.vy *= Math.exp(-2.0 * h);
        if (jumpHeld) player.vy += 20 * h;
        if (player.jumpQ > 0) { player.vy = 4.2; player.jumpQ = 0; }
        player.vy = clamp(player.vy, -4.2, 4.0);
        if (player.onGround && jumpHeld) player.vy = Math.max(player.vy, 2.6);
        player.fallStart = null;
      } else if (player.inLava) {
        player.vy -= 7 * h; player.vy *= Math.exp(-3.2 * h);
        if (jumpHeld) player.vy += 11 * h;
        player.vy = clamp(player.vy, -2.6, 2.2);
        player.fallStart = null;
      } else {
        if (player.jumpQ > 0 && (player.onGround || player.coyote > 0)) { player.vy = 8.5; player.onGround = false; player.coyote = 0; player.jumpQ = 0; audio.sfx("jump"); }
        player.vy -= 26 * h; if (player.vy < -42) player.vy = -42;
        if (!player.onGround && player.vy < 0 && player.fallStart == null) player.fallStart = player.y;
      }
    }
    /* X (with a half-block step-up so slabs and stairs can be walked) */
    var nx = player.x + player.vx * h;
    if (!collidesAt(nx, player.y, player.z)) player.x = nx;
    else if (player.onGround && player.vy <= 0.01 && Math.abs(player.vx) > 0.15 && !collidesAt(nx, player.y + 0.52, player.z)) { player.y += 0.5; player.x = nx; }
    else { player.vx = 0; }
    /* Z */
    var nz = player.z + player.vz * h;
    if (!collidesAt(player.x, player.y, nz)) player.z = nz;
    else if (player.onGround && player.vy <= 0.01 && Math.abs(player.vz) > 0.15 && !collidesAt(player.x, player.y + 0.52, nz)) { player.y += 0.5; player.z = nz; }
    else { player.vz = 0; }
    /* Y */
    var ny = player.y + player.vy * h; player.onGround = false;
    if (!collidesAt(player.x, ny, player.z)) { player.y = ny; player.coyote = 0; }
    else {
      if (player.vy < 0) {
        var top = landTopAt(player.x, player.z, player.y + 0.02, ny);
        if (top != null) {
          player.onGround = true; var landedAt = top < 0 ? 0 : top;
          if (player.fallStart != null) {
            var fallDist = player.fallStart - landedAt;
            if (fallDist > 3.4 && worldMode !== "creative" && mode === "playing") {
              var fd = Math.floor(fallDist - 3);
              if (fd > 0) { player.iframe = 0; hurtPlayer(Math.min(fd, 16), player.x + 0.4, player.z, "You fell from a high place"); }
            }
            player.fallStart = null;
          }
          player.y = landedAt; player.coyote = 0.11;
        }
      } else { player.coyote = 0; }
      player.vy = 0;
    }
    if (player.y < (dimName === "void" ? -5 : -8)) {
      if (dimName === "void") {
        var c0 = (dims.void && dims.void.center) || world.spawn;
        player.x = c0.x; player.y = c0.y; player.z = c0.z; player.vx = player.vy = player.vz = 0; player.fallStart = null; player.iframe = 0;
        hurtPlayer(4, player.x + 0.6, player.z, "The void pulled you back");
      } else { player.x = world.spawn.x; player.y = world.spawn.y + 1; player.z = world.spawn.z; player.vx = player.vy = player.vz = 0; player.fallStart = null; }
    }
  }
  function updatePlayerPhysics(dt) {
    if (player.jumpQ > 0) player.jumpQ = Math.max(0, player.jumpQ - dt);
    if (player.coyote > 0) player.coyote = Math.max(0, player.coyote - dt);
    var n = Math.max(1, Math.ceil(dt / 0.021)), h = dt / n;
    for (var i = 0; i < n && mode === "playing"; i++) stepPlayer(h);
    if (mode !== "playing") return;
    player.hurtT += dt; player.iframe = Math.max(0, player.iframe - dt); player.flash = damp(player.flash, 0, 7, dt); player.shake = damp(player.shake, 0, 7, dt);
    player.inWater = liquidAt(player.x, player.y + 0.35, player.z) || liquidAt(player.x, player.y + 0.95, player.z);
    player.inLava = lavaAt(player.x, player.y + 0.35, player.z) || lavaAt(player.x, player.y + 0.95, player.z);
    player.eyeInWater = liquidAt(player.x, player.y + EYE, player.z);
    /* portal travel */
    portalCd = Math.max(0, portalCd - dt);
    if (portalCd <= 0) {
      var pfx = Math.floor(player.x), pfz = Math.floor(player.z), pfy1 = Math.floor(player.y + 0.2), pfy2 = Math.floor(player.y + 1.3);
      var pb1 = WD.get(world, pfx, pfy1, pfz), pb2 = WD.get(world, pfx, pfy2, pfz);
      if (!portalBlock(pb1) && !portalBlock(pb2)) {
        /* brushing against a frame: the glow catches you when the column just ahead is a live portal at body height */
        for (var pdi = 0; pdi < 4; pdi++) {
          var pox = pdi === 0 ? 1 : pdi === 1 ? -1 : 0, poz = pdi === 2 ? 1 : pdi === 3 ? -1 : 0;
          var ptx = Math.floor(player.x + pox * 0.62), ptz = Math.floor(player.z + poz * 0.62);
          if (ptx === pfx && ptz === pfz) continue;
          var tb1 = WD.get(world, ptx, pfy1, ptz), tb2 = WD.get(world, ptx, pfy2, ptz), tb3 = WD.get(world, ptx, pfy2 + 1, ptz);
          if ((portalBlock(tb1) && portalBlock(tb2)) || (tb1 === B.VOIDSTONE && portalBlock(tb2) && portalBlock(tb3))) { pb1 = tb1; pb2 = tb2; break; }
        }
      }
      var inP = (pb1 === B.EMBER_PORTAL || pb2 === B.EMBER_PORTAL) ? "ember" : ((pb1 === B.VOID_PORTAL || pb2 === B.VOID_PORTAL) ? "void" : null);
      if (inP) {
        portalT += dt;
        /* the glow catches you: walking into a portal slows you to a stop so it can pull you through */
        player.vx *= Math.exp(-9 * dt); player.vz *= Math.exp(-9 * dt);
        if (Math.random() < dt * 24) spawnParticle({ x: player.x + rnd(-0.5, 0.5), y: player.y + rnd(0.2, 1.8), z: player.z + rnd(-0.5, 0.5), vx: rnd(-0.3, 0.3), vy: rnd(0.6, 1.4), vz: rnd(-0.3, 0.3), size: rnd(0.05, 0.1), life: rnd(0.4, 0.8), color: inP === "ember" ? 0xff9a2e : 0xc46bff, grav: -1, drag: 1 });
        if (portalT > 0.6) { portalT = 0; portalCd = 2.4; usePortal(inP); return; }
      } else portalT = 0;
    } else portalT = 0;
    var fx = player.fx; for (var fk in fx) if (fx[fk] > 0) fx[fk] = Math.max(0, fx[fk] - dt);
    if (fx.regen > 0 && worldMode === "survival") {
      player.regenAcc += dt;
      if (player.regenAcc >= 2) { player.regenAcc = 0; if (player.hp < MAX_HP) { heal(1); if (mode === "playing") burstPuff(player.x, player.y + 1.1, player.z, 0xff8aa8, 4, 0.7); } }
    } else player.regenAcc = 0;
    var fireRes = fx.fireres > 0, waterBreath = fx.breath > 0;
    if (worldMode === "survival") {
      if (player.inLava) {
        player.burnT = fireRes ? 0 : 4; lavaT -= dt;
        if (lavaT <= 0) { lavaT = 0.5; if (!fireRes) { player.iframe = 0; hurtPlayer(4, player.x + 0.4, player.z, "You tried to swim in lava"); if (mode !== "playing") return; } }
      }
      if (player.burnT > 0 && !player.inWater && !fireRes) {
        player.burnT -= dt; player.burnAcc2 = (player.burnAcc2 || 0) + dt;
        if (player.burnAcc2 > 1.1) { player.burnAcc2 = 0; player.iframe = 0; hurtPlayer(1, player.x + 0.3, player.z, "You burned to death"); if (mode !== "playing") return; }
        if (Math.random() < dt * 14) spawnParticle({ x: player.x + rnd(-0.3, 0.3), y: player.y + rnd(0.4, 1.6), z: player.z + rnd(-0.3, 0.3), vx: 0, vy: rnd(0.8, 1.6), vz: 0, size: rnd(0.05, 0.1), life: 0.4, color: 0xff9a3a, grav: -2, drag: 1 });
      } else if (player.inWater) player.burnT = 0;
      if (player.eyeInWater && !waterBreath) {
        player.breath = Math.max(0, player.breath - dt);
        if (player.breath <= 0) { drownT -= dt; if (drownT <= 0) { drownT = 1.3; player.iframe = 0; hurtPlayer(2, player.x + 0.4, player.z, "You drowned"); if (mode !== "playing") return; } }
      } else { player.breath = Math.min(MAX_BREATH, player.breath + dt * 4); drownT = 0; }
      var spdNow = Math.hypot(player.vx, player.vz);
      hungerDrain += dt * (player.sprinting ? 0.105 : spdNow > 1.2 ? 0.06 : 0.026);
      if (hungerDrain >= 1) { hungerDrain -= 1; if (player.hunger > 0) player.hunger = Math.max(0, player.hunger - 1); }
      if (player.hunger >= 18 && player.hp < MAX_HP) {
        player.regenAcc += dt;
        if (player.regenAcc > 3.2) { player.regenAcc = 0; heal(1); if (player.hunger > 17 && Math.random() < 0.5) hungerDrain += 0.5; }
      } else if (player.hunger < 18) player.regenAcc = 0;
      if (player.hunger <= 0) { starveT -= dt; if (starveT <= 0) { starveT = 3.6; player.iframe = 0; hurtPlayer(1, player.x + 0.3, player.z, "You starved"); if (mode !== "playing") return; } } else starveT = 0;
    } else { player.breath = MAX_BREATH; player.burnT = 0; }
    var sp = Math.hypot(player.vx, player.vz);
    if (player.onGround && sp > 1.4) { player.stepDist += sp * dt; if (player.stepDist > 2.0) { player.stepDist = 0; audio.sfx("step"); burstPuff(player.x, player.y - 0.1, player.z, 0xd7ddc8, 1, 0.45); } }
    D.waterTint.classList.toggle("on", player.eyeInWater || player.inLava);
    D.hurtFlash.style.opacity = clamp(player.flash, 0, 1).toFixed(2);
    updateVitals();
  }
  function updateCameraPlay(dt) {
    var sp = Math.hypot(player.vx, player.vz);
    player.moving = damp(player.moving, (player.onGround && sp > 0.8) ? 1 : 0, 8, dt);
    if (player.onGround && sp > 0.5) player.bobT += dt * (5.4 + sp * 0.8);
    var bob = Math.sin(player.bobT * 2) * 0.03 * player.moving;
    var fovT = (player.sprinting ? 80 : 74) + (player.inWater ? -4 : 0);
    camera.fov = damp(camera.fov, fovT, 5, dt); camera.updateProjectionMatrix();
    var sh = player.shake;
    camera.position.set(player.x + Math.sin(worldTime * 57) * sh * 0.04, player.y + EYE + bob + Math.sin(worldTime * 71) * sh * 0.03, player.z + Math.cos(worldTime * 49) * sh * 0.04);
    camera.rotation.set(player.pitch + Math.sin(worldTime * 77) * sh * 0.02, player.yaw + Math.sin(worldTime * 53) * sh * 0.02, Math.sin(worldTime * 63) * sh * 0.03);
  }

  /* ---------------------------------------------------------------- targeting, mining, placing, combat */
  function heldItem() { var id = hotbar[sel]; if (!id) return null; if (ITEMS[id] && !ITEMS[id].tool && !ITEMS[id].rod && getCount(id) <= 0) return null; return id; }
  function selectedItem() { return heldItem(); }
  function toolPrefFor(b) {
    if (b === B.LOG || b === B.PLANKS || b === B.WORKBENCH || b === B.CHEST || b === B.BED || b === B.ACACIA_LOG || b === B.DARK_PLANKS || b === B.HAY_BALE || b === B.BLAST_KEG) return "axe";
    if (b === B.GRASS || b === B.DIRT || b === B.SAND || b === B.SNOW || b === B.CINDERSOIL || b === B.FARMLAND || b === B.MUD || b === B.SWAMP_GRASS || b === B.SAVANNA_GRASS || b === B.MESA_SAND || b === B.PACKED_PATH) return "shovel";
    if (b === B.LEAVES || b === B.WOOL || b === B.CROP || b === B.CROP_RIPE || b === B.EMBERBLOOM || b === B.CORN_CROP || b === B.CORN_RIPE || b === B.TOMATO_CROP || b === B.TOMATO_RIPE || b === B.PUMPKIN_CROP || b === B.PUMPKIN_RIPE || b === B.ACACIA_LEAVES || b === B.VINE || b === B.REED || b === B.GLOWCAP || b === B.CACTUS || b === B.SAPLING) return "hoe";
    return "pick";
  }
  function canMineBlock(b) {
    var def = DEFS[b]; if (!def) return { ok: false, msg: "Cannot break that" };
    if (b === B.BEDROCK) return { ok: false, msg: "Bedrock will not budge" };
    if (b === B.PALE_ALTAR || def.portal || b === B.LAVA || b === B.WATER) return { ok: false, msg: "That cannot be broken" };
    if (worldMode === "creative") return { ok: true, time: 0.055 };
    var id = heldItem(), it = id ? ITEMS[id] : null, tier = (it && it.tool === "pick") ? it.tier : 0;
    if (def.pick === 1 && tier < 1) return { ok: false, msg: "Needs a wooden pickaxe" };
    if (def.pick === 2 && tier < 2) return { ok: false, msg: "Needs a stone pickaxe" };
    if (def.pick === 3 && tier < 3) return { ok: false, msg: "Needs an iron pickaxe" };
    if (def.pick === 4 && tier < 4) return { ok: false, msg: "Needs a diamond or steel pickaxe" };
    var speed = 1;
    if (it && it.tool && it.speed) {
      var pref = toolPrefFor(b), effB = (enchants[id] && enchants[id].eff ? enchants[id].eff * 2.2 : 0);
      if (it.tool === pref) speed = it.speed + effB;
      else if (it.tool === "pick" && def.pick > 0) speed = it.speed + effB;
      else if (it.tool === "sword") speed = 1.45;
      else if (effB) speed = 1 + effB * 0.45;
    }
    if (player.fx && player.fx.haste > 0) speed *= 1.45;
    return { ok: true, time: Math.max(0.06, def.hard / speed) };
  }
  function toolBarInfo(id) {
    var it = ITEMS[id]; if (!it || !it.dur) return null;
    var used = toolUse[id] || 0, left = Math.max(0, it.dur - used);
    return { left: left, max: it.dur, frac: left / it.dur };
  }
  function wearTool(n) {
    if (mode !== "playing" && mode !== "inventory") return;
    var id = heldItem(); if (!id) return; var it = ITEMS[id]; if (!it || !it.dur) return;
    var eW = enchants[id];
    if (eW && eW.unb && Math.random() < Math.min(0.75, eW.unb * 0.22)) return; /* Unbreaking: this use costs nothing */
    toolUse[id] = (toolUse[id] || 0) + (n || 1);
    if (toolUse[id] >= it.dur) {
      delete toolUse[id]; delete enchants[id];
      feedText(it.name + " broke", "warn"); audio.sfx("break_wood");
      removeItem(id, 1);
      refreshHotbar(); if (mode === "inventory") refreshInventory();
    } else refreshHotbar();
  }
  function recalcTargetNow() {
    if (!world) { target = null; return null; }
    var cp = Math.cos(player.pitch), dx = -Math.sin(player.yaw) * cp, dy = Math.sin(player.pitch), dz = -Math.cos(player.yaw) * cp;
    target = WD.raycast(world, player.x, player.y + EYE, player.z, dx, dy, dz, REACH);
    return target;
  }
  function playerBoxOverlapsCell(cx, cy, cz) {
    return player.x + HALF_W > cx && player.x - HALF_W < cx + 1 && player.y + P_HEIGHT > cy && player.y < cy + 1 && player.z + HALF_W > cz && player.z - HALF_W < cz + 1;
  }
  function placeInfoAt(t) {
    if (!t) return null;
    var x = t.x + t.nx, y = t.y + t.ny, z = t.z + t.nz;
    if (!WD.inBounds(x, y, z)) return null;
    var cur = WD.get(world, x, y, z); if (cur !== B.AIR && cur !== B.WATER) return null;
    return { x: x, y: y, z: z };
  }
  function canPlaceBlockAt(block, x, y, z) {
    if (!WD.inBounds(x, y, z)) return false;
    var cur = WD.get(world, x, y, z); if (cur !== B.AIR && cur !== B.WATER) return false;
    var def = DEFS[block]; if (!def) return false;
    if (def.solid && playerBoxOverlapsCell(x, y, z)) return false;
    if (block === B.TORCH) {
      var nb = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], ok = false;
      for (var i = 0; i < nb.length; i++) { var n = nb[i]; if (WD.opaqueBlock(WD.get(world, x + n[0], y + n[1], z + n[2]))) { ok = true; break; } }
      if (!ok) return false;
    }
    return true;
  }
  function updateTargetVisuals() {
    npcAim = (mode === "playing" && dimName === "overworld") ? findVillagerInFront() : null;
    if (npcAim) {
      if (selBox) { selBox.visible = false; ghostBox.visible = false; crackMesh.visible = false; }
      D.breakRing.classList.remove("show");
      D.targetLabel.textContent = (TRADES[npcAim.kind] ? TRADES[npcAim.kind].title : "Villager") + " · right-click to trade";
      D.targetLabel.classList.remove("warn"); D.targetLabel.classList.add("show");
      return;
    }
    if (target && mode === "playing") {
      selBox.visible = true; selBox.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
      var id = heldItem(), it = id ? ITEMS[id] : null, pi = null;
      if (it && it.block && getCount(id) > 0) { pi = placeInfoAt(target); if (pi && !canPlaceBlockAt(it.block, pi.x, pi.y, pi.z)) pi = null; }
      ghostBox.visible = !!pi; if (pi) ghostBox.position.set(pi.x + 0.5, pi.y + 0.5, pi.z + 0.5);
      var key = target.x + "," + target.y + "," + target.z, st = 0;
      if (mining.progress > 0 && mining.key === key) st = mining.progress < 0.34 ? 1 : mining.progress < 0.67 ? 2 : 3;
      if (st > 0) { crackMesh.visible = true; crackMesh.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5); if (crackStage !== st) { crackStage = st; crackMesh.material.map = crackTextures[st - 1]; crackMesh.material.needsUpdate = true; } }
      else crackMesh.visible = false;
      var active = mining.progress > 0.001 && mining.key === key;
      D.breakRing.classList.toggle("show", active); D.breakRing.style.setProperty("--p", clamp(mining.progress, 0, 1).toFixed(3));
      var nm = DEFS[target.block].name, cm = canMineBlock(target.block);
      if (!cm.ok) { D.targetLabel.textContent = nm + " · " + cm.msg; D.targetLabel.classList.add("warn"); }
      else { D.targetLabel.textContent = nm + (active ? " · " + Math.round(clamp(mining.progress, 0, 1) * 100) + "%" : ""); D.targetLabel.classList.remove("warn"); }
      D.targetLabel.classList.add("show");
    } else {
      selBox.visible = false; ghostBox.visible = false; crackMesh.visible = false; D.breakRing.classList.remove("show"); D.targetLabel.classList.remove("show");
    }
  }
  function findMobInFront() {
    if (!mobs.length) return null;
    var cp = Math.cos(player.pitch), fx = -Math.sin(player.yaw) * cp, fy = Math.sin(player.pitch), fz = -Math.cos(player.yaw) * cp;
    var ox = player.x, oy = player.y + EYE, oz = player.z, best = null, bestScore = 1e9;
    for (var i = 0; i < mobs.length; i++) {
      var m = mobs[i], hy = (m.def && m.def.hitY) || 0.6;
      var mx = m.x - ox, my = (m.y + hy) - oy, mz = m.z - oz, d = Math.sqrt(mx * mx + my * my + mz * mz) || 0.001;
      if (d > 4.4 + ((m.def && m.def.tall) ? 1.4 : 0)) continue;
      var dot = (mx * fx + my * fy + mz * fz) / d; if (dot < 0.4) continue;
      var score = d - dot * 1.8; if (score < bestScore) { bestScore = score; best = m; }
    }
    return best;
  }
  function tryMeleeAttack() {
    if (mode !== "playing" || attackCd > 0) return false;
    var m = findMobInFront(); attackCd = 0.42; swing = 1; audio.sfx("swing");
    var id = heldItem(), it = id ? ITEMS[id] : null, dmg = (it && it.dmg) ? it.dmg : 2;
    if (id && enchants[id] && enchants[id].sharp) dmg += Math.round(enchants[id].sharp * 1.5);
    if (player.fx && player.fx.strength > 0) dmg = Math.round(dmg * 1.4);
    /* falling strike: hitting a creature while you drop down lands a critical hit */
    var crit = !player.onGround && player.vy < -0.4 && !player.flying && worldMode !== "creative";
    if (crit) dmg = Math.round(dmg * 1.5);
    if (dimName === "void" && dragon && dragon.hp > 0) {
      var cp0 = Math.cos(player.pitch), fx0 = -Math.sin(player.yaw) * cp0, fy0 = Math.sin(player.pitch), fz0 = -Math.cos(player.yaw) * cp0;
      var dx0 = dragon.x - player.x, dy0 = (dragon.y + dragon.hitY) - (player.y + EYE), dz0 = dragon.z - player.z, d3 = Math.sqrt(dx0 * dx0 + dy0 * dy0 + dz0 * dz0) || 0.001;
      if (d3 < 7.4 && (dx0 * fx0 + dy0 * fy0 + dz0 * fz0) / d3 > 0.25) {
        damageDragon(dmg);
        if (crit) { burstPuff(dragon.x, dragon.y + dragon.hitY, dragon.z, 0xffe27a, 10, 1.4); floatText("CRIT -" + dmg, dragon.x, dragon.y + dragon.hitY + 0.7, dragon.z, ""); }
        if (id && enchants[id] && enchants[id].vamp && Math.random() < enchants[id].vamp * 0.22) heal(1);
        if (worldMode !== "creative") wearTool(1);
        return true;
      }
    }
    if (!m) return false;
    m.hp -= dmg; m.flashT = 0.2; m.stun = 0.32;
    var hy2 = m.def.hitY || 0.6;
    var dx = m.x - player.x, dz = m.z - player.z, dl = Math.hypot(dx, dz) || 1;
    m.kx = dx / dl * 5.6; m.kz = dz / dl * 5.6; if (m.onGround) { m.vy = 3.3; m.onGround = false; }
    burstPuff(m.x, m.y + hy2, m.z, m.def.passive ? 0xf0c0b0 : 0x8b5cab, 6, 1.1);
    if (crit) burstPuff(m.x, m.y + hy2 + 0.2, m.z, 0xffe27a, 8, 1.3);
    floatText((crit ? "CRIT -" : "-") + dmg, m.x, m.y + hy2 + 0.75, m.z, "");
    audio.sfx("hit"); player.shake = Math.max(player.shake, 0.3);
    if (m.def.passive) m.hurtFlee = 4.5;
    if (id && enchants[id] && enchants[id].vamp && Math.random() < enchants[id].vamp * 0.22) heal(1);
    if (worldMode !== "creative") wearTool(1);
    if (m.hp <= 0) killMob(m);
    return true;
  }
  function mineTick(dt) {
    if (!target) { mining.progress = 0; mining.key = ""; return; }
    var key = target.x + "," + target.y + "," + target.z, can = canMineBlock(target.block);
    if (!can.ok) {
      if (key !== warnKey || warnT <= 0) { feedText(can.msg, "warn"); audio.sfx("error"); warnKey = key; warnT = 0.9; }
      mining.progress = 0; mining.key = key; return;
    }
    if (mining.key !== key) { mining.key = key; mining.progress = 0; mining.block = target.block; }
    mining.time = can.time;
    if (swing <= 0.42) swing = 1;
    mining.progress += dt / can.time;
    if (mining.progress >= 1) { var t = target; breakBlock(t); }
  }
  function breakBlock(t) {
    if (!t) return false;
    var b = t.block, def = DEFS[b]; if (!def) return false;
    var creative = worldMode === "creative";
    setWorldBlock(t.x, t.y, t.z, B.AIR);
    burstBlock(t.x + 0.5, t.y + 0.5, t.z + 0.5, b, 12, !creative);
    audio.sfx("break_" + (def.snd || "stone")); stats.mined++; swing = 1;
    if (!creative) {
      if (b === B.LEAVES) {
        var r = Math.random();
        if (r < 0.14) addItem("sapling", 1, false); else if (r < 0.36) addItem("apple", 1, false); else if (r < 0.58) addItem("stick", 1, false); else if (r < 0.8) addItem("leaves", 1, false); else if (r < 0.9) addItem("seeds", 1, false);
      } else if (b === B.SWAMP_GRASS) {
        var rs2 = Math.random(); if (rs2 < 0.2) addItem("seeds", 1, false); else if (rs2 < 0.3) addItem("glowcap", 1, false); else addItem("mud", 1, false);
      } else if (b === B.SAVANNA_GRASS) {
        var rs3 = Math.random(); if (rs3 < 0.22) addItem("corn_seeds", 1, false); else if (rs3 < 0.4) addItem("tomato_seeds", 1, false); else addItem("dirt", 1, false);
      } else if (b === B.GRASS) {
        var rg = Math.random(); if (rg < 0.16) addItem("seeds", 1, false); else if (rg < 0.24) addItem("apple", 1, false); else addItem("dirt", 1, false);
      } else if (b === B.CROP) { addItem("seeds", 1, false); }
      else if (b === B.CROP_RIPE) { addItem("wheat", 1 + (Math.random() < 0.5 ? 1 : 0), false); if (Math.random() < 0.7) addItem("seeds", 1, false); }
      else if (b === B.CORN_CROP) { addItem("corn_seeds", 1, false); }
      else if (b === B.CORN_RIPE) { addItem("corn", 1 + (Math.random() < 0.55 ? 1 : 0), false); if (Math.random() < 0.7) addItem("corn_seeds", 1, false); addAdv("corn"); }
      else if (b === B.TOMATO_CROP) { addItem("tomato_seeds", 1, false); }
      else if (b === B.TOMATO_RIPE) { addItem("tomato", 1 + (Math.random() < 0.5 ? 1 : 0), false); if (Math.random() < 0.65) addItem("tomato_seeds", 1, false); addAdv("tomato"); }
      else if (b === B.PUMPKIN_CROP) { addItem("pumpkin_seeds", 1, false); }
      else if (b === B.PUMPKIN_RIPE) { addItem("pumpkin", 1, false); if (Math.random() < 0.7) addItem("pumpkin_seeds", 1, false); addAdv("pumpkin"); }
      else if (b === B.GLOWCAP) { addItem("glowcap", 1 + (Math.random() < 0.25 ? 1 : 0), false); addAdv("glowcap"); }
      else if (b === B.ACACIA_LEAVES) { var ral = Math.random(); if (ral < 0.4) addItem("acacia_leaves", 1, false); else if (ral < 0.7) addItem("stick", 1, false); else if (ral < 0.85) addItem("corn_seeds", 1, false); }
      else if (b === B.CACTUS) { addItem("cactus", 1, false); addAdv("cactus"); }
      else if (b === B.COPPER_ORE) { addItem("raw_copper", 1 + (Math.random() < 0.3 ? 1 : 0), false); addXp(2); addAdv("copper"); }
      else if (b === B.TIN_ORE) { addItem("raw_tin", 1 + (Math.random() < 0.3 ? 1 : 0), false); addXp(2); addAdv("tin"); }
      else if (b === B.IRON) { addItem("raw_iron", 1 + (Math.random() < 0.3 ? 1 : 0), false); addXp(2); }
      else if (b === B.COAL) { addItem("coal", 1 + (Math.random() < 0.35 ? 1 : 0), false); addXp(2); }
      else if (b === B.GOLD_ORE) { addItem("raw_gold", 1, false); addXp(3); }
      else if (b === B.DIAMOND_ORE) { addItem("diamond", 1, false); addXp(8); }
      else if (b === B.EMBERQUARTZ) { addItem("ember_quartz", 1, false); addXp(3); }
      else if (b === B.ARCANITE_ORE) { addItem("arcanite", 1 + (Math.random() < 0.25 ? 1 : 0), false); addXp(3); }
      else if (b === B.VOID_CRYSTAL) { addItem("crystal_shard", 1, false); }
      else if (def.drop) addItem(def.drop, 1, false);
      /* Fortune: a chance at extra ore for every level */
      var fortId = heldItem(), fortL = fortId && enchants[fortId] && enchants[fortId].fort ? enchants[fortId].fort : 0;
      if (fortL > 0) {
        var fortDrop = b === B.COPPER_ORE ? "raw_copper" : b === B.TIN_ORE ? "raw_tin" : b === B.COAL ? "coal" : b === B.IRON ? "raw_iron" : b === B.GOLD_ORE ? "raw_gold" : b === B.DIAMOND_ORE ? "diamond" : b === B.EMBERQUARTZ ? "ember_quartz" : b === B.ARCANITE_ORE ? "arcanite" : null;
        if (fortDrop) for (var fo = 0; fo < fortL; fo++) if (Math.random() < 0.2) addItem(fortDrop, 1, false);
      }
      if (def.xp && b !== B.IRON && b !== B.COAL && b !== B.GOLD_ORE && b !== B.EMBERQUARTZ && b !== B.ARCANITE_ORE) addXp(def.xp);
      if (b !== B.TORCH && !def.plant && !def.cross) wearTool(1);
    }
    if (b === B.VOID_CRYSTAL) {
      audio.sfx("crystal"); burstPuff(t.x + 0.5, t.y + 0.5, t.z + 0.5, 0xff7ae6, 18, 2.4);
      feedText("Void Crystal shattered", "warn");
      if (dragon) {
        dragon.crystals = dragon.crystals.filter(function (c) { return !(c[0] === t.x && c[1] === t.y && c[2] === t.z); });
        if (dragon.hp > 0) damageDragon(6, true);
        if (D.bossFill) D.bossFill.style.width = clamp(dragon.hp / dragon.maxHp * 100, 0, 100).toFixed(1) + "%";
      }
      addAdv("crystal");
    }
    if (b === B.CHEST) { delete chests[dimName + ":" + t.x + "," + t.y + "," + t.z]; }
    if (b === B.PISTON) onPistonRemoved(t.x, t.y, t.z);
    if (b === B.DOOR_OPEN && mech.powerDoors) delete mech.powerDoors[mechKey(t.x, t.y, t.z)];
    if (mech.pistons) delete mech.pistons[mechKey(t.x, t.y, t.z)];
    touchMech(t.x, t.y, t.z);
    if (b === B.FURNACE) floatText("Furnace", t.x + 0.5, t.y + 1.1, t.z + 0.5, "");
    target = null; mining.progress = 0; mining.key = ""; crackStage = 0;
    saveTimer = Math.max(saveTimer, 3.5);
    return true;
  }
  function eatSelected(id) {
    var it = ITEMS[id]; if (!it || !it.food) return false;
    if (worldMode === "survival" && player.hunger >= MAX_HUNGER && player.hp >= MAX_HP) { feedText("You are not hungry", ""); return true; }
    removeItem(id, 1);
    if (worldMode === "survival") {
      player.hunger = Math.min(MAX_HUNGER, player.hunger + it.food);
      if (player.hp < MAX_HP && it.food >= 4) heal(1);
    }
    floatText("+" + it.food + " food", player.x, player.y + 1.9, player.z, "heal");
    burstPuff(player.x, player.y + 1.3, player.z, 0xe8b56a, 5, 0.8); audio.sfx("eat"); swing = 1; feedText("Ate " + it.name, "");
    if (id === "mushroom_stew") addAdv("stew");
    if (id === "roasted_corn" || id === "pumpkin_pie" || id === "tomato_bread") addAdv("baked");
    updateVitals();
    return true;
  }
  function findFramePortal(x, y, z) {
    for (var d = 0; d < 2; d++) {
      for (var fo = -3; fo <= 0; fo++) for (var fyo = -4; fyo <= 0; fyo++) {
        var x0 = d === 0 ? x + fo : x, z0 = d === 0 ? z : z + fo, y0 = y + fyo;
        var valid = true, interior = [];
        for (var ix = 0; ix <= 3 && valid; ix++) for (var iy = 0; iy <= 4 && valid; iy++) {
          var bx = x0 + (d === 0 ? ix : 0), by = y0 + iy, bz = z0 + (d === 1 ? ix : 0);
          var edge = (ix === 0 || ix === 3 || iy === 0 || iy === 4);
          if (!WD.inBounds(bx, by, bz)) { valid = false; break; }
          var cur = WD.get(world, bx, by, bz);
          if (edge) { if (cur !== B.VOIDSTONE) valid = false; }
          else { if (cur === B.AIR || cur === B.CROP || cur === B.CROP_RIPE || cur === B.EMBERBLOOM || cur === B.TORCH) interior.push([bx, by, bz]); else valid = false; }
        }
        if (valid) return { x0: x0, y0: y0, z0: z0, interior: interior };
      }
    }
    return null;
  }
  function tryUseSparkstone() {
    recalcTargetNow();
    var cands = [];
    if (target) {
      cands.push([target.x, target.y, target.z]);
      var nb = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      for (var i = 0; i < 6; i++) cands.push([target.x + nb[i][0], target.y + nb[i][1], target.z + nb[i][2]]);
    } else { cands.push([Math.floor(player.x), Math.floor(player.y), Math.floor(player.z)]); }
    for (var c = 0; c < cands.length; c++) {
      var cc = cands[c]; if (WD.get(world, cc[0], cc[1], cc[2]) !== B.VOIDSTONE) continue;
      var fr = findFramePortal(cc[0], cc[1], cc[2]);
      if (fr) {
        for (var k = 0; k < fr.interior.length; k++) { var p = fr.interior[k]; setWorldBlock(p[0], p[1], p[2], B.EMBER_PORTAL); }
        for (var k2 = 0; k2 < fr.interior.length; k2++) { var q = fr.interior[k2]; burstPuff(q[0] + 0.5, q[1] + 0.5, q[2] + 0.5, 0xff9a2e, 8, 1.6); }
        audio.sfx("portal"); showBanner("PORTAL LIT", "Step into the Emberdepths", 3.2); swing = 1; saveTimer = Math.max(saveTimer, 4); return true;
      }
    }
    feedText("Needs a Voidstone frame: 4 wide, 5 tall, empty 2x3 inside", "warn"); audio.sfx("error"); return false;
  }
  function tryUseVoidEye() {
    recalcTargetNow();
    if (!target || target.block !== B.PALE_ALTAR) { feedText("Use the Void Eye on the Pale Altar (shrine at X 24, Z 70)", "warn"); audio.sfx("error"); return false; }
    var sh = world.shrine;
    if (!sh) { feedText("The altar is silent", "warn"); return false; }
    if (WD.get(world, sh.portal.x0, sh.portal.y0, sh.portal.z) === B.VOID_PORTAL) { feedText("The Pale portal is already open", ""); return true; }
    for (var px = sh.portal.x0; px <= sh.portal.x1; px++) for (var py = sh.portal.y0; py <= sh.portal.y1; py++) setWorldBlock(px, py, sh.portal.z, B.VOID_PORTAL);
    for (var px2 = sh.portal.x0; px2 <= sh.portal.x1; px2++) for (var py2 = sh.portal.y0; py2 <= sh.portal.y1; py2++) burstPuff(px2 + 0.5, py2 + 0.5, sh.portal.z + 0.5, 0xc46bff, 10, 1.8);
    if (worldMode !== "creative") removeItem("void_eye", 1);
    audio.sfx("portal"); showBanner("THE PALE PORTAL OPENS", "Step through to the Pale Void", 3.4); addAdv("eye"); swing = 1; saveTimer = Math.max(saveTimer, 4);
    return true;
  }
  function useBed(x, y, z) {
    if (dimName !== "overworld") { feedText("You can only sleep in the overworld", "warn"); return; }
    player.spawn = { x: x + 0.5, y: y + 1.02, z: z + 0.5 };
    if (!nightNow()) { feedText("Spawn point set. Sleep again after dark.", ""); audio.sfx("bed"); return; }
    dayTime = 0.02; day++; flags.survivedNight = true; addAdv("night"); clearMobs(false); player.hp = Math.max(player.hp, MAX_HP - 2); player.burnT = 0; clearProjectiles();
    showBanner("GOOD MORNING", "Day " + day + " · spawn point set", 3.4); audio.sfx("dawn"); updateVitals(); updateGuide(); addAdv("bed"); saveTimer = Math.max(saveTimer, 2);
  }
  var CHEST_LOOT = {
    shrine: [["bread", 2], ["apple", 3], ["cooked_pork", 2], ["torch", 6], ["iron", 2], ["seeds", 4]],
    ember: [["ember_quartz", 4], ["gold_ingot", 2], ["cooked_pork", 2], ["emberlight", 3], ["iron", 3]],
    bog: [["glowcap", 4], ["reed", 3], ["vine", 3], ["dark_planks", 8], ["mushroom_stew", 1], ["pumpkin_seeds", 3]],
    mesa: [["raw_copper", 5], ["raw_tin", 4], ["mesa_clay", 6], ["lantern", 2], ["bronze_ingot", 1], ["terracotta_bricks", 6]],
    savanna: [["corn_seeds", 4], ["tomato_seeds", 4], ["pumpkin_seeds", 3], ["hay_bale", 2], ["bread", 2], ["emerald", 2]],
    camp: [["torch", 4], ["bread", 2], ["apple", 2], ["raw_copper", 2], ["corn", 2], ["string", 2]]
  };
  function chestKeyOf(x, y, z) { return dimName + ":" + x + "," + y + "," + z; }
  function openChestAt(x, y, z) {
    if (mode !== "playing") return;
    var key = chestKeyOf(x, y, z);
    if (!chests[key]) {
      chests[key] = {};
      var loots = (world && world.lootChests) || [];
      for (var i = 0; i < loots.length; i++) {
        var l = loots[i];
        if (l[0] === x && l[1] === y && l[2] === z) {
          var list = CHEST_LOOT[l[3]] || [];
          for (var j = 0; j < list.length; j++) chests[key][list[j][0]] = (chests[key][list[j][0]] || 0) + list[j][1];
          addAdv("chest");
          if (l[3] === "bog") addAdv("bogchest");
          if (l[3] === "mesa") addAdv("mesavault");
          break;
        }
      }
    }
    openChest = { key: key, x: x, y: y, z: z };
    mode = "inventory"; lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; mouseMask = 0; player.jumpQ = 0;
    updateTargetVisuals(); document.body.classList.add("inv-open"); invTab = "craft"; refreshInventory(); D.invScreen.classList.remove("hidden"); hideBanner(); D.mouseHint.classList.add("hidden"); releaseLock(); audio.sfx("chest");
  }
  function useInteractive(t) {
    if (!t) return false;
    var b = t.block;
    if (b === B.CHEST) { openChestAt(t.x, t.y, t.z); return true; }
    if (b === B.BED) { useBed(t.x, t.y, t.z); return true; }
    if (b === B.PALE_ALTAR) { return tryUseVoidEye(); }
    if (b === B.FURNACE) { openInventory(); invTab = "craft"; craftFilter = "smelt"; refreshInventory(); feedText("Add ore and fuel, then press Smelt", ""); return true; }
    if (b === B.ENCHANT_TABLE) { openEnchantTable(); return true; }
    if (b === B.BREW_STAND) { openInventory(); invTab = "craft"; stationMode = "craft"; craftFilter = "brew"; refreshInventory(); feedText("Pick a brew: base flask plus one ingredient", ""); return true; }
    if (b === B.LEVER_OFF || b === B.LEVER_ON) return toggleLever(t.x, t.y, t.z);
    if (b === B.DOOR_CLOSED || b === B.DOOR_OPEN) return toggleDoor(t.x, t.y, t.z);
    if (b === B.PLATE_OFF || b === B.PLATE_ON) { feedText("Pressure plates work when you stand on them", ""); return true; }
    if (b === B.PISTON) { feedText("Pistons push when sparkwire powers them", ""); return true; }
    if (b === B.BLAST_KEG) return igniteKeg(t.x, t.y, t.z, 2.2);
    return false;
  }
  function tryPlace() {
    if (mode !== "playing" || placeCd > 0) return false;
    var id = heldItem();
    recalcTargetNow();
    /* blocks with a use (chest, bed, altar, furnace, enchanting table, brewing stand, lever, door) win over the held item */
    if (id === "sparkstone") { placeCd = 0.3; return tryUseSparkstone(); }
    if (id === "void_eye") { placeCd = 0.3; return tryUseVoidEye(); }
    if (target && DEFS[target.block] && DEFS[target.block].use) { placeCd = 0.3; return useInteractive(target); }
    /* talk to a villager in front of you */
    var tv = findVillagerInFront(); if (tv) { placeCd = 0.3; openTrade(tv); return true; }
    /* fishing rod: right-click casts, right-click again reels in */
    if (id === "fishing_rod") { placeCd = 0.3; if (fishing.active) return reelRod(); return castRod(); }
    if (!id) return false;
    var it = ITEMS[id];
    /* wheat: feed a farm animal. Two fed animals of the same kind make a baby. */
    if (id === "wheat") {
      var fm = findMobInFront();
      if (fm && fm.def.passive && FARM_ANIMALS[fm.type] && !fm.baby) {
        placeCd = 0.35; swing = 1;
        if (fm.breedCd > 0) { feedText(fm.def.name + " needs a rest before breeding again", "warn"); audio.sfx("error"); return true; }
        if (worldMode !== "creative" && getCount("wheat") <= 0) return false;
        if (worldMode !== "creative") removeItem("wheat", 1);
        burstPuff(fm.x, fm.y + fm.def.hitY + 0.5, fm.z, 0xff7fa8, 7, 0.9); audio.sfx("eat");
        var mate = null, md2 = 1e9;
        for (var mi = 0; mi < mobs.length; mi++) {
          var om = mobs[mi]; if (!om || om === fm || om.type !== fm.type || om.baby || om.loveT <= 0 || om.breedCd > 0) continue;
          var dm2 = Math.hypot(om.x - fm.x, om.z - fm.z); if (dm2 < 7 && dm2 < md2) { md2 = dm2; mate = om; }
        }
        if (mate) {
          fm.loveT = 0; mate.loveT = 0; fm.breedCd = 28; mate.breedCd = 28;
          var bx2 = (fm.x + mate.x) / 2, bz2 = (fm.z + mate.z) / 2, by2 = Math.max(fm.y, mate.y) + 0.02;
          var baby = spawnMob(fm.type, bx2, by2, bz2);
          baby.baby = true; baby.growT = 70; baby.hp = baby.maxHp = Math.max(3, Math.ceil(fm.def.hp * 0.5));
          burstPuff(bx2, by2 + 0.5, bz2, 0xffb3cd, 12, 1.3);
          floatText("A baby " + fm.def.name + "!", bx2, by2 + 1.3, bz2, "");
          audio.sfx("levelup"); addXp(3);
        } else {
          fm.loveT = 22;
          floatText("\u2665", fm.x, fm.y + fm.def.hitY + 0.9, fm.z, "");
          feedText("Fed " + fm.def.name + " wheat. Feed a second " + fm.def.name + " nearby to breed", "");
        }
        return true;
      }
    }
    /* sapling: right-click grass or dirt to plant a new oak tree */
    if (it.block === B.SAPLING) {
      var soil = target ? target.block : 0;
      if (target && target.ny === 1 && (soil === B.GRASS || soil === B.DIRT || soil === B.SWAMP_GRASS || soil === B.SAVANNA_GRASS || soil === B.MUD)) {
        var px2 = target.x, py2 = target.y + 1, pz2 = target.z;
        if (WD.get(world, px2, py2, pz2) === B.AIR) {
          setWorldBlock(px2, py2, pz2, B.SAPLING); saplings.push({ x: px2, y: py2, z: pz2, age: 0, need: rnd(5, 10) });
          if (worldMode !== "creative") removeItem(id, 1);
          stats.placed++; placeCd = 0.24; swing = 1; audio.sfx("place"); burstPuff(px2 + 0.5, py2 + 0.3, pz2 + 0.5, 0x7dbd5a, 5, 0.8);
          target = null; saveTimer = Math.max(saveTimer, 3.5); return true;
        }
      }
      feedText("Saplings need grass or dirt to grow", "warn"); audio.sfx("error"); placeCd = 0.4; return false;
    }
    if (it.food) { eatSelected(id); placeCd = 0.3; return true; }
    if (it.potion) { placeCd = 0.3; return drinkPotion(id); }
    var seedCrop = id === "seeds" ? B.CROP : id === "corn_seeds" ? B.CORN_CROP : id === "tomato_seeds" ? B.TOMATO_CROP : id === "pumpkin_seeds" ? B.PUMPKIN_CROP : 0;
    if (seedCrop) {
      if (target && target.block === B.FARMLAND) {
        var sx = target.x, sy = target.y + 1, sz = target.z;
        if (WD.get(world, sx, sy, sz) === B.AIR) { setWorldBlock(sx, sy, sz, seedCrop); cropCoords.push([sx, sy, sz]); if (worldMode !== "creative") removeItem(id, 1); placeCd = 0.22; swing = 1; audio.sfx("place"); return true; }
      }
      feedText("Seeds need tilled farmland: use a hoe on dirt or grass", "warn"); audio.sfx("error"); placeCd = 0.4; return false;
    }
    if (it.tool === "hoe") {
      if (target && (target.block === B.GRASS || target.block === B.DIRT || target.block === B.SWAMP_GRASS || target.block === B.SAVANNA_GRASS)) {
        setWorldBlock(target.x, target.y, target.z, B.FARMLAND); stats.placed++; placeCd = 0.22; swing = 1; audio.sfx("place"); burstPuff(target.x + 0.5, target.y + 0.6, target.z + 0.5, 0x6b4b30, 4, 0.7); if (worldMode !== "creative") wearTool(1); target = null; return true;
      }
      feedText("Use the hoe on grass or dirt", "warn"); audio.sfx("error"); placeCd = 0.4; return false;
    }
    if (!it.block || getCount(id) <= 0) return false;
    if (it.block === B.TORCH && target) {
      var pi0 = placeInfoAt(target); if (!pi0 || !canPlaceBlockAt(B.TORCH, pi0.x, pi0.y, pi0.z)) return false;
    }
    var pi = placeInfoAt(target); if (!pi || !canPlaceBlockAt(it.block, pi.x, pi.y, pi.z)) return false;
    var placeBlock = stairsBlockFor(it.block, player.yaw);
    if (placeBlock === B.LEVER_OFF || placeBlock === B.WIRE_OFF || placeBlock === B.PLATE_OFF) {
      if (!WD.solidBlock(WD.get(world, pi.x, pi.y - 1, pi.z))) { feedText("Place it on solid ground", "warn"); audio.sfx("error"); placeCd = 0.4; return false; }
    }
    if (placeBlock === B.DOOR_CLOSED && playerBoxOverlapsCell(pi.x, pi.y, pi.z)) { feedText("You are standing in the doorway", "warn"); audio.sfx("error"); placeCd = 0.4; return false; }
    setWorldBlock(pi.x, pi.y, pi.z, placeBlock); if (worldMode !== "creative") removeItem(id, 1);
    if (placeBlock === B.PISTON) { mech.pistons = mech.pistons || {}; mech.pistons[mechKey(pi.x, pi.y, pi.z)] = pistonDirFor(player.yaw, player.pitch); }
    touchMech(pi.x, pi.y, pi.z);
    stats.placed++; placeCd = 0.22; swing = 1;
    if (it.block === B.TORCH && !flags.torched) { flags.torched = true; updateGuide(); }
    audio.sfx("place"); burstPuff(pi.x + 0.5, pi.y + 0.5, pi.z + 0.5, placeBlock === B.TORCH ? 0xffc25c : 0xffffff, 4, 0.7);
    if (placeBlock === B.FURNACE) { showBanner("FURNACE PLACED", "Add ore and fuel in your pack to smelt", 2.6); audio.sfx("craft"); }
    if (placeBlock === B.BED) showBanner("BED PLACED", "Right-click at night to sleep and set spawn", 2.6);
    if (placeBlock === B.ENCHANT_TABLE) showBanner("ENCHANTING TABLE", "Right-click with a tool or armour piece in hand", 2.8); audio.sfx("craft");
    if (placeBlock === B.BREW_STAND) showBanner("BREWING STAND", "Right-click to open the Brewing tab", 2.8); audio.sfx("craft");
    target = null; saveTimer = Math.max(saveTimer, 3.5); return true;
  }
  function updateAction(dt) {
    attackCd = Math.max(0, attackCd - dt); placeCd = Math.max(0, placeCd - dt); warnT = Math.max(0, warnT - dt);
    if (mode !== "playing") return;
    if (pendMine) { if (!mouseDown || isLocked) pendMine = false; else if (nowMs() - downT > 150) { pendMine = false; lmb = true; } }
    var wantMine = lmb || touch.mine;
    if (wantMine) {
      var m = findMobInFront();
      if (m) { if (attackCd <= 0) tryMeleeAttack(); }
      else mineTick(dt);
    } else if (mining.progress > 0) {
      mining.progress = Math.max(0, mining.progress - dt * 1.8); if (mining.progress <= 0) { mining.key = ""; mining.progress = 0; }
    }
  }

  /* ================================================================ village, trade, enchanting, brewing, fishing, contraptions, weather */
  var TRADES = {
    trader: { title: "Mira the Trader", tag: "Sells food, light and building basics. Buys farm goods and fish.", offers: [
      { give: { wheat: 8 }, get: { emerald: 1 } }, { give: { apple: 6 }, get: { emerald: 1 } }, { give: { raw_fish: 3 }, get: { emerald: 1 } },
      { give: { emerald: 1 }, get: { bread: 3 } }, { give: { emerald: 1 }, get: { torch: 4 } }, { give: { emerald: 2 }, get: { cooked_pork: 2 } }, { give: { emerald: 2 }, get: { planks: 16 } },
      { give: { corn: 6 }, get: { emerald: 1 } }, { give: { emerald: 2 }, get: { tomato_bread: 2 } }, { give: { emerald: 2 }, get: { pumpkin_pie: 1 } },
      { give: { emerald: 1 }, get: { corn_seeds: 3 } }, { give: { emerald: 1 }, get: { tomato_seeds: 3 } }, { give: { emerald: 1 }, get: { pumpkin_seeds: 3 } }
    ] },
    smith: { title: "Bran the Smith", tag: "Buys stone, coal and ore. Sells iron work and lamps.", offers: [
      { give: { cobblestone: 10 }, get: { emerald: 1 } }, { give: { coal: 6 }, get: { emerald: 1 } }, { give: { raw_iron: 3 }, get: { emerald: 1 } },
      { give: { emerald: 2 }, get: { iron: 1 } }, { give: { emerald: 5 }, get: { pick_iron: 1 } }, { give: { emerald: 4 }, get: { sword_iron: 1 } }, { give: { emerald: 2 }, get: { lamp: 2 } },
      { give: { raw_copper: 4 }, get: { emerald: 1 } }, { give: { raw_tin: 4 }, get: { emerald: 1 } }, { give: { emerald: 3 }, get: { bronze_ingot: 1 } },
      { give: { emerald: 5 }, get: { steel_ingot: 1 } }, { give: { emerald: 4 }, get: { pick_bronze: 1 } }, { give: { emerald: 6 }, get: { sword_steel: 1 } }
    ] },
    brewer: { title: "Nessa the Brewer", tag: "Sells brewing gear and ingredients. Buys ember plants.", offers: [
      { give: { ember_bloom: 3 }, get: { emerald: 1 } }, { give: { emerald: 1 }, get: { glowroot: 2 } }, { give: { emerald: 2 }, get: { brewing_stand: 1 } },
      { give: { emerald: 1 }, get: { glass: 3 } }, { give: { emerald: 1 }, get: { feather: 3 } }, { give: { emerald: 2 }, get: { gillweed: 2 } },
      { give: { glowcap: 4 }, get: { emerald: 1 } }, { give: { emerald: 2 }, get: { lantern: 1 } }
    ] },
    enchanter: { title: "Fen the Enchanter", tag: "Trades Arcanite and Bottled Insight. Buys crystals and ember cores.", offers: [
      { give: { emerald: 1 }, get: { arcanite: 2 } }, { give: { emerald: 2 }, get: { xp_bottle: 1 } }, { give: { crystal_shard: 2 }, get: { emerald: 1 } },
      { give: { ember_core: 1 }, get: { emerald: 3 } }, { give: { emerald: 3 }, get: { diamond: 1 } }, { give: { emerald: 2 }, get: { enchanting_table: 1 } },
      { give: { hydra_scale: 1 }, get: { emerald: 4 } }
    ] }
  };
  var NPC_LOOK = {
    trader: { robe: 0x3f8a6a, trim: 0xe8d9a0, hat: 0x2f6a52, skin: 0xe8b890 },
    smith: { robe: 0x6a5a4a, trim: 0xc9d2da, hat: 0x3d4449, skin: 0xd9a47a },
    brewer: { robe: 0x5a4a8a, trim: 0xffd66a, hat: 0x3a2f66, skin: 0xf0c29a },
    enchanter: { robe: 0x2a2466, trim: 0xc9a8ff, hat: 0x1c1848, skin: 0xe6c0a0 }
  };
  function npcGeoFor(kind, i, boxes) { var k = kind + ":" + i; if (!npcGeo[k]) npcGeo[k] = buildBoxBatch(boxes); return npcGeo[k]; }
  function createNpc(npc) {
    var look = NPC_LOOK[npc.kind] || NPC_LOOK.trader, g = new T.Group();
    var bodyMat = new T.MeshLambertMaterial({ vertexColors: true }), eyeMat = new T.MeshBasicMaterial({ color: 0x1c1414 });
    var mats = [bodyMat, eyeMat], seq = 0;
    function part(parent, boxes, eye) { var mm = new T.Mesh(npcGeoFor(npc.kind, seq++, boxes), eye ? eyeMat : bodyMat); if (!eye && quality === "high") mm.castShadow = true; parent.add(mm); return mm; }
    var S = look.skin, R = look.robe, TR = look.trim, H = look.hat, DK = 0x3a2a1e;
    part(g, [[0.26, 0.62, 0.28, -0.16, 0.31, 0, 0, 0, 0, DK], [0.26, 0.62, 0.28, 0.16, 0.31, 0, 0, 0, 0, DK]]);
    part(g, [[0.62, 0.72, 0.4, 0, 0.94, 0, 0, 0, 0, R], [0.66, 0.14, 0.44, 0, 0.62, 0, 0, 0, 0, TR], [0.18, 0.7, 0.42, -0.3, 0.96, 0, 0, 0, 0.12, R], [0.18, 0.7, 0.42, 0.3, 0.96, 0, 0, 0, -0.12, R], [0.2, 0.16, 0.3, -0.34, 0.68, -0.04, 0, 0, 0, S], [0.2, 0.16, 0.3, 0.34, 0.68, -0.04, 0, 0, 0, S]]);
    var head = new T.Group(); head.position.set(0, 1.32, 0); g.add(head);
    part(head, [[0.46, 0.44, 0.44, 0, 0.24, 0, 0, 0, 0, S], [0.5, 0.16, 0.48, 0, 0.5, 0, 0, 0, 0, H], [0.34, 0.18, 0.34, 0, 0.62, 0.02, 0, 0, 0, H]]);
    part(head, [[0.1, 0.12, 0.1, 0, 0.2, -0.26, 0, 0, 0, S]]);
    part(head, [[0.1, 0.1, 0.03, -0.13, 0.28, -0.23, 0, 0, 0, 0xffffff], [0.1, 0.1, 0.03, 0.13, 0.28, -0.23, 0, 0, 0, 0xffffff]], true);
    part(head, [[0.055, 0.075, 0.04, -0.125, 0.275, -0.25, 0, 0, 0, 0x101010], [0.055, 0.075, 0.04, 0.125, 0.275, -0.25, 0, 0, 0, 0x101010]], true);
    g.position.set(npc.x, npc.y, npc.z);
    var yaw = Math.atan2(-(world.spawn.x - npc.x), -(world.spawn.z - npc.z));
    g.rotation.y = yaw;
    scene.add(g);
    return { kind: npc.kind, name: npc.name || "Villager", x: npc.x, y: npc.y, z: npc.z, homeX: npc.x, homeZ: npc.z, homeYaw: yaw, group: g, head: head, mats: mats, yaw: yaw, age: Math.random() * 8 };
  }
  function clearNpcs() {
    for (var i = 0; i < npcList.length; i++) {
      var v = npcList[i];
      if (v.group && v.group.parent) v.group.parent.remove(v.group);
      for (var m = 0; m < v.mats.length; m++) { try { v.mats[m].dispose(); } catch (e) {} }
    }
    npcList.length = 0; npcAim = null;
  }
  function spawnNpcs(list) {
    clearNpcs();
    if (!list) return;
    for (var i = 0; i < list.length; i++) { var n = list[i]; n.y = WD.groundY(world, Math.floor(n.x), Math.floor(n.z)) + 1; npcList.push(createNpc(n)); }
  }
  function updateVillagers(dt) {
    for (var i = 0; i < npcList.length; i++) {
      var v = npcList[i]; v.age += dt;
      var dx = player.x - v.x, dz = player.z - v.z, d = Math.hypot(dx, dz);
      var want = (d < 7 && dimName === "overworld") ? Math.atan2(-dx, -dz) : v.homeYaw;
      v.yaw += angDiff(v.yaw, want) * Math.min(1, dt * 3.0);
      v.group.rotation.y = v.yaw;
      v.group.position.y = v.y + Math.sin(v.age * 1.7) * 0.022;
      v.head.rotation.y = Math.sin(v.age * 0.8) * 0.14;
    }
  }
  function findVillagerInFront() {
    if (!npcList.length || dimName !== "overworld") return null;
    var cp = Math.cos(player.pitch), fx = -Math.sin(player.yaw) * cp, fy = Math.sin(player.pitch), fz = -Math.cos(player.yaw) * cp;
    var ox = player.x, oy = player.y + EYE, oz = player.z, best = null, bestScore = 1e9;
    for (var i = 0; i < npcList.length; i++) {
      var v = npcList[i], mx = v.x - ox, my = (v.y + 1.3) - oy, mz = v.z - oz, d = Math.sqrt(mx * mx + my * my + mz * mz) || 0.001;
      if (d > 4.9) continue;
      var dot = (mx * fx + my * fy + mz * fz) / d; if (dot < 0.5) continue;
      var score = d - dot * 1.8; if (score < bestScore) { bestScore = score; best = v; }
    }
    return best;
  }
  function openTrade(v) {
    if (!v || (mode !== "playing" && mode !== "inventory")) return;
    if (mode === "inventory") { document.body.classList.remove("inv-open"); D.invScreen.classList.add("hidden"); openChest = null; stationMode = "craft"; }
    stopFishing(false);
    tradeOpen = v; mode = "trade"; lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; touch.jump = false; mouseMask = 0; player.jumpQ = 0;
    releaseLock(); hideBanner(); D.mouseHint.classList.add("hidden");
    D.hud.classList.add("hidden"); D.touchUI.classList.add("hidden"); floatLayer.style.display = "none"; D.targetLabel.classList.remove("show");
    if (selBox) { selBox.visible = false; ghostBox.visible = false; crackMesh.visible = false; }
    if (viewRoot) viewRoot.visible = false;
    var tr = TRADES[v.kind] || TRADES.trader;
    D.tradeKicker.textContent = "VILLAGE TRADE"; D.tradeTitle.textContent = tr.title; D.tradeTag.textContent = tr.tag;
    v.yaw = Math.atan2(-(player.x - v.x), -(player.z - v.z));
    renderTrade(); D.tradeScreen.classList.remove("hidden"); audio.sfx("click");
  }
  function renderTrade() {
    if (!tradeOpen) return;
    var tr = TRADES[tradeOpen.kind] || TRADES.trader;
    D.tradeEmeralds.textContent = String(getCount("emerald"));
    var html = "";
    for (var i = 0; i < tr.offers.length; i++) {
      var o = tr.offers[i], gk = Object.keys(o.give)[0], gv = o.give[gk], tk = Object.keys(o.get)[0], tv = o.get[tk];
      var ok = getCount(gk) >= gv;
      html += '<button class="tradeRow" type="button" data-offer="' + i + '"' + (ok ? "" : " disabled") + '>' +
        '<span class="tSide"><img alt="" src="' + icons[gk] + '">×' + gv + '<small>' + ITEMS[gk].name + '</small></span><span class="tArrow">→</span>' +
        '<span class="tSide"><img alt="" src="' + icons[tk] + '">×' + tv + '<small>' + ITEMS[tk].name + '</small></span>' +
        '<span class="tName">' + (ok ? "You have " + getCount(gk) : "Need " + gv + " " + ITEMS[gk].name) + '</span><span class="tGo">Trade</span></button>';
    }
    D.tradeList.innerHTML = html;
  }
  function doTrade(i) {
    if (!tradeOpen) return false;
    var tr = TRADES[tradeOpen.kind] || TRADES.trader, o = tr.offers[i]; if (!o) return false;
    var gk = Object.keys(o.give)[0], gv = o.give[gk], tk = Object.keys(o.get)[0], tv = o.get[tk];
    if (getCount(gk) < gv) { audio.sfx("no_trade"); return false; }
    removeItem(gk, gv);
    inv[tk] = (inv[tk] || 0) + tv; ensureHotbarFor(tk);
    if (ITEMS[tk].tool) delete toolUse[tk];
    addAdv("trader");
    audio.sfx("trade"); feedItem(tk, tv); refreshHotbar(); refreshViewItem(false);
    addXp(1); renderTrade();
    saveTimer = Math.max(saveTimer, 3.5);
    return true;
  }
  function closeTrade() {
    if (mode !== "trade") return;
    tradeOpen = null; D.tradeScreen.classList.add("hidden");
    mode = "playing"; D.hud.classList.remove("hidden"); floatLayer.style.display = ""; if (IS_TOUCH) D.touchUI.classList.remove("hidden");
    if (D.bossBar) D.bossBar.classList.toggle("hidden", !(dragon && dimName === "void"));
    audio.sfx("click"); lastFrameT = nowMs(); updateVitals(); updateMouseHint();
    try { if (!IS_TOUCH) D.canvas.focus({ preventScroll: true }); } catch (e) {}
    saveTimer = Math.max(saveTimer, 2);
  }

  /* ---- enchanting ---- */
  var ENCH_DEFS = {
    eff: { name: "Efficiency", max: 3, kinds: ["pick", "axe", "shovel", "hoe"], desc: "Mines faster" },
    sharp: { name: "Sharpness", max: 3, kinds: ["sword", "axe"], desc: "Melee hits harder" },
    prot: { name: "Protection", max: 3, armor: true, desc: "Adds armour points" },
    unb: { name: "Unbreaking", max: 3, any: true, desc: "Durability lasts longer" },
    fort: { name: "Fortune", max: 3, kinds: ["pick"], desc: "Extra ore drops" },
    vamp: { name: "Vampirism", max: 2, kinds: ["sword", "axe"], desc: "Hits can heal you" },
    fleet: { name: "Fleet", max: 2, armor: true, desc: "Move faster on foot" }
  };
  var ENCH_ORDER = ["eff", "sharp", "prot", "unb", "fort", "vamp", "fleet"];
  var enchRoll = 0;
  function validEnchants(id) {
    var it = id ? ITEMS[id] : null; if (!it || !(it.tool || it.armor)) return [];
    var out = [];
    for (var i = 0; i < ENCH_ORDER.length; i++) {
      var k = ENCH_ORDER[i], d = ENCH_DEFS[k];
      if (d.armor && !it.armor) continue;
      if (d.kinds && (it.armor || d.kinds.indexOf(it.tool) < 0)) continue;
      if (d.any && !it.dur) continue;
      out.push(k);
    }
    return out;
  }
  function enchantLabel(id) {
    var e = enchants[id]; if (!e) return "";
    var parts = [];
    for (var i = 0; i < ENCH_ORDER.length; i++) { var k = ENCH_ORDER[i]; if (e[k] > 0) parts.push(ENCH_DEFS[k].name + " " + ["", "I", "II", "III"][Math.min(3, e[k])]); }
    return parts.join(" · ");
  }
  function rollEnchOffers() {
    var id = heldItem(), pool = validEnchants(id), cur = enchants[id] || {}, list = [];
    if (pool.length) {
      var open = pool.filter(function (k) { return (cur[k] || 0) < ENCH_DEFS[k].max; });
      if (open.length) pool = open;
      for (var i = 0; i < 3 && pool.length; i++) {
        var k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], maxL = ENCH_DEFS[k].max;
        var lvl = 1 + Math.floor(Math.random() * maxL);
        if (cur[k] && lvl <= cur[k]) lvl = Math.min(maxL, cur[k] + 1);
        if (cur[k] >= maxL) continue;
        list.push({ key: k, lvl: lvl, levels: lvl + (Math.random() < 0.35 ? 1 : 0), arcanite: lvl });
      }
    }
    enchOffers = { key: (id || "") + ":" + enchRoll, list: list };
    return list;
  }
  function ensureEnchOffers() {
    var id = heldItem();
    if (enchOffers.key !== ((id || "") + ":" + enchRoll)) rollEnchOffers();
    return enchOffers.list;
  }
  function applyEnchantOffer(i) {
    var list = ensureEnchOffers(), o = list[i], id = heldItem();
    if (!o || !id) return false;
    if (player.level < o.levels) { feedText("Needs " + o.levels + " XP levels (you have " + player.level + ")", "warn"); audio.sfx("error"); return false; }
    if (getCount("arcanite") < o.arcanite) { feedText("Needs " + o.arcanite + " Arcanite (you have " + getCount("arcanite") + ")", "warn"); audio.sfx("error"); return false; }
    player.level -= o.levels; if (player.level < 0) { player.level = 0; player.xp = 0; }
    removeItem("arcanite", o.arcanite);
    if (!enchants[id]) enchants[id] = {};
    enchants[id][o.key] = o.lvl;
    addAdv("enchanter"); audio.sfx("enchant");
    burstPuff(player.x, player.y + 1.3, player.z, 0xa77cf0, 12, 1.6);
    feedText(ITEMS[id].name + " gained " + ENCH_DEFS[o.key].name + " " + ["", "I", "II", "III"][Math.min(3, o.lvl)], "warn");
    enchRoll++; refreshHotbar(); refreshViewItem(false); updateVitals(); refreshInventory();
    saveTimer = Math.max(saveTimer, 3.5);
    return true;
  }
  function openEnchantTable() {
    openInventory();
    invTab = "craft"; stationMode = "enchant"; craftFilter = "enchant"; enchRoll++;
    refreshInventory();
    feedText("Hold a tool or armour piece in slot " + (sel + 1) + " to see its enchant offers", "");
  }

  /* ---- brewing and potions ---- */
  var BREW_RECIPES = [
    { id: "awkward", base: "water_flask", ing: "glowroot", out: "awkward_potion" },
    { id: "heal", base: "awkward_potion", ing: "apple", out: "potion_healing" },
    { id: "strength", base: "awkward_potion", ing: "ember_bloom", out: "potion_strength" },
    { id: "swift", base: "awkward_potion", ing: "feather", out: "potion_swiftness" },
    { id: "fireres", base: "awkward_potion", ing: "ember_quartz", out: "potion_fireres" },
    { id: "breath", base: "awkward_potion", ing: "gillweed", out: "potion_breath" },
    { id: "regen", base: "awkward_potion", ing: "tomato", out: "potion_regen" },
    { id: "haste", base: "awkward_potion", ing: "corn", out: "potion_haste" },
    { id: "nightsight", base: "awkward_potion", ing: "glowcap", out: "potion_nightsight" }
  ];
  function brewById(id) { for (var i = 0; i < BREW_RECIPES.length; i++) if (BREW_RECIPES[i].id === id) return BREW_RECIPES[i]; return null; }
  function startBrew(rec) {
    if (typeof rec === "string") rec = brewById(rec);
    if (!rec) return false;
    if (!hasBlockNear(B.BREW_STAND)) { feedText("Needs a brewing stand within five blocks", "warn"); audio.sfx("error"); return false; }
    if (getCount(rec.base) <= 0 || getCount(rec.ing) <= 0) { audio.sfx("error"); return false; }
    removeItem(rec.base, 1); removeItem(rec.ing, 1);
    brews.push({ out: rec.out, t: 0, total: 2.4, name: ITEMS[rec.out].name });
    audio.sfx("brew");
    if (mode === "inventory") refreshInventory();
    return true;
  }
  function updateBrewing(dt) {
    if (!brews.length) return;
    for (var i = brews.length - 1; i >= 0; i--) {
      var b = brews[i]; b.t += dt;
      if (b.t >= b.total) { brews.splice(i, 1); brewDone(b); }
    }
  }
  function brewDone(b) {
    inv[b.out] = (inv[b.out] || 0) + 1; ensureHotbarFor(b.out);
    if (b.out !== "awkward_potion") addAdv("brewer");
    if (b.out === "potion_regen") addAdv("regen");
    if (b.out === "potion_haste") addAdv("haste");
    if (b.out === "potion_nightsight") addAdv("nightowl");
    feedItem(b.out, 1); audio.sfx("pickup"); addXp(2);
    refreshHotbar(); refreshViewItem(false); if (mode === "inventory") refreshInventory();
  }
  function drinkPotion(id) {
    var it = ITEMS[id]; if (!it || !it.potion || getCount(id) <= 0) return false;
    var kind = it.potionKind;
    if (kind === "base") { feedText(id === "water_flask" ? "Brew it with Glowroot at a brewing stand" : "Add an ingredient at a brewing stand", "warn"); return true; }
    removeItem(id, 1); swing = 1;
    if (kind === "heal") { if (worldMode !== "creative") { player.hp = Math.min(MAX_HP, player.hp + 8); updateHearts(); } floatText("+8 health", player.x, player.y + 1.9, player.z, "heal"); }
    else if (kind === "strength") player.fx.strength = Math.max(player.fx.strength, 45);
    else if (kind === "swift") player.fx.swift = Math.max(player.fx.swift, 45);
    else if (kind === "fireres") { player.fx.fireres = Math.max(player.fx.fireres, 60); player.burnT = 0; }
    else if (kind === "breath") { player.fx.breath = Math.max(player.fx.breath, 60); player.breath = MAX_BREATH; }
    else if (kind === "regen") player.fx.regen = Math.max(player.fx.regen, 30);
    else if (kind === "haste") player.fx.haste = Math.max(player.fx.haste, 45);
    else if (kind === "nightsight") player.fx.nightsight = Math.max(player.fx.nightsight, 90);
    else if (kind === "xp") { addXp(12); floatText("+12 XP", player.x, player.y + 1.9, player.z, "heal"); }
    var pc = kind === "heal" ? 0xff8a9a : kind === "strength" ? 0xff8a3a : kind === "swift" ? 0x6fe8f0 : kind === "fireres" ? 0xffc25c : kind === "breath" ? 0x6fa8ff : kind === "regen" ? 0xff8ab0 : kind === "haste" ? 0xf0c64a : kind === "nightsight" ? 0x7a6fe8 : 0xc9a8ff;
    burstPuff(player.x, player.y + 1.35, player.z, pc, 7, 1.0);
    audio.sfx("quaff"); feedText("Drank " + it.name, ""); updateVitals(); saveTimer = Math.max(saveTimer, 3);
    return true;
  }

  /* ---- fishing ---- */
  function rodTipPos() {
    var cp = Math.cos(player.pitch), fx = -Math.sin(player.yaw) * cp, fy = Math.sin(player.pitch), fz = -Math.cos(player.yaw) * cp;
    return { x: player.x + fx * 1.1 + Math.cos(player.yaw) * 0.25, y: player.y + EYE + fy * 1.1 - 0.15, z: player.z + fz * 1.1 - Math.sin(player.yaw) * 0.25 };
  }
  function castRod() {
    if (fishing.active) return true;
    var cp = Math.cos(player.pitch), dx = -Math.sin(player.yaw) * cp, dy = Math.sin(player.pitch), dz = -Math.cos(player.yaw) * cp;
    var found = null;
    for (var t = 0.6; t <= 13; t += 0.25) {
      var x = player.x + dx * t, y = player.y + EYE + dy * t, z = player.z + dz * t;
      var bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
      if (bx < 1 || bz < 1 || bx >= WD.WX - 1 || bz >= WD.WZ - 1 || by < 1 || by >= WD.WY) break;
      var b = WD.get(world, bx, by, bz);
      if (b === B.WATER) { found = { x: bx + 0.5, y: by + 0.9, z: bz + 0.5 }; break; }
      if (WD.solidAt(world, bx, by, bz)) break;
    }
    if (!found) { feedText("Aim at open water within 12 blocks, then right-click", "warn"); audio.sfx("error"); return false; }
    fishing.active = true; fishing.state = "wait"; fishing.t = 0; fishing.x = found.x; fishing.y = found.y; fishing.z = found.z;
    fishing.bite = rnd(2.6, 6.0) * (rainOn ? 0.55 : 1);
    if (!fishing.bob) {
      var bg = new T.Group();
      var red = new T.Mesh(new T.SphereGeometry(0.085, 8, 6), new T.MeshBasicMaterial({ color: 0xe23a3a }));
      var white = new T.Mesh(new T.SphereGeometry(0.06, 8, 6), new T.MeshBasicMaterial({ color: 0xf6f1e4 })); white.position.y = 0.07;
      bg.add(red); bg.add(white); bg.renderOrder = 6; scene.add(bg); fishing.bob = bg;
      var lg = new T.BufferGeometry(); lg.setAttribute("position", new T.BufferAttribute(new Float32Array(6), 3));
      fishing.line = new T.Line(lg, new T.LineBasicMaterial({ color: 0xf2efe2, transparent: true, opacity: 0.85 })); fishing.line.frustumCulled = false; scene.add(fishing.line);
    }
    fishing.bob.visible = true; fishing.line.visible = true; fishing.bob.position.set(found.x, found.y, found.z);
    audio.sfx("cast"); burstPuff(found.x, found.y + 0.05, found.z, 0xbfe8ff, 4, 0.6);
    swing = 1; if (worldMode !== "creative") wearTool(1);
    return true;
  }
  function stopFishing(splash) {
    if (fishing.bob) fishing.bob.visible = false;
    if (fishing.line) fishing.line.visible = false;
    if (splash && fishing.active) { burstPuff(fishing.x, fishing.y, fishing.z, 0xbfe8ff, 5, 0.8); audio.sfx("splash"); }
    fishing.active = false; fishing.state = "idle"; fishing.t = 0; fishing.bite = 0;
  }
  function reelRod() {
    if (!fishing.active) return false;
    if (fishing.state === "bite") {
      var roll = Math.random(), item = "raw_fish", n = 1;
      if (roll < 0.48) item = "raw_fish"; else if (roll < 0.6) item = "gillweed"; else if (roll < 0.68) item = "glowroot"; else if (roll < 0.74) item = "string"; else if (roll < 0.79) item = "leather"; else if (roll < 0.84) item = "glowcap"; else if (roll < 0.88) item = "reed"; else if (roll < 0.92) { item = "raw_fish"; n = 2; } else if (roll < 0.95) item = "corn_seeds"; else if (roll < 0.975) item = "pumpkin_seeds"; else item = "iron";
      stopFishing(false);
      addItem(item, n, false); addXp(1 + Math.floor(Math.random() * 4));
      if (item === "raw_fish") addAdv("angler");
      audio.sfx("catch"); swing = 1; if (worldMode !== "creative") wearTool(1);
      feedText(item === "raw_fish" ? "Caught a fish!" : "Caught " + ITEMS[item].name, "");
      saveTimer = Math.max(saveTimer, 3);
      return true;
    }
    stopFishing(true); feedText("Reeled in too early", ""); swing = 1; return true;
  }
  function updateFishing(dt) {
    if (!fishing.active) return;
    if (mode !== "playing" || heldItem() !== "fishing_rod") { stopFishing(mode === "playing"); return; }
    if (Math.hypot(player.x - fishing.x, player.z - fishing.z) > 20) { stopFishing(true); return; }
    fishing.t += dt;
    var dip = 0;
    if (fishing.state === "wait") {
      dip = Math.sin(fishing.t * 2.4) * 0.025; fishing.bite -= dt;
      if (fishing.bite <= 0) { fishing.state = "bite"; fishing.bite = 1.7; audio.sfx("bite"); burstPuff(fishing.x, fishing.y, fishing.z, 0xbfe8ff, 6, 0.9); feedText("A bite! Right-click to reel in", "warn"); }
    } else if (fishing.state === "bite") {
      dip = -0.14 + Math.sin(fishing.t * 26) * 0.05; fishing.bite -= dt;
      if (fishing.bite <= 0) { fishing.state = "wait"; fishing.bite = rnd(2.6, 5.5); feedText("It got away…", ""); }
    }
    if (fishing.bob) { fishing.bob.position.set(fishing.x, fishing.y + dip, fishing.z); fishing.bob.rotation.z = Math.sin(fishing.t * 3) * 0.15; }
    if (fishing.line) {
      var tip = rodTipPos(), arr = fishing.line.geometry.attributes.position.array;
      arr[0] = tip.x; arr[1] = tip.y; arr[2] = tip.z; arr[3] = fishing.x; arr[4] = fishing.y + (fishing.state === "bite" ? -0.1 : 0.02); arr[5] = fishing.z;
      fishing.line.geometry.attributes.position.needsUpdate = true;
    }
  }

  /* ---- contraptions: lever, sparkwire, pressure plate, lamp, door, piston ---- */
  var MECH_IDS = {};
  [B.LEVER_OFF, B.LEVER_ON, B.WIRE_OFF, B.WIRE_ON, B.PLATE_OFF, B.PLATE_ON, B.LAMP_OFF, B.LAMP_ON, B.DOOR_CLOSED, B.DOOR_OPEN, B.PISTON, B.PISTON_HEAD].forEach(function (id) { MECH_IDS[id] = 1; });
  function isMechBlock(b) { return !!MECH_IDS[b]; }
  function mechKey(x, y, z) { return dimName + ":" + x + "," + y + "," + z; }
  function stairsBlockFor(b, yaw) {
    var def = DEFS[b]; if (!def || !def.stairs) return b;
    var mat = { stone: "STONE", cobblestone: "COBBLE", planks: "PLANKS", "stone_bricks": "BRICKS" }[def.stairMat];
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), dir;
    if (Math.abs(fx) > Math.abs(fz)) dir = fx > 0 ? "E" : "W"; else dir = fz > 0 ? "S" : "N";
    return B[mat + "_STAIRS_" + dir] != null ? B[mat + "_STAIRS_" + dir] : b;
  }
  function pistonDirFor(yaw, pitch) {
    var cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp;
    if (Math.abs(dy) > 0.72) return [0, dy > 0 ? 1 : -1, 0];
    if (Math.abs(dx) > Math.abs(dz)) return [dx > 0 ? 1 : -1, 0, 0];
    return [0, 0, dz > 0 ? 1 : -1];
  }
  function touchMech(x, y, z) {
    var near = false;
    for (var dy = -1; dy <= 1 && !near; dy++) for (var dz = -1; dz <= 1 && !near; dz++) for (var dx = -1; dx <= 1 && !near; dx++) if (isMechBlock(WD.get(world, x + dx, y + dy, z + dz))) near = true;
    if (near) recomputePower(x, y, z);
  }
  function powerSet(x, y, z, b, dirty) {
    if (!WD.inBounds(x, y, z)) return;
    if (WD.get(world, x, y, z) === b) return;
    WD.setEdit(world, x, y, z, b); dirty[Math.floor(z / WD.CH) * WD.NCX + Math.floor(x / WD.CH)] = 1;
  }
  function pistonDirAt(x, y, z) {
    var d = mech.pistons && mech.pistons[mechKey(x, y, z)];
    return d && d.length === 3 ? d : [0, 1, 0];
  }
  function canPushBlock(b) {
    if (b === B.AIR || b === B.WATER) return 2;
    var d = DEFS[b]; if (!d || !d.solid) return 0;
    if (b === B.BEDROCK || b === B.PALE_ALTAR || d.portal || d.use || d.glow || d.crystal) return 0;
    if (d.hard > 3.4) return 0;
    return 1;
  }
  function extendPiston(x, y, z, dirty) {
    var d = pistonDirAt(x, y, z), fx = x + d[0], fy = y + d[1], fz = z + d[2], bx = fx + d[0], by = fy + d[1], bz = fz + d[2];
    if (!WD.inBounds(fx, fy, fz) || !WD.inBounds(bx, by, bz)) return false;
    var fb = WD.get(world, fx, fy, fz), kind = canPushBlock(fb);
    if (kind === 0) return false;
    if (playerBoxOverlapsCell(fx, fy, fz)) return false;
    if (kind === 1) {
      var bb = WD.get(world, bx, by, bz);
      if (bb !== B.AIR && bb !== B.WATER) return false;
      if (playerBoxOverlapsCell(bx, by, bz)) return false;
      powerSet(bx, by, bz, fb, dirty);
      mech.pushed = mech.pushed || {}; mech.pushed[mechKey(x, y, z)] = fb;
    } else { mech.pushed = mech.pushed || {}; delete mech.pushed[mechKey(x, y, z)]; }
    powerSet(fx, fy, fz, B.PISTON_HEAD, dirty);
    return true;
  }
  function retractPiston(x, y, z, dirty) {
    var d = pistonDirAt(x, y, z), fx = x + d[0], fy = y + d[1], fz = z + d[2], bx = fx + d[0], by = fy + d[1], bz = fz + d[2];
    if (!WD.inBounds(fx, fy, fz)) return true;
    var head = WD.get(world, fx, fy, fz);
    if (head !== B.PISTON_HEAD) return true;
    powerSet(fx, fy, fz, B.AIR, dirty);
    var pushed = mech.pushed && mech.pushed[mechKey(x, y, z)];
    if (pushed && WD.inBounds(bx, by, bz) && WD.get(world, bx, by, bz) === pushed) {
      if (!playerBoxOverlapsCell(fx, fy, fz)) { powerSet(bx, by, bz, B.AIR, dirty); powerSet(fx, fy, fz, pushed, dirty); }
    }
    if (mech.pushed) delete mech.pushed[mechKey(x, y, z)];
    return true;
  }
  function recomputePower(cx, cy, cz) {
    if (!world) return;
    var x0 = clamp(cx - 18, 0, WD.WX - 1), x1 = clamp(cx + 18, 0, WD.WX - 1), z0 = clamp(cz - 18, 0, WD.WZ - 1), z1 = clamp(cz + 18, 0, WD.WZ - 1);
    var y0 = clamp(cy - 7, 0, WD.WY - 1), y1 = clamp(cy + 7, 0, WD.WY - 1);
    var dirty = {}, litLamp = false, i, x, y, z, guard = 0;
    /* 1. put wires, lamps, powered doors and pistons in reach back to rest */
    for (y = y0; y <= y1; y++) for (z = z0; z <= z1; z++) for (x = x0; x <= x1; x++) {
      var b = WD.get(world, x, y, z);
      if (b === B.WIRE_ON) powerSet(x, y, z, B.WIRE_OFF, dirty);
      else if (b === B.LAMP_ON) powerSet(x, y, z, B.LAMP_OFF, dirty);
    }
    var pkeys = Object.keys(mech.powerDoors || {});
    for (i = 0; i < pkeys.length; i++) {
      var pk = pkeys[i], pp = pk.split(":"), pc = pp[1].split(",");
      if (pp[0] !== dimName) continue;
      var px = +pc[0], py = +pc[1], pz = +pc[2];
      if (px >= x0 && px <= x1 && pz >= z0 && pz <= z1 && py >= y0 && py <= y1) { if (WD.get(world, px, py, pz) === B.DOOR_OPEN) powerSet(px, py, pz, B.DOOR_CLOSED, dirty); delete mech.powerDoors[pk]; }
    }
    var ekeys = Object.keys(mech.extended || {});
    for (i = 0; i < ekeys.length; i++) {
      var ek = ekeys[i], ep = ek.split(":"), ec = ep[1].split(",");
      if (ep[0] !== dimName) continue;
      var ex = +ec[0], ey = +ec[1], ez = +ec[2];
      if (ex >= x0 && ex <= x1 && ez >= z0 && ez <= z1 && ey >= y0 && ey <= y1) { retractPiston(ex, ey, ez, dirty); delete mech.extended[ek]; }
    }
    /* 2. flood power from live levers and pressed plates through the sparkwire network */
    var queue = [], seen = {}, targets = [];
    for (y = y0; y <= y1; y++) for (z = z0; z <= z1; z++) for (x = x0; x <= x1; x++) {
      var sb = WD.get(world, x, y, z);
      if (sb === B.LEVER_ON || sb === B.PLATE_ON) { queue.push([x, y, z]); seen[x + "," + y + "," + z] = 1; }
    }
    var dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    while (queue.length && guard++ < 4000) {
      var cur = queue.shift(), qx = cur[0], qy = cur[1], qz = cur[2];
      for (var d = 0; d < 6; d++) {
        var nx = qx + dirs[d][0], ny = qy + dirs[d][1], nz = qz + dirs[d][2];
        if (nx < 0 || nz < 0 || ny < 0 || nx >= WD.WX || nz >= WD.WZ || ny >= WD.WY) continue;
        var nk = nx + "," + ny + "," + nz; if (seen[nk]) continue;
        var nb = WD.get(world, nx, ny, nz);
        if (nb === B.WIRE_OFF || nb === B.WIRE_ON) { seen[nk] = 1; queue.push([nx, ny, nz]); if (nb === B.WIRE_OFF) powerSet(nx, ny, nz, B.WIRE_ON, dirty); }
        else if (nb === B.LAMP_OFF || nb === B.LAMP_ON || nb === B.DOOR_CLOSED || nb === B.DOOR_OPEN || nb === B.PISTON) { seen[nk] = 1; targets.push([nx, ny, nz, nb]); }
      }
    }
    var sndDoor = false, sndPiston = false;
    for (i = 0; i < targets.length; i++) {
      var t = targets[i], tx = t[0], ty = t[1], tz = t[2], tb = t[3];
      if (tb === B.LAMP_OFF) { powerSet(tx, ty, tz, B.LAMP_ON, dirty); litLamp = true; }
      else if (tb === B.DOOR_CLOSED) { powerSet(tx, ty, tz, B.DOOR_OPEN, dirty); mech.powerDoors[mechKey(tx, ty, tz)] = 1; sndDoor = true; }
      else if (tb === B.PISTON) { var ek2 = mechKey(tx, ty, tz); if (!mech.extended[ek2]) { if (extendPiston(tx, ty, tz, dirty)) { mech.extended[ek2] = 1; sndPiston = true; } } }
    }
    if (sndDoor) audio.sfx("door");
    if (sndPiston) audio.sfx("piston");
    if (litLamp) addAdv("engineer");
    for (var ck in dirty) { var ci = +ck, ch = chunks[ci]; if (ch) rebuildChunk(ch); }
    if (litLamp || sndDoor || sndPiston) saveTimer = Math.max(saveTimer, 3.5);
  }
  function toggleLever(x, y, z) {
    var b = WD.get(world, x, y, z); if (b !== B.LEVER_OFF && b !== B.LEVER_ON) return false;
    setWorldBlock(x, y, z, b === B.LEVER_OFF ? B.LEVER_ON : B.LEVER_OFF);
    audio.sfx("lever"); burstPuff(x + 0.5, y + 0.4, z + 0.5, b === B.LEVER_OFF ? 0xffe07a : 0x8a8f96, 4, 0.6);
    recomputePower(x, y, z); saveTimer = Math.max(saveTimer, 3.5);
    return true;
  }
  function toggleDoor(x, y, z) {
    var b = WD.get(world, x, y, z); if (b !== B.DOOR_CLOSED && b !== B.DOOR_OPEN) return false;
    if (b === B.DOOR_CLOSED) {
      if (playerBoxOverlapsCell(x, y, z)) { feedText("Step back from the door", "warn"); return true; }
      setWorldBlock(x, y, z, B.DOOR_OPEN); if (mech.powerDoors) delete mech.powerDoors[mechKey(x, y, z)];
    } else {
      if (playerBoxOverlapsCell(x, y, z)) { feedText("Step out of the doorway first", "warn"); return true; }
      setWorldBlock(x, y, z, B.DOOR_CLOSED);
    }
    audio.sfx("door"); saveTimer = Math.max(saveTimer, 3.5);
    return true;
  }
  function updatePlates(dt) {
    plateClock += dt; if (plateClock < 0.08) return; plateClock = 0;
    if (mode !== "playing" || !world) return;
    var px = Math.floor(player.x), py = Math.floor(player.y + 0.06), pz = Math.floor(player.z);
    var under = WD.get(world, px, py, pz), nowKey = (under === B.PLATE_ON || under === B.PLATE_OFF) ? px + "," + py + "," + pz : null;
    if (nowKey === activePlate) return;
    if (activePlate) {
      var ap = activePlate.split(","), ax = +ap[0], ay = +ap[1], az = +ap[2];
      if (WD.get(world, ax, ay, az) === B.PLATE_ON) { setWorldBlock(ax, ay, az, B.PLATE_OFF); audio.sfx("lever"); recomputePower(ax, ay, az); }
    }
    activePlate = nowKey;
    if (nowKey && WD.get(world, px, py, pz) === B.PLATE_OFF) { setWorldBlock(px, py, pz, B.PLATE_ON); audio.sfx("lever"); recomputePower(px, py, pz); }
  }
  function onPistonRemoved(x, y, z) {
    var dirty = {}, k = mechKey(x, y, z);
    if (mech.extended && mech.extended[k]) { retractPiston(x, y, z, dirty); delete mech.extended[k]; }
    if (mech.pistons) delete mech.pistons[k];
    if (mech.pushed) delete mech.pushed[k];
    for (var ck in dirty) { var ch = chunks[+ck]; if (ch) rebuildChunk(ch); }
  }

  /* ---- weather: rain and thunder ---- */
  var rainDummy = null, stormFlash = 0, stormEl = null;
  function buildRain() {
    if (rainMesh) return;
    rainDummy = new T.Object3D();
    rainMesh = new T.InstancedMesh(new T.BoxGeometry(0.035, 0.62, 0.035), new T.MeshBasicMaterial({ color: 0xb9d4f2, transparent: true, opacity: 0.55, depthWrite: false }), 150);
    rainMesh.frustumCulled = false; rainMesh.visible = false; rainMesh.renderOrder = 4; scene.add(rainMesh);
    for (var i = 0; i < 150; i++) rainDrops.push({ x: 0, y: -999, z: 0, sp: rnd(21, 28), len: rnd(0.8, 1.3) });
  }
  function setWeather(on, announce) {
    rainOn = !!on;
    if (rainMesh) rainMesh.visible = false;
    if (announce && mode === "playing") {
      showBanner(rainOn ? "RAIN" : "CLEAR SKY", rainOn ? "Fish bite faster in the rain" : "The clouds are breaking", 2.8);
      if (rainOn) audio.sfx("thunder");
    }
    saveTimer = Math.max(saveTimer, 3);
  }
  function updateWeather(dt) {
    if (world && rainDay !== day) {
      rainDay = day;
      var wantRain = Math.random() < 0.38;
      if (wantRain !== rainOn) setWeather(wantRain, mode === "playing");
    }
    var active = rainOn && mode === "playing" && dimName === "overworld";
    if (rainMesh) rainMesh.visible = active;
    audio.setRain(active);
    if (!stormEl) stormEl = document.getElementById("stormFlash");
    if (stormEl) { stormFlash = Math.max(0, stormFlash - dt * 2.2); stormEl.style.opacity = stormFlash > 0 ? ((0.35 + Math.random() * 0.35) * Math.min(1, stormFlash / 0.24)).toFixed(2) : "0"; }
    if (!active) return;
    thunderT -= dt;
    if (thunderT <= 0) { thunderT = rnd(16, 38); audio.sfx("thunder"); stormFlash = 0.24; }
    for (var i = 0; i < rainDrops.length; i++) {
      var d = rainDrops[i]; d.y -= d.sp * dt;
      if (d.y < player.y - 4 || d.x === 0) { d.x = player.x + rnd(-15, 15); d.z = player.z + rnd(-15, 15); d.y = player.y + rnd(6, 17); }
      rainDummy.position.set(d.x, d.y, d.z); rainDummy.rotation.set(0.16, 0, 0.1); rainDummy.scale.set(1, d.len, 1); rainDummy.updateMatrix(); rainMesh.setMatrixAt(i, rainDummy.matrix);
    }
    rainMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------------------------------------------------------------- creatures of the night */
  /* Merge a list of boxes [w,h,d,x,y,z,rx,ry,rz,color] into one vertex-coloured geometry.
     Each articulated mob is a handful of merged meshes instead of dozens of draw calls. */
  function buildBoxBatch(boxes) {
    var pos = [], nrm = [], col = [], idx = [], vbase = 0;
    var mat4 = new T.Matrix4(), quat = new T.Quaternion(), eul = new T.Euler(), vpos = new T.Vector3(), vone = new T.Vector3(1, 1, 1);
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      var bg = new T.BoxGeometry(b[0], b[1], b[2]);
      eul.set(b[6] || 0, b[7] || 0, b[8] || 0); quat.setFromEuler(eul); vpos.set(b[3], b[4], b[5]); mat4.compose(vpos, quat, vone);
      bg.applyMatrix4(mat4);
      var p = bg.attributes.position.array, n = bg.attributes.normal.array, ii = bg.index.array;
      var c = tmpColor.setHex(b[9]);
      for (var k = 0; k < p.length; k += 3) { pos.push(p[k], p[k + 1], p[k + 2]); nrm.push(n[k], n[k + 1], n[k + 2]); col.push(c.r, c.g, c.b); }
      for (var j = 0; j < ii.length; j++) idx.push(ii[j] + vbase);
      vbase += p.length / 3; bg.dispose();
    }
    var out = new T.BufferGeometry();
    out.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); out.setAttribute("normal", new T.Float32BufferAttribute(nrm, 3)); out.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    out.setIndex(idx); out.computeBoundingSphere();
    return out;
  }
  /* Mob table: style drives movement and limb animation. Drops are [item, count, chance]. */
  var FARM_ANIMALS = { cow: 1, pig: 1, sheep: 1, chicken: 1 };
  var MOB_DEFS = {
    gloam: { name: "Gloamling", style: "hopper", hw: 0.32, hh: 0.86, hp: 12, spd: 0.65, dmg: 2, hostile: true, night: true, xp: 4, hitY: 0.5, drops: [["apple", 1, 0.12], ["stick", 1, 0.3], ["seeds", 1, 0.15]] },
    husk: { name: "Husk", style: "humanoid", hw: 0.26, hh: 1.74, hp: 20, spd: 1.72, dmg: 4, hostile: true, night: true, undead: true, xp: 5, hitY: 1.05, drops: [["coal", 1, 0.25], ["iron", 1, 0.08], ["bread", 1, 0.06]] },
    rattler: { name: "Rattler", style: "humanoid", hw: 0.26, hh: 1.74, hp: 14, spd: 1.4, dmg: 3, hostile: true, night: true, undead: true, ranged: 11, xp: 6, hitY: 1.05, drops: [["stick", 1, 0.8], ["feather", 1, 0.35], ["seeds", 1, 0.2]] },
    boomer: { name: "Boomer", style: "creeper", hw: 0.3, hh: 1.85, hp: 16, spd: 1.55, dmg: 0, hostile: true, night: true, explode: true, xp: 7, hitY: 1.0, drops: [["coal", 1, 0.5]] },
    skitter: { name: "Skitter", style: "spider", hw: 0.5, hh: 0.72, hp: 14, spd: 2.5, dmg: 3, hostile: true, night: true, xp: 5, hitY: 0.42, drops: [["stick", 1, 0.5], ["leather", 1, 0.15]] },
    voidstalker: { name: "Voidstalker", style: "humanoid", hw: 0.3, hh: 2.56, hp: 30, spd: 2.15, dmg: 5, hostile: true, night: true, teleport: true, tall: true, xp: 10, hitY: 1.7, drops: [["crystal_shard", 1, 0.4], ["diamond", 1, 0.08]] },
    cinderkin: { name: "Cinderkin", style: "humanoid", hw: 0.28, hh: 1.8, hp: 18, spd: 1.8, dmg: 4, hostile: true, ember: true, xp: 6, hitY: 1.05, drops: [["ember_bloom", 1, 0.22], ["cooked_pork", 1, 0.12], ["gold_ingot", 1, 0.06]] },
    cinderwraith: { name: "Cinderwraith", style: "floater", hw: 0.34, hh: 1.9, hp: 16, spd: 1.65, dmg: 4, hostile: true, ember: true, ranged: 10, fly: true, xp: 9, hitY: 1.1, drops: [["ember_core", 1, 0.9], ["ember_quartz", 1, 0.35]] },
    pig: { name: "Pig", style: "quad", hw: 0.4, hh: 0.92, hp: 10, spd: 0.85, passive: true, xp: 2, hitY: 0.45, drops: [["raw_pork", 1, 1], ["raw_pork", 1, 0.5]] },
    cow: { name: "Cow", style: "quad", hw: 0.44, hh: 1.32, hp: 10, spd: 0.8, passive: true, xp: 2, hitY: 0.75, drops: [["raw_beef", 1, 1], ["leather", 1, 0.85]] },
    sheep: { name: "Sheep", style: "quad", hw: 0.4, hh: 1.15, hp: 8, spd: 0.85, passive: true, xp: 2, hitY: 0.65, drops: [["wool", 1, 1], ["raw_mutton", 1, 0.85]] },
    chicken: { name: "Chicken", style: "biped", hw: 0.2, hh: 0.66, hp: 5, spd: 0.95, passive: true, xp: 1, hitY: 0.32, drops: [["raw_chicken", 1, 1], ["feather", 1, 0.7]] },
    /* expansion mobs */
    mireling: { name: "Mireling", style: "humanoid", hw: 0.28, hh: 1.62, hp: 16, spd: 1.45, dmg: 3, hostile: true, biome: 5, xp: 6, hitY: 0.95, drops: [["glowcap", 1, 0.5], ["vine", 1, 0.4], ["seeds", 1, 0.2]] },
    bogtoad: { name: "Bogtoad", style: "hopper", hw: 0.36, hh: 0.74, hp: 8, spd: 0.9, passive: true, biome: 5, xp: 2, hitY: 0.4, drops: [["glowcap", 1, 0.4], ["leather", 1, 0.35]] },
    dunelisk: { name: "Dunelisk", style: "quad", hw: 0.4, hh: 0.92, hp: 20, spd: 2.35, dmg: 5, hostile: true, diurnal: true, biome: 6, xp: 8, hitY: 0.5, drops: [["raw_copper", 1, 0.35], ["leather", 1, 0.5], ["raw_mutton", 1, 0.4]] },
    mesa_ram: { name: "Mesa Ram", style: "quad", hw: 0.42, hh: 1.1, hp: 14, spd: 0.9, passive: true, biome: 6, xp: 3, hitY: 0.62, drops: [["raw_mutton", 1, 1], ["leather", 1, 0.5]] },
    vultair: { name: "Vultair", style: "floater", hw: 0.34, hh: 0.9, hp: 14, spd: 1.8, dmg: 3, hostile: true, diurnal: true, ranged: 9, fly: true, biome: 6, xp: 7, hitY: 0.5, drops: [["feather", 1, 0.7], ["raw_chicken", 1, 0.4]] },
    goldmane: { name: "Goldmane", style: "quad", hw: 0.44, hh: 1.05, hp: 24, spd: 2.6, dmg: 5, hostile: true, diurnal: true, biome: 7, xp: 9, hitY: 0.58, drops: [["raw_beef", 1, 0.7], ["leather", 1, 0.5]] },
    gazelle: { name: "Gazelle", style: "quad", hw: 0.38, hh: 1.12, hp: 9, spd: 2.0, passive: true, biome: 7, xp: 2, hitY: 0.62, drops: [["raw_mutton", 1, 1], ["leather", 1, 0.3]] },
    frostfang: { name: "Frostfang", style: "quad", hw: 0.4, hh: 0.95, hp: 22, spd: 2.5, dmg: 5, hostile: true, night: true, biome: 3, xp: 8, hitY: 0.52, drops: [["leather", 1, 0.7], ["raw_mutton", 1, 0.6]] },
    mire_hydra: { name: "Mire Hydra", style: "humanoid", hw: 0.78, hh: 2.3, hp: 320, spd: 1.45, dmg: 7, hostile: true, ranged: 11, boss: true, biome: 5, xp: 60, hitY: 2.2, scale: 1.15, drops: [["hydra_scale", 2, 1], ["hydra_scale", 1, 0.6], ["diamond", 1, 0.6], ["glowcap", 3, 1]] }
  };
  var HOSTILE_TYPES = ["husk", "gloam", "rattler", "boomer", "skitter", "voidstalker"];
  var PASSIVE_TYPES = ["pig", "cow", "sheep", "chicken"];

  /* Models for the expansion mobs (new biomes and the Mire Hydra). Returns true when it built the model. */
  function buildExpansionMob(type, root, group, mesh, parts) {
    function leg4(hx, zF, zB, c, c2, topY, legH, w) {
      w = w || 0.17;
      function one(sx, z) {
        var gr = group(hx * sx, topY, z);
        mesh(gr, [[w, legH, w + 0.02, 0, -legH / 2, 0, 0, 0, 0, c], [w + 0.05, 0.09, w + 0.08, 0, -legH + 0.04, -0.03, 0, 0, 0, c2]]);
        return gr;
      }
      parts.legFL = one(-1, zF); parts.legFR = one(1, zF); parts.legBL = one(-1, zB); parts.legBR = one(1, zB);
    }
    function legs2(hx, topY, c, c2, h, w) {
      w = w || 0.22;
      function one(sx) {
        var gr = group(hx * sx, topY, 0);
        mesh(gr, [[w, h, w + 0.02, 0, -h / 2, 0, 0, 0, 0, c], [w + 0.05, 0.1, w + 0.08, 0, -h + 0.05, -0.04, 0, 0, 0, c2]]);
        return gr;
      }
      parts.legL = one(-1); parts.legR = one(1);
    }
    function arms2(hx, topY, c, c2, h, w) {
      w = w || 0.15;
      function one(sx) {
        var gr = group(hx * sx, topY, 0);
        mesh(gr, [[w, h, w + 0.03, 0, -h / 2, 0, 0, 0, 0, c], [w + 0.03, 0.14, w + 0.05, 0, -h + 0.02, -0.02, 0, 0, 0, c2]]);
        return gr;
      }
      parts.armL = one(-1); parts.armR = one(1);
    }
    if (type === "mireling") {
      var MG = 0x4f7a4a, MG2 = 0x3a6038, MGD = 0x25402a, MGL = 0x7db06a, CAP = 0x9fe8ff;
      mesh(root, [[0.56, 0.62, 0.36, 0, 0.86, 0, 0, 0, 0, MG], [0.46, 0.3, 0.1, 0, 0.8, -0.2, 0, 0, 0, MG2], [0.2, 0.2, 0.2, 0, 1.28, 0, 0, 0, 0, MG2]]);
      mesh(root, [[0.1, 0.1, 0.04, 0, 0.9, -0.27, 0, 0, 0, CAP], [0.08, 0.08, 0.04, -0.16, 1.04, -0.22, 0, 0, 0, CAP], [0.08, 0.08, 0.04, 0.16, 0.72, -0.22, 0, 0, 0, CAP]], true);
      parts.head = group(0, 1.34, 0);
      mesh(parts.head, [[0.44, 0.4, 0.42, 0, 0.14, 0, 0, 0, 0, MG2], [0.34, 0.24, 0.34, 0, -0.04, -0.06, 0, 0, 0, MG], [0.06, 0.14, 0.06, -0.14, 0.38, 0, 0, 0, 0.3, MGD], [0.06, 0.14, 0.06, 0.14, 0.38, 0, 0, 0, -0.3, MGD], [0.34, 0.1, 0.12, 0, 0.02, -0.24, 0.1, 0, 0, MGL]]);
      mesh(parts.head, [[0.09, 0.08, 0.03, -0.11, 0.16, -0.22, 0, 0, 0, CAP], [0.09, 0.08, 0.03, 0.11, 0.16, -0.22, 0, 0, 0, CAP]], true);
      arms2(0.34, 1.08, MG, MG2, 0.5, 0.14);
      legs2(0.15, 0.56, MGD, MGD, 0.54, 0.18);
      return true;
    }
    if (type === "bogtoad") {
      var BT = 0x6a8a3a, BT2 = 0x557a2c, BTD = 0x3a5a22, BTL = 0xc9b872;
      mesh(root, [[0.5, 0.34, 0.52, 0, 0.42, 0.04, 0, 0, 0, BT], [0.4, 0.12, 0.42, 0, 0.24, 0.02, 0, 0, 0, BTL], [0.2, 0.16, 0.2, 0, 0.56, 0.22, -0.2, 0, 0, BT2]]);
      parts.head = group(0, 0.56, -0.26);
      mesh(parts.head, [[0.46, 0.26, 0.3, 0, 0.08, 0, 0, 0, 0, 0x7a9a44], [0.36, 0.12, 0.22, 0, -0.04, -0.04, 0.1, 0, 0, BTL], [0.12, 0.12, 0.12, -0.17, 0.22, 0.02, 0, 0, 0, BT], [0.12, 0.12, 0.12, 0.17, 0.22, 0.02, 0, 0, 0, BT]]);
      mesh(parts.head, [[0.08, 0.08, 0.03, -0.17, 0.24, -0.045, 0, 0, 0, 0xffe27a], [0.08, 0.08, 0.03, 0.17, 0.24, -0.045, 0, 0, 0, 0xffe27a]], true);
      var btLeg = function (side) { var gr = group(side * 0.24, 0.42, 0.06); mesh(gr, [[0.14, 0.26, 0.2, side * 0.06, -0.12, -0.06, 0.2, 0, side * 0.2, BT2], [0.16, 0.08, 0.3, side * 0.1, -0.24, -0.12, 0, 0, 0, BTD]]); return gr; };
      parts.legL = btLeg(-1); parts.legR = btLeg(1);
      return true;
    }
    if (type === "dunelisk") {
      var DL = 0xc98a4a, DL2 = 0xe0a860, DLD = 0x7a4e24, HORN = 0xf0e2c0;
      mesh(root, [[0.5, 0.36, 0.86, 0, 0.46, 0.1, 0, 0, 0, DL], [0.34, 0.16, 0.6, 0, 0.66, 0.12, 0, 0, 0, DL2], [0.2, 0.14, 0.5, 0, 0.42, 0.66, 0.15, 0, 0, DL], [0.12, 0.1, 0.36, 0, 0.36, 0.98, 0.2, 0, 0, DLD], [0.14, 0.14, 0.14, -0.2, 0.68, -0.05, 0, 0, 0.2, DL2], [0.14, 0.14, 0.14, 0.2, 0.68, -0.05, 0, 0, -0.2, DL2]]);
      parts.head = group(0, 0.56, -0.42);
      mesh(parts.head, [[0.4, 0.3, 0.42, 0, 0.04, -0.04, 0.08, 0, 0, DL], [0.28, 0.16, 0.3, 0, -0.04, -0.26, 0.06, 0, 0, DL2], [0.06, 0.2, 0.08, -0.16, 0.2, 0.12, -0.4, 0, 0, HORN], [0.06, 0.2, 0.08, 0.16, 0.2, 0.12, -0.4, 0, 0, HORN]]);
      mesh(parts.head, [[0.07, 0.07, 0.03, -0.11, 0.1, -0.235, 0, 0, 0, 0xffd24a], [0.07, 0.07, 0.03, 0.11, 0.1, -0.235, 0, 0, 0, 0xffd24a]], true);
      leg4(0.24, -0.2, 0.44, DL, DLD, 0.34, 0.34, 0.15);
      return true;
    }
    if (type === "mesa_ram") {
      var RM = 0xd9c9a8, RM2 = 0xb09a74, RMD = 0x5a4630, RH = 0xe8d8b0, RF = 0x8a7458;
      mesh(root, [[0.66, 0.58, 0.95, 0, 0.86, 0.04, 0, 0, 0, RM], [0.56, 0.24, 0.7, 0, 1.16, 0.08, 0, 0, 0, RM2], [0.16, 0.14, 0.3, 0, 0.8, 0.58, 0.3, 0, 0, RM2]]);
      parts.head = group(0, 0.98, -0.52);
      mesh(parts.head, [[0.42, 0.4, 0.4, 0, 0.02, -0.04, 0, 0, 0, RF], [0.3, 0.2, 0.24, 0, -0.06, -0.26, 0, 0, 0, RM2], [0.16, 0.26, 0.16, -0.24, 0.24, 0.04, 0, 0, 0, RH], [0.16, 0.26, 0.16, 0.24, 0.24, 0.04, 0, 0, 0, RH], [0.1, 0.14, 0.12, -0.3, 0.44, 0.06, 0, 0, 0.7, RH], [0.1, 0.14, 0.12, 0.3, 0.44, 0.06, 0, 0, -0.7, RH]]);
      mesh(parts.head, [[0.06, 0.06, 0.03, -0.12, 0.08, -0.22, 0, 0, 0, 0x2a1c14], [0.06, 0.06, 0.03, 0.12, 0.08, -0.22, 0, 0, 0, 0x2a1c14]], true);
      leg4(0.24, -0.32, 0.38, RMD, RMD, 0.58, 0.56, 0.2);
      return true;
    }
    if (type === "vultair") {
      var VU = 0x4a3628, VU2 = 0x2e2118, VUD = 0x1c140e, VBE = 0xe0a23a, VR = 0xc9b89a;
      mesh(root, [[0.42, 0.4, 0.6, 0, 0.55, 0, 0, 0, 0, VU], [0.34, 0.18, 0.4, 0, 0.42, -0.06, 0, 0, 0, VR], [0.16, 0.2, 0.36, 0, 0.52, 0.44, 0.2, 0, 0, VU2], [0.06, 0.12, 0.3, -0.14, 0.36, 0.32, 0, 0, 0, VUD], [0.06, 0.12, 0.3, 0.14, 0.36, 0.32, 0, 0, 0, VUD]]);
      parts.head = group(0, 0.66, -0.34);
      mesh(parts.head, [[0.34, 0.34, 0.36, 0, 0.14, 0, 0, 0, 0, VU2], [0.24, 0.16, 0.2, 0, 0.12, -0.26, 0.1, 0, 0, VR], [0.1, 0.12, 0.2, 0, 0.08, -0.42, 0.24, 0, 0, VBE], [0.07, 0.07, 0.2, 0, 0.14, -0.4, 0.5, 0, 0, VUD]]);
      mesh(parts.head, [[0.07, 0.06, 0.03, -0.1, 0.2, -0.185, 0, 0, 0, 0xff8a3a], [0.07, 0.06, 0.03, 0.1, 0.2, -0.185, 0, 0, 0, 0xff8a3a]], true);
      var vuWing = function (side, back) { var gr = group(side * 0.22, 0.62, back ? 0.18 : -0.08); mesh(gr, [[0.9, 0.08, 0.42, side * 0.48, 0, 0, 0, 0, side * -0.14, back ? VU : VU2], [0.34, 0.06, 0.3, side * 0.94, 0.02, 0.04, 0, 0, side * -0.24, VUD], [0.3, 0.06, 0.24, side * 0.98, 0.02, -0.16, 0, 0, side * 0.18, VUD]]); return gr; };
      parts.armL = vuWing(-1, false); parts.armR = vuWing(1, false); parts.rodB = vuWing(-1, true); parts.rodF = vuWing(1, true);
      return true;
    }
    if (type === "goldmane") {
      var GM = 0xd9a24e, GM2 = 0xf0c070, GMD = 0x8a5e24, MANE = 0x7a4a1c, MANE2 = 0xa66a2e;
      mesh(root, [[0.56, 0.46, 0.9, 0, 0.68, 0.1, 0, 0, 0, GM], [0.4, 0.14, 0.66, 0, 0.92, 0.14, 0, 0, 0, GM2], [0.1, 0.1, 0.5, 0, 0.7, 0.76, 0.3, 0, 0, GM2], [0.07, 0.07, 0.16, 0, 0.78, 1.06, 0.3, 0, 0, GMD]]);
      parts.head = group(0, 0.86, -0.44);
      mesh(parts.head, [[0.56, 0.5, 0.42, 0, 0.04, 0.04, 0, 0, 0, MANE], [0.5, 0.44, 0.2, 0, 0.06, 0.24, 0, 0, 0, MANE2], [0.18, 0.22, 0.14, -0.3, 0.24, 0.06, 0, 0, 0.3, MANE], [0.18, 0.22, 0.14, 0.3, 0.24, 0.06, 0, 0, -0.3, MANE], [0.34, 0.34, 0.34, 0, 0.06, -0.2, 0, 0, 0, GM2], [0.22, 0.14, 0.16, 0, -0.02, -0.42, 0.08, 0, 0, GM], [0.06, 0.1, 0.08, -0.2, 0.26, -0.2, 0, 0, 0.3, GM], [0.06, 0.1, 0.08, 0.2, 0.26, -0.2, 0, 0, -0.3, GM]]);
      mesh(parts.head, [[0.07, 0.07, 0.03, -0.11, 0.12, -0.375, 0, 0, 0, 0xffd24a], [0.07, 0.07, 0.03, 0.11, 0.12, -0.375, 0, 0, 0, 0xffd24a]], true);
      leg4(0.24, -0.26, 0.38, GM, GMD, 0.46, 0.44, 0.18);
      return true;
    }
    if (type === "gazelle") {
      var GZ = 0xcaa46a, GZ2 = 0xf0dfbc, GZD = 0x7a5a32, GZH = 0x4a3a2a;
      mesh(root, [[0.44, 0.42, 0.8, 0, 0.86, 0.06, 0, 0, 0, GZ], [0.3, 0.16, 0.6, 0, 0.72, 0.08, 0, 0, 0, GZ2], [0.1, 0.26, 0.1, 0, 0.96, 0.52, -0.4, 0, 0, GZ2]]);
      parts.head = group(0, 1.06, -0.42);
      mesh(parts.head, [[0.3, 0.32, 0.38, 0, 0.04, -0.04, 0, 0, 0, GZ], [0.2, 0.16, 0.22, 0, -0.04, -0.26, 0.1, 0, 0, GZ2], [0.1, 0.12, 0.06, -0.2, 0.18, 0.06, 0, 0, 0.7, GZ], [0.1, 0.12, 0.06, 0.2, 0.18, 0.06, 0, 0, -0.7, GZ], [0.05, 0.3, 0.05, -0.1, 0.36, -0.02, 0, 0, 0.2, GZH], [0.05, 0.3, 0.05, 0.1, 0.36, -0.02, 0, 0, -0.2, GZH]]);
      mesh(parts.head, [[0.06, 0.07, 0.03, -0.1, 0.1, -0.235, 0, 0, 0, 0x2a1c14], [0.06, 0.07, 0.03, 0.1, 0.1, -0.235, 0, 0, 0, 0x2a1c14]], true);
      leg4(0.17, -0.28, 0.34, GZD, GZH, 0.66, 0.64, 0.11);
      return true;
    }
    if (type === "frostfang") {
      var FW = 0xd4dde6, FW2 = 0xa8b6c4, FWD = 0x4e5e6e, FWE = 0x27343f;
      mesh(root, [[0.52, 0.46, 0.9, 0, 0.68, 0.1, 0, 0, 0, FW], [0.38, 0.16, 0.64, 0, 0.92, 0.12, 0, 0, 0, FW2], [0.14, 0.14, 0.5, 0, 0.72, 0.72, 0.36, 0, 0, FW2], [0.1, 0.1, 0.2, 0, 0.6, 1.02, 0.6, 0, 0, FWD]]);
      parts.head = group(0, 0.84, -0.44);
      mesh(parts.head, [[0.42, 0.4, 0.42, 0, 0.06, -0.04, 0.06, 0, 0, FW], [0.26, 0.2, 0.3, 0, -0.04, -0.3, 0.06, 0, 0, FW2], [0.08, 0.08, 0.08, 0, -0.1, -0.46, 0.06, 0, 0, FWE], [0.1, 0.18, 0.08, -0.16, 0.3, 0.08, -0.2, 0, 0.2, FWD], [0.1, 0.18, 0.08, 0.16, 0.3, 0.08, -0.2, 0, -0.2, FWD], [0.08, 0.1, 0.04, -0.02, -0.1, -0.42, 0.06, 0, 0, 0xffffff], [0.08, 0.1, 0.04, 0.08, -0.1, -0.42, 0.06, 0, 0, 0xffffff]]);
      mesh(parts.head, [[0.07, 0.06, 0.03, -0.11, 0.12, -0.29, 0, 0, 0, 0xbfe8ff], [0.07, 0.06, 0.03, 0.11, 0.12, -0.29, 0, 0, 0, 0xbfe8ff]], true);
      leg4(0.22, -0.28, 0.38, FW2, FWD, 0.46, 0.44, 0.17);
      return true;
    }
    if (type === "mire_hydra") {
      var HG = 0x2f6a4a, HG2 = 0x3f8a5c, HL = 0x7fbf72, HD = 0x1f4430, HH = 0xe8e0b8, HGL = 0xa8ff6a, HGB = 0x25543a;
      /* barrel body, pale belly, spiny hump, ridge spines and a long curling tail */
      mesh(root, [
        [1.18, 1.0, 0.92, 0, 1.12, 0.06, 0, 0, 0, HG],
        [0.9, 0.5, 0.64, 0, 1.72, 0.16, -0.12, 0, 0, HG2],
        [0.82, 0.5, 0.12, 0, 1.02, -0.43, 0, 0, 0, HL],
        [0.56, 0.26, 0.1, 0, 1.06, -0.51, 0, 0, 0, HGB],
        [0.22, 0.3, 0.34, 0, 1.9, 0.5, 0.5, 0, 0, HD],
        [0.16, 0.24, 0.24, 0, 1.6, 0.84, 0.85, 0, 0, HD],
        [0.16, 0.36, 0.16, 0, 2.0, 0.18, -0.12, 0, 0, HH],
        [0.12, 0.28, 0.12, 0, 1.9, 0.5, -0.3, 0, 0, HH],
        [0.1, 0.22, 0.1, -0.34, 1.84, 0.28, -0.15, 0, 0.35, HH],
        [0.1, 0.22, 0.1, 0.34, 1.84, 0.28, -0.15, 0, -0.35, HH],
        [0.52, 0.52, 0.86, 0, 0.74, 0.82, -0.28, 0, 0, HG],
        [0.38, 0.38, 0.78, 0, 0.5, 1.42, -0.36, 0, 0, HG2],
        [0.26, 0.26, 0.62, 0, 0.32, 1.96, -0.44, 0, 0, HD],
        [0.34, 0.16, 0.34, 0, 0.24, 2.28, -0.5, 0, 0, HH]
      ]);
      mesh(root, [[0.12, 0.12, 0.1, -0.3, 1.3, -0.4, 0, 0, 0, HGL], [0.1, 0.1, 0.1, 0.27, 1.18, -0.4, 0, 0, 0, HGL], [0.12, 0.12, 0.1, 0, 1.46, -0.37, 0, 0, 0, HGL]], true);
      /* two side necks rise from the shoulders so the heads can sway and lunge */
      function hyNeck(side) {
        var gr = group(side * 0.48, 1.64, -0.02);
        mesh(gr, [
          [0.32, 0.86, 0.32, side * 0.1, 0.34, -0.04, 0.16, 0, side * -0.26, HG2],
          [0.44, 0.38, 0.5, side * 0.3, 0.8, -0.24, 0.1, side * -0.28, side * -0.22, HG],
          [0.32, 0.2, 0.42, side * 0.4, 0.7, -0.6, 0.1, side * -0.28, 0, HL],
          [0.26, 0.1, 0.3, side * 0.4, 0.6, -0.6, 0.1, side * -0.28, 0, HGB],
          [0.07, 0.3, 0.1, side * 0.16, 1.04, -0.14, -0.25, 0, side * 0.32, HH],
          [0.07, 0.3, 0.1, side * 0.48, 1.0, -0.2, -0.25, 0, side * 0.5, HH],
          [0.06, 0.15, 0.06, side * 0.34, 0.62, -0.64, 0.2, 0, 0, HH],
          [0.06, 0.15, 0.06, side * 0.5, 0.64, -0.64, 0.2, 0, 0, HH]
        ]);
        mesh(gr, [[0.09, 0.08, 0.04, side * 0.26, 0.86, -0.5, 0, side * -0.2, 0, HGL], [0.09, 0.08, 0.04, side * 0.46, 0.86, -0.53, 0, side * -0.2, 0, HGL]], true);
        return gr;
      }
      parts.neckL = hyNeck(-1); parts.neckR = hyNeck(1);
      /* centre neck and head rise between the two side heads */
      parts.head = group(0, 1.78, -0.16);
      mesh(parts.head, [
        [0.38, 0.92, 0.38, 0, 0.32, -0.06, 0.18, 0, 0, HG2],
        [0.5, 0.42, 0.56, 0, 0.92, -0.28, 0.12, 0, 0, HG],
        [0.36, 0.22, 0.44, 0, 0.82, -0.68, 0.12, 0, 0, HL],
        [0.3, 0.1, 0.32, 0, 0.71, -0.68, 0.12, 0, 0, HGB],
        [0.08, 0.34, 0.12, -0.22, 1.22, -0.18, -0.3, 0, 0.32, HH],
        [0.08, 0.34, 0.12, 0.22, 1.22, -0.18, -0.3, 0, -0.32, HH],
        [0.07, 0.17, 0.07, -0.13, 0.74, -0.7, 0.25, 0, 0, HH],
        [0.07, 0.17, 0.07, 0.13, 0.74, -0.7, 0.25, 0, 0, HH]
      ]);
      mesh(parts.head, [[0.11, 0.09, 0.05, -0.17, 0.98, -0.55, 0, 0, 0.2, HGL], [0.11, 0.09, 0.05, 0.17, 0.98, -0.55, 0, 0, -0.2, HGL]], true);
      var hyArm = function (side) { var gr = group(side * 0.72, 1.32, 0); mesh(gr, [[0.36, 0.92, 0.42, 0, -0.42, 0, 0, 0, 0, HG], [0.42, 0.32, 0.48, 0, -0.94, -0.06, 0, 0, 0, HG2], [0.1, 0.32, 0.12, side * 0.08, -1.14, -0.2, 0.3, 0, 0, HH], [0.1, 0.26, 0.12, side * -0.06, -1.16, -0.2, 0.3, 0, 0, HH]]); return gr; };
      parts.armL = hyArm(-1); parts.armR = hyArm(1);
      var hyLeg = function (side) { var gr = group(side * 0.36, 0.8, 0); mesh(gr, [[0.42, 0.78, 0.52, 0, -0.38, 0, 0, 0, 0, HG], [0.48, 0.16, 0.64, 0, -0.7, -0.04, 0, 0, 0, HL]]); return gr; };
      parts.legL = hyLeg(-1); parts.legR = hyLeg(1);
      return true;
    }
    return false;
  }

  function createMob(type, x, y, z) {
    var g = new T.Group(), mats = [], parts = {};
    var bodyMat = new T.MeshLambertMaterial({ vertexColors: true });
    var eyeHex = { gloam: 0xd9ff7c, voidstalker: 0xd08cff, cinderwraith: 0xffd24a, cinderkin: 0xffd24a, rattler: 0xd9f2ff, mireling: 0x9fe8ff, bogtoad: 0xffe27a, dunelisk: 0xffd24a, mesa_ram: 0x2a1c14, vultair: 0xff8a3a, goldmane: 0xffd24a, gazelle: 0x2a1c14, frostfang: 0xbfe8ff, mire_hydra: 0xa8ff6a }[type] || 0xffb347;
    var eyeMat = new T.MeshBasicMaterial({ color: eyeHex });
    mats.push(bodyMat, eyeMat); var flashMats = [bodyMat];
    function group(px, py, pz) { var gr = new T.Group(); gr.position.set(px || 0, py || 0, pz || 0); g.add(gr); return gr; }
    var meshSeq = 0;
    function mesh(gr, boxes, eye) { var gk = type + ":" + (meshSeq++); var geo = mobGeoCache[gk] || (mobGeoCache[gk] = buildBoxBatch(boxes)); var mm = new T.Mesh(geo, eye ? eyeMat : bodyMat); if (!eye && quality === "high") mm.castShadow = true; gr.add(mm); return mm; }
    if (type === "gloam") {
      var PU = 0x52307a, PU2 = 0x6a42a0, PUD = 0x2c1a42, PUL = 0x7d55b8, TOOTH = 0xf1ecd6, GLOW = 0xc8ff6e;
      /* torso, belly patch, back ridge spikes and glowing back spots */
      mesh(g, [
        [0.64, 0.5, 0.56, 0, 0.52, 0, 0, 0, 0, PU],
        [0.46, 0.3, 0.08, 0, 0.48, -0.285, -0.08, 0, 0, PU2],
        [0.34, 0.12, 0.1, 0, 0.29, -0.27, 0.1, 0, 0, PUL],
        [0.14, 0.16, 0.14, 0, 0.82, 0.2, -0.35, 0, 0, PUD],
        [0.1, 0.14, 0.12, 0, 0.7, 0.3, -0.5, 0, 0, PUD],
        [0.08, 0.1, 0.1, 0, 0.56, 0.34, -0.65, 0, 0, PUD],
        [0.06, 0.08, 0.06, -0.2, 0.68, 0.26, 0.2, 0, 0.3, PUD],
        [0.06, 0.08, 0.06, 0.2, 0.68, 0.26, 0.2, 0, -0.3, PUD]
      ]);
      mesh(g, [
        [0.09, 0.09, 0.05, -0.16, 0.6, 0.286, 0, 0, 0, GLOW],
        [0.07, 0.07, 0.05, 0.06, 0.72, 0.29, 0, 0, 0, GLOW],
        [0.06, 0.06, 0.05, 0.2, 0.5, 0.286, 0, 0, 0, GLOW]
      ], true);
      /* head: big carved beetle face, swept horns, glowing eyes and fangs */
      parts.head = group(0, 0.86, -0.03);
      mesh(parts.head, [
        [0.54, 0.42, 0.46, 0, 0.2, 0, 0, 0, 0, 0x5d3890],
        [0.56, 0.12, 0.48, 0, 0.02, 0, 0, 0, 0, PU2],
        [0.46, 0.1, 0.2, 0, 0.36, -0.16, 0.2, 0, 0, PU],
        [0.12, 0.24, 0.12, -0.27, 0.42, 0.02, 0, 0, 0.42, PUD],
        [0.12, 0.24, 0.12, 0.27, 0.42, 0.02, 0, 0, -0.42, PUD],
        [0.07, 0.17, 0.09, -0.34, 0.56, 0.02, 0, 0, 0.68, PUD],
        [0.07, 0.17, 0.09, 0.34, 0.56, 0.02, 0, 0, -0.68, PUD],
        [0.3, 0.07, 0.05, 0, 0.07, -0.24, 0.05, 0, 0, PUD],
        [0.06, 0.09, 0.04, -0.1, 0.04, -0.245, 0.05, 0, 0, TOOTH],
        [0.06, 0.09, 0.04, 0.1, 0.04, -0.245, 0.05, 0, 0, TOOTH],
        [0.17, 0.05, 0.04, -0.14, 0.27, -0.235, 0, 0, 0.22, PUD],
        [0.17, 0.05, 0.04, 0.14, 0.27, -0.235, 0, 0, -0.22, PUD],
        [0.045, 0.11, 0.03, -0.135, 0.19, -0.256, 0, 0, 0, 0x1c1028],
        [0.045, 0.11, 0.03, 0.135, 0.19, -0.256, 0, 0, 0, 0x1c1028]
      ]);
      mesh(parts.head, [
        [0.16, 0.17, 0.045, -0.135, 0.19, -0.228, 0, 0, 0, GLOW],
        [0.16, 0.17, 0.045, 0.135, 0.19, -0.228, 0, 0, 0, GLOW]
      ], true);
      function gloamArm(side) {
        var gr = group(side * 0.39, 0.68, 0);
        mesh(gr, [
          [0.16, 0.4, 0.18, 0, -0.18, 0, 0, 0, side * 0.08, PU],
          [0.19, 0.13, 0.21, 0, -0.4, -0.02, 0, 0, 0, PU2],
          [0.05, 0.09, 0.06, -0.06 * side, -0.48, -0.08, 0.2, 0, 0, TOOTH],
          [0.05, 0.09, 0.06, 0.05 * side, -0.48, -0.09, 0.2, 0, 0, TOOTH]
        ]);
        return gr;
      }
      parts.armL = gloamArm(-1); parts.armR = gloamArm(1);
      function gloamLeg(side) {
        var gr = group(side * 0.18, 0.3, 0);
        mesh(gr, [
          [0.21, 0.28, 0.26, 0, -0.13, 0, 0, 0, 0, PUD],
          [0.25, 0.12, 0.34, 0, -0.27, -0.05, 0, 0, 0, 0x231536],
          [0.07, 0.05, 0.05, -0.06 * side, -0.03, -0.13, 0, 0, 0, PU2]
        ]);
        return gr;
      }
      parts.legL = gloamLeg(-1); parts.legR = gloamLeg(1);
    } else if (type === "husk") {
      var MA = 0x34454a, AC = 0x5d6548, DK = 0x1e292c, BK = 0xbfb18c, GL2 = 0xffb347;
      /* torso, ragged coat, shoulder pads and glowing chest seams */
      mesh(g, [
        [0.58, 0.34, 0.38, 0, 0.7, 0, 0, 0, 0, AC],
        [0.14, 0.2, 0.06, -0.2, 0.5, -0.17, 0, 0, 0, DK], [0.14, 0.24, 0.06, 0, 0.48, -0.18, 0, 0, 0, DK], [0.13, 0.17, 0.06, 0.2, 0.51, -0.17, 0, 0, 0, DK],
        [0.2, 0.34, 0.05, -0.16, 0.6, 0.2, 0.2, 0, 0.1, DK], [0.2, 0.42, 0.05, 0.04, 0.58, 0.21, 0.22, 0, -0.05, DK], [0.16, 0.28, 0.05, 0.2, 0.64, 0.2, 0.18, 0, 0.12, DK],
        [0.48, 0.6, 0.32, 0, 1.06, 0, 0, 0, 0, MA],
        [0.13, 0.14, 0.035, 0, 1.13, -0.17, 0, 0, 0, AC],
        [0.26, 0.15, 0.38, -0.32, 1.31, 0, 0, 0, 0.14, AC], [0.26, 0.15, 0.38, 0.32, 1.31, 0, 0, 0, -0.14, AC],
        [0.07, 0.16, 0.07, -0.42, 1.42, 0, 0, 0, 0.25, DK], [0.07, 0.16, 0.07, 0.42, 1.42, 0, 0, 0, -0.25, DK],
        [0.16, 0.1, 0.16, 0, 1.42, 0, 0, 0, 0, DK]
      ]);
      mesh(g, [
        [0.07, 0.2, 0.03, 0.02, 1.05, -0.176, 0, 0, 0.3, GL2],
        [0.05, 0.09, 0.03, -0.06, 1.19, -0.172, 0, 0, -0.4, 0xffcf7a]
      ], true);
      parts.head = group(0, 1.44, 0);
      mesh(parts.head, [
        [0.42, 0.38, 0.4, 0, 0.14, 0, 0, 0, 0, BK],
        [0.49, 0.16, 0.45, 0, 0.35, 0.01, 0, 0, 0, MA], [0.34, 0.22, 0.2, 0, 0.28, 0.16, 0, 0, 0, MA],
        [0.16, 0.05, 0.03, 0, -0.055, -0.2, 0.1, 0, 0, DK], [0.035, 0.09, 0.03, 0.1, -0.03, -0.2, 0.1, 0, 0, DK], [0.035, 0.07, 0.03, -0.08, -0.02, -0.2, 0.1, 0, 0, DK],
        [0.055, 0.26, 0.055, -0.19, 0.5, 0.02, 0, 0, 0.28, DK], [0.055, 0.26, 0.055, 0.19, 0.5, 0.02, 0, 0, -0.28, DK],
        [0.05, 0.16, 0.05, -0.26, 0.56, 0.02, 0, 0, 0.55, DK], [0.05, 0.16, 0.05, 0.26, 0.56, 0.02, 0, 0, -0.55, DK]
      ]);
      mesh(parts.head, [
        [0.095, 0.07, 0.035, -0.11, 0.15, -0.205, 0, 0, 0.1, GL2],
        [0.095, 0.07, 0.035, 0.11, 0.15, -0.205, 0, 0, -0.1, GL2]
      ], true);
      function huskArm(side) {
        var gr = group(side * 0.35, 1.25, 0);
        mesh(gr, [
          [0.15, 0.56, 0.18, 0, -0.28, 0, 0, 0, 0, MA],
          [0.17, 0.15, 0.2, 0, -0.6, -0.01, 0, 0, 0, AC],
          [0.04, 0.12, 0.05, -0.05 * side, -0.71, -0.05, 0.3, 0, 0, DK],
          [0.04, 0.11, 0.05, 0.04 * side, -0.71, -0.06, 0.3, 0, 0, DK],
          [0.18, 0.06, 0.2, 0, -0.22, 0, 0, 0, 0, AC]
        ]);
        return gr;
      }
      parts.armL = huskArm(-1); parts.armR = huskArm(1);
      function huskLeg(side) {
        var gr = group(side * 0.14, 0.52, 0);
        mesh(gr, [
          [0.17, 0.46, 0.2, 0, -0.24, 0, 0, 0, 0, DK],
          [0.2, 0.1, 0.29, 0, -0.47, -0.04, 0, 0, 0, DK],
          [0.19, 0.12, 0.06, 0, -0.1, -0.11, 0, 0, 0, AC]
        ]);
        return gr;
      }
      parts.legL = huskLeg(-1); parts.legR = huskLeg(1);
    } else if (!buildExpansionMob(type, g, group, mesh, parts)) {
      function quadLeg(ox, oz, c, c2, topY, legH) {
        var gr = group(ox, topY, oz);
        mesh(gr, [[0.18, legH, 0.2, 0, -legH / 2, 0, 0, 0, 0, c], [0.2, 0.09, 0.24, 0, -legH + 0.03, -0.02, 0, 0, 0, c2]]);
        return gr;
      }
      if (type === "rattler") {
        eyeMat.color.setHex(0xd9f2ff);
        var BONE = 0xdcd6c0, BONE2 = 0xb9b29a, BONED = 0x6d6656, BSK = 0x1b1d1f;
        mesh(g, [
          [0.42, 0.52, 0.26, 0, 1.08, 0, 0, 0, 0, BONE], [0.34, 0.1, 0.2, 0, 1.3, 0, 0, 0, 0, BONE2],
          [0.3, 0.08, 0.2, 0, 1.12, 0, 0, 0, 0, BONED], [0.3, 0.07, 0.2, 0, 0.94, 0, 0, 0, 0, BONED],
          [0.16, 0.1, 0.18, -0.25, 1.28, 0, 0, 0, 0.2, BONE], [0.16, 0.1, 0.18, 0.25, 1.28, 0, 0, 0, -0.2, BONE],
          [0.1, 0.36, 0.1, -0.26, 1.06, 0, 0, 0, 0.1, BONE], [0.1, 0.36, 0.1, 0.26, 1.06, 0, 0, 0, -0.1, BONE]
        ]);
        parts.head = group(0, 1.42, 0);
        mesh(parts.head, [
          [0.34, 0.34, 0.34, 0, 0.16, 0, 0, 0, 0, BONE], [0.3, 0.1, 0.3, 0, 0.0, 0, 0, 0, 0, BONE2],
          [0.12, 0.14, 0.06, -0.1, 0.16, -0.17, 0, 0, 0, BSK], [0.12, 0.14, 0.06, 0.1, 0.16, -0.17, 0, 0, 0, BSK],
          [0.1, 0.05, 0.05, 0, 0.05, -0.19, 0, 0, 0, BSK],
          [0.05, 0.05, 0.05, -0.09, -0.05, -0.14, 0, 0, 0, BONE], [0.05, 0.05, 0.05, 0.09, -0.05, -0.14, 0, 0, 0, BONE]
        ]);
        mesh(parts.head, [[0.07, 0.07, 0.03, -0.1, 0.16, -0.2, 0, 0, 0, 0xd9f2ff], [0.07, 0.07, 0.03, 0.1, 0.16, -0.2, 0, 0, 0, 0xd9f2ff]], true);
        parts.armL = group(-0.28, 1.26, 0);
        mesh(parts.armL, [[0.09, 0.34, 0.09, 0, -0.16, 0, 0, 0, 0, BONE], [0.09, 0.3, 0.09, 0, -0.44, -0.04, 0.3, 0, 0, BONE2], [0.11, 0.08, 0.11, 0, -0.6, -0.08, 0.3, 0, 0, BONE],
          [0.045, 0.5, 0.045, 0, -0.3, -0.2, 0.15, 0, 0.25, 0x6a4a28], [0.045, 0.045, 0.5, 0.02, -0.34, -0.26, -0.1, 0, 0.25, 0x4a3018]]);
        parts.armR = group(0.28, 1.26, 0);
        mesh(parts.armR, [[0.09, 0.34, 0.09, 0, -0.16, 0, 0, 0, 0, BONE], [0.09, 0.3, 0.09, 0, -0.44, -0.04, 0.3, 0, 0, BONE2], [0.11, 0.08, 0.11, 0, -0.6, -0.08, 0.3, 0, 0, BONE]]);
        parts.legL = group(-0.12, 0.82, 0); mesh(parts.legL, [[0.11, 0.4, 0.12, 0, -0.2, 0, 0, 0, 0, BONE], [0.1, 0.36, 0.11, 0, -0.56, -0.02, 0, 0, 0, BONE2], [0.13, 0.08, 0.2, 0, -0.74, -0.05, 0, 0, 0, BONE]]);
        parts.legR = group(0.12, 0.82, 0); mesh(parts.legR, [[0.11, 0.4, 0.12, 0, -0.2, 0, 0, 0, 0, BONE], [0.1, 0.36, 0.11, 0, -0.56, -0.02, 0, 0, 0, BONE2], [0.13, 0.08, 0.2, 0, -0.74, -0.05, 0, 0, 0, BONE]]);
      } else if (type === "boomer") {
        eyeMat.color.setHex(0x141414);
        var GRN = 0x4fa238, GRN2 = 0x3a7d2a, GRND = 0x23511c, GRNL = 0x74c457;
        mesh(g, [
          [0.5, 0.9, 0.34, 0, 0.95, 0, 0, 0, 0, GRN],
          [0.36, 0.5, 0.06, 0, 0.86, -0.18, 0, 0, 0, GRNL], [0.15, 0.2, 0.05, -0.12, 1.14, -0.19, 0, 0, 0, GRN2], [0.15, 0.2, 0.05, 0.12, 0.72, -0.19, 0, 0, 0, GRN2],
          [0.2, 0.16, 0.05, 0.1, 1.22, -0.2, 0, 0, 0, GRND]
        ]);
        parts.head = group(0, 1.62, 0);
        mesh(parts.head, [
          [0.52, 0.5, 0.52, 0, 0.1, 0, 0, 0, 0, GRN], [0.54, 0.12, 0.54, 0, 0.26, 0, 0, 0, 0, GRNL],
          [0.13, 0.13, 0.05, -0.13, 0.16, -0.27, 0, 0, 0, 0x121212], [0.13, 0.13, 0.05, 0.13, 0.16, -0.27, 0, 0, 0, 0x121212],
          [0.18, 0.14, 0.05, 0, -0.08, -0.27, 0, 0, 0, 0x121212], [0.08, 0.1, 0.05, -0.08, -0.02, -0.27, 0, 0, 0, 0x3b8a2c], [0.08, 0.1, 0.05, 0.08, -0.02, -0.27, 0, 0, 0, 0x3b8a2c]
        ]);
        parts.legFL = group(-0.16, 0.5, -0.14); mesh(parts.legFL, [[0.17, 0.26, 0.2, 0, -0.13, 0, 0, 0, 0, GRN2], [0.2, 0.12, 0.26, 0, -0.3, -0.02, 0, 0, 0, GRND]]);
        parts.legFR = group(0.16, 0.5, -0.14); mesh(parts.legFR, [[0.17, 0.26, 0.2, 0, -0.13, 0, 0, 0, 0, GRN2], [0.2, 0.12, 0.26, 0, -0.3, -0.02, 0, 0, 0, GRND]]);
        parts.legBL = group(-0.16, 0.5, 0.14); mesh(parts.legBL, [[0.17, 0.26, 0.2, 0, -0.13, 0, 0, 0, 0, GRN2], [0.2, 0.12, 0.26, 0, -0.3, -0.02, 0, 0, 0, GRND]]);
        parts.legBR = group(0.16, 0.5, 0.14); mesh(parts.legBR, [[0.17, 0.26, 0.2, 0, -0.13, 0, 0, 0, 0, GRN2], [0.2, 0.12, 0.26, 0, -0.3, -0.02, 0, 0, 0, GRND]]);
      } else if (type === "skitter") {
        eyeMat.color.setHex(0xff4a3a);
        var SP = 0x2c2630, SP2 = 0x3e3544, SPD = 0x17131b;
        mesh(g, [
          [0.62, 0.36, 0.7, 0, 0.42, 0.12, 0, 0, 0, SP], [0.5, 0.3, 0.26, 0, 0.44, -0.28, 0, 0, 0, SP2],
          [0.16, 0.08, 0.5, 0, 0.6, 0.14, 0, 0, 0, SPD], [0.1, 0.08, 0.3, 0, 0.6, 0.34, 0.2, 0, 0, SPD]
        ]);
        parts.head = group(0, 0.44, -0.46);
        mesh(parts.head, [[0.4, 0.3, 0.32, 0, 0, 0, 0, 0, 0, SP2], [0.12, 0.14, 0.06, -0.1, 0.06, -0.17, 0, 0, 0, 0x8a1818], [0.12, 0.14, 0.06, 0.1, 0.06, -0.17, 0, 0, 0, 0x8a1818], [0.07, 0.1, 0.05, -0.12, -0.08, -0.17, 0, 0, 0, SPD], [0.07, 0.1, 0.05, 0.12, -0.08, -0.17, 0, 0, 0, SPD]]);
        mesh(parts.head, [[0.05, 0.05, 0.03, -0.16, 0.1, -0.18, 0, 0, 0, 0xff5a3a], [0.05, 0.05, 0.03, -0.1, 0.13, -0.18, 0, 0, 0, 0xff5a3a], [0.05, 0.05, 0.03, 0.1, 0.13, -0.18, 0, 0, 0, 0xff5a3a], [0.05, 0.05, 0.03, 0.16, 0.1, -0.18, 0, 0, 0, 0xff5a3a]], true);
        function spLegSide(side) {
          var gr = group(side * 0.3, 0.42, 0); var boxes = [];
          for (var li = 0; li < 4; li++) {
            var lz = -0.32 + li * 0.22, bow = (li === 1 || li === 2) ? 0.22 : 0.1;
            boxes.push([0.5, 0.07, 0.07, side * bow, 0.1 + (li % 2) * 0.04, lz, 0, side * (0.5 - li * 0.3), side * 0.35, SP]);
            boxes.push([0.07, 0.42, 0.07, side * (bow + 0.24), -0.1 + (li % 2) * 0.06, lz, 0, 0, side * -0.22, SPD]);
          }
          mesh(gr, boxes); return gr;
        }
        parts.legL = spLegSide(-1); parts.legR = spLegSide(1);
      } else if (type === "voidstalker") {
        eyeMat.color.setHex(0xd08cff);
        var VK = 0x120d1c, VK2 = 0x1e1630, VKD = 0x07050c, VKP = 0x7a3fd0;
        mesh(g, [
          [0.44, 0.7, 0.26, 0, 1.72, 0, 0, 0, 0, VK], [0.36, 0.16, 0.22, 0, 1.34, 0, 0, 0, 0, VK2],
          [0.14, 0.5, 0.18, -0.14, 0.98, 0, 0, 0, 0.06, VK], [0.14, 0.5, 0.18, 0.14, 0.98, 0, 0, 0, -0.06, VK],
          [0.36, 0.08, 0.24, 0, 2.02, 0, 0, 0, 0, VK2]
        ]);
        mesh(g, [[0.07, 0.34, 0.03, 0.02, 1.76, -0.135, 0, 0, 0.2, VKP], [0.07, 0.2, 0.03, -0.1, 1.6, -0.135, 0, 0, -0.3, VKP]], true);
        parts.head = group(0, 2.2, 0);
        mesh(parts.head, [[0.4, 0.4, 0.38, 0, 0.16, 0, 0, 0, 0, VK], [0.42, 0.1, 0.4, 0, 0.34, 0, 0, 0, 0, VK2], [0.28, 0.1, 0.2, 0, -0.04, 0, 0, 0, 0, VK2]]);
        mesh(parts.head, [[0.12, 0.035, 0.03, -0.1, 0.2, -0.195, 0, 0, 0.08, 0xf0b8ff], [0.12, 0.035, 0.03, 0.1, 0.2, -0.195, 0, 0, -0.08, 0xf0b8ff]], true);
        function stalkPart(side, px, py, arm) {
          var gr = group(px, py, 0);
          if (arm) mesh(gr, [[0.11, 0.68, 0.12, 0, -0.32, 0, 0, 0, side * 0.05, VK], [0.1, 0.64, 0.11, 0, -0.92, -0.04, 0.08, 0, 0, VK2], [0.13, 0.12, 0.1, 0, -1.26, -0.04, 0, 0, 0, VKD], [0.035, 0.24, 0.035, -0.05 * side, -1.4, -0.04, 0, 0, 0, VKD], [0.035, 0.24, 0.035, 0.04 * side, -1.4, -0.04, 0, 0, 0, VKD]]);
          else mesh(gr, [[0.14, 0.66, 0.16, 0, -0.33, 0, 0, 0, 0, VK], [0.13, 0.62, 0.15, 0, -0.95, 0, 0, 0, 0, VK2], [0.18, 0.1, 0.3, 0, -1.28, -0.06, 0, 0, 0, VKD]]);
          return gr;
        }
        parts.armL = stalkPart(-1, -0.3, 2.0, true); parts.armR = stalkPart(1, 0.3, 2.0, true);
        parts.legL = stalkPart(-1, -0.15, 1.34, false); parts.legR = stalkPart(1, 0.15, 1.34, false);
      } else if (type === "cinderkin") {
        eyeMat.color.setHex(0xffd24a);
        var CK = 0xb86a5a, CK2 = 0x8f4c40, CKD = 0x5e2c26, CKG = 0xe2b23c, TUSK = 0xf2e8d8;
        mesh(g, [
          [0.56, 0.6, 0.36, 0, 1.12, 0, 0, 0, 0, CK], [0.6, 0.2, 0.4, 0, 1.32, 0, 0, 0, 0, CKG], [0.48, 0.14, 0.06, 0, 1.08, -0.19, 0, 0, 0, CKD],
          [0.3, 0.1, 0.38, -0.36, 1.38, 0, 0, 0, 0.16, CKG], [0.3, 0.1, 0.38, 0.36, 1.38, 0, 0, 0, -0.16, CKG]
        ]);
        parts.head = group(0, 1.66, 0);
        mesh(parts.head, [
          [0.46, 0.42, 0.42, 0, 0.16, 0, 0, 0, 0, CK], [0.3, 0.16, 0.14, 0, 0.08, -0.26, 0, 0, 0, CK2],
          [0.12, 0.12, 0.05, 0, 0.1, -0.33, 0, 0, 0, CKD],
          [0.08, 0.16, 0.08, -0.14, 0.34, -0.06, 0, 0, 0.3, CKG], [0.08, 0.16, 0.08, 0.14, 0.34, -0.06, 0, 0, -0.3, CKG],
          [0.06, 0.14, 0.06, -0.13, 0.0, -0.26, 0, 0, 0, TUSK], [0.06, 0.14, 0.06, 0.13, 0.0, -0.26, 0, 0, 0, TUSK]
        ]);
        mesh(parts.head, [[0.08, 0.06, 0.03, -0.12, 0.2, -0.215, 0, 0, 0, 0xffd24a], [0.08, 0.06, 0.03, 0.12, 0.2, -0.215, 0, 0, 0, 0xffd24a]], true);
        parts.armL = group(-0.38, 1.36, 0); mesh(parts.armL, [[0.15, 0.56, 0.18, 0, -0.28, 0, 0, 0, 0, CK], [0.17, 0.14, 0.2, 0, -0.6, 0, 0, 0, 0, CKD], [0.19, 0.1, 0.22, 0, -0.42, 0, 0, 0, 0, CKG]]);
        parts.armR = group(0.38, 1.36, 0); mesh(parts.armR, [[0.15, 0.56, 0.18, 0, -0.28, 0, 0, 0, 0, CK], [0.17, 0.14, 0.2, 0, -0.6, 0, 0, 0, 0, CKD], [0.19, 0.1, 0.22, 0, -0.42, 0, 0, 0, 0, CKG]]);
        parts.legL = group(-0.15, 0.84, 0); mesh(parts.legL, [[0.18, 0.5, 0.22, 0, -0.25, 0, 0, 0, 0, CK2], [0.2, 0.12, 0.32, 0, -0.54, -0.05, 0, 0, 0, CKD]]);
        parts.legR = group(0.15, 0.84, 0); mesh(parts.legR, [[0.18, 0.5, 0.22, 0, -0.25, 0, 0, 0, 0, CK2], [0.2, 0.12, 0.32, 0, -0.54, -0.05, 0, 0, 0, CKD]]);
      } else if (type === "cinderwraith") {
        eyeMat.color.setHex(0xfff2a0);
        var CW = 0x3a2418, CW2 = 0x5a3a1c, CWF = 0xff9a2e, CWF2 = 0xffe07a;
        mesh(g, [[0.34, 0.56, 0.34, 0, 1.05, 0, 0.2, 0.4, 0, CW], [0.46, 0.12, 0.46, 0, 0.8, 0, 0, 0.2, 0, CW2], [0.3, 0.1, 0.3, 0, 1.36, 0, 0, 0, 0, CW2]]);
        mesh(g, [[0.2, 0.2, 0.2, 0, 1.06, -0.02, 0.3, 0.2, 0.2, CWF], [0.12, 0.12, 0.12, 0, 1.06, -0.16, 0, 0, 0, CWF2]]);
        parts.head = group(0, 1.56, 0);
        mesh(parts.head, [[0.36, 0.32, 0.36, 0, 0.08, 0, 0, 0.2, 0, CW], [0.3, 0.08, 0.3, 0, 0.26, 0, 0.2, 0, 0, CW2]]);
        mesh(parts.head, [[0.1, 0.06, 0.03, -0.09, 0.1, -0.185, 0, 0, 0, 0xfff2a0], [0.1, 0.06, 0.03, 0.09, 0.1, -0.185, 0, 0, 0, 0xfff2a0], [0.2, 0.05, 0.03, 0, -0.04, -0.185, 0, 0, 0, 0xffb347]], true);
        function wraithRod(side, ang) {
          var gr = group(side * 0.34, 1.06, 0); gr.rotation.z = ang;
          mesh(gr, [[0.08, 0.62, 0.08, side * 0.16, 0, 0, 0, 0, side * -0.35, CW2], [0.1, 0.14, 0.1, side * 0.27, 0.28, 0, 0, 0, side * -0.35, CW], [0.12, 0.12, 0.12, side * 0.27, -0.24, 0, 0, 0, 0, CWF]]);
          return gr;
        }
        parts.armL = wraithRod(-1, 0.4); parts.armR = wraithRod(1, -0.4); parts.rodB = wraithRod(-1, 0.92); parts.rodF = wraithRod(1, -0.92);
      } else if (type === "cow") {
        eyeMat.color.setHex(0x1e1414);
        var CO = 0x6b4a36, CO2 = 0xe8e0d0, COD = 0x3e2a1e, HORN = 0xd9d2bc;
        mesh(g, [[0.66, 0.56, 1.0, 0, 0.92, 0.04, 0, 0, 0, CO], [0.34, 0.57, 0.36, -0.12, 0.92, -0.2, 0, 0, 0, CO2], [0.3, 0.56, 0.3, 0.16, 0.92, 0.28, 0, 0, 0, CO2], [0.5, 0.12, 0.78, 0, 1.2, 0.06, 0, 0, 0, COD]]);
        parts.head = group(0, 1.04, -0.56);
        mesh(parts.head, [[0.46, 0.42, 0.4, 0, 0, -0.04, 0, 0, 0, CO], [0.34, 0.18, 0.14, 0, -0.1, -0.27, 0, 0, 0, CO2], [0.06, 0.14, 0.06, -0.17, 0.26, 0.04, 0, 0, 0.5, HORN], [0.06, 0.14, 0.06, 0.17, 0.26, 0.04, 0, 0, -0.5, HORN], [0.14, 0.1, 0.08, -0.26, 0.1, 0.02, 0, 0, 0.3, CO], [0.14, 0.1, 0.08, 0.26, 0.1, 0.02, 0, 0, -0.3, CO]]);
        mesh(parts.head, [[0.06, 0.06, 0.03, -0.13, 0.08, -0.245, 0, 0, 0, 0x1e1414], [0.06, 0.06, 0.03, 0.13, 0.08, -0.245, 0, 0, 0, 0x1e1414]], true);
        parts.legFL = quadLeg(-0.22, -0.34, CO, COD, 0.64, 0.64); parts.legFR = quadLeg(0.22, -0.34, CO, COD, 0.64, 0.64);
        parts.legBL = quadLeg(-0.22, 0.38, CO, COD, 0.64, 0.64); parts.legBR = quadLeg(0.22, 0.38, CO, COD, 0.64, 0.64);
      } else if (type === "sheep") {
        eyeMat.color.setHex(0x1a1414);
        var WOL = 0xf0ede2, WOL2 = 0xd9d4c4, SHF = 0x4a3b33, SHD = 0x2c221d;
        mesh(g, [[0.68, 0.62, 0.94, 0, 0.86, 0.04, 0, 0, 0, WOL], [0.5, 0.2, 0.7, 0, 1.2, 0.06, 0, 0, 0, WOL2], [0.56, 0.16, 0.8, 0, 0.6, 0.04, 0, 0, 0, WOL2]]);
        parts.head = group(0, 0.98, -0.54);
        mesh(parts.head, [[0.36, 0.36, 0.34, 0, 0, -0.06, 0, 0, 0, SHF], [0.42, 0.24, 0.34, 0, 0.2, 0.02, 0, 0, 0, WOL], [0.1, 0.12, 0.08, -0.22, 0.02, 0, 0, 0, 0.3, SHF], [0.1, 0.12, 0.08, 0.22, 0.02, 0, 0, 0, -0.3, SHF]]);
        mesh(parts.head, [[0.06, 0.07, 0.03, -0.11, 0.08, -0.24, 0, 0, 0, 0xf0ede2], [0.06, 0.07, 0.03, 0.11, 0.08, -0.24, 0, 0, 0, 0xf0ede2]], true);
        parts.legFL = quadLeg(-0.2, -0.3, SHF, SHD, 0.52, 0.52); parts.legFR = quadLeg(0.2, -0.3, SHF, SHD, 0.52, 0.52);
        parts.legBL = quadLeg(-0.2, 0.34, SHF, SHD, 0.52, 0.52); parts.legBR = quadLeg(0.2, 0.34, SHF, SHD, 0.52, 0.52);
      } else if (type === "chicken") {
        eyeMat.color.setHex(0x161010);
        var CHW = 0xf4f0e4, CHD = 0xc9c2b0, BEAK = 0xe8a03a, WATT = 0xd83a2e, CLEG = 0xd99a35;
        mesh(g, [[0.3, 0.3, 0.38, 0, 0.36, 0.04, 0, 0, 0, CHW], [0.2, 0.12, 0.26, 0, 0.5, 0.1, -0.1, 0, 0, CHD], [0.22, 0.22, 0.16, 0, 0.46, 0.2, 0.4, 0, 0, CHW]]);
        parts.head = group(0, 0.58, -0.14);
        mesh(parts.head, [[0.24, 0.24, 0.22, 0, 0.06, -0.04, 0, 0, 0, CHW], [0.09, 0.07, 0.12, 0, 0.03, -0.19, 0, 0, 0, BEAK], [0.07, 0.09, 0.05, 0, -0.07, -0.15, 0, 0, 0, WATT], [0.06, 0.08, 0.1, 0, 0.2, -0.02, 0, 0, 0, WATT]]);
        mesh(parts.head, [[0.04, 0.04, 0.03, -0.09, 0.1, -0.155, 0, 0, 0, 0x161010], [0.04, 0.04, 0.03, 0.09, 0.1, -0.155, 0, 0, 0, 0x161010]], true);
        parts.legL = group(-0.08, 0.22, 0); mesh(parts.legL, [[0.05, 0.2, 0.05, 0, -0.1, 0, 0, 0, 0, CLEG], [0.14, 0.04, 0.18, 0, -0.2, -0.03, 0, 0, 0, CLEG]]);
        parts.legR = group(0.08, 0.22, 0); mesh(parts.legR, [[0.05, 0.2, 0.05, 0, -0.1, 0, 0, 0, 0, CLEG], [0.14, 0.04, 0.18, 0, -0.2, -0.03, 0, 0, 0, CLEG]]);
        parts.armL = group(-0.16, 0.46, 0.04); mesh(parts.armL, [[0.06, 0.22, 0.3, 0, -0.06, 0.04, 0, 0, 0.2, CHD]]);
        parts.armR = group(0.16, 0.46, 0.04); mesh(parts.armR, [[0.06, 0.22, 0.3, 0, -0.06, 0.04, 0, 0, -0.2, CHD]]);
      } else {
        eyeMat.color.setHex(0x2a1a1a);
        var PG = 0xe89a94, PG2 = 0xd07e7a, PGD = 0xa85f5c, SNOUT = 0xf2b0aa;
        mesh(g, [[0.62, 0.5, 0.95, 0, 0.6, 0.05, 0, 0, 0, PG], [0.5, 0.14, 0.7, 0, 0.86, 0.1, 0, 0, 0, PG2]]);
        parts.head = group(0, 0.68, -0.52);
        mesh(parts.head, [[0.5, 0.44, 0.42, 0, 0.02, -0.06, 0, 0, 0, PG], [0.26, 0.2, 0.12, 0, -0.06, -0.3, 0, 0, 0, SNOUT], [0.06, 0.1, 0.08, -0.15, 0.26, -0.02, 0, 0, 0.2, PG2], [0.06, 0.1, 0.08, 0.15, 0.26, -0.02, 0, 0, -0.2, PG2]]);
        mesh(parts.head, [[0.06, 0.06, 0.03, -0.14, 0.1, -0.28, 0, 0, 0, 0x2a1a1a], [0.06, 0.06, 0.03, 0.14, 0.1, -0.28, 0, 0, 0, 0x2a1a1a]], true);
        parts.legFL = quadLeg(-0.2, -0.3, PG, PGD, 0.36, 0.36); parts.legFR = quadLeg(0.2, -0.3, PG, PGD, 0.36, 0.36);
        parts.legBL = quadLeg(-0.2, 0.36, PG, PGD, 0.36, 0.36); parts.legBR = quadLeg(0.2, 0.36, PG, PGD, 0.36, 0.36);
      }
    }
    var def = MOB_DEFS[type] || MOB_DEFS.gloam;
    var hpBase = def.hp + ((def.hostile && dimName === "overworld") ? Math.min(8, Math.max(0, day - 1) * 2) : 0);
    var m = { type: type, def: def, group: g, x: x, y: y, z: z, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, yaw: 0, onGround: false, hp: hpBase, maxHp: hpBase,
      age: Math.random() * 10, seed: Math.random() * 10, flashT: 0, stun: 0, attackCd: 0.6, hopT: rnd(0.35, 0.9), lunge: 0, parts: parts, mats: mats, flashMats: flashMats, disposeMats: mats,
      wanderT: rnd(0.5, 2.5), wx: 0, wz: 0, hurtFlee: 0, fuse: -1, tpCd: rnd(1.5, 4), shootCd: rnd(0.5, 2), leapCd: rnd(1, 2), dead: false, loveT: 0, breedCd: 0, baby: false, growT: 0 };
    g.position.set(x, y, z); scene.add(g); mobSeq++; return m;
  }
  function spawnMob(type, x, y, z) { var m = createMob(type, x, y, z); mobs.push(m); return m; }
  function disposeMob(m, quiet) {
    /* Geometries are shared per mob type (mobGeoCache), so only the group and its materials are freed. */
    if (m.group && m.group.parent) m.group.parent.remove(m.group);
    for (var i = 0; i < m.disposeMats.length; i++) { try { m.disposeMats[i].dispose(); } catch (e) {} }
  }
  /* Build every mob model and shader once behind the loader, so the first spawn in play cannot hitch. */
  function prewarm() {
    if (prewarmed || !renderer) return; prewarmed = true;
    try {
      var warm = [];
      for (var type in MOB_DEFS) warm.push(createMob(type, 0, -70, 0));
      /* tiny probe boxes make sure every chunk material has its shader ready (lava and torches may be absent at spawn) */
      var probeGeo = new T.BoxGeometry(0.001, 0.001, 0.001), probeGrp = new T.Group();
      var probeMats = [matOpaque, matTrans, matTorch, matWater, matLava];
      for (var pm = 0; pm < probeMats.length; pm++) { var pb = new T.Mesh(probeGeo, probeMats[pm]); pb.position.set(probeMats.length - pm, -90, 0); probeGrp.add(pb); }
      scene.add(probeGrp);
      renderer.compile(scene, camera);
      scene.remove(probeGrp); probeGeo.dispose();
      for (var i = 0; i < warm.length; i++) disposeMob(warm[i], true);
      var wasVis = viewRoot.visible; viewRoot.visible = true; renderer.compile(viewScene, viewCamera); viewRoot.visible = wasVis;
    } catch (e) {}
  }
  function clearMobs(quiet) {
    for (var i = mobs.length - 1; i >= 0; i--) { var m = mobs[i]; if (!quiet) burstPuff(m.x, m.y + 0.5, m.z, 0x9a8fb0, 5, 1); disposeMob(m); }
    mobs.length = 0;
  }
  function killMob(m, silent) {
    var i = mobs.indexOf(m); if (i < 0) return; mobs.splice(i, 1);
    var y0 = m.y + ((m.def && m.def.hitY) || 0.5);
    burstPuff(m.x, y0, m.z, (m.def && m.def.passive) ? 0xe8c8b8 : 0x9a62c4, 14, 1.8); burstPuff(m.x, y0, m.z, 0x2c1a42, 6, 1.2);
    floatText("K.O.", m.x, y0 + 0.8, m.z, "ko"); audio.sfx("mobdie"); player.shake = Math.max(player.shake, 0.4);
    if (!silent) {
      stats.kills++; addXp((m.def && m.def.xp) || 3);
      if (m.def && m.def.hostile) addAdv("hunter");
      if (m.def && m.def.passive) addAdv("farmer");
      if (worldMode !== "creative" && m.def) {
        var drops = m.def.drops || [];
        for (var d = 0; d < drops.length; d++) if (Math.random() < drops[d][2]) addItem(drops[d][0], drops[d][1] || 1, false);
      }
      if (m.def && m.def.boss) {
        flags.hydraDead = true; addAdv("hydra");
        showBanner("THE HYDRA FALLS", "The bog falls quiet. Take its scales", 3.8);
        saveTimer = Math.max(saveTimer, 4);
      }
    }
    disposeMob(m);
  }
  function mobCollides(m, x, y, z) {
    var hw = m.def.hw, hh = m.def.hh;
    var x0 = Math.floor(x - hw), x1 = Math.floor(x + hw), y0 = Math.floor(y), y1 = Math.floor(y + hh), z0 = Math.floor(z - hw), z1 = Math.floor(z + hw);
    for (var yy = y0; yy <= y1; yy++) for (var zz = z0; zz <= z1; zz++) for (var xx = x0; xx <= x1; xx++) if (WD.solidAt(world, xx, yy, zz)) return true;
    return false;
  }
  function torchNear(x, y, z, r) {
    for (var i = 0; i < torchList.length; i++) { var t = torchList[i]; var dx = t.x + 0.5 - x, dy = t.y + 0.5 - y, dz = t.z + 0.5 - z; if (dx * dx + dy * dy + dz * dz < r * r) return true; }
    return false;
  }
  function mobAtSkyLight(m) {
    if (!world) return true;
    var gy = WD.groundY(world, Math.floor(m.x), Math.floor(m.z));
    if (gy < 0) return true;
    return m.y >= gy - 0.4;
  }
  function angDiff(a, b) { var d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
  function explodeAt(x, y, z, power, cause) {
    audio.sfx("explode");
    burstPuff(x, y + 0.4, z, 0xffd24a, 18, 3.4); burstPuff(x, y + 0.4, z, 0x6a6a6a, 18, 3.0); burstPuff(x, y + 0.4, z, 0xff7a1c, 12, 2.6);
    var r = Math.ceil(power), dirty = {}, rebuild = [], chain = [];
    for (var dx = -r; dx <= r; dx++) for (var dy = -r; dy <= r; dy++) for (var dz = -r; dz <= r; dz++) {
      var d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > power || d < 0.001) continue;
      var bx = Math.floor(x) + dx, by = Math.floor(y) + dy, bz = Math.floor(z) + dz;
      if (!WD.inBounds(bx, by, bz)) continue;
      var cur = WD.get(world, bx, by, bz); var dd = DEFS[cur];
      if (!cur || cur === B.AIR || cur === B.BEDROCK || cur === B.VOIDSTONE || cur === B.PALE_ALTAR || cur === B.WATER || cur === B.LAVA) continue;
      if (dd && (dd.portal || dd.hard > 3.6 || cur === B.CHEST || cur === B.FURNACE || cur === B.WORKBENCH)) continue;
      if (cur === B.BLAST_KEG) chain.push([bx, by, bz]);
      WD.setEdit(world, bx, by, bz, B.AIR);
      var ck = Math.floor(bx / WD.CH) + "," + Math.floor(bz / WD.CH);
      if (!dirty[ck]) { dirty[ck] = 1; rebuild.push([Math.floor(bx / WD.CH), Math.floor(bz / WD.CH)]); }
    }
    for (var rb = 0; rb < rebuild.length; rb++) { var ch2 = chunks[rebuild[rb][1] * WD.NCX + rebuild[rb][0]]; if (ch2) rebuildChunk(ch2); }
    if (rebuild.length) torchList = scanTorches(world);
    var pd = Math.hypot(player.x - x, (player.y + 0.9) - (y + 0.5), player.z - z);
    if (pd < power + 1.5 && worldMode !== "creative") {
      var dmg = Math.max(2, Math.round((1 - pd / (power + 1.5)) * 14) + 2);
      player.iframe = 0; hurtPlayer(dmg, x, z, cause || "You blew up");
    }
    for (var i = mobs.length - 1; i >= 0; i--) {
      var m = mobs[i]; if (!m) continue; var md = Math.hypot(m.x - x, m.y - y, m.z - z);
      if (md < power + 0.8) {
        m.hp -= Math.round((1 - md / (power + 0.8)) * 18) + 4; m.flashT = 0.25;
        m.kx += (m.x - x) / (md + 0.2) * 6; m.kz += (m.z - z) / (md + 0.2) * 6;
        if (m.hp <= 0 && mobs.indexOf(m) >= 0) killMob(m, true);
      }
    }
    /* other kegs inside the blast catch the spark and go off a moment later */
    for (var ci9 = 0; ci9 < chain.length; ci9++) {
      var ck9 = chain[ci9];
      if (queueKeg(ck9[0], ck9[1], ck9[2], rnd(0.18, 0.42))) audio.sfx("fuse");
    }
    player.shake = Math.max(player.shake, 0.9);
  }
  /* ---------------------------------------------------------------- blast kegs, saplings and tree growing */
  function queueKeg(x, y, z, fuse) {
    for (var q = 0; q < kegs.length; q++) if (kegs[q].x === x && kegs[q].y === y && kegs[q].z === z) return false;
    kegs.push({ x: x, y: y, z: z, t: fuse, spark: 0 }); return true;
  }
  function igniteKeg(x, y, z, fuse) {
    if (WD.get(world, x, y, z) !== B.BLAST_KEG) return false;
    if (!queueKeg(x, y, z, fuse)) return true;
    audio.sfx("fuse"); swing = 1; feedText("Blast Keg lit! Get clear!", "warn"); floatText("Lit!", x + 0.5, y + 1.25, z + 0.5, "");
    return true;
  }
  function detonateKeg(k) {
    if (WD.get(world, k.x, k.y, k.z) === B.BLAST_KEG) { setWorldBlock(k.x, k.y, k.z, B.AIR); stats.mined++; }
    explodeAt(k.x + 0.5, k.y + 0.5, k.z + 0.5, 3.3, "You were caught in a Blast Keg blast");
    saveTimer = Math.max(saveTimer, 3.5);
  }
  function updateKegs(dt) {
    for (var i = kegs.length - 1; i >= 0; i--) {
      var k = kegs[i]; k.t -= dt; k.spark += dt;
      if (WD.get(world, k.x, k.y, k.z) !== B.BLAST_KEG) { kegs.splice(i, 1); continue; }
      if (Math.random() < dt * 16) {
        var fl = k.spark % 0.24 < 0.12;
        spawnParticle({ x: k.x + 0.5 + rnd(-0.22, 0.22), y: k.y + 1.02, z: k.z + 0.5 + rnd(-0.22, 0.22), vx: rnd(-0.3, 0.3), vy: rnd(0.8, 1.9), vz: rnd(-0.3, 0.3), size: rnd(0.05, 0.1), life: rnd(0.3, 0.6), color: fl ? 0xffe27a : 0xff8a1f, grav: -2, drag: 1.2 });
        if (Math.random() < 0.35) burstPuff(k.x + 0.5, k.y + 1.05, k.z + 0.5, 0x555555, 1, 0.4);
      }
      if (k.t <= 0) { kegs.splice(i, 1); detonateKeg(k); }
    }
  }
  function growTreeAt(x, y, z) {
    if (!WD.inBounds(x, y, z) || WD.get(world, x, y, z) !== B.SAPLING) return false;
    var h = 4 + (Math.random() < 0.5 ? 1 : 0);
    /* the trunk needs a clear column; leaves may be replaced, solid blocks block growth */
    for (var i = 0; i <= h + 1; i++) {
      if (y + i >= WD.WY) return false;
      var b = WD.get(world, x, y + i, z);
      if (i > 0 && !(b === B.AIR || b === B.LEAVES || (DEFS[b] && (DEFS[b].plant || DEFS[b].cross)))) return false;
    }
    for (var t = 0; t < h; t++) setWorldBlock(x, y + t, z, B.LOG);
    /* leaf crown: two wide layers, two narrow ones, with ragged corners */
    for (var ly = -2; ly <= 1; ly++) {
      var rad = ly <= -1 ? 2 : 1, ty = y + h + ly;
      for (var dx = -rad; dx <= rad; dx++) for (var dz = -rad; dz <= rad; dz++) {
        if (dx === 0 && dz === 0 && ly < 1) continue;
        if (rad === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2 && (ly === -2 || Math.random() < 0.45)) continue;
        if (!WD.inBounds(x + dx, ty, z + dz)) continue;
        var cb = WD.get(world, x + dx, ty, z + dz);
        if (cb === B.AIR || (DEFS[cb] && (DEFS[cb].plant || DEFS[cb].cross))) setWorldBlock(x + dx, ty, z + dz, B.LEAVES);
      }
    }
    burstPuff(x + 0.5, y + h * 0.6, z + 0.5, 0x7dbd5a, 16, 1.5); burstPuff(x + 0.5, y + h + 0.4, z + 0.5, 0x5fae46, 10, 1.2);
    audio.sfx("break_leaves"); saveTimer = Math.max(saveTimer, 3.5);
    return true;
  }
  function updateMobs(dt) {
    for (var i = mobs.length - 1; i >= 0; i--) {
      var m = mobs[i]; if (!m) continue; var def = m.def;
      m.age += dt; m.flashT -= dt; m.stun -= dt; m.attackCd -= dt; m.lunge = damp(m.lunge, 0, 7, dt); m.hopT -= dt; m.tpCd -= dt; m.shootCd -= dt; m.leapCd -= dt; m.hurtFlee = Math.max(0, m.hurtFlee - dt); m.wanderT -= dt; m.loveT = Math.max(0, m.loveT - dt); m.breedCd = Math.max(0, m.breedCd - dt);
      m.kx *= Math.exp(-5 * dt); m.kz *= Math.exp(-5 * dt);
      if (m.flashT <= 0 && m.wasFlash) { m.wasFlash = false; for (var fm = 0; fm < m.flashMats.length; fm++) m.flashMats[fm].emissive.setHex(0x000000); }
      if (m.flashT > 0 && !m.wasFlash) { m.wasFlash = true; for (var fn = 0; fn < m.flashMats.length; fn++) m.flashMats[fn].emissive.setHex(0x8a3218); }
      var dx = player.x - m.x, dz = player.z - m.z, dist = Math.hypot(dx, dz), dy = player.y - m.y;
      if (dist > 64 || Math.abs(dy) > 32) { mobs.splice(i, 1); disposeMob(m); continue; }
      if (m.growT > 0) { m.growT -= dt; if (m.growT <= 0) { m.baby = false; m.growT = 0; m.hp = m.maxHp = def.hp; burstPuff(m.x, m.y + def.hitY, m.z, 0xffd9e8, 10, 1.0); } }
      if (m.loveT > 0 && Math.random() < dt * 2.4) spawnParticle({ x: m.x + rnd(-0.3, 0.3), y: m.y + def.hitY + rnd(0.5, 0.9), z: m.z + rnd(-0.3, 0.3), vx: 0, vy: rnd(0.5, 1.1), vz: 0, size: rnd(0.07, 0.12), life: 0.6, color: 0xff86ad, grav: -0.6, drag: 1.4 });
      if (def.undead && dimName === "overworld" && !nightNow() && mode === "playing" && mobAtSkyLight(m)) {
        m.burnAcc = (m.burnAcc || 0) + dt;
        if (Math.random() < dt * 10) spawnParticle({ x: m.x + rnd(-0.3, 0.3), y: m.y + def.hitY + rnd(0, 0.6), z: m.z + rnd(-0.3, 0.3), vx: 0, vy: rnd(0.8, 1.6), vz: 0, size: rnd(0.05, 0.1), life: 0.4, color: 0xff9a3a, grav: -2, drag: 1 });
        if (m.burnAcc > 1.1) { m.burnAcc = 0; m.hp -= 2; m.flashT = 0.15; if (m.hp <= 0) { killMob(m, true); continue; } }
      }
      var ux = dist > 0.001 ? dx / dist : 0, uz = dist > 0.001 ? dz / dist : 0, moving = 0, speed = 0, wantYaw = null;
      var hostileActive = def.hostile && mode === "playing" && (dimName !== "overworld" || def.diurnal || nightNow() || m.hurtFlee > 0 || dist < 7);
      if (hostileActive) {
        if (def.explode) {
          if (m.fuse >= 0) {
            m.fuse -= dt; speed = 0; moving = 0;
            if (m.fuse <= 0) { m.dead = true; mobs.splice(i, 1); disposeMob(m); explodeAt(m.x, m.y + 0.6, m.z, 3.1, "A Boomer caught you"); continue; }
          } else {
            speed = def.spd * (m.stun > 0 ? 0.12 : 1) * (m.hurtFlee > 0 ? 0.5 : 1); moving = dist > 1.8 ? 1 : 0;
            if (dist < 2.3 && Math.abs(dy) < 2.2 && m.stun <= 0) { m.fuse = 1.5; speed = 0; moving = 0; audio.sfx("fuse"); }
          }
        } else if (def.ranged && dist < def.ranged + 3 && dist > 3.2) {
          speed = dist < 5 ? -def.spd * 0.5 : def.spd * 0.4; moving = 1;
          if (m.shootCd <= 0 && Math.abs(dy) < 9) {
            m.shootCd = def.fly ? 2.3 : 2.1;
            var sox = m.x, soy = m.y + def.hitY + 0.25, soz = m.z;
            var ddx = player.x - sox, ddy = (player.y + 1.1) - soy, ddz = player.z - soz, dl = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz) || 1;
            if (def.fly) { spawnProjectile("fireball", sox, soy, soz, ddx / dl * 9.5, ddy / dl * 9.5 + 1.2, ddz / dl * 9.5, 4); audio.sfx("fireball"); }
            else { spawnProjectile("arrow", sox, soy, soz, ddx / dl * 17, ddy / dl * 17 + 2.4, ddz / dl * 17, 3); audio.sfx("bow"); }
            m.lunge = 1;
          }
          wantYaw = Math.atan2(-dx, -dz);
        } else {
          speed = def.spd * (m.stun > 0 ? 0.14 : 1); moving = dist > 1.15 ? 1 : 0;
          if (dist < 1.3 && Math.abs(dy) < 2.0 && m.attackCd <= 0 && !def.fly) { m.attackCd = 1.3; m.lunge = 1; hurtPlayer(def.dmg, m.x, m.z, "You were slain by a " + def.name); if (mode !== "playing") return; }
          if (def.style === "hopper" && m.onGround && m.hopT <= 0 && dist < 30 && m.stun <= 0) { m.vy = 4.55; m.onGround = false; m.hopT = rnd(0.72, 1.12); }
          if (def.style === "spider" && m.onGround && m.leapCd <= 0 && dist < 6.5 && dist > 2.2 && m.stun <= 0) { m.vy = 5.0; m.vx += ux * 3.2; m.vz += uz * 3.2; m.leapCd = rnd(1.4, 2.4); }
        }
        if (def.teleport && m.tpCd <= 0 && (m.stun > 0 || Math.random() < 0.006)) {
          m.tpCd = rnd(2.5, 5);
          for (var tt = 0; tt < 8; tt++) {
            var ang = Math.random() * TAU, rr = rnd(4.5, 9), tx2 = player.x + Math.cos(ang) * rr, tz2 = player.z + Math.sin(ang) * rr;
            if (tx2 < 2 || tz2 < 2 || tx2 >= WD.WX - 2 || tz2 >= WD.WZ - 2) continue;
            var gy = WD.groundY(world, tx2, tz2);
            if (gy < 1 || Math.abs(gy - player.y) > 6) continue;
            if (WD.get(world, Math.floor(tx2), gy + 1, Math.floor(tz2)) !== B.AIR || WD.get(world, Math.floor(tx2), gy + 2, Math.floor(tz2)) !== B.AIR) continue;
            burstPuff(m.x, m.y + 1.2, m.z, 0xc46bff, 10, 1.4); audio.sfx("teleport");
            m.x = tx2 + 0.5; m.z = tz2 + 0.5; m.y = gy + 1.02; m.vy = 0; m.onGround = true;
            burstPuff(m.x, m.y + 1.2, m.z, 0xc46bff, 10, 1.4);
            break;
          }
        }
        if (wantYaw == null) wantYaw = Math.atan2(-dx, -dz);
      } else {
        if (m.hurtFlee > 0) { speed = def.spd * 2.9; moving = 1; wantYaw = Math.atan2(dx, dz); }
        else {
          if (m.wanderT <= 0) { m.wanderT = rnd(1.8, 5.2); m.movingW = Math.random() < 0.65; m.wanderYaw = Math.random() * TAU; }
          if (m.movingW && !def.fly) { speed = def.spd; moving = 1; wantYaw = m.wanderYaw; }
        }
      }
      var mvx = 0, mvz = 0;
      if (speed && moving) {
        if (wantYaw == null) { mvx = ux * speed; mvz = uz * speed; }
        else { mvx = -Math.sin(wantYaw) * speed; mvz = -Math.cos(wantYaw) * speed; }
      }
      mvx += m.kx; mvz += m.kz;
      var nx = m.x + mvx * dt;
      if (!mobCollides(m, nx, m.y, m.z)) m.x = nx; else if (m.onGround && hostileActive && speed > 0.2 && !def.fly) { m.vy = 4.9; m.onGround = false; }
      var nz = m.z + mvz * dt;
      if (!mobCollides(m, m.x, m.y, nz)) m.z = nz; else if (m.onGround && hostileActive && speed > 0.2 && !def.fly) { m.vy = 4.9; m.onGround = false; }
      if (def.fly) {
        var targetHover = player.y + 2.2 + Math.sin(m.age * 1.4 + m.seed) * 0.5;
        m.vy = damp(m.vy, clamp((targetHover - m.y) * 2.2, -2.4, 2.4), 4, dt);
        m.y += m.vy * dt; m.onGround = false;
      } else {
        m.vy -= 24 * dt; var ny = m.y + m.vy * dt;
        if (!mobCollides(m, m.x, ny, m.z)) { m.y = ny; m.onGround = false; }
        else { if (m.vy < 0) { m.onGround = true; var top = Math.floor(ny) + 1; if (top - m.y >= 0 && top - m.y < 0.6) m.y = top; } m.vy = 0; }
      }
      if (m.y < (dimName === "ember" ? 4 : -6)) { mobs.splice(i, 1); disposeMob(m); continue; }
      if (wantYaw != null) m.yaw += angDiff(m.yaw, wantYaw) * Math.min(1, dt * 8);
      var sw = Math.sin(m.age * 8) * (moving ? 1 : 0.18);
      var ms = (m.baby ? 0.55 : 1) * (def.scale || 1);
      if (def.style === "hopper") {
        var sy = m.onGround ? 0.94 + 0.06 * Math.sin(m.age * 7) : 1.13; var sxz = 1 / Math.sqrt(sy);
        m.group.scale.set(sxz * ms, sy * ms, sxz * ms); m.group.position.set(m.x, m.y + 0.01, m.z); m.group.rotation.set(0, m.yaw, 0);
        var gsw = m.onGround ? Math.sin(m.age * 9) * 0.55 * moving : 0.75;
        if (m.parts.legL) { m.parts.legL.rotation.x = gsw; m.parts.legR.rotation.x = -gsw; }
        if (m.parts.armL) { var aSw = Math.sin(m.age * 6.5) * 0.28; m.parts.armL.rotation.x = -0.28 + aSw - m.lunge * 1.5; m.parts.armR.rotation.x = -0.28 - aSw - m.lunge * 1.5; m.parts.armL.rotation.z = -0.14; m.parts.armR.rotation.z = 0.14; }
        if (m.parts.head) { m.parts.head.rotation.x = Math.sin(m.age * 3.1) * 0.06 - m.lunge * 0.25; m.parts.head.rotation.z = Math.sin(m.age * 1.7 + m.seed) * 0.08; m.parts.head.position.y = 0.86 + Math.sin(m.age * 6) * 0.015; }
      } else if (def.style === "humanoid") {
        var hbob = Math.abs(Math.sin(m.age * 7.5)) * 0.035 * moving;
        m.group.scale.set(ms, ms, ms); m.group.position.set(m.x, m.y + hbob, m.z); m.group.rotation.set(0, m.yaw, 0);
        if (m.parts.legL) { m.parts.legL.rotation.x = sw * 0.6; m.parts.legR.rotation.x = -sw * 0.6; }
        if (m.parts.armL) { m.parts.armL.rotation.x = -sw * 0.45 - m.lunge * 1.15; m.parts.armR.rotation.x = sw * 0.45 - m.lunge * 1.15; }
        if (m.parts.head) { m.parts.head.rotation.x = Math.sin(m.age * 2.3) * 0.05 + m.lunge * 0.2; m.parts.head.rotation.z = Math.sin(m.age * 1.3 + m.seed) * 0.06; }
        if (m.parts.neckL) { m.parts.neckL.rotation.x = Math.sin(m.age * 1.9 + 0.7) * 0.1 + m.lunge * 0.28; m.parts.neckL.rotation.z = Math.sin(m.age * 1.4) * 0.07; }
        if (m.parts.neckR) { m.parts.neckR.rotation.x = Math.sin(m.age * 2.15 + 2.1) * 0.1 + m.lunge * 0.28; m.parts.neckR.rotation.z = Math.sin(m.age * 1.55 + 1.1) * 0.07; }
      } else if (def.style === "creeper") {
        var swell = m.fuse >= 0 ? 1 + (1 - Math.max(0, m.fuse) / 1.5) * 0.38 : 1;
        m.group.scale.set(swell * ms, swell * ms, swell * ms); m.group.position.set(m.x, m.y, m.z); m.group.rotation.set(0, m.yaw, 0);
        if (m.parts.legFL) { m.parts.legFL.rotation.x = sw * 0.5; m.parts.legBR.rotation.x = -sw * 0.5; m.parts.legFR.rotation.x = -sw * 0.5; m.parts.legBL.rotation.x = sw * 0.5; }
        if (m.parts.head) { m.parts.head.rotation.x = Math.sin(m.age * 2.1) * 0.06; m.parts.head.rotation.y = Math.sin(m.age * 1.3 + m.seed) * 0.15 * (m.fuse >= 0 ? 0 : 1); }
      } else if (def.style === "spider") {
        m.group.scale.set(ms, ms, ms); m.group.position.set(m.x, m.y + Math.abs(Math.sin(m.age * 10)) * 0.03 * moving, m.z); m.group.rotation.set(0, m.yaw, 0);
        var spw = Math.sin(m.age * 11) * 0.2 * (moving ? 1 : 0.3);
        if (m.parts.legL) { m.parts.legL.rotation.z = spw; m.parts.legR.rotation.z = -spw; }
        if (m.parts.head) m.parts.head.rotation.x = m.lunge * 0.3;
      } else if (def.style === "floater") {
        m.group.scale.set(ms, ms, ms); m.group.position.set(m.x, m.y + Math.sin(m.age * 2.6 + m.seed) * 0.14, m.z); m.group.rotation.set(0, m.yaw, 0);
        var ra = m.age * 2.2;
        if (m.parts.armL) { m.parts.armL.rotation.y = ra; m.parts.armR.rotation.y = -ra; m.parts.rodB.rotation.y = -ra * 0.8; m.parts.rodF.rotation.y = ra * 0.8; }
        if (m.parts.head) { m.parts.head.rotation.y = Math.sin(m.age * 1.4) * 0.3; m.parts.head.rotation.x = m.lunge * 0.2; }
      } else if (def.style === "quad") {
        m.group.scale.set(ms, ms, ms); m.group.position.set(m.x, m.y, m.z); m.group.rotation.set(0, m.yaw, 0);
        if (m.parts.legFL) { m.parts.legFL.rotation.x = sw * 0.55; m.parts.legBR.rotation.x = sw * 0.55; m.parts.legFR.rotation.x = -sw * 0.55; m.parts.legBL.rotation.x = -sw * 0.55; }
        if (m.parts.head) { m.parts.head.rotation.x = Math.sin(m.age * 1.6 + m.seed) * 0.08 + (m.hurtFlee > 0 ? -0.18 : 0); m.parts.head.rotation.y = Math.sin(m.age * 0.9 + m.seed) * 0.16; }
      } else if (def.style === "biped") {
        m.group.scale.set(ms, ms, ms); m.group.position.set(m.x, m.y + Math.abs(Math.sin(m.age * 9)) * 0.02 * moving, m.z); m.group.rotation.set(0, m.yaw, 0);
        if (m.parts.legL) { m.parts.legL.rotation.x = sw * 0.5; m.parts.legR.rotation.x = -sw * 0.5; }
        if (m.parts.armL) { var wf = 0.2 + Math.abs(Math.sin(m.age * 12)) * 0.5 * (moving ? 1 : 0.3); m.parts.armL.rotation.z = wf; m.parts.armR.rotation.z = -wf; }
        if (m.parts.head) { m.parts.head.position.y = 0.58 + Math.sin(m.age * 8) * 0.012 * moving; m.parts.head.rotation.x = Math.sin(m.age * 5 + m.seed) * 0.1; }
      }
    }
  }
  var grassT = 0;
  function updateGrassSpread(dt) {
    grassT += dt; if (grassT < 2.4) return; grassT = 0;
    /* biome discoveries and the Mire Hydra boss */
    if (dimName === "overworld" && mode === "playing") {
      var pbi = biomeAt(player.x, player.z);
      if (pbi === 5) { addAdv("mire"); if (!flags.hydraDead && !bossHydra() && (flags.bronze || flags.steel || flags.iron || day >= 3)) spawnHydra(); }
      else if (pbi === 6) addAdv("mesa");
      else if (pbi === 7) addAdv("savanna");
      else if (pbi === 3) addAdv("snow");
    }
    for (var ci = cropCoords.length - 1; ci >= 0; ci--) {
      var cc = cropCoords[ci], cb = WD.get(world, cc[0], cc[1], cc[2]);
      var ripe = cb === B.CROP ? B.CROP_RIPE : cb === B.CORN_CROP ? B.CORN_RIPE : cb === B.TOMATO_CROP ? B.TOMATO_RIPE : cb === B.PUMPKIN_CROP ? B.PUMPKIN_RIPE : 0;
      if (!ripe) { cropCoords.splice(ci, 1); continue; }
      if (Math.abs(cc[0] + 0.5 - player.x) > 44 || Math.abs(cc[2] + 0.5 - player.z) > 44) continue;
      if (Math.random() < 0.5) { setWorldBlock(cc[0], cc[1], cc[2], ripe); cropCoords.splice(ci, 1); cropCoords.push([cc[0], cc[1], cc[2]]); burstPuff(cc[0] + 0.5, cc[1] + 0.6, cc[2] + 0.5, 0xe0c05a, 3, 0.5); }
    }
    var px = Math.floor(player.x), py = Math.floor(player.y), pz = Math.floor(player.z), changed = 0;
    for (var tries = 0; tries < 26 && changed < 2; tries++) {
      var x = px + Math.floor(rnd(-8, 9)), z = pz + Math.floor(rnd(-8, 9)), y = py + Math.floor(rnd(-2, 4));
      if (y < 2 || y >= WD.WY - 2) continue;
      var cur = WD.get(world, x, y, z);
      if (cur === B.DIRT && WD.get(world, x, y + 1, z) === B.AIR) {
        var near = false;
        for (var k = 0; k < 4; k++) { var dx = k === 0 ? 1 : k === 1 ? -1 : 0, dz = k === 2 ? 1 : k === 3 ? -1 : 0; if (WD.get(world, x + dx, y, z + dz) === B.GRASS) { near = true; break; } }
        if (near) { setWorldBlock(x, y, z, B.GRASS); changed++; }
      }
    }
    /* planted saplings grow into full oak trees after a short wait */
    for (var si = saplings.length - 1; si >= 0; si--) {
      var sp = saplings[si];
      if (WD.get(world, sp.x, sp.y, sp.z) !== B.SAPLING) { saplings.splice(si, 1); continue; }
      if (Math.abs(sp.x + 0.5 - player.x) > 44 || Math.abs(sp.z + 0.5 - player.z) > 44) continue;
      sp.age++;
      if (sp.age >= sp.need) { if (growTreeAt(sp.x, sp.y, sp.z)) saplings.splice(si, 1); else sp.age = sp.need - 3; }
    }
  }
  function spawnHostileTypeFor(dim) {
    if (dim === "ember") return Math.random() < 0.55 ? "cinderkin" : "cinderwraith";
    if (dim === "void") return "voidstalker";
    var r = Math.random();
    return r < 0.28 ? "husk" : r < 0.5 ? "gloam" : r < 0.66 ? "rattler" : r < 0.82 ? "boomer" : r < 0.94 ? "skitter" : "voidstalker";
  }
  function biomeAt(x, z) {
    if (!world || !world.biome) return 1;
    var bx = Math.floor(x), bz = Math.floor(z);
    if (bx < 0 || bz < 0 || bx >= WD.WX || bz >= WD.WZ) return 0;
    return world.biome[bx + bz * WD.WX];
  }
  function surfaceSpawnOk(tx, tz, dim) {
    if (tx < 2 || tz < 2 || tx >= WD.WX - 2 || tz >= WD.WZ - 2) return null;
    var gy = WD.groundY(world, tx, tz); if (gy < 1) return null;
    var top = WD.get(world, Math.floor(tx), gy, Math.floor(tz));
    var dtop = DEFS[top]; if (!dtop || !dtop.solid || top === B.LEAVES || top === B.LOG || top === B.EMBER_PORTAL || top === B.VOID_PORTAL) return null;
    if (WD.get(world, Math.floor(tx), gy + 1, Math.floor(tz)) !== B.AIR || WD.get(world, Math.floor(tx), gy + 2, Math.floor(tz)) !== B.AIR) return null;
    if (dim === "ember" && gy < 16) return null;
    return gy;
  }
  function seedPassives() {
    if (dimName !== "overworld" || mobs.length > 0) return;
    var made = 0;
    for (var n = 0; n < 40 && made < 5; n++) {
      var ang = Math.random() * TAU, r = rnd(7, 19), tx = Math.round(world.spawn.x + Math.cos(ang) * r), tz = Math.round(world.spawn.z + Math.sin(ang) * r);
      if (tx < 3 || tz < 3 || tx >= WD.WX - 3 || tz >= WD.WZ - 3) continue;
      var gy = WD.groundY(world, tx, tz); if (gy < WD.SY + 1) continue;
      var topB = WD.get(world, tx, gy, tz);
      if (topB !== B.GRASS && topB !== B.SNOW && topB !== B.SAND) continue;
      if (WD.get(world, tx, gy + 1, tz) !== B.AIR || WD.get(world, tx, gy + 2, tz) !== B.AIR) continue;
      var occupied = false;
      for (var k = 0; k < mobs.length; k++) if (Math.hypot(mobs[k].x - tx, mobs[k].z - tz) < 2) { occupied = true; break; }
      if (occupied) continue;
      var pt = PASSIVE_TYPES[made % PASSIVE_TYPES.length];
      var m = spawnMob(pt, tx + 0.5, gy + 1.02, tz + 0.5); m.yaw = Math.random() * TAU; m.onGround = true; made++;
    }
  }
  function updateMobSpawning(dt) {
    if (mode !== "playing") return;
    spawnTimer -= dt; if (spawnTimer > 0) return;
    spawnTimer = rnd(1.5, 2.6);
    var hostiles = 0, passives = 0;
    for (var i = 0; i < mobs.length; i++) { if (mobs[i].def.passive) passives++; else hostiles++; }
    var dim = dimName;
    if (dim === "overworld") {
      if (nightNow()) {
        if (hostiles < Math.min(8, 4 + day)) {
          for (var t = 0; t < 10; t++) {
            var ang = Math.random() * TAU, dist = rnd(12, 24), tx = player.x + Math.cos(ang) * dist, tz = player.z + Math.sin(ang) * dist;
            var gy = surfaceSpawnOk(tx, tz, dim); if (gy == null || gy < WD.SY) continue;
            if (Math.hypot(tx - world.spawn.x, tz - world.spawn.z) < 2.5) continue;
            if (torchNear(tx + 0.5, gy + 1, tz + 0.5, 6)) continue;
            var type = spawnHostileTypeFor("overworld");
            if (type === "voidstalker" && Math.random() > Math.min(0.55, 0.12 + day * 0.05)) type = "husk";
            var hb = biomeAt(tx, tz), hr = Math.random();
            if (hb === 5 && hr < 0.72) type = "mireling";
            else if (hb === 6 && hr < 0.45) type = hr < 0.24 ? "dunelisk" : "vultair";
            else if (hb === 7 && hr < 0.45) type = hr < 0.28 ? "goldmane" : "vultair";
            else if (hb === 3 && hr < 0.55) type = "frostfang";
            var m = spawnMob(type, tx + 0.5, gy + 1.02, tz + 0.5); m.yaw = Math.atan2(-(player.x - m.x), -(player.z - m.z)); m.onGround = true;
            audio.sfx(type === "rattler" ? "bow" : type === "boomer" ? "fuse" : type === "voidstalker" ? "teleport" : type === "husk" ? "husk" : "gloam");
            break;
          }
        }
      } else {
        var pbiNow = biomeAt(player.x, player.z);
        if ((pbiNow === 6 || pbiNow === 7) && hostiles < 3 && Math.random() < 0.45) {
          for (var t3d = 0; t3d < 8; t3d++) {
            var angD = Math.random() * TAU, distD = rnd(12, 24), txD = player.x + Math.cos(angD) * distD, tzD = player.z + Math.sin(angD) * distD;
            var gyD = surfaceSpawnOk(txD, tzD, dim); if (gyD == null || gyD <= WD.SY) continue;
            var btD = biomeAt(txD, tzD);
            if (btD !== 6 && btD !== 7) continue;
            var dt2 = btD === 6 ? (Math.random() < 0.5 ? "dunelisk" : "vultair") : (Math.random() < 0.65 ? "goldmane" : "vultair");
            var dm = spawnMob(dt2, txD + 0.5, gyD + 1.02, tzD + 0.5); dm.yaw = Math.atan2(-(player.x - dm.x), -(player.z - dm.z)); dm.onGround = dt2 !== "vultair"; break;
          }
        }
        if (passives < 6) {
          for (var t2 = 0; t2 < 8; t2++) {
            var ang2 = Math.random() * TAU, dist2 = rnd(10, 22), tx2 = player.x + Math.cos(ang2) * dist2, tz2 = player.z + Math.sin(ang2) * dist2;
            var gy2 = surfaceSpawnOk(tx2, tz2, dim); if (gy2 == null || gy2 <= WD.SY) continue;
            var topP2 = WD.get(world, Math.floor(tx2), gy2, Math.floor(tz2));
            if (topP2 !== B.GRASS && topP2 !== B.SWAMP_GRASS && topP2 !== B.SAVANNA_GRASS && topP2 !== B.SNOW) continue;
            var pb2 = biomeAt(tx2, tz2);
            var pt2 = pb2 === 5 ? "bogtoad" : pb2 === 6 ? "mesa_ram" : pb2 === 7 ? "gazelle" : PASSIVE_TYPES[Math.floor(Math.random() * PASSIVE_TYPES.length)];
            var pm = spawnMob(pt2, tx2 + 0.5, gy2 + 1.02, tz2 + 0.5); pm.yaw = Math.random() * TAU; pm.onGround = true;
            audio.sfx(pt2 === "pig" ? "pig" : pt2 === "cow" ? "cow" : pt2 === "sheep" ? "sheep" : pt2 === "chicken" ? "chicken" : "select");
            break;
          }
        }
        if (hostiles < 2 && Math.random() < 0.45) {
          for (var t3 = 0; t3 < 8; t3++) {
            var cx3 = Math.floor(player.x) + Math.floor(rnd(-14, 15)), cz3 = Math.floor(player.z) + Math.floor(rnd(-14, 15)), cy3 = Math.floor(player.y) + Math.floor(rnd(-8, 4));
            if (cx3 < 2 || cz3 < 2 || cx3 >= WD.WX - 2 || cz3 >= WD.WZ - 2 || cy3 < 4 || cy3 >= WD.WY - 3) continue;
            var cur3 = WD.get(world, cx3, cy3, cz3);
            if (!WD.solidBlock(cur3) || cur3 === B.LEAVES) continue;
            if (WD.solidAt(world, cx3, cy3 + 1, cz3) || WD.solidAt(world, cx3, cy3 + 2, cz3)) continue;
            if (torchNear(cx3 + 0.5, cy3 + 1, cz3 + 0.5, 7)) continue;
            var ct = Math.random() < 0.5 ? "gloam" : Math.random() < 0.6 ? "skitter" : "husk";
            var cm = spawnMob(ct, cx3 + 0.5, cy3 + 1.02, cz3 + 0.5); cm.onGround = true; audio.sfx("gloam"); break;
          }
        }
      }
    } else if (dim === "ember") {
      if (hostiles < 8) {
        for (var t4 = 0; t4 < 10; t4++) {
          var ang4 = Math.random() * TAU, dist4 = rnd(10, 22), tx4 = player.x + Math.cos(ang4) * dist4, tz4 = player.z + Math.sin(ang4) * dist4;
          var gy4 = surfaceSpawnOk(tx4, tz4, "ember"); if (gy4 == null) continue;
          if (torchNear(tx4 + 0.5, gy4 + 1, tz4 + 0.5, 5)) continue;
          var et = spawnHostileTypeFor("ember");
          var em = spawnMob(et, tx4 + 0.5, gy4 + (et === "cinderwraith" ? 2.2 : 1.04), tz4 + 0.5); em.onGround = et !== "cinderwraith";
          audio.sfx(et === "cinderwraith" ? "fireball" : "husk"); break;
        }
      }
    } else if (dim === "void") {
      if (hostiles < 7) {
        for (var t5 = 0; t5 < 10; t5++) {
          var ang5 = Math.random() * TAU, dist5 = rnd(9, 20), tx5 = player.x + Math.cos(ang5) * dist5, tz5 = player.z + Math.sin(ang5) * dist5;
          var gy5 = surfaceSpawnOk(tx5, tz5, "void"); if (gy5 == null) continue;
          var topB = WD.get(world, Math.floor(tx5), gy5, Math.floor(tz5));
          if (topB !== B.PALE_STONE && topB !== B.PALE_BRICKS) continue;
          var vm = spawnMob("voidstalker", tx5 + 0.5, gy5 + 1.02, tz5 + 0.5); vm.onGround = true; audio.sfx("teleport"); break;
        }
      }
    }
  }

  /* ---------------- projectiles (arrows and fireballs) ---------------- */
  function spawnProjectile(kind, x, y, z, vx, vy, vz, dmg) {
    if (projectiles.length > 30) return;
    var col = kind === "fireball" ? 0xff9a2e : kind === "voidbolt" ? 0xc46bff : 0xd9c9a0;
    var geo = kind === "arrow" ? new T.BoxGeometry(0.06, 0.06, 0.62) : new T.IcosahedronGeometry(kind === "fireball" ? 0.2 : 0.16, 0);
    var mat = new T.MeshBasicMaterial({ color: col });
    var pm = new T.Mesh(geo, mat); pm.position.set(x, y, z); scene.add(pm);
    projectiles.push({ kind: kind, mesh: pm, x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, dmg: dmg, life: 4.2, age: 0 });
  }
  function removeProjectile(i) {
    var p = projectiles[i]; if (!p) return;
    if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
    if (p.mesh.geometry) p.mesh.geometry.dispose(); if (p.mesh.material) p.mesh.material.dispose();
    projectiles.splice(i, 1);
  }
  function clearProjectiles() { for (var i = projectiles.length - 1; i >= 0; i--) removeProjectile(i); }
  function updateProjectiles(dt) {
    for (var i = projectiles.length - 1; i >= 0; i--) {
      var p = projectiles[i]; p.life -= dt; p.age += dt;
      if (p.life <= 0) { removeProjectile(i); continue; }
      if (p.kind === "arrow") p.vy -= 5.5 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      if (p.kind === "arrow") { p.mesh.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz); }
      else { p.mesh.rotation.x += dt * 6; p.mesh.rotation.y += dt * 5; if (Math.random() < dt * 16) spawnParticle({ x: p.x, y: p.y, z: p.z, vx: rnd(-0.3, 0.3), vy: rnd(0.1, 0.6), vz: rnd(-0.3, 0.3), size: 0.07, life: 0.3, color: 0xff9a2e, grav: -1, drag: 1 }); }
      if (WD.solidAt(world, Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) { burstPuff(p.x, p.y, p.z, p.kind === "arrow" ? 0xd9c9a0 : 0xff9a2e, 5, 1); removeProjectile(i); continue; }
      if (Math.abs(p.x - player.x) < 0.62 && Math.abs(p.z - player.z) < 0.62 && p.y > player.y - 0.2 && p.y < player.y + P_HEIGHT + 0.2) {
        if (worldMode !== "creative") { player.iframe = 0; hurtPlayer(p.dmg, p.x - p.vx * 0.1, p.z - p.vz * 0.1, p.kind === "arrow" ? "You were shot" : "A fireball burned you"); }
        burstPuff(p.x, p.y, p.z, p.kind === "arrow" ? 0xd9c9a0 : 0xff9a2e, 5, 1);
        removeProjectile(i); if (mode !== "playing") return;
      }
    }
  }

  /* ---------------------------------------------------------------- health, hunger, armour, death */
  function nightNow() { return dayTime >= 0.5; }
  function armorPoints() {
    var total = 0;
    for (var i = 0; i < ARMOR_ORDER.length; i++) { var slot = ARMOR_ORDER[i], id = armor[slot]; if (id && ITEMS[id] && ITEMS[id].armor) total += ITEMS[id].armor.points + ((enchants[id] && enchants[id].prot) || 0); }
    return Math.min(22, total);
  }
  function armorEnchantSum(key) { var total = 0; for (var i = 0; i < ARMOR_ORDER.length; i++) { var id = armor[ARMOR_ORDER[i]]; if (id && enchants[id] && enchants[id][key]) total += enchants[id][key]; } return total; }
  function updateHearts(popIdx) {
    if (!D.hearts) return;
    var val = player.hp / 2;
    for (var i = 0; i < 10; i++) {
      var el = D.hearts.children[i]; if (!el) continue;
      el.className = "heart " + (val >= i + 1 ? "full" : val >= i + 0.5 ? "half" : "empty");
    }
    if (popIdx != null) { var p = D.hearts.children[clamp(Math.floor(popIdx / 2), 0, 9)]; if (p) { p.classList.add("pop"); setTimeout(function () { p.classList.remove("pop"); }, 180); } }
  }
  function ensureVitalChildren(el, n, cls) {
    if (!el) return;
    while (el.children.length < n) { var s = document.createElement("span"); s.className = cls; el.appendChild(s); }
    while (el.children.length > n) el.removeChild(el.lastChild);
  }
  function updateVitals() {
    if (mode !== "playing" && mode !== "paused" && mode !== "inventory" && mode !== "dead") return;
    updateHearts();
    if (D.hunger) {
      var hv = clamp(player.hunger / 2, 0, 10);
      ensureVitalChildren(D.hunger, 10, "food");
      for (var i = 0; i < 10; i++) { var el = D.hunger.children[i]; el.className = "food " + (hv >= i + 1 ? "full" : hv >= i + 0.5 ? "half" : ""); }
      D.hunger.style.display = worldMode === "creative" ? "none" : "";
    }
    if (D.armor) {
      var ap = worldMode === "creative" ? 0 : Math.round(armorPoints() / 2);
      ensureVitalChildren(D.armor, ap > 0 ? 10 : 0, "shield");
      for (var j = 0; j < D.armor.children.length; j++) D.armor.children[j].className = "shield " + (ap >= j + 1 ? "full" : ap >= j + 0.5 ? "half" : "");
    }
    if (D.breath) {
      var showB = mode === "playing" && player.eyeInWater && worldMode === "survival";
      var bn = showB ? Math.ceil(clamp(player.breath / MAX_BREATH, 0, 1) * 10) : 0;
      ensureVitalChildren(D.breath, bn, "bubble");
    }
    if (D.xpFill) {
      var need = xpNeed(player.level);
      D.xpFill.style.width = clamp(player.xp / need * 100, 0, 100).toFixed(1) + "%";
      D.xpLevel.textContent = String(player.level);
    }
    if (D.modeChip) { D.modeChip.textContent = worldMode === "creative" ? "CREATIVE" : "SURVIVAL"; D.modeChip.classList.toggle("creative", worldMode === "creative"); }
    updateEffectChips();
  }
  var FX_CHIPS = [["strength", "potion_strength", "Strength"], ["swift", "potion_swiftness", "Swiftness"], ["fireres", "potion_fireres", "Fire resist"], ["breath", "potion_breath", "Water breathing"], ["regen", "potion_regen", "Regeneration"], ["haste", "potion_haste", "Haste"], ["nightsight", "potion_nightsight", "Night sight"]];
  function updateEffectChips() {
    if (!D.effects) return;
    var html = "", fx = player.fx || {};
    for (var i = 0; i < FX_CHIPS.length; i++) {
      var c = FX_CHIPS[i]; if (fx[c[0]] > 0) html += '<span class="fxChip"><img alt="" src="' + ((icons && icons[c[1]]) || "") + '">' + c[2] + " " + Math.ceil(fx[c[0]]) + "s</span>";
    }
    if (D.effects.getAttribute("data-h") !== html) { D.effects.innerHTML = html; D.effects.setAttribute("data-h", html); }
  }
  function xpNeed(level) { return 8 + level * 5; }
  function addXp(n) {
    if (!(n > 0)) return;
    player.xp += n;
    var leveled = false;
    while (player.xp >= xpNeed(player.level)) { player.xp -= xpNeed(player.level); player.level++; leveled = true; }
    if (leveled) { audio.sfx("levelup"); feedText("Level " + player.level + "!", "warn"); }
    updateVitals();
  }
  function heal(n) { var before = player.hp; player.hp = Math.min(MAX_HP, player.hp + n); updateHearts(Math.floor((before + n) / 2) - 1); }
  function hurtArmor() {
    if (worldMode === "creative") return;
    for (var i = 0; i < ARMOR_ORDER.length; i++) {
      var slot = ARMOR_ORDER[i], id = armor[slot]; if (!id) continue;
      armorDur[slot] = (armorDur[slot] == null ? (ITEMS[id].dur || 60) : armorDur[slot]) - 1;
      if (armorDur[slot] <= 0) { armor[slot] = null; armorDur[slot] = 0; feedText((ITEMS[id] ? ITEMS[id].name : "Armour") + " broke", "warn"); audio.sfx("break_wood"); if (mode === "inventory") refreshInventory(); updateVitals(); }
    }
  }
  function hurtPlayer(dmg, fx, fz, cause) {
    if (mode !== "playing" || player.iframe > 0 || worldMode === "creative") return;
    var ap = armorPoints();
    var final = dmg > 0 ? Math.max(1, Math.round(dmg * (1 - ap * 0.04))) : 0;
    if (ap > 0 && dmg >= 2) hurtArmor();
    if (final <= 0) return;
    player.hp = Math.max(0, player.hp - final); player.iframe = 0.65; player.hurtT = 0; player.flash = 1; player.shake = 1;
    var dx = player.x - fx, dz = player.z - fz, dl = Math.hypot(dx, dz) || 1;
    player.vx += dx / dl * 6.2; player.vz += dz / dl * 6.2; player.vy = Math.max(player.vy, 3.3); player.onGround = false;
    floatText("-" + final, player.x, player.y + 1.95, player.z, "hurt"); burstPuff(player.x, player.y + 1.2, player.z, 0xe25a4a, 6, 1.1); audio.sfx("hurt"); updateHearts(Math.floor(player.hp / 2)); updateVitals();
    if (player.hp <= 0) { deathCause = cause || "You died"; die(); }
  }
  function die() {
    if (mode !== "playing") return;
    mode = "dead"; lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; touch.jump = false; player.vx = player.vy = player.vz = 0; stopFishing(false);
    releaseLock(); hideBanner(); updateTargetVisuals();
    D.deadDays.textContent = "Day " + day; D.deadMined.textContent = String(stats.mined); D.deadKills.textContent = String(stats.kills);
    if (D.deadKicker) D.deadKicker.textContent = "YOU DIED";
    if (D.deadTag) D.deadTag.textContent = deathCause + ". Your pack is intact. Respawn at your " + (player.spawn ? "bed" : "trailhead") + ".";
    D.deadScreen.classList.remove("hidden"); D.hud.classList.add("hidden"); D.touchUI.classList.add("hidden"); floatLayer.style.display = "none";
    if (D.bossBar) D.bossBar.classList.add("hidden");
    if (D.hunger) D.hunger.style.display = "";
    audio.sfx("death");
  }
  function respawnAtPoint() {
    var sp = player.spawn && dimName === "overworld" ? player.spawn : null;
    if (sp) {
      var gy = WD.groundY(world, Math.floor(sp.x), Math.floor(sp.z));
      if (gy >= 0) { player.x = sp.x; player.z = sp.z; player.y = Math.max(sp.y, gy + 1.02); return; }
    }
    player.x = world.spawn.x; player.y = world.spawn.y; player.z = world.spawn.z;
  }
  function respawn() {
    if (mode !== "dead") return;
    D.deadScreen.classList.add("hidden");
    player.hp = MAX_HP; player.hunger = MAX_HUNGER; player.breath = MAX_BREATH; player.burnT = 0; player.flying = false; player.vx = player.vy = player.vz = 0; player.yaw = -0.32; player.pitch = -0.05;
    player.iframe = 1.2; player.hurtT = 0; player.flash = 0; player.shake = 0; player.bobT = 0; player.moving = 0; player.fallStart = null;
    clearMobs(true); clearParticles(); clearFloatTexts(); clearProjectiles();
    if (dimName !== "overworld") {
      ensureDim("overworld"); removeDragon(); mountWorld(dims.overworld);
      respawnAtPoint(); day++; dayTime = 0.2; lastNightFlag = false;
      mode = "playing"; D.hud.classList.remove("hidden"); floatLayer.style.display = ""; updateHearts(); refreshViewItem(true); updateGuide(); updateClockUI(true); updateVitals();
      if (IS_TOUCH) D.touchUI.classList.remove("hidden");
      showBanner("YOU WAKE UP", "Back in the overworld", 3.2); audio.sfx("respawn"); saveGame(); return;
    }
    respawnAtPoint();
    day++; dayTime = 0.06; lastNightFlag = false;
    mode = "playing"; D.hud.classList.remove("hidden"); floatLayer.style.display = ""; updateHearts(); refreshViewItem(true); updateGuide(); updateClockUI(true); updateVitals();
    if (IS_TOUCH) D.touchUI.classList.remove("hidden");
    if (D.bossBar) D.bossBar.classList.toggle("hidden", !(dragon && dimName === "void"));
    showBanner("A NEW DAWN", "Day " + day + " begins"); audio.sfx("respawn"); saveGame();
  }

  /* ---------------------------------------------------------------- advancements */
  var ADV_LIST = [
    { id: "wood", icon: "log", name: "Timber!", desc: "Chop your first oak log." },
    { id: "bench", icon: "workbench", name: "Crafting Time", desc: "Craft a workbench." },
    { id: "pick", icon: "pick_wood", name: "Get a Pickaxe", desc: "Craft a wooden pickaxe." },
    { id: "stone", icon: "cobblestone", name: "Stone Age", desc: "Mine cobblestone." },
    { id: "torch", icon: "torch", name: "Light It Up", desc: "Place a torch." },
    { id: "night", icon: "bed", name: "Survivor", desc: "Live through your first night." },
    { id: "iron", icon: "iron", name: "Iron Heart", desc: "Smelt an iron ingot." },
    { id: "diamond", icon: "diamond", name: "Deep Shine", desc: "Mine a diamond." },
    { id: "armor", icon: "iron_chest", name: "Full Plate", desc: "Wear a piece of armour." },
    { id: "hunter", icon: "sword_stone", name: "Monster Hunter", desc: "Defeat a hostile creature." },
    { id: "farmer", icon: "bread", name: "Farm to Table", desc: "Harvest an animal or bake bread." },
    { id: "bed", icon: "bed", name: "Sweet Dreams", desc: "Sleep through the night in a bed." },
    { id: "chest", icon: "chest", name: "Loot Collector", desc: "Open a chest." },
    { id: "spark", icon: "sparkstone", name: "Fire Starter", desc: "Craft a Sparkstone." },
    { id: "ember", icon: "ember_quartz", name: "Into the Emberdepths", desc: "Enter the Emberdepths through a portal." },
    { id: "embercore", icon: "ember_core", name: "Cinder Core", desc: "Take an Ember Core from a Cinderwraith." },
    { id: "eye", icon: "void_eye", name: "Eye Spy", desc: "Open the Pale Shrine with a Void Eye." },
    { id: "void", icon: "voidstone", name: "Void Walker", desc: "Enter the Pale Void." },
    { id: "crystal", icon: "crystal_shard", name: "Crystal Breaker", desc: "Shatter a Void Crystal." },
    { id: "dragon", icon: "gem_block", name: "Dawnbreaker", desc: "Defeat the Pale Wyrm." },
    { id: "trader", icon: "emerald", name: "Fair Deal", desc: "Trade with a villager." },
    { id: "enchanter", icon: "arcanite", name: "Arcane Edge", desc: "Enchant a tool or armour piece." },
    { id: "brewer", icon: "potion_healing", name: "Apothecary", desc: "Brew a potion at a brewing stand." },
    { id: "angler", icon: "raw_fish", name: "Gone Fishing", desc: "Catch a fish." },
    { id: "engineer", icon: "lamp", name: "Power Up", desc: "Light a lamp with a lever or pressure plate." },
    /* expansion advancements */
    { id: "mire", icon: "mire_grass", name: "Mirewood", desc: "Step into the Mirewood swamp." },
    { id: "mesa", icon: "red_sand", name: "Amber Mesa", desc: "Walk among the red rocks of the Amber Mesa." },
    { id: "savanna", icon: "acacia_log", name: "Golden Savanna", desc: "Visit the dry grass of the Golden Savanna." },
    { id: "snow", icon: "snow", name: "Cold Snap", desc: "Reach the snowy slopes." },
    { id: "copper", icon: "raw_copper", name: "Copper Bottom", desc: "Mine copper ore." },
    { id: "tin", icon: "raw_tin", name: "Tin Man", desc: "Mine tin ore." },
    { id: "bronze", icon: "bronze_ingot", name: "Bronze Age", desc: "Forge a bronze ingot or bronze gear." },
    { id: "steel", icon: "steel_ingot", name: "Steelworker", desc: "Forge steel or steel gear." },
    { id: "lantern", icon: "lantern", name: "Light Keeper", desc: "Craft a Glow Lantern." },
    { id: "corn", icon: "corn", name: "Corn Harvest", desc: "Harvest ripe corn." },
    { id: "tomato", icon: "tomato", name: "Red Ripe", desc: "Harvest a ripe tomato." },
    { id: "pumpkin", icon: "pumpkin", name: "Great Pumpkin", desc: "Harvest a ripe pumpkin." },
    { id: "glowcap", icon: "glowcap", name: "Fungus Forager", desc: "Pick a Glowcap." },
    { id: "cactus", icon: "cactus", name: "Prickly Business", desc: "Break a cactus." },
    { id: "stew", icon: "mushroom_stew", name: "Warm Bowl", desc: "Eat a Glowcap Stew." },
    { id: "baked", icon: "roasted_corn", name: "Fresh Baked", desc: "Eat Roasted Corn or Pumpkin Pie." },
    { id: "regen", icon: "potion_regen", name: "Second Wind", desc: "Brew a Potion of Regeneration." },
    { id: "haste", icon: "potion_haste", name: "Quick Hands", desc: "Brew a Potion of Haste." },
    { id: "nightowl", icon: "potion_nightsight", name: "Night Owl", desc: "Brew a Potion of Night Sight." },
    { id: "hydra", icon: "hydra_scale", name: "Hydra Slayer", desc: "Defeat the Mire Hydra in the swamp." },
    { id: "bogchest", icon: "chest", name: "Bog Treasure", desc: "Open the chest in the bog hut." },
    { id: "mesavault", icon: "terracotta_bricks", name: "Vault Raider", desc: "Open the chest in the Amber Mesa vault." }
  ];
  var ADV_BY_ID = {}; for (var _ai = 0; _ai < ADV_LIST.length; _ai++) ADV_BY_ID[ADV_LIST[_ai].id] = ADV_LIST[_ai];
  function addAdv(id) {
    if (!ADV_BY_ID[id] || adv[id]) return false;
    adv[id] = true;
    showToast(ADV_BY_ID[id]);
    audio.sfx("adv");
    if (id === "wood") flags.wood = true;
    if (id === "ember") flags.ember = true;
    if (id === "void") flags.void = true;
    if (id === "dragon") flags.dragon = true;
    if (id === "night") flags.survivedNight = true;
    if (id === "torch") flags.torched = true;
    updateGuide(); saveTimer = Math.max(saveTimer, 2);
    return true;
  }
  function showToast(a) {
    if (!D.toastWrap) return;
    var el = mk("div", "toast");
    el.innerHTML = '<img alt="" src="' + ((icons && icons[a.icon]) || "") + '"><div><b>Advancement made</b><span>' + a.name + '</span></div>';
    D.toastWrap.appendChild(el);
    while (D.toastWrap.children.length > 3) D.toastWrap.removeChild(D.toastWrap.firstChild);
    setTimeout(function () { el.classList.add("out"); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 380); }, 3600);
  }
  function advCount() { var n = 0; for (var k in adv) if (adv[k] && ADV_BY_ID[k]) n++; return n; }
  function refreshAdv() {
    if (!D.advList) return;
    D.advCount.textContent = advCount() + "/" + ADV_LIST.length;
    var html = "";
    for (var i = 0; i < ADV_LIST.length; i++) {
      var a = ADV_LIST[i], done = !!adv[a.id];
      html += '<div class="advRow' + (done ? " done" : "") + '"><img alt="" src="' + (icons[a.icon] || "") + '"><div><b>' + a.name + '</b><span>' + a.desc + '</span></div>' + (done ? '<span class="tick">✓</span>' : "") + '</div>';
    }
    D.advList.innerHTML = html;
  }

  /* ---------------------------------------------------------------- smelting (furnace) */
  var FUEL_IDS = ["coal", "charcoal", "planks", "log", "stick"];
  function fuelAvailable() { for (var i = 0; i < FUEL_IDS.length; i++) if (getCount(FUEL_IDS[i]) > 0) return FUEL_IDS[i]; return null; }
  function startSmelt(rec) {
    if (!rec) return false;
    if (!hasFurnaceNear()) { feedText("Needs a furnace within five blocks", "warn"); audio.sfx("error"); return false; }
    if (getCount(rec.in) <= 0) { audio.sfx("error"); return false; }
    var fuel = fuelAvailable();
    if (!fuel) { feedText("No fuel: add coal, charcoal, planks, logs or sticks", "warn"); audio.sfx("error"); return false; }
    removeItem(rec.in, 1); removeItem(fuel, 1);
    smelts.push({ out: rec.out, n: rec.n || 1, t: 0, total: 1.5, name: ITEMS[rec.out].name });
    audio.sfx("smelt");
    if (mode === "inventory") refreshInventory();
    return true;
  }
  function updateSmelting(dt) {
    if (!smelts.length) return;
    for (var i = smelts.length - 1; i >= 0; i--) {
      var s = smelts[i]; s.t += dt;
      if (s.t >= s.total) { smelts.splice(i, 1); smeltDone(s); }
    }
  }
  function smeltDone(s) {
    inv[s.out] = (inv[s.out] || 0) + s.n; ensureHotbarFor(s.out);
    if (s.out === "iron") { flags.iron = true; addAdv("iron"); updateGuide(); }
    feedItem(s.out, s.n); audio.sfx("pickup"); addXp(1);
    refreshHotbar(); refreshViewItem(false); if (mode === "inventory") refreshInventory();
  }

  /* ---------------------------------------------------------------- the Mire Hydra (swamp boss) */
  function bossHydra() { for (var i = 0; i < mobs.length; i++) if (mobs[i] && mobs[i].def && mobs[i].def.boss) return mobs[i]; return null; }
  function spawnHydra() {
    if (dimName !== "overworld" || bossHydra() || flags.hydraDead) return null;
    if (!dims.overworld || !dims.overworld.bog) return null;
    var spot = dims.overworld.bog;
    var tx = spot.x, tz = spot.z - 7, gy = -1;
    var cands = [[0, -7], [6, -5], [-6, -5], [6, 5], [-6, 5], [0, -11], [8, -9], [-8, -9]];
    for (var i = 0; i < cands.length; i++) {
      var cx2 = spot.x + cands[i][0], cz2 = spot.z + cands[i][1];
      if (cx2 < 3 || cz2 < 3 || cx2 >= WD.WX - 3 || cz2 >= WD.WZ - 3) continue;
      var g = WD.groundY(world, cx2, cz2);
      if (g > WD.SY) { var topB = WD.get(world, cx2, g, cz2); if (WD.solidBlock(topB) && WD.get(world, cx2, g + 1, cz2) === B.AIR && WD.get(world, cx2, g + 2, cz2) === B.AIR) { tx = cx2; tz = cz2; gy = g; break; } }
    }
    if (gy < 0) return null;
    var m = spawnMob("mire_hydra", tx + 0.5, gy + 1.06, tz + 0.5);
    m.yaw = Math.atan2(-(player.x - m.x), -(player.z - m.z)); m.onGround = true;
    audio.sfx("dragon_roar"); showBanner("THE MIRE HYDRA", "Something huge rises from the bog", 4);
    return m;
  }
  function updateBossBar() {
    if (!D.bossBar) return;
    if (dragon && dimName === "void") {
      if (D.bossName) D.bossName.textContent = "THE PALE WYRM";
      D.bossBar.classList.remove("hidden");
      D.bossFill.style.width = clamp(dragon.hp / dragon.maxHp * 100, 0, 100).toFixed(1) + "%";
      return;
    }
    var hb = dimName === "overworld" ? bossHydra() : null;
    if (hb) {
      if (D.bossName) D.bossName.textContent = hb.def.name.toUpperCase();
      D.bossBar.classList.remove("hidden");
      D.bossFill.style.width = clamp(hb.hp / hb.maxHp * 100, 0, 100).toFixed(1) + "%";
    } else D.bossBar.classList.add("hidden");
  }

  /* ---------------------------------------------------------------- the Pale Wyrm (dragon boss) */
  function buildDragon() {
    var g = new T.Group(), parts = {};
    var bodyMat = new T.MeshLambertMaterial({ vertexColors: true });
    var glowMat = new T.MeshBasicMaterial({ color: 0xff6fe6 });
    var BODY = 0x443366, BODY2 = 0x5e478c, DARK = 0x281b40, BONE = 0xece4ff, MEMB = 0x8a5fd0, MEMB2 = 0x6a44ad;
    function dgrp(px, py, pz) { var gg = new T.Group(); gg.position.set(px, py, pz); g.add(gg); return gg; }
    function part(parent, boxes, glow) { var m = new T.Mesh(buildBoxBatch(boxes), glow ? glowMat : bodyMat); if (!glow && quality === "high") m.castShadow = true; parent.add(m); return m; }
    part(g, [
      [1.5, 1.15, 2.6, 0, 0, 0, 0, 0, 0, BODY],
      [1.1, 0.5, 2.0, 0, 0.62, 0.1, 0, 0, 0, BODY2],
      [1.66, 0.5, 1.8, 0, -0.18, 0.2, 0, 0, 0, DARK]
    ]);
    part(g, [[0.22, 0.16, 2.0, 0, 0.92, 0.1, 0, 0, 0, 0xff6fe6]], true);
    parts.spikes = dgrp(0, 0, 0);
    for (var sp = 0; sp < 5; sp++) part(parts.spikes, [[0.16, 0.42 - sp * 0.03, 0.3, 0, 1.12, 0.8 - sp * 0.45, 0.25, 0, 0, BONE]]);
    parts.neck = dgrp(0, 0.35, -1.2);
    part(parts.neck, [[0.6, 0.6, 1.2, 0, 0.1, -0.5, 0.25, 0, 0, BODY], [0.48, 0.48, 0.9, 0, 0.42, -1.25, 0.2, 0, 0, BODY2]]);
    parts.head = dgrp(0, 0.62, -1.8);
    part(parts.head, [
      [0.86, 0.72, 1.0, 0, 0, -0.3, 0, 0, 0, BODY],
      [0.6, 0.4, 0.7, 0, -0.08, -1.0, 0.06, 0, 0, BODY2],
      [0.5, 0.18, 0.5, 0, -0.3, -1.0, 0.06, 0, 0, DARK],
      [0.16, 0.5, 0.2, -0.34, 0.44, 0.06, -0.4, 0, 0.25, BONE],
      [0.16, 0.5, 0.2, 0.34, 0.44, 0.06, -0.4, 0, -0.25, BONE],
      [0.1, 0.3, 0.16, -0.28, 0.62, 0.2, -0.7, 0, 0.4, DARK],
      [0.1, 0.3, 0.16, 0.28, 0.62, 0.2, -0.7, 0, -0.4, DARK]
    ]);
    part(parts.head, [[0.16, 0.14, 0.08, -0.26, 0.16, -0.72, 0, 0, 0.2, 0xff6fe6], [0.16, 0.14, 0.08, 0.26, 0.16, -0.72, 0, 0, -0.2, 0xff6fe6]], true);
    part(parts.head, [[0.06, 0.2, 0.06, -0.2, -0.42, -0.9, 0, 0, 0, BONE], [0.06, 0.2, 0.06, 0, -0.44, -1.0, 0, 0, 0, BONE], [0.06, 0.2, 0.06, 0.2, -0.42, -0.9, 0, 0, 0, BONE]]);
    function makeWing(side) {
      var w = dgrp(side * 0.7, 0.5, 0.1);
      part(w, [
        [2.4, 0.16, 0.2, side * 1.2, 0.1, -0.3, 0, 0, side * -0.12, DARK],
        [0.14, 0.14, 2.2, side * 1.5, 0.08, 0.6, 0, 0.35, 0, DARK],
        [0.12, 0.12, 1.9, side * 2.3, 0.06, 0.4, 0, 0.55, 0, DARK],
        [0.1, 0.1, 1.5, side * 3.0, 0.04, 0.1, 0, 0.72, 0, DARK]
      ]);
      part(w, [
        [1.1, 0.07, 1.7, side * 1.5, 0.02, 0.45, 0, 0.28, side * -0.05, MEMB],
        [1.0, 0.07, 1.5, side * 2.3, 0.0, 0.15, 0, 0.5, side * -0.06, MEMB2],
        [0.8, 0.07, 1.2, side * 2.95, -0.02, -0.15, 0, 0.68, side * -0.05, MEMB]
      ]);
      return w;
    }
    parts.wingL = makeWing(-1); parts.wingR = makeWing(1);
    parts.tail = dgrp(0, 0.05, 1.3);
    part(parts.tail, [
      [0.7, 0.6, 1.4, 0, 0, 0.6, -0.1, 0, 0, BODY],
      [0.45, 0.4, 1.2, 0, -0.02, 1.8, -0.16, 0, 0, BODY2],
      [0.28, 0.26, 1.0, 0, -0.06, 2.8, -0.2, 0, 0, DARK],
      [0.5, 0.1, 0.5, 0, 0, 3.4, -0.16, 0.6, 0, BONE]
    ]);
    [[-0.55, -0.7], [0.55, -0.7], [-0.5, 0.8], [0.5, 0.8]].forEach(function (l) {
      part(g, [[0.34, 0.5, 0.5, l[0], -0.7, l[1], 0.35, 0, l[0] > 0 ? -0.15 : 0.15, DARK], [0.3, 0.26, 0.4, l[0], -0.98, l[1] - 0.15, 0.2, 0, 0, BODY2]]);
    });
    g.scale.setScalar(1.15);
    return { group: g, parts: parts, mats: [bodyMat, glowMat] };
  }
  function scanCrystals() {
    var out = []; if (!world) return out;
    for (var y = 0; y < WD.WY; y++) for (var z = 0; z < WD.WZ; z++) for (var x = 0; x < WD.WX; x++) if (world.data[x + WD.WX * (z + WD.WZ * y)] === B.VOID_CRYSTAL) out.push([x, y, z]);
    return out;
  }
  function spawnDragon() {
    if (dragon || flags.dragonDead || dimName !== "void") return null;
    var model = buildDragon();
    scene.add(model.group);
    var c0 = (dims.void && dims.void.center) || { x: 48.5, y: 28, z: 49.5 };
    dragon = { group: model.group, parts: model.parts, mats: model.mats, hp: 200, maxHp: 200, x: c0.x + 15, y: c0.y + 11, z: c0.z, yaw: 0, hitY: 0.2,
      ang: 0, phase: "circle", phaseT: 6, cycles: 0, perchNext: false, t: 0, flash: 0, hitCd: 0, breathCd: 0, crystals: scanCrystals(), padY: c0.y, cx: c0.x, cz: c0.z };
    if (D.bossBar) { D.bossBar.classList.remove("hidden"); D.bossFill.style.width = "100%"; }
    audio.sfx("dragon_roar");
    showBanner("THE PALE WYRM", "Break the crystals, then strike it down", 4);
    return dragon;
  }
  function removeDragon() {
    if (!dragon) return;
    if (dragon.group.parent) dragon.group.parent.remove(dragon.group);
    dragon.group.traverse(function (o) { if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} } });
    for (var i = 0; i < dragon.mats.length; i++) { try { dragon.mats[i].dispose(); } catch (e) {} }
    dragon = null;
    if (D.bossBar) D.bossBar.classList.add("hidden");
  }
  function damageDragon(dmg, quiet) {
    if (!dragon) return;
    dragon.hp -= dmg; dragon.flash = 1;
    if (!quiet) { audio.sfx("dragon_hurt"); floatText("-" + dmg, dragon.x, dragon.y + 1.2, dragon.z, ""); player.shake = Math.max(player.shake, 0.3); }
    if (dragon.hp <= 0) killDragon();
    else if (D.bossFill) D.bossFill.style.width = clamp(dragon.hp / dragon.maxHp * 100, 0, 100).toFixed(1) + "%";
  }
  function openExitPortal() {
    var vw = dims.void; if (!vw || !vw.exit) return;
    var p = vw.exit.portal;
    for (var px = p.x0; px <= p.x1; px++) for (var py = p.y0; py <= p.y1; py++) if (WD.get(world, px, py, p.z) !== B.VOID_PORTAL) setWorldBlock(px, py, p.z, B.VOID_PORTAL);
    for (var px2 = p.x0; px2 <= p.x1; px2++) for (var py2 = p.y0; py2 <= p.y1; py2++) burstPuff(px2 + 0.5, py2 + 0.5, p.z + 0.5, 0xc46bff, 12, 2.0);
  }
  function killDragon() {
    if (!dragon) return;
    var dx0 = dragon.x, dy0 = dragon.y, dz0 = dragon.z, grp = dragon.group, mats = dragon.mats;
    if (grp.parent) grp.parent.remove(grp);
    grp.traverse(function (o) { if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} } });
    for (var i = 0; i < mats.length; i++) { try { mats[i].dispose(); } catch (e) {} }
    dragon = null;
    if (D.bossBar) D.bossBar.classList.add("hidden");
    flags.dragonDead = true; flags.dragon = true;
    burstPuff(dx0, dy0, dz0, 0xff7ae6, 22, 3.6); burstPuff(dx0, dy0, dz0, 0x2a1e3e, 22, 3.2); burstPuff(dx0, dy0, dz0, 0xfff2a6, 14, 2.8);
    audio.sfx("dragon_die"); player.shake = 1.2; addXp(60);
    clearProjectiles(); clearMobs(true); player.iframe = Math.max(player.iframe, 4);
    if (dimName === "void") openExitPortal();
    addAdv("dragon");
    showBanner("THE PALE WYRM FALLS", "The exit portal wakes at the centre", 4.5);
    victoryT = 2.6; saveTimer = Math.max(saveTimer, 2);
  }
  function updateDragon(dt) {
    if (mode !== "playing") return;
    if (victoryT > 0) { victoryT -= dt; if (victoryT <= 0) { victoryT = -1; if (flags.dragonDead) showWin(); } }
    if (dimName !== "void" || !dragon) return;
    var d = dragon;
    d.t += dt; d.phaseT -= dt; d.hitCd = Math.max(0, d.hitCd - dt); d.breathCd -= dt; d.flash = damp(d.flash, 0, 6, dt);
    if (d.crystals.length) {
      var alive = 0;
      for (var i = 0; i < d.crystals.length; i++) { var c = d.crystals[i]; if (WD.get(world, c[0], c[1], c[2]) === B.VOID_CRYSTAL) { alive++; if (Math.random() < dt * 2.2) burstPuff(c[0] + 0.5, c[1] + 0.9, c[2] + 0.5, 0xff7ae6, 2, 0.7); } }
      if (alive > 0 && d.hp < d.maxHp) d.hp = Math.min(d.maxHp, d.hp + alive * 1.6 * dt);
      if (D.bossFill) D.bossFill.style.width = clamp(d.hp / d.maxHp * 100, 0, 100).toFixed(1) + "%";
    }
    var tx, ty, tz;
    if (d.phase === "circle") {
      d.ang += dt * 0.42;
      tx = d.cx + Math.cos(d.ang) * 16; tz = d.cz + Math.sin(d.ang) * 16; ty = d.padY + 10 + Math.sin(d.t * 1.3) * 1.6;
      if (d.phaseT <= 0) {
        if (d.perchNext) { d.phase = "perch"; d.phaseT = 6.5; d.perchNext = false; audio.sfx("dragon_roar"); }
        else { d.phase = "dive"; d.phaseT = 2.6; audio.sfx("dragon_roar"); }
      }
    } else if (d.phase === "dive") {
      tx = player.x; ty = player.y + 1.6; tz = player.z;
      var pdx = player.x - d.x, pdz = player.z - d.z, pdist = Math.hypot(pdx, pdz);
      if (pdist < 4.2 && Math.abs(player.y + 1 - d.y) < 3.2) {
        if (Math.random() < dt * 40) spawnParticle({ x: d.x + rnd(-0.8, 0.8), y: d.y - 0.3 + rnd(-0.3, 0.3), z: d.z + rnd(-0.8, 0.8), vx: pdx * 1.6 + rnd(-1, 1), vy: -0.6 + rnd(-0.4, 0.4), vz: pdz * 1.6 + rnd(-1, 1), size: rnd(0.09, 0.2), life: rnd(0.35, 0.7), color: 0xc46bff, grav: -1, drag: 0.8 });
        if (d.breathCd <= 0) { d.breathCd = 0.5; player.iframe = 0; hurtPlayer(3, d.x, d.z, "The Pale Wyrm's breath took you"); if (mode !== "playing") return; }
      }
      if (d.phaseT <= 0 || (pdist < 2.2 && Math.abs(player.y + 1 - d.y) < 2.2)) { d.phase = "return"; d.phaseT = 2.6; }
    } else if (d.phase === "perch") {
      tx = d.cx; ty = d.padY + 2.4; tz = d.cz;
      if (d.phaseT <= 0) { d.phase = "circle"; d.phaseT = 7; d.cycles++; d.perchNext = (d.cycles % 2 === 0); }
    } else {
      tx = d.cx + Math.cos(d.ang + 1.2) * 16; tz = d.cz + Math.sin(d.ang + 1.2) * 16; ty = d.padY + 11;
      if (d.phaseT <= 0) { d.phase = "circle"; d.phaseT = 6; d.perchNext = true; }
    }
    var k = d.phase === "dive" ? 3.4 : d.phase === "perch" ? 2.4 : 1.5;
    var ox = d.x, oz = d.z;
    d.x = damp(d.x, tx, k, dt); d.y = damp(d.y, ty, k, dt); d.z = damp(d.z, tz, k, dt);
    var vx = d.x - ox, vz = d.z - oz, sp2 = Math.hypot(vx, vz);
    if (sp2 > 0.01) d.yaw += angDiff(d.yaw, Math.atan2(-vx, -vz)) * Math.min(1, dt * 3.5);
    else if (d.phase === "perch") d.yaw += angDiff(d.yaw, Math.atan2(-(player.x - d.x), -(player.z - d.z))) * Math.min(1, dt * 2);
    var cdx = player.x - d.x, cdy = (player.y + 0.9) - d.y, cdz = player.z - d.z, cdist = Math.sqrt(cdx * cdx + cdy * cdy + cdz * cdz);
    if (cdist < 2.7 && d.hitCd <= 0) { d.hitCd = 1.4; player.iframe = 0; hurtPlayer(5, d.x, d.z, "The Pale Wyrm crushed you"); if (mode !== "playing") return; }
    d.group.position.set(d.x, d.y, d.z); d.group.rotation.set(0, d.yaw, 0);
    var flap = d.phase === "perch" ? (0.1 + Math.sin(d.t * 3) * 0.08) : (0.35 + Math.sin(d.t * 5.5) * 0.55 * (d.phase === "dive" ? 1.35 : 1));
    d.parts.wingL.rotation.z = flap; d.parts.wingR.rotation.z = -flap;
    d.parts.tail.rotation.y = Math.sin(d.t * 2.2) * 0.25;
    d.parts.neck.rotation.x = d.phase === "perch" ? 0.5 + Math.sin(d.t * 1.7) * 0.14 : Math.sin(d.t * 1.8) * 0.12;
    d.parts.head.rotation.x = d.phase === "perch" ? 0.2 : -0.05 + Math.sin(d.t * 2.4) * 0.08;
    d.group.scale.setScalar(1.15 + d.flash * 0.06);
    if (D.bossFill) D.bossFill.style.fill = "";
  }

  /* ---------------------------------------------------------------- notifications and feeds */
  function showBanner(small, big, dur) { D.bannerSmall.textContent = small || ""; D.bannerBig.textContent = big || ""; D.banner.classList.add("show"); bannerT = dur || 3.4; }
  function hideBanner() { D.banner.classList.remove("show"); bannerT = 0; }
  function feedHTML(html, cls) {
    if (!D.pickupFeed) return; var el = mk("div", "pickup " + (cls || ""), html); D.pickupFeed.appendChild(el);
    while (D.pickupFeed.children.length > 4) D.pickupFeed.removeChild(D.pickupFeed.firstChild);
    setTimeout(function () { el.classList.add("out"); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320); }, 2500);
  }
  function feedText(text, cls) { feedHTML("", cls); var el = D.pickupFeed.lastChild; if (el) el.textContent = text; }
  function feedItem(id, delta) {
    var it = ITEMS[id]; if (!it) return; var ic = icons && icons[id] ? '<img alt="" src="' + icons[id] + '">' : "";
    feedHTML(ic + "<span><b>+" + delta + "</b> " + it.name + "</span>", "");
  }
  function showItemName(forceId) {
    var id = forceId !== undefined ? forceId : heldItem(); var name = id && ITEMS[id] ? ITEMS[id].name : "";
    D.itemName.textContent = name; D.itemName.classList.toggle("show", !!name);
    clearTimeout(showItemName._t); if (name) showItemName._t = setTimeout(function () { D.itemName.classList.remove("show"); }, 1700);
  }

  /* ---------------------------------------------------------------- inventory, hotbar and crafting */
  function getCount(id) { return inv[id] || 0; }
  function ensureHotbarFor(id) {
    if (hotbar.indexOf(id) >= 0) return;
    var e = hotbar.indexOf(null); if (e < 0) return;
    var selEmpty = hotbar[sel] === null; hotbar[e] = id; if (selEmpty) sel = e;
  }
  function durClass(frac) { return frac > 0.5 ? "" : frac > 0.22 ? "low" : "crit"; }
  function durHTML(id) { var b = toolBarInfo(id); if (!b || b.frac >= 1) return ""; return '<span class="dur ' + durClass(b.frac) + '"><b style="width:' + (b.frac * 100).toFixed(0) + '%"></b></span>'; }
  function refreshHotbar() {
    if (!D.hotbar) return;
    for (var i = 0; i < 9; i++) {
      var id = hotbar[i], el = D.hotbar.children[i]; if (!el) continue;
      if (id && !ITEMS[id]) id = hotbar[i] = null;
      if (id && !ITEMS[id].armor && getCount(id) <= 0) id = hotbar[i] = null;
      var img = el.querySelector("img"), cnt = el.querySelector(".cnt"), dur = el.querySelector(".dur");
      if (id) {
        if (img.getAttribute("src") !== icons[id]) img.src = icons[id];
        img.style.display = "block";
        cnt.textContent = (ITEMS[id].tool || ITEMS[id].rod) ? "" : String(getCount(id));
        el.title = ITEMS[id].name + " — slot " + (i + 1);
        if (dur) { var b = toolBarInfo(id); if (b && b.frac < 1) { dur.style.display = "block"; dur.className = "dur " + durClass(b.frac); dur.firstChild.style.width = (b.frac * 100).toFixed(0) + "%"; } else dur.style.display = "none"; }
      } else { img.style.display = "none"; cnt.textContent = ""; el.title = "Empty slot " + (i + 1); if (dur) dur.style.display = "none"; }
      el.classList.toggle("empty", !id); el.classList.toggle("sel", i === sel);
    }
  }
  function selectSlot(i) {
    if (i < 0 || i > 8) return;
    var changed = sel !== i; sel = i; refreshHotbar(); refreshViewItem(false); showItemName();
    if (mode === "inventory") refreshInventory();
    if (changed) audio.sfx("select");
  }
  function addItem(id, n, silent) {
    if (!ITEMS[id] || !(n > 0)) return;
    inv[id] = (inv[id] || 0) + n; ensureHotbarFor(id);
    if (id === "log" && !flags.wood) addAdv("wood");
    if (id === "iron") { if (!flags.iron) addAdv("iron"); flags.iron = true; }
    if (id === "diamond") addAdv("diamond");
    if (id === "ember_core") addAdv("embercore");
    if (id === "cobblestone" && stats.mined > 0) addAdv("stone");
    refreshHotbar(); if (mode === "inventory") refreshInventory(); refreshViewItem(false);
    if (!silent) { feedItem(id, n); audio.sfx("pickup"); }
  }
  function removeItem(id, n) {
    var c = getCount(id) - n; if (c <= 0) { delete inv[id]; for (var i = 0; i < 9; i++) if (hotbar[i] === id) hotbar[i] = null; } else inv[id] = c;
    refreshHotbar(); if (mode === "inventory") refreshInventory(); refreshViewItem(false);
  }
  function hasBlockNear(block) {
    if (!world) return false; var px = Math.floor(player.x), py = Math.floor(player.y), pz = Math.floor(player.z);
    for (var y = py - 4; y <= py + 4; y++) for (var z = pz - 5; z <= pz + 5; z++) for (var x = px - 5; x <= px + 5; x++) if (WD.get(world, x, y, z) === block) return true;
    return false;
  }
  function hasWorkbenchNear() { return hasBlockNear(B.WORKBENCH); }
  function hasFurnaceNear() { return hasBlockNear(B.FURNACE); }
  function stationNear(st) { return st === "furnace" ? hasFurnaceNear() : hasWorkbenchNear(); }
  function stationName(st) { return st === "furnace" ? "Furnace" : "Workbench"; }
  function canCraft(r) {
    if (r.station === "workbench" && !hasWorkbenchNear()) return false;
    if (r.station === "furnace" && !hasFurnaceNear()) return false;
    for (var k in r.need) if (getCount(k) < r.need[k]) return false;
    return true;
  }
  function recipeById(id) { for (var i = 0; i < RECIPES.length; i++) if (RECIPES[i].id === id) return RECIPES[i]; return null; }
  function equipArmor(id) {
    var it = ITEMS[id]; if (!it || !it.armor) return false;
    var slot = it.armor.slot, cur = armor[slot];
    if (getCount(id) <= 0 && !(worldMode === "creative")) return false;
    if (cur && cur !== id) { inv[cur] = (inv[cur] || 0) + 1; }
    if (worldMode !== "creative" || cur !== id) removeItem(id, 1);
    armor[slot] = id; armorDur[slot] = it.armor && cur === id && armorDur[slot] ? armorDur[slot] : (it.dur || 60);
    addAdv("armor"); feedText("Wearing " + it.name, ""); audio.sfx("select");
    updateVitals();
    refreshHotbar(); if (mode === "inventory") refreshInventory(); refreshViewItem(false);
    return true;
  }
  function unequipArmor(slot) {
    var id = armor[slot]; if (!id) return false;
    armor[slot] = null; armorDur[slot] = 0; inv[id] = (inv[id] || 0) + 1;
    audio.sfx("select"); updateVitals(); refreshHotbar(); if (mode === "inventory") refreshInventory(); return true;
  }
  function craft(r) {
    if (!r || !canCraft(r)) { audio.sfx("error"); return false; }
    for (var k in r.need) { inv[k] = (inv[k] || 0) - r.need[k]; if (inv[k] <= 0) { delete inv[k]; for (var i = 0; i < 9; i++) if (hotbar[i] === k) hotbar[i] = null; if (toolUse[k]) delete toolUse[k]; } }
    var outIt = ITEMS[r.out], made = r.n;
    if (r.out === "workbench") { flags.craftedBench = true; addAdv("bench"); }
    if (r.out === "pick_wood") { flags.craftedPick = true; addAdv("pick"); }
    if (r.out === "sparkstone") addAdv("spark");
    if (r.out === "bread") addAdv("farmer");
    if (r.out === "bronze_ingot" || /_bronze$/.test(r.out)) { flags.bronze = true; addAdv("bronze"); }
    if (r.out === "steel_ingot" || /_steel$/.test(r.out)) { flags.steel = true; addAdv("steel"); }
    if (r.out === "lantern") addAdv("lantern");
    if (outIt && outIt.armor) {
      for (var a = 0; a < made; a++) {
        if (!armor[outIt.armor.slot]) { inv[r.out] = (inv[r.out] || 0) + 1; equipArmor(r.out); }
        else inv[r.out] = (inv[r.out] || 0) + 1;
      }
    } else {
      inv[r.out] = (inv[r.out] || 0) + made; ensureHotbarFor(r.out);
      if (outIt && outIt.tool) delete toolUse[r.out];
      var at = hotbar.indexOf(r.out); if (at >= 0) sel = at;
    }
    refreshHotbar(); refreshViewItem(false); showItemName(); updateGuide();
    feedItem(r.out, r.n); audio.sfx("craft");
    if (outIt && (outIt.tool || outIt.armor || outIt.rod)) addXp(2);
    if (mode === "inventory") refreshInventory();
    saveTimer = Math.max(saveTimer, 4.6);
    return true;
  }
  function updateGuide() {
    if (!D.guideList) return;
    var done = { wood: !!flags.wood, bench: !!(flags.craftedBench && flags.craftedPick), iron: !!flags.iron, ember: !!flags.ember, void: !!flags.void, dragon: !!flags.dragon };
    var count = 0; for (var k in done) if (done[k]) count++;
    var lis = D.guideList.querySelectorAll("li");
    for (var i = 0; i < lis.length; i++) { var st = lis[i].getAttribute("data-step"); lis[i].classList.toggle("done", !!done[st]); }
    D.guideCount.textContent = count + "/6";
  }
  function updateArmorRow() {
    if (!D.armorRow) return;
    var labels = { head: "Head", chest: "Chest", legs: "Legs", feet: "Feet" };
    var html = "";
    for (var i = 0; i < ARMOR_ORDER.length; i++) {
      var slot = ARMOR_ORDER[i], id = armor[slot];
      if (id && ITEMS[id]) {
        var mx = ITEMS[id].dur || 60, left = armorDur[slot] == null ? mx : armorDur[slot], frac = clamp(left / mx, 0, 1);
        html += '<button type="button" class="armorSlot worn" data-unequip="' + slot + '" title="Take off ' + ITEMS[id].name + '"><img alt="" src="' + icons[id] + '"><span>' + labels[slot] + '</span><small>' + ITEMS[id].armor.points + ' armor</small>' + (frac < 1 ? '<span class="dur ' + durClass(frac) + '"><b style="width:' + (frac * 100).toFixed(0) + '%"></b></span>' : "") + '</button>';
      } else {
        html += '<div class="armorSlot"><span>' + labels[slot] + '</span><span>empty</span></div>';
      }
    }
    D.armorRow.innerHTML = html;
  }
  function refreshStationStatus() {
    if (!D.smeltStatus) return;
    var sh = "";
    for (var q = 0; q < smelts.length; q++) { var s = smelts[q]; sh += '<div class="smeltRow"><span>' + s.name + '</span><span class="bar"><i style="width:' + clamp(s.t / s.total * 100, 0, 100).toFixed(0) + '%"></i></span></div>'; }
    for (var qb = 0; qb < brews.length; qb++) { var bb = brews[qb]; sh += '<div class="smeltRow brewRow"><span>' + bb.name + '</span><span class="bar"><i style="width:' + clamp(bb.t / bb.total * 100, 0, 100).toFixed(0) + '%"></i></span></div>'; }
    D.smeltStatus.innerHTML = sh;
  }
  var stationClock = 0;
  function refreshInventory() {
    if (!D.packGrid) return;
    D.invSlotNum.textContent = String(sel + 1);
    updateArmorRow();
    var owned = []; for (var i = 0; i < ITEM_ORDER.length; i++) if (getCount(ITEM_ORDER[i]) > 0) owned.push(ITEM_ORDER[i]);
    D.packEmpty.classList.toggle("hidden", owned.length > 0);
    var html = "";
    for (var k = 0; k < owned.length; k++) {
      var id = owned[k], it = ITEMS[id];
      html += '<button class="packItem' + (it.armor ? " gear" : "") + '" type="button" data-item="' + id + '" title="' + (it.armor ? "Wear " + it.name : "Put " + it.name + " in slot " + (sel + 1)) + '"><span class="pcount">' + (it.armor ? "" : getCount(id)) + '</span>' + (icons[id] ? '<img alt="" src="' + icons[id] + '">' : "") + '<span class="pname">' + it.name + (it.armor ? "<br>wear" : "") + (enchantLabel(id) ? '<em class="ench">' + enchantLabel(id) + '</em>' : "") + '</span>' + durHTML(id) + '</button>';
    }
    D.packGrid.innerHTML = html;
    if (D.chestPanel) {
      if (openChest && chests[openChest.key]) {
        D.chestPanel.classList.remove("hidden");
        var chs = chests[openChest.key], chtml = "";
        for (var ck in chs) if (chs[ck] > 0 && ITEMS[ck]) chtml += '<button class="packItem" type="button" data-chest="' + ck + '" title="Take ' + ITEMS[ck].name + '"><span class="pcount">' + chs[ck] + '</span><img alt="" src="' + icons[ck] + '"><span class="pname">' + ITEMS[ck].name + '</span></button>';
        if (!chtml) chtml = '<p class="packEmpty">The chest is empty.</p>';
        D.chestGrid.innerHTML = chtml;
      } else D.chestPanel.classList.add("hidden");
    }
    if (craftFilter === "creative" && worldMode !== "creative") craftFilter = "all";
    if (craftFilter === "enchant" && stationMode !== "enchant") craftFilter = "all";
    var tabs = [["all", "All"], ["basic", "Basics"], ["tools", "Tools"], ["armor", "Armour"], ["gear", "Gear"], ["build", "Building"], ["food", "Food"], ["smelt", "Smelt"], ["brew", "Brewing"]];
    if (stationMode === "enchant") tabs.unshift(["enchant", "Enchanting"]);
    if (worldMode === "creative") tabs.push(["creative", "Creative"]);
    var th = "";
    for (var t = 0; t < tabs.length; t++) th += '<button type="button" class="craftTab' + (craftFilter === tabs[t][0] ? " on" : "") + (tabs[t][0] === "creative" ? " creative" : "") + '" data-tab="' + tabs[t][0] + '">' + tabs[t][1] + '</button>';
    if (D.craftTabs) D.craftTabs.innerHTML = th;
    refreshStationStatus();
    var isCreativeTab = craftFilter === "creative" && worldMode === "creative";
    if (D.creativeGrid) {
      D.creativeGrid.classList.toggle("hidden", !isCreativeTab);
      D.craftList.classList.toggle("hidden", isCreativeTab);
      if (isCreativeTab && D.creativeGrid.getAttribute("data-built") !== "1") {
        var gh = "";
        for (var c = 0; c < ITEM_ORDER.length; c++) { var cid = ITEM_ORDER[c]; if (!ITEMS[cid]) continue; gh += '<button class="packItem" type="button" data-give="' + cid + '" title="' + ITEMS[cid].name + '"><img alt="" src="' + icons[cid] + '"><span class="pname">' + ITEMS[cid].name + '</span></button>'; }
        D.creativeGrid.innerHTML = gh; D.creativeGrid.setAttribute("data-built", "1");
      }
    }
    if (isCreativeTab) return;
    if (craftFilter === "brew") {
      var nearB = hasBlockNear(B.BREW_STAND), bh = "";
      for (var br = 0; br < BREW_RECIPES.length; br++) {
        var rec2 = BREW_RECIPES[br], haveB = getCount(rec2.base), haveI = getCount(rec2.ing), okB = nearB && haveB > 0 && haveI > 0;
        var tagB = nearB ? '<span class="rTag near">Brewing stand nearby</span>' : '<span class="rTag">Needs brewing stand</span>';
        bh += '<button class="recipe brew" type="button" data-brew="' + rec2.id + '"' + (okB ? "" : " disabled") + '><img alt="" src="' + icons[rec2.out] + '"><span class="rInfo"><span class="rName">' + ITEMS[rec2.out].name + ' ' + tagB + '<span class="rOut">×1</span></span><span class="rNeed">' + ITEMS[rec2.base].name + ' <span class="' + (haveB > 0 ? "ok" : "miss") + '">' + haveB + '/1</span> + ' + ITEMS[rec2.ing].name + ' <span class="' + (haveI > 0 ? "ok" : "miss") + '">' + haveI + '/1</span> · 2.4 s</span></span><span class="rAction">' + (okB ? "Brew" : "Need more") + '</span></button>';
      }
      D.craftList.innerHTML = bh; return;
    }
    if (craftFilter === "enchant") {
      var tid = heldItem(), eh = "", pool = validEnchants(tid);
      if (!pool.length) eh = '<p class="packEmpty">Hold a tool or armour piece in the selected slot (' + (sel + 1) + '), or tap one in your pack to move it there. Enchanting uses XP levels and Arcanite.</p>';
      else {
        var offers = ensureEnchOffers();
        if (!offers.length) eh = '<p class="packEmpty">' + ITEMS[tid].name + ' already carries its strongest enchantments.</p>';
        for (var eo = 0; eo < offers.length; eo++) {
          var of = offers[eo], dE = ENCH_DEFS[of.key], lvHave = player.level, arHave = getCount("arcanite"), canL = lvHave >= of.levels, canA = arHave >= of.arcanite, okE = canL && canA;
          eh += '<button class="recipe enchant" type="button" data-enchant="' + eo + '"' + (okE ? "" : " disabled") + '><img alt="" src="' + icons[tid] + '"><span class="rInfo"><span class="rName">✦ ' + dE.name + ' ' + ["", "I", "II", "III"][Math.min(3, of.lvl)] + ' <span class="rEnch">' + dE.desc + '</span></span><span class="rNeed">XP levels <span class="' + (canL ? "ok" : "miss") + '">' + lvHave + '/' + of.levels + '</span> · Arcanite <span class="' + (canA ? "ok" : "miss") + '">' + arHave + '/' + of.arcanite + '</span></span></span><span class="rAction">' + (okE ? "Enchant" : "Need more") + '</span></button>';
        }
      }
      D.craftList.innerHTML = eh; return;
    }
    var ch2 = "";
    if (craftFilter === "smelt" || craftFilter === "all") {
      var nearF = hasFurnaceNear(), fuel = fuelAvailable();
      for (var sm = 0; sm < SMELT.length; sm++) {
        var sr = SMELT[sm], haveS = getCount(sr.in), okS = nearF && haveS > 0 && !!fuel;
        var sTag = !nearF ? '<span class="rTag">Needs furnace</span>' : !fuel ? '<span class="rTag">Needs fuel</span>' : '<span class="rTag near">Furnace ready</span>';
        ch2 += '<button class="recipe smelt" type="button" data-smelt="' + sr.id + '"' + (okS ? "" : " disabled") + '><img alt="" src="' + icons[sr.in] + '"><span class="rInfo"><span class="rName">' + ITEMS[sr.in].name + ' → ' + ITEMS[sr.out].name + ' ' + sTag + '<span class="rOut">×' + sr.n + '</span></span><span class="rNeed">Have <span class="' + (haveS > 0 ? "ok" : "miss") + '">' + haveS + '</span> · burns 1 fuel · 1.5 s</span></span><span class="rAction">' + (okS ? "Smelt" : "Need more") + '</span></button>';
      }
    }
    if (craftFilter !== "smelt") {
      for (var r = 0; r < RECIPES.length; r++) {
        var rec = RECIPES[r];
        if (craftFilter !== "all" && rec.cat !== craftFilter) continue;
        if (rec.hideIf && getCount(rec.hideIf) > 0) continue;
        var ok = canCraft(rec), need = "", first = true;
        for (var needId in rec.need) { if (!first) need += " · "; first = false; var have = getCount(needId), good = have >= rec.need[needId]; need += ITEMS[needId].name + ' <span class="' + (good ? "ok" : "miss") + '">' + have + "/" + rec.need[needId] + '</span>'; }
        var near = rec.station ? stationNear(rec.station) : false, sn = stationName(rec.station);
        var tag = rec.station ? '<span class="rTag ' + (near ? "near" : "") + '">' + (near ? sn + " nearby" : (rec.station === "furnace" ? "Needs furnace" : "Needs workbench")) + '</span>' : "";
        var outIt2 = ITEMS[rec.out], haveOut = getCount(rec.out);
        ch2 += '<button class="recipe" type="button" data-recipe="' + rec.id + '"' + (ok ? "" : " disabled") + '><img alt="" src="' + icons[rec.out] + '"><span class="rInfo"><span class="rName">' + outIt2.name + ' ' + tag + '<span class="rOut">' + (haveOut > 0 ? "have " + haveOut + " · " : "") + '×' + rec.n + '</span></span><span class="rNeed">' + need + '</span></span><span class="rAction">' + (ok ? "Craft" : "Need more") + '</span></button>';
      }
    }
    D.craftList.innerHTML = ch2;
  }

  /* ---------------------------------------------------------------- sound mute sync */
  function syncMuteUI() {
    [D.muteBtn, D.titleMute].forEach(function (b) {
      if (!b) return; b.classList.toggle("muted", audio.muted); b.setAttribute("aria-pressed", String(audio.muted));
      var lab = audio.muted ? "Sound is off (click to turn on)" : "Sound is on (click to mute)";
      b.title = lab; b.setAttribute("aria-label", lab); b.textContent = audio.muted ? "×" : "♪";
    });
  }
  function toggleMute() {
    audio.unlock(); var m = !audio.muted; audio.setMuted(m);
    if (window.__arcadeAudio && window.__arcadeAudio.setMuted) { try { window.__arcadeAudio.setMuted(m); } catch (e) {} }
    try { localStorage.setItem(MUTE_KEY, m ? "true" : "false"); } catch (e) {}
    syncMuteUI(); if (!m) audio.sfx("click");
  }

  /* ---------------------------------------------------------------- saves */
  function readSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY); if (!raw) return null; var s = JSON.parse(raw);
      if (!s || (s.v !== 1 && s.v !== 2) || typeof s.seed !== "number" || !s.player) return null;
      if (s.v === 1 && !Array.isArray(s.edits)) return null;
      return s;
    } catch (e) { return null; }
  }
  function readBest() { try { var raw = localStorage.getItem(BEST_KEY); if (!raw) return null; var b = JSON.parse(raw); if (!b || typeof b.days !== "number") return null; return b; } catch (e) { return null; } }
  function writeBest() {
    var cur = readBest() || { days: 0, mined: 0, kills: 0 }, changed = false;
    if (day > cur.days) { cur.days = day; changed = true; } if (stats.mined > cur.mined) { cur.mined = stats.mined; changed = true; } if (stats.kills > cur.kills) { cur.kills = stats.kills; changed = true; }
    if (changed) { try { localStorage.setItem(BEST_KEY, JSON.stringify(cur)); } catch (e) {} }
  }
  function saveGame() {
    if (!world) return; if (mode !== "playing" && mode !== "paused" && mode !== "inventory" && mode !== "win") return;
    var sv = { v: 2, seed: world.seed >>> 0, worldMode: worldMode, dim: dimName,
      dims: { overworld: { edits: (dims.overworld ? dims.overworld.edits : []).slice(-6000) }, ember: dims.ember ? { edits: dims.ember.edits.slice(-6000) } : null, void: dims.void ? { edits: dims.void.edits.slice(-6000) } : null },
      chests: chests, inv: {}, armor: { head: armor.head, chest: armor.chest, legs: armor.legs, feet: armor.feet }, armorDur: armorDur, toolUse: toolUse,
      hotbar: hotbar.slice(), sel: sel, adv: Object.keys(adv).filter(function (k) { return adv[k]; }),
      player: { x: Math.round(player.x * 1000) / 1000, y: Math.round(player.y * 1000) / 1000, z: Math.round(player.z * 1000) / 1000, yaw: player.yaw, pitch: player.pitch, hp: player.hp, hunger: player.hunger, breath: player.breath, xp: player.xp, level: player.level, spawn: player.spawn || null, flying: !!player.flying },
      day: day, dayTime: dayTime, stats: { mined: stats.mined, placed: stats.placed, kills: stats.kills }, flags: JSON.parse(JSON.stringify(flags)),
      smelts: smelts.map(function (s) { return { out: s.out, n: s.n, t: s.t, total: s.total, name: s.name }; }),
      brews: brews.map(function (b) { return { out: b.out, t: b.t, total: b.total, name: b.name }; }),
      enchants: enchants, fx: JSON.parse(JSON.stringify(player.fx)), raining: rainOn,
      mech: { pistons: mech.pistons || {}, pushed: mech.pushed || {} },
      lastOverworld: lastOverworld || null, savedAt: Date.now() };
    for (var k in inv) if (inv[k] > 0) sv.inv[k] = inv[k];
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch (e) {}
    writeBest(); saveTimer = 0;
  }
  function refreshTitleUI() {
    var sv = readSave(), best = readBest(), line = "";
    if (sv) {
      D.btnContinue.classList.remove("hidden"); D.btnContinueTxt.textContent = "Continue · Day " + (sv.day || 1) + (sv.worldMode === "creative" ? " · Creative" : "");
      var n = 0;
      if (sv.dims) { for (var dk in sv.dims) if (sv.dims[dk] && sv.dims[dk].edits) n += sv.dims[dk].edits.length; }
      else if (sv.edits) n = sv.edits.length;
      line = "Saved world · Day " + (sv.day || 1) + " · " + n + " block" + (n === 1 ? "" : "s") + " changed";
      if (sv.adv && sv.adv.length) line += " · " + sv.adv.length + " advancements";
      if (best && best.days > 0) line += "  ·  Best: Day " + best.days;
    } else {
      D.btnContinue.classList.add("hidden");
      line = (best && best.days > 0) ? "Best trail: Day " + best.days + " · " + best.mined + " blocks mined. No saved world yet." : "A fresh island is waiting. Nothing is saved yet.";
    }
    D.titleSaveLine.textContent = line;
    if (D.titleSeed) D.titleSeed.innerHTML = "ISLAND SEED <b>" + (world ? world.seed >>> 0 : 0) + "</b>";
  }
  function resetPlayerAtSpawn() {
    player.x = world.spawn.x; player.y = world.spawn.y; player.z = world.spawn.z; player.vx = player.vy = player.vz = 0; player.yaw = -0.32; player.pitch = -0.05;
    player.onGround = false; player.inWater = false; player.eyeInWater = false; player.inLava = false; player.hp = MAX_HP; player.hunger = MAX_HUNGER; player.breath = MAX_BREATH; player.xp = 0; player.level = 0; player.burnT = 0; player.flying = false; player.spawn = null;
    player.hurtT = 0; player.iframe = 0; player.regenAcc = 0; player.stepDist = 0; player.bobT = 0; player.moving = 0; player.coyote = 0; player.jumpQ = 0; player.flash = 0; player.shake = 0; player.fallStart = null;
  }
  function resetNewState() {
    inv = {}; hotbar = [null, null, null, null, null, null, null, null, null]; sel = 0; stats = { mined: 0, placed: 0, kills: 0 };
    flags = { wood: false, craftedBench: false, craftedPick: false, torched: false, survivedNight: false, iron: false, ember: false, void: false, dragon: false, bench: false, night: false, bronze: false, steel: false, hydraDead: false };
    armor = { head: null, chest: null, legs: null, feet: null }; armorDur = { head: 0, chest: 0, legs: 0, feet: 0 }; toolUse = {}; chests = {}; adv = {}; smelts = []; openChest = null; dragon = null; victoryT = -1; lastOverworld = null; portalT = 0; portalCd = 0; deathCause = "";
    day = 1; dayTime = 0.08; lastNightFlag = false; spawnTimer = 1.6; target = null; mining = { key: "", progress: 0, time: 1, block: 0 }; crackStage = 0;
    stationMode = "craft"; tradeOpen = null; enchOffers = { key: "", list: [] }; brews = []; enchants = {}; mech = { pistons: {}, powerDoors: {}, extended: {}, pushed: {} }; activePlate = null;
    stopFishing(false); player.fx = { strength: 0, swift: 0, fireres: 0, breath: 0, regen: 0, haste: 0, nightsight: 0 }; rainOn = false; rainDay = -1; if (rainMesh) rainMesh.visible = false; audio.setRain(false);
    resetPlayerAtSpawn(); clearMobs(true); clearProjectiles(); clearParticles(); clearFloatTexts(); viewKey = ""; viewItem = null;
    if (viewRoot) { while (viewRoot.children.length) viewRoot.remove(viewRoot.children[0]); }
    document.body.classList.remove("dim-ember", "dim-void");
  }
  function applySave(sv) {
    inv = {}; armor = { head: null, chest: null, legs: null, feet: null }; armorDur = { head: 0, chest: 0, legs: 0, feet: 0 }; toolUse = {}; adv = {}; smelts = []; chests = (sv.chests && typeof sv.chests === "object") ? sv.chests : {};
    for (var k in sv.inv) { var n = Math.floor(Number(sv.inv[k])); if (ITEMS[k] && n > 0) inv[k] = n; }
    hotbar = [null, null, null, null, null, null, null, null, null];
    if (Array.isArray(sv.hotbar)) for (var i = 0; i < 9; i++) { var id = sv.hotbar[i]; if (id && ITEMS[id] && (inv[id] > 0 || ITEMS[id].tool || ITEMS[id].rod)) hotbar[i] = id; }
    sel = clamp(Math.floor(Number(sv.sel) || 0), 0, 8);
    if (sv.armor) for (var ai = 0; ai < ARMOR_ORDER.length; ai++) { var sl = ARMOR_ORDER[ai], aid = sv.armor[sl]; if (aid && ITEMS[aid] && ITEMS[aid].armor) { armor[sl] = aid; armorDur[sl] = (sv.armorDur && isFinite(sv.armorDur[sl])) ? sv.armorDur[sl] : ITEMS[aid].dur; } }
    if (sv.toolUse) for (var tk in sv.toolUse) if (ITEMS[tk] && isFinite(sv.toolUse[tk])) toolUse[tk] = sv.toolUse[tk];
    if (Array.isArray(sv.adv)) for (var a = 0; a < sv.adv.length; a++) if (ADV_BY_ID[sv.adv[a]]) adv[sv.adv[a]] = true;
    else if (sv.adv && typeof sv.adv === "object") for (var ak in sv.adv) if (sv.adv[ak] && ADV_BY_ID[ak]) adv[ak] = true;
    stats = { mined: Math.max(0, Math.floor((sv.stats && sv.stats.mined) || 0)), placed: Math.max(0, Math.floor((sv.stats && sv.stats.placed) || 0)), kills: Math.max(0, Math.floor((sv.stats && sv.stats.kills) || 0)) };
    flags = { wood: !!(sv.flags && sv.flags.wood), craftedBench: !!(sv.flags && sv.flags.craftedBench), craftedPick: !!(sv.flags && sv.flags.craftedPick), torched: !!(sv.flags && sv.flags.torched), survivedNight: !!(sv.flags && sv.flags.survivedNight), iron: !!(sv.flags && sv.flags.iron), ember: !!(sv.flags && sv.flags.ember), void: !!(sv.flags && sv.flags.void), dragon: !!(sv.flags && sv.flags.dragon), bench: !!(sv.flags && sv.flags.bench), night: !!(sv.flags && sv.flags.night), bronze: !!(sv.flags && sv.flags.bronze), steel: !!(sv.flags && sv.flags.steel), hydraDead: !!(sv.flags && sv.flags.hydraDead) };
    worldMode = sv.worldMode === "creative" ? "creative" : "survival";
    day = Math.max(1, Math.floor(Number(sv.day) || 1)); dayTime = clamp(Number(sv.dayTime) || 0, 0, 0.9999);
    resetPlayerAtSpawn();
    var sp = sv.player;
    if (sp && isFinite(sp.x) && isFinite(sp.y) && isFinite(sp.z)) {
      player.x = sp.x; player.y = sp.y; player.z = sp.z; player.yaw = isFinite(sp.yaw) ? sp.yaw : -0.32; player.pitch = clamp(isFinite(sp.pitch) ? sp.pitch : -0.06, -1.52, 1.52);
      if (isFinite(sp.hp) && sp.hp > 0) player.hp = clamp(sp.hp, 1, MAX_HP);
      if (isFinite(sp.hunger)) player.hunger = clamp(sp.hunger, 0, MAX_HUNGER);
      if (isFinite(sp.breath)) player.breath = clamp(sp.breath, 0, MAX_BREATH);
      if (isFinite(sp.xp)) player.xp = Math.max(0, sp.xp); if (isFinite(sp.level)) player.level = Math.max(0, Math.floor(sp.level));
      if (sp.spawn && isFinite(sp.spawn.x) && isFinite(sp.spawn.y) && isFinite(sp.spawn.z)) player.spawn = { x: sp.spawn.x, y: sp.spawn.y, z: sp.spawn.z };
      player.flying = !!sp.flying && worldMode === "creative";
    }
    if (Array.isArray(sv.smelts)) smelts = sv.smelts.filter(function (s) { return s && ITEMS[s.out] && isFinite(s.t); });
    lastOverworld = sv.lastOverworld || null;
    enchants = {}; if (sv.enchants && typeof sv.enchants === "object") for (var ek in sv.enchants) { if (!ITEMS[ek] || !sv.enchants[ek]) continue; var eio = {}; for (var ekk in sv.enchants[ek]) if (ENCH_DEFS[ekk] && sv.enchants[ek][ekk] > 0) eio[ekk] = clamp(Math.floor(sv.enchants[ek][ekk]), 1, ENCH_DEFS[ekk].max); if (Object.keys(eio).length) enchants[ek] = eio; }
    brews = Array.isArray(sv.brews) ? sv.brews.filter(function (b) { return b && ITEMS[b.out] && isFinite(b.t); }) : [];
    mech = { pistons: (sv.mech && sv.mech.pistons) || {}, powerDoors: {}, extended: {}, pushed: (sv.mech && sv.mech.pushed) || {} };
    stationMode = "craft"; tradeOpen = null; activePlate = null;
    player.fx = { strength: 0, swift: 0, fireres: 0, breath: 0, regen: 0, haste: 0, nightsight: 0 }; if (sv.fx && typeof sv.fx === "object") for (var fk2 in player.fx) if (isFinite(sv.fx[fk2]) && sv.fx[fk2] > 0) player.fx[fk2] = sv.fx[fk2];
    rainOn = !!sv.raining; rainDay = day; if (rainMesh) rainMesh.visible = false;
    if (sv.v === 2 && sv.dim && sv.dim !== "overworld") {
      ensureDim(sv.dim); mountWorld(dims[sv.dim]);
      if (sv.dim === "void" && !flags.dragonDead) spawnDragon();
    }
    if (collidesAt(player.x, player.y, player.z) || collidesAt(player.x, player.y + 1, player.z)) {
      var gyS = WD.groundY(world, Math.floor(player.x), Math.floor(player.z));
      if (gyS >= 0) player.y = gyS + 1.02;
    }
    lastNightFlag = nightNow(); spawnTimer = 1.9; target = null; mining = { key: "", progress: 0, time: 1, block: 0 }; crackStage = 0;
    clearMobs(true); clearProjectiles(); clearParticles(); clearFloatTexts(); viewKey = ""; viewItem = null; if (viewRoot) { while (viewRoot.children.length) viewRoot.remove(viewRoot.children[0]); }
  }
  function showLoader(text) { clearTimeout(loaderTimer); D.loaderTxt.textContent = text || "Shaping the island…"; D.loader.classList.remove("hidden", "gone"); }
  function hideLoader() { D.loader.classList.add("gone"); clearTimeout(loaderTimer); loaderTimer = setTimeout(function () { D.loader.classList.add("hidden"); }, 460); }

  /* ---------------------------------------------------------------- game flow */
  function startIntro(isNew) {
    intro.active = true; intro.t = 0; intro.dur = isNew ? 2.8 : 2.2; intro.isNew = !!isNew;
    mode = "intro";
    D.titleScreen.classList.add("hidden"); D.howScreen.classList.add("hidden"); D.pauseScreen.classList.add("hidden"); D.invScreen.classList.add("hidden"); D.deadScreen.classList.add("hidden");
    D.hud.classList.add("hidden"); D.touchUI.classList.add("hidden"); floatLayer.style.display = "none"; document.body.classList.remove("inv-open");
    if (viewRoot) viewRoot.visible = false;
    D.introKicker.textContent = isNew ? "A FRESH ISLAND" : ("DAY " + day + " · YOUR ISLAND");
    D.introTitle.textContent = isNew ? "DAY 1" : ("DAY " + day);
    D.introSub.textContent = isNew ? "Break the crust. Raise a world. Stay alive until dawn." : "Pick up where you left off.";
    D.introCard.classList.remove("hidden");
    player.eyeInWater = false; D.waterTint.classList.remove("on");
    audio.resetMusic(); audio.sfx(isNew ? "respawn" : "click");
  }
  function skipIntro() { if (mode === "intro" && intro.active) finishIntro(); }
  function finishIntro() {
    if (!intro.active) return;
    intro.active = false; D.introCard.classList.add("hidden");
    enterPlaying(intro.isNew); saveGame();
  }
  function updateIntro(dt) {
    intro.t += dt;
    var k = clamp(intro.t / intro.dur, 0, 1);
    var e = k * k * k * (k * (k * 6 - 15) + 10); /* smootherstep: slow start, soft landing */
    var sp = world.spawn, ex = player.x, ey = player.y + EYE, ez = player.z;
    var sx = sp.x + 10, sy = sp.y + 29, sz = sp.z + 18;
    var px = lerp(sx, ex, e), py = lerp(sy, ey, Math.pow(e, 1.18)), pz = lerp(sz, ez, e);
    var yaw = lerp(-0.95, player.yaw, e), pitch = lerp(-0.62, player.pitch, Math.pow(e, 1.35));
    camera.position.set(px, py + Math.sin(k * Math.PI) * 0.6, pz);
    camera.rotation.order = "YXZ";
    camera.rotation.set(pitch, yaw, Math.sin(k * Math.PI) * -0.05);
    camera.fov = lerp(62, 74, e); camera.updateProjectionMatrix();
    if (intro.t >= intro.dur) finishIntro();
  }
  function enterPlaying(isNew) {
    mode = "playing"; D.titleScreen.classList.add("hidden"); D.howScreen.classList.add("hidden"); D.pauseScreen.classList.add("hidden"); D.invScreen.classList.add("hidden"); D.deadScreen.classList.add("hidden"); if (D.introCard) D.introCard.classList.add("hidden");
    if (D.newScreen) D.newScreen.classList.add("hidden"); if (D.winScreen) D.winScreen.classList.add("hidden");
    document.body.classList.remove("inv-open"); document.body.classList.toggle("creative", worldMode === "creative");
    D.hud.classList.remove("hidden"); floatLayer.style.display = "";
    if (IS_TOUCH) D.touchUI.classList.remove("hidden"); else D.touchUI.classList.add("hidden");
    if (D.tFly) D.tFly.style.display = (IS_TOUCH && worldMode === "creative") ? "grid" : "none";
    camera.rotation.order = "YXZ"; camera.fov = 74; camera.updateProjectionMatrix();
    player.eyeInWater = false; D.waterTint.classList.remove("on"); D.hurtFlash.style.opacity = "0"; D.sunWash.style.opacity = "0";
    refreshHotbar(); refreshViewItem(true); updateHearts(); updateGuide(); updateClockUI(true); updateVitals(); refreshAdv();
    if (dimName === "overworld" && mobs.length === 0) seedPassives();
    if (D.bossBar) D.bossBar.classList.toggle("hidden", !(dragon && dimName === "void"));
    lastNightFlag = nightNow(); spawnTimer = 1.4; saveTimer = 0; hideBanner(); updateTargetVisuals(); updateMouseHint();
    if (isNew) showBanner(worldMode === "creative" ? "CREATIVE MODE" : "A FRESH ISLAND", worldMode === "creative" ? "Build without limits" : "Day 1 begins", 3.4);
    audio.resetMusic();
    try { if (!IS_TOUCH) D.canvas.focus({ preventScroll: true }); } catch (e) {}
  }
  function hideAllScreensForLoad() {
    D.titleScreen.classList.add("hidden"); D.pauseScreen.classList.add("hidden"); D.deadScreen.classList.add("hidden"); D.invScreen.classList.add("hidden"); D.howScreen.classList.add("hidden"); D.hud.classList.add("hidden"); D.touchUI.classList.add("hidden"); floatLayer.style.display = "none";
    if (D.newScreen) D.newScreen.classList.add("hidden"); if (D.advScreen) D.advScreen.classList.add("hidden"); if (D.winScreen) D.winScreen.classList.add("hidden");
    document.body.classList.remove("inv-open", "creative", "dim-ember", "dim-void");
    if (D.hunger) D.hunger.style.display = "";
    if (D.tFly) D.tFly.style.display = "none";
  }
  function startNewWorld(seed, skipIntroFlag, modeSel) {
    if (mode === "loading") return;
    var sd = (typeof seed === "number" && isFinite(seed)) ? (seed >>> 0) : (((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1); if (!sd) sd = 1;
    worldMode = modeSel === "creative" ? "creative" : "survival";
    mode = "loading"; audio.unlock(); releaseLock(); lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; touch.jump = false; mouseMask = 0;
    hideAllScreensForLoad(); showLoader("Shaping a new island…");
    setTimeout(function () {
      try { buildWorld(sd, null); resetNewState(); hideLoader(); if (skipIntroFlag) { enterPlaying(true); saveGame(); } else { startIntro(true); } }
      catch (err) { console.error(err); hideLoader(); mode = "title"; D.titleScreen.classList.remove("hidden"); refreshTitleUI(); }
    }, 45);
  }
  function continueGame(skipIntroFlag) {
    var sv = readSave(); if (!sv) { audio.sfx("error"); return; } if (mode === "loading") return;
    mode = "loading"; audio.unlock(); releaseLock(); lmb = false; mouseDown = false; keys = {}; mouseMask = 0;
    hideAllScreensForLoad(); showLoader("Unpacking your world…");
    setTimeout(function () {
      try {
        buildWorld(sv.seed >>> 0, (sv.v === 2 && sv.dims) ? sv.dims : sv.edits);
        applySave(sv); hideLoader();
        if (skipIntroFlag) enterPlaying(false); else startIntro(false);
      }
      catch (err) { console.error(err); hideLoader(); mode = "title"; D.titleScreen.classList.remove("hidden"); refreshTitleUI(); }
    }, 45);
  }
  function openNewScreen() {
    if (!D.newScreen) return;
    newMode = "survival"; syncModeCards(); D.seedInput.value = "";
    D.titleScreen.classList.add("hidden"); D.pauseScreen.classList.add("hidden"); D.newScreen.classList.remove("hidden"); audio.sfx("click");
  }
  function syncModeCards() {
    if (D.modeSurvival) D.modeSurvival.classList.toggle("on", newMode !== "creative");
    if (D.modeCreative) D.modeCreative.classList.toggle("on", newMode === "creative");
  }
  function closeNewScreen() { D.newScreen.classList.add("hidden"); D.titleScreen.classList.remove("hidden"); audio.sfx("click"); }
  function startFromNewScreen() {
    var raw = String(D.seedInput.value || "").trim(), sd;
    if (/^-?\d+$/.test(raw)) sd = (parseInt(raw, 10) >>> 0) || 1;
    else if (raw) { sd = 2166136261; for (var i = 0; i < raw.length; i++) { sd ^= raw.charCodeAt(i); sd = Math.imul(sd, 16777619); } sd = (sd >>> 0) || 1; }
    D.newScreen.classList.add("hidden");
    startNewWorld(sd, false, newMode);
  }
  function pauseGame() {
    if (mode !== "playing") return;
    mode = "paused"; lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; mouseMask = 0; player.jumpQ = 0; stopFishing(false);
    updateTargetVisuals(); releaseLock(); hideBanner();
    D.hud.classList.add("hidden"); D.touchUI.classList.add("hidden"); floatLayer.style.display = "none"; D.mouseHint.classList.add("hidden");
    D.pauseDay.textContent = "Day " + day; D.pauseMined.textContent = String(stats.mined); D.pausePlaced.textContent = String(stats.placed);
    D.qualityBtn.textContent = "Quality: " + (quality === "high" ? "High" : "Low");
    if (D.pauseModeBtn) D.pauseModeBtn.textContent = "Game Mode: " + (worldMode === "creative" ? "Creative" : "Survival");
    if (D.pauseAdvBtn) D.pauseAdvBtn.textContent = "Advancements · " + advCount() + "/" + ADV_LIST.length;
    D.pauseTag.textContent = dimName === "ember" ? "The Emberdepths hold their breath." : dimName === "void" ? "The Pale Void waits in silence." : "The island waits. The sun will not move until you do.";
    D.pauseScreen.classList.remove("hidden"); saveGame(); audio.sfx("click");
  }
  function toggleMode() {
    worldMode = worldMode === "creative" ? "survival" : "creative";
    if (worldMode !== "creative") player.flying = false;
    player.fallStart = null;
    document.body.classList.toggle("creative", worldMode === "creative");
    if (D.creativeGrid) D.creativeGrid.removeAttribute("data-built");
    if (D.tFly) D.tFly.style.display = (IS_TOUCH && worldMode === "creative") ? "grid" : "none";
    if (D.pauseModeBtn) D.pauseModeBtn.textContent = "Game Mode: " + (worldMode === "creative" ? "Creative" : "Survival");
    updateVitals(); refreshHotbar(); if (mode === "inventory") refreshInventory();
    feedText("Game mode: " + (worldMode === "creative" ? "Creative" : "Survival"), ""); audio.sfx("click"); saveTimer = Math.max(saveTimer, 2);
  }
  function toggleFly() {
    if (worldMode !== "creative") return;
    player.flying = !player.flying; player.fallStart = null; if (player.flying) player.vy = 2.0;
    feedText(player.flying ? "Flying" : "Walking", ""); audio.sfx("select");
  }
  function resumeGame() {
    if (mode !== "paused") return;
    mode = "playing"; D.pauseScreen.classList.add("hidden"); D.howScreen.classList.add("hidden"); D.advScreen.classList.add("hidden"); D.hud.classList.remove("hidden"); floatLayer.style.display = ""; if (IS_TOUCH) D.touchUI.classList.remove("hidden");
    if (D.bossBar) D.bossBar.classList.toggle("hidden", !(dragon && dimName === "void"));
    D.hurtFlash.style.opacity = clamp(player.flash, 0, 1).toFixed(2);
    audio.unlock(); audio.sfx("click"); lastFrameT = nowMs(); refreshViewItem(false); updateMouseHint();
    try { D.canvas.focus({ preventScroll: true }); } catch (e) {}
  }
  function quitToTitle(fromDead) {
    if (mode === "title" || mode === "loading") return;
    if (!fromDead) saveGame();
    if (dimName !== "overworld") { ensureDim("overworld"); removeDragon(); mountWorld(dims.overworld); }
    mode = "title"; lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; touch.jump = false; mouseMask = 0; player.vx = player.vy = player.vz = 0; stopFishing(false); tradeOpen = null; if (D.tradeScreen) D.tradeScreen.classList.add("hidden");
    releaseLock(); hideBanner(); clearFloatTexts(); clearProjectiles(); clearMobs(true);
    D.pauseScreen.classList.add("hidden"); D.invScreen.classList.add("hidden"); D.deadScreen.classList.add("hidden"); D.howScreen.classList.add("hidden"); D.hud.classList.add("hidden"); D.touchUI.classList.add("hidden");
    if (D.newScreen) D.newScreen.classList.add("hidden"); if (D.advScreen) D.advScreen.classList.add("hidden"); if (D.winScreen) D.winScreen.classList.add("hidden"); if (D.bossBar) D.bossBar.classList.add("hidden");
    if (D.introCard) D.introCard.classList.add("hidden"); intro.active = false;
    if (D.hunger) D.hunger.style.display = "";
    D.titleScreen.classList.remove("hidden"); floatLayer.style.display = "none"; document.body.classList.remove("inv-open", "creative", "dim-ember", "dim-void");
    if (selBox) { selBox.visible = false; ghostBox.visible = false; crackMesh.visible = false; }
    viewRoot.visible = false; audio.resetMusic(); refreshTitleUI(); titleAngle = 1.12; updateMouseHint();
  }
  function openHow(from) { howReturn = from; if (from === "pause") D.pauseScreen.classList.add("hidden"); D.howScreen.classList.remove("hidden"); audio.sfx("click"); }
  function closeHow() { D.howScreen.classList.add("hidden"); if (howReturn === "pause") D.pauseScreen.classList.remove("hidden"); else D.titleScreen.classList.remove("hidden"); audio.sfx("click"); }
  function openAdv() { refreshAdv(); D.advScreen.classList.remove("hidden"); audio.sfx("click"); }
  function closeAdv() { D.advScreen.classList.add("hidden"); audio.sfx("click"); }
  function showWin() {
    if (mode !== "playing") return;
    mode = "win"; lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; touch.jump = false; player.vx = player.vz = 0; stopFishing(false);
    releaseLock(); hideBanner(); updateTargetVisuals();
    D.winDays.textContent = String(day); D.winMined.textContent = String(stats.mined); D.winKills.textContent = String(stats.kills); D.winAdv.textContent = advCount() + "/" + ADV_LIST.length;
    D.hud.classList.add("hidden"); D.touchUI.classList.add("hidden"); floatLayer.style.display = "none";
    if (D.bossBar) D.bossBar.classList.add("hidden");
    D.winScreen.classList.remove("hidden"); audio.sfx("win"); saveGame();
  }
  function hideWin() {
    if (mode !== "win") return;
    mode = "playing"; D.winScreen.classList.add("hidden"); D.hud.classList.remove("hidden"); floatLayer.style.display = ""; if (IS_TOUCH) D.touchUI.classList.remove("hidden");
    updateMouseHint(); lastFrameT = nowMs(); audio.sfx("click");
    try { D.canvas.focus({ preventScroll: true }); } catch (e) {}
  }
  function onEnterDimension(name) {
    if (name === "ember") { addAdv("ember"); showBanner("EMBERDEPTHS", "Lava, cinder and the fortress bridge", 3.6); }
    else if (name === "void") { addAdv("void"); showBanner("THE PALE VOID", "Break the crystals and defeat the Pale Wyrm", 3.8); if (!flags.dragonDead) spawnDragon(); }
    updateVitals();
    if (D.tFly) D.tFly.style.display = (IS_TOUCH && worldMode === "creative") ? "grid" : "none";
  }
  function travelTo(name, pos, yaw) {
    if (mode !== "playing" && mode !== "inventory" && mode !== "paused") return;
    if (mode === "inventory") { document.body.classList.remove("inv-open"); D.invScreen.classList.add("hidden"); openChest = null; }
    if (mode === "paused") D.pauseScreen.classList.add("hidden");
    mode = "loading"; lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; touch.jump = false; mouseMask = 0; player.jumpQ = 0; stopFishing(false);
    releaseLock(); hideBanner(); updateTargetVisuals(); clearProjectiles(); clearMobs(true);
    showLoader(name === "ember" ? "Descending into the Emberdepths…" : name === "void" ? "Stepping into the Pale Void…" : "Returning to the surface…");
    setTimeout(function () {
      try {
        if (name === "overworld" && dimName !== "overworld") removeDragon();
        ensureDim(name); mountWorld(dims[name]);
        player.x = pos.x; player.y = pos.y; player.z = pos.z; player.vx = player.vy = player.vz = 0; player.yaw = yaw == null ? 0 : yaw; player.pitch = -0.05; player.onGround = false; player.fallStart = null; player.iframe = 1.0; portalT = 0; portalCd = name === "overworld" ? 2.4 : 0.8;
        if (collidesAt(player.x, player.y, player.z)) { var gyT = WD.groundY(world, Math.floor(player.x), Math.floor(player.z)); if (gyT >= 0) player.y = gyT + 1.02; }
        clearParticles(); clearFloatTexts(); hideLoader();
        enterPlaying(false); onEnterDimension(name); saveGame();
      } catch (err) { console.error(err); hideLoader(); mode = "playing"; D.hud.classList.remove("hidden"); }
    }, 60);
  }
  function usePortal(kind) {
    audio.sfx("portal_enter");
    if (kind === "ember") {
      if (dimName === "overworld") {
        lastOverworld = { x: player.x, y: player.y, z: player.z, yaw: player.yaw };
        var ew = ensureDim("ember"), esp = ew.spawn;
        travelTo("ember", { x: esp.x, y: esp.y, z: esp.z }, Math.PI);
      } else if (dimName === "ember") {
        var back = lastOverworld || { x: dims.overworld.spawn.x, y: dims.overworld.spawn.y, z: dims.overworld.spawn.z, yaw: -0.32 };
        travelTo("overworld", { x: back.x, y: back.y, z: back.z }, back.yaw == null ? -0.32 : back.yaw);
      }
    } else if (kind === "void") {
      if (dimName === "overworld") {
        lastOverworld = { x: player.x, y: player.y, z: player.z, yaw: player.yaw };
        var vw = ensureDim("void"), vsp = vw.spawn;
        travelTo("void", { x: vsp.x, y: vsp.y, z: vsp.z }, 0);
      } else if (dimName === "void") {
        var sh = dims.overworld && dims.overworld.shrine;
        var target = sh ? { x: sh.x + 0.5, y: sh.y + 1.02, z: sh.z + 2.5 } : { x: dims.overworld.spawn.x, y: dims.overworld.spawn.y, z: dims.overworld.spawn.z };
        travelTo("overworld", target, 0);
      }
    }
  }
  function openInventory() {
    if (mode !== "playing") return;
    stopFishing(false);
    stationMode = "craft"; if (craftFilter === "enchant") craftFilter = "all";
    mode = "inventory"; openChest = null; lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; mouseMask = 0; player.jumpQ = 0;
    updateTargetVisuals(); document.body.classList.add("inv-open"); refreshInventory(); D.invScreen.classList.remove("hidden"); hideBanner(); D.mouseHint.classList.add("hidden");
    releaseLock(); audio.sfx("click");
  }
  function closeInventory() {
    if (mode !== "inventory") return;
    mode = "playing"; openChest = null; stationMode = "craft"; if (craftFilter === "enchant") craftFilter = "all";
    document.body.classList.remove("inv-open"); D.invScreen.classList.add("hidden"); audio.sfx("click"); lastFrameT = nowMs();
    refreshHotbar(); refreshViewItem(false); updateMouseHint(); updateVitals(); saveGame();
    try { D.canvas.focus({ preventScroll: true }); } catch (e) {}
  }
  function updateMouseHint() { var want = mode === "playing" && !IS_TOUCH && !isLocked; D.mouseHint.classList.toggle("hidden", !want); if (want) D.mouseHint.textContent = "Click the world to look & mine"; }

  /* ---------------------------------------------------------------- the day cycle */
  function updateClock(dt) {
    dayTime += dt / DAY_LENGTH;
    if (dayTime >= 1) {
      dayTime -= 1; day++; flags.survivedNight = true; addAdv("night"); updateGuide(); lastNightFlag = false;
      clearMobs(false); showBanner("MORNING BREAKS", "You made it to Day " + day, 3.8); audio.sfx("dawn"); saveGame();
    } else if (dayTime >= 0.5 && !lastNightFlag) {
      lastNightFlag = true; showBanner("NIGHT FALLS", dimName === "ember" ? "The Emberdepths stir" : "Night creatures are waking", 3.4); audio.sfx("night"); spawnTimer = 1.05;
    }
    updateClockUI(false);
  }
  function updateClockUI(force) {
    var cur = (6 + dayTime * 24) % 24, hh = Math.floor(cur), mm = Math.floor((cur - hh) * 60), str = (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm;
    if (force || str !== lastClockStr) { lastClockStr = str; D.clockTime.textContent = str; }
    var badge = "DAY " + day; if (force || badge !== lastDayBadge) { lastDayBadge = badge; D.dayBadge.textContent = badge; }
    var phase = (hh >= 6 && hh < 12) ? "MORNING" : (hh >= 12 && hh < 17) ? "AFTERNOON" : (hh >= 17 && hh < 20) ? "DUSK" : "NIGHT";
    if (D.phaseTxt.textContent !== phase) D.phaseTxt.textContent = phase;
    D.dayCard.classList.toggle("night", nightNow());
  }

  /* ---------------------------------------------------------------- pointer lock and input */
  var mouseMask = 0, lastFrameT = performance.now(), lockIgnoreUntil = 0, lockPauseAt = -1e9, perfAcc = 0, perfFrames = 0, perfDropped = false, lastRenderInfo = { calls: 0, triangles: 0, points: 0 };
  function requestLock() {
    if (IS_TOUCH) return;
    try { var p = D.canvas.requestPointerLock(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }
  function releaseLock() {
    ignoreLockLoss = true;
    try { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } catch (e) {}
    /* a lock request sent in the same click may resolve a moment later: drop it once the panel is up */
    setTimeout(function () { if (document.pointerLockElement === D.canvas && mode !== "playing") { try { document.exitPointerLock(); } catch (e) {} } }, 70);
    setTimeout(function () { ignoreLockLoss = false; }, 140);
  }
  function onLockChange() {
    var was = isLocked, lockedNow = document.pointerLockElement === D.canvas;
    if (lockedNow && mode !== "playing") {
      isLocked = false; D.canvas.style.cursor = "crosshair"; ignoreLockLoss = true;
      try { document.exitPointerLock(); } catch (e) {}
      setTimeout(function () { ignoreLockLoss = false; }, 90);
      updateMouseHint(); return;
    }
    isLocked = lockedNow; D.canvas.style.cursor = isLocked ? "none" : "crosshair";
    if (isLocked) {
      drag = null; dragButton = -1; pendMine = false; lockIgnoreUntil = nowMs() + 140;
      if (mouseMask & 1) { lmb = true; mouseDown = true; }
    } else {
      lmb = false; drag = null; dragButton = -1; pendMine = false;
      if (was && mode === "playing" && !ignoreLockLoss) { lockPauseAt = nowMs(); pauseGame(); }
    }
    updateMouseHint();
  }
  function onCanvasPointerDown(e) {
    if (mode === "intro") { e.preventDefault(); if (intro.t > 0.2) skipIntro(); return; }
    if (e.pointerType === "touch") {
      if (mode !== "playing") return; e.preventDefault(); audio.unlock();
      touch.lookId = e.pointerId; touch.lookX = e.clientX; touch.lookY = e.clientY;
      try { D.canvas.setPointerCapture(e.pointerId); } catch (x) {}
      return;
    }
    if (mode !== "playing") return;
    e.preventDefault(); audio.unlock();
    if (e.button === 0) mouseMask |= 1; else if (e.button === 2) mouseMask |= 4;
    if (isLocked) {
      if (e.button === 0) { lmb = true; mouseDown = true; tryMeleeAttack(); }
      else if (e.button === 2) { tryPlace(); }
      return;
    }
    requestLock();
    if (e.button === 0 || e.button === 2) {
      drag = { x: e.clientX, y: e.clientY, moved: 0 }; dragButton = e.button; mouseDown = true; downT = nowMs();
      if (e.button === 0) pendMine = true; else tryPlace();
    }
    try { D.canvas.setPointerCapture(e.pointerId); } catch (x) {}
  }
  function onPointerMove(e) {
    if (e.pointerType === "touch") {
      if (touch.lookId === e.pointerId && mode === "playing") {
        e.preventDefault(); var dx = e.clientX - touch.lookX, dy = e.clientY - touch.lookY; touch.lookX = e.clientX; touch.lookY = e.clientY;
        applyLook(dx * 1.7, dy * 1.7, 1);
      }
      return;
    }
    if (mode === "playing" && drag && !isLocked) {
      var mx = e.clientX - drag.x, my = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(mx) + Math.abs(my); applyLook(mx, my, 1);
    }
  }
  function onMouseMove(e) {
    if (mode !== "playing" || !isLocked || nowMs() < lockIgnoreUntil) return;
    var mx = e.movementX || 0, my = e.movementY || 0;
    api.lastMove = [mx, my, Math.round(nowMs())];
    /* the browser can deliver one big captured-cursor jump just after locking: ignore it for a moment */
    if (nowMs() < lockIgnoreUntil + 350 && (Math.abs(mx) > 180 || Math.abs(my) > 180)) return;
    if (Math.abs(mx) > 260 || Math.abs(my) > 260) return;
    applyLook(mx, my, 1);
  }
  function onPointerUp(e) {
    if (e.pointerType === "touch") { if (touch.lookId === e.pointerId) touch.lookId = null; return; }
    if (e.button === 0) mouseMask &= ~1; else if (e.button === 2) mouseMask &= ~4; else if (e.type === "pointercancel") mouseMask = 0;
    if (e.button === 0 || e.type === "pointercancel") { lmb = false; mouseDown = false; pendMine = false; }
    if (!isLocked) { drag = null; dragButton = -1; }
  }
  function onKeyDown(e) {
    if (mode === "intro") { if (e.code === "Space" || e.code === "Enter" || e.code === "Escape") { e.preventDefault(); if (!e.repeat && intro.t > 0.2) skipIntro(); } return; }
    if (e.code === "Tab") {
      if (mode === "trade") { e.preventDefault(); if (!e.repeat) closeTrade(); return; }
      if (mode === "playing" || mode === "inventory") { e.preventDefault(); if (!e.repeat) { if (mode === "playing") openInventory(); else closeInventory(); } }
      return;
    }
    if (mode === "trade") { if (e.code === "KeyE" || e.code === "Escape") { e.preventDefault(); if (!e.repeat) closeTrade(); } return; }
    if (e.code === "Escape") {
      if (e.repeat) return;
      if (!D.howScreen.classList.contains("hidden")) { e.preventDefault(); closeHow(); return; }
      if (mode === "playing") { e.preventDefault(); pauseGame(); return; }
      if (mode === "inventory") { e.preventDefault(); closeInventory(); return; }
      if (mode === "paused") { e.preventDefault(); if (nowMs() - lockPauseAt > 260) resumeGame(); return; }
      return;
    }
    if (e.code === "KeyP") {
      if (e.repeat) return;
      if (mode === "playing") { e.preventDefault(); pauseGame(); return; }
      if (mode === "paused") { e.preventDefault(); resumeGame(); return; }
      return;
    }
    if (mode === "inventory") {
      if (e.code === "KeyE") { e.preventDefault(); if (!e.repeat) closeInventory(); return; }
      if (/^Digit[1-9]$/.test(e.code)) { e.preventDefault(); selectSlot(parseInt(e.code.slice(5), 10) - 1); }
      return;
    }
    if (mode !== "playing") return;
    if (/^Digit[1-9]$/.test(e.code)) { e.preventDefault(); if (!e.repeat) selectSlot(parseInt(e.code.slice(5), 10) - 1); return; }
    if (e.code === "KeyE") { e.preventDefault(); if (!e.repeat) openInventory(); return; }
    if (e.code === "KeyF") { e.preventDefault(); if (!e.repeat) tryMeleeAttack(); return; }
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) {
        player.jumpQ = 0.14; keys.Space = true;
        if (worldMode === "creative") { var tapT = nowMs(); if (tapT - lastSpaceTap < 310) { toggleFly(); lastSpaceTap = 0; } else lastSpaceTap = tapT; }
      }
      return;
    }
    var used = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ShiftLeft: 1, ShiftRight: 1, ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 };
    if (used[e.code]) { e.preventDefault(); keys[e.code] = true; }
  }
  function onKeyUp(e) { keys[e.code] = false; }
  function clearInputs() { keys = {}; lmb = false; mouseDown = false; pendMine = false; mouseMask = 0; touch.moveX = 0; touch.moveY = 0; touch.jump = false; touch.mine = false; touch.stickId = null; touch.lookId = null; if (D.stickKnob) D.stickKnob.style.transform = "translate(0px,0px)"; }

  /* touch stick and action buttons */
  function moveStick(e) {
    var r = D.stickBase.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = e.clientX - cx, dy = e.clientY - cy, max = r.width * 0.36, d = Math.hypot(dx, dy);
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    D.stickKnob.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)"; touch.moveX = dx / max; touch.moveY = -dy / max;
  }
  function bindHoldButton(el, downFn, upFn) {
    if (!el) return;
    el.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); audio.unlock(); try { el.setPointerCapture(e.pointerId); } catch (x) {} el.classList.add("down"); downFn(e); });
    function up(e) { e.preventDefault(); el.classList.remove("down"); if (upFn) upFn(e); }
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("lostpointercapture", function () { el.classList.remove("down"); if (upFn) upFn({}); });
  }

  function setupUI() {
    if (IS_TOUCH) document.body.classList.add("touch");
    D.hearts.innerHTML = "";
    for (var i = 0; i < 10; i++) { var h = mk("span", "heart full", "♥"); D.hearts.appendChild(h); }
    D.hotbar.innerHTML = "";
    for (var s = 0; s < 9; s++) {
      (function (idx) {
        var b = mk("button", "slot empty", '<span class="num">' + (idx + 1) + '</span><img alt=""><span class="cnt"></span><span class="dur" style="display:none"><b></b></span>');
        b.type = "button"; b.setAttribute("data-slot", String(idx)); b.addEventListener("click", function (e) { e.stopPropagation(); selectSlot(idx); });
        D.hotbar.appendChild(b);
      })(s);
    }
    /* buttons */
    D.btnNew.addEventListener("click", function () { audio.unlock(); audio.sfx("click"); openNewScreen(); });
    D.btnContinue.addEventListener("click", function () { audio.unlock(); audio.sfx("click"); continueGame(); });
    D.btnHow.addEventListener("click", function () { openHow("title"); });
    D.titleMute.addEventListener("click", toggleMute); D.muteBtn.addEventListener("click", toggleMute);
    D.pauseBtn.addEventListener("click", function () { pauseGame(); });
    D.howClose.addEventListener("click", closeHow); D.howDone.addEventListener("click", closeHow);
    D.resumeBtn.addEventListener("click", resumeGame);
    D.pauseHowBtn.addEventListener("click", function () { openHow("pause"); });
    D.qualityBtn.addEventListener("click", toggleQuality);
    D.newFromPause.addEventListener("click", function () { audio.unlock(); audio.sfx("click"); openNewScreen(); });
    D.quitBtn.addEventListener("click", function () { quitToTitle(false); });
    D.invClose.addEventListener("click", closeInventory);
    D.respawnBtn.addEventListener("click", function () { audio.sfx("click"); respawn(); });
    D.deadQuitBtn.addEventListener("click", function () { quitToTitle(true); });
    D.packGrid.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".packItem") : null; if (!b) return; var id = b.getAttribute("data-item"); if (!ITEMS[id]) return;
      if (mode !== "inventory") return;
      if (ITEMS[id].armor) { equipArmor(id); return; }
      if (openChest && chests[openChest.key]) {
        var chs = chests[openChest.key], n = Math.min(getCount(id), 64);
        if (n <= 0) return;
        chs[id] = (chs[id] || 0) + n; removeItem(id, n); audio.sfx("select"); refreshInventory(); return;
      }
      hotbar[sel] = id; refreshHotbar(); refreshInventory(); showItemName(id); audio.sfx("select");
    });
    D.chestGrid.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".packItem") : null; if (!b || !openChest) return; var id = b.getAttribute("data-chest"); if (!ITEMS[id]) return;
      var chs = chests[openChest.key]; if (!chs || !(chs[id] > 0)) return;
      var n = chs[id]; delete chs[id]; addItem(id, n, true); feedItem(id, n); audio.sfx("pickup"); refreshInventory();
    });
    D.armorRow.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-unequip]") : null; if (!b) return; unequipArmor(b.getAttribute("data-unequip")); refreshInventory();
    });
    D.craftTabs.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".craftTab") : null; if (!b) return; craftFilter = b.getAttribute("data-tab"); stationMode = craftFilter === "enchant" ? "enchant" : "craft"; if (stationMode === "enchant") enchRoll++; audio.sfx("select"); refreshInventory();
    });
    D.creativeGrid.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".packItem") : null; if (!b || worldMode !== "creative") return; var id = b.getAttribute("data-give"); if (!ITEMS[id]) return;
      inv[id] = 64;
      if (ITEMS[id].armor) equipArmor(id); else hotbar[sel] = id;
      audio.sfx("pickup"); refreshHotbar(); refreshInventory(); refreshViewItem(false); showItemName(id);
    });
    D.craftList.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".recipe") : null; if (!b || b.disabled) return;
      var sid = b.getAttribute("data-smelt");
      if (sid) { for (var i = 0; i < SMELT.length; i++) if (SMELT[i].id === sid) { startSmelt(SMELT[i]); break; } return; }
      var bid = b.getAttribute("data-brew"); if (bid) { startBrew(bid); return; }
      var eid = b.getAttribute("data-enchant"); if (eid != null) { applyEnchantOffer(parseInt(eid, 10)); return; }
      var r = recipeById(b.getAttribute("data-recipe")); if (r) craft(r);
    });
    if (D.tradeList) D.tradeList.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".tradeRow") : null; if (!b || b.disabled) return; doTrade(parseInt(b.getAttribute("data-offer"), 10));
    });
    if (D.tradeClose) D.tradeClose.addEventListener("click", closeTrade);
    if (D.tradeDone) D.tradeDone.addEventListener("click", closeTrade);
    D.newClose.addEventListener("click", closeNewScreen); D.newCancel.addEventListener("click", closeNewScreen); D.newStart.addEventListener("click", startFromNewScreen);
    D.modeSurvival.addEventListener("click", function () { newMode = "survival"; syncModeCards(); audio.sfx("select"); });
    D.modeCreative.addEventListener("click", function () { newMode = "creative"; syncModeCards(); audio.sfx("select"); });
    D.pauseAdvBtn.addEventListener("click", openAdv); D.advClose.addEventListener("click", closeAdv); D.advDone.addEventListener("click", closeAdv);
    D.pauseModeBtn.addEventListener("click", toggleMode);
    D.winKeep.addEventListener("click", hideWin); D.winTitle.addEventListener("click", function () { D.winScreen.classList.add("hidden"); quitToTitle(false); });
    D.tFly.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); toggleFly(); });
    /* global audio unlock */
    window.addEventListener("pointerdown", function () { audio.unlock(); }, true);
    window.addEventListener("keydown", function () { audio.unlock(); }, true);
    /* mouse, touch and keyboard events */
    D.canvas.addEventListener("pointerdown", onCanvasPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    D.canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    D.app.addEventListener("wheel", function (e) { if (mode !== "playing") return; e.preventDefault(); selectSlot((sel + (e.deltaY > 0 ? 1 : -1) + 9) % 9); }, { passive: false });
    document.addEventListener("pointerlockchange", onLockChange);
    window.addEventListener("keydown", onKeyDown); window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", function () { clearInputs(); if (mode === "playing" && isLocked) { /* lock loss handles pause */ } });
    window.addEventListener("message", function (e) { if (e.data && typeof e.data.arcadeMute === "boolean") { audio.setMuted(e.data.arcadeMute); syncMuteUI(); } });
    document.addEventListener("visibilitychange", function () { if (document.hidden) { if (mode === "playing") pauseGame(); else if (mode === "paused" || mode === "inventory") saveGame(); } });
    window.addEventListener("pagehide", function () { if (mode === "playing" || mode === "paused" || mode === "inventory") saveGame(); try { if (audio.ctx && audio.ctx.state === "running") audio.ctx.suspend(); } catch (e) {} });
    /* touch controls */
    D.stickBase.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); audio.unlock(); touch.stickId = e.pointerId; try { D.stickBase.setPointerCapture(e.pointerId); } catch (x) {} moveStick(e); });
    window.addEventListener("pointermove", function (e) { if (touch.stickId === e.pointerId) { e.preventDefault(); moveStick(e); } });
    function endStick(e) { if (touch.stickId === e.pointerId) { touch.stickId = null; touch.moveX = 0; touch.moveY = 0; D.stickKnob.style.transform = "translate(0px,0px)"; } }
    window.addEventListener("pointerup", endStick); window.addEventListener("pointercancel", endStick);
    bindHoldButton(D.tMine, function () { touch.mine = true; }, function () { touch.mine = false; });
    bindHoldButton(D.tPlace, function () { tryPlace(); }, null);
    bindHoldButton(D.tJump, function () { touch.jump = true; player.jumpQ = 0.14; }, function () { touch.jump = false; });
    bindHoldButton(D.tInv, function () { openInventory(); }, null);
    syncMuteUI();
  }

  /* ---------------------------------------------------------------- frame loop and rendering */
  function updateChunkVisibility(cx, cy, cz) {
    if (!chunks.length) return;
    for (var i = 0; i < chunks.length; i++) {
      var ch = chunks[i]; if (!ch.opaque) continue;
      var mx = ch.cx * WD.CH + 8, mz = ch.cz * WD.CH + 8, dx = mx - cx, dz = mz - cz;
      var vis = quality !== "low" || (dx * dx + dz * dz) < 900;
      ch.opaque.visible = vis; if (ch.trans) ch.trans.visible = vis; if (ch.torch) ch.torch.visible = vis; if (ch.water) ch.water.visible = vis; if (ch.lava) ch.lava.visible = vis;
    }
  }
  function renderAll(showView) {
    if (!renderer || !scene || !camera) return;
    renderer.info.autoReset = false; renderer.info.reset();
    renderer.autoClear = true; renderer.render(scene, camera);
    lastRenderInfo = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points };
    if (showView && mode === "playing" && viewRoot && viewRoot.visible) {
      renderer.autoClear = false; renderer.clearDepth(); renderer.render(viewScene, viewCamera); renderer.autoClear = true;
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (!ready || !world) return;
    var rawDt = Math.max(0, (now - lastFrameT) / 1000), dt = Math.min(0.1, Math.max(0.0005, rawDt)); lastFrameT = now; worldTime += dt;
    if (matWater && matWater.map) { matWater.map.offset.x = (worldTime * 0.04) % 1; matWater.map.offset.y = (worldTime * 0.025) % 1; }
    updateWeather(dt);
    if (mode === "playing") {
      perfAcc += Math.min(1, Math.max(0.001, rawDt)); perfFrames++;
      if (perfAcc > 3.2) {
        var avgFps = perfFrames / perfAcc; perfAcc = 0; perfFrames = 0;
        if (!perfDropped && QS.get("adaptive") !== "0" && !QS.get("quality") && avgFps < 25 && quality === "high") { perfDropped = true; applyQuality("low"); }
      }
      updateClock(dt); updateLookKeys(dt); updatePlayerPhysics(dt);
      if (mode !== "playing") { if (viewRoot) viewRoot.visible = false; renderAll(false); return; }
      updateCameraPlay(dt); recalcTargetNow(); updateAction(dt); updateMobs(dt); updateBossBar(); updateProjectiles(dt); updateKegs(dt); updateVillagers(dt); updatePlates(dt); updateFishing(dt);
      if (mode !== "playing") { if (viewRoot) viewRoot.visible = false; floatLayer.style.display = "none"; renderAll(false); return; }
      updateDragon(dt); updateSmelting(dt); updateBrewing(dt);
      if (mode !== "playing") { if (viewRoot) viewRoot.visible = false; if (mode !== "win") floatLayer.style.display = "none"; updateParticles(dt); renderAll(false); return; }
      updateMobSpawning(dt); updateGrassSpread(dt); updateViewmodel(dt); updateParticles(dt); updateFloatTexts(dt); updateTargetVisuals();
      updateAmbientFx(dt); refreshDeco(player.x, player.z, false);
      updateSky(camera.position.x, camera.position.y, camera.position.z); updateChunkVisibility(camera.position.x, camera.position.y, camera.position.z);
      if (bannerT > 0) { bannerT -= Math.min(rawDt, 0.5); if (bannerT <= 0) D.banner.classList.remove("show"); }
      saveTimer += dt; if (saveTimer > 6) { saveTimer = 0; saveGame(); }
      audio.updateMusic(dt, nightNow(), true);
      renderAll(true);
    } else if (mode === "intro") {
      updateIntro(dt);
      if (mode === "intro") {
        updateSky(camera.position.x, camera.position.y, camera.position.z, INTRO_TIME);
        updateChunkVisibility(camera.position.x, camera.position.y, camera.position.z);
        updateParticles(dt); refreshDeco(player.x, player.z, false);
        D.hurtFlash.style.opacity = "0"; D.waterTint.classList.remove("on");
        if (viewRoot) viewRoot.visible = false;
        renderAll(false);
      }
    } else if (mode === "title" || mode === "loading") {
      titleAngle += dt * 0.022; var spw = world.spawn;
      camera.fov = 52; camera.updateProjectionMatrix();
      var rad = 24, ca = titleAngle;
      camera.position.set(spw.x + Math.cos(ca) * rad, spw.y + 12.4 + Math.sin(ca * 0.6) * 1.4, spw.z + Math.sin(ca) * rad);
      camera.lookAt(spw.x - Math.cos(ca) * 3.5, spw.y + 6.0, spw.z - Math.sin(ca) * 3.5 - 6.0);
      updateSky(camera.position.x, camera.position.y, camera.position.z, TITLE_TIME); updateChunkVisibility(camera.position.x, camera.position.y, camera.position.z); updateParticles(dt);
      refreshDeco(spw.x, spw.z, false);
      updateAmbientFx(dt);
      D.hurtFlash.style.opacity = "0"; D.waterTint.classList.remove("on");
      if (viewRoot) viewRoot.visible = false;
      renderAll(false);
    } else {
      if (mode === "inventory" && (smelts.length || brews.length)) {
        updateSmelting(dt); updateBrewing(dt);
        stationClock += dt; if (stationClock > 0.12) { stationClock = 0; refreshStationStatus(); }
      }
      if (selBox) { selBox.visible = false; ghostBox.visible = false; crackMesh.visible = false; }
      if (viewRoot) viewRoot.visible = false;
      renderAll(false);
    }
  }

  /* ---------------------------------------------------------------- debug / test hooks */
  var api = {
    get ready() { return ready; },
    get mode() { return mode; },
    get seed() { return world ? world.seed : 0; },
    get target() { return target ? { x: target.x, y: target.y, z: target.z, nx: target.nx, ny: target.ny, nz: target.nz, block: target.block, blockName: DEFS[target.block].name } : null; },
    get state() {
      return { mode: mode, seed: world ? world.seed : 0, dim: dimName, worldMode: worldMode, day: day, dayTime: dayTime, hp: player.hp, maxHp: MAX_HP, hunger: player.hunger, breath: player.breath, inWater: player.inWater, eyeInWater: player.eyeInWater, inLava: player.inLava, onGround: player.onGround,
        xp: player.xp, level: player.level, flying: player.flying, armor: Object.assign({}, armor), armorPoints: armorPoints(), spawn: player.spawn || null,
        locked: isLocked, inv: Object.assign({}, inv), hotbar: hotbar.slice(), sel: sel, player: { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch },
        edits: world ? world.edits.slice(-60) : [], editsCount: world ? world.edits.length : 0, dims: { ember: !!dims.ember, void: !!dims.void }, stats: Object.assign({}, stats), flags: JSON.parse(JSON.stringify(flags)),
        adv: Object.keys(adv).filter(function (k) { return adv[k]; }), smelts: smelts.map(function (s) { return { out: s.out, t: s.t, total: s.total }; }),
        dragon: dragon ? { x: dragon.x, y: dragon.y, z: dragon.z, hp: dragon.hp, maxHp: dragon.maxHp, phase: dragon.phase, crystals: dragon.crystals.length } : null,
        mobs: mobs.map(function (m) { return { type: m.type, x: m.x, y: m.y, z: m.z, hp: m.hp, baby: !!m.baby, love: +(m.loveT || 0).toFixed(1), breedCd: +(m.breedCd || 0).toFixed(1) }; }), projectiles: projectiles.length, target: api.target };
    },
    startNew: function (seed, playIntro) { startNewWorld(seed, !playIntro); },
    continueGame: function (playIntro) { continueGame(!playIntro); },
    skipIntro: skipIntro,
    get introActive() { return mode === "intro"; },
    teleport: function (x, y, z) { player.x = x; player.y = y; player.z = z; player.vx = player.vy = player.vz = 0; player.onGround = false; return true; },
    lookAt: function (x, y, z) { var dx = x - player.x, dy = y - (player.y + EYE), dz = z - player.z; player.yaw = Math.atan2(-dx, -dz); player.pitch = Math.atan2(dy, Math.hypot(dx, dz)); recalcTargetNow(); return { yaw: player.yaw, pitch: player.pitch, target: api.target }; },
    recalcTarget: function () { recalcTargetNow(); return api.target; },
    give: function (item, n) { n = n || 1; addItem(item, n, true); updateGuide(); refreshHotbar(); if (mode === "inventory") refreshInventory(); return getCount(item); },
    setTime: function (t) { dayTime = ((t % 1) + 1) % 1; lastNightFlag = nightNow(); updateClockUI(true); return dayTime; },
    breakTarget: function () { recalcTargetNow(); if (!target) return false; var t = target; breakBlock(t); return true; },
    placeHeld: function () { placeCd = 0; return tryPlace(); },
    craft: function (id) { return craft(recipeById(id)); },
    setHealth: function (h) { player.hp = clamp(h, 0, MAX_HP); updateHearts(); return player.hp; },
    hurt: function (d) { hurtPlayer(d, player.x + 1, player.z); return player.hp; },
    damagePlayer: function (d) { player.iframe = 0; hurtPlayer(d || 2, player.x + 1, player.z); return player.hp; },
    spawnMob: function (type, x, y, z) { spawnMob(MOB_DEFS[type] ? type : "gloam", x, y, z); return mobs.length; },
    pause: pauseGame, resume: resumeGame, openInventory: openInventory, closeInventory: closeInventory, selectSlot: selectSlot,
    setMode: function (m) { if ((m === "creative") !== (worldMode === "creative")) toggleMode(); return worldMode; },
    setHunger: function (h) { player.hunger = clamp(h, 0, MAX_HUNGER); updateVitals(); return player.hunger; },
    setBreath: function (b) { player.breath = clamp(b, 0, MAX_BREATH); updateVitals(); return player.breath; },
    heal: function (n) { heal(n || 20); return player.hp; },
    xp: function (n) { addXp(n || 5); return { xp: player.xp, level: player.level }; },
    equip: function (id) { return equipArmor(id); },
    enterDim: function (name) { var p = name === "ember" ? ensureDim("ember").spawn : name === "void" ? ensureDim("void").spawn : dims.overworld.spawn; travelTo(name, { x: p.x, y: p.y, z: p.z }, 0); return true; },
    openVoidPortal: function () { var sh = world.shrine; if (!sh) return false; for (var px = sh.portal.x0; px <= sh.portal.x1; px++) for (var py = sh.portal.y0; py <= sh.portal.y1; py++) setWorldBlock(px, py, sh.portal.z, B.VOID_PORTAL); return true; },
    igniteFrame: function (x, y, z) { for (var px = x; px <= x + 3; px++) for (var py = y + 1; py <= y + 4; py++) { var cur = WD.get(world, px, py, z); if (cur === B.VOIDSTONE || cur === B.AIR) { if (cur === B.AIR && px > x && px < x + 3 && py > y && py < y + 4) setWorldBlock(px, py, z, B.EMBER_PORTAL); } } return true; },
    damageDragon: function (n) { damageDragon(n || 50); return dragon ? dragon.hp : 0; },
    killDragon: function () { if (dragon) { dragon.hp = 0; killDragon(); return true; } return false; },
    dragonState: function () { return dragon ? { hp: dragon.hp, phase: dragon.phase, x: dragon.x, y: dragon.y, z: dragon.z } : null; },
    spawnHydra: function () { return !!spawnHydra(); },
    bossHit: function (n) { var h = bossHydra(); if (!h) return 0; h.hp -= (n || 10); h.flashT = 0.2; if (h.hp <= 0) { killMob(h); return 0; } return h.hp; },
    biomeAt: function (x, z) { return biomeAt(x, z); },
    get bossHydra() { var h = bossHydra(); return h ? { hp: h.hp, maxHp: h.maxHp, x: h.x, y: h.y, z: h.z } : null; },
    grantAdv: function (id) { return addAdv(id); },
    smelt: function (id) { for (var i = 0; i < SMELT.length; i++) if (SMELT[i].id === id) return startSmelt(SMELT[i]); return false; },
    refreshSmelts: function (n) { for (var i = 0; i < (n || 10); i++) updateSmelting(2); return smelts.length; },
    setSpawn: function (x, y, z) { player.spawn = { x: x, y: y, z: z }; return true; },
    skipToNight: function () { lastNightFlag = true; dayTime = 0.56; nightNow(); updateSky(camera.position.x, camera.position.y, camera.position.z); spawnTimer = 0.2; return dayTime; },
    spawnMobAny: function (type, x, y, z) { if (!MOB_DEFS[type]) return -1; var m = spawnMob(type, x, y, z); m.onGround = true; return mobs.length; },
    get chests() { return chests; },
    get dragonRef() { return dragon; },
    blocks: B, recipes: RECIPES, smeltList: SMELT, advList: ADV_LIST, world: function () { return world; },
    getBlock: function (x, y, z) { return WD.get(world, x, y, z); },
    setBlock: function (x, y, z, b) { return setWorldBlock(x, y, z, b); },
    renderInfo: function () { return { calls: lastRenderInfo.calls, triangles: lastRenderInfo.triangles, points: lastRenderInfo.points, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }; },
    setQuality: applyQuality,
    toggleMute: toggleMute,
    get villagers() { return npcList.map(function (v) { return { kind: v.kind, name: v.name, x: v.x, y: v.y, z: v.z }; }); },
    get npcAim() { return npcAim ? npcAim.kind : null; },
    openTrade: function (kind) { for (var i = 0; i < npcList.length; i++) if (npcList[i].kind === kind) { openTrade(npcList[i]); return true; } return false; },
    tradeOffers: function () { if (!tradeOpen) return null; var tr = TRADES[tradeOpen.kind]; return tr.offers.map(function (o) { return { give: o.give, get: o.get }; }); },
    trade: function (i) { return doTrade(i); },
    closeTrade: closeTrade,
    get enchants() { return JSON.parse(JSON.stringify(enchants)); },
    get enchOffers() { return ensureEnchOffers().slice(); },
    enchant: function (i) { return applyEnchantOffer(i); },
    rollEnchants: function () { return rollEnchOffers(); },
    openEnchant: openEnchantTable,
    get brews() { return brews.map(function (b) { return { out: b.out, t: b.t, total: b.total }; }); },
    brew: function (id) { return startBrew(id); },
    refreshBrews: function (n) { for (var i = 0; i < (n || 10); i++) updateBrewing(2); return brews.length; },
    drink: function (id) { return drinkPotion(id); },
    get fx() { return JSON.parse(JSON.stringify(player.fx)); },
    get fishing() { return { active: fishing.active, state: fishing.state, bite: fishing.bite, x: fishing.x, y: fishing.y, z: fishing.z }; },
    get kegs() { return kegs.map(function (k) { return { x: k.x, y: k.y, z: k.z, t: k.t }; }); },
    get saplings() { return saplings.map(function (s) { return { x: s.x, y: s.y, z: s.z, age: s.age, need: s.need }; }); },
    igniteKeg: igniteKeg,    cast: function () { return fishing.active ? reelRod() : castRod(); },
    setFishingBite: function (t) { fishing.bite = t; return fishing.bite; },
    get rain() { return rainOn; },    setWeather: function (on) { setWeather(!!on, false); return rainOn; },
    get mech() { return { pistons: mech.pistons, extended: mech.extended, powerDoors: mech.powerDoors, pushed: mech.pushed }; },
    power: function (x, y, z) { recomputePower(x, y, z); return true; },
    toggleLever: toggleLever, toggleDoor: toggleDoor,
    get station() { return { mode: stationMode, filter: craftFilter }; },
    itemName: function (id) { return enchantLabel(id); }
  };
  window.__blockreach = api;

  /* ---------------------------------------------------------------- boot */
  function init() {
    try {
      atlas = WD.makeAtlas(); icons = WD.makeIcons(atlas.canvas);
      initThree(); setupUI();
      var sv = readSave();
      buildWorld(sv ? (sv.seed >>> 0) : TITLE_SEED, sv ? sv.edits : null);
      buildRain();
      resetNewState(); mode = "title";
      refreshTitleUI(); refreshHotbar(); refreshViewItem(true); updateHearts(); updateGuide(); updateClockUI(true); syncMuteUI(); applyQuality(quality);
      prewarm();
      ready = true; lastFrameT = nowMs(); requestAnimationFrame(frame); hideLoader();
    } catch (err) {
      console.error(err); try { D.loaderTxt.textContent = "The island failed to load. Reload to try again."; D.loader.classList.remove("gone", "hidden"); } catch (e) {}
    }
  }
  init();
})();
