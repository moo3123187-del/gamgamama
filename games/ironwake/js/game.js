/* Ironwake — game flow, player, weapons, waves, saves and UI. */
(function () {
  "use strict";
  var IW = window.IW, THREE = window.THREE, Tex = IW.Tex, Lv = IW.Levels, En = IW.Enemies, Wp = IW.Weapons, Au = IW.Audio;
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
  function angDiff(a, b) { var d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }

  var QS = new URLSearchParams(location.search);
  var IS_TOUCH = QS.get("touch") === "1" ? true : QS.get("touch") === "0" ? false :
    !!((window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || (navigator.maxTouchPoints > 0 && "ontouchstart" in window));

  /* ---------------------------------------------------------------- DOM */
  var D = {
    hud: $("hud"), levelTag: $("levelTag"), waveText: $("waveText"), levelName: $("levelName"), objectiveTxt: $("objectiveTxt"),
    bossBar: $("bossBar"), bossName: $("bossName"), bossPhase: $("bossPhase"), bossFill: $("bossFill"),
    scoreTxt: $("scoreTxt"), comboTxt: $("comboTxt"), crosshair: $("crosshair"), hitmark: $("hitmark"), prompt: $("prompt"), promptTxt: $("promptTxt"),
    banner: $("banner"), bannerSub: $("bannerSub"), bannerTitle: $("bannerTitle"), feed: $("feed"), floaters: $("floaters"),
    hpTxt: $("hpTxt"), armorTxt: $("armorTxt"), hpFill: $("hpFill"), armorFill: $("armorFill"), hpBar: document.querySelector(".bar.hp"), visor: $("visor"),
    weaponName: $("weaponName"), weaponSub: $("weaponSub"), slots: Array.prototype.slice.call(document.querySelectorAll(".wslot")), ammo: [$("ammo0"), $("ammo1"), $("ammo2")],
    lockHint: $("lockHint"), touch: $("touch"), tStick: $("tStick"), tKnob: $("tKnob"), tFire: $("tFire"), tJump: $("tJump"), tSwap: $("tSwap"), tUse: $("tUse"),
    hurt: $("hurt"), lowHp: $("lowHp"),
    title: $("title"), titleMeta: $("titleMeta"), startBtn: $("startBtn"), continueBtn: $("continueBtn"), howBtn: $("howBtn"),
    how: $("how"), howClose: $("howClose"), howDone: $("howDone"),
    pause: $("pause"), pauseStats: $("pauseStats"), resumeBtn: $("resumeBtn"), pauseHowBtn: $("pauseHowBtn"), restartBtn: $("restartBtn"), pauseQuitBtn: $("pauseQuitBtn"), sensRange: $("sensRange"), sensVal: $("sensVal"),
    intermission: $("intermission"), intTag: $("intTag"), intTitle: $("intTitle"), intSub: $("intSub"), intRank: $("intRank"), intRating: $("intRating"),
    intKills: $("intKills"), intTime: $("intTime"), intAcc: $("intAcc"), intScore: $("intScore"), intBest: $("intBest"), nextBtn: $("nextBtn"), intQuitBtn: $("intQuitBtn"),
    dead: $("dead"), deadTitle: $("deadTitle"), deadSub: $("deadSub"), deadLevel: $("deadLevel"), deadKills: $("deadKills"), deadTime: $("deadTime"), retryBtn: $("retryBtn"), deadQuitBtn: $("deadQuitBtn"),
    victory: $("victory"), vicRank: $("vicRank"), vicRating: $("vicRating"), vicScore: $("vicScore"), vicKills: $("vicKills"), vicTime: $("vicTime"), vicAcc: $("vicAcc"), vicBest: $("vicBest"), againBtn: $("againBtn"), victoryQuitBtn: $("victoryQuitBtn"),
    boot: $("boot"), pauseBtn: $("pauseBtn"), muteBtn: $("muteBtn"), canvas: $("game"),
    levelIntro: $("levelIntro"), liNum: $("liNum"), liName: $("liName"), liObj: $("liObj"), liTip: $("liTip"),
    bossIntro: $("bossIntro"), biNum: $("biNum"), biName: $("biName"), biObj: $("biObj"),
    dmgDirs: $("dmgDirs")
  };

  /* ---------------------------------------------------------------- core state */
  var mode = "loading", ready = false, levelIndex = 0, level = null, lv = null;
  var enemies = [], pickups = [], godMode = false;
  var SAVE_KEY = "arcade.ironwake.v1";
  var save = null, runTotals = { kills: 0, shots: 0, hits: 0, score: 0, time: 0 };
  var stats = { kills: 0, shots: 0, hits: 0, score: 0, time: 0, combo: 0, comboT: 0, pickups: 0, spawnedTotal: 0 };
  var AMMO_MAX = [0, 36, 180], START_AMMO = [0, 18, 90];
  var weapons = [{ ammo: Infinity }, { ammo: 18 }, { ammo: 90 }];
  var currentWeapon = 0, fireCd = 0, spin = 0, spinSound = false, bloom = 0, switchT = 0;
  var player = { x: 0, z: 0, y: 0, vy: 0, vx: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, armor: 0, dead: false, grounded: true, bobT: 0, moveAmt: 0, stepT: 0, radius: 0.38 };
  var keys = {}, mouseDown = false, dragging = false, lastMX = 0, lastMY = 0, locked = false, ignoreUnlock = false, hasLooked = false, lastAutoPause = 0, lockHintT = 0, fireTapT = 0;
  var stick = { id: null, x: 0, y: 0, cx: 0, cy: 0 }, touchFire = false, lookPtr = null, lookX = 0, lookY = 0;
  var lookDX = 0, lookDY = 0, kickPitch = 0, kickYaw = 0, trauma = 0, hurtFlash = 0, invulnT = 0, muzzleFlashT = 0, hitmarkT = 0, hitmarkCritFlag = false;
  var bannerTimer = 0, titleT = 0, emberAcc = 0, worldTime = 0, visorT = 0, crossGapCache = -1, howReturn = "title", currentMusic = "none", lastT = 0, titlePopups = [], titleBoss = null, titleLights = [];
  var introT = 0, INTRO_DUR = 2.35, introLook = 0, bossCardT = 0, hitmarkKillT = 0, titleCoreGlow = null, dmgArrows = [], scorchDecals = [], scorchGeo = null, scorchMat = null;
  var ctx = null;

  /* ---------------------------------------------------------------- renderer */
  var renderer = new THREE.WebGLRenderer({ canvas: D.canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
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
  var muzzleLight = new THREE.PointLight(0xffb050, 0, 11, 1.7); scene.add(muzzleLight);
  var renderW = 800, renderH = 520;

  function resize() {
    var cw = Math.max(240, window.innerWidth || 1100), ch = Math.max(200, window.innerHeight || 720);
    /* Software GL pays for every fragment on the CPU. The pixel-art look stays
       crisp at a slightly smaller internal buffer; real GPUs keep full size. */
    var fac = IS_SOFT ? (cw < 700 ? 0.52 : 0.45) : (cw < 700 ? 0.62 : 0.56);
    var w = clamp(Math.round(cw * fac), 260, IS_SOFT ? 600 : 720);
    var h = Math.max(170, Math.round(w * ch / cw));
    if (w === renderW && h === renderH) return;
    renderW = w; renderH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (Wp && Wp.setAspect) Wp.setAspect(w / h);
  }
  window.addEventListener("resize", resize);

  /* ---------------------------------------------------------------- pickups */
  var pickMats = null, pickSprites = null;
  function initPickupAssets() {
    if (pickMats) return;
    function std(c, em, ei, rough, metal) { return Tex.std({ color: c, emissive: em || 0x000000, emissiveIntensity: ei || 0, roughness: rough == null ? 0.45 : rough, metalness: metal == null ? 0.25 : metal }); }
    pickMats = {
      health: std(0xff5a46, 0xff2a18, 1.05, 0.22, 0.1), white: std(0xfff0dc, 0x664433, 0.25, 0.5, 0.1), dark: std(0x2b2724, 0x000000, 0, 0.6, 0.5),
      armorCore: std(0x66dcff, 0x1a9fd0, 0.95, 0.25, 0.45), armorTrim: std(0xd8e9f2, 0x236a84, 0.2, 0.35, 0.65),
      shell: std(0xc23a2a, 0x561208, 0.35, 0.5, 0.15), brass: std(0xdca650, 0x5a3a10, 0.25, 0.35, 0.8),
      cell: std(0x8ceeff, 0x2ac7f0, 1.35, 0.25, 0.3), cellCap: std(0x4e535c, 0x000000, 0, 0.45, 0.75)
    };
    function sp(color, op) { return new THREE.SpriteMaterial({ map: Tex.get("glow"), color: color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }); }
    pickSprites = { health: sp(0xff5a46, 0.5), armor: sp(0x6cdcff, 0.5), shells: sp(0xffa24a, 0.42), cells: sp(0x6fe6ff, 0.5) };
  }
  function addPickupSprite(g, key, scale, y) {
    var s = new THREE.Sprite(pickSprites[key]); s.scale.setScalar(scale); s.position.y = y || 0.05; g.add(s); return s;
  }
  function makePickupMesh(type) {
    initPickupAssets();
    var g = new THREE.Group();
    if (type === "health") {
      var vial = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 4, 8), pickMats.health); vial.position.y = 0.02; g.add(vial);
      var band = new THREE.Mesh(new THREE.TorusGeometry(0.117, 0.028, 5, 10), pickMats.white); band.rotation.x = Math.PI / 2; band.position.y = 0.03; g.add(band);
      var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.09, 8), pickMats.dark); cap.position.y = 0.3; g.add(cap);
      addPickupSprite(g, "health", 1.35, 0.05);
    } else if (type === "armor") {
      var sh = new THREE.Shape(); var pts = [[-0.2, 0.25], [0.2, 0.25], [0.27, 0.06], [0.15, -0.14], [0, -0.3], [-0.15, -0.14], [-0.27, 0.06]];
      for (var i = 0; i < pts.length; i++) { if (i) sh.lineTo(pts[i][0], pts[i][1]); else sh.moveTo(pts[i][0], pts[i][1]); }
      sh.closePath();
      var eg = new THREE.ExtrudeGeometry(sh, { depth: 0.09, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1, steps: 1 }); eg.translate(0, 0, -0.045);
      var plate = new THREE.Mesh(eg, pickMats.armorCore); g.add(plate);
      var bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.32, 0.155), pickMats.armorTrim); bar.position.z = 0.0; g.add(bar);
      var top = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.16), pickMats.armorTrim); top.position.y = 0.11; g.add(top);
      addPickupSprite(g, "armor", 1.5, 0.02);
    } else if (type === "shells") {
      [-0.11, 0, 0.11].forEach(function (xx, j) {
        var body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 8), pickMats.shell); body.position.set(xx, 0.02 + (j === 1 ? 0.05 : 0), j === 1 ? -0.04 : 0.03); g.add(body);
        var base = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.07, 8), pickMats.brass); base.position.set(xx, -0.13 + (j === 1 ? 0.05 : 0), j === 1 ? -0.04 : 0.03); g.add(base);
      });
      addPickupSprite(g, "shells", 1.4, 0.02);
    } else {
      var can = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 9), pickMats.cell); g.add(can);
      var ctop = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.06, 9), pickMats.cellCap); ctop.position.y = 0.2; g.add(ctop);
      var cbot = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.06, 9), pickMats.cellCap); cbot.position.y = -0.2; g.add(cbot);
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.126, 0.022, 5, 12), pickMats.cellCap); ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; g.add(ring);
      addPickupSprite(g, "cells", 1.65, 0.02);
    }
    Tex.mergeRigid(g);
    return g;
  }
  function disposePickupGroup(g) {
    if (!g) return;
    g.traverse(function (o) { if (o.isMesh && o.geometry) o.geometry.dispose(); });
  }
  function spawnPickup(type, x, z, opts) {
    if (!level || level.isSolid(x, z)) return null;
    // Keep drops out of solid props so every pickup can be reached on foot.
    var bs = level.blockers || [];
    for (var k = 0; k < bs.length; k++) {
      var b = bs[k], bx = x - b.x, bz = z - b.z, bd = Math.sqrt(bx * bx + bz * bz), need = b.r + 0.55;
      if (bd < need) {
        if (bd < 0.01) { bx = 1; bz = 0; bd = 1; }
        x = b.x + bx / bd * need; z = b.z + bz / bd * need;
        if (level.isSolid(x, z)) return null;
      }
    }
    var g = makePickupMesh(type); g.position.set(x, 0.56, z); scene.add(g);
    var p = { type: type, x: x, z: z, group: g, phase: Math.random() * 6.28, baseY: 0.56, temp: !!(opts && opts.temp) };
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
    while (D.feed.children.length > 4) D.feed.removeChild(D.feed.firstChild);
    setTimeout(function () { el.classList.add("out"); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320); }, 2300);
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

  /* ---------------------------------------------------------------- intro cards, cinematic & damage arrows */
  var LEVEL_TIPS = {
    slagworks: "WASD move · Mouse look · LMB fire · Space jump · 1–3 swap · E use",
    ossuary: "Red barrels blow up. Shoot one when husks crowd around it.",
    crucible: "Jump the Forgeheart's ground shockwave, then shoot the exposed core."
  };
  function hideIntroCards() {
    if (D.levelIntro) { D.levelIntro.classList.add("hidden"); D.levelIntro.classList.remove("show"); }
    if (D.bossIntro) { D.bossIntro.classList.add("hidden"); D.bossIntro.classList.remove("show"); }
  }
  function startLevelIntro() {
    endIntro();
    hideIntroCards();
    introT = INTRO_DUR; introLook = 0;
    if (D.levelIntro) {
      setText(D.liNum, "LEVEL " + lv.def.number + " · " + lv.def.tag.split("·").pop().trim());
      setText(D.liName, lv.def.name);
      setText(D.liObj, lv.def.objective);
      setText(D.liTip, LEVEL_TIPS[lv.def.id] || LEVEL_TIPS.slagworks);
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
    if (was && lv && mode === "playing") lv.waveDelay = Math.max(lv.waveDelay, 0.5);
    if (IS_TOUCH && mode === "playing") D.touch.classList.remove("hidden");
    camera.fov = 80; camera.updateProjectionMatrix();
    lastT = performance.now();
  }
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
  function showBossCard() {
    if (!D.bossIntro) return;
    bossCardT = 2.4;
    hasLooked = true; D.lockHint.classList.add("hidden");
    setText(D.biNum, "THE FORGEHEART");
    setText(D.biName, "CORE ARMORED");
    setText(D.biObj, "Wait for the ground slam, jump the shockwave, then empty your guns into the exposed core.");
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
    // subtle grid behind helmet
    g.fillStyle = "rgba(255,150,70,0.07)"; for (var gx = 6; gx < w; gx += 8) g.fillRect(gx, 0, 1, h);
    var dome = g.createLinearGradient(0, 4, 0, h); dome.addColorStop(0, mid ? "#6b584b" : "#5c4b40"); dome.addColorStop(0.5, "#33271f"); dome.addColorStop(1, "#17100c");
    g.fillStyle = dome; g.beginPath();
    g.moveTo(7, 66); g.quadraticCurveTo(2, 42, 10, 24); g.quadraticCurveTo(18, 7, 36, 5); g.quadraticCurveTo(54, 7, 62, 24); g.quadraticCurveTo(70, 42, 65, 66); g.closePath(); g.fill();
    g.strokeStyle = "rgba(255,176,96,0.55)"; g.lineWidth = 1.6; g.stroke();
    // brow plate
    g.fillStyle = "#2a211b"; g.fillRect(21, 12, 30, 7);
    g.fillStyle = "#ffb766"; g.fillRect(24, 9, 24, 1);
    // side bolts
    g.fillStyle = "#8a7563"; g.fillRect(10, 35, 4, 4); g.fillRect(58, 35, 4, 4);
    // visor slit
    var pulse = 0.72 + 0.28 * Math.sin(t * 7);
    g.save();
    g.shadowColor = low ? "#ff3a1c" : "#ff9a30"; g.shadowBlur = low ? 10 * pulse : 7;
    g.fillStyle = low ? "rgb(255," + Math.round(66 + 46 * pulse) + ",38)" : (mid ? "#ff8a3e" : "#ffb24a");
    g.beginPath(); g.moveTo(13, 27); g.lineTo(59, 27); g.lineTo(52, 40); g.lineTo(41, 43); g.lineTo(37, 55); g.lineTo(35, 43); g.lineTo(20, 40); g.closePath(); g.fill();
    g.restore();
    g.fillStyle = low ? "#ffe2d0" : "#fff2cf"; g.fillRect(19, 30, 10, 3); g.fillRect(43, 30, 10, 3);
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(13, 38, 46, 2);
    // cheek vents
    g.fillStyle = "#0e0907";
    for (var i = 0; i < 3; i++) { g.fillRect(16 + i * 3, 48 + i * 5, 11, 2); g.fillRect(45 - i * 3, 48 + i * 5, 11, 2); }
    // cracks with damage
    if (hp < 75) {
      g.strokeStyle = hp < 35 ? "rgba(255,96,52,0.95)" : "rgba(16,10,8,0.9)"; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(49, 15); g.lineTo(54, 25); g.lineTo(50, 31); g.lineTo(57, 39); g.stroke();
    }
    if (hp < 50) { g.strokeStyle = "rgba(18,11,8,0.9)"; g.beginPath(); g.moveTo(19, 16); g.lineTo(15, 25); g.lineTo(20, 34); g.stroke(); }
    if (hurtFlash > 0.04) { g.fillStyle = "rgba(255,44,22," + Math.min(0.6, hurtFlash).toFixed(2) + ")"; g.fillRect(0, 0, w, h); }
    // frame
    g.strokeStyle = "rgba(0,0,0,0.8)"; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  }

  /* ---------------------------------------------------------------- HUD */
  function refreshHud() {
    if (!D.hpFill || !player) return;
    var hp = Math.max(0, Math.round(player.hp)), ar = Math.max(0, Math.round(player.armor));
    setText(D.hpTxt, hp); setW(D.hpFill, hp);
    if (D.hpBar) { D.hpBar.classList.toggle("low", hp > 0 && hp <= 30); D.hpBar.classList.toggle("mid", hp > 30 && hp <= 60); }
    setText(D.armorTxt, ar); setW(D.armorFill, ar);
    setText(D.scoreTxt, padScore(stats.score));
    setText(D.comboTxt, stats.combo >= 2 && stats.comboT > 0 ? "×" + stats.combo + " COMBO" : "");
    var cur = Wp.LIST[currentWeapon];
    setText(D.weaponName, cur.name); setText(D.weaponSub, cur.sub);
    for (var i = 0; i < 3; i++) {
      var w = Wp.LIST[i], a = weapons[i].ammo, max = AMMO_MAX[i];
      var txt = i === 0 ? "∞" : String(a);
      setText(D.ammo[i], txt);
      var slot = D.slots[i]; if (!slot) continue;
      slot.classList.toggle("active", i === currentWeapon);
      slot.classList.toggle("low", i > 0 && a > 0 && a <= Math.ceil(max * 0.25));
      slot.classList.toggle("empty", i > 0 && a <= 0);
    }
    if (lv && lv.bossRef && !lv.bossRef.dead) {
      D.bossBar.classList.remove("hidden");
      var b = lv.bossRef, frac = clamp(b.hp / b.maxHp, 0, 1);
      setW(D.bossFill, frac * 100);
      setText(D.bossName, "THE FORGEHEART");
      var ph = b.exposed ? "CORE EXPOSED" : b.enraged ? "CORE OVERHEATING" : "CORE ARMORED";
      setText(D.bossPhase, ph);
      D.bossPhase.className = b.exposed ? "open" : b.enraged ? "rage" : "";
    } else {
      D.bossBar.classList.add("hidden");
    }
    // crosshair gap
    var gap = 5.5 + (cur.spread || 0.002) * 115 + bloom * 6;
    if (Math.abs(gap - crossGapCache) > 0.4) { crossGapCache = gap; if (D.crosshair) D.crosshair.style.setProperty("--gap", gap.toFixed(1) + "px"); }
    if (D.hitmark) {
      D.hitmark.classList.toggle("show", hitmarkT > 0);
      D.hitmark.classList.toggle("crit", hitmarkCritFlag);
      D.hitmark.classList.toggle("kill", hitmarkKillT > 0);
    }
  }
  function updateWaveHud() {
    if (!lv) return;
    setText(D.levelTag, lv.def.tag); setText(D.levelName, lv.def.name); setText(D.objectiveTxt, lv.def.objective);
    if (lv.exitOpen) { setText(D.waveText, "GATE OPEN"); D.waveText.className = "pill gate"; }
    else { setText(D.waveText, "WAVE " + Math.min(lv.waveIdx + 1, lv.def.waves.length) + " / " + lv.def.waves.length); D.waveText.className = "pill"; }
  }
/* ---------------------------------------------------------------- saves & settings */
function defaultSave() { return { v: 1, unlocked: 0, currentLevel: 0, campaignDone: false, sensitivity: 1, best: {} }; }
function readSave() {
  try {
    var raw = localStorage.getItem(SAVE_KEY); if (!raw) return null;
    var s = JSON.parse(raw); if (!s || typeof s !== "object") return null;
    var out = defaultSave();
    out.unlocked = clamp(Math.floor(Number(s.unlocked) || 0), 0, 3);
    out.currentLevel = clamp(Math.floor(Number(s.currentLevel) || 0), 0, 2);
    out.campaignDone = !!s.campaignDone;
    out.sensitivity = clamp(Number(s.sensitivity) || 1, 0.4, 2.4);
    if (s.best && typeof s.best === "object") {
      for (var i = 0; i < 3; i++) if (s.best[i]) out.best[i] = { score: Number(s.best[i].score) || 0, time: Number(s.best[i].time) || 0, kills: Number(s.best[i].kills) || 0, acc: Number(s.best[i].acc) || 0, rank: String(s.best[i].rank || "B").slice(0, 1) };
    }
    return out;
  } catch (e) { return null; }
}
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
function hasContinue() { return !!(save && save.unlocked > 0 && !save.campaignDone); }
function careerBestScore() { var sum = 0; for (var k in save.best) if (Object.prototype.hasOwnProperty.call(save.best, k)) sum += save.best[k].score || 0; return sum; }
function refreshTitleUI() {
  var cont = hasContinue();
  D.continueBtn.classList.toggle("hidden", !cont);
  if (cont) { var idx = clamp(save.currentLevel, 0, 2); setText(D.continueBtn, "Continue · " + Lv.defs[idx].name + " →"); }
  if (save.campaignDone) setText(D.titleMeta, "Campaign cleared · career score " + fmtNum(careerBestScore()) + " · start a new run to dive back in.");
  else if (save.unlocked > 0) setText(D.titleMeta, save.unlocked + " / 3 sectors cleared · career score " + fmtNum(careerBestScore()) + " · next: " + Lv.defs[clamp(save.currentLevel, 0, 2)].name + ".");
  else setText(D.titleMeta, "Three levels. Three weapons. One way out.");
}

/* ---------------------------------------------------------------- modes & music */
function releasePointer() {
  if (document.pointerLockElement) { ignoreUnlock = true; try { document.exitPointerLock(); } catch (e) {} setTimeout(function () { ignoreUnlock = false; }, 150); }
}
function musicTarget() {
  if (mode === "title") return "title";
  if (mode !== "playing" || !lv) return "none";
  if (lv.bossActive) return "boss";
  return levelIndex === 1 ? "level2" : "level1";
}
function syncMusic() {
  var t = musicTarget(); if (t === currentMusic) return;
  currentMusic = t; try { Au.music(t); } catch (e) {}
}
function setMode(next) {
  mode = next;
  var cl = document.body.classList;
  ["mode-loading", "mode-title", "mode-playing", "mode-paused", "mode-how", "mode-intermission", "mode-dead", "mode-victory"].forEach(function (c) { cl.remove(c); });
  cl.add("mode-" + next); cl.toggle("touchOn", IS_TOUCH);
  D.title.classList.toggle("hidden", next !== "title");
  D.how.classList.toggle("hidden", next !== "how");
  D.pause.classList.toggle("hidden", next !== "paused");
  D.intermission.classList.toggle("hidden", next !== "intermission");
  D.dead.classList.toggle("hidden", next !== "dead");
  D.victory.classList.toggle("hidden", next !== "victory");
  D.hud.classList.toggle("hidden", !(next === "playing" || next === "paused"));
  if (next !== "playing") {
    introT = 0; D.hud.classList.remove("inIntro");
    hideIntroCards();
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
  D.pauseStats.textContent = lv.def.name + " · wave " + Math.min(lv.waveIdx + 1, lv.def.waves.length) + " / " + lv.def.waves.length + " · " + fmtTime(stats.time) + " · score " + fmtNum(stats.score);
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
function startNewRun() {
  try { Au.unlock(); } catch (e) {}
  save.unlocked = 0; save.currentLevel = 0; save.campaignDone = false; persist();
  runTotals = { kills: 0, shots: 0, hits: 0, score: 0, time: 0 };
  startLevel(0);
}
function continueGame() {
  if (!hasContinue()) return false;
  try { Au.unlock(); } catch (e) {}
  runTotals = { kills: 0, shots: 0, hits: 0, score: 0, time: 0 };
  return startLevel(clamp(save.currentLevel, 0, 2));
}
function nextLevel() { if (mode !== "intermission") return false; if (levelIndex >= Lv.defs.length - 1) return false; return startLevel(levelIndex + 1); }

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
    titleBoss = null; titleCoreGlow = null;
  }
  for (var tl = 0; tl < titleLights.length; tl++) if (titleLights[tl].parent) titleLights[tl].parent.remove(titleLights[tl]);
  titleLights.length = 0;
  for (var i = 0; i < enemies.length; i++) En.dispose(enemies[i]);
  enemies.length = 0;
  disposePickups();
  if (level) { level.dispose(); level = null; }
  lv = null;
  if (fx) fx.clear();
  hideIntroCards(); introT = 0; bossCardT = 0; hitmarkKillT = 0;
  resetDmgArrows();
  for (var sd = 0; sd < scorchDecals.length; sd++) { if (scorchDecals[sd].parent) scorchDecals[sd].parent.remove(scorchDecals[sd]); }
  scorchDecals.length = 0;
  if (D.hud) D.hud.classList.remove("inIntro");
  clearFeed(); hideBanner();
  D.prompt.classList.add("hidden"); D.bossBar.classList.add("hidden");
}
function buildTitleScene() {
  clearWorld();
  levelIndex = 2;
  level = Lv.build(2, scene);
  applyMood(level);
  level.setExitOpen(true);
  titleT = 0; emberAcc = 0;
  // The Forgeheart waits in the arena as a living title diorama.
  titleBoss = IW.EnemyModels.build("boss");
  if (titleBoss) {
    titleBoss.root.position.set(1.0, 0, -6.8); titleBoss.root.rotation.y = -0.14; scene.add(titleBoss.root);
    var tp = titleBoss.parts;
    tp.armL.rotation.x = -0.3; tp.armR.rotation.x = -0.3; tp.armL.rotation.z = -0.34; tp.armR.rotation.z = 0.34;
    tp.elbowL.rotation.x = -0.36; tp.elbowR.rotation.x = -0.36;
    tp.grilleL.position.x = -0.02; tp.grilleR.position.x = 0.02;
    titleCoreGlow = Tex.sprite(0xff8a3a, 3.6, 0.3);
    titleCoreGlow.position.set(0, 2.8, 0.95);
    titleBoss.root.add(titleCoreGlow);
    var rimGlow = Tex.sprite(0x66d8ff, 4.4, 0.14);
    rimGlow.position.set(-2.4, 4.2, -1.4);
    titleBoss.root.add(rimGlow);
  }
  // Cinematic key and rim lights for the title diorama.
  var keyL = new THREE.PointLight(0xff9a4a, 2.6, 26, 1.5); keyL.position.set(4.2, 4.6, 1.6); scene.add(keyL); titleLights.push(keyL);
  var rimL = new THREE.PointLight(0x66d8ff, 2.0, 24, 1.5); rimL.position.set(-5.0, 4.4, -10.5); scene.add(rimL); titleLights.push(rimL);
  camera.fov = 62; camera.updateProjectionMatrix();
  camera.position.set(-1.4, 2.25, 7.2);
}
function stepTitle(dt) {
  if (!level) return;
  titleT += dt;
  Lv.update(level, dt);
  emberAcc += dt;
  while (emberAcc > 0.06) { emberAcc -= 0.06; fx.ambientEmber(0.0, 12.0, 11.0, 4.4); }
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
    // the furnace grille slowly breathes open so the glowing core shows
    var open = Math.max(0, Math.sin(t * 0.55 - 0.9)); open = open * open * (3 - 2 * open);
    tp.grilleL.position.x = -0.02 - 0.56 * open; tp.grilleR.position.x = 0.02 + 0.56 * open;
    tp.mouthGlow.scale.setScalar(0.92 + open * 0.24 + 0.07 * Math.sin(t * 9));
    if (titleCoreGlow) { titleCoreGlow.material.opacity = 0.2 + 0.2 * open + 0.05 * Math.sin(t * 5); titleCoreGlow.scale.setScalar(3.0 + open * 1.2); }
    for (var i = 0; i < tp.emitters.length; i++) { tp.emitters[i].material.opacity = 0.35 + 0.2 * Math.sin(t * 6 + i * 2); }
    tp.head.rotation.y = Math.sin(t * 0.5) * 0.07; tp.head.rotation.x = 0.02 + Math.sin(t * 0.8) * 0.02;
    if (Math.random() < dt * 9) { fx.ambientEmber(0.9 + rnd(-1.6, 1.6), -7.2, 2.2); }
  }
  var sway = Math.sin(titleT * 0.11);
  camera.position.set(-1.4 + Math.sin(titleT * 0.07) * 0.72, 2.25 + Math.sin(titleT * 0.15) * 0.12, 7.2 + Math.cos(titleT * 0.06) * 0.48);
  camera.rotation.set(0.035 + Math.sin(titleT * 0.12) * 0.008, 0.235 + sway * 0.03, 0.008 + sway * 0.006, "YXZ");
  renderer.info.reset();
  renderer.clear(true, true, true);
  renderer.render(scene, camera);
}

