/* Blockreach — main game. First-person voxel sandbox: world, building, crafting,
   survival and UI. Uses js/world.js, js/audio.js and the local three.js engine. */
(function () {
  "use strict";
  var T = window.THREE, WD = window.BRWorld;
  if (!T || !WD) { var lt = document.getElementById("loaderTxt"); if (lt) lt.textContent = "Could not load the game engine."; return; }
  var B = WD.B, DEFS = WD.DEFS, ITEMS = WD.ITEM_DEFS, RECIPES = WD.RECIPES, ITEM_ORDER = WD.ITEM_ORDER;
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
    loader: $("loader"), loaderTxt: $("loaderTxt")
  };
  var floatLayer = mk("div"); floatLayer.id = "floatLayer"; D.app.appendChild(floatLayer);

  var QS = new URLSearchParams(location.search);
  var IS_TOUCH = QS.get("touch") === "1" ? true : QS.get("touch") === "0" ? false :
    !!((window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || (("ontouchstart" in window) && navigator.maxTouchPoints > 0));
  var SAVE_KEY = "arcade.blockreach.v1", BEST_KEY = "arcade.blockreach.best.v1", QUALITY_KEY = "arcade.blockreach.quality", MUTE_KEY = "ug.mute";
  var TITLE_SEED = 0x5EEDB10C;
  var DAY_LENGTH = 360, MAX_HP = 20, REACH = 6.0, EYE = 1.62, HALF_W = 0.3, P_HEIGHT = 1.8;
  var P_MAX = 170;

  /* ---------------------------------------------------------------- state */
  var mode = "loading", ready = false, howReturn = "title", loaderTimer = 0, titleAngle = 1.12;
  var intro = { active: false, t: 0, dur: 2.8, isNew: true };
  var TITLE_TIME = 0.30, INTRO_TIME = 0.30;
  var world = null, atlas = null, icons = null;
  var inv = {}, hotbar = [null, null, null, null, null, null, null, null, null], sel = 0;
  var stats = { mined: 0, placed: 0, kills: 0 };
  var flags = { wood: false, craftedBench: false, craftedPick: false, torched: false, survivedNight: false, bench: false, night: false };
  var day = 1, dayTime = 0.08, worldTime = 0, lastNightFlag = false, lastClockStr = "", lastDayBadge = "";
  var quality = "high";
  var keys = {}, lmb = false, mouseDown = false, dragButton = -1, drag = null, isLocked = false, ignoreLockLoss = false;
  var touch = { moveX: 0, moveY: 0, stickId: null, lookId: null, lookX: 0, lookY: 0, jump: false, mine: false };
  var target = null, mining = { key: "", progress: 0, time: 1, block: 0 }, swing = 0, equipDip = 0, attackCd = 0, placeCd = 0, warnT = 0, warnKey = "";
  var bannerT = 0, saveTimer = 0, mouseHintOn = false, downT = 0, pendMine = false;
  var player = { x: 48.5, y: 26, z: 49.5, vx: 0, vy: 0, vz: 0, yaw: -0.85, pitch: -0.06, onGround: false, inWater: false, eyeInWater: false,
    hp: MAX_HP, hurtT: 0, iframe: 0, regenAcc: 0, stepDist: 0, bobT: 0, moving: 0, coyote: 0, jumpQ: 0, flash: 0, shake: 0, fallStart: null };
  var audio = window.BRAudio.create();
  var mobs = [], spawnTimer = 2.0, mobSeq = 0;

  /* ---------------------------------------------------------------- three.js stage */
  var renderer, scene, camera, viewScene, viewCamera, viewRoot, viewItem = null, viewKey = "", viewPoseCur = { x: .5, y: -.42, z: -.82, rx: .1, ry: .4, rz: 0, s: 1 }, viewPoseTgt = { x: .5, y: -.42, z: -.82, rx: .1, ry: .4, rz: 0, s: 1 };
  var viewCache = {}, viewMatCache = {};
  var chunkGroup, matOpaque, matTrans, matTorch, matWater, chunks = [];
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
    var g = skyTexCv.getContext("2d");
    var gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#" + tmpColor.copy(skyInfo.top).getHexString());
    gr.addColorStop(0.46, "#" + tmpColor.copy(skyInfo.hor).getHexString());
    gr.addColorStop(0.54, "#" + tmpColor.copy(skyInfo.hor).getHexString());
    gr.addColorStop(1, "#" + tmpColor.copy(skyInfo.bot).getHexString());
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256); skyTex.needsUpdate = true;
  }

  function updateSky(cx, cy, cz, timeOverride) {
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
    renderer = new T.WebGLRenderer({ canvas: D.canvas, antialias: true, powerPreference: "high-performance" });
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
    if (!storedQ && !qq) {
      try {
        var gl = renderer.getContext(), ext = gl.getExtension("WEBGL_debug_renderer_info"), rname = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "";
        if (/swiftshader|llvmpipe|softpipe|software/i.test(String(rname))) { quality = "low"; perfDropped = true; }
      } catch (e) {}
    }
    if (quality === "low") sunLight.castShadow = false;
    onResize(); window.addEventListener("resize", onResize);
    if (window.ResizeObserver) { try { new ResizeObserver(onResize).observe(D.app); } catch (e) {} }
  }

  function onResize() {
    if (!renderer) return;
    var w = D.app.clientWidth || window.innerWidth || 1, h = D.app.clientHeight || window.innerHeight || 1;
    renderer.setPixelRatio(quality === "high" ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 0.4));
    renderer.setSize(w, h, false);
    if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
    if (viewCamera) { viewCamera.aspect = w / h; viewCamera.updateProjectionMatrix(); }
  }
  function applyQuality(q) {
    quality = q === "low" ? "low" : "high";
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
    pMesh.setColorAt(idx, col); pColorDirty = true;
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
    pMesh.instanceMatrix.needsUpdate = true;
    if (pColorDirty && pMesh.instanceColor) { pMesh.instanceColor.needsUpdate = true; pColorDirty = false; }
    if (!any) { /* matrices already zeroed; keep the flag false */ }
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
    var out = []; for (var y = 0; y < WD.WY; y++) for (var z = 0; z < WD.WZ; z++) for (var x = 0; x < WD.WX; x++) { var b = w.data[x + WD.WX * (z + WD.WZ * y)]; if (b === B.TORCH) out.push({ x: x, y: y, z: z, f: 0 }); else if (b === B.FURNACE) out.push({ x: x, y: y, z: z, f: 1 }); }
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
    if (old === B.TORCH || old === B.FURNACE) for (var i = torchList.length - 1; i >= 0; i--) if (torchList[i].x === x && torchList[i].y === y && torchList[i].z === z) torchList.splice(i, 1);
    if (block === B.TORCH) torchList.push({ x: x, y: y, z: z, f: 0 });
    else if (block === B.FURNACE) torchList.push({ x: x, y: y, z: z, f: 1 });
    refreshChunksAt(x, z);
    return true;
  }
  function buildWorld(seed, edits) {
    clearMobs(true); clearParticles(); clearFloatTexts();
    clearChunkMeshes();
    world = edits && edits.length ? WD.load(seed, edits) : WD.generate(seed);
    torchList = scanTorches(world);
    for (var cz = 0; cz < WD.NCZ; cz++) for (var cx = 0; cx < WD.NCX; cx++) {
      var ch = { cx: cx, cz: cz, opaque: null, trans: null, torch: null, water: null };
      chunks[cz * WD.NCX + cx] = ch; rebuildChunk(ch);
    }
    target = null; mining.key = ""; mining.progress = 0; crackStage = 0;
    if (selBox) { selBox.visible = false; ghostBox.visible = false; crackMesh.visible = false; }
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
  function collidesAt(px, py, pz) {
    var x0 = Math.floor(px - HALF_W), x1 = Math.floor(px + HALF_W - 0.0001), y0 = Math.floor(py), y1 = Math.floor(py + P_HEIGHT - 0.0001), z0 = Math.floor(pz - HALF_W), z1 = Math.floor(pz + HALF_W - 0.0001);
    for (var y = y0; y <= y1; y++) for (var z = z0; z <= z1; z++) for (var x = x0; x <= x1; x++) if (WD.solidAt(world, x, y, z)) return true;
    return false;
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
    var fwdX = -Math.sin(player.yaw), fwdZ = -Math.cos(player.yaw), rightX = Math.cos(player.yaw), rightZ = -Math.sin(player.yaw);
    player.inWater = liquidAt(player.x, player.y + 0.35, player.z) || liquidAt(player.x, player.y + 0.95, player.z);
    var sprint = (keys.ShiftLeft || keys.ShiftRight) && f > 0.1 && !player.inWater;
    player.sprinting = sprint;
    var speed = player.inWater ? 3.15 : (sprint ? 6.35 : 4.45);
    if (player.iframe > 0.28) speed *= 0.65;
    var accel = player.onGround ? 15 : (player.inWater ? 5 : 5.5);
    player.vx = damp(player.vx, (fwdX * f + rightX * s) * speed, accel, h);
    player.vz = damp(player.vz, (fwdZ * f + rightZ * s) * speed, accel, h);
    var jumpHeld = !!(keys.Space || touch.jump);
    if (player.inWater) {
      player.vy -= 4.4 * h; player.vy *= Math.exp(-2.0 * h);
      if (jumpHeld) player.vy += 20 * h;
      if (player.jumpQ > 0) { player.vy = 4.2; player.jumpQ = 0; }
      player.vy = clamp(player.vy, -4.2, 4.0);
      if (player.onGround && jumpHeld) player.vy = Math.max(player.vy, 2.6);
    } else {
      if (player.jumpQ > 0 && (player.onGround || player.coyote > 0)) { player.vy = 8.5; player.onGround = false; player.coyote = 0; player.jumpQ = 0; audio.sfx("jump"); }
      player.vy -= 26 * h; if (player.vy < -42) player.vy = -42;
    }
    /* X */
    var nx = player.x + player.vx * h;
    if (!collidesAt(nx, player.y, player.z)) player.x = nx; else { player.vx = 0; }
    /* Z */
    var nz = player.z + player.vz * h;
    if (!collidesAt(player.x, player.y, nz)) player.z = nz; else { player.vz = 0; }
    /* Y */
    var ny = player.y + player.vy * h; player.onGround = false;
    if (!collidesAt(player.x, ny, player.z)) { player.y = ny; player.coyote = 0; }
    else {
      if (player.vy < 0) { player.onGround = true; var top = Math.floor(ny) + 1; player.y = (top - player.y < 0.6 && top - player.y >= 0) ? top : player.y; if (player.y < 0) player.y = 0; player.coyote = 0.11; player.fallStart = null; }
      else { player.coyote = 0; }
      player.vy = 0;
    }
    if (player.y < -8) { player.x = world.spawn.x; player.y = world.spawn.y + 1; player.z = world.spawn.z; player.vx = player.vy = player.vz = 0; }
  }
  function updatePlayerPhysics(dt) {
    if (player.jumpQ > 0) player.jumpQ = Math.max(0, player.jumpQ - dt);
    if (player.coyote > 0) player.coyote = Math.max(0, player.coyote - dt);
    var n = Math.max(1, Math.ceil(dt / 0.021)), h = dt / n;
    for (var i = 0; i < n && mode === "playing"; i++) stepPlayer(h);
    player.hurtT += dt; player.iframe = Math.max(0, player.iframe - dt); player.flash = damp(player.flash, 0, 7, dt); player.shake = damp(player.shake, 0, 7, dt);
    if (player.hurtT > 7 && player.hp < MAX_HP) { player.regenAcc += dt; if (player.regenAcc > 3.4) { player.regenAcc = 0; player.hp = Math.min(MAX_HP, player.hp + 1); updateHearts(); } } else player.regenAcc = 0;
    player.inWater = liquidAt(player.x, player.y + 0.35, player.z) || liquidAt(player.x, player.y + 0.95, player.z);
    player.eyeInWater = liquidAt(player.x, player.y + EYE, player.z);
    var sp = Math.hypot(player.vx, player.vz);
    if (player.onGround && sp > 1.4) { player.stepDist += sp * dt; if (player.stepDist > 2.0) { player.stepDist = 0; audio.sfx("step"); burstPuff(player.x, player.y - 0.1, player.z, 0xd7ddc8, 1, 0.45); } }
    D.waterTint.classList.toggle("on", player.eyeInWater);
    D.hurtFlash.style.opacity = clamp(player.flash, 0, 1).toFixed(2);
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
  function heldItem() { var id = hotbar[sel]; if (!id) return null; if (ITEMS[id] && !ITEMS[id].tool && getCount(id) <= 0) return null; return id; }
  function selectedItem() { return heldItem(); }
  function canMineBlock(b) {
    var def = DEFS[b]; if (!def) return { ok: false, msg: "Cannot break that" };
    if (b === B.BEDROCK) return { ok: false, msg: "Bedrock will not budge" };
    var id = heldItem(), it = id ? ITEMS[id] : null, tier = 0; if (it && it.tool === "pick") tier = it.tier;
    if (def.pick === 1 && tier < 1) return { ok: false, msg: "Needs a wooden pickaxe" };
    if (def.pick === 2 && tier < 2) return { ok: false, msg: "Needs a stone pickaxe" };
    var speed = 1; if (it && it.tool === "pick") speed = tier >= 2 ? 1.5 : 1.22; else if (it && it.tool === "sword") speed = 0.8;
    return { ok: true, time: Math.max(0.08, def.hard / speed) };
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
      var m = mobs[i], mx = m.x - ox, my = (m.y + (m.type === "husk" ? 1.05 : 0.48)) - oy, mz = m.z - oz, d = Math.sqrt(mx * mx + my * my + mz * mz) || 0.001;
      if (d > 4.35) continue;
      var dot = (mx * fx + my * fy + mz * fz) / d; if (dot < 0.42) continue;
      var score = d - dot * 1.8; if (score < bestScore) { bestScore = score; best = m; }
    }
    return best;
  }
  function tryMeleeAttack() {
    if (mode !== "playing" || attackCd > 0) return false;
    var m = findMobInFront(); attackCd = 0.42; swing = 1; audio.sfx("swing");
    if (!m) return false;
    var id = heldItem(), it = id ? ITEMS[id] : null, dmg = (it && it.dmg) ? it.dmg : 2;
    m.hp -= dmg; m.flashT = 0.2; m.stun = 0.32;
    var dx = m.x - player.x, dz = m.z - player.z, dl = Math.hypot(dx, dz) || 1;
    m.kx = dx / dl * 5.6; m.kz = dz / dl * 5.6; if (m.onGround) { m.vy = 3.3; m.onGround = false; }
    burstPuff(m.x, m.y + (m.type === "husk" ? 1.1 : 0.5), m.z, m.type === "husk" ? 0xc7b98d : 0x8b5cab, 6, 1.1);
    floatText("-" + dmg, m.x, m.y + (m.type === "husk" ? 1.75 : 0.95), m.z, "");
    audio.sfx("hit"); player.shake = Math.max(player.shake, 0.3);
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
    setWorldBlock(t.x, t.y, t.z, B.AIR);
    burstBlock(t.x + 0.5, t.y + 0.5, t.z + 0.5, b, 12, true);
    audio.sfx("break_" + (def.snd || "stone")); stats.mined++; swing = 1;
    if (b === B.LEAVES) {
      var r = Math.random();
      if (r < 0.28) addItem("apple", 1, false); else if (r < 0.56) addItem("stick", 1, false); else if (r < 0.82) addItem("leaves", 1, false);
    } else if (b === B.IRON) { addItem("iron", 2, false); }
    else if (def.drop) addItem(def.drop, 1, false);
    if (b === B.FURNACE) floatText("Furnace", t.x + 0.5, t.y + 1.1, t.z + 0.5, "");
    target = null; mining.progress = 0; mining.key = ""; crackStage = 0;
    return true;
  }
  function eatSelected(id) {
    var it = ITEMS[id]; if (!it || !it.food) return false;
    removeItem(id, 1); heal(it.food); floatText("+" + Math.round(it.food / 2) + "♥", player.x, player.y + 1.9, player.z, "heal");
    burstPuff(player.x, player.y + 1.3, player.z, 0xe76b5a, 5, 0.8); audio.sfx("craft"); swing = 1; feedText("Ate a Wild Apple", ""); return true;
  }
  function tryPlace() {
    if (mode !== "playing" || placeCd > 0) return false;
    var id = heldItem(); if (!id) return false; var it = ITEMS[id];
    if (it.food) { eatSelected(id); placeCd = 0.3; return true; }
    if (!it.block || getCount(id) <= 0) return false;
    recalcTargetNow(); var pi = placeInfoAt(target); if (!pi || !canPlaceBlockAt(it.block, pi.x, pi.y, pi.z)) return false;
    setWorldBlock(pi.x, pi.y, pi.z, it.block); removeItem(id, 1); stats.placed++; placeCd = 0.22; swing = 1;
    if (it.block === B.TORCH && !flags.torched) { flags.torched = true; updateGuide(); }
    audio.sfx("place"); burstPuff(pi.x + 0.5, pi.y + 0.5, pi.z + 0.5, it.block === B.TORCH ? 0xffc25c : 0xffffff, 4, 0.7);
    if (it.block === B.FURNACE) { showBanner("FURNACE PLACED", "Roast apples and craft iron gear", 2.6); audio.sfx("craft"); }
    target = null; return true;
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
  function createMob(type, x, y, z) {
    var g = new T.Group(), mats = [], parts = {};
    var bodyMat = new T.MeshLambertMaterial({ vertexColors: true });
    var eyeMat = new T.MeshBasicMaterial({ color: type === "gloam" ? 0xd9ff7c : 0xffb347 });
    mats.push(bodyMat, eyeMat); var flashMats = [bodyMat];
    function group(px, py, pz) { var gr = new T.Group(); gr.position.set(px || 0, py || 0, pz || 0); g.add(gr); return gr; }
    function mesh(gr, boxes, eye) { var mm = new T.Mesh(buildBoxBatch(boxes), eye ? eyeMat : bodyMat); if (!eye && quality === "high") mm.castShadow = true; gr.add(mm); return mm; }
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
    } else {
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
    }
    var m = { type: type, group: g, x: x, y: y, z: z, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, yaw: 0, onGround: false, hp: type === "husk" ? 20 + day * 2 : 12 + day, maxHp: type === "husk" ? 20 + day * 2 : 12 + day,
      age: Math.random() * 10, seed: Math.random() * 10, flashT: 0, stun: 0, attackCd: 0.6, hopT: rnd(0.35, 0.9), lunge: 0, parts: parts, mats: mats, flashMats: flashMats, disposeMats: mats };
    g.position.set(x, y, z); scene.add(g); mobSeq++; return m;
  }
  function spawnMob(type, x, y, z) { var m = createMob(type, x, y, z); mobs.push(m); return m; }
  function disposeMob(m, quiet) {
    if (m.group && m.group.parent) m.group.parent.remove(m.group);
    for (var i = 0; i < m.disposeMats.length; i++) { try { m.disposeMats[i].dispose(); } catch (e) {} }
    if (m.stripped) return;
  }
  function clearMobs(quiet) {
    for (var i = mobs.length - 1; i >= 0; i--) { var m = mobs[i]; if (!quiet) burstPuff(m.x, m.y + 0.5, m.z, 0x9a8fb0, 5, 1); disposeMob(m); }
    mobs.length = 0;
  }
  function killMob(m) {
    var i = mobs.indexOf(m); if (i < 0) return; mobs.splice(i, 1);
    var y0 = m.y + (m.type === "husk" ? 1.0 : 0.5);
    burstPuff(m.x, y0, m.z, m.type === "husk" ? 0xbfb18c : 0x9a62c4, 14, 1.8); burstPuff(m.x, y0, m.z, 0x2c1a42, 6, 1.2);
    floatText("K.O.", m.x, y0 + 0.8, m.z, "ko"); audio.sfx("mobdie"); stats.kills++; player.shake = Math.max(player.shake, 0.45);
    var r = Math.random(); if (r < 0.24) addItem("apple", 1, false); else if (r > 0.78) addItem(m.type === "husk" ? "coal" : "stick", 1, false);
    disposeMob(m);
  }
  function mobCollides(m, x, y, z) {
    var hw = m.type === "husk" ? 0.26 : 0.32, hh = m.type === "husk" ? 1.74 : 0.86;
    var x0 = Math.floor(x - hw), x1 = Math.floor(x + hw), y0 = Math.floor(y), y1 = Math.floor(y + hh), z0 = Math.floor(z - hw), z1 = Math.floor(z + hw);
    for (var yy = y0; yy <= y1; yy++) for (var zz = z0; zz <= z1; zz++) for (var xx = x0; xx <= x1; xx++) if (WD.solidAt(world, xx, yy, zz)) return true;
    return false;
  }
  function angDiff(a, b) { var d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
  function updateMobs(dt) {
    for (var i = mobs.length - 1; i >= 0; i--) {
      var m = mobs[i]; m.age += dt; m.flashT -= dt; m.stun -= dt; m.attackCd -= dt; m.lunge = damp(m.lunge, 0, 7, dt); m.hopT -= dt;
      m.kx *= Math.exp(-5 * dt); m.kz *= Math.exp(-5 * dt);
      if (m.flashT <= 0 && m.wasFlash) { m.wasFlash = false; for (var fm = 0; fm < m.flashMats.length; fm++) m.flashMats[fm].emissive.setHex(0x000000); }
      if (m.flashT > 0 && !m.wasFlash) { m.wasFlash = true; for (var fn = 0; fn < m.flashMats.length; fn++) m.flashMats[fn].emissive.setHex(0x8a3218); }
      var dx = player.x - m.x, dz = player.z - m.z, dist = Math.hypot(dx, dz), dy = player.y - m.y;
      if (dist > 54 || Math.abs(dy) > 24) { mobs.splice(i, 1); disposeMob(m); continue; }
      var ux = dist > 0.001 ? dx / dist : 0, uz = dist > 0.001 ? dz / dist : 0, moving = 0;
      if (dist > 1.12) moving = 1;
      var speed = 0;
      if (m.type === "gloam") speed = (m.onGround ? 0.65 : 2.55) * (m.stun > 0 ? 0.15 : 1);
      else speed = 1.72 * (m.stun > 0 ? 0.16 : 1);
      var mvx = ux * speed * moving + m.kx, mvz = uz * speed * moving + m.kz;
      var nx = m.x + mvx * dt;
      if (!mobCollides(m, nx, m.y, m.z)) m.x = nx; else if (m.onGround && m.stun <= 0) { m.vy = 4.7; m.onGround = false; }
      var nz = m.z + mvz * dt;
      if (!mobCollides(m, m.x, m.y, nz)) m.z = nz; else if (m.onGround && m.stun <= 0) { m.vy = 4.7; m.onGround = false; }
      if (m.type === "gloam" && m.onGround && m.hopT <= 0 && dist < 30 && m.stun <= 0) { m.vy = 4.55; m.onGround = false; m.hopT = rnd(0.72, 1.12); }
      m.vy -= 24 * dt; var ny = m.y + m.vy * dt;
      if (!mobCollides(m, m.x, ny, m.z)) { m.y = ny; m.onGround = false; }
      else { if (m.vy < 0) { m.onGround = true; var top = Math.floor(ny) + 1; if (top - m.y >= 0 && top - m.y < 0.55) m.y = top; } m.vy = 0; }
      if (m.y < -6) { mobs.splice(i, 1); disposeMob(m); continue; }
      var ty = Math.atan2(-dx, -dz); m.yaw += angDiff(m.yaw, ty) * Math.min(1, dt * 8);
      if (dist < 1.28 && Math.abs(dy) < 1.9 && m.attackCd <= 0 && mode === "playing") {
        m.attackCd = m.type === "husk" ? 1.45 : 1.2; m.lunge = 1; hurtPlayer(m.type === "husk" ? 4 : 2, m.x, m.z);
      }
      var bobY = 0;
      if (m.type === "gloam") {
        var sy = m.onGround ? 0.94 + 0.06 * Math.sin(m.age * 7) : 1.13; var sxz = 1 / Math.sqrt(sy);
        m.group.scale.set(sxz, sy, sxz); m.group.position.set(m.x, m.y + 0.01, m.z); m.group.rotation.set(0, m.yaw, 0);
        var gsw = m.onGround ? Math.sin(m.age * 9) * 0.55 * moving : 0.75;
        if (m.parts.legL) { m.parts.legL.rotation.x = gsw; m.parts.legR.rotation.x = -gsw; }
        if (m.parts.armL) {
          var aSw = Math.sin(m.age * 6.5) * 0.28;
          m.parts.armL.rotation.x = -0.28 + aSw - m.lunge * 1.5; m.parts.armR.rotation.x = -0.28 - aSw - m.lunge * 1.5;
          m.parts.armL.rotation.z = -0.14; m.parts.armR.rotation.z = 0.14;
        }
        if (m.parts.head) { m.parts.head.rotation.x = Math.sin(m.age * 3.1) * 0.06 - m.lunge * 0.25; m.parts.head.rotation.z = Math.sin(m.age * 1.7 + m.seed) * 0.08; m.parts.head.position.y = 0.86 + Math.sin(m.age * 6) * 0.015; }
      } else {
        bobY = Math.abs(Math.sin(m.age * 7.5)) * 0.035 * moving;
        m.group.position.set(m.x, m.y + bobY, m.z); m.group.rotation.set(0, m.yaw, 0); m.group.scale.set(1, 1, 1);
        var sw = Math.sin(m.age * 8) * 0.55 * moving;
        if (m.parts.legL) { m.parts.legL.rotation.x = sw; m.parts.legR.rotation.x = -sw; m.parts.armL.rotation.x = -sw * 0.65 - m.lunge * 1.15; m.parts.armR.rotation.x = sw * 0.65 - m.lunge * 1.15; }
        if (m.parts.head) { m.parts.head.rotation.x = Math.sin(m.age * 2.3) * 0.05 + m.lunge * 0.2; m.parts.head.rotation.z = Math.sin(m.age * 1.3 + m.seed) * 0.06; }
      }
    }
  }
  var grassT = 0;
  function updateGrassSpread(dt) {
    grassT += dt; if (grassT < 2.4) return; grassT = 0;
    var px = Math.floor(player.x), py = Math.floor(player.y), pz = Math.floor(player.z), changed = 0;
    for (var tries = 0; tries < 26 && changed < 2; tries++) {
      var x = px + Math.floor(rnd(-8, 9)), z = pz + Math.floor(rnd(-8, 9)), y = py + Math.floor(rnd(-2, 4));
      if (y < 2 || y >= WD.WY - 2) continue;
      if (WD.get(world, x, y, z) !== B.DIRT || WD.get(world, x, y + 1, z) !== B.AIR) continue;
      var near = false;
      for (var k = 0; k < 4; k++) { var dx = k === 0 ? 1 : k === 1 ? -1 : 0, dz = k === 2 ? 1 : k === 3 ? -1 : 0; if (WD.get(world, x + dx, y, z + dz) === B.GRASS) { near = true; break; } }
      if (near) { setWorldBlock(x, y, z, B.GRASS); changed++; }
    }
  }
  function updateMobSpawning(dt) {
    if (!nightNow()) { spawnTimer = Math.min(spawnTimer, 0.9); return; }
    var cap = Math.min(7, 3 + Math.max(0, day - 1)); if (mobs.length >= cap) return;
    spawnTimer -= dt; if (spawnTimer > 0) return;
    spawnTimer = rnd(1.9, 3.2);
    for (var tries = 0; tries < 10; tries++) {
      var ang = Math.random() * TAU, dist = rnd(11, 21), tx = player.x + Math.cos(ang) * dist, tz = player.z + Math.sin(ang) * dist;
      if (tx < 2 || tz < 2 || tx >= WD.WX - 2 || tz >= WD.WZ - 2) continue;
      var gy = WD.groundY(world, tx, tz); if (gy < WD.SY) continue;
      var top = WD.get(world, Math.floor(tx), gy, Math.floor(tz));
      if (top === B.WATER || top === B.LEAVES || top === B.LOG || top === B.TORCH) continue;
      if (WD.get(world, Math.floor(tx), gy + 1, Math.floor(tz)) !== B.AIR || WD.get(world, Math.floor(tx), gy + 2, Math.floor(tz)) !== B.AIR) continue;
      if (Math.hypot(tx - world.spawn.x, tz - world.spawn.z) < 2.5) continue;
      var type = Math.random() < Math.min(0.58, 0.16 + day * 0.1) ? "husk" : "gloam";
      var m = spawnMob(type, tx + 0.5, gy + 1.02, tz + 0.5); m.yaw = Math.atan2(-(player.x - m.x), -(player.z - m.z)); m.onGround = true;
      audio.sfx(type === "husk" ? "husk" : "gloam"); break;
    }
  }

  /* ---------------------------------------------------------------- health, damage, death */
  function nightNow() { return dayTime >= 0.5; }
  function updateHearts(popIdx) {
    if (!D.hearts) return;
    var val = player.hp / 2;
    for (var i = 0; i < 10; i++) {
      var el = D.hearts.children[i]; if (!el) continue;
      el.className = "heart " + (val >= i + 1 ? "full" : val >= i + 0.5 ? "half" : "empty");
    }
    if (popIdx != null) { var p = D.hearts.children[clamp(Math.floor(popIdx / 2), 0, 9)]; if (p) { p.classList.add("pop"); setTimeout(function () { p.classList.remove("pop"); }, 180); } }
  }
  function heal(n) { var before = player.hp; player.hp = Math.min(MAX_HP, player.hp + n); updateHearts(Math.floor((before + n) / 2) - 1); }
  function hurtPlayer(dmg, fx, fz) {
    if (mode !== "playing" || player.iframe > 0) return;
    player.hp = Math.max(0, player.hp - dmg); player.iframe = 0.65; player.hurtT = 0; player.flash = 1; player.shake = 1;
    var dx = player.x - fx, dz = player.z - fz, dl = Math.hypot(dx, dz) || 1;
    player.vx += dx / dl * 6.2; player.vz += dz / dl * 6.2; player.vy = Math.max(player.vy, 3.3); player.onGround = false;
    floatText("-" + dmg, player.x, player.y + 1.95, player.z, "hurt"); burstPuff(player.x, player.y + 1.2, player.z, 0xe25a4a, 6, 1.1); audio.sfx("hurt"); updateHearts(Math.floor(player.hp / 2));
    if (player.hp <= 0) die();
  }
  function die() {
    if (mode !== "playing") return;
    mode = "dead"; lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; touch.jump = false; player.vx = player.vy = player.vz = 0;
    releaseLock(); hideBanner(); updateTargetVisuals();
    D.deadDays.textContent = "Day " + day; D.deadMined.textContent = String(stats.mined); D.deadKills.textContent = String(stats.kills);
    D.deadScreen.classList.remove("hidden"); D.hud.classList.add("hidden"); D.touchUI.classList.add("hidden"); floatLayer.style.display = "none";
    audio.sfx("death");
  }
  function respawn() {
    if (mode !== "dead") return;
    player.hp = MAX_HP; player.x = world.spawn.x; player.y = world.spawn.y; player.z = world.spawn.z; player.vx = player.vy = player.vz = 0; player.yaw = -0.32; player.pitch = -0.05;
    player.iframe = 1.2; player.hurtT = 0; player.flash = 0; player.shake = 0; player.bobT = 0; player.moving = 0; day++; dayTime = 0.06; lastNightFlag = false;
    clearMobs(true); clearParticles(); clearFloatTexts(); D.deadScreen.classList.add("hidden");
    mode = "playing"; D.hud.classList.remove("hidden"); floatLayer.style.display = ""; updateHearts(); refreshViewItem(true); updateGuide(); updateClockUI(true);
    if (IS_TOUCH) D.touchUI.classList.remove("hidden");
    showBanner("A NEW DAWN", "Day " + day + " begins"); audio.sfx("respawn"); saveGame();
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
  function refreshHotbar() {
    if (!D.hotbar) return;
    for (var i = 0; i < 9; i++) {
      var id = hotbar[i], el = D.hotbar.children[i]; if (!el) continue;
      if (id && !ITEMS[id]) id = hotbar[i] = null;
      if (id && !ITEMS[id].tool && getCount(id) <= 0) id = hotbar[i] = null;
      var img = el.querySelector("img"), cnt = el.querySelector(".cnt");
      if (id) { if (img.getAttribute("src") !== icons[id]) img.src = icons[id]; img.style.display = "block"; cnt.textContent = ITEMS[id].tool ? "" : String(getCount(id)); el.title = ITEMS[id].name + " — slot " + (i + 1); }
      else { img.style.display = "none"; cnt.textContent = ""; el.title = "Empty slot " + (i + 1); }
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
    if (id === "log" && !flags.wood) { flags.wood = true; updateGuide(); }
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
  function craft(r) {
    if (!r || !canCraft(r)) { audio.sfx("error"); return false; }
    for (var k in r.need) { inv[k] = (inv[k] || 0) - r.need[k]; if (inv[k] <= 0) { delete inv[k]; for (var i = 0; i < 9; i++) if (hotbar[i] === k) hotbar[i] = null; } }
    inv[r.out] = (inv[r.out] || 0) + r.n; ensureHotbarFor(r.out);
    if (r.out === "workbench") flags.craftedBench = true;
    if (r.out === "pick_wood") flags.craftedPick = true;
    var at = hotbar.indexOf(r.out); if (at >= 0) sel = at;
    refreshHotbar(); refreshViewItem(false); showItemName(); updateGuide();
    feedItem(r.out, r.n); audio.sfx("craft");
    if (mode === "inventory") refreshInventory();
    saveTimer = Math.max(saveTimer, 4.6);
    return true;
  }
  function updateGuide() {
    if (!D.guideList) return;
    var done = { wood: !!flags.wood, bench: !!(flags.craftedBench && flags.craftedPick), torch: !!flags.torched, night: !!flags.survivedNight };
    var count = 0; for (var k in done) if (done[k]) count++;
    var lis = D.guideList.querySelectorAll("li");
    for (var i = 0; i < lis.length; i++) { var st = lis[i].getAttribute("data-step"); lis[i].classList.toggle("done", !!done[st]); }
    D.guideCount.textContent = count + "/4";
  }
  function refreshInventory() {
    if (!D.packGrid) return;
    D.invSlotNum.textContent = String(sel + 1);
    var owned = []; for (var i = 0; i < ITEM_ORDER.length; i++) if (getCount(ITEM_ORDER[i]) > 0) owned.push(ITEM_ORDER[i]);
    D.packEmpty.classList.toggle("hidden", owned.length > 0);
    var html = "";
    for (var k = 0; k < owned.length; k++) { var id = owned[k], it = ITEMS[id]; html += '<button class="packItem" type="button" data-item="' + id + '" title="Put ' + it.name + ' in slot ' + (sel + 1) + '"><span class="pcount">' + getCount(id) + '</span><img alt="" src="' + icons[id] + '"><span class="pname">' + it.name + '</span></button>'; }
    D.packGrid.innerHTML = html;
    var ch = "";
    for (var r = 0; r < RECIPES.length; r++) {
      var rec = RECIPES[r], ok = canCraft(rec), need = "", first = true;
      for (var needId in rec.need) { if (!first) need += " · "; first = false; var have = getCount(needId), good = have >= rec.need[needId]; need += ITEMS[needId].name + ' <span class="' + (good ? "ok" : "miss") + '">' + have + "/" + rec.need[needId] + '</span>'; }
      var near = rec.station ? stationNear(rec.station) : false, sn = stationName(rec.station);
      var tag = rec.station ? '<span class="rTag ' + (near ? "near" : "") + '">' + (near ? sn + " nearby" : (rec.station === "furnace" ? "Needs furnace" : "Needs workbench")) + '</span>' : "";
      ch += '<button class="recipe" type="button" data-recipe="' + rec.id + '"' + (ok ? "" : " disabled") + '><img alt="" src="' + icons[rec.out] + '"><span class="rInfo"><span class="rName">' + ITEMS[rec.out].name + ' ' + tag + '<span class="rOut">×' + rec.n + '</span></span><span class="rNeed">' + need + '</span></span><span class="rAction">' + (ok ? "Craft" : "Need more") + '</span></button>';
    }
    D.craftList.innerHTML = ch;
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
    try { var raw = localStorage.getItem(SAVE_KEY); if (!raw) return null; var s = JSON.parse(raw); if (!s || s.v !== 1 || typeof s.seed !== "number" || !s.player || !Array.isArray(s.edits)) return null; return s; } catch (e) { return null; }
  }
  function readBest() { try { var raw = localStorage.getItem(BEST_KEY); if (!raw) return null; var b = JSON.parse(raw); if (!b || typeof b.days !== "number") return null; return b; } catch (e) { return null; } }
  function writeBest() {
    var cur = readBest() || { days: 0, mined: 0, kills: 0 }, changed = false;
    if (day > cur.days) { cur.days = day; changed = true; } if (stats.mined > cur.mined) { cur.mined = stats.mined; changed = true; } if (stats.kills > cur.kills) { cur.kills = stats.kills; changed = true; }
    if (changed) { try { localStorage.setItem(BEST_KEY, JSON.stringify(cur)); } catch (e) {} }
  }
  function saveGame() {
    if (!world) return; if (mode !== "playing" && mode !== "paused" && mode !== "inventory") return;
    var sv = { v: 1, seed: world.seed, edits: world.edits.slice(-6000), inv: {}, hotbar: hotbar.slice(), sel: sel,
      player: { x: Math.round(player.x * 1000) / 1000, y: Math.round(player.y * 1000) / 1000, z: Math.round(player.z * 1000) / 1000, yaw: player.yaw, pitch: player.pitch, hp: player.hp },
      day: day, dayTime: dayTime, stats: { mined: stats.mined, placed: stats.placed, kills: stats.kills }, flags: JSON.parse(JSON.stringify(flags)), savedAt: Date.now() };
    for (var k in inv) if (inv[k] > 0) sv.inv[k] = inv[k];
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch (e) {}
    writeBest(); saveTimer = 0;
  }
  function refreshTitleUI() {
    var sv = readSave(), best = readBest(), line = "";
    if (sv) {
      D.btnContinue.classList.remove("hidden"); D.btnContinueTxt.textContent = "Continue · Day " + (sv.day || 1);
      var n = sv.edits ? sv.edits.length : 0; line = "Saved island · Day " + (sv.day || 1) + " · " + n + " block" + (n === 1 ? "" : "s") + " changed";
      if (best && best.days > 0) line += "  ·  Best: Day " + best.days + " · " + best.mined + " mined";
    } else {
      D.btnContinue.classList.add("hidden");
      line = (best && best.days > 0) ? "Best trail: Day " + best.days + " · " + best.mined + " blocks mined. No saved world yet." : "A fresh island is waiting. Nothing is saved yet.";
    }
    D.titleSaveLine.textContent = line;
    if (D.titleSeed) D.titleSeed.innerHTML = "ISLAND SEED <b>" + (world ? world.seed >>> 0 : 0) + "</b>";
  }
  function resetPlayerAtSpawn() {
    player.x = world.spawn.x; player.y = world.spawn.y; player.z = world.spawn.z; player.vx = player.vy = player.vz = 0; player.yaw = -0.32; player.pitch = -0.05;
    player.onGround = false; player.inWater = false; player.eyeInWater = false; player.hp = MAX_HP; player.hurtT = 0; player.iframe = 0; player.regenAcc = 0; player.stepDist = 0; player.bobT = 0; player.moving = 0; player.coyote = 0; player.jumpQ = 0; player.flash = 0; player.shake = 0;
  }
  function resetNewState() {
    inv = {}; hotbar = [null, null, null, null, null, null, null, null, null]; sel = 0; stats = { mined: 0, placed: 0, kills: 0 };
    flags = { wood: false, craftedBench: false, craftedPick: false, torched: false, survivedNight: false, bench: false, night: false };
    day = 1; dayTime = 0.08; lastNightFlag = false; spawnTimer = 1.6; target = null; mining = { key: "", progress: 0, time: 1, block: 0 }; crackStage = 0;
    resetPlayerAtSpawn(); clearMobs(true); clearParticles(); clearFloatTexts(); viewKey = ""; viewItem = null;
    if (viewRoot) { while (viewRoot.children.length) viewRoot.remove(viewRoot.children[0]); }
  }
  function applySave(sv) {
    inv = {}; for (var k in sv.inv) { var n = Math.floor(Number(sv.inv[k])); if (ITEMS[k] && n > 0) inv[k] = n; }
    hotbar = [null, null, null, null, null, null, null, null, null];
    if (Array.isArray(sv.hotbar)) for (var i = 0; i < 9; i++) { var id = sv.hotbar[i]; if (id && ITEMS[id] && inv[id] > 0) hotbar[i] = id; }
    sel = clamp(Math.floor(Number(sv.sel) || 0), 0, 8);
    stats = { mined: Math.max(0, Math.floor((sv.stats && sv.stats.mined) || 0)), placed: Math.max(0, Math.floor((sv.stats && sv.stats.placed) || 0)), kills: Math.max(0, Math.floor((sv.stats && sv.stats.kills) || 0)) };
    flags = { wood: !!(sv.flags && sv.flags.wood), craftedBench: !!(sv.flags && sv.flags.craftedBench), craftedPick: !!(sv.flags && sv.flags.craftedPick), torched: !!(sv.flags && sv.flags.torched), survivedNight: !!(sv.flags && sv.flags.survivedNight) };
    day = Math.max(1, Math.floor(Number(sv.day) || 1)); dayTime = clamp(Number(sv.dayTime) || 0, 0, 0.9999);
    resetPlayerAtSpawn();
    var sp = sv.player;
    if (sp && isFinite(sp.x) && isFinite(sp.y) && isFinite(sp.z)) { player.x = sp.x; player.y = sp.y; player.z = sp.z; player.yaw = isFinite(sp.yaw) ? sp.yaw : -0.32; player.pitch = clamp(isFinite(sp.pitch) ? sp.pitch : -0.06, -1.52, 1.52); if (isFinite(sp.hp) && sp.hp > 0) player.hp = clamp(sp.hp, 1, MAX_HP); }
    lastNightFlag = nightNow(); spawnTimer = 1.9; target = null; mining = { key: "", progress: 0, time: 1, block: 0 }; crackStage = 0;
    clearMobs(true); clearParticles(); clearFloatTexts(); viewKey = ""; viewItem = null; if (viewRoot) { while (viewRoot.children.length) viewRoot.remove(viewRoot.children[0]); }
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
    document.body.classList.remove("inv-open");
    D.hud.classList.remove("hidden"); floatLayer.style.display = "";
    if (IS_TOUCH) D.touchUI.classList.remove("hidden"); else D.touchUI.classList.add("hidden");
    camera.rotation.order = "YXZ"; camera.fov = 74; camera.updateProjectionMatrix();
    player.eyeInWater = false; D.waterTint.classList.remove("on"); D.hurtFlash.style.opacity = "0"; D.sunWash.style.opacity = "0";
    refreshHotbar(); refreshViewItem(true); updateHearts(); updateGuide(); updateClockUI(true);
    lastNightFlag = nightNow(); spawnTimer = 1.4; saveTimer = 0; hideBanner(); updateTargetVisuals(); updateMouseHint();
    if (isNew) showBanner("A FRESH ISLAND", "Day 1 begins", 3.4);
    audio.resetMusic();
    try { if (!IS_TOUCH) D.canvas.focus({ preventScroll: true }); } catch (e) {}
  }
  function startNewWorld(seed, skipIntroFlag) {
    if (mode === "loading") return;
    var sd = (typeof seed === "number" && isFinite(seed)) ? (seed >>> 0) : (((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1); if (!sd) sd = 1;
    mode = "loading"; audio.unlock(); releaseLock(); lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; touch.jump = false; mouseMask = 0;
    D.titleScreen.classList.add("hidden"); D.pauseScreen.classList.add("hidden"); D.deadScreen.classList.add("hidden"); D.invScreen.classList.add("hidden"); D.howScreen.classList.add("hidden"); D.hud.classList.add("hidden"); D.touchUI.classList.add("hidden"); floatLayer.style.display = "none";
    document.body.classList.remove("inv-open"); showLoader("Shaping a new island…");
    setTimeout(function () {
      try { buildWorld(sd, null); resetNewState(); hideLoader(); if (skipIntroFlag) { enterPlaying(true); saveGame(); } else { startIntro(true); } }
      catch (err) { console.error(err); hideLoader(); mode = "title"; D.titleScreen.classList.remove("hidden"); refreshTitleUI(); }
    }, 45);
  }
  function continueGame(skipIntroFlag) {
    var sv = readSave(); if (!sv) { audio.sfx("error"); return; } if (mode === "loading") return;
    mode = "loading"; audio.unlock(); releaseLock(); lmb = false; mouseDown = false; keys = {}; mouseMask = 0;
    D.titleScreen.classList.add("hidden"); D.pauseScreen.classList.add("hidden"); D.deadScreen.classList.add("hidden"); D.invScreen.classList.add("hidden"); D.howScreen.classList.add("hidden"); D.hud.classList.add("hidden"); D.touchUI.classList.add("hidden"); floatLayer.style.display = "none";
    showLoader("Unpacking your island…");
    setTimeout(function () {
      try { buildWorld(sv.seed >>> 0, sv.edits); applySave(sv); hideLoader(); if (skipIntroFlag) enterPlaying(false); else startIntro(false); }
      catch (err) { console.error(err); hideLoader(); mode = "title"; D.titleScreen.classList.remove("hidden"); refreshTitleUI(); }
    }, 45);
  }
  function pauseGame() {
    if (mode !== "playing") return;
    mode = "paused"; lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; mouseMask = 0; player.jumpQ = 0;
    updateTargetVisuals(); releaseLock(); hideBanner();
    D.hud.classList.add("hidden"); D.touchUI.classList.add("hidden"); floatLayer.style.display = "none"; D.mouseHint.classList.add("hidden");
    D.pauseDay.textContent = "Day " + day; D.pauseMined.textContent = String(stats.mined); D.pausePlaced.textContent = String(stats.placed);
    D.qualityBtn.textContent = "Quality: " + (quality === "high" ? "High" : "Low");
    D.pauseTag.textContent = "The island waits. The sun will not move until you do.";
    D.pauseScreen.classList.remove("hidden"); saveGame(); audio.sfx("click");
  }
  function resumeGame() {
    if (mode !== "paused") return;
    mode = "playing"; D.pauseScreen.classList.add("hidden"); D.howScreen.classList.add("hidden"); D.hud.classList.remove("hidden"); floatLayer.style.display = ""; if (IS_TOUCH) D.touchUI.classList.remove("hidden");
    D.hurtFlash.style.opacity = clamp(player.flash, 0, 1).toFixed(2);
    audio.unlock(); audio.sfx("click"); lastFrameT = nowMs(); refreshViewItem(false); updateMouseHint();
    try { D.canvas.focus({ preventScroll: true }); } catch (e) {}
  }
  function quitToTitle(fromDead) {
    if (mode === "title" || mode === "loading") return;
    if (!fromDead) saveGame();
    mode = "title"; lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; touch.jump = false; mouseMask = 0; player.vx = player.vy = player.vz = 0;
    releaseLock(); hideBanner(); clearFloatTexts();
    D.pauseScreen.classList.add("hidden"); D.invScreen.classList.add("hidden"); D.deadScreen.classList.add("hidden"); D.howScreen.classList.add("hidden"); D.hud.classList.add("hidden"); D.touchUI.classList.add("hidden");
    if (D.introCard) D.introCard.classList.add("hidden"); intro.active = false;
    D.titleScreen.classList.remove("hidden"); floatLayer.style.display = "none"; document.body.classList.remove("inv-open");
    if (selBox) { selBox.visible = false; ghostBox.visible = false; crackMesh.visible = false; }
    viewRoot.visible = false; audio.resetMusic(); refreshTitleUI(); titleAngle = 1.12; updateMouseHint();
  }
  function openHow(from) { howReturn = from; if (from === "pause") D.pauseScreen.classList.add("hidden"); D.howScreen.classList.remove("hidden"); audio.sfx("click"); }
  function closeHow() { D.howScreen.classList.add("hidden"); if (howReturn === "pause") D.pauseScreen.classList.remove("hidden"); else D.titleScreen.classList.remove("hidden"); audio.sfx("click"); }
  function openInventory() {
    if (mode !== "playing") return;
    mode = "inventory"; lmb = false; mouseDown = false; pendMine = false; keys = {}; touch.mine = false; mouseMask = 0; player.jumpQ = 0;
    updateTargetVisuals(); document.body.classList.add("inv-open"); refreshInventory(); D.invScreen.classList.remove("hidden"); hideBanner(); D.mouseHint.classList.add("hidden");
    releaseLock(); audio.sfx("click");
  }
  function closeInventory() {
    if (mode !== "inventory") return;
    mode = "playing"; document.body.classList.remove("inv-open"); D.invScreen.classList.add("hidden"); audio.sfx("click"); lastFrameT = nowMs();
    refreshHotbar(); refreshViewItem(false); updateMouseHint(); saveGame();
    try { D.canvas.focus({ preventScroll: true }); } catch (e) {}
  }
  function updateMouseHint() { var want = mode === "playing" && !IS_TOUCH && !isLocked; D.mouseHint.classList.toggle("hidden", !want); if (want) D.mouseHint.textContent = "Click the world to look & mine"; }

  /* ---------------------------------------------------------------- the day cycle */
  function updateClock(dt) {
    dayTime += dt / DAY_LENGTH;
    if (dayTime >= 1) {
      dayTime -= 1; day++; flags.survivedNight = true; updateGuide(); lastNightFlag = false;
      clearMobs(false); showBanner("MORNING BREAKS", "You made it to Day " + day, 3.8); audio.sfx("dawn"); saveGame();
    } else if (dayTime >= 0.5 && !lastNightFlag) {
      lastNightFlag = true; showBanner("NIGHT FALLS", "Gloamlings are waking", 3.4); audio.sfx("night"); spawnTimer = 1.05;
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
    setTimeout(function () { ignoreLockLoss = false; }, 90);
  }
  function onLockChange() {
    var was = isLocked, lockedNow = document.pointerLockElement === D.canvas;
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
    if (Math.abs(mx) > 260 || Math.abs(my) > 260) return; /* ignore pointer-lock capture jumps */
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
      if (mode === "playing" || mode === "inventory") { e.preventDefault(); if (!e.repeat) { if (mode === "playing") openInventory(); else closeInventory(); } }
      return;
    }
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
    if (e.code === "Space") { e.preventDefault(); if (!e.repeat) player.jumpQ = 0.14; keys.Space = true; return; }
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
        var b = mk("button", "slot empty", '<span class="num">' + (idx + 1) + '</span><img alt=""><span class="cnt"></span>');
        b.type = "button"; b.setAttribute("data-slot", String(idx)); b.addEventListener("click", function (e) { e.stopPropagation(); selectSlot(idx); });
        D.hotbar.appendChild(b);
      })(s);
    }
    /* buttons */
    D.btnNew.addEventListener("click", function () { audio.unlock(); audio.sfx("click"); startNewWorld(); });
    D.btnContinue.addEventListener("click", function () { audio.unlock(); audio.sfx("click"); continueGame(); });
    D.btnHow.addEventListener("click", function () { openHow("title"); });
    D.titleMute.addEventListener("click", toggleMute); D.muteBtn.addEventListener("click", toggleMute);
    D.pauseBtn.addEventListener("click", function () { pauseGame(); });
    D.howClose.addEventListener("click", closeHow); D.howDone.addEventListener("click", closeHow);
    D.resumeBtn.addEventListener("click", resumeGame);
    D.pauseHowBtn.addEventListener("click", function () { openHow("pause"); });
    D.qualityBtn.addEventListener("click", toggleQuality);
    D.newFromPause.addEventListener("click", function () { audio.unlock(); audio.sfx("click"); startNewWorld(); });
    D.quitBtn.addEventListener("click", function () { quitToTitle(false); });
    D.invClose.addEventListener("click", closeInventory);
    D.respawnBtn.addEventListener("click", function () { audio.sfx("click"); respawn(); });
    D.deadQuitBtn.addEventListener("click", function () { quitToTitle(true); });
    D.packGrid.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".packItem") : null; if (!b) return; var id = b.getAttribute("data-item"); if (!ITEMS[id]) return;
      if (mode !== "inventory") return; hotbar[sel] = id; refreshHotbar(); refreshInventory(); showItemName(id); audio.sfx("select");
    });
    D.craftList.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".recipe") : null; if (!b || b.disabled) return; var r = recipeById(b.getAttribute("data-recipe")); if (r) craft(r);
    });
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
      ch.opaque.visible = vis; if (ch.trans) ch.trans.visible = vis; if (ch.torch) ch.torch.visible = vis; if (ch.water) ch.water.visible = vis;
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
    if (mode === "playing") {
      perfAcc += Math.min(1, Math.max(0.001, rawDt)); perfFrames++;
      if (perfAcc > 3.2) {
        var avgFps = perfFrames / perfAcc; perfAcc = 0; perfFrames = 0;
        if (!perfDropped && QS.get("adaptive") !== "0" && !QS.get("quality") && avgFps < 25 && quality === "high") { perfDropped = true; applyQuality("low"); }
      }
      updateClock(dt); updateLookKeys(dt); updatePlayerPhysics(dt);
      if (mode !== "playing") { if (viewRoot) viewRoot.visible = false; renderAll(false); return; }
      updateCameraPlay(dt); recalcTargetNow(); updateAction(dt); updateMobs(dt);
      if (mode !== "playing") { if (viewRoot) viewRoot.visible = false; floatLayer.style.display = "none"; renderAll(false); return; }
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
      return { mode: mode, seed: world ? world.seed : 0, day: day, dayTime: dayTime, hp: player.hp, maxHp: MAX_HP, inWater: player.inWater, eyeInWater: player.eyeInWater, onGround: player.onGround,
        locked: isLocked, inv: Object.assign({}, inv), hotbar: hotbar.slice(), sel: sel, player: { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch },
        edits: world ? world.edits.slice(-60) : [], editsCount: world ? world.edits.length : 0, stats: Object.assign({}, stats), flags: JSON.parse(JSON.stringify(flags)), mobs: mobs.map(function (m) { return { type: m.type, x: m.x, y: m.y, z: m.z, hp: m.hp }; }), target: api.target };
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
    spawnMob: function (type, x, y, z) { var m = spawnMob(type === "husk" ? "husk" : "gloam", x, y, z); return mobs.length; },
    pause: pauseGame, resume: resumeGame, openInventory: openInventory, closeInventory: closeInventory, selectSlot: selectSlot,
    blocks: B, recipes: RECIPES, world: function () { return world; },
    getBlock: function (x, y, z) { return WD.get(world, x, y, z); },
    setBlock: function (x, y, z, b) { return setWorldBlock(x, y, z, b); },
    renderInfo: function () { return { calls: lastRenderInfo.calls, triangles: lastRenderInfo.triangles, points: lastRenderInfo.points, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }; },
    setQuality: applyQuality,
    toggleMute: toggleMute
  };
  window.__blockreach = api;

  /* ---------------------------------------------------------------- boot */
  function init() {
    try {
      atlas = WD.makeAtlas(); icons = WD.makeIcons(atlas.canvas);
      initThree(); setupUI();
      var sv = readSave();
      buildWorld(sv ? (sv.seed >>> 0) : TITLE_SEED, sv ? sv.edits : null);
      resetNewState(); mode = "title";
      refreshTitleUI(); refreshHotbar(); refreshViewItem(true); updateHearts(); updateGuide(); updateClockUI(true); syncMuteUI(); applyQuality(quality);
      ready = true; lastFrameT = nowMs(); requestAnimationFrame(frame); hideLoader();
    } catch (err) {
      console.error(err); try { D.loaderTxt.textContent = "The island failed to load. Reload to try again."; D.loader.classList.remove("gone", "hidden"); } catch (e) {}
    }
  }
  init();
})();
