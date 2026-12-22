/* Ironwake — campaign flow, player, thirteen weapons, keycards, secrets, automap and UI. */
(function () {
  "use strict";
  var IW = window.IW, THREE = window.THREE, Tex = IW.Tex, Lv = IW.Levels, L = IW.Levels, En = IW.Enemies, Wp = IW.Weapons, Au = IW.Audio;
  var CELL = Lv.CELL, WALL_H = Lv.WALL_H, TAU = Math.PI * 2;
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function damp(a, b, l, dt) { return a + (b - a) * (1 - Math.exp(-l * dt)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function fmtTime(s) { s = Math.max(0, Math.floor(s)); var m = Math.floor(s / 60), ss = s % 60; return m + ":" + (ss < 10 ? "0" : "") + ss; }
  function fmtNum(n) { n = Math.round(n || 0); return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function padScore(n) { var s = String(Math.max(0, Math.floor(n || 0))); while (s.length < 6) s = "0" + s; return s; }
  function setText(el, val) { val = String(val); if (el && el.textContent !== val) el.textContent = val; }
  function setW(el, pct) { pct = clamp(pct, 0, 100); var v = pct.toFixed(1) + "%"; if (el && el.__w !== v) { el.__w = v; el.style.width = v; } }
  function pctTxt(a, b) { return (b > 0 ? Math.round(clamp(a / b, 0, 1) * 100) : 0) + "%"; }
  function roman(n) { return ["I", "II", "III", "IV", "V"][n] || String(n + 1); }

  var QS = new URLSearchParams(location.search);
  var IS_TOUCH = QS.get("touch") === "1" ? true : QS.get("touch") === "0" ? false :
    !!((window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || (navigator.maxTouchPoints > 0 && "ontouchstart" in window));

  /* ---------------------------------------------------------------- DOM */
  var D = {
    hud: $("hud"), levelTag: $("levelTag"), levelPill: $("levelPill"), levelName: $("levelName"), objectiveTxt: $("objectiveTxt"),
    keyIcons: Array.prototype.slice.call(document.querySelectorAll(".keyIcon")),
    bossBar: $("bossBar"), bossName: $("bossName"), bossPhase: $("bossPhase"), bossFill: $("bossFill"),
    scoreTxt: $("scoreTxt"), comboTxt: $("comboTxt"), crosshair: $("crosshair"), hitmark: $("hitmark"), prompt: $("prompt"), promptTxt: $("promptTxt"),
    banner: $("banner"), bannerSub: $("bannerSub"), bannerTitle: $("bannerTitle"), feed: $("feed"), floaters: $("floaters"), powerRow: $("powerRow"),
    hpTxt: $("hpTxt"), armorTxt: $("armorTxt"), hpFill: $("hpFill"), armorFill: $("armorFill"), hpBar: document.querySelector(".bar.hp"), armorBar: document.querySelector(".bar.armor"), visor: $("visor"),
    weaponName: $("weaponName"), weaponSub: $("weaponSub"), ammoBig: $("ammoBig"), slotsWrap: $("weaponSlots"), slots: [],
    lockHint: $("lockHint"), touch: $("touch"), tStick: $("tStick"), tKnob: $("tKnob"), tFire: $("tFire"), tJump: $("tJump"), tSwap: $("tSwap"), tUse: $("tUse"), tMap: $("tMap"),
    hurt: $("hurt"), lowHp: $("lowHp"), mapOverlay: $("mapOverlay"), mapCanvas: $("mapCanvas"), mapInfo: $("mapInfo"),
    title: $("title"), titleMeta: $("titleMeta"), startBtn: $("startBtn"), continueBtn: $("continueBtn"), levelsBtn: $("levelsBtn"), howBtn: $("howBtn"),
    diffBtns: Array.prototype.slice.call(document.querySelectorAll(".diffBtn")), diffDesc: $("diffDesc"),
    story: $("story"), storyKicker: $("storyKicker"), storyTitle: $("storyTitle"), storyText: $("storyText"), storyBegin: $("storyBegin"), storyQuit: $("storyQuit"),
    levels: $("levels"), levelsGrid: $("levelsGrid"), levelsBack: $("levelsBack"), levelsClose: $("levelsClose"),
    how: $("how"), howClose: $("howClose"), howDone: $("howDone"),
    pause: $("pause"), pauseStats: $("pauseStats"), resumeBtn: $("resumeBtn"), pauseHowBtn: $("pauseHowBtn"), restartBtn: $("restartBtn"), pauseQuitBtn: $("pauseQuitBtn"), sensRange: $("sensRange"), sensVal: $("sensVal"),
    intermission: $("intermission"), intTag: $("intTag"), intTitle: $("intTitle"), intSub: $("intSub"), intRank: $("intRank"), intRating: $("intRating"),
    intKills: $("intKills"), intItems: $("intItems"), intSecrets: $("intSecrets"), intTime: $("intTime"), intAcc: $("intAcc"), intScore: $("intScore"), intBest: $("intBest"), nextBtn: $("nextBtn"), intQuitBtn: $("intQuitBtn"),
    intBarKills: $("intBarKills"), intBarItems: $("intBarItems"), intBarSecrets: $("intBarSecrets"),
    dead: $("dead"), deadTitle: $("deadTitle"), deadSub: $("deadSub"), deadLevel: $("deadLevel"), deadKills: $("deadKills"), deadTime: $("deadTime"), retryBtn: $("retryBtn"), deadQuitBtn: $("deadQuitBtn"),
    victory: $("victory"), vicText: $("vicText"), vicRank: $("vicRank"), vicRating: $("vicRating"), vicScore: $("vicScore"), vicKills: $("vicKills"), vicTime: $("vicTime"), vicAcc: $("vicAcc"), vicBest: $("vicBest"), againBtn: $("againBtn"), victoryQuitBtn: $("victoryQuitBtn"),
    boot: $("boot"), pauseBtn: $("pauseBtn"), muteBtn: $("muteBtn"), canvas: $("game"),
    levelIntro: $("levelIntro"), liNum: $("liNum"), liName: $("liName"), liObj: $("liObj"), liTip: $("liTip"),
    bossIntro: $("bossIntro"), biNum: $("biNum"), biName: $("biName"), biObj: $("biObj"),
    dmgDirs: $("dmgDirs")
  };

  /* ---------------------------------------------------------------- core state */
  var mode = "loading", ready = false, levelIndex = 0, level = null, lv = null;
  var enemies = [], pickups = [], godMode = false;
  var SAVE_KEY = "arcade.ironwake.v2", OLD_KEY = "arcade.ironwake.v1";
  var save = null;
  var runTotals = { kills: 0, items: 0, secrets: 0, shots: 0, hits: 0, score: 0, time: 0 };
  var stats = { kills: 0, spawnedTotal: 0, items: 0, itemsTotal: 0, secrets: 0, secretsTotal: 0, shots: 0, hits: 0, score: 0, time: 0, combo: 0, comboT: 0 };
  var AMMO_MAX = { bullets: 200, shells: 50, rockets: 20, cells: 300, fuel: 120 };
  function ammoCap(kind) { return AMMO_MAX[kind] * (backpack ? 2 : 1); }
  var owned = Wp.LIST.map(function (_, i) { return i < 2; });
  var ammo = { bullets: 50, shells: 0, rockets: 0, cells: 0, fuel: 0 };
  var cards = { blue: false, yellow: false, red: false };
  var currentWeapon = 1, lastWeapon = 0, fireCd = 0, spin = 0, spinSound = false, bloom = 0, switchT = 0;
  var player = { x: 0, z: 0, y: 0, vy: 0, vx: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, armor: 0, armorTier: 0, dead: false, grounded: true, bobT: 0, moveAmt: 0, stepT: 0, radius: 0.38 };
  var keys = {}, mouseDown = false, dragging = false, lastMX = 0, lastMY = 0, locked = false, ignoreUnlock = false, hasLooked = false, lastAutoPause = 0, lockHintT = 0, fireTapT = 0;
  var stick = { id: null, x: 0, y: 0, cx: 0, cy: 0 }, touchFire = false, lookPtr = null, lookX = 0, lookY = 0;
  var lookDX = 0, lookDY = 0, kickPitch = 0, kickYaw = 0, trauma = 0, hurtFlash = 0, invulnT = 0, berserkT = 0, hazmatT = 0, hurtCd = 0, hazardT = 0, muzzleFlashT = 0, hitmarkT = 0, hitmarkCritFlag = false;
  var backpack = false, areaMap = false, teleportCd = 0, teleportLock = false, crushT = 0, respawnT = 26, deadSpawns = [], infightsSeen = 0;
  var regenT = 0, regenTick = 0, radar = false, jumpCd = 0;
  var bannerTimer = 0, titleT = 0, emberAcc = 0, worldTime = 0, visorT = 0, crossGapCache = -1, howReturn = "title", currentMusic = "none", lastT = 0, titleBoss = null, titleLights = [], titleCoreGlow = null;
  var introT = 0, INTRO_DUR = 2.35, introLook = 0, bossCardT = 0, bossCardShown = false, hitmarkKillT = 0, dmgArrows = [], scorchDecals = [], scorchGeo = null, scorchMat = null, bloodDecals = [], bloodGeo = null, bloodMat = null;
  var storyEpisode = 0, storyAction = "begin", mapOpen = false, mapTemp = false, promptState = false, promptMode = "", powerKey = "", titleSceneActive = false;
  var ctx = null;

  /* ---------------------------------------------------------------- renderer */
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: D.canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  } catch (e) {
    if (D.boot) D.boot.querySelector("span").textContent = "WEBGL UNAVAILABLE — TRY ANOTHER BROWSER";
    throw e;
  }
  function isSoftwareGL(r) {
    try {
      var gl = r.getContext();
      var ext = gl.getExtension("WEBGL_debug_renderer_info");
      var name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(name || ""));
    } catch (e) { return false; }
  }
  var IS_SOFT = isSoftwareGL(renderer);
  if (IS_SOFT) Tex.software = true;
  renderer.setPixelRatio(1); renderer.autoClear = false; renderer.setClearColor(0x090504, 1); renderer.info.autoReset = false;
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(80, 1.6, 0.05, 150); camera.rotation.order = "YXZ";
  scene.add(camera);
  var fx = IW.createFX(scene);
  var muzzleLight = new THREE.PointLight(0xffb050, 0, 12, 1.7); scene.add(muzzleLight);
  var renderW = 800, renderH = 520;

  function resize() {
    var cw = Math.max(240, window.innerWidth || 1100), ch = Math.max(200, window.innerHeight || 720);
    /* Software GL pays for every fragment on the CPU. The pixel-art look stays
       crisp at a slightly smaller internal buffer; real GPUs keep full size. */
    var fac = IS_SOFT ? (cw < 700 ? 0.52 : 0.45) : (cw < 700 ? 0.62 : 0.56);
    var w = clamp(Math.round(cw * fac), 260, IS_SOFT ? 640 : 760);
    var h = Math.max(170, Math.round(w * ch / cw));
    if (w === renderW && h === renderH) return;
    renderW = w; renderH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (Wp && Wp.setAspect) Wp.setAspect(w / h);
  }
  window.addEventListener("resize", resize);

  /* ---------------------------------------------------------------- pickups */
  var pickMats = {}, pickSprites = {}, pickAssetKey = {};
  function pm(hex, em, ei, rough, metal) {
    var k = "m" + hex + "_" + (em || 0) + "_" + ei + "_" + rough + "_" + metal;
    if (!pickMats[k]) pickMats[k] = Tex.std({ color: hex, emissive: em || 0x000000, emissiveIntensity: ei || 0, roughness: rough == null ? 0.45 : rough, metalness: metal == null ? 0.25 : metal });
    return pickMats[k];
  }
  function pickSprite(color, op) {
    var k = color + "_" + op;
    if (!pickSprites[k]) pickSprites[k] = new THREE.SpriteMaterial({ map: Tex.get("glow"), color: color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending });
    return pickSprites[k];
  }
  function addPickSprite(g, color, scale, y, op) {
    var s = new THREE.Sprite(pickSprite(color, op == null ? 0.45 : op)); s.scale.setScalar(scale); s.position.y = y || 0.05; g.add(s); return s;
  }
  var WEAPON_PICK = { breacher: 0xffa24a, vulcan: 0xffc07a, hammer: 0xff7a2a, ion: 0x63e6ff, twin: 0xffb050, ripper: 0xff5a3a, sunfire: 0x9aff6a, rail: 0x8fe6ff, rime: 0xbfefff, thumper: 0xb8ff6a, arc: 0xd0ff8a };
  function plateMesh(matCore, matTrim) {
    var sh = new THREE.Shape(); var pts = [[-0.2, 0.25], [0.2, 0.25], [0.27, 0.06], [0.15, -0.14], [0, -0.3], [-0.15, -0.14], [-0.27, 0.06]];
    for (var i = 0; i < pts.length; i++) { if (i) sh.lineTo(pts[i][0], pts[i][1]); else sh.moveTo(pts[i][0], pts[i][1]); }
    sh.closePath();
    var eg = new THREE.ExtrudeGeometry(sh, { depth: 0.09, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1, steps: 1 }); eg.translate(0, 0, -0.045);
    var g = new THREE.Group();
    var plate = new THREE.Mesh(eg, matCore); g.add(plate);
    var bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.32, 0.155), matTrim); g.add(bar);
    var top = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.16), matTrim); top.position.y = 0.11; g.add(top);
    return g;
  }
  function makePickupMesh(type, info) {
    var g = new THREE.Group();
    var ck = type + ":" + (info && info.weapon || "") + ":" + (info && info.key || "");
    if (pickAssetKey[ck]) { g.add(pickAssetKey[ck].clone()); return g; }
    if (type === "stim") {
      var v1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 4, 8), pm(0x4ee06a, 0x1a8a34, 0.7, 0.3, 0.1)); v1.position.y = 0.02; g.add(v1);
      var b1 = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 5, 10), pm(0xe8f0e0, 0x555544, 0.2, 0.5, 0.1)); b1.rotation.x = Math.PI / 2; g.add(b1);
      var c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.07, 8), pm(0x2b2724, 0x000000, 0, 0.6, 0.5)); c1.position.y = 0.25; g.add(c1);
      addPickSprite(g, 0x6aff8a, 1.2, 0.05);
    } else if (type === "medkit") {
      var box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.34), pm(0xe8e2d6, 0x4a4034, 0.22, 0.55, 0.12)); box.position.y = 0.06; g.add(box);
      var crossA = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.36), pm(0xff4a36, 0xaa1a0a, 1.1, 0.3, 0.1)); crossA.position.y = 0.1; g.add(crossA);
      var crossB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.36), pm(0xff4a36, 0xaa1a0a, 1.1, 0.3, 0.1)); crossB.position.y = 0.1; g.add(crossB);
      var latch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.06), pm(0x8a7a5a, 0x3a2a10, 0.3, 0.4, 0.7)); latch.position.set(0, 0.23, 0); g.add(latch);
      addPickSprite(g, 0xff5a46, 1.4, 0.08);
    } else if (type === "supercharge") {
      var orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 9), pm(0x66c8ff, 0x1a7ad0, 1.5, 0.2, 0.2)); orb.position.y = 0.05; g.add(orb);
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.03, 6, 16), pm(0xd8f0ff, 0x3a9ae0, 1.1, 0.3, 0.5)); ring.rotation.x = Math.PI / 2; g.add(ring);
      addPickSprite(g, 0x6cd0ff, 2.0, 0.05, 0.55);
    } else if (type === "armor") {
      var p1 = plateMesh(pm(0x4ee07a, 0x128a3c, 0.85, 0.3, 0.35), pm(0xd0f0d8, 0x2a6a40, 0.2, 0.35, 0.6)); g.add(p1);
      addPickSprite(g, 0x5cff8a, 1.5, 0.02);
    } else if (type === "megaarmor") {
      var p2 = plateMesh(pm(0x58b8ff, 0x1458c0, 1.1, 0.22, 0.5), pm(0xe4f2ff, 0x2a5a9a, 0.25, 0.3, 0.7)); g.add(p2);
      addPickSprite(g, 0x66c8ff, 1.7, 0.02, 0.55);
    } else if (type === "bullets") {
      var bx = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.26), pm(0x5a5248, 0x1a1610, 0.2, 0.5, 0.5)); bx.position.y = 0.04; g.add(bx);
      var lid = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.28), pm(0x8a7a4a, 0x2a2210, 0.25, 0.4, 0.7)); lid.position.y = 0.16; g.add(lid);
      for (var i = 0; i < 4; i++) { var rnd1 = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 6), pm(0xffd070, 0x6a4a10, 0.5, 0.3, 0.85)); rnd1.position.set(-0.13 + i * 0.085, 0.24, 0.02); g.add(rnd1); }
      addPickSprite(g, 0xffc070, 1.3, 0.05);
    } else if (type === "shells") {
      [-0.11, 0, 0.11].forEach(function (xx, j) {
        var body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 8), pm(0xc23a2a, 0x561208, 0.4, 0.5, 0.15)); body.position.set(xx, 0.02 + (j === 1 ? 0.05 : 0), j === 1 ? -0.04 : 0.03); g.add(body);
        var base = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.07, 8), pm(0xdca650, 0x5a3a10, 0.25, 0.35, 0.8)); base.position.set(xx, -0.13 + (j === 1 ? 0.05 : 0), j === 1 ? -0.04 : 0.03); g.add(base);
      });
      addPickSprite(g, 0xffa24a, 1.4, 0.02);
    } else if (type === "rockets") {
      [-0.1, 0.1].forEach(function (xx, j) {
        var rk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 8), pm(0xb8b0a2, 0x3a342a, 0.3, 0.4, 0.65)); rk.position.set(xx, 0.04, j ? 0.05 : -0.04); g.add(rk);
        var tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 8), pm(0xff5a3a, 0x8a1a0a, 0.9, 0.4, 0.2)); tip.position.set(xx, 0.27, j ? 0.05 : -0.04); g.add(tip);
        var fin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 8), pm(0xffb050, 0x5a3a10, 0.4, 0.4, 0.6)); fin.position.set(xx, -0.13, j ? 0.05 : -0.04); g.add(fin);
      });
      addPickSprite(g, 0xff8a3a, 1.5, 0.04);
    } else if (type === "cells") {
      var can = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 9), pm(0x8ceeff, 0x2ac7f0, 1.35, 0.25, 0.3)); g.add(can);
      var ctop = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.06, 9), pm(0x4e535c, 0x000000, 0, 0.45, 0.75)); ctop.position.y = 0.2; g.add(ctop);
      var cbot = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.06, 9), pm(0x4e535c, 0x000000, 0, 0.45, 0.75)); cbot.position.y = -0.2; g.add(cbot);
      var cr = new THREE.Mesh(new THREE.TorusGeometry(0.126, 0.022, 5, 12), pm(0x4e535c, 0x000000, 0, 0.45, 0.75)); cr.rotation.x = Math.PI / 2; cr.position.y = 0.02; g.add(cr);
      addPickSprite(g, 0x6fe6ff, 1.65, 0.02, 0.5);
    } else if (type === "fuel") {
      var fcan = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.36, 9), pm(0xbfefff, 0x2aa8e0, 1.3, 0.25, 0.3)); g.add(fcan);
      var fband = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 5, 12), pm(0x4e535c, 0x000000, 0, 0.45, 0.75)); fband.rotation.x = Math.PI / 2; fband.position.y = 0.08; g.add(fband);
      var fcap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.1, 8), pm(0xe8fbff, 0x5ad0ff, 0.8, 0.3, 0.5)); fcap.position.y = 0.25; g.add(fcap);
      var ftop = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.05, 9), pm(0x9fe8ff, 0x3ab8e8, 0.9, 0.3, 0.4)); ftop.position.y = -0.2; g.add(ftop);
      addPickSprite(g, 0x8fe6ff, 1.6, 0.04, 0.5);
    } else if (type === "regen") {
      var rgbox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.3), pm(0xe8f8f0, 0x3a7a5a, 0.3, 0.5, 0.2)); rgbox.position.y = 0.05; g.add(rgbox);
      var rgA = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.32), pm(0x7affc0, 0x1ac07a, 1.2, 0.3, 0.1)); rgA.position.y = 0.08; g.add(rgA);
      var rgB = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.32), pm(0x7affc0, 0x1ac07a, 1.2, 0.3, 0.1)); rgB.position.y = 0.08; g.add(rgB);
      addPickSprite(g, 0x7affc0, 1.5, 0.08, 0.5);
    } else if (type === "radar") {
      var rdish = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.18, 12), pm(0xbfe6f5, 0x246a8a, 0.6, 0.35, 0.55)); rdish.rotation.x = Math.PI; rdish.position.y = 0.16; g.add(rdish);
      var rst = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.26, 7), pm(0x4e535c, 0x101010, 0.2, 0.45, 0.75)); rst.position.y = 0.0; g.add(rst);
      var rtip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 6), pm(0xff6a5a, 0xb01a0a, 1.7, 0.3, 0.2)); rtip.position.y = 0.27; g.add(rtip);
      var rring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.024, 5, 16), pm(0xff6a5a, 0xb01a0a, 1.2, 0.35, 0.3)); rring.rotation.x = Math.PI / 2; rring.position.y = 0.04; g.add(rring);
      addPickSprite(g, 0xff6a5a, 1.6, 0.06, 0.5);
    } else if (type === "invuln") {
      var shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), pm(0x8fffb2, 0x2ae07a, 1.7, 0.15, 0.2)); shard.position.y = 0.1; g.add(shard);
      var halo = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 16), pm(0xd0ffe0, 0x3ad080, 1.1, 0.3, 0.5)); halo.rotation.x = Math.PI / 2; halo.position.y = 0.1; g.add(halo);
      var ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 5, 14), pm(0xffe08a, 0x8a6a10, 0.9, 0.3, 0.6)); ring2.position.y = 0.1; ring2.rotation.y = 0.7; g.add(ring2);
      addPickSprite(g, 0x8fffb2, 2.1, 0.1, 0.55);
    } else if (type === "berserk") {
      var bk = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.3), pm(0x3a1612, 0x140604, 0.2, 0.5, 0.4)); bk.position.y = 0.06; g.add(bk);
      var bkc = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.32), pm(0xff4a2a, 0xb01a0a, 1.4, 0.3, 0.15)); bkc.position.y = 0.08; g.add(bkc);
      var band = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.32), pm(0xffe0b0, 0x7a4a1a, 0.4, 0.4, 0.4)); band.position.y = 0.2; g.add(band);
      addPickSprite(g, 0xff5a3a, 1.6, 0.08, 0.55);
    } else if (type === "hazmat") {
      var hz = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.42, 10), pm(0xffd044, 0x8a6a10, 0.7, 0.45, 0.35)); hz.position.y = 0.05; g.add(hz);
      var band1 = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.024, 5, 12), pm(0x2a2622, 0x000000, 0, 0.5, 0.5)); band1.rotation.x = Math.PI / 2; band1.position.y = 0.05; g.add(band1);
      var band2 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 5, 12), pm(0x2a2622, 0x000000, 0, 0.5, 0.5)); band2.rotation.x = Math.PI / 2; band2.position.y = -0.08; g.add(band2);
      var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.1, 8), pm(0x3a3632, 0x000000, 0, 0.5, 0.6)); cap.position.y = 0.3; g.add(cap);
      addPickSprite(g, 0xffd044, 1.5, 0.08, 0.5);
    } else if (type === "healthbonus") {
      var hb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), pm(0x7ad0ff, 0x2a8ae0, 1.6, 0.2, 0.2)); hb.position.y = 0.02; g.add(hb);
      addPickSprite(g, 0x6cc4ff, 0.9, 0.02, 0.5);
    } else if (type === "armorbonus") {
      var ab = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), pm(0x5cff8a, 0x1a9a4a, 1.4, 0.25, 0.3)); ab.position.y = 0.03; g.add(ab);
      addPickSprite(g, 0x5cff8a, 0.9, 0.03, 0.5);
    } else if (type === "soulorb") {
      var so = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 9), pm(0x8a9bff, 0x3a4ae0, 1.6, 0.2, 0.2)); so.position.y = 0.06; g.add(so);
      var sor = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.026, 6, 14), pm(0xd8e0ff, 0x4a5ae0, 1.2, 0.3, 0.5)); sor.rotation.x = Math.PI / 2; sor.position.y = 0.06; g.add(sor);
      addPickSprite(g, 0x8a9bff, 1.8, 0.06, 0.5);
    } else if (type === "backpack") {
      var bp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.26), pm(0x4a5a3a, 0x141c0c, 0.18, 0.75, 0.1)); bp.position.y = 0.02; g.add(bp);
      var bpFlap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.28), pm(0x5a6a48, 0x1a2410, 0.18, 0.75, 0.1)); bpFlap.position.y = 0.23; g.add(bpFlap);
      var bpP1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.08), pm(0x6a5a3a, 0x221a0c, 0.2, 0.6, 0.2)); bpP1.position.set(-0.13, -0.06, 0.15); g.add(bpP1);
      var bpP2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.08), pm(0x6a5a3a, 0x221a0c, 0.2, 0.6, 0.2)); bpP2.position.set(0.13, -0.06, 0.15); g.add(bpP2);
      var bpStrap = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 5, 12), pm(0xdca650, 0x5a3a10, 0.3, 0.4, 0.7)); bpStrap.position.y = 0.1; bpStrap.rotation.y = Math.PI / 2; g.add(bpStrap);
      addPickSprite(g, 0xffc070, 1.6, 0.08, 0.5);
    } else if (type === "map") {
      var mpT = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.4), pm(0x2a2e33, 0x0a0c0e, 0.2, 0.5, 0.5)); mpT.position.y = 0.06; g.add(mpT);
      var mpS = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.3), pm(0x5cffb0, 0x22a866, 1.7, 0.3, 0.1)); mpS.position.y = 0.11; g.add(mpS);
      addPickSprite(g, 0x5cffb0, 1.5, 0.12, 0.5);
    } else if (type.indexOf("key_") === 0) {
      var key = type.slice(4), kc = key === "blue" ? 0x49a8ff : key === "yellow" ? 0xffd044 : 0xff4a32;
      var card = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.055), pm(0xd8d0c0, 0x4a4438, 0.25, 0.45, 0.35)); card.position.y = 0.05; g.add(card);
      var stripK = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.065), pm(kc, kc, 1.8, 0.3, 0.2)); stripK.position.y = 0.05; g.add(stripK);
      var chip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.075), pm(0xffe0a0, 0x7a5a1a, 0.6, 0.35, 0.8)); chip.position.set(-0.13, 0.05, 0); g.add(chip);
      var clipK = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.018, 5, 10), pm(0xdca650, 0x5a3a10, 0.3, 0.35, 0.8)); clipK.position.set(0.2, 0.2, 0); g.add(clipK);
      addPickSprite(g, kc, 1.5, 0.08, 0.5);
    } else if (type === "weapon") {
      var wid = info && info.weapon || "breacher", wcol = WEAPON_PICK[wid] || 0xffc070;
      var base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.5), pm(0x3a3430, 0x120e0c, 0.2, 0.5, 0.6)); base.position.y = 0.0; g.add(base);
      var trimW = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.54), pm(0xdca650, 0x5a3a10, 0.35, 0.4, 0.8)); trimW.position.y = 0.07; g.add(trimW);
      var body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.16), pm(0x8a8f98, 0x2a2c30, 0.2, 0.4, 0.75)); body.position.set(-0.1, 0.2, 0); g.add(body);
      var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.44, 8), pm(0x5a5f68, 0x1a1c20, 0.2, 0.4, 0.75)); barrel.rotation.z = Math.PI / 2; barrel.position.set(0.3, 0.22, 0); g.add(barrel);
      var grip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.12), pm(0x6a523e, 0x2a1e12, 0.2, 0.7, 0.1)); grip.position.set(-0.22, 0.1, 0); grip.rotation.z = 0.25; g.add(grip);
      var glow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.18), pm(wcol, wcol, 1.9, 0.3, 0.2)); glow.position.set(0.12, 0.28, 0); g.add(glow);
      addPickSprite(g, wcol, 2.1, 0.16, 0.5);
    }
    Tex.mergeRigid(g);
    pickAssetKey[ck] = g;
    var out = new THREE.Group(); out.add(g.clone()); return out;
  }
  function disposePickupGroup(g) {
    if (!g) return;
    g.traverse(function (o) { if (o.isMesh && o.geometry) o.geometry.dispose(); });
  }
  function spawnPickup(type, x, z, opts) {
    if (!level || level.isSolid(x, z)) return null;
    var bs = level.blockers || [];
    for (var k = 0; k < bs.length; k++) {
      var b = bs[k], bx = x - b.x, bz = z - b.z, bd = Math.sqrt(bx * bx + bz * bz), need = b.r + 0.6;
      if (bd < need) {
        if (bd < 0.01) { bx = 1; bz = 0; bd = 1; }
        x = b.x + bx / bd * need; z = b.z + bz / bd * need;
        if (level.isSolid(x, z)) return null;
      }
    }
    var g = makePickupMesh(type, opts); g.position.set(x, 0.56, z); scene.add(g);
    var p = { type: type, x: x, z: z, group: g, phase: Math.random() * 6.28, baseY: 0.56, temp: !!(opts && opts.temp), weapon: opts && opts.weapon, key: opts && opts.key };
    pickups.push(p); return p;
  }
  function disposePickups() { for (var i = 0; i < pickups.length; i++) { if (pickups[i].group.parent) scene.remove(pickups[i].group); disposePickupGroup(pickups[i].group); } pickups.length = 0; }

  /* ---------------------------------------------------------------- floaters, feed, banner */
  var _pv = new THREE.Vector3();
  function addFloaterWorld(wx, wy, wz, text, cls) {
    if (!camera) return;
    camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    _pv.set(wx, wy, wz).project(camera);
    if (_pv.z > 1 || _pv.z < -1 || Math.abs(_pv.x) > 1.15 || Math.abs(_pv.y) > 1.15) return;
    var el = document.createElement("div"); el.className = "floater " + (cls || ""); el.textContent = text;
    el.style.left = ((_pv.x * 0.5 + 0.5) * 100).toFixed(2) + "%"; el.style.top = ((-_pv.y * 0.5 + 0.5) * 100).toFixed(2) + "%";
    D.floaters.appendChild(el);
    while (D.floaters.children.length > 16) D.floaters.removeChild(D.floaters.firstChild);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 680);
  }
  function addFeed(text, cls) {
    var el = document.createElement("div"); el.className = "feedItem " + (cls || ""); el.textContent = text;
    D.feed.appendChild(el);
    while (D.feed.children.length > 5) D.feed.removeChild(D.feed.firstChild);
    setTimeout(function () { el.classList.add("out"); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320); }, 2500);
  }
  function clearFeed() { while (D.feed.firstChild) D.feed.removeChild(D.feed.firstChild); while (D.floaters.firstChild) D.floaters.removeChild(D.floaters.firstChild); }
  function showBanner(sub, title, cls, dur) {
    setText(D.bannerSub, sub || ""); setText(D.bannerTitle, title || "");
    D.banner.className = cls || "";
    void D.banner.offsetWidth;
    D.banner.classList.add("show");
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { D.banner.classList.remove("show"); bannerTimer = 0; }, dur || 2300);
  }
  function hideBanner() { if (bannerTimer) clearTimeout(bannerTimer); bannerTimer = 0; D.banner.classList.remove("show"); }

  /* ---------------------------------------------------------------- intro cards, boss card & damage arrows */
  function levelTip(def) {
    if (def.boss) return L.bossTip(def.boss.type);
    if (def.episode === 0) return "WASD move · Mouse look · LMB fire · Space jump · 1-9 swap · E use · Tab map · Esc pause";
    if (def.episode === 1) return "Find keycards to open colour-coded doors. Press E on odd walls to open secrets.";
    return "Use the heavy weapons on the big ones. Tab opens the automap; secrets hide extra ammunition.";
  }
  function hideIntroCards() {
    if (D.levelIntro) { D.levelIntro.classList.add("hidden"); D.levelIntro.classList.remove("show"); }
    if (D.bossIntro) { D.bossIntro.classList.add("hidden"); D.bossIntro.classList.remove("show"); }
  }
  function startLevelIntro() {
    endIntro();
    hideIntroCards();
    introT = INTRO_DUR; introLook = 0; bossCardShown = false;
    if (D.levelIntro) {
      setText(D.liNum, "EPISODE " + roman(lv.def.episode) + " · " + lv.def.number + " · " + lv.def.theme.toUpperCase());
      setText(D.liName, lv.def.name);
      setText(D.liObj, lv.def.objective);
      setText(D.liTip, levelTip(lv.def));
      D.levelIntro.classList.remove("hidden");
      void D.levelIntro.offsetWidth;
      D.levelIntro.classList.add("show");
    }
    D.hud.classList.add("inIntro");
    if (IS_TOUCH) D.touch.classList.add("hidden");
    try { Au.sfx("levelStart"); } catch (e) {}
  }
  function endIntro() {
    var was = introT > 0;
    introT = 0;
    if (D.levelIntro) { D.levelIntro.classList.remove("show"); D.levelIntro.classList.add("hidden"); }
    D.hud.classList.remove("inIntro");
    if (isTouch()) D.touch.classList.remove("hidden");
    camera.fov = 80; camera.updateProjectionMatrix();
    lastT = performance.now();
    if (was && mode === "playing" && lv && lv.bossRef && !lv.bossDead && !bossCardShown) showBossCard(lv.bossRef);
  }
  function isTouch() { return IS_TOUCH; }
  function stepIntro(dt) {
    introT -= dt;
    introLook += dt;
    var k = clamp(1 - introT / INTRO_DUR, 0, 1);
    var e = k * k * (3 - 2 * k);
    var sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
    // Start high and behind the player's shoulder, then sweep down into the visor.
    var bx = player.x + sy * 4.9 * (1 - e) + cy * 1.5 * (1 - e);
    var bz = player.z + cy * 4.9 * (1 - e) - sy * 1.5 * (1 - e);
    var by = 1.62 + 2.55 * (1 - e) + (player.y || 0) * e;
    camera.position.set(lerp(bx, player.x, e * e), lerp(by, player.y + 1.62, e * e), lerp(bz, player.z, e * e));
    camera.rotation.set(-0.26 * (1 - e) * (1 - e), player.yaw - 0.16 * (1 - e) * (1 - e) + Math.sin(introLook * 2.1) * 0.012 * (1 - e), 0.075 * (1 - e) * (1 - e), "YXZ");
    camera.fov = 80 + 20 * (1 - e) * (1 - e);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    Lv.update(level, dt);
    emberAcc += dt;
    while (emberAcc > 0.075) { emberAcc -= 0.075; fx.ambientEmber(player.x, player.z, 11.5, 4.2); }
    fx.update(dt, null);
    renderer.info.reset();
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    if (introT <= 0) endIntro();
  }
  function showBossCard(boss) {
    if (!D.bossIntro || !boss) return;
    bossCardT = 2.5; bossCardShown = true;
    hasLooked = true; D.lockHint.classList.add("hidden");
    var st = boss.stats;
    setText(D.biNum, (lv ? lv.def.number + " · " + lv.def.name.toUpperCase() : "BOSS"));
    setText(D.biName, st.name.toUpperCase());
    setText(D.biObj, L.bossTip(boss.type));
    D.bossIntro.classList.remove("hidden");
    void D.bossIntro.offsetWidth;
    D.bossIntro.classList.add("show");
    D.hud.classList.add("inIntro");
    trauma = Math.min(1, trauma + 0.5);
    try { Au.sfx("bossIntro"); } catch (e) {}
  }
  function hideBossCard() {
    bossCardT = 0;
    if (D.bossIntro) { D.bossIntro.classList.remove("show"); D.bossIntro.classList.add("hidden"); }
    if (mode === "playing" && introT <= 0) D.hud.classList.remove("inIntro");
  }
  function setDmgArrow(k, deg, life) {
    if (!D.dmgDirs) return;
    var el = D.dmgDirs.children[k];
    if (!el) return;
    el.style.opacity = clamp(life * 1.5, 0, 1).toFixed(2);
    el.style.transform = "rotate(" + deg.toFixed(1) + "deg) translateY(-128px)";
  }
  function addDmgArrow(sx, sz) {
    if (!D.dmgDirs || sx == null || sz == null) return;
    var dx = sx - player.x, dz = sz - player.z, l = Math.sqrt(dx * dx + dz * dz);
    if (l < 0.01) return;
    dx /= l; dz /= l;
    var sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
    var fwd = -sy * dx - cy * dz, right = cy * dx - sy * dz;
    var deg = Math.atan2(right, fwd) * 180 / Math.PI;
    var slot = { deg: deg, life: 1.05 };
    if (dmgArrows.length < 3) dmgArrows.push(slot); else dmgArrows[0] = slot;
    setDmgArrow(dmgArrows.indexOf(slot), deg, slot.life);
  }
  function updateDmgArrows(dt) {
    for (var i = 0; i < dmgArrows.length; i++) {
      var a = dmgArrows[i]; if (a.life <= 0) { setDmgArrow(i, a.deg, 0); continue; }
      a.life -= dt;
      setDmgArrow(i, a.deg, Math.max(0, a.life));
    }
  }
  function resetDmgArrows() { dmgArrows.length = 0; if (D.dmgDirs) for (var i = 0; i < D.dmgDirs.children.length; i++) D.dmgDirs.children[i].style.opacity = "0"; }

  /* ---------------------------------------------------------------- helmet visor portrait */
  var visorCtx = D.visor ? D.visor.getContext("2d") : null;
  function drawVisor() {
    if (!visorCtx) return;
    var g = visorCtx, w = 72, h = 72, hp = player.hp, low = hp <= 30, mid = hp <= 60, t = performance.now() * 0.001;
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#0d0806"; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,150,70,0.07)"; for (var gx = 6; gx < w; gx += 8) g.fillRect(gx, 0, 1, h);
    var dome = g.createLinearGradient(0, 4, 0, h); dome.addColorStop(0, mid ? "#6b584b" : "#5c4b40"); dome.addColorStop(0.5, "#33271f"); dome.addColorStop(1, "#17100c");
    g.fillStyle = dome; g.beginPath();
    g.moveTo(7, 66); g.quadraticCurveTo(2, 42, 10, 24); g.quadraticCurveTo(18, 7, 36, 5); g.quadraticCurveTo(54, 7, 62, 24); g.quadraticCurveTo(70, 42, 65, 66); g.closePath(); g.fill();
    g.strokeStyle = "rgba(255,176,96,0.55)"; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = "#2a211b"; g.fillRect(21, 12, 30, 7);
    g.fillStyle = "#ffb766"; g.fillRect(24, 9, 24, 1);
    g.fillStyle = "#8a7563"; g.fillRect(10, 35, 4, 4); g.fillRect(58, 35, 4, 4);
    var pulse = 0.72 + 0.28 * Math.sin(t * 7);
    g.save();
    g.shadowColor = low ? "#ff3a1c" : (invulnT > 0 ? "#7ae8ff" : "#ff9a30"); g.shadowBlur = low ? 10 * pulse : 7;
    g.fillStyle = invulnT > 0 ? "#9fe8ff" : (low ? "rgb(255," + Math.round(66 + 46 * pulse) + ",38)" : (mid ? "#ff8a3e" : "#ffb24a"));
    g.beginPath(); g.moveTo(13, 27); g.lineTo(59, 27); g.lineTo(52, 40); g.lineTo(41, 43); g.lineTo(37, 55); g.lineTo(35, 43); g.lineTo(20, 40); g.closePath(); g.fill();
    g.restore();
    g.fillStyle = low ? "#ffe2d0" : "#fff2cf";
    if (berserkT > 0) { g.fillStyle = "#ff5030"; g.fillRect(19, 29, 12, 5); g.fillRect(43, 29, 12, 5); }
    else { g.fillRect(19, 30, 10, 3); g.fillRect(43, 30, 10, 3); }
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(13, 38, 46, 2);
    g.fillStyle = "#0e0907";
    for (var i = 0; i < 3; i++) { g.fillRect(16 + i * 3, 48 + i * 5, 11, 2); g.fillRect(45 - i * 3, 48 + i * 5, 11, 2); }
    if (hp < 75) {
      g.strokeStyle = hp < 35 ? "rgba(255,96,52,0.95)" : "rgba(16,10,8,0.9)"; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(49, 15); g.lineTo(54, 25); g.lineTo(50, 31); g.lineTo(57, 39); g.stroke();
    }
    if (hp < 50) { g.strokeStyle = "rgba(18,11,8,0.9)"; g.beginPath(); g.moveTo(19, 16); g.lineTo(15, 25); g.lineTo(20, 34); g.stroke(); }
    if (hurtFlash > 0.04) { g.fillStyle = "rgba(255,44,22," + Math.min(0.6, hurtFlash).toFixed(2) + ")"; g.fillRect(0, 0, w, h); }
    g.strokeStyle = "rgba(0,0,0,0.8)"; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  }

  /* ---------------------------------------------------------------- HUD */
  function buildWeaponSlots() {
    if (!D.slotsWrap) return;
    D.slotsWrap.innerHTML = ""; D.slots = [];
    Wp.LIST.forEach(function (w, i) {
      var b = document.createElement("button");
      b.className = "wslot"; b.type = "button"; b.setAttribute("data-slot", String(i));
      b.setAttribute("aria-label", "Select " + w.name + " " + w.sub);
      var k = document.createElement("span"); k.className = "wkey"; k.textContent = w.slot;
      var n = document.createElement("span"); n.className = "wname"; n.textContent = w.name;
      var a = document.createElement("b"); a.className = "wammo"; a.textContent = "0";
      b.appendChild(k); b.appendChild(a); b.appendChild(n);
      b.addEventListener("click", function (e) { e.stopPropagation(); switchWeapon(i, false); });
      D.slotsWrap.appendChild(b);
      D.slots.push({ btn: b, ammoEl: a });
    });
  }
  function weaponAmmoText(i) {
    var w = Wp.LIST[i];
    return w.ammo ? String(ammo[w.ammo]) : "∞";
  }
  function refreshPowerRow() {
    var parts = [];
    if (invulnT > 0) parts.push(["AEGIS", invulnT, 8, "invuln"]);
    if (berserkT > 0) parts.push(["BERSERK", berserkT, 14, "berserk"]);
    if (hazmatT > 0) parts.push(["HAZARD SUIT", hazmatT, 30, "hazmat"]);
    if (regenT > 0) parts.push(["NANO REPAIR", regenT, 20, "regen"]);
    var key = parts.map(function (p) { return p[0] + Math.ceil(p[1]); }).join("|");
    if (key === powerKey || !D.powerRow) return;
    powerKey = key;
    D.powerRow.innerHTML = "";
    parts.forEach(function (p) {
      var el = document.createElement("div"); el.className = "powerChip " + p[3];
      var nm = document.createElement("span"); nm.textContent = p[0];
      var tm = document.createElement("b"); tm.textContent = Math.ceil(p[1]) + "s";
      var bar = document.createElement("i"); var fill = document.createElement("u"); fill.style.width = clamp(p[1] / p[2] * 100, 0, 100).toFixed(0) + "%"; bar.appendChild(fill);
      el.appendChild(nm); el.appendChild(tm); el.appendChild(bar);
      D.powerRow.appendChild(el);
    });
  }
  function refreshHud() {
    if (!D.hpFill || !player) return;
    var hp = Math.max(0, Math.round(player.hp)), ar = Math.max(0, Math.round(player.armor));
    setText(D.hpTxt, hp); setW(D.hpFill, hp);
    if (D.hpBar) { D.hpBar.classList.toggle("low", hp > 0 && hp <= 30); D.hpBar.classList.toggle("mid", hp > 30 && hp <= 60); }
    setText(D.armorTxt, ar); setW(D.armorFill, ar);
    if (D.armorBar) { D.armorBar.classList.toggle("blue", player.armorTier === 2); D.armorBar.classList.toggle("none", ar <= 0); }
    setText(D.scoreTxt, padScore(stats.score));
    setText(D.comboTxt, stats.combo >= 2 && stats.comboT > 0 ? "×" + stats.combo + " COMBO" : "");
    var cur = Wp.LIST[currentWeapon];
    setText(D.weaponName, cur ? cur.name : ""); setText(D.weaponSub, cur ? cur.sub : "");
    if (D.ammoBig) {
      setText(D.ammoBig, cur ? (cur.ammo ? String(ammo[cur.ammo]) : "\u221e") : "");
      D.ammoBig.classList.toggle("low", !!cur && !!cur.ammo && ammo[cur.ammo] <= Math.ceil(ammoCap(cur.ammo) * 0.2));
    }
    for (var i = 0; i < D.slots.length; i++) {
      var sl = D.slots[i], w = Wp.LIST[i], has = owned[i], at = w.ammo ? ammo[w.ammo] : Infinity;
      sl.btn.classList.toggle("hidden", !has);
      sl.btn.classList.toggle("active", i === currentWeapon);
      sl.btn.classList.toggle("low", has && w.ammo && at > 0 && at <= Math.ceil(ammoCap(w.ammo) * 0.2));
      sl.btn.classList.toggle("empty", has && w.ammo && at <= 0);
      setText(sl.ammoEl, has ? weaponAmmoText(i) : "");
    }
    for (var k = 0; k < D.keyIcons.length; k++) {
      var el = D.keyIcons[k], kk = el.getAttribute("data-key");
      el.classList.toggle("have", !!cards[kk]);
    }
    if (D.levelPill && lv) {
      if (lv.bossRef && !lv.bossDead) { setText(D.levelPill, "BOSS"); D.levelPill.className = "pill warn"; }
      else if (lv.exitOpen) { setText(D.levelPill, "EXIT OPEN"); D.levelPill.className = "pill gate"; }
      else { setText(D.levelPill, "EXIT SEALED"); D.levelPill.className = "pill"; }
    }
    if (lv && lv.bossRef && !lv.bossRef.dead) {
      var b = lv.bossRef, frac = clamp(b.hp / b.maxHp, 0, 1);
      D.bossBar.classList.remove("hidden");
      setW(D.bossFill, frac * 100);
      setText(D.bossName, b.stats.name.toUpperCase());
      var ph = "", cls = "";
      if (b.type === "boss" || b.type === "glazier") { ph = b.exposedCore ? "CORE EXPOSED" : b.enraged ? "CORE OVERHEATING" : "CORE ARMORED"; cls = b.exposedCore ? "open" : b.enraged ? "rage" : ""; }
      else if (b.type === "warlord") { ph = b.enraged ? "ENRAGED — ROCKET SALVO" : (b.state === "rockets" || b.state === "rocketWind") ? "ROCKET SALVO" : b.state === "rush" || b.state === "rushWind" ? "CHARGING" : "WARLORD"; cls = b.enraged ? "rage" : ""; }
      else if (b.type === "architect") { ph = b.enraged ? "ENRAGED — GLASS STORM" : b.state === "summon" ? "WAKING THE FROZEN" : b.state === "slamWind" || b.state === "volleyWind" ? "CASTING" : "THE ARCHITECT"; cls = b.enraged ? "rage" : ""; }
      else { ph = b.enraged ? "ENRAGED — STORM" : b.state === "summon" ? "SUMMONING" : b.state === "slamWind" || b.state === "volleyWind" ? "CASTING" : "OVERMIND"; cls = b.enraged ? "rage" : ""; }
      setText(D.bossPhase, ph); D.bossPhase.className = cls;
    } else {
      D.bossBar.classList.add("hidden");
    }
    var gap = 5.5 + (cur && cur.spread || 0.002) * 115 + bloom * 6 + ((cur && cur.pellets) ? 2.5 : 0);
    if (Math.abs(gap - crossGapCache) > 0.4) { crossGapCache = gap; if (D.crosshair) D.crosshair.style.setProperty("--gap", gap.toFixed(1) + "px"); }
    if (D.hitmark) {
      D.hitmark.classList.toggle("show", hitmarkT > 0);
      D.hitmark.classList.toggle("crit", hitmarkCritFlag);
      D.hitmark.classList.toggle("kill", hitmarkKillT > 0);
    }
    refreshPowerRow();
  }
  function updateHudStatic() {
    if (!lv) return;
    setText(D.levelTag, "EPISODE " + roman(lv.def.episode) + " · " + lv.def.number + " · " + lv.def.theme.toUpperCase());
    setText(D.levelName, lv.def.name); setText(D.objectiveTxt, lv.def.objective);
  }

  /* ---------------------------------------------------------------- automap */
  function toggleMap(open) {
    mapOpen = open == null ? !mapOpen : !!open;
    if (D.mapOverlay) D.mapOverlay.classList.toggle("hidden", !mapOpen);
    if (mapOpen) { try { Au.sfx("mapToggle"); } catch (e) {} drawAutomap(); }
  }
  function drawAutomap() {
    if (!mapOpen || !level || !D.mapCanvas) return;
    var cv = D.mapCanvas;
    var host = cv.parentNode && cv.parentNode.getBoundingClientRect ? cv.parentNode.getBoundingClientRect() : { width: 520, height: 520 };
    var size = Math.round(Math.max(200, Math.min(host.width || 520, host.height || 520) - 16));
    if (cv.width !== size || cv.height !== size) { cv.width = size; cv.height = size; }
    var g = cv.getContext("2d");
    g.clearRect(0, 0, cv.width, cv.height);
    var def = level.def, cols = def.cols, rows = def.rows;
    var cs = Math.min(cv.width / cols, cv.height / rows), ox = (cv.width - cs * cols) / 2, oy = (cv.height - cs * rows) / 2;
    // secret alcoves stay hidden until their door opens
    var hidden = {};
    var areas = level.secretAreas || [];
    if (!areaMap) {
      for (var ai = 0; ai < areas.length; ai++) {
        var ar = areas[ai], dd = level.doorAtCell(ar.doorC, ar.doorR);
        if (dd && !dd.open) for (var ac = 0; ac < ar.cells.length; ac++) hidden[ar.cells[ac][0] + "," + ar.cells[ac][1]] = 1;
      }
    }
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var tag = level.grid[r * cols + c]; if (!tag || hidden[c + "," + r]) continue;
      g.fillStyle = tag === 3 ? "rgba(255,120,40,0.5)" : "rgba(190,120,80,0.36)";
      g.fillRect(ox + c * cs, oy + r * cs, cs + 0.4, cs + 0.4);
    }
    g.strokeStyle = "rgba(255,185,120,0.8)"; g.lineWidth = 1.4;
    for (var r2 = 0; r2 < rows; r2++) for (var c2 = 0; c2 < cols; c2++) {
      if (!level.isRawFloorCell(c2, r2) || hidden[c2 + "," + r2]) continue;
      var x = ox + c2 * cs, y = oy + r2 * cs;
      g.beginPath();
      function nb(cc, rr) { return level.isRawFloorCell(cc, rr) && !hidden[cc + "," + rr]; }
      if (!nb(c2, r2 - 1)) { g.moveTo(x, y); g.lineTo(x + cs, y); }
      if (!nb(c2, r2 + 1)) { g.moveTo(x, y + cs); g.lineTo(x + cs, y + cs); }
      if (!nb(c2 - 1, r2)) { g.moveTo(x, y); g.lineTo(x, y + cs); }
      if (!nb(c2 + 1, r2)) { g.moveTo(x + cs, y); g.lineTo(x + cs, y + cs); }
      g.stroke();
    }
    for (var di = 0; di < level.doors.length; di++) {
      var d = level.doors[di], dx = ox + (d.c + 0.5) * cs, dy2 = oy + (d.r + 0.5) * cs;
      if (d.secret) {
        if (!d.open) continue;
        g.strokeStyle = "#ffd27a"; g.lineWidth = 2;
        g.beginPath(); g.moveTo(dx - cs * 0.4, dy2); g.lineTo(dx + cs * 0.4, dy2); g.moveTo(dx, dy2 - cs * 0.4); g.lineTo(dx, dy2 + cs * 0.4); g.stroke();
      } else {
        var col = d.key === "blue" ? "#49a8ff" : d.key === "yellow" ? "#ffd044" : "#ff4a32";
        g.strokeStyle = d.open ? "rgba(255,255,255,0.38)" : col; g.lineWidth = d.open ? 2 : 3.2;
        g.beginPath(); g.moveTo(dx - cs * 0.45, dy2); g.lineTo(dx + cs * 0.45, dy2); g.stroke();
      }
    }
    var ex = ox + (def.exit.c + 0.5) * cs, ey = oy + (def.exit.r + 0.5) * cs;
    g.fillStyle = lv.exitOpen ? "#7ae8ff" : "#8a7a6a";
    g.beginPath(); g.arc(ex, ey, Math.max(2.5, cs * 0.3), 0, TAU); g.fill();
    if (lv.bossRef && !lv.bossDead) {
      g.fillStyle = "rgba(255,80,50,0.85)"; g.beginPath(); g.arc(ox + (lv.bossRef.x / CELL + cols / 2) * cs, oy + (lv.bossRef.z / CELL + rows / 2) * cs, Math.max(2.5, cs * 0.36), 0, TAU); g.fill();
    }
    var px = ox + (player.x / CELL + cols / 2) * cs, py = oy + (player.z / CELL + rows / 2) * cs;
    g.save(); g.translate(px, py); g.rotate(-player.yaw);
    g.fillStyle = "#fff2d8"; g.beginPath(); g.moveTo(0, -cs * 0.62); g.lineTo(cs * 0.42, cs * 0.5); g.lineTo(0, cs * 0.24); g.lineTo(-cs * 0.42, cs * 0.5); g.closePath(); g.fill();
    g.restore();
    /* computer area map: marks every remaining pickup, teleporter pad and the hidden gate */
    if (areaMap) {
      for (var mi = 0; mi < pickups.length; mi++) {
        var pk2 = pickups[mi], pkx = ox + (pk2.x / CELL + cols / 2) * cs, pky = oy + (pk2.z / CELL + rows / 2) * cs;
        g.fillStyle = pk2.type === "weapon" || pk2.type === "key_blue" || pk2.type === "key_yellow" || pk2.type === "key_red" ? "#ffd166" : "rgba(150,255,170,0.9)";
        g.beginPath(); g.arc(pkx, pky, Math.max(1.6, cs * 0.17), 0, TAU); g.fill();
      }
      if (level.teleporters) for (var mt = 0; mt < level.teleporters.length; mt++) {
        var tpp = level.teleporters[mt];
        [tpp.a, tpp.b].forEach(function (pad2) {
          g.strokeStyle = "#63e6ff"; g.lineWidth = 1.6;
          g.beginPath(); g.arc(ox + (pad2.x / CELL + cols / 2) * cs, oy + (pad2.z / CELL + rows / 2) * cs, Math.max(2, cs * 0.26), 0, TAU); g.stroke();
        });
      }
      if (level.secretExitPad) {
        g.strokeStyle = "#ffd166"; g.lineWidth = 2;
        var sxm = ox + (level.secretExitPad.x / CELL + cols / 2) * cs, sym = oy + (level.secretExitPad.z / CELL + rows / 2) * cs;
        g.beginPath(); g.arc(sxm, sym, Math.max(2.4, cs * 0.32), 0, TAU); g.stroke();
        g.beginPath(); g.moveTo(sxm - cs * 0.2, sym); g.lineTo(sxm + cs * 0.2, sym); g.moveTo(sxm, sym - cs * 0.2); g.lineTo(sxm, sym + cs * 0.2); g.stroke();
      }
    }
    /* pulse scanner: living monsters show as red dots */
    if (radar) {
      for (var re = 0; re < enemies.length; re++) {
        var ren = enemies[re]; if (!ren || ren.dead || ren.state === "spawn") continue;
        var rex = ox + (ren.x / CELL + cols / 2) * cs, rey = oy + (ren.z / CELL + rows / 2) * cs;
        g.fillStyle = ren.stats.boss ? "#ff4a32" : "rgba(255,120,90,0.95)";
        g.beginPath(); g.arc(rex, rey, Math.max(2, cs * (ren.stats.boss ? 0.4 : 0.24)), 0, TAU); g.fill();
      }
    }
    var kk = []; if (cards.blue) kk.push("BLUE"); if (cards.yellow) kk.push("YELLOW"); if (cards.red) kk.push("RED");
    if (D.mapInfo) D.mapInfo.textContent = def.number + " " + def.name.toUpperCase() + (def.secret ? " · SECRET" : "") + " · KEYS: " + (kk.length ? kk.join(" ") : "NONE") + " · SECRETS " + stats.secrets + "/" + stats.secretsTotal + " · KILLS " + stats.kills + "/" + stats.spawnedTotal + (areaMap ? " · AREA MAP" : "") + (radar ? " · RADAR" : "");
  }

  /* ---------------------------------------------------------------- saves & settings */
  function defaultSave() { return { v: 3, difficulty: 1, unlocked: 0, currentLevel: 0, campaignDone: false, sensitivity: 1, best: {}, secretFound: {} }; }
  function readSave() {
    try {
      var raw = null;
      try { raw = localStorage.getItem(SAVE_KEY); } catch (e) {}
      if (!raw) { try { raw = localStorage.getItem(OLD_KEY); } catch (e) {} }
      if (!raw) return null;
      var s = JSON.parse(raw); if (!s || typeof s !== "object") return null;
      var out = defaultSave(), n = Lv.defs.length, regularN = L.REGULAR_COUNT || 15;
      out.unlocked = clamp(Math.floor(Number(s.unlocked) || 0), 0, regularN - 1);
      out.currentLevel = clamp(Math.floor(Number(s.currentLevel) || 0), 0, n - 1);
      if (s.secretFound && typeof s.secretFound === "object") { for (var sfk in s.secretFound) if (Object.prototype.hasOwnProperty.call(s.secretFound, sfk) && /^[0-3]$/.test(sfk) && s.secretFound[sfk]) out.secretFound[sfk] = true; }
      out.difficulty = clamp(Math.floor(Number(s.difficulty) || 1), 0, L.DIFFICULTY.length - 1);
      out.campaignDone = !!s.campaignDone;
      out.sensitivity = clamp(Number(s.sensitivity) || 1, 0.4, 2.4);
      if (s.best && typeof s.best === "object") {
        for (var k in s.best) {
          if (!Object.prototype.hasOwnProperty.call(s.best, k)) continue;
          var bi = Number(k); if (!(bi >= 0 && bi < n)) continue;
          var b = s.best[k]; if (!b) continue;
          out.best[bi] = { score: Number(b.score) || 0, time: Number(b.time) || 0, kills: Number(b.kills) || 0, items: Number(b.items) || 0, secrets: Number(b.secrets) || 0, acc: Number(b.acc) || 0, rank: String(b.rank || "B").slice(0, 1) };
        }
      }
      return out;
    } catch (e) { return null; }
  }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
  function hasContinue() { return !!(save && (save.unlocked > 0 || save.currentLevel > 0 || save.currentLevel >= (L.SECRET_START || 15)) && !save.campaignDone); }
  function careerBestScore() { var sum = 0; for (var k in save.best) if (Object.prototype.hasOwnProperty.call(save.best, k)) sum += save.best[k].score || 0; return sum; }
  function currentDiff() { return L.DIFFICULTY[clamp(save ? save.difficulty : 1, 0, L.DIFFICULTY.length - 1)]; }
  function refreshTitleUI() {
    var cont = hasContinue();
    D.continueBtn.classList.toggle("hidden", !cont);
    if (cont) { var idx = clamp(save.currentLevel, 0, Lv.defs.length - 1); setText(D.continueBtn, "Continue · " + Lv.defs[idx].number + " " + Lv.defs[idx].name + " →"); }
    var regN = L.REGULAR_COUNT || 15, clearedN = (save.campaignDone ? regN : save.unlocked);
    var secN = 0; for (var sfk2 in save.secretFound) if (Object.prototype.hasOwnProperty.call(save.secretFound, sfk2) && save.secretFound[sfk2]) secN++;
    if (save.campaignDone) setText(D.titleMeta, "Campaign cleared on " + currentDiff().name + " · career score " + fmtNum(careerBestScore()) + ". All " + regN + " sectors" + (secN ? " and " + secN + " secret sector" + (secN > 1 ? "s" : "") : "") + " are open in Episode Select.");
    else if (save.unlocked > 0 || save.currentLevel >= 0 && save.currentLevel >= (L.SECRET_START || 15)) setText(D.titleMeta, clearedN + " / " + regN + " sectors reached" + (secN ? " · " + secN + " secret sector" + (secN > 1 ? "s" : "") + " found" : "") + " · next: " + Lv.defs[clamp(save.currentLevel, 0, Lv.defs.length - 1)].number + " " + Lv.defs[clamp(save.currentLevel, 0, Lv.defs.length - 1)].name + " · career score " + fmtNum(careerBestScore()) + ".");
    else setText(D.titleMeta, "4 episodes. 20 sectors. 13 weapons. One frozen engine to put to sleep.");
    D.diffBtns.forEach(function (b) {
      var d = Number(b.getAttribute("data-diff"));
      b.classList.toggle("active", d === save.difficulty);
      b.setAttribute("aria-pressed", d === save.difficulty ? "true" : "false");
    });
    if (D.diffDesc) { var cd = currentDiff(); D.diffDesc.textContent = cd.name + " — " + cd.tag + ". Enemy damage ×" + cd.dmgTake + ", health ×" + cd.hpMul + ", speed ×" + cd.speedMul + "."; }
  }

  /* ---------------------------------------------------------------- modes & music */
  var MODES = ["loading", "title", "playing", "paused", "how", "story", "levels", "intermission", "dead", "victory"];
  function releasePointer() {
    if (document.pointerLockElement) { ignoreUnlock = true; try { document.exitPointerLock(); } catch (e) {} setTimeout(function () { ignoreUnlock = false; }, 150); }
  }
  function musicTarget() {
    if (mode === "playing" || mode === "paused") {
      if (!lv) return "none";
      if (lv.bossActive && lv.bossRef && !lv.bossRef.dead) return "boss";
      return lv.def.episode === 0 ? "level1" : lv.def.episode === 1 ? "level2" : lv.def.episode === 2 ? "ep3" : "ep4";
    }
    if (mode === "intermission" || mode === "dead") return "none";
    return "title";
  }
  function syncMusic() {
    var t = musicTarget(); if (t === currentMusic) return;
    currentMusic = t; try { Au.music(t); } catch (e) {}
  }
  function setMode(next) {
    mode = next;
    var cl = document.body.classList;
    MODES.forEach(function (c) { cl.remove("mode-" + c); });
    cl.add("mode-" + next); cl.toggle("touchOn", IS_TOUCH);
    D.title.classList.toggle("hidden", next !== "title");
    D.how.classList.toggle("hidden", next !== "how");
    D.story.classList.toggle("hidden", next !== "story");
    D.levels.classList.toggle("hidden", next !== "levels");
    D.pause.classList.toggle("hidden", next !== "paused");
    D.intermission.classList.toggle("hidden", next !== "intermission");
    D.dead.classList.toggle("hidden", next !== "dead");
    D.victory.classList.toggle("hidden", next !== "victory");
    D.hud.classList.toggle("hidden", !(next === "playing" || next === "paused"));
    if (next !== "playing") {
      introT = 0; D.hud.classList.remove("inIntro");
      hideIntroCards();
      if (mapOpen) toggleMap(false);
    }
    if (next === "paused" && D.hud) D.hud.classList.remove("inIntro");
    var showTouch = IS_TOUCH && next === "playing";
    D.touch.classList.toggle("hidden", !showTouch); D.touch.setAttribute("aria-hidden", showTouch ? "false" : "true");
    if (next !== "playing") {
      keys = {}; mouseDown = false; dragging = false; touchFire = false; lookPtr = null;
      stick.id = null; stick.x = stick.y = 0; if (D.tKnob) D.tKnob.style.transform = "translate(-50%,-50%)";
      releasePointer();
    } else { lockHintT = 0; D.lockHint.classList.add("hidden"); }
    if (next === "paused") fillPauseStats();
    syncMusic();
  }
  function fillPauseStats() {
    if (!lv || !level) return;
    D.pauseStats.textContent = "EPISODE " + roman(lv.def.episode) + " · " + lv.def.number + " " + lv.def.name + " · kills " + stats.kills + "/" + stats.spawnedTotal + " · items " + stats.items + "/" + stats.itemsTotal + " · secrets " + stats.secrets + "/" + stats.secretsTotal + " · " + fmtTime(stats.time) + " · score " + fmtNum(stats.score);
    D.sensRange.value = String(save.sensitivity); D.sensVal.textContent = Number(save.sensitivity).toFixed(2);
  }
  function pauseGame() {
    if (mode !== "playing") return;
    if (introT > 0) { endIntro(); return; }
    mouseDown = false; touchFire = false; dragging = false;
    setMode("paused");
  }
  function resumeGame() { if (mode !== "paused") return; lastT = performance.now(); setMode("playing"); }
  function openHow(from) { howReturn = from || "title"; setMode("how"); }
  function closeHow() { if (mode !== "how") return; var b = howReturn; setMode(b); if (b === "paused") fillPauseStats(); }
  function quitToTitle() {
    mouseDown = false; touchFire = false; dragging = false;
    clearWorld(); buildTitleScene(); setMode("title"); refreshTitleUI();
  }
  function setDifficulty(d) {
    save.difficulty = clamp(Number(d) || 0, 0, L.DIFFICULTY.length - 1); persist(); refreshTitleUI();
    try { Au.sfx("ui"); } catch (e) {}
    return save.difficulty;
  }
  function startNewRun() {
    try { Au.unlock(); } catch (e) {}
    save.unlocked = 0; save.currentLevel = 0; save.campaignDone = false; persist();
    runTotals = { kills: 0, items: 0, secrets: 0, shots: 0, hits: 0, score: 0, time: 0 };
    showStory(0, "begin");
  }
  function continueGame() {
    if (!hasContinue()) return false;
    try { Au.unlock(); } catch (e) {}
    runTotals = { kills: 0, items: 0, secrets: 0, shots: 0, hits: 0, score: 0, time: 0 };
    return startLevel(clamp(save.currentLevel, 0, Lv.defs.length - 1));
  }
  function nextLevel() {
    if (mode !== "intermission") return false;
    var n = L.nextAfter ? L.nextAfter(levelIndex) : levelIndex + 1;
    if (n == null) return false;
    if (n < (L.REGULAR_COUNT || 15) && n % L.LEVELS_PER_EP === 0) { showStory(Math.floor(n / L.LEVELS_PER_EP), "begin"); return true; }
    return startLevel(n);
  }

  /* ---------------------------------------------------------------- story & episode select */
  function showStory(episode, action) {
    storyEpisode = clamp(episode, 0, L.EPISODES.length - 1); storyAction = action || "begin";
    var ep = L.EPISODES[storyEpisode];
    setText(D.storyKicker, "INTERMISSION REPORT · " + ep.name + " · " + ep.title.toUpperCase());
    setText(D.storyTitle, ep.title);
    D.storyText.innerHTML = "";
    if (storyEpisode > 0 && action !== "select" && L.EPISODE_OUTRO && L.EPISODE_OUTRO[storyEpisode - 1]) {
      setText(D.storyKicker, "EPISODE " + roman(storyEpisode - 1) + " CLEARED · NEXT: " + ep.name + " · " + ep.title.toUpperCase());
      var po = document.createElement("p"); po.className = "storyOutro"; po.textContent = L.EPISODE_OUTRO[storyEpisode - 1]; D.storyText.appendChild(po);
    }
    (ep.story || []).forEach(function (para) { var p = document.createElement("p"); p.textContent = para; D.storyText.appendChild(p); });
    setText(D.storyBegin, "Begin Episode " + roman(storyEpisode) + " ▶");
    setMode("story");
    try { Au.sfx("storyAdvance"); } catch (e) {}
  }
  function buildLevelsGrid() {
    if (!D.levelsGrid) return;
    D.levelsGrid.innerHTML = "";
    for (var e = 0; e < L.EPISODE_COUNT; e++) {
      var ep = L.EPISODES[e];
      var col = document.createElement("div"); col.className = "levelCol";
      var h = document.createElement("div"); h.className = "levelColHead";
      var ti = document.createElement("b"); ti.textContent = ep.name + " · " + ep.title;
      var sub = document.createElement("span"); sub.textContent = ep.blurb;
      h.appendChild(ti); h.appendChild(sub); col.appendChild(h);
      for (var li = 0; li < L.LEVELS_PER_EP; li++) {
        (function (g) {
          var def = Lv.defs[g], best = save.best[g], locked = g > save.unlocked && !save.campaignDone;
          var b = document.createElement("button"); b.type = "button"; b.className = "lvCard" + (locked ? " locked" : "") + (def.boss ? " boss" : "");
          var num = document.createElement("span"); num.className = "lcNum"; num.textContent = def.number;
          var nm = document.createElement("b"); nm.className = "lcName"; nm.textContent = def.name;
          var meta = document.createElement("span"); meta.className = "lcMeta";
          meta.textContent = locked ? "LOCKED" : (def.boss ? "BOSS · " : "") + (best ? "BEST " + fmtNum(best.score) + " · RANK " + best.rank : def.theme.toUpperCase());
          b.appendChild(num); b.appendChild(nm); b.appendChild(meta);
          b.disabled = locked;
          b.addEventListener("click", function () { selectLevel(g); });
          col.appendChild(b);
        })(e * L.LEVELS_PER_EP + li);
      }
      (function (ep2) {
        var sg = L.secretForEpisode(ep2), sdef = Lv.defs[sg], found = !!(save.secretFound && save.secretFound[ep2]);
        var sb = document.createElement("button"); sb.type = "button"; sb.className = "lvCard secret" + (found ? "" : " locked");
        var sn = document.createElement("span"); sn.className = "lcNum"; sn.textContent = sdef.number;
        var snm = document.createElement("b"); snm.className = "lcName"; snm.textContent = found ? sdef.name : "Secret Sector";
        var smeta = document.createElement("span"); smeta.className = "lcMeta";
        smeta.textContent = found ? ("SECRET · " + (save.best[sg] ? "BEST " + fmtNum(save.best[sg].score) + " · RANK " + save.best[sg].rank : "REACHED")) : "LOCKED — FIND THE HIDDEN GATE IN " + Lv.defs[ep2 * 5 + 2].number;
        sb.appendChild(sn); sb.appendChild(snm); sb.appendChild(smeta); sb.disabled = !found;
        sb.addEventListener("click", function () { selectLevel(sg); });
        col.appendChild(sb);
      })(e);
      D.levelsGrid.appendChild(col);
    }
  }
  function openLevels() { buildLevelsGrid(); setMode("levels"); }
  function selectLevel(g) {
    g = clamp(Number(g) || 0, 0, Lv.defs.length - 1);
    if (g >= (L.SECRET_START || 15)) { if (!(save.secretFound && save.secretFound[g - (L.SECRET_START || 15)])) return false; }
    else if (g > save.unlocked && !save.campaignDone) return false;
    try { Au.unlock(); } catch (e) {}
    runTotals = { kills: 0, items: 0, secrets: 0, shots: 0, hits: 0, score: 0, time: 0 };
    return startLevel(g);
  }

  /* ---------------------------------------------------------------- world lifecycle */
  function applyMood(lvObj) {
    var p = lvObj.def.palette;
    scene.background = new THREE.Color(p.bg);
    scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar);
  }
  function clearWorld() {
    if (titleBoss) {
      if (titleBoss.root.parent) scene.remove(titleBoss.root);
      titleBoss.root.traverse(function (o) { if (o.isSprite && o.material && !o.material.userData.owned) o.material.dispose(); });
      if (titleBoss.dispose) titleBoss.dispose();
      titleBoss = null;
    }
    for (var tl = 0; tl < titleLights.length; tl++) if (titleLights[tl].parent) titleLights[tl].parent.remove(titleLights[tl]);
    titleLights.length = 0;
    for (var i = 0; i < enemies.length; i++) En.dispose(enemies[i]);
    enemies.length = 0;
    disposePickups();
    if (level) { level.dispose(); level = null; }
    lv = null;
    if (fx) fx.clear();
    hideIntroCards(); introT = 0; bossCardT = 0; bossCardShown = false; hitmarkKillT = 0;
    resetDmgArrows();
    for (var sd = 0; sd < scorchDecals.length; sd++) { if (scorchDecals[sd].parent) scorchDecals[sd].parent.remove(scorchDecals[sd]); }
    scorchDecals.length = 0;
    for (var bd = 0; bd < bloodDecals.length; bd++) { if (bloodDecals[bd].parent) bloodDecals[bd].parent.remove(bloodDecals[bd]); }
    bloodDecals.length = 0;
    if (D.hud) D.hud.classList.remove("inIntro");
    clearFeed(); hideBanner();
    D.prompt.classList.add("hidden"); D.bossBar.classList.add("hidden");
    if (D.powerRow) D.powerRow.innerHTML = "";
    powerKey = "";
  }
  function buildTitleScene() {
    clearWorld();
    titleSceneActive = true;
    var ti = 4;
    levelIndex = ti;
    level = Lv.build(ti, scene);
    applyMood(level);
    level.setExitOpen(true);
    titleT = 0; emberAcc = 0;
    var bx = 0, bz = 0;
    if (level.def.boss) { var c = level.cellCenter(level.def.boss.c, level.def.boss.r); bx = c.x; bz = c.z; }
    // The Forgeheart waits in its arena as a living title diorama.
    titleBoss = IW.EnemyModels.build("boss");
    if (titleBoss) {
      titleBoss.root.position.set(bx, 0, bz); titleBoss.root.rotation.y = 0;
      scene.add(titleBoss.root);
      var tp = titleBoss.parts;
      tp.armL.rotation.x = -0.3; tp.armR.rotation.x = -0.3; tp.armL.rotation.z = -0.34; tp.armR.rotation.z = 0.34;
      tp.elbowL.rotation.x = -0.36; tp.elbowR.rotation.x = -0.36;
      tp.grilleL.position.x = -0.02; tp.grilleR.position.x = 0.02;
      var coreGlow = Tex.sprite(0xff8a3a, 3.6, 0.3); coreGlow.position.set(0, 2.8, 0.95); coreGlow.material.userData = { owned: true }; titleBoss.root.add(coreGlow); titleCoreGlow = coreGlow;
      var rimGlow = Tex.sprite(0x66d8ff, 4.4, 0.14); rimGlow.position.set(-2.4, 4.2, -1.4); rimGlow.material.userData = { owned: true }; titleBoss.root.add(rimGlow);
    }
    var keyL = new THREE.PointLight(0xff9a4a, 2.6, 28, 1.5); keyL.position.set(bx + 4.2, 4.6, bz + 2.0); scene.add(keyL); titleLights.push(keyL);
    var rimL = new THREE.PointLight(0x66d8ff, 2.0, 26, 1.5); rimL.position.set(bx - 5.0, 4.4, bz - 5.0); scene.add(rimL); titleLights.push(rimL);
    camera.fov = 62; camera.updateProjectionMatrix();
    camera.position.set(bx - 1.4, 2.25, bz + 7.4);
    camera.rotation.set(0.02, 0.2, 0, "YXZ");
  }
  function stepTitle(dt) {
    if (!level) return;
    titleT += dt;
    Lv.update(level, dt);
    emberAcc += dt;
    while (emberAcc > 0.06) { emberAcc -= 0.06; fx.ambientEmber(player.x || 0, 12.0, 11.0, 4.4); }
    fx.update(dt, null);
    if (titleBoss) {
      var tp = titleBoss.parts, t = titleT;
      tp.spine.position.y = 2.74 + Math.sin(t * 1.4) * 0.055;
      tp.spine.rotation.z = Math.sin(t * 0.7) * 0.025; tp.spine.rotation.x = 0.05 + Math.sin(t * 0.9) * 0.018;
      tp.armL.rotation.x = -0.22 + Math.sin(t * 0.9) * 0.1; tp.armR.rotation.x = -0.22 + Math.sin(t * 0.9 + 1.2) * 0.1;
      tp.elbowL.rotation.x = -0.36 + Math.sin(t * 1.1) * 0.08; tp.elbowR.rotation.x = -0.36 + Math.sin(t * 1.1 + 1.5) * 0.08;
      tp.coreGrp.rotation.z = t * 0.75; tp.coreGrp.scale.setScalar(1.0 + 0.04 * Math.sin(t * 3.1));
      tp.mats.core.emissiveIntensity = 2.2 + 0.45 * Math.sin(t * 3.1) + 0.25 * Math.sin(t * 8.3);
      tp.mats.eye.emissiveIntensity = 2.3 + 0.4 * Math.sin(t * 5.1);
      var open = Math.max(0, Math.sin(t * 0.55 - 0.9)); open = open * open * (3 - 2 * open);
      tp.grilleL.position.x = -0.02 - 0.56 * open; tp.grilleR.position.x = 0.02 + 0.56 * open;
      tp.mouthGlow.scale.setScalar(0.92 + open * 0.24 + 0.07 * Math.sin(t * 9));
      if (titleCoreGlow) { titleCoreGlow.material.opacity = 0.2 + 0.2 * open + 0.05 * Math.sin(t * 5); titleCoreGlow.scale.setScalar(3.0 + open * 1.2); }
      for (var i = 0; i < tp.emitters.length; i++) { tp.emitters[i].material.opacity = 0.35 + 0.2 * Math.sin(t * 6 + i * 2); }
      tp.head.rotation.y = Math.sin(t * 0.5) * 0.07; tp.head.rotation.x = 0.02 + Math.sin(t * 0.8) * 0.02;
      var bp = titleBoss.root.position;
      if (Math.random() < dt * 9) { fx.ambientEmber(bp.x + rnd(-1.6, 1.6), bp.z + 2.2, 2.2); }
    }
    var bx = titleBoss ? titleBoss.root.position.x : 0, bz = titleBoss ? titleBoss.root.position.z : 0;
    var sway = Math.sin(titleT * 0.11);
    camera.position.set(bx - 1.4 + Math.sin(titleT * 0.07) * 0.72, 2.25 + Math.sin(titleT * 0.15) * 0.12, bz + 7.2 + Math.cos(titleT * 0.06) * 0.48);
    camera.rotation.set(0.035 + Math.sin(titleT * 0.12) * 0.008, 0.2 + sway * 0.03, 0.008 + sway * 0.006, "YXZ");
    renderer.info.reset();
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
  }

  /* ---------------------------------------------------------------- level start */
  function initArsenal(g) {
    var ids = L.baselineWeapons(g);
    for (var i = 0; i < Wp.LIST.length; i++) owned[i] = false;
    for (var j = 0; j < ids.length; j++) for (var k = 0; k < Wp.LIST.length; k++) if (Wp.LIST[k].id === ids[j]) owned[k] = true;
    owned[0] = true; owned[1] = true;
    ammo.bullets = 60; ammo.shells = owned[2] ? 14 : (owned[6] ? 6 : 0); ammo.rockets = owned[4] ? 4 : 0; ammo.cells = owned[5] ? 80 : 0; ammo.fuel = 0;
    var rimeIdx = weaponIndexById("rime"); if (rimeIdx >= 0 && owned[rimeIdx]) ammo.fuel = 60;
    cards = { blue: false, yellow: false, red: false };
    currentWeapon = 1; lastWeapon = 0; spin = 0; spinSound = false; bloom = 0; switchT = 0; fireCd = 0;
    if (Wp.setWeapon) Wp.setWeapon(1, true);
  }
  function startLevel(index) {
    if (index < 0 || index >= Lv.defs.length) return false;
    clearWorld();
    if (mapOpen) toggleMap(false);
    titleSceneActive = false;
    levelIndex = index;
    level = Lv.build(index, scene);
    applyMood(level);
    var def = level.def;
    lv = { index: index, def: def, world: level, bossRef: null, bossActive: false, bossDead: false, exitOpen: !def.bossReq, time: 0, emberT: 0, secretExit: level.secretExitPad || null };
    ctx.diff = currentDiff();
    stats = { kills: 0, spawnedTotal: 0, items: 0, itemsTotal: (def.pickups || []).length, secrets: 0, secretsTotal: level.secretsTotal || 0, shots: 0, hits: 0, score: 0, time: 0, combo: 0, comboT: 0 };
    player.x = level.startPos.x; player.z = level.startPos.z; player.y = 0; player.vy = 0; player.vx = 0; player.vz = 0;
    player.yaw = level.startYaw; player.pitch = 0; player.hp = 100; player.armor = 0; player.armorTier = 0; player.dead = false; player.grounded = true; player.bobT = 0; player.moveAmt = 0; player.stepT = 0;
    initArsenal(L.arsenalIndex ? L.arsenalIndex(index) : index);
    backpack = false; areaMap = false; teleportCd = 0; teleportLock = false; crushT = 0; respawnT = 26; deadSpawns = []; regenT = 0; regenTick = 0; radar = false; jumpCd = 0;
    kickPitch = 0; kickYaw = 0; trauma = 0; hurtFlash = 0; invulnT = 0; berserkT = 0; hazmatT = 0; hurtCd = 0; hazardT = 0; muzzleFlashT = 0; hitmarkT = 0; hitmarkCritFlag = false; crossGapCache = -1;
    level.setExitOpen(lv.exitOpen);
    ctx.level = level;
    (def.pickups || []).forEach(function (pk) { var c = level.cellCenter(pk.c, pk.r); spawnPickup(pk.type, c.x, c.z, { weapon: pk.weapon, key: pk.key }); });
    (def.enemies || []).forEach(function (en) { var c = level.cellCenter(en.c, en.r); spawnEnemy(en.type, c.x, c.z); });
    camera.fov = 80; camera.updateProjectionMatrix();
    camera.position.set(player.x, player.y + 1.62, player.z); camera.rotation.set(0, player.yaw, 0, "YXZ");
    hasLooked = false; locked = document.pointerLockElement === D.canvas; dragging = false; mouseDown = false; touchFire = false; keys = {};
    promptState = false; D.prompt.classList.add("hidden"); D.bossBar.classList.add("hidden");
    D.hurt.style.opacity = "0"; D.lowHp.style.opacity = "0";
    updateHudStatic(); refreshHud(); drawVisor();
    setMode("playing");
    startLevelIntro();
    if (def.bossReq) addFeed("A heavy signal echoes in the " + (def.episode === 0 ? "crucible" : def.episode === 1 ? "bridge" : def.episode === 2 ? "gate" : "vault") + ".", "warn");
    return true;
  }

  /* ---------------------------------------------------------------- enemy context */
  function aliveEnemyCount() { var n = 0; for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) n++; return n; }
  function removeEnemy(e) { var i = enemies.indexOf(e); if (i > -1) enemies.splice(i, 1); En.dispose(e); }
  function spawnEnemy(type, x, z) {
    var e = En.create(type, x, z, ctx); enemies.push(e); stats.spawnedTotal++;
    if (e.stats.boss) { lv.bossRef = e; lv.bossActive = true; }
    return e;
  }
  function freeFloorSpot(minDist, maxDist) {
    for (var tries = 0; tries < 70; tries++) {
      var c = Math.floor(rnd(1, level.cols - 1)), r = Math.floor(rnd(1, level.rows - 1));
      if (!level.isRawFloorCell(c, r)) continue;
      if (level.doorAtCell(c, r)) continue;
      var p = level.cellCenter(c, r), d = Math.hypot(p.x - player.x, p.z - player.z);
      if (d < minDist || d > maxDist) continue;
      if (En.circleBlocked(level, p.x, p.z, 0.8)) continue;
      var busy = false;
      for (var j = 0; j < enemies.length; j++) if (!enemies[j].dead && Math.hypot(enemies[j].x - p.x, enemies[j].z - p.z) < 2.0) busy = true;
      if (busy) continue;
      return p;
    }
    return null;
  }
  function summonAdds(boss, count, type) {
    type = type || "imp";
    var alive = 0; for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead && enemies[i].type === type) alive++;
    var cap = 6, made = 0;
    for (var k = 0; k < count && alive + made < cap; k++) {
      var p = freeFloorSpot(7, 27);
      if (!p) break;
      var e = spawnEnemy(type, p.x, p.z);
      e.dormant = false;
      fx.burst(p.x, 0.8, p.z, e.stats.color, 16, 4.6, { life: 0.5, gravity: -2 });
      made++;
    }
    if (made > 0) { Au.sfx("portal"); addFeed(boss.stats.name + " calls " + made + " " + (En.NAMES[type] || type) + (made > 1 ? "s." : "."), "warn"); }
  }
  function rollDrop(e) {
    var drops = e.stats.drops || []; if (!drops.length) return;
    var t = Math.random(), acc = 0, pick = null;
    for (var i = 0; i < drops.length; i++) { acc += drops[i][1]; if (t < acc) { pick = drops[i][0]; break; } }
    if (!pick) return;
    var px = e.x + rnd(-0.3, 0.3), pz = e.z + rnd(-0.3, 0.3);
    if (level.isSolid(px, pz)) { px = e.x; pz = e.z; }
    spawnPickup(pick, px, pz, { temp: true });
  }
  function onEnemyKilled(e) {
    stats.kills++;
    if (!e.stats.boss) { deadSpawns.push({ type: e.type, x: e.x, z: e.z }); if (deadSpawns.length > 24) deadSpawns.shift(); }
    stats.combo = stats.comboT > 0 ? stats.combo + 1 : 1; stats.comboT = 3.2;
    var gained = Math.round(e.stats.score * (1 + Math.min(stats.combo - 1, 12) * 0.05));
    stats.score += gained;
    var fy = e.stats.boss ? 5.4 : e.stats.heavy ? 3.2 : 2.2;
    addFloaterWorld(e.x, fy, e.z, "+" + gained, e.stats.boss || e.stats.heavy ? "crit" : "");
    fx.burst(e.x, e.stats.boss ? 2.6 : 1.15, e.z, e.stats.blood, e.stats.boss ? 64 : e.stats.heavy ? 28 : 14, e.stats.boss ? 9 : e.stats.heavy ? 6.2 : 5.0, { life: e.stats.boss ? 0.85 : 0.6, gravity: -8, drag: 1.7 });
    if (e.stats.boss) {
      lv.bossRef = null; lv.bossActive = false; lv.bossDead = true; trauma = Math.min(1, trauma + 0.85);
      addFeed(e.stats.name.toUpperCase() + " IS DEAD", "good");
      var drops = [["medkit", -1.3, 1.1], ["bullets", 0.0, 1.9], ["cells", 1.3, 1.1], ["armor", -1.0, -0.9]];
      for (var i = 0; i < drops.length; i++) {
        var dx = e.x + drops[i][1], dz = e.z + drops[i][2];
        if (level.isSolid(dx, dz)) { dx = e.x; dz = e.z; }
        spawnPickup(drops[i][0], dx, dz, { temp: true });
      }
      if (lv.def.bossReq && !lv.exitOpen) {
        lv.exitOpen = true; level.setExitOpen(true);
        stats.score += 2500;
        showBanner("THE GATE IS UNSEALED — FIND THE EXIT", e.stats.name.toUpperCase() + " DESTROYED", "gold", 3200);
        addFeed("The exit gate is live. Use the automap (Tab) to find it.", "good");
        Au.sfx("gate");
      }
      syncMusic();
    } else {
      addBlood(e.x, e.z, e.gibbed ? 1.15 : 0.78);
      if (e.gibbed) {
        var gcol = e.stats.blood || 0xaa1a12;
        fx.gib(e.x, 1.0, e.z, gcol, e.stats.heavy ? 18 : 12);
        fx.burst(e.x, 1.0, e.z, gcol, 16, 7.4, { life: 0.85, gravity: -12, drag: 1.2, up: 1.15 });
        trauma = Math.min(1, trauma + 0.12);
      }
      if (e.stats.heavy) { trauma = Math.min(1, trauma + 0.34); addFeed(e.stats.name + " destroyed", "good"); }
      rollDrop(e);
    }
    refreshHud();
  }
  function onBossEnrage(boss) {
    addFeed(boss.stats.name.toUpperCase() + " IS ENRAGED", "warn");
    showBanner(boss.type === "boss" ? "CORE UNSTABLE" : boss.type === "glazier" ? "THE ICE CRACKS" : boss.type === "warlord" ? "ROCKET RACKS HOT" : boss.type === "architect" ? "THE GLASS SINGS" : "THE HIVE STIRS", "ENRAGED", "red", 1700);
  }
  function onEnemySpawnEnd(e) { var near = Math.hypot(e.x - player.x, e.z - player.z) < 13; if (e.stats.boss) addFeed(e.stats.name + " is awake.", "warn"); else if (e.stats.heavy && near) addFeed(e.stats.name + " is on the floor!", "warn"); }
  function takeDamage(amount, sx, sz, kind) {
    if (mode !== "playing" || player.dead || godMode) return;
    if (invulnT > 0 || hurtCd > 0) return;
    amount = Math.max(0, Number(amount) || 0); if (amount <= 0) return;
    amount *= currentDiff().dmgTake;
    var hadArmor = player.armor > 0;
    if (player.armor > 0) {
      var absorb = player.armorTier === 2 ? 0.5 : 1 / 3;
      var absorbed = Math.min(player.armor, amount * absorb);
      player.armor = Math.max(0, player.armor - absorbed); amount -= absorbed;
      if (player.armor <= 0) player.armorTier = 0;
    }
    player.hp -= amount; hurtCd = 0.2; hurtFlash = 0.66; trauma = Math.min(1, trauma + (amount > 14 ? 0.46 : 0.28));
    addDmgArrow(sx, sz);
    stats.combo = 0; stats.comboT = 0;
    Au.sfx(hadArmor && player.armor > 0 ? "armorHit" : "hurt"); refreshHud(); visorT = 0; drawVisor();
    if (player.hp <= 0) { player.hp = 0; refreshHud(); die(kind); }
  }
  function die(kind) {
    if (player.dead) return;
    player.dead = true; player.hp = 0;
    setText(D.deadLevel, lv.def.number + " " + lv.def.name);
    setText(D.deadKills, stats.kills + " / " + stats.spawnedTotal); setText(D.deadTime, fmtTime(stats.time));
    D.deadSub.textContent = lv.bossRef ? lv.bossRef.stats.name + " still stands. " + L.bossTip(lv.bossRef.type) : "The foundry adds another coat of ash. Shake it off and go again.";
    mouseDown = false; touchFire = false;
    Au.sfx("death");
    setMode("dead");
  }

  /* ---------------------------------------------------------------- pickups */
  function weaponIndexById(id) { for (var i = 0; i < Wp.LIST.length; i++) if (Wp.LIST[i].id === id) return i; return -1; }
  function canTakePickup(type, p) {
    if (type === "stim" || type === "medkit") return player.hp < 100;
    if (type === "supercharge") return player.hp < 200;
    if (type === "armor") return player.armorTier < 1 || player.armor < 100;
    if (type === "megaarmor") return player.armorTier < 2 || player.armor < 200;
    if (type === "bullets") return ammo.bullets < ammoCap("bullets");
    if (type === "shells") return ammo.shells < ammoCap("shells");
    if (type === "rockets") return ammo.rockets < ammoCap("rockets");
    if (type === "cells") return ammo.cells < ammoCap("cells");
    if (type === "fuel") return ammo.fuel < ammoCap("fuel");
    if (type === "regen") return regenT < 6;
    if (type === "radar") return !radar;
    if (type === "invuln") return invulnT < 6;
    if (type === "berserk") return berserkT < 8;
    if (type === "hazmat") return hazmatT < 20;
    if (type === "healthbonus" || type === "soulorb") return player.hp < 200;
    if (type === "armorbonus") return player.armor < 200;
    if (type === "backpack") return !backpack;
    if (type === "map") return !areaMap;
    if (type === "weapon") { var idx = weaponIndexById(p && p.weapon); return idx >= 0 && !owned[idx]; }
    if (type.indexOf("key_") === 0) return !cards[type.slice(4)];
    return false;
  }
  var PICK_INFO = {
    stim: { label: "+10 HEALTH", feed: "Stim shot · +10 health", cls: "heal", color: 0x6aff8a, sfx: "pickupHealth" },
    medkit: { label: "+25 HEALTH", feed: "Medkit · +25 health", cls: "heal", color: 0xff5a46, sfx: "pickupHealth" },
    supercharge: { label: "OVERCHARGE", feed: "Supercharge · health boosted to 200", cls: "heal", color: 0x6cd0ff, sfx: "supercharge" },
    armor: { label: "+50 ARMOR", feed: "Green armor · absorbs one third of damage", cls: "armor", color: 0x5cff8a, sfx: "pickupArmor" },
    megaarmor: { label: "MEGAARMOR", feed: "Blue megaarmor · absorbs half of all damage", cls: "armor", color: 0x66c8ff, sfx: "pickupArmor" },
    bullets: { label: "+20 BULLETS", feed: "Bullet box · +20", cls: "ammo", color: 0xffc070, sfx: "pickupAmmo" },
    shells: { label: "+8 SHELLS", feed: "Shells · +8", cls: "ammo", color: 0xffa24a, sfx: "pickupAmmo" },
    rockets: { label: "+2 ROCKETS", feed: "Rockets · +2", cls: "ammo", color: 0xff8a3a, sfx: "pickupAmmo" },
    cells: { label: "+30 CELLS", feed: "Energy cells · +30", cls: "ammo", color: 0x6fe6ff, sfx: "pickupAmmo" },
    fuel: { label: "+40 FUEL", feed: "Cryo fuel · +40", cls: "ammo", color: 0x8fe6ff, sfx: "pickupAmmo" },
    regen: { label: "NANO REPAIR", feed: "Nano repair · regenerates health for 20 seconds", cls: "heal", color: 0x7affc0, sfx: "supercharge" },
    radar: { label: "PULSE SCANNER", feed: "Pulse scanner · living enemies show on the automap", cls: "armor", color: 0xff6a5a, sfx: "powerup" },
    invuln: { label: "INVULNERABLE", feed: "Aegis shard · invulnerable for 8 seconds", cls: "armor", color: 0x8fffb2, sfx: "invuln" },
    berserk: { label: "BERSERK", feed: "Berserk · melee damage ×4 for 14 seconds", cls: "crit", color: 0xff5a3a, sfx: "berserk" },
    hazmat: { label: "HAZARD SUIT", feed: "Hazard suit · immune to toxic and lava floors for 30 seconds", cls: "armor", color: 0xffd044, sfx: "hazmat" },
    healthbonus: { label: "+2 HEALTH", feed: "Health orb · +2 health (up to 200)", cls: "heal", color: 0x6cc4ff, sfx: "pickupHealth" },
    armorbonus: { label: "+2 ARMOR", feed: "Armor shard · +2 armor", cls: "armor", color: 0x5cff8a, sfx: "pickupArmor" },
    soulorb: { label: "+10 HEALTH", feed: "Soul orb · +10 health (up to 200)", cls: "heal", color: 0x8a9bff, sfx: "supercharge" },
    backpack: { label: "BACKPACK", feed: "Backpack · ammunition capacity doubled", cls: "ammo", color: 0xffc070, sfx: "pickupAmmo" },
    map: { label: "AREA MAP", feed: "Computer area map · the whole sector is revealed on the automap", cls: "armor", color: 0x5cffb0, sfx: "powerup" },
    weapon: { label: "WEAPON", feed: "Weapon acquired", cls: "ammo", color: 0xffc070, sfx: "weaponPickup" },
    key_blue: { label: "BLUE KEYCARD", feed: "Blue keycard · opens blue doors", cls: "armor", color: 0x49a8ff, sfx: "keyPickup" },
    key_yellow: { label: "YELLOW KEYCARD", feed: "Yellow keycard · opens yellow doors", cls: "ammo", color: 0xffd044, sfx: "keyPickup" },
    key_red: { label: "RED KEYCARD", feed: "Red keycard · opens red doors", cls: "crit", color: 0xff4a32, sfx: "keyPickup" }
  };
  function removePickupAt(i) { var p = pickups[i]; if (!p) return; pickups.splice(i, 1); if (p.group.parent) scene.remove(p.group); disposePickupGroup(p.group); }
  function applyPickup(p, index) {
    var t = p.type, info = PICK_INFO[t]; if (!info) return false;
    if (!canTakePickup(t, p)) return false;
    var label = info.label, feed = info.feed, scoreAdd = 25;
    if (t === "stim") player.hp = Math.min(100, player.hp + 10);
    else if (t === "medkit") player.hp = Math.min(100, player.hp + 25);
    else if (t === "supercharge") player.hp = Math.max(player.hp, 200);
    else if (t === "armor") { player.armorTier = Math.max(player.armorTier, 1); player.armor = Math.min(100, player.armor + 50); }
    else if (t === "megaarmor") { player.armorTier = 2; player.armor = Math.min(200, player.armor + 100); }
    else if (t === "bullets") ammo.bullets = Math.min(ammoCap("bullets"), ammo.bullets + 20);
    else if (t === "shells") ammo.shells = Math.min(ammoCap("shells"), ammo.shells + 8);
    else if (t === "rockets") ammo.rockets = Math.min(ammoCap("rockets"), ammo.rockets + 2);
    else if (t === "cells") ammo.cells = Math.min(ammoCap("cells"), ammo.cells + 30);
    else if (t === "fuel") ammo.fuel = Math.min(ammoCap("fuel"), ammo.fuel + 40);
    else if (t === "regen") { regenT = 20; regenTick = 0; }
    else if (t === "radar") radar = true;
    else if (t === "healthbonus") player.hp = Math.min(200, player.hp + 2);
    else if (t === "soulorb") player.hp = Math.min(200, player.hp + 10);
    else if (t === "armorbonus") { player.armor = Math.min(200, player.armor + 2); if (player.armorTier < 1) player.armorTier = 1; }
    else if (t === "backpack") { backpack = true; ammo.bullets = Math.min(ammoCap("bullets"), ammo.bullets + 10); ammo.shells = Math.min(ammoCap("shells"), ammo.shells + 4); ammo.rockets = Math.min(ammoCap("rockets"), ammo.rockets + 2); ammo.cells = Math.min(ammoCap("cells"), ammo.cells + 20); }
    else if (t === "map") { areaMap = true; }
    else if (t === "invuln") invulnT = 8;
    else if (t === "berserk") { berserkT = 14; player.hp = Math.min(200, player.hp + 10); }
    else if (t === "hazmat") hazmatT = 30;
    else if (t === "weapon") {
      var wi = weaponIndexById(p.weapon); if (wi < 0) return false;
      owned[wi] = true;
      var wid = Wp.LIST[wi].id, addAmmo = { breacher: ["shells", 10], vulcan: ["bullets", 50], hammer: ["rockets", 6], ion: ["cells", 70], twin: ["shells", 12], sunfire: ["cells", 80], rail: ["cells", 24], rime: ["fuel", 60], thumper: ["rockets", 4], arc: ["cells", 30] }[wid];
      if (addAmmo) ammo[addAmmo[0]] = Math.min(ammoCap(addAmmo[0]), ammo[addAmmo[0]] + addAmmo[1]);
      label = Wp.LIST[wi].name + " ACQUIRED"; feed = Wp.LIST[wi].name + " (" + Wp.LIST[wi].sub + ") acquired — press " + Wp.LIST[wi].slot;
      if (wid !== "ripper" && wid !== "gauntlet") { lastWeapon = currentWeapon; currentWeapon = wi; Wp.setWeapon(wi, false); fireCd = Math.max(fireCd, 0.22); switchT = 0.24; }
      scoreAdd = 100;
    } else if (t.indexOf("key_") === 0) {
      cards[t.slice(4)] = true; scoreAdd = 100;
    }
    stats.items++; stats.score += scoreAdd;
    fx.burst(p.x, 0.85, p.z, info.color, 10, 2.8, { life: 0.45, gravity: -1.2, drag: 2.4 });
    if (label) addFloaterWorld(p.x, 1.25, p.z, label, info.cls);
    if (feed) addFeed(feed, "good");
    Au.sfx(info.sfx);
    removePickupAt(index);
    visorT = 0; refreshHud(); drawVisor();
    return true;
  }
  function updatePickups(dt) {
    for (var i = pickups.length - 1; i >= 0; i--) {
      var p = pickups[i];
      p.phase += dt;
      p.group.position.y = p.baseY + Math.sin(p.phase * 2.3) * 0.11;
      p.group.rotation.y += dt * (p.type === "armor" || p.type === "megaarmor" || p.type === "weapon" ? 1.3 : 1.9);
      if (!player.dead) {
        var dx = p.x - player.x, dz = p.z - player.z;
        if (dx * dx + dz * dz < 1.15 * 1.15 && canTakePickup(p.type, p)) applyPickup(p, i);
      }
    }
  }

  /* ---------------------------------------------------------------- doors, keys, interaction */
  function doorAutoCheck() {
    if (!level || !lv) return;
    for (var i = 0; i < level.doors.length; i++) {
      var d = level.doors[i];
      if (d.open || d.secret || !cards[d.key]) continue;
      var dx = player.x - d.x, dz = player.z - d.z;
      if (dx * dx + dz * dz < 2.35 * 2.35) {
        var res = level.tryOpenAt(player.x, player.z, cards, 2.45);
        if (res.openedKeys.length) { Au.sfx("doorOpen"); addFeed(d.key.charAt(0).toUpperCase() + d.key.slice(1) + " door unlocked.", "good"); }
        break;
      }
    }
  }
  function tryUseDoors(manual) {
    if (!level) return false;
    var res = level.tryOpenAt(player.x, player.z, cards, 2.45);
    if (res.secret) {
      stats.secrets++; stats.score += 500;
      addFeed("SECRET FOUND (" + stats.secrets + "/" + stats.secretsTotal + ")", "good");
      showBanner("SECRET FOUND", "HIDDEN CACHE", "gold", 1600);
      Au.sfx("secret"); trauma = Math.min(1, trauma + 0.1);
      return true;
    }
    if (res.openedKeys.length) { Au.sfx("doorOpen"); addFeed(res.openedKeys[0].charAt(0).toUpperCase() + res.openedKeys[0].slice(1) + " door unlocked.", "good"); return true; }
    if (res.locked && manual) { Au.sfx("doorLocked"); addFeed("Locked — needs the " + res.locked + " keycard.", "warn"); return true; }
    return false;
  }
  function enterSecretExit() {
    if (mode !== "playing" || !lv || player.dead) return false;
    var sid = L.SECRET_OF ? L.SECRET_OF[levelIndex] : null;
    if (sid == null || !Lv.defs[sid]) return false;
    var ep2 = Math.floor(levelIndex / L.LEVELS_PER_EP);
    if (!save.secretFound) save.secretFound = {};
    save.secretFound[ep2] = true;
    save.currentLevel = sid;
    save.unlocked = Math.max(save.unlocked, Math.min((L.REGULAR_COUNT || 15) - 1, ep2 * L.LEVELS_PER_EP + 3));
    persist();
    Au.sfx("secret");
    startLevel(sid); endIntro();
    showBanner("SECRET SECTOR", lv && lv.def ? lv.def.name.toUpperCase() : "SECRET", "gold", 2800);
    return true;
  }
  function interact() {
    if (mode !== "playing" || !lv || player.dead) return false;
    if (lv.secretExit) {
      var sdx = player.x - lv.secretExit.x, sdz = player.z - lv.secretExit.z;
      if (sdx * sdx + sdz * sdz < 2.4 * 2.4) { enterSecretExit(); return true; }
    }
    if (lv.exitOpen) {
      var dx = player.x - level.exitPos.x, dz = player.z - level.exitPos.z;
      if (dx * dx + dz * dz < 2.35 * 2.35) { completeLevel(); return true; }
    }
    tryUseDoors(true);
    var best = -1, bd = 2.35 * 2.35;
    for (var i = 0; i < pickups.length; i++) {
      var p = pickups[i], px = p.x - player.x, pz = p.z - player.z, d = px * px + pz * pz;
      if (d < bd && canTakePickup(p.type, p)) { bd = d; best = i; }
    }
    if (best >= 0) return applyPickup(pickups[best], best);
    return false;
  }
  function updateExitPrompt() {
    var near = false, txt = "Enter the gate";
    if (lv && !player.dead) {
      if (lv.exitOpen) {
        var dx = player.x - level.exitPos.x, dz = player.z - level.exitPos.z;
        near = dx * dx + dz * dz < 2.2 * 2.2;
      }
      if (!near && lv.secretExit) {
        var sdx2 = player.x - lv.secretExit.x, sdz2 = player.z - lv.secretExit.z;
        if (sdx2 * sdx2 + sdz2 * sdz2 < 2.3 * 2.3) { near = true; txt = "Enter the hidden gate"; }
      }
      if (!near) {
        for (var i = 0; i < level.doors.length; i++) {
          var d = level.doors[i];
          if (d.open || d.secret || cards[d.key]) continue;
          var ddx = player.x - d.x, ddz = player.z - d.z;
          if (ddx * ddx + ddz * ddz < 2.3 * 2.3) { near = true; txt = "Locked — " + d.key.toUpperCase() + " keycard needed"; break; }
        }
      }
    }
    if (near !== promptState || txt !== promptMode) {
      promptState = near; promptMode = txt;
      D.prompt.classList.toggle("hidden", !near);
      if (near) setText(D.promptTxt, txt);
    }
  }

  /* ---------------------------------------------------------------- explosive barrels */
  function ensureScorch() {
    if (scorchGeo) return;
    scorchGeo = new THREE.CircleGeometry(1.55, 18);
    var c = document.createElement("canvas"); c.width = c.height = 64;
    var g = c.getContext("2d");
    var gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, "rgba(6,4,3,0.9)"); gr.addColorStop(0.55, "rgba(14,8,5,0.55)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    var tx = new THREE.CanvasTexture(c); if (THREE.SRGBColorSpace) tx.colorSpace = THREE.SRGBColorSpace;
    scorchMat = new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.85, depthWrite: false });
    scorchMat.userData = { owned: false };
  }
  function addScorch(x, z, scale) {
    ensureScorch();
    var decal = new THREE.Mesh(scorchGeo, scorchMat);
    decal.rotation.x = -Math.PI / 2; decal.rotation.z = Math.random() * Math.PI * 2;
    decal.position.set(x, 0.023, z); decal.scale.setScalar(scale || (0.75 + Math.random() * 0.35));
    scene.add(decal); scorchDecals.push(decal);
    if (scorchDecals.length > 14) { var old = scorchDecals.shift(); if (old.parent) old.parent.remove(old); }
  }
  /* Blood splats stay on the floor after a kill, so a cleared room reads like a battle. */
  function ensureBlood() {
    if (bloodGeo) return;
    bloodGeo = new THREE.CircleGeometry(1.15, 16);
    var c = document.createElement("canvas"); c.width = c.height = 64;
    var g = c.getContext("2d");
    var gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, "rgba(152,20,12,0.88)"); gr.addColorStop(0.45, "rgba(104,12,8,0.66)"); gr.addColorStop(0.8, "rgba(62,6,4,0.34)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
    for (var i = 0; i < 16; i++) {
      var a = Math.random() * Math.PI * 2, r = 13 + Math.random() * 18;
      g.fillStyle = "rgba(126,14,8," + (0.32 + Math.random() * 0.36).toFixed(2) + ")";
      g.beginPath(); g.arc(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 1 + Math.random() * 2.8, 0, Math.PI * 2); g.fill();
    }
    var tx = new THREE.CanvasTexture(c); if (THREE.SRGBColorSpace) tx.colorSpace = THREE.SRGBColorSpace;
    bloodMat = new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.92, depthWrite: false });
  }
  function addBlood(x, z, scale) {
    if (!level || level.isSolid(x, z)) return;
    ensureBlood();
    var decal = new THREE.Mesh(bloodGeo, bloodMat);
    decal.rotation.x = -Math.PI / 2; decal.rotation.z = Math.random() * Math.PI * 2;
    decal.position.set(x + rnd(-0.18, 0.18), 0.027 + (bloodDecals.length % 6) * 0.001, z + rnd(-0.18, 0.18));
    decal.scale.setScalar(scale || (0.6 + Math.random() * 0.45));
    scene.add(decal); bloodDecals.push(decal);
    if (bloodDecals.length > 26) { var old = bloodDecals.shift(); if (old.parent) old.parent.remove(old); }
  }
  function damageBarrel(b, dmg) {
    if (!b || !b.alive) return;
    b.hp -= dmg;
    if (b.fuse < 0 && b.hp <= 0) {
      b.fuse = 0.08;
      try { Au.sfx("barrelHit"); } catch (e) {}
      fx.burst(b.x, 0.8, b.z, 0xffc060, 6, 3.4, { life: 0.3, gravity: -5, drag: 2.4 });
    }
  }
  function explodeBarrel(b) {
    if (!b || !b.alive) return;
    b.alive = false; b.fuse = -1;
    if (b.group && b.group.parent) b.group.parent.remove(b.group);
    for (var i = level.blockers.length - 1; i >= 0; i--) {
      var bl = level.blockers[i];
      if (bl.barrel === b || (Math.abs(bl.x - b.x) < 0.02 && Math.abs(bl.z - b.z) < 0.02)) level.blockers.splice(i, 1);
    }
    var bx = b.x, bz = b.z;
    fx.burst(bx, 1.0, bz, 0xffe0a0, 30, 10.5, { life: 0.6, gravity: -6, drag: 1.5, bright: 1.9 });
    fx.burst(bx, 1.25, bz, 0xff7a22, 26, 6.6, { life: 0.95, gravity: -1.6, drag: 1.3, bright: 1.5 });
    fx.burst(bx, 1.4, bz, 0xff4a1a, 16, 3.6, { life: 1.15, gravity: 0.9, drag: 1.1, embers: true });
    fx.burst(bx, 0.9, bz, 0xfff6d8, 10, 13.5, { life: 0.3, gravity: -3 });
    var pd = Math.hypot(player.x - bx, player.z - bz);
    trauma = Math.min(1, trauma + clamp(0.82 - pd / 22, 0.16, 0.82));
    try { Au.sfx("explosion"); } catch (e) {}
    addScorch(bx, bz);
    var rad = 5.5;
    for (var e = enemies.length - 1; e >= 0; e--) {
      var en = enemies[e]; if (!en || en.dead) continue;
      var dx = en.x - bx, dz = en.z - bz, d = Math.sqrt(dx * dx + dz * dz) || 0.001;
      if (d < rad + en.radius) {
        var f = clamp(1 - d / (rad + en.radius), 0.3, 1);
        en.takeDamage(130 * f, dx / d, dz / d, false, ctx);
      }
    }
    if (pd < 3.8 && !player.dead) takeDamage(38 * (1 - pd / 4.8), bx, bz, "barrel");
    if (level.barrels) {
      for (var q = 0; q < level.barrels.length; q++) {
        var o = level.barrels[q];
        if (o === b || !o.alive || o.fuse >= 0) continue;
        if (Math.hypot(o.x - bx, o.z - bz) < 5.8) o.fuse = 0.16 + Math.random() * 0.16;
      }
    }
  }

  /* ---------------------------------------------------------------- combat context & shooting */
  ctx = {
    level: null, scene: scene, player: player, enemies: enemies, diff: L.DIFFICULTY[1],
    sfx: function (n) { Au.sfx(n); },
    shake: function (v) { trauma = Math.min(1, trauma + v); },
    fxBurst: function (x, y, z, c, n, sp, o) { fx.burst(x, y, z, c, n, sp, o); },
    hurtPlayer: function (a, sx, sz, kind) { takeDamage(a, sx, sz, kind); },
    spawnOrb: function (x, y, z, dx, dy, dz, speed, dmg, owner, src, opts) { return fx.spawnOrb(x, y, z, dx, dy, dz, speed, dmg, owner, src, opts); },
    shockwave: function (x, z, owner, maxR, speed, harm) { fx.spawnShock(x, z, owner, maxR, speed, harm); },
    summonAdds: summonAdds, removeEnemy: removeEnemy, onEnemyKilled: onEnemyKilled, onBossEnrage: onBossEnrage, onEnemySpawnEnd: onEnemySpawnEnd,
    tracer: function (ax, ay, az, bx, by, bz, color, life) { fx.tracer(ax, ay, az, bx, by, bz, color, life || 0.08); },
    enemyHitByOrb: function (o, e) { return En.orbHits(e, o.x, o.y, o.z, (o.radius || 0.17) * 0.9); },
    orbHitsEnemy: function (o, e) { if (!e || e.dead) return; En.hurtByEnemy(e, o.dmg, o.x, o.z, o.src, ctx); fx.burst(e.x, 1.15, e.z, 0xffb050, 8, 3.6, { life: 0.35, gravity: -5 }); },
    onInfight: function (e, attacker) { infightsSeen++; },
    orbImpact: orbImpact
  };
  var _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _up = new THREE.Vector3();
  function setBasis() {
    _fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    _up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  }
  function fireHitscan(def) {
    setBasis();
    var spread = def.spread + (def.id === "vulcan" ? bloom * 0.018 : 0);
    var pellets = def.pellets || 1, anyHit = false, anyCrit = false, anyKill = false, hitAgg = [], barrelHits = [];
    var ox = camera.position.x, oy = camera.position.y, oz = camera.position.z, maxD = def.maxRange || 85;
    for (var p = 0; p < pellets; p++) {
      var ang = Math.random() * TAU, rad = Math.sqrt(Math.random()) * spread;
      var cs = Math.cos(ang) * rad, sn = Math.sin(ang) * rad;
      var dx = _fwd.x + _right.x * cs + _up.x * sn, dy = _fwd.y + _right.y * cs + _up.y * sn, dz = _fwd.z + _right.z * cs + _up.z * sn;
      var dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= dl; dy /= dl; dz /= dl;
      var wallD = En.wallDist(level, ox, oy, oz, dx, dy, dz, maxD);
      var bestT = wallD, bestE = null, bestCrit = false;
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i]; if (!e || e.dead) continue;
        var h = En.raycastEnemy(e, ox, oy, oz, dx, dy, dz, bestT);
        if (h && h.t < bestT) { bestT = h.t; bestE = e; bestCrit = h.crit; }
      }
      var bestBarrel = null;
      if (level && level.barrels) {
        for (var bi = 0; bi < level.barrels.length; bi++) {
          var br = level.barrels[bi];
          if (!br.alive || br.fuse >= 0) continue;
          var bt = En.raySphere(ox, oy, oz, dx, dy, dz, br.x, 0.66, br.z, 0.55);
          if (bt >= 0 && bt < bestT) { bestT = bt; bestE = null; bestCrit = false; bestBarrel = br; }
        }
      }
      var hx = ox + dx * bestT, hy = oy + dy * bestT, hz = oz + dz * bestT;
      var mx = ox + _right.x * 0.2 - _up.x * 0.13 + _fwd.x * 0.9, my = oy + _right.y * 0.2 - _up.y * 0.13 + _fwd.y * 0.9, mz = oz + _right.z * 0.2 - _up.z * 0.13 + _fwd.z * 0.9;
      if (p < 5 || bestE) fx.tracer(mx, my, mz, hx, hy, hz, def.cryo ? 0x9fe8ff : bestCrit ? 0xffb04a : 0xffe3a0, bestE ? 0.07 : 0.055);
      if (bestE) {
        anyHit = true; if (bestCrit) anyCrit = true;
        var dealt = bestE.takeDamage(def.dmg, dx, dz, bestCrit, ctx);
        if (def.chill && !bestE.dead) bestE.chillT = Math.max(bestE.chillT || 0, def.chill);
        if (bestE.dead) anyKill = true;
        var agg = null;
        for (var ha = 0; ha < hitAgg.length; ha++) if (hitAgg[ha].e === bestE) { agg = hitAgg[ha]; break; }
        if (!agg) { agg = { e: bestE, dmg: 0, crit: false }; hitAgg.push(agg); }
        agg.dmg += dealt; if (bestCrit) agg.crit = true;
        fx.burst(hx, hy, hz, def.cryo ? 0x9fe8ff : bestCrit ? 0xffd070 : 0xffb060, bestCrit ? 10 : 5, 3.6, { life: 0.32, gravity: -5, drag: 2.6 });
      } else if (bestBarrel) {
        fx.burst(hx, hy, hz, 0xffc060, 4, 3.6, { life: 0.3, gravity: -5, drag: 2.4 });
        var bagg = null;
        for (var hd = 0; hd < barrelHits.length; hd++) if (barrelHits[hd].b === bestBarrel) { bagg = barrelHits[hd]; break; }
        if (bagg) bagg.dmg += def.dmg; else barrelHits.push({ b: bestBarrel, dmg: def.dmg });
      } else if (wallD < maxD - 0.2) {
        fx.burst(hx - dx * 0.05, hy - dy * 0.05, hz - dz * 0.05, 0xffc070, def.pellets ? 2 : 4, 2.7, { life: 0.3, gravity: -7, drag: 2.8 });
      }
    }
    if (hitAgg.length) {
      for (var hb = 0; hb < hitAgg.length; hb++) {
        var ag = hitAgg[hb], en = ag.e;
        var fy = en.stats.boss ? 4.6 : en.stats.heavy ? 2.6 : 1.8;
        addFloaterWorld(en.x + rnd(-0.2, 0.2), fy + rnd(-0.05, 0.15), en.z, String(ag.dmg) + (ag.crit ? "!" : ""), ag.crit ? "crit" : "");
      }
      Au.sfx("hit");
    }
    if (barrelHits.length) {
      for (var hc = 0; hc < barrelHits.length; hc++) damageBarrel(barrelHits[hc].b, barrelHits[hc].dmg);
      if (!hitAgg.length) Au.sfx("hit");
    }
    stats.shots++; if (anyHit) stats.hits++;
    hitmarkT = 0.12; hitmarkCritFlag = anyCrit;
    if (anyKill) hitmarkKillT = 0.26;
    muzzleFlashT = 0.06;
    var kp = def.id === "twin" ? 0.07 : def.id === "breacher" ? 0.052 : def.id === "vulcan" ? 0.0085 : 0.018;
    kickPitch += kp + Math.random() * kp * 0.35; kickYaw += (Math.random() - 0.5) * kp * 0.9;
    trauma = Math.min(1, trauma + (def.id === "twin" ? 0.15 : def.id === "breacher" ? 0.11 : def.id === "vulcan" ? 0.022 : 0.035));
    Wp.fire(currentWeapon);
    Au.sfx(def.cryo ? "cryoFire" : def.id === "twin" ? "twin" : def.id === "breacher" ? "shotgun" : def.id === "vulcan" ? "repeater" : "pistol");
    bloom = Math.min(1, bloom + (def.id === "vulcan" ? 0.16 : def.pellets ? 0.45 : 0.05));
    refreshHud();
  }
  function fireMelee(def) {
    setBasis();
    var ox = camera.position.x, oz = camera.position.z;
    var hx = _fwd.x, hz = _fwd.z, hl = Math.sqrt(hx * hx + hz * hz) || 1; hx /= hl; hz /= hl;
    var best = null, bestD = 1e9;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i]; if (!e || e.dead || e.state === "spawn") continue;
      var dx = e.x - ox, dz = e.z - oz, d = Math.sqrt(dx * dx + dz * dz) || 0.001;
      if (d > def.range + e.radius) continue;
      var dot = (dx * hx + dz * hz) / d;
      if (dot < 0.4) continue;
      if (!En.hasLOS(level, ox, 1.45, oz, e.x, 1.3, e.z)) continue;
      if (d < bestD) { bestD = d; best = e; }
    }
    var dmg = Math.round(def.dmg * (berserkT > 0 ? 4 : 1));
    var any = false, anyKill = false;
    if (best) {
      any = true;
      var dealt = best.takeDamage(dmg, hx, hz, false, ctx);
      if (best.dead) anyKill = true;
      var fy = best.stats.boss ? 4.0 : best.stats.heavy ? 2.4 : 1.6;
      addFloaterWorld(best.x + rnd(-0.15, 0.15), fy + rnd(0, 0.15), best.z, String(dealt) + (berserkT > 0 ? "!" : ""), berserkT > 0 ? "crit" : "");
      fx.burst(best.x, 1.3, best.z, best.stats.blood, def.ripper ? 7 : 12, def.ripper ? 4.4 : 5.6, { life: 0.36, gravity: -6, drag: 2.2 });
      Au.sfx(def.ripper ? "ripperHit" : "gauntletHit");
      trauma = Math.min(1, trauma + (def.ripper ? 0.03 : 0.13));
      kickPitch += def.ripper ? 0.006 : 0.035;
    } else {
      var wd = En.wallDist(level, camera.position.x, camera.position.y, camera.position.z, _fwd.x, _fwd.y, _fwd.z, def.range);
      if (wd < def.range - 0.08) {
        fx.burst(camera.position.x + _fwd.x * wd, camera.position.y + _fwd.y * wd, camera.position.z + _fwd.z * wd, 0xffc070, def.ripper ? 3 : 6, 3.0, { life: 0.3, gravity: -7, drag: 2.6 });
        if (def.ripper) damageBarrelAt(camera.position.x + _fwd.x * wd, camera.position.y + _fwd.y * wd, camera.position.z + _fwd.z * wd, dmg);
      }
      Au.sfx(def.ripper ? "ripper" : "gauntlet");
      trauma = Math.min(1, trauma + 0.03);
    }
    stats.shots++; if (any) stats.hits++;
    hitmarkT = 0.1; hitmarkCritFlag = berserkT > 0 && any;
    if (anyKill) hitmarkKillT = 0.26;
    Wp.fire(currentWeapon);
    refreshHud();
  }
  function damageBarrelAt(x, y, z, dmg) {
    if (!level || !level.barrels) return;
    for (var i = 0; i < level.barrels.length; i++) {
      var br = level.barrels[i]; if (!br.alive || br.fuse >= 0) continue;
      if (Math.hypot(br.x - x, br.z - z) < 0.95 && y < 1.6) damageBarrel(br, dmg);
    }
  }
  /* RAILSPIKE: one heavy electromagnetic slug that pierces a line of monsters. */
  function fireLance(def) {
    setBasis();
    var ox = camera.position.x, oy = camera.position.y, oz = camera.position.z;
    var dx = _fwd.x, dy = _fwd.y, dz = _fwd.z, maxD = 90;
    var wallD = En.wallDist(level, ox, oy, oz, dx, dy, dz, maxD);
    var hits = [];
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i]; if (!e || e.dead || e.state === "spawn") continue;
      var h = En.raycastEnemy(e, ox, oy, oz, dx, dy, dz, wallD);
      if (h) hits.push({ e: e, t: h.t, crit: h.crit });
    }
    hits.sort(function (a, b) { return a.t - b.t; });
    var mx = ox + _right.x * 0.2 - _up.x * 0.13 + _fwd.x * 0.9, my = oy + _right.y * 0.2 - _up.y * 0.13 + _fwd.y * 0.9, mz = oz + _right.z * 0.2 - _up.z * 0.13 + _fwd.z * 0.9;
    var hx = ox + dx * wallD, hy = oy + dy * wallD, hz = oz + dz * wallD;
    fx.tracer(mx, my, mz, hx, hy, hz, 0x9fe8ff, 0.2);
    fx.tracer(mx, my + 0.02, mz, hx, hy + 0.02, hz, 0xffffff, 0.12);
    var pierced = def.pierce || 3, anyHit = false, anyCrit = false, anyKill = false;
    for (var k = 0; k < hits.length && k < pierced; k++) {
      var hit = hits[k], en = hit.e;
      var dmg = Math.round(def.dmg * (k === 0 ? 1 : 0.8));
      var dealt = en.takeDamage(dmg, dx, dz, hit.crit, ctx);
      anyHit = true; if (hit.crit) anyCrit = true; if (en.dead) anyKill = true;
      var fy = en.stats.boss ? 4.6 : en.stats.heavy ? 2.6 : 1.8;
      addFloaterWorld(en.x + rnd(-0.2, 0.2), fy, en.z, String(dealt) + (hit.crit ? "!" : ""), hit.crit ? "crit" : "");
      fx.burst(en.x, 1.15, en.z, hit.crit ? 0xffd070 : 0x9fe8ff, hit.crit ? 12 : 8, 4.2, { life: 0.36, gravity: -5, drag: 2.4 });
    }
    if (wallD < maxD - 0.2) fx.burst(hx - dx * 0.05, hy - dy * 0.05, hz - dz * 0.05, 0x9fe8ff, 8, 3.4, { life: 0.3, gravity: -7, drag: 2.6 });
    stats.shots++; if (anyHit) stats.hits++;
    hitmarkT = 0.14; hitmarkCritFlag = anyCrit; if (anyKill) hitmarkKillT = 0.28;
    muzzleFlashT = 0.08;
    kickPitch += 0.075; kickYaw += (Math.random() - 0.5) * 0.05; trauma = Math.min(1, trauma + 0.26);
    Wp.fire(currentWeapon);
    Au.sfx("railFire");
    if (anyHit) Au.sfx("hit");
    refreshHud();
  }
  /* ARC: tesla bolt that jumps from one monster to the next. */
  function fireArc(def) {
    setBasis();
    var ox = camera.position.x, oy = camera.position.y, oz = camera.position.z;
    var dx = _fwd.x, dy = _fwd.y, dz = _fwd.z, maxD = 42;
    var wallD = En.wallDist(level, ox, oy, oz, dx, dy, dz, maxD);
    var first = null, bestT = wallD;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i]; if (!e || e.dead || e.state === "spawn") continue;
      var h = En.raycastEnemy(e, ox, oy, oz, dx, dy, dz, bestT);
      if (h && h.t < bestT) { bestT = h.t; first = { e: e, crit: h.crit }; }
    }
    var mx = ox + _right.x * 0.2 - _up.x * 0.13 + _fwd.x * 0.9, my = oy + _right.y * 0.2 - _up.y * 0.13 + _fwd.y * 0.9, mz = oz + _right.z * 0.2 - _up.z * 0.13 + _fwd.z * 0.9;
    var chain = [];
    if (first) chain.push(first.e);
    var cap = def.chain || 4, from = first ? first.e : null;
    if (from) {
      for (var step = 1; step < cap; step++) {
        var next = null, nd = 9.5;
        for (var j = 0; j < enemies.length; j++) {
          var o = enemies[j]; if (!o || o.dead || o.state === "spawn" || chain.indexOf(o) >= 0) continue;
          var dd = Math.hypot(o.x - from.x, o.z - from.z);
          if (dd < nd) { nd = dd; next = o; }
        }
        if (!next) break;
        fx.tracer(from.x, 1.2, from.z, next.x, 1.25, next.z, 0x9fe8ff, 0.18);
        chain.push(next); from = next;
      }
    }
    if (first) {
      var f0 = chain[0];
      fx.tracer(mx, my, mz, f0.x, 1.15, f0.z, 0xd8fbff, 0.16);
      fx.tracer(mx, my, mz, f0.x, 1.15, f0.z, 0x9fe8ff, 0.24);
    } else {
      fx.tracer(mx, my, mz, ox + dx * wallD, oy + dy * wallD, oz + dz * wallD, 0x9fe8ff, 0.18);
      if (wallD < maxD - 0.2) fx.burst(ox + dx * wallD, oy + dy * wallD, oz + dz * wallD, 0x9fe8ff, 8, 3.6, { life: 0.3, gravity: -6, drag: 2.6 });
    }
    var anyHit = false, anyCrit = false, anyKill = false;
    for (var c = 0; c < chain.length; c++) {
      var en = chain[c]; if (!en || en.dead) continue;
      var crit = c === 0 && first ? first.crit : false;
      var dealt = en.takeDamage(def.dmg, dx, dz, crit, ctx);
      anyHit = true; if (crit) anyCrit = true; if (en.dead) anyKill = true;
      var fy = en.stats.boss ? 4.6 : en.stats.heavy ? 2.6 : 1.8;
      addFloaterWorld(en.x + rnd(-0.2, 0.2), fy, en.z, String(dealt) + (crit ? "!" : ""), crit ? "crit" : "");
      fx.burst(en.x, 1.2, en.z, 0x9fe8ff, 9, 4.2, { life: 0.34, gravity: -4, drag: 2.4 });
    }
    stats.shots++; if (anyHit) stats.hits++;
    hitmarkT = 0.13; hitmarkCritFlag = anyCrit; if (anyKill) hitmarkKillT = 0.26;
    muzzleFlashT = 0.07;
    kickPitch += 0.03; kickYaw += (Math.random() - 0.5) * 0.025; trauma = Math.min(1, trauma + 0.12);
    Wp.fire(currentWeapon);
    Au.sfx("arcFire");
    if (anyHit) Au.sfx("hit");
    refreshHud();
  }
  function fireProjectile(def) {
    setBasis();
    var f = def.id === "sunfire" ? 0.95 : 0.8;
    var mx = camera.position.x + _right.x * 0.2 - _up.x * 0.13 + _fwd.x * f, my = camera.position.y + _right.y * 0.2 - _up.y * 0.13 + _fwd.y * f, mz = camera.position.z + _right.z * 0.2 - _up.z * 0.13 + _fwd.z * f;
    // keep the muzzle out of walls
    if (level.isSolid(mx, mz)) { mx = camera.position.x; my = camera.position.y; mz = camera.position.z; }
    var sp = def.spread || 0, jx = (Math.random() - 0.5) * sp * 2, jy = (Math.random() - 0.5) * sp * 2, jz = (Math.random() - 0.5) * sp * 2;
    fx.spawnOrb(mx, my, mz, _fwd.x + _right.x * jx + _up.x * jy, _fwd.y + _right.y * jx + _up.y * jy + _fwd.z * jz * 0, _fwd.z + _right.z * jx + _up.z * jy + jz, def.projSpeed, def.dmg, def.projectile, null, { radius: def.id === "sunfire" ? 0.42 : def.id === "thumper" ? 0.24 : 0.22, life: 6, chill: def.chill || 0 });
    stats.shots++;
    muzzleFlashT = 0.07;
    var kp = def.id === "sunfire" ? 0.11 : def.id === "hammer" ? 0.075 : def.id === "thumper" ? 0.05 : 0.009;
    kickPitch += kp; kickYaw += (Math.random() - 0.5) * kp * 0.6;
    trauma = Math.min(1, trauma + (def.id === "sunfire" ? 0.4 : def.id === "hammer" ? 0.2 : 0.03));
    Wp.fire(currentWeapon);
    Au.sfx(def.id === "sunfire" ? "sunfireFire" : def.id === "hammer" ? "rocketFire" : def.id === "thumper" ? "cryoFire" : "plasmaFire");
    refreshHud();
  }
  function fireShot() {
    var def = Wp.LIST[currentWeapon]; if (!def) return;
    if (def.melee) fireMelee(def);
    else if (def.lance) fireLance(def);
    else if (def.arc) fireArc(def);
    else if (def.projectile) fireProjectile(def);
    else fireHitscan(def);
  }
  function switchWeapon(i, force) {
    if (mode !== "playing" || player.dead || !Wp.st) return false;
    i = ((i % Wp.LIST.length) + Wp.LIST.length) % Wp.LIST.length;
    if (i === currentWeapon) return false;
    if (!owned[i]) return false;
    var def = Wp.LIST[i];
    if (!force && def.ammo && ammo[def.ammo] < (def.use || 1)) {
      Au.sfx("deny"); addFeed("No " + def.ammo + " for " + def.name + ".", "warn"); return false;
    }
    lastWeapon = currentWeapon; currentWeapon = i; Wp.setWeapon(i, false); spin = 0; spinSound = false; bloom = 0;
    fireCd = Math.max(fireCd, 0.22); switchT = 0.24;
    Au.sfx("weaponSwitch"); refreshHud(); return true;
  }
  function cycleWeapon(dir) {
    dir = dir < 0 ? -1 : 1;
    for (var k = 1; k <= Wp.LIST.length; k++) {
      var i = ((currentWeapon + dir * k) % Wp.LIST.length + Wp.LIST.length) % Wp.LIST.length;
      if (!owned[i]) continue;
      var def = Wp.LIST[i];
      if (def.ammo && ammo[def.ammo] < (def.use || 1)) continue;
      return switchWeapon(i, false);
    }
    return false;
  }
  function updateFiring(dt) {
    var def = Wp.LIST[currentWeapon]; if (!def) return;
    fireCd = Math.max(0, fireCd - dt);
    fireTapT = Math.max(0, fireTapT - dt);
    var want = (mouseDown || keys.KeyJ || touchFire || fireTapT > 0) && !player.dead;
    var need = def.use || 1, hasAmmo = !def.ammo || ammo[def.ammo] >= need;
    if (def.id === "vulcan") {
      if (want && hasAmmo) { if (spin < 0.999 && !spinSound) { spinSound = true; Au.sfx("spinup"); } spin = Math.min(1, spin + dt / 0.32); }
      else { spinSound = false; spin = Math.max(0, spin - dt * 3.4); }
    } else if (def.id === "ripper") {
      spin = want && hasAmmo ? Math.min(1, spin + dt / 0.16) : Math.max(0, spin - dt * 4);
    } else { spinSound = false; spin = Math.max(0, spin - dt * 4); }
    if (want && !hasAmmo) {
      if (fireCd <= 0) {
        Au.sfx("empty"); fireCd = 0.32;
        addFeed("Out of " + def.ammo + " — Rivet selected.", "warn");
        switchWeapon(1, true);
      }
      return;
    }
    if (switchT > 0) { switchT = Math.max(0, switchT - dt); return; }
    if (want && fireCd <= 0) {
      fireShot();
      fireTapT = 0;
      fireCd = def.fireRate;
      if (def.ammo) ammo[def.ammo] = Math.max(0, ammo[def.ammo] - need);
    }
    bloom = Math.max(0, bloom - dt * (def.id === "vulcan" ? 2.8 : 2.2));
  }

  /* ---------------------------------------------------------------- projectile impacts & splash */
  function splashDamage(x, y, z, radius, dmg, skip) {
    var list = enemies.slice();
    for (var i = 0; i < list.length; i++) {
      var e = list[i]; if (!e || e.dead || e === skip) continue;
      var dx = e.x - x, dz = e.z - z, d = Math.sqrt(dx * dx + dz * dz);
      if (d < radius + e.radius) {
        var f = clamp(1 - Math.max(0, d - e.radius) / radius, 0.35, 1);
        e.takeDamage(Math.round(dmg * f), dx / (d || 1), dz / (d || 1), false, ctx);
      }
    }
    if (level && level.barrels) {
      for (var bi = 0; bi < level.barrels.length; bi++) {
        var br = level.barrels[bi]; if (!br.alive || br.fuse >= 0) continue;
        if (Math.hypot(br.x - x, br.z - z) < radius && Math.abs(y - 0.7) < radius + 0.6) damageBarrel(br, 999);
      }
    }
    if (!player.dead && radius >= 3) {
      var pd = Math.hypot(player.x - x, player.z - z);
      if (pd < radius * 0.72) takeDamage(Math.round(dmg * 0.32 * (1 - pd / (radius * 0.8))), x, z, "blast");
    }
  }
  function orbImpact(o, enemy, x, y, z) {
    var kind = o.kind;
    if (kind === "p_rocket") {
      if (enemy && !enemy.dead) enemy.takeDamage(o.dmg, o.vx, o.vz, false, ctx);
      splashDamage(x, y, z, 3.4, 90, enemy);
      fx.burst(x, y, z, 0xffe0a0, 26, 9.5, { life: 0.5, gravity: -6, drag: 1.6, bright: 1.8 });
      fx.burst(x, y, z, 0xff7a22, 22, 6.0, { life: 0.85, gravity: -1.6, drag: 1.3, bright: 1.4 });
      fx.burst(x, y, z, 0xff4a1a, 12, 3.2, { life: 1.0, gravity: 0.8, drag: 1.1, embers: true });
      if (y < 1.6) addScorch(x, z, 1.1);
      var pd = Math.hypot(player.x - x, player.z - z); trauma = Math.min(1, trauma + clamp(0.7 - pd / 24, 0.12, 0.7));
      Au.sfx("rocketBoom"); if (enemy) stats.hits++;
    } else if (kind === "p_grenade") {
      if (enemy && !enemy.dead) enemy.takeDamage(o.dmg, o.vx, o.vz, false, ctx);
      var gR = 4.2;
      for (var ge = 0; ge < enemies.length; ge++) {
        var gEn = enemies[ge]; if (!gEn || gEn.dead) continue;
        var gd = Math.hypot(gEn.x - x, gEn.z - z);
        if (gd < gR + gEn.radius) {
          if (gEn !== enemy) gEn.takeDamage(Math.round(110 * clamp(1 - gd / (gR + gEn.radius), 0.3, 1)), gEn.x - x, gEn.z - z, false, ctx);
          gEn.chillT = Math.max(gEn.chillT || 0, o.chill || 3.6);
        }
      }
      fx.burst(x, y, z, 0xe8fbff, 26, 8.6, { life: 0.5, gravity: -4, drag: 1.8, bright: 1.6 });
      fx.burst(x, y, z, 0x6fd8ff, 22, 5.6, { life: 0.8, gravity: -0.6, drag: 1.4 });
      fx.burst(x, y, z, 0xffffff, 10, 11, { life: 0.3, gravity: -2 });
      if (y < 1.6) addScorch(x, z, 1.0);
      var gpd = Math.hypot(player.x - x, player.z - z); trauma = Math.min(1, trauma + clamp(0.6 - gpd / 24, 0.1, 0.6));
      Au.sfx("cryoBoom"); if (enemy) stats.hits++;
    } else if (kind === "p_plasma") {
      if (enemy && !enemy.dead) enemy.takeDamage(o.dmg, o.vx, o.vz, false, ctx);
      splashDamage(x, y, z, 1.3, 10, enemy);
      fx.burst(x, y, z, 0x9fe8ff, 10, 4.2, { life: 0.32, gravity: -3 });
      Au.sfx("plasmaHit"); if (enemy) stats.hits++;
    } else if (kind === "p_sunfire") {
      var list = enemies.slice();
      for (var i = 0; i < list.length; i++) {
        var e = list[i]; if (!e || e.dead) continue;
        var d = Math.hypot(e.x - x, e.z - z);
        if (d < 7.5) {
          var f = clamp(1 - d / 9, 0.45, 1);
          e.takeDamage(Math.round(380 * f), (e.x - x) / (d || 1), (e.z - z) / (d || 1), false, ctx);
          fx.tracer(x, y, z, e.x, 1.2, e.z, 0x9aff6a, 0.26);
        }
      }
      if (level && level.barrels) for (var bi = 0; bi < level.barrels.length; bi++) { var br = level.barrels[bi]; if (br.alive && Math.hypot(br.x - x, br.z - z) < 7.2) damageBarrel(br, 999); }
      fx.burst(x, y, z, 0xd8ffb0, 46, 15, { life: 0.7, gravity: -2, drag: 1.3, bright: 2.0 });
      fx.burst(x, y, z, 0x6aff3a, 36, 8, { life: 1.1, gravity: 0.5, drag: 1.2, embers: true });
      fx.burst(x, y, z, 0xffffff, 14, 20, { life: 0.28, gravity: -1 });
      if (y < 1.8) addScorch(x, z, 1.8);
      trauma = Math.min(1, trauma + 0.85); Au.sfx("bfgBoom"); stats.hits++;
    } else if (!o.player) {
      if (kind === "mortar" || kind === "boss" || kind === "knight") {
        if (!player.dead) {
          var pd2 = Math.hypot(player.x - x, player.z - z);
          if (pd2 < 2.6) takeDamage(o.dmg * 0.5 * (1 - pd2 / 3.4), x, z, "blast");
        }
        /* splash also hits rival monsters, which starts a brawl */
        var foeSplash = enemies.slice();
        for (var fs = 0; fs < foeSplash.length; fs++) {
          var fse = foeSplash[fs]; if (!fse || fse.dead || fse === o.src || fse.stats.boss) continue;
          var fsd = Math.hypot(fse.x - x, fse.z - z);
          if (fsd < 2.6) En.hurtByEnemy(fse, o.dmg * 0.5 * (1 - fsd / 3.4), x, z, o.src, ctx);
        }
        fx.burst(x, y, z, kind === "knight" ? 0xb8ff6a : 0xffa040, 14, 5.5, { life: 0.45, gravity: -4 });
        trauma = Math.min(1, trauma + 0.18); Au.sfx("rocketBoom");
      }
    }
  }

  /* ---------------------------------------------------------------- player movement, camera & main step */
  function playerBlockedAt(x, z) {
    if (En.circleBlocked(level, x, z, player.radius)) return true;
    for (var ei = 0; ei < enemies.length; ei++) {
      var en = enemies[ei];
      if (!en || en.dead || en.state === "spawn") continue;
      var edx = x - en.x, edz = z - en.z, err = en.radius + Math.min(1.25, (en.stats.gap || 1.4) - 0.15);
      if (edx * edx + edz * edz < err * err) return true;
    }
    var bs = level.blockers || [];
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i], dx = x - b.x, dz = z - b.z, rr = player.radius + b.r - 0.03;
      if (dx * dx + dz * dz < rr * rr) return true;
    }
    return false;
  }
  function movePlayer(dx, dz) {
    var nx = player.x + dx; if (!playerBlockedAt(nx, player.z)) player.x = nx;
    var nz = player.z + dz; if (!playerBlockedAt(player.x, nz)) player.z = nz;
  }
  function jump() {
    if (mode !== "playing" || player.dead || !player.grounded) return false;
    player.vy = 6.4; player.grounded = false; Au.sfx("jump"); return true;
  }
  function rotateView(dx, dy, sens) {
    var s = save.sensitivity * sens;
    player.yaw -= dx * s; player.pitch = clamp(player.pitch - dy * s, -1.32, 1.32);
    lookDX += dx; lookDY += dy;
  }
  function updatePlayer(dt) {
    if (keys.ArrowLeft) player.yaw += 2.05 * dt;
    if (keys.ArrowRight) player.yaw -= 2.05 * dt;
    if (keys.ArrowUp) player.pitch += 1.55 * dt;
    if (keys.ArrowDown) player.pitch -= 1.55 * dt;
    player.pitch = clamp(player.pitch, -1.32, 1.32);
    var ix = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x;
    var iz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - stick.y;
    var il = Math.sqrt(ix * ix + iz * iz); if (il > 1) { ix /= il; iz /= il; }
    var sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
    var fx2 = -sy, fz = -cy, rx = cy, rz = -sy;
    var wx = rx * ix + fx2 * iz, wz = rz * ix + fz * iz;
    var SPEED = keys.ShiftLeft || keys.ShiftRight ? 8.2 : 7.2;
    player.vx = damp(player.vx, wx * SPEED, il > 0.05 ? 17 : (player.grounded ? 21 : 1.8), dt);
    player.vz = damp(player.vz, wz * SPEED, il > 0.05 ? 17 : (player.grounded ? 21 : 1.8), dt);
    if (Math.abs(player.vx) < 0.01) player.vx = 0; if (Math.abs(player.vz) < 0.01) player.vz = 0;
    var mx = player.vx * dt, mz = player.vz * dt;
    if (mx !== 0 || mz !== 0) movePlayer(mx, mz);
    if (!player.grounded || player.y > 0) {
      player.vy -= 19.5 * dt; player.y += player.vy * dt;
      if (player.y >= WALL_H - 2.05 && player.vy > 0) { player.y = WALL_H - 2.05; player.vy = 0; }
      if (player.y <= 0) {
        var hard = player.vy < -5.5; player.y = 0; player.vy = 0; player.grounded = true;
        if (hard) { Au.sfx("step"); trauma = Math.min(1, trauma + 0.05); }
      }
    }
    var sp = Math.sqrt(player.vx * player.vx + player.vz * player.vz);
    var moving = sp > 1.0 && player.grounded;
    player.moveAmt = damp(player.moveAmt, moving ? 1 : 0, 11, dt);
    if (moving) {
      player.bobT += dt * (8.6 + sp * 0.22);
      player.stepT += sp * dt;
      if (player.stepT > 2.35) { player.stepT = 0; Au.sfx("step"); }
    } else if (sp < 0.4) { player.stepT = 0; }
  }
  function applyCamera(dt) {
    trauma = Math.max(0, trauma - dt * 1.85);
    var sh = trauma * trauma, t = performance.now() * 0.001;
    kickPitch = damp(kickPitch, 0, 10, dt); kickYaw = damp(kickYaw, 0, 10, dt);
    var shP = sh * (Math.sin(t * 47.3) + Math.sin(t * 31.7 + 1.3)) * 0.026;
    var shY = sh * (Math.sin(t * 39.1 + 0.7) + Math.sin(t * 27.3)) * 0.034;
    var shR = sh * Math.sin(t * 43.7 + 2.1) * 0.036;
    var bobY = player.grounded ? Math.abs(Math.sin(player.bobT)) * 0.047 * player.moveAmt : 0;
    var bobX = player.grounded ? Math.cos(player.bobT * 0.5) * 0.028 * player.moveAmt : 0;
    var sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
    camera.position.set(player.x + cy * bobX + shY * 0.22, player.y + 1.62 + bobY + shP * 0.22 - (player.grounded ? 0 : 0.04), player.z - sy * bobX);
    camera.rotation.set(clamp(player.pitch + kickPitch + shP, -1.45, 1.45), player.yaw + kickYaw + shY, shR, "YXZ");
    var tf = 80 + (player.moveAmt > 0.35 && player.grounded ? 2.6 : 0) + (Wp.LIST[currentWeapon] && Wp.LIST[currentWeapon].id === "vulcan" ? spin * 1.2 : 0);
    var nf = damp(camera.fov, tf, 7, dt);
    if (Math.abs(nf - camera.fov) > 0.01) { camera.fov = nf; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  }
  function stepGame(dt) {
    if (introT > 0) { stepIntro(dt); return; }
    stats.time += dt; lv.time += dt; worldTime += dt;
    updatePlayer(dt);
    /* jump pads: stepping onto a chevron plate launches you up and forward */
    if (jumpCd > 0) jumpCd -= dt;
    if (level.jumpPadAt && jumpCd <= 0 && player.y < 0.2 && !player.dead) {
      var jpad = level.jumpPadAt(player.x, player.z);
      if (jpad) {
        player.vy = jpad.power; player.grounded = false;
        player.vx = -Math.sin(player.yaw) * jpad.push; player.vz = -Math.cos(player.yaw) * jpad.push;
        jpad.kick = 1; jumpCd = 0.3;
        fx.burst(jpad.x, 0.25, jpad.z, 0x9fe8ff, 16, 6.2, { life: 0.45, gravity: -2, drag: 1.4 });
        Au.sfx("jumpPad"); trauma = Math.min(1, trauma + 0.08);
      }
    }
    /* teleporter pads: stepping onto a lit pad sends you to its twin */
    if (teleportCd > 0) teleportCd -= dt;
    if (level.teleporterAt && teleportCd <= 0 && player.y < 0.9) {
      if (teleportLock) { if (!level.onTelePad(player.x, player.z)) teleportLock = false; }
      if (!teleportLock) {
        var tp2 = level.teleporterAt(player.x, player.z);
        if (tp2 && Math.hypot(player.x - tp2.from.x, player.z - tp2.from.z) < 0.78) {
          player.x = tp2.to.x; player.z = tp2.to.z; player.vx = 0; player.vz = 0; player.y = 0; player.vy = 0; player.grounded = true;
          player.yaw += Math.PI; teleportLock = true; teleportCd = 0.45;
          fx.burst(tp2.from.x, 0.9, tp2.from.z, 0x63e6ff, 16, 4.4, { life: 0.5, gravity: -1 });
          fx.burst(tp2.to.x, 0.9, tp2.to.z, 0x63e6ff, 22, 5.0, { life: 0.55, gravity: -1 });
          Au.sfx("portal"); trauma = Math.min(1, trauma + 0.22); addFeed("Teleported across the sector.", "good");
        }
      }
    }
    applyCamera(dt);
    updateFiring(dt);
    Lv.update(level, dt);
    doorAutoCheck();
    // damaging floors
    if (level.isHazardAt(player.x, player.z) && player.y < 0.6) {
      if (hazmatT <= 0 && invulnT <= 0) {
        hazardT -= dt;
        if (hazardT <= 0) { hazardT = 0.42; takeDamage(level.hazardName === "lava" ? 9 : level.hazardName === "frost" ? 7 : 6, player.x, player.z, "hazard"); }
      }
      if (Math.random() < dt * 9) fx.burst(player.x + rnd(-0.3, 0.3), 0.15, player.z + rnd(-0.3, 0.3), level.hazardName === "lava" ? 0xff7a22 : level.hazardName === "frost" ? 0x9fe8ff : 0x8fe65a, 2, 2.2, { life: 0.4, gravity: -1, drag: 1.5 });
    } else if (hazardT > 0.2) hazardT = 0.2;
    /* piston crushers: if the slab is on your head, it hurts */
    if (level.crusherAt) {
      var crz = level.crusherAt(player.x, player.z);
      if (crz && player.y + 1.78 > crz.bottom && invulnT <= 0) {
        crushT -= dt;
        if (crushT <= 0) { crushT = 0.5; trauma = Math.min(1, trauma + 0.42); takeDamage(crz.movingDown ? 14 : 8, player.x + 0.3, player.z, "crusher"); if (mode !== "playing") return; }
      } else if (crushT > 0.2) crushT = 0.2;
    }
    for (var i = enemies.length - 1; i >= 0; i--) {
      var e = enemies[i]; if (!e) continue;
      e.update(dt, ctx);
    }
    if (mode !== "playing") return;
    updatePickups(dt);
    /* Night Terror: dead monsters get back up away from the player */
    if (currentDiff().respawn && !lv.bossRef && !lv.bossDead && deadSpawns.length) {
      respawnT -= dt;
      if (respawnT <= 0) {
        respawnT = rnd(16, 26); var raised = 0;
        for (var ri = 0; ri < deadSpawns.length && raised < 2; ri++) {
          var ds = deadSpawns[ri];
          if (Math.hypot(ds.x - player.x, ds.z - player.z) < 11) continue;
          if (level.isSolid(ds.x, ds.z) || En.circleBlocked(level, ds.x, ds.z, 0.6)) continue;
          deadSpawns.splice(ri, 1); ri--;
          var re = spawnEnemy(ds.type, ds.x, ds.z); re.dormant = false; raised++;
        }
        if (raised) { Au.sfx("portal"); addFeed("Night Terror — the dead rise again!", "warn"); }
      }
    } else if (!currentDiff().respawn) respawnT = 26;
    updateExitPrompt();
    if (level && level.barrels) {
      for (var bi = 0; bi < level.barrels.length; bi++) {
        var bb = level.barrels[bi];
        if (!bb.alive) continue;
        if (bb.fuse >= 0) { bb.fuse -= dt; if (bb.fuse <= 0) explodeBarrel(bb); }
        else if (bb.group) {
          bb.group.rotation.z = Math.sin(worldTime * 2.6 + bb.phase) * 0.022;
          bb.group.position.y = Math.abs(Math.sin(worldTime * 1.9 + bb.phase)) * 0.012;
        }
      }
    }
    invulnT = Math.max(0, invulnT - dt); berserkT = Math.max(0, berserkT - dt); hazmatT = Math.max(0, hazmatT - dt); hurtCd = Math.max(0, hurtCd - dt);
    if (regenT > 0 && !player.dead) {
      regenT = Math.max(0, regenT - dt); regenTick += dt;
      if (regenTick >= 0.25) { regenTick = 0; if (player.hp < 100) { player.hp = Math.min(100, player.hp + 1); refreshHud(); drawVisor(); } }
    }
    if (bossCardT > 0) { bossCardT -= dt; if (bossCardT <= 0) hideBossCard(); }
    hitmarkKillT = Math.max(0, hitmarkKillT - dt);
    updateDmgArrows(dt);
    fx.update(dt, ctx);
    if (mode !== "playing") return;
    emberAcc += dt;
    while (emberAcc > 0.075) { emberAcc -= 0.075; fx.ambientEmber(player.x, player.z, 11.5, 4.2); }
    if (mapOpen) drawAutomap();
    if (stats.comboT > 0) { stats.comboT -= dt; if (stats.comboT <= 0) { stats.combo = 0; stats.comboT = 0; } }
    hurtFlash = Math.max(0, hurtFlash - dt * 2.4);
    D.hurt.style.opacity = Math.min(0.85, hurtFlash).toFixed(2);
    var lowOp = (player.hp <= 32) ? (0.42 + 0.25 * Math.min(1, (32 - player.hp) / 20)) * (0.86 + 0.14 * Math.sin(worldTime * 4.6)) : 0;
    if (berserkT > 0) lowOp = Math.max(lowOp, 0.22 + 0.08 * Math.sin(worldTime * 7));
    if (D.lowHp.__o !== lowOp.toFixed(2)) { D.lowHp.__o = lowOp.toFixed(2); D.lowHp.style.opacity = D.lowHp.__o; }
    hitmarkT = Math.max(0, hitmarkT - dt);
    muzzleFlashT = Math.max(0, muzzleFlashT - dt);
    lockHintT += dt;
    var showHint = !IS_TOUCH && !locked && !hasLooked && lockHintT > 0.35 && lockHintT < 6.5;
    if (showHint !== D.lockHint.__s) { D.lockHint.__s = showHint; D.lockHint.classList.toggle("hidden", !showHint); }
    Wp.update(dt, { lookDX: lookDX, lookDY: lookDY, moving: player.moveAmt > 0.3 && player.grounded, bobRate: 7.6 + Math.sqrt(player.vx * player.vx + player.vz * player.vz) * 0.25, spin: spin });
    lookDX = 0; lookDY = 0;
    if (muzzleFlashT > 0) {
      var k = muzzleFlashT / 0.07; muzzleLight.intensity = 2.8 * k;
      setBasis();
      muzzleLight.position.set(camera.position.x + _fwd.x * 0.9 + _right.x * 0.16, camera.position.y + _fwd.y * 0.9 - 0.12, camera.position.z + _fwd.z * 0.9 + _right.z * 0.16);
    } else muzzleLight.intensity = 0;
    refreshHud();
    visorT += dt; if (visorT > 0.085) { visorT = 0; drawVisor(); }
    renderer.info.reset();
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(Wp.scene, Wp.camera);
  }

  /* ---------------------------------------------------------------- results & campaign flow */
  function rankFor(kp, sp, time, idx) {
    if (kp >= 0.8 && sp >= 0.5 && time <= 260 + idx * 14) return "S";
    if (kp >= 0.55 && time <= 430 + idx * 18) return "A";
    if (kp >= 0.3) return "B";
    return "C";
  }
  function rankName(rank) { return rank === "S" ? "FOUNDRY BREAKER" : rank === "A" ? "CLEAN WORK" : rank === "B" ? "SCRAPED THROUGH" : "BARELY OUT"; }
  function levelSub(def) {
    if (def.boss === "overmind" || def.index === undefined && def.level === 4 && def.episode === 2) return "The Overmind bursts. The burning gate folds shut behind you.";
    if (def.boss === "warlord") return "The Warlord topples off the iron bridge. The way into the burning country is open.";
    if (def.boss === "boss") return "The Forgeheart cools to scrap. A lift rattles down into the ashen colony.";
    if (def.boss && def.boss.type === "architect") return "The Architect shatters. The glass winter goes dark and the engine sleeps.";
    if (def.boss && def.boss.type === "glazier") return "The Glazier breaks into glass. The way to the heart of the engine is open.";
    if (def.episode === 3) return "Another frozen hall goes dark. The engine is close.";
    if (def.episode === 0) return "The sector falls quiet. Behind you, the bulkhead gate cools to a dull red.";
    if (def.episode === 1) return "The colony pumps stutter and stop. Ahead, the heat is getting worse.";
    return "Another hall of the citadel goes dark. The gate is close.";
  }
  function showIntermission(rank, acc, kp, ip, sp, isBest) {
    var par = lv.def.par || 0, beatPar = par > 0 && stats.time <= par;
    setText(D.intTag, (lv.def.secret ? "SECRET SECTOR CLEARED · " : "SECTOR CLEARED · ") + lv.def.number);
    setText(D.intTitle, lv.def.name + " cleared");
    setText(D.intSub, lv.def.secret ? "The hidden vault falls silent. A service lift carries you back to the main line." : levelSub(lv.def));
    setText(D.intRank, rank); setText(D.intRating, rankName(rank) + (beatPar ? " · UNDER PAR" : ""));
    setText(D.intKills, stats.kills + " / " + stats.spawnedTotal + "  (" + pctTxt(stats.kills, stats.spawnedTotal) + ")");
    setText(D.intItems, stats.items + " / " + stats.itemsTotal + "  (" + pctTxt(stats.items, stats.itemsTotal) + ")");
    setText(D.intSecrets, stats.secrets + " / " + stats.secretsTotal + "  (" + pctTxt(stats.secrets, stats.secretsTotal) + ")");
    setText(D.intTime, fmtTime(stats.time) + (par > 0 ? "  / par " + fmtTime(par) + (beatPar ? " ✓" : "") : ""));
    if (D.intTime) { D.intTime.classList.toggle("parBeat", beatPar); D.intTime.classList.toggle("parOver", par > 0 && !beatPar); }
    setText(D.intAcc, Math.round(acc * 100) + "%"); setText(D.intScore, fmtNum(stats.score));
    setW(D.intBarKills, kp * 100); setW(D.intBarItems, ip * 100); setW(D.intBarSecrets, sp * 100);
    var b = save.best[levelIndex] || { score: Math.round(stats.score), rank: rank };
    setText(D.intBest, (isBest ? "New sector record! " : "Sector best: ") + fmtNum(b.score) + " pts · rank " + (b.rank || rank));
    var nx = L.nextAfter ? L.nextAfter(levelIndex) : (levelIndex + 1 < Lv.defs.length ? levelIndex + 1 : null);
    if (nx == null) setText(D.nextBtn, "Finish Campaign ▶");
    else if (lv.def.secret) setText(D.nextBtn, "Return: " + Lv.defs[nx].number + " " + Lv.defs[nx].name + " ▶");
    else if (nx % L.LEVELS_PER_EP === 0 && nx < (L.REGULAR_COUNT || 15)) setText(D.nextBtn, "Next: Episode " + roman(nx / L.LEVELS_PER_EP) + " · " + L.EPISODES[nx / L.LEVELS_PER_EP].title + " ▶");
    else setText(D.nextBtn, "Next: " + Lv.defs[nx].number + " " + Lv.defs[nx].name + " ▶");
    setMode("intermission");
    Au.sfx("levelClear");
  }
  function showVictory() {
    var t = runTotals, totalAcc = t.shots > 0 ? t.hits / t.shots : 0;
    var vrank = totalAcc > 0.45 ? "S" : totalAcc > 0.3 ? "A" : "B";
    setText(D.vicRank, vrank); setText(D.vicRating, vrank === "S" ? "GATE BREAKER" : vrank === "A" ? "CLEAN WORK" : "SCRAPED THROUGH");
    setText(D.vicScore, fmtNum(t.score)); setText(D.vicKills, String(t.kills));
    setText(D.vicTime, fmtTime(t.time)); setText(D.vicAcc, Math.round(totalAcc * 100) + "%");
    setText(D.vicBest, "Career score " + fmtNum(careerBestScore()) + " · difficulty " + currentDiff().name + " · scroll the ending text for the credits · thanks for playing Ironwake.");
    D.vicText.innerHTML = "";
    (L.ENDING_TEXT || []).forEach(function (para) { var p = document.createElement("p"); p.textContent = para; D.vicText.appendChild(p); });
    if (L.CREDITS && L.CREDITS.length) {
      var cr = document.createElement("div"); cr.className = "credits";
      var ch = document.createElement("b"); ch.textContent = "CREDITS"; cr.appendChild(ch);
      L.CREDITS.forEach(function (line) { var cp = document.createElement("p"); cp.textContent = line; cr.appendChild(cp); });
      D.vicText.appendChild(cr);
    }
    setMode("victory");
    Au.sfx("victory");
  }
  function completeLevel() {
    if (mode !== "playing" || !lv || !lv.exitOpen) return false;
    var acc = stats.shots > 0 ? stats.hits / stats.shots : 0;
    var kp = stats.spawnedTotal > 0 ? stats.kills / stats.spawnedTotal : 1;
    var ip = stats.itemsTotal > 0 ? stats.items / stats.itemsTotal : 1;
    var sp = stats.secretsTotal > 0 ? stats.secrets / stats.secretsTotal : 1;
    var rank = rankFor(kp, stats.secretsTotal > 0 ? sp : 1, stats.time, levelIndex);
    runTotals.kills += stats.kills; runTotals.items += stats.items; runTotals.secrets += stats.secrets;
    runTotals.shots += stats.shots; runTotals.hits += stats.hits; runTotals.score += stats.score; runTotals.time += stats.time;
    var prev = save.best[levelIndex];
    var isBest = !prev || stats.score > prev.score;
    if (isBest) save.best[levelIndex] = { score: Math.round(stats.score), time: Math.round(stats.time * 10) / 10, kills: stats.kills, items: stats.items, secrets: stats.secrets, acc: Math.round(acc * 1000) / 1000, rank: rank };
    var regN = L.REGULAR_COUNT || 15, isSecret = levelIndex >= (L.SECRET_START || 15);
    var nx = L.nextAfter ? L.nextAfter(levelIndex) : (levelIndex < Lv.defs.length - 1 ? levelIndex + 1 : null);
    if (isSecret) {
      var epS = levelIndex - (L.SECRET_START || 15);
      if (!save.secretFound) save.secretFound = {};
      save.secretFound[epS] = true;
      if (nx != null) { save.unlocked = Math.max(save.unlocked, Math.min(regN - 1, nx)); save.currentLevel = nx; }
      save.campaignDone = false;
    } else if (levelIndex < regN - 1) {
      save.unlocked = Math.max(save.unlocked, levelIndex + 1); save.currentLevel = Math.max(save.currentLevel, levelIndex + 1); save.campaignDone = false;
    } else { save.unlocked = regN - 1; save.currentLevel = regN - 1; save.campaignDone = true; }
    persist();
    mouseDown = false; touchFire = false; dragging = false;
    if (nx != null) showIntermission(rank, acc, kp, ip, sp, isBest); else showVictory();
    return true;
  }

  /* ---------------------------------------------------------------- UI bindings */
  function bindUi() {
    D.startBtn.addEventListener("click", function () { startNewRun(); });
    D.continueBtn.addEventListener("click", function () { continueGame(); });
    D.levelsBtn.addEventListener("click", function () { openLevels(); });
    D.howBtn.addEventListener("click", function () { openHow("title"); });
    D.howClose.addEventListener("click", closeHow); D.howDone.addEventListener("click", closeHow);
    D.diffBtns.forEach(function (b) { b.addEventListener("click", function () { setDifficulty(Number(b.getAttribute("data-diff"))); }); });
    D.storyBegin.addEventListener("click", function () {
      try { Au.unlock(); } catch (e) {}
      if (mode !== "story") return;
      if (storyAction === "levels") openLevels(); else startLevel(storyEpisode * L.LEVELS_PER_EP);
    });
    D.storyQuit.addEventListener("click", quitToTitle);
    D.levelsBack.addEventListener("click", function () { if (mode === "levels") { setMode("title"); refreshTitleUI(); } });
    D.levelsClose.addEventListener("click", function () { if (mode === "levels") { setMode("title"); refreshTitleUI(); } });
    D.pauseBtn.addEventListener("click", pauseGame);
    D.resumeBtn.addEventListener("click", resumeGame);
    D.pauseHowBtn.addEventListener("click", function () { openHow("paused"); });
    D.restartBtn.addEventListener("click", function () { startLevel(levelIndex); });
    D.pauseQuitBtn.addEventListener("click", quitToTitle);
    D.nextBtn.addEventListener("click", function () {
      if (mode !== "intermission") return;
      var nx2 = L.nextAfter ? L.nextAfter(levelIndex) : (levelIndex + 1 < Lv.defs.length ? levelIndex + 1 : null);
      if (nx2 == null) { showVictory(); return; }
      nextLevel();
    });
    D.intQuitBtn.addEventListener("click", quitToTitle);
    D.retryBtn.addEventListener("click", function () { startLevel(levelIndex); });
    D.deadQuitBtn.addEventListener("click", quitToTitle);
    D.againBtn.addEventListener("click", startNewRun);
    D.victoryQuitBtn.addEventListener("click", quitToTitle);
    D.sensRange.addEventListener("input", function () {
      save.sensitivity = clamp(parseFloat(D.sensRange.value) || 1, 0.4, 2.4);
      D.sensVal.textContent = Number(save.sensitivity).toFixed(2); persist();
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-mute]"), function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); Au.toggleMute(); Au.syncButtons(); });
    });
    // Release focus after any button click so Space and Enter belong to the game.
    document.addEventListener("click", function () {
      setTimeout(function () { var a = document.activeElement; if (a && a.tagName === "BUTTON" && a.blur) a.blur(); }, 0);
    }, true);
    document.addEventListener("contextmenu", function (e) { if (e.target === D.canvas) e.preventDefault(); });
    window.addEventListener("pointerdown", function () { try { Au.unlock(); } catch (e) {} }, true);
    window.addEventListener("keydown", function () { try { Au.unlock(); } catch (e) {} }, true);
  }

  /* ---------------------------------------------------------------- keyboard, mouse, pointer lock */
  var GAME_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyJ", "KeyE", "KeyP", "KeyQ", "KeyF", "Tab", "KeyM", "ShiftLeft", "ShiftRight", "Digit0", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Minus", "Equal"];
  /* 1-9 pick the first nine weapons, 0 picks the tenth, then - = F for the rest. */
  function weaponKeyIndex(code) {
    if (code.indexOf("Digit") === 0) { var n = Number(code.slice(5)); if (n >= 1 && n <= 9) return n - 1; if (n === 0) return 9; }
    if (code === "Minus") return 10; if (code === "Equal") return 11; if (code === "KeyF") return 12;
    return -1;
  }
  function onKeyDown(e) {
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.code === "Escape") {
      if (mode === "how") { e.preventDefault(); closeHow(); return; }
      if (mode === "levels") { e.preventDefault(); setMode("title"); refreshTitleUI(); return; }
      if (mode === "story") { e.preventDefault(); quitToTitle(); return; }
      if (mode === "paused") { e.preventDefault(); if (performance.now() - lastAutoPause < 320) return; resumeGame(); return; }
      if (mode === "playing") { if (performance.now() - lastAutoPause < 320) return; e.preventDefault(); pauseGame(); return; }
      return;
    }
    if (mode === "paused" && e.code === "KeyP") { e.preventDefault(); resumeGame(); return; }
    if (mode === "playing") {
      if (introT > 0) {
        if (GAME_KEYS.indexOf(e.code) > -1 || e.code === "Enter") { e.preventDefault(); if (!e.repeat) endIntro(); }
        return;
      }
      if (e.code === "Tab") { e.preventDefault(); if (!e.repeat) { toggleMap(true); mapTemp = true; } return; }
      if (e.code === "KeyM") { e.preventDefault(); if (!e.repeat) toggleMap(); return; }
      if (GAME_KEYS.indexOf(e.code) > -1) e.preventDefault();
      if (e.repeat) return;
      keys[e.code] = true;
      if (e.code === "KeyJ") fireTapT = 0.14;
      var wIdx = weaponKeyIndex(e.code);
      if (wIdx >= 0) {
        if (!switchWeapon(wIdx, false)) { var wd = Wp.LIST[wIdx]; if (wd && !owned[wIdx]) addFeed("You do not have the " + wd.name + " yet.", "warn"); }
      } else if (e.code === "KeyQ") {
        var lw = Wp.LIST[lastWeapon];
        if (lastWeapon !== currentWeapon && owned[lastWeapon] && (!lw.ammo || ammo[lw.ammo] >= (lw.use || 1))) switchWeapon(lastWeapon, false); else cycleWeapon(1);
      } else if (e.code === "KeyE") interact();
      else if (e.code === "KeyP") pauseGame();
      else if (e.code === "Space") jump();
      return;
    }
    if (e.target && (e.target.tagName === "BUTTON" || e.target.tagName === "A")) return;
    if (mode === "title" && e.code === "Enter") { e.preventDefault(); startNewRun(); }
    else if (mode === "story" && e.code === "Enter") { e.preventDefault(); D.storyBegin.click(); }
    else if (mode === "intermission" && e.code === "Enter") { e.preventDefault(); nextLevel(); }
    else if (mode === "dead" && e.code === "Enter") { e.preventDefault(); startLevel(levelIndex); }
  }
  function onKeyUp(e) {
    keys[e.code] = false;
    if (e.code === "Tab" && mapTemp) { mapTemp = false; if (mapOpen) toggleMap(false); }
  }
  function bindInput() {
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", function () { keys = {}; mouseDown = false; touchFire = false; dragging = false; });
    D.canvas.addEventListener("mousedown", function (e) {
      if (mode !== "playing" || IS_TOUCH || e.button !== 0) return;
      if (introT > 0) { endIntro(); e.preventDefault(); return; }
      mouseDown = true; fireTapT = 0.14; dragging = true; lastMX = e.clientX; lastMY = e.clientY;
      try { Au.unlock(); } catch (err) {}
      if (!locked && D.canvas.requestPointerLock) {
        try { var p = D.canvas.requestPointerLock(); if (p && p.catch) p.catch(function () {}); } catch (err) {}
      }
      e.preventDefault();
    });
    window.addEventListener("mouseup", function (e) { if (e.button === 0) { mouseDown = false; dragging = false; } });
    window.addEventListener("mousemove", function (e) {
      if (mode !== "playing" || IS_TOUCH) return;
      var dx = typeof e.movementX === "number" ? e.movementX : 0;
      var dy = typeof e.movementY === "number" ? e.movementY : 0;
      if (dx === 0 && dy === 0 && dragging) { dx = e.clientX - lastMX; dy = e.clientY - lastMY; }
      lastMX = e.clientX; lastMY = e.clientY;
      if (locked) {
        if (dx || dy) rotateView(dx, dy, 0.0022);
      } else if (dragging) {
        if (dx || dy) { rotateView(dx, dy, 0.0032); if (Math.abs(dx) + Math.abs(dy) > 0.5) { hasLooked = true; D.lockHint.classList.add("hidden"); } }
      }
    });
    document.addEventListener("pointerlockchange", function () {
      var was = locked; locked = document.pointerLockElement === D.canvas;
      if (locked) { hasLooked = true; D.lockHint.classList.add("hidden"); }
      else if (was && mode === "playing" && !ignoreUnlock) {
        dragging = false; mouseDown = false; lastAutoPause = performance.now(); pauseGame();
      }
    });
    window.addEventListener("wheel", function (e) {
      if (mode !== "playing" || IS_TOUCH) return;
      e.preventDefault(); if (Math.abs(e.deltaY) > 1) cycleWeapon(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && mode === "playing" && !godMode) pauseGame();
    });
  }

  /* ---------------------------------------------------------------- touch controls */
  function updateStick(cx, cy) {
    var dx = cx - stick.cx, dy = cy - stick.cy, max = 42, len = Math.sqrt(dx * dx + dy * dy);
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    stick.x = dx / max; stick.y = dy / max;
    if (D.tKnob) D.tKnob.style.transform = "translate(calc(-50% + " + dx.toFixed(1) + "px), calc(-50% + " + dy.toFixed(1) + "px))";
  }
  function bindTouch() {
    D.tStick.addEventListener("pointerdown", function (e) {
      if (mode !== "playing") return; e.preventDefault();
      if (introT > 0) { endIntro(); return; }
      var r = D.tStick.getBoundingClientRect(); stick.cx = r.left + r.width / 2; stick.cy = r.top + r.height / 2; stick.id = e.pointerId;
      updateStick(e.clientX, e.clientY); try { D.tStick.setPointerCapture(e.pointerId); } catch (err) {}
    });
    D.tStick.addEventListener("pointermove", function (e) { if (stick.id !== e.pointerId) return; e.preventDefault(); updateStick(e.clientX, e.clientY); });
    function endStick(e) { if (stick.id !== e.pointerId) return; stick.id = null; stick.x = 0; stick.y = 0; if (D.tKnob) D.tKnob.style.transform = "translate(-50%,-50%)"; }
    D.tStick.addEventListener("pointerup", endStick); D.tStick.addEventListener("pointercancel", endStick);
    D.tFire.addEventListener("pointerdown", function (e) { if (mode !== "playing") return; e.preventDefault(); if (introT > 0) { endIntro(); return; } touchFire = true; fireTapT = 0.14; try { Au.unlock(); } catch (err) {} });
    function endFire() { touchFire = false; }
    D.tFire.addEventListener("pointerup", endFire); D.tFire.addEventListener("pointercancel", endFire); D.tFire.addEventListener("pointerleave", endFire);
    D.tJump.addEventListener("pointerdown", function (e) { e.preventDefault(); jump(); });
    D.tSwap.addEventListener("pointerdown", function (e) { e.preventDefault(); cycleWeapon(1); });
    D.tUse.addEventListener("pointerdown", function (e) { e.preventDefault(); interact(); });
    if (D.tMap) D.tMap.addEventListener("pointerdown", function (e) { e.preventDefault(); toggleMap(); });
    D.canvas.addEventListener("pointerdown", function (e) {
      if (!IS_TOUCH || mode !== "playing" || lookPtr !== null) return;
      lookPtr = e.pointerId; lookX = e.clientX; lookY = e.clientY; e.preventDefault();
    });
    window.addEventListener("pointermove", function (e) {
      if (lookPtr === null || e.pointerId !== lookPtr) return;
      var dx = e.clientX - lookX, dy = e.clientY - lookY; lookX = e.clientX; lookY = e.clientY;
      if (mode === "playing" && (dx || dy)) { rotateView(dx, dy, 0.0042); hasLooked = true; }
    });
    function endLook(e) { if (e.pointerId === lookPtr) lookPtr = null; }
    window.addEventListener("pointerup", endLook); window.addEventListener("pointercancel", endLook);
  }

  /* ---------------------------------------------------------------- debug & test API */
  var api = {
    get ready() { return ready; },
    get mode() { return mode; },
    getState: function () {
      return {
        mode: mode, level: levelIndex, levelName: lv ? lv.def.name : (level ? level.def.name : ""), levelNumber: lv ? lv.def.number : "",
        episode: lv ? lv.def.episode : 0, difficulty: save.difficulty, difficultyName: currentDiff().name,
        hp: player.hp, armor: player.armor, armorTier: player.armorTier,
        ammo: { bullets: ammo.bullets, shells: ammo.shells, rockets: ammo.rockets, cells: ammo.cells, fuel: ammo.fuel },
        weapons: owned.map(function (o, i) { return o ? Wp.LIST[i].id : null; }).filter(Boolean),
        weapon: currentWeapon, weaponName: Wp.LIST[currentWeapon] ? Wp.LIST[currentWeapon].name : "", weaponId: Wp.LIST[currentWeapon] ? Wp.LIST[currentWeapon].id : "",
        pos: { x: player.x, y: player.y, z: player.z }, yaw: player.yaw, pitch: player.pitch, grounded: player.grounded,
        cards: { blue: !!cards.blue, yellow: !!cards.yellow, red: !!cards.red },
        doors: level ? level.doors.map(function (d) { return { c: d.c, r: d.r, key: d.key, secret: !!d.secret, open: !!d.open, x: d.x, z: d.z }; }) : [],
        enemies: enemies.map(function (e) { return { type: e.type, hp: e.hp, maxHp: e.maxHp, x: e.x, z: e.z, state: e.state, dead: e.dead, dormant: !!e.dormant, enraged: !!e.enraged, exposed: !!e.exposedCore, boss: !!e.stats.boss, chilled: (e.chillT || 0) > 0 }; }),
        kills: stats.kills, spawnedTotal: stats.spawnedTotal, items: stats.items, itemsTotal: stats.itemsTotal, secrets: stats.secrets, secretsTotal: stats.secretsTotal,
        shots: stats.shots, hits: stats.hits, accuracy: stats.shots > 0 ? stats.hits / stats.shots : 0, score: stats.score, time: stats.time, pickups: pickups.length,
        boss: (lv && lv.bossRef) ? { name: lv.bossRef.stats.name, type: lv.bossRef.type, hp: lv.bossRef.hp, maxHp: lv.bossRef.maxHp, exposed: !!lv.bossRef.exposedCore, enraged: !!lv.bossRef.enraged, state: lv.bossRef.state } : null,
        bossDead: lv ? !!lv.bossDead : false, exitOpen: lv ? !!lv.exitOpen : false,
        orbs: fx.activeOrbs(), shocks: fx.activeShocks(), godMode: godMode, intro: introT > 0, bossCard: bossCardT > 0,
        barrels: level && level.barrels ? level.barrels.filter(function (b) { return b.alive; }).length : 0,
        mapOpen: mapOpen, powerups: { invuln: invulnT, berserk: berserkT, hazmat: hazmatT, regen: regenT }, radar: radar,
        backpack: backpack, areaMap: areaMap, ammoMax: { bullets: ammoCap("bullets"), shells: ammoCap("shells"), rockets: ammoCap("rockets"), cells: ammoCap("cells"), fuel: ammoCap("fuel") },
        par: lv ? lv.def.par : 0, secret: lv ? !!lv.def.secret : false, secretExit: (lv && lv.secretExit) ? { x: lv.secretExit.x, z: lv.secretExit.z } : null,
        deadWaiting: deadSpawns.length, infights: infightsSeen, fightCount: enemies.filter(function (e2) { return !e2.dead && e2.fightT > 0; }).length,
        teleporters: level && level.teleporters ? level.teleporters.map(function (t2) { return { ax: t2.a.x, az: t2.a.z, bx: t2.b.x, bz: t2.b.z }; }) : [],
        crushers: level && level.crushers ? level.crushers.map(function (c2) { return { bottom: c2.bottom, minX: c2.minX, maxX: c2.maxX, minZ: c2.minZ, maxZ: c2.maxZ, cx: (c2.minX + c2.maxX) / 2, cz: (c2.minZ + c2.maxZ) / 2 }; }) : [],
        secretFound: save.secretFound ? Object.keys(save.secretFound).filter(function (k2) { return save.secretFound[k2]; }) : [],
        unlocked: save.unlocked, currentLevel: save.currentLevel, campaignDone: save.campaignDone, sensitivity: save.sensitivity, canContinue: hasContinue()
      };
    },
    startRun: function () { startNewRun(); return mode; },
    beginStory: function () { if (mode !== "story") return false; if (storyAction === "levels") { openLevels(); return true; } startLevel(storyEpisode * L.LEVELS_PER_EP); endIntro(); return true; },
    storyInfo: function () { return { visible: mode === "story", episode: storyEpisode, action: storyAction, title: L.EPISODES[storyEpisode].title }; },
    continueGame: function () { var r = continueGame(); endIntro(); return r; },
    startLevel: function (n) { var r = startLevel(n); endIntro(); return r; },
    selectLevel: function (n) { return selectLevel(n); },
    retryLevel: function () { var r = startLevel(levelIndex); endIntro(); return r; },
    skipIntro: function () { endIntro(); return introT <= 0; },
    introActive: function () { return introT > 0; },
    barrelList: function () { return level && level.barrels ? level.barrels.map(function (b) { return { x: b.x, z: b.z, alive: b.alive, fuse: b.fuse, hp: b.hp }; }) : []; },
    hitBarrel: function (i, dmg) { if (!level || !level.barrels) return false; var b = level.barrels[i == null ? 0 : i]; if (!b || !b.alive) return false; damageBarrel(b, dmg == null ? 999 : dmg); return true; },
    pause: function () { pauseGame(); return mode; },
    resume: function () { resumeGame(); return mode; },
    quitToTitle: function () { quitToTitle(); return mode; },
    nextLevel: function () { return nextLevel(); },
    godMode: function (on) { godMode = on !== false; return godMode; },
    heal: function (n) { player.hp = clamp(player.hp + (Number(n) || 0), 0, 200); refreshHud(); return player.hp; },
    hurt: function (n) { hurtCd = 0; takeDamage(Number(n) || 10, player.x + 1, player.z, "test"); return player.hp; },
    giveAmmo: function (bullets, shells, rockets, cells, fuel) {
      ammo.bullets = clamp(ammo.bullets + (Number(bullets) || 0), 0, ammoCap("bullets"));
      ammo.shells = clamp(ammo.shells + (Number(shells) || 0), 0, ammoCap("shells"));
      ammo.rockets = clamp(ammo.rockets + (Number(rockets) || 0), 0, ammoCap("rockets"));
      ammo.cells = clamp(ammo.cells + (Number(cells) || 0), 0, ammoCap("cells"));
      ammo.fuel = clamp(ammo.fuel + (Number(fuel) || 0), 0, ammoCap("fuel"));
      refreshHud(); return { bullets: ammo.bullets, shells: ammo.shells, rockets: ammo.rockets, cells: ammo.cells, fuel: ammo.fuel };
    },
    giveWeapon: function (idOrIndex) {
      var idx = typeof idOrIndex === "number" ? idOrIndex : weaponIndexById(String(idOrIndex));
      if (idx < 0 || idx >= Wp.LIST.length) return false;
      owned[idx] = true; refreshHud(); return Wp.LIST[idx].id;
    },
    setWeapon: function (i) { return switchWeapon(Number(i), true); },
    cycleWeapon: function (dir) { return cycleWeapon(dir); },
    damageAll: function (n) { var list = enemies.slice(), c = 0; for (var i = 0; i < list.length; i++) if (!list[i].dead) { list[i].takeDamage(Number(n) || 10, 0, 1, false, ctx); c++; } refreshHud(); return c; },
    killAll: function () { var list = enemies.slice(), c = 0; for (var i = 0; i < list.length; i++) if (!list[i].dead) { var e = list[i]; e.exposedCore = true; e.takeDamage(999999, 0, 1, true, ctx); c++; } refreshHud(); return c; },
    killBoss: function () { if (!lv || !lv.bossRef) return false; var e = lv.bossRef; e.exposedCore = true; e.takeDamage(999999, 0, 1, true, ctx); refreshHud(); return true; },
    teleport: function (x, z, yaw) {
      if (!level) return false; player.x = Number(x); player.z = Number(z); player.y = 0; player.vy = 0; player.vx = 0; player.vz = 0; player.grounded = true;
      if (typeof yaw === "number") player.yaw = yaw; return true;
    },
    teleportCell: function (c, r, yaw) { if (!level) return false; var p = level.cellCenter(c, r); api.teleport(p.x, p.z, yaw); return { x: p.x, z: p.z }; },
    floorSpot: function (tx, tz, minD, maxD, needLos) {
      if (!level) return null;
      minD = minD == null ? 3 : minD; maxD = maxD == null ? 6 : maxD;
      var w = level.worldToCell(tx, tz), span = Math.ceil(maxD / CELL) + 1, best = null, bestD = 1e9;
      for (var rr = -span; rr <= span; rr++) for (var cc = -span; cc <= span; cc++) {
        var c2 = w.c + cc, r2 = w.r + rr;
        if (!level.isRawFloorCell(c2, r2)) continue;
        var ce = level.cellCenter(c2, r2), d = Math.hypot(ce.x - tx, ce.z - tz);
        if (d < minD || d > maxD) continue;
        if (level.doorAtCell(c2, r2) || En.circleBlocked(level, ce.x, ce.z, player.radius + 0.05)) continue;
        if (level.jumpPadAt && level.jumpPadAt(ce.x, ce.z)) continue;
        if (needLos !== false && !En.hasLOS(level, ce.x, 1.3, ce.z, tx, 1.15, tz)) continue;
        if (d < bestD) { bestD = d; best = { x: ce.x, z: ce.z, dist: d, c: c2, r: r2 }; }
      }
      return best;
    },
    solidAt: function (x, z) { return level ? level.isSolid(x, z) : true; },
    doorApproach: function (c, r) {
      if (!level) return null;
      var best = null, bestD = 1e9, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var i = 0; i < 4; i++) {
        var nc = c + dirs[i][0], nr = r + dirs[i][1];
        if (!level.isRawFloorCell(nc, nr) || level.doorAtCell(nc, nr)) continue;
        var ce = level.cellCenter(nc, nr), d = Math.hypot(ce.x - player.x, ce.z - player.z);
        if (En.circleBlocked(level, ce.x, ce.z, player.radius + 0.05)) continue;
        if (level.jumpPadAt && level.jumpPadAt(ce.x, ce.z)) continue;
        if (d < bestD) { bestD = d; best = { x: ce.x, z: ce.z, c: nc, r: nr }; }
      }
      return best;
    },
    aimAt: function (x, z, y) {
      var ty = y == null ? 1.15 : Number(y); var dx = Number(x) - player.x, dz = Number(z) - player.z, dy = ty - (player.y + 1.62);
      player.yaw = Math.atan2(-dx, -dz); player.pitch = clamp(Math.atan2(dy, Math.sqrt(dx * dx + dz * dz) || 0.001), -1.32, 1.32);
      return { yaw: player.yaw, pitch: player.pitch };
    },
    openExit: function (force) {
      if (!lv) return false;
      if (!force && lv.def.bossReq && lv.bossRef && !lv.bossRef.dead) return false;
      lv.bossActive = false; lv.exitOpen = true; level.setExitOpen(true); updateHudStatic(); refreshHud(); syncMusic(); return true;
    },
    finishLevel: function () { if (mode !== "playing" || !lv) return false; if (!lv.exitOpen && !api.openExit(true)) return false; return completeLevel(); },
    levelInfo: function () {
      if (!level) return null;
      var d = level.def;
      return {
        name: d.name, number: d.number, episode: d.episode, cols: d.cols, rows: d.rows, theme: d.theme,
        start: { x: level.startPos.x, z: level.startPos.z, yaw: level.startYaw }, exit: { x: level.exitPos.x, z: level.exitPos.z, c: d.exit.c, r: d.exit.r },
        doors: level.doors.map(function (dr) { return { c: dr.c, r: dr.r, x: dr.x, z: dr.z, key: dr.key, secret: !!dr.secret, open: !!dr.open }; }),
        secretsTotal: level.secretsTotal, par: d.par, secret: !!d.secret,
        secretExit: level.secretExitPad ? { x: level.secretExitPad.x, z: level.secretExitPad.z, c: d.secretExit.c, r: d.secretExit.r } : null,
        teleporters: level.teleporters.map(function (t3) { return { ax: t3.a.x, az: t3.a.z, bx: t3.b.x, bz: t3.b.z }; }),
        jumpPads: (level.jumpPads || []).map(function (jp) { return { x: jp.x, z: jp.z, c: jp.c, r: jp.r, power: jp.power, push: jp.push }; }),
        crushers: level.crushers.map(function (c3) { return { cx: (c3.minX + c3.maxX) / 2, cz: (c3.minZ + c3.maxZ) / 2, minX: c3.minX, maxX: c3.maxX, minZ: c3.minZ, maxZ: c3.maxZ }; }),
        boss: d.boss ? { type: d.boss.type, c: d.boss.c, r: d.boss.r, x: level.cellCenter(d.boss.c, d.boss.r).x, z: level.cellCenter(d.boss.c, d.boss.r).z } : null,
        pickups: d.pickups.map(function (pk) { var p = level.cellCenter(pk.c, pk.r); return { type: pk.type, c: pk.c, r: pk.r, x: p.x, z: p.z, weapon: pk.weapon || null, key: pk.key || null }; }),
        enemies: d.enemies.map(function (en) { var p = level.cellCenter(en.c, en.r); return { type: en.type, c: en.c, r: en.r, x: p.x, z: p.z, boss: !!en.boss }; }),
        blockers: level.blockers.map(function (b) { return { x: b.x, z: b.z, r: b.r }; }),
        hazard: d.hasHazard ? d.hazardName : null
      };
    },
    takeKey: function (key) { if (key !== "blue" && key !== "yellow" && key !== "red") return false; cards[key] = true; refreshHud(); return true; },
    takeSecretExit: function () { return enterSecretExit(); },
    infightTest: function () { var live = enemies.filter(function (e) { return !e.dead && !e.stats.boss && e.state !== "spawn"; }); if (live.length < 2) return false; var a = live[0], b = live[1]; En.hurtByEnemy(b, 6, a.x, a.z, a, ctx); return { fightT: b.fightT, targeted: b.fightTarget === a }; },
    respawnNow: function () { respawnT = 0.05; return true; },
    catalog: function () {
      var boss = [], mobs = [];
      for (var k in En.STATS) if (Object.prototype.hasOwnProperty.call(En.STATS, k)) { if (En.STATS[k].boss) boss.push(k); else mobs.push(k); }
      return {
        episodes: L.EPISODES.map(function (e) { return e.title; }), levelCount: Lv.defs.length, regularCount: L.REGULAR_COUNT, secretStart: L.SECRET_START,
        weapons: Wp.LIST.map(function (w) { return w.id; }), enemies: mobs, bosses: boss, enemyCount: mobs.length + boss.length,
        levels: Lv.defs.map(function (d) { return { number: d.number, name: d.name, episode: d.episode, theme: d.theme, boss: d.boss ? d.boss.type : null, secret: !!d.secret }; })
      };
    },
    audio: function () { return { state: Au.state(), muted: Au.isMuted(), music: currentMusic }; },
    feedText: function () { return D.feed ? D.feed.textContent : ""; },
    openDoorAt: function (c, r) { if (!level) return false; var d = level.doorAtCell(c, r); if (!d) return false; d.open = true; return true; },
    openAllDoors: function () { if (level) level.openAllDoors(); return true; },
    use: function () { return interact(); },
    map: function (on) { toggleMap(on == null ? true : !!on); return mapOpen; },
    setDifficulty: function (d) { return setDifficulty(d); },
    showLevels: function () { openLevels(); return mode; },
    intermissionInfo: function () { return mode === "intermission" ? { rank: D.intRank.textContent, score: Math.round(stats.score), kills: stats.kills, spawned: stats.spawnedTotal, items: stats.items, itemsTotal: stats.itemsTotal, secrets: stats.secrets, secretsTotal: stats.secretsTotal, next: D.nextBtn.textContent } : null; },
    useHealth: function () { var p = pickups; for (var i = 0; i < p.length; i++) if (p[i].type === "medkit" || p[i].type === "stim") return applyPickup(p[i], i); return false; },
    hideLockHint: function () { hasLooked = true; D.lockHint.classList.add("hidden"); },
    renderInfo: function () { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points, lines: renderer.info.render.lines, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, size: [renderW, renderH] }; },
    wipeSave: function () { save = defaultSave(); persist(); if (mode === "title" || mode === "levels") refreshTitleUI(); return true; },
    mute: function (on) { Au.setMuted(!!on); Au.syncButtons(); return Au.isMuted(); }
  };
  window.__ironwake = api;

  /* ---------------------------------------------------------------- frame loop & init */
  function frame(now) {
    requestAnimationFrame(frame);
    if (!lastT) lastT = now;
    var dt = (now - lastT) / 1000; lastT = now;
    if (!(dt > 0)) dt = 0.016; if (dt > 0.05) dt = 0.05;
    if (mode === "playing") stepGame(dt);
    else if (titleSceneActive) stepTitle(dt);
  }
  function init() {
    save = readSave() || defaultSave();
    Wp.build();
    buildWeaponSlots();
    renderW = 0; renderH = 0; resize();
    bindUi(); bindInput(); bindTouch();
    Au.syncButtons();
    buildTitleScene();
    refreshTitleUI();
    setMode("title");
    if (D.boot) D.boot.classList.add("hidden");
    ready = true;
    lastT = performance.now();
    stepTitle(0.016);
    requestAnimationFrame(frame);
  }
  init();
})();