function startLevel(index) {
  if (index < 0 || index >= Lv.defs.length) return false;
  clearWorld();
  levelIndex = index;
  level = Lv.build(index, scene);
  applyMood(level);
  level.setExitOpen(false);
  lv = { index: index, def: level.def, world: level, waveIdx: 0, waveActive: false, waveDelay: 0.42, allCleared: false, exitOpen: false, bossRef: null, bossActive: false, bossDead: false, time: 0, emberT: 0 };
  stats = { kills: 0, shots: 0, hits: 0, score: 0, time: 0, combo: 0, comboT: 0, pickups: 0, spawnedTotal: 0 };
  player.x = level.startPos.x; player.z = level.startPos.z; player.y = 0; player.vy = 0; player.vx = 0; player.vz = 0;
  player.yaw = level.startYaw; player.pitch = 0; player.hp = 100; player.armor = 0; player.dead = false; player.grounded = true; player.bobT = 0; player.moveAmt = 0; player.stepT = 0;
  weapons[0].ammo = Infinity; weapons[1].ammo = START_AMMO[1]; weapons[2].ammo = START_AMMO[2];
  currentWeapon = 0; Wp.setWeapon(0, true); fireCd = 0; spin = 0; spinSound = false; bloom = 0; switchT = 0;
  kickPitch = 0; kickYaw = 0; trauma = 0; hurtFlash = 0; invulnT = 0; muzzleFlashT = 0; hitmarkT = 0; hitmarkCritFlag = false; crossGapCache = -1;
  ctx.level = level;
  (level.def.pickups || []).forEach(function (pk) { var c = level.cellCenter(pk.c, pk.r); spawnPickup(pk.type, c.x, c.z); });
  camera.fov = 80; camera.updateProjectionMatrix();
  camera.position.set(player.x, player.y + 1.62, player.z); camera.rotation.set(0, player.yaw, 0, "YXZ");
  hasLooked = false; locked = document.pointerLockElement === D.canvas; dragging = false; mouseDown = false; touchFire = false; keys = {};
  promptState = false; D.prompt.classList.add("hidden"); D.bossBar.classList.add("hidden");
  D.hurt.style.opacity = "0"; D.lowHp.style.opacity = "0";
  updateWaveHud(); refreshHud(); drawVisor();
  setMode("playing");
  startLevelIntro();
  return true;
}

/* ---------------------------------------------------------------- enemy context */
function aliveEnemyCount() { var n = 0; for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) n++; return n; }
function removeEnemy(e) {
  var i = enemies.indexOf(e); if (i > -1) enemies.splice(i, 1);
  En.dispose(e);
}
function spawnEnemy(type, x, z, wave) {
  var e = En.create(type, x, z, ctx); e.wave = wave; enemies.push(e); stats.spawnedTotal++;
  if (type === "boss") { lv.bossRef = e; lv.bossActive = true; }
  return e;
}
function summonAdds(boss, count) {
  var cells = [[11, 7], [15, 7], [11, 14], [15, 14]];
  var aliveAdds = 0; for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead && enemies[i].wave === lv.waveIdx && enemies[i].type !== "boss") aliveAdds++;
  var made = 0;
  for (var c = 0; c < cells.length && made < count; c++) {
    if (aliveAdds + made >= 4) break;
    var p = level.cellCenter(cells[c][0], cells[c][1]);
    var dx = p.x - player.x, dz = p.z - player.z; if (dx * dx + dz * dz < 10) continue;
    var occupied = false; for (var j = 0; j < enemies.length; j++) if (!enemies[j].dead && Math.hypot(enemies[j].x - p.x, enemies[j].z - p.z) < 1.7) occupied = true;
    if (occupied) continue;
    spawnEnemy("husk", p.x, p.z, lv.waveIdx);
    fx.burst(p.x, 0.8, p.z, 0xff8a2a, 14, 4.2, { life: 0.5, gravity: -2 }); made++;
  }
  if (made > 0) { Au.sfx("orbFire"); addFeed("The Forgeheart vents " + (made === 1 ? "a Cinder Husk" : made + " Cinder Husks") + "!", "warn"); }
}
function rollDrop(e) {
  var drops = e.stats.drops || []; if (!drops.length) return;
  var t = Math.random(), acc = 0, pick = null;
  for (var i = 0; i < drops.length; i++) { acc += drops[i][1]; if (t < acc) { pick = drops[i][0]; break; } }
  if (!pick) return;
  var px = e.x + rnd(-0.25, 0.25), pz = e.z + rnd(-0.25, 0.25);
  if (level.isSolid(px, pz)) { px = e.x; pz = e.z; }
  spawnPickup(pick, px, pz, { temp: true });
}
function onEnemyKilled(e) {
  stats.kills++;
  stats.combo = stats.comboT > 0 ? stats.combo + 1 : 1; stats.comboT = 3.2;
  var gained = Math.round(e.stats.score * (1 + Math.min(stats.combo - 1, 12) * 0.05));
  stats.score += gained;
  var fy = e.type === "boss" ? 4.6 : e.type === "brute" ? 3.0 : 2.1;
  addFloaterWorld(e.x, fy, e.z, "+" + gained, (e.type === "brute" || e.type === "boss") ? "crit" : "");
  fx.burst(e.x, e.type === "boss" ? 2.6 : 1.15, e.z, e.stats.blood, e.type === "boss" ? 64 : e.type === "brute" ? 28 : 14, e.type === "boss" ? 9 : e.type === "brute" ? 6.2 : 5.0, { life: e.type === "boss" ? 0.85 : 0.6, gravity: -8, drag: 1.7 });
  if (e.type === "boss") {
    lv.bossRef = null; lv.bossActive = false; lv.bossDead = true; trauma = Math.min(1, trauma + 0.85);
    addFeed("THE FORGEHEART IS SCRAP", "good");
    var drops = [["health", -1.3, 1.1], ["shells", 0.0, 1.9], ["cells", 1.3, 1.1], ["armor", -1.0, -0.9]];
    for (var i = 0; i < drops.length; i++) {
      var dx = e.x + drops[i][1], dz = e.z + drops[i][2];
      if (level.isSolid(dx, dz)) { dx = e.x; dz = e.z; }
      spawnPickup(drops[i][0], dx, dz, { temp: true });
    }
    syncMusic();
  } else {
    if (e.type === "brute") { trauma = Math.min(1, trauma + 0.36); addFeed("Slag Brute destroyed", "good"); }
    rollDrop(e);
  }
  refreshHud();
}
function onBossEnrage() {
  addFeed("THE FORGEHEART IS OVERHEATING", "warn");
  showBanner("CORE UNSTABLE", "ENRAGED", "red", 1700);
}
function onEnemySpawnEnd(e) { if (e.type === "brute") addFeed("Slag Brute is on the floor!", "warn"); }
function takeDamage(amount, sx, sz, kind) {
  if (mode !== "playing" || player.dead || godMode) return;
  if (invulnT > 0) return;
  amount = Math.max(0, Number(amount) || 0); if (amount <= 0) return;
  if (player.armor > 0) { var absorbed = Math.min(player.armor, amount * 2 / 3); player.armor = Math.max(0, player.armor - absorbed); amount -= absorbed; }
  player.hp -= amount; invulnT = 0.22; hurtFlash = 0.66; trauma = Math.min(1, trauma + (amount > 14 ? 0.46 : 0.28));
  addDmgArrow(sx, sz);
  stats.combo = 0; stats.comboT = 0;
  Au.sfx("hurt"); refreshHud(); visorT = 0; drawVisor();
  if (player.hp <= 0) { player.hp = 0; refreshHud(); die(kind); }
}
function die(kind) {
  if (player.dead) return;
  player.dead = true; player.hp = 0;
  setText(D.deadLevel, lv.def.name + " · wave " + Math.min(lv.waveIdx + 1, lv.def.waves.length));
  setText(D.deadKills, String(stats.kills)); setText(D.deadTime, fmtTime(stats.time));
  D.deadSub.textContent = lv.bossRef ? "The Forgeheart still burns. Wait for its slam, jump the shockwave, then empty your guns into the exposed core." : "The foundry adds another coat of ash. Shake it off and go again.";
  mouseDown = false; touchFire = false;
  Au.sfx("death");
  setMode("dead");
}

/* ---------------------------------------------------------------- pickups */
function canTakePickup(type) {
  if (type === "health") return player.hp < 100;
  if (type === "armor") return player.armor < 100;
  if (type === "shells") return weapons[1].ammo < AMMO_MAX[1];
  if (type === "cells") return weapons[2].ammo < AMMO_MAX[2];
  return false;
}
function removePickupAt(i) {
  var p = pickups[i]; if (!p) return;
  pickups.splice(i, 1);
  if (p.group.parent) scene.remove(p.group);
  disposePickupGroup(p.group);
}
var PICK_INFO = {
  health: { label: "+25 HEALTH", feed: "Health vial · +25", cls: "heal", color: 0xff5a46, sfx: "pickupHealth" },
  armor: { label: "+25 ARMOR", feed: "Armor plate · +25", cls: "armor", color: 0x6cdcff, sfx: "pickupArmor" },
  shells: { label: "+8 SHELLS", feed: "Shells · +8", cls: "ammo", color: 0xffa24a, sfx: "pickupAmmo" },
  cells: { label: "+30 CELLS", feed: "Arc cells · +30", cls: "ammo", color: 0x6fe6ff, sfx: "pickupAmmo" }
};
function applyPickup(p, index) {
  var info = PICK_INFO[p.type]; if (!info) return false;
  if (!canTakePickup(p.type)) return false;
  if (p.type === "health") player.hp = Math.min(100, player.hp + 25);
  else if (p.type === "armor") player.armor = Math.min(100, player.armor + 25);
  else if (p.type === "shells") weapons[1].ammo = Math.min(AMMO_MAX[1], weapons[1].ammo + 8);
  else if (p.type === "cells") weapons[2].ammo = Math.min(AMMO_MAX[2], weapons[2].ammo + 30);
  stats.pickups++;
  stats.score += 25;
  fx.burst(p.x, 0.8, p.z, info.color, 10, 2.6, { life: 0.45, gravity: -1.2, drag: 2.4 });
  addFloaterWorld(p.x, 1.15, p.z, info.label, info.cls);
  addFeed(info.feed, "good");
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
    p.group.rotation.y += dt * (p.type === "armor" ? 1.4 : 1.9);
    if (!player.dead) {
      var dx = p.x - player.x, dz = p.z - player.z;
      if (dx * dx + dz * dz < 1.12 * 1.12 && canTakePickup(p.type)) applyPickup(p, i);
    }
  }
}

/* ---------------------------------------------------------------- waves & results */
function enemySpotTaken(x, z, rad) {
  for (var i = 0; i < enemies.length; i++) {
    var o = enemies[i]; if (!o || o.dead) continue;
    var dx = o.x - x, dz = o.z - z, rr = rad + o.radius;
    if (dx * dx + dz * dz < rr * rr) return true;
  }
  return false;
}
/* Spawn points stay well clear of the player and of each other so nothing ever
   materialises on top of the camera. */
function safeSpawnPoint(spec, radius) {
  var p = level.cellCenter(spec.c, spec.r);
  var rad = radius || 0.5, minD = 7.4 + rad;
  function dist(x, z) { var dx = x - player.x, dz = z - player.z; return Math.sqrt(dx * dx + dz * dz); }
  function ok(x, z) { return !En.circleBlocked(level, x, z, rad + 0.05) && !enemySpotTaken(x, z, rad + 0.75); }
  if (dist(p.x, p.z) >= minD && ok(p.x, p.z)) return p;
  var best = null, bestScore = -1e9;
  for (var rr = -3; rr <= 3; rr++) for (var cc = -3; cc <= 3; cc++) {
    var c = spec.c + cc, r = spec.r + rr;
    if (!level.isFloorCell(c, r)) continue;
    var q = level.cellCenter(c, r), d = dist(q.x, q.z);
    if (d < minD || !ok(q.x, q.z)) continue;
    var sc = d - Math.sqrt(cc * cc + rr * rr) * 1.1;
    if (sc > bestScore) { bestScore = sc; best = q; }
  }
  return best || p;
}
function beginWave(i) {
  var wave = lv.def.waves[i]; if (!wave) return;
  lv.waveActive = true; lv.waveIdx = i;
  if (!wave.boss) showBanner(wave.sub, wave.banner, "", 2000); else hideBanner();
  Au.sfx(wave.boss ? "bossRoar" : "wave");
  for (var k = 0; k < wave.enemies.length; k++) {
    var spec = wave.enemies[k], rs = En.STATS[spec.type] ? En.STATS[spec.type].radius : 0.5;
    var p = safeSpawnPoint(spec, rs);
    var e = spawnEnemy(spec.type, p.x, p.z, i);
    e.yaw = Math.atan2(player.x - p.x, player.z - p.z);
    fx.burst(p.x, 0.8, p.z, e.stats.color, 14, 4.4, { life: 0.55, gravity: -2 });
  }
  if (wave.boss) { lv.bossActive = true; addFeed("The Forgeheart has awoken.", "warn"); showBossCard(); }
  updateWaveHud(); refreshHud(); syncMusic();
}
function endWave() {
  lv.waveActive = false;
  var last = lv.waveIdx >= lv.def.waves.length - 1;
  if (last) {
    lv.allCleared = true; lv.exitOpen = true; level.setExitOpen(true);
    stats.score += 500;
    showBanner("GATE OPEN — REACH THE EXIT", lv.bossDead ? "FORGEHEART DESTROYED" : "SECTOR CLEARED", "gold", 3200);
    addFeed("Gate open. The exit portal is live.", "good");
    Au.sfx("gate");
    updateWaveHud(); refreshHud(); syncMusic();
  } else {
    stats.score += 250;
    lv.waveIdx++; lv.waveDelay = 0.95;
    showBanner("PUSH FORWARD", "WAVE CLEARED", "", 1700);
    Au.sfx("waveClear"); updateWaveHud(); refreshHud();
  }
}
function stepWaves(dt) {
  if (!lv) return;
  if (lv.waveActive) {
    var alive = false;
    for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead && enemies[i].wave === lv.waveIdx) { alive = true; break; }
    if (!alive) endWave();
  } else if (!lv.allCleared && lv.waveIdx < lv.def.waves.length) {
    lv.waveDelay -= dt;
    if (lv.waveDelay <= 0) {
      var tr = lv.def.waves[lv.waveIdx].trigger, tp = level.cellCenter(tr.c, tr.r);
      var dx = player.x - tp.x, dz = player.z - tp.z, rr = tr.rad * CELL;
      if (dx * dx + dz * dz <= rr * rr) beginWave(lv.waveIdx);
    }
  }
}
function rankFor(acc, time, idx) {
  if (acc >= 0.5 && time <= (idx === 2 ? 230 : 140)) return "S";
  if (acc >= 0.32 && time <= (idx === 2 ? 380 : 250)) return "A";
  return "B";
}
function rankName(rank) { return rank === "S" ? "FOUNDRY BREAKER" : rank === "A" ? "CLEAN WORK" : "SCRAPED THROUGH"; }
function showIntermission(rank, acc, isBest) {
  var sub = levelIndex === 0 ? "The smelting hall falls quiet. Behind you, the outflow gate cools to a dull red." : "The bone pumps stutter and stop. Ahead, the Core Crucible hums like a held breath.";
  setText(D.intTag, "SECTOR CLEARED · LEVEL " + lv.def.number);
  setText(D.intTitle, lv.def.name + " cleared");
  setText(D.intSub, sub);
  setText(D.intRank, rank); setText(D.intRating, rankName(rank));
  setText(D.intKills, stats.kills + " / " + stats.spawnedTotal); setText(D.intTime, fmtTime(stats.time));
  setText(D.intAcc, Math.round(acc * 100) + "%"); setText(D.intScore, fmtNum(stats.score));
  var b = save.best[levelIndex] || { score: Math.round(stats.score) };
  setText(D.intBest, (isBest ? "New sector record! " : "Sector best: ") + fmtNum(b.score) + " pts" + (isBest ? " · " + rankName(rank) : ""));
  setText(D.nextBtn, "Next: " + Lv.defs[levelIndex + 1].name + " ▶");
  setMode("intermission");
  Au.sfx("levelClear");
}
function showVictory(rank, acc) {
  var t = runTotals, totalAcc = t.shots > 0 ? t.hits / t.shots : 0;
  var vrank = rankFor(totalAcc, t.time, 2);
  setText(D.vicRank, vrank); setText(D.vicRating, rankName(vrank));
  setText(D.vicScore, fmtNum(t.score)); setText(D.vicKills, String(t.kills));
  setText(D.vicTime, fmtTime(t.time)); setText(D.vicAcc, Math.round(totalAcc * 100) + "%");
  setText(D.vicBest, "Career score " + fmtNum(careerBestScore()) + " · thanks for playing Ironwake.");
  setMode("victory");
  Au.sfx("victory");
}
function completeLevel() {
  if (mode !== "playing" || !lv || !lv.exitOpen) return false;
  var acc = stats.shots > 0 ? stats.hits / stats.shots : 0;
  var rank = rankFor(acc, stats.time, levelIndex);
  runTotals.kills += stats.kills; runTotals.shots += stats.shots; runTotals.hits += stats.hits; runTotals.score += stats.score; runTotals.time += stats.time;
  var prev = save.best[levelIndex];
  var isBest = !prev || stats.score > prev.score;
  if (isBest) save.best[levelIndex] = { score: Math.round(stats.score), time: Math.round(stats.time * 10) / 10, kills: stats.kills, acc: Math.round(acc * 1000) / 1000, rank: rank };
  if (levelIndex < Lv.defs.length - 1) { save.unlocked = Math.max(save.unlocked, levelIndex + 1); save.currentLevel = levelIndex + 1; save.campaignDone = false; }
  else { save.unlocked = 3; save.currentLevel = 0; save.campaignDone = true; }
  persist();
  mouseDown = false; touchFire = false; dragging = false;
  if (levelIndex < Lv.defs.length - 1) showIntermission(rank, acc, isBest); else showVictory(rank, acc);
  return true;
}

ctx = {
  level: null, scene: scene, player: player, enemies: enemies,
  sfx: function (n) { Au.sfx(n); },
  shake: function (v) { trauma = Math.min(1, trauma + v); },
  fxBurst: function (x, y, z, c, n, sp, o) { fx.burst(x, y, z, c, n, sp, o); },
  hurtPlayer: function (a, sx, sz, kind) { takeDamage(a, sx, sz, kind); },
  spawnOrb: function (x, y, z, dx, dy, dz, speed, dmg, owner) { fx.spawnOrb(x, y, z, dx, dy, dz, speed, dmg, owner); },
  shockwave: function (x, z, owner, maxR, speed, harm) { fx.spawnShock(x, z, owner, maxR, speed, harm); },
  summonAdds: summonAdds, removeEnemy: removeEnemy, onEnemyKilled: onEnemyKilled, onBossEnrage: onBossEnrage, onEnemySpawnEnd: onEnemySpawnEnd
};
/* ---------------------------------------------------------------- player movement, shooting & interaction */
var _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _up = new THREE.Vector3(), _v = new THREE.Vector3();
var promptState = false;
function playerBlockedAt(x, z) {
  if (En.circleBlocked(level, x, z, player.radius)) return true;
  for (var ei = 0; ei < enemies.length; ei++) {
    var en = enemies[ei];
    if (!en || en.dead || en.state === "spawn") continue;
    var edx = x - en.x, edz = z - en.z, err = en.radius + 1.9;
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
  var fx = -sy, fz = -cy, rx = cy, rz = -sy;
  var wx = rx * ix + fx * iz, wz = rz * ix + fz * iz;
  var SPEED = 7.2;
  player.vx = damp(player.vx, wx * SPEED, il > 0.05 ? 17 : 21, dt);
  player.vz = damp(player.vz, wz * SPEED, il > 0.05 ? 17 : 21, dt);
  if (Math.abs(player.vx) < 0.01) player.vx = 0; if (Math.abs(player.vz) < 0.01) player.vz = 0;
  var mx = player.vx * dt, mz = player.vz * dt;
  if (mx !== 0 || mz !== 0) movePlayer(mx, mz);
  // jump / gravity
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
  var tf = 80 + (player.moveAmt > 0.35 && player.grounded ? 2.6 : 0) + spin * 1.2;
  var nf = damp(camera.fov, tf, 7, dt);
  if (Math.abs(nf - camera.fov) > 0.01) { camera.fov = nf; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
}
function fireShot() {
  var def = Wp.LIST[currentWeapon];
  _fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
  _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
  _up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  var spread = def.spread + (currentWeapon === 2 ? bloom * 0.017 : 0);
  var pellets = def.pellets || 1, anyHit = false, anyCrit = false, anyKill = false, hitAgg = [], barrelHits = [];
  var ox = camera.position.x, oy = camera.position.y, oz = camera.position.z, maxD = 75;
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
    if (p < 4 || bestE) fx.tracer(mx, my, mz, hx, hy, hz, bestCrit ? 0xffb04a : 0xffe3a0, bestE ? 0.07 : 0.055);
    if (bestE) {
      anyHit = true; if (bestCrit) anyCrit = true;
      var dealt = bestE.takeDamage(def.dmg, dx, dz, bestCrit, ctx);
      if (bestE.dead) anyKill = true;
      var agg = null;
      for (var ha = 0; ha < hitAgg.length; ha++) if (hitAgg[ha].e === bestE) { agg = hitAgg[ha]; break; }
      if (!agg) { agg = { e: bestE, dmg: 0, crit: false }; hitAgg.push(agg); }
      agg.dmg += dealt; if (bestCrit) agg.crit = true;
      fx.burst(hx, hy, hz, bestCrit ? 0xffd070 : 0xffb060, bestCrit ? 10 : 5, 3.6, { life: 0.32, gravity: -5, drag: 2.6 });
    } else if (bestBarrel) {
      fx.burst(hx, hy, hz, 0xffc060, 4, 3.6, { life: 0.3, gravity: -5, drag: 2.4 });
      var bagg = null;
      for (var hd = 0; hd < barrelHits.length; hd++) if (barrelHits[hd].b === bestBarrel) { bagg = barrelHits[hd]; break; }
      if (bagg) bagg.dmg += def.dmg; else barrelHits.push({ b: bestBarrel, dmg: def.dmg });
    } else if (wallD < maxD - 0.2) {
      fx.burst(hx - dx * 0.05, hy - dy * 0.05, hz - dz * 0.05, 0xffc070, currentWeapon === 1 ? 2 : 4, 2.7, { life: 0.3, gravity: -7, drag: 2.8 });
    }
  }
  if (hitAgg.length) {
    for (var hb = 0; hb < hitAgg.length; hb++) {
      var ag = hitAgg[hb], en = ag.e;
      var fy = en.type === "boss" ? 3.3 : en.type === "brute" ? 2.45 : 1.7;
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
  if (anyKill) { hitmarkKillT = 0.26; }
  muzzleFlashT = 0.06;
  var kp = currentWeapon === 0 ? 0.018 : currentWeapon === 1 ? 0.052 : 0.0085;
  kickPitch += kp + Math.random() * kp * 0.35; kickYaw += (Math.random() - 0.5) * kp * 0.9;
  trauma = Math.min(1, trauma + (currentWeapon === 1 ? 0.11 : currentWeapon === 2 ? 0.022 : 0.035));
  Wp.fire(currentWeapon);
  Au.sfx(currentWeapon === 0 ? "pistol" : currentWeapon === 1 ? "shotgun" : "repeater");
  bloom = Math.min(1, bloom + (currentWeapon === 2 ? 0.16 : currentWeapon === 1 ? 0.45 : 0.05));
  if (currentWeapon > 0) weapons[currentWeapon].ammo = Math.max(0, weapons[currentWeapon].ammo - 1);
  refreshHud();
}
function switchWeapon(i, force) {
  if (mode !== "playing" || player.dead || !Wp.st) return false;
  i = ((i % 3) + 3) % 3;
  if (i === currentWeapon) return false;
  if (!force && i > 0 && weapons[i].ammo <= 0) {
    Au.sfx("deny"); addFeed("No " + (i === 1 ? "shells" : "cells") + " for " + Wp.LIST[i].name + ".", "warn"); return false;
  }
  currentWeapon = i; Wp.setWeapon(i, false); spin = 0; spinSound = false; bloom = 0;
  fireCd = Math.max(fireCd, 0.22); switchT = 0.24;
  Au.sfx("weaponSwitch"); refreshHud(); return true;
}
function cycleWeapon(dir) {
  dir = dir < 0 ? -1 : 1;
  for (var k = 1; k <= 3; k++) {
    var i = ((currentWeapon + dir * k) % 3 + 3) % 3;
    if (i === 0 || weapons[i].ammo > 0) { switchWeapon(i, false); return true; }
  }
  return false;
}
function updateFiring(dt) {
  var def = Wp.LIST[currentWeapon];
  fireCd = Math.max(0, fireCd - dt);
  fireTapT = Math.max(0, fireTapT - dt);
  var want = (mouseDown || keys.KeyJ || touchFire || fireTapT > 0) && !player.dead;
  var hasAmmo = currentWeapon === 0 || weapons[currentWeapon].ammo > 0;
  if (want && hasAmmo) {
    if (currentWeapon === 2) {
      if (spin < 0.999 && !spinSound) { spinSound = true; Au.sfx("spinup"); }
      spin = Math.min(1, spin + dt / 0.35);
    } else { spinSound = false; spin = Math.max(0, spin - dt * 4); }
  } else { spinSound = false; spin = Math.max(0, spin - dt * 3.4); }
  if (want && !hasAmmo) {
    if (fireCd <= 0) {
      Au.sfx("empty"); fireCd = 0.3;
      addFeed("Out of " + (currentWeapon === 1 ? "shells" : "cells") + " — Rivet selected.", "warn");
      switchWeapon(0, true);
    }
    return;
  }
  if (switchT > 0) { switchT = Math.max(0, switchT - dt); return; }
  if (want && fireCd <= 0) {
    if (currentWeapon === 2 && spin < 0.999) return;
    fireShot();
    fireTapT = 0;
    fireCd = def.fireRate + (currentWeapon === 0 ? 0.015 : 0);
  }
  bloom = Math.max(0, bloom - dt * (currentWeapon === 2 ? 2.8 : 2.2));
}
function interact() {
  if (mode !== "playing" || !lv || player.dead) return false;
  if (lv.exitOpen) {
    var dx = player.x - level.exitPos.x, dz = player.z - level.exitPos.z;
    if (dx * dx + dz * dz < 2.15 * 2.15) { completeLevel(); return true; }
  }
  var best = -1, bd = 2.25 * 2.25;
  for (var i = 0; i < pickups.length; i++) {
    var p = pickups[i], px = p.x - player.x, pz = p.z - player.z, d = px * px + pz * pz;
    if (d < bd && canTakePickup(p.type)) { bd = d; best = i; }
  }
  if (best >= 0) return applyPickup(pickups[best], best);
  return false;
}
function updateExitPrompt() {
  var near = false;
  if (lv && lv.exitOpen && !player.dead) {
    var dx = player.x - level.exitPos.x, dz = player.z - level.exitPos.z;
    near = dx * dx + dz * dz < 1.95 * 1.95;
  }
  if (near !== promptState) {
    promptState = near; D.prompt.classList.toggle("hidden", !near);
    if (near) { setText(D.promptTxt, "Enter the gate"); Au.sfx("ui"); }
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
  ensureScorch();
  var decal = new THREE.Mesh(scorchGeo, scorchMat);
  decal.rotation.x = -Math.PI / 2; decal.rotation.z = Math.random() * Math.PI * 2;
  decal.position.set(bx, 0.023, bz); decal.scale.setScalar(0.75 + Math.random() * 0.35);
  scene.add(decal); scorchDecals.push(decal);
  if (scorchDecals.length > 14) { var old = scorchDecals.shift(); if (old.parent) old.parent.remove(old); }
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

/* ---------------------------------------------------------------- main simulation step */
function stepGame(dt) {
  if (introT > 0) { stepIntro(dt); return; }
  stats.time += dt; lv.time += dt; worldTime += dt;
  updatePlayer(dt);
  applyCamera(dt);
  updateFiring(dt);
  Lv.update(level, dt);
  for (var i = enemies.length - 1; i >= 0; i--) {
    var e = enemies[i]; if (!e) continue;
    e.update(dt, ctx);
  }
  if (mode !== "playing") return;
  stepWaves(dt);
  if (mode !== "playing") return;
  updatePickups(dt);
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
  if (bossCardT > 0) { bossCardT -= dt; if (bossCardT <= 0) hideBossCard(); }
  hitmarkKillT = Math.max(0, hitmarkKillT - dt);
  updateDmgArrows(dt);
  fx.update(dt, ctx);
  if (mode !== "playing") return;
  emberAcc += dt;
  while (emberAcc > 0.075) { emberAcc -= 0.075; fx.ambientEmber(player.x, player.z, 11.5, 4.2); }
  if (stats.comboT > 0) { stats.comboT -= dt; if (stats.comboT <= 0) { stats.combo = 0; stats.comboT = 0; } }
  invulnT = Math.max(0, invulnT - dt);
  hurtFlash = Math.max(0, hurtFlash - dt * 2.4);
  D.hurt.style.opacity = Math.min(0.85, hurtFlash).toFixed(2);
  var lowOp = (player.hp <= 32) ? (0.42 + 0.25 * Math.min(1, (32 - player.hp) / 20)) * (0.86 + 0.14 * Math.sin(worldTime * 4.6)) : 0;
  if (D.lowHp.__o !== lowOp.toFixed(2)) { D.lowHp.__o = lowOp.toFixed(2); D.lowHp.style.opacity = D.lowHp.__o; }
  hitmarkT = Math.max(0, hitmarkT - dt);
  muzzleFlashT = Math.max(0, muzzleFlashT - dt);
  // pointer lock hint fades after a few seconds
  lockHintT += dt;
  var showHint = !IS_TOUCH && !locked && !hasLooked && lockHintT > 0.35 && lockHintT < 6.5;
  if (showHint !== D.lockHint.__s) { D.lockHint.__s = showHint; D.lockHint.classList.toggle("hidden", !showHint); }
  // viewmodel animation
  Wp.update(dt, { lookDX: lookDX, lookDY: lookDY, moving: player.moveAmt > 0.3 && player.grounded, bobRate: 7.6 + Math.sqrt(player.vx * player.vx + player.vz * player.vz) * 0.25, spin: spin });
  lookDX = 0; lookDY = 0;
  if (muzzleFlashT > 0) {
    var k = muzzleFlashT / 0.06; muzzleLight.intensity = 2.8 * k;
    _fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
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
/* ---------------------------------------------------------------- UI bindings */
function bindUi() {
  D.startBtn.addEventListener("click", function () { startNewRun(); });
  D.continueBtn.addEventListener("click", function () { continueGame(); });
  D.howBtn.addEventListener("click", function () { openHow("title"); });
  D.howClose.addEventListener("click", closeHow); D.howDone.addEventListener("click", closeHow);
  D.pauseBtn.addEventListener("click", pauseGame);
  D.resumeBtn.addEventListener("click", resumeGame);
  D.pauseHowBtn.addEventListener("click", function () { openHow("paused"); });
  D.restartBtn.addEventListener("click", function () { startLevel(levelIndex); });
  D.pauseQuitBtn.addEventListener("click", quitToTitle);
  D.nextBtn.addEventListener("click", nextLevel);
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
  D.slots.forEach(function (slot) {
    slot.addEventListener("click", function (e) { e.stopPropagation(); switchWeapon(Number(slot.getAttribute("data-slot")), false); });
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
var GAME_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyJ", "KeyE", "KeyP", "KeyQ", "Digit1", "Digit2", "Digit3"];
function onKeyDown(e) {
  var tag = e.target && e.target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  if (e.code === "Escape") {
    if (mode === "how") { e.preventDefault(); closeHow(); return; }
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
    if (GAME_KEYS.indexOf(e.code) > -1) e.preventDefault();
    if (e.repeat) return;
    keys[e.code] = true;
    if (e.code === "KeyJ") fireTapT = 0.14;
    if (e.code === "Digit1") switchWeapon(0, false);
    else if (e.code === "Digit2") switchWeapon(1, false);
    else if (e.code === "Digit3") switchWeapon(2, false);
    else if (e.code === "KeyQ") cycleWeapon(1);
    else if (e.code === "KeyE") interact();
    else if (e.code === "KeyP") pauseGame();
    else if (e.code === "Space") jump();
    return;
  }
  if (e.target && (e.target.tagName === "BUTTON" || e.target.tagName === "A")) return;
  if (mode === "title" && e.code === "Enter") { e.preventDefault(); startNewRun(); }
  else if (mode === "intermission" && e.code === "Enter") { e.preventDefault(); nextLevel(); }
  else if (mode === "dead" && e.code === "Enter") { e.preventDefault(); startLevel(levelIndex); }
}
function onKeyUp(e) { keys[e.code] = false; }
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
      mode: mode, level: levelIndex, levelName: lv ? lv.def.name : (level ? level.def.name : ""),
      hp: player.hp, armor: player.armor, ammo: { shells: weapons[1].ammo, cells: weapons[2].ammo },
      weapon: currentWeapon, weaponName: Wp.LIST[currentWeapon] ? Wp.LIST[currentWeapon].name : "",
      pos: { x: player.x, y: player.y, z: player.z }, yaw: player.yaw, pitch: player.pitch, grounded: player.grounded,
      enemies: enemies.map(function (e) { return { type: e.type, hp: e.hp, maxHp: e.maxHp, x: e.x, z: e.z, state: e.state, dead: e.dead, exposed: !!e.exposed, enraged: !!e.enraged, wave: e.wave }; }),
      waveIndex: lv ? lv.waveIdx : 0, waveActive: lv ? lv.waveActive : false, waveDelay: lv ? lv.waveDelay : 0, exitOpen: lv ? lv.exitOpen : false,
      kills: stats.kills, spawnedTotal: stats.spawnedTotal, shots: stats.shots, hits: stats.hits,
      accuracy: stats.shots > 0 ? stats.hits / stats.shots : 0, score: stats.score, time: stats.time, pickups: pickups.length,
      boss: (lv && lv.bossRef) ? { hp: lv.bossRef.hp, maxHp: lv.bossRef.maxHp, exposed: !!lv.bossRef.exposed, enraged: !!lv.bossRef.enraged, state: lv.bossRef.state } : null,
      orbs: fx.activeOrbs(), shocks: fx.activeShocks(), godMode: godMode, intro: introT > 0, bossCard: bossCardT > 0, barrels: level && level.barrels ? level.barrels.filter(function (b) { return b.alive; }).length : 0,
      unlocked: save.unlocked, currentLevel: save.currentLevel, campaignDone: save.campaignDone, sensitivity: save.sensitivity, canContinue: hasContinue()
    };
  },
  startRun: function () { startNewRun(); endIntro(); return true; },
  continueGame: function () { var r = continueGame(); endIntro(); return r; },
  startLevel: function (n) { var r = startLevel(n); endIntro(); return r; },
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
  heal: function (n) { player.hp = clamp(player.hp + (Number(n) || 0), 0, 100); refreshHud(); return player.hp; },
  giveAmmo: function (shells, cells) { weapons[1].ammo = clamp(weapons[1].ammo + (Number(shells) || 0), 0, AMMO_MAX[1]); weapons[2].ammo = clamp(weapons[2].ammo + (Number(cells) || 0), 0, AMMO_MAX[2]); refreshHud(); return { shells: weapons[1].ammo, cells: weapons[2].ammo }; },
  setWeapon: function (i) { return switchWeapon(Number(i), true); },
  cycleWeapon: function (dir) { return cycleWeapon(dir); },
  damageAll: function (n) { var list = enemies.slice(), c = 0; for (var i = 0; i < list.length; i++) if (!list[i].dead) { list[i].takeDamage(Number(n) || 10, 0, 1, false, ctx); c++; } refreshHud(); return c; },
  killAll: function () { var list = enemies.slice(), c = 0; for (var i = 0; i < list.length; i++) if (!list[i].dead) { list[i].takeDamage(99999, 0, 1, false, ctx); c++; } refreshHud(); return c; },
  teleport: function (x, z, yaw) {
    if (!level) return false; player.x = Number(x); player.z = Number(z); player.y = 0; player.vy = 0; player.vx = 0; player.vz = 0; player.grounded = true;
    if (typeof yaw === "number") player.yaw = yaw; return true;
  },
  teleportCell: function (c, r, yaw) { if (!level) return false; var p = level.cellCenter(c, r); api.teleport(p.x, p.z, yaw); return { x: p.x, z: p.z }; },
  aimAt: function (x, z, y) {
    var ty = y == null ? 1.15 : Number(y); var dx = Number(x) - player.x, dz = Number(z) - player.z, dy = ty - (player.y + 1.62);
    player.yaw = Math.atan2(-dx, -dz); player.pitch = clamp(Math.atan2(dy, Math.sqrt(dx * dx + dz * dz) || 0.001), -1.32, 1.32);
    return { yaw: player.yaw, pitch: player.pitch };
  },
  openExit: function () {
    if (!lv) return false;
    for (var i = enemies.length - 1; i >= 0; i--) { var e = enemies[i]; if (e && !e.dead) { e.dead = true; En.dispose(e); enemies.splice(i, 1); } }
    lv.waveActive = false; lv.waveIdx = lv.def.waves.length - 1; lv.allCleared = true; lv.exitOpen = true; lv.bossActive = false; lv.bossRef = null;
    level.setExitOpen(true); updateWaveHud(); refreshHud(); syncMusic(); return true;
  },
  finishLevel: function () { if (mode !== "playing" || !lv) return false; if (!lv.exitOpen) api.openExit(); return completeLevel(); },
  levelInfo: function () {
    if (!level) return null;
    var d = level.def;
    return {
      name: d.name, cols: d.cols, rows: d.rows, start: { x: level.startPos.x, z: level.startPos.z, yaw: level.startYaw }, exit: { x: level.exitPos.x, z: level.exitPos.z },
      triggers: d.waves.map(function (w) { var p = level.cellCenter(w.trigger.c, w.trigger.r); return { x: p.x, z: p.z, radius: w.trigger.rad * CELL, banner: w.banner }; }),
      waves: d.waves.map(function (w) { return w.enemies.map(function (en) { var p = level.cellCenter(en.c, en.r); return { type: en.type, c: en.c, r: en.r, x: p.x, z: p.z }; }); }),
      blockers: level.blockers.map(function (b) { return { x: b.x, z: b.z, r: b.r }; })
    };
  },
  hideLockHint: function () { hasLooked = true; D.lockHint.classList.add("hidden"); },
  renderInfo: function () { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points, lines: renderer.info.render.lines, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, size: [renderW, renderH] }; },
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
  else if (mode === "title") stepTitle(dt);
}
function init() {
  save = readSave() || defaultSave();
  Wp.build();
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
